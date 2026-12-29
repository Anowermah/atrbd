<?php

namespace App\Http\Controllers;

use App\Models\AutomationLog;
use App\Models\AutoNewsDraft;
use App\Models\AutoNewsSource;
use App\Models\PlatformSetting;
use App\Models\PortalAutomation;
use App\Models\User;
use App\Services\AiProviderService;
use App\Services\AiUsageService;
use App\Services\NewsAutomationService;
use App\Services\SocialCardRenderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

class NewsAutomationController extends Controller
{
    public function __construct(
        private readonly NewsAutomationService $automationService
    ) {}

    /**
     * Card-to-Reel Video & AI Voice Maker page.
     */
    public function videoMaker(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('news_card_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'নিউজ রিল স্টুডিও বর্তমানে বন্ধ রয়েছে।');
        }

        $user = Auth::user();
        $activeSub = $user?->activeSubscription();
        $bonusReels = ($user && Schema::hasColumn('users', 'bonus_reels')) ? max(0, (int) ($user->bonus_reels ?? 0)) : 0;
        $bonusVoices = ($user && Schema::hasColumn('users', 'bonus_voices')) ? max(0, (int) ($user->bonus_voices ?? 0)) : 0;

        return Inertia::render('NewsCard/VideoMaker', [
            'initialHeadline' => (string) $request->query('headline', 'ব্রেকিং নিউজ: আজকের বিশেষ ফটো কার্ড রিল'),
            'quota' => [
                'isAuthenticated' => (bool) $user,
                'hasActivePro' => $user ? $user->hasActiveProSubscription() : false,
                'isAdmin' => $user ? $user->isAdmin() : false,
                'remainingReels' => $user?->isAdmin() ? 9999 : ((int) ($activeSub?->remaining_reels ?? 0) + $bonusReels),
                'remainingVoices' => $user?->isAdmin() ? 9999 : ((int) ($activeSub?->remaining_voices ?? 0) + $bonusVoices),
            ],
        ]);
    }

