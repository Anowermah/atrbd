<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExamRoutine extends Model
{
    protected $fillable = [
        'title',
        'title_bn',
        'board_name',
        'exam_year',
        'exam_date',
        'subjects',
        'pdf_url',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'exam_date' => 'date',
            'subjects' => 'array',
            'is_active' => 'boolean',
        ];
    }
}
