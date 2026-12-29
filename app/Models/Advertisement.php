<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class Advertisement extends Model
{
    use HasFactory;

    public const SLOT_POPUP_MODAL = 'popup_modal';

    public const SLOT_HEADER_TOP = 'header_top';

    public const SLOT_HOME_BETWEEN = 'home_between_sections';

    public const SLOT_EXPLORE_IN_FEED = 'explore_in_feed';

    public const SLOT_CAMPAIGN_SIDEBAR = 'campaign_single_sidebar';

    public const SLOT_DOWNLOAD_MODAL = 'download_success_modal';

    public const SLOT_FOOTER_STICKY = 'footer_sticky';

    public const SLOT_NEWS_CARD = 'news_card_panel';

    public const SLOT_DAILY_CARD = 'daily_card_page';

    public const SLOT_RESOURCES = 'resources_hub';

    public const SLOT_TOOLS = 'utility_tools_page';

    public const SLOT_CHECKER_VOICE = 'checker_voice_page';

    public const VARIANTS = [
        // Popups / Interstitials
        'popup_square' => [
            'label' => 'পপআপ স্কয়ার (Square Popup)',
            'width' => 600,
            'height' => 600,
            'aspect' => '1/1',
            'desc' => '600x600 px — অফার, ডিসকাউন্ট ও ঘোষণা প্রদর্শনের পপআপ',
        ],
        'popup_portrait' => [
            'label' => 'পপআপ পোর্ট্রেট (Portrait Modal)',
            'width' => 500,
            'height' => 700,
            'aspect' => '5/7',
            'desc' => '500x700 px — লম্বা অফার ও পোস্টার স্টাইল পপআপ',
        ],
        'popup_landscape' => [
            'label' => 'পপআপ ল্যান্ডস্কেপ (Landscape Modal)',
            'width' => 800,
            'height' => 500,
            'aspect' => '8/5',
            'desc' => '800x500 px — ওয়াইডস্ক্রিন মোডাল অফার',
        ],

        // Mega & Billboard
        'billboard_panoramic' => [
            'label' => 'মেগা প্যানোরামিক ব্যানার (Panoramic Hero Banner)',
            'width' => 1200,
            'height' => 300,
            'aspect' => '4/1',
            'desc' => '1200x300 px — হোম ও এক্সপ্লোর পেজের সেকশনের মাঝে বড় ব্যানার',
        ],
        'billboard_mega' => [
            'label' => 'বিলবোর্ড ব্যানার (Large Billboard)',
            'width' => 970,
            'height' => 250,
            'aspect' => '97/25',
            'desc' => '970x250 px — আইএবি স্ট্যান্ডার্ড মেগা ব্যানার (যেমন দারাজ ১১.১১)',
        ],

        // Leaderboards
        'leaderboard_super' => [
            'label' => 'সুপার লিডারবোর্ড (Super Leaderboard)',
            'width' => 970,
            'height' => 90,
            'aspect' => '97/9',
            'desc' => '970x90 px — হেডার বা পেজ টপ ওয়াইড ব্যানার',
        ],
        'leaderboard_standard' => [
            'label' => 'স্ট্যান্ডার্ড লিডারবোর্ড (Standard Leaderboard)',
            'width' => 728,
            'height' => 90,
            'aspect' => '728/90',
            'desc' => '728x90 px — ক্লাসিক ডেক্সটপ হেডার ব্যানার',
        ],

        // In-feed & Cards
        'rect_large' => [
            'label' => 'লার্জ রেক্ট্যাঙ্গেল (Large Rectangle)',
            'width' => 336,
            'height' => 280,
            'aspect' => '336/280',
            'desc' => '336x280 px — ক্যাম্পেইন গ্রিড ও ফিডের মাঝে ম্যাচিং কার্ড',
        ],
        'rect_medium' => [
            'label' => 'মিডিয়াম রেক্ট্যাঙ্গেল (Medium Rectangle MPU)',
            'width' => 300,
            'height' => 250,
            'aspect' => '300/250',
            'desc' => '300x250 px — সাইডবার ও ফিড অ্যাড',
        ],
        'square_small' => [
            'label' => 'স্কয়ার কার্ড (Square Card)',
            'width' => 250,
            'height' => 250,
            'aspect' => '1/1',
            'desc' => '250x250 px — ছোট গ্রিড কার্ড অ্যাড',
        ],

        // Skyscraper / Sidebar
        'half_page' => [
            'label' => 'হাফ পেজ ব্যানার (Half Page Skyscraper)',
            'width' => 300,
            'height' => 600,
            'aspect' => '1/2',
            'desc' => '300x600 px — ক্যাম্পেইন সিঙ্গেল পেজের সাইডবার ব্যানার',
        ],
        'skyscraper_wide' => [
            'label' => 'ওয়াইড স্কাইস্ক্র্যাপার (Wide Skyscraper)',
            'width' => 160,
            'height' => 600,
            'aspect' => '16/60',
            'desc' => '160x600 px — দীর্ঘ সাইডবার ব্যানার',
        ],

        // Mobile
        'mobile_large_banner' => [
            'label' => 'মোবাইল লার্জ ব্যানার (Mobile Large Banner)',
            'width' => 320,
            'height' => 100,
            'aspect' => '32/10',
            'desc' => '320x100 px — মোবাইলের হেডারে বা নিচে স্পষ্ট ব্যানার',
        ],
        'mobile_leaderboard' => [
            'label' => 'মোবাইল ব্যানার (Mobile Standard Banner)',
            'width' => 320,
            'height' => 50,
            'aspect' => '32/5',
            'desc' => '320x50 px — কমপ্যাক্ট মোবাইল ব্যানার',
        ],

        // Sticky & Action modals
        'sticky_bottom_bar' => [
            'label' => 'স্টিকি ফুটার বার (Sticky Bottom Bar)',
            'width' => 1200,
            'height' => 80,
            'aspect' => 'fluid',
            'desc' => 'স্ক্রিনের নিচে ফিক্সড স্টিকি ফ্লটিং বার',
        ],
        'download_dialog_banner' => [
            'label' => 'ডাউনলোড মডাল স্পন্সর (Download Modal Sponsor)',
            'width' => 600,
            'height' => 160,
            'aspect' => '60/16',
            'desc' => '600x160 px — ছবি ডাউনলোডের পর সাকসেস পপআপে স্পন্সর বিজ্ঞাপন',
        ],

        // Custom
        'custom' => [
            'label' => 'কাস্টম সাইজ (Custom Dimensions)',
            'width' => null,
            'height' => null,
            'aspect' => 'auto',
            'desc' => 'কাস্টম বা যেকোনো সাইজের বিজ্ঞাপন বা স্ক্রিপ্ট',
        ],
    ];

    protected $fillable = [
        'title',
        'slot',
        'size_variant',
        'custom_width',
        'custom_height',
        'type',
        'image_url',
        'image_fit',
        'target_url',
        'open_in_new_tab',
        'code_snippet',
        'device_target',
        'audience_target',
        'hide_for_pro',
        'can_skip',
        'skip_timer_seconds',
        'popup_delay_seconds',
        'popup_frequency',
        'is_active',
        'start_date',
        'end_date',
        'impressions_count',
        'clicks_count',
        'order',
    ];

    protected $casts = [
        'open_in_new_tab' => 'boolean',
        'is_active' => 'boolean',
        'hide_for_pro' => 'boolean',
        'can_skip' => 'boolean',
        'skip_timer_seconds' => 'integer',
        'custom_width' => 'integer',
        'custom_height' => 'integer',
        'popup_delay_seconds' => 'integer',
        'impressions_count' => 'integer',
        'clicks_count' => 'integer',
        'order' => 'integer',
        'start_date' => 'datetime',
        'end_date' => 'datetime',
    ];

    /**
     * Scope for active ads within date range
     */
    public function scopeActive(Builder $query): Builder
    {
        $now = now();

        return $query->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('start_date')
                    ->orWhere('start_date', '')
                    ->orWhere('start_date', '<=', $now->copy()->endOfDay());
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('end_date')
                    ->orWhere('end_date', '')
                    ->orWhere('end_date', '>=', $now->copy()->startOfDay());
            })
            ->orderBy('order', 'asc')
            ->orderBy('id', 'desc');
    }

    /**
     * Scope for specific slot
     */
    public function scopeForSlot(Builder $query, string $slot): Builder
    {
        return $query->where('slot', $slot);
    }

    /**
     * Invalidate all cached advertisement buckets across every audience key.
     */
    public static function clearCache(): void
    {
        Cache::forget('active_ads_by_slot');
        foreach (['guest', 'user', 'pro', 'admin'] as $audienceKey) {
            Cache::forget("inertia:ads:{$audienceKey}");
        }
    }

    /**
     * Scope for audience targeting (guests, logged-in users, PRO subscribers, creators/admins)
     */
    public function scopeForAudience(Builder $query, $user = null): Builder
    {
        if ($user === null) {
            return $query->whereIn('audience_target', ['all', 'guests_only']);
        }

        $isAdmin = method_exists($user, 'isAdmin') && $user->isAdmin();
        $isPro = ! $isAdmin && method_exists($user, 'hasActiveProSubscription') && $user->hasActiveProSubscription();

        if ($isPro) {
            try {
                if ((bool) PlatformSetting::get('ad_free_for_pro', true)) {
                    return $query->whereRaw('1 = 0');
                }
            } catch (\Throwable) {
                // fallback safely
            }

            if (Schema::hasColumn('advertisements', 'hide_for_pro')) {
                $query->where(function (Builder $q): void {
                    $q->where('hide_for_pro', false)->orWhereNull('hide_for_pro');
                });
            }
        }

        $roles = ['all', 'users_only'];
        if (isset($user->role) && in_array($user->role, ['creator', 'admin', 'super_admin'], true)) {
            $roles[] = 'creators_only';
        }

        return $query->whereIn('audience_target', $roles);
    }

    /**
     * Auto-create advertisements table if missing in MySQL/Shared Hosting
     */
    public static function ensureTableExists(): void
    {
        try {
            if (! Schema::hasTable('advertisements')) {
                Schema::create('advertisements', function (Blueprint $table) {
                    $table->id();
                    $table->string('title');
                    $table->string('slot');
                    $table->string('size_variant')->default('leaderboard_standard');
                    $table->integer('custom_width')->nullable();
                    $table->integer('custom_height')->nullable();
                    $table->string('type')->default('image');
                    $table->string('image_url')->nullable();
                    $table->string('image_fit')->default('contain');
                    $table->string('target_url')->nullable();
                    $table->boolean('open_in_new_tab')->default(true);
                    $table->text('code_snippet')->nullable();
                    $table->string('device_target')->default('all');
                    $table->string('audience_target')->default('all');
                    $table->boolean('can_skip')->default(true);
                    $table->integer('skip_timer_seconds')->default(5);
                    $table->integer('popup_delay_seconds')->default(3);
                    $table->string('popup_frequency')->default('once_per_session');
                    $table->boolean('is_active')->default(true);
                    $table->dateTime('start_date')->nullable();
                    $table->dateTime('end_date')->nullable();
                    $table->unsignedBigInteger('impressions_count')->default(0);
                    $table->unsignedBigInteger('clicks_count')->default(0);
                    $table->integer('order')->default(0);
                    $table->timestamps();

                    $table->index(['slot', 'is_active']);
                    $table->index(['device_target', 'is_active']);
                    $table->index(['audience_target', 'is_active']);
                });
            } else {
                // Ensure new audience and skip timer columns exist if table already exists
                Schema::table('advertisements', function (Blueprint $table) {
                    if (! Schema::hasColumn('advertisements', 'audience_target')) {
                        $table->string('audience_target')->default('all');
                    }
                    if (! Schema::hasColumn('advertisements', 'can_skip')) {
                        $table->boolean('can_skip')->default(true);
                    }
                    if (! Schema::hasColumn('advertisements', 'skip_timer_seconds')) {
                        $table->integer('skip_timer_seconds')->default(5);
                    }
                    if (! Schema::hasColumn('advertisements', 'image_fit')) {
                        $table->string('image_fit')->default('contain');
                    }
                    if (! Schema::hasColumn('advertisements', 'custom_width')) {
                        $table->integer('custom_width')->nullable();
                    }
                    if (! Schema::hasColumn('advertisements', 'custom_height')) {
                        $table->integer('custom_height')->nullable();
                    }
                });
            }
        } catch (\Throwable $e) {
            // Gracefully ignore
        }
    }

    /**
     * Increment impressions count safely
     */
    public function recordImpression(): void
    {
        $this->increment('impressions_count');
    }

    /**
     * Increment clicks count safely
     */
    public function recordClick(): void
    {
        $this->increment('clicks_count');
    }
}
