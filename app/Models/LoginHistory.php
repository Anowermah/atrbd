<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoginHistory extends Model
{
    protected $fillable = [
        'user_id',
        'ip_address',
        'user_agent',
        'device_label',
        'logged_in_at',
    ];

    protected function casts(): array
    {
        return [
            'logged_in_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function recordForUser(int $userId, ?string $ip, ?string $userAgent): void
    {
        try {
            $ua = (string) $userAgent;
            $device = 'Desktop Browser';
            if (str_contains($ua, 'Mobile') || str_contains($ua, 'Android') || str_contains($ua, 'iPhone')) {
                $device = 'Mobile Device';
            }
            if (str_contains($ua, 'Chrome')) {
                $device .= ' · Chrome';
            } elseif (str_contains($ua, 'Firefox')) {
                $device .= ' · Firefox';
            } elseif (str_contains($ua, 'Safari')) {
                $device .= ' · Safari';
            } elseif (str_contains($ua, 'Edg')) {
                $device .= ' · Edge';
            }

            self::create([
                'user_id' => $userId,
                'ip_address' => $ip,
                'user_agent' => mb_substr($ua, 0, 500),
                'device_label' => $device,
                'logged_in_at' => now(),
            ]);
        } catch (\Throwable) {
        }
    }
}
