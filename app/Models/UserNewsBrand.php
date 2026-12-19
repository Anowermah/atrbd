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
    ];

    protected $hidden = [
        'telegram_bot_token',
    ];

    protected function casts(): array
    {
        return [
            'daily_autopost_enabled' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
