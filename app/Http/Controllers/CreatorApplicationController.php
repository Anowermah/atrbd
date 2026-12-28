<?php

namespace App\Http\Controllers;

use App\Models\CreatorApplication;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\GamificationService;
use App\Services\RoleManagementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

class CreatorApplicationController extends Controller
{
    public function __construct(
        private readonly RoleManagementService $roleService,
        private readonly GamificationService $gamification
    ) {}

    /**
     * Authenticated user submits a Creator application after meeting eligibility checks.
     */
    public function store(Request $request): RedirectResponse
    {
        if (! Schema::hasTable('creator_applications')) {
            return back()->with('error', 'ক্রিয়েটর আবেদন সিস্টেম এখনো প্রস্তুত হয়নি। মাইগ্রেশন রান করুন।');
        }

        if (! filter_var(PlatformSetting::get('creator_application_enabled', true), FILTER_VALIDATE_BOOLEAN)) {
            return back()->with('error', 'ক্রিয়েটর আবেদন বর্তমানে সাময়িকভাবে বন্ধ আছে।');
        }

        $user = $request->user();
        if ($user->isCreator()) {
            return back()->with('success', 'আপনি ইতিমধ্যেই একজন অনুমোদিত ক্রিয়েটর!');
        }

        $hasPending = CreatorApplication::where('user_id', $user->id)
            ->where('status', 'pending')
            ->exists();
        if ($hasPending) {
            return back()->with('error', 'আপনার একটি ক্রিয়েটর আবেদন ইতিমধ্যেই রিভিউয়ের অপেক্ষায় আছে।');
        }

        $eligibility = $this->roleService->checkCreatorEligibility($user);
        if (! $eligibility['eligible']) {
            $missing = $this->roleService->failedChecksMessage($eligibility['checks']);

            return back()->with('error', 'ক্রিয়েটর আবেদনের শর্ত পূরণ হয়নি: '.$missing);
        }

        $validated = $request->validate([
            'category_focus' => ['required', 'string', 'max:100'],
            'portfolio_url' => ['nullable', 'url:http,https', 'max:255'],
            'pitch' => ['required', 'string', 'min:20', 'max:1000'],
            'sample_work_note' => ['nullable', 'string', 'max:255'],
        ], [
            'pitch.min' => 'কমপক্ষে ২০ অক্ষরে আপনি কী ধরনের ডিজাইন তৈরি করবেন তা লিখুন।',
            'portfolio_url.url' => 'সঠিক http/https পোর্টফোলিও লিংক দিন।',
        ]);

        CreatorApplication::create([
            'user_id' => $user->id,
            'status' => 'pending',
            'category_focus' => trim($validated['category_focus']),
            'portfolio_url' => ! empty($validated['portfolio_url']) ? trim($validated['portfolio_url']) : null,
            'pitch' => trim($validated['pitch']),
            'sample_work_note' => ! empty($validated['sample_work_note']) ? trim($validated['sample_work_note']) : null,
            'profile_percent_snapshot' => $eligibility['profile_percent'],
        ]);

        UserNotification::notifyUser(
            $user->id,
            'ক্রিয়েটর আবেদন জমা হয়েছে',
            'আপনার ক্রিয়েটর আবেদন পর্যালোচনার জন্য জমা হয়েছে। অ্যাডমিন অনুমোদন করলে ক্রিয়েটর স্টুডিও আনলক হবে।',
            'profile',
            '/creator/studio'
        );

        UserNotification::notifyAdmins(
            'নতুন ক্রিয়েটর আবেদন',
            "{$user->name} ({$eligibility['profile_percent']}% প্রোফাইল) ক্রিয়েটর হওয়ার আবেদন করেছেন।",
            'profile',
            '/admin/access-control?tab=applications'
        );

        return back()->with('success', 'আপনার ক্রিয়েটর আবেদন সফলভাবে জমা হয়েছে! রিভিউ শেষে আপনাকে জানানো হবে।');
    }

    /**
     * Super Admin / authorized Admin approves or rejects a Creator application.
     */
    public function review(Request $request, int $id): RedirectResponse
    {
        $actor = Auth::user();
        if (! $actor || ! $actor->isSuperAdmin() && ! $actor->hasAdminPermission('manage_users')) {
            abort(403, 'ক্রিয়েটর আবেদন রিভিউ করার অনুমতি আপনার নেই।');
        }

        $app = CreatorApplication::with('user')->findOrFail($id);
        if ($app->status !== 'pending') {
            return back()->with('error', 'এই আবেদনটি ইতিমধ্যেই রিভিউ করা হয়েছে।');
        }

        $validated = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'admin_note' => ['nullable', 'string', 'max:500'],
        ]);

        $decision = $validated['status'];
        $note = trim((string) ($validated['admin_note'] ?? ''));

        $app->update([
            'status' => $decision,
            'admin_note' => $note !== '' ? $note : null,
            'reviewed_by_id' => $actor->id,
            'reviewed_at' => now(),
        ]);

        $target = $app->user;
        if ($target) {
            if ($decision === 'approved') {
                $oldRole = $target->role;
                if ($target->role === 'user') {
                    $target->role = 'creator';
                }
                if (Schema::hasColumn('users', 'is_verified')) {
                    $target->is_verified = true;
                }
                $target->save();

                $this->roleService->recordChange(
                    actor: $actor,
                    target: $target,
                    oldRole: $oldRole,
                    newRole: $target->role,
                    oldPermissions: is_array($target->permissions) ? $target->permissions : null,
                    newPermissions: is_array($target->permissions) ? $target->permissions : null,
                    reason: $note !== '' ? $note : 'ক্রিয়েটর আবেদন অনুমোদিত',
                    source: 'creator_application',
                    ipAddress: $request->ip()
                );

                $this->gamification->awardEvent(
                    $target,
                    'creator_star',
                    100,
                    'অফিসিয়াল ATRBD ক্রিয়েটর হিসেবে অনুমোদিত হয়েছেন',
                    'creator_star',
                    'creator_star'
                );

                UserNotification::notifyUser(
                    $target->id,
                    'অভিনন্দন! আপনার ক্রিয়েটর আবেদন অনুমোদিত হয়েছে 🎉',
                    'এখন থেকে আপনি ক্রিয়েটর স্টুডিওতে ফ্রেম ও ডিজাইন রিসোর্স আপলোড করে আয় করতে পারবেন।',
                    'profile',
                    '/creator/studio'
                );
            } else {
                UserNotification::notifyUser(
                    $target->id,
                    'ক্রিয়েটর আবেদন বাতিল হয়েছে',
                    $note !== '' ? "কারণ: {$note}" : 'অনুগ্রহ করে প্রোফাইল ও পোর্টফোলিও সমৃদ্ধ করে পুনরায় আবেদন করুন।',
                    'profile',
                    '/creator/studio'
                );
            }
        }

        return back()->with('success', $decision === 'approved' ? 'ক্রিয়েটর আবেদন অনুমোদিত হয়েছে এবং রোল আপগ্রেড করা হয়েছে!' : 'ক্রিয়েটর আবেদন বাতিল করা হয়েছে।');
    }
}
