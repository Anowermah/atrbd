<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SavedNewsCard extends Model
{
    protected $fillable = [
        'user_id',
        'template_id',
        'headline',
        'subtitle',
        'category_badge',
        'image_urls',
        'rendered_url',
        'qr_link',
        'module_type',
        'module_data',
    ];

    protected function casts(): array
    {
        return [
            'image_urls' => 'array',
            'module_data' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(NewsCardTemplate::class, 'template_id');
    }
}
