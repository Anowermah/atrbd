<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AdminCopilotLog extends Model
{
    protected $fillable = [
        'user_id',
        'prompt',
        'action_key',
        'action_type',
        'params',
        'status',
        'result_summary',
        'engine',
        'executed_at',
    ];

    protected function casts(): array
    {
        return [
            'params' => 'array',
            'executed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
