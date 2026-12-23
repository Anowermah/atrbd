<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AdminSmsLog extends Model
{
    protected $fillable = [
        'sender_id',
        'audience_type',
        'audience_label',
        'message',
        'recipients_count',
        'sent_count',
        'failed_count',
        'status',
        'error_summary',
    ];

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
