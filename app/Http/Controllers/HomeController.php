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
        $categories = Category::withCount('campaigns')
            ->orderBy('order')
            ->get();

        $trendingCampaigns = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where('is_trending', true)
            ->orderByDesc('supporters_count')
            ->take(6)
            ->get();

        $featuredCampaigns = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where('is_featured', true)
            ->orderByDesc('supporters_count')
            ->take(6)
            ->get();

        $recentCampaigns = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->latest()
            ->take(6)
            ->get();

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
        if (Schema::hasTable('campaign_supporters')) {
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
                ->orderByDesc('supporters_count')
                ->take(3)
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
            'stats' => [
                'totalSupporters' => $totalSupporters,
                'totalCampaigns' => $totalCampaigns,
            ],
        ]);
    }
}
