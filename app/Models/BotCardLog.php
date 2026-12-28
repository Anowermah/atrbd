<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BotCardLog extends Model
{
    protected $fillable = [
        'user_id',
        'platform',
        'sender_id',
        'sender_name',
        'input_type',
        'input_preview',
        'headline',
        'source_url',
        'source_image_path',
        'style',
        'card_url',
        'posted_to_facebook',
        'fb_post_id',
        'status',
        'error_message',
    ];

    protected $casts = [
        'posted_to_facebook' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
