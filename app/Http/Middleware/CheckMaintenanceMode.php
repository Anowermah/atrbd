<?php

namespace App\Http\Middleware;

use App\Models\PlatformSetting;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckMaintenanceMode
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! (bool) PlatformSetting::get('maintenance_mode', false)) {
            return $next($request);
        }

        // Always allow admins, auth routes, payment callbacks, webhooks, admin panel, health check, and storage assets
        if (
            $request->user()?->isAdmin() ||
            $request->is('admin', 'admin/*', 'login', 'logout', 'stop-impersonating', 'payments/callback/*', 'webhooks/*', 'up', 'storage/*', 'robots.txt')
        ) {
            return $next($request);
        }

        if ($request->is('api/*') || $request->expectsJson()) {
            return response()->json([
                'success' => false,
                'maintenance' => true,
                'message' => 'সাইটটি বর্তমানে রক্ষণাবেক্ষণ (Maintenance Mode) চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
            ], 503);
        }

        $siteName = e((string) PlatformSetting::get('site_name', 'ATRBD'));
        $contactEmail = e((string) PlatformSetting::get('contact_email', ''));

        $html = <<<HTML
<!DOCTYPE html>
<html lang="bn">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{$siteName} — Maintenance Mode</title>
    <style>
        body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0F1221;color:#F8FAFC;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
        .card{max-width:480px;background:#181C30;border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:36px 28px;box-shadow:0 20px 50px rgba(0,0,0,.35)}
        .badge{display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(245,158,11,.15);color:#FCD34D;font-size:12px;font-weight:700;margin-bottom:16px}
        h1{margin:0 0 12px;font-size:24px;font-weight:800}
        p{margin:0 0 18px;color:#CBD5E1;font-size:14px;line-height:1.6}
        a{color:#A5B4FC;text-decoration:none;font-size:12px;font-weight:700}
    </style>
</head>
<body>
    <div class="card">
        <div class="badge">⚠️ Maintenance Mode</div>
        <h1>{$siteName} আপডেট চলছে</h1>
        <p>আরও উন্নত সেবার জন্য আমাদের সাইটে সাময়িক রক্ষণাবেক্ষণের কাজ চলছে। অনুগ্রহ করে কিছুক্ষণ পর আবার ভিজিট করুন।</p>
        <p style="font-size:12px;color:#94A3B8">{$contactEmail}</p>
        <a href="/login">Admin Login &rarr;</a>
    </div>
</body>
</html>
HTML;

        return response($html, 503, ['Retry-After' => '300']);
    }
}
