<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Services\NewsArticleExtractorService;
use App\Services\NewsMonitorService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminNewsMonitorController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }
                if (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_hub_content')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে নিউজ মনিটর কন্ট্রোলের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(NewsMonitorService $monitor): Response
    {
        return Inertia::render('Admin/NewsMonitor', [
            'config' => [
                'news_monitor_enabled' => (bool) PlatformSetting::get('news_monitor_enabled', true),
                'news_monitor_cache_minutes' => (int) PlatformSetting::get('news_monitor_cache_minutes', 5),
                'news_monitor_max_items' => (int) PlatformSetting::get('news_monitor_max_items', 80),
            ],
            'sources' => $monitor->getSources(),
        ]);
    }

    public function saveSettings(Request $request, NewsMonitorService $monitor): RedirectResponse
    {
        $validated = $request->validate([
            'news_monitor_enabled' => ['required', 'boolean'],
            'news_monitor_cache_minutes' => ['required', 'integer', 'min:1', 'max:60'],
            'news_monitor_max_items' => ['required', 'integer', 'min:20', 'max:200'],
        ]);

        PlatformSetting::set('news_monitor_enabled', (bool) $validated['news_monitor_enabled'], 'boolean');
        PlatformSetting::set('news_monitor_cache_minutes', (int) $validated['news_monitor_cache_minutes'], 'integer');
        PlatformSetting::set('news_monitor_max_items', (int) $validated['news_monitor_max_items'], 'integer');
        $monitor->clearCache();

        return back()->with('success', 'নিউজরুম লাইভ মনিটর সেটিংস সেভ হয়েছে।');
    }

    public function addSource(Request $request, NewsMonitorService $monitor, NewsArticleExtractorService $extractor): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'url' => ['required', 'url', 'max:400'],
            'category' => ['nullable', 'string', 'max:40'],
        ]);

        if (! $extractor->isPublicHttpUrl($validated['url'])) {
            return back()->withErrors(['url' => 'অবশ্যই পাবলিক HTTP/HTTPS RSS ফিড URL দিন।']);
        }

        $sources = $monitor->getSources();
        $sources[] = [
            'id' => Str::slug($validated['name']).'-'.Str::lower(Str::random(4)),
            'name' => trim($validated['name']),
            'url' => trim($validated['url']),
            'category' => trim((string) ($validated['category'] ?: 'জাতীয়')),
            'enabled' => true,
        ];

        PlatformSetting::set('news_monitor_sources', $sources, 'json');
        $monitor->clearCache();

        return back()->with('success', 'নতুন RSS নিউজ সোর্স যুক্ত হয়েছে।');
    }

    public function toggleSource(string $id, NewsMonitorService $monitor): RedirectResponse
    {
        $sources = $monitor->getSources();
        foreach ($sources as &$src) {
            if ($src['id'] === $id) {
                $src['enabled'] = ! (bool) $src['enabled'];
                break;
            }
        }
        unset($src);

        PlatformSetting::set('news_monitor_sources', $sources, 'json');
        $monitor->clearCache();

        return back()->with('success', 'সোর্স স্ট্যাটাস আপডেট হয়েছে।');
    }

    public function deleteSource(string $id, NewsMonitorService $monitor): RedirectResponse
    {
        $sources = array_values(array_filter(
            $monitor->getSources(),
            fn (array $s): bool => $s['id'] !== $id
        ));

        PlatformSetting::set('news_monitor_sources', $sources, 'json');
        $monitor->clearCache();

        return back()->with('success', 'সোর্সটি মুছে ফেলা হয়েছে।');
    }

    public function resetDefaults(NewsMonitorService $monitor): RedirectResponse
    {
        PlatformSetting::set('news_monitor_sources', NewsMonitorService::defaultSources(), 'json');
        $monitor->clearCache();

        return back()->with('success', 'ডিফল্ট ১৫টি বাংলাদেশের শীর্ষ নিউজ সোর্স রিস্টোর করা হয়েছে।');
    }

    public function clearCache(NewsMonitorService $monitor): RedirectResponse
    {
        $monitor->clearCache();

        return back()->with('success', 'নিউজ মনিটর ক্যাশ রিফ্রেশ হয়েছে।');
    }
}
