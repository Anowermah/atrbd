<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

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
        'last_posted_at' => 'datetime',
        'is_active' => 'boolean',
        'is_default' => 'boolean',
        'meta' => 'array',
    ];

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
