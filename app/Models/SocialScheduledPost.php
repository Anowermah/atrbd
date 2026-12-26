<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SocialScheduledPost extends Model
{
    protected $fillable = [
        'user_id',
        'social_account_id',
        'platform',
        'media_type',
        'source_type',
        'title',
        'caption',
        'first_comment',
        'media_url',
        'scheduled_at',
        'status',
        'remote_post_id',
        'remote_permalink',
        'error_message',
        'published_at',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'published_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(SocialAccount::class, 'social_account_id');
    }
}
