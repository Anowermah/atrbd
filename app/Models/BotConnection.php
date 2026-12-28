<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BotConnection extends Model
{
    protected $fillable = [
        'user_id',
        'telegram_chat_id',
        'telegram_username',
        'telegram_first_name',
        'whatsapp_phone',
        'link_token',
        'link_token_expires_at',
        'default_style',
        'brand_name',
        'theme_color',
        'auto_post_account_id',
        'is_active',
        'is_blocked',
        'cards_generated_count',
        'last_interaction_at',
    ];

    protected $casts = [
        'link_token_expires_at' => 'datetime',
        'last_interaction_at' => 'datetime',
        'is_active' => 'boolean',
        'is_blocked' => 'boolean',
        'cards_generated_count' => 'integer',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function autoPostAccount(): BelongsTo
    {
        return $this->belongsTo(SocialAccount::class, 'auto_post_account_id');
    }
}
