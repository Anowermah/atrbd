<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class Poll extends Model
{
    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget('home:payload:v1'));
        static::deleted(fn () => Cache::forget('home:payload:v1'));
    }

    protected $fillable = [
        'user_id',
        'question',
        'question_bn',
        'slug',
        'category',
        'options',
        'total_votes',
        'closes_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'closes_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function votes(): HasMany
    {
        return $this->hasMany(PollVote::class);
    }
}
