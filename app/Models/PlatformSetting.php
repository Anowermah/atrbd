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
        'linkedin_client_secret',
        'cron_secret_token',
        'ai_system_prompt',
        'ai_knowledge_base',
        'ai_last_test_message',
        'telegram_bot_token',
        'telegram_webhook_secret',
        'whatsapp_access_token',
        'whatsapp_verify_token',
        'whatsapp_custom_api_token',
        'youtube_client_secret',
        'removebg_api_key',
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
            'hero_slider_mode' => 'hybrid',
            'hero_slider_auto_source' => 'pinned_latest',
            'hero_slider_auto_limit' => 4,
            'hero_slider_auto_include_pro' => true,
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
            'home_layout_template' => 'minimal_mobile',
            'home_sections_config' => self::defaultHomeSections(),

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
            'news_monitor_enabled' => true,
            'news_monitor_cache_minutes' => 5,
            'news_monitor_max_items' => 80,
            'bulk_studio_enabled' => true,
            'bulk_studio_max_rows' => 100,
            'bulk_studio_require_pro' => false,
            'bulk_studio_allow_custom_bg' => true,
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
            'profile_nudge_enabled' => true,
            'profile_100_reward_ai_credits' => 5,
            'profile_100_reward_free_cards' => 3,
            'creator_application_enabled' => true,
            'creator_min_profile_percent' => 80,
            'creator_require_email_verified' => true,
            'creator_require_phone_verified' => false,
            'creator_require_kyc_for_apply' => false,
            'kyc_auto_verify_badge' => true,
            'kyc_auto_promote_creator' => false,
            'admin_require_100_profile' => true,
            'admin_require_verified_email' => true,
            'admin_require_verified_phone' => false,
            'admin_require_kyc' => false,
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
            'linkedin_autopost_enabled' => true,
            'linkedin_client_id' => '',
            'linkedin_client_secret' => '',
            'linkedin_default_org_urn' => '',
            'promo_calendar_enabled' => false,
            'promo_calendar_mode' => 'approval',
            'promo_calendar_time' => '10:00',
            'promo_calendar_language' => 'bn',
            'promo_calendar_plan' => self::defaultPromoWeeklyPlan(),
            'cron_secret_token' => '',
            'cron_last_run_at' => '',
            'cron_last_summary' => '',
            'cron_social_enabled' => true,
            'cron_daily_enabled' => true,
            'cron_news_pilot_enabled' => true,
            'social_reels_ai_voice_enabled' => true,
            'social_queue_async_enabled' => false,

            // Package A: Telegram & WhatsApp 2-Way Photocard Bots + Telegram Channel Auto-Post
            'telegram_bot_enabled' => true,
            'telegram_bot_token' => '',
            'telegram_bot_username' => '',
            'telegram_webhook_secret' => '',
            'telegram_bot_require_pro' => false,
            'telegram_bot_allow_guests' => true,
            'telegram_bot_daily_limit_free' => 15,
            'telegram_bot_daily_limit_pro' => 200,
            'telegram_bot_welcome_message' => "স্বাগতম ATRBD ফটোকার্ড বটে! 🎉\nযেকোনো নিউজ লিংক, ছবি + শিরোনাম, অথবা শুধু লেখা পাঠান—২ সেকেন্ডেই আপনার ব্র্যান্ডেড HD ফটোকার্ড তৈরি হয়ে যাবে।",
            'telegram_autopost_enabled' => true,

            'whatsapp_bot_enabled' => true,
            'whatsapp_bot_provider' => 'meta_cloud', // meta_cloud | custom_gateway
            'whatsapp_phone_number_id' => '',
            'whatsapp_business_account_id' => '',
            'whatsapp_display_number' => '',
            'whatsapp_access_token' => '',
            'whatsapp_verify_token' => '',
            'whatsapp_custom_api_url' => '',
            'whatsapp_custom_api_token' => '',
            'whatsapp_bot_require_pro' => false,
            'whatsapp_bot_allow_guests' => true,
            'whatsapp_bot_daily_limit_free' => 15,
            'whatsapp_bot_daily_limit_pro' => 200,
            'whatsapp_bot_welcome_message' => "স্বাগতম ATRBD WhatsApp ফটোকার্ড বটে! 📰\nযেকোনো নিউজ লিংক বা ছবি+শিরোনাম পাঠালেই ২ সেকেন্ডে HD ফটোকার্ড পেয়ে যাবেন।",

            // Package B: Facebook Auto First-Comment, YouTube Shorts Auto-Upload & Bangla AI Voice Studio
            'fb_auto_first_comment_enabled' => true,
            'fb_default_first_comment_template' => 'বিস্তারিত পড়ুন লিংকে: {link}',
            'youtube_autopost_enabled' => true,
            'youtube_autopost_require_pro' => true,
            'youtube_client_id' => '',
            'youtube_client_secret' => '',
            'youtube_default_privacy' => 'public',

            'ai_voice_studio_enabled' => true,
            'ai_voice_require_login' => false,
            'ai_voice_require_pro' => false,
            'ai_voice_free_engine_enabled' => true,
            'ai_voice_max_chars_free' => 600,
            'ai_voice_max_chars_pro' => 3000,
            'ai_voice_daily_limit_free' => 10,
            'ai_voice_daily_limit_pro' => 100,

            // Polish & Production Completeness Controls
            'wp_plugin_download_enabled' => true,
            'video_mp4_export_enabled' => true,
            'manual_payment_enabled' => true,
            'manual_payment_bkash_number' => '01777028791',
            'manual_payment_nagad_number' => '',
            'manual_payment_rocket_number' => '',
            'manual_payment_instructions' => 'উপরের পার্সোনাল/মার্চেন্ট নম্বরে Send Money করে আপনার প্রেরক নম্বর ও Transaction ID (TrxID) নিচে সাবমিট করুন। সুপার অ্যাডমিন যাচাই করে ৫–১৫ মিনিটের মধ্যে সার্ভিস সক্রিয় করবেন।',
            'bg_remover_provider' => 'browser', // browser | removebg
            'removebg_api_key' => '',
            'bg_remover_require_pro' => false,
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
            Cache::forget('home:payload:v1');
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

        foreach ([
            'home_sections_config',
            'promo_calendar_plan',
            'default_admin_permissions',
            'creator_commission_tiers',
        ] as $internalPublicKey) {
            unset($settings[$internalPublicKey]);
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

    /**
     * Allowed homepage layout template presets selectable by Super Admin.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function homeLayoutTemplates(): array
    {
        return [
            'minimal_mobile' => [
                'id' => 'minimal_mobile',
                'name_bn' => 'মিনিমাল মোবাইল (ডিফল্ট)',
                'name_en' => 'Minimal Mobile (Default)',
                'desc_bn' => 'মোবাইলে কম স্ক্রল, দ্রুত লোড, ট্যাবযুক্ত ফ্রেম ও কমিউনিটি হাব এবং স্লিম ইকোসিস্টেম কার্ড।',
                'desc_en' => 'Low-scroll mobile-first layout with tabbed showroom, slim launcher, and swipeable ecosystem cards.',
                'badge_bn' => 'প্রস্তাবিত',
                'section_order' => [
                    'hero_search',
                    'quick_launcher',
                    'frames_showroom',
                    'feature_ecosystem',
                    'pricing_plans',
                    'automation_ai_suite',
                    'utility_tools',
                    'creators_resources_preview',
                    'categories_strip',
                    'how_it_works',
                    'community_hub',
                    'creator_cta',
                ],
                'mobile_compact_default' => true,
            ],
            'feature_hub' => [
                'id' => 'feature_hub',
                'name_bn' => 'ফিচার হাব / পোর্টাল',
                'name_en' => 'Feature Hub / Portal',
                'desc_bn' => 'হোমপেজে ঢুকেই নিউজ কার্ড, ডেইলি কার্ড, AI স্টুডিও ও ১৩+ টুলস সবার আগে গ্রিড আকারে দেখায়।',
                'desc_en' => 'Portal-style layout promoting all platform tools, News Card, AI Studio, and Daily Cards upfront.',
                'badge_bn' => 'অল-ইন-ওয়ান',
                'section_order' => [
                    'hero_search',
                    'quick_launcher',
                    'feature_ecosystem',
                    'automation_ai_suite',
                    'pricing_plans',
                    'utility_tools',
                    'frames_showroom',
                    'creators_resources_preview',
                    'categories_strip',
                    'community_hub',
                    'how_it_works',
                    'creator_cta',
                ],
                'mobile_compact_default' => false,
            ],
            'classic_showcase' => [
                'id' => 'classic_showcase',
                'name_bn' => 'ক্লাসিক শোরুম',
                'name_en' => 'Classic Showcase',
                'desc_bn' => 'বড় হিরো কোলাজ, ক্যাটাগরি কার্ড এবং আলাদা আলাদা সারিতে সর্বশেষ, ট্রেন্ডিং ও ফিচার্ড ফ্রেম।',
                'desc_en' => 'Editorial showcase with full hero collage, category cards, and separate stacked frame rows.',
                'badge_bn' => 'ভিজ্যুয়াল',
                'section_order' => [
                    'hero_search',
                    'categories_strip',
                    'frames_showroom',
                    'how_it_works',
                    'feature_ecosystem',
                    'pricing_plans',
                    'automation_ai_suite',
                    'creators_resources_preview',
                    'utility_tools',
                    'community_hub',
                    'quick_launcher',
                    'creator_cta',
                ],
                'mobile_compact_default' => false,
            ],
        ];
    }

    /**
     * Default ordered homepage sections configuration (single source of truth).
     *
     * @return list<array<string, mixed>>
     */
    public static function defaultHomeSections(): array
    {
        return [
            [
                'key' => 'hero_search',
                'enabled' => true,
                'label_bn' => 'হিরো ব্যানার ও সার্চ',
                'label_en' => 'Hero Banner & Search',
                'desc_bn' => 'ইভেন্ট স্লাইডার / হিরো ব্যানার এবং ইন্টিগ্রেটেড সার্চ বার',
                'mobile_compact' => true,
                'item_limit' => 4,
            ],
            [
                'key' => 'quick_launcher',
                'enabled' => true,
                'label_bn' => 'কুইক ফিচার লঞ্চার',
                'label_en' => 'Quick Feature Launcher',
                'desc_bn' => 'ফটো ফ্রেম, নিউজ কার্ড, ডেইলি কার্ড, AI স্টুডিও, BG রিমুভার ও ১৪টি ফ্রি টুলস টাইলস',
                'mobile_compact' => true,
                'item_limit' => 6,
            ],
            [
                'key' => 'frames_showroom',
                'enabled' => true,
                'label_bn' => 'ফটো ফ্রেম শোরুম',
                'label_en' => 'Photo Frames Showroom',
                'desc_bn' => 'সর্বশেষ, ট্রেন্ডিং, ফিচার্ড ও এডিটরস চয়েস ফ্রেম ও ক্যাটাগরি ফিল্টার',
                'mobile_compact' => true,
                'item_limit' => 8,
            ],
            [
                'key' => 'feature_ecosystem',
                'enabled' => true,
                'label_bn' => 'সব ফিচার ইকোসিস্টেম',
                'label_en' => 'Platform Feature Ecosystem',
                'desc_bn' => 'নিউজ কার্ড ও রিলস, ৬৪ জেলার ডেইলি কার্ড, সোশ্যাল অটোমেশন, AI ও রিসোর্স মার্কেট',
                'mobile_compact' => true,
                'item_limit' => 4,
            ],
            [
                'key' => 'pricing_plans',
                'enabled' => true,
                'label_bn' => 'প্রাইসিং, প্যাকেজ ও অ্যাড-অন প্যাক',
                'label_en' => 'Pricing Plans & Add-on Packs',
                'desc_bn' => 'স্টার্টার, প্রো, বিজনেস, বার্ষিক প্ল্যান ও AI ভয়েস/রিল/ক্রেডিট প্যাক এবং বিকাশ/নগদ পেমেন্ট',
                'mobile_compact' => true,
                'item_limit' => 4,
            ],
            [
                'key' => 'automation_ai_suite',
                'enabled' => true,
                'label_bn' => 'AI ভয়েস, বট ও অ্যাডভান্সড টুলস',
                'label_en' => 'AI Voice, Bots & Pro Suite',
                'desc_bn' => 'বাংলা AI ভয়েস, Telegram/WhatsApp বট, লাইভ মনিটর, বাল্ক স্টুডিও, সাইট চেকার ও WordPress API',
                'mobile_compact' => true,
                'item_limit' => 6,
            ],
            [
                'key' => 'utility_tools',
                'enabled' => true,
                'label_bn' => '১৪+ ফ্রি বাংলাদেশি টুলস',
                'label_en' => '14+ Free Bangladesh Tools',
                'desc_bn' => 'সাইট চেকার, নামাজ, রমজান, ক্যালেন্ডার, ছুটি, জমি, যাকাত, GPA, বয়স, টাকা কথায় ইত্যাদি',
                'mobile_compact' => true,
                'item_limit' => 14,
            ],
            [
                'key' => 'creators_resources_preview',
                'enabled' => true,
                'label_bn' => 'টপ ক্রিয়েটর, XP ও রিসোর্স হাব',
                'label_en' => 'Top Creators, XP & Resources',
                'desc_bn' => 'সেরা ডিজাইনার, লাইফটাইম XP লিডারবোর্ড ও সাম্প্রতিক ফ্রি/PRO ডিজাইন রিসোর্স প্রিভিউ',
                'mobile_compact' => true,
                'item_limit' => 4,
            ],
            [
                'key' => 'categories_strip',
                'enabled' => true,
                'label_bn' => 'ক্যাটাগরি ডিরেক্টরি',
                'label_en' => 'Categories Directory',
                'desc_bn' => 'ক্যাটাগরি অনুযায়ী ফটো ফ্রেম ব্রাউজ করার শর্টকাট',
                'mobile_compact' => true,
                'item_limit' => 8,
            ],
            [
                'key' => 'how_it_works',
                'enabled' => true,
                'label_bn' => 'কীভাবে কাজ করে (৩ ধাপ)',
                'label_en' => 'How It Works (3 Steps)',
                'desc_bn' => 'ফ্রেম বাছাই, ছবি সেট এবং HD ডাউনলোডের সংক্ষিপ্ত গাইড',
                'mobile_compact' => true,
                'item_limit' => 3,
            ],
            [
                'key' => 'community_hub',
                'enabled' => true,
                'label_bn' => 'কমিউনিটি, ভিডিও ও পোল',
                'label_en' => 'Community, Tutorials & Polls',
                'desc_bn' => 'লাইভ কমিউনিটি ওয়াল, ক্লিক-টু-লোড ভিডিও টিউটোরিয়াল ও পাবলিক পোল',
                'mobile_compact' => true,
                'item_limit' => 6,
            ],
            [
                'key' => 'creator_cta',
                'enabled' => true,
                'label_bn' => 'ক্রিয়েটর ও প্রিমিয়াম ব্যানার',
                'label_en' => 'Start Your Visual Campaign & Go PRO',
                'desc_bn' => 'ফ্রেম আপলোড, প্রিমিয়াম প্যাকেজ, বিকাশ পেমেন্ট ও সাপোর্ট হটলাইন',
                'mobile_compact' => true,
                'item_limit' => 3,
            ],
        ];
    }

    /**
     * Resolve active homepage layout template safely.
     */
    public static function resolvedHomeLayoutTemplate(): string
    {
        $template = (string) static::get('home_layout_template', 'minimal_mobile');
        $allowed = array_keys(static::homeLayoutTemplates());

        return in_array($template, $allowed, true) ? $template : 'minimal_mobile';
    }

    /**
     * Normalize any user-supplied or stored sections array against factory defaults.
     *
     * @return list<array<string, mixed>>
     */
    public static function normalizeHomeSections(mixed $rawSections): array
    {
        $defaults = static::defaultHomeSections();
        $defaultsByKey = [];
        foreach ($defaults as $section) {
            $defaultsByKey[$section['key']] = $section;
        }

        if (is_string($rawSections)) {
            $decoded = json_decode($rawSections, true);
            $rawSections = is_array($decoded) ? $decoded : [];
        }

        $normalized = [];
        $seen = [];

        if (is_array($rawSections)) {
            foreach ($rawSections as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $key = (string) ($item['key'] ?? '');
                if ($key === '' || ! isset($defaultsByKey[$key]) || isset($seen[$key])) {
                    continue;
                }
                $base = $defaultsByKey[$key];
                $seen[$key] = true;

                $labelBn = trim((string) ($item['label_bn'] ?? $base['label_bn']));
                $labelEn = trim((string) ($item['label_en'] ?? $base['label_en']));
                $limit = isset($item['item_limit']) ? (int) $item['item_limit'] : (int) $base['item_limit'];
                $limit = max(1, min(24, $limit));

                $normalized[] = [
                    'key' => $key,
                    'enabled' => filter_var($item['enabled'] ?? $base['enabled'], FILTER_VALIDATE_BOOLEAN),
                    'label_bn' => $labelBn !== '' ? mb_substr($labelBn, 0, 80) : $base['label_bn'],
                    'label_en' => $labelEn !== '' ? mb_substr($labelEn, 0, 80) : $base['label_en'],
                    'desc_bn' => $base['desc_bn'],
                    'mobile_compact' => filter_var($item['mobile_compact'] ?? $base['mobile_compact'], FILTER_VALIDATE_BOOLEAN),
                    'item_limit' => $limit,
                ];
            }
        }

        foreach ($defaults as $base) {
            if (! isset($seen[$base['key']])) {
                $normalized[] = $base;
            }
        }

        return $normalized;
    }

    /**
     * Resolve persisted homepage sections merged safely with defaults.
     *
     * @return list<array<string, mixed>>
     */
    public static function resolvedHomeSections(): array
    {
        return static::normalizeHomeSections(static::get('home_sections_config', []));
    }

    /**
     * Default 7-day ATRBD promotional rotation schedule.
     *
     * @return list<array{day: string, label_bn: string, enabled: bool, feature_key: string, theme: string}>
     */
    public static function defaultPromoWeeklyPlan(): array
    {
        return [
            ['day' => 'sun', 'label_bn' => 'রবিবার', 'enabled' => true, 'feature_key' => 'photo_frames', 'theme' => 'emerald_pro'],
            ['day' => 'mon', 'label_bn' => 'সোমবার', 'enabled' => true, 'feature_key' => 'news_card', 'theme' => 'sunset_bold'],
            ['day' => 'tue', 'label_bn' => 'মঙ্গলবার', 'enabled' => true, 'feature_key' => 'site_checker', 'theme' => 'midnight_gold'],
            ['day' => 'wed', 'label_bn' => 'বুধবার', 'enabled' => true, 'feature_key' => 'ai_studio', 'theme' => 'ocean_modern'],
            ['day' => 'thu', 'label_bn' => 'বৃহস্পতিবার', 'enabled' => true, 'feature_key' => 'daily_card', 'theme' => 'emerald_pro'],
            ['day' => 'fri', 'label_bn' => 'শুক্রবার', 'enabled' => true, 'feature_key' => 'utility_tools', 'theme' => 'emerald_pro'],
            ['day' => 'sat', 'label_bn' => 'শনিবার', 'enabled' => true, 'feature_key' => 'pro_bkash', 'theme' => 'midnight_gold'],
        ];
    }
}
