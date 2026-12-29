import React, { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import { profileHref } from '@/lib/profileUrl';
import CampaignCard, { CampaignData } from '@/Components/CampaignCard';
import {
    ArrowRight,
    Award,
    Banknote,
    BookOpen,
    Bot,
    Briefcase,
    Calculator,
    Calendar,
    Camera,
    Check,
    ChevronRight,
    Clock,
    Code2,
    Compass,
    Cpu,
    CreditCard,
    Crown,
    Download,
    Film,
    Flag,
    Flame,
    FolderOpen,
    GraduationCap,
    Heart,
    HeartHandshake,
    Layers,
    Mail,
    MapPin,
    MessageCircle,
    Mic,
    Moon,
    Newspaper,
    PhoneCall,
    Play,
    PlayCircle,
    Radio,
    Ruler,
    Scissors,
    Share2,
    ShieldCheck,
    Sparkles,
    Star,
    Timer,
    Trophy,
    Upload,
    User,
    Users,
    Vote,
    Wallet,
    Wand2,
    Zap,
} from 'lucide-react';

export type HomeLayoutTemplate = 'minimal_mobile' | 'feature_hub' | 'classic_showcase';

export interface HomeSectionConfig {
    key: string;
    enabled: boolean;
    label_bn: string;
    label_en: string;
    desc_bn?: string;
    mobile_compact: boolean;
    item_limit: number;
}

export interface CategoryData {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    icon: string;
    campaigns_count?: number;
}

export interface CommunitySupporterItem {
    id: number;
    campaign_id?: number;
    supporter_name: string;
    photo_url: string;
    thumb_url?: string;
    likes_count: number;
    is_featured?: boolean;
    campaign_title: string;
    campaign_slug: string;
    time_ago: string;
    time_ago_en?: string;
    created_ts?: number;
}

export interface TutorialVideoItem {
    id: number;
    title: string;
    title_bn?: string;
    video_url: string;
    thumbnail_url?: string | null;
    duration?: string;
}

export interface HomePollOption {
    id?: string | number;
    label?: string;
    text?: string;
    label_bn?: string;
    votes?: number;
}

export interface HomePollItem {
    id: number;
    question: string;
    question_bn?: string | null;
    slug: string;
    category?: string | null;
    options?: HomePollOption[];
    total_votes: number;
    closes_at?: string | null;
}

export interface EcosystemStats {
    newsTemplates: number;
    resourcesCount: number;
    creatorsCount: number;
    pollsCount: number;
    toolsCount: number;
    plansCount?: number;
}

export interface SubscriptionPlanItem {
    id: number;
    name: string;
    name_bn: string;
    slug: string;
    billing_cycle: string;
    duration_days: number;
    price: number;
    features: string[];
    reel_limit: number;
    ai_voice_limit: number;
    is_popular: boolean;
}

export type PackPricingMap = Record<string, number>;

export interface PaymentMethodsMap {
    bkash: boolean;
    nagad: boolean;
    rocket: boolean;
    sslcommerz: boolean;
    wallet: boolean;
    manual: boolean;
}

export interface HomeCreatorItem {
    id: number;
    rank: number;
    name: string;
    username?: string | null;
    avatar_url?: string | null;
    is_verified: boolean;
    campaigns_count: number;
    supporters_sum: number;
    followers_count: number;
}

export interface HomeXpMemberItem {
    id: number;
    rank: number;
    name: string;
    username?: string | null;
    avatar_url?: string | null;
    is_verified: boolean;
    xp_points: number;
    lifetime_xp: number;
    user_level: number;
    level_title_bn: string;
    badges_count: number;
}

export interface HomeResourceItem {
    id: number;
    title: string;
    title_bn: string;
    slug: string;
    category?: string;
    file_format: string;
    preview_url?: string | null;
    thumb_url?: string | null;
    is_premium: boolean;
    price: number;
    downloads_count: number;
    creator?: { id: number; name: string; username?: string | null; is_verified?: boolean } | null;
}

export interface HomeLegacyConfig {
    primary_section: 'latest' | 'trending';
    latest_limit: number;
    show_latest: boolean;
    show_trending: boolean;
    show_featured: boolean;
    show_editors_choice: boolean;
    show_community_wall: boolean;
}

const UTILITY_TOOLS = [
    { href: '/checker', labelBn: 'সাইট চেকার', labelEn: 'Site Checker', icon: ShieldCheck, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { href: '/remove-bg', labelBn: 'BG রিমুভার', labelEn: 'BG Remover', icon: Scissors, color: 'text-purple-600 bg-purple-50 border-purple-100' },
    { href: '/namaz-time', labelBn: 'নামাজের সময়', labelEn: 'Prayer Times', icon: Clock, color: 'text-emerald-700 bg-emerald-50 border-emerald-100' },
    { href: '/ramadan', labelBn: 'সেহরি ও ইফতার', labelEn: 'Ramadan', icon: Moon, color: 'text-violet-600 bg-violet-50 border-violet-100' },
    { href: '/calendar', labelBn: 'বাংলা ক্যালেন্ডার', labelEn: 'Calendar', icon: Calendar, color: 'text-rose-600 bg-rose-50 border-rose-100' },
    { href: '/holidays', labelBn: 'সরকারি ছুটি', labelEn: 'Holidays', icon: Flag, color: 'text-red-600 bg-red-50 border-red-100' },
    { href: '/tools/age-calculator', labelBn: 'বয়স হিসাব', labelEn: 'Age Calc', icon: Calculator, color: 'text-blue-600 bg-blue-50 border-blue-100' },
    { href: '/tools/taka-in-words', labelBn: 'টাকা কথায়', labelEn: 'Taka Words', icon: Banknote, color: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
    { href: '/tools/land-calculator', labelBn: 'জমি মাপ', labelEn: 'Land Calc', icon: Ruler, color: 'text-amber-600 bg-amber-50 border-amber-100' },
    { href: '/tools/gpa-calculator', labelBn: 'GPA / CGPA', labelEn: 'GPA Calc', icon: GraduationCap, color: 'text-indigo-600 bg-indigo-50 border-indigo-100' },
    { href: '/tools/zakat-calculator', labelBn: 'যাকাত হিসাব', labelEn: 'Zakat Calc', icon: HeartHandshake, color: 'text-teal-600 bg-teal-50 border-teal-100' },
    { href: '/kobe', labelBn: 'দিবস কাউন্টডাউন', labelEn: 'Countdown', icon: Timer, color: 'text-orange-600 bg-orange-50 border-orange-100' },
    { href: '/tour', labelBn: 'ভ্রমণ গাইড', labelEn: 'Tour Guide', icon: MapPin, color: 'text-cyan-600 bg-cyan-50 border-cyan-100' },
    { href: '/exam-routine', labelBn: 'পরীক্ষার রুটিন', labelEn: 'Exam Routine', icon: BookOpen, color: 'text-slate-700 bg-slate-100 border-slate-200' },
];

export function extractYoutubeId(url: string): string | null {
    if (!url) return null;
    const patterns = [
        /youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/i,
        /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{6,})/i,
        /youtu\.be\/([a-zA-Z0-9_-]{6,})/i,
        /youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/i,
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match?.[1]) return match[1];
    }
    return null;
}

export function sectionHeading(section: HomeSectionConfig, language: string, fallbackBn: string, fallbackEn: string): string {
    if (language === 'bn') return section.label_bn || fallbackBn;
    return section.label_en || fallbackEn;
}

function getCategoryIconBadge(iconName: string, compact = false) {
    const size = compact ? 'w-7 h-7 rounded-xl' : 'w-11 h-11 rounded-2xl';
    const iconSize = compact ? 'w-3.5 h-3.5' : 'w-5 h-5';
    switch (iconName) {
        case 'Flag':
            return <div className={`${size} bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 flex items-center justify-center shrink-0`}><Flag className={iconSize} /></div>;
        case 'GraduationCap':
            return <div className={`${size} bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 flex items-center justify-center shrink-0`}><GraduationCap className={iconSize} /></div>;
        case 'Cpu':
            return <div className={`${size} bg-teal-50 text-teal-600 ring-1 ring-teal-200/70 flex items-center justify-center shrink-0`}><Cpu className={iconSize} /></div>;
        case 'HeartHandshake':
            return <div className={`${size} bg-emerald-50 text-brand-600 ring-1 ring-emerald-200/70 flex items-center justify-center shrink-0`}><HeartHandshake className={iconSize} /></div>;
        case 'Trophy':
            return <div className={`${size} bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 flex items-center justify-center shrink-0`}><Trophy className={iconSize} /></div>;
        default:
            return <div className={`${size} bg-emerald-50 text-brand-600 ring-1 ring-emerald-200/70 flex items-center justify-center shrink-0`}><Briefcase className={iconSize} /></div>;
    }
}

export function QuickLauncherSection({
    section,
    language,
    template,
}: {
    section: HomeSectionConfig;
    language: string;
    template: HomeLayoutTemplate;
}) {
    const primaryTiles = [
        { href: '/explore', titleBn: 'ফটো ফ্রেম', titleEn: 'Photo Frames', descBn: 'HD টুইবন ও ব্যানার', descEn: 'HD Twibbons', icon: Camera, tone: 'bg-emerald-50 text-brand-700 border-emerald-200/80' },
        { href: '/news-card', titleBn: 'নিউজ কার্ড', titleEn: 'News Card', descBn: 'ব্রেকিং নিউজ ও রিলস', descEn: 'News & Reels', icon: Newspaper, tone: 'bg-rose-50 text-rose-700 border-rose-200/80' },
        { href: '/daily-card', titleBn: 'ডেইলি কার্ড', titleEn: 'Daily Card', descBn: '৬৪ জেলার রেডি কার্ড', descEn: '64-District Ready', icon: Calendar, tone: 'bg-sky-50 text-sky-700 border-sky-200/80' },
        { href: '/ai-studio', titleBn: 'AI স্টুডিও', titleEn: 'AI Studio', descBn: 'স্মার্ট ডিজাইন ও টেক্সট', descEn: 'Smart Design AI', icon: Wand2, tone: 'bg-violet-50 text-violet-700 border-violet-200/80' },
        { href: '/remove-bg', titleBn: 'BG রিমুভার', titleEn: 'BG Remover', descBn: '১ ক্লিকে ব্যাকগ্রাউন্ড বাদ', descEn: '1-Click Cutout', icon: Scissors, tone: 'bg-amber-50 text-amber-700 border-amber-200/80' },
        { href: '/tools', titleBn: '১৪+ ফ্রি টুলস', titleEn: '14+ Free Tools', descBn: 'সাইট চেকার, নামাজ, জমি, GPA', descEn: 'Site Checker & BD Tools', icon: Calculator, tone: 'bg-teal-50 text-teal-700 border-teal-200/80' },
    ].slice(0, Math.max(3, Math.min(6, section.item_limit || 6)));

    const quickPills = [
        { href: '/pricing', labelBn: 'প্রাইসিং ও প্যাকেজ', labelEn: 'Pricing & Plans', icon: Crown },
        { href: '/news-card/video', labelBn: 'রিলস মেকার', labelEn: 'Reels Maker', icon: Film },
        { href: '/ai-voice', labelBn: 'AI ভয়েস স্টুডিও', labelEn: 'AI Voice', icon: Mic },
        { href: '/bots', labelBn: 'বট স্টুডিও', labelEn: 'Bot Studio', icon: Bot },
        { href: '/monitor', labelBn: 'লাইভ মনিটর', labelEn: 'Live Monitor', icon: Radio },
        { href: '/bulk-studio', labelBn: 'বাল্ক স্টুডিও', labelEn: 'Bulk Studio', icon: Layers },
        { href: '/checker', labelBn: 'সাইট চেকার', labelEn: 'Site Checker', icon: ShieldCheck },
        { href: '/social-automation', labelBn: 'সোশ্যাল অটো-পোস্ট', labelEn: 'Social Auto-Post', icon: Share2 },
        { href: '/design-resources', labelBn: 'ডিজাইন রিসোর্স', labelEn: 'Resources', icon: FolderOpen },
        { href: '/creators', labelBn: 'টপ ক্রিয়েটর', labelEn: 'Creators', icon: Award },
        { href: '/creators?tab=xp', labelBn: 'XP লিডারবোর্ড', labelEn: 'XP Board', icon: Trophy },
        { href: '/polls', labelBn: 'পাবলিক পোল', labelEn: 'Polls', icon: Vote },
    ];

    const compact = section.mobile_compact && template !== 'feature_hub';

    return (
        <section className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${compact ? 'pt-6 pb-2' : 'pt-8 pb-4'}`}>
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                    {sectionHeading(section, language, 'সব সেবা এক ক্লিকে', 'Quick Feature Launcher')}
                </h2>
                <Link href="/tools" className="text-xs font-extrabold text-brand-700 hover:underline flex items-center gap-0.5">
                    <span>{language === 'bn' ? 'সব টুলস' : 'All Tools'}</span>
                    <ChevronRight className="w-4 h-4" />
                </Link>
            </div>

            <div className={`grid gap-2.5 sm:gap-3 ${compact ? 'grid-cols-3 lg:grid-cols-6' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'}`}>
                {primaryTiles.map((tile) => {
                    const Icon = tile.icon;
                    return (
                        <Link
                            key={tile.href}
                            href={tile.href}
                            className={`group rounded-2xl border border-slate-200/80 sm:border-emerald-100 bg-white px-2 py-3 sm:p-3.5 hover:border-brand-400 hover:shadow-card-hover transition-all flex flex-col items-center text-center ${
                                compact ? 'gap-2' : 'gap-2 sm:flex-row sm:text-left'
                            }`}
                        >
                            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${tile.tone}`}>
                                <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-900 leading-tight line-clamp-1 group-hover:text-brand-700">
                                    {language === 'bn' ? tile.titleBn : tile.titleEn}
                                </div>
                                <div className={`text-[11px] text-slate-500 mt-0.5 line-clamp-1 ${compact ? 'hidden sm:block' : 'block'}`}>
                                    {language === 'bn' ? tile.descBn : tile.descEn}
                                </div>
                            </div>
                        </Link>
                    );
                })}
            </div>

            {/* Extra shortcut pills visible on ALL devices (horizontal scroll on mobile, wrap/scroll on desktop) */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pt-3 pb-1 [-webkit-overflow-scrolling:touch]">
                {quickPills.map((pill) => {
                    const Icon = pill.icon;
                    return (
                        <Link
                            key={pill.href}
                            href={pill.href}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-700 hover:border-brand-400 hover:bg-emerald-50/60 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 shrink-0 transition-all"
                        >
                            <Icon className="w-3.5 h-3.5 text-brand-600 dark:text-emerald-400" />
                            <span>{language === 'bn' ? pill.labelBn : pill.labelEn}</span>
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}

export function CategoriesStripSection({
    section,
    categories,
    language,
    template,
}: {
    section: HomeSectionConfig;
    categories: CategoryData[];
    language: string;
    template: HomeLayoutTemplate;
}) {
    if (!categories.length) return null;
    const limit = Math.max(4, Math.min(24, section.item_limit || 8));
    const visibleCategories = categories.slice(0, limit);
    const compact = section.mobile_compact && template !== 'classic_showcase';

    return (
        <section className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${compact ? 'py-5' : 'py-8'}`}>
            <div className="flex items-center justify-between mb-3.5">
                <div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900">
                        {sectionHeading(section, language, 'ক্যাটাগরি সমূহ', 'Categories')}
                    </h2>
                    {!compact && (
                        <p className="text-xs text-slate-500 mt-0.5">
                            {language === 'bn' ? 'পছন্দের ক্যাটাগরি অনুযায়ী ফ্রেম বেছে নিন' : 'Explore campaigns by themes and interests'}
                        </p>
                    )}
                </div>
                <Link href="/categories" className="text-xs font-extrabold text-brand-600 hover:text-brand-700 flex items-center gap-1 bg-white px-3 py-1.5 rounded-full border border-emerald-200 shrink-0">
                    <span>{language === 'bn' ? 'সব দেখুন' : 'View All'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>

            {compact ? (
                <>
                    <div className="flex md:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1 [-webkit-overflow-scrolling:touch]">
                        {visibleCategories.map((cat) => (
                            <Link
                                key={cat.id}
                                href={`/categories/${cat.slug}`}
                                className="inline-flex items-center gap-2 pl-2 pr-3.5 py-2 rounded-full bg-white border border-slate-200/80 hover:border-brand-400 shrink-0"
                            >
                                {getCategoryIconBadge(cat.icon, true)}
                                <span className="text-xs font-extrabold text-slate-800 whitespace-nowrap">
                                    {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                                </span>
                            </Link>
                        ))}
                    </div>
                    <div className="hidden md:grid grid-cols-3 lg:grid-cols-6 gap-3.5">
                        {visibleCategories.map((cat) => (
                            <Link
                                key={cat.id}
                                href={`/categories/${cat.slug}`}
                                className="p-3.5 bg-white rounded-[20px] border border-emerald-100 hover:border-brand-500 shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all text-center flex flex-col items-center group"
                            >
                                <div className="mb-2 group-hover:scale-105 transition-transform">
                                    {getCategoryIconBadge(cat.icon, false)}
                                </div>
                                <h3 className="text-xs font-extrabold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                                    {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                                </h3>
                                <span className="text-[11px] text-slate-400 mt-0.5 font-semibold">
                                    {cat.campaigns_count ?? 0} {language === 'bn' ? 'টি ফ্রেম' : Number(cat.campaigns_count) === 1 ? 'frame' : 'frames'}
                                </span>
                            </Link>
                        ))}
                    </div>
                </>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                    {visibleCategories.map((cat) => (
                        <Link
                            key={cat.id}
                            href={`/categories/${cat.slug}`}
                            className="p-4 bg-white rounded-[20px] border border-emerald-100 hover:border-brand-500 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all text-center flex flex-col items-center group"
                        >
                            <div className="mb-2.5 group-hover:scale-105 transition-transform">
                                {getCategoryIconBadge(cat.icon, false)}
                            </div>
                            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                                {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                            </h3>
                            <span className="text-[11px] text-slate-400 mt-0.5 font-semibold">
                                {cat.campaigns_count ?? 0} {language === 'bn' ? 'টি ফ্রেম' : Number(cat.campaigns_count) === 1 ? 'frame' : 'frames'}
                            </span>
                        </Link>
                    ))}
                </div>
            )}
        </section>
    );
}

export function FramesShowroomSection({
    section,
    template,
    language,
    categories,
    recentCampaigns,
    trendingCampaigns,
    featuredCampaigns,
    editorsChoiceCampaigns,
    homeConfig,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
    categories: CategoryData[];
    recentCampaigns: CampaignData[];
    trendingCampaigns: CampaignData[];
    featuredCampaigns: CampaignData[];
    editorsChoiceCampaigns: CampaignData[];
    homeConfig: HomeLegacyConfig;
}) {
    const tabDefinitions: { key: 'latest' | 'trending' | 'featured' | 'editors'; labelBn: string; labelEn: string; icon: any; href: string; items: CampaignData[] }[] = [];

    if (homeConfig.show_latest && recentCampaigns.length > 0) {
        tabDefinitions.push({ key: 'latest', labelBn: 'সর্বশেষ', labelEn: 'Latest', icon: Clock, href: '/explore?sort=latest', items: recentCampaigns });
    }
    if (homeConfig.show_trending && trendingCampaigns.length > 0) {
        tabDefinitions.push({ key: 'trending', labelBn: 'ট্রেন্ডিং', labelEn: 'Trending', icon: Flame, href: '/trending', items: trendingCampaigns });
    }
    if (homeConfig.show_featured && featuredCampaigns.length > 0) {
        tabDefinitions.push({ key: 'featured', labelBn: 'ফিচার্ড', labelEn: 'Featured', icon: Star, href: '/explore?sort=featured', items: featuredCampaigns });
    }
    if (homeConfig.show_editors_choice && editorsChoiceCampaigns.length > 0) {
        tabDefinitions.push({ key: 'editors', labelBn: 'এডিটরস চয়েস', labelEn: "Editor's", icon: Award, href: '/explore', items: editorsChoiceCampaigns });
    }

    if (homeConfig.primary_section === 'trending') {
        const idx = tabDefinitions.findIndex((t) => t.key === 'trending');
        if (idx > 0) {
            const [item] = tabDefinitions.splice(idx, 1);
            tabDefinitions.unshift(item);
        }
    }

    const [activeTab, setActiveTab] = useState<'latest' | 'trending' | 'featured' | 'editors'>(tabDefinitions[0]?.key || 'latest');
    const [latestCatFilter, setLatestCatFilter] = useState<string>('all');
    const [expandedMobile, setExpandedMobile] = useState(false);

    if (tabDefinitions.length === 0) return null;

    const maxItems = Math.max(4, Math.min(24, section.item_limit || homeConfig.latest_limit || 8));

    if (template === 'classic_showcase') {
        return (
            <div className="space-y-4">
                {tabDefinitions.map((tab) => {
                    const Icon = tab.icon;
                    const list = (
                        tab.key === 'latest' && latestCatFilter !== 'all'
                            ? tab.items.filter((c) => c.category?.slug === latestCatFilter)
                            : tab.items
                    ).slice(0, maxItems);

                    return (
                        <section key={tab.key} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
                            <div className="flex items-center justify-between gap-3 mb-4">
                                <div className="flex items-center gap-2">
                                    <span className="p-1.5 rounded-xl bg-emerald-50 text-brand-600 border border-emerald-200">
                                        <Icon className="w-4 h-4" />
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                                        {language === 'bn' ? `${tab.labelBn} ফ্রেমসমূহ` : `${tab.labelEn} Frames`}
                                    </h2>
                                </div>
                                <Link href={tab.href} className="text-xs font-extrabold text-brand-600 hover:text-brand-700 flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200 shrink-0">
                                    <span>{language === 'bn' ? 'সব দেখুন' : 'View All'}</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                            {tab.key === 'latest' && categories.length > 0 && (
                                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-4 [-webkit-overflow-scrolling:touch]">
                                    <button
                                        type="button"
                                        onClick={() => setLatestCatFilter('all')}
                                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border shrink-0 transition-all ${
                                            latestCatFilter === 'all' ? 'emerald-gradient text-white border-transparent' : 'bg-white text-slate-600 border-emerald-100'
                                        }`}
                                    >
                                        {language === 'bn' ? 'সব ফ্রেম' : 'All'}
                                    </button>
                                    {categories
                                        .filter((cat) => tab.items.some((rc) => rc.category?.slug === cat.slug))
                                        .map((cat) => (
                                            <button
                                                key={cat.id}
                                                type="button"
                                                onClick={() => setLatestCatFilter(cat.slug)}
                                                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border shrink-0 transition-all ${
                                                    latestCatFilter === cat.slug ? 'emerald-gradient text-white border-transparent' : 'bg-white text-slate-600 border-emerald-100'
                                                }`}
                                            >
                                                {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                                            </button>
                                        ))}
                                </div>
                            )}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
                                {list.map((camp) => (
                                    <CampaignCard key={camp.id} campaign={camp} />
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>
        );
    }

    const currentTab = tabDefinitions.find((t) => t.key === activeTab) || tabDefinitions[0];
    const filteredList =
        currentTab.key === 'latest' && latestCatFilter !== 'all'
            ? currentTab.items.filter((c) => c.category?.slug === latestCatFilter)
            : currentTab.items;
    const desktopList = filteredList.slice(0, maxItems);
    const mobileLimit = section.mobile_compact && !expandedMobile ? 4 : maxItems;

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="p-1.5 rounded-xl bg-emerald-50 text-brand-600 border border-emerald-200 shrink-0">
                        <Sparkles className="w-4 h-4" />
                    </span>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 truncate">
                        {sectionHeading(section, language, 'ফটো ফ্রেম শোরুম', 'Photo Frames Showroom')}
                    </h2>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 [-webkit-overflow-scrolling:touch]">
                    {tabDefinitions.map((tab) => {
                        const Icon = tab.icon;
                        const active = currentTab.key === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => {
                                    setActiveTab(tab.key);
                                    setExpandedMobile(false);
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border shrink-0 transition-all ${
                                    active
                                        ? 'emerald-gradient text-white border-transparent shadow-xs'
                                        : 'bg-white text-slate-600 border-emerald-100 hover:border-brand-300 hover:text-brand-700'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{language === 'bn' ? tab.labelBn : tab.labelEn}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {currentTab.key === 'latest' && categories.length > 0 && (
                <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-3.5">
                    <button
                        type="button"
                        onClick={() => setLatestCatFilter('all')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 transition-all ${
                            latestCatFilter === 'all'
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
                        }`}
                    >
                        {language === 'bn' ? 'সব ক্যাটাগরি' : 'All'}
                    </button>
                    {categories
                        .filter((cat) => currentTab.items.some((rc) => rc.category?.slug === cat.slug))
                        .map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setLatestCatFilter(cat.slug)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 transition-all ${
                                    latestCatFilter === cat.slug
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
                                }`}
                            >
                                {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                            </button>
                        ))}
                </div>
            )}

            {desktopList.length > 0 ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                    {desktopList.map((camp, idx) => (
                        <div key={camp.id} className={idx >= mobileLimit ? 'hidden sm:block' : ''}>
                            <CampaignCard campaign={camp} />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="p-8 text-center bg-white rounded-2xl border border-emerald-100 text-xs text-slate-500">
                    {language === 'bn' ? 'এই ক্যাটাগরিতে কোনো ফ্রেম পাওয়া যায়নি।' : 'No frames found in this category.'}
                </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {section.mobile_compact && desktopList.length > 4 && !expandedMobile && (
                    <button
                        type="button"
                        onClick={() => setExpandedMobile(true)}
                        className="sm:hidden px-5 py-2 rounded-full bg-white border border-emerald-200 text-brand-700 text-xs font-extrabold shadow-2xs"
                    >
                        {language === 'bn' ? `আরও ${desktopList.length - 4}টি ফ্রেম দেখুন` : `Show ${desktopList.length - 4} More`}
                    </button>
                )}
                <Link
                    href={currentTab.href}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-brand-800 text-xs font-extrabold transition-all"
                >
                    <span>{language === 'bn' ? 'সব ফ্রেম এক্সপ্লোর করুন' : 'Explore All Frames'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                </Link>
            </div>
        </section>
    );
}

export function FeatureEcosystemSection({
    section,
    template,
    language,
    stats,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
    stats?: EcosystemStats;
}) {
    const cards = [
        {
            titleBn: 'নিউজ ফটো কার্ড ও রিলস স্টুডিও',
            titleEn: 'News Photo Card & Reels Suite',
            descBn: `${stats?.newsTemplates || 20}+ রেডি টেমপ্লেট, ভিডিও রিলস মেকার, Auto-News ও REST API সুবিধা।`,
            descEn: `${stats?.newsTemplates || 20}+ templates, Reels video maker, Auto-News & API.`,
            badgeBn: 'নিউজ পোর্টাল',
            icon: Newspaper,
            gradient: 'from-rose-500 to-orange-500',
            surface: 'border-rose-100 hover:border-rose-300',
            links: [
                { href: '/news-card', labelBn: 'কার্ড মেকার', labelEn: 'Maker' },
                { href: '/news-card/video', labelBn: 'রিলস', labelEn: 'Reels' },
                { href: '/news-card/auto-news', labelBn: 'অটো-নিউজ', labelEn: 'Auto-News' },
                { href: '/checker', labelBn: 'সাইট চেকার', labelEn: 'Site Checker' },
            ],
        },
        {
            titleBn: '৬৪ জেলার ডেইলি কার্ড ও সোশ্যাল অটো',
            titleEn: 'Daily Cards & Social Auto-Post',
            descBn: 'প্রতিদিনের রেডি শুভেচ্ছা কার্ড এবং Facebook/Instagram-এ অটো-পোস্ট ও RSS ইঞ্জিন।',
            descEn: 'Daily ready cards with automated FB/IG scheduling & RSS publishing.',
            badgeBn: 'অটোমেশন',
            icon: Share2,
            gradient: 'from-emerald-600 to-teal-600',
            surface: 'border-emerald-100 hover:border-emerald-300',
            links: [
                { href: '/daily-card', labelBn: 'ডেইলি কার্ড', labelEn: 'Daily Card' },
                { href: '/social-automation', labelBn: 'সোশ্যাল অটো', labelEn: 'Automation' },
            ],
        },
        {
            titleBn: 'AI ডিজাইন স্টুডিও ও BG রিমুভার',
            titleEn: 'AI Design Studio & BG Remover',
            descBn: '১ ক্লিকে ব্যাকগ্রাউন্ড রিমুভ, AI ক্যাপশন ও ক্রিয়েটিভ ডিজাইন অ্যাসিস্ট্যান্ট।',
            descEn: 'One-click cutout, AI captions & smart design assistant.',
            badgeBn: 'AI পাওয়ার্ড',
            icon: Wand2,
            gradient: 'from-violet-600 to-indigo-600',
            surface: 'border-violet-100 hover:border-violet-300',
            links: [
                { href: '/ai-studio', labelBn: 'AI স্টুডিও', labelEn: 'AI Studio' },
                { href: '/remove-bg', labelBn: 'BG রিমুভ', labelEn: 'BG Remove' },
            ],
        },
        {
            titleBn: 'রিসোর্স হাব ও ক্রিয়েটর ইনকাম',
            titleEn: 'Design Resources & Creators',
            descBn: `${stats?.resourcesCount || 0}+ PNG/PSD রিসোর্স ও ${stats?.creatorsCount || 0}+ ক্রিয়েটর। আপলোড করে আয় করুন।`,
            descEn: `${stats?.resourcesCount || 0}+ assets & ${stats?.creatorsCount || 0}+ creators earning revenue share.`,
            badgeBn: 'আয় করুন',
            icon: FolderOpen,
            gradient: 'from-amber-500 to-emerald-600',
            surface: 'border-amber-100 hover:border-amber-300',
            links: [
                { href: '/design-resources', labelBn: 'রিসোর্স হাব', labelEn: 'Resources' },
                { href: '/creators', labelBn: 'ক্রিয়েটররা', labelEn: 'Creators' },
                { href: '/creator/studio', labelBn: 'স্টুডিও', labelEn: 'Studio' },
            ],
        },
    ].slice(0, Math.max(1, Math.min(4, section.item_limit || 4)));

    const swipeOnMobile = section.mobile_compact && template !== 'feature_hub';

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900">
                        {sectionHeading(section, language, 'ATRBD-এর সম্পূর্ণ ফিচার ইকোসিস্টেম', 'Full Feature Ecosystem')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5 line-clamp-2 sm:line-clamp-none">
                        {language === 'bn'
                            ? 'ফটো ফ্রেমের পাশাপাশি নিউজ কার্ড, AI স্টুডিও, অটোমেশন ও ক্রিয়েটর মার্কেট'
                            : 'Photo frames, News Cards, AI tools, Automation, and Creator Marketplace'}
                    </p>
                </div>
            </div>

            <div
                className={
                    swipeOnMobile
                        ? 'flex md:grid md:grid-cols-2 gap-3 sm:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory scrollbar-none pb-2 [-webkit-overflow-scrolling:touch]'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4'
                }
            >
                {cards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div
                            key={card.titleEn}
                            className={`bg-white rounded-2xl sm:rounded-[22px] border p-4 sm:p-5 shadow-xs sm:shadow-card hover:shadow-card-hover transition-all flex flex-col justify-between gap-3.5 ${card.surface} ${
                                swipeOnMobile ? 'min-w-[82%] sm:min-w-[60%] md:min-w-0 snap-start' : ''
                            }`}
                        >
                            <div className="flex items-start gap-3">
                                <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br ${card.gradient} text-white flex items-center justify-center shrink-0 shadow-sm`}>
                                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                                </div>
                                <div className="min-w-0">
                                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-extrabold mb-1">
                                        {card.badgeBn}
                                    </span>
                                    <h3 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                                        {language === 'bn' ? card.titleBn : card.titleEn}
                                    </h3>
                                    <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                                        {language === 'bn' ? card.descBn : card.descEn}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                {card.links.map((link, idx) => (
                                    <Link
                                        key={link.href}
                                        href={link.href}
                                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                                            idx === 0
                                                ? 'emerald-gradient text-white shadow-2xs hover:opacity-95'
                                                : 'bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-brand-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-200'
                                        }`}
                                    >
                                        <span>{language === 'bn' ? link.labelBn : link.labelEn}</span>
                                        {idx === 0 && <ArrowRight className="w-3.5 h-3.5" />}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

export function UtilityToolsStripSection({
    section,
    template,
    language,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
}) {
    const tools = UTILITY_TOOLS.slice(0, Math.max(4, Math.min(14, section.item_limit || 14)));
    const compact = section.mobile_compact && template !== 'feature_hub';

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
            <div className="flex items-center justify-between gap-2 mb-3.5">
                <div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900">
                        {sectionHeading(section, language, '১৪+ ফ্রি বাংলাদেশি টুলস', '14+ Free Bangladesh Tools')}
                    </h2>
                    <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
                        {language === 'bn' ? 'একদম ফ্রি — কোনো রেজিস্ট্রেশন ছাড়াই দৈনন্দিন দরকারি হিসাব ও সময়সূচি' : 'Free everyday calculators, prayer schedules, calendar & guides'}
                    </p>
                </div>
                <Link href="/tools" className="text-xs font-extrabold text-brand-700 bg-white border border-emerald-200 rounded-full px-3 py-1.5 flex items-center gap-1 shrink-0 hover:bg-emerald-50">
                    <span>{language === 'bn' ? 'সব টুলস' : 'All Tools'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>

            {compact ? (
                <>
                    <div className="flex md:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1 [-webkit-overflow-scrolling:touch]">
                        {tools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                                <Link
                                    key={tool.href}
                                    href={tool.href}
                                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shrink-0"
                                >
                                    <span className={`w-8 h-8 rounded-xl border flex items-center justify-center ${tool.color}`}>
                                        <Icon className="w-4 h-4" />
                                    </span>
                                    <span className="text-xs font-extrabold text-slate-800 whitespace-nowrap">
                                        {language === 'bn' ? tool.labelBn : tool.labelEn}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                    <div className="hidden md:grid grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
                        {tools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                                <Link
                                    key={tool.href}
                                    href={tool.href}
                                    className="group p-3 rounded-2xl bg-white border border-slate-200/80 hover:border-brand-400 hover:shadow-sm transition-all flex items-center gap-2.5"
                                >
                                    <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${tool.color}`}>
                                        <Icon className="w-4 h-4" />
                                    </span>
                                    <span className="text-xs font-extrabold text-slate-800 group-hover:text-brand-700 leading-tight line-clamp-2">
                                        {language === 'bn' ? tool.labelBn : tool.labelEn}
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
                    {tools.map((tool) => {
                        const Icon = tool.icon;
                        return (
                            <Link
                                key={tool.href}
                                href={tool.href}
                                className="group p-3 rounded-2xl bg-white border border-slate-200/80 hover:border-brand-400 hover:shadow-sm transition-all flex items-center gap-2.5"
                            >
                                <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${tool.color}`}>
                                    <Icon className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-extrabold text-slate-800 group-hover:text-brand-700 leading-tight line-clamp-2">
                                    {language === 'bn' ? tool.labelBn : tool.labelEn}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export function HowItWorksSection({
    section,
    template,
    language,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
}) {
    const steps = [
        {
            icon: Compass,
            titleBn: '১. ফ্রেম বাছুন',
            titleEn: '1. Choose Frame',
            descBn: 'জাতীয় দিবস, ইভেন্ট বা পছন্দের ক্যাটাগরি থেকে ফ্রেম সিলেক্ট করুন।',
            descEn: 'Pick from trending events, festivals, or causes.',
        },
        {
            icon: Upload,
            titleBn: '২. ছবি বসান',
            titleEn: '2. Fit Your Photo',
            descBn: 'জুম, রোটেট ও পজিশন ঠিক করে নিন সহজেই।',
            descEn: 'Zoom, rotate, and center your portrait effortlessly.',
        },
        {
            icon: Download,
            titleBn: '৩. HD ডাউনলোড',
            titleEn: '3. Save & Share',
            descBn: '১ ক্লিকে HD PNG ডাউনলোড করে শেয়ার করুন।',
            descEn: 'Download crystal-clear Ultra HD PNG in 1 click.',
        },
    ];

    const slim = section.mobile_compact && template !== 'classic_showcase';

    if (slim) {
        return (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="bg-white border border-slate-200/80 sm:border-emerald-100 rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="text-sm font-black text-slate-900 shrink-0">
                        {sectionHeading(section, language, 'মাত্র ৩ ধাপে তৈরি করুন:', '3 Easy Steps:')}
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:gap-4 flex-1">
                        {steps.map((step) => {
                            const Icon = step.icon;
                            return (
                                <div key={step.titleEn} className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2 bg-emerald-50/70 rounded-xl px-2 py-2.5 sm:px-3 border border-emerald-100">
                                    <span className="w-7 h-7 rounded-lg emerald-gradient text-white flex items-center justify-center shrink-0">
                                        <Icon className="w-3.5 h-3.5" />
                                    </span>
                                    <span className="text-xs font-extrabold text-slate-800 leading-tight">
                                        {language === 'bn' ? step.titleBn : step.titleEn}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="bg-white py-10 border-y border-emerald-100 my-5">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-xl mx-auto space-y-2 mb-7">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3.5 py-1 rounded-full border border-emerald-200">
                        {language === 'bn' ? 'মাত্র ৩টি সহজ ধাপে' : 'Fast & Effortless'}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                        {sectionHeading(section, language, 'কীভাবে ফ্রেম তৈরি করবেন?', 'How It Works')}
                    </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                    {steps.map((step) => {
                        const Icon = step.icon;
                        return (
                            <div key={step.titleEn} className="p-5 rounded-[22px] bg-[#f0fdf4]/70 border border-emerald-100 space-y-2.5 hover:bg-white hover:shadow-card-hover transition-all">
                                <div className="w-11 h-11 mx-auto rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-md shadow-brand-600/20">
                                    <Icon className="w-5 h-5" />
                                </div>
                                <h3 className="text-sm sm:text-base font-black text-slate-900">
                                    {language === 'bn' ? step.titleBn : step.titleEn}
                                </h3>
                                <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
                                    {language === 'bn' ? step.descBn : step.descEn}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

function TutorialVideoCard({ video, language }: { video: TutorialVideoItem; language: string }) {
    const [playing, setPlaying] = useState(false);
    const ytId = extractYoutubeId(video.video_url);
    const posterUrl = video.thumbnail_url || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');
    const title = language === 'bn' ? (video.title_bn || video.title) : video.title;

    return (
        <div className="bg-white rounded-[20px] border border-emerald-100 overflow-hidden shadow-card hover:shadow-card-hover transition-all">
            <div className="aspect-video bg-slate-900 relative overflow-hidden">
                {playing ? (
                    <iframe
                        src={video.video_url + (video.video_url.includes('?') ? '&autoplay=1' : '?autoplay=1')}
                        title={title}
                        className="w-full h-full"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => setPlaying(true)}
                        className="w-full h-full relative group flex items-center justify-center bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900"
                        aria-label={`Play ${title}`}
                    >
                        {posterUrl && (
                            <img
                                src={posterUrl}
                                alt={title}
                                loading="lazy"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
                            />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                        <span className="relative z-10 w-14 h-14 rounded-full bg-brand-600/95 group-hover:bg-brand-500 text-white flex items-center justify-center shadow-xl ring-4 ring-white/25 group-hover:scale-110 transition-all">
                            <Play className="w-6 h-6 fill-white ml-0.5" />
                        </span>
                        {video.duration && (
                            <span className="absolute bottom-2.5 right-2.5 z-10 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-extrabold">
                                {video.duration}
                            </span>
                        )}
                    </button>
                )}
            </div>
            <div className="p-3.5 flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 line-clamp-1">{title}</h3>
                {video.duration && (
                    <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[10px] font-extrabold shrink-0">
                        {video.duration}
                    </span>
                )}
            </div>
        </div>
    );
}

export function CommunityHubSection({
    section,
    template,
    language,
    showCommunityWall,
    visibleCommunityItems,
    communityTab,
    setCommunityTab,
    likedSupporterIds,
    onLikeSupporter,
    onOpenLightbox,
    onImageError,
    tutorialVideos,
    tutorialSectionTitle,
    activePolls,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
    showCommunityWall: boolean;
    visibleCommunityItems: CommunitySupporterItem[];
    communityTab: 'latest' | 'popular';
    setCommunityTab: (tab: 'latest' | 'popular') => void;
    likedSupporterIds: Set<number>;
    onLikeSupporter: (item: CommunitySupporterItem, e?: React.MouseEvent) => void;
    onOpenLightbox: (item: CommunitySupporterItem) => void;
    onImageError: (id: number) => void;
    tutorialVideos: TutorialVideoItem[];
    tutorialSectionTitle?: string;
    activePolls: HomePollItem[];
}) {
    const hasWall = showCommunityWall && visibleCommunityItems.length > 0;
    const hasVideos = tutorialVideos.length > 0;
    const hasPolls = activePolls.length > 0;

    if (!hasWall && !hasVideos && !hasPolls) return null;

    const hubTabs: { key: 'wall' | 'videos' | 'polls'; labelBn: string; labelEn: string; icon: any }[] = [];
    if (hasWall) hubTabs.push({ key: 'wall', labelBn: 'কমিউনিটি ওয়াল', labelEn: 'Community', icon: Sparkles });
    if (hasVideos) hubTabs.push({ key: 'videos', labelBn: 'ভিডিও গাইড', labelEn: 'Tutorials', icon: PlayCircle });
    if (hasPolls) hubTabs.push({ key: 'polls', labelBn: 'পাবলিক পোল', labelEn: 'Polls', icon: Vote });

    const [activeHubTab, setActiveHubTab] = useState<'wall' | 'videos' | 'polls'>(hubTabs[0].key);
    const limit = Math.max(3, Math.min(24, section.item_limit || 6));

    const wallContent = hasWall && (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex bg-emerald-50/80 p-1 rounded-full border border-emerald-100 text-xs font-extrabold">
                    <button
                        type="button"
                        onClick={() => setCommunityTab('latest')}
                        className={`px-3 py-1 rounded-full transition-all ${communityTab === 'latest' ? 'emerald-gradient text-white shadow-2xs' : 'text-slate-600'}`}
                    >
                        {language === 'bn' ? 'সর্বশেষ' : 'Latest'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setCommunityTab('popular')}
                        className={`px-3 py-1 rounded-full transition-all ${communityTab === 'popular' ? 'emerald-gradient text-white shadow-2xs' : 'text-slate-600'}`}
                    >
                        {language === 'bn' ? 'বেশি লাইক' : 'Popular'}
                    </button>
                </div>
                <Link href="/explore" className="text-xs font-extrabold text-brand-700 hover:underline flex items-center gap-1">
                    <span>{language === 'bn' ? 'সব ফ্রেম দেখুন' : 'Explore All'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
                {visibleCommunityItems.slice(0, limit).map((supporter) => {
                    const isLiked = likedSupporterIds.has(supporter.id);
                    return (
                        <div
                            key={supporter.id}
                            onClick={() => onOpenLightbox(supporter)}
                            className="group cursor-pointer rounded-2xl border border-emerald-100 overflow-hidden bg-white hover:border-brand-400 hover:shadow-card-hover transition-all flex flex-col justify-between"
                        >
                            <div className="w-full aspect-square overflow-hidden bg-slate-50 relative">
                                <img
                                    src={supporter.thumb_url || supporter.photo_url}
                                    alt={supporter.supporter_name}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    loading="lazy"
                                    decoding="async"
                                    onError={() => onImageError(supporter.id)}
                                />
                                {supporter.is_featured && (
                                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-black shadow-xs">
                                        ★ সেরা
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={(e) => onLikeSupporter(supporter, e)}
                                    className={`absolute top-1.5 right-1.5 backdrop-blur-xs text-[11px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 transition-all active:scale-90 ${
                                        isLiked ? 'bg-rose-600 text-white shadow-sm' : 'bg-black/55 hover:bg-rose-600 text-white'
                                    }`}
                                >
                                    <Heart className={`w-3 h-3 ${isLiked ? 'fill-white text-white' : 'fill-rose-400 text-rose-400'}`} />
                                    <span>{supporter.likes_count}</span>
                                </button>
                            </div>
                            <div className="p-2.5 bg-white border-t border-emerald-50 space-y-0.5">
                                <div className="font-bold text-xs text-slate-800 truncate flex items-center gap-1">
                                    <User className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                    <span className="truncate">{supporter.supporter_name}</span>
                                </div>
                                <div className="hidden sm:block text-[11px] text-brand-600 font-semibold truncate">{supporter.campaign_title}</div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const videosContent = hasVideos && (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                    {language === 'bn' ? (tutorialSectionTitle || 'ভিডিও দেখতে প্লে বাটনে ট্যাপ করুন (দ্রুত লোডিং)') : 'Tap play to load any tutorial video on demand'}
                </p>
                <Link href="/tutorials" className="text-xs font-extrabold text-brand-700 hover:underline flex items-center gap-1 shrink-0">
                    <span>{language === 'bn' ? 'সকল ভিডিও' : 'All Videos'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {tutorialVideos.slice(0, Math.min(6, limit)).map((v) => (
                    <TutorialVideoCard key={v.id} video={v} language={language} />
                ))}
            </div>
        </div>
    );

    const pollsContent = hasPolls && (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                    {language === 'bn' ? 'চলমান পাবলিক পোল ও মতামতে অংশ নিন' : 'Vote on active community polls'}
                </p>
                <Link href="/polls" className="text-xs font-extrabold text-brand-700 hover:underline flex items-center gap-1 shrink-0">
                    <span>{language === 'bn' ? 'সব পোল' : 'All Polls'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {activePolls.slice(0, Math.min(4, limit)).map((poll) => {
                    const qText = language === 'bn' ? (poll.question_bn || poll.question) : poll.question;
                    return (
                        <Link
                            key={poll.id}
                            href={poll.slug ? `/polls/${poll.slug}` : '/polls'}
                            className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100 hover:border-brand-400 hover:bg-white transition-all flex flex-col justify-between gap-3"
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-brand-700 text-[10px] font-extrabold">
                                        {language === 'bn' ? 'চলমান পোল' : 'Active Poll'}
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-500">
                                        {poll.total_votes} {language === 'bn' ? 'ভোট' : 'votes'}
                                    </span>
                                </div>
                                <h3 className="text-xs sm:text-sm font-black text-slate-900 line-clamp-2">{qText}</h3>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-brand-700">
                                <Vote className="w-3.5 h-3.5" />
                                <span>{language === 'bn' ? 'এখনই ভোট দিন' : 'Vote Now'}</span>
                                <ArrowRight className="w-3 h-3" />
                            </span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );

    if (template === 'classic_showcase') {
        return (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {hasVideos && (
                    <div className="p-5 sm:p-7 rounded-[24px] bg-emerald-50/80 border border-emerald-200/70">
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-2">
                            <PlayCircle className="w-5 h-5 text-brand-600" />
                            <span>{language === 'bn' ? (tutorialSectionTitle || 'ভিডিও টিউটোরিয়াল ও গাইড') : 'Video Tutorials'}</span>
                        </h2>
                        {videosContent}
                    </div>
                )}
                {hasWall && (
                    <div className="p-5 sm:p-7 rounded-[24px] bg-white border border-emerald-100 shadow-card">
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-brand-600" />
                            <span>{language === 'bn' ? 'লাইভ কমিউনিটি ফিড' : 'Live Community Wall'}</span>
                        </h2>
                        {wallContent}
                    </div>
                )}
                {hasPolls && (
                    <div className="p-5 sm:p-7 rounded-[24px] bg-white border border-emerald-100 shadow-card">
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-2">
                            <Vote className="w-5 h-5 text-brand-600" />
                            <span>{language === 'bn' ? 'পাবলিক পোল ও মতামত' : 'Community Polls'}</span>
                        </h2>
                        {pollsContent}
                    </div>
                )}
            </section>
        );
    }

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="p-4 sm:p-7 rounded-[24px] bg-white border border-emerald-100 shadow-card space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg sm:text-2xl font-black text-slate-900">
                            {sectionHeading(section, language, 'কমিউনিটি, ভিডিও ও পোল', 'Community Hub')}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                            {language === 'bn' ? 'ব্যবহারকারীদের তৈরি ছবি, ক্লিক-টু-লোড ভিডিও গাইড ও চলমান পোল এক জায়গায়' : 'Community photos, on-demand tutorials, and active polls'}
                        </p>
                    </div>
                    <div className="inline-flex items-center gap-1 bg-emerald-50/90 p-1 rounded-full border border-emerald-100 overflow-x-auto scrollbar-none">
                        {hubTabs.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeHubTab === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveHubTab(tab.key)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                        active ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 hover:text-brand-700'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{language === 'bn' ? tab.labelBn : tab.labelEn}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {activeHubTab === 'wall' && wallContent}
                {activeHubTab === 'videos' && videosContent}
                {activeHubTab === 'polls' && pollsContent}
            </div>
        </section>
    );
}

export function CreatorCtaSection({
    section,
    language,
    hotline,
    supportEmail,
    whatsappHref,
}: {
    section: HomeSectionConfig;
    language: string;
    hotline: string;
    supportEmail: string;
    whatsappHref: string | null;
}) {
    const compact = section.mobile_compact;

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
            <div className={`relative rounded-[26px] overflow-hidden emerald-gradient text-white shadow-xl ${compact ? 'p-5 sm:p-10' : 'p-7 sm:p-12'}`}>
                <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="max-w-xl space-y-3">
                        <span className="inline-block px-3 py-1 bg-white/15 backdrop-blur-md border border-white/25 rounded-full text-[11px] font-extrabold">
                            {language === 'bn' ? 'ক্রিয়েটর ও PRO মেম্বারশিপ (বিকাশ)' : 'Creators & PRO Plans'}
                        </span>
                        <h2 className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
                            {language === 'en' && section.label_en === 'Creator & PRO CTA Banner'
                                ? 'Start Your Visual Campaign & Go PRO'
                                : sectionHeading(section, language, 'নিজস্ব ফটো ফ্রেম বানান ও বিকাশে PRO চালু করুন', 'Start Your Visual Campaign & Go PRO')}
                        </h2>
                        <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                            {language === 'bn'
                                ? 'স্বচ্ছ PNG ফ্রেম আপলোড করে আয় করুন অথবা বিকাশে PRO নিয়ে ওয়াটারমার্ক-ফ্রি HD কার্ড ও অটো-পোস্ট সুবিধা চালু করুন।'
                                : 'Upload transparent PNG frames, earn revenue share, or upgrade via bKash for watermark-free HD exports & automation.'}
                        </p>
                        <div className="pt-1 flex flex-wrap gap-2.5">
                            <Link
                                href="/campaigns/create"
                                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-white text-brand-700 font-extrabold text-xs sm:text-sm rounded-full shadow-lg hover:bg-emerald-50 active:scale-95 transition-all"
                            >
                                <span>{language === 'bn' ? 'ক্যাম্পেইন শুরু করুন' : 'Create Campaign'}</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                            <Link
                                href="/pricing"
                                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-extrabold text-xs sm:text-sm rounded-full backdrop-blur-md transition-all"
                            >
                                <span>{language === 'bn' ? 'প্রিমিয়াম প্যাকেজ' : 'View Plans'}</span>
                            </Link>
                        </div>
                    </div>

                    <div className="flex flex-wrap lg:flex-col gap-2.5 w-full lg:w-auto lg:min-w-[230px]">
                        {hotline && (
                            <a href={`tel:${hotline}`} className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all flex-1 lg:flex-none">
                                <PhoneCall className="w-4 h-4 text-white shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[10px] text-emerald-200 font-bold leading-none">{language === 'bn' ? 'হটলাইন' : 'Hotline'}</p>
                                    <p className="text-xs font-black text-white truncate mt-0.5">{hotline}</p>
                                </div>
                            </a>
                        )}
                        {supportEmail && (
                            <a href={`mailto:${supportEmail}`} className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all flex-1 lg:flex-none">
                                <Mail className="w-4 h-4 text-white shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[10px] text-emerald-200 font-bold leading-none">{language === 'bn' ? 'ইমেইল' : 'Email'}</p>
                                    <p className="text-xs font-black text-white truncate mt-0.5">{supportEmail}</p>
                                </div>
                            </a>
                        )}
                        {whatsappHref && (
                            <a href={whatsappHref} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all flex-1 lg:flex-none">
                                <MessageCircle className="w-4 h-4 text-white shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[10px] text-emerald-200 font-bold leading-none">WhatsApp</p>
                                    <p className="text-xs font-black text-white truncate mt-0.5">{language === 'bn' ? 'সরাসরি চ্যাট' : 'Chat Now'}</p>
                                </div>
                            </a>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

function billingCycleLabel(cycle: string, durationDays: number, language: string): string {
    if (cycle === 'annual') return language === 'bn' ? 'বার্ষিক (৩৬৫ দিন)' : 'Annual (365d)';
    if (cycle === '15_days') return language === 'bn' ? '১৫ দিন' : '15 Days';
    if (cycle === 'monthly') return language === 'bn' ? 'মাসিক (৩০ দিন)' : 'Monthly (30d)';
    return language === 'bn' ? `${durationDays} দিন` : `${durationDays} Days`;
}

function HomeMiniAvatar({ name, avatarUrl }: { name?: string | null; avatarUrl?: string | null }) {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [avatarUrl]);

    const initial = ((name || '').trim().charAt(0) || '?').toUpperCase();

    return (
        <div className="w-10 h-10 rounded-full emerald-gradient text-white font-black text-sm flex items-center justify-center shrink-0 overflow-hidden">
            {avatarUrl && !failed ? (
                <img
                    src={avatarUrl}
                    alt={name || 'User'}
                    loading="lazy"
                    onError={() => setFailed(true)}
                    className="w-full h-full object-cover"
                />
            ) : (
                initial
            )}
        </div>
    );
}

export function PricingPlansSection({
    section,
    template,
    language,
    plans = [],
    packPricing,
    paymentMethods,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
    plans: SubscriptionPlanItem[];
    packPricing?: PackPricingMap;
    paymentMethods?: PaymentMethodsMap;
}) {
    const [tab, setTab] = useState<'plans' | 'packs'>('plans');
    const limit = Math.max(2, Math.min(6, section.item_limit || 4));
    const visiblePlans = plans.slice(0, limit);
    const swipeOnMobile = section.mobile_compact && template !== 'feature_hub';

    const addonPacks = [
        {
            key: 'voice',
            href: '/news-card/buy-pack?kind=voice',
            titleBn: 'বাংলা AI ভয়েস প্যাক',
            titleEn: 'Bangla AI Voice Pack',
            descBn: 'রিলস ও ভিডিও স্ক্রিপ্টের জন্য ন্যাচারাল বাংলা AI ভয়েস ক্রেডিট।',
            descEn: 'Natural Bangla AI narration credits for news reels and videos.',
            priceFrom: packPricing?.voice_10 ?? 50,
            sampleBn: `১০টি ৳${packPricing?.voice_10 ?? 50} · ২০টি ৳${packPricing?.voice_20 ?? 95} · ৫০টি ৳${packPricing?.voice_50 ?? 225}`,
            sampleEn: `10 for ৳${packPricing?.voice_10 ?? 50} · 20 for ৳${packPricing?.voice_20 ?? 95} · 50 for ৳${packPricing?.voice_50 ?? 225}`,
            tone: 'from-violet-600 to-indigo-600',
            icon: Mic,
        },
        {
            key: 'reel',
            href: '/news-card/buy-pack?kind=reel',
            titleBn: 'রিল ভিডিও এক্সপোর্ট প্যাক',
            titleEn: 'Reel Video Export Pack',
            descBn: 'সাবস্ক্রিপশন ছাড়াই প্রয়োজনমতো MP4 নিউজ রিলস এক্সপোর্ট করুন।',
            descEn: 'Export watermark-free MP4 news reels anytime without a plan.',
            priceFrom: packPricing?.reel_10 ?? 49,
            sampleBn: `১০টি ৳${packPricing?.reel_10 ?? 49} · ৩০টি ৳${packPricing?.reel_30 ?? 129} · ১০০টি ৳${packPricing?.reel_100 ?? 349}`,
            sampleEn: `10 for ৳${packPricing?.reel_10 ?? 49} · 30 for ৳${packPricing?.reel_30 ?? 129} · 100 for ৳${packPricing?.reel_100 ?? 349}`,
            tone: 'from-rose-500 to-orange-500',
            icon: Film,
        },
        {
            key: 'ai',
            href: '/news-card/buy-pack?kind=ai',
            titleBn: 'AI ডিজাইন ক্রেডিট প্যাক',
            titleEn: 'AI Design Credit Pack',
            descBn: 'AI পোস্টার, ব্যাকড্রপ, ক্যাপশন ও হেডলাইন তৈরির এক্সট্রা ক্রেডিট।',
            descEn: 'Extra credits for AI posters, backdrops, headlines & captions.',
            priceFrom: packPricing?.ai_50 ?? 29,
            sampleBn: `৫০টি ৳${packPricing?.ai_50 ?? 29} · ২০০টি ৳${packPricing?.ai_200 ?? 99} · ৫০০টি ৳${packPricing?.ai_500 ?? 199}`,
            sampleEn: `50 for ৳${packPricing?.ai_50 ?? 29} · 200 for ৳${packPricing?.ai_200 ?? 99} · 500 for ৳${packPricing?.ai_500 ?? 199}`,
            tone: 'from-emerald-600 to-teal-600',
            icon: Sparkles,
        },
    ];

    const methodBadges = [
        { key: 'bkash', label: 'bKash', active: paymentMethods?.bkash ?? true, className: 'bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 border-pink-200 dark:border-pink-800' },
        { key: 'nagad', label: 'Nagad', active: paymentMethods?.nagad ?? true, className: 'bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800' },
        { key: 'rocket', label: 'Rocket', active: paymentMethods?.rocket ?? true, className: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' },
        { key: 'sslcommerz', label: 'Card / SSL', active: Boolean(paymentMethods?.sslcommerz), className: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800' },
        { key: 'wallet', label: language === 'bn' ? 'ওয়ালেট' : 'Wallet', active: paymentMethods?.wallet ?? true, className: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
        { key: 'manual', label: language === 'bn' ? 'ম্যানুয়াল TrxID' : 'Manual TrxID', active: Boolean(paymentMethods?.manual), className: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
    ].filter((m) => m.active);

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                <div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-extrabold mb-1.5">
                        <Crown className="w-3 h-3 text-amber-500" />
                        <span>{language === 'bn' ? 'স্বচ্ছ মূল্য ও ইনস্ট্যান্ট অ্যাক্টিভেশন' : 'Transparent Pricing'}</span>
                    </span>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">
                        {sectionHeading(section, language, 'প্রাইসিং, প্যাকেজ ও অ্যাড-অন প্যাক', 'Pricing Plans & Add-on Packs')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {language === 'bn'
                            ? 'ফ্রি দিয়ে শুরু করুন অথবা প্রয়োজন অনুযায়ী সাশ্রয়ী PRO প্ল্যান ও ক্রেডিট প্যাক নিন।'
                            : 'Start free or upgrade with flexible plans and pay-as-you-go credit packs.'}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <div
                        role="tablist"
                        aria-label={language === 'bn' ? 'প্রাইসিং ট্যাব' : 'Pricing Tabs'}
                        className="inline-flex rounded-full bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-1 shadow-2xs"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'plans'}
                            onClick={() => setTab('plans')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                                tab === 'plans' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            {language === 'bn' ? 'প্যাকেজ প্ল্যান' : 'Plans'}
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'packs'}
                            onClick={() => setTab('packs')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                                tab === 'packs' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            {language === 'bn' ? 'অ্যাড-অন প্যাক' : 'Add-on Packs'}
                        </button>
                    </div>
                </div>
            </div>

            {tab === 'plans' ? (
                visiblePlans.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                            {language === 'bn'
                                ? 'সকল ফ্রি ও প্রিমিয়াম প্যাকেজ দেখতে প্রাইসিং পেজে যান।'
                                : 'Visit the Pricing page to explore all free and PRO plans.'}
                        </p>
                        <Link href="/pricing" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                            <span>{language === 'bn' ? 'প্রাইসিং দেখুন' : 'View Pricing'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                ) : (
                    <div
                        className={
                            swipeOnMobile
                                ? 'flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-3.5 overflow-x-auto md:overflow-visible snap-x snap-mandatory scrollbar-none pb-2 [-webkit-overflow-scrolling:touch]'
                                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
                        }
                    >
                        {visiblePlans.map((plan) => (
                            <div
                                key={plan.id}
                                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                                    plan.is_popular
                                        ? 'bg-gradient-to-b from-emerald-50/90 to-white dark:from-emerald-950/50 dark:to-slate-900 border-brand-500 shadow-card ring-1 ring-emerald-500/20'
                                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-brand-300 shadow-xs'
                                } ${swipeOnMobile ? 'min-w-[80%] sm:min-w-[48%] md:min-w-0 snap-start' : ''}`}
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                                                {language === 'bn' ? plan.name_bn : plan.name}
                                            </h3>
                                            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                                {billingCycleLabel(plan.billing_cycle, plan.duration_days, language)}
                                            </p>
                                        </div>
                                        {plan.is_popular && (
                                            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shrink-0">
                                                {language === 'bn' ? 'জনপ্রিয়' : 'Popular'}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-baseline gap-1">
                                        <span className="text-2xl sm:text-3xl font-black text-brand-700 dark:text-emerald-400">
                                            ৳{Math.round(plan.price).toLocaleString('en-US')}
                                        </span>
                                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                            / {plan.duration_days} {language === 'bn' ? 'দিন' : 'days'}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                        {plan.reel_limit > 0 && (
                                            <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[10px] font-extrabold border border-rose-100 dark:border-rose-900">
                                                {plan.reel_limit >= 9999
                                                    ? language === 'bn' ? 'আনলিমিটেড রিল' : 'Unlimited Reels'
                                                    : language === 'bn' ? `${plan.reel_limit}টি রিল` : `${plan.reel_limit} Reels`}
                                            </span>
                                        )}
                                        {plan.ai_voice_limit > 0 && (
                                            <span className="px-2 py-0.5 rounded-md bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 text-[10px] font-extrabold border border-violet-100 dark:border-violet-900">
                                                {language === 'bn' ? `${plan.ai_voice_limit}টি AI ভয়েস` : `${plan.ai_voice_limit} AI Voices`}
                                            </span>
                                        )}
                                    </div>

                                    <ul className="space-y-1.5 pt-1">
                                        {(plan.features || []).slice(0, 4).map((feat, i) => (
                                            <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                                <span className="line-clamp-2">{feat}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <Link
                                    href="/pricing"
                                    className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                                        plan.is_popular
                                            ? 'emerald-gradient text-white shadow-sm hover:opacity-95'
                                            : 'bg-slate-900 dark:bg-slate-800 hover:bg-brand-700 text-white'
                                    }`}
                                >
                                    <span>{language === 'bn' ? 'প্ল্যানটি বেছে নিন' : 'Choose Plan'}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        ))}
                    </div>
                )
            ) : (
                <div
                    className={
                        swipeOnMobile
                            ? 'flex md:grid md:grid-cols-3 gap-3.5 overflow-x-auto md:overflow-visible snap-x snap-mandatory scrollbar-none pb-2 [-webkit-overflow-scrolling:touch]'
                            : 'grid grid-cols-1 md:grid-cols-3 gap-3.5'
                    }
                >
                    {addonPacks.map((pack) => {
                        const Icon = pack.icon;
                        return (
                            <div
                                key={pack.key}
                                className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 shadow-xs ${
                                    swipeOnMobile ? 'min-w-[82%] md:min-w-0 snap-start' : ''
                                }`}
                            >
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${pack.tone} text-white flex items-center justify-center shadow-sm`}>
                                            <Icon className="w-5 h-5" />
                                        </span>
                                        <span className="text-xs font-black text-brand-700 dark:text-emerald-400">
                                            {language === 'bn' ? `শুরু ৳${pack.priceFrom}` : `From ৳${pack.priceFrom}`}
                                        </span>
                                    </div>
                                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                                        {language === 'bn' ? pack.titleBn : pack.titleEn}
                                    </h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {language === 'bn' ? pack.descBn : pack.descEn}
                                    </p>
                                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 rounded-xl px-3 py-1.5">
                                        {language === 'bn' ? pack.sampleBn : pack.sampleEn}
                                    </p>
                                </div>
                                <Link
                                    href={pack.href}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold hover:opacity-95"
                                >
                                    <span>{language === 'bn' ? 'প্যাক কিনুন' : 'Buy Pack'}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Payment Trust Strip */}
            <div className="mt-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                        <CreditCard className="w-3.5 h-3.5 text-brand-600 dark:text-emerald-400" />
                        <span>{language === 'bn' ? 'নিরাপদ পেমেন্ট:' : 'Payments:'}</span>
                    </span>
                    {methodBadges.map((m) => (
                        <span key={m.key} className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${m.className}`}>
                            {m.label}
                        </span>
                    ))}
                </div>
                <Link
                    href="/pricing"
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-700 dark:text-emerald-400 hover:underline shrink-0"
                >
                    <span>{language === 'bn' ? 'সব প্ল্যান ও বিস্তারিত তুলনা' : 'Compare all plans'}</span>
                    <ChevronRight className="w-4 h-4" />
                </Link>
            </div>
        </section>
    );
}

export function AutomationAiSuiteSection({
    section,
    template,
    language,
}: {
    section: HomeSectionConfig;
    template: HomeLayoutTemplate;
    language: string;
}) {
    const items = [
        {
            href: '/ai-voice',
            titleBn: 'বাংলা AI ভয়েস স্টুডিও',
            titleEn: 'Bangla AI Voice Studio',
            descBn: 'খবরের লিংক বা স্ক্রিপ্ট দিয়ে রিলসের জন্য স্পষ্ট বাংলা ভয়েস তৈরি করুন।',
            descEn: 'Turn news links or scripts into natural Bangla voiceovers for reels.',
            badgeBn: 'AI অডিও',
            icon: Mic,
            tone: 'from-violet-600 to-purple-600',
        },
        {
            href: '/bots',
            titleBn: 'Telegram ও WhatsApp বট',
            titleEn: 'Telegram & WhatsApp Bots',
            descBn: 'চ্যাটে খবরের লিংক পাঠিয়েই সাথে সাথে ব্র্যান্ডেড ফটোকার্ড তৈরি ও পোস্ট করুন।',
            descEn: 'Send a news link in chat to generate & auto-publish cards instantly.',
            badgeBn: '২-ওয়ে বট',
            icon: Bot,
            tone: 'from-sky-500 to-blue-600',
        },
        {
            href: '/monitor',
            titleBn: 'নিউজরুম লাইভ মনিটর',
            titleEn: 'Newsroom Live Monitor',
            descBn: 'তাজা ব্রেকিং নিউজ এক স্ক্রিনে দেখে ১ ক্লিকে কার্ড ও রিলস বানান।',
            descEn: 'Track breaking news feeds live and turn headlines into cards in 1 click.',
            badgeBn: 'রিয়েল-টাইম',
            icon: Radio,
            tone: 'from-rose-500 to-red-600',
        },
        {
            href: '/bulk-studio',
            titleBn: 'বাল্ক সার্টিফিকেট ও আইডি স্টুডিও',
            titleEn: 'Bulk Certificate & ID Studio',
            descBn: 'CSV/তালিকা দিয়ে একসাথে শত শত সার্টিফিকেট, আইডি কার্ড ও ফ্রেম তৈরি করুন।',
            descEn: 'Generate hundreds of certificates, ID cards & frames in one batch.',
            badgeBn: 'ব্যাচ প্রসেস',
            icon: Layers,
            tone: 'from-amber-500 to-orange-500',
        },
        {
            href: '/checker',
            titleBn: 'ফ্রি নিউজ সাইট চেকার',
            titleEn: 'Free News Site Checker',
            descBn: 'যেকোনো নিউজ ওয়েবসাইটের স্পিড, SEO, SSL ও টেকনিক্যাল রিপোর্ট দেখুন।',
            descEn: 'Instant speed, SEO, SSL & technical audit report for news sites.',
            badgeBn: '১০০% ফ্রি',
            icon: ShieldCheck,
            tone: 'from-emerald-600 to-teal-600',
        },
        {
            href: '/news-card/api-docs',
            secondaryHref: '/news-card/wordpress-plugin/download',
            secondaryLabelBn: 'WP প্লাগইন',
            secondaryLabelEn: 'WP Plugin',
            titleBn: 'WordPress প্লাগইন ও REST API',
            titleEn: 'WordPress Plugin & REST API',
            descBn: 'নিজের ওয়েবসাইটে অটো ফটোকার্ড ইন্টিগ্রেশন, ওয়েবহুক ও ডেভেলপার API ডকস।',
            descEn: 'Auto-generate photocards directly from WordPress or REST API webhooks.',
            badgeBn: 'ডেভেলপার',
            icon: Code2,
            tone: 'from-slate-700 to-slate-900',
        },
    ].slice(0, Math.max(2, Math.min(6, section.item_limit || 6)));

    const swipeOnMobile = section.mobile_compact && template !== 'feature_hub';

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="flex items-end justify-between gap-3 mb-4">
                <div>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">
                        {sectionHeading(section, language, 'AI ভয়েস, বট ও অ্যাডভান্সড টুলস', 'AI Voice, Bots & Pro Suite')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {language === 'bn'
                            ? 'নিউজ পোর্টাল, এজেন্সি ও ক্রিয়েটরদের জন্য সময় বাঁচানো অটোমেশন স্টুডিও।'
                            : 'Time-saving automation suites built for newsrooms, agencies & creators.'}
                    </p>
                </div>
            </div>

            <div
                className={
                    swipeOnMobile
                        ? 'flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-x-auto md:overflow-visible snap-x snap-mandatory scrollbar-none pb-2 [-webkit-overflow-scrolling:touch]'
                        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5'
                }
            >
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div
                            key={item.href}
                            className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 hover:border-brand-400 hover:shadow-card transition-all flex flex-col justify-between gap-3.5 ${
                                swipeOnMobile ? 'min-w-[80%] sm:min-w-[52%] md:min-w-0 snap-start' : ''
                            }`}
                        >
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.tone} text-white flex items-center justify-center shadow-sm`}>
                                        <Icon className="w-5 h-5" />
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-extrabold">
                                        {item.badgeBn}
                                    </span>
                                </div>
                                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug">
                                    {language === 'bn' ? item.titleBn : item.titleEn}
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                                    {language === 'bn' ? item.descBn : item.descEn}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <Link
                                    href={item.href}
                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold hover:opacity-95"
                                >
                                    <span>{language === 'bn' ? 'চালু করুন' : 'Open'}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                                {item.secondaryHref && (
                                    <a
                                        href={item.secondaryHref}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-700 text-xs font-bold border border-slate-200 dark:border-slate-700"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>{language === 'bn' ? item.secondaryLabelBn : item.secondaryLabelEn}</span>
                                    </a>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

export function CreatorsResourcesPreviewSection({
    section,
    language,
    topCreators = [],
    topXpMembers = [],
    recentResources = [],
}: {
    section: HomeSectionConfig;
    language: string;
    topCreators: HomeCreatorItem[];
    topXpMembers: HomeXpMemberItem[];
    recentResources: HomeResourceItem[];
}) {
    const defaultTab: 'creators' | 'xp' | 'resources' =
        topCreators.length > 0 ? 'creators' : topXpMembers.length > 0 ? 'xp' : 'resources';
    const [activeTab, setActiveTab] = useState<'creators' | 'xp' | 'resources'>(defaultTab);
    const limit = Math.max(2, Math.min(6, section.item_limit || 4));

    if (topCreators.length === 0 && topXpMembers.length === 0 && recentResources.length === 0) {
        return null;
    }

    const viewAllHref =
        activeTab === 'xp' ? '/creators?tab=xp' : activeTab === 'resources' ? '/design-resources' : '/creators';

    return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                <div>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">
                        {sectionHeading(section, language, 'টপ ক্রিয়েটর, XP ও রিসোর্স হাব', 'Top Creators, XP & Resources')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {language === 'bn'
                            ? 'সেরা ডিজাইনারদের ফলো করুন, XP লিডারবোর্ডে এগিয়ে থাকুন ও রেডি রিসোর্স নিন।'
                            : 'Follow top designers, climb the XP leaderboard & download ready design assets.'}
                    </p>
                </div>
                <Link
                    href={viewAllHref}
                    className="text-xs font-extrabold text-brand-700 dark:text-emerald-400 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-700 rounded-full px-3.5 py-1.5 inline-flex items-center gap-1 hover:bg-emerald-50 dark:hover:bg-slate-800 shrink-0"
                >
                    <span>{language === 'bn' ? 'সব দেখুন' : 'View All'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </Link>
            </div>

            <div
                role="tablist"
                aria-label={language === 'bn' ? 'কমিউনিটি প্রিভিউ ট্যাব' : 'Community preview tabs'}
                className="inline-flex rounded-full bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-1 shadow-2xs mb-4 gap-1 flex-wrap"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'creators'}
                    onClick={() => setActiveTab('creators')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                        activeTab === 'creators' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
                    }`}
                >
                    <Award className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'টপ ক্রিয়েটর' : 'Top Creators'}</span>
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'xp'}
                    onClick={() => setActiveTab('xp')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                        activeTab === 'xp' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
                    }`}
                >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'XP লিডারবোর্ড' : 'XP Board'}</span>
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'resources'}
                    onClick={() => setActiveTab('resources')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                        activeTab === 'resources' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
                    }`}
                >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'ডিজাইন রিসোর্স' : 'Resources'}</span>
                </button>
            </div>

            {activeTab === 'creators' && (
                topCreators.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                        {language === 'bn' ? 'শীঘ্রই টপ ক্রিয়েটরদের তালিকা যুক্ত হবে।' : 'Top creators will appear here soon.'}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {topCreators.slice(0, limit).map((c) => {
                            const content = (
                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 p-4 space-y-3 transition-all h-full">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <HomeMiniAvatar name={c.name} avatarUrl={c.avatar_url} />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1 min-w-0">
                                                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{c.name}</span>
                                                {c.is_verified && <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                                            </div>
                                            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                                                {c.username ? `@${c.username} · ` : ''}#{c.rank}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                                        <div>
                                            <p className="text-xs font-black text-slate-900 dark:text-white">{c.campaigns_count.toLocaleString('en-US')}</p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">{language === 'bn' ? 'ডিজাইন' : 'Frames'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-black text-slate-900 dark:text-white">{c.supporters_sum.toLocaleString('en-US')}</p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">{language === 'bn' ? 'ব্যবহার' : 'Uses'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-black text-slate-900 dark:text-white flex items-center justify-center gap-0.5">
                                                <Users className="w-3 h-3 text-brand-600 dark:text-emerald-400" />
                                                {c.followers_count.toLocaleString('en-US')}
                                            </p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">{language === 'bn' ? 'ফলোয়ার' : 'Followers'}</p>
                                        </div>
                                    </div>
                                </div>
                            );
                            const href = profileHref(c);
                            return href ? (
                                <Link key={c.id} href={href} className="block">{content}</Link>
                            ) : (
                                <div key={c.id}>{content}</div>
                            );
                        })}
                    </div>
                )
            )}

            {activeTab === 'xp' && (
                topXpMembers.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                        {language === 'bn' ? 'এখনো XP লিডারবোর্ড তৈরি হয়নি।' : 'No XP leaders yet.'}
                    </div>
                ) : (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                        {topXpMembers.slice(0, limit).map((m) => {
                            const rowBody = (
                                <div className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                                            m.rank === 1 ? 'bg-amber-400 text-slate-950' : m.rank === 2 ? 'bg-slate-200 text-slate-800' : m.rank === 3 ? 'bg-orange-200 text-orange-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                        }`}>
                                            #{m.rank}
                                        </span>
                                        <HomeMiniAvatar name={m.name} avatarUrl={m.avatar_url} />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1">
                                                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{m.name}</span>
                                                {m.is_verified && <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                {m.username ? `@${m.username} · ` : ''}Lv.{m.user_level} {m.level_title_bn} · {m.badges_count} {language === 'bn' ? 'ব্যাজ' : 'badges'}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-black shrink-0">
                                        <Zap className="w-3 h-3 text-amber-500" />
                                        {m.lifetime_xp.toLocaleString('en-US')} XP
                                    </span>
                                </div>
                            );
                            const href = profileHref(m);
                            return href ? (
                                <Link key={m.id} href={href} className="block">{rowBody}</Link>
                            ) : (
                                <div key={m.id}>{rowBody}</div>
                            );
                        })}
                    </div>
                )
            )}

            {activeTab === 'resources' && (
                recentResources.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                        {language === 'bn' ? 'ডিজাইন রিসোর্স দেখতে রিসোর্স হাবে ভিজিট করুন।' : 'Visit Design Resources Hub to browse assets.'}
                    </div>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {recentResources.slice(0, limit).map((r) => {
                            const creatorUrl = profileHref(r.creator);
                            return (
                                <div
                                    key={r.id}
                                    className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-brand-400 overflow-hidden transition-all flex flex-col"
                                >
                                    <Link href={`/design-resources/${r.slug}`} className="block">
                                        <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                                            {(r.thumb_url || r.preview_url) ? (
                                                <img
                                                    src={r.thumb_url || r.preview_url || ''}
                                                    alt={language === 'bn' ? r.title_bn : r.title}
                                                    loading="lazy"
                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-400">
                                                    <FolderOpen className="w-8 h-8" />
                                                </div>
                                            )}
                                            <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                r.is_premium ? 'bg-amber-400 text-slate-950' : 'bg-emerald-600 text-white'
                                            }`}>
                                                {r.is_premium ? `PRO ৳${Math.round(r.price)}` : language === 'bn' ? 'ফ্রি' : 'FREE'}
                                            </span>
                                        </div>
                                        <div className="px-3 pt-3 pb-1">
                                            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-1 group-hover:text-brand-700 dark:group-hover:text-emerald-400">
                                                {language === 'bn' ? r.title_bn : r.title}
                                            </h3>
                                        </div>
                                    </Link>
                                    <div className="px-3 pb-3 mt-auto space-y-1">
                                        {r.creator?.name && creatorUrl && (
                                            <Link
                                                href={creatorUrl}
                                                className="text-[10px] font-bold text-brand-700 dark:text-emerald-400 hover:underline truncate block"
                                            >
                                                {r.creator.name}
                                            </Link>
                                        )}
                                        <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase flex items-center justify-between gap-1">
                                            <span>{r.file_format}</span>
                                            <span className="inline-flex items-center gap-0.5">
                                                <Download className="w-3 h-3" /> {r.downloads_count.toLocaleString('en-US')}
                                            </span>
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )
            )}
        </section>
    );
}
