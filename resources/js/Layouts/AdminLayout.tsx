import React, { useEffect, useMemo, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Users,
    Layers,
    Grid,
    ShieldAlert,
    Settings,
    BarChart3,
    Megaphone,
    Wand2,
    ExternalLink,
    Menu,
    X,
    Sparkles,
    Search,
    RefreshCw,
    LogOut,
    Plus,
    CheckCircle2,
    AlertTriangle,
    Globe,
    Sliders,
    Layout,
    ChevronRight,
    ShieldCheck,
    Newspaper,
} from 'lucide-react';

interface AdminLayoutProps {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
}

interface NavItem {
    href: string;
    label: string;
    labelBn: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
    badge?: number;
    badgeColor?: 'rose' | 'amber';
}

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
    const { url, props } = usePage();
    const pageProps = props as any;
    const auth = pageProps?.auth;
    const flash = pageProps?.flash;
    const platformSettings = pageProps?.platform_settings || {};
    const adminBadges = pageProps?.admin_badges || {};

    const isSuperAdmin = auth?.user?.role === 'super_admin';
    const isMaintenance = Boolean(platformSettings?.maintenance_mode);
    const siteName = platformSettings?.site_name || 'FrameFusion';

    const [mobileOpen, setMobileOpen] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);
    const [commandQuery, setCommandQuery] = useState('');
    const [clearingCache, setClearingCache] = useState(false);
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);

    const flashKey = `${flash?.success || ''}|${flash?.error || ''}`;
    const showSuccess = Boolean(flash?.success) && dismissedFlash !== flashKey;
    const showError = Boolean(flash?.error) && dismissedFlash !== flashKey;

    useEffect(() => {
        setDismissedFlash(null);
    }, [flashKey]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandOpen((prev) => !prev);
            } else if (e.key === 'Escape') {
                setCommandOpen(false);
                setMobileOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const navGroups: { heading: string; items: NavItem[] }[] = [
        {
            heading: 'Command Center',
            items: [
                {
                    href: '/admin',
                    label: 'Overview',
                    labelBn: 'ড্যাশবোর্ড হোম',
                    icon: LayoutDashboard,
                    exact: true,
                },
                {
                    href: '/admin/analytics',
                    label: 'Analytics',
                    labelBn: 'ভিজিটর অ্যানালিটিক্স',
                    icon: BarChart3,
                },
            ],
        },
        {
            heading: 'Content & Community',
            items: [
                {
                    href: '/admin/campaigns',
                    label: 'Campaigns',
                    labelBn: 'ক্যাম্পেইন ম্যানেজার',
                    icon: Layers,
                    badge: adminBadges?.pendingCampaigns || 0,
                    badgeColor: 'amber',
                },
                {
                    href: '/admin/users',
                    label: 'Users & Roles',
                    labelBn: 'ইউজার ও রোল',
                    icon: Users,
                },
                {
                    href: '/admin/categories',
                    label: 'Categories',
                    labelBn: 'ক্যাটাগরি',
                    icon: Grid,
                },
                {
                    href: '/admin/campaign-types',
                    label: 'Campaign Types',
                    labelBn: 'ক্যাম্পেইন টাইপ',
                    icon: Wand2,
                },
            ],
        },
        {
            heading: 'Growth & Moderation',
            items: [
                {
                    href: '/admin/photocard-hub',
                    label: 'PhotoCard & Finance Hub',
                    labelBn: 'হাব, KYC, পেমেন্ট ও প্ল্যান',
                    icon: Newspaper,
                    badge: adminBadges?.pendingHubTasks || 0,
                    badgeColor: 'amber',
                },
                {
                    href: '/admin/advertisements',
                    label: 'Advertisements',
                    labelBn: 'বিজ্ঞাপন (Ads)',
                    icon: Megaphone,
                },
                {
                    href: '/admin/settings?tab=hero',
                    label: 'Hero Slider',
                    labelBn: 'হিরো স্লাইডার',
                    icon: Layout,
                },
                {
                    href: '/admin/reports',
                    label: 'Reports',
                    labelBn: 'রিপোর্ট ও মডারেশন',
                    icon: ShieldAlert,
                    badge: adminBadges?.pendingReports || 0,
                    badgeColor: 'rose',
                },
            ],
        },
        {
            heading: 'Platform Controls',
            items: [
                {
                    href: '/admin/settings?tab=ai',
                    label: 'AI Studio & SMS',
                    labelBn: 'এআই ও SMS OTP',
                    icon: Sparkles,
                },
                {
                    href: '/admin/settings?tab=seo',
                    label: 'SEO & Scripts',
                    labelBn: 'এসইও ও ট্র্যাকিং',
                    icon: Globe,
                },
                {
                    href: '/admin/settings',
                    label: 'All Settings',
                    labelBn: 'সব সেটিংস',
                    icon: Settings,
                    exact: true,
                },
            ],
        },
    ];

    const quickCommands = useMemo(
        () => [
            { label: 'Overview / ড্যাশবোর্ড হোম', keywords: 'overview home dashboard summary', href: '/admin', icon: LayoutDashboard },
            { label: 'Manage Users / ইউজার ম্যানেজমেন্ট', keywords: 'users role verify suspend ban', href: '/admin/users', icon: Users },
            { label: 'Manage Campaigns / ক্যাম্পেইন', keywords: 'campaigns frames approve feature trending', href: '/admin/campaigns', icon: Layers },
            { label: 'Create New Campaign / নতুন ক্যাম্পেইন তৈরি', keywords: 'create new campaign add frame', href: '/campaigns/create', icon: Plus },
            { label: 'Categories / ক্যাটাগরি', keywords: 'categories group sort', href: '/admin/categories', icon: Grid },
            { label: 'Campaign Types / ক্যাম্পেইন টাইপ', keywords: 'types layout builder', href: '/admin/campaign-types', icon: Wand2 },
            { label: 'PhotoCard & Finance Hub / হাব, KYC ও পেমেন্ট', keywords: 'photocard hub kyc withdraw wallet plans templates polls tutorials routines sslcommerz', href: '/admin/photocard-hub', icon: Newspaper },
            { label: 'Advertisements / বিজ্ঞাপন ম্যানেজার', keywords: 'ads banners popup monetization', href: '/admin/advertisements', icon: Megaphone },
            { label: 'Hero Slider / হোমপেজ স্লাইডার', keywords: 'hero slider banner event', href: '/admin/settings?tab=hero', icon: Layout },
            { label: 'Reports & Moderation / রিপোর্ট', keywords: 'reports abuse flag safety', href: '/admin/reports', icon: ShieldAlert },
            { label: 'Visitor Analytics / ভিজিটর রিপোর্ট', keywords: 'analytics traffic visitors stats', href: '/admin/analytics', icon: BarChart3 },
            { label: 'AI Studio & SMS OTP Settings', keywords: 'ai gemini sms otp bulksms', href: '/admin/settings?tab=ai', icon: Sparkles },
            { label: 'Platform Feature Switches / সুইচ কন্ট্রোল', keywords: 'features maintenance watermark qr switches', href: '/admin/settings?tab=features', icon: Sliders },
            { label: 'SEO & Analytics Scripts / এসইও', keywords: 'seo meta google analytics verification', href: '/admin/settings?tab=seo', icon: Globe },
            { label: 'All Platform Settings / সব সেটিংস', keywords: 'settings branding logo color', href: '/admin/settings', icon: Settings },
        ],
        []
    );

    const filteredCommands = useMemo(() => {
        const q = commandQuery.trim().toLowerCase();
        if (!q) {
            return quickCommands;
        }
        return quickCommands.filter(
            (item) => item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
        );
    }, [commandQuery, quickCommands]);

    const isItemActive = (item: NavItem): boolean => {
        if (item.href.includes('?tab=')) {
            return url === item.href;
        }
        if (item.exact) {
            return url === item.href || url === `${item.href}/`;
        }
        return url === item.href || url.startsWith(`${item.href}/`);
    };

    const handleClearCache = () => {
        setClearingCache(true);
        router.post(
            '/admin/clear-cache',
            {},
            {
                preserveScroll: true,
                onFinish: () => setClearingCache(false),
            }
        );
    };

    const handleLogout = () => {
        router.post('/logout');
    };

    const handleStopImpersonating = () => {
        router.post('/stop-impersonating');
    };

    const SidebarContent = () => (
        <div className="flex flex-col h-full bg-[#0F1221] text-slate-200 select-none">
            {/* Brand Header */}
            <div className="px-5 pt-5 pb-4 border-b border-white/[0.07]">
                <div className="flex items-center justify-between gap-2">
                    <Link href="/admin" className="flex items-center gap-3 min-w-0 group">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 via-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-brand-500/30 shrink-0 group-hover:scale-105 transition-transform">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <div className="text-sm font-black text-white tracking-tight truncate">
                                {siteName}
                            </div>
                            <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 tracking-wide uppercase">
                                <ShieldCheck className="w-3 h-3" />
                                <span>{isSuperAdmin ? 'Super Admin' : 'Admin Console'}</span>
                            </div>
                        </div>
                    </Link>
                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                        aria-label="Close sidebar"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Live System Status Pill */}
                <div className="mt-3.5 flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                        <span
                            className={`w-2 h-2 rounded-full ${
                                isMaintenance
                                    ? 'bg-amber-400 animate-pulse'
                                    : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                            }`}
                        />
                        <span className={isMaintenance ? 'text-amber-300' : 'text-emerald-300'}>
                            {isMaintenance ? 'Maintenance Mode' : 'System Online'}
                        </span>
                    </div>
                    <a
                        href="/"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
                        title="Open Public Site"
                    >
                        <span>Live</span>
                        <ExternalLink className="w-3 h-3" />
                    </a>
                </div>
            </div>

            {/* Navigation Groups */}
            <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
                {navGroups.map((group) => (
                    <div key={group.heading} className="space-y-1">
                        <div className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                            {group.heading}
                        </div>
                        {group.items.map((item) => {
                            const Icon = item.icon;
                            const active = isItemActive(item);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileOpen(false)}
                                    className={`group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl transition-all ${
                                        active
                                            ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-600/25'
                                            : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                                    }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <Icon
                                            className={`w-4 h-4 shrink-0 transition-colors ${
                                                active ? 'text-amber-300' : 'text-slate-400 group-hover:text-indigo-300'
                                            }`}
                                        />
                                        <div className="min-w-0 leading-tight">
                                            <div className={`text-xs truncate ${active ? 'font-bold text-white' : 'font-semibold'}`}>
                                                {item.label}
                                            </div>
                                            <div
                                                className={`text-[10px] truncate mt-0.5 ${
                                                    active ? 'text-indigo-100/80' : 'text-slate-500 group-hover:text-slate-400'
                                                }`}
                                            >
                                                {item.labelBn}
                                            </div>
                                        </div>
                                    </div>
                                    {item.badge && item.badge > 0 ? (
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                                item.badgeColor === 'rose'
                                                    ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/40'
                                                    : 'bg-amber-400 text-slate-950'
                                            }`}
                                        >
                                            {item.badge}
                                        </span>
                                    ) : active ? (
                                        <ChevronRight className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                    ) : null}
                                </Link>
                            );
                        })}
                    </div>
                ))}
            </nav>

            {/* Sidebar Footer: Account & Quick Links */}
            <div className="p-3.5 border-t border-white/[0.07] space-y-2.5 bg-black/20">
                <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.04]">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">
                        {auth?.user?.name?.charAt(0)?.toUpperCase() || 'A'}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{auth?.user?.name || 'Admin'}</div>
                        <div className="text-[10px] text-slate-400 truncate">{auth?.user?.email}</div>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                    <Link
                        href="/dashboard"
                        className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-bold text-slate-200 transition-colors"
                    >
                        <ExternalLink className="w-3.5 h-3.5 text-indigo-300" />
                        <span>User Panel</span>
                    </Link>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-bold text-rose-300 transition-colors"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Logout</span>
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#F4F6FB] font-sans antialiased text-slate-900 flex">
            {/* Desktop Fixed Sidebar */}
            <aside className="hidden lg:block w-[272px] shrink-0 fixed inset-y-0 left-0 z-40 shadow-2xl shadow-slate-900/10">
                <SidebarContent />
            </aside>

            {/* Mobile Slide-Over Drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
                        onClick={() => setMobileOpen(false)}
                    />
                    <div className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-2xl">
                        <SidebarContent />
                    </div>
                </div>
            )}

            {/* Main Content Shell */}
            <div className="flex-1 flex flex-col min-w-0 lg:pl-[272px]">
                {/* Impersonation Alert Banner */}
                {auth?.impersonating && (
                    <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>You are currently viewing as {auth?.user?.name} ({auth?.user?.email}).</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleStopImpersonating}
                            className="px-3 py-1 rounded-lg bg-slate-950 text-white hover:bg-slate-800 text-[11px] font-extrabold transition-colors"
                        >
                            Return to Super Admin
                        </button>
                    </div>
                )}

                {/* Sticky Top Command Bar */}
                <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
                    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <button
                                type="button"
                                onClick={() => setMobileOpen(true)}
                                className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                aria-label="Open admin navigation"
                            >
                                <Menu className="w-5 h-5" />
                            </button>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight truncate">
                                        {title}
                                    </h1>
                                    {isSuperAdmin && (
                                        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200/80">
                                            SUPER
                                        </span>
                                    )}
                                </div>
                                {subtitle && (
                                    <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Right Quick Controls */}
                        <div className="flex items-center gap-2 shrink-0">
                            {/* Quick Command Search Trigger */}
                            <button
                                type="button"
                                onClick={() => {
                                    setCommandQuery('');
                                    setCommandOpen(true);
                                }}
                                className="hidden md:flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-100/90 hover:bg-slate-200/70 border border-slate-200/80 text-xs text-slate-500 transition-all w-52 lg:w-64 justify-between"
                            >
                                <span className="flex items-center gap-2 truncate">
                                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="truncate">দ্রুত খুঁজুন... (Search)</span>
                                </span>
                                <kbd className="px-1.5 py-0.5 text-[10px] font-bold bg-white text-slate-500 rounded border border-slate-200">
                                    ⌘K
                                </kbd>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setCommandQuery('');
                                    setCommandOpen(true);
                                }}
                                className="md:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                                title="Quick Jump"
                            >
                                <Search className="w-4 h-4" />
                            </button>

                            {/* 1-Click Cache Clear */}
                            <button
                                type="button"
                                onClick={handleClearCache}
                                disabled={clearingCache}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200/80 text-xs font-bold text-slate-700 transition-all disabled:opacity-60"
                                title="Clear All System & View Cache"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin text-indigo-600' : ''}`} />
                                <span className="hidden xl:inline">ক্যাশ ক্লিয়ার</span>
                            </button>

                            {/* Quick New Campaign */}
                            <Link
                                href="/campaigns/create"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white text-xs font-extrabold shadow-sm shadow-brand-600/25 transition-all active:scale-95"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">নতুন ক্যাম্পেইন</span>
                            </Link>

                            {actions && <div className="flex items-center gap-2">{actions}</div>}
                        </div>
                    </div>
                </header>

                {/* Flash Notification Bar */}
                {(showSuccess || showError) && (
                    <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
                        {showSuccess && (
                            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-sm">
                                <div className="flex items-center gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    <span>{flash.success}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDismissedFlash(flashKey)}
                                    className="p-1 rounded-lg hover:bg-emerald-100 text-emerald-700"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                        {showError && (
                            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold shadow-sm">
                                <div className="flex items-center gap-2.5">
                                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                                    <span>{flash.error}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDismissedFlash(flashKey)}
                                    className="p-1 rounded-lg hover:bg-rose-100 text-rose-700"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Main Page Content */}
                <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    {children}
                </main>
            </div>

            {/* Quick Command Palette Modal (Cmd/Ctrl + K) */}
            {commandOpen && (
                <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
                    <div
                        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
                        onClick={() => setCommandOpen(false)}
                    />
                    <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
                            <Search className="w-4 h-4 text-brand-600 shrink-0" />
                            <input
                                type="text"
                                autoFocus
                                value={commandQuery}
                                onChange={(e) => setCommandQuery(e.target.value)}
                                placeholder="যেকোনো কন্ট্রোল খুঁজুন (যেমন: users, sms, ads, hero, seo)..."
                                className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 border-0 focus:ring-0 p-0 bg-transparent"
                            />
                            <button
                                type="button"
                                onClick={() => setCommandOpen(false)}
                                className="px-2 py-1 rounded-lg bg-slate-100 text-[10px] font-bold text-slate-500 hover:bg-slate-200"
                            >
                                ESC
                            </button>
                        </div>
                        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-slate-50">
                            {filteredCommands.length > 0 ? (
                                filteredCommands.map((cmd) => {
                                    const Icon = cmd.icon;
                                    return (
                                        <Link
                                            key={cmd.href}
                                            href={cmd.href}
                                            onClick={() => setCommandOpen(false)}
                                            className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-brand-50/70 text-slate-700 hover:text-brand-700 transition-colors group"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-8 h-8 rounded-xl bg-slate-100 group-hover:bg-brand-100 text-slate-600 group-hover:text-brand-600 flex items-center justify-center shrink-0 transition-colors">
                                                    <Icon className="w-4 h-4" />
                                                </div>
                                                <span className="text-xs font-bold truncate">{cmd.label}</span>
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-brand-500 shrink-0" />
                                        </Link>
                                    );
                                })
                            ) : (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    কোনো কন্ট্রোল পাওয়া যায়নি।
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
