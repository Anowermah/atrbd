<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Crypt;

class SocialAccount extends Model
{
    protected $fillable = [
        'user_id',
        'platform',
        'account_id',
        'account_name',
        'username',
        'avatar_url',
        'access_token',
        'token_expires_at',
        'token_status',
        'granted_scopes',
        'last_health_check_at',
        'ig_account_id',
        'ig_username',
        'is_active',
        'is_default',
        'meta',
        'last_posted_at',
        'last_error',
    ];

    protected $hidden = [
        'access_token',
    ];

    protected $casts = [
        'token_expires_at' => 'datetime',
        'last_health_check_at' => 'datetime',
        'last_posted_at' => 'datetime',
        'granted_scopes' => 'array',
        'is_active' => 'boolean',
        'is_default' => 'boolean',
        'meta' => 'array',
    ];

    /**
     * Encrypt access tokens at rest while gracefully reading any legacy plaintext tokens.
     */
    protected function accessToken(): Attribute
    {
        return Attribute::make(
            get: function (?string $value): string {
                if ($value === null || $value === '') {
                    return '';
                }
                if (str_starts_with($value, 'enc:')) {
                    try {
                        return Crypt::decryptString(substr($value, 4));
                    } catch (\Throwable) {
                        return '';
                    }
                }

                return $value;
            },
            set: function (?string $value): ?string {
                if ($value === null || $value === '') {
                    return $value;
                }
                if (str_starts_with($value, 'enc:')) {
                    return $value;
                }

                return 'enc:'.Crypt::encryptString($value);
            },
        );
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function scheduledPosts(): HasMany
    {
        return $this->hasMany(SocialScheduledPost::class);
    }

    public function autoRules(): HasMany
    {
        return $this->hasMany(SocialAutoRule::class);
    }
}
