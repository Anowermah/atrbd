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
use App\Services\MetaGraphService;
use App\Services\SocialAutomationEngine;
use App\Services\SocialCardRenderService;
use App\Services\YouTubeService;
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

        return Inertia::render('Admin/SocialAutomation', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'postFilter' => $postFilter,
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
}
