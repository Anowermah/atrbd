<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'username',
        'email',
        'phone',
        'phone_verified_at',
        'phone_otp',
        'phone_otp_expires_at',
        'password',
        'google_id',
        'avatar_url',
        'bio',
        'role',
        'status',
        'is_verified',
        'social_links',
        'wallet_balance',
        'referral_code',
        'referred_by_id',
        'kyc_status',
        'trial_started_at',
        'free_news_cards_remaining',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'phone_otp',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'phone_otp_expires_at' => 'datetime',
            'password' => 'hashed',
            'is_verified' => 'boolean',
            'social_links' => 'array',
            'wallet_balance' => 'decimal:2',
            'trial_started_at' => 'datetime',
            'free_news_cards_remaining' => 'integer',
        ];
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    public function isAdmin(): bool
    {
        return in_array($this->role, ['admin', 'super_admin']);
    }

    public function isCreator(): bool
    {
        return in_array($this->role, ['creator', 'admin', 'super_admin']);
    }

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class, 'creator_id');
    }

    public function generatedPhotos(): HasMany
    {
        return $this->hasMany(GeneratedPhoto::class);
    }

    public function savedCampaigns(): HasMany
    {
        return $this->hasMany(SavedCampaign::class);
    }

    public function bookmarkedCampaigns(): BelongsToMany
    {
        return $this->belongsToMany(Campaign::class, 'saved_campaigns', 'user_id', 'campaign_id')->withTimestamps();
    }

    public function galleryPosts(): HasMany
    {
        return $this->hasMany(GalleryPost::class);
    }

    public function referrer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'referred_by_id');
    }

    public function referrals(): HasMany
    {
        return $this->hasMany(User::class, 'referred_by_id');
    }

    public function walletTransactions(): HasMany
    {
        return $this->hasMany(WalletTransaction::class)->latest();
    }

    public function kycVerifications(): HasMany
    {
        return $this->hasMany(KycVerification::class)->latest();
    }

    public function userNotifications(): HasMany
    {
        return $this->hasMany(UserNotification::class)->latest();
    }

    public function supportMessages(): HasMany
    {
        return $this->hasMany(SupportMessage::class)->orderBy('id');
    }

    public function loginHistories(): HasMany
    {
        return $this->hasMany(LoginHistory::class)->latest('logged_in_at');
    }

    public function purchasedItems(): HasMany
    {
        return $this->hasMany(PurchasedItem::class)->latest();
    }

    public function ensureReferralCode(): string
    {
        if (! empty($this->referral_code)) {
            return $this->referral_code;
        }

        $prefix = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $this->name) ?: 'FF');
        $code = substr($prefix, 0, 4).strtoupper(Str::random(4));
        while (self::where('referral_code', $code)->exists()) {
            $code = substr($prefix, 0, 4).strtoupper(Str::random(4));
        }

        $this->referral_code = $code;
        $this->save();

        return $code;
    }
}
