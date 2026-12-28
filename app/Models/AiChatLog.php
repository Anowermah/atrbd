<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiChatLog extends Model
{
    protected $fillable = [
        'user_id',
        'ip_address',
        'mode',
        'task',
        'prompt',
        'reply_preview',
        'engine',
        'model',
        'matched_count',
        'status',
        'fallback_used',
        'input_tokens',
        'output_tokens',
        'total_tokens',
        'estimated_cost_usd',
        'latency_ms',
        'error_message',
        'feedback',
    ];

    protected function casts(): array
    {
        return [
            'matched_count' => 'integer',
            'fallback_used' => 'boolean',
            'input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'total_tokens' => 'integer',
            'estimated_cost_usd' => 'decimal:6',
            'latency_ms' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
