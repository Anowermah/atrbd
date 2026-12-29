<?php

namespace App\Models;

use App\Http\Controllers\SitemapController;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class CampaignType extends Model
{
    protected static function booted(): void
    {
        static::saved(function (): void {
            SitemapController::clearCache();
            Cache::forget('home:payload:v1');
        });
        static::deleted(function (): void {
            SitemapController::clearCache();
            Cache::forget('home:payload:v1');
        });
    }

    protected $fillable = [
        'name',
        'name_bn',
        'slug',
        'icon',
        'aspect_ratio',
        'default_fields',
        'field_presets',
        'is_active',
    ];

    protected $casts = [
        'default_fields' => 'array',
        'field_presets' => 'array',
        'is_active' => 'boolean',
    ];

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class);
    }
}
