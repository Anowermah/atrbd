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
use App\Services\PaymentGatewayManager;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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
        $query = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public');

        // Search text
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('title_bn', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('tags', 'like', "%{$search}%")
                    ->orWhereHas('creator', function ($cq) use ($search) {
                        $cq->where('name', 'like', "%{$search}%")
                            ->orWhere('username', 'like', "%{$search}%");
                    });
            });
        }

        // Category filter
        if ($catSlug = $request->input('category')) {
            $query->whereHas('category', function ($q) use ($catSlug) {
                $q->where('slug', $catSlug);
            });
        }

        // Sorting
        $sort = $request->input('sort', 'trending');
        match ($sort) {
            'supported' => $query->orderByDesc('supporters_count'),
            'newest' => $query->latest(),
            'oldest' => $query->oldest(),
            'featured' => $query->where('is_featured', true)->orderByDesc('supporters_count'),
            default => $query->orderByDesc('is_trending')->orderByDesc('supporters_count'),
        };

        $campaigns = $query->paginate(12)->withQueryString();
        $categories = Category::orderBy('order')->get();

        return Inertia::render('Campaigns/Explore', [
            'campaigns' => $campaigns,
            'categories' => $categories,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'category' => (string) $request->input('category', ''),
                'sort' => (string) $request->input('sort', 'trending'),
            ],
        ]);
    }

    /**
     * Trending Campaigns Page
     */
    public function trending()
    {
        $campaigns = Campaign::with(['creator', 'category'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where('is_trending', true)
            ->orderByDesc('supporters_count')
            ->paginate(12);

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
        $with = ['creator', 'category'];
        if (Schema::hasTable('campaign_frames')) {
            $with[] = 'primaryFrame';
            $with[] = 'frames';
        }
        if (Schema::hasTable('campaign_types')) {
            $with[] = 'campaignType';
        }
        if (Schema::hasTable('gallery_posts')) {
            $with[] = 'galleryPosts.user';
            if (Schema::hasTable('comments')) {
                $with[] = 'galleryPosts.comments.user';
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

        $relatedCampaigns = Campaign::with(['creator', 'category'])
            ->where('category_id', $campaign->category_id)
            ->where('id', '!=', $campaign->id)
            ->where('status', 'published')
            ->take(3)
            ->get();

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

        $ogImageUrl = route('campaigns.og-image', $campaign->slug);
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
     * Photo Editor Page for Campaign
     */
    public function editor(string $slug)
    {
        $with = ['creator', 'category', 'primaryFrame', 'frames'];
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
        $campaign = Campaign::with('category')->where('slug', $slug)->first();
        if (! $campaign) {
            return redirect(asset('/apple-touch-icon.png'));
        }

        $isOwnerOrAdmin = Auth::check() && (Auth::id() === $campaign->creator_id || Auth::user()->isAdmin());
        if (($campaign->status !== 'published' || $campaign->visibility === 'private') && ! $isOwnerOrAdmin) {
            return redirect(asset('/apple-touch-icon.png'));
        }

        // Cache directory
        $cacheDir = storage_path('app/public/og-cache');
        if (! file_exists($cacheDir)) {
            @mkdir($cacheDir, 0755, true);
        }
        $cacheFile = $cacheDir.'/'.$campaign->slug.'.png';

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

        // If GD is available and frame file exists, generate high-resolution share card (1200x630)
        if ($framePath && file_exists($framePath) && function_exists('imagecreatetruecolor')) {
            try {
                $width = 1200;
                $height = 630;
                $img = imagecreatetruecolor($width, $height);

                imagealphablending($img, true);

                // Background: #F8F9FC
                $bgColor = imagecolorallocate($img, 248, 249, 252);
                imagefilledrectangle($img, 0, 0, $width, $height, $bgColor);

                // Top Accent Bar (Brand Purple #635BFF)
                $brandPurple = imagecolorallocate($img, 99, 91, 255);
                imagefilledrectangle($img, 0, 0, $width, 8, $brandPurple);

                // Frame Placement (Left Column: 540x540 at 45, 45)
                $targetSize = 540;
                $targetX = 45;
                $targetY = 45;

                // Frame mount white card with soft border
                $white = imagecolorallocate($img, 255, 255, 255);
                $cardBorder = imagecolorallocate($img, 226, 232, 240);
                imagefilledrectangle($img, $targetX, $targetY, $targetX + $targetSize, $targetY + $targetSize, $white);
                imagerectangle($img, $targetX, $targetY, $targetX + $targetSize, $targetY + $targetSize, $cardBorder);

                // Avatar silhouette placeholder behind the frame's transparent center
                $avatarGray = imagecolorallocate($img, 226, 232, 240);
                $centerX = $targetX + (int) ($targetSize / 2);
                $centerY = $targetY + (int) ($targetSize / 2);
                imagefilledellipse($img, $centerX, $centerY - 30, 140, 140, $avatarGray);
                imagefilledellipse($img, $centerX, $centerY + 120, 260, 170, $avatarGray);

                // Overlay the campaign frame onto the canvas
                $frameData = @file_get_contents($framePath);
                $frameImg = $frameData ? @imagecreatefromstring($frameData) : null;

                if ($frameImg) {
                    $fw = imagesx($frameImg);
                    $fh = imagesy($frameImg);
                    imagealphablending($frameImg, true);
                    imagecopyresampled($img, $frameImg, $targetX, $targetY, 0, 0, $targetSize, $targetSize, $fw, $fh);
                    imagedestroy($frameImg);

                    // Right Column Content (x: 630 to 1150)
                    $textColor = imagecolorallocate($img, 17, 24, 39);
                    $subtextColor = imagecolorallocate($img, 107, 114, 128);
                    $siteName = PlatformSetting::get('site_name', 'ATRBD');

                    // Category Pill Badge
                    $catName = strtoupper($campaign->category ? $campaign->category->name : 'FEATURED FRAME');
                    $badgeBg = imagecolorallocate($img, 238, 242, 255);
                    $badgeText = imagecolorallocate($img, 99, 91, 255);
                    $badgeWidth = min(400, strlen($catName) * 10 + 30);
                    imagefilledrectangle($img, 630, 65, 630 + $badgeWidth, 98, $badgeBg);
                    imagestring($img, 5, 645, 74, $catName, $badgeText);

                    // Campaign Title (Word wrap up to 3 lines)
                    $titleLines = explode("\n", wordwrap($campaign->title, 32, "\n"));
                    $y = 130;
                    foreach (array_slice($titleLines, 0, 3) as $line) {
                        imagestring($img, 5, 630, $y, $line, $textColor);
                        $y += 32;
                    }

                    // Call To Action Box
                    $ctaY = max($y + 25, 310);
                    $ctaBoxBg = imagecolorallocate($img, 255, 255, 255);
                    $ctaBoxBorder = imagecolorallocate($img, 229, 231, 235);
                    imagefilledrectangle($img, 630, $ctaY, 1145, $ctaY + 120, $ctaBoxBg);
                    imagerectangle($img, 630, $ctaY, 1145, $ctaY + 120, $ctaBoxBorder);

                    $ctaTitle = imagecolorallocate($img, 31, 41, 55);
                    $ctaAction = imagecolorallocate($img, 99, 91, 255);
                    imagestring($img, 5, 650, $ctaY + 22, 'Add your photo into this frame!', $ctaTitle);
                    imagestring($img, 4, 650, $ctaY + 54, '100% Free - Instant 1-Click Twibbon Creator', $ctaAction);
                    imagestring($img, 3, 650, $ctaY + 84, 'Join thousands supporting this campaign.', $subtextColor);

                    // Footer branding
                    imagestring($img, 4, 630, 545, 'Powered by '.$siteName.' | Twibbon & Photo Campaign Platform', $subtextColor);

                    // Save to cache
                    imagepng($img, $cacheFile, 8);
                    imagedestroy($img);

                    return response()->file($cacheFile, [
                        'Content-Type' => 'image/png',
                        'Cache-Control' => 'public, max-age=604800, immutable',
                    ]);
                }
            } catch (\Throwable $e) {
                // Ignore rendering error and fallback
            }
        }

        // Direct fallback: serve frame file
        if ($framePath && file_exists($framePath)) {
            return response()->file($framePath, [
                'Content-Type' => 'image/png',
                'Cache-Control' => 'public, max-age=604800',
            ]);
        }

        return redirect(asset('/apple-touch-icon.png'));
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
                'success' => true,
                'showcase_status' => 'error',
                'has_photo' => false,
                'message' => 'ফ্রেম সফলভাবে ডাউনলোড হয়েছে!',
            ]);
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
        $supporter->increment('likes_count');

        return response()->json([
            'success' => true,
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

        $this->ensureTwibbonizeColumnsExist();

        $request->validate([
            'title' => 'required|string|max:255',
            'title_bn' => 'nullable|string|max:255',
            'slug' => 'required|string|max:255|unique:campaigns,slug',
            'category_id' => 'required|exists:categories,id',
            'frame_file' => 'required|image|mimes:png,webp|max:10240',
            'description' => 'nullable|string',
            'description_bn' => 'nullable|string',
            'tags' => 'nullable|string',
            'caption_template' => 'nullable|string|max:1000',
            'action_link_url' => 'nullable|url|max:255',
            'action_link_text' => 'nullable|string|max:100',
            'visibility' => 'required|in:public,unlisted,private',
            'status' => 'required|in:published,draft',
            'aspect_ratio' => 'required|string',
            'default_zoom' => 'nullable|numeric',
            'is_premium' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0|max:50000',
            'extra_frames.*' => 'nullable|image|mimes:png,webp|max:10240',
        ]);

        // Upload frame image
        $file = $request->file('frame_file');
        $fileName = time().'_'.Str::slug($request->title).'.'.$file->getClientOriginalExtension();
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
            'slug' => Str::slug($request->slug),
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
            $slotsConfig = is_string($rawSlots) ? json_decode($rawSlots, true) : $rawSlots;
            if (Schema::hasColumn('campaigns', 'slots_config')) {
                $campaignData['slots_config'] = $slotsConfig;
            }
        }
        if ($request->filled('campaign_type_id') && Schema::hasColumn('campaigns', 'campaign_type_id')) {
            $campaignData['campaign_type_id'] = (int) $request->input('campaign_type_id');
        }
        if ($request->filled('layout_config') && Schema::hasColumn('campaigns', 'layout_config')) {
            $rawLayout = $request->input('layout_config');
            $campaignData['layout_config'] = is_string($rawLayout) ? json_decode($rawLayout, true) : $rawLayout;
        }

        $campaign = Campaign::create($campaignData);

        CampaignFrame::create([
            'campaign_id' => $campaign->id,
            'frame_url' => $frameUrl,
            'canvas_width' => 1080,
            'canvas_height' => 1080,
            'aspect_ratio' => $request->aspect_ratio,
            'photo_area_config' => [
                'zoom' => (float) $request->input('default_zoom', 1),
            ],
            'slots_config' => $slotsConfig,
        ]);

        // Upload extra frame variations if provided and enabled
        if ($request->hasFile('extra_frames') && (bool) PlatformSetting::get('allow_multi_frame_campaigns', true)) {
            $maxExtra = (int) PlatformSetting::get('max_frames_per_campaign', 5) - 1;
            $uploadedExtras = array_slice($request->file('extra_frames'), 0, max(0, $maxExtra));
            foreach ($uploadedExtras as $idx => $extraFile) {
                if ($extraFile && $extraFile->isValid()) {
                    $extraName = time().'_'.($idx + 2).'_'.Str::slug($request->title).'.'.$extraFile->getClientOriginalExtension();
                    $extraFile->storeAs('frames', $extraName, 'public');

                    $storedExtraPath = storage_path('app/public/frames/'.$extraName);
                    if (file_exists($storedExtraPath)) {
                        @chmod($storedExtraPath, 0644);
                        if (! file_exists($publicFramesDir.'/'.$extraName)) {
                            @copy($storedExtraPath, $publicFramesDir.'/'.$extraName);
                            @chmod($publicFramesDir.'/'.$extraName, 0644);
                        }
                    }

                    CampaignFrame::create([
                        'campaign_id' => $campaign->id,
                        'frame_url' => '/storage/frames/'.$extraName,
                        'canvas_width' => 1080,
                        'canvas_height' => 1080,
                        'aspect_ratio' => $request->aspect_ratio,
                        'photo_area_config' => [
                            'zoom' => (float) $request->input('default_zoom', 1),
                        ],
                    ]);
                }
            }
        }

        return redirect()->route('campaigns.show', $campaign->slug)
            ->with('success', 'Campaign created successfully!');
    }

    /**
     * Edit Campaign Page
     */
    public function edit(string $id)
    {
        $campaign = is_numeric($id)
            ? Campaign::with(['primaryFrame', 'frames', 'category'])->findOrFail((int) $id)
            : Campaign::with(['primaryFrame', 'frames', 'category'])->where('slug', $id)->firstOrFail();

        if (Auth::id() !== $campaign->creator_id && ! Auth::user()->isAdmin()) {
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
        ]);
    }

    /**
     * Update Existing Campaign
     */
    public function update(Request $request, string $id)
    {
        $this->ensureTwibbonizeColumnsExist();

        $campaign = is_numeric($id)
            ? Campaign::with('primaryFrame')->findOrFail((int) $id)
            : Campaign::with('primaryFrame')->where('slug', $id)->firstOrFail();

        if (Auth::id() !== $campaign->creator_id && ! Auth::user()->isAdmin()) {
            abort(403, 'Unauthorized.');
        }

        $request->validate([
            'title' => 'required|string|max:255',
            'title_bn' => 'nullable|string|max:255',
            'slug' => ['required', 'string', 'max:255', Rule::unique('campaigns', 'slug')->ignore($campaign->id)],
            'category_id' => 'required|exists:categories,id',
            'frame_file' => 'nullable|image|mimes:png,webp|max:10240',
            'description' => 'nullable|string',
            'description_bn' => 'nullable|string',
            'tags' => 'nullable|string',
            'caption_template' => 'nullable|string|max:1000',
            'action_link_url' => 'nullable|url|max:255',
            'action_link_text' => 'nullable|string|max:100',
            'visibility' => 'required|in:public,unlisted,private',
            'status' => 'required|in:published,draft',
            'aspect_ratio' => 'nullable|string',
            'default_zoom' => 'nullable|numeric',
        ]);

        $frameUrl = $campaign->frame_url;

        // If new replacement frame is uploaded
        if ($request->hasFile('frame_file')) {
            $file = $request->file('frame_file');
            $fileName = time().'_'.Str::slug($request->title).'.'.$file->getClientOriginalExtension();
            $file->storeAs('frames', $fileName, 'public');

            // Dual storage sync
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
        }

        $updateData = [
            'category_id' => $request->category_id,
            'title' => $request->title,
            'title_bn' => $request->title_bn,
            'slug' => Str::slug($request->slug),
            'description' => $request->description,
            'description_bn' => $request->description_bn,
            'campaign_type' => $request->input('campaign_type', $campaign->campaign_type),
            'frame_url' => $frameUrl,
            'thumbnail_url' => $frameUrl,
            'status' => $request->status,
            'visibility' => $request->visibility,
            'tags' => $request->tags,
        ];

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
            $slotsConfig = is_string($rawSlots) ? json_decode($rawSlots, true) : $rawSlots;
            if (Schema::hasColumn('campaigns', 'slots_config')) {
                $updateData['slots_config'] = $slotsConfig;
            }
        }
        if ($request->filled('campaign_type_id') && Schema::hasColumn('campaigns', 'campaign_type_id')) {
            $updateData['campaign_type_id'] = (int) $request->input('campaign_type_id');
        }
        if ($request->filled('layout_config') && Schema::hasColumn('campaigns', 'layout_config')) {
            $rawLayout = $request->input('layout_config');
            $updateData['layout_config'] = is_string($rawLayout) ? json_decode($rawLayout, true) : $rawLayout;
        }

        $campaign->update($updateData);

        // Update or create primary frame configuration
        if ($campaign->primaryFrame) {
            $campaign->primaryFrame->update([
                'frame_url' => $frameUrl,
                'aspect_ratio' => $request->input('aspect_ratio', $campaign->primaryFrame->aspect_ratio ?? '1:1'),
                'photo_area_config' => [
                    'zoom' => (float) $request->input('default_zoom', 1),
                ],
                'slots_config' => $slotsConfig ?? $campaign->primaryFrame->slots_config,
            ]);
        } else {
            CampaignFrame::create([
                'campaign_id' => $campaign->id,
                'frame_url' => $frameUrl,
                'canvas_width' => 1080,
                'canvas_height' => 1080,
                'aspect_ratio' => $request->input('aspect_ratio', '1:1'),
                'photo_area_config' => [
                    'zoom' => (float) $request->input('default_zoom', 1),
                ],
                'slots_config' => $slotsConfig,
            ]);
        }

        return redirect()->route('campaigns.show', $campaign->slug)
            ->with('success', 'Campaign updated successfully!');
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

    /**
     * Auto-heal missing Twibbonize columns on campaigns table if migration has not run yet
     */
    private function ensureTwibbonizeColumnsExist(): void
    {
        try {
            if (Schema::hasTable('campaigns') && ! Schema::hasColumn('campaigns', 'caption_template')) {
                Schema::table('campaigns', function ($table) {
                    if (! Schema::hasColumn('campaigns', 'caption_template')) {
                        $table->text('caption_template')->nullable();
                    }
                    if (! Schema::hasColumn('campaigns', 'action_link_url')) {
                        $table->string('action_link_url')->nullable();
                    }
                    if (! Schema::hasColumn('campaigns', 'action_link_text')) {
                        $table->string('action_link_text')->nullable();
                    }
                });
            }
        } catch (\Throwable $e) {
        }
    }
}
