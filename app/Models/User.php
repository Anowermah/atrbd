<?php

namespace App\Models;

use App\Services\AdminMailService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class User extends Authenticatable implements MustVerifyEmail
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
        'two_factor_enabled',
        'two_factor_code_hash',
        'two_factor_expires_at',
        'two_factor_recovery_codes',
        'google_id',
        'facebook_id',
        'avatar_url',
        'bio',
        'district',
        'address',
        'designation',
        'organization',
        'gender',
        'date_of_birth',
        'role',
        'status',
        'is_verified',
        'social_links',
        'notification_preferences',
        'profile_completed_at',
        'profile_reward_claimed_at',
        'permissions',
        'wallet_balance',
        'referral_code',
        'referred_by_id',
        'kyc_status',
        'trial_started_at',
        'free_news_cards_remaining',
        'ai_bonus_credits',
        'bonus_voices',
        'bonus_reels',
        'xp_points',
        'user_level',
        'last_daily_xp_at',
        'login_streak',
        'longest_streak',
        'profile_reminder_sent_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'phone_otp',
        'two_factor_code_hash',
        'two_factor_recovery_codes',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'phone_otp_expires_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_enabled' => 'boolean',
            'two_factor_expires_at' => 'datetime',
            'two_factor_recovery_codes' => 'array',
            'is_verified' => 'boolean',
            'social_links' => 'array',
            'notification_preferences' => 'array',
            'date_of_birth' => 'date:Y-m-d',
            'profile_completed_at' => 'datetime',
            'profile_reward_claimed_at' => 'datetime',
            'permissions' => 'array',
            'wallet_balance' => 'decimal:2',
            'trial_started_at' => 'datetime',
            'free_news_cards_remaining' => 'integer',
            'ai_bonus_credits' => 'integer',
            'bonus_voices' => 'integer',
            'bonus_reels' => 'integer',
            'xp_points' => 'integer',
            'user_level' => 'integer',
            'last_daily_xp_at' => 'date:Y-m-d',
            'login_streak' => 'integer',
            'longest_streak' => 'integer',
            'profile_reminder_sent_at' => 'datetime',
        ];
    }

    public const ADMIN_PERMISSIONS = [
        'manage_campaigns' => 'ফ্রেম ও ক্যাম্পেইন মডারেশন',
        'manage_categories' => 'ক্যাটাগরি ও ক্যাম্পেইন টাইপ',
        'manage_users' => 'ইউজার ও রোল ম্যানেজমেন্ট',
        'manage_kyc_support' => 'KYC ভেরিফিকেশন ও সাপোর্ট',
        'manage_ads' => 'বিজ্ঞাপন ম্যানেজার (Ads)',
        'manage_hub_content' => 'টিউটোরিয়াল, টেমপ্লেট, প্ল্যান ও রিসোর্স অ্যাপ্রুভাল',
        'view_analytics' => 'ভিজিটর ও অ্যানালিটিক্স রিপোর্ট',
        'manage_reports' => 'রিপোর্ট মডারেশন',
        'manage_settings' => 'সাধারণ সাইট সেটিংস ও স্লাইডার',
    ];

    public const CREATOR_PERMISSIONS = [
        'upload_frames' => 'ফটো ফ্রেম / ক্যাম্পেইন আপলোড',
        'upload_resources' => 'ডিজাইন রিসোর্স আপলোড (PSD/AI/SVG/ZIP)',
        'sell_paid_designs' => 'পেইড (PRO) দাম নির্ধারণ ও বিক্রি',
        'auto_publish' => 'অ্যাডমিন অ্যাপ্রুভাল ছাড়াই সরাসরি পাবলিশ',
    ];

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

    public function activeSubscription(): ?UserSubscription
    {
        if (! Schema::hasTable('user_subscriptions')) {
            return null;
        }

        return UserSubscription::query()
            ->with('plan')
            ->where('user_id', $this->id)
            ->where('status', 'active')
            ->where(function ($q): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
            })
            ->latest()
            ->first();
    }

    public function hasActiveProSubscription(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        return $this->activeSubscription() !== null;
    }

    public function hasAdminPermission(string $permission): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }
        if ($this->role !== 'admin') {
            return false;
        }

        $userPerms = is_array($this->permissions) ? $this->permissions : [];
        if (array_key_exists($permission, $userPerms)) {
            return (bool) $userPerms[$permission];
        }

        $defaults = PlatformSetting::get('default_admin_permissions');
        if (is_array($defaults) && array_key_exists($permission, $defaults)) {
            return (bool) $defaults[$permission];
        }

        return true;
    }

    public function hasCreatorPermission(string $permission): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        $userPerms = is_array($this->permissions) ? $this->permissions : [];
        if (array_key_exists($permission, $userPerms)) {
            return (bool) $userPerms[$permission];
        }

        return match ($permission) {
            'upload_frames' => (bool) PlatformSetting::get('allow_creator_frame_uploads', true),
            'upload_resources' => (bool) PlatformSetting::get('allow_creator_resource_uploads', true),
            'sell_paid_designs' => (bool) PlatformSetting::get('allow_creator_paid_uploads', true),
            'auto_publish' => false,
            default => false,
        };
    }

    /**
     * @return array{admin: array<string, bool>, creator: array<string, bool>}
     */
    public function effectivePermissions(): array
    {
        $admin = [];
        foreach (array_keys(self::ADMIN_PERMISSIONS) as $key) {
            $admin[$key] = $this->hasAdminPermission($key);
        }

        $creator = [];
        foreach (array_keys(self::CREATOR_PERMISSIONS) as $key) {
            $creator[$key] = $this->hasCreatorPermission($key);
        }

        return [
            'admin' => $admin,
            'creator' => $creator,
        ];
    }

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class, 'creator_id');
    }

    public function followers(): HasMany
    {
        return $this->hasMany(CreatorFollow::class, 'creator_id');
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

    public function badges(): BelongsToMany
    {
        return $this->belongsToMany(GamificationBadge::class, 'user_badges', 'user_id', 'badge_id')
            ->withPivot('awarded_at')
            ->withTimestamps();
    }

    public function xpTransactions(): HasMany
    {
        return $this->hasMany(XpTransaction::class)->latest('created_at');
    }

    public function sendEmailVerificationNotification(): void
    {
        app(AdminMailService::class)->sendEmailVerification($this);
    }

    public function sendPasswordResetNotification($token): void
    {
        app(AdminMailService::class)->sendPasswordReset($this, (string) $token);
    }

    public function publicProfilePath(): string
    {
        $clean = ltrim(trim((string) ($this->username ?? '')), '@');
        if ($clean !== '' && preg_match('/^[A-Za-z0-9._-]+$/', $clean)) {
            return '/@'.$clean;
        }

        return '/u/'.$this->id;
    }

    public function ensureUsername(): string
    {
        $existing = ltrim(trim((string) ($this->username ?? '')), '@');
        if ($existing !== '') {
            return $existing;
        }

        $emailPrefix = strstr((string) ($this->email ?? ''), '@', true) ?: '';
        $base = Str::slug((string) ($this->name ?? ''), '_');
        if ($base === '') {
            $base = Str::slug($emailPrefix, '_');
        }
        $base = strtolower(preg_replace('/[^a-zA-Z0-9._-]/', '', $base) ?: 'member');
        $base = substr($base, 0, 32);

        $candidate = $base;
        $counter = 1;
        while (self::where('username', $candidate)->where('id', '!=', $this->id)->exists()) {
            $candidate = $base.'_'.$counter++;
        }

        $this->username = $candidate;
        $this->save();

        return $candidate;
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
