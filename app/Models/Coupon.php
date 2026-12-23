<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'description',
        'discount_type',
        'discount_value',
        'min_amount',
        'max_discount',
        'applies_to',
        'usage_limit',
        'used_count',
        'expires_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'discount_value' => 'decimal:2',
            'min_amount' => 'decimal:2',
            'max_discount' => 'decimal:2',
            'usage_limit' => 'integer',
            'used_count' => 'integer',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Validate coupon usability against item type and order amount.
     *
     * @return array{ok: bool, message: string, discount: float, final_amount: float}
     */
    public function evaluate(float $amount, string $itemType = 'plan'): array
    {
        if (! $this->is_active) {
            return ['ok' => false, 'message' => 'এই কুপন কোডটি বর্তমানে বন্ধ রয়েছে।', 'discount' => 0.0, 'final_amount' => $amount];
        }

        if ($this->expires_at && $this->expires_at->isPast()) {
            return ['ok' => false, 'message' => 'এই কুপন কোডটির মেয়াদ শেষ হয়ে গেছে।', 'discount' => 0.0, 'final_amount' => $amount];
        }

        if ($this->usage_limit !== null && $this->usage_limit > 0 && $this->used_count >= $this->usage_limit) {
            return ['ok' => false, 'message' => 'এই কুপন কোডটির ব্যবহারের সীমা শেষ হয়ে গেছে।', 'discount' => 0.0, 'final_amount' => $amount];
        }

        $applies = strtolower((string) ($this->applies_to ?: 'all'));
        $normalizedType = in_array($itemType, ['voice_pack', 'reel_pack'], true) ? 'pack' : $itemType;
        if ($applies !== 'all' && $applies !== $normalizedType) {
            return ['ok' => false, 'message' => 'এই কুপন কোডটি এই আইটেমের জন্য প্রযোজ্য নয়।', 'discount' => 0.0, 'final_amount' => $amount];
        }

        if ((float) $this->min_amount > 0 && $amount < (float) $this->min_amount) {
            return [
                'ok' => false,
                'message' => 'এই কুপনের জন্য ন্যূনতম ৳'.number_format((float) $this->min_amount, 0).' টাকার অর্ডার প্রয়োজন।',
                'discount' => 0.0,
                'final_amount' => $amount,
            ];
        }

        $discount = $this->discount_type === 'fixed'
            ? (float) $this->discount_value
            : round($amount * ((float) $this->discount_value / 100), 2);

        if ($this->max_discount !== null && (float) $this->max_discount > 0) {
            $discount = min($discount, (float) $this->max_discount);
        }

        // Keep at least ৳1 payable so payment gateways accept valid positive amounts
        $discount = round(min($discount, max(0.0, $amount - 1.0)), 2);
        $finalAmount = round(max(1.0, $amount - $discount), 2);

        return [
            'ok' => true,
            'message' => "কুপন \"{$this->code}\" প্রয়োগ হয়েছে! আপনি ৳".number_format($discount, 0).' ছাড় পাচ্ছেন।',
            'discount' => $discount,
            'final_amount' => $finalAmount,
        ];
    }
}
