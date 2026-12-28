<?php

namespace App\Http\Controllers;

use App\Models\NewsCardFavorite;
use App\Models\NewsCardTemplate;
use App\Models\PlatformSetting;
use App\Models\SavedNewsCard;
use App\Models\UserNewsBrand;
use App\Services\MetaGraphService;
use App\Services\NewsArticleExtractorService;
use App\Services\NewsCardTemplateSeederService;
use App\Services\SmartSearchService;
use App\Services\SocialCardRenderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

class NewsCardController extends Controller
{
    public function __construct(
        private readonly NewsArticleExtractorService $extractor
    ) {}

    /**
     * News Card templates directory and showcase.
     */
    public function index(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('news_card_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'নিউজ ফটোকার্ড ফিচারটি বর্তমানে বন্ধ রয়েছে।');
        }

        NewsCardTemplateSeederService::ensureDefaultTemplates();

        $category = (string) $request->query('category', 'all');
        $search = trim((string) $request->query('search', ''));
        $query = NewsCardTemplate::query()->where('is_active', true)->orderBy('sort_order');

        if ($category !== 'all' && $category !== '') {
            if ($category === 'no_photo') {
                $query->where('is_no_photo', true);
            } else {
                $query->where('category', $category);
            }
        }

        if ($search !== '') {
            $terms = app(SmartSearchService::class)->expandQuery($search)['allTerms'];
            $query->where(function ($q) use ($terms): void {
                foreach ($terms as $t) {
                    $q->orWhere('name', 'like', "%{$t}%")
                        ->orWhere('name_bn', 'like', "%{$t}%")
                        ->orWhere('category', 'like', "%{$t}%")
                        ->orWhere('style_key', 'like', "%{$t}%");
                }
            });
        }

        $templates = $query->get();
        $favoriteIds = $this->getFavoriteTemplateIds();
        $user = Auth::user();

        return Inertia::render('NewsCard/Index', [
            'templates' => $templates,
            'activeCategory' => $category,
            'search' => $search,
            'favoriteIds' => $favoriteIds,
            'hasActivePro' => $user ? $user->hasActiveProSubscription() : false,
        ]);
    }

    /**
     * Two-step News Photo Card Maker Studio.
     */
    public function maker(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('news_card_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'নিউজ ফটোকার্ড ফিচারটি বর্তমানে বন্ধ রয়েছে।');
        }

        NewsCardTemplateSeederService::ensureDefaultTemplates();

        $templates = NewsCardTemplate::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $brand = Auth::check() && Schema::hasTable('user_news_brands')
            ? UserNewsBrand::where('user_id', Auth::id())->first()
            : null;

        $guestUsed = (int) session('news_card_guest_count', 0);
        $user = Auth::user();
        $hasPro = $user ? $user->hasActiveProSubscription() : false;
        $freeRemaining = $user ? (int) ($user->free_news_cards_remaining ?? 0) : max(0, 2 - $guestUsed);

        return Inertia::render('NewsCard/Maker', [
            'templates' => $templates,
            'selectedTemplateId' => $request->integer('tpl') ?: ($templates->first()?->id ?? 1),
            'brand' => $brand,
            'favoriteIds' => $this->getFavoriteTemplateIds(),
            'hasActivePro' => $hasPro,
            'freeCardsRemaining' => $freeRemaining,
            'guestQuota' => [
                'used' => $guestUsed,
                'limit' => Auth::check() ? max(0, $freeRemaining) : 2,
                'isAuthenticated' => Auth::check(),
            ],
        ]);
    }

    /**
     * Organization Brand Setup page.
     */
    public function brandSetup(): Response
    {
        $brand = Auth::check() && Schema::hasTable('user_news_brands')
            ? UserNewsBrand::where('user_id', Auth::id())->first()
            : null;

        return Inertia::render('NewsCard/BrandSetup', [
            'brand' => $brand,
            'hasTelegramToken' => ! empty($brand?->telegram_bot_token),
        ]);
    }

    /**
     * User saved news cards history.
     */
    public function myCards(): Response
    {
        $cards = Auth::check() && Schema::hasTable('saved_news_cards')
            ? SavedNewsCard::with('template:id,name,name_bn,slug')
                ->where('user_id', Auth::id())
                ->latest()
                ->paginate(18)
            : [];

        return Inertia::render('NewsCard/MyCards', [
            'cards' => $cards,
        ]);
    }

