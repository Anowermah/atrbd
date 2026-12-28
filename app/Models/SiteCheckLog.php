<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SiteCheckLog extends Model
{
    protected $fillable = [
        'user_id',
        'domain',
        'checked_url',
        'cms_detected',
        'score',
        'grade',
        'has_ssl',
        'has_rss',
        'has_sitemap',
        'has_og_tags',
        'rss_url',
        'response_ms',
        'report_json',
        'ip_address',
    ];

    protected $casts = [
        'score' => 'integer',
        'has_ssl' => 'boolean',
        'has_rss' => 'boolean',
        'has_sitemap' => 'boolean',
        'has_og_tags' => 'boolean',
        'response_ms' => 'integer',
        'report_json' => 'array',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
