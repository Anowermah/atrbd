<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiVoiceGeneration extends Model
{
    protected $fillable = [
        'user_id',
        'title',
        'script_text',
        'char_count',
        'voice_preset',
        'provider',
        'model',
        'audio_url',
        'duration_sec',
        'status',
        'error_message',
    ];

    protected $casts = [
        'char_count' => 'integer',
        'duration_sec' => 'integer',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
