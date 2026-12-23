import React, { useEffect, useMemo, useRef, useState } from 'react';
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
    ChevronDown,
    ShieldCheck,
    Newspaper,
    UserCog,
    PanelLeftClose,
    PanelLeftOpen,
    PlayCircle,
    Mail,
    MessageSquareText,
    Wallet,
    KeyRound,
    Package,
    CreditCard,
    Bell,
    UserCheck,
    Crown,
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
    const adminPerms: Record<string, boolean> = auth?.permissions?.admin || {};
    const canAdmin = (perm?: string): boolean => {
        if (isSuperAdmin || !perm) return true;
        return adminPerms[perm] !== false;
    };
    const isMaintenance = Boolean(platformSettings?.maintenance_mode);
    const siteName = platformSettings?.site_name || 'ATRBD';

    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);
    const [commandQuery, setCommandQuery] = useState('');
    const [pendingOpen, setPendingOpen] = useState(false);
    const [clearingCache, setClearingCache] = useState(false);
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);
    const pendingRef = useRef<HTMLDivElement>(null);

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
                setPendingOpen(false);
            }
        };
        const handleClickOutside = (e: MouseEvent) => {
            if (pendingRef.current && !pendingRef.current.contains(e.target as Node)) {
                setPendingOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Clean 5-group Accordion sidebar navigation (filtered by Super Admin permission controls)
    const navGroups: { id: string; heading: string; items: NavItem[] }[] = [
        {
            id: 'dashboard',
            heading: 'ড্যাশবোর্ড',
            items: [
                { href: '/admin', label: 'ওভারভিউ', icon: LayoutDashboard, exact: true },
                ...(canAdmin('view_analytics') ? [{ href: '/admin/analytics', label: 'ভিজিটর রিপোর্ট', icon: BarChart3 }] : []),
            ],
        },
        {
            id: 'store',
            heading: 'ডিজাইন ও স্টোর',
            items: [
                ...(canAdmin('manage_campaigns')
                    ? [
                        {
                            href: '/admin/campaigns',
                            label: 'ফ্রেম ও ক্যাম্পেইন',
                            icon: Layers,
                            badge: adminBadges?.pendingCampaigns || 0,
                            badgeColor: 'amber' as const,
                        },
                    ]
                    : []),
                ...(canAdmin('manage_hub_content')
                    ? [
                        {
                            href: '/admin/photocard-hub?tab=resources',
                            label: 'ডিজাইন রিসোর্স',
                            icon: Package,
                            badge: adminBadges?.pendingResources || 0,
                            badgeColor: 'amber' as const,
                        },
                    ]
                    : []),
                ...(canAdmin('manage_categories')
                    ? [
                        { href: '/admin/categories', label: 'ক্যাটাগরি', icon: Grid },
                        { href: '/admin/campaign-types', label: 'ক্যাম্পেইন টাইপ', icon: Wand2 },
                    ]
                    : []),
                ...(canAdmin('manage_ads') ? [{ href: '/admin/advertisements', label: 'বিজ্ঞাপন (Ads)', icon: Megaphone }] : []),
            ],
        },
        {
            id: 'hub',
            heading: 'প্যাকেজ ও হাব',
            items: [
                ...(canAdmin('manage_hub_content')
                    ? [
                        { href: '/admin/photocard-hub?tab=plans', label: 'প্ল্যান ও প্রাইসিং', icon: Crown },
                        { href: '/admin/photocard-hub?tab=templates', label: 'নিউজ ও অটো-পোস্ট', icon: Newspaper },
                        { href: '/admin/photocard-hub?tab=community', label: 'টিউটোরিয়াল ও কমিউনিটি', icon: PlayCircle },
                    ]
                    : []),
            ],
        },
        {
            id: 'money',
            heading: 'ইউজার ও টাকা',
            items: [
                ...(canAdmin('manage_users') ? [{ href: '/admin/users', label: 'ইউজার ও রোল', icon: Users }] : []),
                ...(isSuperAdmin
                    ? [
                        {
                            href: '/admin/finance',
                            label: 'ফিন্যান্স ও উইথড্র',
                            icon: Wallet,
                            badge: adminBadges?.pendingWithdrawals || 0,
                            badgeColor: 'amber' as const,
                        },
                    ]
                    : []),
                ...(canAdmin('manage_kyc_support')
                    ? [
                        {
                            href: '/admin/photocard-hub?tab=finance',
                            label: 'KYC ও সাপোর্ট',
                            icon: UserCheck,
                            badge: adminBadges?.pendingKyc || 0,
                            badgeColor: 'amber' as const,
                        },
                    ]
                    : []),
                ...(isSuperAdmin
                    ? [{ href: '/admin/photocard-hub?tab=gateway', label: 'bKash ও গেটওয়ে', icon: CreditCard }]
                    : []),
                ...(canAdmin('manage_reports')
                    ? [
                        {
                            href: '/admin/reports',
                            label: 'রিপোর্ট মডারেশন',
                            icon: ShieldAlert,
                            badge: adminBadges?.pendingReports || 0,
                            badgeColor: 'rose' as const,
                        },
                    ]
                    : []),
            ],
        },
        {
            id: 'system',
            heading: 'মেসেজ ও সিস্টেম',
            items: [
                ...(isSuperAdmin
                    ? [
                        { href: '/admin/emails', label: 'ইমেইল ও অটো-মেইল', icon: Mail },
                        { href: '/admin/sms', label: 'SMS সেন্টার', icon: MessageSquareText },
                        { href: '/admin/access-control', label: 'এক্সেস পারমিশন', icon: KeyRound },
                    ]
                    : []),
                ...(canAdmin('manage_settings') ? [{ href: '/admin/settings', label: 'সাইট সেটিংস', icon: Settings }] : []),
                { href: '/admin/profile', label: 'অ্যাডমিন প্রোফাইল', icon: UserCog },
            ],
        },
    ].filter((g) => g.items.length > 0);

    const isItemActive = (item: NavItem): boolean => {
        const cleanHref = item.href.split('#')[0];
        if (cleanHref.includes('?tab=')) {
            if (cleanHref === '/admin/photocard-hub?tab=finance') {
                return url === '/admin/photocard-hub' || url === '/admin/photocard-hub?tab=finance';
            }
            return url === cleanHref;
        }
        if (item.exact) {
            return url === cleanHref || url === `${cleanHref}/`;
        }
        return url === cleanHref || url.startsWith(`${cleanHref}/`) || url.startsWith(`${cleanHref}?`);
    };

    const activeGroupId = useMemo(() => {
        for (const g of navGroups) {
            if (g.items.some((item) => isItemActive(item))) {
                return g.id;
            }
        }
        return 'dashboard';
    }, [url]);

    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
        dashboard: true,
        [activeGroupId]: true,
    }));

    useEffect(() => {
        setOpenGroups((prev) => ({
            ...prev,
            dashboard: true,
            [activeGroupId]: true,
        }));
    }, [activeGroupId]);

    const toggleGroup = (id: string) => {
        setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const pendingQueues = useMemo(
        () =>
            [
                { label: 'পেন্ডিং KYC ভেরিফিকেশন', count: Number(adminBadges?.pendingKyc || 0), href: '/admin/photocard-hub?tab=finance', color: 'text-amber-700 bg-amber-50 border-amber-200' },
                { label: 'পেন্ডিং টাকা উত্তোলন', count: Number(adminBadges?.pendingWithdrawals || 0), href: '/admin/finance?tab=payouts', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { label: 'পেন্ডিং ডিজাইন রিসোর্স', count: Number(adminBadges?.pendingResources || 0), href: '/admin/photocard-hub?tab=resources', color: 'text-purple-700 bg-purple-50 border-purple-200' },
                { label: 'পেন্ডিং ফ্রেম / ক্যাম্পেইন', count: Number(adminBadges?.pendingCampaigns || 0), href: '/admin/campaigns?status=pending', color: 'text-sky-700 bg-sky-50 border-sky-200' },
                { label: 'পেন্ডিং রিপোর্ট', count: Number(adminBadges?.pendingReports || 0), href: '/admin/reports', color: 'text-rose-700 bg-rose-50 border-rose-200' },
            ],
        [adminBadges]
    );
    const totalPendingCount = Number(adminBadges?.totalPending || 0);

    const quickCommands = useMemo(
        () => [
            { label: 'ওভারভিউ / Admin Home', keywords: 'overview home dashboard summary', href: '/admin', icon: LayoutDashboard },
            { label: 'অ্যাডমিন প্রোফাইল ও সিকিউরিটি', keywords: 'admin profile password sessions team avatar', href: '/admin/profile', icon: UserCog },
            { label: 'ইউজার ও রোল ম্যানেজমেন্ট', keywords: 'users role verify suspend ban', href: '/admin/users', icon: Users },
            ...(isSuperAdmin
                ? [
                    { label: 'রোল ও এক্সেস পারমিশন কন্ট্রোল', keywords: 'access control permissions role admin creator matrix', href: '/admin/access-control', icon: KeyRound },
                    { label: 'ফিন্যান্স, আয়-ব্যয় ও ক্রিয়েটর লেভেল হিসাব', keywords: 'finance accounting ledger commission level payout withdraw revenue bkash balance sheet', href: '/admin/finance', icon: Wallet },
                    { label: 'ইমেইল নোটিশ সেন্টার ও SMTP', keywords: 'email mail notice smtp send bulk users', href: '/admin/emails', icon: Mail },
                    { label: 'SMS নোটিশ সেন্টার ও BulkSMSBD', keywords: 'sms bulksmsbd phone notice text otp balance', href: '/admin/sms', icon: MessageSquareText },
                ]
                : []),
            { label: 'ফ্রেম ও ক্যাম্পেইন ম্যানেজার', keywords: 'campaigns frames approve feature trending', href: '/admin/campaigns', icon: Layers },
            { label: 'নতুন ফ্রেম তৈরি করুন', keywords: 'create new campaign add frame', href: '/campaigns/create', icon: Plus },
            { label: 'পেমেন্ট (bKash), KYC ও হাব', keywords: 'bkash payment photocard hub kyc withdraw wallet plans templates', href: '/admin/photocard-hub', icon: Newspaper },
            { label: 'টিউটোরিয়াল ভিডিও ও গাইড কন্ট্রোল', keywords: 'tutorials video youtube guide polls routines', href: '/admin/photocard-hub?tab=community', icon: PlayCircle },
            { label: 'ক্যাটাগরি ম্যানেজার', keywords: 'categories group sort', href: '/admin/categories', icon: Grid },
            { label: 'ক্যাম্পেইন টাইপ', keywords: 'types layout builder', href: '/admin/campaign-types', icon: Wand2 },
            { label: 'বিজ্ঞাপন ম্যানেজার (Ads)', keywords: 'ads banners popup monetization', href: '/admin/advertisements', icon: Megaphone },
            { label: 'হিরো স্লাইডার সেটিংস', keywords: 'hero slider banner event', href: '/admin/settings?tab=hero', icon: Layout },
            { label: 'রিপোর্ট ও মডারেশন', keywords: 'reports abuse flag safety', href: '/admin/reports', icon: ShieldAlert },
            { label: 'ভিজিটর অ্যানালিটিক্স', keywords: 'analytics traffic visitors stats', href: '/admin/analytics', icon: BarChart3 },
            { label: 'AI স্টুডিও ও SMS OTP সেটিংস', keywords: 'ai gemini sms otp bulksms', href: '/admin/settings?tab=ai', icon: Sparkles },
            { label: 'ফিচার সুইচ ও মেইনটেন্যান্স', keywords: 'features maintenance watermark qr switches', href: '/admin/settings?tab=features', icon: Sliders },
            { label: 'SEO ও অ্যানালিটিক্স স্ক্রিপ্ট', keywords: 'seo meta google analytics verification', href: '/admin/settings?tab=seo', icon: Globe },
            { label: 'সব সাইট সেটিংস', keywords: 'settings branding logo color', href: '/admin/settings', icon: Settings },
        ],
        [isSuperAdmin]
    );

    const filteredCommands = useMemo(() => {
        const q = commandQuery.trim().toLowerCase();
        if (!q) return quickCommands;
        return quickCommands.filter(
            (item) => item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
        );
    }, [commandQuery, quickCommands]);

    const handleClearCache = () => {
        setClearingCache(true);
        router.post('/admin/clear-cache', {}, { preserveScroll: true, onFinish: () => setClearingCache(false) });
    };

    const handleLogout = () => router.post('/logout');
    const handleStopImpersonating = () => router.post('/stop-impersonating');

    const SidebarContent = ({ isCompact = false }: { isCompact?: boolean }) => (
        <div className="flex flex-col h-full bg-white border-r border-emerald-100/90 text-slate-700 select-none">
            {/* Brand Header */}
            <div className={`px-3.5 pt-3.5 pb-3 border-b border-emerald-100/80 shrink-0 ${isCompact ? 'px-2.5' : ''}`}>
                <div className={`flex items-center ${isCompact ? 'justify-center' : 'justify-between'} gap-2`}>
                    <Link href="/admin" className="flex items-center gap-2.5 min-w-0 group">
                        <div className="w-8 h-8 rounded-xl emerald-gradient text-white flex items-center justify-center shadow-md shadow-brand-600/20 shrink-0 group-hover:scale-105 transition-transform">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        {!isCompact && (
                            <div className="min-w-0">
                                <div className="text-sm font-black text-slate-900 tracking-tight truncate leading-tight">{siteName}</div>
                                <div className="text-[10px] font-extrabold text-brand-700 uppercase tracking-wide">
                                    {isSuperAdmin ? 'Super Admin' : 'Admin Panel'}
                                </div>
                            </div>
                        )}
                    </Link>

                    <button
                        type="button"
                        onClick={() => setMobileOpen(false)}
                        className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        aria-label="Close sidebar"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {!isCompact && (
                    <div className="mt-2.5 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-brand-50/80 border border-emerald-100">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                            <span className={`w-2 h-2 rounded-full ${isMaintenance ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                            <span className={isMaintenance ? 'text-amber-800' : 'text-brand-700'}>
                                {isMaintenance ? 'মেইনটেন্যান্স চালু' : 'সাইট লাইভ আছে'}
                            </span>
                        </div>
                        <a
                            href="/"
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] font-extrabold text-brand-700 hover:underline flex items-center gap-1"
                        >
                            <span>ভিজিট</span>
                            <ExternalLink className="w-3 h-3" />
                        </a>
                    </div>
                )}
            </div>

            {/* Clean 5-Group Accordion Navigation (never overflows or clips) */}
            <nav className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2 scrollbar-none">
                {navGroups.map((group, groupIdx) => {
                    const isOpen = isCompact || Boolean(openGroups[group.id]);
                    const groupPending = group.items.reduce((acc, it) => acc + (it.badge || 0), 0);
                    return (
                        <div
                            key={group.id}
                            className={`space-y-0.5 ${isCompact && groupIdx > 0 ? 'pt-2 border-t border-emerald-100/80' : ''}`}
                        >
                            {!isCompact && (
                                <button
                                    type="button"
                                    onClick={() => toggleGroup(group.id)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-brand-700 hover:bg-brand-50/60 transition-colors"
                                >
                                    <span>{group.heading}</span>
                                    <span className="flex items-center gap-1.5">
                                        {!isOpen && groupPending > 0 && (
                                            <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black">
                                                {groupPending}
                                            </span>
                                        )}
                                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-0' : '-rotate-90'}`} />
                                    </span>
                                </button>
                            )}
                            {isOpen &&
                                group.items.map((item) => {
                                    const Icon = item.icon;
                                    const active = isItemActive(item);
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={() => setMobileOpen(false)}
                                            title={isCompact ? item.label : undefined}
                                            className={`group flex items-center ${isCompact ? 'justify-center w-10 h-9 mx-auto' : 'justify-between px-2.5 py-1.5'} rounded-xl transition-all ${
                                                active
                                                    ? 'emerald-gradient text-white shadow-sm shadow-brand-600/20 font-extrabold'
                                                    : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50 font-semibold'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400 group-hover:text-brand-600'}`} />
                                                {!isCompact && <span className="text-xs truncate">{item.label}</span>}
                                            </div>
                                            {!isCompact && item.badge && item.badge > 0 ? (
                                                <span
                                                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                                        item.badgeColor === 'rose'
                                                            ? 'bg-rose-500 text-white'
                                                            : active
                                                            ? 'bg-amber-300 text-slate-950'
                                                            : 'bg-amber-100 text-amber-800'
                                                    }`}
                                                >
                                                    {item.badge}
                                                </span>
                                            ) : null}
                                        </Link>
                                    );
                                })}
                        </div>
                    );
                })}
            </nav>

            {/* Sidebar Footer: Clickable Admin Profile Card + Actions */}
            <div className="p-2.5 border-t border-emerald-100/80 space-y-1.5 bg-brand-50/40 shrink-0">
                <Link
                    href="/admin/profile"
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center ${isCompact ? 'justify-center p-1' : 'gap-2.5 px-2.5 py-1.5'} rounded-xl bg-white border border-emerald-100 hover:border-brand-400 transition-all shadow-2xs`}
                    title="অ্যাডমিন প্রোফাইল"
                >
                    <div className="w-7 h-7 rounded-full emerald-gradient text-white font-black text-xs flex items-center justify-center shrink-0 overflow-hidden">
                        {auth?.user?.avatar_url ? (
                            <img src={auth.user.avatar_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                            auth?.user?.name?.charAt(0)?.toUpperCase() || 'A'
                        )}
                    </div>
                    {!isCompact && (
                        <div className="min-w-0 flex-1">
                            <div className="text-xs font-extrabold text-slate-900 truncate leading-tight">{auth?.user?.name || 'Admin'}</div>
                            <div className="text-[10px] text-brand-700 font-semibold truncate">প্রোফাইল ও সিকিউরিটি →</div>
                        </div>
                    )}
                </Link>

                {!isCompact && (
                    <div className="grid grid-cols-2 gap-1.5">
                        <Link
                            href="/dashboard"
                            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-brand-300 text-[11px] font-bold text-slate-700 transition-colors"
                        >
                            <ExternalLink className="w-3 h-3 text-brand-600" />
                            <span>ইউজার প্যানেল</span>
                        </Link>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-[11px] font-bold text-rose-600 border border-rose-200/70 transition-colors"
                        >
                            <LogOut className="w-3 h-3" />
                            <span>লগআউট</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );

    const sidebarWidth = collapsed ? 'w-[76px]' : 'w-[252px]';
    const contentPadding = collapsed ? 'lg:pl-[76px]' : 'lg:pl-[252px]';

    return (
        <div className="min-h-screen bg-[#f4faf6] font-sans antialiased text-slate-900 flex">
            {/* Desktop Fixed Sidebar */}
            <aside className={`hidden lg:block ${sidebarWidth} shrink-0 fixed inset-y-0 left-0 z-40 transition-all duration-200`}>
                <SidebarContent isCompact={collapsed} />
            </aside>

            {/* Mobile Slide-Over Drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
                    <div className="relative w-[264px] max-w-[85vw] h-full z-10 shadow-2xl">
                        <SidebarContent />
                    </div>
                </div>
            )}

            {/* Main Content Area */}
            <div className={`flex-1 flex flex-col min-w-0 ${contentPadding} transition-all duration-200`}>
                {auth?.impersonating && (
                    <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>You are currently viewing as {auth?.user?.name} ({auth?.user?.email}).</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleStopImpersonating}
                            className="px-3 py-1 rounded-full bg-slate-950 text-white hover:bg-slate-800 text-[11px] font-extrabold"
                        >
                            Return to Super Admin
                        </button>
                    </div>
                )}

                {/* Clean Top Header Bar */}
                <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-emerald-100/90">
                    <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <button
                                type="button"
                                onClick={() => setMobileOpen(true)}
                                className="lg:hidden p-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700"
                                aria-label="Open menu"
                            >
                                <Menu className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setCollapsed((c) => !c)}
                                className="hidden lg:flex p-2 rounded-xl bg-brand-50/70 hover:bg-brand-100 text-brand-700 border border-emerald-100 transition-colors"
                                title={collapsed ? 'সাইডবার বড় করুন' : 'সাইডবার ছোট করুন'}
                            >
                                {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                            </button>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight truncate">{title}</h1>
                                    {isSuperAdmin && (
                                        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-brand-50 text-brand-700 border border-emerald-200">
                                            SUPER ADMIN
                                        </span>
                                    )}
                                </div>
                                {subtitle && <p className="text-[11px] text-slate-500 truncate hidden sm:block">{subtitle}</p>}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => {
                                    setCommandQuery('');
                                    setCommandOpen(true);
                                }}
                                className="hidden md:flex items-center gap-2 px-3 py-2 rounded-full bg-brand-50/70 hover:bg-brand-50 border border-emerald-200/70 text-xs text-slate-500 transition-all w-48 lg:w-56 justify-between"
                            >
                                <span className="flex items-center gap-1.5 truncate">
                                    <Search className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                    <span className="truncate">দ্রুত খুঁজুন...</span>
                                </span>
                                <kbd className="px-1.5 py-0.5 text-[10px] font-bold bg-white text-slate-400 rounded border border-emerald-100">⌘K</kbd>
                            </button>

                            {/* Top Bar Pending Alert Bell */}
                            <div ref={pendingRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => setPendingOpen((v) => !v)}
                                    className="relative p-2 rounded-full bg-white hover:bg-brand-50 text-slate-600 hover:text-brand-700 border border-emerald-200/80 transition-all"
                                    title="পেন্ডিং কাজের তালিকা"
                                >
                                    <Bell className="w-4 h-4" />
                                    {totalPendingCount > 0 && (
                                        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                                            {totalPendingCount > 99 ? '99+' : totalPendingCount}
                                        </span>
                                    )}
                                </button>

                                {pendingOpen && (
                                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden z-50">
                                        <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
                                            <span className="text-xs font-black text-slate-900">পেন্ডিং অ্যাকশন ({totalPendingCount})</span>
                                            <Link href="/admin" onClick={() => setPendingOpen(false)} className="text-[11px] font-bold text-brand-700 hover:underline">
                                                ওভারভিউ
                                            </Link>
                                        </div>
                                        <div className="p-2 space-y-1">
                                            {pendingQueues.map((q) => (
                                                <Link
                                                    key={q.label}
                                                    href={q.href}
                                                    onClick={() => setPendingOpen(false)}
                                                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-brand-50/70 transition-colors text-xs"
                                                >
                                                    <span className="font-bold text-slate-700">{q.label}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${q.count > 0 ? q.color : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                                        {q.count}
                                                    </span>
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={handleClearCache}
                                disabled={clearingCache}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-brand-50 hover:text-brand-700 border border-emerald-200/80 text-xs font-bold text-slate-700 transition-all disabled:opacity-60"
                                title="ক্যাশ ক্লিয়ার করুন"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin text-brand-600' : 'text-brand-600'}`} />
                                <span className="hidden xl:inline">ক্যাশ ক্লিয়ার</span>
                            </button>

                            <Link
                                href="/campaigns/create"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold shadow-sm shadow-brand-600/20 transition-all active:scale-95"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">নতুন ফ্রেম</span>
                            </Link>

                            {actions && <div className="flex items-center gap-2">{actions}</div>}
                        </div>
                    </div>
                </header>

                {/* Flash Messages */}
                {(showSuccess || showError) && (
                    <div className="max-w-[1680px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
                        {showSuccess && (
                            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold shadow-2xs">
                                <div className="flex items-center gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                                    <span>{flash.success}</span>
                                </div>
                                <button type="button" onClick={() => setDismissedFlash(flashKey)} className="p-1 rounded-lg hover:bg-emerald-100">
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                        {showError && (
                            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold shadow-2xs">
                                <div className="flex items-center gap-2.5">
                                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                                    <span>{flash.error}</span>
                                </div>
                                <button type="button" onClick={() => setDismissedFlash(flashKey)} className="p-1 rounded-lg hover:bg-rose-100">
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                    </div>
                )}

                <main className="flex-1 w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    {children}
                </main>
            </div>

            {/* Quick Command Palette (Cmd/Ctrl + K) */}
            {commandOpen && (
                <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
                    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setCommandOpen(false)} />
                    <div className="relative z-10 w-full max-w-lg bg-white rounded-[24px] shadow-2xl border border-emerald-100 overflow-hidden">
                        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-emerald-50">
                            <Search className="w-4 h-4 text-brand-600 shrink-0" />
                            <input
                                type="text"
                                autoFocus
                                value={commandQuery}
                                onChange={(e) => setCommandQuery(e.target.value)}
                                placeholder="যেকোনো পেজ বা সেটিংস খুঁজুন (যেমন: bkash, kyc, users, profile)..."
                                className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 border-0 focus:ring-0 p-0 bg-transparent"
                            />
                            <button type="button" onClick={() => setCommandOpen(false)} className="px-2 py-1 rounded-lg bg-slate-100 text-[10px] font-bold text-slate-500">
                                ESC
                            </button>
                        </div>
                        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-emerald-50/70">
                            {filteredCommands.length > 0 ? (
                                filteredCommands.map((cmd) => {
                                    const Icon = cmd.icon;
                                    return (
                                        <Link
                                            key={cmd.href}
                                            href={cmd.href}
                                            onClick={() => setCommandOpen(false)}
                                            className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-brand-50 text-slate-700 hover:text-brand-700 transition-colors group"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-8 h-8 rounded-xl bg-brand-50 group-hover:bg-brand-600 text-brand-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                                                    <Icon className="w-4 h-4" />
                                                </div>
                                                <span className="text-xs font-bold truncate">{cmd.label}</span>
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 shrink-0" />
                                        </Link>
                                    );
                                })
                            ) : (
                                <div className="py-10 text-center text-xs text-slate-400">কোনো ফলাফল পাওয়া যায়নি।</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
