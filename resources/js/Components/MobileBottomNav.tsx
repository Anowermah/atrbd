import React, { useEffect, useMemo, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import { usePwa } from '@/lib/pwa';
import { useDarkTheme } from '@/Components/ThemeToggleButton';
import {
    resolveNavFeatures,
    getSuiteGroups,
    disableGoogleAutoSelectOnLogout,
} from '@/lib/navigation';
import {
    Home,
    Compass,
    Plus,
    Flame,
    User,
    ShieldCheck,
    LayoutDashboard,
    Users,
    Layers,
    Settings,
    LogOut,
    Sparkles,
    Image,
    Bookmark,
    Globe,
    ArrowRight,
    X,
    ExternalLink,
    Scissors,
    Newspaper,
    CreditCard,
    LifeBuoy,
    Smartphone,
    Download,
    Share,
    Sun,
    Moon,
} from 'lucide-react';

export default function MobileBottomNav() {
    const { auth, platform_settings, notifications_summary } = usePage().props as any;
    const { url } = usePage();
    const user = auth?.user;
    const { language, setLanguage, t } = useLanguage();
    const { canInstall, isStandalone, isIosSafari, installing, triggerInstall } = usePwa();
    const { dark, toggleTheme } = useDarkTheme();
    const [sheetOpen, setSheetOpen] = useState(false);

    const navFeatures = useMemo(() => resolveNavFeatures(platform_settings), [platform_settings]);
    const suiteGroups = useMemo(() => getSuiteGroups(navFeatures), [navFeatures]);

    const isAdminRoute = url.startsWith('/admin');
    const isEditorRoute = url.includes('/editor');
    const isSuperAdmin = user?.role === 'super_admin';
    const isAdmin = ['admin', 'super_admin'].includes(user?.role);
    const unreadCount = Number(notifications_summary?.unreadCount || 0);
    const isBn = language === 'bn';

    // Close bottom sheet automatically on route change
    useEffect(() => {
        setSheetOpen(false);
    }, [url]);

    // Lock body scroll & handle Escape when bottom sheet is open
    useEffect(() => {
        if (!sheetOpen) {
            document.body.style.overflow = '';
            return;
        }
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setSheetOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = '';
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [sheetOpen]);

    // Do not show public/admin bottom nav bar in the Photo Studio editor
    if (isEditorRoute) {
        return null;
    }

    const isActive = (href: string, exact = false) => {
        if (exact) return url === href;
        return url === href || url.startsWith(`${href}/`) || url.startsWith(`${href}?`);
    };

    return (
        <>
            {/* ============================================================== */}
            {/* DOCKED BOTTOM NAVIGATION (Mobile & Tablet: < 1024px)           */}
            {/* ============================================================== */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 pointer-events-auto">
                <div className="relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-t border-slate-200/80 dark:border-slate-800 shadow-[0_-4px_25px_rgba(0,0,0,0.06)] px-1 sm:px-4 pt-1 pb-[calc(0.45rem+env(safe-area-inset-bottom,0px))]">
                    {isAdminRoute ? (
                        /* =================== ADMIN BOTTOM BAR =================== */
                        <nav aria-label={isBn ? 'অ্যাডমিন নেভিগেশন' : 'Admin navigation'} className="grid grid-cols-5 items-center h-14 max-w-2xl mx-auto">
                            <Link
                                href="/admin"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/admin', true) ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-brand-700'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/admin', true) ? 'bg-brand-100 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300' : ''}`}>
                                    <LayoutDashboard className={`w-5 h-5 ${isActive('/admin', true) ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[10px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/admin', true) ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'ওভারভিউ' : 'Overview'}
                                </span>
                            </Link>

                            <Link
                                href="/admin/users"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/admin/users') ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-brand-700'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/admin/users') ? 'bg-brand-100 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300' : ''}`}>
                                    <Users className={`w-5 h-5 ${isActive('/admin/users') ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[10px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/admin/users') ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'ইউজার' : 'Users'}
                                </span>
                            </Link>

                            <Link
                                href="/admin/campaigns"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/admin/campaigns') ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-brand-700'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/admin/campaigns') ? 'bg-brand-100 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300' : ''}`}>
                                    <Layers className={`w-5 h-5 ${isActive('/admin/campaigns') ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[10px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/admin/campaigns') ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'ফ্রেম' : 'Frames'}
                                </span>
                            </Link>

                            <Link
                                href="/admin/settings"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/admin/settings') ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-brand-700'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/admin/settings') ? 'bg-brand-100 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300' : ''}`}>
                                    <Settings className={`w-5 h-5 ${isActive('/admin/settings') ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[10px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/admin/settings') ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'সেটিংস' : 'Settings'}
                                </span>
                            </Link>

                            <Link
                                href="/"
                                className="flex flex-col items-center justify-center py-1 text-slate-500 dark:text-slate-400 hover:text-brand-700 transition-all active:scale-90 min-w-0"
                            >
                                <div className="p-1 rounded-xl">
                                    <ExternalLink className="w-5 h-5 text-slate-400 stroke-[1.8]" />
                                </div>
                                <span className="text-[10px] mt-0.5 tracking-tight truncate max-w-full font-bold text-slate-500 dark:text-slate-400">
                                    {isBn ? 'সাইট' : 'Site'}
                                </span>
                            </Link>
                        </nav>
                    ) : (
                        /* =================== PUBLIC USER BOTTOM BAR =================== */
                        <nav aria-label={isBn ? 'মোবাইল নেভিগেশন' : 'Mobile navigation'} className="grid grid-cols-5 items-center h-14 max-w-2xl mx-auto">
                            <Link
                                href="/"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/', true) ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/', true) ? 'bg-brand-50 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300 shadow-2xs' : ''}`}>
                                    <Home className={`w-5 h-5 ${isActive('/', true) ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[11px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/', true) ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'হোম' : 'Home'}
                                </span>
                            </Link>

                            <Link
                                href="/explore"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/explore') ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/explore') ? 'bg-brand-50 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300 shadow-2xs' : ''}`}>
                                    <Compass className={`w-5 h-5 ${isActive('/explore') ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[11px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/explore') ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'এক্সপ্লোর' : 'Explore'}
                                </span>
                            </Link>

                            {/* Center Floating Action Button */}
                            <div className="flex flex-col items-center justify-center min-w-0">
                                <Link
                                    href={user ? '/campaigns/create' : '/login?redirect=/campaigns/create'}
                                    className="relative flex items-center justify-center w-11 h-11 -mt-5 rounded-full emerald-gradient text-white shadow-lg shadow-brand-600/35 ring-4 ring-white dark:ring-slate-900 active:scale-90 transition-transform group"
                                    title={t('createCampaign')}
                                    aria-label={t('createCampaign')}
                                >
                                    <Plus className="w-5 h-5 stroke-[2.75] transition-transform group-hover:rotate-90 duration-200" />
                                </Link>
                                <span className="text-[11px] mt-0.5 tracking-tight truncate font-bold text-slate-600 dark:text-slate-300">
                                    {isBn ? 'তৈরি' : 'Create'}
                                </span>
                            </div>

                            <Link
                                href="/trending"
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    isActive('/trending') ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                <div className={`p-1 rounded-xl transition-all ${isActive('/trending') ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 shadow-2xs' : ''}`}>
                                    <Flame className={`w-5 h-5 ${isActive('/trending') ? 'stroke-[2.5] fill-amber-500/20' : 'stroke-[1.8]'}`} />
                                </div>
                                <span className={`text-[11px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    isActive('/trending') ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {isBn ? 'ট্রেন্ডিং' : 'Trending'}
                                </span>
                            </Link>

                            {/* Account / Menu Sheet Trigger */}
                            <button
                                type="button"
                                onClick={() => setSheetOpen(true)}
                                aria-expanded={sheetOpen}
                                aria-haspopup="dialog"
                                aria-label={user ? (isBn ? 'অ্যাকাউন্ট ও মেনু' : 'Account and menu') : (isBn ? 'মেনু' : 'Menu')}
                                className={`flex flex-col items-center justify-center py-1 transition-all active:scale-90 min-w-0 ${
                                    sheetOpen ? 'text-brand-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                <div className={`relative p-1 rounded-xl transition-all ${sheetOpen ? 'bg-brand-50 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300 shadow-2xs' : ''}`}>
                                    {user ? (
                                        <div className="w-5 h-5 rounded-full bg-brand-50 dark:bg-emerald-950 text-brand-700 dark:text-emerald-300 font-bold flex items-center justify-center text-[10px] overflow-hidden border border-emerald-300 dark:border-emerald-700">
                                            {user.avatar_url ? (
                                                <img src={user.avatar_url} alt={user.name || 'User avatar'} className="w-full h-full object-cover" />
                                            ) : (
                                                user.name.charAt(0).toUpperCase()
                                            )}
                                        </div>
                                    ) : (
                                        <User className={`w-5 h-5 ${sheetOpen ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                                    )}
                                    {user && unreadCount > 0 && (
                                        <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white dark:ring-slate-900" />
                                    )}
                                </div>
                                <span className={`text-[11px] mt-0.5 tracking-tight truncate max-w-full font-bold ${
                                    sheetOpen ? 'text-brand-700 dark:text-emerald-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                }`}>
                                    {user ? (isBn ? 'অ্যাকাউন্ট' : 'Account') : (isBn ? 'মেনু' : 'Menu')}
                                </span>
                            </button>
                        </nav>
                    )}
                </div>
            </div>

            {/* ============================================================== */}
            {/* MOBILE & TABLET BOTTOM SHEET MENU                              */}
            {/* ============================================================== */}
            {sheetOpen && (
                <div className="lg:hidden fixed inset-0 z-[100] flex flex-col justify-end items-center">
                    <div
                        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
                        onClick={() => setSheetOpen(false)}
                    />

                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={isBn ? 'মেনু ও সেটিংস' : 'Menu & Navigation'}
                        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-t-[32px] shadow-2xl z-[102] max-h-[88vh] flex flex-col animate-in slide-in-from-bottom duration-300 overflow-hidden border-t border-slate-200/50 dark:border-slate-700"
                    >
                        {/* Sticky Sheet Header */}
                        <div className="p-4 pb-2.5 border-b border-gray-100 dark:border-slate-800 flex flex-col shrink-0 bg-white dark:bg-slate-900">
                            <div className="flex justify-center pb-2 cursor-pointer" onClick={() => setSheetOpen(false)}>
                                <div className="w-12 h-1.5 bg-gray-300 dark:bg-slate-600 rounded-full" />
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">
                                    {isBn ? 'মেনু ও সেটিংস' : 'Menu & Navigation'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSheetOpen(false)}
                                    className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors active:scale-90"
                                    title={isBn ? 'বন্ধ করুন' : 'Close Menu'}
                                    aria-label={isBn ? 'মেনু বন্ধ করুন' : 'Close Menu'}
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Scrollable Sheet Content */}
                        <div className="overflow-y-auto overscroll-contain p-4 sm:p-5 pt-3 space-y-4 pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))]">
                            {/* User Card / Guest Auth Prompt */}
                            {user ? (
                                <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/70 dark:from-emerald-950/60 dark:via-slate-800 dark:to-slate-800 border border-emerald-200/80 dark:border-slate-700 shadow-xs">
                                    <div className="flex items-center gap-3">
                                        <div className="w-11 h-11 rounded-2xl emerald-gradient text-white font-extrabold flex items-center justify-center text-base shadow-md overflow-hidden shrink-0">
                                            {user.avatar_url ? (
                                                <img src={user.avatar_url} alt={user.name || 'User avatar'} className="w-full h-full object-cover" />
                                            ) : (
                                                user.name.charAt(0).toUpperCase()
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <h4 className="text-sm font-black text-gray-900 dark:text-slate-100 truncate">{user.name}</h4>
                                                {isSuperAdmin ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 text-[9px] font-black bg-amber-100 text-amber-800 border border-amber-200 rounded-full shrink-0">
                                                        👑 Super
                                                    </span>
                                                ) : isAdmin ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 text-[9px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-full shrink-0">
                                                        Admin
                                                    </span>
                                                ) : null}
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-slate-400 truncate">{user.email}</p>
                                        </div>
                                    </div>

                                    {isAdmin && (
                                        <Link
                                            href="/admin"
                                            onClick={() => setSheetOpen(false)}
                                            className="mt-3 w-full py-2.5 px-3 rounded-xl emerald-gradient text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-98 transition-transform"
                                        >
                                            <ShieldCheck className="w-4 h-4 shrink-0" />
                                            <span className="truncate">{isBn ? 'অ্যাডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel'}</span>
                                            <ArrowRight className="w-3.5 h-3.5 ml-auto shrink-0" />
                                        </Link>
                                    )}
                                </div>
                            ) : (
                                <div className="p-4 rounded-2xl emerald-gradient text-white shadow-lg shadow-brand-600/25">
                                    <h4 className="text-sm sm:text-base font-black">
                                        {isBn ? 'এটিআর বিডি-তে স্বাগতম! ✨' : 'Welcome to ATRBD! ✨'}
                                    </h4>
                                    <p className="text-xs text-white/85 mt-1 leading-relaxed">
                                        {isBn
                                            ? 'লগইন করে আপনার নিজস্ব ফ্রেম ক্যাম্পেইন তৈরি করুন ও পরিচালনা করুন।'
                                            : 'Sign in to create, personalize, and share high-impact visual campaigns.'}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 mt-3.5">
                                        <Link
                                            href="/login"
                                            onClick={() => setSheetOpen(false)}
                                            className="py-2.5 px-3 rounded-xl bg-white text-brand-700 font-extrabold text-xs text-center shadow-xs active:scale-95 transition-transform"
                                        >
                                            {t('login')}
                                        </Link>
                                        <Link
                                            href="/register"
                                            onClick={() => setSheetOpen(false)}
                                            className="py-2.5 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs text-center border border-white/30 active:scale-95 transition-transform"
                                        >
                                            {t('register')}
                                        </Link>
                                    </div>
                                </div>
                            )}

                            {/* Manual 1-Tap PWA Install Card */}
                            {!isStandalone && (canInstall || isIosSafari) && (
                                <div className="p-3.5 rounded-2xl bg-slate-900 text-white border border-slate-800 flex items-center justify-between gap-3 shadow-sm">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <img
                                            src={platform_settings?.pwa_custom_icon || '/icons/icon-192.png?v=5'}
                                            alt="ATRBD App"
                                            className="w-10 h-10 rounded-xl shrink-0 object-cover bg-white/10"
                                        />
                                        <div className="min-w-0">
                                            <div className="text-xs font-black flex items-center gap-1 truncate">
                                                <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                                <span className="truncate">{platform_settings?.pwa_banner_title || (isBn ? 'ATRBD অ্যাপ ইনস্টল করুন' : 'Install ATRBD App')}</span>
                                            </div>
                                            {canInstall ? (
                                                <p className="text-[11px] text-slate-300 truncate mt-0.5">
                                                    {isBn ? 'হোম স্ক্রিনে রাখুন, দ্রুত ওপেন হবে' : 'Keep on home screen for quick access'}
                                                </p>
                                            ) : (
                                                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                                                    <Share className="w-3 h-3 inline text-sky-300 mx-0.5" /> Share → Add to Home Screen
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    {canInstall && (
                                        <button
                                            type="button"
                                            disabled={installing}
                                            onClick={async () => {
                                                const res = await triggerInstall();
                                                if (res === 'accepted') setSheetOpen(false);
                                            }}
                                            className="px-3 py-2 rounded-xl emerald-gradient text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 active:scale-95 disabled:opacity-60"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>{installing ? '...' : isBn ? 'ইনস্টল' : 'Install'}</span>
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Core Quick Tiles (Feature-Flagged) */}
                            <div>
                                <span className="text-[11px] font-bold text-gray-400 dark:text-slate-400 uppercase tracking-wider block mb-2 px-1">
                                    {isBn ? 'প্রধান সার্ভিস ও মেনু' : 'Quick Navigation'}
                                </span>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {navFeatures.isAiEnabled && (
                                        <Link
                                            href="/ai-studio"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-9 h-9 rounded-xl emerald-gradient text-white flex items-center justify-center mb-1 shadow-xs">
                                                <Sparkles className="w-4 h-4 fill-amber-300 text-amber-300" />
                                            </div>
                                            <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200 line-clamp-1">AI Studio</span>
                                        </Link>
                                    )}

                                    {navFeatures.isBgRemovalEnabled && (
                                        <Link
                                            href="/remove-bg"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-teal-50/80 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-900 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center mb-1 shadow-xs">
                                                <Scissors className="w-4 h-4" />
                                            </div>
                                            <span className="text-[11px] font-black text-teal-900 dark:text-teal-200 line-clamp-1">
                                                {isBn ? 'রিমুভার' : 'BG Remover'}
                                            </span>
                                        </Link>
                                    )}

                                    {navFeatures.isNewsCardEnabled && (
                                        <Link
                                            href="/news-card"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center mb-1 shadow-xs">
                                                <Newspaper className="w-4 h-4" />
                                            </div>
                                            <span className="text-[11px] font-bold text-rose-900 dark:text-rose-200 line-clamp-1">
                                                {isBn ? 'নিউজ কার্ড' : 'News Card'}
                                            </span>
                                        </Link>
                                    )}

                                    <Link
                                        href="/explore"
                                        onClick={() => setSheetOpen(false)}
                                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-center active:scale-95 transition-transform"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-brand-100 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300 flex items-center justify-center mb-1">
                                            <Compass className="w-4 h-4" />
                                        </div>
                                        <span className="text-[11px] font-bold text-gray-800 dark:text-slate-200 line-clamp-1">{t('explore')}</span>
                                    </Link>

                                    <Link
                                        href="/categories"
                                        onClick={() => setSheetOpen(false)}
                                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-center active:scale-95 transition-transform"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 flex items-center justify-center mb-1">
                                            <Layers className="w-4 h-4" />
                                        </div>
                                        <span className="text-[11px] font-bold text-gray-800 dark:text-slate-200 line-clamp-1">{t('categories')}</span>
                                    </Link>

                                    <Link
                                        href="/pricing"
                                        onClick={() => setSheetOpen(false)}
                                        className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-brand-50 dark:bg-emerald-950/50 border border-brand-200 dark:border-emerald-800 text-center active:scale-95 transition-transform"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center mb-1">
                                            <CreditCard className="w-4 h-4" />
                                        </div>
                                        <span className="text-[11px] font-bold text-brand-900 dark:text-emerald-200 line-clamp-1">
                                            {isBn ? 'প্রাইসিং' : 'Pricing'}
                                        </span>
                                    </Link>
                                </div>
                            </div>

                            {/* Full Suite Groups (100% synced with Desktop Mega-Menu + Feature Flags) */}
                            {suiteGroups.map((group) => (
                                <div key={group.id}>
                                    <span className="text-[11px] font-bold text-gray-400 dark:text-slate-400 uppercase tracking-wider block mb-2 px-1">
                                        {isBn ? group.titleBn : group.titleEn}
                                    </span>
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                        {group.items.map((item) => {
                                            const Icon = item.icon;
                                            const active = isActive(item.href);
                                            return (
                                                <Link
                                                    key={item.href}
                                                    href={item.href}
                                                    onClick={() => setSheetOpen(false)}
                                                    className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-center active:scale-95 transition-transform ${
                                                        active
                                                            ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                                                            : 'bg-gray-50 dark:bg-slate-800 border-gray-100 dark:border-slate-700'
                                                    }`}
                                                >
                                                    <div
                                                        className={`w-9 h-9 rounded-xl flex items-center justify-center mb-1 ${
                                                            active ? 'bg-white/20 text-white' : `${item.iconBg} ${item.iconColor}`
                                                        }`}
                                                    >
                                                        <Icon className="w-4 h-4" />
                                                    </div>
                                                    <span
                                                        className={`text-[11px] font-bold line-clamp-1 ${
                                                            active ? 'text-white' : 'text-gray-800 dark:text-slate-200'
                                                        }`}
                                                    >
                                                        {isBn ? item.shortBn : item.shortEn}
                                                    </span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}

                            {/* Logged-in User Quick Links */}
                            {user && (
                                <div>
                                    <span className="text-[11px] font-bold text-gray-400 dark:text-slate-400 uppercase tracking-wider block mb-2 px-1">
                                        {isBn ? 'আমার অ্যাকাউন্ট' : 'My Account'}
                                    </span>
                                    <div className="grid grid-cols-4 gap-2">
                                        <Link
                                            href="/dashboard/campaigns"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-1">
                                                <Sparkles className="w-4 h-4" />
                                            </div>
                                            <span className="text-[10.5px] font-bold text-gray-800 dark:text-slate-200 line-clamp-1">{t('myCampaigns')}</span>
                                        </Link>
                                        <Link
                                            href="/dashboard/photos"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 flex items-center justify-center mb-1">
                                                <Image className="w-4 h-4" />
                                            </div>
                                            <span className="text-[10.5px] font-bold text-gray-800 dark:text-slate-200 line-clamp-1">{t('myPhotos')}</span>
                                        </Link>
                                        <Link
                                            href="/dashboard/saved"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 flex items-center justify-center mb-1">
                                                <Bookmark className="w-4 h-4" />
                                            </div>
                                            <span className="text-[10.5px] font-bold text-gray-800 dark:text-slate-200 line-clamp-1">{t('saved')}</span>
                                        </Link>
                                        <Link
                                            href="/dashboard/support"
                                            onClick={() => setSheetOpen(false)}
                                            className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-900 text-center active:scale-95 transition-transform"
                                        >
                                            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-1">
                                                <LifeBuoy className="w-4 h-4" />
                                            </div>
                                            <span className="text-[10.5px] font-bold text-emerald-900 dark:text-emerald-200 line-clamp-1">
                                                {isBn ? 'সাপোর্ট' : 'Support'}
                                            </span>
                                        </Link>
                                    </div>
                                </div>
                            )}

                            {/* Preferences: Dark Mode, Language, Links, Logout */}
                            <div className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-slate-800">
                                {/* Dark Mode Switch */}
                                <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-slate-700 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                                            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                                        </div>
                                        <div>
                                            <span className="text-xs font-bold text-gray-800 dark:text-slate-100 block">
                                                {isBn ? 'থিম মোড' : 'Appearance'}
                                            </span>
                                            <span className="text-[10px] text-gray-500 dark:text-slate-400">
                                                {dark ? (isBn ? 'ডার্ক মোড চালু' : 'Dark Mode') : (isBn ? 'লাইট মোড চালু' : 'Light Mode')}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={toggleTheme}
                                        aria-pressed={dark}
                                        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                                        className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                                            dark ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-white'
                                        }`}
                                    >
                                        {dark ? (isBn ? 'লাইট' : 'Light') : (isBn ? 'ডার্ক' : 'Dark')}
                                    </button>
                                </div>

                                {/* Language Switch */}
                                <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-brand-100 dark:bg-emerald-950/70 text-brand-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                            <Globe className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <span className="text-xs font-bold text-gray-800 dark:text-slate-100 block">ভাষা / Language</span>
                                            <span className="text-[10px] text-gray-500 dark:text-slate-400">
                                                {isBn ? 'বাংলা' : 'English'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center bg-gray-200/80 dark:bg-slate-700 p-0.5 rounded-full text-xs font-bold">
                                        <button
                                            type="button"
                                            onClick={() => setLanguage('bn')}
                                            aria-pressed={isBn}
                                            className={`px-3 py-1 rounded-full text-xs transition-all ${
                                                isBn ? 'bg-brand-600 text-white shadow-xs font-black' : 'text-gray-700 dark:text-slate-300'
                                            }`}
                                        >
                                            বাং
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setLanguage('en')}
                                            aria-pressed={!isBn}
                                            className={`px-3 py-1 rounded-full text-xs transition-all ${
                                                !isBn ? 'bg-brand-600 text-white shadow-xs font-black' : 'text-gray-700 dark:text-slate-300'
                                            }`}
                                        >
                                            EN
                                        </button>
                                    </div>
                                </div>

                                <Link
                                    href="/how-it-works"
                                    onClick={() => setSheetOpen(false)}
                                    className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl hover:bg-gray-50 dark:hover:bg-slate-800 text-xs font-bold text-gray-700 dark:text-slate-200 transition-colors"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                                            <Sparkles className="w-4 h-4" />
                                        </div>
                                        <span>{t('howItWorks')}</span>
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-gray-400" />
                                </Link>

                                {user && (
                                    <Link
                                        href="/profile"
                                        onClick={() => setSheetOpen(false)}
                                        className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl hover:bg-gray-50 dark:hover:bg-slate-800 text-xs font-bold text-gray-700 dark:text-slate-200 transition-colors"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                                                <Settings className="w-4 h-4" />
                                            </div>
                                            <span>{t('profileSettings')}</span>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-gray-400" />
                                    </Link>
                                )}

                                {user && (
                                    <Link
                                        href="/logout"
                                        method="post"
                                        as="button"
                                        onClick={() => {
                                            disableGoogleAutoSelectOnLogout();
                                            setSheetOpen(false);
                                        }}
                                        className="w-full flex items-center justify-between p-2.5 sm:p-3 rounded-2xl hover:bg-red-50 dark:hover:bg-rose-950/40 text-xs font-bold text-red-600 dark:text-rose-400 transition-colors"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-rose-950/60 text-red-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                                <LogOut className="w-4 h-4" />
                                            </div>
                                            <span>{t('logout')}</span>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-red-400" />
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
