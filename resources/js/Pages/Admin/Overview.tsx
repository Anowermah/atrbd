import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Users, Layers, ShieldAlert, Sparkles, ArrowRight, BarChart3,
    Settings, Wand2, Megaphone, Grid, Layout, RefreshCw, Check,
    Sliders, Globe, ShieldCheck, Plus, Download, Smartphone, Lock,
    Activity, Newspaper, UserCog, CreditCard, Megaphone as SpeakerIcon, Wallet,
    Package, Mail, MessageSquareText, KeyRound, Crown, UserCheck, CheckCircle2, Share2, Tag, Bot, Mic
} from 'lucide-react';

interface DailyVisitorPoint {
    date: string;
    visitors: number;
    views: number;
}

interface QuickSettings {
    maintenance_mode: boolean;
    allow_guest_downloads: boolean;
    require_login_for_tools: boolean;
    require_login_full_site: boolean;
    require_campaign_approval: boolean;
    enable_sms_verification: boolean;
    ai_assistant_enabled: boolean;
    enable_ai_bg_removal: boolean;
    hero_slider_enabled: boolean;
    google_login_enabled: boolean;
    google_one_tap_enabled?: boolean;
    facebook_login_enabled?: boolean;
    enable_sms_otp_login?: boolean;
    site_checker_enabled?: boolean;
    social_automation_enabled?: boolean;
    news_card_pro_ratios_enabled?: boolean;
    news_card_top10_enabled?: boolean;
    news_card_photo_effects_enabled?: boolean;
    telegram_bot_enabled?: boolean;
    whatsapp_bot_enabled?: boolean;
    telegram_autopost_enabled?: boolean;
    youtube_autopost_enabled?: boolean;
    fb_auto_first_comment_enabled?: boolean;
    ai_voice_studio_enabled?: boolean;
    announcement_enabled: boolean;
    announcement_text: string;
}

interface SystemHealth {
    phpVersion: string;
    laravelVersion: string;
    appEnv: string;
    appDebug: boolean;
    missingTables: string[];
}

interface AdminOverviewProps {
    stats: {
        totalUsers: number;
        newUsersToday?: number;
        newUsersWeek?: number;
        verifiedUsers?: number;
        suspendedUsers?: number;
        totalCampaigns: number;
        publishedCampaigns?: number;
        pendingCampaigns?: number;
        draftCampaigns?: number;
        featuredCampaigns?: number;
        trendingCampaigns?: number;
        totalPhotos: number;
        pendingReports: number;
        totalSupporters: number;
        totalViews?: number;
        totalCategories?: number;
        totalCampaignTypes?: number;
        activeAds?: number;
        totalAdClicks?: number;
        activeHeroSlides?: number;
        todayVisitors?: number;
        last7DaysVisitors?: number;
        totalPageViews?: number;
    };
    dailyVisitors?: DailyVisitorPoint[];
    quickSettings?: QuickSettings;
    systemHealth?: SystemHealth;
    recentUsers: any[];
    recentCampaigns: any[];
    recentReports: any[];
}