    /**
     * Consume 1 Reel Video quota before recording/exporting in Video Studio.
     */
    public function consumeReelQuota(Request $request): JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json([
                'success' => false,
                'requires_auth' => true,
                'message' => 'রিল ভিডিও তৈরি করতে অনুগ্রহ করে লগইন করুন।',
            ], 401);
        }

        if ($user->isAdmin()) {
            return response()->json([
                'success' => true,
                'remaining_reels' => 9999,
            ]);
        }

        $activeSub = $user->activeSubscription();
        $subReels = (int) ($activeSub?->remaining_reels ?? 0);
        $bonusReels = Schema::hasColumn('users', 'bonus_reels')
            ? max(0, (int) (User::whereKey($user->id)->value('bonus_reels') ?? 0))
            : 0;

        if ($subReels <= 0 && $bonusReels <= 0) {
            return response()->json([
                'success' => false,
                'requires_pack' => true,
                'buy_pack_url' => route('news-card.buy-pack', ['kind' => 'reel']),
                'pricing_url' => route('pricing'),
                'message' => 'আপনার রিল ভিডিও কোটা শেষ অথবা কোনো সক্রিয় প্যাক নেই। অনুগ্রহ করে bKash দিয়ে রিল প্যাক বা প্রো প্যাকেজ কিনুন।',
            ], 403);
        }

        if ($subReels > 0 && $activeSub) {
            $activeSub->decrement('remaining_reels');
            $subReels = max(0, (int) $activeSub->fresh()->remaining_reels);
        } else {
            User::whereKey($user->id)->where('bonus_reels', '>', 0)->decrement('bonus_reels');
            $bonusReels = max(0, (int) ($user->fresh()?->bonus_reels ?? 0));
        }

        return response()->json([
            'success' => true,
            'remaining_reels' => $subReels + $bonusReels,
        ]);
    }

    /**
     * Generate or shorten Bangla AI voice narration script for Video Studio.
     */
    public function generateAiScript(Request $request, AiUsageService $usageService): JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true) || ! (bool) PlatformSetting::get('ai_news_headline_enabled', true)) {
            return response()->json([
                'success' => false,
                'message' => 'AI নিউজ স্ক্রিপ্ট জেনারেটর বর্তমানে অ্যাডমিন দ্বারা বন্ধ রাখা হয়েছে।',
            ], 403);
        }

        $validated = $request->validate([
            'headline' => 'required|string|max:500',
            'mode' => 'nullable|in:expand,shorten',
        ]);

        $quota = $usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
        }

        $mode = $validated['mode'] ?? 'expand';
        $headline = trim($validated['headline']);
        $aiService = app(AiProviderService::class);
        $cfg = $aiService->activeConfig(null, 'news');

        $script = '';
        $res = ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'];

        if ($cfg['configured']) {
            $prompt = $mode === 'shorten'
                ? "নিচের সংবাদ শিরোনামের ওপর ৩০ থেকে ৫০ শব্দের মধ্যে একটি সংক্ষিপ্ত, আকর্ষণীয় বাংলা নিউজ রিল ভয়েসওভার স্ক্রিপ্ট লিখুন (শুধু পাঠ করার মতো স্ক্রিপ্ট দিন)।\nশিরোনাম: {$headline}"
                : "নিচের সংবাদ শিরোনামের ওপর ৬০ থেকে ১০০ শব্দের মধ্যে একটি সাবলীল, প্রফেশনাল বাংলা নিউজ রিল ভয়েসওভার স্ক্রিপ্ট লিখুন (শুধু পাঠ করার মতো স্ক্রিপ্ট দিন)।\nশিরোনাম: {$headline}";
            $res = $aiService->generateText($prompt, 400, '', 'news');
            if ($res['ok'] && ! empty($res['text'])) {
                $script = trim($res['text']);
            }
        }

        if ($script === '' || $script === $headline) {
            $res = ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'];
            $script = $mode === 'shorten'
                ? "ব্রেকিং আপডেট: {$headline}। বিস্তারিত জানতে আমাদের পেজ ফলো করুন।"
                : "দর্শক, এই মুহূর্তের গুরুত্বপূর্ণ খবর— {$headline}। সাম্প্রতিক এই ঘটনায় দেশজুড়ে ব্যাপক আলোচনা শুরু হয়েছে। বিস্তারিত জানতে আমাদের ওয়েবসাইট ভিজিট করুন এবং কমেন্টে থাকা লিংক দেখুন।";
        }

        $updatedQuota = $usageService->consumeQuota($request);
        $usageService->logUsage('script', $headline, $script, $res, $request, 'news', 1);

        return response()->json([
            'success' => true,
            'script' => $script,
            'engine' => $res['provider'],
            'remaining_today' => $updatedQuota['total_remaining'],
        ]);
    }

    /**
     * Synthesize real Bangla AI Voiceover MP3 audio when Cloud TTS is configured (deducts remaining_voices).
     */
    public function generateAiVoice(Request $request, AiUsageService $usageService): JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json([
                'success' => false,
                'requires_auth' => true,
                'message' => 'AI ভয়েস অডিও তৈরি করতে অনুগ্রহ করে লগইন করুন।',
            ], 401);
        }

        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true)) {
            return response()->json([
                'success' => false,
                'message' => 'AI সিস্টেম বর্তমানে বন্ধ রাখা হয়েছে।',
            ], 403);
        }

        $validated = $request->validate([
            'text' => ['required', 'string', 'min:4', 'max:1500'],
            'voice_preset' => ['nullable', 'string', 'max:120'],
        ]);

        $activeSub = $user->isAdmin() ? null : $user->activeSubscription();
        $subVoices = (int) ($activeSub?->remaining_voices ?? 0);
        $bonusVoices = (! $user->isAdmin() && Schema::hasColumn('users', 'bonus_voices'))
            ? max(0, (int) (User::whereKey($user->id)->value('bonus_voices') ?? 0))
            : 0;

        if (! $user->isAdmin() && $subVoices <= 0 && $bonusVoices <= 0) {
            return response()->json([
                'success' => false,
                'requires_pack' => true,
                'buy_pack_url' => route('news-card.buy-pack', ['kind' => 'voice']),
                'message' => 'আপনার AI ভয়েস ক্রেডিট শেষ অথবা কোনো সক্রিয় প্যাক নেই। bKash দিয়ে AI কণ্ঠ প্যাক কিনুন।',
            ], 403);
        }

        $res = app(AiProviderService::class)->synthesizeSpeech(
            trim($validated['text']),
            trim((string) ($validated['voice_preset'] ?? ''))
        );

        $usageService->logUsage(
            mode: 'voice',
            prompt: trim($validated['text']),
            reply: (string) ($res['url'] ?? $res['message']),
            result: $res,
            request: $request,
            task: 'news',
            matchedCount: $res['ok'] ? 1 : 0,
        );

        if (! $res['ok'] || empty($res['url'])) {
            return response()->json([
                'success' => false,
                'mode' => 'browser',
                'message' => $res['message'],
            ]);
        }

        $remainingVoices = 9999;
        if (! $user->isAdmin()) {
            if ($subVoices > 0 && $activeSub) {
                $activeSub->decrement('remaining_voices');
                $subVoices = max(0, (int) $activeSub->fresh()->remaining_voices);
            } else {
                User::whereKey($user->id)->where('bonus_voices', '>', 0)->decrement('bonus_voices');
                $bonusVoices = max(0, (int) ($user->fresh()?->bonus_voices ?? 0));
            }
            $remainingVoices = $subVoices + $bonusVoices;
        }

        return response()->json([
            'success' => true,
            'mode' => 'cloud',
            'audio_url' => $res['url'],
            'provider' => $res['provider'],
            'remaining_voices' => $remainingVoices,
            'message' => $res['message'],
        ]);
    }

    /**
     * News Pilot Portal Automation dashboard.
     */
    public function automation(): Response
    {
        $portals = Auth::check() && Schema::hasTable('portal_automations')
            ? PortalAutomation::with('logs')->where('user_id', Auth::id())->latest()->get()
            : [];

        return Inertia::render('NewsCard/Automation', [
            'portals' => $portals,
        ]);
    }

    /**
     * Developer API documentation page.
     */
    public function apiDocs(): Response
    {
        $baseUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/');
        $hasKey = Auth::check() && Schema::hasTable('portal_automations')
            ? PortalAutomation::where('user_id', Auth::id())->where('is_active', true)->exists()
            : false;

        return Inertia::render('NewsCard/ApiDocs', [
            'webhookUrl' => $baseUrl.'/api/v1/news-card/webhook',
            'appUrl' => $baseUrl,
            'wpPluginEnabled' => (bool) PlatformSetting::get('wp_plugin_download_enabled', true),
            'hasPortalKey' => $hasKey,
        ]);
    }

    /**
     * Create a new News Pilot portal connection.
     */
    public function storePortal(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'site_url' => 'required|url|max:500',
            'feed_type' => 'required|in:wordpress,rss,html,webhook',
            'feed_url' => 'nullable|url|max:500',
            'fb_page_id' => 'nullable|string|max:100',
            'fb_access_token' => 'nullable|string|max:1000',
            'auto_post_fb' => 'boolean',
            'first_comment_link' => 'boolean',
        ]);

        PortalAutomation::create([
            'user_id' => Auth::id(),
            'name' => $validated['name'],
            'site_url' => $validated['site_url'],
            'feed_type' => $validated['feed_type'],
            'feed_url' => $validated['feed_url'] ?? null,
            'api_key' => 'atr_'.Str::random(32),
            'fb_page_id' => $validated['fb_page_id'] ?? null,
            'fb_access_token' => $validated['fb_access_token'] ?? null,
            'auto_post_fb' => $request->boolean('auto_post_fb'),
            'first_comment_link' => $request->boolean('first_comment_link', true),
        ]);

        return back()->with('success', 'নিউজ পোর্টাল অটোমেশন যুক্ত হয়েছে!');
    }

    /**
     * Manually trigger feed sync for a connected portal.
     */
    public function syncPortal(int $id): RedirectResponse
    {
        $portal = PortalAutomation::where('user_id', Auth::id())->findOrFail($id);
        $count = $this->automationService->syncPortal($portal);

        return back()->with('success', "{$count}টি নতুন আর্টিকেল সিঙ্ক হয়েছে।");
    }

    /**
     * Webhook endpoint for WordPress plugin & external developer API.
     */
    public function webhookGenerate(Request $request): JsonResponse
    {
        $apiKey = trim((string) ($request->header('X-API-Key') ?: $request->input('api_key', '')));
        if ($apiKey === '') {
            return response()->json(['success' => false, 'message' => 'Missing API key.'], 401);
        }

        $portal = PortalAutomation::where('api_key', $apiKey)->where('is_active', true)->first();

        if (! $portal || ! hash_equals((string) $portal->api_key, $apiKey)) {
            return response()->json(['success' => false, 'message' => 'Invalid or inactive API key.'], 401);
        }

        // Safe zero-side-effect connection test for WordPress plugin & API integrators
        if ($request->boolean('test')) {
            return response()->json([
                'success' => true,
                'test' => true,
                'portal_name' => $portal->name,
                'auto_post_fb' => (bool) $portal->auto_post_fb,
                'message' => 'Connection verified successfully.',
            ]);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:500',
            'url' => 'required|url|max:500',
            'image_url' => 'nullable|url|max:500',
        ]);

        $fbPostId = null;
        $cardRendered = false;
        $renderError = null;
        $cardImageUrl = $validated['image_url'] ?? null;

        // Render a real branded HD News Photocard PNG via SocialCardRenderService
        try {
            $renderer = app(SocialCardRenderService::class);
            $rendered = $renderer->renderNewsCard(
                headline: $validated['title'],
                remoteImageUrl: $validated['image_url'] ?? null,
                brandName: trim((string) ($portal->name ?: 'ATRBD News')),
                themeHex: '#b91c1c',
                dateLabel: now('Asia/Dhaka')->format('d M Y')
            );
            if ($rendered['ok'] && ! empty($rendered['url'])) {
                $cardImageUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim((string) $rendered['url'], '/');
                $cardRendered = true;
            } else {
                $renderError = (string) ($rendered['error'] ?? 'Card renderer returned empty result.');
            }
        } catch (\Throwable $e) {
            $renderError = 'Card rendering error.';
            Log::warning('News webhook card render failed', [
                'portal_id' => $portal->id,
                'error' => $e->getMessage(),
            ]);
        }

        if ($cardRendered) {
            $status = 'posted';
            $message = 'Webhook received & branded HD card generated.';
        } else {
            $status = $cardImageUrl ? 'partial' : 'failed';
            $message = $renderError ? "Webhook received, but card render failed: {$renderError}" : 'Card rendering failed.';
        }

        if ($portal->auto_post_fb && $portal->fb_page_id && $portal->fb_access_token) {
            $fb = $this->automationService->postToFacebookPage(
                $portal->fb_page_id,
                $portal->fb_access_token,
                $validated['title'],
                $cardImageUrl,
                $portal->first_comment_link ? $validated['url'] : null
            );
            $fbPostId = $fb['post_id'];
            $status = $fb['success'] ? 'posted' : 'failed';
            $message = $fb['message'];
        }

        $log = AutomationLog::create([
            'portal_automation_id' => $portal->id,
            'article_url' => $validated['url'],
            'article_title' => $validated['title'],
            'card_image_url' => $cardImageUrl,
            'fb_post_id' => $fbPostId,
            'status' => $status,
            'message' => $message,
        ]);

        return response()->json([
            'success' => $status !== 'failed',
            'status' => $status,
            'card_rendered' => $cardRendered,
            'card_image_url' => $cardImageUrl,
            'fb_post_id' => $fbPostId,
            'message' => $message,
            'log' => [
                'id' => $log->id,
                'article_url' => $log->article_url,
                'article_title' => $log->article_title,
                'status' => $log->status,
                'message' => $log->message,
                'created_at' => $log->created_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Generate & download an official ready-to-install WordPress Auto-Photocard Plugin (.zip).
     */
    public function downloadWordPressPlugin(): BinaryFileResponse|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('wp_plugin_download_enabled', true) && ! Auth::user()?->isAdmin()) {
            return back()->with('error', 'WordPress প্লাগইন ডাউনলোড বর্তমানে বন্ধ রয়েছে।');
        }

        if (! class_exists(ZipArchive::class)) {
            return back()->with('error', 'সার্ভারে PHP ZipArchive এক্সটেনশন চালু নেই।');
        }

        $apiKey = '';
        if (Auth::check() && Schema::hasTable('portal_automations')) {
            $apiKey = (string) (PortalAutomation::where('user_id', Auth::id())->latest()->value('api_key') ?? '');
        }
        $webhookUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/api/v1/news-card/webhook';
        $safeKey = addslashes($apiKey);
        $safeUrl = addslashes($webhookUrl);

        $pluginPhp = <<<PHP
<?php
/**
 * Plugin Name: ATRBD Auto Photocard & Facebook Publisher
 * Plugin URI: https://atrbd.com/news-card/automation
 * Description: Automatically sends newly published WordPress news posts (Gutenberg & Classic safe) to ATRBD to generate branded HD Bangla photocards and auto-post to Facebook with first-comment link.
 * Version: 1.1.0
 * Author: ATRBD (atrbd.com)
 * License: GPLv2 or later
 */

if (! defined('ABSPATH')) {
    exit;
}

add_action('admin_menu', function () {
    add_options_page(
        'ATRBD Auto Photocard',
        'ATRBD Photocard',
        'manage_options',
        'atrbd-auto-photocard',
        'atrbd_render_settings_page'
    );
});

add_action('admin_init', function () {
    register_setting('atrbd_photocard_group', 'atrbd_api_key', [
        'type' => 'string',
        'sanitize_callback' => 'sanitize_text_field',
        'default' => '{$safeKey}',
    ]);
    register_setting('atrbd_photocard_group', 'atrbd_webhook_url', [
        'type' => 'string',
        'sanitize_callback' => 'esc_url_raw',
        'default' => '{$safeUrl}',
    ]);
    register_setting('atrbd_photocard_group', 'atrbd_auto_enabled', [
        'type' => 'string',
        'sanitize_callback' => function (\$val) {
            return (\$val === '1' || \$val === 1 || \$val === true) ? '1' : '0';
        },
        'default' => '1',
    ]);
});

add_action('admin_post_atrbd_test_connection', function () {
    if (! current_user_can('manage_options')) {
        wp_die('Unauthorized');
    }
    check_admin_referer('atrbd_test_nonce');

    \$api_key = trim((string) get_option('atrbd_api_key', '{$safeKey}'));
    \$webhook = trim((string) get_option('atrbd_webhook_url', '{$safeUrl}'));

    if (\$api_key === '' || \$webhook === '') {
        update_option('atrbd_last_status', 'ERROR: API Key অথবা Webhook URL ফাঁকা রয়েছে।');
    } else {
        \$resp = wp_remote_post(\$webhook, [
            'timeout' => 10,
            'headers' => [
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
                'X-API-Key' => \$api_key,
            ],
            'body' => wp_json_encode([
                'test' => true,
                'title' => 'ATRBD Connection Test',
                'url' => home_url('/'),
            ]),
        ]);

        if (is_wp_error(\$resp)) {
            update_option('atrbd_last_status', 'ERROR: ' . \$resp->get_error_message());
        } else {
            \$code = (int) wp_remote_retrieve_response_code(\$resp);
            \$body = json_decode((string) wp_remote_retrieve_body(\$resp), true);
            if (\$code === 200 && ! empty(\$body['success'])) {
                \$portal = isset(\$body['portal_name']) ? sanitize_text_field(\$body['portal_name']) : 'Portal';
                update_option('atrbd_last_status', 'OK: Connected to ' . \$portal . ' (' . current_time('mysql') . ')');
            } else {
                \$msg = isset(\$body['message']) ? sanitize_text_field(\$body['message']) : 'Unexpected response';
                update_option('atrbd_last_status', 'ERROR (HTTP ' . \$code . '): ' . \$msg);
            }
        }
    }

    wp_safe_redirect(admin_url('options-general.php?page=atrbd-auto-photocard'));
    exit;
});

function atrbd_render_settings_page() {
    \$api_key = get_option('atrbd_api_key', '{$safeKey}');
    \$webhook = get_option('atrbd_webhook_url', '{$safeUrl}');
    \$enabled = get_option('atrbd_auto_enabled', '1');
    \$last_status = (string) get_option('atrbd_last_status', '');
    ?>
    <div class="wrap">
        <h1>ATRBD Auto Photocard & Facebook Auto-Post (v1.1.0)</h1>
        <?php if (\$last_status !== '') : ?>
            <div class="notice <?php echo strpos(\$last_status, 'OK:') === 0 ? 'notice-success' : 'notice-error'; ?> inline">
                <p><strong>Last Status:</strong> <?php echo esc_html(\$last_status); ?></p>
            </div>
        <?php endif; ?>
        <form method="post" action="options.php">
            <?php settings_fields('atrbd_photocard_group'); ?>
            <table class="form-table">
                <tr>
                    <th scope="row">Enable Auto-Post on Publish</th>
                    <td><input type="checkbox" name="atrbd_auto_enabled" value="1" <?php checked(\$enabled, '1'); ?> /> Automatically generate card & post when a post is published</td>
                </tr>
                <tr>
                    <th scope="row">ATRBD API Key</th>
                    <td><input type="text" name="atrbd_api_key" value="<?php echo esc_attr(\$api_key); ?>" class="regular-text" placeholder="Paste API Key from atrbd.com/news-card/automation" /></td>
                </tr>
                <tr>
                    <th scope="row">Webhook Endpoint</th>
                    <td><input type="url" name="atrbd_webhook_url" value="<?php echo esc_attr(\$webhook); ?>" class="regular-text" /></td>
                </tr>
            </table>
            <?php submit_button('Save ATRBD Settings'); ?>
        </form>
        <hr />
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
            <input type="hidden" name="action" value="atrbd_test_connection" />
            <?php wp_nonce_field('atrbd_test_nonce'); ?>
            <?php submit_button('Test Connection to ATRBD', 'secondary', 'submit', false); ?>
        </form>
    </div>
    <?php
}

function atrbd_dispatch_post_webhook(\$post_id) {
    if (wp_is_post_revision(\$post_id) || wp_is_post_autosave(\$post_id)) {
        return;
    }
    \$post = get_post(\$post_id);
    if (! \$post || \$post->post_type !== 'post' || \$post->post_status !== 'publish') {
        return;
    }
    if (get_post_meta(\$post_id, '_atrbd_photocard_sent', true) === '1') {
        return;
    }
    if (get_option('atrbd_auto_enabled', '1') !== '1') {
        return;
    }
    \$api_key = trim((string) get_option('atrbd_api_key', '{$safeKey}'));
    \$webhook = trim((string) get_option('atrbd_webhook_url', '{$safeUrl}'));
    if (\$api_key === '' || \$webhook === '') {
        return;
    }

    \$image_url = get_the_post_thumbnail_url(\$post_id, 'large');
    update_post_meta(\$post_id, '_atrbd_photocard_sent', '1');

    wp_remote_post(\$webhook, [
        'timeout' => 15,
        'blocking' => false,
        'headers' => [
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
            'X-API-Key' => \$api_key,
        ],
        'body' => wp_json_encode([
            'title' => wp_strip_all_tags(get_the_title(\$post_id)),
            'url' => get_permalink(\$post_id),
            'image_url' => \$image_url ?: null,
        ]),
    ]);
}

// WP 5.6+ hook fires AFTER Gutenberg saves featured image & metadata
if (function_exists('wp_after_insert_post')) {
    add_action('wp_after_insert_post', function (\$post_id, \$post, \$update, \$post_before) {
        if (\$post->post_status !== 'publish') {
            return;
        }
        if (\$post_before && \$post_before->post_status === 'publish') {
            return;
        }
        atrbd_dispatch_post_webhook(\$post_id);
    }, 10, 4);
} else {
    add_action('transition_post_status', function (\$new_status, \$old_status, \$post) {
        if (\$new_status !== 'publish' || \$old_status === 'publish' || ! \$post) {
            return;
        }
        atrbd_dispatch_post_webhook(\$post->ID);
    }, 10, 3);
}
PHP;

        $tempZip = sys_get_temp_dir().DIRECTORY_SEPARATOR.'atrbd_wp_plugin_'.time().'_'.uniqid().'.zip';
        $zip = new ZipArchive;
        if ($zip->open($tempZip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            return back()->with('error', 'WordPress প্লাগইন ZIP তৈরি করা যায়নি।');
        }
        $zip->addFromString('atrbd-auto-photocard/atrbd-auto-photocard.php', $pluginPhp);
        $zip->addFromString(
            'atrbd-auto-photocard/README.txt',
            "ATRBD Auto Photocard WordPress Plugin (v1.1.0)\n\n"
            ."1. WordPress Admin -> Plugins -> Add New -> Upload Plugin -> Select this ZIP.\n"
            ."2. Activate the plugin.\n"
            ."3. Go to Settings -> ATRBD Photocard and enter your API Key from https://atrbd.com/news-card/automation.\n"
            ."4. Click 'Test Connection to ATRBD' to verify your API Key immediately.\n"
            ."5. Gutenberg-safe: uses wp_after_insert_post so featured images are included automatically.\n"
        );
        $zip->close();

        return response()->download($tempZip, 'atrbd-auto-photocard.zip')->deleteFileAfterSend(true);
    }

    /**
     * Auto News AI aggregator & draft manager.
     */
    public function autoNews(): Response
    {
        $sources = Auth::check() && Schema::hasTable('auto_news_sources')
            ? AutoNewsSource::where('user_id', Auth::id())->latest()->get()
            : [];

        $drafts = Auth::check() && Schema::hasTable('auto_news_drafts')
            ? AutoNewsDraft::where('user_id', Auth::id())->latest()->take(30)->get()
            : [];

        return Inertia::render('NewsCard/AutoNews', [
            'sources' => $sources,
            'drafts' => $drafts,
        ]);
    }

    /**
     * Add a new RSS news source for Auto News.
     */
    public function storeSource(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'rss_url' => 'required|url|max:500',
            'category' => 'required|string|max:80',
        ]);

        AutoNewsSource::create([
            'user_id' => Auth::id(),
            'name' => $validated['name'],
            'rss_url' => $validated['rss_url'],
            'category' => $validated['category'],
        ]);

        return back()->with('success', 'অটো নিউজ সোর্স যুক্ত হয়েছে!');
    }

    /**
     * Fetch & rewrite trending news into drafts using Gemini AI.
     */
    public function fetchAutoNews(): RedirectResponse
    {
        $created = $this->automationService->runAutoNewsForUser((int) Auth::id());

        return back()->with('success', "{$created}টি নতুন অটো নিউজ ড্রাফট তৈরি হয়েছে।");
    }

    /**
     * Approve, publish, or reject an Auto News draft.
     */
    public function updateDraftStatus(Request $request, int $id): RedirectResponse
    {
        $draft = AutoNewsDraft::where('user_id', Auth::id())->findOrFail($id);
        $validated = $request->validate([
            'status' => 'required|in:draft,approved,published,rejected',
            'title' => 'nullable|string|max:500',
            'body' => 'nullable|string',
        ]);

        $draft->update([
            'status' => $validated['status'],
            'title' => $validated['title'] ?? $draft->title,
            'body' => $validated['body'] ?? $draft->body,
        ]);

        return back()->with('success', 'ড্রাফট স্ট্যাটাস আপডেট হয়েছে।');
    }
}
