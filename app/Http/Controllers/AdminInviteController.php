<?php

namespace App\Http\Controllers;

use App\Models\AdminInvite;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\RoleManagementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminInviteController extends Controller
{
    public function __construct(
        private readonly RoleManagementService $roleService
    ) {}

    /**
     * Super Admin creates a signed time-limited invite link for Admin or Creator onboarding.
     */
    public function store(Request $request): RedirectResponse
    {
        if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ইনভাইট লিংক তৈরি করতে পারবেন।');
        }

        $validated = $request->validate([
            'role' => ['required', 'in:admin,creator'],
            'email' => ['nullable', 'email', 'max:255'],
            'expires_hours' => ['required', 'integer', 'in:24,72,168'],
            'note' => ['nullable', 'string', 'max:255'],
            'permissions' => ['nullable', 'array'],
        ]);

        $allowedKeys = array_merge(
            array_keys(User::ADMIN_PERMISSIONS),
            array_keys(User::CREATOR_PERMISSIONS)
        );
        $cleanPerms = [];
        if (! empty($validated['permissions']) && is_array($validated['permissions'])) {
            foreach ($validated['permissions'] as $k => $v) {
                if (in_array($k, $allowedKeys, true)) {
                    $cleanPerms[$k] = (bool) $v;
                }
            }
        }

        $plainToken = Str::random(48);
        $tokenHash = hash('sha256', $plainToken);

        AdminInvite::create([
            'token_hash' => $tokenHash,
            'email' => ! empty($validated['email']) ? strtolower(trim($validated['email'])) : null,
            'role' => $validated['role'],
            'permissions' => ! empty($cleanPerms) ? $cleanPerms : null,
            'note' => ! empty($validated['note']) ? trim($validated['note']) : null,
            'created_by_id' => Auth::id(),
            'expires_at' => now()->addHours((int) $validated['expires_hours']),
        ]);

        $inviteUrl = url('/admin/invite/'.$plainToken);

        return back()
            ->with('success', 'নতুন ইনভাইট লিংক সফলভাবে তৈরি হয়েছে! লিংকটি কপি করে প্রাপককে দিন।')
            ->with('generated_invite_url', $inviteUrl);
    }

    /**
     * Super Admin revokes an unused invite link.
     */
    public function revoke(int $id): RedirectResponse
    {
        if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
            abort(403);
        }

        $invite = AdminInvite::findOrFail($id);
        if ($invite->accepted_at !== null) {
            return back()->with('error', 'ইতিমধ্যে ব্যবহৃত ইনভাইট বাতিল করা যাবে না।');
        }

        $invite->forceFill(['revoked_at' => now()])->save();

        return back()->with('success', 'ইনভাইট লিংকটি বাতিল করা হয়েছে।');
    }

    /**
     * Display the invite acceptance screen (requires login).
     */
    public function show(string $token): Response|RedirectResponse
    {
        if (! Auth::check()) {
            return redirect('/login?redirect='.urlencode('/admin/invite/'.$token));
        }

        if (! Schema::hasTable('admin_invites')) {
            abort(404);
        }

        $invite = AdminInvite::with('creator:id,name')
            ->where('token_hash', hash('sha256', $token))
            ->firstOrFail();

        $user = Auth::user();
        $emailMismatch = $invite->email !== null && strtolower($user->email) !== strtolower($invite->email);

        return Inertia::render('Admin/InviteAccept', [
            'token' => $token,
            'invite' => [
                'role' => $invite->role,
                'email' => $invite->email,
                'note' => $invite->note,
                'status' => $invite->statusLabel(),
                'creator_name' => $invite->creator?->name ?? 'Super Admin',
                'expires_at' => $invite->expires_at->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'permissions' => is_array($invite->permissions) ? $invite->permissions : [],
            ],
            'emailMismatch' => $emailMismatch,
            'adminPermissionsMeta' => User::ADMIN_PERMISSIONS,
            'creatorPermissionsMeta' => User::CREATOR_PERMISSIONS,
        ]);
    }

    /**
     * Atomically accept an invite link, update role & preset permissions, and write audit log.
     */
    public function accept(Request $request, string $token): RedirectResponse
    {
        if (! Auth::check()) {
            return redirect('/login?redirect='.urlencode('/admin/invite/'.$token));
        }

        $user = Auth::user();
        $error = null;
        $targetRole = null;

        DB::transaction(function () use ($token, $user, $request, &$error, &$targetRole): void {
            $invite = AdminInvite::where('token_hash', hash('sha256', $token))
                ->lockForUpdate()
                ->first();

            if (! $invite) {
                $error = 'অবৈধ ইনভাইট লিংক।';

                return;
            }
            if ($invite->accepted_at !== null) {
                $error = 'এই ইনভাইট লিংকটি ইতিমধ্যেই ব্যবহৃত হয়ে গেছে।';

                return;
            }
            if ($invite->revoked_at !== null) {
                $error = 'সুপার অ্যাডমিন এই ইনভাইট লিংকটি বাতিল করেছেন।';

                return;
            }
            if ($invite->expires_at->isPast()) {
                $error = 'এই ইনভাইট লিংকের মেয়াদ শেষ হয়ে গেছে।';

                return;
            }
            if ($invite->email !== null && strtolower($user->email) !== strtolower($invite->email)) {
                $error = "এই ইনভাইটটি শুধুমাত্র {$invite->email} ইমেইলের জন্য সংরক্ষিত।";

                return;
            }

            $oldRole = $user->role;
            $oldPerms = is_array($user->permissions) ? $user->permissions : null;

            // Never downgrade a super_admin accidentally via an invite link
            if ($user->role !== 'super_admin') {
                $user->role = $invite->role;
            }
            if (is_array($invite->permissions) && ! empty($invite->permissions)) {
                $user->permissions = $invite->permissions;
            }
            if ($invite->role === 'creator' && Schema::hasColumn('users', 'is_verified')) {
                $user->is_verified = true;
            }
            $user->save();

            $invite->forceFill([
                'accepted_by_id' => $user->id,
                'accepted_at' => now(),
            ])->save();

            $targetRole = $user->role;

            $this->roleService->recordChange(
                actor: User::find($invite->created_by_id),
                target: $user,
                oldRole: $oldRole,
                newRole: $user->role,
                oldPermissions: $oldPerms,
                newPermissions: is_array($user->permissions) ? $user->permissions : null,
                reason: $invite->note ?: 'সাইনড ইনভাইট লিংকের মাধ্যমে গৃহীত',
                source: 'invite_link',
                ipAddress: $request->ip()
            );

            UserNotification::notifyAdmins(
                'ইনভাইট লিংক গৃহীত হয়েছে',
                "{$user->name} ({$user->email}) ইনভাইট লিংকের মাধ্যমে {$user->role} হিসেবে যুক্ত হয়েছেন।",
                'profile',
                '/admin/access-control?tab=audit'
            );
        });

        if ($error !== null) {
            return back()->with('error', $error);
        }

        return redirect($targetRole === 'creator' ? '/creator/studio' : '/admin')
            ->with('success', 'অভিনন্দন! আপনার ইনভাইট সফলভাবে গৃহীত হয়েছে এবং নতুন রোল চালু হয়েছে।');
    }
}