    /**
     * Auto-extract headline, subtitle, and photos from a public news article URL.
     */
    public function fetchUrl(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'url' => 'required|url|max:1000',
        ]);

        $result = $this->extractor->extract($validated['url']);

        return response()->json($result, $result['success'] ? 200 : 422);
    }

    /**
     * Proxy external article image safely so HTML5 Canvas stays untainted for export.
     */
    public function imageProxy(Request $request): HttpResponse
    {
        $url = (string) $request->query('url', '');
        if ($url === '' || ! $this->extractor->isPublicHttpUrl($url)) {
            abort(403);
        }

        try {
            $resp = $this->extractor->fetchPublicUrl(
                $url,
                ['User-Agent' => 'Mozilla/5.0 (compatible; ATRBDBot/1.0)'],
                timeoutSeconds: 8,
                maxBytes: 8 * 1024 * 1024,
            );

            if (! $resp || ! $resp->successful()) {
                abort(404);
            }

            $contentType = strtolower((string) $resp->header('Content-Type'));
            $allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
            $matched = null;
            foreach ($allowed as $mime) {
                if (str_starts_with($contentType, $mime)) {
                    $matched = $mime;
                    break;
                }
            }
            if ($matched === null) {
                abort(415);
            }

            return response($resp->body(), 200, [
                'Content-Type' => $matched,
                'Cache-Control' => 'public, max-age=3600',
                'Access-Control-Allow-Origin' => '*',
                'X-Content-Type-Options' => 'nosniff',
                'Content-Security-Policy' => "default-src 'none'; sandbox",
            ]);
        } catch (\Throwable $e) {
            abort(404);
        }
    }

    /**
     * Toggle template favorite status for authenticated users.
     */
    public function toggleFavorite(Request $request): JsonResponse
    {
        if (! Auth::check()) {
            return response()->json(['success' => false, 'message' => 'Login required'], 401);
        }

        $validated = $request->validate([
            'template_id' => 'required|integer|exists:news_card_templates,id',
        ]);

        $existing = NewsCardFavorite::where('user_id', Auth::id())
            ->where('template_id', $validated['template_id'])
            ->first();

        if ($existing) {
            $existing->delete();
            $favorited = false;
        } else {
            NewsCardFavorite::create([
                'user_id' => Auth::id(),
                'template_id' => $validated['template_id'],
            ]);
            $favorited = true;
        }

        return response()->json([
            'success' => true,
            'favorited' => $favorited,
            'favoriteIds' => $this->getFavoriteTemplateIds(),
        ]);
    }

    /**
     * Save or update user's news brand settings, sponsor banner & Telegram/Daily Auto-Post.
     */
    public function saveBrand(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'org_name' => 'nullable|string|max:120',
            'primary_color' => 'nullable|string|max:20',
            'highlight_color' => 'nullable|string|max:20',
            'default_font' => 'nullable|string|max:80',
            'default_ratio' => 'nullable|in:4:5,1:1',
            'logo_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:4096',
            'website_url' => 'nullable|string|max:500',
            'facebook_page' => 'nullable|string|max:500',
            'youtube_channel' => 'nullable|string|max:500',
            'phone' => 'nullable|string|max:40',
            'card_language' => 'nullable|in:bn,en',
            'sponsor_ad_name' => 'nullable|string|max:150',
            'sponsor_ad_note' => 'nullable|string|max:255',
            'ad_image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:4096',
            'telegram_bot_token' => 'nullable|string|max:255',
            'telegram_channel_id' => 'nullable|string|max:120',
            'daily_autopost_enabled' => 'nullable|boolean',
            'daily_autopost_time' => 'nullable|string|max:10',
            'daily_autopost_district' => 'nullable|string|max:60',
        ]);

        $brand = UserNewsBrand::firstOrNew(['user_id' => Auth::id()]);
        $logoUrl = $brand->logo_url;
        $adImageUrl = $brand->sponsor_ad_image_url;

        $pubDir = public_path('storage/news-brands');
        if (! is_dir($pubDir)) {
            @mkdir($pubDir, 0755, true);
        }

        if ($request->hasFile('logo_file') && $request->file('logo_file')->isValid()) {
            $file = $request->file('logo_file');
            $filename = time().'_brand_'.Auth::id().'.'.$file->getClientOriginalExtension();
            $file->storeAs('news-brands', $filename, 'public');
            $stored = storage_path('app/public/news-brands/'.$filename);
            if (file_exists($stored)) {
                @copy($stored, $pubDir.'/'.$filename);
            }
            $logoUrl = '/storage/news-brands/'.$filename;
        }

        if ($request->hasFile('ad_image_file') && $request->file('ad_image_file')->isValid()) {
            $file = $request->file('ad_image_file');
            $filename = time().'_ad_'.Auth::id().'.'.$file->getClientOriginalExtension();
            $file->storeAs('news-brands', $filename, 'public');
            $stored = storage_path('app/public/news-brands/'.$filename);
            if (file_exists($stored)) {
                @copy($stored, $pubDir.'/'.$filename);
            }
            $adImageUrl = '/storage/news-brands/'.$filename;
        }

        $brand->fill([
            'org_name' => $validated['org_name'] ?? $brand->org_name,
            'logo_url' => $logoUrl,
            'primary_color' => $validated['primary_color'] ?? ($brand->primary_color ?: '#d32f2f'),
            'highlight_color' => $validated['highlight_color'] ?? ($brand->highlight_color ?: '#facc15'),
            'default_font' => $validated['default_font'] ?? ($brand->default_font ?: 'Hind Siliguri'),
            'default_ratio' => $validated['default_ratio'] ?? ($brand->default_ratio ?: '4:5'),
            'website_url' => $validated['website_url'] ?? $brand->website_url,
            'facebook_page' => $validated['facebook_page'] ?? $brand->facebook_page,
            'youtube_channel' => $validated['youtube_channel'] ?? $brand->youtube_channel,
            'phone' => $validated['phone'] ?? $brand->phone,
            'card_language' => $validated['card_language'] ?? ($brand->card_language ?: 'bn'),
            'sponsor_ad_name' => $validated['sponsor_ad_name'] ?? $brand->sponsor_ad_name,
            'sponsor_ad_image_url' => $adImageUrl,
            'sponsor_ad_note' => $validated['sponsor_ad_note'] ?? $brand->sponsor_ad_note,
            'telegram_bot_token' => $request->filled('telegram_bot_token') ? $validated['telegram_bot_token'] : $brand->telegram_bot_token,
            'telegram_channel_id' => $validated['telegram_channel_id'] ?? $brand->telegram_channel_id,
            'daily_autopost_enabled' => $request->has('daily_autopost_enabled') ? $request->boolean('daily_autopost_enabled') : (bool) $brand->daily_autopost_enabled,
            'daily_autopost_time' => $validated['daily_autopost_time'] ?? ($brand->daily_autopost_time ?: '08:00'),
            'daily_autopost_district' => $validated['daily_autopost_district'] ?? ($brand->daily_autopost_district ?: 'dhaka'),
        ]);
        $brand->save();

        return back()->with('success', 'ব্র্যান্ড, স্পন্সর ব্যানার ও অটো-পোস্ট সেটিংস সফলভাবে সেভ হয়েছে!');
    }

    /**
     * Save rendered card and track guest/user download quota.
     */
    public function storeCard(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'template_id' => 'nullable|integer|exists:news_card_templates,id',
            'headline' => 'required|string|max:500',
            'subtitle' => 'nullable|string|max:500',
            'category_badge' => 'nullable|string|max:100',
            'qr_link' => 'nullable|string|max:500',
            'module_type' => 'nullable|string|max:40',
            'module_data' => 'nullable|array',
            'rendered_base64' => 'nullable|string',
        ]);

        $user = Auth::user();
        $hasPro = $user ? $user->hasActiveProSubscription() : false;
        $template = ! empty($validated['template_id'])
            ? NewsCardTemplate::find($validated['template_id'])
            : null;

        if ($template && $template->is_premium && ! $hasPro) {
            return response()->json([
                'success' => false,
                'requires_pro' => true,
                'checkout_url' => route('pricing'),
                'message' => 'এটি একটি PRO নিউজ কার্ড টেমপ্লেট। ব্যবহার করতে অনুগ্রহ করে প্রো প্যাকেজ কিনুন অথবা ফ্রি ট্রায়াল চালু করুন।',
            ], 403);
        }

        if (! $user) {
            $used = (int) session('news_card_guest_count', 0);
            if ($used >= 2) {
                return response()->json([
                    'success' => false,
                    'quota_exceeded' => true,
                    'message' => 'গেস্ট হিসেবে ২টি ফ্রি কার্ড শেষ হয়েছে। আনলিমিটেড কার্ড ও ZIP ডাউনলোডের জন্য ফ্রি লগইন করুন।',
                ], 403);
            }
            session(['news_card_guest_count' => $used + 1]);
        } elseif (! $hasPro) {
            $remaining = (int) ($user->free_news_cards_remaining ?? 0);
            if ($remaining <= 0) {
                return response()->json([
                    'success' => false,
                    'quota_exceeded' => true,
                    'requires_pro' => true,
                    'checkout_url' => route('pricing'),
                    'message' => 'আপনার ৫টি ফ্রি নিউজ কার্ড কোটা শেষ হয়ে গেছে। আনলিমিটেড কার্ড ডাউনলোডের জন্য bKash দিয়ে প্রো প্যাকেজ নিন।',
                ], 403);
            }
            $user->decrement('free_news_cards_remaining');
        }

        $renderedUrl = null;
        if (! empty($validated['rendered_base64']) && str_starts_with($validated['rendered_base64'], 'data:image/')) {
            $raw = explode(',', $validated['rendered_base64'], 2)[1] ?? '';
            $binary = base64_decode($raw, true);
            if ($binary !== false && strlen($binary) <= 8 * 1024 * 1024) {
                $dir = storage_path('app/public/news-cards');
                $pubDir = public_path('storage/news-cards');
                if (! is_dir($dir)) {
                    @mkdir($dir, 0755, true);
                }
                if (! is_dir($pubDir)) {
                    @mkdir($pubDir, 0755, true);
                }
                $filename = time().'_'.uniqid().'.png';
                file_put_contents($dir.'/'.$filename, $binary);
                @copy($dir.'/'.$filename, $pubDir.'/'.$filename);
                $renderedUrl = '/storage/news-cards/'.$filename;
            }
        }

        if (! empty($validated['template_id'])) {
            NewsCardTemplate::where('id', $validated['template_id'])->increment('uses_count');
        }

        $card = null;
        if (Schema::hasTable('saved_news_cards')) {
            $card = SavedNewsCard::create([
                'user_id' => Auth::id(),
                'template_id' => $validated['template_id'] ?? null,
                'headline' => $validated['headline'],
                'subtitle' => $validated['subtitle'] ?? null,
                'category_badge' => $validated['category_badge'] ?? null,
                'rendered_url' => $renderedUrl,
                'qr_link' => $validated['qr_link'] ?? null,
                'module_type' => $validated['module_type'] ?? 'standard',
                'module_data' => $validated['module_data'] ?? null,
            ]);
        }

        return response()->json([
            'success' => true,
            'card' => $card,
            'rendered_url' => $renderedUrl,
            'guest_used' => (int) session('news_card_guest_count', 0),
            'free_cards_remaining' => $user ? (int) ($user->fresh()->free_news_cards_remaining ?? 0) : max(0, 2 - (int) session('news_card_guest_count', 0)),
        ]);
    }

    /**
     * Bundle multiple rendered cards into a single downloadable ZIP file.
     */
    public function downloadZip(Request $request): BinaryFileResponse|JsonResponse
    {
        $validated = $request->validate([
            'cards' => 'required|array|min:1|max:20',
            'cards.*.filename' => 'required|string|max:120',
            'cards.*.data_url' => 'required|string',
            'template_ids' => 'nullable|array',
            'template_ids.*' => 'integer',
        ]);

        $user = Auth::user();
        $hasPro = $user ? $user->hasActiveProSubscription() : false;
        if (! empty($validated['template_ids']) && ! $hasPro) {
            $hasPremiumTpl = NewsCardTemplate::whereIn('id', $validated['template_ids'])
                ->where('is_premium', true)
                ->exists();
            if ($hasPremiumTpl) {
                return response()->json([
                    'success' => false,
                    'requires_pro' => true,
                    'checkout_url' => route('pricing'),
                    'message' => 'PRO টেমপ্লেটসহ বাল্ক ZIP ডাউনলোড করতে প্রো প্যাকেজ কিনুন।',
                ], 403);
            }
        }

        if (! class_exists(ZipArchive::class)) {
            return response()->json(['success' => false, 'message' => 'Zip extension not available.'], 500);
        }

        $tempZip = sys_get_temp_dir().DIRECTORY_SEPARATOR.'atrbd_cards_'.time().'_'.uniqid().'.zip';
        $zip = new ZipArchive;
        if ($zip->open($tempZip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            return response()->json(['success' => false, 'message' => 'Could not create ZIP archive.'], 500);
        }

        foreach ($validated['cards'] as $idx => $item) {
            $dataUrl = $item['data_url'];
            if (! str_starts_with($dataUrl, 'data:image/')) {
                continue;
            }
            $raw = explode(',', $dataUrl, 2)[1] ?? '';
            $binary = base64_decode($raw, true);
            if ($binary === false) {
                continue;
            }
            $safeName = preg_replace('/[^a-zA-Z0-9_\-.]/', '_', $item['filename']) ?: ('card_'.($idx + 1).'.png');
            $zip->addFromString($safeName, $binary);
        }

        $zip->close();

        return response()->download($tempZip, 'atrbd-news-cards.zip')->deleteFileAfterSend(true);
    }

    /**
     * Render a server-side H.264/AAC MP4 vertical Reel (iPhone / Safari / Facebook / YouTube Shorts compatible)
     * from the 9:16 canvas snapshot PNG + optional cloud Bangla AI MP3 voiceover.
     */
    public function renderMp4Reel(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('video_mp4_export_enabled', true) && ! Auth::user()?->isAdmin()) {
            return response()->json(['ok' => false, 'message' => 'সার্ভার MP4 রিল এক্সপোর্ট বর্তমানে বন্ধ রয়েছে।'], 403);
        }

        $validated = $request->validate([
            'image_data_url' => ['required', 'string'],
            'audio_url' => ['nullable', 'string', 'max:500'],
            'duration_sec' => ['nullable', 'integer', 'min:5', 'max:30'],
        ]);

        if (! str_starts_with($validated['image_data_url'], 'data:image/')) {
            return response()->json(['ok' => false, 'message' => 'সঠিক ছবির ফরম্যাট পাওয়া যায়নি।'], 422);
        }

        $raw = explode(',', $validated['image_data_url'], 2)[1] ?? '';
        $binary = base64_decode($raw, true);
        if ($binary === false || strlen($binary) < 512) {
            return response()->json(['ok' => false, 'message' => 'ক্যানভাস ছবি ডিকোড করা যায়নি।'], 422);
        }

        $dir = storage_path('app/public/social-cards');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        $framePath = $dir.'/reel_src_'.time().'_'.uniqid().'.png';
        file_put_contents($framePath, $binary);

        $voicePath = null;
        if (! empty($validated['audio_url'])) {
            $voicePath = app(MetaGraphService::class)->resolveLocalStoragePath((string) $validated['audio_url']);
        }

        $duration = (int) ($validated['duration_sec'] ?? 10);
        $renderer = app(SocialCardRenderService::class);
        $res = $renderer->renderReelFromCard($framePath, $duration, $voicePath, true);
        @unlink($framePath);

        if (! $res['ok'] || empty($res['url'])) {
            return response()->json([
                'ok' => false,
                'ffmpeg_available' => (bool) ($res['ffmpeg_available'] ?? false),
                'message' => $res['error'] ?: 'সার্ভারে FFmpeg না থাকায় MP4 তৈরি করা যায়নি—উপরের ব্রাউজার WEBM ডাউনলোড ব্যবহার করুন।',
            ], 422);
        }

        return response()->json([
            'ok' => true,
            'url' => $res['url'],
            'has_audio' => (bool) ($res['has_audio'] ?? false),
            'message' => '✅ H.264 MP4 রিলস ভিডিও তৈরি হয়েছে (iPhone, Facebook ও YouTube Shorts-এ ১০০% সাপোর্টেড)!',
        ]);
    }

    /**
     * @return array<int, int>
     */
    private function getFavoriteTemplateIds(): array
    {
        if (! Auth::check() || ! Schema::hasTable('news_card_favorites')) {
            return [];
        }

        return NewsCardFavorite::where('user_id', Auth::id())
            ->pluck('template_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }
}
