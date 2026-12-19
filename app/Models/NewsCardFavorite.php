<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NewsCardFavorite extends Model
{
    protected $fillable = [
        'user_id',
        'template_id',
    ];

    public function template(): BelongsTo
    {
        return $this->belongsTo(NewsCardTemplate::class, 'template_id');
    }
}
