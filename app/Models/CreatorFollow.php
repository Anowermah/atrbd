<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CreatorFollow extends Model
{
    protected $fillable = [
        'follower_id',
        'creator_id',
    ];
}
