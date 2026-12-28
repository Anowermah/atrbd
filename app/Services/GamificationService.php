<?php

namespace App\Services;

use App\Models\GamificationBadge;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserBadge;
use App\Models\UserNotification;
use App\Models\XpTransaction;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class GamificationService
{
    /**
     * Thresholds for levels 1..10. Higher levels add +800 XP per level.
     *
     * @var list<int>
     */
    private const LEVEL_THRESHOLDS = [
        0,    // Lv 1
        100,  // Lv 2
        250,  // Lv 3
        450,  // Lv 4
        700,  // Lv 5
        1000, // Lv 6
        1400, // Lv 7
        1900, // Lv 8
        2500, // Lv 9
        3200, // Lv 10
    ];

    public function maxLevel(): int
    {
        return max(1, min(20, (int) PlatformSetting::get('max_level', 10)));
    }

    public function xpRequiredForLevel(int $level): int
    {
        $level = max(1, $level);
        if ($level <= count(self::LEVEL_THRESHOLDS)) {
            return self::LEVEL_THRESHOLDS[$level - 1];
        }

        return self::LEVEL_THRESHOLDS[count(self::LEVEL_THRESHOLDS) - 1] + (($level - count(self::LEVEL_THRESHOLDS)) * 800);
    }

    public function resolveLevelFromXp(int $xp): int
    {
        $max = $this->maxLevel();
        $level = 1;
        for ($i = 2; $i <= $max; $i++) {
            if ($xp >= $this->xpRequiredForLevel($i)) {
                $level = $i;
            } else {
                break;
            }
        }

        return $level;
    }

    public function levelTitleBn(int $level): string
    {
        return match (true) {
            $level >= 10 => 'লিজেন্ড',
            $level >= 8 => 'মাস্টার',
            $level >= 6 => 'এক্সপার্ট',
            $level >= 4 => 'সক্রিয় প্রো',
            $level >= 2 => 'রাইজিং মেম্বার',
            default => 'নতুন সদস্য',
        };
    }

    /**
     * Award XP (and optionally a matching badge) idempotently.
     */
    public function awardEvent(
        User $user,
        string $eventKey,
        int $points,
        string $descriptionBn,
        ?string $referenceId = null,
        ?string $badgeKey = null
    ): bool {
        if (! Schema::hasColumn('users', 'xp_points') || ! Schema::hasTable('xp_transactions')) {
            return false;
        }

        $trackingEnabled = filter_var(PlatformSetting::get('achievement_tracking_enabled', true), FILTER_VALIDATE_BOOLEAN);
        if (! $trackingEnabled) {
            return false;
        }

        $pointsEnabled = filter_var(PlatformSetting::get('points_system_enabled', true), FILTER_VALIDATE_BOOLEAN);
        $levelsEnabled = filter_var(PlatformSetting::get('level_system_enabled', true), FILTER_VALIDATE_BOOLEAN);
        $badgesEnabled = filter_var(PlatformSetting::get('badges_enabled', true), FILTER_VALIDATE_BOOLEAN);

        $awarded = false;
        $leveledUpTo = null;
        $awardedBadgeName = null;

        DB::transaction(function () use (
            $user,
            $eventKey,
            $points,
            $descriptionBn,
            $referenceId,
            $badgeKey,
            $pointsEnabled,
            $levelsEnabled,
            $badgesEnabled,
            &$awarded,
            &$leveledUpTo,
            &$awardedBadgeName
        ): void {
            $locked = User::whereKey($user->id)->lockForUpdate()->first();
            if (! $locked) {
                return;
            }

            $ref = $referenceId ?? $eventKey;
            $alreadyAwarded = XpTransaction::query()
                ->where('user_id', $locked->id)
                ->where('event_key', $eventKey)
                ->where('reference_id', $ref)
                ->exists();

            if (! $alreadyAwarded && $pointsEnabled && $points > 0) {
                XpTransaction::create([
                    'user_id' => $locked->id,
                    'event_key' => $eventKey,
                    'points' => $points,
                    'description_bn' => $descriptionBn,
                    'reference_id' => $ref,
                    'created_at' => now(),
                ]);

                $oldLevel = (int) ($locked->user_level ?? 1);
                $newXp = (int) ($locked->xp_points ?? 0) + $points;
                $locked->xp_points = $newXp;

                if ($levelsEnabled) {
                    $newLevel = $this->resolveLevelFromXp($newXp);
                    if ($newLevel > $oldLevel) {
                        $locked->user_level = $newLevel;
                        $leveledUpTo = $newLevel;
                    }
                }

                $locked->save();
                $awarded = true;
            }

            $effectiveBadgeKey = $badgeKey ?? $eventKey;
            if ($badgesEnabled && Schema::hasTable('gamification_badges') && Schema::hasTable('user_badges')) {
                $badge = GamificationBadge::where('key', $effectiveBadgeKey)->where('is_active', true)->first();
                if ($badge) {
                    $hasBadge = UserBadge::where('user_id', $locked->id)->where('badge_id', $badge->id)->exists();
                    if (! $hasBadge) {
                        UserBadge::create([
                            'user_id' => $locked->id,
                            'badge_id' => $badge->id,
                            'awarded_at' => now(),
                        ]);
                        $awardedBadgeName = $badge->name_bn;
                        $awarded = true;
                    }
                }

                // Auto-grant Veteran badge when reaching Level 5+
                if ((int) ($locked->user_level ?? 1) >= 5) {
                    $vet = GamificationBadge::where('key', 'streak_veteran')->where('is_active', true)->first();
                    if ($vet && ! UserBadge::where('user_id', $locked->id)->where('badge_id', $vet->id)->exists()) {
                        UserBadge::create([
                            'user_id' => $locked->id,
                            'badge_id' => $vet->id,
                            'awarded_at' => now(),
                        ]);
                    }
                }
            }
        });

        if ($leveledUpTo !== null) {
            UserNotification::notifyUser(
                $user->id,
                "লেভেল আপ! আপনি এখন লেভেল {$leveledUpTo} ({$this->levelTitleBn($leveledUpTo)}) 🎉",
                'ATRBD-তে সক্রিয় থাকার জন্য অভিনন্দন!',
                'profile',
                '/dashboard'
            );
        } elseif ($awardedBadgeName !== null) {
            UserNotification::notifyUser(
                $user->id,
                "নতুন ব্যাজ অর্জন: {$awardedBadgeName} 🏅",
                $descriptionBn,
                'profile',
                '/profile'
            );
        }

        return $awarded;
    }

    /**
     * Grant daily check-in XP once per Asia/Dhaka date.
     */
    public function recordDailyLoginXp(User $user): void
    {
        if (! Schema::hasColumn('users', 'last_daily_xp_at') || ! Schema::hasColumn('users', 'xp_points')) {
            return;
        }

        $today = now('Asia/Dhaka')->toDateString();
        if ($user->last_daily_xp_at?->toDateString() === $today) {
            return;
        }

        $this->awardEvent($user, 'welcome', max(5, (int) PlatformSetting::get('default_badge_points', 10)), 'ATRBD-তে স্বাগতম!', 'welcome', 'welcome');
        $this->awardEvent($user, 'daily_checkin', 5, 'দৈনিক সক্রিয় লগইন বোনাস', $today);

        $user->forceFill(['last_daily_xp_at' => $today])->save();
    }

    /**
     * Build full gamification summary for Dashboard and Profile pages.
     *
     * @return array<string, mixed>
     */
    public function summaryForUser(User $user): array
    {
        $enabled = filter_var(PlatformSetting::get('points_system_enabled', true), FILTER_VALIDATE_BOOLEAN)
            || filter_var(PlatformSetting::get('badges_enabled', true), FILTER_VALIDATE_BOOLEAN)
            || filter_var(PlatformSetting::get('level_system_enabled', true), FILTER_VALIDATE_BOOLEAN);

        $xp = (int) ($user->xp_points ?? 0);
        $maxLevel = $this->maxLevel();
        $level = max(1, min($maxLevel, (int) ($user->user_level ?? $this->resolveLevelFromXp($xp))));
        $currentLevelXp = $this->xpRequiredForLevel($level);
        $nextLevel = $level < $maxLevel ? $level + 1 : null;
        $nextLevelXp = $nextLevel !== null ? $this->xpRequiredForLevel($nextLevel) : $currentLevelXp;
        $span = max(1, $nextLevelXp - $currentLevelXp);
        $progressPercent = $nextLevel === null ? 100 : max(0, min(100, (int) round((($xp - $currentLevelXp) / $span) * 100)));

        $earnedMap = [];
        if (Schema::hasTable('user_badges')) {
            $earnedMap = UserBadge::where('user_id', $user->id)
                ->pluck('awarded_at', 'badge_id')
                ->all();
        }

        $badges = [];
        if (Schema::hasTable('gamification_badges')) {
            $badges = GamificationBadge::where('is_active', true)
                ->orderBy('sort_order')
                ->get()
                ->map(function (GamificationBadge $b) use ($earnedMap): array {
                    $awardedAt = $earnedMap[$b->id] ?? null;

                    return [
                        'id' => $b->id,
                        'key' => $b->key,
                        'name' => $b->name,
                        'name_bn' => $b->name_bn,
                        'description_bn' => $b->description_bn,
                        'category' => $b->category,
                        'icon' => $b->icon,
                        'points' => (int) $b->points,
                        'color' => $b->color,
                        'earned' => $awardedAt !== null,
                        'awarded_at' => $awardedAt ? (string) $awardedAt : null,
                    ];
                })
                ->values()
                ->all();
        }

        $recentXp = [];
        if (Schema::hasTable('xp_transactions')) {
            $recentXp = XpTransaction::where('user_id', $user->id)
                ->latest('created_at')
                ->limit(10)
                ->get(['id', 'event_key', 'points', 'description_bn', 'created_at'])
                ->map(fn (XpTransaction $tx): array => [
                    'id' => $tx->id,
                    'event_key' => $tx->event_key,
                    'points' => (int) $tx->points,
                    'description_bn' => $tx->description_bn,
                    'created_at' => $tx->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
                ->all();
        }

        return [
            'enabled' => $enabled,
            'points_enabled' => filter_var(PlatformSetting::get('points_system_enabled', true), FILTER_VALIDATE_BOOLEAN),
            'badges_enabled' => filter_var(PlatformSetting::get('badges_enabled', true), FILTER_VALIDATE_BOOLEAN),
            'levels_enabled' => filter_var(PlatformSetting::get('level_system_enabled', true), FILTER_VALIDATE_BOOLEAN),
            'xp_points' => $xp,
            'level' => $level,
            'level_title_bn' => $this->levelTitleBn($level),
            'max_level' => $maxLevel,
            'next_level' => $nextLevel,
            'current_level_xp' => $currentLevelXp,
            'next_level_xp' => $nextLevelXp,
            'xp_to_next' => $nextLevel !== null ? max(0, $nextLevelXp - $xp) : 0,
            'progress_percent' => $progressPercent,
            'earned_badges_count' => count(array_filter($badges, fn (array $b): bool => $b['earned'])),
            'total_badges_count' => count($badges),
            'badges' => $badges,
            'recent_xp' => $recentXp,
        ];
    }

    /**
     * Public XP & Level Leaderboard (zero PII leaked).
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function leaderboard(int $limit = 30): Collection
    {
        if (! Schema::hasColumn('users', 'xp_points')) {
            return collect([]);
        }

        return User::query()
            ->where('status', 'active')
            ->where('xp_points', '>', 0)
            ->orderByDesc('xp_points')
            ->orderByDesc('user_level')
            ->limit(max(1, min(100, $limit)))
            ->get(['id', 'name', 'username', 'avatar_url', 'role', 'is_verified', 'xp_points', 'user_level'])
            ->map(function (User $u): array {
                $badgesCount = Schema::hasTable('user_badges')
                    ? UserBadge::where('user_id', $u->id)->count()
                    : 0;

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'username' => $u->username ?: 'member'.$u->id,
                    'avatar_url' => $u->avatar_url,
                    'role' => $u->role,
                    'is_verified' => (bool) $u->is_verified,
                    'xp_points' => (int) ($u->xp_points ?? 0),
                    'user_level' => max(1, (int) ($u->user_level ?? 1)),
                    'level_title_bn' => $this->levelTitleBn(max(1, (int) ($u->user_level ?? 1))),
                    'badges_count' => $badgesCount,
                ];
            })
            ->values();
    }
}
