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
use App\Models\SubscriptionPlan;
use App\Models\TutorialVideo;
use App\Models\User;
use App\Services\GamificationService;
use App\Services\PaymentGatewayManager;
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
            : Cache::remember('home:payload:v1', 300, $builder);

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
        $latestQuery = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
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
        $trendingQuery = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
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
        $featuredQuery = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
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
            $featuredCampaigns = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
                ->where('status', 'published')
                ->where('visibility', 'public')
                ->where('is_featured', true)
                ->orderByDesc('created_at')
                ->take($featuredLimit)
                ->get();
        }

        $totalSupporters = CampaignSupporter::count() + 54000;
        $totalCampaigns = Campaign::where('status', 'published')->count();

        // Safe defensive loading for manual hero slides
        try {
            HeroSlide::ensureTableExists();
            $manualHeroSlides = Schema::hasTable('hero_slides')
                ? HeroSlide::active()->get()
                : collect([]);
        } catch (\Throwable $e) {
            $manualHeroSlides = collect([]);
        }

        $sliderMode = (string) PlatformSetting::get('hero_slider_mode', 'hybrid');
        if (! in_array($sliderMode, ['hybrid', 'auto', 'manual'], true)) {
            $sliderMode = 'hybrid';
        }
        $autoSource = (string) PlatformSetting::get('hero_slider_auto_source', 'pinned_latest');
        if (! in_array($autoSource, ['pinned_latest', 'latest', 'trending', 'featured'], true)) {
            $autoSource = 'pinned_latest';
        }
        $autoLimit = max(1, min(10, (int) PlatformSetting::get('hero_slider_auto_limit', 4)));
        $autoIncludePro = (bool) PlatformSetting::get('hero_slider_auto_include_pro', true);

        $manualSlidesPayload = collect($manualHeroSlides)->map(function ($slide) {
            $arr = is_array($slide) ? $slide : $slide->toArray();
            $mainRaw = (string) ($arr['image_url'] ?? '');
            $secRaw = (string) ($arr['secondary_image_url'] ?? '');
            $arr['thumb_url'] = $mainRaw !== '' ? MediaThumbnailController::url($mainRaw, 640) : null;
            $arr['secondary_thumb_url'] = $secRaw !== '' ? MediaThumbnailController::url($secRaw, 640) : null;
            $arr['is_auto'] = false;

            return $arr;
        })->values()->all();

        if ($sliderMode === 'manual') {
            $heroSlidesPayload = $manualSlidesPayload;
        } else {
            $existingLinks = $sliderMode === 'hybrid'
                ? array_values(array_filter(array_map(fn ($s) => trim((string) ($s['cta_link'] ?? '')), $manualSlidesPayload)))
                : [];
            $autoSlidesPayload = $this->buildAutoHeroSlides($existingLinks, $autoLimit, $autoSource, $autoIncludePro);
            $heroSlidesPayload = $sliderMode === 'auto'
                ? $autoSlidesPayload
                : array_merge($manualSlidesPayload, $autoSlidesPayload);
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
            $editorsChoiceCampaigns = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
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

        // Subscription Plans & Add-on Pack Pricing for Homepage Preview
        $subscriptionPlans = [];
        try {
            if (Schema::hasTable('subscription_plans')) {
                PlatformStarterDataService::ensurePlans();
                $subscriptionPlans = SubscriptionPlan::query()
                    ->where('is_active', true)
                    ->whereNotIn('billing_cycle', ['pack', 'voice_pack', 'reel_pack', 'ai_pack'])
                    ->orderBy('sort_order')
                    ->orderBy('price')
                    ->take(6)
                    ->get([
                        'id',
                        'name',
                        'name_bn',
                        'slug',
                        'billing_cycle',
                        'duration_days',
                        'price',
                        'features',
                        'reel_limit',
                        'ai_voice_limit',
                        'is_popular',
                    ])
                    ->map(fn (SubscriptionPlan $plan): array => [
                        'id' => $plan->id,
                        'name' => $plan->name,
                        'name_bn' => $plan->name_bn ?: $plan->name,
                        'slug' => $plan->slug,
                        'billing_cycle' => $plan->billing_cycle,
                        'duration_days' => (int) $plan->duration_days,
                        'price' => (float) $plan->price,
                        'features' => is_array($plan->features) ? array_values($plan->features) : [],
                        'reel_limit' => (int) ($plan->reel_limit ?? 0),
                        'ai_voice_limit' => (int) ($plan->ai_voice_limit ?? 0),
                        'is_popular' => (bool) $plan->is_popular,
                    ])
                    ->values()
                    ->all();
            }
        } catch (\Throwable) {
            $subscriptionPlans = [];
        }

        $defaultPackPricing = PlatformSetting::defaults()['pack_pricing'];
        $savedPackPricing = PlatformSetting::get('pack_pricing');
        $packPricing = is_array($savedPackPricing)
            ? array_merge($defaultPackPricing, $savedPackPricing)
            : $defaultPackPricing;

        $paymentMethods = [
            'bkash' => true,
            'nagad' => true,
            'rocket' => true,
            'sslcommerz' => false,
            'wallet' => true,
            'manual' => false,
        ];
        try {
            $gw = app(PaymentGatewayManager::class);
            $paymentMethods = [
                'bkash' => $gw->isGatewayEnabled('bkash'),
                'nagad' => $gw->isGatewayEnabled('nagad'),
                'rocket' => $gw->isGatewayEnabled('rocket'),
                'sslcommerz' => $gw->isGatewayEnabled('sslcommerz'),
                'wallet' => $gw->isGatewayEnabled('wallet'),
                'manual' => (bool) PlatformSetting::get('manual_payment_enabled', false),
            ];
        } catch (\Throwable) {
            // Keep safe defaults
        }

        // Top Creators preview (single SQL query, zero N+1, published public campaigns only)
        $topCreators = [];
        try {
            if (Schema::hasTable('users') && Schema::hasTable('campaigns')) {
                $hasFollows = Schema::hasTable('creator_follows');
                $publishedFilter = fn ($q) => $q->where('status', 'published')->where('visibility', 'public');
                $creatorQuery = User::query()
                    ->where('status', 'active')
                    ->where(function ($q) use ($publishedFilter): void {
                        $q->where('role', 'creator')
                            ->orWhere(function ($adminQ) use ($publishedFilter): void {
                                $adminQ->whereIn('role', ['admin', 'super_admin'])
                                    ->whereHas('campaigns', $publishedFilter);
                            });
                    })
                    ->select(['id', 'name', 'username', 'avatar_url', 'bio', 'role', 'is_verified'])
                    ->withCount(['campaigns as campaigns_count' => $publishedFilter])
                    ->withSum(['campaigns as supporters_sum' => $publishedFilter], 'supporters_count');

                if ($hasFollows) {
                    $creatorQuery->withCount('followers');
                }

                $creatorQuery->orderByDesc('supporters_sum');
                if ($hasFollows) {
                    $creatorQuery->orderByDesc('followers_count');
                }

                $topCreators = $creatorQuery
                    ->orderByDesc('campaigns_count')
                    ->orderBy('id')
                    ->take(6)
                    ->get()
                    ->values()
                    ->map(function (User $u, int $index) use ($hasFollows): array {
                        $username = trim((string) ($u->username ?? ''));

                        return [
                            'id' => $u->id,
                            'rank' => $index + 1,
                            'name' => $u->name ?: 'ক্রিয়েটর',
                            'username' => $username !== '' ? $username : null,
                            'avatar_url' => $u->avatar_url,
                            'is_verified' => (bool) $u->is_verified,
                            'campaigns_count' => (int) ($u->campaigns_count ?? 0),
                            'supporters_sum' => (int) ($u->supporters_sum ?? 0),
                            'followers_count' => $hasFollows ? (int) ($u->followers_count ?? 0) : 0,
                        ];
                    })
                    ->all();
            }
        } catch (\Throwable) {
            $topCreators = [];
        }

        // Top XP Members preview (reuses cached lifetime XP leaderboard)
        $topXpMembers = [];
        try {
            if (filter_var(PlatformSetting::get('points_system_enabled', true), FILTER_VALIDATE_BOOLEAN)) {
                $topXpMembers = app(GamificationService::class)->leaderboard(6)->values()->all();
            }
        } catch (\Throwable) {
            $topXpMembers = [];
        }

        // Recent Design Resources preview
        $recentResources = [];
        try {
            if ((bool) PlatformSetting::get('design_resources_enabled', true) && Schema::hasTable('design_resources')) {
                $recentResources = DesignResource::query()
                    ->with('creator:id,name,username,is_verified')
                    ->where('status', 'published')
                    ->latest()
                    ->take(6)
                    ->get(['id', 'user_id', 'title', 'title_bn', 'slug', 'category', 'file_format', 'preview_url', 'is_premium', 'price', 'downloads_count'])
                    ->map(function (DesignResource $r): array {
                        $previewRaw = (string) ($r->preview_url ?? '');

                        return [
                            'id' => $r->id,
                            'title' => $r->title,
                            'title_bn' => $r->title_bn ?: $r->title,
                            'slug' => $r->slug,
                            'category' => $r->category,
                            'file_format' => $r->file_format ?: 'PNG',
                            'preview_url' => $previewRaw !== '' ? $previewRaw : null,
                            'thumb_url' => $previewRaw !== '' ? MediaThumbnailController::url($previewRaw, 360) : null,
                            'is_premium' => (bool) $r->is_premium,
                            'price' => (float) ($r->price ?? 0),
                            'downloads_count' => (int) ($r->downloads_count ?? 0),
                            'creator' => $r->creator ? [
                                'id' => $r->creator->id,
                                'name' => $r->creator->name,
                                'username' => trim((string) ($r->creator->username ?? '')) ?: null,
                                'is_verified' => (bool) $r->creator->is_verified,
                            ] : null,
                        ];
                    })
                    ->all();
            }
        } catch (\Throwable) {
            $recentResources = [];
        }

        $attachThumbs = function ($items) {
            return collect($items)->map(function ($c) {
                $arr = is_array($c) ? $c : $c->toArray();
                $raw = $arr['thumbnail_url'] ?? $arr['frame_url'] ?? '';

                return [
                    'id' => $arr['id'] ?? null,
                    'creator_id' => $arr['creator_id'] ?? null,
                    'category_id' => $arr['category_id'] ?? null,
                    'title' => $arr['title'] ?? '',
                    'title_bn' => $arr['title_bn'] ?? null,
                    'slug' => $arr['slug'] ?? '',
                    'campaign_type' => $arr['campaign_type'] ?? null,
                    'frame_url' => $arr['frame_url'] ?? '',
                    'thumbnail_url' => $arr['thumbnail_url'] ?? null,
                    'thumb_url' => MediaThumbnailController::url($raw, 480),
                    'is_featured' => (bool) ($arr['is_featured'] ?? false),
                    'is_trending' => (bool) ($arr['is_trending'] ?? false),
                    'is_pinned' => (bool) ($arr['is_pinned'] ?? false),
                    'is_editors_choice' => (bool) ($arr['is_editors_choice'] ?? false),
                    'is_premium' => (bool) ($arr['is_premium'] ?? false),
                    'price' => $arr['price'] ?? 0,
                    'supporters_count' => (int) ($arr['supporters_count'] ?? 0),
                    'views_count' => (int) ($arr['views_count'] ?? 0),
                    'tags' => $arr['tags'] ?? null,
                    'created_at' => $arr['created_at'] ?? null,
                    'creator' => $arr['creator'] ?? null,
                    'category' => $arr['category'] ?? null,
                ];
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
                'plansCount' => count($subscriptionPlans),
            ],
            'subscriptionPlans' => $subscriptionPlans,
            'packPricing' => $packPricing,
            'paymentMethods' => $paymentMethods,
            'topCreators' => $topCreators,
            'topXpMembers' => $topXpMembers,
            'recentResources' => $recentResources,
            'stats' => [
                'totalSupporters' => $totalSupporters,
                'totalCampaigns' => $totalCampaigns,
            ],
        ];
    }

    /**
     * Build automatic Hero Slider items from live published & public campaigns.
     *
     * @param  list<string>  $existingLinks
     * @return list<array<string, mixed>>
     */
    private function buildAutoHeroSlides(array $existingLinks, int $limit, string $source, bool $includePro): array
    {
        if (! Schema::hasTable('campaigns')) {
            return [];
        }

        try {
            $query = Campaign::with(['category:id,name,name_bn'])
                ->where('status', 'published')
                ->where('visibility', 'public');

            if (! $includePro) {
                if (Schema::hasColumn('campaigns', 'is_premium')) {
                    $query->where(function ($q) {
                        $q->whereNull('is_premium')->orWhere('is_premium', false);
                    });
                }
                if (Schema::hasColumn('campaigns', 'price')) {
                    $query->where(function ($q) {
                        $q->whereNull('price')->orWhere('price', '<=', 0);
                    });
                }
            }

            $hasPinned = Schema::hasColumn('campaigns', 'is_pinned');
            if ($source === 'pinned_latest') {
                if ($hasPinned) {
                    $query->orderByDesc('is_pinned');
                }
                $query->orderByDesc('created_at')->orderByDesc('id');
            } elseif ($source === 'trending') {
                $query->orderByDesc('is_trending')->orderByDesc('supporters_count')->orderByDesc('created_at');
            } elseif ($source === 'featured') {
                $query->orderByDesc('is_featured')->orderByDesc('created_at')->orderByDesc('id');
            } else {
                $query->orderByDesc('created_at')->orderByDesc('id');
            }

            $candidates = $query->take($limit + count($existingLinks) + 6)->get();
            $normalizedLinks = [];
            foreach ($existingLinks as $lnk) {
                $clean = rtrim(strtolower(trim($lnk)), '/');
                if ($clean !== '') {
                    $normalizedLinks[$clean] = true;
                }
            }

            $themes = ['emerald', 'ocean', 'amber', 'crimson'];
            $result = [];
            $i = 0;

            foreach ($candidates as $camp) {
                $slug = trim((string) $camp->slug);
                if ($slug === '') {
                    continue;
                }

                $targetPath = '/campaigns/'.$slug;
                $editorPath = $targetPath.'/editor';
                if (isset($normalizedLinks[strtolower($targetPath)]) || isset($normalizedLinks[strtolower($editorPath)])) {
                    continue;
                }

                $rawImg = (string) ($camp->thumbnail_url ?: $camp->frame_url ?: '');
                if ($rawImg === '') {
                    continue;
                }
                $imageUrl = str_starts_with($rawImg, 'http') || str_starts_with($rawImg, '/') ? $rawImg : '/'.$rawImg;
                $isPro = (bool) ($camp->is_premium ?? false) || (float) ($camp->price ?? 0) > 0;
                $isPinned = $hasPinned && (bool) ($camp->is_pinned ?? false);
                $isTrending = (bool) ($camp->is_trending ?? false);

                if ($isPro) {
                    $badgeEn = 'PRO Frame · ৳'.(int) round((float) ($camp->price ?: 30));
                    $badgeBn = 'PRO ফ্রেম · ৳'.(int) round((float) ($camp->price ?: 30));
                } elseif ($isPinned) {
                    $badgeEn = 'Featured Spotlight';
                    $badgeBn = 'পিন করা বিশেষ ফ্রেম';
                } elseif ($isTrending) {
                    $badgeEn = 'Trending Now';
                    $badgeBn = 'ট্রেন্ডিং ফ্রেম';
                } else {
                    $badgeEn = 'New Release';
                    $badgeBn = 'নতুন যুক্ত ফ্রেম';
                }

                $titleEn = (string) ($camp->title ?: 'Popular Photo Frame');
                $titleBn = (string) ($camp->title_bn ?: $titleEn);
                $subEn = trim(strip_tags((string) ($camp->description ?? '')));
                $subBn = trim(strip_tags((string) ($camp->description_bn ?? '')));

                $result[] = [
                    'id' => -1000 - (int) $camp->id,
                    'title' => $titleEn,
                    'title_bn' => $titleBn,
                    'subtitle' => $subEn !== '' ? mb_strimwidth($subEn, 0, 150, '...') : 'Upload your photo and download this campaign frame in Ultra HD PNG in seconds.',
                    'subtitle_bn' => $subBn !== '' ? mb_strimwidth($subBn, 0, 150, '...') : 'নিজের ছবি বসিয়ে ১ ক্লিকে আল্ট্রা-HD PNG ফ্রেম তৈরি করুন ও শেয়ার করুন।',
                    'badge_text' => $badgeEn,
                    'badge_text_bn' => $badgeBn,
                    'image_url' => $imageUrl,
                    'thumb_url' => MediaThumbnailController::url($imageUrl, 640),
                    'secondary_image_url' => null,
                    'secondary_thumb_url' => null,
                    'cta_text' => 'Use This Frame',
                    'cta_text_bn' => 'এই ফ্রেমে ছবি বানান',
                    'cta_link' => $targetPath,
                    'secondary_cta_text' => 'Explore All Frames',
                    'secondary_cta_text_bn' => 'সব ফ্রেম দেখুন',
                    'secondary_cta_link' => '/explore',
                    'theme_gradient' => $themes[$i % count($themes)],
                    'order' => 100 + $i,
                    'is_active' => true,
                    'is_auto' => true,
                ];

                $normalizedLinks[strtolower($targetPath)] = true;
                $i++;
                if (count($result) >= $limit) {
                    break;
                }
            }

            return $result;
        } catch (\Throwable) {
            return [];
        }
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
