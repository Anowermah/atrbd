<?php

namespace App\Http\Controllers;

use App\Jobs\ProcessCampaignImage;
use App\Models\Campaign;
use App\Models\CampaignFrame;
use App\Models\CampaignSupporter;
use App\Models\CampaignType;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\Report;
use App\Models\SavedCampaign;
use App\Services\GamificationService;
use App\Services\PaymentGatewayManager;
use App\Services\SeoMetaService;
use App\Services\SmartSearchService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CampaignController extends Controller
{
    /**
     * Explore & Search Campaigns
     */
    public function index(Request $request)
    {
        $search = trim((string) ($request->input('search') ?: $request->input('q', '')));
        $catSlug = trim((string) $request->input('category', ''));
        $tier = trim((string) $request->input('tier', 'all'));
        $sort = trim((string) $request->input('sort', 'trending'));

        $campaigns = app(SmartSearchService::class)->queryCampaigns([
            'search' => $search,
            'category' => $catSlug,
            'tier' => $tier,
            'sort' => $sort,
        ], 12);
        $this->attachCampaignThumbs($campaigns->getCollection());

        $categories = Category::orderBy('order')->get();
        $activeCategory = $catSlug !== '' ? $categories->firstWhere('slug', $catSlug) : null;

        return Inertia::render('Campaigns/Explore', [
            'campaigns' => $campaigns,
            'categories' => $categories,
            'activeCategory' => $activeCategory,
            'filters' => [
                'search' => $search,
                'category' => $catSlug,
                'tier' => $tier,
                'sort' => $sort,
            ],
        ]);
    }

    /**
     * Clean SEO Category Landing Page (/categories/{slug})
     */
    public function category(Request $request, string $slug)
    {
        $category = Category::where('slug', $slug)->firstOrFail();
        $search = trim((string) ($request->input('search') ?: $request->input('q', '')));
        $tier = trim((string) $request->input('tier', 'all'));
        $sort = trim((string) $request->input('sort', 'trending'));

        $campaigns = app(SmartSearchService::class)->queryCampaigns([
            'search' => $search,
            'category' => $category->slug,
            'tier' => $tier,
            'sort' => $sort,
        ], 12);
        $this->attachCampaignThumbs($campaigns->getCollection());

        $categories = Category::orderBy('order')->get();

        return Inertia::render('Campaigns/Explore', [
            'campaigns' => $campaigns,
            'categories' => $categories,
            'activeCategory' => $category,
            'filters' => [
                'search' => $search,
                'category' => $category->slug,
                'tier' => $tier,
                'sort' => $sort,
            ],
        ]);
    }

    /**
     * Trending Campaigns Page
     */
    public function trending()
    {
        $campaigns = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where('is_trending', true)
            ->orderByDesc('supporters_count')
            ->paginate(12);
        $this->attachCampaignThumbs($campaigns->getCollection());

        return Inertia::render('Campaigns/Trending', [
            'campaigns' => $campaigns,
        ]);
    }

    /**
     * Categories Directory
     */
    public function categories()
    {
        $categories = Category::withCount('campaigns')
            ->orderBy('order')
            ->get();

        return Inertia::render('Campaigns/Categories', [
            'categories' => $categories,
        ]);
    }

    /**
     * Single Campaign Details Page
     */
    public function show(string $slug)
    {
        $with = ['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'];
        if (Schema::hasTable('campaign_frames')) {
            $with[] = 'primaryFrame';
            $with[] = 'frames';
        }
        if (Schema::hasTable('campaign_types')) {
            $with[] = 'campaignType';
        }
        if (Schema::hasTable('gallery_posts')) {
            $with[] = 'galleryPosts.user:id,name,username,avatar_url,is_verified';
            if (Schema::hasTable('comments')) {
                $with[] = 'galleryPosts.comments.user:id,name,username,avatar_url,is_verified';
            }
        }

        $campaign = Campaign::with($with)
            ->where('slug', $slug)
            ->firstOrFail();

        $isOwnerOrAdmin = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
        if (($campaign->status !== 'published' || $campaign->visibility === 'private') && ! $isOwnerOrAdmin) {
            abort(404);
        }

        // Increment view count
        $campaign->increment('views_count');

        $isSaved = false;
        if (Auth::check() && Schema::hasTable('saved_campaigns')) {
            $isSaved = SavedCampaign::where('user_id', Auth::id())
                ->where('campaign_id', $campaign->id)
                ->exists();
        }

        $relatedCampaigns = Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
            ->where('category_id', $campaign->category_id)
            ->where('id', '!=', $campaign->id)
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->take(3)
            ->get();
        $this->attachCampaignThumbs($relatedCampaigns);

        // Community Showcase Supporters
        CampaignSupporter::ensureTableExists();
        $showcaseSupporters = [];
        $pendingSupporters = [];
        if (Schema::hasTable('campaign_supporters')) {
            $showcaseSupporters = CampaignSupporter::where('campaign_id', $campaign->id)
                ->whereNotNull('photo_url')
                ->where('photo_url', '!=', '')
                ->where(function ($q) {
                    $q->where('status', 'published')
                        ->orWhere('status', 'instant')
                        ->orWhereNull('status')
                        ->orWhere('status', '');
                })
                ->latest()
                ->take(30)
                ->get()
                ->map(function ($s) {
                    return [
                        'id' => $s->id,
                        'supporter_name' => $s->supporter_name ?: 'Anonymous Supporter',
                        'photo_url' => $s->photo_url,
                        'likes_count' => (int) ($s->likes_count ?? 0),
                        'is_featured' => (bool) ($s->is_featured ?? false),
                        'time_ago' => $s->created_at ? $s->created_at->diffForHumans() : 'Recently',
                    ];
                });

            // Creator or Admin can review pending photos
            $isAuthorizedManager = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
            if ($isAuthorizedManager) {
                $pendingSupporters = CampaignSupporter::where('campaign_id', $campaign->id)
                    ->where('status', 'pending')
                    ->whereNotNull('photo_url')
                    ->where('photo_url', '!=', '')
                    ->latest()
                    ->take(20)
                    ->get()
                    ->map(function ($s) {
                        return [
                            'id' => $s->id,
                            'supporter_name' => $s->supporter_name ?: 'Anonymous Supporter',
                            'photo_url' => $s->photo_url,
                            'time_ago' => $s->created_at ? $s->created_at->diffForHumans() : 'Recently',
                        ];
                    });
            }
        }

        $ogVersion = $campaign->updated_at ? '?v='.$campaign->updated_at->timestamp : '';
        $ogImageUrl = route('campaigns.og-image', $campaign->slug).$ogVersion;
        $directFrameUrl = ! empty($campaign->frame_url) ? url($campaign->frame_url) : (! empty($campaign->thumbnail_url) ? url($campaign->thumbnail_url) : null);

        $gw = app(PaymentGatewayManager::class);
        $enabledGateways = [
            'bkash' => $gw->isGatewayEnabled('bkash'),
            'nagad' => $gw->isGatewayEnabled('nagad'),
            'rocket' => $gw->isGatewayEnabled('rocket'),
            'sslcommerz' => $gw->isGatewayEnabled('sslcommerz'),
            'wallet' => $gw->isGatewayEnabled('wallet'),
        ];

        $hasPurchased = $this->userCanUseCampaign($campaign);

        return Inertia::render('Campaigns/Show', [
            'campaign' => array_merge($campaign->toArray(), [
                'is_saved' => $isSaved,
                'og_image_url' => $ogImageUrl,
                'direct_frame_url' => $directFrameUrl,
                'canonical_url' => route('campaigns.show', $campaign->slug),
            ]),
            'hasPurchased' => $hasPurchased,
            'enabledGateways' => $enabledGateways,
            'showcaseSupporters' => $showcaseSupporters,
            'pendingSupporters' => $pendingSupporters,
            'canManageShowcase' => Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin()),
            'relatedCampaigns' => $relatedCampaigns,
        ]);
    }

    /**
     * Attach lightweight WebP thumb_url attributes to a collection of Campaign models.
     */
    private function attachCampaignThumbs($campaigns): void
    {
        foreach ($campaigns as $campaign) {
            $raw = $campaign->thumbnail_url ?: $campaign->frame_url;
            $campaign->setAttribute('thumb_url', MediaThumbnailController::url($raw, 480));
        }
    }

    /**
     * Photo Editor Page for Campaign
     */
    public function editor(string $slug)
    {
        $with = ['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon', 'primaryFrame', 'frames'];
        if (Schema::hasTable('campaign_types')) {
            $with[] = 'campaignType';
        }
        $campaign = Campaign::with($with)
            ->where('slug', $slug)
            ->firstOrFail();

        $isOwnerOrAdmin = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
        if (($campaign->status !== 'published' || $campaign->visibility === 'private') && ! $isOwnerOrAdmin) {
            abort(404);
        }

        if (! $this->userCanUseCampaign($campaign)) {
            $price = number_format((float) ($campaign->price ?: 30), 0);

            return redirect()
                ->route('campaigns.show', $campaign->slug)
                ->with('error', "এটি একটি প্রিমিয়াম ফ্রেম (৳{$price})। ফটো এডিটর ব্যবহার করতে অনুগ্রহ করে আগে আনলক করুন।");
        }

        return Inertia::render('Campaigns/Editor', [
            'campaign' => $campaign,
        ]);
    }

    /**
     * Generate or serve Open Graph / Twitter feature image for social share cards
     */
    public function ogImage(string $slug)
    {
        $fallbackOg = file_exists(public_path('images/og-default.png'))
            ? asset('/images/og-default.png')
            : asset('/apple-touch-icon.png');

        $campaign = Campaign::with('category')->where('slug', $slug)->first();
        if (! $campaign) {
            return redirect($fallbackOg);
        }

        $isOwnerOrAdmin = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
        if (($campaign->status !== 'published' || $campaign->visibility === 'private') && ! $isOwnerOrAdmin) {
            return redirect($fallbackOg);
        }

        // If creator/admin uploaded a custom 1200x630 share banner (ideal for Bangla typography), serve it directly
        if (! empty($campaign->og_image_url)) {
            $customClean = ltrim(str_replace('/storage/', '', $campaign->og_image_url), '/');
            $customPath = null;
            if (file_exists(storage_path('app/public/'.$customClean))) {
                $customPath = storage_path('app/public/'.$customClean);
            } elseif (file_exists(public_path($campaign->og_image_url))) {
                $customPath = public_path($campaign->og_image_url);
            }
            if ($customPath) {
                $ext = strtolower(pathinfo($customPath, PATHINFO_EXTENSION));
                $mime = match ($ext) {
                    'jpg', 'jpeg' => 'image/jpeg',
                    'webp' => 'image/webp',
                    default => 'image/png',
                };

                return response()->file($customPath, [
                    'Content-Type' => $mime,
                    'Cache-Control' => 'public, max-age=604800, immutable',
                ]);
            }
        }

        // Cache directory
        $cacheDir = storage_path('app/public/og-cache');
        if (! file_exists($cacheDir)) {
            @mkdir($cacheDir, 0755, true);
        }
        $cacheFile = $cacheDir.'/v3_'.md5($campaign->slug).'.png';

        // Serve cached version if fresh
        $lastModified = $campaign->updated_at ? $campaign->updated_at->timestamp : 0;
        if (file_exists($cacheFile) && filemtime($cacheFile) >= $lastModified) {
            return response()->file($cacheFile, [
                'Content-Type' => 'image/png',
                'Cache-Control' => 'public, max-age=604800, immutable',
            ]);
        }

        // Locate frame file
        $framePath = null;
        if (! empty($campaign->frame_url)) {
            $cleaned = ltrim(str_replace('/storage/', '', $campaign->frame_url), '/');
            if (file_exists(storage_path('app/public/'.$cleaned))) {
                $framePath = storage_path('app/public/'.$cleaned);
            } elseif (file_exists(public_path($campaign->frame_url))) {
                $framePath = public_path($campaign->frame_url);
            }
        }

        if (! $framePath && ! empty($campaign->thumbnail_url)) {
            $cleaned = ltrim(str_replace('/storage/', '', $campaign->thumbnail_url), '/');
            if (file_exists(storage_path('app/public/'.$cleaned))) {
                $framePath = storage_path('app/public/'.$cleaned);
            } elseif (file_exists(public_path($campaign->thumbnail_url))) {
                $framePath = public_path($campaign->thumbnail_url);
            }
        }

        // If GD is available and frame file exists, generate branded ATRBD emerald share card (1200x630)
        if ($framePath && file_exists($framePath) && function_exists('imagecreatetruecolor')) {
            try {
                $width = 1200;
                $height = 630;
                $img = imagecreatetruecolor($width, $height);
                imagealphablending($img, true);

                // ATRBD Emerald gradient background (#064e3b -> #022c22)
                for ($row = 0; $row < $height; $row++) {
                    $t = $row / ($height - 1);
                    $r = (int) round(6 + ($t * (2 - 6)));
                    $g = (int) round(78 + ($t * (44 - 78)));
                    $b = (int) round(59 + ($t * (34 - 59)));
                    $rowColor = imagecolorallocate($img, max(0, $r), max(0, $g), max(0, $b));
                    imageline($img, 0, $row, $width, $row, $rowColor);
                }

                // Soft accent glow & top bar
                $glow = imagecolorallocatealpha($img, 16, 185, 129, 108);
                imagefilledellipse($img, 1040, 120, 520, 520, $glow);
                $topAccent = imagecolorallocate($img, 52, 211, 153);
                imagefilledrectangle($img, 0, 0, $width, 10, $topAccent);

                // Left Frame Preview Card (530x530 at 50, 50)
                $targetSize = 530;
                $targetX = 50;
                $targetY = 50;
                $white = imagecolorallocate($img, 255, 255, 255);
                $cardBorder = imagecolorallocate($img, 167, 243, 208);
                imagefilledrectangle($img, $targetX, $targetY, $targetX + $targetSize, $targetY + $targetSize, $white);
                imagerectangle($img, $targetX, $targetY, $targetX + $targetSize, $targetY + $targetSize, $cardBorder);

                // Avatar silhouette placeholder behind transparent center
                $avatarGray = imagecolorallocate($img, 226, 232, 240);
                $centerX = $targetX + (int) ($targetSize / 2);
                $centerY = $targetY + (int) ($targetSize / 2);
                imagefilledellipse($img, $centerX, $centerY - 30, 140, 140, $avatarGray);
                imagefilledellipse($img, $centerX, $centerY + 120, 260, 170, $avatarGray);

                $frameData = @file_get_contents($framePath);
                $frameImg = $frameData ? @imagecreatefromstring($frameData) : null;

                if ($frameImg) {
                    $fw = max(1, imagesx($frameImg));
                    $fh = max(1, imagesy($frameImg));
                    $innerPad = 14;
                    $maxW = $targetSize - ($innerPad * 2);
                    $maxH = $targetSize - ($innerPad * 2);
                    $fitScale = min($maxW / $fw, $maxH / $fh);
                    $drawW = max(1, (int) round($fw * $fitScale));
                    $drawH = max(1, (int) round($fh * $fitScale));
                    $drawX = $targetX + (int) round(($targetSize - $drawW) / 2);
                    $drawY = $targetY + (int) round(($targetSize - $drawH) / 2);
                    imagealphablending($frameImg, true);
                    imagecopyresampled($img, $frameImg, $drawX, $drawY, 0, 0, $drawW, $drawH, $fw, $fh);
                    imagedestroy($frameImg);

                    $fontBold = resource_path('fonts/HindSiliguri-Bold.ttf');
                    $fontReg = resource_path('fonts/HindSiliguri-Regular.ttf');
                    $hasTtf = function_exists('imagettftext') && file_exists($fontBold) && file_exists($fontReg);

                    $mint = imagecolorallocate($img, 167, 243, 208);
                    $emeraldDark = imagecolorallocate($img, 6, 78, 59);
                    $amber = imagecolorallocate($img, 251, 191, 36);
                    $slate900 = imagecolorallocate($img, 15, 23, 42);
                    $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');

                    // Category & Pricing Pill Badges
                    $rawCat = (string) ($campaign->category ? $campaign->category->name : 'FEATURED FRAME');
                    $catName = strtoupper(preg_replace('/[^\x20-\x7E]/', '', $rawCat) ?: 'FEATURED FRAME');
                    $catName = Str::limit(trim($catName), 24, '');
                    $isPaid = (bool) $campaign->is_premium && (float) ($campaign->price ?? 0) > 0;
                    $tierLabel = $isPaid ? ('PRO  BDT '.number_format((float) $campaign->price, 0)) : 'FREE FRAME';

                    $pillBg = imagecolorallocate($img, 52, 211, 153);
                    imagefilledrectangle($img, 625, 76, 625 + min(330, strlen($catName) * 12 + 34), 114, $pillBg);
                    if ($hasTtf) {
                        imagettftext($img, 13, 0, 642, 101, $emeraldDark, $fontBold, $catName);
                    } else {
                        imagestring($img, 4, 640, 87, $catName, $emeraldDark);
                    }

                    $tierBg = $isPaid ? $amber : imagecolorallocate($img, 16, 185, 129);
                    $tierTextCol = $isPaid ? $slate900 : $white;
                    $tierX = 625;
                    imagefilledrectangle($img, $tierX, 128, $tierX + ($isPaid ? 175 : 138), 160, $tierBg);
                    if ($hasTtf) {
                        imagettftext($img, 12, 0, $tierX + 16, 149, $tierTextCol, $fontBold, $tierLabel);
                    } else {
                        imagestring($img, 3, $tierX + 12, 136, $tierLabel, $tierTextCol);
                    }

                    // Title (use clean ASCII title or slug headline to prevent GD FreeType broken Bangla vowel shaping)
                    $titleCandidate = trim((string) $campaign->title);
                    if ($titleCandidate === '' || preg_match('/[\x{0980}-\x{09FF}]/u', $titleCandidate)) {
                        $asciiSlug = trim((string) preg_replace('/[^A-Za-z0-9\s-]/', ' ', str_replace('-', ' ', $campaign->slug)));
                        $titleCandidate = $asciiSlug !== '' ? Str::title($asciiSlug) : "{$siteName} Campaign Frame";
                    }
                    $titleLines = array_slice(explode("\n", wordwrap($titleCandidate, 22, "\n", true)), 0, 3);
                    $y = 225;
                    foreach ($titleLines as $line) {
                        if ($hasTtf) {
                            imagettftext($img, 28, 0, 625, $y, $white, $fontBold, $line);
                            $y += 46;
                        } else {
                            imagestring($img, 5, 625, $y - 16, $line, $white);
                            $y += 32;
                        }
                    }

                    // Call To Action Box
                    $ctaY = max($y + 20, 378);
                    $ctaBoxBg = imagecolorallocatealpha($img, 255, 255, 255, 114);
                    $ctaBoxBorder = imagecolorallocatealpha($img, 167, 243, 208, 70);
                    imagefilledrectangle($img, 625, $ctaY, 1140, $ctaY + 114, $ctaBoxBg);
                    imagerectangle($img, 625, $ctaY, 1140, $ctaY + 114, $ctaBoxBorder);

                    $ctaHeadline = $isPaid ? 'Unlock & add your photo in HD!' : 'Add your photo into this frame!';
                    $ctaSub = $isPaid ? 'Instant bKash Unlock  •  HD Export' : '100% Free  •  1-Click HD Download';
                    if ($hasTtf) {
                        imagettftext($img, 19, 0, 648, $ctaY + 46, $white, $fontBold, $ctaHeadline);
                        imagettftext($img, 15, 0, 648, $ctaY + 84, $mint, $fontReg, $ctaSub);
                        imagettftext($img, 16, 0, 625, 558, $mint, $fontBold, $siteName.'  •  atrbd.com');
                    } else {
                        imagestring($img, 5, 648, $ctaY + 26, $ctaHeadline, $white);
                        imagestring($img, 4, 648, $ctaY + 62, $ctaSub, $mint);
                        imagestring($img, 4, 625, 545, $siteName.' | atrbd.com', $mint);
                    }

                    imagepng($img, $cacheFile, 8);
                    imagedestroy($img);

                    return response()->file($cacheFile, [
                        'Content-Type' => 'image/png',
                        'Cache-Control' => 'public, max-age=604800, immutable',
                    ]);
                }
            } catch (\Throwable $e) {
                // Ignore rendering error and fallback below
            }
        }

        // Direct fallback: serve frame file
        if ($framePath && file_exists($framePath)) {
            return response()->file($framePath, [
                'Content-Type' => 'image/png',
                'Cache-Control' => 'public, max-age=604800',
            ]);
        }

        return redirect($fallbackOg);
    }

    /**
     * Generate a dynamic 1200x630 Open Graph preview image for a category landing page.
     */
    public function categoryOgImage(string $slug)
    {
        $fallbackOg = file_exists(public_path('images/og-default.png'))
            ? asset('/images/og-default.png')
            : asset('/apple-touch-icon.png');

        $category = Category::where('slug', $slug)->first();
        if (! $category || ! function_exists('imagecreatetruecolor')) {
            return redirect($fallbackOg);
        }

        $cacheDir = storage_path('app/public/og-cache');
        if (! file_exists($cacheDir)) {
            @mkdir($cacheDir, 0755, true);
        }
        $cacheFile = $cacheDir.'/cat_v1_'.md5($category->slug).'.png';
        $lastModified = $category->updated_at ? $category->updated_at->timestamp : 0;

        if (file_exists($cacheFile) && filemtime($cacheFile) >= $lastModified) {
            return response()->file($cacheFile, [
                'Content-Type' => 'image/png',
                'Cache-Control' => 'public, max-age=86400',
            ]);
        }

        try {
            $width = 1200;
            $height = 630;
            $img = imagecreatetruecolor($width, $height);
            imagealphablending($img, true);

            for ($row = 0; $row < $height; $row++) {
                $t = $row / ($height - 1);
                $r = (int) round(6 + ($t * (2 - 6)));
                $g = (int) round(78 + ($t * (44 - 78)));
                $b = (int) round(59 + ($t * (34 - 59)));
                $rowColor = imagecolorallocate($img, max(0, $r), max(0, $g), max(0, $b));
                imageline($img, 0, $row, $width, $row, $rowColor);
            }

            $topAccent = imagecolorallocate($img, 52, 211, 153);
            imagefilledrectangle($img, 0, 0, $width, 10, $topAccent);
            $white = imagecolorallocate($img, 255, 255, 255);
            $mint = imagecolorallocate($img, 167, 243, 208);
            $emeraldDark = imagecolorallocate($img, 6, 78, 59);
            $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');

            $fontBold = resource_path('fonts/HindSiliguri-Bold.ttf');
            $fontReg = resource_path('fonts/HindSiliguri-Regular.ttf');
            $hasTtf = function_exists('imagettftext') && file_exists($fontBold) && file_exists($fontReg);

            $badge = 'PHOTO FRAME CATEGORY';
            imagefilledrectangle($img, 60, 78, 360, 118, $topAccent);
            if ($hasTtf) {
                imagettftext($img, 13, 0, 78, 104, $emeraldDark, $fontBold, $badge);
            } else {
                imagestring($img, 4, 78, 90, $badge, $emeraldDark);
            }

            $title = trim((string) preg_replace('/[^\x20-\x7E]/', '', (string) $category->name));
            if ($title === '') {
                $title = Str::title(str_replace('-', ' ', $category->slug));
            }
            $lines = array_slice(explode("\n", wordwrap($title, 20, "\n", true)), 0, 2);
            $y = 210;
            foreach ($lines as $line) {
                if ($hasTtf) {
                    imagettftext($img, 36, 0, 60, $y, $white, $fontBold, $line);
                    $y += 58;
                } else {
                    imagestring($img, 5, 60, $y - 20, $line, $white);
                    $y += 38;
                }
            }

            $count = $category->campaigns()->where('status', 'published')->where('visibility', 'public')->count();
            $sub = $count.' Ready Frames  •  1-Click HD Download';
            if ($hasTtf) {
                imagettftext($img, 18, 0, 60, max($y + 20, 360), $mint, $fontReg, $sub);
                imagettftext($img, 17, 0, 60, 548, $white, $fontBold, $siteName.'  •  atrbd.com');
            } else {
                imagestring($img, 5, 60, max($y + 10, 345), $sub, $mint);
                imagestring($img, 4, 60, 535, $siteName.' | atrbd.com', $white);
            }

            // Draw up to 3 top published frames on the right side without distortion
            $topFrames = $category->campaigns()
                ->where('status', 'published')
                ->where('visibility', 'public')
                ->orderByDesc('supporters_count')
                ->take(3)
                ->get(['frame_url', 'thumbnail_url']);

            $slots = [
                ['x' => 640, 'y' => 96, 'size' => 240],
                ['x' => 900, 'y' => 140, 'size' => 240],
                ['x' => 760, 'y' => 352, 'size' => 220],
            ];
            foreach ($topFrames as $idx => $item) {
                $slot = $slots[$idx] ?? null;
                if (! $slot) {
                    continue;
                }
                $raw = $item->frame_url ?: $item->thumbnail_url;
                if (! $raw) {
                    continue;
                }
                $cleaned = ltrim(str_replace('/storage/', '', (string) $raw), '/');
                $path = file_exists(storage_path('app/public/'.$cleaned))
                    ? storage_path('app/public/'.$cleaned)
                    : (file_exists(public_path((string) $raw)) ? public_path((string) $raw) : null);
                if (! $path) {
                    continue;
                }
                $bytes = @file_get_contents($path);
                $fImg = $bytes ? @imagecreatefromstring($bytes) : null;
                if (! $fImg) {
                    continue;
                }
                imagefilledrectangle($img, $slot['x'], $slot['y'], $slot['x'] + $slot['size'], $slot['y'] + $slot['size'], $white);
                $fw = max(1, imagesx($fImg));
                $fh = max(1, imagesy($fImg));
                $scale = min(($slot['size'] - 16) / $fw, ($slot['size'] - 16) / $fh);
                $dw = max(1, (int) round($fw * $scale));
                $dh = max(1, (int) round($fh * $scale));
                $dx = $slot['x'] + (int) round(($slot['size'] - $dw) / 2);
                $dy = $slot['y'] + (int) round(($slot['size'] - $dh) / 2);
                imagealphablending($fImg, true);
                imagecopyresampled($img, $fImg, $dx, $dy, 0, 0, $dw, $dh, $fw, $fh);
                imagedestroy($fImg);
            }

            imagepng($img, $cacheFile, 8);
            imagedestroy($img);

            return response()->file($cacheFile, [
                'Content-Type' => 'image/png',
                'Cache-Control' => 'public, max-age=86400',
            ]);
        } catch (\Throwable) {
            return redirect($fallbackOg);
        }
    }

    /**
     * Get published showcase supporters for a campaign (API / AJAX)
     */
    public function getSupporters(int $id)
    {
        $campaign = Campaign::findOrFail($id);
        $isOwnerOrAdmin = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
        if (($campaign->status !== 'published' || $campaign->visibility === 'private') && ! $isOwnerOrAdmin) {
            abort(404);
        }

        CampaignSupporter::ensureTableExists();

        if (! Schema::hasTable('campaign_supporters')) {
            return response()->json(['success' => true, 'supporters' => []]);
        }

        $supporters = CampaignSupporter::where('campaign_id', $id)
            ->whereNotNull('photo_url')
            ->where('photo_url', '!=', '')
            ->where(function ($q) {
                $q->where('status', 'published')
                    ->orWhere('status', 'instant')
                    ->orWhereNull('status')
                    ->orWhere('status', '');
            })
            ->latest()
            ->take(30)
            ->get()
            ->map(function ($s) {
                return [
                    'id' => $s->id,
                    'supporter_name' => $s->supporter_name ?: 'Anonymous Supporter',
                    'photo_url' => $s->photo_url,
                    'likes_count' => (int) ($s->likes_count ?? 0),
                    'is_featured' => (bool) ($s->is_featured ?? false),
                    'time_ago' => $s->created_at ? $s->created_at->diffForHumans() : 'Recently',
                ];
            });

        return response()->json([
            'success' => true,
            'supporters' => $supporters,
        ]);
    }

    /**
     * Record Photo Generation (Supports Guests & Users with Showcase Upload)
     */
    public function generate(Request $request, int $id)
    {
        $guestBlocked = ! (bool) PlatformSetting::get('allow_guest_downloads', true)
            || (bool) PlatformSetting::get('require_login_full_site', false)
            || (bool) PlatformSetting::get('require_login_for_tools', false)
            || (bool) PlatformSetting::get('require_login_frame_editor', false);

        if (! Auth::check() && $guestBlocked) {
            return response()->json([
                'success' => false,
                'requires_auth' => true,
                'message' => (string) PlatformSetting::get('require_login_message', 'ছবি তৈরি ও ডাউনলোড করতে অনুগ্রহ করে লগইন করুন।'),
            ], 401);
        }

        $campaign = Campaign::findOrFail($id);
        $isOwnerOrAdmin = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
        if (($campaign->status !== 'published' || $campaign->visibility === 'private') && ! $isOwnerOrAdmin) {
            return response()->json([
                'success' => false,
                'message' => 'এই ফ্রেমটি বর্তমানে পাবলিক নয়।',
            ], 404);
        }

        if (! $this->userCanUseCampaign($campaign)) {
            return response()->json([
                'success' => false,
                'requires_purchase' => true,
                'message' => 'এই প্রিমিয়াম ফ্রেমটি ব্যবহার করতে অনুগ্রহ করে আগে কিনুন।',
            ], 403);
        }

        try {
            CampaignSupporter::ensureTableExists();

            $campaign->increment('supporters_count');

            $supporterName = trim($request->input('supporter_name', ''));
            if (empty($supporterName)) {
                $supporterName = trim($request->input('name', ''));
            }
            if (empty($supporterName)) {
                $supporterName = Auth::check() ? Auth::user()->name : 'সম্মানিত ব্যবহারকারী';
            }

            $photoUrl = null;
            $globalRequireApproval = (bool) PlatformSetting::get('require_showcase_approval', false);
            $mode = $globalRequireApproval ? 'approval' : ($campaign->showcase_mode ?: 'instant');
            $shareToShowcase = $request->boolean('share_to_showcase', true) && ($campaign->enable_showcase !== false);

            if ($shareToShowcase) {
                $pubDir = public_path('storage/supporters');
                $storageDir = storage_path('app/public/supporters');

                if (! is_dir($pubDir)) {
                    @mkdir($pubDir, 0755, true);
                }
                if (! is_dir($storageDir)) {
                    @mkdir($storageDir, 0755, true);
                }

                // 1. Handle uploaded binary file directly in the request (FormData priority).
                if ($request->hasFile('framed_photo') && $request->file('framed_photo')->isValid()) {
                    try {
                        $file = $request->file('framed_photo');
                        $mime = (string) $file->getMimeType();
                        if ($file->getSize() <= 8 * 1024 * 1024 && in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true)) {
                            $ext = match ($mime) {
                                'image/png' => 'png',
                                'image/webp' => 'webp',
                                default => 'jpg',
                            };
                            $filename = time().'_'.uniqid().'.'.$ext;

                            $file->storeAs('supporters', $filename, 'public');

                            $storedPath = storage_path('app/public/supporters/'.$filename);
                            if (file_exists($storedPath)) {
                                @copy($storedPath, $pubDir.'/'.$filename);
                                @chmod($pubDir.'/'.$filename, 0644);
                            }
                            $photoUrl = '/storage/supporters/'.$filename;
                        }
                    } catch (\Throwable $uploadErr) {
                        Log::warning('Supporter file upload error: '.$uploadErr->getMessage());
                    }
                }

                // 2. Synchronous base64 fallback (ensures reliable image saving on cPanel without queue worker)
                if (! $photoUrl && $request->filled('framed_photo_base64')) {
                    try {
                        $rawB64 = (string) $request->input('framed_photo_base64');
                        if (strlen($rawB64) <= 12 * 1024 * 1024) {
                            $payload = str_contains($rawB64, ';base64,') ? explode(';base64,', $rawB64, 2)[1] : $rawB64;
                            $decoded = base64_decode(str_replace(' ', '+', $payload), true);
                            if ($decoded !== false && strlen($decoded) <= 8 * 1024 * 1024) {
                                $imgInfo = @getimagesizefromstring($decoded);
                                $mime = is_array($imgInfo) ? ($imgInfo['mime'] ?? '') : '';
                                if (in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true)) {
                                    $ext = match ($mime) {
                                        'image/png' => 'png',
                                        'image/webp' => 'webp',
                                        default => 'jpg',
                                    };
                                    $filename = time().'_'.uniqid().'.'.$ext;
                                    @file_put_contents($storageDir.'/'.$filename, $decoded);
                                    @file_put_contents($pubDir.'/'.$filename, $decoded);
                                    @chmod($pubDir.'/'.$filename, 0644);
                                    $photoUrl = '/storage/supporters/'.$filename;
                                }
                            }
                        }
                    } catch (\Throwable $b64Err) {
                        Log::warning('Supporter base64 fallback error: '.$b64Err->getMessage());
                    }
                }
            }

            $supporter = null;
            $initialStatus = $mode === 'approval' ? 'pending' : 'published';
            if ($shareToShowcase && Schema::hasTable('campaign_supporters')) {
                $supporter = CampaignSupporter::create([
                    'campaign_id' => $campaign->id,
                    'user_id' => Auth::id(),
                    'supporter_name' => $supporterName,
                    'photo_url' => $photoUrl,
                    'status' => $initialStatus,
                    'likes_count' => 0,
                ]);
            }

            ProcessCampaignImage::dispatch(
                campaignId: $campaign->id,
                supporterId: $supporter?->id,
                photoData: null,
                supporterName: $supporterName,
                userId: Auth::id(),
                mode: $mode,
                format: (string) $request->input('format', 'png'),
                quality: (string) $request->input('quality', 'standard'),
            );

            if ($supporter) {
                $supporter->refresh();
                $photoUrl = $supporter->photo_url ?: $photoUrl;
                $initialStatus = $supporter->status ?: $initialStatus;
            }

            $finalStatus = $photoUrl ? $initialStatus : 'no_photo';
            $message = 'ফ্রেম সফলভাবে ডাউনলোড হয়েছে!';
            if ($photoUrl) {
                $message = ($finalStatus === 'pending')
                    ? 'আপনার ছবিটি পর্যালোচনার জন্য জমা হয়েছে। ক্রিয়েটর অনুমোদন করলে সাইটে প্রদর্শিত হবে।'
                    : 'আপনার ফ্রেমযুক্ত ছবিটি সফলভাবে কমিউনিটি শোকেসে যুক্ত হয়েছে!';
            }

            return response()->json([
                'success' => true,
                'supporters_count' => $campaign->supporters_count,
                'showcase_status' => $photoUrl ? $finalStatus : ($supporter ? 'processing' : 'no_photo'),
                'has_photo' => ! empty($photoUrl),
                'photo_url' => $photoUrl,
                'supporter' => $supporter ? [
                    'id' => $supporter->id,
                    'supporter_name' => $supporter->supporter_name ?: $supporterName,
                    'photo_url' => $supporter->photo_url,
                    'likes_count' => 0,
                    'is_featured' => false,
                    'time_ago' => 'Just now',
                ] : null,
                'message' => $message,
            ]);
        } catch (\Throwable $e) {
            Log::error('Campaign generate endpoint error: '.$e->getMessage());

            return response()->json([
                'success' => false,
                'showcase_status' => 'error',
                'has_photo' => false,
                'message' => 'ছবি সংরক্ষণে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
            ], 500);
        }
    }

    /**
     * Like a supporter showcase photo
     */
    public function likeSupporter(Request $request, int $id, int $supporterId)
    {
        if (! Schema::hasTable('campaign_supporters')) {
            return response()->json(['success' => false, 'message' => 'Table not found']);
        }

        $supporter = CampaignSupporter::where('campaign_id', $id)->findOrFail($supporterId);
        $actorKey = Auth::check() ? 'u'.Auth::id() : 'ip'.md5((string) $request->ip());
        $cacheKey = "supporter_like:{$supporter->id}:{$actorKey}";

        if (! Cache::add($cacheKey, 1, now()->addHours(24))) {
            return response()->json([
                'success' => true,
                'already_liked' => true,
                'likes_count' => $supporter->likes_count,
            ]);
        }

        $supporter->increment('likes_count');

        return response()->json([
            'success' => true,
            'already_liked' => false,
            'likes_count' => $supporter->likes_count,
        ]);
    }

    /**
     * Update supporter showcase status (Approve, Hide)
     */
    public function updateSupporterStatus(Request $request, int $id, int $supporterId)
    {
        $campaign = Campaign::findOrFail($id);
        $isAuthorized = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());

        if (! $isAuthorized) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $supporter = CampaignSupporter::where('campaign_id', $id)->findOrFail($supporterId);
        $status = $request->input('status', 'published');

        if (in_array($status, ['published', 'pending', 'hidden'])) {
            $supporter->update(['status' => $status]);
        }

        return response()->json([
            'success' => true,
            'status' => $supporter->status,
            'message' => 'সাপোর্টার ছবির স্ট্যাটাস সফলভাবে আপডেট হয়েছে।',
        ]);
    }

    /**
     * Delete supporter showcase entry
     */
    public function deleteSupporter(Request $request, int $id, int $supporterId)
    {
        $campaign = Campaign::findOrFail($id);
        $isAuthorized = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());

        if (! $isAuthorized) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $supporter = CampaignSupporter::where('campaign_id', $id)->findOrFail($supporterId);

        // Remove image file if stored locally
        if ($supporter->photo_url && str_starts_with($supporter->photo_url, '/storage/supporters/')) {
            $filename = basename($supporter->photo_url);
            @unlink(public_path('storage/supporters/'.$filename));
            @unlink(storage_path('app/public/supporters/'.$filename));
        }

        $supporter->delete();

        return response()->json([
            'success' => true,
            'message' => 'সাপোর্টার ছবিটি সফলভাবে মুছে ফেলা হয়েছে।',
        ]);
    }

    /**
     * Save / Bookmark Campaign Toggle
     */
    public function toggleSave(int $id)
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        if (! Schema::hasTable('saved_campaigns')) {
            return response()->json(['saved' => false]);
        }

        $existing = SavedCampaign::where('user_id', $user->id)
            ->where('campaign_id', $id)
            ->first();

        if ($existing) {
            $existing->delete();

            return response()->json(['saved' => false]);
        }

        SavedCampaign::create([
            'user_id' => $user->id,
            'campaign_id' => $id,
        ]);

        return response()->json(['saved' => true]);
    }

    /**
     * Campaign Wizard Page
     */
    public function create()
    {
        $user = Auth::user();
        if (! $user || ! $user->hasCreatorPermission('upload_frames')) {
            return redirect()->route('dashboard')->with('error', 'সুপার অ্যাডমিন আপনার জন্য ফ্রেম আপলোডের অনুমতি বন্ধ রেখেছেন।');
        }

        $categories = Category::orderBy('order')->get();
        $campaignTypes = Schema::hasTable('campaign_types')
            ? CampaignType::where('is_active', true)->orderBy('id')->get()
            : [];

        return Inertia::render('Campaigns/Create', [
            'categories' => $categories,
            'campaignTypes' => $campaignTypes,
            'canSellPaid' => $user->hasCreatorPermission('sell_paid_designs'),
            'allowMultiFrame' => (bool) PlatformSetting::get('allow_multi_frame_campaigns', true),
            'maxFrames' => max(1, (int) PlatformSetting::get('max_frames_per_campaign', 5)),
        ]);
    }

    /**
     * Store New Campaign
     */
    public function store(Request $request)
    {
        $user = Auth::user();
        if (! $user || ! $user->hasCreatorPermission('upload_frames')) {
            return back()->with('error', 'সুপার অ্যাডমিন আপনার জন্য ফ্রেম আপলোডের অনুমতি বন্ধ রেখেছেন।');
        }

        $normalizedSlug = SeoMetaService::slugify(
            (string) ($request->input('slug') ?: $request->input('title')),
            'frame-'.Str::lower(Str::random(5))
        );
        $request->merge(['slug' => $normalizedSlug]);

        $request->validate([
            'title' => 'required|string|max:255',
            'title_bn' => 'nullable|string|max:255',
            'slug' => 'required|string|max:255|unique:campaigns,slug',
            'category_id' => 'required|exists:categories,id',
            'frame_file' => 'required|image|mimes:png,webp|max:10240',
            'primary_frame_label' => 'nullable|string|max:60',
            'description' => 'nullable|string',
            'description_bn' => 'nullable|string',
            'tags' => 'nullable|string',
            'caption_template' => 'nullable|string|max:1000',
            'action_link_url' => 'nullable|url|max:255',
            'action_link_text' => 'nullable|string|max:100',
            'visibility' => 'required|in:public,unlisted,private',
            'status' => 'required|in:published,draft',
            'aspect_ratio' => 'required|in:1:1,4:5,3:4,9:16,16:9',
            'default_zoom' => 'nullable|numeric|min:0.5|max:2.5',
            'is_premium' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0|max:50000',
            'extra_frames' => 'nullable|array|max:10',
            'extra_frames.*' => 'nullable|image|mimes:png,webp|max:10240',
            'extra_frame_labels' => 'nullable|array|max:10',
            'extra_frame_labels.*' => 'nullable|string|max:60',
            'campaign_type_id' => 'nullable|exists:campaign_types,id',
            'og_image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:5120',
        ]);

        // Upload frame image
        $file = $request->file('frame_file');
        $fileName = time().'_'.uniqid().'_'.SeoMetaService::slugify($request->title, 'frame').'.'.$file->getClientOriginalExtension();
        $file->storeAs('frames', $fileName, 'public');

        // Dual storage assurance for shared hosting / cPanel environments
        $storedAppPath = storage_path('app/public/frames/'.$fileName);
        if (file_exists($storedAppPath)) {
            @chmod($storedAppPath, 0644);
        }

        $publicFramesDir = public_path('storage/frames');
        if (! file_exists($publicFramesDir)) {
            @mkdir($publicFramesDir, 0755, true);
        }
        if (file_exists($storedAppPath) && ! file_exists($publicFramesDir.'/'.$fileName)) {
            @copy($storedAppPath, $publicFramesDir.'/'.$fileName);
            @chmod($publicFramesDir.'/'.$fileName, 0644);
        }

        $frameUrl = '/storage/frames/'.$fileName;

        $requestedStatus = $request->status;
        $requireApproval = (bool) PlatformSetting::get('require_campaign_approval', false);
        $resolvedStatus = ($requestedStatus === 'published' && $requireApproval && ! $user->isAdmin() && ! $user->hasCreatorPermission('auto_publish'))
            ? 'pending'
            : $requestedStatus;

        $wantsPremium = $request->boolean('is_premium') && $user->hasCreatorPermission('sell_paid_designs');
        $resolvedPrice = $wantsPremium ? max(10.0, round((float) $request->input('price', 30), 2)) : 0.0;

        $campaignData = [
            'creator_id' => $user->id,
            'category_id' => $request->category_id,
            'title' => $request->title,
            'title_bn' => $request->title_bn,
            'slug' => $normalizedSlug,
            'description' => $request->description,
            'description_bn' => $request->description_bn,
            'campaign_type' => $request->input('campaign_type', 'frame'),
            'frame_url' => $frameUrl,
            'thumbnail_url' => $frameUrl,
            'status' => $resolvedStatus,
            'visibility' => $request->visibility,
            'tags' => $request->tags,
            'supporters_count' => 1,
            'views_count' => 1,
            'start_date' => now(),
        ];

        if (Schema::hasColumn('campaigns', 'is_premium')) {
            $campaignData['is_premium'] = $wantsPremium;
        }
        if (Schema::hasColumn('campaigns', 'price')) {
            $campaignData['price'] = $resolvedPrice;
        }

        if (Schema::hasColumn('campaigns', 'caption_template')) {
            $campaignData['caption_template'] = $request->caption_template;
        }
        if (Schema::hasColumn('campaigns', 'action_link_url')) {
            $campaignData['action_link_url'] = $request->action_link_url;
        }
        if (Schema::hasColumn('campaigns', 'action_link_text')) {
            $campaignData['action_link_text'] = $request->action_link_text;
        }
        if (Schema::hasColumn('campaigns', 'enable_showcase')) {
            $campaignData['enable_showcase'] = $request->boolean('enable_showcase', true);
        }
        if (Schema::hasColumn('campaigns', 'showcase_mode')) {
            $campaignData['showcase_mode'] = in_array($request->input('showcase_mode'), ['instant', 'approval']) ? $request->input('showcase_mode') : 'instant';
        }

        $slotsConfig = null;
        if ($request->filled('slots_config')) {
            $rawSlots = $request->input('slots_config');
            $decoded = is_string($rawSlots) ? json_decode($rawSlots, true) : $rawSlots;
            $slotsConfig = is_array($decoded) ? $decoded : null;
            if (Schema::hasColumn('campaigns', 'slots_config') && $slotsConfig !== null) {
                $campaignData['slots_config'] = $slotsConfig;
            }
        }
        if ($request->filled('campaign_type_id') && Schema::hasColumn('campaigns', 'campaign_type_id')) {
            $campaignData['campaign_type_id'] = (int) $request->input('campaign_type_id');
        }
        if ($request->filled('layout_config') && Schema::hasColumn('campaigns', 'layout_config')) {
            $rawLayout = $request->input('layout_config');
            $decodedLayout = is_string($rawLayout) ? json_decode($rawLayout, true) : $rawLayout;
            if (is_array($decodedLayout)) {
                $campaignData['layout_config'] = $decodedLayout;
            }
        }

        if ($request->hasFile('og_image_file') && Schema::hasColumn('campaigns', 'og_image_url')) {
            $ogFile = $request->file('og_image_file');
            $ogName = time().'_'.uniqid().'_og_'.SeoMetaService::slugify($request->title, 'share').'.'.$ogFile->getClientOriginalExtension();
            $ogFile->storeAs('og-custom', $ogName, 'public');
            $storedOg = storage_path('app/public/og-custom/'.$ogName);
            $publicOgDir = public_path('storage/og-custom');
            if (! file_exists($publicOgDir)) {
                @mkdir($publicOgDir, 0755, true);
            }
            if (file_exists($storedOg)) {
                @chmod($storedOg, 0644);
                if (! file_exists($publicOgDir.'/'.$ogName)) {
                    @copy($storedOg, $publicOgDir.'/'.$ogName);
                    @chmod($publicOgDir.'/'.$ogName, 0644);
                }
            }
            $campaignData['og_image_url'] = '/storage/og-custom/'.$ogName;
        }

        $campaign = Campaign::create($campaignData);

        if (Auth::check()) {
            app(GamificationService::class)->awardEvent(
                Auth::user(),
                'first_campaign',
                40,
                'প্রথম ফটো ফ্রেম বা ক্যাম্পেইন তৈরি করেছেন',
                'first_campaign',
                'first_campaign'
            );
        }

        [$canvasWidth, $canvasHeight] = $this->resolveCanvasDimensions($request->aspect_ratio);
        $hasLabelColumn = Schema::hasColumn('campaign_frames', 'label');

        $primaryFrameData = [
            'campaign_id' => $campaign->id,
            'frame_url' => $frameUrl,
            'canvas_width' => $canvasWidth,
            'canvas_height' => $canvasHeight,
            'aspect_ratio' => $request->aspect_ratio,
            'photo_area_config' => [
                'zoom' => (float) $request->input('default_zoom', 1),
            ],
            'slots_config' => $slotsConfig,
        ];
        if ($hasLabelColumn) {
            $primaryFrameData['label'] = trim((string) $request->input('primary_frame_label', '')) ?: null;
        }
        CampaignFrame::create($primaryFrameData);

        // Upload extra frame variations if provided and enabled
        if ($request->hasFile('extra_frames') && (bool) PlatformSetting::get('allow_multi_frame_campaigns', true)) {
            $maxExtra = max(0, (int) PlatformSetting::get('max_frames_per_campaign', 5) - 1);
            $uploadedExtras = array_slice($request->file('extra_frames'), 0, $maxExtra);
            $extraLabels = (array) $request->input('extra_frame_labels', []);
            $safeTitleSlug = SeoMetaService::slugify($request->title, 'frame');
            foreach ($uploadedExtras as $idx => $extraFile) {
                if ($extraFile && $extraFile->isValid()) {
                    $extraName = time().'_'.uniqid().'_'.($idx + 2).'_'.$safeTitleSlug.'.'.$extraFile->getClientOriginalExtension();
                    $extraFile->storeAs('frames', $extraName, 'public');

                    $storedExtraPath = storage_path('app/public/frames/'.$extraName);
                    if (file_exists($storedExtraPath)) {
                        @chmod($storedExtraPath, 0644);
                        if (! file_exists($publicFramesDir.'/'.$extraName)) {
                            @copy($storedExtraPath, $publicFramesDir.'/'.$extraName);
                            @chmod($publicFramesDir.'/'.$extraName, 0644);
                        }
                    }

                    $extraData = [
                        'campaign_id' => $campaign->id,
                        'frame_url' => '/storage/frames/'.$extraName,
                        'canvas_width' => $canvasWidth,
                        'canvas_height' => $canvasHeight,
                        'aspect_ratio' => $request->aspect_ratio,
                        'photo_area_config' => [
                            'zoom' => (float) $request->input('default_zoom', 1),
                        ],
                    ];
                    if ($hasLabelColumn) {
                        $extraData['label'] = trim((string) ($extraLabels[$idx] ?? '')) ?: null;
                    }
                    CampaignFrame::create($extraData);
                }
            }
        }

        return redirect()->route('campaigns.show', $campaign->slug)
            ->with('success', $resolvedStatus === 'pending'
                ? 'ক্যাম্পেইন জমা হয়েছে! অ্যাডমিন অনুমোদন করলে এটি লাইভ হবে।'
                : 'Campaign created successfully!');
    }

    /**
     * Edit Campaign Page
     */
    public function edit(string $id)
    {
        $campaign = is_numeric($id)
            ? Campaign::with(['primaryFrame', 'frames', 'category'])->findOrFail((int) $id)
            : Campaign::with(['primaryFrame', 'frames', 'category'])->where('slug', $id)->firstOrFail();

        $user = Auth::user();
        if (! $user || ($user->id !== $campaign->creator_id && ! $user->isAdmin())) {
            abort(403, 'Unauthorized. You can only edit your own campaigns.');
        }

        $categories = Category::orderBy('order')->get();
        $campaignTypes = Schema::hasTable('campaign_types')
            ? CampaignType::where('is_active', true)->orderBy('id')->get()
            : [];

        return Inertia::render('Campaigns/Edit', [
            'campaign' => $campaign,
            'categories' => $categories,
            'campaignTypes' => $campaignTypes,
            'canSellPaid' => $user->hasCreatorPermission('sell_paid_designs') || $user->isAdmin(),
            'allowMultiFrame' => (bool) PlatformSetting::get('allow_multi_frame_campaigns', true),
            'maxFrames' => max(1, (int) PlatformSetting::get('max_frames_per_campaign', 5)),
        ]);
    }

    /**
     * Update Existing Campaign
     */
    public function update(Request $request, string $id)
    {
        $campaign = is_numeric($id)
            ? Campaign::with(['primaryFrame', 'frames'])->findOrFail((int) $id)
            : Campaign::with(['primaryFrame', 'frames'])->where('slug', $id)->firstOrFail();

        $user = Auth::user();
        if (! $user || ($user->id !== $campaign->creator_id && ! $user->isAdmin())) {
            abort(403, 'Unauthorized.');
        }

        $normalizedSlug = SeoMetaService::slugify(
            (string) ($request->input('slug') ?: $request->input('title')),
            'campaign-'.$campaign->id
        );
        $request->merge(['slug' => $normalizedSlug]);

        $request->validate([
            'title' => 'required|string|max:255',
            'title_bn' => 'nullable|string|max:255',
            'slug' => ['required', 'string', 'max:255', Rule::unique('campaigns', 'slug')->ignore($campaign->id)],
            'category_id' => 'required|exists:categories,id',
            'frame_file' => 'nullable|image|mimes:png,webp|max:10240',
            'primary_frame_label' => 'nullable|string|max:60',
            'description' => 'nullable|string',
            'description_bn' => 'nullable|string',
            'tags' => 'nullable|string',
            'caption_template' => 'nullable|string|max:1000',
            'action_link_url' => 'nullable|url|max:255',
            'action_link_text' => 'nullable|string|max:100',
            'visibility' => 'required|in:public,unlisted,private',
            'status' => 'required|in:published,draft',
            'aspect_ratio' => 'nullable|in:1:1,4:5,3:4,9:16,16:9',
            'default_zoom' => 'nullable|numeric|min:0.5|max:2.5',
            'is_premium' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0|max:50000',
            'extra_frames' => 'nullable|array|max:10',
            'extra_frames.*' => 'nullable|image|mimes:png,webp|max:10240',
            'extra_frame_labels' => 'nullable|array|max:10',
            'extra_frame_labels.*' => 'nullable|string|max:60',
            'existing_frame_labels' => 'nullable|array',
            'existing_frame_labels.*' => 'nullable|string|max:60',
            'remove_frame_ids' => 'nullable|array',
            'remove_frame_ids.*' => 'integer',
            'campaign_type_id' => 'nullable|exists:campaign_types,id',
            'og_image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:5120',
            'remove_og_image' => 'nullable|boolean',
        ]);

        $oldFrameUrl = $campaign->frame_url;
        $frameUrl = $oldFrameUrl;
        $publicFramesDir = public_path('storage/frames');

        // If new replacement frame is uploaded
        if ($request->hasFile('frame_file')) {
            $file = $request->file('frame_file');
            $fileName = time().'_'.uniqid().'_'.SeoMetaService::slugify($request->title, 'frame').'.'.$file->getClientOriginalExtension();
            $file->storeAs('frames', $fileName, 'public');

            // Dual storage sync
            $storedAppPath = storage_path('app/public/frames/'.$fileName);
            if (file_exists($storedAppPath)) {
                @chmod($storedAppPath, 0644);
            }

            if (! file_exists($publicFramesDir)) {
                @mkdir($publicFramesDir, 0755, true);
            }
            if (file_exists($storedAppPath) && ! file_exists($publicFramesDir.'/'.$fileName)) {
                @copy($storedAppPath, $publicFramesDir.'/'.$fileName);
                @chmod($publicFramesDir.'/'.$fileName, 0644);
            }

            $frameUrl = '/storage/frames/'.$fileName;
        }

        // Prevent creators from bypassing admin approval via Draft -> Edit -> Published
        $requestedStatus = $request->status;
        $requireApproval = (bool) PlatformSetting::get('require_campaign_approval', false);
        $resolvedStatus = (
            $requestedStatus === 'published'
            && $campaign->status !== 'published'
            && $requireApproval
            && ! $user->isAdmin()
            && ! $user->hasCreatorPermission('auto_publish')
        ) ? 'pending' : $requestedStatus;

        $updateData = [
            'category_id' => $request->category_id,
            'title' => $request->title,
            'title_bn' => $request->title_bn,
            'slug' => $normalizedSlug,
            'description' => $request->description,
            'description_bn' => $request->description_bn,
            'campaign_type' => $request->input('campaign_type', $campaign->campaign_type),
            'frame_url' => $frameUrl,
            'thumbnail_url' => $frameUrl,
            'status' => $resolvedStatus,
            'visibility' => $request->visibility,
            'tags' => $request->tags,
        ];

        if ($user->hasCreatorPermission('sell_paid_designs') || $user->isAdmin()) {
            $wantsPremium = $request->boolean('is_premium');
            $resolvedPrice = $wantsPremium ? max(10.0, round((float) $request->input('price', 30), 2)) : 0.0;
            if (Schema::hasColumn('campaigns', 'is_premium')) {
                $updateData['is_premium'] = $wantsPremium;
            }
            if (Schema::hasColumn('campaigns', 'price')) {
                $updateData['price'] = $resolvedPrice;
            }
        }

        if (Schema::hasColumn('campaigns', 'caption_template')) {
            $updateData['caption_template'] = $request->caption_template;
        }
        if (Schema::hasColumn('campaigns', 'action_link_url')) {
            $updateData['action_link_url'] = $request->action_link_url;
        }
        if (Schema::hasColumn('campaigns', 'action_link_text')) {
            $updateData['action_link_text'] = $request->action_link_text;
        }
        if (Schema::hasColumn('campaigns', 'enable_showcase')) {
            $updateData['enable_showcase'] = $request->boolean('enable_showcase', true);
        }
        if (Schema::hasColumn('campaigns', 'showcase_mode')) {
            $updateData['showcase_mode'] = in_array($request->input('showcase_mode'), ['instant', 'approval']) ? $request->input('showcase_mode') : 'instant';
        }

        $slotsConfig = null;
        if ($request->filled('slots_config')) {
            $rawSlots = $request->input('slots_config');
            $decoded = is_string($rawSlots) ? json_decode($rawSlots, true) : $rawSlots;
            $slotsConfig = is_array($decoded) ? $decoded : null;
            if (Schema::hasColumn('campaigns', 'slots_config') && $slotsConfig !== null) {
                $updateData['slots_config'] = $slotsConfig;
            }
        }
        if ($request->has('campaign_type_id') && Schema::hasColumn('campaigns', 'campaign_type_id')) {
            $updateData['campaign_type_id'] = $request->filled('campaign_type_id')
                ? (int) $request->input('campaign_type_id')
                : null;
        }
        if ($request->filled('layout_config') && Schema::hasColumn('campaigns', 'layout_config')) {
            $rawLayout = $request->input('layout_config');
            $decodedLayout = is_string($rawLayout) ? json_decode($rawLayout, true) : $rawLayout;
            if (is_array($decodedLayout)) {
                $updateData['layout_config'] = $decodedLayout;
            }
        }

        if (Schema::hasColumn('campaigns', 'og_image_url')) {
            if ($request->hasFile('og_image_file')) {
                $ogFile = $request->file('og_image_file');
                $ogName = time().'_'.uniqid().'_og_'.SeoMetaService::slugify($request->title, 'share').'.'.$ogFile->getClientOriginalExtension();
                $ogFile->storeAs('og-custom', $ogName, 'public');
                $storedOg = storage_path('app/public/og-custom/'.$ogName);
                $publicOgDir = public_path('storage/og-custom');
                if (! file_exists($publicOgDir)) {
                    @mkdir($publicOgDir, 0755, true);
                }
                if (file_exists($storedOg)) {
                    @chmod($storedOg, 0644);
                    if (! file_exists($publicOgDir.'/'.$ogName)) {
                        @copy($storedOg, $publicOgDir.'/'.$ogName);
                        @chmod($publicOgDir.'/'.$ogName, 0644);
                    }
                }
                $updateData['og_image_url'] = '/storage/og-custom/'.$ogName;
            } elseif ($request->boolean('remove_og_image')) {
                $updateData['og_image_url'] = null;
            }
        }

        $campaign->update($updateData);

        $aspectRatio = $request->input('aspect_ratio', $campaign->primaryFrame->aspect_ratio ?? '1:1');
        [$canvasWidth, $canvasHeight] = $this->resolveCanvasDimensions($aspectRatio);
        $hasLabelColumn = Schema::hasColumn('campaign_frames', 'label');

        // Update or create primary frame configuration
        if ($campaign->primaryFrame) {
            $primaryUpdate = [
                'frame_url' => $frameUrl,
                'canvas_width' => $canvasWidth,
                'canvas_height' => $canvasHeight,
                'aspect_ratio' => $aspectRatio,
                'photo_area_config' => [
                    'zoom' => (float) $request->input('default_zoom', 1),
                ],
                'slots_config' => $slotsConfig ?? $campaign->primaryFrame->slots_config,
            ];
            if ($hasLabelColumn && $request->has('primary_frame_label')) {
                $primaryUpdate['label'] = trim((string) $request->input('primary_frame_label', '')) ?: null;
            }
            $campaign->primaryFrame->update($primaryUpdate);
        } else {
            $primaryCreate = [
                'campaign_id' => $campaign->id,
                'frame_url' => $frameUrl,
                'canvas_width' => $canvasWidth,
                'canvas_height' => $canvasHeight,
                'aspect_ratio' => $aspectRatio,
                'photo_area_config' => [
                    'zoom' => (float) $request->input('default_zoom', 1),
                ],
                'slots_config' => $slotsConfig,
            ];
            if ($hasLabelColumn) {
                $primaryCreate['label'] = trim((string) $request->input('primary_frame_label', '')) ?: null;
            }
            CampaignFrame::create($primaryCreate);
        }

        // Remove unreferenced old primary frame file after replacing
        if ($oldFrameUrl && $oldFrameUrl !== $frameUrl) {
            $this->deleteLocalFrameFileIfUnused($oldFrameUrl);
        }

        $primaryId = $campaign->primaryFrame?->id;

        // Update labels on existing extra frames
        if ($hasLabelColumn && is_array($request->input('existing_frame_labels'))) {
            foreach ($request->input('existing_frame_labels') as $fid => $labelVal) {
                $frame = CampaignFrame::where('campaign_id', $campaign->id)->find((int) $fid);
                if ($frame) {
                    $frame->update(['label' => trim((string) $labelVal) ?: null]);
                }
            }
        }

        // Delete requested extra frames (never deleting primary frame)
        if (is_array($request->input('remove_frame_ids'))) {
            foreach ($request->input('remove_frame_ids') as $removeId) {
                $removeIdInt = (int) $removeId;
                if ($removeIdInt === $primaryId) {
                    continue;
                }
                $extraFrame = CampaignFrame::where('campaign_id', $campaign->id)->find($removeIdInt);
                if ($extraFrame) {
                    $removedUrl = $extraFrame->frame_url;
                    $extraFrame->delete();
                    $this->deleteLocalFrameFileIfUnused($removedUrl);
                }
            }
        }

        // Add newly uploaded extra frames respecting max_frames_per_campaign
        if ($request->hasFile('extra_frames') && (bool) PlatformSetting::get('allow_multi_frame_campaigns', true)) {
            $currentCount = CampaignFrame::where('campaign_id', $campaign->id)->count();
            $maxTotal = max(1, (int) PlatformSetting::get('max_frames_per_campaign', 5));
            $allowedNew = max(0, $maxTotal - $currentCount);
            $uploadedExtras = array_slice($request->file('extra_frames'), 0, $allowedNew);
            $extraLabels = (array) $request->input('extra_frame_labels', []);
            $safeTitleSlug = SeoMetaService::slugify($request->title, 'frame');

            if (! file_exists($publicFramesDir)) {
                @mkdir($publicFramesDir, 0755, true);
            }

            foreach ($uploadedExtras as $idx => $extraFile) {
                if ($extraFile && $extraFile->isValid()) {
                    $extraName = time().'_'.uniqid().'_'.($currentCount + $idx + 1).'_'.$safeTitleSlug.'.'.$extraFile->getClientOriginalExtension();
                    $extraFile->storeAs('frames', $extraName, 'public');

                    $storedExtraPath = storage_path('app/public/frames/'.$extraName);
                    if (file_exists($storedExtraPath)) {
                        @chmod($storedExtraPath, 0644);
                        if (! file_exists($publicFramesDir.'/'.$extraName)) {
                            @copy($storedExtraPath, $publicFramesDir.'/'.$extraName);
                            @chmod($publicFramesDir.'/'.$extraName, 0644);
                        }
                    }

                    $extraData = [
                        'campaign_id' => $campaign->id,
                        'frame_url' => '/storage/frames/'.$extraName,
                        'canvas_width' => $canvasWidth,
                        'canvas_height' => $canvasHeight,
                        'aspect_ratio' => $aspectRatio,
                        'photo_area_config' => [
                            'zoom' => (float) $request->input('default_zoom', 1),
                        ],
                    ];
                    if ($hasLabelColumn) {
                        $extraData['label'] = trim((string) ($extraLabels[$idx] ?? '')) ?: null;
                    }
                    CampaignFrame::create($extraData);
                }
            }
        }

        return redirect()->route('campaigns.show', $campaign->slug)
            ->with('success', $resolvedStatus === 'pending'
                ? 'ক্যাম্পেইন আপডেট হয়েছে! অ্যাডমিন অনুমোদন করলে এটি লাইভ হবে।'
                : 'Campaign updated successfully!');
    }

    /**
     * Duplicate / clone an existing campaign into a fresh draft keeping all settings & frame variations.
     */
    public function duplicate(string $id)
    {
        $user = Auth::user();
        if (! $user || ! $user->hasCreatorPermission('upload_frames')) {
            return back()->with('error', 'ফ্রেম তৈরি বা ডুপ্লিকেট করার অনুমতি নেই।');
        }

        $source = is_numeric($id)
            ? Campaign::with('frames')->findOrFail((int) $id)
            : Campaign::with('frames')->where('slug', $id)->firstOrFail();

        if ($user->id !== $source->creator_id && ! $user->isAdmin()) {
            abort(403, 'Unauthorized.');
        }

        $baseSlug = SeoMetaService::slugify($source->slug.'-copy', 'campaign-copy');
        $newSlug = $baseSlug;
        $suffix = 2;
        while (Campaign::where('slug', $newSlug)->exists()) {
            $newSlug = $baseSlug.'-'.$suffix;
            $suffix++;
        }

        $clone = $source->replicate([
            'slug',
            'supporters_count',
            'views_count',
            'is_featured',
            'is_trending',
            'is_pinned',
        ]);
        $clone->creator_id = $user->id;
        $clone->title = Str::limit($source->title.' (Copy)', 255, '');
        $clone->title_bn = $source->title_bn ? Str::limit($source->title_bn.' (কপি)', 255, '') : null;
        $clone->slug = $newSlug;
        $clone->status = 'draft';
        $clone->supporters_count = 0;
        $clone->views_count = 0;
        $clone->start_date = now();
        $clone->save();

        foreach ($source->frames as $frame) {
            $frameClone = $frame->replicate(['campaign_id']);
            $frameClone->campaign_id = $clone->id;
            $frameClone->save();
        }

        return redirect()->route('campaigns.edit', $clone->id)
            ->with('success', 'ক্যাম্পেইনটি সফলভাবে ক্লোন করা হয়েছে! এখন শুধু নতুন ফ্রেম বদলে পাবলিশ করুন।');
    }

    /**
     * Resolve exact canvas dimensions for a supported frame aspect ratio.
     *
     * @return array{0: int, 1: int}
     */
    private function resolveCanvasDimensions(string $aspectRatio): array
    {
        return match ($aspectRatio) {
            '4:5' => [1080, 1350],
            '3:4' => [1080, 1440],
            '9:16' => [1080, 1920],
            '16:9' => [1920, 1080],
            default => [1080, 1080],
        };
    }

    /**
     * Safely remove a local /storage/frames/* asset only when no other campaign or frame references it.
     */
    private function deleteLocalFrameFileIfUnused(?string $frameUrl): void
    {
        if (! $frameUrl || ! str_starts_with($frameUrl, '/storage/frames/')) {
            return;
        }

        $stillUsed = Campaign::where('frame_url', $frameUrl)->exists()
            || Campaign::where('thumbnail_url', $frameUrl)->exists()
            || CampaignFrame::where('frame_url', $frameUrl)->exists();

        if ($stillUsed) {
            return;
        }

        $filename = basename($frameUrl);
        @unlink(storage_path('app/public/frames/'.$filename));
        @unlink(public_path('storage/frames/'.$filename));
    }

    /**
     * Determine whether the current visitor is allowed to customize/generate a frame.
     */
    private function userCanUseCampaign(Campaign $campaign): bool
    {
        if (! $campaign->is_premium && (float) $campaign->price <= 0) {
            return true;
        }

        $user = Auth::user();
        if (! $user) {
            return false;
        }

        if ($user->isAdmin() || (int) $user->id === (int) $campaign->creator_id) {
            return true;
        }

        if (! Schema::hasTable('purchased_items')) {
            return false;
        }

        return PurchasedItem::query()
            ->where('user_id', $user->id)
            ->where('purchasable_type', Campaign::class)
            ->where('purchasable_id', $campaign->id)
            ->exists();
    }

    /**
     * Report Campaign
     */
    public function report(Request $request, int $id)
    {
        $request->validate([
            'reason' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        if (Schema::hasTable('reports')) {
            Report::create([
                'reporter_id' => Auth::id(),
                'campaign_id' => $id,
                'reason' => $request->reason,
                'description' => $request->description,
                'status' => 'pending',
            ]);
        }

        return response()->json(['success' => true]);
    }
}
