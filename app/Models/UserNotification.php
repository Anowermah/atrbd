<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserNotification extends Model
{
    protected $fillable = [
        'user_id',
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
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Create a notification safely for a user.
     */
    public static function notifyUser(int $userId, string $title, string $message, string $type = 'info', ?string $link = null): ?self
    {
        try {
            return self::create([
                'user_id' => $userId,
                'title' => $title,
                'message' => $message,
                'type' => $type,
                'link' => $link,
            ]);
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
                ->where(function ($q) {
                    $q->whereNull('status')->orWhere('status', 'active');
                })
                ->pluck('id');

            foreach ($adminIds as $adminId) {
                self::notifyUser((int) $adminId, $title, $message, $type, $link);
            }
        } catch (\Throwable) {
        }
    }
}
