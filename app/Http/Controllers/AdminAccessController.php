<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class AdminAccessController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন রোল ও এক্সেস পারমিশন নিয়ন্ত্রণ করতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Super Admin Role & Module Access Control Center
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $roleFilter = (string) $request->query('role', 'all');

        $admins = User::query()
            ->whereIn('role', ['super_admin', 'admin'])
            ->orderByRaw("CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone', 'role', 'status', 'permissions', 'avatar_url', 'created_at'])
            ->map(function (User $u) {
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'role' => $u->role,
                    'status' => $u->status ?? 'active',
                    'avatar_url' => $u->avatar_url,
                    'custom_permissions' => is_array($u->permissions) ? $u->permissions : [],
                    'effective' => $u->effectivePermissions(),
                ];
            })
            ->values();

        $creatorsQuery = User::query()
            ->whereIn('role', ['creator', 'user'])
            ->withCount('campaigns')
            ->orderByRaw("CASE WHEN role = 'creator' THEN 0 ELSE 1 END")
            ->orderByDesc('campaigns_count')
            ->orderByDesc('id');

        if ($roleFilter === 'creator' || $roleFilter === 'user') {
            $creatorsQuery->where('role', $roleFilter);
        }

        if ($search !== '') {
            $creatorsQuery->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $creators = $creatorsQuery
            ->limit(80)
            ->get(['id', 'name', 'email', 'phone', 'role', 'status', 'kyc_status', 'is_verified', 'permissions', 'avatar_url'])
            ->map(function (User $u) {
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'role' => $u->role,
                    'status' => $u->status ?? 'active',
                    'kyc_status' => $u->kyc_status ?? 'unverified',
                    'is_verified' => (bool) $u->is_verified,
                    'campaigns_count' => (int) ($u->campaigns_count ?? 0),
                    'custom_permissions' => is_array($u->permissions) ? $u->permissions : [],
                    'effective' => $u->effectivePermissions(),
                ];
            })
            ->values();

        $defaultAdminPerms = PlatformSetting::get('default_admin_permissions');
        if (! is_array($defaultAdminPerms)) {
            $defaultAdminPerms = PlatformSetting::defaults()['default_admin_permissions'];
        }

        return Inertia::render('Admin/AccessControl', [
            'adminPermissionsMeta' => User::ADMIN_PERMISSIONS,
            'creatorPermissionsMeta' => User::CREATOR_PERMISSIONS,
            'admins' => $admins,
            'creators' => $creators,
            'policies' => [
                'default_admin_permissions' => $defaultAdminPerms,
                'require_campaign_approval' => (bool) PlatformSetting::get('require_campaign_approval', false),
                'require_resource_approval' => (bool) PlatformSetting::get('require_resource_approval', true),
                'allow_creator_frame_uploads' => (bool) PlatformSetting::get('allow_creator_frame_uploads', true),
                'allow_creator_resource_uploads' => (bool) PlatformSetting::get('allow_creator_resource_uploads', true),
                'allow_creator_paid_uploads' => (bool) PlatformSetting::get('allow_creator_paid_uploads', true),
                'require_kyc_for_portfolio' => (bool) PlatformSetting::get('require_kyc_for_portfolio', true),
            ],
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
            ],
        ]);
    }

    /**
     * Save global default role policies (for all Admins & Creators).
     */
    public function saveDefaults(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'default_admin_permissions' => ['required', 'array'],
            'require_campaign_approval' => ['boolean'],
            'require_resource_approval' => ['boolean'],
            'allow_creator_frame_uploads' => ['boolean'],
            'allow_creator_resource_uploads' => ['boolean'],
            'allow_creator_paid_uploads' => ['boolean'],
            'require_kyc_for_portfolio' => ['boolean'],
        ]);

        $cleanAdminDefaults = [];
        foreach (array_keys(User::ADMIN_PERMISSIONS) as $key) {
            $cleanAdminDefaults[$key] = (bool) ($validated['default_admin_permissions'][$key] ?? false);
        }

        PlatformSetting::set('default_admin_permissions', $cleanAdminDefaults, 'json');
        PlatformSetting::set('require_campaign_approval', $request->boolean('require_campaign_approval'), 'boolean');
        PlatformSetting::set('require_resource_approval', $request->boolean('require_resource_approval'), 'boolean');
        PlatformSetting::set('allow_creator_frame_uploads', $request->boolean('allow_creator_frame_uploads'), 'boolean');
        PlatformSetting::set('allow_creator_resource_uploads', $request->boolean('allow_creator_resource_uploads'), 'boolean');
        PlatformSetting::set('allow_creator_paid_uploads', $request->boolean('allow_creator_paid_uploads'), 'boolean');
        PlatformSetting::set('require_kyc_for_portfolio', $request->boolean('require_kyc_for_portfolio'), 'boolean');
        PlatformSetting::clearCache();

        return back()->with('success', 'গ্লোবাল রোল ও এক্সেস পলিসি সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Update a specific user's role and granular permissions.
     */
    public function updateUserAccess(Request $request, int $id): RedirectResponse
    {
        $target = User::findOrFail($id);

        if ($target->id === Auth::id() && $request->input('role') && $request->input('role') !== 'super_admin') {
            return back()->with('error', 'আপনি নিজের Super Admin রোল পরিবর্তন করতে পারবেন না।');
        }

        $validated = $request->validate([
            'role' => ['nullable', 'in:user,creator,admin,super_admin'],
            'permissions' => ['nullable', 'array'],
            'reset_to_default' => ['nullable', 'boolean'],
        ]);

        if (! empty($validated['role'])) {
            $target->role = $validated['role'];
        }

        if ($request->boolean('reset_to_default')) {
            $target->permissions = null;
        } elseif (isset($validated['permissions']) && is_array($validated['permissions'])) {
            $allowedKeys = array_merge(
                array_keys(User::ADMIN_PERMISSIONS),
                array_keys(User::CREATOR_PERMISSIONS)
            );
            $clean = [];
            foreach ($validated['permissions'] as $k => $v) {
                if (in_array($k, $allowedKeys, true)) {
                    $clean[$k] = (bool) $v;
                }
            }
            $target->permissions = $clean;
        }

        $target->save();

        return back()->with('success', "{$target->name}-এর রোল ও এক্সেস পারমিশন আপডেট হয়েছে!");
    }
}
