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
        'undo_payload',
        'status',
        'result_summary',
        'engine',
        'executed_at',
    ];

    protected function casts(): array
    {
        return [
            'params' => 'array',
            'undo_payload' => 'array',
            'executed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
