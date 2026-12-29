<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\CreatorFollow;
use App\Models\DesignResource;
use App\Models\GamificationBadge;
use App\Models\User;
use App\Models\UserBadge;
use App\Services\GamificationService;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class PublicProfileController extends Controller
{
    /**
     * Public shareable user / creator profile page (/@{username}).
     * Exposes strictly non-PII fields only.
     */
    public function show(string $username, GamificationService $gamification): Response
    {
        $clean = ltrim(trim($username), '@');
        $user = User::query()
            ->where('username', $clean)
            ->where('status', 'active')
            ->firstOrFail([
                'id',
                'name',
                'username',
                'avatar_url',
                'bio',
                'district',
                'designation',
                'organization',
                'social_links',
                'role',
                'is_verified',
                'xp_points',
                'user_level',
                'created_at',
            ]);

        $safeSocials = [];
        $rawSocials = is_array($user->social_links) ? $user->social_links : [];
        foreach (['facebook', 'website', 'youtube', 'instagram', 'linkedin', 'behance'] as $key) {
            $val = trim((string) ($rawSocials[$key] ?? ''));
            if ($val === '') {
                continue;
            }
            if (! preg_match('/^https?:\/\//i', $val)) {
                $val = 'https://'.ltrim($val, '/');
            }
            if (filter_var($val, FILTER_VALIDATE_URL) && preg_match('/^https?:\/\//i', $val)) {
                $safeSocials[$key] = $val;
            }
        }
        $wa = preg_replace('/\D+/', '', (string) ($rawSocials['whatsapp'] ?? '')) ?? '';
        if (strlen($wa) === 11 && str_starts_with($wa, '01')) {
            $safeSocials['whatsapp'] = 'https://wa.me/88'.$wa;
        } elseif (strlen($wa) >= 10 && strlen($wa) <= 15) {
            $safeSocials['whatsapp'] = 'https://wa.me/'.$wa;
        }

        $campaigns = Campaign::query()
            ->where('creator_id', $user->id)
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->with('category:id,name,name_bn,slug')
            ->latest()
            ->limit(24)
            ->get(['id', 'title', 'title_bn', 'slug', 'frame_url', 'thumbnail_url', 'category_id', 'supporters_count', 'views_count', 'is_premium', 'price']);

        $totalSupporters = (int) Campaign::where('creator_id', $user->id)
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->sum('supporters_count');

        $resources = Schema::hasTable('design_resources')
            ? DesignResource::query()
                ->where('user_id', $user->id)
                ->where('status', 'published')
                ->latest()
                ->limit(12)
                ->get(['id', 'title', 'title_bn', 'slug', 'category', 'file_format', 'preview_url', 'is_premium', 'price', 'downloads_count'])
            : collect([]);

        $followersCount = Schema::hasTable('creator_follows')
            ? CreatorFollow::where('creator_id', $user->id)->count()
            : 0;
        $isFollowing = Auth::check() && Schema::hasTable('creator_follows')
            ? CreatorFollow::where('follower_id', Auth::id())->where('creator_id', $user->id)->exists()
            : false;

        $earnedBadges = [];
        if (Schema::hasTable('user_badges') && Schema::hasTable('gamification_badges')) {
            $badgeIds = UserBadge::where('user_id', $user->id)->pluck('badge_id')->all();
            if (! empty($badgeIds)) {
                $earnedBadges = GamificationBadge::whereIn('id', $badgeIds)
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->get(['id', 'key', 'name_bn', 'description_bn', 'icon', 'points'])
                    ->all();
            }
        }

        $level = max(1, (int) ($user->user_level ?? 1));
        $profileUrl = url('/@'.$user->username);

        return Inertia::render('Creators/Show', [
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'avatar_url' => $user->avatar_url,
                'bio' => $user->bio,
                'district' => $user->district,
                'designation' => $user->designation,
                'organization' => $user->organization,
                'social_links' => $safeSocials,
                'role' => $user->role,
                'is_verified' => (bool) $user->is_verified,
                'is_creator' => $user->isCreator(),
                'xp_points' => (int) ($user->xp_points ?? 0),
                'user_level' => $level,
                'level_title_bn' => $gamification->levelTitleBn($level),
                'joined_label' => $user->created_at?->setTimezone('Asia/Dhaka')->format('M Y'),
                'profile_url' => $profileUrl,
            ],
            'stats' => [
                'campaigns_count' => $campaigns->count(),
                'resources_count' => $resources->count(),
                'supporters_sum' => $totalSupporters,
                'followers_count' => $followersCount,
                'badges_count' => count($earnedBadges),
            ],
            'isFollowing' => $isFollowing,
            'badges' => $earnedBadges,
            'campaigns' => $campaigns,
            'resources' => $resources,
        ]);
    }
}
