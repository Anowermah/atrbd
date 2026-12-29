<?php

namespace App\Services;

use App\Models\GamificationBadge;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserBadge;
use App\Models\UserNotification;
use App\Models\XpTransaction;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class GamificationService
{
    public const LEADERBOARD_CACHE_KEY = 'gamification:xp_leaderboard:v1';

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

        if ($awarded) {
            Cache::forget(self::LEADERBOARD_CACHE_KEY);
        }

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
     * Grant daily check-in XP once per Asia/Dhaka date and track consecutive login streaks.
     */
    public function recordDailyLoginXp(User $user): void
    {
        if (! Schema::hasColumn('users', 'last_daily_xp_at') || ! Schema::hasColumn('users', 'xp_points')) {
            return;
        }

        $today = now('Asia/Dhaka')->toDateString();
        $lastDate = $user->last_daily_xp_at?->toDateString();
        if ($lastDate === $today) {
            return;
        }

        $this->awardEvent($user, 'welcome', max(5, (int) PlatformSetting::get('default_badge_points', 10)), 'ATRBD-তে স্বাগতম!', 'welcome', 'welcome');
        $this->awardEvent($user, 'daily_checkin', 5, 'দৈনিক সক্রিয় লগইন বোনাস', $today);

        $updates = ['last_daily_xp_at' => $today];
        if (Schema::hasColumn('users', 'login_streak')) {
            $yesterday = now('Asia/Dhaka')->subDay()->toDateString();
            $streak = $lastDate === $yesterday ? ((int) ($user->login_streak ?? 0) + 1) : 1;
            $longest = max((int) ($user->longest_streak ?? 0), $streak);
            $updates['login_streak'] = $streak;
            $updates['longest_streak'] = $longest;

            if ($streak > 0 && $streak % 7 === 0) {
                $this->awardEvent(
                    $user->fresh() ?? $user,
                    'streak_7',
                    50,
                    "টানা {$streak} দিন লগইন স্ট্রিক বোনাস!",
                    "streak_{$today}",
                    'streak_7'
                );
            }
        }

        $user->forceFill($updates)->save();
    }

    /**
     * Available XP redemption rewards catalog.
     *
     * @return list<array{key: string, label_bn: string, desc_bn: string, cost_xp: int}>
     */
    public function rewardCatalog(): array
    {
        return [
            [
                'key' => 'ai_5',
                'label_bn' => '৫টি AI ক্রেডিট',
                'desc_bn' => 'AI স্টুডিও ও ডিজাইনের জন্য বোনাস ক্রেডিট',
                'cost_xp' => 200,
            ],
            [
                'key' => 'cards_5',
                'label_bn' => '৫টি ফ্রি নিউজ কার্ড',
                'desc_bn' => 'ওয়াটারমার্ক ছাড়া নিউজ কার্ড তৈরির কোটা',
                'cost_xp' => 300,
            ],
            [
                'key' => 'pro_combo',
                'label_bn' => '২০ AI ক্রেডিট + ১০ নিউজ কার্ড',
                'desc_bn' => 'সক্রিয় সদস্যদের জন্য মেগা কম্বো প্যাক',
                'cost_xp' => 800,
            ],
        ];
    }

    /**
     * Atomically redeem XP points for an eligible reward item.
     *
     * @return array{ok: bool, message: string}
     */
    public function redeemReward(User $user, string $rewardKey): array
    {
        if (! Schema::hasColumn('users', 'xp_points') || ! Schema::hasTable('xp_transactions')) {
            return ['ok' => false, 'message' => 'XP রিওয়ার্ড সিস্টেম এখনো প্রস্তুত নয়।'];
        }

        $catalog = collect($this->rewardCatalog())->keyBy('key');
        $reward = $catalog->get($rewardKey);
        if (! $reward) {
            return ['ok' => false, 'message' => 'অবৈধ রিওয়ার্ড নির্বাচিত হয়েছে।'];
        }

        $cost = (int) $reward['cost_xp'];
        $insufficient = false;

        DB::transaction(function () use ($user, $rewardKey, $cost, $reward, &$insufficient): void {
            $locked = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            if ((int) ($locked->xp_points ?? 0) < $cost) {
                $insufficient = true;

                return;
            }

            $locked->xp_points = (int) $locked->xp_points - $cost;

            if ($rewardKey === 'ai_5' && Schema::hasColumn('users', 'ai_bonus_credits')) {
                $locked->ai_bonus_credits = (int) ($locked->ai_bonus_credits ?? 0) + 5;
            } elseif ($rewardKey === 'cards_5' && Schema::hasColumn('users', 'free_news_cards_remaining')) {
                $locked->free_news_cards_remaining = (int) ($locked->free_news_cards_remaining ?? 0) + 5;
            } elseif ($rewardKey === 'pro_combo') {
                if (Schema::hasColumn('users', 'ai_bonus_credits')) {
                    $locked->ai_bonus_credits = (int) ($locked->ai_bonus_credits ?? 0) + 20;
                }
                if (Schema::hasColumn('users', 'free_news_cards_remaining')) {
                    $locked->free_news_cards_remaining = (int) ($locked->free_news_cards_remaining ?? 0) + 10;
                }
            }

            $locked->save();

            XpTransaction::create([
                'user_id' => $locked->id,
                'event_key' => 'redeem_'.$rewardKey,
                'points' => -$cost,
                'description_bn' => 'রিওয়ার্ড রিডিম: '.$reward['label_bn'],
                'reference_id' => 'redeem_'.uniqid(),
                'created_at' => now(),
            ]);
        });

        if ($insufficient) {
            return ['ok' => false, 'message' => "পর্যাপ্ত XP নেই। এই রিওয়ার্ডের জন্য {$cost} XP প্রয়োজন।"];
        }

        Cache::forget(self::LEADERBOARD_CACHE_KEY);

        UserNotification::notifyUser(
            $user->id,
            "রিওয়ার্ড আনলক হয়েছে: {$reward['label_bn']} 🎉",
            "{$cost} XP খরচ করে {$reward['label_bn']} আপনার অ্যাকাউন্টে যোগ করা হয়েছে।",
            'profile',
            '/dashboard'
        );

        return ['ok' => true, 'message' => "অভিনন্দন! {$reward['label_bn']} সফলভাবে আপনার অ্যাকাউন্টে যোগ হয়েছে!"];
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
            'login_streak' => (int) ($user->login_streak ?? 0),
            'longest_streak' => (int) ($user->longest_streak ?? 0),
            'rewards' => $this->rewardCatalog(),
            'earned_badges_count' => count(array_filter($badges, fn (array $b): bool => $b['earned'])),
            'total_badges_count' => count($badges),
            'badges' => $badges,
            'recent_xp' => $recentXp,
        ];
    }

    /**
     * SQL expression computing each user's lifetime earned XP (positive XP transactions or current balance, whichever is higher).
     */
    private function lifetimeXpSqlExpression(bool $hasTransactions): string
    {
        if (! $hasTransactions) {
            return 'COALESCE(users.xp_points, 0)';
        }

        $earnedSub = 'COALESCE((SELECT SUM(xp_tx.points) FROM xp_transactions AS xp_tx WHERE xp_tx.user_id = users.id AND xp_tx.points > 0), 0)';

        return "CASE WHEN {$earnedSub} > COALESCE(users.xp_points, 0) THEN {$earnedSub} ELSE COALESCE(users.xp_points, 0) END";
    }

    /**
     * Clear the cached XP leaderboard.
     */
    public function clearLeaderboardCache(): void
    {
        Cache::forget(self::LEADERBOARD_CACHE_KEY);
    }

    /**
     * Public XP & Level Leaderboard ordered by lifetime earned XP (zero PII leaked, single SQL query).
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function leaderboard(int $limit = 30, string $search = ''): Collection
    {
        if (! Schema::hasColumn('users', 'xp_points')) {
            return collect([]);
        }

        $safeLimit = max(1, min(100, $limit));
        $trimmedSearch = trim($search);

        $ranked = Cache::remember(self::LEADERBOARD_CACHE_KEY, 60, function (): array {
            $hasTransactions = Schema::hasTable('xp_transactions');
            $hasUserBadges = Schema::hasTable('user_badges');
            $lifetimeExpr = $this->lifetimeXpSqlExpression($hasTransactions);
            $badgesSub = $hasUserBadges
                ? '(SELECT COUNT(*) FROM user_badges WHERE user_badges.user_id = users.id)'
                : '0';

            return User::query()
                ->where('status', 'active')
                ->whereRaw("{$lifetimeExpr} > 0")
                ->select(['id', 'name', 'username', 'avatar_url', 'role', 'is_verified', 'xp_points', 'user_level'])
                ->selectRaw("{$lifetimeExpr} as lifetime_xp")
                ->selectRaw("{$badgesSub} as badges_count")
                ->orderByDesc('lifetime_xp')
                ->orderByDesc('user_level')
                ->orderBy('id')
                ->limit(250)
                ->get()
                ->values()
                ->map(function (User $u, int $index): array {
                    $username = trim((string) ($u->username ?? ''));
                    $level = max(1, (int) ($u->user_level ?? 1));

                    return [
                        'id' => $u->id,
                        'rank' => $index + 1,
                        'name' => $u->name ?: 'সদস্য',
                        'username' => $username !== '' ? $username : null,
                        'avatar_url' => $u->avatar_url,
                        'role' => $u->role,
                        'is_verified' => (bool) $u->is_verified,
                        'xp_points' => (int) ($u->xp_points ?? 0),
                        'lifetime_xp' => (int) ($u->getAttribute('lifetime_xp') ?? $u->xp_points ?? 0),
                        'user_level' => $level,
                        'level_title_bn' => $this->levelTitleBn($level),
                        'badges_count' => (int) ($u->getAttribute('badges_count') ?? 0),
                    ];
                })
                ->all();
        });

        $collection = collect($ranked);

        if ($trimmedSearch !== '') {
            $terms = collect(app(SmartSearchService::class)->expandQuery($trimmedSearch)['allTerms'] ?? [$trimmedSearch])
                ->map(fn (string $t): string => mb_strtolower(trim($t)))
                ->filter()
                ->values()
                ->all();

            $collection = $collection->filter(function (array $row) use ($terms): bool {
                $haystack = mb_strtolower(($row['name'] ?? '').' '.($row['username'] ?? '').' '.($row['level_title_bn'] ?? ''));
                foreach ($terms as $term) {
                    if (mb_strpos($haystack, $term) !== false) {
                        return true;
                    }
                }

                return false;
            });

            if ($collection->isEmpty()) {
                $hasTransactions = Schema::hasTable('xp_transactions');
                $hasUserBadges = Schema::hasTable('user_badges');
                $lifetimeExpr = $this->lifetimeXpSqlExpression($hasTransactions);
                $badgesSub = $hasUserBadges
                    ? '(SELECT COUNT(*) FROM user_badges WHERE user_badges.user_id = users.id)'
                    : '0';

                $fallbackRows = User::query()
                    ->where('status', 'active')
                    ->whereRaw("{$lifetimeExpr} > 0")
                    ->where(function ($q) use ($terms): void {
                        foreach ($terms as $term) {
                            $q->orWhere('name', 'like', "%{$term}%")
                                ->orWhere('username', 'like', "%{$term}%");
                        }
                    })
                    ->select(['id', 'name', 'username', 'avatar_url', 'role', 'is_verified', 'xp_points', 'user_level'])
                    ->selectRaw("{$lifetimeExpr} as lifetime_xp")
                    ->selectRaw("{$badgesSub} as badges_count")
                    ->orderByDesc('lifetime_xp')
                    ->orderByDesc('user_level')
                    ->orderBy('id')
                    ->limit($safeLimit)
                    ->get();

                return $fallbackRows->map(function (User $u) use ($lifetimeExpr): array {
                    $username = trim((string) ($u->username ?? ''));
                    $level = max(1, (int) ($u->user_level ?? 1));
                    $lifetimeXp = (int) ($u->getAttribute('lifetime_xp') ?? $u->xp_points ?? 0);
                    $ahead = User::query()
                        ->where('status', 'active')
                        ->whereRaw(
                            "({$lifetimeExpr} > ?) OR ({$lifetimeExpr} = ? AND COALESCE(users.user_level, 1) > ?) OR ({$lifetimeExpr} = ? AND COALESCE(users.user_level, 1) = ? AND users.id < ?)",
                            [$lifetimeXp, $lifetimeXp, $level, $lifetimeXp, $level, $u->id]
                        )
                        ->count();

                    return [
                        'id' => $u->id,
                        'rank' => $ahead + 1,
                        'name' => $u->name ?: 'সদস্য',
                        'username' => $username !== '' ? $username : null,
                        'avatar_url' => $u->avatar_url,
                        'role' => $u->role,
                        'is_verified' => (bool) $u->is_verified,
                        'xp_points' => (int) ($u->xp_points ?? 0),
                        'lifetime_xp' => $lifetimeXp,
                        'user_level' => $level,
                        'level_title_bn' => $this->levelTitleBn($level),
                        'badges_count' => (int) ($u->getAttribute('badges_count') ?? 0),
                    ];
                })->values();
            }
        }

        return $collection->take($safeLimit)->values();
    }

    /**
     * Compute a specific active user's true rank on the lifetime XP leaderboard.
     *
     * @return array<string, mixed>|null
     */
    public function rankForUser(User $user): ?array
    {
        if (! Schema::hasColumn('users', 'xp_points') || $user->status !== 'active') {
            return null;
        }

        $hasTransactions = Schema::hasTable('xp_transactions');
        $hasUserBadges = Schema::hasTable('user_badges');
        $earned = $hasTransactions
            ? (int) XpTransaction::where('user_id', $user->id)->where('points', '>', 0)->sum('points')
            : 0;
        $lifetimeXp = max($earned, (int) ($user->xp_points ?? 0));

        if ($lifetimeXp <= 0) {
            return null;
        }

        $level = max(1, (int) ($user->user_level ?? 1));
        $lifetimeExpr = $this->lifetimeXpSqlExpression($hasTransactions);
        $ahead = User::query()
            ->where('status', 'active')
            ->whereRaw(
                "({$lifetimeExpr} > ?) OR ({$lifetimeExpr} = ? AND COALESCE(users.user_level, 1) > ?) OR ({$lifetimeExpr} = ? AND COALESCE(users.user_level, 1) = ? AND users.id < ?)",
                [$lifetimeXp, $lifetimeXp, $level, $lifetimeXp, $level, $user->id]
            )
            ->count();

        $badgesCount = $hasUserBadges ? UserBadge::where('user_id', $user->id)->count() : 0;
        $username = trim((string) ($user->username ?? ''));

        return [
            'id' => $user->id,
            'rank' => $ahead + 1,
            'name' => $user->name ?: 'সদস্য',
            'username' => $username !== '' ? $username : null,
            'avatar_url' => $user->avatar_url,
            'role' => $user->role,
            'is_verified' => (bool) $user->is_verified,
            'xp_points' => (int) ($user->xp_points ?? 0),
            'lifetime_xp' => $lifetimeXp,
            'user_level' => $level,
            'level_title_bn' => $this->levelTitleBn($level),
            'badges_count' => $badgesCount,
        ];
    }
}
