<?php

namespace App\Http\Controllers;

use App\Models\AdminInvite;
use App\Models\CreatorApplication;
use App\Models\GamificationBadge;
use App\Models\PlatformSetting;
use App\Models\RoleChangeLog;
use App\Models\User;
use App\Services\ProfileCompletionService;
use App\Services\RoleManagementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminAccessController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন রোল ও এক্সেস পারমিশন নিয়ন্ত্রণ করতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Super Admin Role & Module Access Control Center
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $roleFilter = (string) $request->query('role', 'all');

        $admins = User::query()
            ->whereIn('role', ['super_admin', 'admin'])
            ->orderByRaw("CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone', 'role', 'status', 'permissions', 'avatar_url', 'created_at'])
            ->map(function (User $u) {
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'role' => $u->role,
                    'status' => $u->status ?? 'active',
                    'avatar_url' => $u->avatar_url,
                    'custom_permissions' => is_array($u->permissions) ? $u->permissions : [],
                    'effective' => $u->effectivePermissions(),
                ];
            })
            ->values();

        $creatorsQuery = User::query()
            ->whereIn('role', ['creator', 'user'])
            ->withCount('campaigns')
            ->orderByRaw("CASE WHEN role = 'creator' THEN 0 ELSE 1 END")
            ->orderByDesc('campaigns_count')
            ->orderByDesc('id');

        if ($roleFilter === 'creator' || $roleFilter === 'user') {
            $creatorsQuery->where('role', $roleFilter);
        }

        if ($search !== '') {
            $creatorsQuery->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $creators = $creatorsQuery
            ->limit(80)
            ->get(['id', 'name', 'email', 'phone', 'role', 'status', 'kyc_status', 'is_verified', 'permissions', 'avatar_url'])
            ->map(function (User $u) {
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'role' => $u->role,
                    'status' => $u->status ?? 'active',
                    'kyc_status' => $u->kyc_status ?? 'unverified',
                    'is_verified' => (bool) $u->is_verified,
                    'campaigns_count' => (int) ($u->campaigns_count ?? 0),
                    'custom_permissions' => is_array($u->permissions) ? $u->permissions : [],
                    'effective' => $u->effectivePermissions(),
                ];
            })
            ->values();

        $defaultAdminPerms = PlatformSetting::get('default_admin_permissions');
        if (! is_array($defaultAdminPerms)) {
            $defaultAdminPerms = PlatformSetting::defaults()['default_admin_permissions'];
        }

        $completionService = app(ProfileCompletionService::class);
        $applications = Schema::hasTable('creator_applications')
            ? CreatorApplication::query()
                ->with(['user:id,name,email,phone,role,kyc_status,is_verified,avatar_url,xp_points,user_level', 'reviewer:id,name'])
                ->orderByRaw("CASE WHEN status = 'pending' THEN 0 WHEN status = 'approved' THEN 1 ELSE 2 END")
                ->latest()
                ->limit(60)
                ->get()
                ->map(fn (CreatorApplication $a): array => [
                    'id' => $a->id,
                    'status' => $a->status,
                    'category_focus' => $a->category_focus,
                    'portfolio_url' => $a->portfolio_url,
                    'pitch' => $a->pitch,
                    'sample_work_note' => $a->sample_work_note,
                    'profile_percent_snapshot' => (int) $a->profile_percent_snapshot,
                    'admin_note' => $a->admin_note,
                    'created_at' => $a->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'reviewed_at' => $a->reviewed_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'reviewer_name' => $a->reviewer?->name,
                    'user' => $a->user ? [
                        'id' => $a->user->id,
                        'name' => $a->user->name,
                        'email' => $a->user->email,
                        'phone' => $a->user->phone,
                        'role' => $a->user->role,
                        'kyc_status' => $a->user->kyc_status ?? 'unverified',
                        'is_verified' => (bool) $a->user->is_verified,
                        'avatar_url' => $a->user->avatar_url,
                        'xp_points' => (int) ($a->user->xp_points ?? 0),
                        'user_level' => max(1, (int) ($a->user->user_level ?? 1)),
                    ] : null,
                ])
                ->values()
            : [];

        $roleLogs = Schema::hasTable('role_change_logs')
            ? RoleChangeLog::query()
                ->with(['actor:id,name,email', 'targetUser:id,name,email'])
                ->latest('created_at')
                ->limit(80)
                ->get()
                ->map(fn (RoleChangeLog $log): array => [
                    'id' => $log->id,
                    'actor_name' => $log->actor?->name ?? 'System',
                    'target_user_id' => $log->target_user_id,
                    'target_name' => $log->targetUser?->name ?? 'Deleted User',
                    'target_email' => $log->targetUser?->email ?? '',
                    'old_role' => $log->old_role,
                    'new_role' => $log->new_role,
                    'reason' => $log->reason,
                    'source' => $log->source,
                    'ip_address' => $log->ip_address,
                    'created_at' => $log->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
                ->values()
            : [];

        $creators = $creators->map(function (array $row) use ($completionService): array {
            $userModel = User::find($row['id']);
            $row['profile_percent'] = $userModel ? $completionService->evaluate($userModel)['percent'] : 0;

            return $row;
        })->values();

        $badges = Schema::hasTable('gamification_badges')
            ? GamificationBadge::orderBy('sort_order')->get()
            : collect([]);

        $invites = Schema::hasTable('admin_invites')
            ? AdminInvite::query()
                ->with(['creator:id,name', 'acceptedBy:id,name,email'])
                ->latest()
                ->limit(40)
                ->get()
                ->map(fn (AdminInvite $inv): array => [
                    'id' => $inv->id,
                    'email' => $inv->email,
                    'role' => $inv->role,
                    'note' => $inv->note,
                    'status' => $inv->statusLabel(),
                    'creator_name' => $inv->creator?->name ?? 'Super Admin',
                    'accepted_by_name' => $inv->acceptedBy?->name,
                    'accepted_by_email' => $inv->acceptedBy?->email,
                    'expires_at' => $inv->expires_at->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'accepted_at' => $inv->accepted_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
                ->values()
            : [];

        return Inertia::render('Admin/AccessControl', [
            'adminPermissionsMeta' => User::ADMIN_PERMISSIONS,
            'creatorPermissionsMeta' => User::CREATOR_PERMISSIONS,
            'admins' => $admins,
            'creators' => $creators,
            'applications' => $applications,
            'roleLogs' => $roleLogs,
            'badges' => $badges,
            'invites' => $invites,
            'policies' => [
                'default_admin_permissions' => $defaultAdminPerms,
                'require_campaign_approval' => (bool) PlatformSetting::get('require_campaign_approval', false),
                'require_resource_approval' => (bool) PlatformSetting::get('require_resource_approval', true),
                'allow_creator_frame_uploads' => (bool) PlatformSetting::get('allow_creator_frame_uploads', true),
                'allow_creator_resource_uploads' => (bool) PlatformSetting::get('allow_creator_resource_uploads', true),
                'allow_creator_paid_uploads' => (bool) PlatformSetting::get('allow_creator_paid_uploads', true),
                'require_kyc_for_portfolio' => (bool) PlatformSetting::get('require_kyc_for_portfolio', true),
                'profile_nudge_enabled' => (bool) PlatformSetting::get('profile_nudge_enabled', true),
                'profile_100_reward_ai_credits' => (int) PlatformSetting::get('profile_100_reward_ai_credits', 5),
                'profile_100_reward_free_cards' => (int) PlatformSetting::get('profile_100_reward_free_cards', 3),
                'creator_application_enabled' => (bool) PlatformSetting::get('creator_application_enabled', true),
                'creator_min_profile_percent' => (int) PlatformSetting::get('creator_min_profile_percent', 80),
                'creator_require_email_verified' => (bool) PlatformSetting::get('creator_require_email_verified', true),
                'creator_require_phone_verified' => (bool) PlatformSetting::get('creator_require_phone_verified', false),
                'creator_require_kyc_for_apply' => (bool) PlatformSetting::get('creator_require_kyc_for_apply', false),
                'kyc_auto_verify_badge' => (bool) PlatformSetting::get('kyc_auto_verify_badge', true),
                'kyc_auto_promote_creator' => (bool) PlatformSetting::get('kyc_auto_promote_creator', false),
                'admin_require_100_profile' => (bool) PlatformSetting::get('admin_require_100_profile', true),
                'admin_require_verified_email' => (bool) PlatformSetting::get('admin_require_verified_email', true),
                'admin_require_verified_phone' => (bool) PlatformSetting::get('admin_require_verified_phone', false),
                'admin_require_kyc' => (bool) PlatformSetting::get('admin_require_kyc', false),
            ],
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
            ],
        ]);
    }

    /**
     * Save global default role policies (for all Admins & Creators).
     */
    public function saveDefaults(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'default_admin_permissions' => ['required', 'array'],
            'require_campaign_approval' => ['boolean'],
            'require_resource_approval' => ['boolean'],
            'allow_creator_frame_uploads' => ['boolean'],
            'allow_creator_resource_uploads' => ['boolean'],
            'allow_creator_paid_uploads' => ['boolean'],
            'require_kyc_for_portfolio' => ['boolean'],
            'profile_nudge_enabled' => ['boolean'],
            'profile_100_reward_ai_credits' => ['nullable', 'integer', 'min:0', 'max:500'],
            'profile_100_reward_free_cards' => ['nullable', 'integer', 'min:0', 'max:500'],
            'creator_application_enabled' => ['boolean'],
            'creator_min_profile_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'creator_require_email_verified' => ['boolean'],
            'creator_require_phone_verified' => ['boolean'],
            'creator_require_kyc_for_apply' => ['boolean'],
            'kyc_auto_verify_badge' => ['boolean'],
            'kyc_auto_promote_creator' => ['boolean'],
            'admin_require_100_profile' => ['boolean'],
            'admin_require_verified_email' => ['boolean'],
            'admin_require_verified_phone' => ['boolean'],
            'admin_require_kyc' => ['boolean'],
        ]);

        $cleanAdminDefaults = [];
        foreach (array_keys(User::ADMIN_PERMISSIONS) as $key) {
            $cleanAdminDefaults[$key] = (bool) ($validated['default_admin_permissions'][$key] ?? false);
        }

        PlatformSetting::set('default_admin_permissions', $cleanAdminDefaults, 'json');
        foreach ([
            'require_campaign_approval',
            'require_resource_approval',
            'allow_creator_frame_uploads',
            'allow_creator_resource_uploads',
            'allow_creator_paid_uploads',
            'require_kyc_for_portfolio',
            'profile_nudge_enabled',
            'creator_application_enabled',
            'creator_require_email_verified',
            'creator_require_phone_verified',
            'creator_require_kyc_for_apply',
            'kyc_auto_verify_badge',
            'kyc_auto_promote_creator',
            'admin_require_100_profile',
            'admin_require_verified_email',
            'admin_require_verified_phone',
            'admin_require_kyc',
        ] as $boolKey) {
            if ($request->has($boolKey)) {
                PlatformSetting::set($boolKey, $request->boolean($boolKey), 'boolean');
            }
        }
        foreach ([
            'profile_100_reward_ai_credits' => 5,
            'profile_100_reward_free_cards' => 3,
            'creator_min_profile_percent' => 80,
        ] as $intKey => $defaultVal) {
            if (array_key_exists($intKey, $validated) && $validated[$intKey] !== null) {
                PlatformSetting::set($intKey, (int) $validated[$intKey], 'integer');
            }
        }
        PlatformSetting::clearCache();

        return back()->with('success', 'গ্লোবাল রোল ও এক্সেস পলিসি সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Update a specific user's role and granular permissions.
     */
    public function updateUserAccess(Request $request, int $id): RedirectResponse
    {
        $target = User::findOrFail($id);

        if ($target->id === Auth::id() && $request->input('role') && $request->input('role') !== 'super_admin') {
            return back()->with('error', 'আপনি নিজের Super Admin রোল পরিবর্তন করতে পারবেন না।');
        }

        $validated = $request->validate([
            'role' => ['nullable', 'in:user,creator,admin,super_admin'],
            'permissions' => ['nullable', 'array'],
            'reset_to_default' => ['nullable', 'boolean'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $oldRole = $target->role;
        $oldPerms = is_array($target->permissions) ? $target->permissions : null;
        $roleService = app(RoleManagementService::class);

        if (! empty($validated['role']) && $validated['role'] === 'admin' && ! $target->isAdmin()) {
            $check = $roleService->checkAdminPromotionEligibility($target);
            if (! $check['eligible']) {
                return back()->with('error', 'অ্যাডমিন প্রোমোশনের শর্ত পূরণ হয়নি: '.$roleService->failedChecksMessage($check['checks']).' (গ্লোবাল রোল পলিসি থেকে শর্ত পরিবর্তন করতে পারবেন)।');
            }
        }

        if (! empty($validated['role'])) {
            $target->role = $validated['role'];
        }

        if ($request->boolean('reset_to_default')) {
            $target->permissions = null;
        } elseif (isset($validated['permissions']) && is_array($validated['permissions'])) {
            $allowedKeys = array_merge(
                array_keys(User::ADMIN_PERMISSIONS),
                array_keys(User::CREATOR_PERMISSIONS)
            );
            $clean = [];
            foreach ($validated['permissions'] as $k => $v) {
                if (in_array($k, $allowedKeys, true)) {
                    $clean[$k] = (bool) $v;
                }
            }
            $target->permissions = $clean;
        }

        $target->save();

        $roleService->recordChange(
            actor: Auth::user(),
            target: $target,
            oldRole: $oldRole,
            newRole: $target->role,
            oldPermissions: $oldPerms,
            newPermissions: is_array($target->permissions) ? $target->permissions : null,
            reason: $validated['reason'] ?? 'এক্সেস কন্ট্রোল থেকে আপডেট',
            source: 'access_control',
            ipAddress: $request->ip()
        );

        return back()->with('success', "{$target->name}-এর রোল ও এক্সেস পারমিশন আপডেট হয়েছে!");
    }
}
