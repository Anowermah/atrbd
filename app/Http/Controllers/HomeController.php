<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\Category;
use App\Models\HeroSlide;
use App\Models\PlatformSetting;
use App\Models\TutorialVideo;
use App\Services\PlatformStarterDataService;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index()
    {
        $categories = Category::withCount(['campaigns' => function ($q) {
            $q->where('status', 'published')->where('visibility', 'public');
        }])
            ->orderBy('order')
            ->get();

        $primarySection = (string) PlatformSetting::get('home_primary_section', 'latest');
        if (! in_array($primarySection, ['latest', 'trending'], true)) {
            $primarySection = 'latest';
        }
        $latestLimit = max(4, min(24, (int) PlatformSetting::get('home_latest_limit', 8)));
        $trendingLimit = max(4, min(16, (int) PlatformSetting::get('home_trending_limit', 8)));
        $featuredLimit = max(4, min(16, (int) PlatformSetting::get('home_featured_limit', 8)));
        $deduplicate = (bool) PlatformSetting::get('home_deduplicate_sections', true);

        $hasPinnedColumn = Schema::hasColumn('campaigns', 'is_pinned');

        // 1. Latest / Newest Frames (Pinned first, then newest created_at/id — fetch extra pool for instant homepage category tabs)
        $latestQuery = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public');
        if ($hasPinnedColumn) {
            $latestQuery->orderByDesc('is_pinned');
        }
        $recentCampaigns = $latestQuery
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->take(max(24, $latestLimit))
            ->get();

        // 2. Trending Campaigns (ordered by supporters_count, tie-broken by newest)
        $trendingQuery = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where('is_trending', true);
        if ($hasPinnedColumn) {
            $trendingQuery->orderByDesc('is_pinned');
        }
        $trendingCampaigns = $trendingQuery
            ->orderByDesc('supporters_count')
            ->orderByDesc('created_at')
            ->take($trendingLimit)
            ->get();

        // 3. Featured Campaigns (optionally deduplicated from Trending so cards don't repeat across rows)
        $featuredQuery = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where('is_featured', true);
        if ($deduplicate && $trendingCampaigns->isNotEmpty()) {
            $featuredQuery->whereNotIn('id', $trendingCampaigns->pluck('id')->all());
        }
        $featuredCampaigns = $featuredQuery
            ->orderByDesc('created_at')
            ->orderByDesc('supporters_count')
            ->take($featuredLimit)
            ->get();

        // Fallback if deduplication emptied featured completely
        if ($featuredCampaigns->isEmpty() && $deduplicate) {
            $featuredCampaigns = Campaign::with(['creator', 'category'])
                ->where('status', 'published')
                ->where('visibility', 'public')
                ->where('is_featured', true)
                ->orderByDesc('created_at')
                ->take($featuredLimit)
                ->get();
        }

        $totalSupporters = CampaignSupporter::count() + 54000;
        $totalCampaigns = Campaign::where('status', 'published')->count();

        // Safe defensive loading for hero slides
        try {
            HeroSlide::ensureTableExists();
            $heroSlides = Schema::hasTable('hero_slides')
                ? HeroSlide::active()->get()
                : collect([]);
        } catch (\Throwable $e) {
            $heroSlides = collect([]);
        }

        // Community Showcase Supporters for Homepage Live Feed
        $communitySupporters = [];
        if (Schema::hasTable('campaign_supporters') && (bool) PlatformSetting::get('home_show_community_wall', true)) {
            try {
                $communitySupporters = CampaignSupporter::where('status', 'published')
                    ->whereNotNull('photo_url')
                    ->where('photo_url', '!=', '')
                    ->with(['campaign:id,title,title_bn,slug,thumbnail_url,frame_url'])
                    ->whereHas('campaign', function ($q) {
                        $q->where('status', 'published');
                    })
                    ->latest()
                    ->take(12)
                    ->get()
                    ->map(function ($s) {
                        return [
                            'id' => $s->id,
                            'supporter_name' => $s->supporter_name ?: 'Anonymous Supporter',
                            'photo_url' => $s->photo_url,
                            'likes_count' => (int) ($s->likes_count ?? 0),
                            'campaign_title' => $s->campaign ? ($s->campaign->title_bn ?: $s->campaign->title) : 'Campaign',
                            'campaign_slug' => $s->campaign ? $s->campaign->slug : '',
                            'time_ago' => $s->created_at ? $s->created_at->diffForHumans() : 'Recently',
                        ];
                    });
            } catch (\Throwable $e) {
                $communitySupporters = [];
            }
        }

        $editorsChoiceCampaigns = [];
        if (Schema::hasColumn('campaigns', 'is_editors_choice')) {
            $editorsChoiceCampaigns = Campaign::with(['creator', 'category'])
                ->where('status', 'published')
                ->where('visibility', 'public')
                ->where('is_editors_choice', true)
                ->orderByDesc('created_at')
                ->orderByDesc('supporters_count')
                ->take(4)
                ->get();
        }

        $tutorialsEnabled = (bool) PlatformSetting::get('tutorials_enabled', true);
        $tutorialsShowOnHome = (bool) PlatformSetting::get('tutorials_show_on_home', true);
        $tutorialsHomeLimit = max(1, min(12, (int) PlatformSetting::get('tutorials_home_limit', 3)));
        $tutorialSectionTitle = (string) PlatformSetting::get('tutorials_home_title', 'ভিডিও টিউটোরিয়াল ও গাইড');

        $tutorialVideos = [];
        try {
            if ($tutorialsEnabled && $tutorialsShowOnHome && Schema::hasTable('tutorial_videos')) {
                PlatformStarterDataService::ensureTutorials();
                $tutorialVideos = TutorialVideo::where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderByDesc('id')
                    ->take($tutorialsHomeLimit)
                    ->get();
            }
        } catch (\Throwable $e) {
            $tutorialVideos = [];
        }

        return Inertia::render('Home', [
            'categories' => $categories,
            'trendingCampaigns' => $trendingCampaigns,
            'featuredCampaigns' => $featuredCampaigns,
            'recentCampaigns' => $recentCampaigns,
            'editorsChoiceCampaigns' => $editorsChoiceCampaigns,
            'tutorialVideos' => $tutorialVideos,
            'tutorialSectionTitle' => $tutorialSectionTitle,
            'heroSlides' => $heroSlides,
            'communitySupporters' => $communitySupporters,
            'homeConfig' => [
                'primary_section' => $primarySection,
                'latest_limit' => $latestLimit,
                'show_latest' => (bool) PlatformSetting::get('home_show_latest', true),
                'show_trending' => (bool) PlatformSetting::get('home_show_trending', true),
                'show_featured' => (bool) PlatformSetting::get('home_show_featured', true),
                'show_editors_choice' => (bool) PlatformSetting::get('home_show_editors_choice', true),
                'show_community_wall' => (bool) PlatformSetting::get('home_show_community_wall', true),
            ],
            'stats' => [
                'totalSupporters' => $totalSupporters,
                'totalCampaigns' => $totalCampaigns,
            ],
        ]);
    }
}
