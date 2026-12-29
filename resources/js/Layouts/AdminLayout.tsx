import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import PwaInstallBanner from '@/Components/PwaInstallBanner';
import { ThemeToggleButton } from '@/Components/ThemeToggleButton';
import { disableGoogleAutoSelectOnLogout } from '@/lib/navigation';

const AdminCopilotDrawer = lazy(() => import('@/Components/AdminCopilotDrawer'));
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
    ChevronLeft,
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
    Palette,
    Type,
    Share2,
    RotateCcw,
    Save,
    Tag,
    LifeBuoy,
    Camera,
    Bot,
    Mic,
    Terminal,
} from 'lucide-react';

const FONT_OPTIONS = [
    { id: 'Bornomala', label: 'বর্ণমালা (প্রিমিয়াম ★)' },
    { id: 'Hind Siliguri', label: 'হিন্দ শিলিগুড়ি (মডার্ন)' },
    { id: 'Anek Bangla', label: 'অনেক বাংলা (স্মার্ট প্রো)' },
    { id: 'Noto Sans Bengali', label: 'নোটো স্যান্স (অফিসিয়াল)' },
    { id: 'Baloo Da 2', label: 'বালু দা ২ (স্টাইলিশ)' },
    { id: 'Mina', label: 'মিনা (ক্ল্যাসিক)' },
    { id: 'Noto Serif Bengali', label: 'নোটো সেরিফ (পত্রিকা)' },
    { id: 'Tiro Bangla', label: 'তিরো বাংলা (সাহিত্য)' },
];

const THEME_PRESETS = [
    { name: 'এমারেল্ড', primary: '#0a6b0a', secondary: '#047857' },
    { name: 'রয়্যাল ব্লু', primary: '#1d4ed8', secondary: '#0284c7' },
    { name: 'প্রো পার্পল', primary: '#6d28d9', secondary: '#7c3aed' },
    { name: 'টিল ওশান', primary: '#0f766e', secondary: '#0d9488' },
    { name: 'বিকাশ রোজ', primary: '#be123c', secondary: '#e11d48' },
    { name: 'অ্যাম্বার গোল্ড', primary: '#b45309', secondary: '#d97706' },
];

