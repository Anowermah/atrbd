<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NewsCardTemplate extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'name_bn',
        'slug',
        'category',
        'style_key',
        'config',
        'is_premium',
        'is_no_photo',
        'is_active',
        'sort_order',
        'uses_count',
    ];

    protected function casts(): array
    {
        return [
            'config' => 'array',
            'is_premium' => 'boolean',
            'is_no_photo' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'uses_count' => 'integer',
        ];
    }
}
