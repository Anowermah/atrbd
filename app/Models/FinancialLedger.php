<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinancialLedger extends Model
{
    protected $fillable = [
        'reference_id',
        'category',
        'direction',
        'payment_gateway',
        'payer_user_id',
        'beneficiary_user_id',
        'admin_user_id',
        'gross_amount',
        'platform_commission_percent',
        'platform_amount',
        'creator_amount',
        'creator_level',
        'item_title',
        'status',
        'note',
    ];

    protected function casts(): array
    {
        return [
            'gross_amount' => 'decimal:2',
            'platform_commission_percent' => 'decimal:2',
            'platform_amount' => 'decimal:2',
            'creator_amount' => 'decimal:2',
        ];
    }

    public function payer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'payer_user_id');
    }

    public function beneficiary(): BelongsTo
    {
        return $this->belongsTo(User::class, 'beneficiary_user_id');
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_user_id');
    }
}
