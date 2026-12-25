<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CampaignType extends Model
{
    protected $fillable = [
        'name',
        'name_bn',
        'slug',
        'icon',
        'aspect_ratio',
        'default_fields',
        'field_presets',
        'is_active',
    ];

    protected $casts = [
        'default_fields' => 'array',
        'field_presets' => 'array',
        'is_active' => 'boolean',
    ];

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class);
    }
}
