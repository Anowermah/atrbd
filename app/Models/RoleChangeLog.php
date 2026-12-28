<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RoleChangeLog extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'actor_id',
        'target_user_id',
        'old_role',
        'new_role',
        'old_permissions',
        'new_permissions',
        'reason',
        'source',
        'ip_address',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'old_permissions' => 'array',
            'new_permissions' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function targetUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }
}
