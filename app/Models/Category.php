<?php

namespace App\Models;

use App\Http\Controllers\SitemapController;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class Category extends Model
{
    use HasFactory;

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
        'description',
        'description_bn',
        'is_featured',
        'order',
    ];

    protected $casts = [
        'is_featured' => 'boolean',
        'order' => 'integer',
    ];

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class);
    }
}
