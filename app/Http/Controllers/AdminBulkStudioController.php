<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class AdminBulkStudioController extends Controller implements HasMiddleware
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
                    abort(403, 'সুপার অ্যাডমিন আপনাকে বাল্ক স্টুডিও কন্ট্রোলের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(): Response
    {
        return Inertia::render('Admin/BulkStudio', [
            'config' => [
                'bulk_studio_enabled' => (bool) PlatformSetting::get('bulk_studio_enabled', true),
                'bulk_studio_max_rows' => (int) PlatformSetting::get('bulk_studio_max_rows', 100),
                'bulk_studio_require_pro' => (bool) PlatformSetting::get('bulk_studio_require_pro', false),
                'bulk_studio_allow_custom_bg' => (bool) PlatformSetting::get('bulk_studio_allow_custom_bg', true),
            ],
        ]);
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'bulk_studio_enabled' => ['required', 'boolean'],
            'bulk_studio_max_rows' => ['required', 'integer', 'min:5', 'max:500'],
            'bulk_studio_require_pro' => ['required', 'boolean'],
            'bulk_studio_allow_custom_bg' => ['required', 'boolean'],
        ]);

        PlatformSetting::set('bulk_studio_enabled', (bool) $validated['bulk_studio_enabled'], 'boolean');
        PlatformSetting::set('bulk_studio_max_rows', (int) $validated['bulk_studio_max_rows'], 'integer');
        PlatformSetting::set('bulk_studio_require_pro', (bool) $validated['bulk_studio_require_pro'], 'boolean');
        PlatformSetting::set('bulk_studio_allow_custom_bg', (bool) $validated['bulk_studio_allow_custom_bg'], 'boolean');

        return back()->with('success', 'বাল্ক সার্টিফিকেট ও ফ্রেম স্টুডিও সেটিংস সেভ হয়েছে।');
    }
}
