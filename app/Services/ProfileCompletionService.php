<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ProfileCompletionService
{
    /**
     * Calculate weighted 0-100% profile completion breakdown for a user.
     *
     * @return array{
     *     percent: int,
     *     completed_weight: int,
     *     total_weight: int,
     *     is_complete: bool,
     *     reward_claimed: bool,
     *     items: list<array{key: string, label_bn: string, hint_bn: string, weight: int, earned: int, done: bool, partial: bool, tab: string}>,
     *     missing: list<array{key: string, label_bn: string, hint_bn: string, weight: int, earned: int, done: bool, partial: bool, tab: string}>,
     *     next_item: array{key: string, label_bn: string, hint_bn: string, weight: int, earned: int, done: bool, partial: bool, tab: string}|null
     * }
     */
    public function evaluate(User $user): array
    {
        $smsEnabled = filter_var(PlatformSetting::get('enable_sms_verification', true), FILTER_VALIDATE_BOOLEAN);

        $hasName = trim((string) $user->name) !== '';
        $hasAvatar = trim((string) $user->avatar_url) !== '';
        $hasEmail = trim((string) $user->email) !== '';
        $emailVerified = $user->email_verified_at !== null;
        $hasPhone = preg_match('/^01[3-9]\d{8}$/', (string) ($user->phone ?? '')) === 1;
        $phoneVerified = $user->phone_verified_at !== null || (! $smsEnabled && $hasPhone);
        $hasUsername = trim((string) $user->username) !== '';
        $hasBio = mb_strlen(trim((string) $user->bio)) >= 10;
        $hasDistrict = trim((string) ($user->district ?? '')) !== '';
        $hasCareer = trim((string) ($user->designation ?? '')) !== '' || trim((string) ($user->organization ?? '')) !== '';

        $socials = is_array($user->social_links) ? $user->social_links : [];
        $hasSocial = false;
        foreach (['facebook', 'whatsapp', 'website', 'youtube', 'instagram', 'linkedin', 'behance'] as $key) {
            if (trim((string) ($socials[$key] ?? '')) !== '') {
                $hasSocial = true;
                break;
            }
        }

        $items = [
            [
                'key' => 'name',
                'label_bn' => 'পূর্ণ নাম',
                'hint_bn' => 'আপনার সঠিক নাম লিখুন',
                'weight' => 10,
                'earned' => $hasName ? 10 : 0,
                'done' => $hasName,
                'partial' => false,
                'tab' => 'personal',
            ],
            [
                'key' => 'avatar',
                'label_bn' => 'প্রোফাইল ছবি',
                'hint_bn' => 'একটি পরিষ্কার ছবি আপলোড করুন',
                'weight' => 10,
                'earned' => $hasAvatar ? 10 : 0,
                'done' => $hasAvatar,
                'partial' => false,
                'tab' => 'personal',
            ],
            [
                'key' => 'email_verified',
                'label_bn' => 'ইমেইল ভেরিফিকেশন',
                'hint_bn' => $hasEmail ? 'ইমেইলের ভেরিফিকেশন লিংকে ক্লিক করুন' : 'ইমেইল যোগ করে ভেরিফাই করুন',
                'weight' => 15,
                'earned' => $emailVerified ? 15 : ($hasEmail ? 5 : 0),
                'done' => $emailVerified,
                'partial' => $hasEmail && ! $emailVerified,
                'tab' => 'personal',
            ],
            [
                'key' => 'phone_verified',
                'label_bn' => $smsEnabled ? 'মোবাইল ও OTP ভেরিফিকেশন' : 'মোবাইল নম্বর (১১ ডিজিট)',
                'hint_bn' => $hasPhone ? 'SMS OTP দিয়ে নম্বর ভেরিফাই করুন' : '১১ ডিজিটের বাংলাদেশি নম্বর দিন',
                'weight' => 15,
                'earned' => $phoneVerified ? 15 : ($hasPhone ? 5 : 0),
                'done' => $phoneVerified,
                'partial' => $hasPhone && ! $phoneVerified,
                'tab' => 'personal',
            ],
            [
                'key' => 'district',
                'label_bn' => 'জেলা নির্বাচন',
                'hint_bn' => 'আপনার জেলা বা অবস্থান নির্বাচন করুন',
                'weight' => 10,
                'earned' => $hasDistrict ? 10 : 0,
                'done' => $hasDistrict,
                'partial' => false,
                'tab' => 'personal',
            ],
            [
                'key' => 'career',
                'label_bn' => 'পেশা বা প্রতিষ্ঠান',
                'hint_bn' => 'আপনার পদবি বা প্রতিষ্ঠানের নাম লিখুন',
                'weight' => 10,
                'earned' => $hasCareer ? 10 : 0,
                'done' => $hasCareer,
                'partial' => false,
                'tab' => 'personal',
            ],
            [
                'key' => 'username',
                'label_bn' => 'ইউনিক ইউজারনেম (@handle)',
                'hint_bn' => 'পোর্টফোলিও লিংকের জন্য ইউজারনেম সেট করুন',
                'weight' => 10,
                'earned' => $hasUsername ? 10 : 0,
                'done' => $hasUsername,
                'partial' => false,
                'tab' => 'portfolio',
            ],
            [
                'key' => 'bio',
                'label_bn' => 'নিজের সম্পর্কে (Bio)',
                'hint_bn' => 'কমপক্ষে ১০ অক্ষরের সংক্ষিপ্ত পরিচিতি লিখুন',
                'weight' => 10,
                'earned' => $hasBio ? 10 : 0,
                'done' => $hasBio,
                'partial' => false,
                'tab' => 'portfolio',
            ],
            [
                'key' => 'social',
                'label_bn' => 'সোশ্যাল বা ওয়েবসাইট লিংক',
                'hint_bn' => 'Facebook, WhatsApp, YouTube বা ওয়েবসাইট যুক্ত করুন',
                'weight' => 10,
                'earned' => $hasSocial ? 10 : 0,
                'done' => $hasSocial,
                'partial' => false,
                'tab' => 'portfolio',
            ],
        ];

        $totalWeight = 100;
        $completedWeight = 0;
        $missing = [];
        foreach ($items as $item) {
            $completedWeight += $item['earned'];
            if (! $item['done']) {
                $missing[] = $item;
            }
        }

        $percent = min(100, max(0, $completedWeight));

        return [
            'percent' => $percent,
            'completed_weight' => $completedWeight,
            'total_weight' => $totalWeight,
            'is_complete' => $percent >= 100,
            'reward_claimed' => $user->profile_reward_claimed_at !== null,
            'items' => $items,
            'missing' => $missing,
            'next_item' => $missing[0] ?? null,
        ];
    }

    /**
     * Compact summary suitable for global Inertia shared props.
     *
     * @return array{percent: int, is_complete: bool, missing_count: int, next_label: string|null, next_tab: string|null}
     */
    public function compactSummary(User $user): array
    {
        $eval = $this->evaluate($user);

        return [
            'percent' => $eval['percent'],
            'is_complete' => $eval['is_complete'],
            'missing_count' => count($eval['missing']),
            'next_label' => $eval['next_item']['label_bn'] ?? null,
            'next_tab' => $eval['next_item']['tab'] ?? null,
        ];
    }

    /**
     * Sync completion timestamp and grant one-time bonus reward when user reaches 100%.
     *
     * @return array{rewarded: bool, evaluation: array<string, mixed>, ai_credits: int, free_cards: int}
     */
    public function syncAndReward(User $user): array
    {
        $evaluation = $this->evaluate($user);
        $rewarded = false;
        $bonusAi = 0;
        $bonusCards = 0;

        if (! Schema::hasColumn('users', 'profile_completed_at')) {
            return [
                'rewarded' => false,
                'evaluation' => $evaluation,
                'ai_credits' => 0,
                'free_cards' => 0,
            ];
        }

        if ($evaluation['is_complete']) {
            DB::transaction(function () use ($user, &$rewarded, &$bonusAi, &$bonusCards): void {
                $locked = User::whereKey($user->id)->lockForUpdate()->first();
                if (! $locked) {
                    return;
                }

                if ($locked->profile_completed_at === null) {
                    $locked->profile_completed_at = now();
                }

                if ($locked->profile_reward_claimed_at === null) {
                    $bonusAi = max(0, (int) PlatformSetting::get('profile_100_reward_ai_credits', 5));
                    $bonusCards = max(0, (int) PlatformSetting::get('profile_100_reward_free_cards', 3));

                    if ($bonusAi > 0 && Schema::hasColumn('users', 'ai_bonus_credits')) {
                        $locked->ai_bonus_credits = (int) ($locked->ai_bonus_credits ?? 0) + $bonusAi;
                    }
                    if ($bonusCards > 0 && Schema::hasColumn('users', 'free_news_cards_remaining')) {
                        $locked->free_news_cards_remaining = (int) ($locked->free_news_cards_remaining ?? 0) + $bonusCards;
                    }

                    $locked->profile_reward_claimed_at = now();
                    $rewarded = true;
                }

                $locked->save();
            });

            if ($rewarded) {
                $parts = [];
                if ($bonusAi > 0) {
                    $parts[] = "{$bonusAi}টি বোনাস AI ক্রেডিট";
                }
                if ($bonusCards > 0) {
                    $parts[] = "{$bonusCards}টি ফ্রি নিউজ কার্ড";
                }
                $rewardText = ! empty($parts) ? implode(' ও ', $parts).' যোগ হয়েছে।' : 'আপনার প্রোফাইল ভেরিফাইড স্কোর অর্জন করেছে।';

                UserNotification::notifyUser(
                    $user->id,
                    'অভিনন্দন! আপনার প্রোফাইল ১০০% সম্পন্ন 🎉',
                    $rewardText,
                    'profile',
                    '/profile'
                );

                if (class_exists(GamificationService::class)) {
                    app(GamificationService::class)->awardEvent(
                        $user->fresh() ?? $user,
                        'profile_100',
                        50,
                        'প্রোফাইল ১০০% সম্পন্ন করার পুরস্কার',
                        'profile_100'
                    );
                }
            }

            $user->refresh();
            $evaluation = $this->evaluate($user);
        } elseif ($user->profile_completed_at !== null) {
            $user->forceFill(['profile_completed_at' => null])->save();
        }

        return [
            'rewarded' => $rewarded,
            'evaluation' => $evaluation,
            'ai_credits' => $bonusAi,
            'free_cards' => $bonusCards,
        ];
    }
}
