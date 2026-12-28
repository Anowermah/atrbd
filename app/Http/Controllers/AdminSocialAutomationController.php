<?php

namespace App\Http\Controllers;

use App\Jobs\PublishSocialPostJob;
use App\Jobs\RunSocialRuleJob;
use App\Models\CronJobLog;
use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\SocialAutoRule;
use App\Models\SocialScheduledPost;
use App\Services\CronRunnerService;
use App\Services\DatabaseAutoHealService;
use App\Services\LinkedInService;
use App\Services\MetaGraphService;
use App\Services\PromoCalendarService;
use App\Services\PromoCardRenderService;
use App\Services\PromoContentService;
use App\Services\SocialAutomationEngine;
use App\Services\SocialCardRenderService;
use App\Services\YouTubeService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminSocialAutomationController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }
                if (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_settings')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে সোশ্যাল অটোমেশন প্যানেলের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(
        Request $request,
        SocialCardRenderService $renderer,
        MetaGraphService $meta,
        CronRunnerService $cronRunner
    ): Response {
        DatabaseAutoHealService::ensureExtendedSchema();

        $cronToken = trim((string) PlatformSetting::get('cron_secret_token', ''));
        if ($cronToken === '') {
            $cronToken = Str::random(36);
            PlatformSetting::set('cron_secret_token', $cronToken, 'string');
        }

        $postFilter = (string) $request->query('status', 'all');
        if (! in_array($postFilter, ['all', 'scheduled', 'processing', 'published', 'failed'], true)) {
            $postFilter = 'all';
        }

        $accounts = Schema::hasTable('social_accounts')
            ? SocialAccount::with('user:id,name,email')->latest()->take(100)->get()->map(fn (SocialAccount $a) => [
                'id' => $a->id,
                'user_name' => $a->user?->name ?: 'Unknown',
                'user_email' => $a->user?->email ?: '',
                'account_id' => $a->account_id,
                'account_name' => $a->account_name,
                'avatar_url' => $a->avatar_url,
                'ig_username' => $a->ig_username,
                'is_active' => (bool) $a->is_active,
                'token_status' => (string) ($a->token_status ?? 'active'),
                'token_expires_at' => $a->token_expires_at?->setTimezone('Asia/Dhaka')->format('d M Y'),
                'granted_scopes' => is_array($a->granted_scopes) ? $a->granted_scopes : [],
                'last_health_check_at' => $a->last_health_check_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'last_posted_at' => $a->last_posted_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'last_error' => $a->last_error,
            ])
            : collect();

        $rules = Schema::hasTable('social_auto_rules')
            ? SocialAutoRule::with(['user:id,name', 'account:id,account_name'])->latest()->take(100)->get()->map(fn (SocialAutoRule $r) => [
                'id' => $r->id,
                'user_name' => $r->user?->name ?: 'Unknown',
                'account_name' => $r->account?->account_name ?: '-',
                'name' => $r->name,
                'rule_type' => $r->rule_type,
                'media_format' => $r->media_format,
                'schedule_time' => $r->schedule_time,
                'is_active' => (bool) $r->is_active,
                'last_run_at' => $r->last_run_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'last_status' => $r->last_status,
                'last_message' => $r->last_message,
                'total_posts' => (int) $r->total_posts,
            ])
            : collect();

        $recentPosts = collect();
        if (Schema::hasTable('social_scheduled_posts')) {
            $pq = SocialScheduledPost::with(['user:id,name', 'account:id,account_name'])->latest();
            if ($postFilter !== 'all') {
                $pq->where('status', $postFilter);
            }
            $recentPosts = $pq->take(60)->get()->map(fn (SocialScheduledPost $p) => [
                'id' => $p->id,
                'user_name' => $p->user?->name ?: 'Unknown',
                'account_name' => $p->account?->account_name ?: '-',
                'media_type' => $p->media_type,
                'source_type' => $p->source_type,
                'title' => $p->title,
                'status' => $p->status,
                'retry_count' => (int) ($p->retry_count ?? 0),
                'next_retry_at' => $p->next_retry_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'scheduled_at' => $p->scheduled_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'published_at' => $p->published_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'remote_permalink' => $p->remote_permalink,
                'error_message' => $p->error_message,
            ]);
        }

        $cronLogs = Schema::hasTable('cron_job_logs')
            ? CronJobLog::latest('ran_at')->take(30)->get()->map(fn (CronJobLog $l) => [
                'id' => $l->id,
                'job_key' => $l->job_key,
                'trigger_source' => $l->trigger_source,
                'status' => $l->status,
                'duration_ms' => (int) $l->duration_ms,
                'processed_count' => (int) $l->processed_count,
                'failed_count' => (int) $l->failed_count,
                'summary' => $l->summary,
                'error_message' => $l->error_message,
                'ran_at' => $l->ran_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i:s A'),
            ])
            : collect();

        $stats = [
            'accounts' => Schema::hasTable('social_accounts') ? SocialAccount::count() : 0,
            'activeRules' => Schema::hasTable('social_auto_rules') ? SocialAutoRule::where('is_active', true)->count() : 0,
            'scheduledPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'scheduled')->count() : 0,
            'processingPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'processing')->count() : 0,
            'publishedPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'published')->count() : 0,
            'failedPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'failed')->count() : 0,
        ];

        $metaSecret = (string) PlatformSetting::get('meta_app_secret', '');
        $ytService = app(YouTubeService::class);
        $ytSecret = (string) PlatformSetting::get('youtube_client_secret', '');
        $liService = app(LinkedInService::class);
        $liSecret = (string) PlatformSetting::get('linkedin_client_secret', '');

        $connectedTargets = Schema::hasTable('social_accounts')
            ? SocialAccount::where('is_active', true)
                ->orderByDesc('is_default')
                ->orderBy('platform')
                ->get(['id', 'platform', 'account_name', 'username', 'meta'])
                ->map(fn (SocialAccount $a) => [
                    'id' => $a->id,
                    'platform' => $a->platform,
                    'account_name' => $a->account_name,
                    'username' => $a->username,
                    'author_urn' => (string) ($a->meta['author_urn'] ?? ''),
                ])
                ->values()
            : collect();

        $calendarService = app(PromoCalendarService::class);
        $promoCalendarQueue = $calendarService->queuePayload();

        return Inertia::render('Admin/SocialAutomation', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'postFilter' => $postFilter,
            'promoPresets' => PromoContentService::presets(),
            'promoThemes' => array_values(PromoCardRenderService::themes()),
            'connectedTargets' => $connectedTargets,
            'promoCalendar' => [
                'settings' => $calendarService->getSettings(),
                'items' => $promoCalendarQueue['items'],
                'counts' => $promoCalendarQueue['counts'],
            ],
            'settings' => [
                'social_automation_enabled' => (bool) PlatformSetting::get('social_automation_enabled', true),
                'social_automation_require_pro' => (bool) PlatformSetting::get('social_automation_require_pro', true),
                'cron_social_enabled' => (bool) PlatformSetting::get('cron_social_enabled', true),
                'cron_daily_enabled' => (bool) PlatformSetting::get('cron_daily_enabled', true),
                'cron_news_pilot_enabled' => (bool) PlatformSetting::get('cron_news_pilot_enabled', true),
                'social_reels_ai_voice_enabled' => (bool) PlatformSetting::get('social_reels_ai_voice_enabled', true),
                'social_queue_async_enabled' => (bool) PlatformSetting::get('social_queue_async_enabled', false),
                'telegram_autopost_enabled' => (bool) PlatformSetting::get('telegram_autopost_enabled', true),
                'fb_auto_first_comment_enabled' => (bool) PlatformSetting::get('fb_auto_first_comment_enabled', true),
                'fb_default_first_comment_template' => (string) PlatformSetting::get('fb_default_first_comment_template', 'বিস্তারিত পড়ুন লিংকে: {link}'),
                'youtube_autopost_enabled' => (bool) PlatformSetting::get('youtube_autopost_enabled', true),
                'youtube_autopost_require_pro' => (bool) PlatformSetting::get('youtube_autopost_require_pro', true),
                'youtube_client_id' => (string) PlatformSetting::get('youtube_client_id', ''),
                'effective_youtube_client_id' => $ytService->clientId(),
                'has_youtube_client_secret' => $ytSecret !== '' || $ytService->clientSecret() !== '',
                'youtube_credentials_source' => $ytService->credentialsSource(),
                'youtube_default_privacy' => (string) PlatformSetting::get('youtube_default_privacy', 'public'),
                'youtube_callback_url' => route('social.youtube.callback'),
                'linkedin_autopost_enabled' => (bool) PlatformSetting::get('linkedin_autopost_enabled', true),
                'linkedin_client_id' => (string) PlatformSetting::get('linkedin_client_id', ''),
                'effective_linkedin_client_id' => $liService->clientId(),
                'has_linkedin_client_secret' => $liSecret !== '' || $liService->clientSecret() !== '',
                'linkedin_default_org_urn' => (string) PlatformSetting::get('linkedin_default_org_urn', ''),
                'linkedin_callback_url' => route('admin.social-automation.linkedin.callback'),
                'linkedin_configured' => $liService->isOAuthConfigured(),
                'queue_driver' => (string) config('queue.default', 'sync'),
                'meta_app_id' => (string) PlatformSetting::get('meta_app_id', ''),
                'effective_meta_app_id' => $meta->appId(),
                'has_meta_app_secret' => $metaSecret !== '' || $meta->appSecret() !== '',
                'credentials_source' => $meta->credentialsSource(),
                'meta_graph_version' => $meta->graphVersion(),
                'oauth_callback_url' => route('social.meta.callback'),
                'deauthorize_url' => route('social.meta.deauthorize'),
                'data_deletion_url' => route('social.meta.data-deletion'),
                'cron_web_url' => route('cron.social-autopost', ['token' => $cronToken]),
                'cron_last_run_at' => (string) PlatformSetting::get('cron_last_run_at', ''),
                'cron_last_summary' => (string) PlatformSetting::get('cron_last_summary', ''),
            ],
            'cronHealth' => $cronRunner->healthStatus(),
            'cronLogs' => $cronLogs,
            'mediaStats' => $cronRunner->mediaStorageStats(),
            'capabilities' => [
                'gd' => $renderer->hasGd(),
                'banglaFont' => $renderer->boldFontPath() !== null,
                'ffmpeg' => $renderer->isFfmpegAvailable(),
            ],
            'stats' => $stats,
            'accounts' => $accounts,
            'rules' => $rules,
            'recentPosts' => $recentPosts,
        ]);
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'social_automation_enabled' => ['required', 'boolean'],
            'social_automation_require_pro' => ['required', 'boolean'],
            'cron_social_enabled' => ['nullable', 'boolean'],
            'cron_daily_enabled' => ['nullable', 'boolean'],
            'cron_news_pilot_enabled' => ['nullable', 'boolean'],
            'social_reels_ai_voice_enabled' => ['nullable', 'boolean'],
            'social_queue_async_enabled' => ['nullable', 'boolean'],
            'telegram_autopost_enabled' => ['nullable', 'boolean'],
            'fb_auto_first_comment_enabled' => ['nullable', 'boolean'],
            'fb_default_first_comment_template' => ['nullable', 'string', 'max:300'],
            'youtube_autopost_enabled' => ['nullable', 'boolean'],
            'youtube_autopost_require_pro' => ['nullable', 'boolean'],
            'youtube_client_id' => ['nullable', 'string', 'max:200'],
            'youtube_client_secret' => ['nullable', 'string', 'max:255'],
            'youtube_default_privacy' => ['nullable', 'in:public,unlisted,private'],
            'linkedin_autopost_enabled' => ['nullable', 'boolean'],
            'linkedin_client_id' => ['nullable', 'string', 'max:200'],
            'linkedin_client_secret' => ['nullable', 'string', 'max:255'],
            'linkedin_default_org_urn' => ['nullable', 'string', 'max:160'],
            'meta_app_id' => ['nullable', 'string', 'max:120'],
            'meta_app_secret' => ['nullable', 'string', 'max:255'],
            'meta_graph_version' => ['required', 'string', 'regex:/^v\d+\.\d+$/'],
        ]);

        PlatformSetting::set('social_automation_enabled', (bool) $validated['social_automation_enabled'], 'boolean');
        PlatformSetting::set('social_automation_require_pro', (bool) $validated['social_automation_require_pro'], 'boolean');
        if (array_key_exists('cron_social_enabled', $validated)) {
            PlatformSetting::set('cron_social_enabled', (bool) $validated['cron_social_enabled'], 'boolean');
        }
        if (array_key_exists('cron_daily_enabled', $validated)) {
            PlatformSetting::set('cron_daily_enabled', (bool) $validated['cron_daily_enabled'], 'boolean');
        }
        if (array_key_exists('cron_news_pilot_enabled', $validated)) {
            PlatformSetting::set('cron_news_pilot_enabled', (bool) $validated['cron_news_pilot_enabled'], 'boolean');
        }
        if (array_key_exists('social_reels_ai_voice_enabled', $validated)) {
            PlatformSetting::set('social_reels_ai_voice_enabled', (bool) $validated['social_reels_ai_voice_enabled'], 'boolean');
        }
        if (array_key_exists('social_queue_async_enabled', $validated)) {
            PlatformSetting::set('social_queue_async_enabled', (bool) $validated['social_queue_async_enabled'], 'boolean');
        }
        PlatformSetting::set('meta_app_id', trim((string) ($validated['meta_app_id'] ?? '')), 'string');
        PlatformSetting::set('meta_graph_version', $validated['meta_graph_version'], 'string');

        if ($request->filled('meta_app_secret')) {
            PlatformSetting::set('meta_app_secret', trim((string) $validated['meta_app_secret']), 'string');
        }
        if (array_key_exists('telegram_autopost_enabled', $validated)) {
            PlatformSetting::set('telegram_autopost_enabled', (bool) $validated['telegram_autopost_enabled'], 'boolean');
        }
        if (array_key_exists('fb_auto_first_comment_enabled', $validated)) {
            PlatformSetting::set('fb_auto_first_comment_enabled', (bool) $validated['fb_auto_first_comment_enabled'], 'boolean');
        }
        if (array_key_exists('fb_default_first_comment_template', $validated)) {
            PlatformSetting::set('fb_default_first_comment_template', trim((string) ($validated['fb_default_first_comment_template'] ?? '')) ?: 'বিস্তারিত পড়ুন লিংকে: {link}', 'string');
        }
        if (array_key_exists('youtube_autopost_enabled', $validated)) {
            PlatformSetting::set('youtube_autopost_enabled', (bool) $validated['youtube_autopost_enabled'], 'boolean');
        }
        if (array_key_exists('youtube_autopost_require_pro', $validated)) {
            PlatformSetting::set('youtube_autopost_require_pro', (bool) $validated['youtube_autopost_require_pro'], 'boolean');
        }
        if (array_key_exists('youtube_client_id', $validated)) {
            PlatformSetting::set('youtube_client_id', trim((string) ($validated['youtube_client_id'] ?? '')), 'string');
        }
        if ($request->filled('youtube_client_secret')) {
            PlatformSetting::set('youtube_client_secret', trim((string) $validated['youtube_client_secret']), 'string');
        }
        if (! empty($validated['youtube_default_privacy'])) {
            PlatformSetting::set('youtube_default_privacy', $validated['youtube_default_privacy'], 'string');
        }
        if (array_key_exists('linkedin_autopost_enabled', $validated)) {
            PlatformSetting::set('linkedin_autopost_enabled', (bool) $validated['linkedin_autopost_enabled'], 'boolean');
        }
        if (array_key_exists('linkedin_client_id', $validated)) {
            PlatformSetting::set('linkedin_client_id', trim((string) ($validated['linkedin_client_id'] ?? '')), 'string');
        }
        if ($request->filled('linkedin_client_secret')) {
            PlatformSetting::set('linkedin_client_secret', trim((string) $validated['linkedin_client_secret']), 'string');
        }
        if (array_key_exists('linkedin_default_org_urn', $validated)) {
            PlatformSetting::set('linkedin_default_org_urn', trim((string) ($validated['linkedin_default_org_urn'] ?? '')), 'string');
        }

        PlatformSetting::clearCache();

        return back()->with('success', 'সোশ্যাল অটোমেশন, ক্রন ও Meta App সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    public function testMeta(MetaGraphService $meta): JsonResponse
    {
        return response()->json($meta->testAppCredentials());
    }

    public function regenerateCronToken(): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ক্রন টোকেন রিসেট করতে পারবেন।');
        }

        PlatformSetting::set('cron_secret_token', Str::random(36), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'নতুন সিকিউর Web-Cron টোকেন তৈরি হয়েছে।');
    }

    public function runCronNow(CronRunnerService $cronRunner): RedirectResponse
    {
        $res = $cronRunner->runJob('all', 'admin', false);

        return $res['ok']
            ? back()->with('success', '✅ ক্রন সম্পন্ন ('.$res['duration_ms'].'ms): '.$res['summary'])
            : back()->with('error', '❌ ক্রন ত্রুটি: '.($res['error'] ?: $res['summary']));
    }

    public function runJob(string $job, CronRunnerService $cronRunner): RedirectResponse
    {
        $allowed = ['social', 'daily', 'news_pilot', 'cleanup', 'all'];
        if (! in_array($job, $allowed, true)) {
            abort(404);
        }

        $res = $cronRunner->runJob($job, 'admin', false);

        return $res['ok']
            ? back()->with('success', "✅ [{$job}] সম্পন্ন ({$res['duration_ms']}ms): {$res['summary']}")
            : back()->with('error', "❌ [{$job}] ত্রুটি: ".($res['error'] ?: $res['summary']));
    }

    public function toggleAccount(int $id): RedirectResponse
    {
        $account = SocialAccount::findOrFail($id);
        $account->update(['is_active' => ! $account->is_active]);

        return back()->with('success', $account->is_active ? 'পেজটি সক্রিয় করা হয়েছে।' : 'পেজটি সাময়িকভাবে নিষ্ক্রিয় করা হয়েছে।');
    }

    public function checkAccountToken(int $id, MetaGraphService $meta): JsonResponse
    {
        $account = SocialAccount::findOrFail($id);

        return response()->json($meta->debugToken($account));
    }

    public function destroyAccount(int $id): RedirectResponse
    {
        $account = SocialAccount::findOrFail($id);
        $name = $account->account_name;
        $account->delete();

        return back()->with('success', "\"{$name}\" পেজটি সংযোগ বিচ্ছিন্ন করা হয়েছে।");
    }

    public function toggleRule(int $id): RedirectResponse
    {
        $rule = SocialAutoRule::findOrFail($id);
        $rule->update(['is_active' => ! $rule->is_active]);

        return back()->with('success', $rule->is_active ? 'অটো-রুল চালু করা হয়েছে।' : 'অটো-রুল বন্ধ করা হয়েছে।');
    }

    public function runRuleNow(int $id, SocialAutomationEngine $engine): RedirectResponse
    {
        $rule = SocialAutoRule::with('account')->findOrFail($id);
        if ((bool) PlatformSetting::get('social_queue_async_enabled', false) && config('queue.default') !== 'sync') {
            RunSocialRuleJob::dispatch((int) $rule->id);

            return back()->with('success', '⏳ অটো-রুলটি ব্যাকগ্রাউন্ড কিউতে পাঠানো হয়েছে।');
        }

        $res = $engine->executeRule($rule);

        return $res['ok']
            ? back()->with('success', '🚀 '.$res['message'])
            : back()->with('error', '❌ '.$res['message']);
    }

    public function destroyRule(int $id): RedirectResponse
    {
        $rule = SocialAutoRule::findOrFail($id);
        $rule->delete();

        return back()->with('success', 'অটো-রুলটি মুছে ফেলা হয়েছে।');
    }

    public function retryPost(int $id, SocialAutomationEngine $engine): RedirectResponse
    {
        $post = SocialScheduledPost::with('account')->findOrFail($id);
        if ((bool) PlatformSetting::get('social_queue_async_enabled', false) && config('queue.default') !== 'sync') {
            $post->update(['status' => 'processing', 'processing_started_at' => now()]);
            PublishSocialPostJob::dispatch((int) $post->id, true);

            return back()->with('success', '⏳ রিট্রাই পোস্টটি ব্যাকগ্রাউন্ড কিউতে পাঠানো হয়েছে।');
        }

        $res = $engine->publishScheduledPost($post, true);

        return $res['ok']
            ? back()->with('success', '🚀 রিট্রাই সফল: '.$res['message'])
            : back()->with('error', '❌ রিট্রাই ব্যর্থ: '.$res['message']);
    }

    public function destroyPost(int $id): RedirectResponse
    {
        $post = SocialScheduledPost::findOrFail($id);
        $post->delete();

        return back()->with('success', 'পোস্ট রেকর্ডটি মুছে ফেলা হয়েছে।');
    }

    public function cleanupMedia(Request $request, CronRunnerService $cronRunner): JsonResponse
    {
        $days = (int) $request->input('days', 30);
        $res = $cronRunner->cleanupOldMedia($days);

        return response()->json([
            'success' => true,
            'deleted_files' => $res['deleted_files'],
            'freed_mb' => $res['freed_mb'],
            'stats' => $cronRunner->mediaStorageStats(),
            'message' => "{$res['deleted_files']}টি পুরোনো ফাইল মুছে {$res['freed_mb']} MB জায়গা খালি করা হয়েছে।",
        ]);
    }

    /**
     * Step 1: Redirect Super Admin to LinkedIn OAuth authorization page.
     */
    public function redirectToLinkedIn(Request $request, LinkedInService $linkedIn): RedirectResponse
    {
        if (! $linkedIn->isOAuthConfigured()) {
            return redirect()
                ->route('admin.social-automation')
                ->with('error', 'আগে LinkedIn Client ID ও Client Secret সেভ করুন।');
        }

        $includeOrg = $request->boolean('org');
        $state = Str::random(32);
        $request->session()->put('linkedin_oauth_state', $state);

        return redirect()->away(
            $linkedIn->buildOAuthUrl(route('admin.social-automation.linkedin.callback'), $state, $includeOrg)
        );
    }

    /**
     * Step 2: Handle LinkedIn OAuth callback and persist encrypted SocialAccount.
     */
    public function handleLinkedInCallback(Request $request, LinkedInService $linkedIn): RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $expectedState = (string) $request->session()->pull('linkedin_oauth_state', '');
        $receivedState = (string) $request->query('state', '');
        if ($expectedState === '' || ! hash_equals($expectedState, $receivedState)) {
            return redirect()
                ->route('admin.social-automation')
                ->with('error', 'LinkedIn OAuth সিকিউরিটি যাচাই ব্যর্থ হয়েছে।');
        }

        if ($request->filled('error')) {
            return redirect()
                ->route('admin.social-automation')
                ->with('error', 'LinkedIn সংযোগ বাতিল হয়েছে: '.(string) $request->query('error'));
        }

        $code = (string) $request->query('code', '');
        if ($code === '') {
            return redirect()
                ->route('admin.social-automation')
                ->with('error', 'LinkedIn থেকে অথরাইজেশন কোড পাওয়া যায়নি।');
        }

        $res = $linkedIn->exchangeCodeForProfile($code, route('admin.social-automation.linkedin.callback'));
        if (! $res['ok'] || empty($res['profile'])) {
            return redirect()
                ->route('admin.social-automation')
                ->with('error', $res['error'] ?: 'LinkedIn অ্যাকাউন্ট যুক্ত করতে ব্যর্থ হয়েছে।');
        }

        $p = $res['profile'];
        SocialAccount::updateOrCreate(
            [
                'user_id' => (int) Auth::id(),
                'platform' => 'linkedin',
                'account_id' => $p['account_id'],
            ],
            [
                'account_name' => $p['account_name'],
                'username' => $p['username'] ?: null,
                'avatar_url' => $p['avatar_url'] ?: null,
                'access_token' => $p['access_token'],
                'token_expires_at' => $p['expires_at'],
                'token_status' => 'active',
                'is_active' => true,
                'last_health_check_at' => now(),
                'last_error' => null,
                'meta' => [
                    'author_urn' => $p['author_urn'],
                ],
            ]
        );

        return redirect()
            ->route('admin.social-automation')
            ->with('success', "LinkedIn অ্যাকাউন্ট “{$p['account_name']}” সফলভাবে যুক্ত হয়েছে!");
    }

    /**
     * Generate a full promo pack (copy + PNG graphics) for Facebook, YouTube & LinkedIn.
     */
    public function generatePromo(
        Request $request,
        PromoContentService $contentService,
        PromoCardRenderService $cardRenderer
    ): JsonResponse {
        $validated = $request->validate([
            'feature_key' => ['required', 'string', 'max:40'],
            'custom_topic' => ['nullable', 'string', 'max:200'],
            'tone' => ['nullable', 'in:engaging,informative,professional'],
            'language' => ['nullable', 'in:bn,en'],
            'theme' => ['nullable', 'string', 'max:40'],
        ]);

        $pack = $contentService->generatePack(
            $validated['feature_key'],
            (string) ($validated['custom_topic'] ?? ''),
            (string) ($validated['tone'] ?? 'engaging'),
            (string) ($validated['language'] ?? 'bn'),
        );

        $theme = ! empty($validated['theme']) && isset(PromoCardRenderService::themes()[$validated['theme']])
            ? $validated['theme']
            : $pack['theme'];
        $pack['theme'] = $theme;

        $cards = $cardRenderer->renderPromoBundle([
            'badge' => $pack['badge'],
            'headline' => $pack['headline'],
            'subtitle' => $pack['subtitle'],
            'bullets' => $pack['bullets'],
            'cta_text' => $pack['cta_text'],
            'display_url' => $pack['display_url'],
            'theme' => $theme,
        ]);

        return response()->json([
            'ok' => true,
            'pack' => $pack,
            'cards' => $cards,
        ]);
    }

    /**
     * Re-render promotional cards after Super Admin edits text or visual theme.
     */
    public function rerenderPromo(Request $request, PromoCardRenderService $cardRenderer): JsonResponse
    {
        $validated = $request->validate([
            'badge' => ['nullable', 'string', 'max:40'],
            'headline' => ['required', 'string', 'max:120'],
            'subtitle' => ['nullable', 'string', 'max:200'],
            'bullets' => ['nullable', 'array', 'max:3'],
            'bullets.*' => ['nullable', 'string', 'max:100'],
            'cta_text' => ['nullable', 'string', 'max:40'],
            'display_url' => ['nullable', 'string', 'max:60'],
            'theme' => ['required', 'string', 'max:40'],
        ]);

        $cards = $cardRenderer->renderPromoBundle($validated);

        return response()->json([
            'ok' => true,
            'cards' => $cards,
        ]);
    }

    /**
     * Queue or immediately publish promotional posts to selected Facebook, YouTube & LinkedIn accounts.
     */
    public function schedulePromo(Request $request, SocialAutomationEngine $engine): JsonResponse
    {
        $validated = $request->validate([
            'targets' => ['required', 'array', 'min:1'],
            'targets.*.account_id' => ['required', 'integer', 'exists:social_accounts,id'],
            'targets.*.channel' => ['required', 'in:facebook,youtube,linkedin'],
            'targets.*.title' => ['nullable', 'string', 'max:120'],
            'targets.*.caption' => ['required', 'string', 'max:3000'],
            'targets.*.first_comment' => ['nullable', 'string', 'max:500'],
            'targets.*.media_url' => ['nullable', 'string', 'max:300'],
            'publish_mode' => ['required', 'in:now,schedule'],
            'scheduled_at' => ['nullable', 'date'],
        ]);

        $scheduledAt = $validated['publish_mode'] === 'schedule' && ! empty($validated['scheduled_at'])
            ? Carbon::parse($validated['scheduled_at'], 'Asia/Dhaka')->utc()
            : now();

        $results = [];
        foreach ($validated['targets'] as $target) {
            $account = SocialAccount::find((int) $target['account_id']);
            if (! $account || ! $account->is_active) {
                $results[] = ['channel' => $target['channel'], 'ok' => false, 'message' => 'অ্যাকাউন্ট নিষ্ক্রিয় বা পাওয়া যায়নি।'];

                continue;
            }

            $mediaUrl = trim((string) ($target['media_url'] ?? ''));
            if ($mediaUrl !== '' && ! str_starts_with($mediaUrl, '/storage/social-cards/')) {
                $results[] = ['channel' => $target['channel'], 'ok' => false, 'message' => 'অবৈধ মিডিয়া লিংক।'];

                continue;
            }

            $postPlatform = match ($account->platform) {
                'linkedin' => 'linkedin',
                'youtube_channel' => 'youtube_channel',
                'telegram_channel' => 'telegram_channel',
                default => 'facebook_page',
            };

            $mediaType = $account->platform === 'youtube_channel'
                ? 'reel'
                : ($mediaUrl !== '' ? 'photo' : 'text');

            $post = SocialScheduledPost::create([
                'user_id' => (int) Auth::id(),
                'social_account_id' => $account->id,
                'platform' => $postPlatform,
                'media_type' => $mediaType,
                'source_type' => 'promo_studio',
                'title' => (string) ($target['title'] ?? 'ATRBD Promo'),
                'caption' => (string) $target['caption'],
                'first_comment' => ! empty($target['first_comment']) ? (string) $target['first_comment'] : null,
                'media_url' => $mediaUrl !== '' ? $mediaUrl : null,
                'scheduled_at' => $scheduledAt,
                'status' => 'scheduled',
            ]);

            if ($validated['publish_mode'] === 'now') {
                $pubRes = $engine->publishScheduledPost($post, true);
                $results[] = [
                    'channel' => $target['channel'],
                    'account_name' => $account->account_name,
                    'ok' => $pubRes['ok'],
                    'message' => $pubRes['message'],
                    'post_id' => $post->id,
                ];
            } else {
                $results[] = [
                    'channel' => $target['channel'],
                    'account_name' => $account->account_name,
                    'ok' => true,
                    'message' => 'শিডিউল কিউতে যুক্ত হয়েছে!',
                    'post_id' => $post->id,
                ];
            }
        }

        $anyOk = collect($results)->contains('ok', true);

        return response()->json([
            'ok' => $anyOk,
            'results' => $results,
            'message' => $validated['publish_mode'] === 'now'
                ? 'পাবলিশিং প্রক্রিয়া সম্পন্ন হয়েছে।'
                : 'নির্বাচিত প্ল্যাটফর্মগুলোর পোস্ট শিডিউল করা হয়েছে!',
        ]);
    }

    /**
     * Save 7-day promotional rotation calendar settings.
     */
    public function savePromoCalendarSettings(Request $request, PromoCalendarService $calendar): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'mode' => ['required', 'in:approval,auto'],
            'time' => ['required', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'language' => ['required', 'in:bn,en'],
            'plan' => ['required', 'array', 'min:1'],
            'plan.*.day' => ['required', 'string', 'max:10'],
            'plan.*.enabled' => ['required', 'boolean'],
            'plan.*.feature_key' => ['required', 'string', 'max:40'],
            'plan.*.theme' => ['required', 'string', 'max:40'],
        ]);

        $calendar->saveSettings($validated);

        return response()->json([
            'ok' => true,
            'settings' => $calendar->getSettings(),
            'message' => 'সাপ্তাহিক কনটেন্ট ক্যালেন্ডার সেটিংস সফলভাবে সংরক্ষিত হয়েছে!',
        ]);
    }

    /**
     * Generate 7-day or 30-day promo drafts / scheduled posts idempotently.
     */
    public function generatePromoCalendar(Request $request, PromoCalendarService $calendar): JsonResponse
    {
        $validated = $request->validate([
            'days' => ['required', 'integer', 'min:1', 'max:30'],
            'channels' => ['nullable', 'array'],
            'channels.*' => ['in:facebook,youtube,linkedin'],
            'mode' => ['nullable', 'in:approval,auto'],
        ]);

        $res = $calendar->generateDays(
            (int) $validated['days'],
            (int) Auth::id(),
            $validated['channels'] ?? ['facebook', 'youtube', 'linkedin'],
            $validated['mode'] ?? null
        );
        $queue = $calendar->queuePayload();

        return response()->json([
            'ok' => $res['ok'],
            'created' => $res['created'],
            'skipped' => $res['skipped'],
            'message' => $res['message'],
            'items' => $queue['items'],
            'counts' => $queue['counts'],
        ]);
    }

    /**
     * Approve a single promo draft (optionally editing caption, account, or schedule time).
     */
    public function approvePromoDraft(Request $request, int $id, PromoCalendarService $calendar): JsonResponse
    {
        $post = SocialScheduledPost::findOrFail($id);

        $validated = $request->validate([
            'social_account_id' => ['nullable', 'integer', 'exists:social_accounts,id'],
            'title' => ['nullable', 'string', 'max:220'],
            'caption' => ['nullable', 'string', 'max:3000'],
            'first_comment' => ['nullable', 'string', 'max:500'],
            'scheduled_at' => ['nullable', 'date'],
        ]);

        $accountId = $validated['social_account_id'] ?? $post->social_account_id;
        $account = $accountId ? SocialAccount::find((int) $accountId) : null;
        if (! $account || ! $account->is_active) {
            return response()->json([
                'ok' => false,
                'message' => 'অনুমোদন করতে একটি সক্রিয় Facebook, YouTube বা LinkedIn অ্যাকাউন্ট নির্বাচন করুন।',
            ], 422);
        }

        $post->update([
            'social_account_id' => $account->id,
            'title' => array_key_exists('title', $validated) ? (string) ($validated['title'] ?? $post->title) : $post->title,
            'caption' => array_key_exists('caption', $validated) ? (string) ($validated['caption'] ?? $post->caption) : $post->caption,
            'first_comment' => array_key_exists('first_comment', $validated) ? $validated['first_comment'] : $post->first_comment,
            'scheduled_at' => ! empty($validated['scheduled_at'])
                ? Carbon::parse($validated['scheduled_at'], 'Asia/Dhaka')->utc()
                : ($post->scheduled_at ?: now()->addHour()),
            'status' => 'scheduled',
            'error_message' => null,
        ]);

        $queue = $calendar->queuePayload();

        return response()->json([
            'ok' => true,
            'message' => 'পোস্টটি অনুমোদিত হয়ে শিডিউল কিউতে যুক্ত হয়েছে!',
            'items' => $queue['items'],
            'counts' => $queue['counts'],
        ]);
    }

    /**
     * Bulk-approve all draft promo calendar posts that have an active linked account.
     */
    public function approveAllPromoDrafts(PromoCalendarService $calendar): JsonResponse
    {
        $drafts = SocialScheduledPost::whereIn('source_type', ['promo_calendar', 'promo_studio'])
            ->where('status', 'draft')
            ->get();

        $approved = 0;
        $skippedNoAccount = 0;
        foreach ($drafts as $draft) {
            $acct = $draft->social_account_id ? SocialAccount::find($draft->social_account_id) : null;
            if (! $acct || ! $acct->is_active) {
                $skippedNoAccount++;

                continue;
            }
            $draft->update([
                'status' => 'scheduled',
                'error_message' => null,
            ]);
            $approved++;
        }

        $queue = $calendar->queuePayload();

        return response()->json([
            'ok' => $approved > 0 || $skippedNoAccount === 0,
            'approved' => $approved,
            'skipped_no_account' => $skippedNoAccount,
            'message' => "{$approved}টি ড্রাফট অনুমোদন ও শিডিউল করা হয়েছে"
                .($skippedNoAccount > 0 ? " ({$skippedNoAccount}টি অ্যাকাউন্ট যুক্ত না থাকায় ড্রাফটেই রইল)।" : '।'),
            'items' => $queue['items'],
            'counts' => $queue['counts'],
        ]);
    }

    /**
     * Delete/reject a promo calendar draft or post.
     */
    public function destroyPromoDraft(int $id, PromoCalendarService $calendar): JsonResponse
    {
        $post = SocialScheduledPost::whereIn('source_type', ['promo_calendar', 'promo_studio'])->findOrFail($id);
        $post->delete();
        $queue = $calendar->queuePayload();

        return response()->json([
            'ok' => true,
            'message' => 'ড্রাফটটি বাদ দেওয়া হয়েছে।',
            'items' => $queue['items'],
            'counts' => $queue['counts'],
        ]);
    }
}
