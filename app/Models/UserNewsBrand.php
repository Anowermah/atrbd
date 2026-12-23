<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserNewsBrand extends Model
{
    protected $fillable = [
        'user_id',
        'org_name',
        'logo_url',
        'primary_color',
        'highlight_color',
        'default_font',
        'default_ratio',
        'website_url',
        'facebook_page',
        'youtube_channel',
        'phone',
        'card_language',
        'sponsor_ad_name',
        'sponsor_ad_image_url',
        'sponsor_ad_note',
        'telegram_bot_token',
        'telegram_channel_id',
        'daily_autopost_enabled',
        'daily_autopost_time',
        'daily_autopost_district',
        'daily_autopost_cards',
        'fb_page_id',
        'fb_page_access_token',
        'autopost_webhook_url',
        'daily_autopost_last_run_at',
        'daily_autopost_last_status',
        'daily_autopost_last_message',
    ];

    protected $hidden = [
        'telegram_bot_token',
        'fb_page_access_token',
    ];

    protected function casts(): array
    {
        return [
            'daily_autopost_enabled' => 'boolean',
            'daily_autopost_cards' => 'array',
            'daily_autopost_last_run_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
