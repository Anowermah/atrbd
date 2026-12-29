import React, { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import { ThemeToggleButton } from '@/Components/ThemeToggleButton';
import GlobalSearchModal from '@/Components/GlobalSearchModal';
import { useLanguage } from '@/Context/LanguageContext';
import { usePwa } from '@/lib/pwa';
import {
    Search, Sparkles, LayoutDashboard, Image, Bookmark, Settings,
    ShieldCheck, LogOut, ChevronDown, Plus, Scissors, Newspaper, Bell, UserCog, CheckCheck, Smartphone, X
} from 'lucide-react';

interface NavbarProps {
    onSearchClick?: () => void;
}

export default function Navbar({ onSearchClick }: NavbarProps) {
    const { auth, platform_settings, notifications_summary } = usePage().props as any;
    const { url } = usePage();
    const user = auth?.user;
    const { language, setLanguage, t } = useLanguage();
    const { canInstall, isStandalone, installing, triggerInstall } = usePwa();
    const [userDropdownOpen, setUserDropdownOpen] = useState(false);
    const [suiteDropdownOpen, setSuiteDropdownOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [searchModalOpen, setSearchModalOpen] = useState(false);
    const notifRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const onGlobalKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !url.startsWith('/admin')) {
                e.preventDefault();
                setSearchModalOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onGlobalKeyDown);
        return () => window.removeEventListener('keydown', onGlobalKeyDown);
    }, [url]);
    const [liveUnread, setLiveUnread] = useState<number>(notifications_summary?.unreadCount || 0);
    const [liveNotifs, setLiveNotifs] = useState<any[]>(notifications_summary?.items || []);
    const [toastNotif, setToastNotif] = useState<any | null>(null);
    const lastTopNotifIdRef = useRef<number>(Number(notifications_summary?.items?.[0]?.id || 0));

    useEffect(() => {
        setLiveUnread(notifications_summary?.unreadCount || 0);
        setLiveNotifs(notifications_summary?.items || []);
    }, [notifications_summary?.unreadCount, notifications_summary?.items]);

    // Close notification dropdown on outside click or Escape
    useEffect(() => {
        if (!notifOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
                setNotifOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setNotifOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [notifOpen]);

    // Lightweight 45s background polling for real-time notifications when tab is visible
    useEffect(() => {
        if (!user) return;
        const fetchLatest = async () => {
            if (document.visibilityState !== 'visible') return;
            try {
                const res = await fetch('/api/notifications/summary', { headers: { Accept: 'application/json' } });
                if (!res.ok) return;
                const data = await res.json();
                if (typeof data.unreadCount === 'number') setLiveUnread(data.unreadCount);
                if (Array.isArray(data.items)) {
                    setLiveNotifs(data.items);
                    const top = data.items[0];
                    if (top && !top.read_at && Number(top.id) > lastTopNotifIdRef.current && lastTopNotifIdRef.current > 0) {
                        setToastNotif(top);
                        window.setTimeout(() => setToastNotif((cur: any) => (cur?.id === top.id ? null : cur)), 6500);
                        if (
                            user?.notification_preferences?.browser_alerts &&
                            typeof window !== 'undefined' &&
                            'Notification' in window &&
                            window.Notification.permission === 'granted'
                        ) {
                            try {
                                const pop = new window.Notification(top.title || 'ATRBD', {
                                    body: top.message || '',
                                    icon: '/icons/icon-192.png?v=5',
                                });
                                pop.onclick = () => {
                                    window.focus();
                                    router.visit(top.link || '/notifications');
                                };
                            } catch {
                                // Ignore notification API error
                            }
                        }
                    }
                    if (top?.id) {
                        lastTopNotifIdRef.current = Math.max(lastTopNotifIdRef.current, Number(top.id));
                    }
                }
            } catch {
                // Silent poll fallback
            }
        };
        const timer = window.setInterval(fetchLatest, 45000);
        return () => window.clearInterval(timer);
    }, [user?.id]);

    const unreadCount = liveUnread;
    const recentNotifs = liveNotifs;

    const resolveSafeNotifTarget = (raw?: string | null): string => {
        const val = String(raw || '').trim();
        if (!val) return '/notifications';
        if (val.startsWith('/') && !val.startsWith('//')) return val;
        try {
            const parsed = new URL(val, window.location.origin);
            if (parsed.origin === window.location.origin) {
                return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/notifications';
            }
        } catch {
            // Invalid URL fallback
        }
        return '/notifications';
    };

    const handleNotificationClick = async (n: any) => {
        setNotifOpen(false);
        setToastNotif(null);
        if (!n.read_at) {
            setLiveUnread((prev) => Math.max(0, prev - 1));
            setLiveNotifs((prev) => prev.map((it) => (it.id === n.id ? { ...it, read_at: new Date().toISOString() } : it)));
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            try {
                await fetch(`/notifications/${n.id}/read`, {
                    method: 'POST',
                    headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                    keepalive: true,
                });
            } catch {
                // Proceed smoothly
            }
        }
        const target = resolveSafeNotifTarget(n.link);
        if (target === url) {
            return;
        }
        router.visit(target);
    };

    const handleMarkAllRead = () => {
        setLiveUnread(0);
        setLiveNotifs((prev) => prev.map((it) => ({ ...it, read_at: it.read_at || new Date().toISOString() })));
        const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
        fetch('/notifications/read-all', {
            method: 'POST',
            headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
        }).catch(() => {});
    };

    const isAiEnabled = (platform_settings?.ai_assistant_enabled !== false) &&
        (platform_settings?.ai_studio_page_enabled !== false);
    const isBgRemovalEnabled = (platform_settings?.enable_ai_bg_removal !== false);
    const isNewsCardEnabled = platform_settings?.news_card_enabled !== false;
    const isDailyCardEnabled = platform_settings?.daily_card_enabled !== false;
    const isUtilityToolsEnabled = platform_settings?.utility_tools_enabled !== false;
    const isResourcesEnabled = platform_settings?.design_resources_enabled !== false;
    const isPollsEnabled = platform_settings?.polls_enabled !== false;
    const isTutorialsEnabled = platform_settings?.tutorials_enabled !== false;

    const isSuperAdmin = user?.role === 'super_admin';
    const isAdmin = ['admin', 'super_admin'].includes(user?.role);

    const isLinkActive = (path: string) => {
        if (path === '/') return url === '/';
        return url.startsWith(path);
    };

    return (
        <>
        <header className="w-full bg-white/85 backdrop-blur-xl backdrop-saturate-150 border-b border-emerald-100/90 shadow-[0_2px_14px_-2px_rgba(10,107,10,0.06)] transition-all">
            <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-14 sm:h-16 gap-2 lg:gap-4">
                    {/* Brand Logo & Desktop Nav */}
                    <div className="flex items-center gap-3 xl:gap-5 shrink-0">
                        <Link href="/" className="flex items-center active:scale-95 transition-transform shrink-0">
                            <ApplicationLogo size="md" />
                        </Link>

                        {/* Clean Single-Row Capsule Navigation */}
                        <nav className="hidden lg:flex items-center gap-1 bg-emerald-50/70 p-1 rounded-full border border-emerald-100/90 shrink-0 whitespace-nowrap">
                            <Link
                                href="/explore"
                                className={`px-3 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/explore')
                                        ? 'bg-brand-600 text-white shadow-sm'
                                        : 'text-slate-700 hover:text-brand-700 hover:bg-white'
                                }`}
                            >
                                {t('explore')}
                            </Link>
                            <Link
                                href="/categories"
                                className={`hidden xl:inline-flex px-3 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/categories')
                                        ? 'bg-brand-600 text-white shadow-sm'
                                        : 'text-slate-700 hover:text-brand-700 hover:bg-white'
                                }`}
                            >
                                {t('categories')}
                            </Link>
                            <Link
                                href="/trending"
                                className={`px-3 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/trending')
                                        ? 'bg-brand-600 text-white shadow-sm'
                                        : 'text-slate-700 hover:text-brand-700 hover:bg-white'
                                }`}
                            >
                                {t('trending')}
                            </Link>

                            {isNewsCardEnabled && (
                                <Link
                                    href="/news-card"
                                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1.5 ${
                                        isLinkActive('/news-card')
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-brand-700 hover:text-brand-800 hover:bg-white'
                                    }`}
                                >
                                    <Newspaper className="w-3.5 h-3.5" />
                                    <span>{language === 'bn' ? 'নিউজ কার্ড' : 'News Card'}</span>
                                </Link>
                            )}

                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setSuiteDropdownOpen((prev) => !prev)}
                                    className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 hover:text-brand-700 hover:bg-white flex items-center gap-1 whitespace-nowrap transition-all"
                                >
                                    <span>{language === 'bn' ? 'স্টুডিও' : 'Suite'}</span>
                                    <ChevronDown className="w-3 h-3" />
                                </button>
                                {suiteDropdownOpen && (
                                    <div
                                        onMouseLeave={() => setSuiteDropdownOpen(false)}
                                        className="absolute left-0 top-10 w-60 bg-white rounded-2xl border border-emerald-100 shadow-2xl p-2 z-50 space-y-0.5 text-xs font-bold text-slate-700"
                                    >
                                        <Link href="/social-automation" className="block px-3 py-2 rounded-xl bg-emerald-50/80 text-brand-700 hover:bg-brand-100 font-extrabold">সোশ্যাল অটো-পোস্ট (FB / Reels)</Link>
                                        <Link href="/monitor" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">📡 নিউজরুম লাইভ মনিটর</Link>
                                        <Link href="/bulk-studio" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">🪪 বাল্ক সার্টিফিকেট / আইডি কার্ড</Link>
                                        <Link href="/checker" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">🔍 ফ্রি নিউজ সাইট চেকার</Link>
                                        <Link href="/bots" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">🤖 Telegram ও WhatsApp বট</Link>
                                        <Link href="/ai-voice" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">🎙️ বাংলা AI ভয়েস স্টুডিও</Link>
                                        {isDailyCardEnabled && <Link href="/daily-card" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">ডেইলি রেডি কার্ড (৬৪ জেলা)</Link>}
                                        {isNewsCardEnabled && <Link href="/news-card/video" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">রিল ভিডিও ও AI ভয়েস</Link>}
                                        {isNewsCardEnabled && <Link href="/news-card/automation" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">নিউজ পাইলট (অটোমেশন)</Link>}
                                        {isNewsCardEnabled && <Link href="/news-card/auto-news" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">অটো নিউজ (AI রিরাইটার)</Link>}
                                        {isResourcesEnabled && <Link href="/design-resources" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">ডিজাইন রিসোর্স হাব</Link>}
                                        <Link href="/creators" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">ক্রিয়েটর লিডারবোর্ড</Link>
                                        {isPollsEnabled && <Link href="/polls" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">পাবলিক পোল</Link>}
                                        {isTutorialsEnabled && <Link href="/tutorials" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">টিউটোরিয়াল ভিডিও</Link>}
                                        {isUtilityToolsEnabled && <Link href="/tools" className="block px-3 py-2 rounded-xl hover:bg-brand-50 hover:text-brand-700">১২+ ফ্রি টুলস</Link>}
                                        <Link href="/pricing" className="block px-3 py-2 rounded-xl bg-brand-50 text-brand-700 hover:bg-brand-100 mt-1">প্রাইসিং ও প্যাকেজ</Link>
                                        {canInstall && !isStandalone && (
                                            <button
                                                type="button"
                                                disabled={installing}
                                                onClick={() => {
                                                    setSuiteDropdownOpen(false);
                                                    triggerInstall();
                                                }}
                                                className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-xl emerald-gradient text-white font-extrabold mt-1 shadow-xs"
                                            >
                                                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                                                <span>{installing ? 'ইনস্টল হচ্ছে...' : 'অ্যাপ ইনস্টল করুন'}</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {(isAiEnabled || isBgRemovalEnabled) && (
                                <div className="w-px h-4 bg-emerald-200 mx-0.5 shrink-0" />
                            )}

                            {isAiEnabled && (
                                <Link
                                    href="/ai-studio"
                                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/ai-studio')
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-emerald-700 hover:text-emerald-900 hover:bg-white'
                                    }`}
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                                    <span>{language === 'bn' ? 'এআই' : 'AI'}</span>
                                </Link>
                            )}

                            {isBgRemovalEnabled && (
                                <Link
                                    href="/remove-bg"
                                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/remove-bg')
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-teal-700 hover:text-teal-900 hover:bg-white'
                                    }`}
                                >
                                    <Scissors className="w-3.5 h-3.5" />
                                    <span>
                                        <span className="hidden 2xl:inline">{language === 'bn' ? 'ব্যাকগ্রাউন্ড ' : 'Background '}</span>
                                        <span>{language === 'bn' ? 'রিমুভার' : 'BG Remover'}</span>
                                    </span>
                                </Link>
                            )}
                        </nav>
                    </div>

                    {/* Right Side Desktop Controls */}
                    <div className="hidden md:flex items-center gap-2 lg:gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setSearchModalOpen(true)}
                            className="hidden min-[1680px]:flex group items-center gap-2 pl-3 pr-2 py-1.5 rounded-full bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/70 text-xs text-slate-500 transition-all shrink-0"
                            title={t('searchPlaceholder')}
                        >
                            <Search className="w-3.5 h-3.5 text-brand-600" />
                            <span className="text-[11px] font-medium text-slate-600 group-hover:text-slate-900 transition-colors">
                                {language === 'bn' ? 'যেকোনো কিছু খুঁজুন...' : 'Search anything...'}
                            </span>
                            <kbd className="text-[9px] font-mono font-bold text-slate-400 bg-white px-1.5 py-0.5 rounded-md border border-emerald-100">
                                ⌘K
                            </kbd>
                        </button>

                        <button
                            type="button"
                            onClick={() => setSearchModalOpen(true)}
                            className="hidden md:flex min-[1680px]:hidden w-8 h-8 rounded-full bg-emerald-50/80 hover:bg-emerald-100 text-brand-700 items-center justify-center border border-emerald-200/70 transition-all active:scale-95 shrink-0"
                            title={language === 'bn' ? 'সার্চ করুন (Ctrl+K)' : 'Search (Ctrl+K)'}
                        >
                            <Search className="w-3.5 h-3.5" />
                        </button>

                        <ThemeToggleButton />

                        {user && (
                            <div ref={notifRef} className="relative shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setNotifOpen((prev) => !prev)}
                                    className="w-8 h-8 rounded-full bg-emerald-50/80 hover:bg-emerald-100 text-brand-700 flex items-center justify-center border border-emerald-200/70 relative transition-all"
                                    title={language === 'bn' ? 'নটিফিকেশন' : 'Notifications'}
                                >
                                    <Bell className="w-3.5 h-3.5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </span>
                                    )}
                                </button>
                                {notifOpen && (
                                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-emerald-100 p-3 z-50 space-y-2">
                                        <div className="flex items-center justify-between pb-2 border-b border-emerald-50 text-xs font-extrabold">
                                            <span className="text-slate-900">
                                                নটিফিকেশন {unreadCount > 0 ? `(${unreadCount})` : ''}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                {unreadCount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={handleMarkAllRead}
                                                        className="text-slate-500 hover:text-brand-700 text-[11px] inline-flex items-center gap-0.5 font-bold"
                                                        title="সব পড়া হয়েছে"
                                                    >
                                                        <CheckCheck className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                <Link href="/notifications" onClick={() => setNotifOpen(false)} className="text-brand-700 hover:underline text-[11px]">
                                                    সকল দেখুন
                                                </Link>
                                            </div>
                                        </div>
                                        {recentNotifs.length === 0 ? (
                                            <p className="text-xs text-slate-400 text-center py-5">কোনো নটিফিকেশন নেই</p>
                                        ) : (
                                            <div className="space-y-1.5 max-h-64 overflow-y-auto">
                                                {recentNotifs.map((n: any) => (
                                                    <button
                                                        key={n.id}
                                                        type="button"
                                                        onClick={() => handleNotificationClick(n)}
                                                        className={`w-full text-left block p-2.5 rounded-xl text-xs hover:bg-emerald-50/70 transition-colors ${!n.read_at ? 'bg-brand-50/80 border border-emerald-100' : ''}`}
                                                    >
                                                        <div className="flex items-center gap-1.5">
                                                            {!n.read_at && <span className="w-1.5 h-1.5 rounded-full bg-brand-600 shrink-0" />}
                                                            <p className="font-extrabold text-slate-900 truncate">{n.title}</p>
                                                        </div>
                                                        <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{n.message}</p>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="bg-emerald-50/80 p-0.5 rounded-full flex items-center border border-emerald-200/70 text-[11px] font-bold shrink-0">
                            <button
                                onClick={() => setLanguage('bn')}
                                className={`px-2.5 py-1 rounded-full transition-all ${
                                    language === 'bn'
                                        ? 'bg-brand-600 text-white shadow-xs font-extrabold'
                                        : 'text-slate-600 hover:text-brand-700'
                                }`}
                            >
                                বাং
                            </button>
                            <button
                                onClick={() => setLanguage('en')}
                                className={`px-2.5 py-1 rounded-full transition-all ${
                                    language === 'en'
                                        ? 'bg-brand-600 text-white shadow-xs font-extrabold'
                                        : 'text-slate-600 hover:text-brand-700'
                                }`}
                            >
                                EN
                            </button>
                        </div>

                        {/* Emerald Primary CTA */}
                        <Link
                            href={user ? '/campaigns/create' : '/login?redirect=/campaigns/create'}
                            className="flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white emerald-gradient hover:opacity-95 rounded-full shadow-md shadow-brand-600/25 active:scale-95 transition-all shrink-0 whitespace-nowrap"
                        >
                            <Plus className="w-3.5 h-3.5 stroke-[2.75] shrink-0" />
                            <span>{language === 'bn' ? 'ফ্রেম যুক্ত করুন' : 'Create Frame'}</span>
                        </Link>

                        {(usePage().props as any)?.auth?.impersonating && (
                            <Link
                                href="/stop-impersonating"
                                method="post"
                                as="button"
                                className="px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold shadow-xs transition-all shrink-0"
                            >
                                👑 Back to Super Admin
                            </Link>
                        )}

                        {user ? (
                            <div className="relative shrink-0">
                                <button
                                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                                    className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-full border border-emerald-200/80 hover:border-brand-500 hover:bg-brand-50/50 transition-all active:scale-95 bg-white"
                                >
                                    <div className="w-7 h-7 rounded-full emerald-gradient text-white font-extrabold flex items-center justify-center text-xs overflow-hidden shadow-xs ring-2 ring-emerald-100">
                                        {user.avatar_url ? (
                                            <img src={user.avatar_url} alt={user.name || 'User avatar'} className="w-full h-full object-cover" />
                                        ) : (
                                            user.name.charAt(0).toUpperCase()
                                        )}
                                    </div>
                                    <span className="text-xs font-bold text-slate-800 max-w-[90px] truncate">
                                        {user.name.split(' ')[0]}
                                    </span>
                                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {userDropdownOpen && (
                                    <div
                                        className="absolute right-0 mt-2 w-64 bg-white rounded-3xl shadow-2xl border border-emerald-100 p-2 z-50"
                                        onClick={() => setUserDropdownOpen(false)}
                                    >
                                        <div className="p-3 bg-brand-50/80 rounded-2xl border border-emerald-100 mb-1.5">
                                            <p className="text-xs font-extrabold text-slate-900 truncate">{user.name}</p>
                                            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                                            {isSuperAdmin ? (
                                                <span className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200 rounded-full">
                                                    👑 Super Admin
                                                </span>
                                            ) : isAdmin ? (
                                                <span className="inline-block mt-1.5 px-2.5 py-0.5 text-[10px] font-black bg-emerald-100 text-emerald-800 rounded-full">
                                                    Admin
                                                </span>
                                            ) : null}
                                        </div>

                                        <div className="space-y-0.5 text-xs font-semibold">
                                            <Link href="/dashboard" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-brand-700 hover:bg-brand-50 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-brand-600 flex items-center justify-center">
                                                    <LayoutDashboard className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('dashboard')}</span>
                                            </Link>
                                            <Link href="/dashboard/campaigns" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-brand-700 hover:bg-brand-50 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                                                    <Plus className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('myCampaigns')}</span>
                                            </Link>
                                            <Link href="/dashboard/photos" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-brand-700 hover:bg-brand-50 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                                                    <Image className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('myPhotos')}</span>
                                            </Link>
                                            <Link href="/dashboard/saved" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-brand-700 hover:bg-brand-50 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                                                    <Bookmark className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('savedCampaigns')}</span>
                                            </Link>

                                            {isAdmin && (
                                                <>
                                                    <Link href="/admin" className="flex items-center gap-2.5 px-3 py-2 text-brand-700 font-bold bg-brand-50 hover:bg-brand-100 rounded-xl transition-colors">
                                                        <div className="w-7 h-7 rounded-lg bg-brand-600 text-white flex items-center justify-center">
                                                            <ShieldCheck className="w-3.5 h-3.5" />
                                                        </div>
                                                        <span>{t('adminPanel')}</span>
                                                    </Link>
                                                    <Link href="/admin/profile" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-brand-700 hover:bg-brand-50 rounded-xl transition-colors">
                                                        <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                                                            <UserCog className="w-3.5 h-3.5" />
                                                        </div>
                                                        <span>{language === 'bn' ? 'অ্যাডমিন প্রোফাইল' : 'Admin Profile'}</span>
                                                    </Link>
                                                </>
                                            )}

                                            <Link href="/profile" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-brand-700 hover:bg-brand-50 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                                                    <Settings className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('profileSettings')}</span>
                                            </Link>
                                        </div>

                                        <div className="border-t border-slate-100 pt-1.5 mt-1.5">
                                            <Link
                                                href="/logout"
                                                method="post"
                                                as="button"
                                                onClick={() => {
                                                    try {
                                                        sessionStorage.setItem('atrbd_logged_out', '1');
                                                        (window as any).google?.accounts?.id?.disableAutoSelect?.();
                                                    } catch {}
                                                }}
                                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                                                    <LogOut className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('logout')}</span>
                                            </Link>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center gap-1.5 shrink-0">
                                <Link
                                    href="/login"
                                    className="px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-brand-700 rounded-full hover:bg-brand-50 transition-colors shrink-0"
                                >
                                    {t('login')}
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-4 py-2 text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-emerald-200 rounded-full transition-all shrink-0"
                                >
                                    {t('register')}
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile Bar Controls (minimal & spacious — language switcher lives in Bottom Menu sheet) */}
                    <div className="flex md:hidden items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setSearchModalOpen(true)}
                            className="w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 active:scale-90 text-brand-700 flex items-center justify-center transition-all border border-emerald-200/70"
                            title={language === 'bn' ? 'সার্চ করুন' : 'Search'}
                            aria-label={language === 'bn' ? 'সার্চ করুন' : 'Search'}
                        >
                            <Search className="w-4 h-4" />
                        </button>

                        {user ? (
                            <>
                                <Link
                                    href="/notifications"
                                    className="relative w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 active:scale-90 text-brand-700 flex items-center justify-center transition-all border border-emerald-200/70"
                                    title={language === 'bn' ? 'নটিফিকেশন' : 'Notifications'}
                                    aria-label={language === 'bn' ? 'নটিফিকেশন' : 'Notifications'}
                                >
                                    <Bell className="w-4 h-4" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                                            {unreadCount > 9 ? '9+' : unreadCount}
                                        </span>
                                    )}
                                </Link>
                                <Link
                                    href="/dashboard"
                                    className="w-9 h-9 rounded-full emerald-gradient text-white font-bold flex items-center justify-center text-sm overflow-hidden shadow-xs ring-2 ring-emerald-200 active:scale-90 transition-transform"
                                    title={user.name}
                                >
                                    {user.avatar_url ? (
                                        <img src={user.avatar_url} alt={user.name || 'User avatar'} className="w-full h-full object-cover" />
                                    ) : (
                                        user.name.charAt(0).toUpperCase()
                                    )}
                                </Link>
                            </>
                        ) : (
                            <Link
                                href="/login"
                                className="px-4 py-2 text-xs font-extrabold text-white emerald-gradient rounded-full active:scale-95 transition-all shadow-xs"
                            >
                                {language === 'bn' ? 'লগইন' : 'Login'}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </header>
        <GlobalSearchModal open={searchModalOpen} onClose={() => setSearchModalOpen(false)} />

        {/* Live In-App Notification Toast */}
        {toastNotif && (
            <div className="fixed bottom-20 sm:bottom-5 left-4 z-50 max-w-xs w-[calc(100vw-2rem)] bg-white rounded-2xl border border-emerald-200 shadow-2xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl emerald-gradient text-white flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                </div>
                <button
                    type="button"
                    onClick={() => handleNotificationClick(toastNotif)}
                    className="text-left min-w-0 flex-1"
                >
                    <p className="text-xs font-black text-slate-900 line-clamp-1">{toastNotif.title}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{toastNotif.message}</p>
                </button>
                <button
                    type="button"
                    onClick={() => setToastNotif(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
                    aria-label="বন্ধ করুন"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        )}
        </>
    );
}
