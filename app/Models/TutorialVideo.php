<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class TutorialVideo extends Model
{
    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget('home:payload:v1'));
        static::deleted(fn () => Cache::forget('home:payload:v1'));
    }

    protected $fillable = [
        'title',
        'title_bn',
        'video_url',
        'thumbnail_url',
        'duration',
        'category',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}
