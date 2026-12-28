<?php

namespace App\Http\Middleware;

use App\Models\SiteVisit;
use Closure;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class TrackSiteVisit
{
    private static bool $tableChecked = false;

    /**
     * Handle an incoming request and record public page visits (including Inertia SPA navigations).
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! $request->isMethod('GET')) {
            return $response;
        }

        // Skip failed or redirect responses (except normal 200 OK pages)
        if ($response->getStatusCode() >= 400 || $response->isRedirection()) {
            return $response;
        }

        // Allow Inertia full-page SPA navigations, but skip partial reloads & non-Inertia AJAX/JSON requests
        $isInertia = $request->hasHeader('X-Inertia');
        $isInertiaPartial = $request->hasHeader('X-Inertia-Partial-Data');
        if ($isInertiaPartial) {
            return $response;
        }
        if (! $isInertia && ($request->ajax() || $request->wantsJson())) {
            return $response;
        }

        if ($request->is(
            'admin',
            'admin/*',
            'api/*',
            'up',
            'sitemap.xml',
            'robots.txt',
            'build/*',
            'storage/*',
            'sanctum/*',
            'payments/callback/*'
        )) {
            return $response;
        }

        $userAgent = (string) $request->userAgent();
        if ($userAgent === '' || preg_match('/bot|crawl|spider|slurp|mediapartners|headless|curl|wget|python-requests/i', $userAgent)) {
            return $response;
        }

        try {
            $this->ensureSiteVisitsTable();

            $ip = $this->resolveClientIp($request);
            $visitorHash = hash('sha256', $ip.'|'.substr($userAgent, 0, 120));
            $visitDate = now('Asia/Dhaka')->toDateString();
            $path = '/'.ltrim($request->path(), '/');
            if (strlen($path) > 250) {
                $path = substr($path, 0, 250);
            }
            $deviceType = preg_match('/mobile|android|iphone|ipad|ipod|blackberry|iemobile|opera mini/i', $userAgent)
                ? 'mobile'
                : 'desktop';

            $updated = SiteVisit::where('visitor_hash', $visitorHash)
                ->where('visit_date', $visitDate)
                ->where('path', $path)
                ->increment('hits');

            if ($updated === 0) {
                try {
                    SiteVisit::create([
                        'visitor_hash' => $visitorHash,
                        'visit_date' => $visitDate,
                        'path' => $path,
                        'device_type' => $deviceType,
                        'hits' => 1,
                    ]);
                } catch (\Throwable) {
                    // Concurrent first hit on same path/date: fallback to increment
                    SiteVisit::where('visitor_hash', $visitorHash)
                        ->where('visit_date', $visitDate)
                        ->where('path', $path)
                        ->increment('hits');
                }
            }
        } catch (\Throwable) {
            // Never block user requests if analytics logging fails
        }

        return $response;
    }

    private function resolveClientIp(Request $request): string
    {
        $cfIp = trim((string) $request->header('CF-Connecting-IP', ''));
        if ($cfIp !== '' && filter_var($cfIp, FILTER_VALIDATE_IP)) {
            return $cfIp;
        }

        $forwarded = trim((string) $request->header('X-Forwarded-For', ''));
        if ($forwarded !== '') {
            $first = trim(explode(',', $forwarded)[0] ?? '');
            if ($first !== '' && filter_var($first, FILTER_VALIDATE_IP)) {
                return $first;
            }
        }

        return (string) ($request->ip() ?? '0.0.0.0');
    }

    private function ensureSiteVisitsTable(): void
    {
        if (self::$tableChecked) {
            return;
        }

        if (! app()->runningUnitTests()) {
            try {
                if (Cache::get('atrbd:has_site_visits_table')) {
                    self::$tableChecked = true;

                    return;
                }
            } catch (\Throwable) {
            }
        }

        if (! Schema::hasTable('site_visits')) {
            Schema::create('site_visits', function (Blueprint $table) {
                $table->id();
                $table->string('visitor_hash', 64)->index();
                $table->date('visit_date')->index();
                $table->string('path', 255)->default('/');
                $table->string('device_type', 20)->default('desktop');
                $table->unsignedInteger('hits')->default(1);
                $table->timestamps();

                $table->unique(['visitor_hash', 'visit_date', 'path'], 'site_visits_unique_daily_path');
            });
        }

        if (! app()->runningUnitTests()) {
            try {
                Cache::put('atrbd:has_site_visits_table', true, 86400);
            } catch (\Throwable) {
            }
        }

        self::$tableChecked = true;
    }
}
