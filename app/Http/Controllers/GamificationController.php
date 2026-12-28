<?php

namespace App\Http\Controllers;

use App\Models\GamificationBadge;
use App\Models\User;
use App\Models\UserBadge;
use App\Models\UserNotification;
use App\Models\XpTransaction;
use App\Services\GamificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class GamificationController extends Controller
{
    public function __construct(
        private readonly GamificationService $gamification
    ) {}

    /**
     * Authenticated user redeems XP points for credits, cards, or Pro trial.
     */
    public function redeem(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'reward_key' => ['required', 'string', 'max:50'],
        ]);

        $res = $this->gamification->redeemReward($request->user(), $validated['reward_key']);

        if (! $res['ok']) {
            return back()->with('error', $res['message']);
        }

        return back()->with('success', $res['message']);
    }

    /**
     * Super Admin creates or updates a custom gamification badge.
     */
    public function storeBadge(Request $request): RedirectResponse
    {
        $this->authorizeSuperAdmin();

        $validated = $request->validate([
            'id' => ['nullable', 'integer'],
            'key' => ['nullable', 'string', 'alpha_dash', 'max:64'],
            'name' => ['required', 'string', 'max:100'],
            'name_bn' => ['required', 'string', 'max:120'],
            'description_bn' => ['nullable', 'string', 'max:255'],
            'category' => ['required', 'in:Beginner,Intermediate,Expert,Master'],
            'icon' => ['required', 'in:award,sparkles,mail-check,phone-call,check-circle,image,users,shield-check,crown,wallet,trophy'],
            'points' => ['required', 'integer', 'min:0', 'max:10000'],
            'color' => ['nullable', 'string', 'max:30'],
            'is_active' => ['boolean'],
        ]);

        if (! empty($validated['id'])) {
            $badge = GamificationBadge::findOrFail((int) $validated['id']);
            $badge->update([
                'name' => trim($validated['name']),
                'name_bn' => trim($validated['name_bn']),
                'description_bn' => $validated['description_bn'] ?? null,
                'category' => $validated['category'],
                'icon' => $validated['icon'],
                'points' => (int) $validated['points'],
                'color' => $validated['color'] ?? 'emerald',
                'is_active' => $request->boolean('is_active', true),
            ]);

            return back()->with('success', 'ব্যাজটি সফলভাবে আপডেট হয়েছে!');
        }

        $key = ! empty($validated['key'])
            ? Str::slug($validated['key'], '_')
            : Str::slug($validated['name'], '_').'_'.substr(bin2hex(random_bytes(2)), 0, 4);

        if (GamificationBadge::where('key', $key)->exists()) {
            return back()->with('error', 'এই ব্যাজ কী (key) ইতিমধ্যে ব্যবহৃত হয়েছে।');
        }

        GamificationBadge::create([
            'key' => $key,
            'name' => trim($validated['name']),
            'name_bn' => trim($validated['name_bn']),
            'description_bn' => $validated['description_bn'] ?? null,
            'category' => $validated['category'],
            'icon' => $validated['icon'],
            'points' => (int) $validated['points'],
            'color' => $validated['color'] ?? 'emerald',
            'is_active' => $request->boolean('is_active', true),
            'sort_order' => ((int) GamificationBadge::max('sort_order')) + 1,
        ]);

        return back()->with('success', 'নতুন কাস্টম ব্যাজ সফলভাবে যুক্ত হয়েছে!');
    }

    /**
     * Super Admin toggles a badge active/inactive.
     */
    public function toggleBadge(int $id): RedirectResponse
    {
        $this->authorizeSuperAdmin();
        $badge = GamificationBadge::findOrFail($id);
        $badge->is_active = ! $badge->is_active;
        $badge->save();

        return back()->with('success', 'ব্যাজের স্ট্যাটাস পরিবর্তন হয়েছে।');
    }

    /**
     * Super Admin manually awards/deducts XP and optionally assigns a badge to a user.
     */
    public function giftUser(Request $request): RedirectResponse
    {
        $this->authorizeSuperAdmin();

        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'points' => ['required', 'integer', 'min:-5000', 'max:10000'],
            'reason' => ['required', 'string', 'max:200'],
            'badge_id' => ['nullable', 'integer', 'exists:gamification_badges,id'],
        ]);

        $target = User::findOrFail((int) $validated['user_id']);
        $delta = (int) $validated['points'];
        $reason = trim($validated['reason']);
        $badgeName = null;

        DB::transaction(function () use ($target, $delta, $reason, $validated, &$badgeName): void {
            $locked = User::whereKey($target->id)->lockForUpdate()->firstOrFail();

            if ($delta !== 0 && Schema::hasColumn('users', 'xp_points')) {
                $newXp = max(0, (int) ($locked->xp_points ?? 0) + $delta);
                $locked->xp_points = $newXp;
                $locked->user_level = $this->gamification->resolveLevelFromXp($newXp);
                $locked->save();

                if (Schema::hasTable('xp_transactions')) {
                    XpTransaction::create([
                        'user_id' => $locked->id,
                        'event_key' => 'admin_gift',
                        'points' => $delta,
                        'description_bn' => 'অ্যাডমিন বোনাস: '.$reason,
                        'reference_id' => 'admin_'.uniqid(),
                        'created_at' => now(),
                    ]);
                }
            }

            if (! empty($validated['badge_id']) && Schema::hasTable('user_badges')) {
                $badge = GamificationBadge::find((int) $validated['badge_id']);
                if ($badge) {
                    UserBadge::firstOrCreate(
                        ['user_id' => $locked->id, 'badge_id' => $badge->id],
                        ['awarded_at' => now()]
                    );
                    $badgeName = $badge->name_bn;
                }
            }
        });

        $parts = [];
        if ($delta !== 0) {
            $parts[] = ($delta > 0 ? "+{$delta}" : (string) $delta).' XP';
        }
        if ($badgeName) {
            $parts[] = "ব্যাজ: {$badgeName}";
        }

        UserNotification::notifyUser(
            $target->id,
            'অ্যাডমিন থেকে উপহার/আপডেট!',
            implode(' · ', $parts)." ({$reason})",
            'profile',
            '/profile'
        );

        return back()->with('success', "{$target->name}-এর XP/ব্যাজ সফলভাবে আপডেট হয়েছে!");
    }

    private function authorizeSuperAdmin(): void
    {
        if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ব্যাজ ও XP ম্যানেজ করতে পারবেন।');
        }
    }
}
