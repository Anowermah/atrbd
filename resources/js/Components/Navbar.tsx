import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import { ThemeToggleButton } from '@/Components/ThemeToggleButton';
import GlobalSearchModal from '@/Components/GlobalSearchModal';
import { useLanguage } from '@/Context/LanguageContext';
import { usePwa } from '@/lib/pwa';
import {
    resolveNavFeatures,
    getSuiteGroups,
    isSuiteRouteActive,
    disableGoogleAutoSelectOnLogout,
} from '@/lib/navigation';
import {
    Search,
    Sparkles,
    LayoutDashboard,
    Image,
    Bookmark,
    Settings,
    ShieldCheck,
    LogOut,
    ChevronDown,
    Plus,
    Scissors,
    Newspaper,
    Bell,
    UserCog,
    CheckCheck,
    Smartphone,
    X,
    CreditCard,
    ArrowRight,
} from 'lucide-react';

export default function Navbar() {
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
    const suiteRef = useRef<HTMLDivElement | null>(null);
    const userRef = useRef<HTMLDivElement | null>(null);

    const browserAlertsRef = useRef<boolean>(Boolean(user?.notification_preferences?.browser_alerts));
    const currentUrlRef = useRef<string>(url);

    useEffect(() => {
        browserAlertsRef.current = Boolean(user?.notification_preferences?.browser_alerts);
    }, [user?.notification_preferences?.browser_alerts]);

    useEffect(() => {
        currentUrlRef.current = url;
        setSuiteDropdownOpen(false);
        setUserDropdownOpen(false);
        setNotifOpen(false);
    }, [url]);

    useEffect(() => {
        const onGlobalKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !currentUrlRef.current.startsWith('/admin')) {
                e.preventDefault();
                setSearchModalOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onGlobalKeyDown);
        return () => window.removeEventListener('keydown', onGlobalKeyDown);
    }, []);

    const [liveUnread, setLiveUnread] = useState<number>(notifications_summary?.unreadCount || 0);
    const [liveNotifs, setLiveNotifs] = useState<any[]>(notifications_summary?.items || []);
    const [toastNotif, setToastNotif] = useState<any | null>(null);
    const lastTopNotifIdRef = useRef<number>(Number(notifications_summary?.items?.[0]?.id || 0));

    useEffect(() => {
        setLiveUnread(notifications_summary?.unreadCount || 0);
        setLiveNotifs(notifications_summary?.items || []);
    }, [notifications_summary?.unreadCount, notifications_summary?.items]);

    // Close all open dropdowns on outside click or Escape
    useEffect(() => {
        if (!notifOpen && !suiteDropdownOpen && !userDropdownOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (notifOpen && notifRef.current && !notifRef.current.contains(target)) {
                setNotifOpen(false);
            }
            if (suiteDropdownOpen && suiteRef.current && !suiteRef.current.contains(target)) {
                setSuiteDropdownOpen(false);
            }
            if (userDropdownOpen && userRef.current && !userRef.current.contains(target)) {
                setUserDropdownOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setNotifOpen(false);
                setSuiteDropdownOpen(false);
                setUserDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [notifOpen, suiteDropdownOpen, userDropdownOpen]);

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

    // Lightweight 45s background polling for real-time notifications when tab is visible
    useEffect(() => {
        if (!user?.id) return;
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
                            browserAlertsRef.current &&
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
                                    const safeTarget = resolveSafeNotifTarget(top.link);
                                    if (safeTarget !== currentUrlRef.current) {
                                        router.visit(safeTarget);
                                    }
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

    const toggleSuite = () => {
        setNotifOpen(false);
        setUserDropdownOpen(false);
        setSuiteDropdownOpen((prev) => !prev);
    };

    const toggleNotif = () => {
        setSuiteDropdownOpen(false);
        setUserDropdownOpen(false);
        setNotifOpen((prev) => !prev);
    };

    const toggleUser = () => {
        setSuiteDropdownOpen(false);
        setNotifOpen(false);
        setUserDropdownOpen((prev) => !prev);
    };

    const unreadCount = liveUnread;
    const recentNotifs = liveNotifs;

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
        if (target === url) return;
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

    const navFeatures = useMemo(() => resolveNavFeatures(platform_settings), [platform_settings]);
    const suiteGroups = useMemo(() => getSuiteGroups(navFeatures), [navFeatures]);
    const suiteActive = isSuiteRouteActive(url, navFeatures);

    const isSuperAdmin = user?.role === 'super_admin';
    const isAdmin = ['admin', 'super_admin'].includes(user?.role);

    const isLinkActive = (path: string) => {
        if (path === '/') return url === '/';
        return url === path || url.startsWith(`${path}/`) || url.startsWith(`${path}?`);
    };

    const isBn = language === 'bn';

    return (
        <>
        <header className="w-full bg-white/85 dark:bg-slate-900/90 backdrop-blur-xl backdrop-saturate-150 border-b border-emerald-100/90 dark:border-slate-800 shadow-[0_2px_14px_-2px_rgba(10,107,10,0.06)] transition-all">
            <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-14 sm:h-16 gap-2 lg:gap-3">
                    {/* Brand Logo & Desktop Nav */}
                    <div className="flex items-center gap-2.5 xl:gap-5 shrink-0 min-w-0">
                        <Link href="/" className="flex items-center active:scale-95 transition-transform shrink-0">
                            <ApplicationLogo size="md" />
                        </Link>

                        {/* Clean Single-Row Capsule Navigation */}
                        <nav
                            aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
                            className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-emerald-50/70 dark:bg-slate-800/80 p-1 rounded-full border border-emerald-100/90 dark:border-slate-700 shrink-0 whitespace-nowrap"
                        >
                            <Link
                                href="/explore"
                                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/explore')
                                        ? 'bg-brand-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-white dark:hover:bg-slate-700/70'
                                }`}
                            >
                                {t('explore')}
                            </Link>
                            <Link
                                href="/categories"
                                className={`hidden xl:inline-flex px-3 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/categories')
                                        ? 'bg-brand-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-white dark:hover:bg-slate-700/70'
                                }`}
                            >
                                {t('categories')}
                            </Link>
                            <Link
                                href="/trending"
                                className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/trending')
                                        ? 'bg-brand-600 text-white shadow-sm'
                                        : 'text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-white dark:hover:bg-slate-700/70'
                                }`}
                            >
                                {t('trending')}
                            </Link>

                            {navFeatures.isNewsCardEnabled && (
                                <Link
                                    href="/news-card"
                                    className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1.5 ${
                                        isLinkActive('/news-card') && !url.startsWith('/news-card/')
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-brand-700 dark:text-emerald-300 hover:text-brand-800 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-slate-700/70'
                                    }`}
                                >
                                    <Newspaper className="w-3.5 h-3.5" />
                                    <span>{isBn ? 'নিউজ কার্ড' : 'News Card'}</span>
                                </Link>
                            )}

                            {/* 2-Column Responsive Mega-Menu */}
                            <div ref={suiteRef} className="relative">
                                <button
                                    type="button"
                                    onClick={toggleSuite}
                                    aria-expanded={suiteDropdownOpen}
                                    aria-haspopup="menu"
                                    aria-label={isBn ? 'স্টুডিও ও টুলস মেনু' : 'Suite and tools menu'}
                                    className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 whitespace-nowrap transition-all ${
                                        suiteDropdownOpen || suiteActive
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-white dark:hover:bg-slate-700/70'
                                    }`}
                                >
                                    <span>{isBn ? 'স্টুডিও' : 'Suite'}</span>
                                    <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${suiteDropdownOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {suiteDropdownOpen && (
                                    <div
                                        role="menu"
                                        className="absolute left-0 top-11 w-[540px] max-w-[calc(100vw-2rem)] max-h-[75vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl border border-emerald-100 dark:border-slate-700 shadow-2xl p-3.5 z-50"
                                    >
                                        <div className={`grid gap-3 ${suiteGroups.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                            {suiteGroups.map((group) => (
                                                <div key={group.id} className="space-y-1">
                                                    <div className="px-2.5 pb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 border-b border-emerald-50 dark:border-slate-800">
                                                        {isBn ? group.titleBn : group.titleEn}
                                                    </div>
                                                    <div className="space-y-0.5 pt-1">
                                                        {group.items.map((item) => {
                                                            const Icon = item.icon;
                                                            const active = isLinkActive(item.href);
                                                            return (
                                                                <Link
                                                                    key={item.href}
                                                                    href={item.href}
                                                                    role="menuitem"
                                                                    onClick={() => setSuiteDropdownOpen(false)}
                                                                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                                                                        active
                                                                            ? 'bg-brand-600 text-white shadow-xs'
                                                                            : item.featured
                                                                            ? 'bg-emerald-50/80 dark:bg-emerald-950/50 text-brand-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 font-extrabold'
                                                                            : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50/80 dark:hover:bg-slate-800 hover:text-brand-700 dark:hover:text-emerald-300'
                                                                    }`}
                                                                >
                                                                    <span
                                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                                            active ? 'bg-white/20 text-white' : `${item.iconBg} ${item.iconColor}`
                                                                        }`}
                                                                    >
                                                                        <Icon className="w-3.5 h-3.5" />
                                                                    </span>
                                                                    <span className="truncate whitespace-normal leading-tight">
                                                                        {isBn ? item.labelBn : item.labelEn}
                                                                    </span>
                                                                </Link>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Mega-Menu Footer CTA Bar */}
                                        <div className="mt-3 pt-2.5 border-t border-emerald-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                            <Link
                                                href="/pricing"
                                                role="menuitem"
                                                onClick={() => setSuiteDropdownOpen(false)}
                                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-50 dark:bg-emerald-950/60 hover:bg-brand-100 dark:hover:bg-emerald-900/60 text-brand-800 dark:text-emerald-200 text-xs font-extrabold transition-colors"
                                            >
                                                <CreditCard className="w-3.5 h-3.5" />
                                                <span>{isBn ? 'প্রাইসিং ও প্যাকেজ' : 'Pricing & Plans'}</span>
                                                <ArrowRight className="w-3 h-3" />
                                            </Link>
                                            {canInstall && !isStandalone && (
                                                <button
                                                    type="button"
                                                    disabled={installing}
                                                    onClick={() => {
                                                        setSuiteDropdownOpen(false);
                                                        triggerInstall();
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold shadow-xs active:scale-95 transition-transform disabled:opacity-60"
                                                >
                                                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                                                    <span>
                                                        {installing
                                                            ? isBn ? 'ইনস্টল হচ্ছে...' : 'Installing...'
                                                            : isBn ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {(navFeatures.isAiEnabled || navFeatures.isBgRemovalEnabled) && (
                                <div className="w-px h-4 bg-emerald-200 dark:bg-slate-700 mx-0.5 shrink-0" />
                            )}

                            {navFeatures.isAiEnabled && (
                                <Link
                                    href="/ai-studio"
                                    className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/ai-studio')
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-slate-700/70'
                                    }`}
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                                    <span>{isBn ? 'এআই' : 'AI'}</span>
                                </Link>
                            )}

                            {navFeatures.isBgRemovalEnabled && (
                                <Link
                                    href="/remove-bg"
                                    className={`px-2.5 xl:px-3 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/remove-bg')
                                            ? 'bg-brand-600 text-white shadow-sm'
                                            : 'text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200 hover:bg-white dark:hover:bg-slate-700/70'
                                    }`}
                                >
                                    <Scissors className="w-3.5 h-3.5" />
                                    <span>
                                        <span className="hidden 2xl:inline">{isBn ? 'ব্যাকগ্রাউন্ড ' : 'Background '}</span>
                                        <span>{isBn ? 'রিমুভার' : 'BG Remover'}</span>
                                    </span>
                                </Link>
                            )}
                        </nav>
                    </div>

                    {/* Right Side Tablet & Desktop Controls */}
                    <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setSearchModalOpen(true)}
                            className="hidden min-[1680px]:flex group items-center gap-2 pl-3 pr-2 py-1.5 rounded-full bg-emerald-50/70 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 border border-emerald-200/70 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-300 transition-all shrink-0"
                            title={t('searchPlaceholder')}
                            aria-label={isBn ? 'সার্চ করুন' : 'Search'}
                        >
                            <Search className="w-3.5 h-3.5 text-brand-600 dark:text-emerald-400" />
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                                {isBn ? 'যেকোনো কিছু খুঁজুন...' : 'Search anything...'}
                            </span>
                            <kbd className="text-[9px] font-mono font-bold text-slate-400 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded-md border border-emerald-100 dark:border-slate-700">
                                ⌘K
                            </kbd>
                        </button>

                        <button
                            type="button"
                            onClick={() => setSearchModalOpen(true)}
                            className="hidden md:flex min-[1680px]:hidden w-8 h-8 rounded-full bg-emerald-50/80 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 text-brand-700 dark:text-emerald-300 items-center justify-center border border-emerald-200/70 dark:border-slate-700 transition-all active:scale-95 shrink-0"
                            title={isBn ? 'সার্চ করুন (Ctrl+K)' : 'Search (Ctrl+K)'}
                            aria-label={isBn ? 'সার্চ করুন' : 'Search'}
                        >
                            <Search className="w-3.5 h-3.5" />
                        </button>

                        <ThemeToggleButton />

                        {user && (
                            <div ref={notifRef} className="relative shrink-0">
                                <button
                                    type="button"
                                    onClick={toggleNotif}
                                    aria-expanded={notifOpen}
                                    aria-haspopup="menu"
                                    aria-label={isBn ? 'নটিফিকেশন' : 'Notifications'}
                                    className="w-8 h-8 rounded-full bg-emerald-50/80 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 text-brand-700 dark:text-emerald-300 flex items-center justify-center border border-emerald-200/70 dark:border-slate-700 relative transition-all"
                                    title={isBn ? 'নটিফিকেশন' : 'Notifications'}
                                >
                                    <Bell className="w-3.5 h-3.5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </span>
                                    )}
                                </button>
                                {notifOpen && (
                                    <div
                                        role="menu"
                                        className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-emerald-100 dark:border-slate-700 p-3 z-50 space-y-2"
                                    >
                                        <div className="flex items-center justify-between pb-2 border-b border-emerald-50 dark:border-slate-800 text-xs font-extrabold">
                                            <span className="text-slate-900 dark:text-slate-100">
                                                {isBn ? 'নটিফিকেশন' : 'Notifications'} {unreadCount > 0 ? `(${unreadCount})` : ''}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                {unreadCount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={handleMarkAllRead}
                                                        className="text-slate-500 dark:text-slate-400 hover:text-brand-700 dark:hover:text-emerald-300 text-[11px] inline-flex items-center gap-0.5 font-bold"
                                                        title={isBn ? 'সব পড়া হয়েছে' : 'Mark all as read'}
                                                        aria-label={isBn ? 'সব পড়া হয়েছে' : 'Mark all as read'}
                                                    >
                                                        <CheckCheck className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                <Link
                                                    href="/notifications"
                                                    onClick={() => setNotifOpen(false)}
                                                    className="text-brand-700 dark:text-emerald-300 hover:underline text-[11px]"
                                                >
                                                    {isBn ? 'সকল দেখুন' : 'View all'}
                                                </Link>
                                            </div>
                                        </div>
                                        {recentNotifs.length === 0 ? (
                                            <p className="text-xs text-slate-400 text-center py-5">
                                                {isBn ? 'কোনো নটিফিকেশন নেই' : 'No notifications'}
                                            </p>
                                        ) : (
                                            <div className="space-y-1.5 max-h-64 overflow-y-auto">
                                                {recentNotifs.map((n: any) => (
                                                    <button
                                                        key={n.id}
                                                        type="button"
                                                        role="menuitem"
                                                        onClick={() => handleNotificationClick(n)}
                                                        className={`w-full text-left block p-2.5 rounded-xl text-xs hover:bg-emerald-50/70 dark:hover:bg-slate-800 transition-colors ${
                                                            !n.read_at
                                                                ? 'bg-brand-50/80 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900'
                                                                : ''
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-1.5">
                                                            {!n.read_at && <span className="w-1.5 h-1.5 rounded-full bg-brand-600 dark:bg-emerald-400 shrink-0" />}
                                                            <p className="font-extrabold text-slate-900 dark:text-slate-100 truncate">{n.title}</p>
                                                        </div>
                                                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">{n.message}</p>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div
                            className="bg-emerald-50/80 dark:bg-slate-800 p-0.5 rounded-full flex items-center border border-emerald-200/70 dark:border-slate-700 text-[11px] font-bold shrink-0"
                            role="group"
                            aria-label={isBn ? 'ভাষা পরিবর্তন' : 'Language switcher'}
                        >
                            <button
                                type="button"
                                onClick={() => setLanguage('bn')}
                                aria-pressed={isBn}
                                className={`px-2 py-1 rounded-full transition-all ${
                                    isBn
                                        ? 'bg-brand-600 text-white shadow-xs font-extrabold'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-brand-700 dark:hover:text-emerald-300'
                                }`}
                            >
                                বাং
                            </button>
                            <button
                                type="button"
                                onClick={() => setLanguage('en')}
                                aria-pressed={!isBn}
                                className={`px-2 py-1 rounded-full transition-all ${
                                    !isBn
                                        ? 'bg-brand-600 text-white shadow-xs font-extrabold'
                                        : 'text-slate-600 dark:text-slate-300 hover:text-brand-700 dark:hover:text-emerald-300'
                                }`}
                            >
                                EN
                            </button>
                        </div>

                        {/* Emerald Primary CTA */}
                        <Link
                            href={user ? '/campaigns/create' : '/login?redirect=/campaigns/create'}
                            className="flex items-center gap-1.5 px-3 xl:px-4 py-2 text-xs font-extrabold text-white emerald-gradient hover:opacity-95 rounded-full shadow-md shadow-brand-600/25 active:scale-95 transition-all shrink-0 whitespace-nowrap"
                        >
                            <Plus className="w-3.5 h-3.5 stroke-[2.75] shrink-0" />
                            <span>{isBn ? 'ফ্রেম যুক্ত' : 'Create'}</span>
                            <span className="hidden xl:inline">{isBn ? ' করুন' : ' Frame'}</span>
                        </Link>

                        {user ? (
                            <div ref={userRef} className="relative shrink-0">
                                <button
                                    type="button"
                                    onClick={toggleUser}
                                    aria-expanded={userDropdownOpen}
                                    aria-haspopup="menu"
                                    aria-label={isBn ? 'অ্যাকাউন্ট মেনু' : 'Account menu'}
                                    className="flex items-center gap-1.5 xl:gap-2 p-1 pr-2 xl:pl-1.5 xl:pr-2.5 rounded-full border border-emerald-200/80 dark:border-slate-700 hover:border-brand-500 hover:bg-brand-50/50 dark:hover:bg-slate-800 transition-all active:scale-95 bg-white dark:bg-slate-800"
                                >
                                    <div className="w-7 h-7 rounded-full emerald-gradient text-white font-extrabold flex items-center justify-center text-xs overflow-hidden shadow-xs ring-2 ring-emerald-100 dark:ring-slate-700">
                                        {user.avatar_url ? (
                                            <img src={user.avatar_url} alt={user.name || 'User avatar'} className="w-full h-full object-cover" />
                                        ) : (
                                            user.name.charAt(0).toUpperCase()
                                        )}
                                    </div>
                                    <span className="hidden xl:inline text-xs font-bold text-slate-800 dark:text-slate-100 max-w-[90px] truncate">
                                        {user.name.split(' ')[0]}
                                    </span>
                                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {userDropdownOpen && (
                                    <div
                                        role="menu"
                                        className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-emerald-100 dark:border-slate-700 p-2 z-50"
                                        onClick={() => setUserDropdownOpen(false)}
                                    >
                                        <div className="p-3 bg-brand-50/80 dark:bg-slate-800 rounded-2xl border border-emerald-100 dark:border-slate-700 mb-1.5">
                                            <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">{user.name}</p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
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
                                            <Link href="/dashboard" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-brand-600 dark:text-emerald-300 flex items-center justify-center">
                                                    <LayoutDashboard className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('dashboard')}</span>
                                            </Link>
                                            <Link href="/dashboard/campaigns" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 flex items-center justify-center">
                                                    <Plus className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('myCampaigns')}</span>
                                            </Link>
                                            <Link href="/dashboard/photos" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                                                    <Image className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('myPhotos')}</span>
                                            </Link>
                                            <Link href="/dashboard/saved" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                                                    <Bookmark className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('savedCampaigns')}</span>
                                            </Link>

                                            {isAdmin && (
                                                <>
                                                    <Link href="/admin" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-brand-700 dark:text-emerald-300 font-bold bg-brand-50 dark:bg-emerald-950/50 hover:bg-brand-100 dark:hover:bg-emerald-900/50 rounded-xl transition-colors">
                                                        <div className="w-7 h-7 rounded-lg bg-brand-600 text-white flex items-center justify-center">
                                                            <ShieldCheck className="w-3.5 h-3.5" />
                                                        </div>
                                                        <span>{t('adminPanel')}</span>
                                                    </Link>
                                                    <Link href="/admin/profile" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                                        <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                                                            <UserCog className="w-3.5 h-3.5" />
                                                        </div>
                                                        <span>{isBn ? 'অ্যাডমিন প্রোফাইল' : 'Admin Profile'}</span>
                                                    </Link>
                                                </>
                                            )}

                                            <Link href="/profile" role="menuitem" className="flex items-center gap-2.5 px-3 py-2 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                                                    <Settings className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('profileSettings')}</span>
                                            </Link>
                                        </div>

                                        <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 mt-1.5">
                                            <Link
                                                href="/logout"
                                                method="post"
                                                as="button"
                                                role="menuitem"
                                                onClick={disableGoogleAutoSelectOnLogout}
                                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
                                            >
                                                <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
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
                                    className="px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 rounded-full hover:bg-brand-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                                >
                                    {t('login')}
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-3.5 py-2 text-xs font-bold text-brand-700 dark:text-emerald-200 bg-brand-50 dark:bg-emerald-950/60 hover:bg-brand-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-full transition-all shrink-0"
                                >
                                    {t('register')}
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile Bar Controls (minimal & spacious — language & theme live in Bottom Menu sheet) */}
                    <div className="flex md:hidden items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setSearchModalOpen(true)}
                            className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 active:scale-90 text-brand-700 dark:text-emerald-300 flex items-center justify-center transition-all border border-emerald-200/70 dark:border-slate-700"
                            title={isBn ? 'সার্চ করুন' : 'Search'}
                            aria-label={isBn ? 'সার্চ করুন' : 'Search'}
                        >
                            <Search className="w-4 h-4" />
                        </button>

                        {user ? (
                            <>
                                <Link
                                    href="/notifications"
                                    className="relative w-9 h-9 rounded-full bg-emerald-50 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 active:scale-90 text-brand-700 dark:text-emerald-300 flex items-center justify-center transition-all border border-emerald-200/70 dark:border-slate-700"
                                    title={isBn ? 'নটিফিকেশন' : 'Notifications'}
                                    aria-label={isBn ? 'নটিফিকেশন' : 'Notifications'}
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
                                    className="w-9 h-9 rounded-full emerald-gradient text-white font-bold flex items-center justify-center text-sm overflow-hidden shadow-xs ring-2 ring-emerald-200 dark:ring-slate-700 active:scale-90 transition-transform"
                                    title={user.name}
                                    aria-label={isBn ? 'ড্যাশবোর্ড' : 'Dashboard'}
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
                                {isBn ? 'লগইন' : 'Login'}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </header>
        <GlobalSearchModal open={searchModalOpen} onClose={() => setSearchModalOpen(false)} />

        {/* Live In-App Notification Toast */}
        {toastNotif && (
            <div className="fixed bottom-20 sm:bottom-5 left-4 z-50 max-w-xs w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-slate-700 shadow-2xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl emerald-gradient text-white flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                </div>
                <button
                    type="button"
                    onClick={() => handleNotificationClick(toastNotif)}
                    className="text-left min-w-0 flex-1"
                >
                    <p className="text-xs font-black text-slate-900 dark:text-slate-100 line-clamp-1">{toastNotif.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{toastNotif.message}</p>
                </button>
                <button
                    type="button"
                    onClick={() => setToastNotif(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                    aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        )}
        </>
    );
}
