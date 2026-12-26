<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\UserNewsBrand;
use App\Models\UserSubscription;
use App\Services\BangladeshDailyDataService;
use App\Services\DailyAutoPostService;
use App\Services\NewsArticleExtractorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class DailyCardController extends Controller
{
    public function __construct(
        private readonly BangladeshDailyDataService $dailyService
    ) {}

    /**
     * Render 64-district Daily Ready Cards studio.
     */
    public function index(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('daily_card_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'ডেইলি কার্ড ফিচারটি বর্তমানে বন্ধ রয়েছে।');
        }

        $districtSlug = (string) $request->query('district', 'dhaka');
        $day = $request->query('day', 'today') === 'tomorrow' ? 'tomorrow' : 'today';

        return Inertia::render('DailyCard/Index', [
            'districts' => $this->dailyService->getDistricts(),
            'bundle' => $this->dailyService->getDailyBundle($districtSlug, $day),
        ]);
    }

    /**
     * Fetch updated daily data bundle when user switches district or date.
     */
    public function data(Request $request): JsonResponse
    {
        $districtSlug = (string) $request->query('district', 'dhaka');
        $day = $request->query('day', 'today') === 'tomorrow' ? 'tomorrow' : 'today';

        return response()->json([
            'success' => true,
            'bundle' => $this->dailyService->getDailyBundle($districtSlug, $day),
        ]);
    }

    /**
     * Daily Card Auto-Post Scheduler & Pro Showcase (/daily-card/auto-post).
     */
    public function autoPost(DailyAutoPostService $autoPost): Response|RedirectResponse
    {
        $isAdmin = (bool) Auth::user()?->isAdmin();
        if (
            (! (bool) PlatformSetting::get('daily_card_enabled', true) || ! (bool) PlatformSetting::get('daily_autopost_enabled', true))
            && ! $isAdmin
        ) {
            return redirect()->route('home')->with('error', 'ডেইলি কার্ড অটো-পোস্ট ফিচারটি বর্তমানে বন্ধ রয়েছে।');
        }

        $user = Auth::user();
        $brand = $user && Schema::hasTable('user_news_brands')
            ? UserNewsBrand::where('user_id', $user->id)->first()
            : null;

        $requirePro = (bool) PlatformSetting::get('daily_autopost_require_pro', true);
        $hasActivePro = $this->userHasActivePro($user);

        $districtSlug = (string) ($brand?->daily_autopost_district ?: 'dhaka');
        $selectedCards = is_array($brand?->daily_autopost_cards) && ! empty($brand->daily_autopost_cards)
            ? $brand->daily_autopost_cards
            : ['prayer', 'weather', 'date', 'history'];

        $preview = $autoPost->buildDailyPostPayload($districtSlug, $selectedCards, $brand?->org_name);

        return Inertia::render('DailyCard/AutoPost', [
            'districts' => $this->dailyService->getDistricts(),
            'requirePro' => $requirePro,
            'hasActivePro' => $hasActivePro,
            'samplePreview' => $preview['message'],
            'brand' => $brand ? [
                'org_name' => $brand->org_name,
                'daily_autopost_enabled' => (bool) $brand->daily_autopost_enabled,
                'daily_autopost_time' => $brand->daily_autopost_time ?: '08:00',
                'daily_autopost_district' => $districtSlug,
                'daily_autopost_cards' => $selectedCards,
                'facebook_page' => $brand->facebook_page ?: '',
                'fb_page_id' => $brand->fb_page_id ?: '',
                'has_fb_token' => ! empty($brand->fb_page_access_token),
                'telegram_channel_id' => $brand->telegram_channel_id ?: '',
                'has_telegram_token' => ! empty($brand->telegram_bot_token),
                'autopost_webhook_url' => $brand->autopost_webhook_url ?: '',
                'last_run_at' => $brand->daily_autopost_last_run_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'last_status' => $brand->daily_autopost_last_status,
                'last_message' => $brand->daily_autopost_last_message,
            ] : null,
        ]);
    }

    /**
     * Save authenticated user's Daily Card Auto-Post schedule & channel credentials.
     */
    public function saveAutoPost(Request $request): RedirectResponse
    {
        $user = Auth::user();
        $requirePro = (bool) PlatformSetting::get('daily_autopost_require_pro', true);
        if ($requirePro && ! $this->userHasActivePro($user)) {
            return redirect()->route('pricing')->with('error', 'ডেইলি কার্ড অটো পোস্ট প্রো চালু করতে অনুগ্রহ করে একটি সক্রিয় প্যাকেজ নিন।');
        }

        $validated = $request->validate([
            'org_name' => ['nullable', 'string', 'max:120'],
            'daily_autopost_enabled' => ['boolean'],
            'daily_autopost_time' => ['required', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'daily_autopost_district' => ['required', 'string', 'max:60'],
            'daily_autopost_cards' => ['nullable', 'array'],
            'daily_autopost_cards.*' => ['in:prayer,weather,date,history'],
            'facebook_page' => ['nullable', 'string', 'max:255'],
            'fb_page_id' => ['nullable', 'string', 'max:120'],
            'fb_page_access_token' => ['nullable', 'string', 'max:1000'],
            'telegram_channel_id' => ['nullable', 'string', 'max:120'],
            'telegram_bot_token' => ['nullable', 'string', 'max:255'],
            'autopost_webhook_url' => [
                'nullable',
                'url',
                'max:500',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $trimmed = trim((string) $value);
                    if ($trimmed !== '' && ! app(NewsArticleExtractorService::class)->isPublicHttpUrl($trimmed)) {
                        $fail('ওয়েবহুক URL অবশ্যই বৈধ পাবলিক HTTP/HTTPS ঠিকানা হতে হবে।');
                    }
                },
            ],
        ]);

        $brand = UserNewsBrand::firstOrNew(['user_id' => $user->id]);
        $brand->org_name = trim((string) ($validated['org_name'] ?? '')) ?: ($brand->org_name ?: $user->name);
        $brand->daily_autopost_enabled = $request->boolean('daily_autopost_enabled');
        $brand->daily_autopost_time = $validated['daily_autopost_time'];
        $brand->daily_autopost_district = $validated['daily_autopost_district'];
        $brand->daily_autopost_cards = ! empty($validated['daily_autopost_cards'])
            ? array_values(array_unique($validated['daily_autopost_cards']))
            : ['prayer', 'weather', 'date', 'history'];
        $brand->facebook_page = trim((string) ($validated['facebook_page'] ?? '')) ?: null;
        $brand->fb_page_id = trim((string) ($validated['fb_page_id'] ?? '')) ?: null;
        if ($request->filled('fb_page_access_token')) {
            $brand->fb_page_access_token = trim((string) $validated['fb_page_access_token']);
        }
        $brand->telegram_channel_id = trim((string) ($validated['telegram_channel_id'] ?? '')) ?: null;
        if ($request->filled('telegram_bot_token')) {
            $brand->telegram_bot_token = trim((string) $validated['telegram_bot_token']);
        }
        $brand->autopost_webhook_url = trim((string) ($validated['autopost_webhook_url'] ?? '')) ?: null;
        $brand->save();

        return back()->with('success', 'ডেইলি কার্ড অটো-পোস্ট শিডিউল ও চ্যানেল সেটিংস সংরক্ষিত হয়েছে!');
    }

    /**
     * Send an immediate 1-click test Daily Card Auto-Post to configured channels.
     */
    public function testAutoPost(DailyAutoPostService $autoPost): RedirectResponse
    {
        $user = Auth::user();
        $requirePro = (bool) PlatformSetting::get('daily_autopost_require_pro', true);
        if ($requirePro && ! $this->userHasActivePro($user)) {
            return redirect()->route('pricing')->with('error', 'টেস্ট অটো-পোস্ট পাঠাতে একটি সক্রিয় PRO সাবস্ক্রিপশন প্রয়োজন।');
        }

        $brand = UserNewsBrand::where('user_id', $user->id)->first();
        if (! $brand) {
            return back()->with('error', 'আগে আপনার অটো-পোস্ট সেটিংস ও Telegram/Facebook/Webhook তথ্য সেভ করুন।');
        }

        $result = $autoPost->dispatchForBrand($brand);

        return $result['success']
            ? back()->with('success', '✅ টেস্ট পোস্ট সম্পন্ন! '.$result['summary'])
            : back()->with('error', '❌ '.$result['summary']);
    }

    private function userHasActivePro($user): bool
    {
        if (! $user) {
            return false;
        }
        if ($user->isAdmin()) {
            return true;
        }
        if (! Schema::hasTable('user_subscriptions')) {
            return false;
        }

        return UserSubscription::where('user_id', $user->id)
            ->where('status', 'active')
            ->where(function ($q) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
            })
            ->exists();
    }
}
