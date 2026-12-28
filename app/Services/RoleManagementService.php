<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\RoleChangeLog;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Support\Facades\Schema;

class RoleManagementService
{
    public function __construct(
        private readonly ProfileCompletionService $completionService
    ) {}

    /**
     * Evaluate whether a user meets the configured eligibility rules to apply as a Creator.
     *
     * @return array{eligible: bool, profile_percent: int, min_profile_percent: int, checks: list<array{key: string, label_bn: string, passed: bool, required: bool, action_url: string}>}
     */
    public function checkCreatorEligibility(User $user): array
    {
        $completion = $this->completionService->evaluate($user);
        $minPercent = max(0, min(100, (int) PlatformSetting::get('creator_min_profile_percent', 80)));
        $requireEmail = filter_var(PlatformSetting::get('creator_require_email_verified', true), FILTER_VALIDATE_BOOLEAN);
        $requirePhone = filter_var(PlatformSetting::get('creator_require_phone_verified', false), FILTER_VALIDATE_BOOLEAN);
        $requireKyc = filter_var(PlatformSetting::get('creator_require_kyc_for_apply', false), FILTER_VALIDATE_BOOLEAN);

        $emailOk = $user->email_verified_at !== null;
        $phoneOk = $user->phone_verified_at !== null;
        $kycOk = ($user->kyc_status ?? 'unverified') === 'verified';
        $profileOk = $completion['percent'] >= $minPercent;

        $checks = [
            [
                'key' => 'profile_percent',
                'label_bn' => "প্রোফাইল কমপক্ষে {$minPercent}% সম্পন্ন (বর্তমান: {$completion['percent']}%)",
                'passed' => $profileOk,
                'required' => true,
                'action_url' => '/profile',
            ],
            [
                'key' => 'email_verified',
                'label_bn' => 'ইমেইল ভেরিফাইড',
                'passed' => $emailOk,
                'required' => $requireEmail,
                'action_url' => '/profile?tab=personal',
            ],
            [
                'key' => 'phone_verified',
                'label_bn' => 'মোবাইল নম্বর (SMS OTP) ভেরিফাইড',
                'passed' => $phoneOk,
                'required' => $requirePhone,
                'action_url' => '/profile?tab=personal',
            ],
            [
                'key' => 'kyc_verified',
                'label_bn' => 'KYC ভেরিফিকেশন সম্পন্ন',
                'passed' => $kycOk,
                'required' => $requireKyc,
                'action_url' => '/profile?tab=portfolio',
            ],
        ];

        $eligible = true;
        foreach ($checks as $check) {
            if ($check['required'] && ! $check['passed']) {
                $eligible = false;
                break;
            }
        }

        return [
            'eligible' => $eligible,
            'profile_percent' => $completion['percent'],
            'min_profile_percent' => $minPercent,
            'checks' => $checks,
        ];
    }

    /**
     * Evaluate whether a user meets Super Admin configured prerequisites for Admin promotion.
     *
     * @return array{eligible: bool, profile_percent: int, checks: list<array{key: string, label_bn: string, passed: bool, required: bool}>}
     */
    public function checkAdminPromotionEligibility(User $target): array
    {
        $completion = $this->completionService->evaluate($target);
        $require100 = filter_var(PlatformSetting::get('admin_require_100_profile', true), FILTER_VALIDATE_BOOLEAN);
        $requireEmail = filter_var(PlatformSetting::get('admin_require_verified_email', true), FILTER_VALIDATE_BOOLEAN);
        $requirePhone = filter_var(PlatformSetting::get('admin_require_verified_phone', false), FILTER_VALIDATE_BOOLEAN);
        $requireKyc = filter_var(PlatformSetting::get('admin_require_kyc', false), FILTER_VALIDATE_BOOLEAN);

        $checks = [
            [
                'key' => 'profile_100',
                'label_bn' => "প্রোফাইল ১০০% সম্পন্ন (বর্তমান: {$completion['percent']}%)",
                'passed' => $completion['is_complete'],
                'required' => $require100,
            ],
            [
                'key' => 'email_verified',
                'label_bn' => 'ইমেইল ভেরিফাইড',
                'passed' => $target->email_verified_at !== null,
                'required' => $requireEmail,
            ],
            [
                'key' => 'phone_verified',
                'label_bn' => 'মোবাইল নম্বর ভেরিফাইড',
                'passed' => $target->phone_verified_at !== null,
                'required' => $requirePhone,
            ],
            [
                'key' => 'kyc_verified',
                'label_bn' => 'KYC ভেরিফাইড',
                'passed' => ($target->kyc_status ?? 'unverified') === 'verified',
                'required' => $requireKyc,
            ],
        ];

        $eligible = true;
        foreach ($checks as $check) {
            if ($check['required'] && ! $check['passed']) {
                $eligible = false;
                break;
            }
        }

        return [
            'eligible' => $eligible,
            'profile_percent' => $completion['percent'],
            'checks' => $checks,
        ];
    }

    /**
     * Format failed eligibility checks into a concise Bengali error message.
     *
     * @param  list<array{label_bn: string, passed: bool, required: bool}>  $checks
     */
    public function failedChecksMessage(array $checks): string
    {
        $failed = [];
        foreach ($checks as $c) {
            if ($c['required'] && ! $c['passed']) {
                $failed[] = $c['label_bn'];
            }
        }

        return implode(', ', $failed);
    }

    /**
     * Record a role/permission change in the immutable audit log and notify the target user on role shifts.
     *
     * @param  array<string, bool>|null  $oldPermissions
     * @param  array<string, bool>|null  $newPermissions
     */
    public function recordChange(
        ?User $actor,
        User $target,
        string $oldRole,
        string $newRole,
        ?array $oldPermissions = null,
        ?array $newPermissions = null,
        ?string $reason = null,
        string $source = 'access_control',
        ?string $ipAddress = null
    ): void {
        if (Schema::hasTable('role_change_logs')) {
            RoleChangeLog::create([
                'actor_id' => $actor?->id,
                'target_user_id' => $target->id,
                'old_role' => $oldRole,
                'new_role' => $newRole,
                'old_permissions' => $oldPermissions,
                'new_permissions' => $newPermissions,
                'reason' => $reason !== null ? mb_substr(trim($reason), 0, 255) : null,
                'source' => $source,
                'ip_address' => $ipAddress,
                'created_at' => now(),
            ]);
        }

        if ($oldRole !== $newRole) {
            $roleLabels = [
                'user' => 'সাধারণ ইউজার',
                'creator' => 'ক্রিয়েটর',
                'admin' => 'অ্যাডমিন',
                'super_admin' => 'সুপার অ্যাডমিন',
            ];
            $newLabel = $roleLabels[$newRole] ?? $newRole;
            $link = match ($newRole) {
                'creator' => '/creator/studio',
                'admin', 'super_admin' => '/admin',
                default => '/dashboard',
            };

            UserNotification::notifyUser(
                $target->id,
                "আপনার রোল আপডেট হয়েছে: {$newLabel}",
                $reason ? "কারণ: {$reason}" : "আপনার অ্যাকাউন্ট রোল {$newLabel}-এ পরিবর্তন করা হয়েছে।",
                'profile',
                $link
            );
        }
    }
}
