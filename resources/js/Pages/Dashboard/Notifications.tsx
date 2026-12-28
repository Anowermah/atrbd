import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import {
    Bell,
    CheckCheck,
    Wallet,
    ShieldCheck,
    CheckCircle2,
    AlertTriangle,
    Megaphone,
    Info,
    Trash2,
    Check,
    ExternalLink,
    Award,
    Users,
    Sparkles,
    Settings2,
} from 'lucide-react';

interface NotifItem {
    id: number;
    title: string;
    message: string;
    type?: string;
    link?: string | null;
    read_at?: string | null;
    created_at?: string;
    created_at_bd?: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    notifications: { data?: NotifItem[]; links?: PaginationLink[]; total?: number } | NotifItem[];
    filter?: string;
    unreadCount?: number;
    totalCount?: number;
    preferences?: {
        profile: boolean;
        followers: boolean;
        promotions: boolean;
        browser_alerts: boolean;
    };
}

function getNotifVisual(type?: string) {
    switch (type) {
        case 'wallet':
            return { icon: Wallet, cls: 'bg-emerald-50 text-brand-700 border-emerald-200' };
        case 'kyc':
            return { icon: ShieldCheck, cls: 'bg-sky-50 text-sky-700 border-sky-200' };
        case 'profile':
        case 'xp':
        case 'badge':
        case 'creator':
            return { icon: Award, cls: 'bg-amber-50 text-amber-700 border-amber-200' };
        case 'follow':
        case 'followers':
            return { icon: Users, cls: 'bg-violet-50 text-violet-700 border-violet-200' };
        case 'promo':
            return { icon: Sparkles, cls: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200' };
        case 'success':
            return { icon: CheckCircle2, cls: 'bg-teal-50 text-teal-700 border-teal-200' };
        case 'warning':
            return { icon: AlertTriangle, cls: 'bg-amber-50 text-amber-700 border-amber-200' };
        case 'notice':
            return { icon: Megaphone, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
        default:
            return { icon: Info, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
    }
}

export default function Notifications({
    notifications,
    filter = 'all',
    unreadCount = 0,
    totalCount = 0,
    preferences = { profile: true, followers: true, promotions: true, browser_alerts: false },
}: Props) {
    const { flash } = usePage().props as any;
    const list: NotifItem[] = Array.isArray(notifications) ? notifications : notifications?.data || [];
    const links: PaginationLink[] = Array.isArray(notifications) ? [] : notifications?.links || [];
    const safePrefs =
        preferences && typeof preferences === 'object' && !Array.isArray(preferences)
            ? {
                  profile: preferences.profile !== false,
                  followers: preferences.followers !== false,
                  promotions: preferences.promotions !== false,
                  browser_alerts: Boolean(preferences.browser_alerts),
              }
            : { profile: true, followers: true, promotions: true, browser_alerts: false };
    const [showPrefs, setShowPrefs] = useState(false);
    const [prefs, setPrefs] = useState(safePrefs);
    const [savingPrefs, setSavingPrefs] = useState(false);
    const [openingId, setOpeningId] = useState<number | null>(null);

    const getLinkLabel = (raw?: string | null): string => {
        const val = String(raw || '').trim();
        if (val.startsWith('/profile')) return 'প্রোফাইল দেখুন';
        if (val.startsWith('/dashboard')) return 'ড্যাশবোর্ড';
        if (val.startsWith('/news-card')) return 'নিউজ কার্ড';
        if (val.startsWith('/explore') || val.startsWith('/campaigns')) return 'ফ্রেম দেখুন';
        return 'দেখুন';
    };

    const filters = [
        { id: 'all', label: `সব (${totalCount})` },
        { id: 'unread', label: `অপঠিত (${unreadCount})` },
        { id: 'wallet', label: 'ওয়ালেট ও আয়' },
        { id: 'kyc', label: 'KYC ভেরিফিকেশন' },
        { id: 'profile', label: 'প্রোফাইল ও ব্যাজ' },
        { id: 'system', label: 'সিস্টেম ও নোটিশ' },
    ];

    const switchFilter = (next: string) => {
        router.get('/notifications', { filter: next }, { preserveState: true, preserveScroll: true });
    };

    const handleOpenNotification = async (n: NotifItem) => {
        if (openingId !== null) return;
        setOpeningId(n.id);
        if (!n.read_at) {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            try {
                await fetch(`/notifications/${n.id}/read`, {
                    method: 'POST',
                    headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                    keepalive: true,
                });
            } catch {
                // Continue navigation even if network flickers
            }
        }
        if (n.link) {
            let target = '';
            const raw = String(n.link).trim();
            if (raw.startsWith('/') && !raw.startsWith('//')) {
                target = raw;
            } else {
                try {
                    const parsed = new URL(raw, window.location.origin);
                    if (parsed.origin === window.location.origin) {
                        target = `${parsed.pathname}${parsed.search}${parsed.hash}`;
                    }
                } catch {
                    target = '';
                }
            }
            if (target && target !== '/notifications') {
                router.visit(target, { onFinish: () => setOpeningId(null) });
                return;
            }
        }
        router.reload({
            only: ['notifications', 'unreadCount', 'totalCount', 'notifications_summary'],
            onFinish: () => setOpeningId(null),
        });
    };

    const handleToggleBrowserAlerts = async () => {
        if (prefs.browser_alerts) {
            setPrefs((p) => ({ ...p, browser_alerts: false }));
            return;
        }
        if (typeof window !== 'undefined' && 'Notification' in window) {
            const perm = await window.Notification.requestPermission();
            if (perm !== 'granted') {
                alert('ব্রাউজার নটিফিকেশন চালু করতে অনুগ্রহ করে Allow অনুমতি দিন।');
                return;
            }
        }
        setPrefs((p) => ({ ...p, browser_alerts: true }));
    };

    const handleSavePrefs = () => {
        setSavingPrefs(true);
        router.post('/notifications/preferences', prefs, {
            preserveScroll: true,
            onFinish: () => setSavingPrefs(false),
        });
    };

    return (
        <MainLayout>
            <Head title="নটিফিকেশন সেন্টার | ATRBD" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <DashboardNav />

                {flash?.success && (
                    <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                        {flash.success}
                    </div>
                )}

                {/* Header Card */}
                <div className="bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Bell className="w-6 h-6 text-brand-600" />
                            <span>নটিফিকেশন সেন্টার</span>
                            {unreadCount > 0 && (
                                <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black">
                                    {unreadCount} অপঠিত
                                </span>
                            )}
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            ওয়ালেট, ডিজাইন বিক্রি, রেফারেল, KYC ও অ্যাডমিন নোটিশের সব আপডেট (বাংলাদেশ সময়)
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={() => router.post('/notifications/read-all', {}, { preserveScroll: true })}
                                className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                            >
                                <CheckCheck className="w-4 h-4" /> সব পড়া হয়েছে
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowPrefs((v) => !v)}
                            className="px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5"
                        >
                            <Settings2 className="w-3.5 h-3.5" /> পছন্দসমূহ
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (confirm('পড়া হয়ে যাওয়া সব নটিফিকেশন মুছে ফেলবেন?')) {
                                    router.post('/notifications/clear-read', {}, { preserveScroll: true });
                                }
                            }}
                            className="px-3.5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5"
                        >
                            <Trash2 className="w-3.5 h-3.5" /> পঠিতগুলো মুছুন
                        </button>
                    </div>
                </div>

                {/* User Notification Preferences */}
                {showPrefs && (
                    <div className="bg-white rounded-[24px] border border-emerald-200 shadow-card p-5 space-y-4">
                        <div>
                            <h2 className="text-sm font-black text-slate-900">নটিফিকেশন পছন্দসমূহ</h2>
                            <p className="text-xs text-slate-500">ওয়ালেট, KYC ও নিরাপত্তা অ্যালার্ট সবসময় চালু থাকে; বাকিগুলো নিজের মতো নিয়ন্ত্রণ করুন।</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {[
                                { key: 'profile' as const, label: 'প্রোফাইল, XP ও ব্যাজ আপডেট' },
                                { key: 'followers' as const, label: 'নতুন ফলোয়ার ও মাইলস্টোন' },
                                { key: 'promotions' as const, label: 'অ্যাডমিন নোটিশ ও অফার' },
                            ].map((item) => (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => setPrefs((p) => ({ ...p, [item.key]: !p[item.key] }))}
                                    className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs font-extrabold ${
                                        prefs[item.key] ? 'bg-emerald-50 border-emerald-300 text-brand-900' : 'bg-slate-50 border-slate-200 text-slate-500'
                                    }`}
                                >
                                    <span>{item.label}</span>
                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] ${prefs[item.key] ? 'emerald-gradient text-white' : 'bg-slate-200 text-slate-600'}`}>
                                        {prefs[item.key] ? 'চালু' : 'বন্ধ'}
                                    </span>
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={handleToggleBrowserAlerts}
                                className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs font-extrabold ${
                                    prefs.browser_alerts ? 'bg-emerald-50 border-emerald-300 text-brand-900' : 'bg-slate-50 border-slate-200 text-slate-500'
                                }`}
                            >
                                <span>ব্রাউজার পপআপ অ্যালার্ট (Opt-in)</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] ${prefs.browser_alerts ? 'emerald-gradient text-white' : 'bg-slate-200 text-slate-600'}`}>
                                    {prefs.browser_alerts ? 'চালু' : 'বন্ধ'}
                                </span>
                            </button>
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="button"
                                disabled={savingPrefs}
                                onClick={handleSavePrefs}
                                className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50"
                            >
                                {savingPrefs ? 'সেভ হচ্ছে...' : 'পছন্দসমূহ সেভ করুন'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Filter Tabs */}
                <div className="bg-white rounded-[20px] p-2 border border-emerald-100 shadow-card flex items-center gap-1.5 overflow-x-auto">
                    {filters.map((f) => {
                        const active = filter === f.id;
                        return (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => switchFilter(f.id)}
                                className={`px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                    active
                                        ? 'emerald-gradient text-white shadow-xs'
                                        : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                }`}
                            >
                                {f.label}
                            </button>
                        );
                    })}
                </div>

                {/* Notifications List */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                    {list.length === 0 ? (
                        <div className="py-14 text-center space-y-2">
                            <Bell className="w-10 h-10 text-emerald-200 mx-auto" />
                            <p className="text-sm font-bold text-slate-500">এই ফিল্টারে কোনো নটিফিকেশন নেই।</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-emerald-50">
                            {list.map((n) => {
                                const visual = getNotifVisual(n.type);
                                const Icon = visual.icon;
                                const isUnread = !n.read_at;
                                return (
                                    <div
                                        key={n.id}
                                        className={`p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors ${
                                            isUnread ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'
                                        }`}
                                    >
                                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                                            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${visual.cls}`}>
                                                <Icon className="w-5 h-5" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {isUnread && <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />}
                                                    <p className="text-xs sm:text-sm font-black text-slate-900">{n.title}</p>
                                                </div>
                                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                                                <p className="text-[11px] text-slate-400 font-semibold mt-1.5">
                                                    {n.created_at_bd || n.created_at?.slice(0, 16).replace('T', ' ')}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {n.link && (
                                                <button
                                                    type="button"
                                                    disabled={openingId === n.id}
                                                    onClick={() => handleOpenNotification(n)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold disabled:opacity-60"
                                                >
                                                    <span>{openingId === n.id ? 'খুলছে...' : getLinkLabel(n.link)}</span>
                                                    <ExternalLink className="w-3 h-3" />
                                                </button>
                                            )}
                                            {isUnread && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/notifications/${n.id}/read`, {}, { preserveScroll: true })}
                                                    className="p-2 rounded-full bg-white hover:bg-emerald-50 text-brand-700 border border-emerald-200"
                                                    title="পড়া হয়েছে মার্ক করুন"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => router.delete(`/notifications/${n.id}`, { preserveScroll: true })}
                                                className="p-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600"
                                                title="মুছে ফেলুন"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Pagination */}
                    {links.length > 3 && (
                        <div className="px-5 py-4 border-t border-emerald-50 flex flex-wrap items-center justify-center gap-1.5 bg-brand-50/20">
                            {links.map((link, idx) =>
                                link.url ? (
                                    <Link
                                        key={idx}
                                        href={link.url}
                                        preserveScroll
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                                            link.active
                                                ? 'emerald-gradient text-white shadow-xs'
                                                : 'bg-white text-slate-600 border border-emerald-100 hover:bg-brand-50'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ) : (
                                    <span
                                        key={idx}
                                        className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-300"
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                )
                            )}
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