const TEXT_COLOR_PRESETS = [
    { name: 'গাঢ় স্লেট', color: '#0f172a' },
    { name: 'খাঁটি কালো', color: '#000000' },
    { name: 'ডার্ক গ্রে', color: '#1e293b' },
    { name: 'গাঢ় সবুজ', color: '#064e3b' },
    { name: 'নেভি ব্লু', color: '#172554' },
];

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
    matchPaths?: string[];
    subTabs?: { href: string; label: string; badge?: number }[];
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
    const siteLogo = platformSettings?.site_logo || '';

    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('atrbd_admin_sidebar_collapsed') === '1';
    });
    const [commandOpen, setCommandOpen] = useState(false);
    const [commandQuery, setCommandQuery] = useState('');
    const [pendingOpen, setPendingOpen] = useState(false);
    const [themeOpen, setThemeOpen] = useState(false);
    const [hoveredFlyout, setHoveredFlyout] = useState<{ item: NavItem; top: number } | null>(null);
    const flyoutTimerRef = useRef<number | null>(null);
    const [savingTheme, setSavingTheme] = useState(false);
    const [clearingCache, setClearingCache] = useState(false);
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);
    const pendingRef = useRef<HTMLDivElement>(null);
    const themeRef = useRef<HTMLDivElement>(null);

    const [fontFamily, setFontFamily] = useState<string>(
        () => platformSettings?.ui_font_family || 'Bornomala'
    );
    const [fontScale, setFontScale] = useState<number>(
        () => Number(platformSettings?.ui_font_scale || 100)
    );
    const [primaryColor, setPrimaryColor] = useState<string>(
        () => platformSettings?.primary_color || '#0a6b0a'
    );
    const [secondaryColor, setSecondaryColor] = useState<string>(
        () => platformSettings?.secondary_color || '#047857'
    );
    const [textColor, setTextColor] = useState<string>(
        () => platformSettings?.ui_text_color || '#0f172a'
    );

    const toggleSidebarCollapse = () => {
        setCollapsed((prev) => {
            const next = !prev;
            if (typeof window !== 'undefined') {
                localStorage.setItem('atrbd_admin_sidebar_collapsed', next ? '1' : '0');
            }
            return next;
        });
    };

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const root = document.documentElement;
        root.style.setProperty('--ui-font-family', `'${fontFamily}', 'Bornomala', 'Hind Siliguri', 'Inter', system-ui, sans-serif`);
        root.style.setProperty('--ui-font-scale', String(fontScale));
        root.style.setProperty('--brand-primary', primaryColor);
        root.style.setProperty('--brand-secondary', secondaryColor);
        root.style.setProperty('--ui-text-color', textColor);
    }, [fontFamily, fontScale, primaryColor, secondaryColor, textColor]);

    const handleResetTheme = () => {
        setFontFamily('Bornomala');
        setFontScale(100);
        setPrimaryColor('#0a6b0a');
        setSecondaryColor('#047857');
        setTextColor('#0f172a');
    };

    const handleSaveGlobalTheme = () => {
        setSavingTheme(true);
        router.post(
            '/admin/appearance',
            {
                ui_font_family: fontFamily,
                ui_font_scale: fontScale,
                primary_color: primaryColor,
                secondary_color: secondaryColor,
                ui_text_color: textColor,
            },
            {
                preserveScroll: true,
                onFinish: () => {
                    setSavingTheme(false);
                    setThemeOpen(false);
                },
            }
        );
    };

    const flashKey = `${flash?.success || ''}|${flash?.error || ''}`;
    const showSuccess = Boolean(flash?.success) && dismissedFlash !== flashKey;
    const showError = Boolean(flash?.error) && dismissedFlash !== flashKey;

    useEffect(() => {
        setDismissedFlash(null);
    }, [flashKey]);

    useEffect(() => {
        if (typeof document === 'undefined') return;
        document.body.style.overflow = mobileOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileOpen]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandOpen((prev) => !prev);
            } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
                e.preventDefault();
                toggleSidebarCollapse();
            } else if (e.key === 'Escape') {
                setCommandOpen(false);
                setMobileOpen(false);
                setPendingOpen(false);
                setThemeOpen(false);
                setHoveredFlyout(null);
            }
        };
        const handleClickOutside = (e: MouseEvent) => {
            if (pendingRef.current && !pendingRef.current.contains(e.target as Node)) {
                setPendingOpen(false);
            }
            if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
                setThemeOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Ultra-Minimal 12-Link Sidebar (5 Compact Groups) + Automatic Contextual Sub-Tab Strip ("১ কাজ = ১ জায়গা")
    const navGroups: { id: string; heading: string; items: NavItem[] }[] = [
        {
            id: 'dashboard',
            heading: 'মূল প্যানেল',
            items: [
                { href: '/admin', label: 'ওভারভিউ', icon: LayoutDashboard, exact: true },
                ...(canAdmin('view_analytics') ? [{ href: '/admin/analytics', label: 'ভিজিটর রিপোর্ট', icon: BarChart3 }] : []),
            ],
        },
        {
            id: 'store',
            heading: 'কনটেন্ট ও হাব',
            items: [
                ...(canAdmin('manage_campaigns') || canAdmin('manage_categories') || canAdmin('manage_ads')
                    ? [
                        {
                            href: '/admin/campaigns',
                            label: 'ফ্রেম ও কনটেন্ট',
                            icon: Layers,
                            badge: Number(adminBadges?.pendingCampaigns || 0) + Number(adminBadges?.pendingSupporters || 0),
                            badgeColor: 'amber' as const,
                            matchPaths: ['/admin/campaigns', '/admin/community-feed', '/admin/categories', '/admin/campaign-types', '/admin/advertisements'],
                            subTabs: [
                                ...(canAdmin('manage_campaigns') ? [{ href: '/admin/campaigns', label: 'ফ্রেম', badge: adminBadges?.pendingCampaigns || 0 }] : []),
                                ...(canAdmin('manage_campaigns') ? [{ href: '/admin/community-feed', label: 'কমিউনিটি', badge: adminBadges?.pendingSupporters || 0 }] : []),
                                ...(canAdmin('manage_categories') ? [{ href: '/admin/categories', label: 'ক্যাটাগরি' }, { href: '/admin/campaign-types', label: 'টাইপ' }] : []),
                                ...(canAdmin('manage_ads') ? [{ href: '/admin/advertisements', label: 'বিজ্ঞাপন' }] : []),
                            ],
                        },
                    ]
                    : []),
                ...(canAdmin('manage_hub_content')
                    ? [
                        {
                            href: '/admin/photocard-hub?tab=templates',
                            label: 'নিউজ ও রিসোর্স',
                            icon: Newspaper,
                            badge: adminBadges?.pendingResources || 0,
                            badgeColor: 'amber' as const,
                            matchPaths: ['/admin/photocard-hub?tab=templates', '/admin/photocard-hub?tab=resources', '/admin/photocard-hub?tab=community', '/admin/news-monitor', '/admin/bulk-studio'],
                            subTabs: [
                                { href: '/admin/photocard-hub?tab=templates', label: 'নিউজ ও প্রো কার্ড' },
                                { href: '/admin/news-monitor', label: 'লাইভ মনিটর' },
                                { href: '/admin/bulk-studio', label: 'বাল্ক স্টুডিও' },
                                { href: '/admin/photocard-hub?tab=resources', label: 'রিসোর্স', badge: adminBadges?.pendingResources || 0 },
                                { href: '/admin/photocard-hub?tab=community', label: 'টিউটোরিয়াল ও পোল' },
                            ],
                        },
                    ]
                    : []),
            ],
        },
        {
            id: 'automation',
            heading: 'AI ও অটোমেশন',
            items: [
                ...(canAdmin('manage_settings')
                    ? [
                        {
                            href: '/admin/ai',
                            label: 'AI ও ভয়েস',
                            icon: Sparkles,
                            matchPaths: ['/admin/ai', '/admin/ai-voice', '/admin/copilot'],
                            subTabs: [
                                { href: '/admin/ai', label: 'AI স্টুডিও' },
                                { href: '/admin/ai-voice', label: 'বাংলা ভয়েস' },
                                ...(isSuperAdmin ? [{ href: '/admin/copilot', label: 'AI কোপাইলট' }] : []),
                            ],
                        },
                        {
                            href: '/admin/social-automation',
                            label: 'অটোমেশন ও বট',
                            icon: Share2,
                            matchPaths: ['/admin/social-automation', '/admin/bots', '/admin/site-checker'],
                            subTabs: [
                                { href: '/admin/social-automation', label: 'সোশ্যাল ও ক্রন' },
                                { href: '/admin/bots', label: 'Telegram ও WhatsApp বট' },
                                { href: '/admin/site-checker', label: 'সাইট চেকার' },
                            ],
                        },
                    ]
                    : []),
            ],
        },
        {
            id: 'money',
            heading: 'ব্যবসা ও ইউজার',
            items: [
                ...(canAdmin('manage_users') || canAdmin('manage_kyc_support') || isSuperAdmin
                    ? [
                        {
                            href: '/admin/users',
                            label: 'ইউজার ও এক্সেস',
                            icon: Users,
                            badge: Number(adminBadges?.pendingKyc || 0) + (isSuperAdmin ? Number(adminBadges?.pendingCreatorApps || 0) : 0),
                            badgeColor: 'amber' as const,
                            matchPaths: ['/admin/users', '/admin/photocard-hub?tab=finance', '/admin/access-control', '/admin/notifications'],
                            subTabs: [
                                ...(canAdmin('manage_users') ? [{ href: '/admin/users', label: 'সব ইউজার' }] : []),
                                ...(canAdmin('manage_users') ? [{ href: '/admin/notifications', label: 'ইন-অ্যাপ নোটিশ' }] : []),
                                ...(canAdmin('manage_kyc_support') ? [{ href: '/admin/photocard-hub?tab=finance', label: 'KYC', badge: adminBadges?.pendingKyc || 0 }] : []),
                                ...(isSuperAdmin ? [{ href: '/admin/access-control', label: 'এক্সেস রোল', badge: adminBadges?.pendingCreatorApps || 0 }] : []),
                            ],
                        },
                    ]
                    : []),
                ...(isSuperAdmin || canAdmin('manage_hub_content') || canAdmin('manage_settings')
                    ? [
                        {
                            href: isSuperAdmin ? '/admin/finance' : '/admin/photocard-hub?tab=plans',
                            label: 'ফিন্যান্স ও প্ল্যান',
                            icon: Wallet,
                            badge: isSuperAdmin ? Number(adminBadges?.pendingWithdrawals || 0) : 0,
                            badgeColor: 'amber' as const,
                            matchPaths: ['/admin/finance', '/admin/photocard-hub?tab=gateway', '/admin/photocard-hub?tab=plans', '/admin/growth'],
                            subTabs: [
                                ...(isSuperAdmin ? [{ href: '/admin/finance', label: 'আয়-ব্যয় ও উইথড্র', badge: adminBadges?.pendingWithdrawals || 0 }] : []),
                                ...(isSuperAdmin ? [{ href: '/admin/photocard-hub?tab=gateway', label: 'bKash গেটওয়ে' }] : []),
                                ...(canAdmin('manage_hub_content') ? [{ href: '/admin/photocard-hub?tab=plans', label: 'প্ল্যান ও প্যাক' }] : []),
                                ...(canAdmin('manage_settings') ? [{ href: '/admin/growth', label: 'গ্রোথ, কুপন ও PWA' }] : []),
                            ],
                        },
                    ]
                    : []),
                ...(canAdmin('manage_kyc_support') || canAdmin('manage_reports') || isSuperAdmin
                    ? [
                        {
                            href: '/admin/support',
                            label: 'সাপোর্ট ও মেসেজ',
                            icon: LifeBuoy,
                            badge: Number(adminBadges?.openTickets || 0) + Number(adminBadges?.pendingReports || 0),
                            badgeColor: 'rose' as const,
                            matchPaths: ['/admin/support', '/admin/emails', '/admin/sms', '/admin/reports'],
                            subTabs: [
                                ...(canAdmin('manage_kyc_support') ? [{ href: '/admin/support', label: 'টিকিট', badge: adminBadges?.openTickets || 0 }] : []),
                                ...(isSuperAdmin ? [{ href: '/admin/emails', label: 'ইমেইল' }, { href: '/admin/sms', label: 'SMS ও OTP' }] : []),
                                ...(canAdmin('manage_reports') ? [{ href: '/admin/reports', label: 'রিপোর্ট', badge: adminBadges?.pendingReports || 0 }] : []),
                            ],
                        },
                    ]
                    : []),
            ],
        },
        {
            id: 'system',
            heading: 'সিস্টেম',
            items: [
                ...(canAdmin('manage_settings') ? [{ href: '/admin/settings', label: 'সাইট সেটিংস', icon: Settings }] : []),
                ...(isSuperAdmin ? [{ href: '/admin/system-logs', label: 'সিস্টেম ও লগ', icon: Terminal }] : []),
                { href: '/admin/profile', label: 'প্রোফাইল', icon: UserCog },
            ],
        },
    ].filter((g) => g.items.length > 0);

    const matchesHref = (targetHref: string, exact = false): boolean => {
        const cleanHref = targetHref.split('#')[0];
        if (cleanHref.includes('?')) {
            const [targetPath, targetQuery] = cleanHref.split('?');
            const [curPath, curQuery = ''] = url.split('?');
            if (curPath !== targetPath) return false;
            const targetParams = new URLSearchParams(targetQuery);
            const curParams = new URLSearchParams(curQuery);
            if (targetParams.get('tab') === 'finance' && !curParams.has('tab')) {
                return true;
            }
            for (const [key, val] of targetParams.entries()) {
                if (curParams.get(key) !== val) return false;
            }
            return true;
        }
        const curPath = url.split('?')[0];
        if (exact) {
            return curPath === cleanHref || curPath === `${cleanHref}/`;
        }
        return curPath === cleanHref || curPath.startsWith(`${cleanHref}/`);
    };

    const isItemActive = (item: NavItem): boolean => {
        if (item.matchPaths && item.matchPaths.length > 0) {
            return item.matchPaths.some((p) => matchesHref(p, false));
        }
        return matchesHref(item.href, Boolean(item.exact));
    };

    const activeNavItem = useMemo(() => {
        for (const g of navGroups) {
            for (const item of g.items) {
                if (isItemActive(item)) {
                    return item;
                }
            }
        }
        return null;
    }, [url]);

    const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>(() => ({
        ...(activeNavItem?.href ? { [activeNavItem.href]: true } : {}),
    }));

    useEffect(() => {
        if (activeNavItem?.href && activeNavItem.subTabs && activeNavItem.subTabs.length > 0) {
            setOpenSubMenus((prev) => ({ ...prev, [activeNavItem.href]: true }));
        }
    }, [activeNavItem?.href]);

    const toggleSubMenu = (href: string) => {
        setOpenSubMenus((prev) => ({ ...prev, [href]: !prev[href] }));
    };

    const scheduleCloseFlyout = () => {
        if (flyoutTimerRef.current) window.clearTimeout(flyoutTimerRef.current);
        flyoutTimerRef.current = window.setTimeout(() => setHoveredFlyout(null), 160);
    };

    const cancelCloseFlyout = () => {
        if (flyoutTimerRef.current) {
            window.clearTimeout(flyoutTimerRef.current);
            flyoutTimerRef.current = null;
        }
    };

    const pendingQueues = useMemo(
        () =>
            [
                ...(canAdmin('manage_kyc_support') ? [{ label: 'পেন্ডিং KYC ভেরিফিকেশন', count: Number(adminBadges?.pendingKyc || 0), href: '/admin/photocard-hub?tab=finance', color: 'text-amber-700 bg-amber-50 border-amber-200' }] : []),
                ...(isSuperAdmin ? [{ label: 'পেন্ডিং ক্রিয়েটর আবেদন', count: Number(adminBadges?.pendingCreatorApps || 0), href: '/admin/access-control', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' }] : []),
                ...(isSuperAdmin ? [{ label: 'পেন্ডিং টাকা উত্তোলন', count: Number(adminBadges?.pendingWithdrawals || 0), href: '/admin/finance?tab=payouts', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' }] : []),
                ...(canAdmin('manage_hub_content') ? [{ label: 'পেন্ডিং ডিজাইন রিসোর্স', count: Number(adminBadges?.pendingResources || 0), href: '/admin/photocard-hub?tab=resources', color: 'text-purple-700 bg-purple-50 border-purple-200' }] : []),
                ...(canAdmin('manage_campaigns') ? [{ label: 'পেন্ডিং কমিউনিটি ছবি', count: Number(adminBadges?.pendingSupporters || 0), href: '/admin/community-feed?status=pending', color: 'text-teal-700 bg-teal-50 border-teal-200' }] : []),
                ...(canAdmin('manage_campaigns') ? [{ label: 'পেন্ডিং ফ্রেম / ক্যাম্পেইন', count: Number(adminBadges?.pendingCampaigns || 0), href: '/admin/campaigns?status=pending', color: 'text-sky-700 bg-sky-50 border-sky-200' }] : []),
                ...(canAdmin('manage_kyc_support') ? [{ label: 'খোলা সাপোর্ট টিকিট', count: Number(adminBadges?.openTickets || 0), href: '/admin/support', color: 'text-rose-700 bg-rose-50 border-rose-200' }] : []),
                ...(canAdmin('manage_reports') ? [{ label: 'পেন্ডিং রিপোর্ট', count: Number(adminBadges?.pendingReports || 0), href: '/admin/reports', color: 'text-rose-700 bg-rose-50 border-rose-200' }] : []),
            ],
        [adminBadges, isSuperAdmin]
    );
    const totalPendingCount = pendingQueues.reduce((sum, q) => sum + q.count, 0);

    const quickCommands = useMemo(
        () => [
            { label: 'ওভারভিউ / Admin Home', keywords: 'overview home dashboard summary', href: '/admin', icon: LayoutDashboard },
            { label: 'অ্যাডমিন প্রোফাইল ও সিকিউরিটি', keywords: 'admin profile password sessions team avatar', href: '/admin/profile', icon: UserCog },
            ...(canAdmin('manage_users') ? [{ label: 'ইউজার ও রোল ম্যানেজমেন্ট', keywords: 'users role verify suspend ban', href: '/admin/users', icon: Users }] : []),
            ...(isSuperAdmin
                ? [
                    { label: 'Super Admin AI Copilot (অ্যাকশন চ্যাট ও অডিট)', keywords: 'copilot ai chat action cache maintenance report কোপাইলট চ্যাট অ্যাকশন', href: '/admin/copilot', icon: Sparkles },
                    { label: 'রোল ও এক্সেস পারমিশন কন্ট্রোল', keywords: 'access control permissions role admin creator matrix', href: '/admin/access-control', icon: KeyRound },
                    { label: 'ফিন্যান্স, আয়-ব্যয় ও ক্রিয়েটর লেভেল হিসাব', keywords: 'finance accounting ledger commission level payout withdraw revenue bkash balance sheet', href: '/admin/finance', icon: Wallet },
                    { label: 'ইমেইল নোটিশ সেন্টার ও SMTP', keywords: 'email mail notice smtp send bulk users', href: '/admin/emails', icon: Mail },
                    { label: 'SMS নোটিশ সেন্টার ও BulkSMSBD', keywords: 'sms bulksmsbd phone notice text otp balance', href: '/admin/sms', icon: MessageSquareText },
                    { label: 'সিস্টেম হেলথ ও এরর লগ', keywords: 'system logs error debug php disk cache backup লগ এরর', href: '/admin/system-logs', icon: Terminal },
                ]
                : []),
            ...(canAdmin('manage_campaigns')
                ? [
                    { label: 'ফ্রেম ও ক্যাম্পেইন ম্যানেজার', keywords: 'campaigns frames approve feature trending', href: '/admin/campaigns', icon: Layers },
                    { label: 'কমিউনিটি ফিড মডারেশন', keywords: 'community feed supporter photos gallery approve কমিউনিটি ফিড', href: '/admin/community-feed', icon: Camera },
                ]
                : []),
            { label: 'নতুন ফ্রেম তৈরি করুন', keywords: 'create new campaign add frame', href: '/campaigns/create', icon: Plus },
            ...(canAdmin('manage_kyc_support') || canAdmin('manage_hub_content') || isSuperAdmin
                ? [{ label: 'পেমেন্ট (bKash), KYC ও হাব', keywords: 'bkash payment photocard hub kyc withdraw wallet plans templates', href: '/admin/photocard-hub', icon: Newspaper }]
                : []),
            ...(canAdmin('manage_hub_content')
                ? [
                    { label: 'টিউটোরিয়াল ভিডিও ও গাইড কন্ট্রোল', keywords: 'tutorials video youtube guide polls routines', href: '/admin/photocard-hub?tab=community', icon: PlayCircle },
                    { label: 'নিউজ কার্ড ও ডেইলি অটো-পোস্ট হাব', keywords: 'news card template top10 ratio backdrop daily autopost নিউজ কার্ড টপ ১০', href: '/admin/photocard-hub?tab=templates', icon: Newspaper },
                ]
                : []),
            ...(canAdmin('manage_categories')
                ? [
                    { label: 'ক্যাটাগরি ম্যানেজার', keywords: 'categories group sort', href: '/admin/categories', icon: Grid },
                    { label: 'ক্যাম্পেইন টাইপ', keywords: 'types layout builder', href: '/admin/campaign-types', icon: Wand2 },
                ]
                : []),
            ...(canAdmin('manage_ads')
                ? [{ label: 'বিজ্ঞাপন ম্যানেজার (Ads)', keywords: 'ads banners popup monetization', href: '/admin/advertisements', icon: Megaphone }]
                : []),
            ...(canAdmin('manage_reports')
                ? [{ label: 'রিপোর্ট ও মডারেশন', keywords: 'reports abuse flag safety', href: '/admin/reports', icon: ShieldAlert }]
                : []),
            ...(canAdmin('view_analytics')
                ? [{ label: 'ভিজিটর অ্যানালিটিক্স', keywords: 'analytics traffic visitors stats', href: '/admin/analytics', icon: BarChart3 }]
                : []),
            ...(canAdmin('manage_kyc_support')
                ? [{ label: 'সাপোর্ট টিকিট হেল্প ডেস্ক', keywords: 'support ticket help desk message reply সাপোর্ট টিকিট', href: '/admin/support', icon: LifeBuoy }]
                : []),
            ...(canAdmin('manage_settings')
                ? [
                    { label: 'হিরো স্লাইডার সেটিংস', keywords: 'hero slider banner event', href: '/admin/settings?tab=hero', icon: Layout },
                    { label: 'হোমপেজ বিল্ডার ও ৩টি টেম্পলেট', keywords: 'homepage builder layout template order section হোমপেজ টেম্পলেট', href: '/admin/settings?tab=homepage', icon: Layers },
                    { label: 'Telegram ও WhatsApp ফটোকার্ড বট কন্ট্রোল', keywords: 'telegram whatsapp bot webhook photocard বট টেলিগ্রাম হোয়াটসঅ্যাপ', href: '/admin/bots', icon: Bot },
                    { label: 'বাংলা AI ভয়েস স্টুডিও ও TTS কন্ট্রোল', keywords: 'ai voice tts bangla mp3 audio speech ভয়েস অডিও', href: '/admin/ai-voice', icon: Mic },
                    { label: 'নিউজ সাইট চেকার ও অডিট লিড (/checker)', keywords: 'site checker audit seo rss portal lead নিউজ সাইট চেকার অডিট', href: '/admin/site-checker', icon: Globe },
                    { label: 'সোশ্যাল অটোমেশন, Facebook/Reels, YouTube Shorts ও ক্রন', keywords: 'social automation facebook page reels youtube shorts telegram cron autopost সোশ্যাল অটোমেশন ইউটিউব ক্রন', href: '/admin/social-automation', icon: Share2 },
                    { label: 'ATRBD AI কন্ট্রোল সেন্টার ও Gemini', keywords: 'ai gemini chatbot studio assistant caption headline এআই জেমিনি চ্যাটবট', href: '/admin/ai', icon: Sparkles },
                    { label: 'গ্রোথ, কুপন, PWA ও ডাটাবেজ ব্যাকআপ', keywords: 'growth coupon pwa referral watermark backup sql গ্রোথ কুপন ব্যাকআপ', href: '/admin/growth', icon: Tag },
                    { label: 'Google, One Tap, Facebook ও SMS OTP লগইন', keywords: 'google facebook one tap oauth sms otp auto login গুগল ফেসবুক ওটিপি লগইন', href: '/admin/settings?tab=social', icon: KeyRound },
                    { label: 'ফিচার সুইচ ও মেইনটেন্যান্স', keywords: 'features maintenance watermark qr switches', href: '/admin/settings?tab=features', icon: Sliders },
                    { label: 'SEO ও অ্যানালিটিক্স স্ক্রিপ্ট', keywords: 'seo meta google analytics verification', href: '/admin/settings?tab=seo', icon: Globe },
                    { label: 'সব সাইট সেটিংস', keywords: 'settings branding logo color', href: '/admin/settings', icon: Settings },
                ]
                : []),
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

    const handleLogout = () => {
        disableGoogleAutoSelectOnLogout();
        router.post('/logout');
    };
    const handleStopImpersonating = () => router.post('/stop-impersonating');

    const renderSidebarContent = (isCompact = false) => (
        <div className="flex flex-col h-full bg-[#f8fbf9] border-r border-slate-200/80 text-slate-700 select-none overflow-hidden">
            {/* Clean Compact Brand Header */}
            <div className={`px-3.5 pt-3.5 pb-3 border-b border-slate-200/70 bg-white/75 backdrop-blur-sm shrink-0 transition-all duration-300 ${isCompact ? 'px-2' : ''}`}>
                <div className={`flex items-center ${isCompact ? 'justify-center' : 'justify-between'} gap-2`}>
                    <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 min-w-0 group">
                        <img
                            src={siteLogo || '/icons/icon-192.png?v=5'}
                            alt={siteName}
                            width={32}
                            height={32}
                            className="w-8 h-8 rounded-xl object-cover shadow-sm shadow-brand-600/20 shrink-0 group-hover:scale-105 transition-transform"
                        />
                        {!isCompact && (
                            <div className="min-w-0 leading-none">
                                <div className="text-[14px] font-black text-slate-900 tracking-tight truncate font-sans">
                                    {siteName}
                                </div>
                                <div className="text-[9.5px] font-bold text-brand-700 uppercase tracking-[0.08em] mt-0.5 font-sans">
                                    {isSuperAdmin ? 'Super Admin' : 'Admin'}
                                </div>
                            </div>
                        )}
                    </Link>

                    {!isCompact && (
                        <div className="flex items-center gap-1 shrink-0">
                            <a
                                href="/"
                                target="_blank"
                                rel="noreferrer"
                                title={isMaintenance ? 'সাইট মেইনটেন্যান্সে আছে' : 'লাইভ সাইট ভিজিট করুন'}
                                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                                    isMaintenance
                                        ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100'
                                }`}
                            >
                                <span className={`w-1.5 h-1.5 rounded-full ${isMaintenance ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                                <span>{isMaintenance ? 'বন্ধ' : 'লাইভ'}</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                            </a>
                            <button
                                type="button"
                                onClick={() => setMobileOpen(false)}
                                className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                aria-label="সাইডবার বন্ধ করুন"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                </div>

                {/* Inline Quick Search Bar (⌘K) */}
                {!isCompact && (
                    <button
                        type="button"
                        onClick={() => {
                            setMobileOpen(false);
                            setCommandOpen(true);
                        }}
                        className="mt-2.5 w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50/50 border border-slate-200/90 hover:border-emerald-300/80 text-slate-400 hover:text-slate-600 transition-all shadow-2xs"
                    >
                        <span className="flex items-center gap-2 text-[11px] font-semibold">
                            <Search className="w-3.5 h-3.5 text-slate-400" />
                            <span>দ্রুত খুঁজুন...</span>
                        </span>
                        <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[9.5px] font-bold text-slate-500 font-sans">
                            ⌘K
                        </kbd>
                    </button>
                )}
            </div>

            {/* Clean 1-Level SaaS Navigation (Static Micro Headings + Smooth Sub-Trees) */}
            <nav
                onScroll={() => hoveredFlyout && setHoveredFlyout(null)}
                className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 py-2.5 space-y-3 scrollbar-none"
            >
                {navGroups.map((group, groupIdx) => (
                    <div
                        key={group.id}
                        className={`${groupIdx > 0 ? 'pt-2.5 border-t border-slate-200/60' : ''}`}
                    >
                        {!isCompact && (
                            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                                {group.heading}
                            </div>
                        )}

                        <div className="space-y-0.5">
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const active = isItemActive(item);
                                const hasSubs = Boolean(item.subTabs && item.subTabs.length > 1);
                                const subOpen = !isCompact && hasSubs && Boolean(openSubMenus[item.href]);

                                return (
                                    <div key={item.href}>
                                        <div
                                            onMouseEnter={(e) => {
                                                if (!isCompact) return;
                                                cancelCloseFlyout();
                                                const rect = e.currentTarget.getBoundingClientRect();
                                                setHoveredFlyout({ item, top: rect.top + rect.height / 2 });
                                            }}
                                            onMouseLeave={() => isCompact && scheduleCloseFlyout()}
                                            className={`group relative flex items-center ${
                                                isCompact ? 'justify-center w-10 h-9 mx-auto' : 'justify-between px-2.5 py-[7px]'
                                            } rounded-xl transition-all duration-150 ${
                                                active
                                                    ? 'bg-emerald-600/[0.11] text-emerald-950 font-extrabold'
                                                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/50 font-semibold'
                                            }`}
                                        >
                                            {/* Crisp Left Active Indicator Accent */}
                                            {active && !isCompact && (
                                                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-600" />
                                            )}

                                            <Link
                                                href={item.href}
                                                onClick={() => {
                                                    setMobileOpen(false);
                                                    setHoveredFlyout(null);
                                                }}
                                                className={`flex items-center ${isCompact ? 'justify-center w-full h-full' : 'gap-2.5 flex-1 min-w-0'}`}
                                            >
                                                <Icon
                                                    className={`w-[16px] h-[16px] shrink-0 transition-colors ${
                                                        active ? 'text-brand-700' : 'text-slate-400 group-hover:text-brand-600'
                                                    }`}
                                                />
                                                {!isCompact && <span className="text-[12.5px] leading-tight truncate">{item.label}</span>}
                                            </Link>

                                            {!isCompact && (
                                                <div className="flex items-center gap-1 shrink-0">
                                                    {item.badge && item.badge > 0 ? (
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black leading-none ${
                                                                item.badgeColor === 'rose'
                                                                    ? 'bg-rose-500 text-white'
                                                                    : 'bg-amber-100 text-amber-800 border border-amber-200/80'
                                                            }`}
                                                        >
                                                            {item.badge}
                                                        </span>
                                                    ) : null}
                                                    {hasSubs && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                toggleSubMenu(item.href);
                                                            }}
                                                            className={`p-1 rounded-md transition-colors ${
                                                                active
                                                                    ? 'hover:bg-emerald-600/15 text-brand-700'
                                                                    : 'hover:bg-slate-200/70 text-slate-400 hover:text-slate-700'
                                                            }`}
                                                            aria-label="সাব-মেনু খুলুন"
                                                        >
                                                            <ChevronRight
                                                                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                                                    subOpen ? 'rotate-90' : 'rotate-0'
                                                                }`}
                                                            />
                                                        </button>
                                                    )}
                                                </div>
                                            )}

                                            {isCompact && item.badge && item.badge > 0 ? (
                                                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#f8fbf9]" />
                                            ) : null}
                                        </div>

                                        {/* Smooth Inline Sub-Tree */}
                                        {!isCompact && hasSubs && (
                                            <div
                                                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                                                    subOpen ? 'grid-rows-[1fr] opacity-100 mt-0.5' : 'grid-rows-[0fr] opacity-0'
                                                }`}
                                            >
                                                <div className="overflow-hidden">
                                                    <div className="ml-[18px] pl-3 border-l border-slate-200/90 space-y-0.5 py-0.5">
                                                        {item.subTabs!.map((sub) => {
                                                            const subActive = matchesHref(sub.href, false);
                                                            return (
                                                                <Link
                                                                    key={sub.href}
                                                                    href={sub.href}
                                                                    onClick={() => setMobileOpen(false)}
                                                                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                                                                        subActive
                                                                            ? 'bg-white text-brand-700 font-extrabold shadow-2xs ring-1 ring-emerald-200/70'
                                                                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/45 font-medium'
                                                                    }`}
                                                                >
                                                                    <span className="flex items-center gap-2 truncate">
                                                                        <span
                                                                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                                                                subActive ? 'bg-brand-600' : 'bg-slate-300'
                                                                            }`}
                                                                        />
                                                                        <span className="truncate">{sub.label}</span>
                                                                    </span>
                                                                    {sub.badge && sub.badge > 0 ? (
                                                                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black leading-none">
                                                                            {sub.badge}
                                                                        </span>
                                                                    ) : null}
                                                                </Link>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            {/* Sleek 1-Row Minimal Footer */}
            <div className="p-2.5 border-t border-slate-200/80 bg-white/80 shrink-0">
                <div className={`flex items-center ${isCompact ? 'justify-center' : 'justify-between gap-1.5'}`}>
                    <Link
                        href="/admin/profile"
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center ${isCompact ? 'justify-center p-1' : 'gap-2.5 flex-1 min-w-0 px-1.5 py-1'} rounded-xl hover:bg-slate-100/80 transition-colors`}
                        title="অ্যাডমিন প্রোফাইল ও সিকিউরিটি"
                    >
                        <div className="w-8 h-8 rounded-full emerald-gradient text-white font-black text-xs flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-emerald-100">
                            {auth?.user?.avatar_url ? (
                                <img src={auth.user.avatar_url} alt={auth.user.name || 'Admin avatar'} className="w-full h-full object-cover" />
                            ) : (
                                auth?.user?.name?.charAt(0)?.toUpperCase() || 'A'
                            )}
                        </div>
                        {!isCompact && (
                            <div className="min-w-0 leading-tight">
                                <div className="text-xs font-extrabold text-slate-900 truncate font-sans">{auth?.user?.name || 'Admin'}</div>
                                <div className="text-[10px] text-slate-500 font-semibold truncate">প্রোফাইল সেটিংস</div>
                            </div>
                        )}
                    </Link>

                    {!isCompact && (
                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={handleClearCache}
                                disabled={clearingCache}
                                title="ক্যাশ ক্লিয়ার করুন"
                                aria-label="ক্যাশ ক্লিয়ার করুন"
                                className="sm:hidden p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200/70 transition-colors disabled:opacity-50"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin text-brand-600' : ''}`} />
                            </button>
                            <Link
                                href="/dashboard"
                                title="ইউজার ড্যাশবোর্ডে যান"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-brand-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200/70 transition-colors"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <button
                                type="button"
                                onClick={handleLogout}
                                title="লগআউট"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200/70 transition-colors"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    const sidebarWidth = collapsed ? 'w-[74px]' : 'w-[252px]';
    const contentPadding = collapsed ? 'lg:pl-[74px]' : 'lg:pl-[252px]';

    return (
        <div className="admin-themed min-h-screen bg-[#f4faf6] dark:bg-slate-950 font-sans antialiased text-slate-900 dark:text-slate-100 flex w-full max-w-full overflow-x-clip">
            {/* Desktop Fixed Sidebar (Smooth 300ms width transition, no DOM remount!) */}
            <aside className={`hidden lg:block ${sidebarWidth} shrink-0 fixed inset-y-0 left-0 z-40 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}>
                {renderSidebarContent(collapsed)}
            </aside>

            {/* Interactive Hover Flyout Card when Desktop Sidebar is Collapsed */}
            {collapsed && hoveredFlyout && (
                <div
                    style={{ top: Math.max(24, Math.min(hoveredFlyout.top - 22, typeof window !== 'undefined' ? window.innerHeight - 220 : hoveredFlyout.top)) }}
                    onMouseEnter={cancelCloseFlyout}
                    onMouseLeave={scheduleCloseFlyout}
                    className="hidden lg:block fixed left-[82px] z-[70] min-w-[200px] bg-white rounded-2xl border border-emerald-100 shadow-2xl p-2 animate-in fade-in zoom-in-95 duration-150"
                >
                    <Link
                        href={hoveredFlyout.item.href}
                        onClick={() => setHoveredFlyout(null)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-black text-slate-900 hover:bg-brand-50 hover:text-brand-700"
                    >
                        <span>{hoveredFlyout.item.label}</span>
                        {hoveredFlyout.item.badge && hoveredFlyout.item.badge > 0 ? (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
                                {hoveredFlyout.item.badge}
                            </span>
                        ) : null}
                    </Link>
                    {hoveredFlyout.item.subTabs && hoveredFlyout.item.subTabs.length > 1 && (
                        <div className="mt-1 pt-1 border-t border-emerald-50 space-y-0.5">
                            {hoveredFlyout.item.subTabs.map((sub) => (
                                <Link
                                    key={sub.href}
                                    href={sub.href}
                                    onClick={() => setHoveredFlyout(null)}
                                    className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-[11px] transition-colors ${
                                        matchesHref(sub.href, false)
                                            ? 'bg-emerald-50 text-brand-700 font-extrabold'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-brand-700 font-semibold'
                                    }`}
                                >
                                    <span>{sub.label}</span>
                                    {sub.badge && sub.badge > 0 ? (
                                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black">
                                            {sub.badge}
                                        </span>
                                    ) : null}
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Smooth Animated Mobile / Tablet Slide-Over Drawer */}
            <div
                className={`fixed inset-0 z-50 lg:hidden flex transition-opacity duration-300 ${
                    mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
                aria-hidden={!mobileOpen}
            >
                <div
                    className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm transition-opacity duration-300"
                    onClick={() => setMobileOpen(false)}
                />
                <div
                    className={`relative w-[272px] max-w-[84vw] h-full z-10 shadow-2xl transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        mobileOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
                >
                    {renderSidebarContent(false)}
                </div>
            </div>

            {/* Main Content Area */}
            <div className={`flex-1 flex flex-col min-w-0 ${contentPadding} transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}>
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
                    <div className="max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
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
                                onClick={toggleSidebarCollapse}
                                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-brand-50/80 hover:bg-brand-100 text-brand-700 border border-emerald-200/70 text-[11px] font-extrabold transition-all"
                                title={collapsed ? 'সাইডবার বড় করুন' : 'সাইডবার ছোট করুন'}
                            >
                                {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                                <span className="hidden 2xl:inline">{collapsed ? 'মেনু খুলুন' : 'সংক্ষিপ্ত'}</span>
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

                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => {
                                    setPendingOpen(false);
                                    setThemeOpen(false);
                                    setCommandQuery('');
                                    setCommandOpen(true);
                                }}
                                className="md:hidden p-2 rounded-full bg-brand-50/80 hover:bg-brand-100 text-brand-700 border border-emerald-200/70 transition-all"
                                title="দ্রুত খুঁজুন"
                                aria-label="দ্রুত খুঁজুন"
                            >
                                <Search className="w-4 h-4" />
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setPendingOpen(false);
                                    setThemeOpen(false);
                                    setCommandQuery('');
                                    setCommandOpen(true);
                                }}
                                className="hidden md:flex items-center gap-2 px-3 py-2 rounded-full bg-brand-50/70 hover:bg-brand-50 border border-emerald-200/70 text-xs text-slate-500 transition-all w-36 xl:w-48 justify-between"
                            >
                                <span className="flex items-center gap-1.5 truncate">
                                    <Search className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                    <span className="truncate">খুঁজুন...</span>
                                </span>
                                <kbd className="px-1.5 py-0.5 text-[10px] font-bold bg-white text-slate-400 rounded border border-emerald-100">⌘K</kbd>
                            </button>

                            <div className="hidden sm:flex shrink-0">
                                <ThemeToggleButton />
                            </div>

                            {/* Live Font, Size & Color Customizer Popover */}
                            <div ref={themeRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPendingOpen(false);
                                        setCommandOpen(false);
                                        setThemeOpen((v) => !v);
                                    }}
                                    aria-expanded={themeOpen}
                                    aria-label="ফন্ট, লেখার সাইজ ও কালার পরিবর্তন করুন"
                                    className={`inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-full border text-xs font-extrabold transition-all shadow-2xs ${
                                        themeOpen
                                            ? 'emerald-gradient text-white border-transparent shadow-sm'
                                            : 'bg-emerald-50 hover:bg-emerald-100 text-brand-700 border-emerald-300'
                                    }`}
                                    title="ফন্ট, লেখার সাইজ ও কালার পরিবর্তন করুন"
                                >
                                    <Palette className="w-4 h-4 shrink-0" />
                                    <span className="hidden sm:inline">ফন্ট ও কালার</span>
                                </button>

                                {themeOpen && (
                                    <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-96 sm:max-w-[380px] bg-white rounded-[24px] shadow-2xl border border-emerald-100 overflow-hidden z-50">
                                        <div className="px-4 py-3 emerald-gradient text-white flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Type className="w-4 h-4" />
                                                <span className="text-xs font-black">ফন্ট, লেখার সাইজ ও থিম কালার</span>
                                            </div>
                                            <button type="button" onClick={() => setThemeOpen(false)} className="p-1 rounded-full hover:bg-white/20">
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                                            {/* 1. Font Family */}
                                            <div className="space-y-1.5">
                                                <label className="text-[11px] font-black text-slate-700 block">বাংলা ও UI ফন্ট বেছে নিন</label>
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    {FONT_OPTIONS.map((f) => (
                                                        <button
                                                            key={f.id}
                                                            type="button"
                                                            data-font-preview="1"
                                                            onClick={() => setFontFamily(f.id)}
                                                            style={{ fontFamily: `'${f.id}', sans-serif` }}
                                                            className={`px-2.5 py-2 rounded-xl border text-left text-[11px] font-bold transition-all ${
                                                                fontFamily === f.id
                                                                    ? 'emerald-gradient text-white border-transparent shadow-xs'
                                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-400'
                                                            }`}
                                                        >
                                                            {f.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* 2. Font Scale (Small / Normal / Large / XL + Slider) */}
                                            <div className="space-y-2 pt-2 border-t border-emerald-50">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[11px] font-black text-slate-700">লেখার সাইজ ছোট-বড় ({fontScale}%)</label>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setFontScale((s) => Math.max(85, s - 5))}
                                                            className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-brand-50 text-slate-700 font-black"
                                                        >
                                                            A-
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setFontScale((s) => Math.min(125, s + 5))}
                                                            className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-brand-50 text-slate-700 font-black"
                                                        >
                                                            A+
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-4 gap-1.5">
                                                    {[
                                                        { v: 90, l: 'ছোট' },
                                                        { v: 100, l: 'সাধারণ' },
                                                        { v: 110, l: 'বড়' },
                                                        { v: 120, l: 'আরও বড়' },
                                                    ].map((opt) => (
                                                        <button
                                                            key={opt.v}
                                                            type="button"
                                                            onClick={() => setFontScale(opt.v)}
                                                            className={`py-1.5 rounded-xl text-[11px] font-extrabold border transition-all ${
                                                                fontScale === opt.v
                                                                    ? 'emerald-gradient text-white border-transparent'
                                                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-brand-300'
                                                            }`}
                                                        >
                                                            {opt.l}
                                                        </button>
                                                    ))}
                                                </div>
                                                <input
                                                    type="range"
                                                    min={85}
                                                    max={125}
                                                    step={5}
                                                    value={fontScale}
                                                    onChange={(e) => setFontScale(Number(e.target.value))}
                                                    className="w-full accent-brand-600"
                                                />
                                            </div>

                                            {/* 3. Accent / Theme Color */}
                                            <div className="space-y-2 pt-2 border-t border-emerald-50">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[11px] font-black text-slate-700">থিম ও বাটন কালার</label>
                                                    <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 cursor-pointer">
                                                        <span>কাস্টম:</span>
                                                        <input
                                                            type="color"
                                                            value={primaryColor}
                                                            onChange={(e) => {
                                                                setPrimaryColor(e.target.value);
                                                                setSecondaryColor(e.target.value);
                                                            }}
                                                            className="w-6 h-6 rounded-lg border-0 cursor-pointer"
                                                        />
                                                    </label>
                                                </div>
                                                <div className="grid grid-cols-3 gap-1.5">
                                                    {THEME_PRESETS.map((p) => {
                                                        const selected = primaryColor.toLowerCase() === p.primary.toLowerCase();
                                                        return (
                                                            <button
                                                                key={p.name}
                                                                type="button"
                                                                onClick={() => {
                                                                    setPrimaryColor(p.primary);
                                                                    setSecondaryColor(p.secondary);
                                                                }}
                                                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                                                                    selected ? 'border-slate-900 bg-slate-50 shadow-2xs' : 'border-slate-200 hover:border-slate-300'
                                                                }`}
                                                            >
                                                                <span
                                                                    className="w-4 h-4 rounded-full shrink-0 shadow-xs"
                                                                    style={{ background: `linear-gradient(135deg, ${p.primary}, ${p.secondary})` }}
                                                                />
                                                                <span className="truncate">{p.name}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* 4. Text Color */}
                                            <div className="space-y-2 pt-2 border-t border-emerald-50">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[11px] font-black text-slate-700">লেখার রং (Text Color)</label>
                                                    <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 cursor-pointer">
                                                        <span>কাস্টম:</span>
                                                        <input
                                                            type="color"
                                                            value={textColor}
                                                            onChange={(e) => setTextColor(e.target.value)}
                                                            className="w-6 h-6 rounded-lg border-0 cursor-pointer"
                                                        />
                                                    </label>
                                                </div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {TEXT_COLOR_PRESETS.map((tc) => (
                                                        <button
                                                            key={tc.name}
                                                            type="button"
                                                            onClick={() => setTextColor(tc.color)}
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                                                                textColor.toLowerCase() === tc.color.toLowerCase()
                                                                    ? 'border-slate-900 bg-slate-100'
                                                                    : 'border-slate-200 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: tc.color }} />
                                                            <span>{tc.name}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="flex items-center justify-between gap-2 pt-3 border-t border-emerald-100">
                                                <button
                                                    type="button"
                                                    onClick={handleResetTheme}
                                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" /> রিসেট
                                                </button>
                                                {canAdmin('manage_settings') && (
                                                    <button
                                                        type="button"
                                                        disabled={savingTheme}
                                                        onClick={handleSaveGlobalTheme}
                                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-[11px] font-extrabold shadow-sm disabled:opacity-50"
                                                    >
                                                        <Save className="w-3.5 h-3.5" />
                                                        <span>{savingTheme ? 'সেভ হচ্ছে...' : 'পুরো সাইটের জন্য সেভ'}</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Top Bar Pending Alert Bell */}
                            <div ref={pendingRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setThemeOpen(false);
                                        setCommandOpen(false);
                                        setPendingOpen((v) => !v);
                                    }}
                                    aria-expanded={pendingOpen}
                                    aria-label="পেন্ডিং কাজের তালিকা"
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
                                    <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-72 bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden z-50">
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
                                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-full bg-white hover:bg-brand-50 hover:text-brand-700 border border-emerald-200/80 text-xs font-bold text-slate-700 transition-all disabled:opacity-60"
                                title="ক্যাশ ক্লিয়ার করুন"
                                aria-label="ক্যাশ ক্লিয়ার করুন"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin text-brand-600' : 'text-brand-600'}`} />
                                <span className="hidden xl:inline">ক্যাশ ক্লিয়ার</span>
                            </button>

                            <Link
                                href="/campaigns/create"
                                className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold shadow-sm shadow-brand-600/20 transition-all active:scale-95"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">নতুন ফ্রেম</span>
                            </Link>

                            {actions && <div className="flex items-center gap-2">{actions}</div>}
                        </div>
                    </div>
                </header>

                {/* Contextual Minimal Sub-Tab Strip (1-Click switching inside grouped Admin sections) */}
                {activeNavItem?.subTabs && activeNavItem.subTabs.length > 1 && (
                    <div className="bg-white/80 backdrop-blur-xs border-b border-emerald-100/80">
                        <div className="max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                            {activeNavItem.subTabs.map((sub) => {
                                const subActive = matchesHref(sub.href, false);
                                return (
                                    <Link
                                        key={sub.href}
                                        href={sub.href}
                                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                            subActive
                                                ? 'emerald-gradient text-white shadow-xs'
                                                : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                        }`}
                                    >
                                        <span>{sub.label}</span>
                                        {sub.badge && sub.badge > 0 ? (
                                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${subActive ? 'bg-amber-300 text-slate-950' : 'bg-amber-100 text-amber-800'}`}>
                                                {sub.badge}
                                            </span>
                                        ) : null}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}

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

            {/* Super Admin AI Copilot Drawer (Step 1 — lazy loaded strictly for Super Admins) */}
            {isSuperAdmin && (
                <Suspense fallback={null}>
                    <AdminCopilotDrawer />
                </Suspense>
            )}

            {/* Offline Indicator & Live PWA Update Toast for Admins */}
            <PwaInstallBanner hideInstallBanner />
        </div>
    );
}
