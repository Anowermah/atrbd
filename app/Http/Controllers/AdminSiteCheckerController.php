<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\SiteCheckLog;
use App\Services\DatabaseAutoHealService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminSiteCheckerController extends Controller implements HasMiddleware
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
                    abort(403, 'সুপার অ্যাডমিন আপনাকে নিউজ সাইট চেকার কন্ট্রোলের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(Request $request): Response
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $search = trim((string) $request->query('search', ''));
        $logsQuery = Schema::hasTable('site_check_logs')
            ? SiteCheckLog::with('user:id,name,email')->latest()
            : null;

        if ($logsQuery && $search !== '') {
            $logsQuery->where(function ($q) use ($search) {
                $q->where('domain', 'like', "%{$search}%")
                    ->orWhere('cms_detected', 'like', "%{$search}%");
            });
        }

        $logs = $logsQuery
            ? $logsQuery->paginate(20)->withQueryString()->through(fn (SiteCheckLog $l) => [
                'id' => $l->id,
                'domain' => $l->domain,
                'checked_url' => $l->checked_url,
                'cms_detected' => $l->cms_detected,
                'score' => $l->score,
                'grade' => $l->grade,
                'has_ssl' => $l->has_ssl,
                'has_rss' => $l->has_rss,
                'has_sitemap' => $l->has_sitemap,
                'has_og_tags' => $l->has_og_tags,
                'rss_url' => $l->rss_url,
                'response_ms' => $l->response_ms,
                'user_name' => $l->user?->name ?: 'গেস্ট ভিজিটর',
                'created_at' => $l->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ])
            : ['data' => [], 'links' => [], 'total' => 0];

        $stats = [
            'total' => Schema::hasTable('site_check_logs') ? SiteCheckLog::count() : 0,
            'today' => Schema::hasTable('site_check_logs') ? SiteCheckLog::whereDate('created_at', today())->count() : 0,
            'avgScore' => Schema::hasTable('site_check_logs') ? (int) round((float) SiteCheckLog::avg('score')) : 0,
            'wordpressCount' => Schema::hasTable('site_check_logs') ? SiteCheckLog::where('cms_detected', 'WordPress')->count() : 0,
            'rssReadyCount' => Schema::hasTable('site_check_logs') ? SiteCheckLog::where('has_rss', true)->count() : 0,
        ];

        return Inertia::render('Admin/SiteChecker', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'settings' => [
                'site_checker_enabled' => (bool) PlatformSetting::get('site_checker_enabled', true),
                'site_checker_require_login' => (bool) PlatformSetting::get('site_checker_require_login', false),
                'site_checker_daily_guest_limit' => (int) PlatformSetting::get('site_checker_daily_guest_limit', 10),
                'site_checker_cta_text' => (string) PlatformSetting::get('site_checker_cta_text', 'ATRBD দিয়ে এই সাইটে অটো-পোস্ট চালু করুন'),
                'site_checker_cta_url' => (string) PlatformSetting::get('site_checker_cta_url', '/social-automation'),
            ],
            'stats' => $stats,
            'logs' => $logs,
            'filters' => ['search' => $search],
        ]);
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'site_checker_enabled' => ['required', 'boolean'],
            'site_checker_require_login' => ['required', 'boolean'],
            'site_checker_daily_guest_limit' => ['required', 'integer', 'min:1', 'max:500'],
            'site_checker_cta_text' => ['required', 'string', 'max:140'],
            'site_checker_cta_url' => ['required', 'string', 'max:300'],
        ]);

        PlatformSetting::set('site_checker_enabled', (bool) $validated['site_checker_enabled'], 'boolean');
        PlatformSetting::set('site_checker_require_login', (bool) $validated['site_checker_require_login'], 'boolean');
        PlatformSetting::set('site_checker_daily_guest_limit', (int) $validated['site_checker_daily_guest_limit'], 'integer');
        PlatformSetting::set('site_checker_cta_text', trim($validated['site_checker_cta_text']), 'string');
        PlatformSetting::set('site_checker_cta_url', trim($validated['site_checker_cta_url']), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'নিউজ সাইট চেকার সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    public function destroyLog(int $id): RedirectResponse
    {
        SiteCheckLog::findOrFail($id)->delete();

        return back()->with('success', 'চেক লগটি মুছে ফেলা হয়েছে।');
    }
}
