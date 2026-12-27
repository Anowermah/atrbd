<?php

namespace App\Models;

use App\Http\Controllers\SitemapController;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DesignResource extends Model
{
    protected static function booted(): void
    {
        static::saved(fn () => SitemapController::clearCache());
        static::deleted(fn () => SitemapController::clearCache());
    }

    protected $fillable = [
        'user_id',
        'title',
        'title_bn',
        'slug',
        'category',
        'description',
        'file_url',
        'preview_url',
        'file_format',
        'file_size_kb',
        'is_premium',
        'price',
        'downloads_count',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'is_premium' => 'boolean',
            'price' => 'decimal:2',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
