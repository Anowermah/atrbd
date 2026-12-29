<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class SubscriptionPlan extends Model
{
    protected static function booted(): void
    {
        static::saved(static fn () => Cache::forget('home:payload:v1'));
        static::deleted(static fn () => Cache::forget('home:payload:v1'));
    }

    protected $fillable = [
        'name',
        'name_bn',
        'slug',
        'billing_cycle',
        'duration_days',
        'price',
        'features',
        'reel_limit',
        'ai_voice_limit',
        'is_popular',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'features' => 'array',
            'is_popular' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}
