<?php

namespace App\Http\Controllers;

use App\Models\Advertisement;
use App\Models\PlatformSetting;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;

class AdvertisementController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isAdmin()) {
                    abort(403, 'Unauthorized. Admin or Super Admin access required.');
                }
                if (! Auth::user()->hasAdminPermission('manage_ads')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে বিজ্ঞাপন ম্যানেজার এক্সেস দেননি।');
                }

                return $next($request);
            }, only: ['index', 'store', 'update', 'toggle', 'destroy', 'saveSettings']),
        ];
    }

    /**
     * Display all advertisements for Super Admin
     */
    public function index(Request $request)
    {
        Advertisement::ensureTableExists();

        $slotFilter = $request->query('slot');
        $statusFilter = $request->query('status');
        $audienceFilter = $request->query('audience');

        if (! Schema::hasTable('advertisements')) {
            $ads = collect([]);
            $allAds = collect([]);
            $totalImpressions = 0;
            $totalClicks = 0;
            $ctr = 0;
        } else {
            $query = Advertisement::query();

            if ($slotFilter) {
                $query->where('slot', $slotFilter);
            }

            if ($audienceFilter) {
                $query->where('audience_target', $audienceFilter);
            }

            if ($statusFilter === 'active') {
                $query->where('is_active', true);
            } elseif ($statusFilter === 'inactive') {
                $query->where('is_active', false);
            }

            $ads = $query->orderBy('order', 'asc')
                ->orderBy('id', 'desc')
                ->get();

            $allAds = Advertisement::all();
            $totalImpressions = $allAds->sum('impressions_count');
            $totalClicks = $allAds->sum('clicks_count');
            $ctr = $totalImpressions > 0 ? round(($totalClicks / $totalImpressions) * 100, 2) : 0;
        }

        $slots = [
            [
                'id' => Advertisement::SLOT_POPUP_MODAL,
                'name' => 'পপআপ অফার মোডাল (Popup / Interstitial Modal)',
                'desc' => 'সাইটে প্রবেশের কয়েক সেকেন্ড পর স্ক্রিনের মাঝে পপআপ আকারে প্রদর্শিত হবে (যেমন ওয়াফিলাইফ অফার)',
                'recommended_variants' => ['popup_square', 'popup_portrait', 'popup_landscape'],
            ],
            [
                'id' => Advertisement::SLOT_HEADER_TOP,
                'name' => 'টপ হেডার ব্যানার (Top Header Leaderboard)',
                'desc' => 'সাইটের একদম শীর্ষে নেভবারের উপরে বা নিচে সম্পূর্ণ ওয়াইড ব্যানার',
                'recommended_variants' => ['leaderboard_super', 'leaderboard_standard', 'mobile_leaderboard'],
            ],
            [
                'id' => Advertisement::SLOT_HOME_BETWEEN,
                'name' => 'হোম সেকশন ব্যানার (Home Section Mega Billboard)',
                'desc' => 'হোমপেজে হিরো স্লাইডার ও ট্রেন্ডিং সেকশনের মাঝে বড় আকর্ষণীয় মেগা ব্যানার (যেমন দারাজ ১১.১১)',
                'recommended_variants' => ['billboard_panoramic', 'billboard_mega'],
            ],
            [
                'id' => Advertisement::SLOT_EXPLORE_IN_FEED,
                'name' => 'এক্সপ্লোর ইন-ফিড কার্ড (Explore In-Feed Grid Ad)',
                'desc' => 'এক্সপ্লোর পেজে ক্যাম্পেইন গ্রিডের মাঝে স্বাভাবিক ক্যাম্পেইন কার্ডের মতো মিলেমিশে থাকা কার্ড',
                'recommended_variants' => ['rect_large', 'rect_medium', 'square_small'],
            ],
            [
                'id' => Advertisement::SLOT_CAMPAIGN_SIDEBAR,
                'name' => 'ক্যাম্পেইন সাইডবার ব্যানার (Campaign Sidebar Ad)',
                'desc' => 'ক্যাম্পেইন বিস্তারিত পাতায় ফ্রেম ও শেয়ার অপশনের ডানপাশে সাইডবার ব্যানার',
                'recommended_variants' => ['half_page', 'skyscraper_wide', 'rect_medium'],
            ],
            [
                'id' => Advertisement::SLOT_DOWNLOAD_MODAL,
                'name' => 'ডাউনলোড সম্পন্ন স্পন্সর ব্যানার (Download Modal Ad)',
                'desc' => 'ব্যবহারকারী ছবি ডাউনলোড করার পর যে সাফল্য পপআপ আসে সেখানে স্পন্সর বিজ্ঞাপন',
                'recommended_variants' => ['download_dialog_banner', 'rect_medium'],
            ],
            [
                'id' => Advertisement::SLOT_FOOTER_STICKY,
                'name' => 'স্টিকি ফুটার ফ্লটিং বার (Sticky Floating Bottom Bar)',
                'desc' => 'ব্রাউজার স্ক্রিনের একদম নিচে ফিক্সড ভাসমান ব্যানার যাতে ক্লোজ করার সুবিধাও থাকবে',
                'recommended_variants' => ['sticky_bottom_bar', 'leaderboard_super', 'mobile_large_banner'],
            ],
            [
                'id' => Advertisement::SLOT_NEWS_CARD,
                'name' => 'নিউজ কার্ড ও মেকার প্যানেল (News Card Suite Ad)',
                'desc' => 'নিউজ কার্ড ডিরেক্টরি (/news-card) ও মেকার পেজে (/news-card/maker) স্পন্সর ব্যানার',
                'recommended_variants' => ['leaderboard_standard', 'billboard_mega', 'mobile_large_banner'],
            ],
            [
                'id' => Advertisement::SLOT_DAILY_CARD,
                'name' => 'ডেইলি কার্ড পেজ ব্যানার (Daily Card Page Ad)',
                'desc' => '৬৪ জেলার ডেইলি কার্ড পেজে (/daily-card) প্রদর্শিত ব্যানার',
                'recommended_variants' => ['leaderboard_standard', 'rect_medium', 'mobile_large_banner'],
            ],
            [
                'id' => Advertisement::SLOT_RESOURCES,
                'name' => 'ডিজাইন রিসোর্স হাব (Design Resources Ad)',
                'desc' => 'ডিজাইন রিসোর্স তালিকা ও বিস্তারিত পেজে (/design-resources) ব্যানার',
                'recommended_variants' => ['leaderboard_super', 'leaderboard_standard', 'rect_large'],
            ],
            [
                'id' => Advertisement::SLOT_TOOLS,
                'name' => '১৪+ ফ্রি টুলস পেজ (Bangladesh Tools Ad)',
                'desc' => 'টুলস ডিরেক্টরি ও নামাজ/রমজান/ক্যালেন্ডার/ক্যালকুলেটর পেজে ব্যানার',
                'recommended_variants' => ['leaderboard_standard', 'rect_medium', 'mobile_large_banner'],
            ],
            [
                'id' => Advertisement::SLOT_CHECKER_VOICE,
                'name' => 'সাইট চেকার ও AI ভয়েস স্টুডিও (Checker & AI Voice Ad)',
                'desc' => 'নিউজ সাইট চেকার (/checker) ও বাংলা AI ভয়েস স্টুডিও (/ai-voice) পেজে ব্যানার',
                'recommended_variants' => ['leaderboard_standard', 'download_dialog_banner', 'mobile_large_banner'],
            ],
        ];

        $adsSettings = [
            'ad_free_for_pro' => (bool) PlatformSetting::get('ad_free_for_pro', true),
            'ads_placeholder_enabled' => (bool) PlatformSetting::get('ads_placeholder_enabled', false),
            'ads_placeholder_url' => (string) PlatformSetting::get('ads_placeholder_url', '/contact'),
            'ads_txt_content' => (string) PlatformSetting::get('ads_txt_content', ''),
            'is_super_admin' => (bool) Auth::user()?->isSuperAdmin(),
        ];

        return Inertia::render('Admin/Advertisements', [
            'advertisements' => $ads,
            'slots' => $slots,
            'variants' => Advertisement::VARIANTS,
            'adsSettings' => $adsSettings,
            'stats' => [
                'total' => $allAds->count(),
                'active' => $allAds->where('is_active', true)->count(),
                'impressions' => $totalImpressions,
                'clicks' => $totalClicks,
                'ctr' => $ctr.'%',
            ],
            'filters' => [
                'slot' => $slotFilter ?? '',
                'status' => $statusFilter ?? '',
                'audience' => $audienceFilter ?? '',
            ],
        ]);
    }

    /**
     * Store a newly created advertisement
     */
    public function store(Request $request)
    {
        Advertisement::ensureTableExists();

        $request->merge([
            'is_active' => $request->boolean('is_active'),
            'open_in_new_tab' => $request->boolean('open_in_new_tab', true),
            'can_skip' => $request->boolean('can_skip', true),
            'hide_for_pro' => $request->boolean('hide_for_pro', false),
        ]);

        $request->validate([
            'title' => 'required|string|max:255',
            'slot' => 'required|string|max:100',
            'size_variant' => 'required|string|max:100',
            'custom_width' => 'nullable|integer|min:20|max:3000',
            'custom_height' => 'nullable|integer|min:20|max:3000',
            'type' => 'required|in:image,code',
            'image_url' => [
                'nullable',
                'string',
                'max:1000',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && ! self::isSafeRedirectOrLinkUrl($trimmed)) {
                        $fail('বিজ্ঞাপনের ইমেজ লিংক অবশ্যই বৈধ http(s):// বা সাইটের / পাথ হতে হবে।');
                    }
                },
            ],
            'image_fit' => 'nullable|in:contain,cover',
            'image_file' => 'nullable|file|image|max:8192',
            'target_url' => [
                'nullable',
                'string',
                'max:1000',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && ! self::isSafeRedirectOrLinkUrl($trimmed)) {
                        $fail('বিজ্ঞাপনের টার্গেট লিংক অবশ্যই বৈধ http(s):// বা সাইটের / পাথ হতে হবে।');
                    }
                },
            ],
            'code_snippet' => 'nullable|string',
            'device_target' => 'required|in:all,desktop,mobile',
            'audience_target' => 'nullable|in:all,guests_only,users_only,creators_only',
            'hide_for_pro' => 'boolean',
            'can_skip' => 'boolean',
            'skip_timer_seconds' => 'nullable|integer|min:0|max:60',
            'popup_delay_seconds' => 'nullable|integer|min:0|max:120',
            'popup_frequency' => 'nullable|in:once_per_session,once_per_24h,always',
            'order' => 'nullable|integer',
            'is_active' => 'boolean',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $data = $request->only([
            'title', 'slot', 'size_variant', 'custom_width', 'custom_height',
            'type', 'target_url', 'image_fit',
            'open_in_new_tab', 'code_snippet', 'device_target', 'audience_target',
            'hide_for_pro',
            'can_skip', 'skip_timer_seconds',
            'popup_delay_seconds', 'popup_frequency', 'order',
            'is_active', 'start_date', 'end_date',
        ]);

        if ($data['type'] === 'code' && ! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন কাস্টম HTML/JS কোড বিজ্ঞাপন যুক্ত করতে পারবেন।');
        }

        if ($request->filled('image_url')) {
            $data['image_url'] = $request->image_url;
        }

        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $ext = strtolower((string) ($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'png'));
            $fileName = time().'_ad_'.Str::slug($request->title).'.'.$ext;
            $file->storeAs('advertisements', $fileName, 'public');

            $storedPath = storage_path('app/public/advertisements/'.$fileName);
            $publicDir = public_path('storage/advertisements');
            if (! file_exists($publicDir)) {
                @mkdir($publicDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $publicDir.'/'.$fileName);
            }
            $data['image_url'] = '/storage/advertisements/'.$fileName;
        }

        Advertisement::create($data);

        Advertisement::clearCache();

        return back()->with('success', 'নতুন বিজ্ঞাপন সফলভাবে তৈরি করা হয়েছে।');
    }

    /**
     * Update an advertisement
     */
    public function update(Request $request, int $id)
    {
        $ad = Advertisement::findOrFail($id);

        if ($request->has('is_active')) {
            $request->merge(['is_active' => $request->boolean('is_active')]);
        }
        if ($request->has('open_in_new_tab')) {
            $request->merge(['open_in_new_tab' => $request->boolean('open_in_new_tab')]);
        }
        if ($request->has('can_skip')) {
            $request->merge(['can_skip' => $request->boolean('can_skip')]);
        }
        if ($request->has('hide_for_pro')) {
            $request->merge(['hide_for_pro' => $request->boolean('hide_for_pro')]);
        }

        $request->validate([
            'title' => 'required|string|max:255',
            'slot' => 'required|string|max:100',
            'size_variant' => 'required|string|max:100',
            'custom_width' => 'nullable|integer|min:20|max:3000',
            'custom_height' => 'nullable|integer|min:20|max:3000',
            'type' => 'required|in:image,code',
            'image_url' => [
                'nullable',
                'string',
                'max:1000',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && ! self::isSafeRedirectOrLinkUrl($trimmed)) {
                        $fail('বিজ্ঞাপনের ইমেজ লিংক অবশ্যই বৈধ http(s):// বা সাইটের / পাথ হতে হবে।');
                    }
                },
            ],
            'image_fit' => 'nullable|in:contain,cover',
            'image_file' => 'nullable|file|image|max:8192',
            'target_url' => [
                'nullable',
                'string',
                'max:1000',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && ! self::isSafeRedirectOrLinkUrl($trimmed)) {
                        $fail('বিজ্ঞাপনের টার্গেট লিংক অবশ্যই বৈধ http(s):// বা সাইটের / পাথ হতে হবে।');
                    }
                },
            ],
            'code_snippet' => 'nullable|string',
            'device_target' => 'required|in:all,desktop,mobile',
            'audience_target' => 'nullable|in:all,guests_only,users_only,creators_only',
            'hide_for_pro' => 'nullable|boolean',
            'can_skip' => 'nullable|boolean',
            'skip_timer_seconds' => 'nullable|integer|min:0|max:60',
            'popup_delay_seconds' => 'nullable|integer|min:0|max:120',
            'popup_frequency' => 'nullable|in:once_per_session,once_per_24h,always',
            'order' => 'nullable|integer',
            'is_active' => 'nullable|boolean',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $data = $request->only([
            'title', 'slot', 'size_variant', 'custom_width', 'custom_height',
            'type', 'target_url', 'image_fit',
            'open_in_new_tab', 'code_snippet', 'device_target', 'audience_target',
            'can_skip', 'skip_timer_seconds',
            'popup_delay_seconds', 'popup_frequency', 'order',
            'start_date', 'end_date',
        ]);

        $wantsCodeChange = ($data['type'] ?? $ad->type) === 'code' || ($request->filled('code_snippet') && $request->input('code_snippet') !== $ad->code_snippet);
        if ($wantsCodeChange && ! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন কাস্টম HTML/JS কোড বিজ্ঞাপন পরিবর্তন করতে পারবেন।');
        }

        if ($request->has('is_active')) {
            $data['is_active'] = $request->boolean('is_active');
        }
        if ($request->has('hide_for_pro')) {
            $data['hide_for_pro'] = $request->boolean('hide_for_pro');
        }

        $oldImageUrl = $ad->image_url;

        if ($request->filled('image_url')) {
            $data['image_url'] = $request->image_url;
        }

        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $ext = strtolower((string) ($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'png'));
            $fileName = time().'_ad_'.Str::slug($request->title).'.'.$ext;
            $file->storeAs('advertisements', $fileName, 'public');

            $storedPath = storage_path('app/public/advertisements/'.$fileName);
            $publicDir = public_path('storage/advertisements');
            if (! file_exists($publicDir)) {
                @mkdir($publicDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $publicDir.'/'.$fileName);
            }
            $data['image_url'] = '/storage/advertisements/'.$fileName;
        }

        $ad->update($data);

        if ($oldImageUrl && $oldImageUrl !== $ad->image_url) {
            self::deleteLocalAdImage($oldImageUrl);
        }

        Advertisement::clearCache();

        return back()->with('success', 'বিজ্ঞাপন সফলভাবে আপডেট করা হয়েছে।');
    }

    /**
     * Toggle active status
     */
    public function toggle(int $id)
    {
        $ad = Advertisement::findOrFail($id);
        $ad->is_active = ! $ad->is_active;
        $ad->save();

        Advertisement::clearCache();

        return back()->with('success', 'বিজ্ঞাপনের স্ট্যাটাস সফলভাবে পরিবর্তিত হয়েছে।');
    }

    /**
     * Delete an advertisement and clean up local uploaded asset.
     */
    public function destroy(int $id)
    {
        $ad = Advertisement::findOrFail($id);
        $oldImage = $ad->image_url;
        $ad->delete();

        if ($oldImage) {
            self::deleteLocalAdImage($oldImage);
        }

        Advertisement::clearCache();

        return back()->with('success', 'বিজ্ঞাপন সফলভাবে মুছে ফেলা হয়েছে।');
    }

    /**
     * Save global advertisement settings (PRO ad-free, sponsor placeholder, ads.txt).
     */
    public function saveSettings(Request $request)
    {
        $validated = $request->validate([
            'ad_free_for_pro' => 'required|boolean',
            'ads_placeholder_enabled' => 'required|boolean',
            'ads_placeholder_url' => [
                'nullable',
                'string',
                'max:500',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && ! self::isSafeRedirectOrLinkUrl($trimmed)) {
                        $fail('যোগাযোগের লিংক অবশ্যই বৈধ http(s):// বা সাইটের / পাথ হতে হবে।');
                    }
                },
            ],
            'ads_txt_content' => 'nullable|string|max:20000',
        ]);

        PlatformSetting::set('ad_free_for_pro', $validated['ad_free_for_pro'] ? '1' : '0', 'boolean');
        PlatformSetting::set('ads_placeholder_enabled', $validated['ads_placeholder_enabled'] ? '1' : '0', 'boolean');
        PlatformSetting::set('ads_placeholder_url', trim((string) ($validated['ads_placeholder_url'] ?? '/contact')) ?: '/contact', 'string');

        if ($request->has('ads_txt_content')) {
            if (! Auth::user()?->isSuperAdmin()) {
                abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ads.txt সম্পাদনা করতে পারবেন।');
            }
            PlatformSetting::set('ads_txt_content', (string) ($validated['ads_txt_content'] ?? ''), 'string');
        }

        Advertisement::clearCache();

        return back()->with('success', 'বিজ্ঞাপন সেটিংস সফলভাবে সংরক্ষিত হয়েছে।');
    }

    /**
     * Serve dynamic /ads.txt (from Super Admin setting, falling back to public/ads.txt).
     */
    public function adsTxt(): HttpResponse
    {
        $content = '';
        try {
            $content = trim((string) PlatformSetting::get('ads_txt_content', ''));
        } catch (\Throwable) {
            $content = '';
        }

        if ($content === '' && is_file(public_path('ads.txt'))) {
            $content = trim((string) file_get_contents(public_path('ads.txt')));
        }

        return response($content !== '' ? $content."\n" : '', 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    private static function deleteLocalAdImage(string $imageUrl): void
    {
        if (! str_starts_with($imageUrl, '/storage/advertisements/')) {
            return;
        }
        $fileName = basename($imageUrl);
        if ($fileName === '' || $fileName === '.' || $fileName === '..') {
            return;
        }
        $paths = [
            storage_path('app/public/advertisements/'.$fileName),
            public_path('storage/advertisements/'.$fileName),
        ];
        foreach ($paths as $path) {
            if (is_file($path)) {
                @unlink($path);
            }
        }
    }

    /**
     * Record impression (Public API)
     */
    public function recordImpression(int $id)
    {
        try {
            if (! Schema::hasTable('advertisements')) {
                return response()->json(['status' => 'not_available']);
            }
            $ad = Advertisement::find($id);
            if ($ad && $ad->is_active) {
                $ad->recordImpression();
            }

            return response()->json(['status' => 'ok']);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error'], 500);
        }
    }

    /**
     * Record click (Public API)
     */
    public function recordClick(int $id)
    {
        try {
            if (! Schema::hasTable('advertisements')) {
                return response()->json(['status' => 'not_available'], 404);
            }
            $ad = Advertisement::find($id);
            if ($ad) {
                $ad->recordClick();

                return response()->json([
                    'status' => 'ok',
                    'target_url' => $ad->target_url,
                    'open_in_new_tab' => $ad->open_in_new_tab,
                ]);
            }

            return response()->json(['status' => 'not_found'], 404);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error'], 500);
        }
    }

    /**
     * Optional direct click & redirect link
     */
    public function clickRedirect(int $id)
    {
        $ad = Advertisement::findOrFail($id);
        $ad->recordClick();

        if (! empty($ad->target_url) && self::isSafeRedirectOrLinkUrl((string) $ad->target_url)) {
            $target = trim((string) $ad->target_url);

            return str_starts_with($target, '/') ? redirect($target) : redirect()->away($target);
        }

        return redirect('/');
    }

    private static function isSafeRedirectOrLinkUrl(string $url): bool
    {
        $trimmed = trim($url);
        if ($trimmed === '') {
            return true;
        }
        if (str_starts_with($trimmed, '/') && ! str_starts_with($trimmed, '//')) {
            return true;
        }
        $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));

        return in_array($scheme, ['http', 'https'], true) && filter_var($trimmed, FILTER_VALIDATE_URL) !== false;
    }
}
