<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutoNewsDraft extends Model
{
    protected $fillable = [
        'user_id',
        'title',
        'body',
        'source_urls',
        'image_url',
        'category',
        'is_sensitive',
        'sensitive_reason',
        'status',
        'published_url',
    ];

    protected function casts(): array
    {
        return [
            'source_urls' => 'array',
            'is_sensitive' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
