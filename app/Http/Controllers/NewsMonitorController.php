<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Services\NewsMonitorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class NewsMonitorController extends Controller
{
    public function index(NewsMonitorService $monitor): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('news_monitor_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('news-card.index')
                ->with('error', 'নিউজরুম লাইভ মনিটর বর্তমানে বন্ধ রয়েছে।');
        }

        $sources = array_values(array_filter(
            $monitor->getSources(),
            fn (array $s): bool => (bool) ($s['enabled'] ?? true)
        ));

        $feed = $monitor->getFeed(false);

        return Inertia::render('NewsCard/LiveMonitor', [
            'sources' => $sources,
            'initialFeed' => $feed,
            'cacheMinutes' => (int) PlatformSetting::get('news_monitor_cache_minutes', 5),
        ]);
    }

    public function feed(Request $request, NewsMonitorService $monitor): JsonResponse
    {
        if (! (bool) PlatformSetting::get('news_monitor_enabled', true) && ! Auth::user()?->isAdmin()) {
            return response()->json(['ok' => false, 'message' => 'নিউজরুম লাইভ মনিটর বন্ধ রয়েছে।'], 403);
        }

        $force = $request->boolean('refresh');
        $feed = $monitor->getFeed($force);

        return response()->json([
            'ok' => true,
            ...$feed,
        ]);
    }
}
