import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import { ThemeToggleButton } from '@/Components/ThemeToggleButton';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Search, Sparkles, Globe, Menu, X, User,
    LayoutDashboard, Image, Bookmark, Settings,
    ShieldCheck, LogOut, ChevronDown, Plus, Layers,
    Flame, Compass, HelpCircle, Scissors, Newspaper, Bell
} from 'lucide-react';

interface NavbarProps {
    onSearchClick?: () => void;
}

export default function Navbar({ onSearchClick }: NavbarProps) {
    const { auth, platform_settings, notifications_summary } = usePage().props as any;
    const { url } = usePage();
    const user = auth?.user;
    const { language, setLanguage, t } = useLanguage();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [userDropdownOpen, setUserDropdownOpen] = useState(false);
    const [suiteDropdownOpen, setSuiteDropdownOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const unreadCount = notifications_summary?.unreadCount || 0;
    const recentNotifs = notifications_summary?.items || [];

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

    // Active route helper
    const isLinkActive = (path: string) => {
        if (path === '/') return url === '/';
        return url.startsWith(path);
    };

    return (
        <header className="w-full bg-white/85 backdrop-blur-xl backdrop-saturate-150 border-b border-slate-200/60 shadow-[0_1px_8px_-1px_rgba(0,0,0,0.04)] transition-all">
            <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-14 sm:h-16 gap-2 lg:gap-4">
                    {/* Brand Logo & Desktop Nav */}
                    <div className="flex items-center gap-2.5 xl:gap-4 shrink-0">
                        <Link href="/" className="flex items-center active:scale-95 transition-transform shrink-0">
                            <ApplicationLogo size="md" />
                        </Link>

                        {/* Minimal Desktop Capsule Navigation */}
                        <nav className="hidden lg:flex items-center gap-0.5 bg-slate-100/80 p-1 rounded-full border border-slate-200/60 shadow-2xs shrink-0 whitespace-nowrap">
                            <Link 
                                href="/explore" 
                                className={`px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-semibold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/explore') 
                                        ? 'bg-slate-900 text-white shadow-xs font-bold' 
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                                }`}
                            >
                                {t('explore')}
                            </Link>
                            <Link 
                                href="/categories" 
                                className={`hidden xl:inline-flex px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-semibold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/categories') 
                                        ? 'bg-slate-900 text-white shadow-xs font-bold' 
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                                }`}
                            >
                                {t('categories')}
                            </Link>
                            <Link 
                                href="/trending" 
                                className={`px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-semibold tracking-tight transition-all shrink-0 whitespace-nowrap ${
                                    isLinkActive('/trending') 
                                        ? 'bg-slate-900 text-white shadow-xs font-bold' 
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
                                }`}
                            >
                                {t('trending')}
                            </Link>

                            {isNewsCardEnabled && (
                                <Link 
                                    href="/news-card" 
                                    className={`px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/news-card') 
                                            ? 'bg-rose-600 text-white shadow-xs' 
                                            : 'text-rose-700 hover:text-rose-900 hover:bg-rose-50'
                                    }`}
                                >
                                    <Newspaper className="w-3 h-3" />
                                    <span>{language === 'bn' ? 'নিউজ কার্ড' : 'News Card'}</span>
                                </Link>
                            )}

                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setSuiteDropdownOpen((prev) => !prev)}
                                    className="px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/80 flex items-center gap-1 whitespace-nowrap"
                                >
                                    <span>{language === 'bn' ? 'স্টুডিও' : 'Suite'}</span>
                                    <ChevronDown className="w-3 h-3" />
                                </button>
                                {suiteDropdownOpen && (
                                    <div
                                        onMouseLeave={() => setSuiteDropdownOpen(false)}
                                        className="absolute left-0 top-10 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 z-50 space-y-1 text-xs font-bold text-slate-700"
                                    >
                                        {isDailyCardEnabled && <Link href="/daily-card" className="block px-3 py-2 rounded-xl hover:bg-slate-50">ডেইলি রেডি কার্ড (৬৪ জেলা)</Link>}
                                        {isNewsCardEnabled && <Link href="/news-card/video" className="block px-3 py-2 rounded-xl hover:bg-slate-50">রিল ভিডিও ও AI ভয়েস</Link>}
                                        {isNewsCardEnabled && <Link href="/news-card/automation" className="block px-3 py-2 rounded-xl hover:bg-slate-50">নিউজ পাইলট (অটোমেশন)</Link>}
                                        {isNewsCardEnabled && <Link href="/news-card/auto-news" className="block px-3 py-2 rounded-xl hover:bg-slate-50">অটো নিউজ (AI রিরাইটার)</Link>}
                                        {isResourcesEnabled && <Link href="/design-resources" className="block px-3 py-2 rounded-xl hover:bg-slate-50">ডিজাইন রিসোর্স হাব</Link>}
                                        <Link href="/creators" className="block px-3 py-2 rounded-xl hover:bg-slate-50">ক্রিয়েটর লিডারবোর্ড</Link>
                                        {isPollsEnabled && <Link href="/polls" className="block px-3 py-2 rounded-xl hover:bg-slate-50">পাবলিক পোল</Link>}
                                        {isTutorialsEnabled && <Link href="/tutorials" className="block px-3 py-2 rounded-xl hover:bg-slate-50">টিউটোরিয়াল ভিডিও</Link>}
                                        {isUtilityToolsEnabled && <Link href="/tools" className="block px-3 py-2 rounded-xl hover:bg-slate-50">১২+ ফ্রি টুলস</Link>}
                                        <Link href="/pricing" className="block px-3 py-2 rounded-xl hover:bg-brand-50 text-brand-700">প্রাইসিং ও প্যাকেজ</Link>
                                    </div>
                                )}
                            </div>

                            {(isAiEnabled || isBgRemovalEnabled) && (
                                <div className="w-px h-3.5 bg-slate-200 mx-0.5 shrink-0" />
                            )}

                            {isAiEnabled && (
                                <Link 
                                    href="/ai-studio" 
                                    className={`px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/ai-studio') 
                                            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs' 
                                            : 'text-violet-700 hover:text-violet-900 hover:bg-violet-50'
                                    }`}
                                >
                                    <Sparkles className="w-3 h-3 text-amber-400 fill-amber-400 animate-pulse" />
                                    <span>{language === 'bn' ? 'এআই' : 'AI'}</span>
                                </Link>
                            )}

                            {isBgRemovalEnabled && (
                                <Link 
                                    href="/remove-bg" 
                                    className={`px-2 xl:px-2.5 py-1.5 rounded-full text-xs font-extrabold tracking-tight transition-all shrink-0 whitespace-nowrap flex items-center gap-1 ${
                                        isLinkActive('/remove-bg') 
                                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-xs' 
                                            : 'text-purple-700 hover:text-purple-900 hover:bg-purple-50'
                                    }`}
                                >
                                    <Scissors className="w-3 h-3 text-purple-600" />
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
                        {/* Minimalist Search: Icon on desktop, Full Pill on ultra-wide screens */}
                        <Link
                            href="/explore"
                            className="hidden min-[1680px]:flex group items-center gap-2 pl-3 pr-2 py-1.5 rounded-full bg-slate-100/80 hover:bg-slate-100 border border-slate-200/60 text-xs text-slate-400 transition-all hover:border-slate-300 shrink-0"
                            title={t('searchPlaceholder')}
                        >
                            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-600 transition-colors" />
                            <span className="text-[11px] font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
                                {language === 'bn' ? 'ফ্রেম খুঁজুন...' : 'Search frames...'}
                            </span>
                            <kbd className="text-[9px] font-mono font-bold text-slate-400 bg-white px-1.5 py-0.5 rounded-md border border-slate-200 shadow-2xs">
                                ⌘K
                            </kbd>
                        </Link>

                        {/* Compact Search Button on standard desktop screens (md to 1680px) */}
                        <Link
                            href="/explore"
                            className="hidden md:flex min-[1680px]:hidden w-8 h-8 rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-600 items-center justify-center border border-slate-200/60 shadow-2xs transition-all active:scale-95 shrink-0"
                            title={language === 'bn' ? 'ফ্রেম খুঁজুন' : 'Search frames'}
                        >
                            <Search className="w-3.5 h-3.5" />
                        </Link>

                        {/* Theme Toggle + Segmented 1-Click Language Switcher Pill */}
                        <ThemeToggleButton />

                        {user && (
                            <div className="relative shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setNotifOpen((prev) => !prev)}
                                    className="w-8 h-8 rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-700 flex items-center justify-center border border-slate-200/60 shadow-2xs relative"
                                    title={language === 'bn' ? 'নটিফিকেশন' : 'Notifications'}
                                >
                                    <Bell className="w-3.5 h-3.5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center">
                                            {unreadCount}
                                        </span>
                                    )}
                                </button>
                                {notifOpen && (
                                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 space-y-2">
                                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-xs font-extrabold">
                                            <span>নটিফিকেশন</span>
                                            <Link href="/notifications" onClick={() => setNotifOpen(false)} className="text-brand-600 hover:underline text-[11px]">
                                                সকল দেখুন
                                            </Link>
                                        </div>
                                        {recentNotifs.length === 0 ? (
                                            <p className="text-xs text-slate-400 text-center py-4">কোনো নটিফিকেশন নেই</p>
                                        ) : (
                                            <div className="space-y-1.5 max-h-56 overflow-y-auto">
                                                {recentNotifs.map((n: any) => (
                                                    <Link
                                                        key={n.id}
                                                        href={n.link || '/notifications'}
                                                        onClick={() => setNotifOpen(false)}
                                                        className={`block p-2 rounded-xl text-xs hover:bg-slate-50 ${!n.read_at ? 'bg-brand-50/50' : ''}`}
                                                    >
                                                        <p className="font-bold text-slate-900">{n.title}</p>
                                                        <p className="text-[11px] text-slate-500 line-clamp-2">{n.message}</p>
                                                    </Link>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="bg-slate-100/90 p-0.5 rounded-full flex items-center border border-slate-200/60 text-[11px] font-bold shrink-0">
                            <button
                                onClick={() => setLanguage('bn')}
                                className={`px-2.5 py-1 rounded-full transition-all ${
                                    language === 'bn'
                                        ? 'bg-white text-slate-900 shadow-xs font-extrabold'
                                        : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                বাং
                            </button>
                            <button
                                onClick={() => setLanguage('en')}
                                className={`px-2.5 py-1 rounded-full transition-all ${
                                    language === 'en'
                                        ? 'bg-white text-slate-900 shadow-xs font-extrabold'
                                        : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                EN
                            </button>
                        </div>

                        {/* Ultra-Premium Create Campaign CTA */}
                        <Link
                            href={user ? "/campaigns/create" : "/login?redirect=/campaigns/create"}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-white bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 rounded-full shadow-sm shadow-violet-500/25 active:scale-95 transition-all shrink-0 whitespace-nowrap"
                        >
                            <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-pulse shrink-0" />
                            <span>{language === 'bn' ? 'তৈরি করুন' : 'Create'}</span>
                        </Link>

                        {/* Impersonation Return Pill */}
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

                        {/* User Authentication state */}
                        {user ? (
                            <div className="relative shrink-0">
                                <button
                                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                                    className="flex items-center gap-2 p-1 pl-2 rounded-full border border-slate-200/80 hover:border-violet-300 hover:bg-slate-50 transition-all active:scale-95"
                                >
                                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-violet-500 to-indigo-600 text-white font-extrabold flex items-center justify-center text-xs overflow-hidden shadow-xs ring-2 ring-violet-100">
                                        {user.avatar_url ? (
                                            <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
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
                                        className="absolute right-0 mt-2 w-60 bg-white/95 backdrop-blur-2xl rounded-3xl shadow-2xl border border-slate-100 p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                                        onClick={() => setUserDropdownOpen(false)}
                                    >
                                        {/* User Brief Card */}
                                        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 mb-1">
                                            <p className="text-xs font-extrabold text-slate-900 truncate">{user.name}</p>
                                            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                                            {isSuperAdmin ? (
                                                <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 text-[9px] font-black bg-amber-100 text-amber-800 border border-amber-200 rounded-full">
                                                    👑 Super Admin
                                                </span>
                                            ) : isAdmin ? (
                                                <span className="inline-block mt-1.5 px-2 py-0.5 text-[9px] font-black bg-purple-100 text-purple-700 rounded-full">
                                                    Admin
                                                </span>
                                            ) : null}
                                        </div>

                                        <div className="space-y-0.5 text-xs font-semibold">
                                            <Link
                                                href="/dashboard"
                                                className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-slate-950 hover:bg-slate-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                                    <LayoutDashboard className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('dashboard')}</span>
                                            </Link>
                                            <Link
                                                href="/dashboard/campaigns"
                                                className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-slate-950 hover:bg-slate-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                                                    <Plus className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('myCampaigns')}</span>
                                            </Link>
                                            <Link
                                                href="/dashboard/photos"
                                                className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-slate-950 hover:bg-slate-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                                                    <Image className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('myPhotos')}</span>
                                            </Link>
                                            <Link
                                                href="/dashboard/saved"
                                                className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-slate-950 hover:bg-slate-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                                                    <Bookmark className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('savedCampaigns')}</span>
                                            </Link>

                                            {isAdmin && (
                                                <Link
                                                    href="/admin"
                                                    className="flex items-center gap-2.5 px-3 py-2 text-purple-700 font-bold bg-purple-50/70 hover:bg-purple-100 rounded-xl transition-colors"
                                                >
                                                    <div className="w-6 h-6 rounded-lg bg-purple-600 text-white flex items-center justify-center">
                                                        <ShieldCheck className="w-3.5 h-3.5" />
                                                    </div>
                                                    <span>{t('adminPanel')}</span>
                                                </Link>
                                            )}

                                            <Link
                                                href="/profile"
                                                className="flex items-center gap-2.5 px-3 py-2 text-slate-700 hover:text-slate-950 hover:bg-slate-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                                                    <Settings className="w-3.5 h-3.5" />
                                                </div>
                                                <span>{t('profileSettings')}</span>
                                            </Link>
                                        </div>

                                        <div className="border-t border-slate-100 pt-1 mt-1">
                                            <Link
                                                href="/logout"
                                                method="post"
                                                as="button"
                                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                                            >
                                                <div className="w-6 h-6 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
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
                                    className="px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:text-violet-600 rounded-full hover:bg-slate-100 transition-colors shrink-0"
                                >
                                    {t('login')}
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-4 py-1.5 text-xs font-bold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-full transition-all shrink-0"
                                >
                                    {t('register')}
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile App Bar Controls: Ultra-clean, modern, native app style */}
                    <div className="flex md:hidden items-center gap-1.5 shrink-0">
                        {/* 1. Quick Search Icon Button */}
                        <Link
                            href="/explore"
                            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200/80 active:scale-90 text-slate-600 flex items-center justify-center transition-all border border-slate-200/60 shadow-2xs"
                            title={language === 'bn' ? 'ক্যাম্পেইন খুঁজুন' : 'Search campaigns'}
                        >
                            <Search className="w-3.5 h-3.5" />
                        </Link>

                        {/* 2. Segmented 1-Click Language Switcher Pill */}
                        <div className="bg-slate-100 p-0.5 rounded-full flex items-center border border-slate-200/60 text-[10px] font-bold shadow-2xs">
                            <button
                                onClick={() => setLanguage('bn')}
                                className={`px-2 py-0.5 rounded-full transition-all ${
                                    language === 'bn' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500'
                                }`}
                            >
                                বাং
                            </button>
                            <button
                                onClick={() => setLanguage('en')}
                                className={`px-2 py-0.5 rounded-full transition-all ${
                                    language === 'en' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500'
                                }`}
                            >
                                EN
                            </button>
                        </div>

                        {/* 3. User Avatar or Minimalist Login Pill */}
                        {user ? (
                            <Link
                                href="/dashboard"
                                className="w-8 h-8 rounded-full bg-gradient-to-tr from-violet-600 to-indigo-600 text-white font-bold flex items-center justify-center text-xs overflow-hidden shadow-xs ring-2 ring-violet-200 active:scale-90 transition-transform"
                                title={user.name}
                            >
                                {user.avatar_url ? (
                                    <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    user.name.charAt(0).toUpperCase()
                                )}
                            </Link>
                        ) : (
                            <Link
                                href="/login"
                                className="px-2.5 py-1 text-[11px] font-bold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200/80 rounded-full active:scale-95 transition-all shadow-2xs"
                            >
                                {language === 'bn' ? 'লগইন' : 'Login'}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}
