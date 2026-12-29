import {
    Sparkles,
    Share2,
    Radio,
    Video,
    Bot,
    Mic,
    Wand2,
    FileBadge2,
    CalendarDays,
    Layers,
    ScanSearch,
    Wrench,
    Award,
    BarChart3,
    PlayCircle,
    Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavFeatures {
    isAiEnabled: boolean;
    isBgRemovalEnabled: boolean;
    isNewsCardEnabled: boolean;
    isDailyCardEnabled: boolean;
    isUtilityToolsEnabled: boolean;
    isResourcesEnabled: boolean;
    isPollsEnabled: boolean;
    isTutorialsEnabled: boolean;
}

export interface SuiteNavItem {
    href: string;
    labelBn: string;
    labelEn: string;
    shortBn: string;
    shortEn: string;
    icon: LucideIcon;
    iconBg: string;
    iconColor: string;
    featured?: boolean;
    visible: boolean;
}

export interface SuiteNavGroup {
    id: string;
    titleBn: string;
    titleEn: string;
    items: SuiteNavItem[];
}

export function resolveNavFeatures(platformSettings?: Record<string, any> | null): NavFeatures {
    const ps = platformSettings || {};
    return {
        isAiEnabled: ps.ai_assistant_enabled !== false && ps.ai_studio_page_enabled !== false,
        isBgRemovalEnabled: ps.enable_ai_bg_removal !== false,
        isNewsCardEnabled: ps.news_card_enabled !== false,
        isDailyCardEnabled: ps.daily_card_enabled !== false,
        isUtilityToolsEnabled: ps.utility_tools_enabled !== false,
        isResourcesEnabled: ps.design_resources_enabled !== false,
        isPollsEnabled: ps.polls_enabled !== false,
        isTutorialsEnabled: ps.tutorials_enabled !== false,
    };
}

export function getSuiteGroups(features: NavFeatures): SuiteNavGroup[] {
    const automationItems: SuiteNavItem[] = [
        {
            href: '/social-automation',
            labelBn: 'সোশ্যাল অটো-পোস্ট (FB / Reels)',
            labelEn: 'Social Auto-Post (FB / Reels)',
            shortBn: 'অটো-পোস্ট',
            shortEn: 'Auto-Post',
            icon: Share2,
            iconBg: 'bg-emerald-100 dark:bg-emerald-900/50',
            iconColor: 'text-emerald-700 dark:text-emerald-300',
            featured: true,
            visible: true,
        },
        {
            href: '/monitor',
            labelBn: 'নিউজরুম লাইভ মনিটর',
            labelEn: 'Live Newsroom Monitor',
            shortBn: 'লাইভ মনিটর',
            shortEn: 'Live Monitor',
            icon: Radio,
            iconBg: 'bg-rose-100 dark:bg-rose-900/40',
            iconColor: 'text-rose-600 dark:text-rose-300',
            visible: true,
        },
        {
            href: '/news-card/video',
            labelBn: 'রিল ভিডিও ও AI ভয়েস',
            labelEn: 'Reel Video & AI Voice',
            shortBn: 'রিল ভিডিও',
            shortEn: 'Reel Maker',
            icon: Video,
            iconBg: 'bg-fuchsia-100 dark:bg-fuchsia-900/40',
            iconColor: 'text-fuchsia-700 dark:text-fuchsia-300',
            visible: features.isNewsCardEnabled,
        },
        {
            href: '/news-card/automation',
            labelBn: 'নিউজ পাইলট (অটোমেশন)',
            labelEn: 'News Pilot (Automation)',
            shortBn: 'নিউজ পাইলট',
            shortEn: 'News Pilot',
            icon: Zap,
            iconBg: 'bg-amber-100 dark:bg-amber-900/40',
            iconColor: 'text-amber-700 dark:text-amber-300',
            visible: features.isNewsCardEnabled,
        },
        {
            href: '/news-card/auto-news',
            labelBn: 'অটো নিউজ (AI রিরাইটার)',
            labelEn: 'Auto News (AI Rewriter)',
            shortBn: 'অটো নিউজ',
            shortEn: 'Auto News',
            icon: Wand2,
            iconBg: 'bg-indigo-100 dark:bg-indigo-900/40',
            iconColor: 'text-indigo-700 dark:text-indigo-300',
            visible: features.isNewsCardEnabled,
        },
        {
            href: '/bots',
            labelBn: 'Telegram ও WhatsApp বট',
            labelEn: 'Telegram & WhatsApp Bots',
            shortBn: 'বট স্টুডিও',
            shortEn: 'Bot Studio',
            icon: Bot,
            iconBg: 'bg-sky-100 dark:bg-sky-900/40',
            iconColor: 'text-sky-700 dark:text-sky-300',
            visible: true,
        },
        {
            href: '/ai-voice',
            labelBn: 'বাংলা AI ভয়েস স্টুডিও',
            labelEn: 'Bangla AI Voice Studio',
            shortBn: 'AI ভয়েস',
            shortEn: 'AI Voice',
            icon: Mic,
            iconBg: 'bg-violet-100 dark:bg-violet-900/40',
            iconColor: 'text-violet-700 dark:text-violet-300',
            visible: true,
        },
    ];

    const studioItems: SuiteNavItem[] = [
        {
            href: '/bulk-studio',
            labelBn: 'বাল্ক সার্টিফিকেট / আইডি কার্ড',
            labelEn: 'Bulk Certificates / ID Cards',
            shortBn: 'বাল্ক স্টুডিও',
            shortEn: 'Bulk Studio',
            icon: FileBadge2,
            iconBg: 'bg-teal-100 dark:bg-teal-900/40',
            iconColor: 'text-teal-700 dark:text-teal-300',
            visible: true,
        },
        {
            href: '/daily-card',
            labelBn: 'ডেইলি রেডি কার্ড (৬৪ জেলা)',
            labelEn: 'Daily Ready Card (64 Districts)',
            shortBn: 'ডেইলি কার্ড',
            shortEn: 'Daily Card',
            icon: CalendarDays,
            iconBg: 'bg-indigo-100 dark:bg-indigo-900/40',
            iconColor: 'text-indigo-700 dark:text-indigo-300',
            visible: features.isDailyCardEnabled,
        },
        {
            href: '/design-resources',
            labelBn: 'ডিজাইন রিসোর্স হাব',
            labelEn: 'Design Resource Hub',
            shortBn: 'রিসোর্স হাব',
            shortEn: 'Resources',
            icon: Layers,
            iconBg: 'bg-emerald-100 dark:bg-emerald-900/40',
            iconColor: 'text-emerald-700 dark:text-emerald-300',
            visible: features.isResourcesEnabled,
        },
        {
            href: '/checker',
            labelBn: 'ফ্রি নিউজ সাইট চেকার',
            labelEn: 'Free News Site Checker',
            shortBn: 'সাইট চেকার',
            shortEn: 'Site Checker',
            icon: ScanSearch,
            iconBg: 'bg-cyan-100 dark:bg-cyan-900/40',
            iconColor: 'text-cyan-700 dark:text-cyan-300',
            visible: true,
        },
        {
            href: '/tools',
            labelBn: '১২+ ফ্রি টুলস',
            labelEn: '12+ Free Tools',
            shortBn: 'ফ্রি টুলস',
            shortEn: 'Free Tools',
            icon: Wrench,
            iconBg: 'bg-teal-100 dark:bg-teal-900/40',
            iconColor: 'text-teal-700 dark:text-teal-300',
            visible: features.isUtilityToolsEnabled,
        },
        {
            href: '/creators',
            labelBn: 'ক্রিয়েটর লিডারবোর্ড',
            labelEn: 'Creator Leaderboard',
            shortBn: 'ক্রিয়েটর',
            shortEn: 'Creators',
            icon: Award,
            iconBg: 'bg-amber-100 dark:bg-amber-900/40',
            iconColor: 'text-amber-700 dark:text-amber-300',
            visible: true,
        },
        {
            href: '/polls',
            labelBn: 'পাবলিক পোল',
            labelEn: 'Public Polls',
            shortBn: 'পোল',
            shortEn: 'Polls',
            icon: BarChart3,
            iconBg: 'bg-sky-100 dark:bg-sky-900/40',
            iconColor: 'text-sky-700 dark:text-sky-300',
            visible: features.isPollsEnabled,
        },
        {
            href: '/tutorials',
            labelBn: 'টিউটোরিয়াল ভিডিও',
            labelEn: 'Tutorial Videos',
            shortBn: 'টিউটোরিয়াল',
            shortEn: 'Tutorials',
            icon: PlayCircle,
            iconBg: 'bg-orange-100 dark:bg-orange-900/40',
            iconColor: 'text-orange-700 dark:text-orange-300',
            visible: features.isTutorialsEnabled,
        },
    ];

    return [
        {
            id: 'automation',
            titleBn: 'নিউজ ও অটোমেশন',
            titleEn: 'News & Automation',
            items: automationItems.filter((item) => item.visible),
        },
        {
            id: 'studio',
            titleBn: 'ডিজাইন, কমিউনিটি ও টুলস',
            titleEn: 'Design, Community & Tools',
            items: studioItems.filter((item) => item.visible),
        },
    ].filter((group) => group.items.length > 0);
}

export function isSuiteRouteActive(url: string, features: NavFeatures): boolean {
    const groups = getSuiteGroups(features);
    return groups.some((group) =>
        group.items.some((item) => url === item.href || url.startsWith(`${item.href}/`) || url.startsWith(`${item.href}?`))
    );
}

export function disableGoogleAutoSelectOnLogout(): void {
    try {
        sessionStorage.setItem('atrbd_logged_out', '1');
        (window as any).google?.accounts?.id?.disableAutoSelect?.();
    } catch {
        // Ignore storage / GSI unavailable errors
    }
}

export const SUITE_FEATURE_ICON = Sparkles;
