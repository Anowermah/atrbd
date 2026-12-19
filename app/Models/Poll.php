<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Poll extends Model
{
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
