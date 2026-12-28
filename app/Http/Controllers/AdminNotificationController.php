<?php

namespace App\Http\Controllers;

use App\Models\NotificationBroadcast;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminNotificationController extends Controller
{
    public function index(): Response
    {
        $this->authorizeAccess();

        $stats = [
            'totalSent' => Schema::hasTable('user_notifications') ? UserNotification::count() : 0,
            'totalUnread' => Schema::hasTable('user_notifications') ? UserNotification::whereNull('read_at')->count() : 0,
            'broadcastsCount' => Schema::hasTable('notification_broadcasts') ? NotificationBroadcast::count() : 0,
            'activeUsers' => User::where('status', 'active')->count(),
            'creatorsCount' => User::where('status', 'active')->whereIn('role', ['creator', 'admin', 'super_admin'])->count(),
            'verifiedCount' => Schema::hasColumn('users', 'kyc_status') ? User::where('status', 'active')->where('kyc_status', 'verified')->count() : 0,
            'incompleteCount' => Schema::hasColumn('users', 'profile_completed_at') ? User::where('status', 'active')->whereNull('profile_completed_at')->count() : 0,
        ];

        $broadcasts = [];
        if (Schema::hasTable('notification_broadcasts')) {
            $hasBroadcastCol = Schema::hasColumn('user_notifications', 'broadcast_id');
            $broadcasts = NotificationBroadcast::query()
                ->with('sender:id,name')
                ->latest()
                ->limit(40)
                ->get()
                ->map(function (NotificationBroadcast $b) use ($hasBroadcastCol): array {
                    $readCount = $hasBroadcastCol
                        ? UserNotification::where('broadcast_id', $b->id)->whereNotNull('read_at')->count()
                        : 0;
                    $deliveredCount = $hasBroadcastCol
                        ? UserNotification::where('broadcast_id', $b->id)->count()
                        : (int) $b->recipients_count;
                    $readRate = $deliveredCount > 0 ? (int) round(($readCount / $deliveredCount) * 100) : 0;

                    return [
                        'id' => $b->id,
                        'audience' => $b->audience,
                        'title' => $b->title,
                        'message' => $b->message,
                        'type' => $b->type,
                        'link' => $b->link,
                        'sender_name' => $b->sender?->name ?? 'Admin',
                        'recipients_count' => (int) $b->recipients_count,
                        'delivered_count' => $deliveredCount,
                        'read_count' => $readCount,
                        'read_rate' => $readRate,
                        'created_at_bd' => $b->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    ];
                })
                ->values()
                ->all();
        }

        return Inertia::render('Admin/Notifications', [
            'stats' => $stats,
            'broadcasts' => $broadcasts,
        ]);
    }

    public function broadcast(Request $request): RedirectResponse
    {
        $this->authorizeAccess();

        $validated = $request->validate([
            'audience' => ['required', 'in:all,users,creators,verified,incomplete_profile'],
            'title' => ['required', 'string', 'max:180'],
            'message' => ['required', 'string', 'max:1000'],
            'type' => ['required', 'in:notice,info,success,warning,promo'],
            'link' => ['nullable', 'string', 'max:500'],
        ]);

        $link = trim((string) ($validated['link'] ?? ''));
        if ($link !== '' && ! str_starts_with($link, '/') && ! preg_match('/^https?:\/\//i', $link)) {
            return back()->with('error', 'লিংকটি অবশ্যই /path অথবা http/https URL হতে হবে।');
        }
        $cleanLink = $link !== '' ? $link : null;

        $query = User::query()->where(function ($q): void {
            $q->whereNull('status')->orWhere('status', 'active');
        });

        match ($validated['audience']) {
            'users' => $query->where('role', 'user'),
            'creators' => $query->whereIn('role', ['creator', 'admin', 'super_admin']),
            'verified' => Schema::hasColumn('users', 'kyc_status') ? $query->where('kyc_status', 'verified') : $query->where('is_verified', true),
            'incomplete_profile' => Schema::hasColumn('users', 'profile_completed_at') ? $query->whereNull('profile_completed_at') : $query,
            default => $query,
        };

        $broadcast = NotificationBroadcast::create([
            'sender_id' => Auth::id(),
            'audience' => $validated['audience'],
            'title' => trim($validated['title']),
            'message' => trim($validated['message']),
            'type' => $validated['type'],
            'link' => $cleanLink,
            'recipients_count' => 0,
        ]);

        $hasPrefs = Schema::hasColumn('users', 'notification_preferences');
        $hasBroadcastCol = Schema::hasColumn('user_notifications', 'broadcast_id');
        $now = now();
        $sentCount = 0;

        $selectCols = $hasPrefs ? ['id', 'notification_preferences'] : ['id'];
        $query->select($selectCols)->chunkById(200, function ($chunk) use ($broadcast, $validated, $cleanLink, $hasBroadcastCol, $now, &$sentCount): void {
            $rows = [];
            $userIds = [];

            foreach ($chunk as $recipient) {
                if (in_array($validated['type'], ['notice', 'promo'], true) && ! UserNotification::allowsPreference($recipient, $validated['type'])) {
                    continue;
                }

                $row = [
                    'user_id' => $recipient->id,
                    'title' => trim($validated['title']),
                    'message' => trim($validated['message']),
                    'type' => $validated['type'],
                    'link' => $cleanLink,
                    'read_at' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
                if ($hasBroadcastCol) {
                    $row['broadcast_id'] = $broadcast->id;
                }
                $rows[] = $row;
                $userIds[] = (int) $recipient->id;
            }

            if (! empty($rows)) {
                UserNotification::insert($rows);
                foreach ($userIds as $uid) {
                    UserNotification::forgetCache($uid);
                }
                $sentCount += count($rows);
            }
        });

        $broadcast->update(['recipients_count' => $sentCount]);

        return back()->with('success', "সফলভাবে {$sentCount} জন ইউজারকে ইন-অ্যাপ নটিফিকেশন পাঠানো হয়েছে!");
    }

    public function destroyBroadcast(int $id): RedirectResponse
    {
        $this->authorizeAccess();

        $broadcast = NotificationBroadcast::findOrFail($id);
        if (Schema::hasColumn('user_notifications', 'broadcast_id')) {
            $userIds = UserNotification::where('broadcast_id', $broadcast->id)->pluck('user_id')->unique();
            UserNotification::where('broadcast_id', $broadcast->id)->delete();
            foreach ($userIds as $uid) {
                UserNotification::forgetCache((int) $uid);
            }
        }
        $broadcast->delete();

        return back()->with('success', 'ব্রডকাস্ট নোটিশ ও এর কপিগুলো মুছে ফেলা হয়েছে।');
    }

    private function authorizeAccess(): void
    {
        $user = Auth::user();
        if (! $user || (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_users'))) {
            abort(403, 'ইন-অ্যাপ ব্রডকাস্ট নোটিশ পাঠানোর অনুমতি আপনার নেই।');
        }
    }
}
