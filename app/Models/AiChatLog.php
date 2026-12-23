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
        'prompt',
        'reply_preview',
        'engine',
        'model',
        'matched_count',
    ];

    protected function casts(): array
    {
        return [
            'matched_count' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
