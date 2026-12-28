<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class NotificationBroadcast extends Model
{
    protected $fillable = [
        'sender_id',
        'audience',
        'title',
        'message',
        'type',
        'link',
        'recipients_count',
    ];

    protected function casts(): array
    {
        return [
            'recipients_count' => 'integer',
        ];
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(UserNotification::class, 'broadcast_id');
    }
}
