<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class PlatformSetting extends Model
{
    use HasFactory;

    private const CACHE_KEY = 'platform_settings_all_map';

    /** @var array<string, mixed>|null */
    private static ?array $memoryCache = null;

    /** @var list<string> */
    public const SENSITIVE_KEYS = [
        'gemini_api_key',
        'openai_api_key',
        'groq_api_key',
        'openrouter_api_key',
        'deepseek_api_key',
        'claude_api_key',
        'ai_custom_api_key',
        'ai_tts_api_key',
        'bulksms_api_key',
        'bulksms_sender_id',
        'openweather_api_key',
        'sslcommerz_store_id',
        'sslcommerz_store_password',
        'bkash_username',
        'bkash_password',
        'bkash_app_key',
        'bkash_app_secret',
        'mail_password',
        'google_client_secret',
        'facebook_app_secret',
        'custom_header_scripts',
        'custom_footer_scripts',
        'meta_app_secret',
        'cron_secret_token',
    ];

    protected $fillable = [
        'key',
        'value',
        'type',
    ];

    public static function defaults(): array
    {
        return [
            // Branding & General
            'site_name' => 'ATRBD',
            'site_tagline' => 'Create. Customize. Celebrate.',
            'site_logo' => '',
            'site_favicon' => '/favicon.ico',
            'primary_color' => '#0a6b0a',
            'secondary_color' => '#047857',
            'ui_font_family' => 'Bornomala',
            'ui_font_scale' => 100,
            'ui_text_color' => '#0f172a',
            'footer_text' => 'ATRBD (atrbd.com). All rights reserved. Photo Frame & News Card Platform.',

            // Contact & Social
            'contact_email' => 'info@atrbd.com',
            'contact_phone' => '+880 1777-028791',
            'contact_address' => 'শিলন্দা, শিয়ালকোল, সিরাজগঞ্জ (Shilonda, Shialkol, Sirajganj, Bangladesh)',
            'social_facebook' => 'https://facebook.com',
            'social_twitter' => 'https://x.com',
            'social_instagram' => 'https://instagram.com',
            'social_youtube' => 'https://youtube.com',
            'social_whatsapp' => '',

            // Hero & Homepage Content
            'hero_badge' => '✨ The #1 Campaign Frame Platform',
            'hero_title' => 'Create Stunning Campaign Frames in Seconds',
            'hero_subtitle' => 'Support campaigns, celebrate occasions, and personalize custom photo frames effortlessly.',
            'hero_cta_text' => 'Explore Frames',
            'hero_secondary_cta_text' => 'Create Campaign',
            'announcement_text' => '',
            'announcement_enabled' => false,
            'hero_slider_enabled' => true,
            'hero_slider_autoplay' => true,
            'hero_slider_interval' => 5,
            'home_primary_section' => 'latest',
            'home_latest_limit' => 8,
            'home_trending_limit' => 8,
            'home_featured_limit' => 8,
            'home_show_latest' => true,
            'home_show_trending' => true,
            'home_show_featured' => true,
            'home_show_editors_choice' => true,
            'home_show_community_wall' => true,
            'home_community_limit' => 12,
            'require_showcase_approval' => false,
            'home_deduplicate_sections' => true,

            // Feature Flags & Super Admin Mandatory Login Controls
            'allow_guest_downloads' => true,
            'require_login_full_site' => false,
            'require_login_for_tools' => false,
            'require_login_frame_editor' => false,
            'require_login_news_card' => false,
            'require_login_daily_card' => false,
            'require_login_ai_studio' => false,
            'require_login_bg_remover' => false,
            'require_login_resources' => false,
            'require_login_utility_tools' => false,
            'require_login_message' => 'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।',
            'require_campaign_approval' => false,
            'require_resource_approval' => true,
            'allow_creator_frame_uploads' => true,
            'allow_creator_resource_uploads' => true,
            'allow_creator_paid_uploads' => true,
            'default_admin_permissions' => [
                'manage_campaigns' => true,
                'manage_categories' => true,
                'manage_users' => true,
                'manage_kyc_support' => true,
                'manage_ads' => true,
                'manage_hub_content' => true,
                'view_analytics' => true,
                'manage_reports' => true,
                'manage_settings' => false,
            ],
            'google_login_enabled' => true,
            'google_one_tap_enabled' => true,
            'google_client_id' => '',
            'google_client_secret' => '',
            'facebook_login_enabled' => true,
            'facebook_app_id' => '',
            'facebook_app_secret' => '',
            'maintenance_mode' => false,
            'enable_dark_mode' => false,

            // Gamification & Badges
            'badges_enabled' => true,
            'points_system_enabled' => true,
            'level_system_enabled' => true,
            'achievement_tracking_enabled' => true,
            'default_badge_points' => 10,
            'max_level' => 10,
            'badge_categories' => ['Beginner', 'Intermediate', 'Expert', 'Master'],

            // Twibbonize & Advanced Campaign Engine
            'enable_campaign_captions' => true,
            'default_campaign_hashtags' => '#ATRBD #PhotoFrame #NewsCard',
            'enable_qr_code_sharing' => true,
            'enable_watermark' => false,
            'watermark_text' => 'ATRBD',
            'watermark_position' => 'bottom_right',
            'enable_external_action_links' => true,
            'allow_multi_frame_campaigns' => true,
            'max_frames_per_campaign' => 5,

            // AI Assistant & Chatbot Studio Controls
            'meta_title' => 'ATRBD - Photo Frame, Twibbon & News Card Platform',
            'meta_description' => 'ATRBD (atrbd.com) - Create, customize, and share Bangladeshi photo frames, twibbons, and news photo cards effortlessly.',
            'meta_keywords' => 'atrbd, photo frame, news card, twibbon bangladesh, campaign frame, photo editor, atrbd.com',
            'og_default_image' => '',
            'twitter_handle' => '@atrbd',
            'google_site_verification' => '',
            'facebook_domain_verification' => 'gk7meroc71wme4horkvig4upw3zuak',
            'google_analytics_id' => '',
            'custom_header_scripts' => '',
            'custom_footer_scripts' => '',

            // Page Contents
            'page_about_content' => '',
            'page_privacy_content' => '',
            'page_terms_content' => '',

            // Platform Feature Controls
            'premium_portfolio_enabled' => true,
            'require_kyc_for_portfolio' => true,
            'portfolio_bio_enabled' => false,
            'portfolio_bio_placeholder' => 'আমার সম্পর্কে কিছু লিখুন...',
            'batch_processing_enabled' => true,
            'batch_queue_size' => 10,
            'community_showcase_enabled' => true,
            'custom_fonts_enabled' => true,
            'element_library_enabled' => true,

            // Module Master Controls
            'news_card_enabled' => true,
            'daily_card_enabled' => true,
            'daily_autopost_enabled' => true,
            'daily_autopost_require_pro' => true,
            'social_automation_enabled' => true,
            'social_automation_require_pro' => true,
            'site_checker_enabled' => true,
            'site_checker_require_login' => false,
            'site_checker_daily_guest_limit' => 10,
            'site_checker_cta_text' => 'ATRBD দিয়ে এই সাইটে অটো-পোস্ট চালু করুন',
            'site_checker_cta_url' => '/social-automation',
            'enable_sms_otp_login' => true,
            'news_card_pro_ratios_enabled' => true,
            'news_card_top10_enabled' => true,
            'news_card_photo_effects_enabled' => true,
            'meta_app_id' => '',
            'meta_app_secret' => '',
            'meta_graph_version' => 'v21.0',
            'cron_secret_token' => '',
            'cron_last_run_at' => '',
            'cron_last_summary' => '',
            'cron_social_enabled' => true,
            'cron_daily_enabled' => true,
            'cron_news_pilot_enabled' => true,
            'social_reels_ai_voice_enabled' => true,
            'social_queue_async_enabled' => false,
            'pack_pricing' => [
                'voice_10' => 50,
                'voice_20' => 95,
                'voice_50' => 225,
                'voice_unit_default' => 4,
                'voice_unit_200' => 3.5,
                'voice_unit_500' => 3,
                'reel_10' => 49,
                'reel_30' => 129,
                'reel_100' => 349,
                'reel_unit_default' => 3.5,
                'ai_50' => 29,
                'ai_200' => 99,
                'ai_500' => 199,
                'ai_unit_default' => 0.45,
            ],
            'utility_tools_enabled' => true,
            'design_resources_enabled' => true,
            'polls_enabled' => true,
            'tutorials_enabled' => true,

            // Monetization, Referral, Coupons & Watermark Controls
            'payment_sandbox_mode' => false,
            'enable_referral_program' => true,
            'referral_commission_percent' => 20,
            'enable_coupons' => true,
            'enable_free_watermark' => true,
            'free_watermark_text' => 'atrbd.com',
            'enable_pwa_install_prompt' => true,
            'pwa_app_name' => 'ATRBD - ফটো ফ্রেম ও নিউজ কার্ড স্টুডিও',
            'pwa_short_name' => 'ATRBD',
            'pwa_description' => 'বাংলাদেশের সেরা ফটো ফ্রেম, টুইবন, নিউজ কার্ড ও AI ডিজাইন স্টুডিও — atrbd.com',
            'pwa_banner_title' => 'ATRBD অ্যাপ ইনস্টল করুন',
            'pwa_banner_subtitle' => '১ ট্যাপে হোম স্ক্রিনে রাখুন, অ্যাপের মতো দ্রুত ওপেন হবে',
            'pwa_background_color' => '#f0fdf4',
            'pwa_custom_icon' => '',
            'min_withdrawal_amount' => 500,
            'withdrawal_fee_percent' => 0,
            'creator_commission_tiers' => [
                ['level' => 1, 'name' => 'Starter', 'name_bn' => 'স্টার্টার (লেভেল ১)', 'min_sales' => 0, 'creator_percent' => 70, 'platform_percent' => 30],
                ['level' => 2, 'name' => 'Rising', 'name_bn' => 'রাইজিং (লেভেল ২)', 'min_sales' => 10, 'creator_percent' => 75, 'platform_percent' => 25],
                ['level' => 3, 'name' => 'Pro', 'name_bn' => 'প্রো (লেভেল ৩)', 'min_sales' => 50, 'creator_percent' => 80, 'platform_percent' => 20],
                ['level' => 4, 'name' => 'Master', 'name_bn' => 'মাস্টার (লেভেল ৪)', 'min_sales' => 200, 'creator_percent' => 85, 'platform_percent' => 15],
            ],
            'trial_days_default' => 5,
            'trial_days_referred' => 7,
            'openweather_api_key' => '',
            'sslcommerz_store_id' => '',
            'sslcommerz_store_password' => '',
            'bkash_enabled' => true,
            'nagad_enabled' => false,
            'rocket_enabled' => false,
            'sslcommerz_enabled' => false,
            'wallet_payment_enabled' => true,
            'bkash_sandbox_mode' => false,
            'bkash_username' => '',
            'bkash_password' => '',
            'bkash_app_key' => '',
            'bkash_app_secret' => '',
            'bkash_last_test_status' => 'untested',
            'bkash_last_test_message' => '',
            'bkash_last_test_at' => '',

            // AI Assistant & Chatbot Studio Controls
            'ai_assistant_enabled' => true,
            'ai_chat_widget_enabled' => true,
            'ai_studio_page_enabled' => true,
            'ai_bot_name' => 'ATRBD AI',
            'ai_bot_name_bn' => 'এটিআর বিডি এআই',
            'ai_welcome_message_bn' => 'স্বাগতম! আপনি কী ধরণের ফ্রেম তৈরি বা খুঁজতে চান? আমাকে জানান (যেমন: বিজয় দিবস, জন্মদিন, মাহফিল বা রাজনৈতিক পোস্টার)।',
            'ai_welcome_message_en' => 'Welcome! What kind of campaign frame are you looking for or creating? Tell me (e.g. Victory Day, Birthday, Notice Poster)!',
            'ai_suggestions' => "বিজয় দিবসের ফ্রেম\nজন্মদিনের শুভেচ্ছা ফ্রেম\nমাহফিল নোটিশ পোস্টার\nসাধারণ ফ্রেম",
            'ai_provider' => 'gemini',
            'ai_fallback_provider' => 'none',
            'ai_task_routing' => [
                'chat' => 'default',
                'copy' => 'default',
                'news' => 'default',
            ],
            'ai_response_cache_enabled' => true,
            'ai_log_retention_days' => 60,
            'ai_image_generation_enabled' => false,
            'ai_tts_provider' => 'auto',
            'ai_tts_api_key' => '',
            'ai_tts_model' => 'tts-1',
            'ai_tts_voice' => 'nova',
            'ai_tts_custom_url' => '',
            'gemini_api_key' => '',
            'gemini_model' => 'gemini-2.5-flash-lite',
            'openai_api_key' => '',
            'openai_model' => 'gpt-4o-mini',
            'groq_api_key' => '',
            'groq_model' => 'llama-3.3-70b-versatile',
            'openrouter_api_key' => '',
            'openrouter_model' => 'meta-llama/llama-3.3-70b-instruct:free',
            'deepseek_api_key' => '',
            'deepseek_model' => 'deepseek-chat',
            'claude_api_key' => '',
            'claude_model' => 'claude-3-5-haiku-latest',
            'ai_custom_base_url' => '',
            'ai_custom_api_key' => '',
            'ai_custom_model' => '',
            'ai_temperature' => '0.7',
            'ai_max_tokens' => 512,
            'ai_caption_generator_enabled' => true,
            'ai_news_headline_enabled' => true,
            'ai_daily_limit_free' => 30,
            'ai_daily_limit_pro' => 200,
            'ai_system_prompt' => 'তুমি ATRBD (atrbd.com)-এর অফিসিয়াল স্মার্ট বাংলা ও ইংরেজি AI সহকারী। ভদ্র, সংক্ষিপ্ত ও কার্যকর উত্তর দাও এবং ইউজারদের ফ্রেম, নিউজ কার্ড, পোস্টার ও ডিজাইন রিসোর্স খুঁজে পেতে সাহায্য করো।',
            'ai_knowledge_base' => "প্ল্যাটফর্ম: ATRBD (atrbd.com)\nসুবিধা: ফটো ফ্রেম, ডেইলি নিউজ ফটো কার্ড, অটো পোস্ট প্রো, AI ব্যাকগ্রাউন্ড রিমুভার, ডিজাইন রিসোর্স (PSD/AI/PNG/ZIP) এবং ক্রিয়েটর ইনকাম।\nপেমেন্ট: bKash এবং ATRBD ওয়ালেট।\nসাপোর্ট ইমেইল: info@atrbd.com\nক্রিয়েটর ইনকাম: KYC ভেরিফিকেশন সম্পন্ন করে ক্রিয়েটর স্টুডিও (/creator/studio) থেকে ডিজাইন বিক্রি করে টাকা আয় ও উত্তোলন করা যায়।",
            'ai_last_test_status' => 'untested',
            'ai_last_test_message' => '',
            'ai_last_test_at' => '',
            'ai_auto_center_enabled' => true,
            'enable_ai_bg_removal' => true,
            'enable_sms_verification' => true,
            'bulksms_api_key' => '',
            'bulksms_sender_id' => '',
            'bulksms_api_url' => 'https://bulksmsbd.net/api/smsapi',

            // Super Admin Mailer & SMTP Notice Settings
            'mail_mailer' => 'smtp',
            'mail_host' => 'mail.atrbd.com',
            'mail_port' => 465,
            'mail_scheme' => 'smtps',
            'mail_username' => 'info@atrbd.com',
            'mail_password' => '',
            'mail_from_address' => 'info@atrbd.com',
            'mail_from_name' => 'ATRBD',

            // Automated Email Verification & Event Notifications
            'enable_email_verification' => true,
            'auto_email_welcome' => true,
            'auto_email_payments' => true,
            'auto_email_kyc' => true,
            'auto_email_withdrawals' => true,
            'auto_email_creator_updates' => true,
            'auto_email_admin_alerts' => true,
        ];
    }

    public static function clearCache(): void
    {
        static::$memoryCache = null;
        try {
            Cache::forget(self::CACHE_KEY);
            AiUsageService::clearRagCache();
        } catch (\Throwable $e) {
            // Ignore cache driver errors
        }
    }

    /**
     * Load raw saved settings from database (cached outside unit tests).
     *
     * @return array<string, mixed>
     */
    private static function savedKeyMap(): array
    {
        $useCache = ! app()->runningUnitTests();

        if ($useCache && static::$memoryCache !== null) {
            return static::$memoryCache;
        }

        $loader = function (): array {
            if (! Schema::hasTable('platform_settings')) {
                return [];
            }

            $map = [];
            $saved = static::all();
            foreach ($saved as $item) {
                $map[$item->key] = match ($item->type) {
                    'boolean' => filter_var($item->value, FILTER_VALIDATE_BOOLEAN),
                    'integer' => (int) $item->value,
                    'json' => json_decode($item->value, true),
                    default => $item->value,
                };
            }

            return $map;
        };

        try {
            $loaded = $useCache ? Cache::remember(self::CACHE_KEY, 300, $loader) : $loader();
            if ($useCache) {
                static::$memoryCache = $loaded;
            }

            return $loaded;
        } catch (\Throwable $e) {
            return [];
        }
    }

    public static function get(string $key, $default = null)
    {
        $saved = static::savedKeyMap();

        if (array_key_exists($key, $saved)) {
            return $saved[$key];
        }

        return $default ?? (static::defaults()[$key] ?? null);
    }

    public static function set(string $key, $value, ?string $type = null)
    {
        try {
            if (! Schema::hasTable('platform_settings')) {
                return null;
            }

            if ($type === null) {
                $type = is_bool($value) ? 'boolean' : (is_int($value) ? 'integer' : (is_array($value) ? 'json' : 'string'));
            }

            $storedValue = match ($type) {
                'boolean' => $value ? '1' : '0',
                'json' => json_encode($value),
                default => (string) $value,
            };

            $record = static::updateOrCreate(
                ['key' => $key],
                ['value' => $storedValue, 'type' => $type]
            );

            static::clearCache();

            return $record;
        } catch (\Throwable $e) {
            return null;
        }
    }

    public static function allKeyMap(): array
    {
        return array_merge(static::defaults(), static::savedKeyMap());
    }

    /**
     * Return platform settings safe to expose to unauthenticated frontend clients.
     *
     * @return array<string, mixed>
     */
    public static function publicKeyMap(): array
    {
        $settings = static::allKeyMap();

        foreach (array_keys($settings) as $key) {
            if (
                in_array($key, self::SENSITIVE_KEYS, true) ||
                preg_match('/(api_key|secret|password|token)/i', (string) $key)
            ) {
                unset($settings[$key]);
            }
        }

        if (trim((string) ($settings['google_client_id'] ?? '')) === '') {
            $settings['google_client_id'] = trim((string) config('services.google.client_id', ''));
        }

        if (trim((string) ($settings['facebook_app_id'] ?? '')) === '') {
            $settings['facebook_app_id'] = trim((string) ($settings['meta_app_id'] ?? ''))
                ?: trim((string) config('services.facebook.client_id', ''));
        }

        return $settings;
    }
}