export default function Overview({
    stats,
    dailyVisitors = [],
    quickSettings,
    systemHealth,
    recentUsers = [],
    recentCampaigns = [],
    recentReports = [],
}: AdminOverviewProps) {
    const { auth, platform_settings, admin_badges } = usePage().props as any;
    const [togglingKey, setTogglingKey] = useState<string | null>(null);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [clearingCache, setClearingCache] = useState(false);
    const [activityTab, setActivityTab] = useState<'campaigns' | 'users' | 'reports'>('campaigns');

    const [announcementEnabled, setAnnouncementEnabled] = useState<boolean>(Boolean(quickSettings?.announcement_enabled));
    const [announcementText, setAnnouncementText] = useState<string>(quickSettings?.announcement_text || '');
    const [savingAnnouncement, setSavingAnnouncement] = useState(false);

    useEffect(() => {
        if (quickSettings) {
            setAnnouncementEnabled(Boolean(quickSettings.announcement_enabled));
            setAnnouncementText(quickSettings.announcement_text || '');
        }
    }, [quickSettings?.announcement_enabled, quickSettings?.announcement_text]);

    const handleQuickToggle = (key: keyof QuickSettings) => {
        const currentValue = Boolean(quickSettings?.[key]);
        setTogglingKey(key);
        router.post('/admin/quick-toggle', { key, value: !currentValue }, {
            preserveScroll: true,
            onFinish: () => setTogglingKey(null),
        });
    };

    const handleSaveAnnouncement = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingAnnouncement(true);
        router.post('/admin/announcement', {
            announcement_enabled: announcementEnabled,
            announcement_text: announcementText,
        }, {
            preserveScroll: true,
            onFinish: () => setSavingAnnouncement(false),
        });
    };

    const handleClearCache = () => {
        setClearingCache(true);
        router.post('/admin/clear-cache', {}, { preserveScroll: true, onFinish: () => setClearingCache(false) });
    };

    const runInlinePost = (actionId: string, endpoint: string, data: Record<string, any> = {}) => {
        setBusyAction(actionId);
        router.post(endpoint, data, { preserveScroll: true, onFinish: () => setBusyAction(null) });
    };

    const fmt = (n?: number) => Number(n || 0).toLocaleString();
    const pendingTotal =
        admin_badges?.totalPending !== undefined
            ? Number(admin_badges.totalPending)
            : (stats.pendingCampaigns || 0) + (stats.pendingReports || 0) + (admin_badges?.pendingHubTasks || 0);
    const bkashActive = platform_settings?.bkash_enabled !== false;
    const isSuperAdmin = auth?.user?.role === 'super_admin';

    const pendingItems = [
        { label: 'KYC আবেদন', count: Number(admin_badges?.pendingKyc || 0), href: '/admin/photocard-hub?tab=finance', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
        { label: 'টাকা উত্তোলন', count: Number(admin_badges?.pendingWithdrawals || 0), href: '/admin/finance?tab=payouts', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
        { label: 'ডিজাইন রিসোর্স', count: Number(admin_badges?.pendingResources || 0), href: '/admin/photocard-hub?tab=resources', tone: 'bg-purple-50 text-purple-800 border-purple-200' },
        { label: 'ফ্রেম অ্যাপ্রুভাল', count: Number(stats.pendingCampaigns || admin_badges?.pendingCampaigns || 0), href: '/admin/campaigns?status=pending', tone: 'bg-sky-50 text-sky-800 border-sky-200' },
        { label: 'ইউজার রিপোর্ট', count: Number(stats.pendingReports || admin_badges?.pendingReports || 0), href: '/admin/reports', tone: 'bg-rose-50 text-rose-800 border-rose-200' },
    ];

    const quickModules = [
        { title: 'Telegram ও WhatsApp বট', desc: '২-মুখী ফটোকার্ড বট ও ওয়েবহুক', href: '/admin/bots', icon: Bot, tone: 'bg-sky-50 text-sky-600' },
        { title: 'বাংলা AI ভয়েস স্টুডিও', desc: 'MP3 TTS ইঞ্জিন ও অডিও লগ', href: '/admin/ai-voice', icon: Mic, tone: 'bg-emerald-50 text-emerald-700' },
        { title: 'নিউজ সাইট চেকার', desc: '/checker অডিট, লিমিট ও লিড', href: '/admin/site-checker', icon: Globe, tone: 'bg-indigo-50 text-indigo-600' },
        { title: 'সোশ্যাল অটোমেশন ও ক্রন', desc: 'FB, YouTube Shorts, Telegram', href: '/admin/social-automation', icon: Share2, tone: 'bg-blue-50 text-blue-600' },
        { title: 'AI কন্ট্রোল সেন্টার', desc: 'চ্যাটবট, Gemini, ক্যাপশন ও লগ', href: '/admin/ai', icon: Sparkles, tone: 'bg-purple-50 text-purple-600' },
        { title: 'নিউজ ও অটো-পোস্ট হাব', desc: 'টেমপ্লেট, টপ-১০ ও প্রো কার্ড', href: '/admin/photocard-hub?tab=templates', icon: Newspaper, tone: 'bg-rose-50 text-rose-600' },
        ...(isSuperAdmin
            ? [{ title: 'ফিন্যান্স ও উইথড্র', desc: 'আয়-ব্যয়, কমিশন ও পেআউট', href: '/admin/finance', icon: Wallet, tone: 'bg-emerald-50 text-brand-700' }]
            : []),
        ...(isSuperAdmin
            ? [{ title: 'bKash ও গেটওয়ে', desc: 'পেমেন্ট গেটওয়ে কন্ট্রোল', href: '/admin/photocard-hub?tab=gateway', icon: CreditCard, tone: 'bg-pink-50 text-pink-600' }]
            : []),
        { title: 'প্ল্যান ও প্রাইসিং', desc: 'সাবস্ক্রিপশন ও ভয়েস প্যাক', href: '/admin/photocard-hub?tab=plans', icon: Crown, tone: 'bg-amber-50 text-amber-600' },
        { title: 'ডিজাইন রিসোর্স', desc: 'প্রিভিউ, অ্যাপ্রুভাল ও দাম', href: '/admin/photocard-hub?tab=resources', icon: Package, tone: 'bg-violet-50 text-violet-600' },
        { title: 'KYC ও সাপোর্ট', desc: 'ভেরিফিকেশন ও মেসেজ', href: '/admin/photocard-hub?tab=finance', icon: UserCheck, tone: 'bg-teal-50 text-teal-600' },
        { title: 'গ্রোথ, কুপন ও PWA', desc: 'কুপন, রেফারেল ও DB ব্যাকআপ', href: '/admin/growth', icon: Tag, tone: 'bg-lime-50 text-lime-700' },
        { title: 'Google, FB ও OTP লগইন', desc: 'সোশ্যাল ও মোবাইল লগইন সেটআপ', href: '/admin/settings?tab=social', icon: KeyRound, tone: 'bg-cyan-50 text-cyan-700' },
        ...(isSuperAdmin
            ? [
                { title: 'ইমেইল ও অটো-মেইল', desc: 'নোটিশ, SMTP ও ভেরিফিকেশন', href: '/admin/emails', icon: Mail, tone: 'bg-sky-50 text-sky-600' },
                { title: 'SMS ও OTP সেন্টার', desc: 'বাল্ক SMS ও OTP লগইন', href: '/admin/sms', icon: MessageSquareText, tone: 'bg-indigo-50 text-indigo-600' },
                { title: 'এক্সেস পারমিশন', desc: 'অ্যাডমিন ও ক্রিয়েটর রোল', href: '/admin/access-control', icon: ShieldCheck, tone: 'bg-slate-100 text-slate-700' },
            ]
            : [{ title: 'সাইট সেটিংস', desc: 'লোগো, স্লাইডার ও SEO', href: '/admin/settings', icon: Settings, tone: 'bg-slate-100 text-slate-700' }]),
    ];

    const kpiCards = [
        {
            label: 'মোট ইউজার',
            value: fmt(stats.totalUsers),
            sub: `+${stats.newUsersWeek || 0} এই সপ্তাহে · ${stats.verifiedUsers || 0} ভেরিফাইড`,
            href: '/admin/users',
            icon: Users,
            tile: 'bg-sky-50 text-sky-600 border-sky-100',
        },
        {
            label: 'ফ্রেম ও ক্যাম্পেইন',
            value: fmt(stats.totalCampaigns),
            sub: `${stats.publishedCampaigns ?? stats.totalCampaigns} লাইভ · ${stats.pendingCampaigns || 0} পেন্ডিং`,
            href: '/admin/campaigns',
            icon: Layers,
            tile: 'bg-emerald-50 text-brand-600 border-emerald-100',
        },
        {
            label: 'আজকের ভিজিটর',
            value: fmt(stats.todayVisitors),
            sub: `৭ দিনে ${fmt(stats.last7DaysVisitors)} · মোট ফটো ${fmt(stats.totalPhotos)}`,
            href: '/admin/analytics',
            icon: Activity,
            tile: 'bg-teal-50 text-teal-600 border-teal-100',
        },
        {
            label: 'পেন্ডিং কাজ',
            value: fmt(pendingTotal),
            sub: `KYC/উইথড্র ${admin_badges?.pendingHubTasks || 0} · রিপোর্ট ${stats.pendingReports || 0}`,
            href: pendingTotal > 0 ? '/admin/photocard-hub' : '/admin/reports',
            icon: ShieldAlert,
            tile: pendingTotal > 0 ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-600 border-slate-200',
        },
    ];

    const masterControls: {
        key: keyof QuickSettings;
        title: string;
        subtitle: string;
        icon: React.ComponentType<{ className?: string }>;
        dangerWhenOn?: boolean;
    }[] = [
        ...(isSuperAdmin
            ? [
                { key: 'require_login_for_tools' as keyof QuickSettings, title: 'টুলস লগইন বাধ্যতামূলক', subtitle: 'ফ্রেম, নিউজ কার্ড ও AI ব্যবহারে লগইন', icon: KeyRound },
                { key: 'require_login_full_site' as keyof QuickSettings, title: 'পুরো সাইট লগইন লক', subtitle: 'লগইন ছাড়া কোনো পেজ খোলা যাবে না', icon: Lock, dangerWhenOn: true },
            ]
            : []),
        { key: 'maintenance_mode', title: 'মেইনটেন্যান্স মোড', subtitle: 'ভিজিটরদের জন্য সাইট সাময়িক বন্ধ', icon: Lock, dangerWhenOn: true },
        { key: 'allow_guest_downloads', title: 'গেস্ট ডাউনলোড', subtitle: 'লগইন ছাড়াই ফ্রেম ডাউনলোড', icon: Download },
        { key: 'require_campaign_approval', title: 'ফ্রেম অ্যাপ্রুভাল', subtitle: 'নতুন ফ্রেম অ্যাডমিন রিভিউতে যাবে', icon: ShieldCheck },
        { key: 'enable_sms_verification', title: 'SMS OTP ভেরিফিকেশন', subtitle: 'মোবাইল নম্বর ভেরিফিকেশন', icon: Smartphone },
        { key: 'ai_assistant_enabled', title: 'AI স্টুডিও ও চ্যাটবট', subtitle: 'এআই ফ্রেম অ্যাসিস্ট্যান্ট চালু', icon: Sparkles },
        { key: 'enable_ai_bg_removal', title: 'ব্যাকগ্রাউন্ড রিমুভার', subtitle: 'অটো ব্যাকগ্রাউন্ড রিমুভ টুল', icon: Wand2 },
        { key: 'hero_slider_enabled', title: 'হোমপেজ স্লাইডার', subtitle: 'ইভেন্ট স্লাইডার প্রদর্শন', icon: Layout },
        { key: 'google_login_enabled', title: 'Google লগইন', subtitle: '১-ক্লিক গুগল সাইন-ইন', icon: Globe },
        { key: 'google_one_tap_enabled', title: 'Google One Tap অটো-লগইন', subtitle: 'ব্রাউজারে সাইন-ইন থাকলে অটো পপআপ', icon: Sparkles },
        { key: 'facebook_login_enabled', title: 'Facebook লগইন', subtitle: '১-ক্লিক ফেসবুক সাইন-ইন', icon: KeyRound },
        { key: 'enable_sms_otp_login', title: 'মোবাইল SMS OTP লগইন', subtitle: 'পাসওয়ার্ড ছাড়া বাংলা মোবাইল OTP লগইন', icon: Smartphone },
        { key: 'site_checker_enabled', title: 'নিউজ সাইট চেকার (/checker)', subtitle: 'ফ্রি সাইট অডিট ও PDF রিপোর্ট টুল', icon: Globe },
        { key: 'social_automation_enabled', title: 'সোশ্যাল অটোমেশন স্টুডিও', subtitle: 'FB পেজ, Reels ও অটো ফটোকার্ড', icon: Sparkles },
        { key: 'news_card_pro_ratios_enabled', title: 'নিউজ কার্ড প্রো রেশিও', subtitle: '16:9 ইউটিউব ও 9:16 রিলস সাইজ', icon: Layout },
        { key: 'news_card_top10_enabled', title: 'রাতের টপ-১০ কার্ড মোড', subtitle: 'এক কার্ডে ১০টি শিরোনাম বুলেটিন', icon: Sparkles },
        { key: 'news_card_photo_effects_enabled', title: 'প্রো ব্লার / B&W ব্যাকড্রপ', subtitle: 'ফটোকার্ডে সিনেমাটিক ছবি ইফেক্ট', icon: Wand2 },
        { key: 'telegram_bot_enabled', title: 'Telegram ফটোকার্ড বট', subtitle: 'লিংক/ছবি পাঠালেই HD ফটোকার্ড', icon: Bot },
        { key: 'whatsapp_bot_enabled', title: 'WhatsApp ফটোকার্ড বট', subtitle: 'Meta Cloud API ও কাস্টম গেটওয়ে', icon: MessageSquareText },
        { key: 'telegram_autopost_enabled', title: 'Telegram চ্যানেল অটো-পোস্ট', subtitle: 'সোশ্যাল অটোমেশনে Telegram চ্যানেল', icon: Share2 },
        { key: 'youtube_autopost_enabled', title: 'YouTube Shorts অটো-আপলোড', subtitle: 'রিলস ভিডিও সরাসরি YouTube Shorts-এ', icon: Sparkles },
        { key: 'fb_auto_first_comment_enabled', title: 'FB অটো ফার্স্ট-কমেন্ট', subtitle: 'মূল পোস্টে লিংক না দিয়ে ১ম কমেন্টে', icon: CheckCircle2 },
        { key: 'ai_voice_studio_enabled', title: 'বাংলা AI ভয়েস স্টুডিও (/ai-voice)', subtitle: 'স্ক্রিপ্ট/নিউজ থেকে MP3 ভয়েসওভার', icon: Mic },
    ];

    const maxVisitors = Math.max(1, ...dailyVisitors.map((d) => d.visitors));

    return (
        <AdminLayout
            title="অ্যাডমিন ওভারভিউ"
            subtitle="এক নজরে পুরো সাইটের অবস্থা, পেমেন্ট গেটওয়ে ও পেন্ডিং কাজগুলো নিয়ন্ত্রণ করুন"
        >
            <Head title="অ্যাডমিন ড্যাশবোর্ড" />

            <div className="space-y-6">
                {/* 1. CLEAN EMERALD WELCOME & QUICK STATUS BANNER */}
                <div className="rounded-[24px] emerald-gradient p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${quickSettings?.maintenance_mode ? 'bg-amber-400/20 text-amber-200 border-amber-300/40' : 'bg-white/15 text-emerald-100 border-white/25'}`}>
                                <span className={`w-2 h-2 rounded-full ${quickSettings?.maintenance_mode ? 'bg-amber-300 animate-pulse' : 'bg-emerald-300'}`} />
                                {quickSettings?.maintenance_mode ? 'মেইনটেন্যান্স চালু আছে' : 'সাইট লাইভ আছে'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white border border-white/25">
                                <CreditCard className="w-3.5 h-3.5 text-amber-300" />
                                bKash: {bkashActive ? 'চালু' : 'বন্ধ'}
                            </span>
                            {(quickSettings?.require_login_full_site || quickSettings?.require_login_for_tools) && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40">
                                    <Lock className="w-3 h-3" />
                                    {quickSettings?.require_login_full_site ? 'পুরো সাইট লগইন লক চালু' : 'টুলস লগইন বাধ্যতামূলক চালু'}
                                </span>
                            )}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-black">
                            স্বাগতম, {auth?.user?.name || 'Admin'}
                        </h2>
                        <p className="text-xs text-emerald-100 max-w-xl">
                            নিচের সহজ কার্ডগুলো থেকে পেন্ডিং ফ্রেম, KYC, পেমেন্ট এবং সাইটের জরুরি সুইচগুলো ১ ক্লিকে কন্ট্রোল করুন।
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {auth?.user?.role === 'super_admin' && (
                            <Link href="/admin/finance" className="px-4 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm">
                                <Wallet className="w-4 h-4" /> ফিন্যান্স ও হিসাব
                            </Link>
                        )}
                        <Link href="/admin/photocard-hub" className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5">
                            <Newspaper className="w-4 h-4" /> পেমেন্ট ও KYC হাব
                        </Link>
                        <Link href="/admin/profile" className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5">
                            <UserCog className="w-4 h-4" /> অ্যাডমিন প্রোফাইল
                        </Link>
                        <button
                            type="button"
                            onClick={handleClearCache}
                            disabled={clearingCache}
                            className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin' : ''}`} /> ক্যাশ ক্লিয়ার
                        </button>
                    </div>
                </div>

                {/* 2. 4 CLEAN KPI CARDS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <Link
                                key={card.label}
                                href={card.href}
                                className="group bg-white rounded-[22px] border border-emerald-100 p-5 shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all flex items-center justify-between gap-4"
                            >
                                <div className="min-w-0">
                                    <span className="text-xs font-bold text-slate-500">{card.label}</span>
                                    <div className="text-3xl font-black text-slate-900 mt-1">{card.value}</div>
                                    <div className="text-[11px] font-semibold text-slate-400 mt-1 truncate">{card.sub}</div>
                                </div>
                                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${card.tile}`}>
                                    <Icon className="w-6 h-6" />
                                </div>
                            </Link>
                        );
                    })}
                </div>

                {/* 2.5 UNIFIED PENDING ACTION CENTER + QUICK MODULES */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            {pendingTotal > 0 ? (
                                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                            ) : (
                                <CheckCircle2 className="w-4 h-4 text-brand-600" />
                            )}
                            <h3 className="text-sm font-black text-slate-900">
                                {pendingTotal > 0 ? `পেন্ডিং কাজের তালিকা (${fmt(pendingTotal)}টি)` : 'সব পেন্ডিং কাজ সম্পন্ন আছে'}
                            </h3>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-400">যেকোনোটিতে ক্লিক করে সরাসরি রিভিউ করুন</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {pendingItems.map((item) => (
                            <Link
                                key={item.label}
                                href={item.href}
                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-extrabold transition-all hover:-translate-y-0.5 ${
                                    item.count > 0 ? item.tone : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-brand-50 hover:text-brand-700'
                                }`}
                            >
                                <span>{item.label}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${item.count > 0 ? 'bg-white/90 text-slate-900 shadow-2xs' : 'bg-white text-slate-400'}`}>
                                    {item.count}
                                </span>
                            </Link>
                        ))}
                    </div>

                    <div className="pt-3 border-t border-emerald-50">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2.5">দ্রুত কন্ট্রোল মডিউল</div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {quickModules.map((mod) => {
                                const Icon = mod.icon;
                                return (
                                    <Link
                                        key={mod.title}
                                        href={mod.href}
                                        className="group p-3 rounded-2xl border border-emerald-100/80 hover:border-brand-300 bg-[#f9fdfb] hover:bg-white transition-all flex items-center gap-2.5 shadow-2xs"
                                    >
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${mod.tone}`}>
                                            <Icon className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-xs font-extrabold text-slate-900 truncate group-hover:text-brand-700">{mod.title}</div>
                                            <div className="text-[10px] text-slate-500 truncate">{mod.desc}</div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* 3. MAIN 2-COLUMN WORKSPACE: QUICK SWITCHES + RECENT ACTIVITY TABS */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                    {/* Left 7 Cols: Quick Master Switches + Announcement */}
                    <div className="xl:col-span-7 space-y-6">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-4">
                            <div className="flex items-center justify-between gap-3 pb-3 border-b border-emerald-50">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                                        <Sliders className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm sm:text-base font-black text-slate-900">১-ক্লিক ফিচার কন্ট্রোল</h3>
                                        <p className="text-[11px] text-slate-500">তাৎক্ষণিক সাইটের মূল ফিচার চালু বা বন্ধ করুন (লগইন লক পরীক্ষা করতে Incognito / লগআউট অবস্থায় দেখুন)</p>
                                    </div>
                                </div>
                                <Link href="/admin/settings" className="text-xs font-extrabold text-brand-600 hover:underline inline-flex items-center gap-1">
                                    সব সেটিংস <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {masterControls.map((ctrl) => {
                                    const Icon = ctrl.icon;
                                    const isOn = Boolean(quickSettings?.[ctrl.key]);
                                    const isBusy = togglingKey === ctrl.key;
                                    const dangerOn = ctrl.dangerWhenOn && isOn;

                                    return (
                                        <button
                                            key={ctrl.key}
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleQuickToggle(ctrl.key)}
                                            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 disabled:opacity-60 ${
                                                dangerOn
                                                    ? 'bg-rose-50 border-rose-200'
                                                    : isOn
                                                    ? 'bg-brand-50/60 border-emerald-200'
                                                    : 'bg-slate-50/70 border-slate-200/80 hover:border-emerald-200'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${dangerOn ? 'bg-rose-100 text-rose-600' : isOn ? 'bg-brand-600 text-white' : 'bg-white text-slate-400 border border-slate-200'}`}>
                                                    <Icon className="w-4 h-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-extrabold text-slate-900 truncate">{ctrl.title}</div>
                                                    <div className="text-[10px] text-slate-500 truncate">{ctrl.subtitle}</div>
                                                </div>
                                            </div>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${dangerOn ? 'bg-rose-600 text-white' : isOn ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                                                {isBusy ? '...' : isOn ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Compact Top Announcement Banner Editor */}
                        <form onSubmit={handleSaveAnnouncement} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <SpeakerIcon className="w-4 h-4 text-brand-600" /> সাইট টপ অ্যানাউন্সমেন্ট বার
                                </h3>
                                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={announcementEnabled}
                                        onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                                        className="rounded text-brand-600 focus:ring-brand-600"
                                    />
                                    <span>দেখান</span>
                                </label>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    value={announcementText}
                                    onChange={(e) => setAnnouncementText(e.target.value)}
                                    placeholder="যেমন: ঈদ অফারে সব প্রিমিয়াম প্যাকেজে ৫০% ছাড়!"
                                    className="flex-1 rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-xs font-semibold"
                                />
                                <button
                                    type="submit"
                                    disabled={savingAnnouncement}
                                    className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shrink-0 disabled:opacity-60"
                                >
                                    {savingAnnouncement ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Right 5 Cols: Clean Tabbed Recent Activity + 7-Day Mini Chart */}
                    <div className="xl:col-span-5 space-y-6">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-black text-slate-900">সাম্প্রতিক অ্যাক্টিভিটি</h3>
                                <div className="flex items-center gap-1 bg-brand-50 p-1 rounded-full border border-emerald-100 text-[11px] font-bold">
                                    <button
                                        type="button"
                                        onClick={() => setActivityTab('campaigns')}
                                        className={`px-3 py-1 rounded-full transition-all ${activityTab === 'campaigns' ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
                                    >
                                        ফ্রেম
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivityTab('users')}
                                        className={`px-3 py-1 rounded-full transition-all ${activityTab === 'users' ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
                                    >
                                        ইউজার
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivityTab('reports')}
                                        className={`px-3 py-1 rounded-full transition-all ${activityTab === 'reports' ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
                                    >
                                        রিপোর্ট ({stats.pendingReports || 0})
                                    </button>
                                </div>
                            </div>

                            {activityTab === 'campaigns' && (
                                <div className="divide-y divide-emerald-50">
                                    {recentCampaigns.length === 0 ? (
                                        <p className="text-xs text-slate-400 text-center py-6">কোনো ক্যাম্পেইন নেই।</p>
                                    ) : (
                                        recentCampaigns.slice(0, 5).map((c) => (
                                            <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-extrabold text-slate-900 truncate">{c.title_bn || c.title}</p>
                                                    <p className="text-[11px] text-slate-400 truncate">
                                                        {c.creator?.name || 'User'} · {c.status}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {c.status !== 'published' && (
                                                        <button
                                                            type="button"
                                                            disabled={busyAction === `approve-${c.id}`}
                                                            onClick={() => runInlinePost(`approve-${c.id}`, `/admin/campaigns/${c.id}/status`, { status: 'published' })}
                                                            className="px-2.5 py-1 rounded-full bg-brand-600 text-white text-[10px] font-extrabold inline-flex items-center gap-0.5"
                                                        >
                                                            <Check className="w-3 h-3" /> অনুমোদন
                                                        </button>
                                                    )}
                                                    <Link href={`/campaigns/${c.slug}`} className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-[10px] font-bold">
                                                        দেখুন
                                                    </Link>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                    <div className="pt-3 text-right">
                                        <Link href="/admin/campaigns" className="text-xs font-extrabold text-brand-600 hover:underline">
                                            সব ফ্রেম ম্যানেজ করুন →
                                        </Link>
                                    </div>
                                </div>
                            )}

                            {activityTab === 'users' && (
                                <div className="divide-y divide-emerald-50">
                                    {recentUsers.length === 0 ? (
                                        <p className="text-xs text-slate-400 text-center py-6">কোনো ইউজার নেই।</p>
                                    ) : (
                                        recentUsers.slice(0, 5).map((u) => (
                                            <div key={u.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-extrabold text-slate-900 truncate">{u.name}</p>
                                                    <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                                                </div>
                                                <Link href={`/admin/users/${u.id}`} className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-600 hover:text-white text-[10px] font-extrabold transition-colors shrink-0">
                                                    প্রোফাইল →
                                                </Link>
                                            </div>
                                        ))
                                    )}
                                    <div className="pt-3 text-right">
                                        <Link href="/admin/users" className="text-xs font-extrabold text-brand-600 hover:underline">
                                            সব ইউজার দেখুন →
                                        </Link>
                                    </div>
                                </div>
                            )}

                            {activityTab === 'reports' && (
                                <div className="divide-y divide-emerald-50">
                                    {recentReports.length === 0 ? (
                                        <p className="text-xs text-emerald-700 font-semibold text-center py-6">কোনো পেন্ডিং রিপোর্ট নেই ✓</p>
                                    ) : (
                                        recentReports.slice(0, 5).map((r) => (
                                            <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-extrabold text-slate-900 truncate">{r.reason || 'Reported Content'}</p>
                                                    <p className="text-[11px] text-slate-400 truncate">{r.status}</p>
                                                </div>
                                                <Link href="/admin/reports" className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold shrink-0">
                                                    রিভিউ
                                                </Link>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Compact 7-Day Visitor Bar Sparkline */}
                        {dailyVisitors.length > 0 && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <BarChart3 className="w-4 h-4 text-brand-600" /> গত ৭ দিনের ভিজিটর
                                    </h3>
                                    <Link href="/admin/analytics" className="text-[11px] font-extrabold text-brand-600 hover:underline">বিস্তারিত →</Link>
                                </div>
                                <div className="flex items-end gap-2 h-24 pt-2">
                                    {dailyVisitors.slice(-7).map((pt) => {
                                        const pct = Math.max(12, Math.round((pt.visitors / maxVisitors) * 100));
                                        return (
                                            <div key={pt.date} className="flex-1 flex flex-col items-center gap-1">
                                                <span className="text-[10px] font-bold text-slate-500">{pt.visitors}</span>
                                                <div className="w-full bg-brand-50 rounded-t-lg overflow-hidden flex items-end h-14">
                                                    <div style={{ height: `${pct}%` }} className="w-full emerald-gradient rounded-t-lg" />
                                                </div>
                                                <span className="text-[9px] font-bold text-slate-400">{pt.date.slice(5)}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. QUICK JUMP STRIP & SYSTEM HEALTH */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                        <Link href="/admin/categories" className="px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 font-bold inline-flex items-center gap-1.5">
                            <Grid className="w-3.5 h-3.5" /> ক্যাটাগরি ({fmt(stats.totalCategories)})
                        </Link>
                        <Link href="/admin/advertisements" className="px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 font-bold inline-flex items-center gap-1.5">
                            <Megaphone className="w-3.5 h-3.5" /> বিজ্ঞাপন ({fmt(stats.activeAds)})
                        </Link>
                        <Link href="/admin/settings?tab=hero" className="px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 font-bold inline-flex items-center gap-1.5">
                            <Layout className="w-3.5 h-3.5" /> স্লাইডার ({fmt(stats.activeHeroSlides)})
                        </Link>
                        <Link href="/admin/settings" className="px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 font-bold inline-flex items-center gap-1.5">
                            <Settings className="w-3.5 h-3.5" /> সাইট সেটিংস
                        </Link>
                    </div>
                    {systemHealth && (
                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                            <span>PHP {systemHealth.phpVersion}</span>
                            <span>·</span>
                            <span>Laravel {systemHealth.laravelVersion}</span>
                            <span>·</span>
                            <span className="text-brand-700">{systemHealth.appEnv}</span>
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
