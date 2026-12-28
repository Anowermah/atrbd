import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import PromoStudioTab, { ConnectedSocialTarget, PromoPreset, PromoTheme } from '@/Components/PromoStudioTab';
import PromoCalendarTab, { PromoCalendarProp } from '@/Components/PromoCalendarTab';
import {
    Share2,
    Save,
    Play,
    Copy,
    Check,
    RotateCcw,
    CheckCircle2,
    AlertTriangle,
    ExternalLink,
    Clock,
    Cpu,
    ShieldCheck,
    Trash2,
    RefreshCw,
    HardDrive,
    Zap,
    Power,
    Activity,
    ListChecks,
    CalendarClock,
    Wifi,
    Sparkles,
} from 'lucide-react';

interface AccountItem {
    id: number;
    user_name: string;
    user_email: string;
    account_id: string;
    account_name: string;
    avatar_url?: string;
    ig_username?: string;
    is_active: boolean;
    token_status: string;
    token_expires_at?: string | null;
    granted_scopes: string[];
    last_health_check_at?: string | null;
    last_posted_at?: string | null;
    last_error?: string | null;
}

interface RuleItem {
    id: number;
    user_name: string;
    account_name: string;
    name: string;
    rule_type: string;
    media_format: string;
    schedule_time: string;
    is_active: boolean;
    last_run_at?: string | null;
    last_status?: string | null;
    last_message?: string | null;
    total_posts: number;
}

interface PostItem {
    id: number;
    user_name: string;
    account_name: string;
    media_type: string;
    source_type: string;
    title?: string;
    status: string;
    retry_count: number;
    next_retry_at?: string | null;
    scheduled_at?: string | null;
    published_at?: string | null;
    remote_permalink?: string | null;
    error_message?: string | null;
}

interface CronLogItem {
    id: number;
    job_key: string;
    trigger_source: string;
    status: string;
    duration_ms: number;
    processed_count: number;
    failed_count: number;
    summary?: string | null;
    error_message?: string | null;
    ran_at?: string | null;
}

interface Props {
    isSuperAdmin: boolean;
    postFilter: string;
    settings: {
        social_automation_enabled: boolean;
        social_automation_require_pro: boolean;
        cron_social_enabled: boolean;
        cron_daily_enabled: boolean;
        cron_news_pilot_enabled: boolean;
        social_reels_ai_voice_enabled?: boolean;
        social_queue_async_enabled?: boolean;
        telegram_autopost_enabled?: boolean;
        fb_auto_first_comment_enabled?: boolean;
        fb_default_first_comment_template?: string;
        youtube_autopost_enabled?: boolean;
        youtube_autopost_require_pro?: boolean;
        youtube_client_id?: string;
        effective_youtube_client_id?: string;
        has_youtube_client_secret?: boolean;
        youtube_credentials_source?: string;
        youtube_default_privacy?: string;
        youtube_callback_url?: string;
        linkedin_autopost_enabled?: boolean;
        linkedin_client_id?: string;
        effective_linkedin_client_id?: string;
        has_linkedin_client_secret?: boolean;
        linkedin_default_org_urn?: string;
        linkedin_callback_url?: string;
        linkedin_configured?: boolean;
        queue_driver?: string;
        meta_app_id: string;
        effective_meta_app_id: string;
        has_meta_app_secret: boolean;
        credentials_source: string;
        meta_graph_version: string;
        oauth_callback_url: string;
        deauthorize_url: string;
        data_deletion_url: string;
        cron_web_url: string;
        cron_last_run_at: string;
        cron_last_summary: string;
    };
    cronHealth: {
        state: 'healthy' | 'delayed' | 'stale' | string;
        label: string;
        minutes_ago: number | null;
        last_ran_at: string | null;
        last_status: string | null;
        last_summary: string;
    };
    cronLogs: CronLogItem[];
    mediaStats: {
        cards_count: number;
        cards_mb: number;
        reels_count: number;
        reels_mb: number;
        total_mb: number;
    };
    capabilities: {
        gd: boolean;
        banglaFont: boolean;
        ffmpeg: boolean;
    };
    stats: {
        accounts: number;
        activeRules: number;
        scheduledPosts: number;
        processingPosts: number;
        publishedPosts: number;
        failedPosts: number;
    };
    accounts: AccountItem[];
    rules: RuleItem[];
    recentPosts: PostItem[];
    promoPresets?: PromoPreset[];
    promoThemes?: PromoTheme[];
    connectedTargets?: ConnectedSocialTarget[];
    promoCalendar?: PromoCalendarProp;
}

type TabId = 'overview' | 'promo' | 'calendar' | 'accounts' | 'rules' | 'posts' | 'cron';

