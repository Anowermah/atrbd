<?php

namespace App\Http\Middleware;

use App\Models\PlatformSetting;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class EnforceLoginRequirement
{
    /**
     * Handle incoming guest requests according to Super Admin mandatory login settings.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (Auth::check()) {
            return $next($request);
        }

        // Always allow essential auth, payment callbacks, public assets, SEO & legal routes
        if ($this->isAlwaysAllowed($request)) {
            return $next($request);
        }

        try {
            $requireFullSite = (bool) PlatformSetting::get('require_login_full_site', false);
            $requireAllTools = (bool) PlatformSetting::get('require_login_for_tools', false);
        } catch (\Throwable) {
            return $next($request);
        }

        $blocked = $requireFullSite || $this->isProtectedModule($request, $requireAllTools);

        if (! $blocked) {
            return $next($request);
        }

        $notice = trim((string) PlatformSetting::get(
            'require_login_message',
            'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।'
        ));
        if ($notice === '') {
            $notice = 'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।';
        }

        // Pure JSON / API requests (non-Inertia)
        if (($request->is('api/*') || $request->expectsJson()) && ! $request->header('X-Inertia')) {
            return response()->json([
                'success' => false,
                'requires_login' => true,
                'message' => $notice,
                'login_url' => route('login'),
            ], 401);
        }

        // Preserve intended destination so user returns automatically after login
        if ($request->isMethod('GET') && ! $request->is('login', 'register')) {
            redirect()->setIntendedUrl($request->fullUrl());
        }

        $request->session()->flash('login_required_notice', $notice);

        // Inertia client-side visits: force a clean full-location redirect to /login
        if ($request->header('X-Inertia')) {
            return Inertia::location(route('login'));
        }

        return redirect()->route('login');
    }

    private function isAlwaysAllowed(Request $request): bool
    {
        return $request->is(
            'login',
            'register',
            'logout',
            'forgot-password',
            'reset-password',
            'reset-password/*',
            'verify-email',
            'verify-email/*',
            'email/verification-notification',
            'confirm-password',
            'password',
            'auth/google',
            'auth/google/*',
            'auth/facebook',
            'auth/facebook/*',
            'auth/otp/*',
            'payments/callback/*',
            'api/v1/news-card/webhook',
            'webhooks/*',
            'storage/*',
            'up',
            'sitemap.xml',
            'robots.txt',
            'manifest.webmanifest',
            'pwa/manifest.webmanifest',
            'cron/social-autopost',
            'campaigns/*/og-image',
            'campaign/*/og-image',
            'ads/*',
            'privacy',
            'terms',
            'contact',
            'about',
        );
    }

    private function isProtectedModule(Request $request, bool $requireAllTools): bool
    {
        // 1. Photo Frame Editor, Generation & Guest Campaign Interactions
        if ($request->is(
            'campaigns/*/editor',
            'campaign/*/editor',
            'campaigns/*/generate',
            'campaigns/*/save',
            'campaigns/*/supporters/*/like',
            'campaigns/*/report'
        )) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_frame_editor', false);
        }

        // 2. News Photo Card Suite, Maker, Video Maker & APIs
        if ($request->is('news-card', 'news-card/*', 'api/news-card/*')) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_news_card', false);
        }

        // 3. Daily Ready Cards
        if ($request->is('daily-card', 'daily-card/*', 'api/daily-card/*')) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_daily_card', false);
        }

        // 4. AI Studio, Poster, Caption, Headline & Chat APIs
        if ($request->is('ai-studio', 'api/ai/*')) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_ai_studio', false);
        }

        // 5. AI Background Remover
        if ($request->is('remove-bg', 'tools/bg-remover', 'api/tools/*')) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_bg_remover', false);
        }

        // 6. Design Resources Download
        if ($request->is('design-resources/*/download')) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_resources', false);
        }

        // 7. Utility Tools & Poll Voting
        if ($request->is('tools', 'tools/*', 'namaz-time', 'ramadan', 'calendar', 'holidays', 'kobe', 'tour', 'exam-routine', 'polls/*/vote')) {
            return $requireAllTools || (bool) PlatformSetting::get('require_login_utility_tools', false);
        }

        return false;
    }
}
