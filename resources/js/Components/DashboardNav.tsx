import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import { resolveNavFeatures } from '@/lib/navigation';
import type { NavFeatures } from '@/lib/navigation';
import type { LucideIcon } from 'lucide-react';
import {
    LayoutDashboard,
    PlusCircle,
    Image,
    Bookmark,
    Settings,
    Wallet,
    ShoppingBag,
    Users,
    Bell,
    Sparkles,
    LifeBuoy,
    Share2,
    ExternalLink,
} from 'lucide-react';

export interface DashboardNavItem {
    href: string;
    label: string;
    icon: LucideIcon;
    exact?: boolean;
    badge?: number | string;
    badgeTone?: 'rose' | 'emerald' | 'amber';
}

export interface DashboardNavGroup {
    id: string;
    heading: string;
    items: DashboardNavItem[];
}

export function isCreatorOrHigher(user: any): boolean {
    return ['creator', 'admin', 'super_admin'].includes(String(user?.role || '').toLowerCase());
}

export function getDashboardGroups(
    user: any,
    unreadNotifs: number,
    features: NavFeatures,
    language: string,
    t: (key: any) => string
): DashboardNavGroup[] {
    const isBn = language === 'bn';
    const isCreator = isCreatorOrHigher(user);

    const contentItems: DashboardNavItem[] = [
        {
            href: '/creator/studio',
            label: isBn ? 'ক্রিয়েটর স্টুডিও' : 'Creator Studio',
            icon: Sparkles,
            badge: isCreator ? (isBn ? 'প্রো' : 'PRO') : (isBn ? 'আবেদন' : 'Apply'),
            badgeTone: isCreator ? 'emerald' : 'amber',
        },
        ...(user?.username
            ? [
                {
                    href: `/@${user.username}`,
                    label: isBn ? 'পাবলিক প্রোফাইল' : 'Public Profile',
                    icon: ExternalLink,
                    exact: true,
                },
            ]
            : []),
        { href: '/dashboard/campaigns', label: t('myCampaigns'), icon: PlusCircle },
        { href: '/dashboard/photos', label: t('myPhotos'), icon: Image },
        { href: '/dashboard/saved', label: t('savedCampaigns'), icon: Bookmark },
        ...(features.isNewsCardEnabled
            ? [
                {
                    href: '/social-automation',
                    label: isBn ? 'অটো-পোস্ট (FB/Reels)' : 'Auto-Post',
                    icon: Share2,
                },
            ]
            : []),
    ];

    return [
        {
            id: 'overview',
            heading: isBn ? 'মূল প্যানেল' : 'Overview',
            items: [
                { href: '/dashboard', label: t('dashboard'), icon: LayoutDashboard, exact: true },
                {
                    href: '/notifications',
                    label: isBn ? 'নটিফিকেশন' : 'Notifications',
                    icon: Bell,
                    badge: unreadNotifs > 0 ? (unreadNotifs > 99 ? '99+' : unreadNotifs) : undefined,
                    badgeTone: 'rose',
                },
            ],
        },
        {
            id: 'studio',
            heading: isBn ? 'আমার কনটেন্ট ও স্টুডিও' : 'Studio & Content',
            items: contentItems,
        },
        {
            id: 'finance',
            heading: isBn ? 'আয় ও কেনাকাটা' : 'Earnings & Orders',
            items: [
                { href: '/dashboard/purchased', label: isBn ? 'কেনা আইটেম' : 'Purchased', icon: ShoppingBag },
                { href: '/dashboard/transactions', label: isBn ? 'লেনদেন' : 'Transactions', icon: Wallet },
                { href: '/refer', label: isBn ? 'রেফার ও আয়' : 'Refer & Earn', icon: Users },
            ],
        },
        {
            id: 'account',
            heading: isBn ? 'সাপোর্ট ও সেটিংস' : 'Support & Account',
            items: [
                { href: '/dashboard/support', label: isBn ? 'সাপোর্ট টিকিট' : 'Support', icon: LifeBuoy },
                { href: '/profile', label: t('profileSettings'), icon: Settings },
            ],
        },
    ];
}

export function isDashboardLinkActive(url: string, href: string, exact = false): boolean {
    const cleanUrl = url.split('?')[0];
    if (exact) return cleanUrl === href;
    return cleanUrl === href || cleanUrl.startsWith(`${href}/`);
}

export default function DashboardNav() {
    const { url, props } = usePage();
    const { language, t } = useLanguage();
    const pageProps = props as any;
    const user = pageProps?.auth?.user;
    const unreadNotifs = Number(pageProps?.notifications_summary?.unreadCount || 0);
    const features = useMemo(() => resolveNavFeatures(pageProps?.platform_settings), [pageProps?.platform_settings]);

    const scrollRef = useRef<HTMLDivElement | null>(null);
    const activeRef = useRef<HTMLAnchorElement | null>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const flatLinks = useMemo(
        () => getDashboardGroups(user, unreadNotifs, features, language, t).flatMap((g) => g.items),
        [user, unreadNotifs, features, language, t]
    );

    const updateScrollShadows = () => {
        const el = scrollRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 4);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };

    useEffect(() => {
        activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        updateScrollShadows();
    }, [url]);

    useEffect(() => {
        updateScrollShadows();
        window.addEventListener('resize', updateScrollShadows);
        return () => window.removeEventListener('resize', updateScrollShadows);
    }, [flatLinks.length]);

    return (
        <div className="relative bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-1.5 rounded-full border border-emerald-100 dark:border-slate-800 shadow-card w-full max-w-full overflow-hidden">
            {canScrollLeft && (
                <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-white dark:from-slate-900 to-transparent z-10 rounded-l-full" />
            )}
            {canScrollRight && (
                <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white dark:from-slate-900 to-transparent z-10 rounded-r-full" />
            )}

            <div
                ref={scrollRef}
                onScroll={updateScrollShadows}
                className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5 text-xs font-bold scroll-smooth [-webkit-overflow-scrolling:touch]"
            >
                {flatLinks.map((item) => {
                    const Icon = item.icon;
                    const isActive = isDashboardLinkActive(url, item.href, item.exact);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            ref={isActive ? activeRef : undefined}
                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full transition-all shrink-0 active:scale-95 ${
                                isActive
                                    ? 'bg-brand-600 text-white shadow-sm font-extrabold'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-brand-700 dark:hover:text-emerald-300 hover:bg-brand-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-brand-600/70 dark:text-emerald-400'}`} />
                            <span className="whitespace-nowrap">{item.label}</span>
                            {item.badge !== undefined && (
                                <span
                                    className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black leading-none ${
                                        isActive
                                            ? 'bg-amber-300 text-slate-950'
                                            : item.badgeTone === 'rose'
                                            ? 'bg-rose-600 text-white'
                                            : item.badgeTone === 'amber'
                                            ? 'bg-amber-100 text-amber-800 border border-amber-200/70'
                                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200/70'
                                    }`}
                                >
                                    {item.badge}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
