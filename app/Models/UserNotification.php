<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class UserNotification extends Model
{
    public const DEFAULT_PREFERENCES = [
        'profile' => true,
        'followers' => true,
        'promotions' => true,
        'browser_alerts' => false,
    ];

    protected $fillable = [
        'user_id',
        'broadcast_id',
        'title',
        'message',
        'type',
        'link',
        'read_at',
    ];

    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
            'broadcast_id' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function forgetCache(int $userId): void
    {
        try {
            Cache::forget("inertia:notif:{$userId}");
        } catch (\Throwable) {
        }
    }

    /**
     * Resolve effective notification preferences merged with safe defaults.
     *
     * @return array<string, bool>
     */
    public static function resolvePreferences(?User $user): array
    {
        $prefs = $user && is_array($user->notification_preferences) ? $user->notification_preferences : [];

        $resolved = [];
        foreach (self::DEFAULT_PREFERENCES as $key => $default) {
            $resolved[$key] = array_key_exists($key, $prefs) ? (bool) $prefs[$key] : $default;
        }

        return $resolved;
    }

    /**
     * Critical transactional/security notifications (wallet, kyc, warning) can never be muted.
     */
    public static function allowsPreference(?User $user, string $type): bool
    {
        if (! $user) {
            return true;
        }

        $prefs = self::resolvePreferences($user);

        return match ($type) {
            'profile', 'xp', 'badge', 'creator' => $prefs['profile'],
            'follow', 'followers' => $prefs['followers'],
            'promo', 'notice' => $prefs['promotions'],
            default => true,
        };
    }

    /**
     * Create a notification safely for a user and immediately clear their shared Inertia cache.
     */
    public static function notifyUser(
        int $userId,
        string $title,
        string $message,
        string $type = 'info',
        ?string $link = null,
        ?int $broadcastId = null,
        bool $respectPreferences = true
    ): ?self {
        try {
            if ($respectPreferences && in_array($type, ['profile', 'xp', 'badge', 'creator', 'follow', 'followers', 'promo', 'notice'], true)) {
                if (Schema::hasColumn('users', 'notification_preferences')) {
                    $recipient = User::select(['id', 'notification_preferences'])->find($userId);
                    if (! self::allowsPreference($recipient, $type)) {
                        return null;
                    }
                }
            }

            $data = [
                'user_id' => $userId,
                'title' => $title,
                'message' => $message,
                'type' => $type,
                'link' => $link,
            ];

            if ($broadcastId !== null && Schema::hasColumn('user_notifications', 'broadcast_id')) {
                $data['broadcast_id'] = $broadcastId;
            }

            $notif = self::create($data);
            self::forgetCache($userId);

            return $notif;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Notify all active Admin & Super Admin users safely (e.g. new KYC, withdrawal, or pending design).
     */
    public static function notifyAdmins(string $title, string $message, string $type = 'info', ?string $link = null): void
    {
        try {
            $adminIds = User::whereIn('role', ['super_admin', 'admin'])
                ->where(function ($q): void {
                    $q->whereNull('status')->orWhere('status', 'active');
                })
                ->pluck('id');

            foreach ($adminIds as $adminId) {
                self::notifyUser((int) $adminId, $title, $message, $type, $link, null, false);
            }
        } catch (\Throwable) {
        }
    }
}
