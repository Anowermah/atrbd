<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\SocialAutoRule;
use App\Models\SocialScheduledPost;
use App\Services\DatabaseAutoHealService;
use App\Services\SocialAutomationEngine;
use App\Services\SocialCardRenderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Artisan;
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

    public function index(SocialCardRenderService $renderer): Response
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $cronToken = trim((string) PlatformSetting::get('cron_secret_token', ''));
        if ($cronToken === '') {
            $cronToken = Str::random(36);
            PlatformSetting::set('cron_secret_token', $cronToken, 'string');
        }

        $accounts = Schema::hasTable('social_accounts')
            ? SocialAccount::with('user:id,name,email')->latest()->take(50)->get()->map(fn (SocialAccount $a) => [
                'id' => $a->id,
                'user_name' => $a->user?->name ?: 'Unknown',
                'user_email' => $a->user?->email ?: '',
                'account_id' => $a->account_id,
                'account_name' => $a->account_name,
                'avatar_url' => $a->avatar_url,
                'ig_username' => $a->ig_username,
                'is_active' => (bool) $a->is_active,
                'last_posted_at' => $a->last_posted_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'last_error' => $a->last_error,
            ])
            : collect();

        $rules = Schema::hasTable('social_auto_rules')
            ? SocialAutoRule::with(['user:id,name', 'account:id,account_name'])->latest()->take(50)->get()->map(fn (SocialAutoRule $r) => [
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

        $recentPosts = Schema::hasTable('social_scheduled_posts')
            ? SocialScheduledPost::with(['user:id,name', 'account:id,account_name'])->latest()->take(30)->get()->map(fn (SocialScheduledPost $p) => [
                'id' => $p->id,
                'user_name' => $p->user?->name ?: 'Unknown',
                'account_name' => $p->account?->account_name ?: '-',
                'media_type' => $p->media_type,
                'source_type' => $p->source_type,
                'title' => $p->title,
                'status' => $p->status,
                'scheduled_at' => $p->scheduled_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'published_at' => $p->published_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'remote_permalink' => $p->remote_permalink,
                'error_message' => $p->error_message,
            ])
            : collect();

        $stats = [
            'accounts' => Schema::hasTable('social_accounts') ? SocialAccount::count() : 0,
            'activeRules' => Schema::hasTable('social_auto_rules') ? SocialAutoRule::where('is_active', true)->count() : 0,
            'scheduledPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'scheduled')->count() : 0,
            'publishedPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'published')->count() : 0,
            'failedPosts' => Schema::hasTable('social_scheduled_posts') ? SocialScheduledPost::where('status', 'failed')->count() : 0,
        ];

        $metaSecret = (string) PlatformSetting::get('meta_app_secret', '');

        return Inertia::render('Admin/SocialAutomation', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'settings' => [
                'social_automation_enabled' => (bool) PlatformSetting::get('social_automation_enabled', true),
                'social_automation_require_pro' => (bool) PlatformSetting::get('social_automation_require_pro', true),
                'meta_app_id' => (string) PlatformSetting::get('meta_app_id', ''),
                'has_meta_app_secret' => $metaSecret !== '',
                'meta_graph_version' => (string) PlatformSetting::get('meta_graph_version', 'v21.0'),
                'oauth_callback_url' => route('social.meta.callback'),
                'cron_web_url' => route('cron.social-autopost', ['token' => $cronToken]),
                'cron_last_run_at' => (string) PlatformSetting::get('cron_last_run_at', ''),
                'cron_last_summary' => (string) PlatformSetting::get('cron_last_summary', ''),
            ],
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
            'meta_app_id' => ['nullable', 'string', 'max:120'],
            'meta_app_secret' => ['nullable', 'string', 'max:255'],
            'meta_graph_version' => ['required', 'string', 'regex:/^v\d+\.\d+$/'],
        ]);

        PlatformSetting::set('social_automation_enabled', (bool) $validated['social_automation_enabled'], 'boolean');
        PlatformSetting::set('social_automation_require_pro', (bool) $validated['social_automation_require_pro'], 'boolean');
        PlatformSetting::set('meta_app_id', trim((string) ($validated['meta_app_id'] ?? '')), 'string');
        PlatformSetting::set('meta_graph_version', $validated['meta_graph_version'], 'string');

        if ($request->filled('meta_app_secret')) {
            PlatformSetting::set('meta_app_secret', trim((string) $validated['meta_app_secret']), 'string');
        }

        PlatformSetting::clearCache();

        return back()->with('success', 'সোশ্যাল অটোমেশন ও Meta App সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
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

    public function runCronNow(SocialAutomationEngine $engine): RedirectResponse
    {
        $res = $engine->runDueJobs(false);

        try {
            Artisan::call('daily-card:autopost');
        } catch (\Throwable) {
        }

        try {
            Artisan::call('news-pilot:sync');
        } catch (\Throwable) {
        }

        return back()->with('success', '✅ ক্রন সফলভাবে চলেছে! '.$res['summary']);
    }
}
