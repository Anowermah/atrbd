import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Users,
    Layers,
    ShieldAlert,
    Sparkles,
    ArrowRight,
    BarChart3,
    Settings,
    Layout,
    RefreshCw,
    Check,
    Sliders,
    ShieldCheck,
    Download,
    Lock,
    Activity,
    Newspaper,
    CreditCard,
    Megaphone as SpeakerIcon,
    Wallet,
    MessageSquareText,
    KeyRound,
    CheckCircle2,
    Share2,
    Terminal,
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
    hero_slider_enabled: boolean;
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
        newUsersWeek?: number;
        verifiedUsers?: number;
        totalCampaigns: number;
        publishedCampaigns?: number;
        pendingCampaigns?: number;
        totalPhotos: number;
        pendingReports: number;
        todayVisitors?: number;
        last7DaysVisitors?: number;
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
        router.post(
            '/admin/announcement',
            {
                announcement_enabled: announcementEnabled,
                announcement_text: announcementText,
            },
            {
                preserveScroll: true,
                onFinish: () => setSavingAnnouncement(false),
            }
        );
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
        { label: 'KYC', count: Number(admin_badges?.pendingKyc || 0), href: '/admin/photocard-hub?tab=finance', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
        { label: 'উইথড্র', count: Number(admin_badges?.pendingWithdrawals || 0), href: '/admin/finance?tab=payouts', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
        { label: 'রিসোর্স', count: Number(admin_badges?.pendingResources || 0), href: '/admin/photocard-hub?tab=resources', tone: 'bg-purple-50 text-purple-800 border-purple-200' },
        { label: 'ফ্রেম', count: Number(stats.pendingCampaigns || admin_badges?.pendingCampaigns || 0), href: '/admin/campaigns?status=pending', tone: 'bg-sky-50 text-sky-800 border-sky-200' },
        { label: 'টিকিট', count: Number(admin_badges?.openTickets || 0), href: '/admin/support', tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
        { label: 'রিপোর্ট', count: Number(stats.pendingReports || admin_badges?.pendingReports || 0), href: '/admin/reports', tone: 'bg-rose-50 text-rose-800 border-rose-200' },
    ].filter((i) => i.count > 0);

    // 6 Clean Hub Shortcuts (Zero Duplication — each opens its single-source workspace)
    const hubShortcuts = [
        { title: 'AI ও ভয়েস', href: '/admin/ai', icon: Sparkles, tone: 'bg-purple-50 text-purple-600' },
        { title: 'অটোমেশন ও বট', href: '/admin/social-automation', icon: Share2, tone: 'bg-blue-50 text-blue-600' },
        { title: 'নিউজ ও রিসোর্স', href: '/admin/photocard-hub?tab=templates', icon: Newspaper, tone: 'bg-rose-50 text-rose-600' },
        ...(isSuperAdmin
            ? [
                { title: 'ফিন্যান্স ও bKash', href: '/admin/finance', icon: Wallet, tone: 'bg-emerald-50 text-brand-700' },
                { title: 'SMS ও ইমেইল', href: '/admin/sms', icon: MessageSquareText, tone: 'bg-sky-50 text-sky-600' },
            ]
            : []),
        { title: 'সাইট সেটিংস', href: '/admin/settings', icon: Settings, tone: 'bg-slate-100 text-slate-700' },
    ];

    const kpiCards = [
        {
            label: 'ইউজার',
            value: fmt(stats.totalUsers),
            sub: `+${stats.newUsersWeek || 0} এ সপ্তাহে`,
            href: '/admin/users',
            icon: Users,
            tile: 'bg-sky-50 text-sky-600 border-sky-100',
        },
        {
            label: 'ফ্রেম',
            value: fmt(stats.totalCampaigns),
            sub: `${stats.publishedCampaigns ?? stats.totalCampaigns} লাইভ`,
            href: '/admin/campaigns',
            icon: Layers,
            tile: 'bg-emerald-50 text-brand-600 border-emerald-100',
        },
        {
            label: 'আজকের ভিজিটর',
            value: fmt(stats.todayVisitors),
            sub: `৭ দিনে ${fmt(stats.last7DaysVisitors)}`,
            href: '/admin/analytics',
            icon: Activity,
            tile: 'bg-teal-50 text-teal-600 border-teal-100',
        },
        {
            label: 'পেন্ডিং',
            value: fmt(pendingTotal),
            sub: pendingTotal > 0 ? 'রিভিউ বাকি' : 'সব ক্লিয়ার ✓',
            href: pendingTotal > 0 ? (pendingItems[0]?.href || '/admin/reports') : '/admin/campaigns',
            icon: ShieldAlert,
            tile: pendingTotal > 0 ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-600 border-slate-200',
        },
    ];

    // ONLY 6 Essential Site-Wide Emergency Switches (All module switches live in their own single-source pages)
    const coreSwitches: {
        key: keyof QuickSettings;
        title: string;
        icon: React.ComponentType<{ className?: string }>;
        dangerWhenOn?: boolean;
    }[] = [
        { key: 'maintenance_mode', title: 'মেইনটেন্যান্স', icon: Lock, dangerWhenOn: true },
        ...(isSuperAdmin
            ? [
                { key: 'require_login_for_tools' as keyof QuickSettings, title: 'টুলস লগইন লক', icon: KeyRound },
                { key: 'require_login_full_site' as keyof QuickSettings, title: 'পুরো সাইট লক', icon: Lock, dangerWhenOn: true },
            ]
            : []),
        { key: 'require_campaign_approval', title: 'ফ্রেম অ্যাপ্রুভাল', icon: ShieldCheck },
        { key: 'allow_guest_downloads', title: 'গেস্ট ডাউনলোড', icon: Download },
        { key: 'hero_slider_enabled', title: 'হোম স্লাইডার', icon: Layout },
    ];

    const maxVisitors = Math.max(1, ...dailyVisitors.map((d) => d.visitors));

    return (
        <AdminLayout title="ওভারভিউ">
            <Head title="অ্যাডমিন ওভারভিউ" />

            <div className="space-y-5">
                {/* 1. SLIM STATUS STRIP */}
                <div className="rounded-[22px] emerald-gradient px-5 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-base sm:text-lg font-black">স্বাগতম, {auth?.user?.name || 'Admin'}</h2>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${quickSettings?.maintenance_mode ? 'bg-amber-400/20 text-amber-200 border-amber-300/40' : 'bg-white/15 text-emerald-100 border-white/25'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${quickSettings?.maintenance_mode ? 'bg-amber-300 animate-pulse' : 'bg-emerald-300'}`} />
                            {quickSettings?.maintenance_mode ? 'মেইনটেন্যান্স' : 'লাইভ'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-white border border-white/25 text-[11px] font-extrabold">
                            <CreditCard className="w-3 h-3 text-amber-300" />
                            bKash: {bkashActive ? 'চালু' : 'বন্ধ'}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {isSuperAdmin && (
                            <Link href="/admin/finance" className="px-3.5 py-1.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5">
                                <Wallet className="w-3.5 h-3.5" /> ফিন্যান্স
                            </Link>
                        )}
                        {isSuperAdmin && (
                            <Link href="/admin/system-logs" className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5">
                                <Terminal className="w-3.5 h-3.5" /> লগ
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={handleClearCache}
                            disabled={clearingCache}
                            className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin' : ''}`} /> ক্যাশ
                        </button>
                    </div>
                </div>

                {/* 2. 4 CLEAN KPI CARDS */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <Link
                                key={card.label}
                                href={card.href}
                                className="group bg-white rounded-[20px] border border-emerald-100 p-4 shadow-2xs hover:shadow-card transition-all flex items-center justify-between gap-3"
                            >
                                <div className="min-w-0">
                                    <span className="text-[11px] font-bold text-slate-500">{card.label}</span>
                                    <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-0.5">{card.value}</div>
                                    <div className="text-[11px] font-semibold text-slate-400 truncate">{card.sub}</div>
                                </div>
                                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${card.tile}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </Link>
                        );
                    })}
                </div>

                {/* 2.5 COMPACT PENDING BAR (Only shows when tasks exist) */}
                {pendingItems.length > 0 && (
                    <div className="bg-amber-50/70 rounded-2xl border border-amber-200/80 px-4 py-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-amber-900 mr-1">পেন্ডিং ({fmt(pendingTotal)}):</span>
                        {pendingItems.map((item) => (
                            <Link
                                key={item.label}
                                href={item.href}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold ${item.tone}`}
                            >
                                <span>{item.label}</span>
                                <span className="px-1.5 py-0.5 rounded-full bg-white text-[10px] font-black">{item.count}</span>
                            </Link>
                        ))}
                    </div>
                )}

                {/* 3. MAIN 2-COLUMN WORKSPACE */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    {/* Left 7 Cols: 6 Core Switches + 6 Hub Tiles + Announcement */}
                    <div className="xl:col-span-7 space-y-5">
                        {/* 6 Core Emergency Switches */}
                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-3.5">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Sliders className="w-4 h-4 text-brand-600" /> জরুরি কন্ট্রোল
                                </h3>
                                <Link href="/admin/settings" className="text-xs font-extrabold text-brand-600 hover:underline inline-flex items-center gap-1">
                                    সেটিংস <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                {coreSwitches.map((ctrl) => {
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
                                            className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-2 disabled:opacity-60 ${
                                                dangerOn
                                                    ? 'bg-rose-50 border-rose-200'
                                                    : isOn
                                                      ? 'bg-brand-50/60 border-emerald-200'
                                                      : 'bg-slate-50/70 border-slate-200/80 hover:border-emerald-200'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Icon className={`w-4 h-4 shrink-0 ${dangerOn ? 'text-rose-600' : isOn ? 'text-brand-600' : 'text-slate-400'}`} />
                                                <span className="text-xs font-extrabold text-slate-900 truncate">{ctrl.title}</span>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${dangerOn ? 'bg-rose-600 text-white' : isOn ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                                                {isBusy ? '...' : isOn ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 6 Hub Shortcuts */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {hubShortcuts.map((mod) => {
                                const Icon = mod.icon;
                                return (
                                    <Link
                                        key={mod.title}
                                        href={mod.href}
                                        className="group p-3.5 rounded-2xl border border-emerald-100 bg-white hover:border-brand-300 transition-all flex items-center gap-2.5 shadow-2xs"
                                    >
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${mod.tone}`}>
                                            <Icon className="w-4 h-4" />
                                        </div>
                                        <span className="text-xs font-extrabold text-slate-900 truncate group-hover:text-brand-700">{mod.title}</span>
                                    </Link>
                                );
                            })}
                        </div>

                        {/* 1-Line Top Announcement Bar */}
                        <form onSubmit={handleSaveAnnouncement} className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                    <SpeakerIcon className="w-3.5 h-3.5 text-brand-600" /> অ্যানাউন্সমেন্ট বার
                                </span>
                                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={announcementEnabled}
                                        onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                                        className="rounded text-brand-600 focus:ring-brand-600"
                                    />
                                    <span>চালু</span>
                                </label>
                            </div>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={announcementText}
                                    onChange={(e) => setAnnouncementText(e.target.value)}
                                    placeholder="সাইটের শীর্ষ নোটিশ লিখুন..."
                                    className="flex-1 rounded-xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-xs font-semibold"
                                />
                                <button
                                    type="submit"
                                    disabled={savingAnnouncement}
                                    className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold shrink-0 disabled:opacity-60"
                                >
                                    {savingAnnouncement ? '...' : 'সেভ'}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Right 5 Cols: Recent Activity + 7-Day Chart */}
                    <div className="xl:col-span-5 space-y-5">
                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-black text-slate-900">সাম্প্রতিক</h3>
                                <div className="flex items-center gap-1 bg-brand-50 p-0.5 rounded-full border border-emerald-100 text-[11px] font-bold">
                                    <button
                                        type="button"
                                        onClick={() => setActivityTab('campaigns')}
                                        className={`px-3 py-1 rounded-full ${activityTab === 'campaigns' ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
                                    >
                                        ফ্রেম
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivityTab('users')}
                                        className={`px-3 py-1 rounded-full ${activityTab === 'users' ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
                                    >
                                        ইউজার
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivityTab('reports')}
                                        className={`px-3 py-1 rounded-full ${activityTab === 'reports' ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
                                    >
                                        রিপোর্ট ({stats.pendingReports || 0})
                                    </button>
                                </div>
                            </div>

                            {activityTab === 'campaigns' && (
                                <div className="divide-y divide-emerald-50">
                                    {recentCampaigns.length === 0 ? (
                                        <p className="text-xs text-slate-400 text-center py-5">কোনো ফ্রেম নেই।</p>
                                    ) : (
                                        recentCampaigns.slice(0, 5).map((c) => (
                                            <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-extrabold text-slate-900 truncate">{c.title_bn || c.title}</p>
                                                    <p className="text-[10px] text-slate-400 truncate">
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
                                </div>
                            )}

                            {activityTab === 'users' && (
                                <div className="divide-y divide-emerald-50">
                                    {recentUsers.length === 0 ? (
                                        <p className="text-xs text-slate-400 text-center py-5">কোনো ইউজার নেই।</p>
                                    ) : (
                                        recentUsers.slice(0, 5).map((u) => (
                                            <div key={u.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                                <div className="min-w-0">
                                                    <p className="font-extrabold text-slate-900 truncate">{u.name}</p>
                                                    <p className="text-[10px] text-slate-400 truncate">{u.email}</p>
                                                </div>
                                                <Link href={`/admin/users/${u.id}`} className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-[10px] font-extrabold shrink-0">
                                                    দেখুন
                                                </Link>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {activityTab === 'reports' && (
                                <div className="divide-y divide-emerald-50">
                                    {recentReports.length === 0 ? (
                                        <p className="text-xs text-emerald-700 font-semibold text-center py-5 flex items-center justify-center gap-1">
                                            <CheckCircle2 className="w-4 h-4" /> কোনো রিপোর্ট নেই
                                        </p>
                                    ) : (
                                        recentReports.slice(0, 5).map((r) => (
                                            <div key={r.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                                <p className="font-extrabold text-slate-900 truncate">{r.reason || 'Reported'}</p>
                                                <Link href="/admin/reports" className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold shrink-0">
                                                    রিভিউ
                                                </Link>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* 7-Day Visitor Sparkline */}
                        {dailyVisitors.length > 0 && (
                            <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                        <BarChart3 className="w-4 h-4 text-brand-600" /> ৭ দিনের ভিজিটর
                                    </h3>
                                    {systemHealth && (
                                        <span className="text-[10px] font-bold text-slate-400">
                                            PHP {systemHealth.phpVersion} · v{systemHealth.laravelVersion}
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-end gap-2 h-20 pt-1">
                                    {dailyVisitors.slice(-7).map((pt) => {
                                        const pct = Math.max(12, Math.round((pt.visitors / maxVisitors) * 100));
                                        return (
                                            <div key={pt.date} className="flex-1 flex flex-col items-center gap-1">
                                                <span className="text-[10px] font-bold text-slate-500">{pt.visitors}</span>
                                                <div className="w-full bg-brand-50 rounded-t-lg overflow-hidden flex items-end h-12">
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
            </div>
        </AdminLayout>
    );
}
