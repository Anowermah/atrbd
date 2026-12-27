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
        'source_hash',
        'title',
        'caption',
        'first_comment',
        'media_url',
        'scheduled_at',
        'processing_started_at',
        'status',
        'retry_count',
        'next_retry_at',
        'remote_post_id',
        'remote_permalink',
        'error_message',
        'published_at',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'processing_started_at' => 'datetime',
        'next_retry_at' => 'datetime',
        'published_at' => 'datetime',
        'retry_count' => 'integer',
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
