<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PortalAutomation extends Model
{
    protected $fillable = [
        'user_id',
        'name',
        'site_url',
        'feed_type',
        'feed_url',
        'api_key',
        'fb_page_id',
        'fb_access_token',
        'auto_post_fb',
        'first_comment_link',
        'default_template_id',
        'is_active',
        'last_synced_at',
    ];

    protected $hidden = [
        'fb_access_token',
    ];

    protected function casts(): array
    {
        return [
            'auto_post_fb' => 'boolean',
            'first_comment_link' => 'boolean',
            'is_active' => 'boolean',
            'last_synced_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function logs(): HasMany
    {
        return $this->hasMany(AutomationLog::class)->latest();
    }
}
