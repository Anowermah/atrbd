import React, { useEffect, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import SeoStudioTab from '@/Components/SeoStudioTab';
import HomepageBuilderTab, { HomeBuilderConfigProp } from '@/Components/HomepageBuilderTab';
import { 
    Save, Check, Globe, Layout, Share2, 
    Sliders, Search, FileText, Sparkles, CheckCircle2,
    Plus, Trash2, Edit2, Image as ImageIcon, ExternalLink,
    Eye, EyeOff, ArrowUp, ArrowDown, Upload, X, Calendar,
    Flame, Palette, RefreshCw, ShieldCheck, Layers, Filter, Copy
} from 'lucide-react';

interface SocialAuthStatusProps {
    is_super_admin?: boolean;
    site_origin?: string;
    google_configured?: boolean;
    has_google_secret?: boolean;
    google_callback_url?: string;
    google_source?: 'database' | 'env' | 'none';
    effective_google_client_id?: string;
    facebook_configured?: boolean;
    has_facebook_secret?: boolean;
    facebook_callback_url?: string;
    facebook_source?: 'database' | 'social_automation' | 'env' | 'none';
    effective_facebook_app_id?: string;
}

interface SeoAuditProps {
    site_origin?: string;
    sitemap_url?: string;
    robots_url?: string;
    default_og_exists?: boolean;
    published_campaigns?: number;
    campaigns_missing_description?: number;
    campaigns_missing_tags?: number;
    campaigns_missing_bn_title?: number;
    categories_total?: number;
    categories_missing_description?: number;
    resources_total?: number;
    resources_missing_description?: number;
    estimated_urls?: number;
    sample_issues?: { id: number; title: string; slug: string; missing_description: boolean; missing_tags: boolean }[];
}

export default function AdminSettings({ 
    settings, 
    seoAudit = {},
    homeBuilderConfig,
    socialAuthStatus = {},
    heroSlides = [], 
    publishedCampaigns = [] 
}: { 
    settings: Record<string, any>; 
    seoAudit?: SeoAuditProps;
    homeBuilderConfig?: HomeBuilderConfigProp;
    socialAuthStatus?: SocialAuthStatusProps;
    heroSlides?: any[]; 
    publishedCampaigns?: any[]; 
}) {
    const [formData, setFormData] = useState<Record<string, any>>({
        // Branding & General
        site_name: settings.site_name || 'ATRBD',
        site_tagline: settings.site_tagline || 'Create. Customize. Celebrate.',
        site_logo: settings.site_logo || '',
        site_favicon: settings.site_favicon || '/favicon.ico',
        primary_color: settings.primary_color || '#635BFF',
        footer_text: settings.footer_text || 'ATRBD. All rights reserved. High-Performance Campaign & Twibbon Platform.',

        // Hero & Homepage Banner
        hero_slider_enabled: settings.hero_slider_enabled !== false,
        hero_slider_autoplay: settings.hero_slider_autoplay !== false,
        hero_slider_interval: settings.hero_slider_interval || 5,
        hero_slider_mode: settings.hero_slider_mode || 'hybrid',
        hero_slider_auto_source: settings.hero_slider_auto_source || 'pinned_latest',
        hero_slider_auto_limit: Number(settings.hero_slider_auto_limit || 4),
        hero_slider_auto_include_pro: settings.hero_slider_auto_include_pro !== false,
        hero_badge: settings.hero_badge || '✨ The #1 Campaign Frame Platform',
        hero_title: settings.hero_title || 'Create Stunning Campaign Frames in Seconds',
        hero_subtitle: settings.hero_subtitle || 'Support campaigns, celebrate occasions, and personalize custom photo frames effortlessly.',
        hero_cta_text: settings.hero_cta_text || 'Explore Frames',
        hero_secondary_cta_text: settings.hero_secondary_cta_text || 'Create Campaign',
        announcement_text: settings.announcement_text || '',
        announcement_enabled: !!settings.announcement_enabled,

        // Homepage Campaign Ordering & Sections
        home_primary_section: settings.home_primary_section || 'latest',
        home_latest_limit: Number(settings.home_latest_limit || 8),
        home_trending_limit: Number(settings.home_trending_limit || 8),
        home_featured_limit: Number(settings.home_featured_limit || 8),
        home_show_latest: settings.home_show_latest !== false,
        home_show_trending: settings.home_show_trending !== false,
        home_show_featured: settings.home_show_featured !== false,
        home_show_editors_choice: settings.home_show_editors_choice !== false,
        home_show_community_wall: settings.home_show_community_wall !== false,
        home_deduplicate_sections: settings.home_deduplicate_sections !== false,

        // Contact & Social
        contact_email: settings.contact_email || 'info@atrbd.com',
        contact_phone: settings.contact_phone || '+880 1700-000000',
        contact_address: settings.contact_address || 'Dhaka, Bangladesh',
        social_facebook: settings.social_facebook || 'https://facebook.com',
        social_twitter: settings.social_twitter || 'https://x.com',
        social_instagram: settings.social_instagram || 'https://instagram.com',
        social_youtube: settings.social_youtube || 'https://youtube.com',
        social_whatsapp: settings.social_whatsapp || '',

        // Feature Controls
        allow_guest_downloads: settings.allow_guest_downloads !== false,
        require_login_full_site: !!settings.require_login_full_site,
        require_login_for_tools: !!settings.require_login_for_tools,
        require_login_frame_editor: !!settings.require_login_frame_editor,
        require_login_news_card: !!settings.require_login_news_card,
        require_login_daily_card: !!settings.require_login_daily_card,
        require_login_ai_studio: !!settings.require_login_ai_studio,
        require_login_bg_remover: !!settings.require_login_bg_remover,
        require_login_resources: !!settings.require_login_resources,
        require_login_utility_tools: !!settings.require_login_utility_tools,
        require_login_message: settings.require_login_message || 'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।',
        require_campaign_approval: !!settings.require_campaign_approval,
        google_login_enabled: settings.google_login_enabled !== false,
        google_one_tap_enabled: settings.google_one_tap_enabled !== false,
        google_client_id: settings.google_client_id || '',
        google_client_secret: '',
        facebook_login_enabled: settings.facebook_login_enabled !== false,
        facebook_app_id: settings.facebook_app_id || '',
        facebook_app_secret: '',
        maintenance_mode: !!settings.maintenance_mode,
        enable_dark_mode: !!settings.enable_dark_mode,

        // Twibbonize & Advanced Campaign Engine
        enable_campaign_captions: settings.enable_campaign_captions !== false,
        default_campaign_hashtags: settings.default_campaign_hashtags || '#ATRBD #Campaign #PhotoFrame',
        enable_qr_code_sharing: settings.enable_qr_code_sharing !== false,
        enable_watermark: !!settings.enable_watermark,
        watermark_text: settings.watermark_text || 'ATRBD',
        watermark_position: settings.watermark_position || 'bottom_right',
        enable_external_action_links: settings.enable_external_action_links !== false,
        allow_multi_frame_campaigns: settings.allow_multi_frame_campaigns !== false,
        max_frames_per_campaign: settings.max_frames_per_campaign || 5,

        // SEO & Analytics
        meta_title: settings.meta_title || 'ATRBD - Custom Photo Campaign & Twibbon Platform',
        meta_description: settings.meta_description || 'Create, customize, and celebrate visual photo campaigns and twibbons effortlessly.',
        meta_keywords: settings.meta_keywords || 'twibbon, photo frame, campaign, profile frame, photo editor',
        og_default_image: settings.og_default_image || '',
        twitter_handle: settings.twitter_handle || '@atrbd',
        google_site_verification: settings.google_site_verification || '',
        facebook_domain_verification: settings.facebook_domain_verification || '',
        google_analytics_id: settings.google_analytics_id || '',
        custom_header_scripts: settings.custom_header_scripts || '',
        custom_footer_scripts: settings.custom_footer_scripts || '',

        // Page Contents
        page_about_content: settings.page_about_content || '',
        page_privacy_content: settings.page_privacy_content || '',
        page_terms_content: settings.page_terms_content || '',

        // AI Studio & Chatbot Controls
        ai_assistant_enabled: settings.ai_assistant_enabled !== false,
        ai_chat_widget_enabled: settings.ai_chat_widget_enabled !== false,
        ai_studio_page_enabled: settings.ai_studio_page_enabled !== false,
        ai_bot_name: settings.ai_bot_name || 'ATRBD AI',
        ai_bot_name_bn: settings.ai_bot_name_bn || 'এটিআর বিডি এআই',
        ai_welcome_message_bn: settings.ai_welcome_message_bn || 'স্বাগতম! আপনি কী ধরণের ফ্রেম তৈরি বা খুঁজতে চান? আমাকে জানান (যেমন: বিজয় দিবস, জন্মদিন, মাহফিল বা রাজনৈতিক পোস্টার)।',
        ai_welcome_message_en: settings.ai_welcome_message_en || 'Welcome! What kind of campaign frame are you looking for or creating? Tell me (e.g. Victory Day, Birthday, Notice Poster)!',
        ai_suggestions: settings.ai_suggestions || "বিজয় দিবসের ফ্রেম\nজন্মদিনের শুভেচ্ছা ফ্রেম\nমাহফিল নোটিশ পোস্টার\nসাধারণ ফ্রেম",
        ai_auto_center_enabled: settings.ai_auto_center_enabled !== false,
        enable_ai_bg_removal: settings.enable_ai_bg_removal !== false,
        enable_sms_verification: settings.enable_sms_verification !== false,

        // Gamification & Badges
        badges_enabled: settings.badges_enabled !== false,
        points_system_enabled: !!settings.points_system_enabled,
        level_system_enabled: !!settings.level_system_enabled,
        achievement_tracking_enabled: !!settings.achievement_tracking_enabled,
        default_badge_points: settings.default_badge_points || 10,
        max_level: settings.max_level || 10,
        badge_categories: settings.badge_categories || ['Beginner', 'Intermediate', 'Expert', 'Master'],

        // Premium Portfolio & Profile
        premium_portfolio_enabled: settings.premium_portfolio_enabled !== false,
        require_kyc_for_portfolio: settings.require_kyc_for_portfolio !== false,
        portfolio_bio_enabled: !!settings.portfolio_bio_enabled,
        portfolio_bio_placeholder: settings.portfolio_bio_placeholder || 'আমার সম্পর্কে কিছু লিখুন...',

        // Batch Processing
        batch_processing_enabled: settings.batch_processing_enabled !== false,
        batch_queue_size: settings.batch_queue_size || 10,

        // Community Showcase
        community_showcase_enabled: settings.community_showcase_enabled !== false,

        // Custom Fonts & Element Library
        custom_fonts_enabled: settings.custom_fonts_enabled !== false,
        element_library_enabled: settings.element_library_enabled !== false,

        // Module Master Switches
        news_card_enabled: settings.news_card_enabled !== false,
        news_card_pro_ratios_enabled: settings.news_card_pro_ratios_enabled !== false,
        news_card_top10_enabled: settings.news_card_top10_enabled !== false,
        news_card_photo_effects_enabled: settings.news_card_photo_effects_enabled !== false,
        daily_card_enabled: settings.daily_card_enabled !== false,
        daily_autopost_enabled: settings.daily_autopost_enabled !== false,
        daily_autopost_require_pro: settings.daily_autopost_require_pro !== false,
        social_automation_enabled: settings.social_automation_enabled !== false,
        social_automation_require_pro: settings.social_automation_require_pro !== false,
        site_checker_enabled: settings.site_checker_enabled !== false,
        site_checker_require_login: !!settings.site_checker_require_login,
        telegram_bot_enabled: settings.telegram_bot_enabled !== false,
        whatsapp_bot_enabled: settings.whatsapp_bot_enabled !== false,
        telegram_autopost_enabled: settings.telegram_autopost_enabled !== false,
        youtube_autopost_enabled: settings.youtube_autopost_enabled !== false,
        fb_auto_first_comment_enabled: settings.fb_auto_first_comment_enabled !== false,
        ai_voice_studio_enabled: settings.ai_voice_studio_enabled !== false,
        enable_sms_otp_login: settings.enable_sms_otp_login !== false,
        utility_tools_enabled: settings.utility_tools_enabled !== false,
        design_resources_enabled: settings.design_resources_enabled !== false,
        polls_enabled: settings.polls_enabled !== false,
        tutorials_enabled: settings.tutorials_enabled !== false,
    });

    type SettingsTab = 'branding' | 'homepage' | 'hero' | 'contact' | 'features' | 'social' | 'ai' | 'seo' | 'pages';
    const validTabs: SettingsTab[] = ['branding', 'homepage', 'hero', 'contact', 'features', 'social', 'ai', 'seo', 'pages'];
    const { url: currentUrl } = usePage();

    const getTabFromUrl = (): SettingsTab => {
        if (typeof window === 'undefined') {
            return 'branding';
        }
        const param = new URLSearchParams(window.location.search).get('tab') as SettingsTab | null;
        return param && validTabs.includes(param) ? param : 'branding';
    };

    const [activeTab, setActiveTab] = useState<SettingsTab>(getTabFromUrl);
    const [settingsQuery, setSettingsQuery] = useState('');
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [copiedSocialKey, setCopiedSocialKey] = useState<string | null>(null);

    const handleCopySocialValue = async (key: string, value?: string) => {
        if (!value || typeof navigator === 'undefined' || !navigator.clipboard) {
            return;
        }
        try {
            await navigator.clipboard.writeText(value);
            setCopiedSocialKey(key);
            window.setTimeout(() => {
                setCopiedSocialKey((prev) => (prev === key ? null : prev));
            }, 2200);
        } catch {
            // Clipboard access may be blocked on insecure origins
        }
    };

    const settingsIndex: { label: string; keywords: string; tab?: SettingsTab; href?: string; hint: string }[] = [
        { label: 'সাইটের নাম, লোগো ও ফ্যাভিকন', keywords: 'site name logo favicon color brand লোগো নাম ব্র্যান্ডিং', tab: 'branding', hint: 'ব্র্যান্ডিং ও লোগো' },
        { label: 'ফুটার টেক্সট ও প্রাইমারি কালার', keywords: 'footer color primary theme কালার ফুটার', tab: 'branding', hint: 'ব্র্যান্ডিং ও লোগো' },
        { label: 'হিরো স্লাইডার ও হোমপেজ ব্যানার', keywords: 'hero slider banner carousel স্লাইডার ব্যানার হোমপেজ', tab: 'hero', hint: 'হিরো ও স্লাইডার' },
        { label: 'হোমপেজ বিল্ডার, টেম্পলেট ও সেকশন ক্রম', keywords: 'homepage builder layout template order section হোমপেজ বিল্ডার টেম্পলেট ক্রমবিন্যাস ডিফল্ট', tab: 'homepage', hint: 'হোমপেজ বিল্ডার' },
        { label: 'টপ অ্যানাউন্সমেন্ট বার', keywords: 'announcement notice bar top নোটিশ বার অ্যানাউন্সমেন্ট', tab: 'hero', hint: 'হিরো ও স্লাইডার' },
        { label: 'যোগাযোগ ইমেইল, ফোন ও ঠিকানা', keywords: 'contact email phone address whatsapp যোগাযোগ ফোন ইমেইল', tab: 'contact', hint: 'যোগাযোগ ও সোশ্যাল' },
        { label: 'ফেসবুক, ইউটিউব ও সোশ্যাল লিংক', keywords: 'facebook youtube twitter instagram social সোশ্যাল', tab: 'contact', hint: 'যোগাযোগ ও সোশ্যাল' },
        { label: 'মেইনটেন্যান্স মোড (সাইট সাময়িক বন্ধ)', keywords: 'maintenance mode offline down মেইনটেন্যান্স বন্ধ', tab: 'features', hint: 'ফিচার ও মডিউল সুইচ' },
        { label: 'ফ্রেম অ্যাপ্রুভাল ও গেস্ট ডাউনলোড', keywords: 'approval guest download campaign ফ্রেম অ্যাপ্রুভাল ডাউনলোড', tab: 'features', hint: 'ফিচার ও মডিউল সুইচ' },
        { label: 'ওয়াটারমার্ক, QR ও শেয়ার সেটিংস', keywords: 'watermark qr share quality export ওয়াটারমার্ক', tab: 'features', hint: 'ফিচার ও মডিউল সুইচ' },
        { label: 'Google, One Tap, Facebook ও SMS OTP লগইন', keywords: 'google facebook one tap oauth sms otp auto login গুগল ফেসবুক ওটিপি অটো লগইন', tab: 'social', hint: 'Google, FB ও OTP লগইন' },
        { label: 'নিউজ সাইট চেকার (/checker) ও লিড অডিট', keywords: 'site checker audit seo rss portal নিউজ সাইট চেকার অডিট', href: '/admin/site-checker', hint: 'নিউজ সাইট চেকার' },
        { label: 'Telegram ও WhatsApp ফটোকার্ড বট কন্ট্রোল', keywords: 'telegram whatsapp bot webhook টেলিগ্রাম হোয়াটসঅ্যাপ বট', href: '/admin/bots', hint: 'Telegram ও WhatsApp বট' },
        { label: 'বাংলা AI ভয়েস স্টুডিও ও TTS সেটআপ', keywords: 'ai voice tts bangla mp3 audio বাংলা ভয়েস', href: '/admin/ai-voice', hint: 'বাংলা AI ভয়েস' },
        { label: 'সোশ্যাল অটোমেশন, Facebook পেজ ও Reels ক্রন', keywords: 'social automation facebook page reels cron autopost সোশ্যাল অটোমেশন ক্রন', href: '/admin/social-automation', hint: 'সোশ্যাল অটোমেশন' },
        { label: 'নিউজ কার্ড প্রো রেশিও, টপ-১০ ও ব্লার ব্যাকড্রপ', keywords: 'news card pro ratio 16:9 9:16 top10 blur backdrop নিউজ কার্ড টপ ১০', tab: 'features', hint: 'ফিচার ও মডিউল সুইচ' },
        { label: 'AI স্টুডিও, চ্যাটবট ও Gemini API', keywords: 'ai gemini chatbot studio assistant এআই জেমিনি চ্যাটবট', tab: 'ai', hint: 'AI ও SMS OTP' },
        { label: 'অটো ব্যাকগ্রাউন্ড রিমুভার', keywords: 'bg remove background remover ব্যাকগ্রাউন্ড', tab: 'ai', hint: 'AI ও SMS OTP' },
        { label: 'SMS OTP ভেরিফিকেশন চালু/বন্ধ', keywords: 'sms otp phone verification ওটিপি মোবাইল', tab: 'ai', hint: 'AI ও SMS OTP' },
        { label: 'SEO মেটা টাইটেল, বিবরণ ও OG ইমেজ', keywords: 'seo meta title description og keywords এসইও', tab: 'seo', hint: 'SEO ও ট্র্যাকিং' },
        { label: 'Google Analytics, Pixel ও সার্চ কনসোল', keywords: 'analytics ga4 pixel facebook google verification ট্র্যাকিং', tab: 'seo', hint: 'SEO ও ট্র্যাকিং' },
        { label: 'About, Privacy Policy ও Terms পেজ', keywords: 'about privacy terms policy page স্ট্যাটিক পেজ শর্তাবলী', tab: 'pages', hint: 'স্ট্যাটিক পেজ' },
        { label: 'bKash, Nagad ও পেমেন্ট গেটওয়ে কন্ট্রোল', keywords: 'bkash nagad rocket sslcommerz payment gateway বিকাশ পেমেন্ট', href: '/admin/photocard-hub?tab=gateway', hint: 'পেমেন্ট গেটওয়ে' },
        { label: 'ইমেইল SMTP ও অটো-ইমেইল সেটিংস', keywords: 'smtp mail email verification auto ইমেইল মেইল', href: '/admin/emails', hint: 'ইমেইল সেন্টার' },
        { label: 'BulkSMSBD API ও SMS সেন্টার', keywords: 'bulksmsbd sms balance sender api এসএমএস', href: '/admin/sms', hint: 'SMS সেন্টার' },
    ];

    const matchedSettings = settingsQuery.trim()
        ? settingsIndex.filter((item) => {
            const q = settingsQuery.trim().toLowerCase();
            return item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q);
        })
        : [];

    useEffect(() => {
        const nextTab = getTabFromUrl();
        setActiveTab(nextTab);
    }, [currentUrl]);

    const handleChange = (key: string, value: any) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        router.post('/admin/settings', formData, {
            preserveScroll: true,
            onSuccess: () => {
                setSaving(false);
                setSaved(true);
                setTimeout(() => setSaved(false), 3000);
            },
            onError: (errs) => {
                setSaving(false);
                const first = Object.values(errs || {})[0];
                toast.error(first ? String(first) : 'সেটিংস সেভ করা যায়নি। অনুগ্রহ করে তথ্যগুলো যাচাই করুন।');
            },
            onFinish: () => setSaving(false),
        });
    };

    const tabs = [
        { id: 'branding', label: 'ব্র্যান্ডিং', icon: Globe },
        { id: 'homepage', label: 'হোমপেজ', icon: Layers },
        { id: 'hero', label: 'স্লাইডার', icon: Layout },
        { id: 'contact', label: 'যোগাযোগ', icon: Share2 },
        { id: 'features', label: 'মডিউল সুইচ', icon: Sliders },
        { id: 'social', label: 'Google ও FB', icon: ShieldCheck },
        { id: 'seo', label: 'SEO', icon: Search },
        { id: 'pages', label: 'স্ট্যাটিক পেজ', icon: FileText },
    ];

    // Hero Slide Modal & Form State
    const [slideModalOpen, setSlideModalOpen] = useState(false);
    const [editingSlide, setEditingSlide] = useState<any | null>(null);
    const [slideSaving, setSlideSaving] = useState(false);
    const [slideForm, setSlideForm] = useState({
        title: '',
        title_bn: '',
        subtitle: '',
        subtitle_bn: '',
        badge_text: '',
        badge_text_bn: '',
        image_url: '',
        secondary_image_url: '',
        cta_text: 'Explore Frames',
        cta_text_bn: 'ফ্রেম দেখুন',
        cta_link: '/explore',
        secondary_cta_text: 'Create Campaign',
        secondary_cta_text_bn: 'ক্যাম্পেইন শুরু করুন',
        secondary_cta_link: '/campaigns/create',
        theme_gradient: 'emerald',
        order: 0,
        is_active: true,
        start_date: '',
        end_date: '',
    });
    const [slideImageFile, setSlideImageFile] = useState<File | null>(null);
    const [slideImagePreview, setSlideImagePreview] = useState<string>('');
    const [slideSecImageFile, setSlideSecImageFile] = useState<File | null>(null);
    const [slideSecImagePreview, setSlideSecImagePreview] = useState<string>('');

    // Visual Frame Picker States for Super-Admin
    const [framePickerOpen, setFramePickerOpen] = useState(false);
    const [framePickerTarget, setFramePickerTarget] = useState<'primary' | 'secondary'>('primary');
    const [frameSearchQuery, setFrameSearchQuery] = useState('');
    const [frameCategoryFilter, setFrameCategoryFilter] = useState('all');

    const handleSelectFrameFromPicker = (campaign: any, frameUrl: string, target: 'primary' | 'secondary') => {
        if (target === 'primary') {
            setSlideForm(prev => ({
                ...prev,
                title: campaign.title || prev.title,
                title_bn: campaign.title_bn || prev.title_bn,
                subtitle: campaign.description || prev.subtitle,
                subtitle_bn: campaign.description_bn || prev.subtitle_bn,
                image_url: frameUrl,
                cta_link: `/campaigns/${campaign.slug}`,
                badge_text: '🔥 Trending Campaign',
                badge_text_bn: '🔥 ট্রেন্ডিং ফ্রেম',
            }));
            setSlideImageFile(null);
            setSlideImagePreview(frameUrl);
        } else {
            setSlideForm(prev => ({
                ...prev,
                secondary_image_url: frameUrl,
            }));
            setSlideSecImageFile(null);
            setSlideSecImagePreview(frameUrl);
        }
        setFramePickerOpen(false);
    };

    const openCreateSlideModal = () => {
        setEditingSlide(null);
        setSlideForm({
            title: '',
            title_bn: '',
            subtitle: '',
            subtitle_bn: '',
            badge_text: '🔥 ইভেন্ট স্পেশাল',
            badge_text_bn: '🔥 ইভেন্ট স্পেশাল',
            image_url: '/storage/frames/bangladesh-independence.png',
            secondary_image_url: '',
            cta_text: 'Explore Frames',
            cta_text_bn: 'ফ্রেম দেখুন',
            cta_link: '/explore',
            secondary_cta_text: 'Create Campaign',
            secondary_cta_text_bn: 'ক্যাম্পেইন শুরু করুন',
            secondary_cta_link: '/campaigns/create',
            theme_gradient: 'emerald',
            order: (heroSlides?.length || 0) + 1,
            is_active: true,
            start_date: '',
            end_date: '',
        });
        setSlideImageFile(null);
        setSlideImagePreview('');
        setSlideSecImageFile(null);
        setSlideSecImagePreview('');
        setSlideModalOpen(true);
    };

    const openEditSlideModal = (slide: any) => {
        setEditingSlide(slide);
        setSlideForm({
            title: slide.title || '',
            title_bn: slide.title_bn || '',
            subtitle: slide.subtitle || '',
            subtitle_bn: slide.subtitle_bn || '',
            badge_text: slide.badge_text || '',
            badge_text_bn: slide.badge_text_bn || '',
            image_url: slide.image_url || '',
            secondary_image_url: slide.secondary_image_url || '',
            cta_text: slide.cta_text || 'Explore Frames',
            cta_text_bn: slide.cta_text_bn || 'ফ্রেম দেখুন',
            cta_link: slide.cta_link || '/explore',
            secondary_cta_text: slide.secondary_cta_text || 'Create Campaign',
            secondary_cta_text_bn: slide.secondary_cta_text_bn || 'ক্যাম্পেইন শুরু করুন',
            secondary_cta_link: slide.secondary_cta_link || '/campaigns/create',
            theme_gradient: slide.theme_gradient || 'emerald',
            order: slide.order ?? 0,
            is_active: slide.is_active !== false,
            start_date: slide.start_date ? slide.start_date.substring(0, 10) : '',
            end_date: slide.end_date ? slide.end_date.substring(0, 10) : '',
        });
        setSlideImageFile(null);
        setSlideImagePreview(slide.image_url || '');
        setSlideSecImageFile(null);
        setSlideSecImagePreview(slide.secondary_image_url || '');
        setSlideModalOpen(true);
    };

    const handleQuickImportCampaign = (campaignId: string) => {
        const camp = publishedCampaigns.find(c => String(c.id) === String(campaignId));
        if (camp) {
            setSlideForm(prev => ({
                ...prev,
                title: camp.title || prev.title,
                title_bn: camp.title_bn || prev.title_bn,
                image_url: camp.frame_url || camp.thumbnail_url || prev.image_url,
                cta_link: `/campaigns/${camp.slug}`,
                badge_text: '🔥 Trending Campaign',
                badge_text_bn: '🔥 ট্রেন্ডিং ক্যাম্পেইন',
            }));
            setSlideImagePreview(camp.frame_url || camp.thumbnail_url || '');
        }
    };

    const handleSaveSlide = (e: React.FormEvent) => {
        e.preventDefault();
        setSlideSaving(true);
        const data = new FormData();
        Object.entries(slideForm).forEach(([k, v]) => {
            if (k === 'is_active') {
                data.append(k, v ? '1' : '0');
            } else if (k === 'start_date' || k === 'end_date' || k === 'secondary_image_url') {
                // Always send nullable fields (even empty) so backend can clear existing values
                data.append(k, v === null || v === undefined ? '' : String(v));
            } else if (v !== null && v !== undefined && v !== '') {
                data.append(k, String(v));
            }
        });
        if (slideImageFile) data.append('image_file', slideImageFile);
        if (slideSecImageFile) data.append('secondary_image_file', slideSecImageFile);

        const url = editingSlide ? `/admin/hero-slides/${editingSlide.id}` : '/admin/hero-slides';
        router.post(url, data as any, {
            preserveScroll: true,
            onSuccess: () => {
                setSlideSaving(false);
                setSlideModalOpen(false);
            },
            onError: (errs) => {
                setSlideSaving(false);
                console.error('Slide save error:', errs);
                const firstMsg = Object.values(errs || {})[0] as string;
                toast.error('স্লাইড সংরক্ষণ করতে ব্যর্থ হয়েছে: ' + (firstMsg || 'দয়া করে ফর্মের তথ্য যাচাই করুন'));
            },
            onFinish: () => setSlideSaving(false),
        });
    };

    const handleToggleSlide = (id: number) => {
        router.post(`/admin/hero-slides/${id}/toggle`, {}, { preserveScroll: true });
    };

    const handleDeleteSlide = (id: number) => {
        if (confirm('Are you sure you want to delete this event hero slide?')) {
            router.delete(`/admin/hero-slides/${id}`, { preserveScroll: true });
        }
    };

    const handleMoveSlide = (index: number, direction: 'up' | 'down') => {
        const newSlides = [...heroSlides];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= newSlides.length) return;
        const temp = newSlides[index];
        newSlides[index] = newSlides[targetIndex];
        newSlides[targetIndex] = temp;

        const orders: Record<number, number> = {};
        newSlides.forEach((s, idx) => {
            orders[s.id] = idx + 1;
        });

        router.post('/admin/hero-slides/reorder', { orders }, { preserveScroll: true });
    };

    return (
        <AdminLayout title="সাইট সেটিংস" subtitle="ব্র্যান্ডিং, হিরো স্লাইডার, ফিচার সুইচ, AI, SMS OTP এবং SEO সহজ ট্যাব থেকে নিয়ন্ত্রণ করুন">
            <Head title="সাইট সেটিংস - অ্যাডমিন" />

            <div className="space-y-5">
                {/* Instant Settings Search + Direct Center Shortcuts */}
                <div className="bg-white rounded-[24px] border border-emerald-100 p-4 sm:p-5 shadow-card space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="relative flex-1 min-w-[240px]">
                            <Search className="w-4 h-4 text-brand-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={settingsQuery}
                                onChange={(e) => setSettingsQuery(e.target.value)}
                                placeholder="যেকোনো সেটিংস দ্রুত খুঁজুন (যেমন: লোগো, স্লাইডার, বিকাশ, OTP, SEO, মেইনটেন্যান্স)..."
                                className="w-full pl-10 pr-9 py-2 rounded-full border border-emerald-200 bg-[#f9fdfb] focus:bg-white focus:border-brand-600 focus:ring-brand-600 text-xs font-semibold"
                            />
                            {settingsQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSettingsQuery('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                            <a href="/admin/photocard-hub?tab=gateway" className="px-3 py-1.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200 hover:bg-pink-100 transition-colors">
                                bKash ও গেটওয়ে →
                            </a>
                            <a href="/admin/emails" className="px-3 py-1.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition-colors">
                                SMTP ও অটো-মেইল →
                            </a>
                            <a href="/admin/sms" className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors">
                                SMS সেন্টার →
                            </a>
                            {saved && (
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />
                                    <span>সেভ হয়েছে!</span>
                                </span>
                            )}
                        </div>
                    </div>

                    {settingsQuery.trim() !== '' && (
                        <div className="pt-2 border-t border-emerald-50">
                            {matchedSettings.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {matchedSettings.map((item) =>
                                        item.href ? (
                                            <a
                                                key={item.label}
                                                href={item.href}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 text-xs font-bold transition-colors"
                                            >
                                                <span>{item.label}</span>
                                                <span className="text-[10px] opacity-75">({item.hint})</span>
                                            </a>
                                        ) : (
                                            <button
                                                key={item.label}
                                                type="button"
                                                onClick={() => {
                                                    if (item.tab) setActiveTab(item.tab);
                                                    setSettingsQuery('');
                                                }}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 text-xs font-bold transition-colors"
                                            >
                                                <span>{item.label}</span>
                                                <span className="text-[10px] opacity-75">({item.hint})</span>
                                            </button>
                                        )
                                    )}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400">কোনো মিল পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।</p>
                            )}
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Clean Emerald Tab Sidebar */}
                    <div className="lg:col-span-3 bg-white rounded-[22px] border border-emerald-100 shadow-card p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible scrollbar-none [-webkit-overflow-scrolling:touch]">
                        {tabs.map(tab => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id as any)}
                                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left shrink-0 active:scale-95 ${
                                        isActive 
                                            ? 'emerald-gradient text-white shadow-sm font-extrabold' 
                                            : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                    }`}
                                >
                                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-brand-600/70'}`} />
                                    <span className="whitespace-nowrap">{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Settings Form Body */}
                    <div className="lg:col-span-9 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-7">
                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* TAB 1: Branding & Identity */}
                            {activeTab === 'branding' && (
                                <div className="space-y-5">
                                    <div className="border-b border-gray-100 pb-3">
                                        <h3 className="text-base font-bold text-gray-900">Brand Identity & Visuals</h3>
                                        <p className="text-xs text-gray-500">Configure name, logo, favicon, and brand color palette</p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Platform Name</label>
                                            <input
                                                type="text"
                                                value={formData.site_name}
                                                onChange={e => handleChange('site_name', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="e.g. ATRBD"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Brand Tagline</label>
                                            <input
                                                type="text"
                                                value={formData.site_tagline}
                                                onChange={e => handleChange('site_tagline', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="e.g. Create. Customize. Celebrate."
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Favicon URL / Path</label>
                                            <input
                                                type="text"
                                                value={formData.site_favicon}
                                                onChange={e => handleChange('site_favicon', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="/favicon.ico or full image URL"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Custom Logo Image URL (Optional)</label>
                                            <input
                                                type="text"
                                                value={formData.site_logo}
                                                onChange={e => handleChange('site_logo', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="Leave empty to use standard brand logo"
                                            />
                                        </div>

                                        <div className="space-y-1 md:col-span-2">
                                            <label className="font-bold text-gray-700">Primary Brand Accent Color</label>
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="color"
                                                    value={formData.primary_color}
                                                    onChange={e => handleChange('primary_color', e.target.value)}
                                                    className="w-10 h-10 rounded-xl cursor-pointer border-0"
                                                />
                                                <span className="font-mono text-xs text-gray-600 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200">
                                                    {formData.primary_color}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="space-y-1 md:col-span-2">
                                            <label className="font-bold text-gray-700">Footer Copyright Text</label>
                                            <input
                                                type="text"
                                                value={formData.footer_text}
                                                onChange={e => handleChange('footer_text', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 2: Hero & Event Slider */}
                            {activeTab === 'homepage' && (
                                <HomepageBuilderTab
                                    config={homeBuilderConfig}
                                    onPrimarySectionSaved={(nextPrimary) => handleChange('home_primary_section', nextPrimary)}
                                />
                            )}

                            {/* TAB 2: Hero & Slider */}
                            {activeTab === 'hero' && (
                                <div className="space-y-6">
                                    <div className="border-b border-gray-100 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-bold text-gray-900">Hero Section & Event Slider</h3>
                                            <p className="text-xs text-gray-500">হোমপেজের হেডার অংশের স্লাইডার, ইভেন্ট-ভিত্তিক ফ্রেম শোকেস ও ব্যানার নিয়ন্ত্রণ করুন</p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={openCreateSlideModal}
                                            className="px-4 py-2 emerald-gradient hover:opacity-95 text-white font-bold text-xs rounded-xl shadow-md shadow-brand-600/20 flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0"
                                        >
                                            <Plus className="w-4 h-4" />
                                            <span>নতুন ইভেন্ট স্লাইড যুক্ত করুন</span>
                                        </button>
                                    </div>

                                    {/* Master Slider Global Settings */}
                                    <div className="p-4 rounded-2xl bg-gradient-to-r from-violet-50/70 via-indigo-50/40 to-white border border-violet-100 space-y-3">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div>
                                                <span className="text-xs font-black text-violet-950 block">ইভেন্ট হিরো স্লাইডার (Event Hero Carousel)</span>
                                                <span className="text-[11px] text-violet-700/80">চালু রাখলে হোমপেজের শীর্ষে আকর্ষণীয় ইভেন্ট ভিত্তিক ফ্রেম ও ব্যানার স্লাইড হবে</span>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.hero_slider_enabled}
                                                    onChange={e => handleChange('hero_slider_enabled', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-10 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-violet-600"></div>
                                            </label>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-violet-100/70 text-xs">
                                            <div className="flex items-center justify-between p-2 rounded-xl bg-white/80 border border-violet-100">
                                                <span className="font-bold text-slate-700">স্বয়ংক্রিয় স্লাইড (Autoplay)</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.hero_slider_autoplay}
                                                        onChange={e => handleChange('hero_slider_autoplay', e.target.checked)}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand-600"></div>
                                                </label>
                                            </div>

                                            <div className="flex items-center justify-between p-2 rounded-xl bg-white/80 border border-violet-100">
                                                <span className="font-bold text-slate-700">স্লাইড পরিবর্তনের বিরতি</span>
                                                <select
                                                    value={formData.hero_slider_interval}
                                                    onChange={e => handleChange('hero_slider_interval', parseInt(e.target.value, 10))}
                                                    className="py-1 px-2.5 rounded-lg border border-slate-200 text-xs font-bold text-violet-900 bg-white"
                                                >
                                                    <option value={3}>৩ সেকেন্ড</option>
                                                    <option value={4}>৪ সেকেন্ড</option>
                                                    <option value={5}>৫ সেকেন্ড (সুপারিশকৃত)</option>
                                                    <option value={7}>৭ সেকেন্ড</option>
                                                    <option value={10}>১০ সেকেন্ড</option>
                                                </select>
                                            </div>
                                        </div>

                                        {/* Automatic Hero Slides from New Campaigns */}
                                        <div className="pt-3 border-t border-emerald-200/70 space-y-3 text-xs">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <span className="font-black text-emerald-950 block">অটোমেটিক ইভেন্ট হিরো স্লাইডার (নতুন ফ্রেম অটো-যুক্ত)</span>
                                                    <span className="text-[11px] text-emerald-800/80">
                                                        সাইটে নতুন ফ্রেম পাবলিশ হলেই ক্রন জব ছাড়াই স্বয়ংক্রিয়ভাবে হিরো স্লাইডারে চলে আসবে
                                                    </span>
                                                </div>
                                                <button
                                                    type="submit"
                                                    disabled={saving}
                                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold shadow-xs disabled:opacity-50"
                                                >
                                                    <Save className="w-3 h-3" />
                                                    <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'স্লাইডার সেটিংস সেভ'}</span>
                                                </button>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                                <div>
                                                    <label className="font-bold text-slate-700 block mb-1">স্লাইডার মোড</label>
                                                    <select
                                                        value={formData.hero_slider_mode}
                                                        onChange={e => handleChange('hero_slider_mode', e.target.value)}
                                                        className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                    >
                                                        <option value="hybrid">ম্যানুয়াল + অটো (প্রস্তাবিত ★)</option>
                                                        <option value="auto">সম্পূর্ণ অটোমেটিক</option>
                                                        <option value="manual">শুধু ম্যানুয়াল</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="font-bold text-slate-700 block mb-1">অটো স্লাইড সোর্স</label>
                                                    <select
                                                        value={formData.hero_slider_auto_source}
                                                        onChange={e => handleChange('hero_slider_auto_source', e.target.value)}
                                                        className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                    >
                                                        <option value="pinned_latest">পিন করা আগে, তারপর নতুন</option>
                                                        <option value="latest">সর্বশেষ নতুন ফ্রেম</option>
                                                        <option value="trending">ট্রেন্ডিং ফ্রেম</option>
                                                        <option value="featured">ফিচার্ড ফ্রেম</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="font-bold text-slate-700 block mb-1">অটো স্লাইড সংখ্যা</label>
                                                    <select
                                                        value={formData.hero_slider_auto_limit}
                                                        onChange={e => handleChange('hero_slider_auto_limit', Number(e.target.value))}
                                                        className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                    >
                                                        <option value={2}>২টি</option>
                                                        <option value={3}>৩টি</option>
                                                        <option value={4}>৪টি (প্রস্তাবিত ★)</option>
                                                        <option value={6}>৬টি</option>
                                                        <option value={8}>৮টি</option>
                                                    </select>
                                                </div>
                                                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-200 font-bold text-slate-800 cursor-pointer self-end h-[38px]">
                                                    <span>PRO ফ্রেমসহ</span>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(formData.hero_slider_auto_include_pro)}
                                                        onChange={e => handleChange('hero_slider_auto_include_pro', e.target.checked)}
                                                        className="rounded text-brand-600 focus:ring-brand-500"
                                                    />
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Event Hero Slides List */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                <Flame className="w-4 h-4 text-emerald-600" />
                                                <span>সক্রিয় ইভেন্ট স্লাইডসমূহ ({heroSlides.length}টি)</span>
                                            </span>
                                            <span className="text-[11px] text-slate-400">তীর বাটন চেপে ক্রম পরিবর্তন করুন</span>
                                        </div>

                                        {heroSlides.length === 0 ? (
                                            <div className="p-8 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50">
                                                <ImageIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                                <p className="text-xs font-bold text-slate-600">কোনো ইভেন্ট স্লাইড যুক্ত করা নেই</p>
                                                <p className="text-[11px] text-slate-400 mt-0.5">নতুন স্লাইড তৈরি করতে উপরের বাটনে চাপুন</p>
                                            </div>
                                        ) : (
                                            <div className="space-y-2.5">
                                                {heroSlides.map((slide, idx) => (
                                                    <div 
                                                        key={slide.id}
                                                        className={`p-3 sm:p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                                            slide.is_active 
                                                                ? 'bg-white border-slate-200/90 shadow-2xs hover:border-violet-300' 
                                                                : 'bg-slate-50/70 border-slate-200/50 opacity-60'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            {/* Slide Order Buttons */}
                                                            <div className="flex flex-col gap-0.5 shrink-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleMoveSlide(idx, 'up')}
                                                                    disabled={idx === 0}
                                                                    className="p-1 rounded-md hover:bg-slate-100 text-slate-500 disabled:opacity-20"
                                                                    title="Move Up"
                                                                >
                                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleMoveSlide(idx, 'down')}
                                                                    disabled={idx === heroSlides.length - 1}
                                                                    className="p-1 rounded-md hover:bg-slate-100 text-slate-500 disabled:opacity-20"
                                                                    title="Move Down"
                                                                >
                                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>

                                                            {/* Preview Frame Thumbnail */}
                                                            <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-200 overflow-hidden shrink-0 relative flex items-center justify-center p-1">
                                                                <img
                                                                    src={slide.image_url}
                                                                    alt={slide.title}
                                                                    className="w-full h-full object-contain"
                                                                    onError={(e) => { (e.currentTarget as any).src = '/apple-touch-icon.png'; }}
                                                                />
                                                            </div>

                                                            {/* Title & Info */}
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                                                        #{idx + 1}
                                                                    </span>
                                                                    {(() => {
                                                                        const nowMs = Date.now();
                                                                        const startMs = slide.start_date ? new Date(slide.start_date).getTime() : null;
                                                                        const endMs = slide.end_date ? new Date(slide.end_date).getTime() + 86399000 : null;
                                                                        if (!slide.is_active) {
                                                                            return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">বন্ধ</span>;
                                                                        }
                                                                        if (endMs && nowMs > endMs) {
                                                                            return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">মেয়াদোত্তীর্ণ</span>;
                                                                        }
                                                                        if (startMs && nowMs < startMs) {
                                                                            return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">আসন্ন</span>;
                                                                        }
                                                                        return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">চলমান</span>;
                                                                    })()}
                                                                    {slide.badge_text && (
                                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60 truncate max-w-[160px]">
                                                                            {slide.badge_text_bn || slide.badge_text}
                                                                        </span>
                                                                    )}
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 uppercase">
                                                                        {slide.theme_gradient || 'violet'}
                                                                    </span>
                                                                </div>
                                                                <h4 className="text-xs font-black text-slate-900 truncate">
                                                                    {slide.title_bn || slide.title}
                                                                </h4>
                                                                <p className="text-[11px] text-slate-500 truncate">
                                                                    {slide.subtitle_bn || slide.subtitle || slide.title}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {/* Actions */}
                                                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleSlide(slide.id)}
                                                                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all flex items-center gap-1 ${
                                                                    slide.is_active
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                                                        : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                                                                }`}
                                                            >
                                                                {slide.is_active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                                                <span>{slide.is_active ? 'চালু' : 'বন্ধ'}</span>
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => openEditSlideModal(slide)}
                                                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-violet-50 hover:text-violet-700 text-slate-600 border border-slate-200 transition-all"
                                                                title="Edit Slide"
                                                            >
                                                                <Edit2 className="w-3.5 h-3.5" />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteSlide(slide.id)}
                                                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 border border-slate-200 transition-all"
                                                                title="Delete Slide"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Announcement Bar Control */}
                                    <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-purple-900">Site-Wide Top Announcement Banner</span>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.announcement_enabled}
                                                    onChange={e => handleChange('announcement_enabled', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                            </label>
                                        </div>
                                        <input
                                            type="text"
                                            value={formData.announcement_text}
                                            onChange={e => handleChange('announcement_text', e.target.value)}
                                            placeholder="e.g. 🎉 Special Ramadan / Victory Day Campaign Frames are now live! Create yours today."
                                            className="w-full p-2.5 rounded-xl border border-purple-200 bg-white text-xs"
                                        />
                                    </div>

                                    {/* Fallback Static Hero Content (Used when slider is disabled) */}
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4 text-xs">
                                        <div className="border-b border-slate-200 pb-2">
                                            <h4 className="font-bold text-slate-800">স্ট্যাটিক হিরো ফলব্যাক টেক্সট (Fallback Hero Settings)</h4>
                                            <p className="text-[11px] text-slate-500">স্লাইডার বন্ধ থাকলে এই টেক্সট ও বাটনগুলো মূল হেডারে প্রদর্শিত হবে</p>
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Hero Badge Text</label>
                                            <input
                                                type="text"
                                                value={formData.hero_badge}
                                                onChange={e => handleChange('hero_badge', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200 bg-white"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Hero Main Title / Headline</label>
                                            <input
                                                type="text"
                                                value={formData.hero_title}
                                                onChange={e => handleChange('hero_title', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200 bg-white"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Hero Subtitle / Description</label>
                                            <textarea
                                                rows={2}
                                                value={formData.hero_subtitle}
                                                onChange={e => handleChange('hero_subtitle', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200 bg-white"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-1">
                                                <label className="font-bold text-gray-700">Primary Button Text</label>
                                                <input
                                                    type="text"
                                                    value={formData.hero_cta_text}
                                                    onChange={e => handleChange('hero_cta_text', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-white"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label className="font-bold text-gray-700">Secondary Button Text</label>
                                                <input
                                                    type="text"
                                                    value={formData.hero_secondary_cta_text}
                                                    onChange={e => handleChange('hero_secondary_cta_text', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-white"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Homepage Frame Ordering & Section Controls */}
                                    <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-4">
                                        <div className="border-b border-emerald-200/70 pb-3 flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <h4 className="text-sm font-black text-slate-900">হোমপেজ ফ্রেম সাজানো ও সেকশন কন্ট্রোল</h4>
                                                <p className="text-[11px] text-slate-600 mt-0.5">
                                                    সর্বশেষ যুক্ত ফ্রেম সবার আগে রাখুন, প্রতি সেকশনে ফ্রেম সংখ্যা ঠিক করুন এবং কোন সেকশন দেখাবে কন্ট্রোল করুন।
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('homepage')}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-emerald-300 hover:bg-emerald-100 text-brand-800 text-[11px] font-extrabold shrink-0"
                                            >
                                                <Layers className="w-3.5 h-3.5" />
                                                <span>হোমপেজ বিল্ডার ও ৩টি টেম্পলেট খুলুন</span>
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                            <div>
                                                <label className="font-extrabold text-slate-700 block mb-1">সবার প্রথম সেকশন</label>
                                                <select
                                                    value={formData.home_primary_section}
                                                    onChange={e => handleChange('home_primary_section', e.target.value)}
                                                    className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                >
                                                    <option value="latest">সর্বশেষ যুক্ত ফ্রেম আগে (প্রস্তাবিত ★)</option>
                                                    <option value="trending">ট্রেন্ডিং ফ্রেম আগে</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="font-extrabold text-slate-700 block mb-1">সর্বশেষ ফ্রেম সংখ্যা</label>
                                                <select
                                                    value={formData.home_latest_limit}
                                                    onChange={e => handleChange('home_latest_limit', Number(e.target.value))}
                                                    className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                >
                                                    <option value={4}>৪টি (১ সারি)</option>
                                                    <option value={8}>৮টি (২ সারি ★)</option>
                                                    <option value={12}>১২টি (৩ সারি)</option>
                                                    <option value={16}>১৬টি (৪ সারি)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="font-extrabold text-slate-700 block mb-1">ট্রেন্ডিং ফ্রেম সংখ্যা</label>
                                                <select
                                                    value={formData.home_trending_limit}
                                                    onChange={e => handleChange('home_trending_limit', Number(e.target.value))}
                                                    className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                >
                                                    <option value={4}>৪টি (১ সারি)</option>
                                                    <option value={8}>৮টি (২ সারি ★)</option>
                                                    <option value={12}>১২টি (৩ সারি)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="font-extrabold text-slate-700 block mb-1">ফিচার্ড ফ্রেম সংখ্যা</label>
                                                <select
                                                    value={formData.home_featured_limit}
                                                    onChange={e => handleChange('home_featured_limit', Number(e.target.value))}
                                                    className="w-full rounded-xl border-emerald-200 bg-white text-xs font-bold"
                                                >
                                                    <option value={4}>৪টি (১ সারি)</option>
                                                    <option value={8}>৮টি (২ সারি ★)</option>
                                                    <option value={12}>১২টি (৩ সারি)</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                            {([
                                                { key: 'home_show_latest', label: 'সর্বশেষ যুক্ত ফ্রেম সেকশন' },
                                                { key: 'home_show_trending', label: 'ট্রেন্ডিং ফ্রেম সেকশন' },
                                                { key: 'home_show_featured', label: 'ফিচার্ড ফ্রেম সেকশন' },
                                                { key: 'home_show_editors_choice', label: 'এডিটরস চয়েস সেকশন' },
                                                { key: 'home_show_community_wall', label: 'লাইভ কমিউনিটি ওয়াল' },
                                                { key: 'home_deduplicate_sections', label: 'ডুপ্লিকেট ফ্রেম বাদ দিন' },
                                            ] as const).map((item) => (
                                                <label
                                                    key={item.key}
                                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-100 text-xs font-bold text-slate-800 cursor-pointer"
                                                >
                                                    <span>{item.label}</span>
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean((formData as any)[item.key])}
                                                        onChange={e => handleChange(item.key, e.target.checked)}
                                                        className="rounded text-brand-600 focus:ring-brand-500"
                                                    />
                                                </label>
                                            ))}
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                                            <span className="text-[11px] text-emerald-900 font-semibold">
                                                📌 যেকোনো বিশেষ ইভেন্টের ফ্রেম ১ নম্বরে রাখতে <strong>/admin/campaigns</strong> থেকে <strong>Pin</strong> বাটন ক্লিক করুন।
                                            </span>
                                            <button
                                                type="submit"
                                                disabled={saving}
                                                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                                            >
                                                {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                                                <span>{saved ? 'সংরক্ষিত হয়েছে!' : saving ? 'সংরক্ষণ হচ্ছে...' : 'হোমপেজ সেটিংস সেভ করুন'}</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 3: Contact & Social Media */}
                            {activeTab === 'contact' && (
                                <div className="space-y-5">
                                    <div className="border-b border-gray-100 pb-3">
                                        <h3 className="text-base font-bold text-gray-900">Contact & Social Links</h3>
                                        <p className="text-xs text-gray-500">Contact details shown in footer and contact page</p>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Support Email</label>
                                            <input
                                                type="email"
                                                value={formData.contact_email}
                                                onChange={e => handleChange('contact_email', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Phone Number</label>
                                            <input
                                                type="text"
                                                value={formData.contact_phone}
                                                onChange={e => handleChange('contact_phone', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                            />
                                        </div>

                                        <div className="space-y-1 md:col-span-2">
                                            <label className="font-bold text-gray-700">Office Location / Address</label>
                                            <input
                                                type="text"
                                                value={formData.contact_address}
                                                onChange={e => handleChange('contact_address', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Facebook Page URL</label>
                                            <input
                                                type="url"
                                                value={formData.social_facebook}
                                                onChange={e => handleChange('social_facebook', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="https://facebook.com/yourpage"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Twitter / X URL</label>
                                            <input
                                                type="url"
                                                value={formData.social_twitter}
                                                onChange={e => handleChange('social_twitter', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="https://x.com/yourhandle"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Instagram URL</label>
                                            <input
                                                type="url"
                                                value={formData.social_instagram}
                                                onChange={e => handleChange('social_instagram', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="https://instagram.com/yourprofile"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">YouTube URL</label>
                                            <input
                                                type="url"
                                                value={formData.social_youtube}
                                                onChange={e => handleChange('social_youtube', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="https://youtube.com/@channel"
                                            />
                                        </div>

                                        <div className="space-y-1 md:col-span-2">
                                            <label className="font-bold text-gray-700">WhatsApp Contact / Link</label>
                                            <input
                                                type="text"
                                                value={formData.social_whatsapp}
                                                onChange={e => handleChange('social_whatsapp', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="+8801700000000 or https://wa.me/..."
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 4: Platform Feature Controls */}
                            {activeTab === 'features' && (
                                <div className="space-y-5">
                                    <div className="border-b border-gray-100 pb-3">
                                        <h3 className="text-base font-bold text-gray-900">Operational & Feature Switches</h3>
                                        <p className="text-xs text-gray-500">Toggle community access, campaign approvals, and security rules</p>
                                    </div>

                                    <div className="space-y-4">
                                        {/* Super Admin Mandatory User Login Control Center */}
                                        <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 pb-3">
                                                <div>
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-black mb-1">
                                                        SUPER ADMIN ACCESS CONTROL
                                                    </span>
                                                    <h4 className="text-sm font-black text-slate-900">ব্যবহারকারী লগইন বাধ্যতামূলক কন্ট্রোল</h4>
                                                    <p className="text-[11px] text-slate-600">
                                                        ১ ক্লিকে অন/অফ করে নিয়ন্ত্রণ করুন লগইন ছাড়া ভিজিটররা সাইট বা কোন কোন টুল ব্যবহার করতে পারবে।
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-emerald-200 shadow-2xs">
                                                    <div>
                                                        <span className="text-xs font-black text-slate-900 block">সব টুল ও ডাউনলোডে লগইন বাধ্যতামূলক (SEO-ফ্রেন্ডলি ★)</span>
                                                        <span className="text-[11px] text-slate-500">ভিজিটররা পেজ দেখতে পারবে, কিন্তু ফ্রেম/নিউজ কার্ড/AI/রিমুভার ব্যবহারে লগইন লাগবে।</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.require_login_for_tools}
                                                            onChange={e => handleChange('require_login_for_tools', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-10 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand-600"></div>
                                                    </label>
                                                </div>

                                                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 shadow-2xs">
                                                    <div>
                                                        <span className="text-xs font-black text-rose-900 block">পুরো সাইটেই লগইন বাধ্যতামূলক (Strict Lock)</span>
                                                        <span className="text-[11px] text-rose-700">চালু করলে লগইন না করা ভিজিটর হোমপেজসহ যেকোনো পেজে ঢুকলেই সরাসরি লগইন পেজে যাবে।</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.require_login_full_site}
                                                            onChange={e => handleChange('require_login_full_site', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-10 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Per-Module Selective Login Controls */}
                                            <div className="space-y-2">
                                                <div className="text-[11px] font-extrabold text-emerald-900">
                                                    আলাদা মডিউল অনুযায়ী লগইন বাধ্যতামূলক করুন {formData.require_login_for_tools || formData.require_login_full_site ? '(মাস্টার লক চালু থাকায় সবগুলো সক্রিয় আছে)' : '(যেকোনোটি আলাদা অন/অফ করুন)'}:
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                                    {([
                                                        { key: 'require_login_frame_editor', label: 'ফটো ফ্রেম এডিটর ও ডাউনলোড' },
                                                        { key: 'require_login_news_card', label: 'নিউজ ফটো কার্ড ও রিল মেকার' },
                                                        { key: 'require_login_daily_card', label: 'ডেইলি রেডি কার্ড (৬৪ জেলা)' },
                                                        { key: 'require_login_ai_studio', label: 'AI স্টুডিও, পোস্টার ও চ্যাটবট' },
                                                        { key: 'require_login_bg_remover', label: 'AI ব্যাকগ্রাউন্ড রিমুভার' },
                                                        { key: 'require_login_resources', label: 'ডিজাইন রিসোর্স ডাউনলোড' },
                                                        { key: 'require_login_utility_tools', label: '১২+ ইউটিলিটি টুলস ও পোল ভোট' },
                                                    ] as const).map((mod) => {
                                                        const lockedByMaster = formData.require_login_for_tools || formData.require_login_full_site;
                                                        const checked = lockedByMaster || Boolean((formData as any)[mod.key]);
                                                        return (
                                                            <label
                                                                key={mod.key}
                                                                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                                                                    checked ? 'bg-white border-brand-400 text-slate-900' : 'bg-white/70 border-emerald-100 text-slate-600'
                                                                }`}
                                                            >
                                                                <span className="truncate">{mod.label}</span>
                                                                <input
                                                                    type="checkbox"
                                                                    disabled={lockedByMaster}
                                                                    checked={checked}
                                                                    onChange={e => handleChange(mod.key, e.target.checked)}
                                                                    className="rounded text-brand-600 focus:ring-brand-500 disabled:opacity-60"
                                                                />
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div>
                                                <label className="text-[11px] font-extrabold text-slate-700 block mb-1">
                                                    লগইন পেজে প্রদর্শিত কাস্টম নোটিশ বার্তা
                                                </label>
                                                <input
                                                    type="text"
                                                    value={formData.require_login_message}
                                                    onChange={e => handleChange('require_login_message', e.target.value)}
                                                    placeholder="এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।"
                                                    className="w-full p-2.5 rounded-xl border border-emerald-200 bg-white text-xs font-semibold"
                                                />
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                                                <span className="text-[11px] text-emerald-900 font-semibold">
                                                    💡 লগইন লক পরীক্ষা করতে নতুন Incognito ট্যাবে বা লগআউট করে সাইট ভিজিট করুন।
                                                </span>
                                                <button
                                                    type="submit"
                                                    disabled={saving}
                                                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                                                >
                                                    {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                                                    <span>{saved ? 'সংরক্ষিত হয়েছে!' : saving ? 'সংরক্ষণ হচ্ছে...' : 'লগইন কন্ট্রোল সেভ করুন'}</span>
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                            <div>
                                                <span className="text-xs font-bold text-gray-900 block">Allow Guest Photo Downloads</span>
                                                <span className="text-[11px] text-gray-500">Supporters can personalize and download frames without registering an account</span>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.allow_guest_downloads}
                                                    onChange={e => handleChange('allow_guest_downloads', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                            </label>
                                        </div>

                                        <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                            <div>
                                                <span className="text-xs font-bold text-gray-900 block">Require Admin Campaign Approval</span>
                                                <span className="text-[11px] text-gray-500">When enabled, newly created user campaigns stay in 'Pending' until approved by admin</span>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.require_campaign_approval}
                                                    onChange={e => handleChange('require_campaign_approval', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                            </label>
                                        </div>

                                        {/* Quick Link to Dedicated Social Auth Tab */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
                                            <div>
                                                <span className="text-xs font-extrabold text-gray-900 block">
                                                    Google, One Tap অটো-লগইন ও Facebook Login
                                                </span>
                                                <span className="text-[11px] text-gray-600">
                                                    Client ID, App Secret, টগল এবং Callback URL নিয়ন্ত্রণ করতে নিচের বাটনে ক্লিক করুন
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('social')}
                                                className="px-3.5 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold shadow-xs shrink-0"
                                            >
                                                Google ও FB সেটিংস খুলুন →
                                            </button>
                                        </div>

                                        <div className="flex items-center justify-between p-4 rounded-2xl bg-red-50/60 border border-red-100">
                                            <div>
                                                <span className="text-xs font-bold text-red-900 block">Site Maintenance Mode Notice</span>
                                                <span className="text-[11px] text-red-700">Display a scheduled maintenance notification to all visitors</span>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.maintenance_mode}
                                                    onChange={e => handleChange('maintenance_mode', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-600"></div>
                                            </label>
                                        </div>

                                        {/* Twibbonize & Campaign Advanced Features Section */}
                                        <div className="pt-6 border-t border-gray-200/80">
                                            <div className="mb-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-violet-100 text-violet-800 rounded-md">
                                                        Twibbonize Suite
                                                    </span>
                                                    <h4 className="text-sm font-extrabold text-gray-900">Advanced Campaign & Sharing Controls</h4>
                                                </div>
                                                <p className="text-xs text-gray-500 mt-0.5">Control smart captions, QR code generators, multi-frames, and attribution watermarking</p>
                                            </div>

                                            <div className="space-y-4">
                                                {/* Smart Captions */}
                                                <div className="p-4 rounded-2xl bg-gradient-to-r from-violet-50/50 to-indigo-50/50 border border-violet-100/80 space-y-3">
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Smart Captions & 1-Click Social Sharing</span>
                                                            <span className="text-[11px] text-gray-500">Allow campaign creators to provide default captions & hashtags for supporters to copy</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.enable_campaign_captions}
                                                                onChange={e => handleChange('enable_campaign_captions', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="text-[11px] font-bold text-gray-700">Default Global Hashtags</label>
                                                        <input
                                                            type="text"
                                                            value={formData.default_campaign_hashtags}
                                                            onChange={e => handleChange('default_campaign_hashtags', e.target.value)}
                                                            className="w-full p-2 rounded-xl border border-gray-200 text-xs bg-white"
                                                            placeholder="#ATRBD #Campaign #ProfileFrame"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Instant QR Code Sharing */}
                                                <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                    <div>
                                                        <span className="text-xs font-bold text-gray-900 block">Instant QR Code Generator</span>
                                                        <span className="text-[11px] text-gray-500">Provide high-resolution scannable QR Code download on campaign pages for event posters</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.enable_qr_code_sharing}
                                                            onChange={e => handleChange('enable_qr_code_sharing', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                    </label>
                                                </div>

                                                {/* Multi-Frame Campaigns */}
                                                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-3">
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Allow Multi-Frame Variations per Campaign</span>
                                                            <span className="text-[11px] text-gray-500">Enable creators to upload multiple frame variations (e.g. Speaker/Attendee, Male/Female)</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.allow_multi_frame_campaigns}
                                                                onChange={e => handleChange('allow_multi_frame_campaigns', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    <div className="flex items-center gap-3">
                                                        <label className="text-[11px] font-bold text-gray-700 whitespace-nowrap">Max Frames Allowed Per Campaign:</label>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            max={10}
                                                            value={formData.max_frames_per_campaign}
                                                            onChange={e => handleChange('max_frames_per_campaign', parseInt(e.target.value) || 1)}
                                                            className="w-24 p-1.5 rounded-xl border border-gray-200 text-xs bg-white text-center font-bold"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Attribution Watermark */}
                                                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-3">
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Canvas Export Watermark</span>
                                                            <span className="text-[11px] text-gray-500">Stamp subtle branding watermark onto generated photos on download</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.enable_watermark}
                                                                onChange={e => handleChange('enable_watermark', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    {formData.enable_watermark && (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                                            <div className="space-y-1">
                                                                <label className="text-[11px] font-bold text-gray-700">Watermark Text</label>
                                                                <input
                                                                    type="text"
                                                                    value={formData.watermark_text}
                                                                    onChange={e => handleChange('watermark_text', e.target.value)}
                                                                    className="w-full p-2 rounded-xl border border-gray-200 text-xs bg-white"
                                                                    placeholder="ATRBD"
                                                                />
                                                            </div>

                                                            <div className="space-y-1">
                                                                <label className="text-[11px] font-bold text-gray-700">Watermark Position</label>
                                                                <select
                                                                    value={formData.watermark_position}
                                                                    onChange={e => handleChange('watermark_position', e.target.value)}
                                                                    className="w-full p-2 rounded-xl border border-gray-200 text-xs bg-white"
                                                                >
                                                                    <option value="bottom_right">Bottom Right Corner</option>
                                                                    <option value="bottom_left">Bottom Left Corner</option>
                                                                    <option value="top_right">Top Right Corner</option>
                                                                </select>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* External Action Links */}
                                                <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                    <div>
                                                        <span className="text-xs font-bold text-gray-900 block">External Action Links (Petition, Donation, RSVP)</span>
                                                        <span className="text-[11px] text-gray-500">Allow creators to attach an external donation or registration button to their campaigns</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.enable_external_action_links}
                                                            onChange={e => handleChange('enable_external_action_links', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                            {/* Gamification, Portfolio, Batch & Community Controls */}
                                            <div className="pt-6 border-t border-gray-200/80">
                                                <div className="mb-4">
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-800 rounded-md">
                                                            Gamification & Portfolio
                                                        </span>
                                                        <h4 className="text-sm font-extrabold text-gray-900">Gamification, Portfolio & Batch Controls</h4>
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-0.5">Badges, points, levels, and portfolio management</p>
                                                </div>

                                                <div className="space-y-4">
                                                    {/* Badges Enabled */}
                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Badge System</span>
                                                            <span className="text-[11px] text-gray-500">Enable/disable badge system for campaign achievements</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.badges_enabled}
                                                                onChange={e => handleChange('badges_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    {/* Active Points System */}
                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Active Points System</span>
                                                            <span className="text-[11px] text-gray-500">Track points for supporter interactions</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.points_system_enabled}
                                                                onChange={e => handleChange('points_system_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                        <div className="ml-4 text-right">
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                max={100}
                                                                value={formData.default_badge_points}
                                                                onChange={e => handleChange('default_badge_points', parseInt(e.target.value) || 10)}
                                                                className="w-24 p-1.5 rounded-xl border border-gray-200 text-xs bg-white text-center font-bold"
                                                                placeholder="10"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Level System */}
                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Level System</span>
                                                            <span className="text-[11px] text-gray-500">Enable level progression for badge accumulation</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.level_system_enabled}
                                                                onChange={e => handleChange('level_system_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                        <div className="ml-4 text-right">
                                                            <input
                                                                type="number"
                                                                min={1}
                                                                max={50}
                                                                value={formData.max_level}
                                                                onChange={e => handleChange('max_level', parseInt(e.target.value) || 10)}
                                                                className="w-24 p-1.5 rounded-xl border border-gray-200 text-xs bg-white text-center font-bold"
                                                                placeholder="10"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Achievement Tracking */}
                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Achievement Tracking</span>
                                                            <span className="text-[11px] text-gray-500">Track and display user achievements</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.achievement_tracking_enabled}
                                                                onChange={e => handleChange('achievement_tracking_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Premium Portfolio Controls */}
                                            <div className="pt-4 border-t border-gray-200/80">
                                                <div className="space-y-3">
                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Premium Portfolio</span>
                                                            <span className="text-[11px] text-gray-500">Enable premium profile features</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.premium_portfolio_enabled}
                                                                onChange={e => handleChange('premium_portfolio_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Portfolio Bio</span>
                                                            <span className="text-[11px] text-gray-500">Allow supporters to add a bio description</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.portfolio_bio_enabled}
                                                                onChange={e => handleChange('portfolio_bio_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="text-[11px] font-bold text-gray-700 whitespace-nowrap">Bio Placeholder:</label>
                                                        <input
                                                            type="text"
                                                            value={formData.portfolio_bio_placeholder}
                                                            onChange={e => handleChange('portfolio_bio_placeholder', e.target.value)}
                                                            className="w-full p-2 rounded-xl border border-gray-200 bg-white text-xs"
                                                            placeholder="আমার সম্পর্কে কিছু লিখুন..."
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Batch Processing Controls */}
                                            <div className="pt-4 border-t border-gray-200/80">
                                                <div className="space-y-3">
                                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                        <div>
                                                            <span className="text-xs font-bold text-gray-900 block">Batch Processing</span>
                                                            <span className="text-[11px] text-gray-500">Process multiple campaigns at once</span>
                                                        </div>
                                                        <label className="relative inline-flex items-center cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.batch_processing_enabled}
                                                                onChange={e => handleChange('batch_processing_enabled', e.target.checked)}
                                                                className="sr-only peer"
                                                            />
                                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                        </label>
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="text-[11px] font-bold text-gray-700 whitespace-nowrap">Batch Queue Size:</label>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            max={50}
                                                            value={formData.batch_queue_size}
                                                            onChange={e => handleChange('batch_queue_size', parseInt(e.target.value) || 10)}
                                                            className="w-24 p-1.5 rounded-xl border border-gray-200 text-xs bg-white text-center font-bold"
                                                            placeholder="10"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Community Showcase Controls */}
                                            <div className="pt-4 border-t border-gray-200/80">
                                                <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                    <div>
                                                        <span className="text-xs font-bold text-gray-900 block">Community Showcase</span>
                                                        <span className="text-[11px] text-gray-500">Enable community feed display</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.community_showcase_enabled}
                                                            onChange={e => handleChange('community_showcase_enabled', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Custom Fonts & Element Library */}
                                            <div className="pt-4 border-t border-gray-200/80">
                                                <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                    <div>
                                                        <span className="text-xs font-bold text-gray-900 block">Custom Fonts & Elements</span>
                                                        <span className="text-[11px] text-gray-500">Access additional fonts and design elements</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.custom_fonts_enabled}
                                                            onChange={e => handleChange('custom_fonts_enabled', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                    </label>
                                                </div>

                                                <div className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                    <div>
                                                        <span className="text-xs font-bold text-gray-900 block">Element Library</span>
                                                        <span className="text-[11px] text-gray-500">Enable element library for drag-and-drop components</span>
                                                    </div>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.element_library_enabled}
                                                            onChange={e => handleChange('element_library_enabled', e.target.checked)}
                                                            className="sr-only peer"
                                                        />
                                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Module Master Controls */}
                                            <div className="pt-6 border-t border-gray-200/80 space-y-3">
                                                <div>
                                                    <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 rounded-md">
                                                        Module Switches
                                                    </span>
                                                    <h4 className="text-sm font-extrabold text-gray-900 mt-1">প্ল্যাটফর্ম মডিউল মাস্টার কন্ট্রোল</h4>
                                                    <p className="text-xs text-gray-500">যেকোনো মডিউল ১ ক্লিকে পাবলিক ইউজারদের জন্য চালু বা বন্ধ করুন</p>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {[
                                                        { key: 'news_card_enabled', title: 'নিউজ ফটোকার্ড স্টুডিও', desc: '/news-card' },
                                                        { key: 'daily_card_enabled', title: '৬৪ জেলার ডেইলি কার্ড', desc: '/daily-card' },
                                                        { key: 'utility_tools_enabled', title: 'ইউটিলিটি টুলস', desc: '/tools' },
                                                        { key: 'design_resources_enabled', title: 'ডিজাইন রিসোর্স', desc: '/design-resources' },
                                                        { key: 'polls_enabled', title: 'পাবলিক পোল', desc: '/polls' },
                                                        { key: 'tutorials_enabled', title: 'টিউটোরিয়াল ভিডিও', desc: '/tutorials' },
                                                    ].map((mod) => (
                                                        <div key={mod.key} className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-200/70">
                                                            <div className="pr-2">
                                                                <span className="text-xs font-bold text-gray-900 block">{mod.title}</span>
                                                                <span className="text-[11px] text-gray-500">{mod.desc}</span>
                                                            </div>
                                                            <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={Boolean(formData[mod.key])}
                                                                    onChange={e => handleChange(mod.key, e.target.checked)}
                                                                    className="sr-only peer"
                                                                />
                                                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                                                            </label>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Single-Source Control Center Links (Zero Duplication) */}
                                                <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 flex flex-wrap items-center gap-2 text-xs">
                                                    <span className="font-black text-emerald-900">ডেডিকেটেড কন্ট্রোল:</span>
                                                    <a href="/admin/ai" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">AI স্টুডিও</a>
                                                    <a href="/admin/ai-voice" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">বাংলা ভয়েস</a>
                                                    <a href="/admin/social-automation" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">সোশ্যাল ও YouTube</a>
                                                    <a href="/admin/bots" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">TG/WA বট</a>
                                                    <a href="/admin/site-checker" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">সাইট চেকার</a>
                                                    <a href="/admin/sms" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">SMS ও OTP</a>
                                                    <a href="/admin/access-control" className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-bold text-brand-700 hover:bg-brand-50">KYC ও রোল</a>
                                                </div>
                                            </div>
                                </div>
                            )}
                            {activeTab === 'social' && (
                                <div className="space-y-5">
                                    <div className="border-b border-gray-100 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-extrabold text-gray-900">
                                                Google, One Tap অটো-লগইন ও Facebook Login সেটআপ
                                            </h3>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                নিচের ডিরেক্ট লিঙ্ক থেকে ১ ক্লিকেই Google/Meta কনসোলে ঢুকে Client ID ও Secret নিয়ে আসুন, তারপর &quot;Save Settings&quot; চাপুন
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                            <a
                                                href="https://console.cloud.google.com/apis/credentials"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-sm"
                                            >
                                                Google Console
                                                <ExternalLink className="w-3.5 h-3.5" />
                                            </a>
                                            <a
                                                href="https://developers.facebook.com/apps/"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition shadow-sm"
                                            >
                                                Meta Developers
                                                <ExternalLink className="w-3.5 h-3.5" />
                                            </a>
                                        </div>
                                    </div>

                                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5 text-[11px] text-slate-600 leading-relaxed">
                                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-800">সিকিউরিটি নোট:</strong> Google এবং Meta নিরাপত্তার কারণে বাইরের কোনো ওয়েবসাইটকে অটোমেটিক Client ID/Secret টানতে দেয় না। তাই আপনার সুবিধার জন্য নিচে প্রতিটি কার্ডে <strong className="text-slate-800">অফিসিয়াল ডিরেক্ট লিঙ্ক</strong> ও <strong className="text-slate-800">১-ক্লিক কপি URL</strong> দেওয়া হয়েছে।
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                        {/* Google Auth Box */}
                                        <div className="p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <span className="text-xs font-extrabold text-gray-900 block">Google Social Login</span>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${socialAuthStatus?.google_configured ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                                                            {socialAuthStatus?.google_configured ? 'কনফিগার করা আছে (সক্রিয়)' : 'Client ID / Secret প্রয়োজন'}
                                                        </span>
                                                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-slate-600">
                                                            {socialAuthStatus?.google_source === 'database'
                                                                ? 'উৎস: Settings (DB)'
                                                                : socialAuthStatus?.google_source === 'env'
                                                                    ? 'উৎস: সার্ভার .env'
                                                                    : 'উৎস: সেট করা নেই'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.google_login_enabled}
                                                        onChange={e => handleChange('google_login_enabled', e.target.checked)}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                                                </label>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white border border-emerald-100">
                                                <div>
                                                    <span className="text-[11px] font-bold text-gray-800 block">Google One Tap (অটো-লগইন)</span>
                                                    <span className="text-[10px] text-gray-500">ভিজিটরের ব্রাউজারে Google লগইন থাকলে অটো পপআপ</span>
                                                </div>
                                                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.google_one_tap_enabled}
                                                        onChange={e => handleChange('google_one_tap_enabled', e.target.checked)}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                                                </label>
                                            </div>

                                            {socialAuthStatus?.effective_google_client_id && (
                                                <div className="text-[10px] text-emerald-800 bg-white border border-emerald-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                                                    <span className="font-bold shrink-0">সক্রিয় Client ID:</span>
                                                    <span className="font-mono truncate">{socialAuthStatus.effective_google_client_id}</span>
                                                </div>
                                            )}

                                            {socialAuthStatus?.is_super_admin ? (
                                                <div className="space-y-2 pt-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <label className="text-[11px] font-bold text-slate-700">Google Client ID</label>
                                                        <a
                                                            href="https://console.cloud.google.com/apis/credentials/oauthclient"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-800 underline"
                                                        >
                                                            Client ID তৈরি/খুঁজুন
                                                            <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={formData.google_client_id}
                                                        onChange={e => handleChange('google_client_id', e.target.value)}
                                                        placeholder="xxxx-yyyy.apps.googleusercontent.com"
                                                        className="w-full rounded-xl border-gray-200 text-xs bg-white font-mono"
                                                    />
                                                    {formData.google_client_id.trim() !== '' && !formData.google_client_id.trim().endsWith('.apps.googleusercontent.com') && (
                                                        <p className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                                                            টিপস: Google Client ID সাধারণত <span className="font-mono">.apps.googleusercontent.com</span> দিয়ে শেষ হয়।
                                                        </p>
                                                    )}
                                                    <label className="text-[11px] font-bold text-slate-700 block pt-1">Google Client Secret</label>
                                                    <input
                                                        type="password"
                                                        value={formData.google_client_secret}
                                                        onChange={e => handleChange('google_client_secret', e.target.value)}
                                                        placeholder={socialAuthStatus?.has_google_secret ? 'Secret সংরক্ষিত আছে (বদলাতে চাইলে নতুন দিন)' : 'GOCSPX-...'}
                                                        className="w-full rounded-xl border-gray-200 text-xs bg-white font-mono"
                                                    />
                                                </div>
                                            ) : (
                                                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-semibold">
                                                    Client ID / Secret শুধু Super Admin পরিবর্তন করতে পারবেন।
                                                </p>
                                            )}

                                            {socialAuthStatus?.site_origin && (
                                                <div className="space-y-1 pt-1">
                                                    <span className="text-[10px] font-bold text-slate-600 block">
                                                        Authorized JavaScript Origin (One Tap ও OAuth-এর জন্য):
                                                    </span>
                                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-700 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                                                        <span className="truncate flex-1 font-mono">{socialAuthStatus.site_origin}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopySocialValue('site_origin', socialAuthStatus.site_origin)}
                                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800 font-bold shrink-0 transition"
                                                            title="JavaScript Origin কপি করুন"
                                                        >
                                                            {copiedSocialKey === 'site_origin' ? (
                                                                <>
                                                                    <Check className="w-3 h-3 text-emerald-600" />
                                                                    <span className="text-emerald-700">কপি হয়েছে</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Copy className="w-3 h-3" />
                                                                    <span>কপি</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            {socialAuthStatus?.google_callback_url && (
                                                <div className="space-y-1">
                                                    <span className="text-[10px] font-bold text-slate-600 block">
                                                        Authorized Redirect URI (Google Cloud Console-এ দিন):
                                                    </span>
                                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-700 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                                                        <span className="truncate flex-1 font-mono">{socialAuthStatus.google_callback_url}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopySocialValue('google_callback', socialAuthStatus.google_callback_url)}
                                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800 font-bold shrink-0 transition"
                                                            title="Redirect URI কপি করুন"
                                                        >
                                                            {copiedSocialKey === 'google_callback' ? (
                                                                <>
                                                                    <Check className="w-3 h-3 text-emerald-600" />
                                                                    <span className="text-emerald-700">কপি হয়েছে</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Copy className="w-3 h-3" />
                                                                    <span>কপি</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="p-3 rounded-xl bg-white border border-emerald-100 space-y-1.5 text-[10px] text-slate-600">
                                                <div className="font-extrabold text-slate-800 flex items-center justify-between gap-2">
                                                    <span>দ্রুত গাইড (৩ ধাপ):</span>
                                                    <a
                                                        href="https://console.cloud.google.com/apis/credentials/consent"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-bold"
                                                    >
                                                        Consent Screen
                                                        <ExternalLink className="w-2.5 h-2.5" />
                                                    </a>
                                                </div>
                                                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                                                    <li>উপরের লিঙ্কে গিয়ে <strong>Web application</strong> টাইপের OAuth Client ID তৈরি করুন (প্রথমবার হলে আগে Consent Screen-এ External দিন)।</li>
                                                    <li><strong>Authorized JavaScript origins</strong>-এ উপরের Origin এবং <strong>Authorized redirect URIs</strong>-এ Redirect URI পেস্ট করুন।</li>
                                                    <li>পাওয়া <strong>Client ID</strong> ও <strong>Client Secret</strong> উপরে বসিয়ে নিচের <strong>Save Settings</strong> চাপুন।</li>
                                                </ol>
                                            </div>
                                        </div>

                                        {/* Facebook Auth Box */}
                                        <div className="p-4 rounded-2xl bg-sky-50/40 border border-sky-200/80 space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <span className="text-xs font-extrabold text-gray-900 block">Facebook Login (Meta OAuth)</span>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${socialAuthStatus?.facebook_configured ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                                                            {socialAuthStatus?.facebook_configured ? 'কনফিগার করা আছে (সক্রিয়)' : 'App ID / Secret প্রয়োজন'}
                                                        </span>
                                                        <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-sky-200 text-slate-600">
                                                            {socialAuthStatus?.facebook_source === 'database'
                                                                ? 'উৎস: Settings (DB)'
                                                                : socialAuthStatus?.facebook_source === 'social_automation'
                                                                    ? 'উৎস: সোশ্যাল অটোমেশন'
                                                                    : socialAuthStatus?.facebook_source === 'env'
                                                                        ? 'উৎস: সার্ভার .env'
                                                                        : 'উৎস: সেট করা নেই'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.facebook_login_enabled}
                                                        onChange={e => handleChange('facebook_login_enabled', e.target.checked)}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                                                </label>
                                            </div>

                                            <div className="text-[11px] text-slate-600 bg-white border border-sky-100 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                                <span>
                                                    ফাঁকা রাখলে <strong className="text-slate-800">সোশ্যাল অটোমেশন</strong>-এ সেভ করা Meta App ID ও Secret স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।
                                                </span>
                                                <a
                                                    href="/admin/social-automation"
                                                    className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:underline shrink-0"
                                                >
                                                    সোশ্যাল অটোমেশন খুলুন →
                                                </a>
                                            </div>

                                            {socialAuthStatus?.effective_facebook_app_id && (
                                                <div className="text-[10px] text-blue-800 bg-white border border-sky-100 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                                                    <span className="font-bold shrink-0">সক্রিয় App ID:</span>
                                                    <span className="font-mono truncate">{socialAuthStatus.effective_facebook_app_id}</span>
                                                </div>
                                            )}

                                            {socialAuthStatus?.is_super_admin && (
                                                <div className="space-y-2 pt-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <label className="text-[11px] font-bold text-slate-700">Facebook App ID (ঐচ্ছিক)</label>
                                                        <a
                                                            href="https://developers.facebook.com/apps/"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 hover:text-blue-800 underline"
                                                        >
                                                            App ID দেখুন
                                                            <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={formData.facebook_app_id}
                                                        onChange={e => handleChange('facebook_app_id', e.target.value)}
                                                        placeholder="Meta App ID লিখুন (সংখ্যা)"
                                                        className="w-full rounded-xl border-gray-200 text-xs bg-white font-mono"
                                                    />
                                                    {formData.facebook_app_id.trim() !== '' && !/^\d{8,24}$/.test(formData.facebook_app_id.trim()) && (
                                                        <p className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                                                            টিপস: Facebook App ID সাধারণত শুধুমাত্র সংখ্যা (যেমন <span className="font-mono">123456789012345</span>) হয়ে থাকে।
                                                        </p>
                                                    )}
                                                    <label className="text-[11px] font-bold text-slate-700 block pt-1">Facebook App Secret (ঐচ্ছিক)</label>
                                                    <input
                                                        type="password"
                                                        value={formData.facebook_app_secret}
                                                        onChange={e => handleChange('facebook_app_secret', e.target.value)}
                                                        placeholder={socialAuthStatus?.has_facebook_secret ? 'Secret সংরক্ষিত আছে (বদলাতে চাইলে নতুন দিন)' : 'Meta App Secret লিখুন'}
                                                        className="w-full rounded-xl border-gray-200 text-xs bg-white font-mono"
                                                    />
                                                </div>
                                            )}

                                            {socialAuthStatus?.facebook_callback_url && (
                                                <div className="space-y-1 pt-1">
                                                    <span className="text-[10px] font-bold text-slate-600 block">
                                                        Valid OAuth Redirect URI (Meta App-এ দিন):
                                                    </span>
                                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-700 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                                                        <span className="truncate flex-1 font-mono">{socialAuthStatus.facebook_callback_url}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopySocialValue('facebook_callback', socialAuthStatus.facebook_callback_url)}
                                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-blue-800 font-bold shrink-0 transition"
                                                            title="Redirect URI কপি করুন"
                                                        >
                                                            {copiedSocialKey === 'facebook_callback' ? (
                                                                <>
                                                                    <Check className="w-3 h-3 text-emerald-600" />
                                                                    <span className="text-emerald-700">কপি হয়েছে</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Copy className="w-3 h-3" />
                                                                    <span>কপি</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="p-3 rounded-xl bg-white border border-sky-100 space-y-1.5 text-[10px] text-slate-600">
                                                <div className="font-extrabold text-slate-800 flex items-center justify-between gap-2">
                                                    <span>দ্রুত গাইড (৩ ধাপ):</span>
                                                    <a
                                                        href="https://developers.facebook.com/apps/create/"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-blue-700 hover:underline font-bold"
                                                    >
                                                        নতুন Meta App তৈরি
                                                        <ExternalLink className="w-2.5 h-2.5" />
                                                    </a>
                                                </div>
                                                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                                                    <li>Meta Developers থেকে আপনার App-এ যান অথবা <strong>Facebook Login</strong> ইউজ-কেস দিয়ে নতুন App খুলুন।</li>
                                                    <li>বাম মেনু থেকে <strong>App settings &rarr; Basic</strong>-এ গিয়ে <strong>App ID</strong> ও <strong>App secret</strong> কপি করে এখানে (অথবা সোশ্যাল অটোমেশনে) বসান।</li>
                                                    <li><strong>Facebook Login &rarr; Settings</strong>-এ উপরের Redirect URI বসিয়ে Save করুন এবং App-টি <strong>Live</strong> মোডে নিন।</li>
                                                </ol>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 flex items-center justify-between gap-3 text-xs">
                                        <span className="font-bold text-slate-800">মোবাইল SMS OTP লগইন কন্ট্রোল:</span>
                                        <a href="/admin/sms" className="px-3 py-1 rounded-full bg-white border border-emerald-200 font-extrabold text-brand-700 hover:bg-brand-50">
                                            SMS ও OTP সেন্টার →
                                        </a>
                                    </div>
                                </div>
                            )}
                            {activeTab === 'seo' && (
                                <SeoStudioTab
                                    formData={formData}
                                    handleChange={handleChange}
                                    seoAudit={seoAudit}
                                />
                            )}

                            {/* TAB: AI Studio & Chatbot Assistant */}
                            {activeTab === 'ai' && (
                                <div className="space-y-6 animate-in fade-in duration-200">
                                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <div className="text-xs font-black text-emerald-950">✨ নতুন একীভূত ATRBD AI কন্ট্রোল সেন্টার চালু হয়েছে!</div>
                                            <p className="text-[11px] text-emerald-800 mt-0.5">
                                                Gemini মডেল, ১-ক্লিক API টেস্ট, ক্যাপশন ও হেডলাইন AI, সাইট নলেজ বেস এবং লাইভ চ্যাট লগ এক জায়গা থেকে কন্ট্রোল করুন।
                                            </p>
                                        </div>
                                        <a href="/admin/ai" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs shrink-0">
                                            AI কন্ট্রোল সেন্টারে যান →
                                        </a>
                                    </div>

                                    <div className="border-b border-gray-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                                                <Sparkles className="w-4 h-4 text-purple-600" />
                                                <span>AI Studio & Conversational Assistant Controls</span>
                                            </h3>
                                            <p className="text-xs text-gray-500">Configure AI chat widget, search suggestions, Gemini API, and auto-frame compositing</p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold inline-block self-start sm:self-auto ${
                                            formData.ai_assistant_enabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                                        }`}>
                                            {formData.ai_assistant_enabled ? '● AI System Active' : '○ AI Disabled'}
                                        </span>
                                    </div>

                                    {/* Master Toggles Grid */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {/* Master Switch */}
                                        <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 flex flex-col justify-between space-y-2">
                                            <div>
                                                <span className="text-xs font-bold text-purple-900 block">AI System Master Switch</span>
                                                <p className="text-[11px] text-purple-700 mt-0.5">Master toggle to enable or completely disable all AI features site-wide.</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer pt-2">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.ai_assistant_enabled}
                                                    onChange={e => handleChange('ai_assistant_enabled', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[10px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                                                <span className="ml-3 text-xs font-bold text-gray-700">
                                                    {formData.ai_assistant_enabled ? 'Enabled (চালু)' : 'Disabled (বন্ধ)'}
                                                </span>
                                            </label>
                                        </div>

                                        {/* Floating Chat Widget Switch */}
                                        <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-100 flex flex-col justify-between space-y-2">
                                            <div>
                                                <span className="text-xs font-bold text-blue-900 block">Floating Chat Bubble</span>
                                                <p className="text-[11px] text-blue-700 mt-0.5">Show/hide floating interactive AI chat icon on all public pages.</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer pt-2">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.ai_chat_widget_enabled}
                                                    onChange={e => handleChange('ai_chat_widget_enabled', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[10px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                                                <span className="ml-3 text-xs font-bold text-gray-700">
                                                    {formData.ai_chat_widget_enabled ? 'Active (অন)' : 'Hidden (বন্ধ)'}
                                                </span>
                                            </label>
                                        </div>

                                        {/* Dedicated Page Switch */}
                                        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-100 flex flex-col justify-between space-y-2">
                                            <div>
                                                <span className="text-xs font-bold text-amber-900 block">Dedicated /ai-studio Page</span>
                                                <p className="text-[11px] text-amber-700 mt-0.5">Enable standalone full-screen conversational AI Studio route and nav link.</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer pt-2">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.ai_studio_page_enabled}
                                                    onChange={e => handleChange('ai_studio_page_enabled', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[10px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                                                <span className="ml-3 text-xs font-bold text-gray-700">
                                                    {formData.ai_studio_page_enabled ? 'Accessible (অন)' : 'Disabled (বন্ধ)'}
                                                </span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Bot Identity & Welcome Messages */}
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
                                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">AI Assistant Identity & Messages</h4>
                                        
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                            <div className="space-y-1">
                                                <label className="font-bold text-gray-700">AI Assistant Name (English)</label>
                                                <input
                                                    type="text"
                                                    value={formData.ai_bot_name}
                                                    onChange={e => handleChange('ai_bot_name', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl border border-gray-200 text-xs"
                                                    placeholder="ATRBD AI"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="font-bold text-gray-700">সহকারীর নাম (বাংলা)</label>
                                                <input
                                                    type="text"
                                                    value={formData.ai_bot_name_bn}
                                                    onChange={e => handleChange('ai_bot_name_bn', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl border border-gray-200 text-xs"
                                                    placeholder="এটিআর বিডি এআই"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                            <div className="space-y-1">
                                                <label className="font-bold text-gray-700">স্বাগতম বার্তা (বাংলা)</label>
                                                <textarea
                                                    rows={2}
                                                    value={formData.ai_welcome_message_bn}
                                                    onChange={e => handleChange('ai_welcome_message_bn', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl border border-gray-200 text-xs"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="font-bold text-gray-700">Welcome Message (English)</label>
                                                <textarea
                                                    rows={2}
                                                    value={formData.ai_welcome_message_en}
                                                    onChange={e => handleChange('ai_welcome_message_en', e.target.value)}
                                                    className="w-full p-2.5 rounded-xl border border-gray-200 text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1 text-xs">
                                            <label className="font-bold text-gray-700">কুইক সার্চ সাজেশন (এক লাইনে একটি করে প্রম্পট লিখুন)</label>
                                            <textarea
                                                rows={4}
                                                value={formData.ai_suggestions}
                                                onChange={e => handleChange('ai_suggestions', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200 font-mono text-xs"
                                                placeholder="বিজয় দিবসের ফ্রেম&#10;জন্মদিনের শুভেচ্ছা ফ্রেম&#10;মাহফিল নোটিশ পোস্টার"
                                            />
                                            <p className="text-[11px] text-gray-400">এই সাজেশনগুলো চ্যাটবট ওপেন করলে ব্যবহারকারীর সামনে দ্রুত ক্লিকের জন্য ভেসে উঠবে।</p>
                                        </div>
                                    </div>

                                    {/* Unified Control Center Links & Quick Switches */}
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">AI Processing &amp; Smart Features</h4>
                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                    মাল্টি-প্রোভাইডার API Key, মডেল রাউটিং, কস্ট ও লগ রিপোর্ট <strong className="text-slate-700">AI কন্ট্রোল সেন্টার</strong> থেকে ম্যানেজ করুন।
                                                </p>
                                            </div>
                                            <a
                                                href="/admin/ai"
                                                className="px-3.5 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold shadow-xs shrink-0"
                                            >
                                                AI কন্ট্রোল সেন্টার খুলুন →
                                            </a>
                                        </div>

                                        {/* Auto-Centering Switch */}
                                        <div className="pt-2 border-t border-gray-200/60 flex items-center justify-between">
                                            <div>
                                                <span className="text-xs font-bold text-gray-800 block">AI Auto-Center &amp; Smart Fitting</span>
                                                <p className="text-[11px] text-gray-500">স্বয়ংক্রিয়ভাবে ব্যবহারকারীর আপলোড করা ছবি ও মুখমণ্ডল ফ্রেমের নির্দিষ্ট স্লটে কেন্দ্রস্থ করবে।</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.ai_auto_center_enabled}
                                                    onChange={e => handleChange('ai_auto_center_enabled', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                                            </label>
                                        </div>

                                        {/* AI Background Removal Master Switch */}
                                        <div className="pt-3 border-t border-gray-200/60 flex items-center justify-between">
                                            <div>
                                                <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                                                    <span>AI Background Removal &amp; Studio</span>
                                                    <span className="text-[10px] bg-purple-100 text-purple-700 font-extrabold px-1.5 py-0.5 rounded">WASM AI</span>
                                                </span>
                                                <p className="text-[11px] text-gray-500 mt-0.5">ফটো এডিটরে ১-ক্লিক এআই ব্যাকগ্রাউন্ড রিমুভার এবং ব্যাকড্রপ স্টুডিও (কালার, গ্রেডিয়েন্ট, সিন, বোকেহ ব্লার) চালু বা বন্ধ রাখুন।</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.enable_ai_bg_removal}
                                                    onChange={e => handleChange('enable_ai_bg_removal', e.target.checked)}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                                            </label>
                                        </div>

                                        {/* Super Admin SMS OTP Verification Control */}
                                        <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 flex flex-wrap items-center justify-between gap-3 mt-4">
                                            <div>
                                                <h4 className="text-xs font-bold text-slate-900">SMS OTP মোবাইল ভেরিফিকেশন (BulkSMSBD)</h4>
                                                <p className="text-[11px] text-slate-500">ব্যবহারকারীদের মোবাইল নম্বর OTP দিয়ে ভেরিফাই চালু/বন্ধ রাখুন; API Key ও Sender ID <strong className="text-indigo-800">SMS সেন্টারে</strong> সেট করুন।</p>
                                            </div>
                                            <div className="flex items-center gap-3 shrink-0">
                                                <a
                                                    href="/admin/sms"
                                                    className="px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold"
                                                >
                                                    SMS সেন্টার →
                                                </a>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.enable_sms_verification}
                                                        onChange={e => handleChange('enable_sms_verification', e.target.checked)}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 6: Static Pages Custom Content */}
                            {activeTab === 'pages' && (
                                <div className="space-y-5">
                                    <div className="border-b border-gray-100 pb-3">
                                        <h3 className="text-base font-bold text-gray-900">Custom Content for Static Pages</h3>
                                        <p className="text-xs text-gray-500">Override default content of About Us, Privacy Policy, and Terms of Service</p>
                                    </div>

                                    <div className="space-y-4 text-xs">
                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">About Us Page Custom Text</label>
                                            <textarea
                                                rows={4}
                                                value={formData.page_about_content}
                                                onChange={e => handleChange('page_about_content', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="Leave empty to use built-in About Us presentation layout."
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Privacy Policy Text</label>
                                            <textarea
                                                rows={5}
                                                value={formData.page_privacy_content}
                                                onChange={e => handleChange('page_privacy_content', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="Leave empty to use default standard privacy clauses."
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="font-bold text-gray-700">Terms of Service Text</label>
                                            <textarea
                                                rows={5}
                                                value={formData.page_terms_content}
                                                onChange={e => handleChange('page_terms_content', e.target.value)}
                                                className="w-full p-2.5 rounded-xl border border-gray-200"
                                                placeholder="Leave empty to use default standard service terms."
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Submit Button */}
                            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                                <span className="text-[11px] text-slate-400 text-center sm:text-left">Changes are saved directly in database settings.</span>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-95 disabled:opacity-50"
                                >
                                    {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                                    <span>{saved ? 'Saved Successfully!' : saving ? 'Saving...' : 'Save Settings'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            {/* HERO SLIDE MODAL (CREATE / EDIT) */}
            {slideModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
                    <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-auto max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95">
                        {/* Header */}
                        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-violet-50 to-indigo-50/40 shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-xs">
                                    <Sparkles className="w-5 h-5 text-amber-300" />
                                </div>
                                <div>
                                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                                        {editingSlide ? 'ইভেন্ট স্লাইড এডিট করুন' : 'নতুন ইভেন্ট স্লাইড তৈরি করুন'}
                                    </h3>
                                    <p className="text-[11px] text-slate-500">হোমপেজের শীর্ষে প্রদর্শিত ছবি ও টেক্সট কাস্টমাইজ করুন</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSlideModalOpen(false)}
                                className="p-1.5 rounded-xl hover:bg-slate-200/60 text-slate-500 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form Body (Scrollable) */}
                        <form onSubmit={handleSaveSlide} className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
                            {/* Super-Admin Visual Frame Picker Banner */}
                            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-700 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
                                        <ShieldCheck className="w-5 h-5 text-amber-300" />
                                    </div>
                                    <div>
                                        <div className="font-black text-xs sm:text-sm flex items-center gap-1.5">
                                            <span>সুপার-অ্যাডমিন ফ্রেম সিলেক্টর</span>
                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 font-extrabold uppercase">Super-Admin</span>
                                        </div>
                                        <p className="text-[11px] text-white/80">প্রকাশিত ক্যাম্পেইনের ফ্রেম লাইব্রেরি থেকে সরাসরি ছবি ও তথ্য নির্বাচন করুন</p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setFramePickerTarget('primary');
                                        setFramePickerOpen(true);
                                    }}
                                    className="px-4 py-2 bg-white text-violet-700 hover:bg-violet-50 font-black rounded-xl text-xs shadow-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all shrink-0 cursor-pointer"
                                >
                                    <Layers className="w-4 h-4 text-violet-600" />
                                    <span>ফ্রেম লাইব্রেরি ব্রাউজ করুন</span>
                                </button>
                            </div>

                            {/* Quick Autofill Dropdown Fallback */}
                            {publishedCampaigns && publishedCampaigns.length > 0 && (
                                <div className="p-2.5 rounded-2xl bg-violet-50/70 border border-violet-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <span className="font-bold text-violet-900 flex items-center gap-1.5 shrink-0">
                                        <span>⚡</span>
                                        <span>ড্রপডাউন থেকে দ্রুত পূরণ:</span>
                                    </span>
                                    <select
                                        onChange={e => e.target.value && handleQuickImportCampaign(e.target.value)}
                                        defaultValue=""
                                        className="py-1.5 px-3 rounded-xl border border-violet-200 bg-white text-xs font-bold text-slate-800 w-full sm:max-w-xs"
                                    >
                                        <option value="">-- প্রকাশিত ক্যাম্পেইন নির্বাচন করুন --</option>
                                        {publishedCampaigns.map(c => (
                                            <option key={c.id} value={c.id}>
                                                {c.title_bn || c.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Image Upload Area & Preview */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="font-bold text-slate-700 block">
                                            প্রধান ফ্রেম/ব্যানার ছবি (Main Frame) *
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFramePickerTarget('primary');
                                                setFramePickerOpen(true);
                                            }}
                                            className="text-[11px] text-violet-600 hover:text-violet-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                        >
                                            <Sparkles className="w-3 h-3" />
                                            <span>গ্যালারি থেকে নিন</span>
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-200 p-1 shrink-0 flex items-center justify-center overflow-hidden relative">
                                            {slideImagePreview ? (
                                                <img
                                                    src={slideImagePreview}
                                                    alt="Preview"
                                                    className="w-full h-full object-contain"
                                                />
                                            ) : (
                                                <ImageIcon className="w-6 h-6 text-slate-400" />
                                            )}
                                        </div>

                                        <div className="flex-1 space-y-1">
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={e => {
                                                    const f = e.target.files?.[0];
                                                    if (f) {
                                                        setSlideImageFile(f);
                                                        setSlideImagePreview(URL.createObjectURL(f));
                                                    }
                                                }}
                                                className="w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-violet-100 file:text-violet-700 hover:file:bg-violet-200"
                                            />
                                            <input
                                                type="text"
                                                placeholder="অথবা ইমেজের পাথ (যেমন: /storage/frames/...)"
                                                value={slideForm.image_url}
                                                onChange={e => {
                                                    setSlideForm(prev => ({ ...prev, image_url: e.target.value }));
                                                    if (!slideImageFile) setSlideImagePreview(e.target.value);
                                                }}
                                                className="w-full p-2 rounded-xl border border-slate-200 text-[11px]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="font-bold text-slate-700 block">
                                            দ্বিতীয় কোলাজ ফ্রেম (Secondary Frame)
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFramePickerTarget('secondary');
                                                setFramePickerOpen(true);
                                            }}
                                            className="text-[11px] text-violet-600 hover:text-violet-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                        >
                                            <Sparkles className="w-3 h-3" />
                                            <span>২য় ফ্রেম বেছে নিন</span>
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-200 p-1 shrink-0 flex items-center justify-center overflow-hidden relative">
                                            {slideSecImagePreview ? (
                                                <img
                                                    src={slideSecImagePreview}
                                                    alt="Secondary Preview"
                                                    className="w-full h-full object-contain"
                                                />
                                            ) : (
                                                <ImageIcon className="w-6 h-6 text-slate-400" />
                                            )}
                                        </div>

                                        <div className="flex-1 space-y-1">
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={e => {
                                                    const f = e.target.files?.[0];
                                                    if (f) {
                                                        setSlideSecImageFile(f);
                                                        setSlideSecImagePreview(URL.createObjectURL(f));
                                                    }
                                                }}
                                                className="w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                                            />
                                            <input
                                                type="text"
                                                placeholder="দ্বিতীয় ফ্রেমের লিংক বা পাথ (ঐচ্ছিক)"
                                                value={slideForm.secondary_image_url}
                                                onChange={e => {
                                                    setSlideForm(prev => ({ ...prev, secondary_image_url: e.target.value }));
                                                    if (!slideSecImageFile) setSlideSecImagePreview(e.target.value);
                                                }}
                                                className="w-full p-2 rounded-xl border border-slate-200 text-[11px]"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Titles: English & Bengali */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">শিরোনাম (বাংলা)</label>
                                    <input
                                        type="text"
                                        placeholder="যেমন: মহান বিজয় দিবস ও জাতীয় উৎসবের ফ্রেম"
                                        value={slideForm.title_bn}
                                        onChange={e => setSlideForm(prev => ({ ...prev, title_bn: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 font-bold"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">Title (English) *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Celebrate Victory Day 2026"
                                        value={slideForm.title}
                                        onChange={e => setSlideForm(prev => ({ ...prev, title: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 font-bold"
                                    />
                                </div>
                            </div>

                            {/* Subtitles: English & Bengali */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">সাবটাইটেল / বিবরণ (বাংলা)</label>
                                    <textarea
                                        rows={2}
                                        placeholder="সংক্ষিপ্ত বিবরণ বা শুভেচ্ছা বার্তা..."
                                        value={slideForm.subtitle_bn}
                                        onChange={e => setSlideForm(prev => ({ ...prev, subtitle_bn: e.target.value }))}
                                        className="w-full p-2 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">Subtitle (English)</label>
                                    <textarea
                                        rows={2}
                                        placeholder="Short description or tagline..."
                                        value={slideForm.subtitle}
                                        onChange={e => setSlideForm(prev => ({ ...prev, subtitle: e.target.value }))}
                                        className="w-full p-2 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                            </div>

                            {/* Badges: Bengali & English */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">ইভেন্ট ব্যাজ (বাংলা)</label>
                                    <input
                                        type="text"
                                        placeholder="যেমন: 🔥 বিশেষ জাতীয় ইভেন্ট"
                                        value={slideForm.badge_text_bn}
                                        onChange={e => setSlideForm(prev => ({ ...prev, badge_text_bn: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">Badge Text (English)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. 🔥 Featured Event"
                                        value={slideForm.badge_text}
                                        onChange={e => setSlideForm(prev => ({ ...prev, badge_text: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200"
                                    />
                                </div>
                            </div>

                            {/* Action Buttons (Primary & Secondary) */}
                            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                                <span className="font-bold text-slate-800 block text-xs">অ্যাকশন বাটন কনফিগারেশন (Buttons & Links)</span>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div className="space-y-1">
                                        <label className="font-bold text-slate-600">বাটন ১ টেক্সট (বাংলা)</label>
                                        <input
                                            type="text"
                                            value={slideForm.cta_text_bn}
                                            onChange={e => setSlideForm(prev => ({ ...prev, cta_text_bn: e.target.value }))}
                                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="font-bold text-slate-600">Button 1 Text (EN)</label>
                                        <input
                                            type="text"
                                            value={slideForm.cta_text}
                                            onChange={e => setSlideForm(prev => ({ ...prev, cta_text: e.target.value }))}
                                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="font-bold text-slate-600">বাটন ১ লিংক (URL)</label>
                                        <input
                                            type="text"
                                            value={slideForm.cta_link}
                                            onChange={e => setSlideForm(prev => ({ ...prev, cta_link: e.target.value }))}
                                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                                    <div className="space-y-1">
                                        <label className="font-bold text-slate-600">বাটন ২ টেক্সট (বাংলা)</label>
                                        <input
                                            type="text"
                                            value={slideForm.secondary_cta_text_bn}
                                            onChange={e => setSlideForm(prev => ({ ...prev, secondary_cta_text_bn: e.target.value }))}
                                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="font-bold text-slate-600">Button 2 Text (EN)</label>
                                        <input
                                            type="text"
                                            value={slideForm.secondary_cta_text}
                                            onChange={e => setSlideForm(prev => ({ ...prev, secondary_cta_text: e.target.value }))}
                                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="font-bold text-slate-600">বাটন ২ লিংক (URL)</label>
                                        <input
                                            type="text"
                                            value={slideForm.secondary_cta_link}
                                            onChange={e => setSlideForm(prev => ({ ...prev, secondary_cta_link: e.target.value }))}
                                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Theme Gradient, Order & Dates */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">কালার থিম (Theme Gradient)</label>
                                    <select
                                        value={slideForm.theme_gradient}
                                        onChange={e => setSlideForm(prev => ({ ...prev, theme_gradient: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 font-bold"
                                    >
                                        <option value="emerald">🟢 Emerald / জাতীয় উৎসব (লাল-সবুজ)</option>
                                        <option value="violet">🟣 Violet / মডার্ন পার্পল</option>
                                        <option value="amber">🟡 Amber / উৎসব ও গোল্ডেন</option>
                                        <option value="crimson">🔴 Crimson / রক্তিম চেতনা</option>
                                        <option value="ocean">🔵 Ocean / শান্ত রয়েল ব্লু</option>
                                        <option value="sunset">🟠 Sunset / ওয়ার্ম সানসেট</option>
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">স্লাইড শুরুর তারিখ (ঐচ্ছিক)</label>
                                    <input
                                        type="date"
                                        value={slideForm.start_date}
                                        onChange={e => setSlideForm(prev => ({ ...prev, start_date: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700">স্লাইড সমাপ্তির তারিখ (ঐচ্ছিক)</label>
                                    <input
                                        type="date"
                                        value={slideForm.end_date}
                                        onChange={e => setSlideForm(prev => ({ ...prev, end_date: e.target.value }))}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                            </div>

                            {/* Active Switch */}
                            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200">
                                <div>
                                    <span className="font-bold text-slate-800 block text-xs">স্লাইডটি এখনই সাইটে চালু রাখুন</span>
                                    <span className="text-[11px] text-slate-500">অন থাকলে হোমপেজের হিরো স্লাইডারে প্রদর্শিত হবে</span>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={slideForm.is_active}
                                        onChange={e => setSlideForm(prev => ({ ...prev, is_active: e.target.checked }))}
                                        className="sr-only peer"
                                    />
                                    <div className="w-10 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                                </label>
                            </div>

                            {/* Footer Submit / Cancel */}
                            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setSlideModalOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-bold transition-all"
                                >
                                    বাতিল
                                </button>
                                <button
                                    type="submit"
                                    disabled={slideSaving}
                                    className="px-6 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-md shadow-violet-500/25 transition-all active:scale-95 disabled:opacity-50"
                                >
                                    {slideSaving ? 'সংরক্ষণ হচ্ছে...' : 'স্লাইড সংরক্ষণ করুন'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* SUPER-ADMIN VISUAL FRAME PICKER MODAL */}
            {framePickerOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
                    <div className="max-w-4xl w-full bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-auto max-h-[92vh] flex flex-col animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-violet-700 via-indigo-700 to-purple-800 text-white shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shadow-xs">
                                    <ShieldCheck className="w-6 h-6 text-amber-300" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-base sm:text-lg font-black tracking-tight">
                                            ভিজ্যুয়াল ফ্রেম লাইব্রেরি (Visual Frame Picker)
                                        </h3>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black uppercase">
                                            Super-Admin
                                        </span>
                                    </div>
                                    <p className="text-xs text-violet-200 mt-0.5">
                                        {framePickerTarget === 'primary' 
                                            ? '👉 স্লাইডের প্রধান ফ্রেম (Primary Frame) নির্বাচন করুন — শিরোনাম ও লিংক স্বয়ংক্রিয়ভাবে পূরণ হবে' 
                                            : '👉 স্লাইডের দ্বিতীয় কোলাজ ফ্রেম (Secondary 3D Frame) নির্বাচন করুন'}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setFramePickerOpen(false)}
                                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Search & Filter Toolbar */}
                        <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    placeholder="ক্যাম্পেইনের নাম বা স্লাগ দিয়ে ফ্রেম খুঁজুন..."
                                    value={frameSearchQuery}
                                    onChange={e => setFrameSearchQuery(e.target.value)}
                                    className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-violet-500"
                                />
                                {frameSearchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setFrameSearchQuery('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Category Filter Pills */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                                <button
                                    type="button"
                                    onClick={() => setFrameCategoryFilter('all')}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                                        frameCategoryFilter === 'all'
                                            ? 'bg-violet-600 text-white shadow-xs'
                                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                >
                                    সকল ক্যাটাগরি
                                </button>
                                {Array.from(new Set(publishedCampaigns.map(c => c.category?.name || c.category?.name_bn).filter(Boolean))).map((catName: any) => (
                                    <button
                                        key={catName}
                                        type="button"
                                        onClick={() => setFrameCategoryFilter(catName)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                                            frameCategoryFilter === catName
                                                ? 'bg-violet-600 text-white shadow-xs'
                                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                        }`}
                                    >
                                        {catName}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Visual Frame Grid (Scrollable) */}
                        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 max-h-[60vh]">
                            {(() => {
                                const filtered = publishedCampaigns.filter(c => {
                                    const q = frameSearchQuery.toLowerCase().trim();
                                    const matchQuery = !q || 
                                        (c.title && c.title.toLowerCase().includes(q)) || 
                                        (c.title_bn && c.title_bn.includes(q)) ||
                                        (c.slug && c.slug.toLowerCase().includes(q));
                                    const cat = c.category?.name || c.category?.name_bn;
                                    const matchCat = frameCategoryFilter === 'all' || cat === frameCategoryFilter;
                                    return matchQuery && matchCat;
                                });

                                if (filtered.length === 0) {
                                    return (
                                        <div className="py-12 text-center space-y-3">
                                            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                                <ImageIcon className="w-6 h-6" />
                                            </div>
                                            <p className="text-sm font-bold text-slate-600">কোনো ফ্রেম পাওয়া যায়নি</p>
                                            <p className="text-xs text-slate-400">অন্য কোনো নাম দিয়ে সার্চ করুন অথবা ফিল্টার পরিবর্তন করুন</p>
                                        </div>
                                    );
                                }

                                return (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {filtered.map(campaign => {
                                            const frames = campaign.frames && campaign.frames.length > 0 
                                                ? campaign.frames 
                                                : [{ id: campaign.id, frame_url: campaign.frame_url || campaign.thumbnail_url }];

                                            return (
                                                <div 
                                                    key={campaign.id}
                                                    className="rounded-2xl border border-slate-200/90 bg-white hover:border-violet-300 hover:shadow-lg transition-all p-3 flex flex-col justify-between space-y-3 group"
                                                >
                                                    {/* Frame Thumbnail Preview with transparency background */}
                                                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-200 p-2 flex items-center justify-center">
                                                        <div 
                                                            className="absolute inset-0 opacity-15"
                                                            style={{
                                                                backgroundImage: 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                                                                backgroundSize: '16px 16px',
                                                                backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                                                            }}
                                                        />
                                                        <img 
                                                            src={campaign.frame_url || campaign.thumbnail_url} 
                                                            alt={campaign.title}
                                                            className="w-full h-full object-contain relative z-10 group-hover:scale-105 transition-transform duration-300"
                                                            onError={(e) => {
                                                                if (campaign.thumbnail_url && (e.currentTarget as HTMLImageElement).src !== campaign.thumbnail_url) {
                                                                    (e.currentTarget as HTMLImageElement).src = campaign.thumbnail_url;
                                                                }
                                                            }}
                                                        />
                                                        {campaign.category && (
                                                            <span className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[10px] font-bold text-white">
                                                                {campaign.category.name_bn || campaign.category.name}
                                                            </span>
                                                        )}
                                                        {frames.length > 1 && (
                                                            <span className="absolute top-2 right-2 z-20 px-2 py-0.5 rounded-md bg-violet-600/90 backdrop-blur-xs text-[10px] font-bold text-white">
                                                                {frames.length}টি ভেরিয়েশন
                                                            </span>
                                                        )}
                                                    </div>

                                                    {/* Title & Info */}
                                                    <div>
                                                        <h4 className="font-black text-xs text-slate-900 line-clamp-1">
                                                            {campaign.title_bn || campaign.title}
                                                        </h4>
                                                        <p className="text-[11px] text-slate-400 line-clamp-1 font-medium mt-0.5">
                                                            /{campaign.slug}
                                                        </p>
                                                    </div>

                                                    {/* Frame Variations Picker (if multiple frames) */}
                                                    {frames.length > 1 && (
                                                        <div className="pt-1 border-t border-slate-100">
                                                            <span className="text-[10px] font-bold text-slate-500 block mb-1.5">ভেরিয়েশন ফ্রেম নির্বাচন:</span>
                                                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                                                                {frames.map((f: any, idx: number) => (
                                                                    <button
                                                                        key={f.id || idx}
                                                                        type="button"
                                                                        onClick={() => handleSelectFrameFromPicker(campaign, f.frame_url, framePickerTarget)}
                                                                        className="w-10 h-10 rounded-lg border-2 border-slate-200 hover:border-violet-500 overflow-hidden bg-slate-900 p-0.5 shrink-0 transition-all cursor-pointer"
                                                                        title={`ভেরিয়েশন #${idx + 1}`}
                                                                    >
                                                                        <img src={f.frame_url} alt="" className="w-full h-full object-contain" />
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Quick Select Actions */}
                                                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectFrameFromPicker(campaign, campaign.frame_url || campaign.thumbnail_url, 'primary')}
                                                            className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 active:scale-95 cursor-pointer ${
                                                                framePickerTarget === 'primary'
                                                                    ? 'bg-violet-600 text-white shadow-sm hover:bg-violet-700 ring-2 ring-violet-300'
                                                                    : 'bg-violet-50 text-violet-700 hover:bg-violet-100'
                                                            }`}
                                                        >
                                                            <Check className="w-3 h-3" />
                                                            <span>প্রধান ফ্রেম</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectFrameFromPicker(campaign, campaign.frame_url || campaign.thumbnail_url, 'secondary')}
                                                            className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 active:scale-95 cursor-pointer ${
                                                                framePickerTarget === 'secondary'
                                                                    ? 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 ring-2 ring-indigo-300'
                                                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                            }`}
                                                        >
                                                            <Plus className="w-3 h-3" />
                                                            <span>২য় ফ্রেম</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                );
                            })()}
                        </div>

                        {/* Footer */}
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs shrink-0">
                            <span className="text-slate-500 font-medium">
                                মোট প্রকাশিত ক্যাম্পেইন: <strong>{publishedCampaigns.length}</strong>
                            </span>
                            <button
                                type="button"
                                onClick={() => setFramePickerOpen(false)}
                                className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold transition-all cursor-pointer"
                            >
                                বন্ধ করুন
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