function getCsrfToken(): string {
    return (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
}

export default function AdminSocialAutomation({
    isSuperAdmin,
    postFilter = 'all',
    settings,
    cronHealth,
    cronLogs = [],
    mediaStats,
    capabilities,
    stats,
    accounts = [],
    rules = [],
    recentPosts = [],
    promoPresets = [],
    promoThemes = [],
    connectedTargets = [],
    promoCalendar,
}: Props) {
    const [activeTab, setActiveTab] = useState<TabId>(() => {
        if (typeof window === 'undefined') return 'overview';
        const param = new URLSearchParams(window.location.search).get('tab');
        if (param === 'promo' || param === 'calendar' || param === 'accounts' || param === 'rules' || param === 'posts' || param === 'cron') {
            return param;
        }
        return 'overview';
    });
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [runningCron, setRunningCron] = useState<string | null>(null);
    const [testingMeta, setTestingMeta] = useState(false);
    const [metaTestResult, setMetaTestResult] = useState<{ ok: boolean; message: string } | null>(null);
    const [tokenCheckMap, setTokenCheckMap] = useState<Record<number, { loading?: boolean; ok?: boolean; message?: string }>>({});
    const [localMediaStats, setLocalMediaStats] = useState(mediaStats);
    const [cleanupDays, setCleanupDays] = useState(30);
    const [cleaningMedia, setCleaningMedia] = useState(false);
    const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);

    const form = useForm({
        social_automation_enabled: settings.social_automation_enabled,
        social_automation_require_pro: settings.social_automation_require_pro,
        cron_social_enabled: settings.cron_social_enabled,
        cron_daily_enabled: settings.cron_daily_enabled,
        cron_news_pilot_enabled: settings.cron_news_pilot_enabled,
        social_reels_ai_voice_enabled: settings.social_reels_ai_voice_enabled !== false,
        social_queue_async_enabled: Boolean(settings.social_queue_async_enabled),
        telegram_autopost_enabled: settings.telegram_autopost_enabled !== false,
        fb_auto_first_comment_enabled: settings.fb_auto_first_comment_enabled !== false,
        fb_default_first_comment_template: settings.fb_default_first_comment_template || 'বিস্তারিত পড়ুন লিংকে: {link}',
        youtube_autopost_enabled: settings.youtube_autopost_enabled !== false,
        youtube_autopost_require_pro: settings.youtube_autopost_require_pro !== false,
        youtube_client_id: settings.youtube_client_id || '',
        youtube_client_secret: '',
        youtube_default_privacy: settings.youtube_default_privacy || 'public',
        linkedin_autopost_enabled: settings.linkedin_autopost_enabled !== false,
        linkedin_client_id: settings.linkedin_client_id || '',
        linkedin_client_secret: '',
        linkedin_default_org_urn: settings.linkedin_default_org_urn || '',
        meta_app_id: settings.meta_app_id || '',
        meta_app_secret: '',
        meta_graph_version: settings.meta_graph_version || 'v21.0',
    });

    const copyText = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            // ignore clipboard denial
        }
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1800);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/social-automation/settings', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('meta_app_secret', '');
                form.setData('linkedin_client_secret', '');
            },
        });
    };

    const handleRunJob = (job: 'all' | 'social' | 'daily' | 'news_pilot' | 'cleanup') => {
        setRunningCron(job);
        router.post(job === 'all' ? '/admin/social-automation/run-now' : `/admin/social-automation/run-job/${job}`, {}, {
            preserveScroll: true,
            onFinish: () => setRunningCron(null),
        });
    };

    const handleTestMeta = async () => {
        setTestingMeta(true);
        setMetaTestResult(null);
        try {
            const res = await fetch('/admin/social-automation/test-meta', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
            });
            const data = await res.json().catch(() => null);
            setMetaTestResult({
                ok: Boolean(data?.ok),
                message: data?.message || 'Meta সংযোগ যাচাই ব্যর্থ হয়েছে।',
            });
        } catch {
            setMetaTestResult({ ok: false, message: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setTestingMeta(false);
        }
    };

    const handleCheckToken = async (accountId: number) => {
        setTokenCheckMap((prev) => ({ ...prev, [accountId]: { loading: true } }));
        try {
            const res = await fetch(`/admin/social-automation/accounts/${accountId}/check-token`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
            });
            const data = await res.json().catch(() => null);
            setTokenCheckMap((prev) => ({
                ...prev,
                [accountId]: { ok: Boolean(data?.ok), message: data?.message || 'টোকেন চেক ব্যর্থ হয়েছে।' },
            }));
            router.reload({ only: ['accounts'] });
        } catch {
            setTokenCheckMap((prev) => ({ ...prev, [accountId]: { ok: false, message: 'সার্ভার ত্রুটি।' } }));
        }
    };

    const handleCleanupMedia = async () => {
        setCleaningMedia(true);
        setCleanupNotice(null);
        try {
            const res = await fetch('/admin/social-automation/cleanup-media', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ days: cleanupDays }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success) {
                setCleanupNotice(data.message);
                if (data.stats) setLocalMediaStats(data.stats);
            } else {
                setCleanupNotice('মিডিয়া ক্লিনআপ ব্যর্থ হয়েছে।');
            }
        } catch {
            setCleanupNotice('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
        } finally {
            setCleaningMedia(false);
        }
    };

    const applyPostFilter = (status: string) => {
        router.get('/admin/social-automation', { status }, { preserveState: true, preserveScroll: true, only: ['recentPosts', 'postFilter'] });
    };

    const healthBadge =
        cronHealth.state === 'healthy'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : cronHealth.state === 'delayed'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-rose-50 border-rose-200 text-rose-800';

    const tabs: { id: TabId; label: string; icon: any; badge?: number }[] = [
        { id: 'overview', label: 'ওভারভিউ ও OAuth', icon: Share2 },
        { id: 'promo', label: 'প্রমো পোস্ট স্টুডিও', icon: Sparkles },
        { id: 'calendar', label: 'কনটেন্ট ক্যালেন্ডার', icon: CalendarClock, badge: promoCalendar?.counts?.draft || 0 },
        { id: 'accounts', label: 'যুক্ত পেজসমূহ', icon: ShieldCheck, badge: accounts.length },
        { id: 'rules', label: 'অটো-রুলসমূহ', icon: ListChecks, badge: rules.length },
        { id: 'posts', label: 'পোস্ট কিউ ও লগ', icon: Activity, badge: recentPosts.length },
        { id: 'cron', label: 'ক্রন লগ ও ডিস্ক', icon: HardDrive, badge: cronLogs.length },
    ];

    const cpanelCmd = '* * * * * cd /home/USERNAME/public_html && php artisan schedule:run >> /dev/null 2>&1';
    const aaPanelCmd = 'cd /www/wwwroot/atrbd.com && php artisan schedule:run >> /dev/null 2>&1';

    return (
        <AdminLayout
            title="সোশ্যাল অটোমেশন ও ক্রন মনিটর"
            subtitle="Meta Facebook OAuth, এনক্রিপ্টেড টোকেন হেলথ, অটো-রুল কন্ট্রোল ও সার্ভার ক্রন হার্টবিট মনিটর"
        >
            <Head title="সোশ্যাল অটোমেশন — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                    {[
                        { label: 'যুক্ত পেজ', val: stats.accounts, tone: 'text-slate-900' },
                        { label: 'সক্রিয় রুল', val: stats.activeRules, tone: 'text-brand-700' },
                        { label: 'শিডিউল কিউ', val: stats.scheduledPosts, tone: 'text-sky-700' },
                        { label: 'প্রসেসিং', val: stats.processingPosts, tone: 'text-indigo-700' },
                        { label: 'সফল প্রকাশিত', val: stats.publishedPosts, tone: 'text-emerald-700' },
                        { label: 'ব্যর্থ পোস্ট', val: stats.failedPosts, tone: 'text-rose-600' },
                    ].map((k) => (
                        <div key={k.label} className="bg-white rounded-2xl border border-emerald-100 shadow-card p-4">
                            <div className="text-[11px] font-bold text-slate-500">{k.label}</div>
                            <div className={`text-2xl font-black mt-1 ${k.tone}`}>{k.val}</div>
                        </div>
                    ))}
                </div>

                {/* Live Cron Heartbeat Banner */}
                <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${healthBadge}`}>
                    <div className="flex items-start gap-2.5">
                        <Activity className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                            <div className="font-black">
                                ক্রন হার্টবিট: {cronHealth.label}
                                {cronHealth.minutes_ago !== null && ` (${cronHealth.minutes_ago} মিনিট আগে)`}
                            </div>
                            <p className="text-[11px] opacity-90 mt-0.5">
                                {cronHealth.last_summary || 'cPanel/aaPanel Cron বা Web-Cron সেট করলে প্রতি ৫ মিনিটে অটোমেটিক চলবে।'}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={runningCron !== null}
                            onClick={() => handleRunJob('all')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold disabled:opacity-60"
                        >
                            <Play className="w-3.5 h-3.5" />
                            <span>{runningCron === 'all' ? 'চলছে...' : 'সব জব এখনই রান করুন'}</span>
                        </button>
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-2">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border transition-all ${
                                    active
                                        ? 'emerald-gradient text-white border-brand-600 shadow-xs'
                                        : 'bg-white text-slate-700 border-emerald-100 hover:border-brand-300'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{tab.label}</span>
                                {tab.badge !== undefined && (
                                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-700'}`}>
                                        {tab.badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: Overview, Meta OAuth & Server Cron Setup */}
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <form onSubmit={handleSave} className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Share2 className="w-4 h-4 text-brand-600" /> Meta (Facebook / Instagram) App সেটিংস
                                </h3>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={testingMeta}
                                        onClick={handleTestMeta}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold disabled:opacity-60"
                                    >
                                        <Wifi className="w-3 h-3" />
                                        <span>{testingMeta ? 'টেস্ট...' : 'Test Connection'}</span>
                                    </button>
                                    <a
                                        href="https://developers.facebook.com/apps/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-[11px] font-bold"
                                    >
                                        <span>Meta Developers</span>
                                        <ExternalLink className="w-3 h-3" />
                                    </a>
                                </div>
                            </div>

                            {metaTestResult && (
                                <div className={`p-3 rounded-xl border text-[11px] font-bold ${metaTestResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                                    {metaTestResult.message}
                                </div>
                            )}

                            <div className="text-[11px] text-slate-500 font-semibold">
                                সক্রিয় ক্রেডেনশিয়াল উৎস: <strong className="text-slate-900 uppercase">{settings.credentials_source}</strong>
                                {settings.credentials_source === 'facebook_login' && ' (Facebook Login সেটিংস থেকে অটো-শেয়ারড)'}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="p-3 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-2">
                                    <div>
                                        <div className="font-extrabold text-slate-900">সোশ্যাল অটোমেশন</div>
                                        <div className="text-[10px] text-slate-500">মাস্টার সুইচ</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('social_automation_enabled', !form.data.social_automation_enabled)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${form.data.social_automation_enabled ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                                    >
                                        {form.data.social_automation_enabled ? 'চালু' : 'বন্ধ'}
                                    </button>
                                </div>
                                <div className="p-3 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-2">
                                    <div>
                                        <div className="font-extrabold text-slate-900">PRO প্যাকেজ বাধ্যতামূলক</div>
                                        <div className="text-[10px] text-slate-500">বন্ধ করলে ফ্রি ইউজারও পাবে</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('social_automation_require_pro', !form.data.social_automation_require_pro)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${form.data.social_automation_require_pro ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                                    >
                                        {form.data.social_automation_require_pro ? 'PRO' : 'ফ্রি'}
                                    </button>
                                </div>
                            </div>

                            {/* Per-Job Toggles */}
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { key: 'cron_social_enabled' as const, label: 'Social পোস্ট' },
                                    { key: 'cron_daily_enabled' as const, label: 'Daily কার্ড' },
                                    { key: 'cron_news_pilot_enabled' as const, label: 'News Pilot' },
                                ].map((j) => (
                                    <button
                                        key={j.key}
                                        type="button"
                                        onClick={() => form.setData(j.key, !form.data[j.key])}
                                        className={`p-2.5 rounded-xl border text-[11px] font-extrabold transition-colors ${
                                            form.data[j.key]
                                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                                : 'bg-slate-50 border-slate-200 text-slate-500'
                                        }`}
                                    >
                                        {j.label}: {form.data[j.key] ? 'চালু' : 'বন্ধ'}
                                    </button>
                                ))}
                            </div>

                            {/* Phase 3 Reels AI Voice & Async Queue Toggles */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="p-3 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-center justify-between gap-2">
                                    <div>
                                        <div className="font-extrabold text-slate-900">AI বাংলা ভয়েস (Reels)</div>
                                        <div className="text-[10px] text-slate-500">Cloud TTS থাকলে রিলসে যুক্ত হবে</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('social_reels_ai_voice_enabled', !form.data.social_reels_ai_voice_enabled)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${form.data.social_reels_ai_voice_enabled ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                                    >
                                        {form.data.social_reels_ai_voice_enabled ? 'চালু' : 'বন্ধ'}
                                    </button>
                                </div>
                                <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-100 flex items-center justify-between gap-2">
                                    <div>
                                        <div className="font-extrabold text-slate-900">Async Queue (VPS)</div>
                                        <div className="text-[10px] text-slate-500">Driver: {settings.queue_driver || 'sync'}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('social_queue_async_enabled', !form.data.social_queue_async_enabled)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${form.data.social_queue_async_enabled ? 'bg-amber-500 text-slate-950' : 'bg-slate-200 text-slate-600'}`}
                                    >
                                        {form.data.social_queue_async_enabled ? 'চালু' : 'বন্ধ'}
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">Meta App ID</label>
                                    <input
                                        type="text"
                                        value={form.data.meta_app_id}
                                        onChange={(e) => form.setData('meta_app_id', e.target.value)}
                                        placeholder={settings.effective_meta_app_id || '123456789012345'}
                                        className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">Graph API Version</label>
                                    <select
                                        value={form.data.meta_graph_version}
                                        onChange={(e) => form.setData('meta_graph_version', e.target.value)}
                                        className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                    >
                                        <option value="v21.0">v21.0 (Stable)</option>
                                        <option value="v22.0">v22.0 (Latest)</option>
                                        <option value="v23.0">v23.0 (Newest)</option>
                                        <option value="v20.0">v20.0 (Legacy)</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">
                                    Meta App Secret {settings.has_meta_app_secret && <span className="text-emerald-600">(সংরক্ষিত আছে)</span>}
                                </label>
                                <input
                                    type="password"
                                    value={form.data.meta_app_secret}
                                    onChange={(e) => form.setData('meta_app_secret', e.target.value)}
                                    placeholder={settings.has_meta_app_secret ? 'পরিবর্তন করতে নতুন Secret লিখুন...' : 'Meta App Secret পেস্ট করুন'}
                                    className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                />
                            </div>

                            {/* OAuth & Compliance URLs */}
                            <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                                {[
                                    { key: 'oauth', label: 'Meta Valid OAuth Redirect URI', url: settings.oauth_callback_url },
                                    { key: 'deauth', label: 'Deauthorize Callback URL', url: settings.deauthorize_url },
                                    { key: 'deletion', label: 'Data Deletion Request URL', url: settings.data_deletion_url },
                                    ...(settings.youtube_callback_url
                                        ? [{ key: 'yt_oauth', label: 'YouTube Shorts OAuth Redirect URI (Google Cloud)', url: settings.youtube_callback_url }]
                                        : []),
                                ].map((item) => (
                                    <div key={item.key} className="space-y-0.5">
                                        <span className="text-[10px] font-extrabold text-slate-600 block">{item.label}:</span>
                                        <div className="flex items-center gap-1.5">
                                            <code className="flex-1 text-[10px] bg-white px-2 py-1 rounded-lg border border-slate-200 truncate">{item.url}</code>
                                            <button
                                                type="button"
                                                onClick={() => copyText(item.key, item.url)}
                                                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold"
                                            >
                                                {copiedKey === item.key ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Package A & B: Facebook First-Comment, Telegram Channel & YouTube Shorts Controls */}
                            <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-3">
                                <div className="text-xs font-black text-indigo-950">
                                    Facebook অটো ফার্স্ট-কমেন্ট, Telegram চ্যানেল ও YouTube Shorts কন্ট্রোল
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-indigo-100 font-bold cursor-pointer">
                                        <span>FB অটো ফার্স্ট-কমেন্ট চালু</span>
                                        <input type="checkbox" checked={form.data.fb_auto_first_comment_enabled} onChange={(e) => form.setData('fb_auto_first_comment_enabled', e.target.checked)} className="rounded text-brand-600" />
                                    </label>
                                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-indigo-100 font-bold cursor-pointer">
                                        <span>Telegram চ্যানেল অটো-পোস্ট</span>
                                        <input type="checkbox" checked={form.data.telegram_autopost_enabled} onChange={(e) => form.setData('telegram_autopost_enabled', e.target.checked)} className="rounded text-sky-600" />
                                    </label>
                                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-indigo-100 font-bold cursor-pointer">
                                        <span>YouTube Shorts অটো-আপলোড</span>
                                        <input type="checkbox" checked={form.data.youtube_autopost_enabled} onChange={(e) => form.setData('youtube_autopost_enabled', e.target.checked)} className="rounded text-rose-600" />
                                    </label>
                                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-indigo-100 font-bold cursor-pointer">
                                        <span>YouTube Shorts শুধু PRO</span>
                                        <input type="checkbox" checked={form.data.youtube_autopost_require_pro} onChange={(e) => form.setData('youtube_autopost_require_pro', e.target.checked)} className="rounded text-amber-600" />
                                    </label>
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ডিফল্ট Facebook ফার্স্ট-কমেন্ট টেমপ্লেট ({'{link}'} অটো বসবে)</label>
                                    <input
                                        type="text"
                                        value={form.data.fb_default_first_comment_template}
                                        onChange={(e) => form.setData('fb_default_first_comment_template', e.target.value)}
                                        className="w-full rounded-xl border-slate-200 bg-white text-xs"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">YouTube Client ID (ফাঁকা রাখলে Google Login-এরটা চলবে)</label>
                                        <input
                                            type="text"
                                            value={form.data.youtube_client_id}
                                            onChange={(e) => form.setData('youtube_client_id', e.target.value)}
                                            placeholder={settings.effective_youtube_client_id || 'Google OAuth Client ID'}
                                            className="w-full rounded-xl border-slate-200 bg-white font-mono text-[11px]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">
                                            YouTube Secret {settings.has_youtube_client_secret ? '(সেভ আছে)' : ''}
                                        </label>
                                        <input
                                            type="password"
                                            value={form.data.youtube_client_secret}
                                            onChange={(e) => form.setData('youtube_client_secret', e.target.value)}
                                            placeholder="ঐচ্ছিক"
                                            className="w-full rounded-xl border-slate-200 bg-white font-mono text-[11px]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">YouTube Shorts প্রাইভেসি</label>
                                        <select
                                            value={form.data.youtube_default_privacy}
                                            onChange={(e) => form.setData('youtube_default_privacy', e.target.value)}
                                            className="w-full rounded-xl border-slate-200 bg-white text-xs font-bold"
                                        >
                                            <option value="public">Public (সবার জন্য)</option>
                                            <option value="unlisted">Unlisted</option>
                                            <option value="private">Private</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* LinkedIn OAuth & Organization Publishing */}
                            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-black text-sky-950">LinkedIn OAuth ও অটো-পাবলিশিং</h4>
                                    {settings.linkedin_configured ? (
                                        <a
                                            href="/admin/social-automation/linkedin/connect"
                                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-extrabold"
                                        >
                                            <ExternalLink className="w-3 h-3" /> LinkedIn কানেক্ট করুন
                                        </a>
                                    ) : (
                                        <a
                                            href="https://www.linkedin.com/developers/apps"
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-sky-800 text-[11px] font-bold"
                                        >
                                            <ExternalLink className="w-3 h-3" /> LinkedIn Developers
                                        </a>
                                    )}
                                </div>

                                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-sky-100 font-bold text-slate-800 cursor-pointer">
                                    <span>LinkedIn অটো-পোস্ট চালু</span>
                                    <input
                                        type="checkbox"
                                        checked={form.data.linkedin_autopost_enabled}
                                        onChange={(e) => form.setData('linkedin_autopost_enabled', e.target.checked)}
                                        className="rounded text-sky-700 focus:ring-sky-600"
                                    />
                                </label>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">LinkedIn Client ID</label>
                                        <input
                                            type="text"
                                            value={form.data.linkedin_client_id}
                                            onChange={(e) => form.setData('linkedin_client_id', e.target.value)}
                                            placeholder={settings.effective_linkedin_client_id || 'Client ID'}
                                            className="w-full rounded-xl border-slate-200 bg-white text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">
                                            Client Secret {settings.has_linkedin_client_secret && <span className="text-emerald-700">(সংরক্ষিত)</span>}
                                        </label>
                                        <input
                                            type="password"
                                            value={form.data.linkedin_client_secret}
                                            onChange={(e) => form.setData('linkedin_client_secret', e.target.value)}
                                            placeholder={settings.has_linkedin_client_secret ? '••••••••••••' : 'নতুন Secret লিখুন'}
                                            className="w-full rounded-xl border-slate-200 bg-white text-xs"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">Company Page URN (ঐচ্ছিক)</label>
                                    <input
                                        type="text"
                                        value={form.data.linkedin_default_org_urn}
                                        onChange={(e) => form.setData('linkedin_default_org_urn', e.target.value)}
                                        placeholder="urn:li:organization:12345678 (ফাঁকা থাকলে ব্যক্তিগত প্রোফাইল)"
                                        className="w-full rounded-xl border-slate-200 bg-white text-xs"
                                    />
                                </div>

                                {settings.linkedin_callback_url && (
                                    <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-sky-100 text-[11px]">
                                        <code className="truncate text-slate-700">{settings.linkedin_callback_url}</code>
                                        <button
                                            type="button"
                                            onClick={() => copyText('li-cb', settings.linkedin_callback_url || '')}
                                            className="text-sky-700 font-bold inline-flex items-center gap-1 shrink-0"
                                        >
                                            {copiedKey === 'li-cb' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                            <span>{copiedKey === 'li-cb' ? 'কপি' : 'কপি'}</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-60"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{form.processing ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}</span>
                                </button>
                            </div>
                        </form>

                        {/* Right: Server Capabilities, Per-Job Run & Cron Commands */}
                        <div className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Cpu className="w-4 h-4 text-brand-600" /> সার্ভার ক্যাপাবিলিটি ও জব কন্ট্রোল
                            </h3>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {[
                                    { label: 'PHP GD ইঞ্জিন', ok: capabilities.gd, desc: capabilities.gd ? 'ফটোকার্ড সক্রিয়' : 'GD নেই' },
                                    { label: 'বাংলা TTF ফন্ট', ok: capabilities.banglaFont, desc: capabilities.banglaFont ? 'HindSiliguri রেডি' : 'ফন্ট নেই' },
                                    { label: 'FFmpeg (অটো রিলস)', ok: capabilities.ffmpeg, desc: capabilities.ffmpeg ? 'সার্ভার রিলস চালু' : 'ব্রাউজার রিলস মোড' },
                                ].map((cap) => (
                                    <div key={cap.label} className={`p-3 rounded-2xl border ${cap.ok ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'}`}>
                                        <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                                            {cap.ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                                            <span>{cap.label}</span>
                                        </div>
                                        <div className="text-[10px] text-slate-600 mt-1">{cap.desc}</div>
                                    </div>
                                ))}
                            </div>

                            {/* Individual Job Triggers */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {[
                                    { id: 'social' as const, label: 'Social AutoPost', desc: 'শিডিউল পোস্ট ও রুল' },
                                    { id: 'daily' as const, label: 'Daily Card', desc: '৬৪ জেলা ডেইলি কার্ড' },
                                    { id: 'news_pilot' as const, label: 'News Pilot', desc: 'RSS পোর্টাল সিঙ্ক' },
                                ].map((j) => (
                                    <button
                                        key={j.id}
                                        type="button"
                                        disabled={runningCron !== null}
                                        onClick={() => handleRunJob(j.id)}
                                        className="p-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-left transition-colors disabled:opacity-60"
                                    >
                                        <div className="font-extrabold text-slate-900 flex items-center justify-between gap-1">
                                            <span>{j.label}</span>
                                            <Zap className="w-3.5 h-3.5 text-brand-600" />
                                        </div>
                                        <div className="text-[10px] text-slate-500 mt-0.5">{runningCron === j.id ? 'চলছে...' : j.desc}</div>
                                    </button>
                                ))}
                            </div>

                            <div className="p-3.5 rounded-2xl bg-brand-50/70 border border-emerald-200/80 space-y-1">
                                <div className="font-extrabold text-brand-800 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5" /> সর্বশেষ ক্রন রান: {cronHealth.last_ran_at || settings.cron_last_run_at || 'এখনো চলেনি'}
                                </div>
                                <p className="text-[11px] text-slate-700">{cronHealth.last_summary || settings.cron_last_summary || 'প্রতি ৫ মিনিটে অটোমেটিক চলার জন্য নিচের যেকোনো একটি ক্রন সেট করুন।'}</p>
                            </div>

                            {[
                                { key: 'cpanel', label: 'উপায় ১ — cPanel Cron Job (প্রতি ১ মিনিট)', cmd: cpanelCmd },
                                { key: 'aapanel', label: 'উপায় ২ — aaPanel / VPS Shell Task', cmd: aaPanelCmd },
                            ].map((row) => (
                                <div key={row.key} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                                    <span className="text-[11px] font-extrabold text-slate-700 block">{row.label}:</span>
                                    <div className="flex items-center gap-2">
                                        <code className="flex-1 text-[10px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 overflow-x-auto whitespace-nowrap">
                                            {row.cmd}
                                        </code>
                                        <button type="button" onClick={() => copyText(row.key, row.cmd)} className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold">
                                            {copiedKey === row.key ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            ))}

                            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-extrabold text-slate-700">উপায় ৩ — সিকিউর Web-Cron URL (cron-job.org):</span>
                                    {isSuperAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => router.post('/admin/social-automation/cron-token', {}, { preserveScroll: true })}
                                            className="text-[10px] font-bold text-rose-600 hover:underline inline-flex items-center gap-0.5"
                                        >
                                            <RotateCcw className="w-3 h-3" /> নতুন টোকেন
                                        </button>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <code className="flex-1 text-[10px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 truncate">{settings.cron_web_url}</code>
                                    <button type="button" onClick={() => copyText('webcron', settings.cron_web_url)} className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold">
                                        {copiedKey === 'webcron' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: Connected Accounts */}
                {/* TAB: Promo Post & Design Studio (FB, YouTube & LinkedIn) */}
                {activeTab === 'promo' && (
                    <PromoStudioTab
                        presets={promoPresets}
                        themes={promoThemes}
                        connectedTargets={connectedTargets}
                        linkedinConfigured={Boolean(settings.linkedin_configured)}
                        linkedinCallbackUrl={settings.linkedin_callback_url || ''}
                    />
                )}

                {/* TAB: 7/30-Day Content Calendar & Approval Queue */}
                {activeTab === 'calendar' && (
                    <PromoCalendarTab
                        calendar={promoCalendar}
                        presets={promoPresets}
                        themes={promoThemes}
                        connectedTargets={connectedTargets}
                    />
                )}

                {activeTab === 'accounts' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                        <h3 className="text-sm font-black text-slate-900">যুক্ত ফেসবুক পেজ ও টোকেন হেলথ ({accounts.length})</h3>
                        {accounts.length === 0 ? (
                            <p className="text-slate-400 py-8 text-center">কোনো পেজ এখনো যুক্ত হয়নি।</p>
                        ) : (
                            <div className="space-y-3">
                                {accounts.map((a) => {
                                    const check = tokenCheckMap[a.id];
                                    return (
                                        <div key={a.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-black text-slate-900">{a.account_name}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${a.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                                        {a.is_active ? 'সক্রিয়' : 'বন্ধ'}
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                                        a.token_status === 'active'
                                                            ? 'bg-emerald-100 text-emerald-700'
                                                            : a.token_status === 'expiring'
                                                              ? 'bg-amber-100 text-amber-800'
                                                              : 'bg-rose-100 text-rose-700'
                                                    }`}>
                                                        Token: {a.token_status}
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    ইউজার: {a.user_name} · ID: {a.account_id}
                                                    {a.ig_username ? ` · IG @${a.ig_username}` : ''}
                                                    {a.token_expires_at ? ` · মেয়াদ: ${a.token_expires_at}` : ''}
                                                    {a.last_posted_at ? ` · শেষ পোস্ট: ${a.last_posted_at}` : ''}
                                                </div>
                                                {a.granted_scopes?.length > 0 && (
                                                    <div className="text-[10px] text-slate-500">Scopes: {a.granted_scopes.join(', ')}</div>
                                                )}
                                                {(check?.message || a.last_error) && (
                                                    <div className={`text-[10px] font-bold ${check?.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                                                        {check?.message || a.last_error}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    disabled={Boolean(check?.loading)}
                                                    onClick={() => handleCheckToken(a.id)}
                                                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-emerald-50 text-slate-700 font-bold inline-flex items-center gap-1"
                                                >
                                                    <RefreshCw className={`w-3.5 h-3.5 ${check?.loading ? 'animate-spin' : ''}`} />
                                                    <span>টোকেন চেক</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/social-automation/accounts/${a.id}/toggle`, {}, { preserveScroll: true })}
                                                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1"
                                                >
                                                    <Power className="w-3.5 h-3.5" />
                                                    <span>{a.is_active ? 'বন্ধ' : 'চালু'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (confirm(`"${a.account_name}" পেজটি ডিসকানেক্ট করতে চান?`)) {
                                                            router.delete(`/admin/social-automation/accounts/${a.id}`, { preserveScroll: true });
                                                        }
                                                    }}
                                                    className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                                                    title="ডিসকানেক্ট"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 3: Auto-Rules (previously missing from Admin UI!) */}
                {activeTab === 'rules' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                        <h3 className="text-sm font-black text-slate-900">সব ইউজারের অটো-পোস্ট রুলসমূহ ({rules.length})</h3>
                        {rules.length === 0 ? (
                            <p className="text-slate-400 py-8 text-center">কোনো অটো-পোস্ট রুল তৈরি হয়নি।</p>
                        ) : (
                            <div className="space-y-2.5">
                                {rules.map((r) => (
                                    <div key={r.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-black text-slate-900">{r.name}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${r.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                                    {r.is_active ? 'চালু' : 'বন্ধ'}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 uppercase">
                                                    {r.rule_type} · {r.media_format}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                ইউজার: {r.user_name} · পেজ: {r.account_name} · সময়: {r.schedule_time} · মোট পোস্ট: {r.total_posts}
                                                {r.last_run_at ? ` · শেষ রান: ${r.last_run_at} (${r.last_status})` : ''}
                                            </div>
                                            {r.last_message && <div className="text-[10px] text-slate-600 truncate max-w-2xl">{r.last_message}</div>}
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/admin/social-automation/rules/${r.id}/run-now`, {}, { preserveScroll: true })}
                                                className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <Play className="w-3 h-3" /> রান
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/admin/social-automation/rules/${r.id}/toggle`, {}, { preserveScroll: true })}
                                                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold"
                                            >
                                                {r.is_active ? 'বন্ধ' : 'চালু'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (confirm(`"${r.name}" রুলটি মুছে ফেলতে চান?`)) {
                                                        router.delete(`/admin/social-automation/rules/${r.id}`, { preserveScroll: true });
                                                    }
                                                }}
                                                className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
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

                {/* TAB 4: Posts Queue & Retry Controls */}
                {activeTab === 'posts' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-black text-slate-900">পোস্ট কিউ ও প্রকাশনা লগ ({recentPosts.length})</h3>
                            <div className="flex flex-wrap gap-1.5">
                                {['all', 'scheduled', 'processing', 'published', 'failed'].map((st) => (
                                    <button
                                        key={st}
                                        type="button"
                                        onClick={() => applyPostFilter(st)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase border ${
                                            postFilter === st ? 'emerald-gradient text-white border-brand-600' : 'bg-white text-slate-700 border-slate-200'
                                        }`}
                                    >
                                        {st}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {recentPosts.length === 0 ? (
                            <p className="text-slate-400 py-8 text-center">এই ফিল্টারে কোনো পোস্ট নেই।</p>
                        ) : (
                            <div className="space-y-2.5">
                                {recentPosts.map((p) => (
                                    <div key={p.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0 space-y-0.5">
                                            <div className="font-black text-slate-900 truncate max-w-xl">{p.title || p.source_type}</div>
                                            <div className="text-[11px] text-slate-500">
                                                {p.user_name} · {p.account_name} · {p.media_type} · {p.published_at || p.scheduled_at}
                                                {p.retry_count > 0 ? ` · Retry: ${p.retry_count}/3` : ''}
                                                {p.next_retry_at ? ` (পরবর্তী: ${p.next_retry_at})` : ''}
                                            </div>
                                            {p.error_message && <div className="text-[10px] text-rose-600 font-bold truncate max-w-2xl">{p.error_message}</div>}
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                                p.status === 'published'
                                                    ? 'bg-emerald-100 text-emerald-700'
                                                    : p.status === 'failed'
                                                      ? 'bg-rose-100 text-rose-700'
                                                      : p.status === 'processing'
                                                        ? 'bg-indigo-100 text-indigo-700'
                                                        : 'bg-sky-100 text-sky-700'
                                            }`}>
                                                {p.status}
                                            </span>
                                            {p.status !== 'published' && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/social-automation/posts/${p.id}/retry`, {}, { preserveScroll: true })}
                                                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-emerald-50 text-slate-700 font-bold inline-flex items-center gap-1"
                                                >
                                                    <RefreshCw className="w-3 h-3" /> Retry
                                                </button>
                                            )}
                                            {p.remote_permalink && (
                                                <a href={p.remote_permalink} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg bg-white border border-slate-200 text-brand-700">
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </a>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (confirm('এই পোস্ট রেকর্ডটি মুছে ফেলতে চান?')) {
                                                        router.delete(`/admin/social-automation/posts/${p.id}`, { preserveScroll: true });
                                                    }
                                                }}
                                                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200"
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

                {/* TAB 5: Cron Run History & Media Disk Cleanup */}
                {activeTab === 'cron' && (
                    <div className="space-y-5 text-xs">
                        {/* Disk Storage & Cleanup Card */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <HardDrive className="w-4 h-4 text-brand-600" /> জেনারেটেড কার্ড/রিলস ডিস্ক স্টোরেজ
                                    </h3>
                                    <p className="text-[11px] text-slate-500 mt-0.5">শিডিউল কিউতে থাকা ফাইলগুলো সুরক্ষিত রেখে পুরোনো প্রিভিউ/কার্ড ডিলিট করুন।</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <select
                                        value={cleanupDays}
                                        onChange={(e) => setCleanupDays(Number(e.target.value))}
                                        className="rounded-xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value={7}>৭ দিনের পুরোনো</option>
                                        <option value={15}>১৫ দিনের পুরোনো</option>
                                        <option value={30}>৩০ দিনের পুরোনো</option>
                                        <option value={60}>৬০ দিনের পুরোনো</option>
                                    </select>
                                    <button
                                        type="button"
                                        disabled={runningCron !== null}
                                        onClick={() => handleRunJob('cleanup')}
                                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1 disabled:opacity-60"
                                    >
                                        <Zap className="w-3.5 h-3.5" />
                                        <span>{runningCron === 'cleanup' ? 'চলছে...' : 'social:cleanup'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={cleaningMedia}
                                        onClick={handleCleanupMedia}
                                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>{cleaningMedia ? 'ক্লিন হচ্ছে...' : 'পুরোনো মিডিয়া ক্লিনআপ'}</span>
                                    </button>
                                </div>
                            </div>

                            {cleanupNotice && (
                                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">{cleanupNotice}</div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold">Social Cards PNG</div>
                                    <div className="text-lg font-black text-slate-900 mt-0.5">{localMediaStats.cards_count} ফাইল · {localMediaStats.cards_mb} MB</div>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                                    <div className="text-[11px] text-slate-500 font-bold">Social Reels MP4</div>
                                    <div className="text-lg font-black text-slate-900 mt-0.5">{localMediaStats.reels_count} ফাইল · {localMediaStats.reels_mb} MB</div>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                                    <div className="text-[11px] text-emerald-700 font-bold">মোট ব্যবহৃত স্পেস</div>
                                    <div className="text-lg font-black text-emerald-950 mt-0.5">{localMediaStats.total_mb} MB</div>
                                </div>
                            </div>
                        </div>

                        {/* Persistent Cron Job Logs Table */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3">
                            <h3 className="text-sm font-black text-slate-900">ক্রন রান হিস্টোরি (সর্বশেষ {cronLogs.length})</h3>
                            {cronLogs.length === 0 ? (
                                <p className="text-slate-400 py-8 text-center">এখনো কোনো ক্রন লগ সংরক্ষিত হয়নি।</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                                                <th className="py-2 pr-3 font-extrabold">সময়</th>
                                                <th className="py-2 pr-3 font-extrabold">জব</th>
                                                <th className="py-2 pr-3 font-extrabold">ট্রিগার</th>
                                                <th className="py-2 pr-3 font-extrabold">স্ট্যাটাস</th>
                                                <th className="py-2 pr-3 font-extrabold">সময়কাল</th>
                                                <th className="py-2 pr-3 font-extrabold">সারাংশ / এরর</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {cronLogs.map((l) => (
                                                <tr key={l.id} className="align-top">
                                                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{l.ran_at}</td>
                                                    <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">{l.job_key}</td>
                                                    <td className="py-2.5 pr-3 text-slate-500">{l.trigger_source}</td>
                                                    <td className="py-2.5 pr-3">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                                            l.status === 'success'
                                                                ? 'bg-emerald-100 text-emerald-700'
                                                                : l.status === 'warning' || l.status === 'skipped_locked'
                                                                  ? 'bg-amber-100 text-amber-800'
                                                                  : 'bg-rose-100 text-rose-700'
                                                        }`}>
                                                            {l.status}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{l.duration_ms} ms</td>
                                                    <td className="py-2.5 text-slate-700">
                                                        <div>{l.summary}</div>
                                                        {l.error_message && <div className="text-[10px] text-rose-600 font-bold mt-0.5">{l.error_message}</div>}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
