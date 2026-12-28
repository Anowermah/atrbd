<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\HeroSlide;
use App\Models\NewsCardTemplate;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\TutorialVideo;
use App\Services\PlatformStarterDataService;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index()
    {
        $builder = function (): array {
            return $this->buildHomePayload();
        };

        $payload = app()->runningUnitTests()
            ? $builder()
            : Cache::remember('home:payload:v1', 60, $builder);

        return Inertia::render('Home', $payload);
    }

    /**
     * Build homepage payload once per cache window with fast WebP thumb_url values.
     *
     * @return array<string, mixed>
     */
    private function buildHomePayload(): array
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

        // Community Showcase Supporters for Homepage Live Feed (Privacy-safe, file-verified, deduplicated & Bengali-localized)
        $communitySupporters = [];
        $communityLimit = max(4, min(24, (int) PlatformSetting::get('home_community_limit', 12)));
        if (Schema::hasTable('campaign_supporters') && (bool) PlatformSetting::get('home_show_community_wall', true)) {
            try {
                $rawSupporters = CampaignSupporter::where('status', 'published')
                    ->whereNotNull('photo_url')
                    ->where('photo_url', '!=', '')
                    ->with(['campaign:id,title,title_bn,slug,thumbnail_url,frame_url'])
                    ->whereHas('campaign', function ($q) {
                        $q->where('status', 'published')
                            ->where('visibility', 'public')
                            ->where(function ($sq) {
                                $sq->whereNull('enable_showcase')->orWhere('enable_showcase', true);
                            });
                    })
                    ->orderByDesc('is_featured')
                    ->orderByDesc('created_at')
                    ->orderByDesc('id')
                    ->take(48)
                    ->get();

                $seenUserCampaign = [];
                $cleaned = [];
                foreach ($rawSupporters as $s) {
                    $resolvedUrl = $this->resolveExistingSupporterPhoto((string) $s->photo_url);
                    if ($resolvedUrl === null) {
                        continue;
                    }

                    // Prevent same user/name flooding the homepage feed with repeat test downloads on the same frame
                    $rawName = trim((string) ($s->supporter_name ?? ''));
                    $isAnon = $rawName === '' || strcasecmp($rawName, 'Anonymous Supporter') === 0;
                    $displayName = $isAnon ? 'সম্মানিত ব্যবহারকারী' : $rawName;
                    $dedupKey = ($s->user_id ? 'u:'.$s->user_id : 'n:'.mb_strtolower($displayName)).'|c:'.$s->campaign_id;
                    if (! $s->is_featured && isset($seenUserCampaign[$dedupKey])) {
                        continue;
                    }
                    $seenUserCampaign[$dedupKey] = true;

                    $cleaned[] = [
                        'id' => $s->id,
                        'campaign_id' => $s->campaign_id,
                        'supporter_name' => $displayName,
                        'photo_url' => $resolvedUrl,
                        'thumb_url' => MediaThumbnailController::url($resolvedUrl, 360),
                        'likes_count' => (int) ($s->likes_count ?? 0),
                        'is_featured' => (bool) ($s->is_featured ?? false),
                        'campaign_title' => $s->campaign ? ($s->campaign->title_bn ?: $s->campaign->title) : 'Campaign',
                        'campaign_slug' => $s->campaign ? $s->campaign->slug : '',
                        'time_ago' => $this->banglaDiffForHumans($s->created_at),
                        'time_ago_en' => $s->created_at ? $s->created_at->diffForHumans() : 'Recently',
                        'created_ts' => $s->created_at ? $s->created_at->timestamp : 0,
                    ];

                    if (count($cleaned) >= $communityLimit) {
                        break;
                    }
                }
                $communitySupporters = $cleaned;
            } catch (\Throwable $e) {
                $communitySupporters = [];
            }
        }

        $homeLayoutTemplate = PlatformSetting::resolvedHomeLayoutTemplate();
        $homeSections = PlatformSetting::resolvedHomeSections();
        $showroomLimit = $latestLimit;
        foreach ($homeSections as $sec) {
            if (($sec['key'] ?? '') === 'frames_showroom') {
                $showroomLimit = max(4, min(24, (int) ($sec['item_limit'] ?? $latestLimit)));
                break;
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
                ->take($showroomLimit)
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

        // Active Public Polls preview (defensive & cached inside home:payload:v1)
        $activePolls = [];
        $pollsCount = 0;
        try {
            if ((bool) PlatformSetting::get('polls_enabled', true) && Schema::hasTable('polls')) {
                $pollQuery = Poll::where('is_active', true)
                    ->where(function ($q) {
                        $q->whereNull('closes_at')->orWhere('closes_at', '>', now());
                    });
                $pollsCount = (clone $pollQuery)->count();
                $activePolls = $pollQuery
                    ->orderByDesc('total_votes')
                    ->orderByDesc('id')
                    ->take(4)
                    ->get(['id', 'question', 'question_bn', 'slug', 'category', 'options', 'total_votes', 'closes_at'])
                    ->toArray();
            }
        } catch (\Throwable $e) {
            $activePolls = [];
            $pollsCount = 0;
        }

        // Lightweight Ecosystem Stats for Homepage Bento Showcase
        $newsTemplatesCount = 0;
        $resourcesCount = 0;
        $creatorsCount = 0;
        try {
            if (Schema::hasTable('news_card_templates')) {
                $newsTemplatesCount = NewsCardTemplate::where('is_active', true)->count();
            }
            if (Schema::hasTable('design_resources')) {
                $resourcesCount = DesignResource::where('status', 'published')->count();
            }
            if (Schema::hasTable('campaigns')) {
                $creatorsCount = Campaign::where('status', 'published')->distinct('creator_id')->count('creator_id');
            }
        } catch (\Throwable $e) {
            // Keep zero defaults on partial schemas
        }

        $heroSlidesPayload = collect($heroSlides)->map(function ($slide) {
            $arr = is_array($slide) ? $slide : $slide->toArray();
            $mainRaw = (string) ($arr['image_url'] ?? '');
            $secRaw = (string) ($arr['secondary_image_url'] ?? '');
            $arr['thumb_url'] = $mainRaw !== '' ? MediaThumbnailController::url($mainRaw, 640) : null;
            $arr['secondary_thumb_url'] = $secRaw !== '' ? MediaThumbnailController::url($secRaw, 640) : null;

            return $arr;
        })->all();

        $attachThumbs = function ($items) {
            return collect($items)->map(function ($c) {
                $arr = is_array($c) ? $c : $c->toArray();
                $raw = $arr['thumbnail_url'] ?? $arr['frame_url'] ?? '';
                $arr['thumb_url'] = MediaThumbnailController::url($raw, 480);

                return $arr;
            })->all();
        };

        return [
            'categories' => $categories->toArray(),
            'trendingCampaigns' => $attachThumbs($trendingCampaigns),
            'featuredCampaigns' => $attachThumbs($featuredCampaigns),
            'recentCampaigns' => $attachThumbs($recentCampaigns),
            'editorsChoiceCampaigns' => $attachThumbs($editorsChoiceCampaigns),
            'tutorialVideos' => is_array($tutorialVideos) ? $tutorialVideos : $tutorialVideos->toArray(),
            'tutorialSectionTitle' => $tutorialSectionTitle,
            'activePolls' => $activePolls,
            'heroSlides' => $heroSlidesPayload,
            'communitySupporters' => $communitySupporters,
            'homeLayoutTemplate' => $homeLayoutTemplate,
            'homeSections' => $homeSections,
            'homeConfig' => [
                'primary_section' => $primarySection,
                'latest_limit' => $latestLimit,
                'show_latest' => (bool) PlatformSetting::get('home_show_latest', true),
                'show_trending' => (bool) PlatformSetting::get('home_show_trending', true),
                'show_featured' => (bool) PlatformSetting::get('home_show_featured', true),
                'show_editors_choice' => (bool) PlatformSetting::get('home_show_editors_choice', true),
                'show_community_wall' => (bool) PlatformSetting::get('home_show_community_wall', true),
            ],
            'ecosystemStats' => [
                'newsTemplates' => $newsTemplatesCount,
                'resourcesCount' => $resourcesCount,
                'creatorsCount' => $creatorsCount,
                'pollsCount' => $pollsCount,
                'toolsCount' => 14,
            ],
            'stats' => [
                'totalSupporters' => $totalSupporters,
                'totalCampaigns' => $totalCampaigns,
            ],
        ];
    }

    /**
     * Verify supporter photo exists on disk (auto-syncing storage/app/public -> public/storage on cPanel).
     */
    private function resolveExistingSupporterPhoto(string $rawUrl): ?string
    {
        $clean = trim($rawUrl);
        if ($clean === '') {
            return null;
        }
        if (str_starts_with($clean, 'http://') || str_starts_with($clean, 'https://')) {
            return $clean;
        }

        $normalized = str_starts_with($clean, '/') ? $clean : '/'.$clean;
        if (str_starts_with($normalized, '/storage/')) {
            $rel = ltrim(substr($normalized, strlen('/storage/')), '/');
            if ($rel === '' || str_contains($rel, '..')) {
                return null;
            }
            $pubPath = public_path('storage/'.$rel);
            $storagePath = storage_path('app/public/'.$rel);

            if (is_file($pubPath)) {
                return $normalized;
            }
            if (is_file($storagePath)) {
                $pubDir = dirname($pubPath);
                if (! is_dir($pubDir)) {
                    @mkdir($pubDir, 0755, true);
                }
                @copy($storagePath, $pubPath);
                @chmod($pubPath, 0644);

                return $normalized;
            }

            return null;
        }

        return is_file(public_path(ltrim($normalized, '/'))) ? $normalized : null;
    }

    /**
     * Friendly Bengali relative time string for homepage Live Community Feed.
     */
    private function banglaDiffForHumans(?CarbonInterface $dt): string
    {
        if (! $dt) {
            return 'সম্প্রতি';
        }
        $diff = max(0, now()->timestamp - $dt->timestamp);
        $toBn = fn (int $n): string => strtr((string) $n, ['0' => '০', '1' => '১', '2' => '২', '3' => '৩', '4' => '৪', '5' => '৫', '6' => '৬', '7' => '৭', '8' => '৮', '9' => '৯']);

        if ($diff < 60) {
            return 'এইমাত্র';
        }
        if ($diff < 3600) {
            return $toBn((int) floor($diff / 60)).' মিনিট আগে';
        }
        if ($diff < 86400) {
            return $toBn((int) floor($diff / 3600)).' ঘণ্টা আগে';
        }
        if ($diff < 86400 * 30) {
            return $toBn((int) floor($diff / 86400)).' দিন আগে';
        }

        return $toBn((int) floor($diff / (86400 * 30))).' মাস আগে';
    }
}
