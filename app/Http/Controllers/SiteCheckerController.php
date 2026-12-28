<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\SiteCheckLog;
use App\Services\DatabaseAutoHealService;
use App\Services\SiteCheckerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class SiteCheckerController extends Controller
{
    public function __construct(
        private readonly SiteCheckerService $checker
    ) {}

    public function index(Request $request): Response|RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $isAdmin = (bool) Auth::user()?->isAdmin();
        if (! (bool) PlatformSetting::get('site_checker_enabled', true) && ! $isAdmin) {
            return redirect()->route('home')->with('error', 'নিউজ সাইট চেকার টুলটি বর্তমানে বন্ধ রয়েছে।');
        }

        if ((bool) PlatformSetting::get('site_checker_require_login', false) && ! Auth::check()) {
            return redirect()->route('login')->with('login_required_notice', 'নিউজ সাইট চেকার ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন করুন।');
        }

        $recentDomains = Schema::hasTable('site_check_logs')
            ? SiteCheckLog::latest()->take(6)->get(['domain', 'cms_detected', 'score', 'grade', 'created_at'])
            : collect();

        return Inertia::render('Tools/SiteChecker', [
            'initialDomain' => (string) $request->query('domain', ''),
            'ctaText' => (string) PlatformSetting::get('site_checker_cta_text', 'ATRBD দিয়ে এই সাইটে অটো-পোস্ট চালু করুন'),
            'ctaUrl' => (string) PlatformSetting::get('site_checker_cta_url', '/social-automation'),
            'recentCount' => Schema::hasTable('site_check_logs') ? SiteCheckLog::count() : 0,
            'recentDomains' => $recentDomains,
        ]);
    }

    public function scan(Request $request): JsonResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $isAdmin = (bool) Auth::user()?->isAdmin();
        if (! (bool) PlatformSetting::get('site_checker_enabled', true) && ! $isAdmin) {
            return response()->json(['ok' => false, 'error' => 'নিউজ সাইট চেকার বর্তমানে বন্ধ রয়েছে।'], 403);
        }

        if ((bool) PlatformSetting::get('site_checker_require_login', false) && ! Auth::check()) {
            return response()->json(['ok' => false, 'error' => 'সাইট চেক করতে লগইন করুন।'], 401);
        }

        $validated = $request->validate([
            'domain' => ['required', 'string', 'max:250'],
        ]);

        // Enforce guest daily limit (admins & logged-in users exempt)
        if (! Auth::check() && Schema::hasTable('site_check_logs')) {
            $limit = max(1, (int) PlatformSetting::get('site_checker_daily_guest_limit', 10));
            $todayCount = SiteCheckLog::where('ip_address', $request->ip())
                ->whereDate('created_at', today())
                ->count();
            if ($todayCount >= $limit) {
                return response()->json([
                    'ok' => false,
                    'error' => "আজকের ফ্রি গেস্ট চেক সীমা ({$limit}টি) পূর্ণ হয়েছে। আনলিমিটেড চেক করতে ফ্রি লগইন করুন।",
                ], 429);
            }
        }

        $result = $this->checker->scan($validated['domain']);
        if (! ($result['ok'] ?? false)) {
            return response()->json($result, 422);
        }

        try {
            if (Schema::hasTable('site_check_logs')) {
                SiteCheckLog::create([
                    'user_id' => Auth::id(),
                    'domain' => $result['domain'],
                    'checked_url' => $result['checked_url'],
                    'cms_detected' => $result['cms_detected'],
                    'score' => $result['score'],
                    'grade' => $result['grade'],
                    'has_ssl' => $result['has_ssl'],
                    'has_rss' => $result['has_rss'],
                    'has_sitemap' => $result['has_sitemap'],
                    'has_og_tags' => $result['has_og_tags'],
                    'rss_url' => $result['rss_url'],
                    'response_ms' => $result['response_ms'],
                    'report_json' => $result,
                    'ip_address' => $request->ip(),
                ]);
            }
        } catch (\Throwable) {
        }

        return response()->json($result);
    }
}
