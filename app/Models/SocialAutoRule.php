<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SocialAutoRule extends Model
{
    protected $fillable = [
        'user_id',
        'social_account_id',
        'name',
        'rule_type',
        'media_format',
        'schedule_time',
        'days_of_week',
        'district',
        'card_modules',
        'ai_topic',
        'custom_prompt',
        'rss_url',
        'brand_name',
        'theme_color',
        'add_first_comment_link',
        'cross_post_instagram',
        'is_active',
        'last_run_at',
        'last_status',
        'last_message',
        'total_posts',
    ];

    protected $casts = [
        'days_of_week' => 'array',
        'card_modules' => 'array',
        'add_first_comment_link' => 'boolean',
        'cross_post_instagram' => 'boolean',
        'is_active' => 'boolean',
        'last_run_at' => 'datetime',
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
