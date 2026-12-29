import React, { useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import {
    Share2,
    Plus,
    Calendar,
    Clock,
    Play,
    Power,
    Trash2,
    CheckCircle2,
    AlertTriangle,
    Sparkles,
    Image as ImageIcon,
    Video,
    Send,
    ExternalLink,
    Crown,
    Eye,
    Loader2,
    Link2,
    Star,
    Upload,
    Wand2,
    RefreshCw,
} from 'lucide-react';

interface AccountItem {
    id: number;
    platform: string;
    account_id: string;
    account_name: string;
    username?: string | null;
    avatar_url?: string | null;
    ig_account_id?: string | null;
    ig_username?: string | null;
    is_active: boolean;
    is_default: boolean;
    last_posted_at?: string | null;
    last_error?: string | null;
}

interface RuleItem {
    id: number;
    social_account_id: number;
    account_name?: string | null;
    name: string;
    rule_type: 'daily_card' | 'ai_quote' | 'rss_news';
    media_format: 'photo_card' | 'reel_video';
    schedule_time: string;
    days_of_week: string[];
    district: string;
    card_modules: string[];
    ai_topic?: string | null;
    custom_prompt?: string | null;
    rss_url?: string | null;
    brand_name?: string | null;
    theme_color: string;
    add_first_comment_link: boolean;
    cross_post_instagram: boolean;
    is_active: boolean;
    last_run_at?: string | null;
    last_status?: string | null;
    last_message?: string | null;
    total_posts: number;
}

interface PostItem {
    id: number;
    social_account_id?: number | null;
    account_name?: string | null;
    platform: string;
    media_type: 'photo' | 'reel' | 'text';
    source_type: string;
    title?: string | null;
    caption: string;
    first_comment?: string | null;
    media_url?: string | null;
    scheduled_at?: string | null;
    published_at?: string | null;
    status: string;
    remote_post_id?: string | null;
    remote_permalink?: string | null;
    error_message?: string | null;
}

interface Props {
    accounts: AccountItem[];
    rules: RuleItem[];
    posts: PostItem[];
    districts: { slug: string; name_bn: string; name_en?: string }[];
    metaOAuthConfigured: boolean;
    youtubeOAuthConfigured?: boolean;
    telegramAutoPostEnabled?: boolean;
    youtubeAutoPostEnabled?: boolean;
    fbAutoFirstCommentEnabled?: boolean;
    fbDefaultFirstCommentTemplate?: string;
    platformTelegramBotConfigured?: boolean;
    platformTelegramBotUsername?: string;
    requirePro: boolean;
    hasActivePro: boolean;
    capabilities: { gd: boolean; ffmpeg: boolean; aiConfigured: boolean };
    prefill: {
        tab?: string;
        title?: string;
        caption?: string;
        first_comment?: string;
        media_type?: string;
        media_url?: string;
    };
}

const WEEK_DAYS = [
    { key: 'sat', label: 'শনি' },
    { key: 'sun', label: 'রবি' },
    { key: 'mon', label: 'সোম' },
    { key: 'tue', label: 'মঙ্গল' },
    { key: 'wed', label: 'বুধ' },
    { key: 'thu', label: 'বৃহঃ' },
    { key: 'fri', label: 'শুক্র' },
];

const DAILY_MODULES = [
    { key: 'prayer', label: 'নামাজের সময়' },
    { key: 'weather', label: 'আবহাওয়া' },
    { key: 'date', label: 'তারিখ (বাংলা/হিজরি)' },
    { key: 'history', label: 'ইতিহাসের দিন' },
];

export default function AutomationHub({
    accounts = [],
    rules = [],
    posts = [],
    districts = [],
    metaOAuthConfigured,
    youtubeOAuthConfigured = false,
    telegramAutoPostEnabled = true,
    youtubeAutoPostEnabled = true,
    platformTelegramBotConfigured = false,
    platformTelegramBotUsername = '',
    requirePro,
    hasActivePro,
    capabilities,
    prefill,
}: Props) {
    const { auth, flash } = usePage().props as any;
    const isLoggedIn = Boolean(auth?.user);
    const defaultAccountId = accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? '';

    const initialTab = (() => {
        if (prefill?.tab === 'compose' || prefill?.title || prefill?.caption) return 'compose';
        if (prefill?.tab === 'rules') return 'rules';
        if (prefill?.tab === 'queue') return 'queue';
        return accounts.length > 0 ? 'rules' : 'accounts';
    })();

    const [activeTab, setActiveTab] = useState<'accounts' | 'rules' | 'compose' | 'queue'>(initialTab);
    const [showTokenGuide, setShowTokenGuide] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [aiCaptionLoading, setAiCaptionLoading] = useState(false);
    const [aiTopicInput, setAiTopicInput] = useState(prefill?.title || '');
    const [aiTone, setAiTone] = useState<'engaging' | 'news' | 'islamic' | 'promotional'>('engaging');
    const [mediaPreview, setMediaPreview] = useState<string | null>(prefill?.media_url || null);

    // 1. Manual Page Connect Form
    const manualForm = useForm({
        page_id: '',
        access_token: '',
        custom_name: '',
    });

    // 1b. Telegram Channel Connect Form
    const telegramForm = useForm({
        channel_name: '',
        channel_id: '',
        bot_token: '',
    });

    // 2. Recurring Auto-Post Rule Form
    const ruleForm = useForm({
        social_account_id: defaultAccountId,
        name: 'প্রতিদিন সকালের ডেইলি কার্ড',
        rule_type: 'daily_card' as 'daily_card' | 'ai_quote' | 'rss_news',
        media_format: 'photo_card' as 'photo_card' | 'reel_video',
        schedule_time: '08:00',
        days_of_week: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'] as string[],
        district: 'dhaka',
        card_modules: ['prayer', 'weather', 'date', 'history'] as string[],
        ai_topic: 'islamic',
        custom_prompt: '',
        rss_url: '',
        brand_name: accounts[0]?.account_name || auth?.user?.name || 'ATRBD',
        theme_color: '#0a6b0a',
        add_first_comment_link: true,
        cross_post_instagram: false,
    });

    // 3. Scheduled Post / Reel Composer Form
    const postForm = useForm<{
        social_account_id: number | string;
        media_type: 'photo' | 'reel' | 'text';
        title: string;
        caption: string;
        first_comment: string;
        scheduled_at: string;
        publish_now: boolean;
        cross_post_instagram: boolean;
        media_url: string;
        media_file: File | null;
        source_type: string;
    }>({
        social_account_id: defaultAccountId,
        media_type: (prefill?.media_type === 'reel' ? 'reel' : prefill?.media_type === 'text' ? 'text' : 'photo'),
        title: prefill?.title || '',
        caption: prefill?.caption || '',
        first_comment: prefill?.first_comment || '',
        scheduled_at: '',
        publish_now: false,
        cross_post_instagram: false,
        media_url: prefill?.media_url || '',
        media_file: null,
        source_type: prefill?.media_type === 'reel' ? 'video_studio' : 'manual',
    });

    const handleConnectManual = (e: React.FormEvent) => {
        e.preventDefault();
        manualForm.post('/social-automation/accounts/manual', {
            preserveScroll: true,
            onSuccess: () => manualForm.reset(),
        });
    };

    const handleCreateRule = (e: React.FormEvent) => {
        e.preventDefault();
        ruleForm.post('/social-automation/rules', {
            preserveScroll: true,
        });
    };

    const handleSubmitPost = (publishNow: boolean) => {
        postForm.transform((data) => ({
            ...data,
            publish_now: publishNow,
        }));
        postForm.post('/social-automation/posts', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                postForm.reset('title', 'caption', 'first_comment', 'media_file', 'media_url');
                setMediaPreview(null);
                setActiveTab('queue');
            },
        });
    };

    const handlePreviewCard = async () => {
        setPreviewLoading(true);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/social-automation/preview-card', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    rule_type: ruleForm.data.rule_type,
                    district: ruleForm.data.district,
                    brand_name: ruleForm.data.brand_name,
                    theme_color: ruleForm.data.theme_color,
                    ai_topic: ruleForm.data.ai_topic,
                    custom_prompt: ruleForm.data.custom_prompt,
                    headline: ruleForm.data.name,
                }),
            });
            const data = await res.json();
            if (data?.ok && data?.url) {
                setPreviewUrl(`${data.url}?t=${Date.now()}`);
            } else {
                toast.error(data?.error || 'কার্ড প্রিভিউ তৈরি করা যায়নি।');
            }
        } catch {
            toast.error('প্রিভিউ লোড করতে সমস্যা হয়েছে।');
        } finally {
            setPreviewLoading(false);
        }
    };

    const handleGenerateCaption = async () => {
        const topic = aiTopicInput.trim() || postForm.data.title.trim() || 'আজকের বিশেষ ডিজাইন ও আপডেট';
        setAiCaptionLoading(true);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/social-automation/ai-caption', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                    Accept: 'application/json',
                },
                body: JSON.stringify({ topic, tone: aiTone }),
            });
            const data = await res.json();
            if (data?.ok && data?.caption) {
                postForm.setData('caption', data.caption);
            }
        } catch {
            // ignore
        } finally {
            setAiCaptionLoading(false);
        }
    };

    const toggleArrayItem = (arr: string[], value: string) =>
        arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];

    const statusBadge = (st: string) => {
        switch (st) {
            case 'published':
                return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">প্রকাশিত</span>;
            case 'scheduled':
                return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-50 text-sky-700 border border-sky-200">শিডিউলড</span>;
            case 'processing':
                return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">প্রসেসিং</span>;
            case 'failed':
                return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">ব্যর্থ</span>;
            default:
                return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-600">{st}</span>;
        }
    };

    const ruleTypeLabel = (t: string) =>
        ({
            daily_card: 'ডেইলি কার্ড (নামাজ/আবহাওয়া/তারিখ)',
            ai_quote: 'AI অটো কোট / ইসলামিক পোস্টার',
            rss_news: 'RSS অটো নিউজ ফটোকার্ড',
        }[t] || t);

    return (
        <MainLayout>
            <Head title="সোশ্যাল মিডিয়া অটোমেশন ও শিডিউলার — ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 pb-24 md:pb-12">
                {/* Hero Banner */}
                <div className="emerald-gradient rounded-[28px] p-6 sm:p-8 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2 max-w-2xl">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            Facebook Page + Instagram + Reels অটো-পোস্ট স্টুডিও
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            সোশ্যাল মিডিয়া অটো-ডিজাইন ও অটো-পোস্ট স্টুডিও
                        </h1>
                        <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                            আপনার Facebook পেজ যুক্ত করুন — প্রতিদিন নির্দিষ্ট সময়ে অটোমেটিক HD ফটোকার্ড (ডেইলি নামাজ/আবহাওয়া, AI কোট পোস্টার, RSS নিউজ কার্ড) অথবা রিলস ভিডিও তৈরি হয়ে সরাসরি পেজে পোস্ট হয়ে যাবে।
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <div className="px-4 py-2.5 rounded-2xl bg-white/15 border border-white/20 text-center min-w-[92px]">
                            <div className="text-lg font-black">{accounts.length}</div>
                            <div className="text-[10px] font-bold text-white/80">যুক্ত পেজ</div>
                        </div>
                        <div className="px-4 py-2.5 rounded-2xl bg-white/15 border border-white/20 text-center min-w-[92px]">
                            <div className="text-lg font-black">{rules.filter((r) => r.is_active).length}</div>
                            <div className="text-[10px] font-bold text-white/80">সক্রিয় রুল</div>
                        </div>
                        <div className="px-4 py-2.5 rounded-2xl bg-white/15 border border-white/20 text-center min-w-[92px]">
                            <div className="text-lg font-black">{posts.filter((p) => p.status === 'published').length}</div>
                            <div className="text-[10px] font-bold text-white/80">প্রকাশিত</div>
                        </div>
                    </div>
                </div>

                {/* Flash Alerts */}
                {flash?.success && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* Guest / PRO Notice */}
                {!isLoggedIn ? (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-8 text-center space-y-3">
                        <Share2 className="w-10 h-10 text-brand-600 mx-auto" />
                        <h2 className="text-lg font-black text-slate-900">শুরু করতে লগইন করুন</h2>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                            আপনার ফেসবুক পেজ যুক্ত করে অটো ফটোকার্ড, রিলস ভিডিও ও শিডিউল পোস্ট চালু করতে ফ্রি অ্যাকাউন্টে লগইন করুন।
                        </p>
                        <Link href="/login" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md">
                            লগইন করুন
                        </Link>
                    </div>
                ) : (
                    <>
                        {requirePro && !hasActivePro && (
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5 text-xs text-amber-900">
                                    <Crown className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                                    <div>
                                        <strong className="font-black block">PRO সাবস্ক্রিপশন প্রয়োজন</strong>
                                        <span>আপনি এখনই আপনার ফেসবুক পেজ যুক্ত করে নিতে পারবেন; তবে অটো-পোস্ট ও শিডিউলার চালাতে একটি সক্রিয় PRO প্যাকেজ লাগবে।</span>
                                    </div>
                                </div>
                                <Link href="/pricing" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shrink-0 self-start sm:self-auto">
                                    PRO প্যাকেজ দেখুন
                                </Link>
                            </div>
                        )}

                        {/* Navigation Tabs */}
                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-2 flex flex-wrap gap-1.5">
                            {([
                                { id: 'accounts', label: `১. পেজ ও চ্যানেল (${accounts.length})`, icon: Link2 },
                                { id: 'rules', label: `২. অটো-ডিজাইন রুল (${rules.length})`, icon: RefreshCw },
                                { id: 'compose', label: '৩. পোস্ট ও রিলস শিডিউল', icon: Send },
                                { id: 'queue', label: `৪. কিউ ও হিস্টোরি (${posts.length})`, icon: Calendar },
                            ] as const).map((tab) => {
                                const Icon = tab.icon;
                                const active = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-extrabold transition-all ${
                                            active ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                                        }`}
                                    >
                                        <Icon className="w-3.5 h-3.5" />
                                        <span>{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* ================= TAB 1: CONNECTED FACEBOOK PAGES ================= */}
                        {activeTab === 'accounts' && (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                                <div className="lg:col-span-5 space-y-4">
                                    {/* 1-Click Facebook OAuth Box */}
                                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3.5">
                                        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                            <Share2 className="w-4 h-4 text-blue-600" /> ১-ক্লিক Facebook পেজ কানেক্ট
                                        </h2>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            কোনো টোকেন কপি-পেস্ট ছাড়াই আপনার Facebook অ্যাকাউন্ট দিয়ে লগইন করে সরাসরি সব পেজ ও যুক্ত Instagram Business অ্যাকাউন্ট কানেক্ট করুন।
                                        </p>
                                        {metaOAuthConfigured ? (
                                            <a
                                                href="/social-automation/meta/connect"
                                                className="w-full py-3 px-4 rounded-2xl bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all"
                                            >
                                                <Share2 className="w-4 h-4" />
                                                <span>Facebook দিয়ে পেজ যুক্ত করুন</span>
                                            </a>
                                        ) : (
                                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                                                ১-ক্লিক Facebook OAuth এখনো অ্যাডমিন প্যানেল থেকে চালু করা হয়নি। নিচের ফর্ম থেকে Page ID ও Token দিয়ে এখনই পেজ যুক্ত করতে পারবেন।
                                            </div>
                                        )}
                                    </div>

                                    {/* Manual Token Connect Form */}
                                    <form onSubmit={handleConnectManual} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3.5 text-xs">
                                        <div className="flex items-center justify-between gap-2">
                                            <h3 className="text-sm font-black text-slate-900">ম্যানুয়াল Page ID ও Token দিয়ে যুক্ত করুন</h3>
                                            <button
                                                type="button"
                                                onClick={() => setShowTokenGuide((v) => !v)}
                                                className="text-[11px] font-bold text-brand-700 hover:underline"
                                            >
                                                {showTokenGuide ? 'গাইড লুকান' : 'কিভাবে পাবেন?'}
                                            </button>
                                        </div>

                                        {showTokenGuide && (
                                            <ol className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1 list-decimal list-inside leading-relaxed">
                                                <li>Facebook পেজের <strong>About → Page Transparency</strong> থেকে <strong>Page ID</strong> কপি করুন।</li>
                                                <li><strong>Meta Graph API Explorer</strong>-এ গিয়ে আপনার পেজ সিলেক্ট করে <code>pages_manage_posts</code> ও <code>pages_read_engagement</code> পারমিশনসহ Page Access Token জেনারেট করুন।</li>
                                                <li>নিচে পেস্ট করে সাবমিট করলেই লাইভ যাচাই হয়ে পেজ যুক্ত হয়ে যাবে।</li>
                                            </ol>
                                        )}

                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">Facebook Page ID *</label>
                                            <input
                                                type="text"
                                                required
                                                value={manualForm.data.page_id}
                                                onChange={(e) => manualForm.setData('page_id', e.target.value)}
                                                placeholder="যেমন: 109876543210123"
                                                className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">Page Access Token *</label>
                                            <textarea
                                                rows={3}
                                                required
                                                value={manualForm.data.access_token}
                                                onChange={(e) => manualForm.setData('access_token', e.target.value)}
                                                placeholder="EAAG..."
                                                className="w-full rounded-xl border-slate-200 font-mono text-[11px]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">কাস্টম নাম (ঐচ্ছিক)</label>
                                            <input
                                                type="text"
                                                value={manualForm.data.custom_name}
                                                onChange={(e) => manualForm.setData('custom_name', e.target.value)}
                                                placeholder="খালি রাখলে পেজের আসল নাম বসবে"
                                                className="w-full rounded-xl border-slate-200 text-xs"
                                            />
                                        </div>
                                        <button
                                            type="submit"
                                            disabled={manualForm.processing}
                                            className="w-full py-2.5 rounded-xl emerald-gradient text-white font-extrabold text-xs shadow-sm disabled:opacity-60"
                                        >
                                            {manualForm.processing ? 'যাচাই হচ্ছে...' : 'যাচাই করে পেজ যুক্ত করুন'}
                                        </button>
                                    </form>

                                    {/* YouTube Shorts Channel Connect */}
                                    {youtubeAutoPostEnabled && (
                                        <div className="bg-white rounded-[24px] border border-rose-200/80 shadow-card p-6 space-y-3">
                                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                                <Video className="w-4 h-4 text-rose-600" /> YouTube Shorts চ্যানেল কানেক্ট
                                            </h3>
                                            <p className="text-xs text-slate-600 leading-relaxed">
                                                Google OAuth দিয়ে আপনার YouTube চ্যানেল যুক্ত করুন — অটো তৈরি ৯:১৬ রিলস ও AI বাংলা ভয়েস ভিডিও সরাসরি YouTube Shorts-এ আপলোড হবে।
                                            </p>
                                            {youtubeOAuthConfigured ? (
                                                <a
                                                    href="/social-automation/youtube/connect"
                                                    className="w-full py-2.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm"
                                                >
                                                    <Video className="w-4 h-4" />
                                                    <span>Google দিয়ে YouTube চ্যানেল যুক্ত করুন</span>
                                                </a>
                                            ) : (
                                                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                                                    সুপার অ্যাডমিন `/admin/social-automation` থেকে Google/YouTube Client ID সেট করলেই ১-ক্লিক YouTube Shorts সংযোগ চালু হবে।
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Telegram Channel Auto-Post Connect */}
                                    {telegramAutoPostEnabled && (
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                telegramForm.post('/social-automation/accounts/telegram', {
                                                    preserveScroll: true,
                                                    onSuccess: () => telegramForm.reset(),
                                                });
                                            }}
                                            className="bg-white rounded-[24px] border border-sky-200/80 shadow-card p-6 space-y-3 text-xs"
                                        >
                                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                                <Send className="w-4 h-4 text-sky-600" /> Telegram চ্যানেল / গ্রুপ যুক্ত করুন
                                            </h3>
                                            <p className="text-[11px] text-slate-600 leading-relaxed">
                                                {platformTelegramBotUsername
                                                    ? `আপনার Telegram চ্যানেলে @${platformTelegramBotUsername}-কে Admin বানান, অথবা নিজস্ব Bot Token দিন।`
                                                    : 'আপনার Telegram চ্যানেলের @username বা Chat ID ও Bot Token দিয়ে অটো-পোস্ট চালু করুন।'}
                                            </p>
                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1">চ্যানেলের নাম *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={telegramForm.data.channel_name}
                                                    onChange={(e) => telegramForm.setData('channel_name', e.target.value)}
                                                    placeholder="যেমন: ATRBD Breaking News"
                                                    className="w-full rounded-xl border-slate-200 text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1">Channel @username বা Chat ID *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={telegramForm.data.channel_id}
                                                    onChange={(e) => telegramForm.setData('channel_id', e.target.value)}
                                                    placeholder="@mynewschannel অথবা -1001234567890"
                                                    className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1">
                                                    নিজস্ব Bot Token {platformTelegramBotConfigured ? '(ঐচ্ছিক — খালি রাখলে প্ল্যাটফর্ম বট চলবে)' : '*'}
                                                </label>
                                                <input
                                                    type="password"
                                                    required={!platformTelegramBotConfigured}
                                                    value={telegramForm.data.bot_token}
                                                    onChange={(e) => telegramForm.setData('bot_token', e.target.value)}
                                                    placeholder="123456789:AAF..."
                                                    className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                                />
                                            </div>
                                            <button
                                                type="submit"
                                                disabled={telegramForm.processing}
                                                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs shadow-sm disabled:opacity-60"
                                            >
                                                {telegramForm.processing ? 'যাচাই হচ্ছে...' : 'যাচাই করে Telegram চ্যানেল যুক্ত করুন'}
                                            </button>
                                        </form>
                                    )}
                                </div>

                                {/* Right: Connected Pages List */}
                                <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                                    <h3 className="text-sm font-black text-slate-900">আপনার যুক্ত করা Facebook পেজসমূহ ({accounts.length})</h3>
                                    {accounts.length === 0 ? (
                                        <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                                            <Share2 className="w-8 h-8 mx-auto text-slate-300" />
                                            <p>এখনো কোনো Facebook পেজ যুক্ত করা হয়নি। বামপাশ থেকে আপনার প্রথম পেজটি যুক্ত করুন।</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {accounts.map((acc) => (
                                                <div key={acc.id} className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        {acc.avatar_url ? (
                                                            <img src={acc.avatar_url} alt={acc.account_name} className="w-12 h-12 rounded-2xl object-cover border border-slate-200 shrink-0" />
                                                        ) : (
                                                            <div className="w-12 h-12 rounded-2xl emerald-gradient text-white font-black flex items-center justify-center shrink-0">
                                                                {acc.account_name.slice(0, 2).toUpperCase()}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="font-black text-slate-900 text-sm truncate">{acc.account_name}</span>
                                                                {acc.is_default && (
                                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">ডিফল্ট</span>
                                                                )}
                                                                {acc.ig_username && (
                                                                    <span className="px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200 text-[10px] font-bold">
                                                                        IG: @{acc.ig_username}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                                                Page ID: {acc.account_id}
                                                                {acc.last_posted_at && ` · সর্বশেষ পোস্ট: ${acc.last_posted_at}`}
                                                            </div>
                                                            {acc.last_error && (
                                                                <p className="text-[11px] text-rose-600 font-semibold mt-1">{acc.last_error}</p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        {!acc.is_default && (
                                                            <button
                                                                type="button"
                                                                onClick={() => router.post(`/social-automation/accounts/${acc.id}/default`, {}, { preserveScroll: true })}
                                                                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                                                            >
                                                                <Star className="w-3.5 h-3.5" /> ডিফল্ট
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                if (confirm(`"${acc.account_name}" পেজটি সংযোগ বিচ্ছিন্ন করবেন?`)) {
                                                                    router.delete(`/social-automation/accounts/${acc.id}`, { preserveScroll: true });
                                                                }
                                                            }}
                                                            className="p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                                                            title="সংযোগ বিচ্ছিন্ন করুন"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ================= TAB 2: RECURRING AUTO-DESIGN & AUTO-POST RULES ================= */}
                        {activeTab === 'rules' && (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                                <form onSubmit={handleCreateRule} className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <Plus className="w-4 h-4 text-brand-600" /> নতুন অটো-ডিজাইন ও অটো-পোস্ট রুল তৈরি করুন
                                    </h2>

                                    {accounts.length === 0 ? (
                                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                                            <p className="font-bold">আগে অন্তত ১টি Facebook পেজ যুক্ত করুন।</p>
                                            <button type="button" onClick={() => setActiveTab('accounts')} className="px-4 py-1.5 rounded-full emerald-gradient text-white font-extrabold text-[11px]">
                                                পেজ যুক্ত করতে যান
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">টার্গেট Facebook পেজ *</label>
                                                    <select
                                                        required
                                                        value={ruleForm.data.social_account_id}
                                                        onChange={(e) => ruleForm.setData('social_account_id', Number(e.target.value))}
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    >
                                                        {accounts.map((a) => (
                                                            <option key={a.id} value={a.id}>{a.account_name}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">রুলের নাম *</label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={ruleForm.data.name}
                                                        onChange={(e) => ruleForm.setData('name', e.target.value)}
                                                        placeholder="যেমন: সকালের নামাজ ও আবহাওয়া"
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    />
                                                </div>
                                            </div>

                                            {/* Rule Type Selector */}
                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1.5">কী ধরনের ডিজাইন অটো তৈরি হবে?</label>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                    {([
                                                        { id: 'daily_card', label: 'ডেইলি কার্ড', sub: 'নামাজ, আবহাওয়া, তারিখ' },
                                                        { id: 'ai_quote', label: 'AI পোস্টার', sub: 'ইসলামিক/মোটিভেশনাল' },
                                                        { id: 'rss_news', label: 'RSS নিউজ কার্ড', sub: 'পোর্টাল থেকে অটো কার্ড' },
                                                    ] as const).map((opt) => (
                                                        <button
                                                            key={opt.id}
                                                            type="button"
                                                            onClick={() => ruleForm.setData('rule_type', opt.id)}
                                                            className={`p-3 rounded-2xl border text-left transition-all ${
                                                                ruleForm.data.rule_type === opt.id
                                                                    ? 'bg-brand-50 border-brand-500 text-brand-800 shadow-2xs'
                                                                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                                                            }`}
                                                        >
                                                            <div className="font-black text-xs">{opt.label}</div>
                                                            <div className="text-[10px] opacity-80 mt-0.5">{opt.sub}</div>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Format + Time */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">পোস্ট ফরম্যাট</label>
                                                    <select
                                                        value={ruleForm.data.media_format}
                                                        onChange={(e) => ruleForm.setData('media_format', e.target.value as 'photo_card' | 'reel_video')}
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    >
                                                        <option value="photo_card">🖼️ HD ফটোকার্ড (1080×1080 PNG)</option>
                                                        <option value="reel_video">
                                                            🎬 অটো রিলস ভিডিও {capabilities.ffmpeg ? '(FFmpeg সক্রিয়)' : '(FFmpeg না থাকলে ফটোকার্ড)'}
                                                        </option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">প্রতিদিন কোন সময়ে পোস্ট হবে (BD সময়)</label>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={ruleForm.data.schedule_time}
                                                        onChange={(e) => ruleForm.setData('schedule_time', e.target.value)}
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    />
                                                </div>
                                            </div>

                                            {/* Days of Week */}
                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1.5">সপ্তাহের যে দিনগুলোতে চলবে</label>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {WEEK_DAYS.map((d) => {
                                                        const selected = ruleForm.data.days_of_week.includes(d.key);
                                                        return (
                                                            <button
                                                                key={d.key}
                                                                type="button"
                                                                onClick={() => ruleForm.setData('days_of_week', toggleArrayItem(ruleForm.data.days_of_week, d.key))}
                                                                className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition-all ${
                                                                    selected ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                                                                }`}
                                                            >
                                                                {d.label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Conditional Fields per Rule Type */}
                                            {ruleForm.data.rule_type === 'daily_card' && (
                                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                                                    <div>
                                                        <label className="block font-extrabold text-slate-700 mb-1">জেলা নির্বাচন করুন (৬৪ জেলা)</label>
                                                        <select
                                                            value={ruleForm.data.district}
                                                            onChange={(e) => ruleForm.setData('district', e.target.value)}
                                                            className="w-full rounded-xl border-slate-200 text-xs font-bold bg-white"
                                                        >
                                                            {districts.map((dist) => (
                                                                <option key={dist.slug} value={dist.slug}>{dist.name_bn}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block font-extrabold text-slate-700 mb-1.5">কার্ডে যা যা থাকবে</label>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {DAILY_MODULES.map((m) => {
                                                                const on = ruleForm.data.card_modules.includes(m.key);
                                                                return (
                                                                    <button
                                                                        key={m.key}
                                                                        type="button"
                                                                        onClick={() => ruleForm.setData('card_modules', toggleArrayItem(ruleForm.data.card_modules, m.key))}
                                                                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                                                                            on ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                                                                        }`}
                                                                    >
                                                                        {m.label}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {ruleForm.data.rule_type === 'ai_quote' && (
                                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                                                    <div>
                                                        <label className="block font-extrabold text-slate-700 mb-1">AI পোস্টের বিষয়</label>
                                                        <select
                                                            value={ruleForm.data.ai_topic}
                                                            onChange={(e) => ruleForm.setData('ai_topic', e.target.value)}
                                                            className="w-full rounded-xl border-slate-200 text-xs font-bold bg-white"
                                                        >
                                                            <option value="islamic">ইসলামিক বাণী ও আমল</option>
                                                            <option value="motivational">মোটিভেশনাল ও সফলতার উক্তি</option>
                                                            <option value="tech">টেক ও ডিজিটাল টিপস</option>
                                                            <option value="health">সুস্থ থাকার টিপস</option>
                                                            <option value="bangladesh">বাংলাদেশ ও সংস্কৃতি</option>
                                                            <option value="custom">কাস্টম প্রম্পট</option>
                                                        </select>
                                                    </div>
                                                    {ruleForm.data.ai_topic === 'custom' && (
                                                        <div>
                                                            <label className="block font-extrabold text-slate-700 mb-1">কাস্টম নির্দেশনা</label>
                                                            <textarea
                                                                rows={2}
                                                                value={ruleForm.data.custom_prompt}
                                                                onChange={(e) => ruleForm.setData('custom_prompt', e.target.value)}
                                                                placeholder="যেমন: প্রতিদিনের ব্যবসা ও উদ্যোক্তাদের জন্য ১টি ছোট্ট বাংলা টিপস লিখুন"
                                                                className="w-full rounded-xl border-slate-200 text-xs bg-white"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {ruleForm.data.rule_type === 'rss_news' && (
                                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                                                    <label className="block font-extrabold text-slate-700">নিউজ পোর্টাল RSS ফিড URL *</label>
                                                    <input
                                                        type="url"
                                                        required
                                                        value={ruleForm.data.rss_url}
                                                        onChange={(e) => ruleForm.setData('rss_url', e.target.value)}
                                                        placeholder="https://yourportal.com/feed"
                                                        className="w-full rounded-xl border-slate-200 text-xs font-mono bg-white"
                                                    />
                                                    <p className="text-[10px] text-slate-500">নতুন খবর এলেই অটোমেটিক ব্র্যান্ডেড ফটোকার্ড তৈরি করে পেজে পোস্ট ও ফার্স্ট কমেন্টে লিংক দেবে।</p>
                                                </div>
                                            )}

                                            {/* Brand Name & Theme Color */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">কার্ডে ব্র্যান্ড / পেজের নাম</label>
                                                    <input
                                                        type="text"
                                                        value={ruleForm.data.brand_name}
                                                        onChange={(e) => ruleForm.setData('brand_name', e.target.value)}
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">কার্ডের থিম কালার</label>
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="color"
                                                            value={ruleForm.data.theme_color}
                                                            onChange={(e) => ruleForm.setData('theme_color', e.target.value)}
                                                            className="w-10 h-9 rounded-xl border border-slate-200 p-0.5 cursor-pointer"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={ruleForm.data.theme_color}
                                                            onChange={(e) => ruleForm.setData('theme_color', e.target.value)}
                                                            className="flex-1 rounded-xl border-slate-200 font-mono text-xs font-bold"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap gap-4 pt-1">
                                                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={ruleForm.data.add_first_comment_link}
                                                        onChange={(e) => ruleForm.setData('add_first_comment_link', e.target.checked)}
                                                        className="rounded text-brand-600 focus:ring-brand-500"
                                                    />
                                                    <span>প্রথম কমেন্টে লিংক যুক্ত করুন</span>
                                                </label>
                                                <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={ruleForm.data.cross_post_instagram}
                                                        onChange={(e) => ruleForm.setData('cross_post_instagram', e.target.checked)}
                                                        className="rounded text-brand-600 focus:ring-brand-500"
                                                    />
                                                    <span>Instagram Business-এও ক্রস-পোস্ট</span>
                                                </label>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 pt-2">
                                                <button
                                                    type="button"
                                                    disabled={previewLoading}
                                                    onClick={handlePreviewCard}
                                                    className="px-4 py-2.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 font-extrabold text-xs inline-flex items-center gap-1.5"
                                                >
                                                    {previewLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                                                    <span>লাইভ কার্ড প্রিভিউ</span>
                                                </button>
                                                <button
                                                    type="submit"
                                                    disabled={ruleForm.processing}
                                                    className="flex-1 py-2.5 px-5 rounded-xl emerald-gradient text-white font-extrabold text-xs shadow-md disabled:opacity-60"
                                                >
                                                    {ruleForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'অটো-পোস্ট রুল চালু করুন'}
                                                </button>
                                            </div>

                                            {previewUrl && (
                                                <div className="pt-2 space-y-1.5">
                                                    <span className="text-[11px] font-extrabold text-slate-500 block">সার্ভার থেকে জেনারেট করা HD কার্ড প্রিভিউ (1080×1080):</span>
                                                    <img src={previewUrl} alt="Card Preview" className="w-full max-w-xs mx-auto rounded-2xl border border-slate-200 shadow-md" />
                                                </div>
                                            )}
                                        </>
                                    )}
                                </form>

                                {/* Right: Active Recurring Rules List */}
                                <div className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                                    <h3 className="text-sm font-black text-slate-900">চালু থাকা অটো-পোস্ট রুলসমূহ ({rules.length})</h3>
                                    {rules.length === 0 ? (
                                        <div className="py-12 text-center text-xs text-slate-400">
                                            এখনো কোনো অটো-পোস্ট রুল তৈরি করা হয়নি।
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {rules.map((r) => (
                                                <div key={r.id} className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2.5 text-xs">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="font-black text-slate-900">{r.name}</span>
                                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${r.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                                                    {r.is_active ? 'চালু' : 'বন্ধ'}
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                                                                    {r.media_format === 'reel_video' ? '🎬 রিলস' : '🖼️ ফটোকার্ড'}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-500 mt-1">
                                                                পেজ: <strong>{r.account_name || '-'}</strong> · ধরন: {ruleTypeLabel(r.rule_type)} · সময়: <strong>{r.schedule_time}</strong> · মোট পোস্ট: <strong>{r.total_posts}</strong>
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {r.last_message && (
                                                        <div className={`p-2 rounded-xl text-[11px] font-semibold ${r.last_status === 'sent' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                                                            {r.last_run_at ? `[${r.last_run_at}] ` : ''}{r.last_message}
                                                        </div>
                                                    )}

                                                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => router.post(`/social-automation/rules/${r.id}/run-now`, {}, { preserveScroll: true })}
                                                            className="px-3 py-1.5 rounded-xl emerald-gradient text-white text-[11px] font-extrabold inline-flex items-center gap-1"
                                                        >
                                                            <Play className="w-3 h-3" /> এখনই রান করুন
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => router.post(`/social-automation/rules/${r.id}/toggle`, {}, { preserveScroll: true })}
                                                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Power className="w-3 h-3" /> {r.is_active ? 'বন্ধ করুন' : 'চালু করুন'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                if (confirm(`"${r.name}" রুলটি মুছে ফেলবেন?`)) {
                                                                    router.delete(`/social-automation/rules/${r.id}`, { preserveScroll: true });
                                                                }
                                                            }}
                                                            className="p-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ================= TAB 3: MANUAL PHOTO / REEL COMPOSER & SCHEDULER ================= */}
                        {activeTab === 'compose' && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-5 text-xs">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                                    <div>
                                        <h2 className="text-base font-black text-slate-900">ফটোকার্ড বা রিলস ভিডিও পোস্ট / শিডিউল করুন</h2>
                                        <p className="text-[11px] text-slate-500 mt-0.5">আপনার তৈরি যেকোনো ফ্রেম, ফটোকার্ড বা রিলস ভিডিও আপলোড করে এখনই অথবা নির্দিষ্ট তারিখ-সময়ে ফেসবুক পেজে পোস্ট করুন।</p>
                                    </div>
                                    <Link href="/news-card/video" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[11px] font-extrabold shrink-0">
                                        <Video className="w-3.5 h-3.5" /> রিলস স্টুডিওতে বানান
                                    </Link>
                                </div>

                                {accounts.length === 0 ? (
                                    <div className="p-6 text-center bg-amber-50 rounded-2xl border border-amber-200 space-y-2">
                                        <p className="font-bold text-amber-900">পোস্ট বা শিডিউল করার আগে আপনার Facebook পেজ যুক্ত করুন।</p>
                                        <button type="button" onClick={() => setActiveTab('accounts')} className="px-4 py-2 rounded-full emerald-gradient text-white font-extrabold text-xs">
                                            পেজ যুক্ত করুন
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                                        <div className="lg:col-span-7 space-y-4">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">Facebook পেজ *</label>
                                                    <select
                                                        value={postForm.data.social_account_id}
                                                        onChange={(e) => postForm.setData('social_account_id', Number(e.target.value))}
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    >
                                                        {accounts.map((a) => (
                                                            <option key={a.id} value={a.id}>{a.account_name}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">মিডিয়া ধরন</label>
                                                    <div className="grid grid-cols-3 gap-1.5">
                                                        {([
                                                            { id: 'photo', label: 'ফটোকার্ড', icon: ImageIcon },
                                                            { id: 'reel', label: 'রিলস ভিডিও', icon: Video },
                                                            { id: 'text', label: 'শুধু লেখা', icon: Send },
                                                        ] as const).map((m) => {
                                                            const Icon = m.icon;
                                                            const on = postForm.data.media_type === m.id;
                                                            return (
                                                                <button
                                                                    key={m.id}
                                                                    type="button"
                                                                    onClick={() => postForm.setData('media_type', m.id)}
                                                                    className={`py-2 px-2 rounded-xl border font-extrabold text-[11px] inline-flex items-center justify-center gap-1 ${
                                                                        on ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                                                                    }`}
                                                                >
                                                                    <Icon className="w-3.5 h-3.5" /> {m.label}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* AI Bangla Caption Helper */}
                                            <div className="p-3.5 rounded-2xl bg-brand-50/70 border border-emerald-200/80 space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-extrabold text-brand-800 inline-flex items-center gap-1.5">
                                                        <Wand2 className="w-3.5 h-3.5" /> AI বাংলা ক্যাপশন ও হ্যাশট্যাগ জেনারেটর
                                                    </span>
                                                    <select
                                                        value={aiTone}
                                                        onChange={(e) => setAiTone(e.target.value as any)}
                                                        className="rounded-lg border-emerald-200 text-[11px] font-bold py-1 pl-2 pr-7 bg-white"
                                                    >
                                                        <option value="engaging">আকর্ষণীয়</option>
                                                        <option value="news">সংবাদধর্মী</option>
                                                        <option value="islamic">ইসলামিক</option>
                                                        <option value="promotional">প্রোমোশনাল</option>
                                                    </select>
                                                </div>
                                                <div className="flex gap-2">
                                                    <input
                                                        type="text"
                                                        value={aiTopicInput}
                                                        onChange={(e) => setAiTopicInput(e.target.value)}
                                                        placeholder="পোস্টের বিষয় লিখুন (যেমন: জুম্মা মোবারক শুভেচ্ছা বা ব্রেকিং নিউজ)..."
                                                        className="flex-1 rounded-xl border-emerald-200 text-xs bg-white"
                                                    />
                                                    <button
                                                        type="button"
                                                        disabled={aiCaptionLoading}
                                                        onClick={handleGenerateCaption}
                                                        className="px-4 py-2 rounded-xl emerald-gradient text-white font-extrabold text-xs shrink-0 inline-flex items-center gap-1"
                                                    >
                                                        {aiCaptionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                                        <span>লিখুন</span>
                                                    </button>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1">পোস্ট ক্যাপশন / বিবরণ *</label>
                                                <textarea
                                                    rows={5}
                                                    required
                                                    value={postForm.data.caption}
                                                    onChange={(e) => postForm.setData('caption', e.target.value)}
                                                    placeholder="আপনার ফেসবুক পোস্ট বা রিলসের ক্যাপশন ও হ্যাশট্যাগ লিখুন..."
                                                    className="w-full rounded-2xl border-slate-200 text-xs"
                                                />
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">প্রথম কমেন্ট (ঐচ্ছিক — লিংক দেওয়ার জন্য সেরা)</label>
                                                    <input
                                                        type="text"
                                                        value={postForm.data.first_comment}
                                                        onChange={(e) => postForm.setData('first_comment', e.target.value)}
                                                        placeholder="যেমন: বিস্তারিত পড়ুন: https://atrbd.com"
                                                        className="w-full rounded-xl border-slate-200 text-xs"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">শিডিউল তারিখ ও সময় (BD সময়)</label>
                                                    <input
                                                        type="datetime-local"
                                                        value={postForm.data.scheduled_at}
                                                        onChange={(e) => postForm.setData('scheduled_at', e.target.value)}
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    />
                                                </div>
                                            </div>

                                            <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={postForm.data.cross_post_instagram}
                                                    onChange={(e) => postForm.setData('cross_post_instagram', e.target.checked)}
                                                    className="rounded text-brand-600 focus:ring-brand-500"
                                                />
                                                <span>যুক্ত Instagram Business অ্যাকাউন্টেও একসাথে পোস্ট করুন</span>
                                            </label>

                                            <div className="flex flex-wrap gap-2.5 pt-2">
                                                <button
                                                    type="button"
                                                    disabled={postForm.processing || !postForm.data.caption.trim()}
                                                    onClick={() => handleSubmitPost(false)}
                                                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                                                >
                                                    <Clock className="w-4 h-4" /> শিডিউল কিউতে রাখুন
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={postForm.processing || !postForm.data.caption.trim()}
                                                    onClick={() => handleSubmitPost(true)}
                                                    className="px-6 py-2.5 rounded-xl emerald-gradient text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-md disabled:opacity-50"
                                                >
                                                    <Send className="w-4 h-4" /> এখনই প্রকাশ করুন
                                                </button>
                                            </div>
                                        </div>

                                        {/* Right: Media Uploader & Preview */}
                                        <div className="lg:col-span-5 space-y-3">
                                            {postForm.data.media_type !== 'text' && (
                                                <div className="p-5 rounded-2xl border-2 border-dashed border-emerald-200 bg-brand-50/40 text-center space-y-3">
                                                    <Upload className="w-8 h-8 text-brand-600 mx-auto" />
                                                    <div>
                                                        <p className="font-extrabold text-slate-900">
                                                            {postForm.data.media_type === 'reel'
                                                                ? 'রিলস ভিডিও আপলোড করুন (MP4 / WebM — সর্বোচ্চ 100MB)'
                                                                : 'ফটোকার্ড / ডিজাইন আপলোড করুন (PNG / JPG / WebP)'}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                                            {postForm.data.media_type === 'reel'
                                                                ? '৯:১৬ ভার্টিক্যাল ভিডিও (রিলস স্টুডিও থেকে বানানো ভিডিও সরাসরি এখানে আপলোড করতে পারবেন)'
                                                                : '১:১ বা ৪:৫ সাইজের ফটোকার্ড ফেসবুকে সবচেয়ে ভালো দেখায়'}
                                                        </p>
                                                    </div>
                                                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl emerald-gradient text-white font-extrabold text-xs cursor-pointer shadow-xs">
                                                        <Upload className="w-3.5 h-3.5" /> ফাইল নির্বাচন করুন
                                                        <input
                                                            type="file"
                                                            accept={postForm.data.media_type === 'reel' ? 'video/mp4,video/webm,video/quicktime' : 'image/png,image/jpeg,image/webp'}
                                                            className="hidden"
                                                            onChange={(e) => {
                                                                const f = e.target.files?.[0];
                                                                if (f) {
                                                                    postForm.setData('media_file', f);
                                                                    setMediaPreview(URL.createObjectURL(f));
                                                                }
                                                            }}
                                                        />
                                                    </label>

                                                    {mediaPreview && (
                                                        <div className="pt-2">
                                                            {postForm.data.media_type === 'reel' ? (
                                                                <video src={mediaPreview} controls className="max-h-64 mx-auto rounded-xl border border-slate-200 bg-black" />
                                                            ) : (
                                                                <img src={mediaPreview} alt="Upload preview" className="max-h-64 mx-auto rounded-xl border border-slate-200 object-contain bg-white" />
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ================= TAB 4: SCHEDULED QUEUE & PUBLISH LOGS ================= */}
                        {activeTab === 'queue' && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                                <h3 className="text-sm font-black text-slate-900">শিডিউল কিউ ও প্রকাশিত পোস্ট লগ ({posts.length})</h3>
                                {posts.length === 0 ? (
                                    <div className="py-12 text-center text-xs text-slate-400">
                                        এখনো কোনো শিডিউল বা প্রকাশিত পোস্ট নেই।
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {posts.map((p) => (
                                            <div key={p.id} className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                                                <div className="flex items-start gap-3 min-w-0">
                                                    {p.media_url && p.media_type === 'photo' ? (
                                                        <img src={p.media_url} alt="" className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0 bg-white" />
                                                    ) : (
                                                        <div className="w-14 h-14 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                                                            {p.media_type === 'reel' ? <Video className="w-6 h-6" /> : <ImageIcon className="w-6 h-6" />}
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            {statusBadge(p.status)}
                                                            <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                                                                {p.media_type === 'reel' ? '🎬 Reel' : p.media_type === 'photo' ? '🖼️ Photo' : '📝 Text'}
                                                            </span>
                                                            <span className="font-extrabold text-slate-900 truncate">{p.account_name || '-'}</span>
                                                        </div>
                                                        <p className="text-slate-700 font-semibold line-clamp-2 mt-1">{p.caption}</p>
                                                        <p className="text-[11px] text-slate-500 mt-1">
                                                            {p.published_at ? `প্রকাশিত: ${p.published_at}` : p.scheduled_at ? `শিডিউল: ${p.scheduled_at}` : ''}
                                                        </p>
                                                        {p.error_message && <p className="text-[11px] text-rose-600 font-bold mt-1">ত্রুটি: {p.error_message}</p>}
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                                    {p.remote_permalink && (
                                                        <a
                                                            href={p.remote_permalink}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-[11px] font-extrabold inline-flex items-center gap-1"
                                                        >
                                                            <ExternalLink className="w-3.5 h-3.5" /> ফেসবুকে দেখুন
                                                        </a>
                                                    )}
                                                    {(p.status === 'scheduled' || p.status === 'failed') && (
                                                        <button
                                                            type="button"
                                                            onClick={() => router.post(`/social-automation/posts/${p.id}/publish-now`, {}, { preserveScroll: true })}
                                                            className="px-3 py-1.5 rounded-xl emerald-gradient text-white text-[11px] font-extrabold inline-flex items-center gap-1"
                                                        >
                                                            <Send className="w-3 h-3" /> {p.status === 'failed' ? 'আবার চেষ্টা' : 'এখনই পোস্ট'}
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (confirm('এই শিডিউল পোস্টটি মুছে ফেলবেন?')) {
                                                                router.delete(`/social-automation/posts/${p.id}`, { preserveScroll: true });
                                                            }
                                                        }}
                                                        className="p-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </MainLayout>
    );
}
