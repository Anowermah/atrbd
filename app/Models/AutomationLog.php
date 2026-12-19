<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutomationLog extends Model
{
    protected $fillable = [
        'portal_automation_id',
        'article_url',
        'article_title',
        'card_image_url',
        'fb_post_id',
        'status',
        'message',
    ];

    public function portal(): BelongsTo
    {
        return $this->belongsTo(PortalAutomation::class, 'portal_automation_id');
    }
}
