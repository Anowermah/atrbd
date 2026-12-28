<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\SocialAutoRule;
use App\Models\SocialScheduledPost;
use App\Models\UserSubscription;
use App\Services\AiProviderService;
use App\Services\AiUsageService;
use App\Services\BangladeshDailyDataService;
use App\Services\CronRunnerService;
use App\Services\DatabaseAutoHealService;
use App\Services\MetaGraphService;
use App\Services\SocialAutomationEngine;
use App\Services\SocialCardRenderService;
use App\Services\TelegramBotService;
use App\Services\YouTubeService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class SocialAutomationController extends Controller
{
    public function __construct(
        private readonly MetaGraphService $meta,
        private readonly SocialCardRenderService $renderer,
        private readonly SocialAutomationEngine $engine,
        private readonly BangladeshDailyDataService $dailyData
    ) {}

    /**
     * Unified Social Media Automation Studio (/social-automation).
     */
    public function index(Request $request): Response|RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $user = Auth::user();
        $isAdmin = (bool) $user?->isAdmin();
        if (! (bool) PlatformSetting::get('social_automation_enabled', true) && ! $isAdmin) {
            return redirect()->route('home')->with('error', 'সোশ্যাল মিডিয়া অটোমেশন ফিচারটি বর্তমানে বন্ধ রয়েছে।');
        }

        $requirePro = (bool) PlatformSetting::get('social_automation_require_pro', true);
        $hasActivePro = $this->userHasActivePro($user);

        $accounts = $user && Schema::hasTable('social_accounts')
            ? SocialAccount::where('user_id', $user->id)
                ->orderByDesc('is_default')
                ->latest()
                ->get()
                ->map(fn (SocialAccount $a) => [
                    'id' => $a->id,
                    'platform' => $a->platform,
                    'account_id' => $a->account_id,
                    'account_name' => $a->account_name,
                    'username' => $a->username,
                    'avatar_url' => $a->avatar_url,
                    'ig_account_id' => $a->ig_account_id,
                    'ig_username' => $a->ig_username,
                    'is_active' => (bool) $a->is_active,
                    'is_default' => (bool) $a->is_default,
                    'last_posted_at' => $a->last_posted_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'last_error' => $a->last_error,
                ])
            : collect();

        $rules = $user && Schema::hasTable('social_auto_rules')
            ? SocialAutoRule::with('account:id,account_name,avatar_url,ig_username')
                ->where('user_id', $user->id)
                ->latest()
                ->get()
                ->map(fn (SocialAutoRule $r) => [
                    'id' => $r->id,
                    'social_account_id' => $r->social_account_id,
                    'account_name' => $r->account?->account_name,
                    'name' => $r->name,
                    'rule_type' => $r->rule_type,
                    'media_format' => $r->media_format,
                    'schedule_time' => $r->schedule_time,
                    'days_of_week' => $r->days_of_week ?: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'],
                    'district' => $r->district,
                    'card_modules' => $r->card_modules ?: ['prayer', 'weather', 'date', 'history'],
                    'ai_topic' => $r->ai_topic,
                    'custom_prompt' => $r->custom_prompt,
                    'rss_url' => $r->rss_url,
                    'brand_name' => $r->brand_name,
                    'theme_color' => $r->theme_color ?: '#0a6b0a',
                    'add_first_comment_link' => (bool) $r->add_first_comment_link,
                    'cross_post_instagram' => (bool) $r->cross_post_instagram,
                    'is_active' => (bool) $r->is_active,
                    'last_run_at' => $r->last_run_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'last_status' => $r->last_status,
                    'last_message' => $r->last_message,
                    'total_posts' => (int) $r->total_posts,
                ])
            : collect();

        $posts = $user && Schema::hasTable('social_scheduled_posts')
            ? SocialScheduledPost::with('account:id,account_name,avatar_url')
                ->where('user_id', $user->id)
                ->latest()
                ->take(40)
                ->get()
                ->map(fn (SocialScheduledPost $p) => [
                    'id' => $p->id,
                    'social_account_id' => $p->social_account_id,
                    'account_name' => $p->account?->account_name,
                    'platform' => $p->platform,
                    'media_type' => $p->media_type,
                    'source_type' => $p->source_type,
                    'title' => $p->title,
                    'caption' => $p->caption,
                    'first_comment' => $p->first_comment,
                    'media_url' => $p->media_url,
                    'scheduled_at' => $p->scheduled_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'published_at' => $p->published_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'status' => $p->status,
                    'remote_post_id' => $p->remote_post_id,
                    'remote_permalink' => $p->remote_permalink,
                    'error_message' => $p->error_message,
                ])
            : collect();

        return Inertia::render('Social/AutomationHub', [
            'accounts' => $accounts,
            'rules' => $rules,
            'posts' => $posts,
            'districts' => $this->dailyData->getDistricts(),
            'metaOAuthConfigured' => $this->meta->isOAuthConfigured(),
            'youtubeOAuthConfigured' => app(YouTubeService::class)->isOAuthConfigured(),
            'telegramAutoPostEnabled' => (bool) PlatformSetting::get('telegram_autopost_enabled', true),
            'youtubeAutoPostEnabled' => (bool) PlatformSetting::get('youtube_autopost_enabled', true),
            'fbAutoFirstCommentEnabled' => (bool) PlatformSetting::get('fb_auto_first_comment_enabled', true),
            'fbDefaultFirstCommentTemplate' => (string) PlatformSetting::get('fb_default_first_comment_template', 'বিস্তারিত পড়ুন লিংকে: {link}'),
            'platformTelegramBotConfigured' => trim((string) PlatformSetting::get('telegram_bot_token', '')) !== '',
            'platformTelegramBotUsername' => ltrim(trim((string) PlatformSetting::get('telegram_bot_username', '')), '@'),
            'requirePro' => $requirePro,
            'hasActivePro' => $hasActivePro,
            'capabilities' => [
                'gd' => $this->renderer->hasGd(),
                'ffmpeg' => $this->renderer->isFfmpegAvailable(),
                'aiConfigured' => (bool) app(AiProviderService::class)->activeConfig()['configured'],
            ],
            'prefill' => [
                'tab' => (string) $request->query('tab', ''),
                'title' => (string) $request->query('title', ''),
                'caption' => (string) $request->query('caption', ''),
                'first_comment' => (string) $request->query('first_comment', ''),
                'media_type' => (string) $request->query('media_type', 'photo'),
                'media_url' => (string) $request->query('media_url', ''),
            ],
        ]);
    }

    /**
     * Step 1 of 1-Click Facebook Page + Instagram Business OAuth.
     */
    public function redirectToMeta(Request $request): RedirectResponse
    {
        if (! $this->meta->isOAuthConfigured()) {
            return redirect()->route('social.automation')->with('error', 'সুপার অ্যাডমিন এখনো Meta App ID ও App Secret কনফিগার করেননি। নিচ থেকে ম্যানুয়াল Page Token দিয়ে পেজ যুক্ত করতে পারেন।');
        }

        $state = Str::random(32);
        $request->session()->put('meta_oauth_state', $state);
        $redirectUri = route('social.meta.callback');

        return redirect()->away($this->meta->buildOAuthUrl($redirectUri, $state));
    }

    /**
     * Step 2 of 1-Click Facebook Page OAuth callback — saves all managed pages + linked IG Business accounts.
     */
    public function handleMetaCallback(Request $request): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $expectedState = (string) $request->session()->pull('meta_oauth_state', '');
        $receivedState = (string) $request->query('state', '');
        if ($expectedState === '' || ! hash_equals($expectedState, $receivedState)) {
            return redirect()->route('social.automation')->with('error', 'Facebook OAuth সিকিউরিটি যাচাই ব্যর্থ হয়েছে। আবার চেষ্টা করুন।');
        }

        if ($request->filled('error')) {
            return redirect()->route('social.automation')->with('error', 'Facebook সংযোগ বাতিল করা হয়েছে: '.(string) $request->query('error_description', $request->query('error')));
        }

        $code = (string) $request->query('code', '');
        if ($code === '') {
            return redirect()->route('social.automation')->with('error', 'Facebook থেকে অথরাইজেশন কোড পাওয়া যায়নি।');
        }

        $res = $this->meta->exchangeCodeForPages($code, route('social.meta.callback'));
        if (! $res['ok']) {
            return redirect()->route('social.automation')->with('error', $res['error'] ?: 'Facebook পেজ যুক্ত করতে ব্যর্থ হয়েছে।');
        }

        if (empty($res['pages'])) {
            return redirect()->route('social.automation')->with('error', 'আপনার Facebook অ্যাকাউন্টে ম্যানেজ করার মতো কোনো পেজ পাওয়া যায়নি।');
        }

        $userId = (int) Auth::id();
        $hasDefault = SocialAccount::where('user_id', $userId)->where('is_default', true)->exists();
        $count = 0;

        foreach ($res['pages'] as $p) {
            SocialAccount::updateOrCreate(
                [
                    'user_id' => $userId,
                    'platform' => 'facebook_page',
                    'account_id' => $p['account_id'],
                ],
                [
                    'account_name' => $p['account_name'],
                    'username' => $p['username'],
                    'avatar_url' => $p['avatar_url'],
                    'access_token' => $p['access_token'],
                    'ig_account_id' => $p['ig_account_id'],
                    'ig_username' => $p['ig_username'],
                    'is_active' => true,
                    'is_default' => ! $hasDefault && $count === 0,
                    'token_status' => 'active',
                    'meta' => ! empty($p['fb_user_id']) ? ['fb_user_id' => $p['fb_user_id']] : null,
                    'last_error' => null,
                ]
            );
            $count++;
        }

        return redirect()->route('social.automation')->with('success', "🎉 সফলভাবে {$count}টি Facebook পেজ যুক্ত হয়েছে! এখন অটো-পোস্ট রুল বা শিডিউল চালু করতে পারেন।");
    }

    /**
     * Manual Facebook Page ID + Access Token connection (live-verified via Meta Graph API).
     */
    public function connectManual(Request $request): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $validated = $request->validate([
            'page_id' => ['required', 'string', 'max:120'],
            'access_token' => ['required', 'string', 'max:1500'],
            'custom_name' => ['nullable', 'string', 'max:160'],
        ]);

        $pageId = trim($validated['page_id']);
        $token = trim($validated['access_token']);
        $verify = $this->meta->verifyPageToken($pageId, $token);

        if (! $verify['ok'] || ! $verify['page']) {
            return back()->with('error', '❌ Facebook যাচাই ব্যর্থ: '.($verify['error'] ?: 'সঠিক Page ID ও Page Access Token দিন।'));
        }

        $page = $verify['page'];
        $userId = (int) Auth::id();
        $hasDefault = SocialAccount::where('user_id', $userId)->where('is_default', true)->exists();

        SocialAccount::updateOrCreate(
            [
                'user_id' => $userId,
                'platform' => 'facebook_page',
                'account_id' => $page['account_id'],
            ],
            [
                'account_name' => trim((string) ($validated['custom_name'] ?? '')) ?: $page['account_name'],
                'username' => $page['username'],
                'avatar_url' => $page['avatar_url'],
                'access_token' => $token,
                'ig_account_id' => $page['ig_account_id'],
                'ig_username' => $page['ig_username'],
                'is_active' => true,
                'is_default' => ! $hasDefault,
                'last_error' => null,
            ]
        );

        return back()->with('success', "✅ \"{$page['account_name']}\" ফেসবুক পেজটি যাচাই হয়ে সফলভাবে যুক্ত হয়েছে!");
    }

    /**
     * Connect a Telegram Channel or Group for scheduled / RSS / Daily auto-posting.
     */
    public function connectTelegramChannel(Request $request, TelegramBotService $telegram): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        if (! (bool) PlatformSetting::get('telegram_autopost_enabled', true) && ! Auth::user()?->isAdmin()) {
            return back()->with('error', 'সুপার অ্যাডমিন বর্তমানে Telegram চ্যানেল অটো-পোস্ট বন্ধ রেখেছেন।');
        }

        $validated = $request->validate([
            'channel_id' => ['required', 'string', 'max:120'],
            'channel_name' => ['required', 'string', 'max:140'],
            'bot_token' => ['nullable', 'string', 'max:255'],
        ]);

        $chatId = trim($validated['channel_id']);
        $customToken = trim((string) ($validated['bot_token'] ?? ''));
        $effectiveToken = $customToken !== '' ? $customToken : $telegram->botToken();

        if ($effectiveToken === '') {
            return back()->with('error', 'একটি Telegram Bot Token দিন (অথবা সুপার অ্যাডমিনকে প্ল্যাটফর্ম Telegram বট কনফিগার করতে বলুন)।');
        }

        $test = $telegram->sendMessage(
            $chatId,
            "✅ <b>ATRBD Auto-Post সংযুক্ত হয়েছে!</b>\nচ্যানেল: ".htmlspecialchars($validated['channel_name'], ENT_QUOTES, 'UTF-8'),
            null,
            $effectiveToken
        );

        if (! $test['ok']) {
            return back()->with('error', '❌ Telegram চ্যানেল যাচাই ব্যর্থ: '.($test['error'] ?: 'বটটিকে চ্যানেলের Admin বানান এবং সঠিক @username বা Chat ID দিন।'));
        }

        SocialAccount::updateOrCreate(
            [
                'user_id' => (int) Auth::id(),
                'platform' => 'telegram_channel',
                'account_id' => $chatId,
            ],
            [
                'account_name' => trim($validated['channel_name']),
                'username' => str_starts_with($chatId, '@') ? ltrim($chatId, '@') : null,
                'access_token' => $customToken,
                'is_active' => true,
                'token_status' => 'active',
                'last_error' => null,
            ]
        );

        return back()->with('success', "✅ \"{$validated['channel_name']}\" Telegram চ্যানেলটি যাচাই হয়ে সফলভাবে যুক্ত হয়েছে!");
    }

    /**
     * Step 1 of YouTube Channel OAuth for automated YouTube Shorts uploads.
     */
    public function redirectToYouTube(Request $request, YouTubeService $youtube): RedirectResponse
    {
        if (! (bool) PlatformSetting::get('youtube_autopost_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('social.automation')->with('error', 'সুপার অ্যাডমিন বর্তমানে YouTube Shorts অটো-পোস্ট বন্ধ রেখেছেন।');
        }

        if (! $youtube->isOAuthConfigured()) {
            return redirect()->route('social.automation')->with('error', 'সুপার অ্যাডমিন এখনো YouTube / Google OAuth Client ID ও Secret কনফিগার করেননি।');
        }

        $state = Str::random(32);
        $request->session()->put('youtube_oauth_state', $state);

        return redirect()->away($youtube->buildOAuthUrl(route('social.youtube.callback'), $state));
    }

    /**
     * Step 2 of YouTube Channel OAuth callback.
     */
    public function handleYouTubeCallback(Request $request, YouTubeService $youtube): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $expectedState = (string) $request->session()->pull('youtube_oauth_state', '');
        $receivedState = (string) $request->query('state', '');
        if ($expectedState === '' || ! hash_equals($expectedState, $receivedState)) {
            return redirect()->route('social.automation')->with('error', 'YouTube OAuth সিকিউরিটি যাচাই ব্যর্থ হয়েছে।');
        }

        if ($request->filled('error')) {
            return redirect()->route('social.automation')->with('error', 'YouTube সংযোগ বাতিল হয়েছে: '.(string) $request->query('error'));
        }

        $code = (string) $request->query('code', '');
        if ($code === '') {
            return redirect()->route('social.automation')->with('error', 'Google থেকে অথরাইজেশন কোড পাওয়া যায়নি।');
        }

        $res = $youtube->exchangeCodeForChannel($code, route('social.youtube.callback'));
        if (! $res['ok'] || empty($res['channel'])) {
            return redirect()->route('social.automation')->with('error', $res['error'] ?: 'YouTube চ্যানেল যুক্ত করতে ব্যর্থ।');
        }

        $ch = $res['channel'];
        SocialAccount::updateOrCreate(
            [
                'user_id' => (int) Auth::id(),
                'platform' => 'youtube_channel',
                'account_id' => $ch['account_id'],
            ],
            [
                'account_name' => $ch['account_name'],
                'username' => $ch['username'] ?: null,
                'avatar_url' => $ch['avatar_url'] ?: null,
                'access_token' => $ch['access_token'],
                'token_expires_at' => $ch['expires_at'],
                'token_status' => 'active',
                'is_active' => true,
                'meta' => $ch['refresh_token'] !== '' ? ['refresh_token' => $ch['refresh_token']] : null,
                'last_error' => null,
            ]
        );

        return redirect()->route('social.automation')->with('success', "🎬 \"{$ch['account_name']}\" YouTube চ্যানেল সফলভাবে যুক্ত হয়েছে! এখন Shorts অটো-আপলোড করতে পারবেন।");
    }

    public function setDefaultAccount(int $id): RedirectResponse
    {
        $userId = (int) Auth::id();
        $account = SocialAccount::where('user_id', $userId)->findOrFail($id);
        SocialAccount::where('user_id', $userId)->update(['is_default' => false]);
        $account->update(['is_default' => true]);

        return back()->with('success', "\"{$account->account_name}\" ডিফল্ট পেজ হিসেবে সেট করা হয়েছে।");
    }

    public function destroyAccount(int $id): RedirectResponse
    {
        $account = SocialAccount::where('user_id', Auth::id())->findOrFail($id);
        $name = $account->account_name;
        $account->delete();

        return back()->with('success', "\"{$name}\" পেজটি সংযোগ বিচ্ছিন্ন করা হয়েছে।");
    }

    /**
     * Create a new Recurring Auto-Post Rule (Daily Card / AI Quote / RSS News Card or Reel).
     */
    public function storeRule(Request $request): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();
        if (! $this->canUseAutomation()) {
            return redirect()->route('pricing')->with('error', 'অটো-পোস্ট রুল চালু করতে অনুগ্রহ করে একটি সক্রিয় PRO প্যাকেজ নিন।');
        }

        $validated = $request->validate([
            'social_account_id' => ['required', 'integer'],
            'name' => ['required', 'string', 'max:160'],
            'rule_type' => ['required', 'in:daily_card,ai_quote,rss_news'],
            'media_format' => ['required', 'in:photo_card,reel_video'],
            'schedule_time' => ['required', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'days_of_week' => ['nullable', 'array'],
            'days_of_week.*' => ['in:sat,sun,mon,tue,wed,thu,fri'],
            'district' => ['nullable', 'string', 'max:60'],
            'card_modules' => ['nullable', 'array'],
            'card_modules.*' => ['in:prayer,weather,date,history'],
            'ai_topic' => ['nullable', 'in:islamic,motivational,tech,health,bangladesh,custom'],
            'custom_prompt' => ['nullable', 'string', 'max:500'],
            'rss_url' => ['nullable', 'url', 'max:500'],
            'brand_name' => ['nullable', 'string', 'max:140'],
            'theme_color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'add_first_comment_link' => ['boolean'],
            'cross_post_instagram' => ['boolean'],
        ]);

        $account = SocialAccount::where('user_id', Auth::id())->findOrFail((int) $validated['social_account_id']);

        if ($validated['rule_type'] === 'rss_news' && empty($validated['rss_url'])) {
            return back()->with('error', 'RSS নিউজ অটো-রুলের জন্য সঠিক RSS ফিড URL দিন।');
        }

        SocialAutoRule::create([
            'user_id' => Auth::id(),
            'social_account_id' => $account->id,
            'name' => trim($validated['name']),
            'rule_type' => $validated['rule_type'],
            'media_format' => $validated['media_format'],
            'schedule_time' => $validated['schedule_time'],
            'days_of_week' => ! empty($validated['days_of_week']) ? array_values(array_unique($validated['days_of_week'])) : ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'],
            'district' => $validated['district'] ?: 'dhaka',
            'card_modules' => ! empty($validated['card_modules']) ? array_values(array_unique($validated['card_modules'])) : ['prayer', 'weather', 'date', 'history'],
            'ai_topic' => $validated['ai_topic'] ?: 'islamic',
            'custom_prompt' => $validated['custom_prompt'] ?? null,
            'rss_url' => $validated['rss_url'] ?? null,
            'brand_name' => trim((string) ($validated['brand_name'] ?? '')) ?: $account->account_name,
            'theme_color' => $validated['theme_color'] ?: '#0a6b0a',
            'add_first_comment_link' => $request->boolean('add_first_comment_link', true),
            'cross_post_instagram' => $request->boolean('cross_post_instagram', false),
            'is_active' => true,
        ]);

        return back()->with('success', '✅ নতুন অটো-পোস্ট রুল তৈরি হয়েছে! নির্ধারিত সময়েই অটো ডিজাইন তৈরি হয়ে পোস্ট হবে।');
    }

    public function toggleRule(int $id): RedirectResponse
    {
        $rule = SocialAutoRule::where('user_id', Auth::id())->findOrFail($id);
        $rule->update(['is_active' => ! $rule->is_active]);

        return back()->with('success', $rule->is_active ? 'অটো-পোস্ট রুল চালু করা হয়েছে।' : 'অটো-পোস্ট রুল সাময়িকভাবে বন্ধ করা হয়েছে।');
    }

    public function runRuleNow(int $id): RedirectResponse
    {
        if (! $this->canUseAutomation()) {
            return redirect()->route('pricing')->with('error', 'অটো-পোস্ট চালাতে সক্রিয় PRO সাবস্ক্রিপশন প্রয়োজন।');
        }

        $rule = SocialAutoRule::with('account')->where('user_id', Auth::id())->findOrFail($id);
        $res = $this->engine->executeRule($rule);

        return $res['ok']
            ? back()->with('success', '🚀 '.$res['message'])
            : back()->with('error', '❌ '.$res['message']);
    }

    public function destroyRule(int $id): RedirectResponse
    {
        $rule = SocialAutoRule::where('user_id', Auth::id())->findOrFail($id);
        $rule->delete();

        return back()->with('success', 'অটো-পোস্ট রুল মুছে ফেলা হয়েছে।');
    }

    /**
     * Create a Scheduled Post / Reel OR Publish Immediately.
     */
    public function storePost(Request $request): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();
        if (! $this->canUseAutomation()) {
            return redirect()->route('pricing')->with('error', 'ফেসবুক পোস্ট ও রিলস শিডিউল করতে অনুগ্রহ করে সক্রিয় PRO প্যাকেজ নিন।');
        }

        $validated = $request->validate([
            'social_account_id' => ['required', 'integer'],
            'media_type' => ['required', 'in:photo,reel,text'],
            'title' => ['nullable', 'string', 'max:240'],
            'caption' => ['required', 'string', 'max:5000'],
            'first_comment' => ['nullable', 'string', 'max:1000'],
            'scheduled_at' => ['nullable', 'date'],
            'publish_now' => ['nullable', 'boolean'],
            'cross_post_instagram' => ['nullable', 'boolean'],
            'media_url' => ['nullable', 'string', 'max:600'],
            'media_file' => ['nullable', 'file', 'max:102400'], // up to 100MB for Reels MP4/WebM
            'source_type' => ['nullable', 'string', 'max:40'],
        ]);

        $account = SocialAccount::where('user_id', Auth::id())->findOrFail((int) $validated['social_account_id']);
        $mediaUrl = trim((string) ($validated['media_url'] ?? '')) ?: null;

        if ($request->hasFile('media_file')) {
            $file = $request->file('media_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: ($validated['media_type'] === 'reel' ? 'mp4' : 'png'));
            $allowedPhoto = ['png', 'jpg', 'jpeg', 'webp'];
            $allowedVideo = ['mp4', 'webm', 'mov'];

            if ($validated['media_type'] === 'reel' && ! in_array($ext, $allowedVideo, true)) {
                return back()->with('error', 'রিলস ভিডিওর জন্য MP4, WebM বা MOV ফাইল আপলোড করুন।');
            }
            if ($validated['media_type'] === 'photo' && ! in_array($ext, $allowedPhoto, true)) {
                return back()->with('error', 'ছবির জন্য PNG, JPG বা WebP ফাইল আপলোড করুন।');
            }

            $folder = $validated['media_type'] === 'reel' ? 'social-reels' : 'social-cards';
            $filename = ($validated['media_type'] === 'reel' ? 'reel-' : 'card-').time().'-'.Str::random(6).'.'.$ext;
            $stored = $file->storeAs($folder, $filename, 'public');
            $mediaUrl = '/storage/'.$stored;
        }

        if (in_array($validated['media_type'], ['photo', 'reel'], true) && ! $mediaUrl) {
            return back()->with('error', $validated['media_type'] === 'reel' ? 'অনুগ্রহ করে একটি রিলস ভিডিও (MP4/WebM) আপলোড করুন।' : 'অনুগ্রহ করে একটি ফটোকার্ড/ছবি আপলোড করুন বা প্রিভিউ জেনারেট করুন।');
        }

        $publishNow = $request->boolean('publish_now');
        $scheduledAt = null;
        if (! $publishNow && ! empty($validated['scheduled_at'])) {
            $scheduledAt = Carbon::parse($validated['scheduled_at'], 'Asia/Dhaka')->utc();
        } else {
            $scheduledAt = now();
        }

        $post = SocialScheduledPost::create([
            'user_id' => Auth::id(),
            'social_account_id' => $account->id,
            'platform' => $request->boolean('cross_post_instagram') && ! empty($account->ig_account_id) ? 'both' : 'facebook_page',
            'media_type' => $validated['media_type'],
            'source_type' => $validated['source_type'] ?: 'manual',
            'title' => trim((string) ($validated['title'] ?? '')) ?: mb_substr(trim($validated['caption']), 0, 80),
            'caption' => trim($validated['caption']),
            'first_comment' => trim((string) ($validated['first_comment'] ?? '')) ?: null,
            'media_url' => $mediaUrl,
            'scheduled_at' => $scheduledAt,
            'status' => 'scheduled',
        ]);

        if ($publishNow) {
            $res = $this->engine->publishScheduledPost($post);

            return $res['ok']
                ? back()->with('success', '🚀 '.$res['message'])
                : back()->with('error', '❌ '.$res['message']);
        }

        return back()->with('success', '📅 পোস্টটি শিডিউল কিউতে যুক্ত হয়েছে! নির্ধারিত সময়ে স্বয়ংক্রিয়ভাবে ফেসবুক পেজে প্রকাশিত হবে।');
    }

    public function publishPostNow(int $id): RedirectResponse
    {
        if (! $this->canUseAutomation()) {
            return redirect()->route('pricing')->with('error', 'পোস্ট প্রকাশ করতে সক্রিয় PRO সাবস্ক্রিপশন প্রয়োজন।');
        }

        $post = SocialScheduledPost::with('account')->where('user_id', Auth::id())->findOrFail($id);
        $res = $this->engine->publishScheduledPost($post, true);

        return $res['ok']
            ? back()->with('success', '🚀 '.$res['message'])
            : back()->with('error', '❌ '.$res['message']);
    }

    public function destroyPost(int $id): RedirectResponse
    {
        $post = SocialScheduledPost::where('user_id', Auth::id())->findOrFail($id);
        $post->delete();

        return back()->with('success', 'শিডিউল পোস্টটি মুছে ফেলা হয়েছে।');
    }

    /**
     * 1-Click AI Bangla Caption & Hashtags Generator for the Social Composer.
     */
    public function generateAiCaption(Request $request, AiUsageService $usageService): JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true) || ! (bool) PlatformSetting::get('ai_caption_generator_enabled', true)) {
            return response()->json([
                'ok' => false,
                'message' => 'AI ক্যাপশন জেনারেটর বর্তমানে বন্ধ রাখা হয়েছে।',
            ], 403);
        }

        $validated = $request->validate([
            'topic' => ['required', 'string', 'max:300'],
            'tone' => ['nullable', 'in:engaging,news,islamic,promotional'],
        ]);

        $quota = $usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'ok' => false,
                'limit_reached' => true,
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
        }

        $toneLabels = [
            'engaging' => 'আকর্ষণীয় ও বন্ধুত্বপূর্ণ',
            'news' => 'পেশাদার সংবাদধর্মী',
            'islamic' => 'ভদ্র, হৃদয়স্পর্শী ও ইসলামিক',
            'promotional' => 'প্রোমোশনাল ও মার্কেটিং',
        ];
        $tone = $toneLabels[$validated['tone'] ?? 'engaging'] ?? 'আকর্ষণীয়';
        $topic = trim($validated['topic']);
        $ai = app(AiProviderService::class);
        $cfg = $ai->activeConfig(null, 'copy');

        if ($cfg['configured']) {
            $prompt = "Write a clean {$tone} Facebook Page caption in natural Bengali about: \"{$topic}\".\n"
                .'Include 2 short engaging paragraphs with tasteful emojis and 4 relevant hashtags at the bottom. Output ONLY the caption.';
            $res = $usageService->rememberResponse(
                'social_caption',
                $cfg['provider'].'|'.$cfg['model']."|{$tone}|{$topic}",
                fn (): array => $ai->generateText($prompt, 350, '', 'copy'),
                15
            );
            if (! empty($res['ok']) && ! empty($res['text'])) {
                $caption = trim((string) $res['text']);
                $usageService->consumeQuota($request);
                $usageService->logUsage('social_caption', $topic, $caption, $res, $request, 'copy', 1);

                return response()->json(['ok' => true, 'caption' => $caption, 'engine' => $res['provider']]);
            }
        }

        $fallbackCaption = "✨ {$topic}\n\nআপনার মতামত কমেন্টে জানান এবং পোস্টটি বন্ধুদের সাথে শেয়ার করুন!\n\n#ATRBD #Bangladesh #PhotoCard #DailyUpdate";
        $usageService->consumeQuota($request);
        $usageService->logUsage('social_caption', $topic, $fallbackCaption, ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'], $request, 'copy', 1);

        return response()->json([
            'ok' => true,
            'caption' => $fallbackCaption,
            'engine' => 'local',
        ]);
    }

    /**
     * Live server-side HD PNG Card Preview generator (Daily Card / AI Quote / News Card).
     */
    public function previewCard(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'rule_type' => ['required', 'in:daily_card,ai_quote,rss_news'],
            'district' => ['nullable', 'string', 'max:60'],
            'brand_name' => ['nullable', 'string', 'max:140'],
            'theme_color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'ai_topic' => ['nullable', 'string', 'max:60'],
            'custom_prompt' => ['nullable', 'string', 'max:400'],
            'headline' => ['nullable', 'string', 'max:300'],
        ]);

        $brand = trim((string) ($validated['brand_name'] ?? '')) ?: 'ATRBD';
        $color = $validated['theme_color'] ?: '#0a6b0a';

        if ($validated['rule_type'] === 'daily_card') {
            $bundle = $this->dailyData->getDailyBundle($validated['district'] ?: 'dhaka', 'today');
            $res = $this->renderer->renderDailyCard($bundle, $brand, $color);

            return response()->json($res);
        }

        if ($validated['rule_type'] === 'ai_quote') {
            $gen = $this->engine->generateAiQuoteContent($validated['ai_topic'] ?: 'islamic', $validated['custom_prompt'] ?? null);
            $res = $this->renderer->renderQuoteCard($gen['headline'], $gen['body'], $gen['category_label'], $brand, $color);
            $res['caption'] = $gen['caption'];

            return response()->json($res);
        }

        $headline = trim((string) ($validated['headline'] ?? '')) ?: 'ব্রেকিং আপডেট: অটোমেটিক নিউজ ফটোকার্ড প্রিভিউ';
        $res = $this->renderer->renderNewsCard($headline, null, $brand, $color, now('Asia/Dhaka')->format('d M Y'));

        return response()->json($res);
    }

    /**
     * Secure Token-Protected Web-Cron Endpoint (/cron/social-autopost?token=...).
     * Works effortlessly with cPanel Cron curl, aaPanel, or cron-job.org every 5 minutes with overlap mutex & persistent logs!
     */
    public function cronRun(Request $request, CronRunnerService $runner): JsonResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $expected = trim((string) PlatformSetting::get('cron_secret_token', ''));
        $provided = trim((string) ($request->query('token') ?: $request->header('X-Cron-Token', '')));

        if ($expected === '' || $provided === '' || ! hash_equals($expected, $provided)) {
            return response()->json(['ok' => false, 'message' => 'Unauthorized cron token.'], 403);
        }

        $job = (string) $request->query('job', 'all');
        $res = $runner->runJob($job, 'web_cron', false);

        return response()->json([
            'ok' => $res['ok'],
            'job' => $res['job'],
            'status' => $res['status'],
            'duration_ms' => $res['duration_ms'],
            'ran_at' => now('Asia/Dhaka')->toDateTimeString(),
            'summary' => $res['summary'],
            'error' => $res['error'],
        ], $res['status'] === 'failed' ? 500 : 200);
    }

    /**
     * Meta App Compliance: Deauthorize Callback URL (POST signed_request).
     */
    public function handleMetaDeauthorize(Request $request): JsonResponse
    {
        $signed = (string) $request->input('signed_request', '');
        $payload = $this->meta->parseSignedRequest($signed);
        if (! $payload || empty($payload['user_id'])) {
            return response()->json(['ok' => false, 'message' => 'Invalid signed_request.'], 400);
        }

        $fbUserId = (string) $payload['user_id'];
        if (Schema::hasTable('social_accounts')) {
            SocialAccount::where('meta->fb_user_id', $fbUserId)->update([
                'is_active' => false,
                'token_status' => 'deauthorized',
                'last_error' => 'Meta থেকে অ্যাপটি আন-অথরাইজ করা হয়েছে।',
            ]);
        }

        return response()->json(['ok' => true]);
    }

    /**
     * Meta App Compliance: Data Deletion Request Callback URL (POST signed_request).
     */
    public function handleMetaDataDeletion(Request $request): JsonResponse
    {
        $signed = (string) $request->input('signed_request', '');
        $payload = $this->meta->parseSignedRequest($signed);
        if (! $payload || empty($payload['user_id'])) {
            return response()->json(['ok' => false, 'message' => 'Invalid signed_request.'], 400);
        }

        $fbUserId = (string) $payload['user_id'];
        $code = 'del_'.Str::random(16);
        if (Schema::hasTable('social_accounts')) {
            SocialAccount::where('meta->fb_user_id', $fbUserId)->delete();
        }

        return response()->json([
            'url' => url('/privacy?deletion_code='.$code),
            'confirmation_code' => $code,
        ]);
    }

    private function canUseAutomation(): bool
    {
        $user = Auth::user();
        if (! $user) {
            return false;
        }
        $requirePro = (bool) PlatformSetting::get('social_automation_require_pro', true);
        if (! $requirePro) {
            return true;
        }

        return $this->userHasActivePro($user);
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
