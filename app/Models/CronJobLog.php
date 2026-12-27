<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CronJobLog extends Model
{
    protected $fillable = [
        'job_key',
        'trigger_source',
        'status',
        'duration_ms',
        'processed_count',
        'failed_count',
        'summary',
        'error_message',
        'ran_at',
    ];

    protected $casts = [
        'duration_ms' => 'integer',
        'processed_count' => 'integer',
        'failed_count' => 'integer',
        'ran_at' => 'datetime',
    ];
}
