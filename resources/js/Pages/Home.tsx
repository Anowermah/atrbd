import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import CampaignCard, { CampaignData } from '@/Components/CampaignCard';
import HeroEventSlider, { HeroSlideData } from '@/Components/HeroEventSlider';
import AdSlot from '@/Components/AdSlot';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Search, Sparkles, Flame, Star, ArrowRight,
    Upload, Download, HeartHandshake, Flag, GraduationCap, Cpu,
    Trophy, Briefcase, ChevronRight, Compass, Heart,
    Camera, User, Scissors, PlayCircle, Newspaper, PhoneCall, Mail, MessageCircle, Clock, X, Share2, Check
} from 'lucide-react';

interface CategoryData {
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
    likes_count: number;
    is_featured?: boolean;
    campaign_title: string;
    campaign_slug: string;
    time_ago: string;
    time_ago_en?: string;
    created_ts?: number;
}

interface HomeProps {
    categories: CategoryData[];
    trendingCampaigns: CampaignData[];
    featuredCampaigns: CampaignData[];
    recentCampaigns: CampaignData[];
    editorsChoiceCampaigns?: CampaignData[];
    tutorialVideos?: { id: number; title: string; title_bn?: string; video_url: string; duration?: string }[];
    tutorialSectionTitle?: string;
    heroSlides?: HeroSlideData[];
    communitySupporters?: CommunitySupporterItem[];
    homeConfig?: {
        primary_section: 'latest' | 'trending';
        latest_limit: number;
        show_latest: boolean;
        show_trending: boolean;
        show_featured: boolean;
        show_editors_choice: boolean;
        show_community_wall: boolean;
    };
    stats: {
        totalSupporters: number;
        totalCampaigns: number;
    };
}

export default function Home({
    categories = [],
    trendingCampaigns = [],
    featuredCampaigns = [],
    recentCampaigns = [],
    editorsChoiceCampaigns = [],
    tutorialVideos = [],
    tutorialSectionTitle,
    heroSlides = [],
    communitySupporters = [],
    homeConfig,
    stats,
}: HomeProps) {
    const { platform_settings } = usePage().props as any;
    const { language, t } = useLanguage();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [latestCatFilter, setLatestCatFilter] = useState<string>('all');
    const [communityTab, setCommunityTab] = useState<'latest' | 'popular'>('latest');
    const [communityItems, setCommunityItems] = useState<CommunitySupporterItem[]>(communitySupporters);
    const [likedSupporterIds, setLikedSupporterIds] = useState<Set<number>>(() => {
        if (typeof window === 'undefined') return new Set();
        try {
            const raw = localStorage.getItem('atrbd_liked_supporters');
            return raw ? new Set(JSON.parse(raw)) : new Set();
        } catch {
            return new Set();
        }
    });
    const [brokenSupporterIds, setBrokenSupporterIds] = useState<Set<number>>(new Set());
    const [lightboxSupporter, setLightboxSupporter] = useState<CommunitySupporterItem | null>(null);
    const [lightboxCopied, setLightboxCopied] = useState(false);

    const visibleCommunityItems = (() => {
        const clean = communityItems.filter((s) => !brokenSupporterIds.has(s.id));
        if (communityTab === 'popular') {
            return [...clean].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
        }
        return clean;
    })();

    const handleLikeCommunityPhoto = async (item: CommunitySupporterItem, e?: React.MouseEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (likedSupporterIds.has(item.id) || !item.campaign_id) return;

        const nextLiked = new Set(likedSupporterIds);
        nextLiked.add(item.id);
        setLikedSupporterIds(nextLiked);
        try {
            localStorage.setItem('atrbd_liked_supporters', JSON.stringify(Array.from(nextLiked)));
        } catch {}

        setCommunityItems((prev) =>
            prev.map((s) => (s.id === item.id ? { ...s, likes_count: (s.likes_count || 0) + 1 } : s))
        );
        if (lightboxSupporter?.id === item.id) {
            setLightboxSupporter((prev) => (prev ? { ...prev, likes_count: (prev.likes_count || 0) + 1 } : null));
        }

        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch(`/campaigns/${item.campaign_id}/supporters/${item.id}/like`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data && typeof data.likes_count === 'number') {
                setCommunityItems((prev) =>
                    prev.map((s) => (s.id === item.id ? { ...s, likes_count: data.likes_count } : s))
                );
                if (lightboxSupporter?.id === item.id) {
                    setLightboxSupporter((prev) => (prev ? { ...prev, likes_count: data.likes_count } : null));
                }
            }
        } catch {}
    };

    const cfg = {
        primary_section: homeConfig?.primary_section || 'latest',
        latest_limit: homeConfig?.latest_limit || 8,
        show_latest: homeConfig?.show_latest !== false,
        show_trending: homeConfig?.show_trending !== false,
        show_featured: homeConfig?.show_featured !== false,
        show_editors_choice: homeConfig?.show_editors_choice !== false,
        show_community_wall: homeConfig?.show_community_wall !== false,
    };

    const filteredLatestCampaigns = (
        latestCatFilter === 'all'
            ? recentCampaigns
            : recentCampaigns.filter((c) => c.category?.slug === latestCatFilter)
    ).slice(0, cfg.latest_limit);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.visit(`/explore?search=${encodeURIComponent(searchTerm)}&category=${selectedCategory}`);
    };

    const getCategoryIcon = (iconName: string) => {
        switch (iconName) {
            case 'Flag':
                return <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 flex items-center justify-center"><Flag className="w-5 h-5" /></div>;
            case 'GraduationCap':
                return <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/70 flex items-center justify-center"><GraduationCap className="w-5 h-5" /></div>;
            case 'Cpu':
                return <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 ring-1 ring-teal-200/70 flex items-center justify-center"><Cpu className="w-5 h-5" /></div>;
            case 'HeartHandshake':
                return <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-brand-600 ring-1 ring-emerald-200/70 flex items-center justify-center"><HeartHandshake className="w-5 h-5" /></div>;
            case 'Trophy':
                return <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 flex items-center justify-center"><Trophy className="w-5 h-5" /></div>;
            default:
                return <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-brand-600 ring-1 ring-emerald-200/70 flex items-center justify-center"><Briefcase className="w-5 h-5" /></div>;
        }
    };

    // Build 4 staggered hero collage cards from newest live campaigns first (fallback to default PNGs)
    const collageSeen = new Set<number>();
    const collagePool: CampaignData[] = [];
    for (const item of [...recentCampaigns, ...trendingCampaigns, ...featuredCampaigns]) {
        if (item && !collageSeen.has(item.id)) {
            collageSeen.add(item.id);
            collagePool.push(item);
        }
    }
    const collageItems = [0, 1, 2, 3].map((idx) => {
        const item = collagePool[idx];
        const fallbackImgs = [
            '/storage/frames/bangladesh-independence.png',
            '/storage/frames/graduation-2026.png',
            '/storage/frames/bangladesh-independence.png',
            '/storage/frames/graduation-2026.png',
        ];
        const raw = item?.thumb_url || item?.thumbnail_url || item?.frame_url || fallbackImgs[idx];
        const src = raw.startsWith('http') || raw.startsWith('/') ? raw : '/' + raw;
        return {
            title: item ? (language === 'bn' && item.title_bn ? item.title_bn : item.title) : 'Popular Frame',
            slug: item?.slug || null,
            src,
            views: item?.views_count || item?.supporters_count || 0,
        };
    });

    const hotline = platform_settings?.contact_phone || platform_settings?.social_whatsapp || '';
    const supportEmail = platform_settings?.contact_email || '';
    const whatsappHref = platform_settings?.social_whatsapp
        ? (platform_settings.social_whatsapp.startsWith('http')
            ? platform_settings.social_whatsapp
            : `https://wa.me/${platform_settings.social_whatsapp.replace(/[^0-9]/g, '')}`)
        : null;

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'ফটো ফ্রেম ও নিউজ কার্ড প্ল্যাটফর্ম' : 'Visual Campaign & Photo Card Platform'} />

            {/* HERO SECTION / DYNAMIC EVENT CAROUSEL */}
            {platform_settings?.hero_slider_enabled !== false &&
                platform_settings?.hero_slider_enabled !== '0' &&
                platform_settings?.hero_slider_enabled !== 'false' &&
                heroSlides && heroSlides.length > 0 ? (
                <HeroEventSlider
                    slides={heroSlides}
                    autoplay={platform_settings?.hero_slider_autoplay !== false && platform_settings?.hero_slider_autoplay !== '0' && platform_settings?.hero_slider_autoplay !== 'false'}
                    interval={Number(platform_settings?.hero_slider_interval) || 5}
                    fallbackSettings={platform_settings}
                />
            ) : (
                <section className="relative overflow-hidden pt-10 pb-16 lg:pt-14 lg:pb-20 bg-gradient-to-b from-white via-[#f0fdf4] to-[#f0fdf4]">
                    <div className="absolute -top-24 right-0 w-[520px] h-[520px] bg-emerald-200/35 blur-3xl rounded-full -z-10 pointer-events-none" />
                    <div className="absolute bottom-0 -left-24 w-[420px] h-[420px] bg-teal-200/25 blur-3xl rounded-full -z-10 pointer-events-none" />

                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                            {/* Left Hero Copy */}
                            <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
                                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-100/80 text-brand-700 text-xs font-extrabold border border-emerald-200 shadow-2xs">
                                    <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                                    <span>{platform_settings?.hero_badge || (language === 'bn' ? 'বাংলাদেশের প্রিমিয়াম ফটো ফ্রেম ও নিউজ কার্ড প্ল্যাটফর্ম' : t('trustedBy'))}</span>
                                </div>

                                <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-black text-slate-900 tracking-tight leading-[1.2]">
                                    {platform_settings?.hero_title || t('heroTitle')}
                                </h1>

                                <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                                    {platform_settings?.hero_subtitle || t('heroSubtitle')}
                                </p>

                                {/* Primary Action Buttons */}
                                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1">
                                    <Link
                                        href="/explore"
                                        className="px-6 py-3 text-xs sm:text-sm font-extrabold text-white emerald-gradient hover:opacity-95 rounded-full shadow-lg shadow-brand-600/25 active:scale-95 transition-all flex items-center gap-2"
                                    >
                                        <span>{platform_settings?.hero_cta_text || (language === 'bn' ? 'সব ফ্রেম দেখুন' : t('exploreCampaigns'))}</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </Link>

                                    <Link
                                        href="/news-card"
                                        className="px-5 py-3 text-xs sm:text-sm font-extrabold text-brand-700 bg-white hover:bg-brand-50 border border-emerald-200 rounded-full shadow-xs active:scale-95 transition-all flex items-center gap-1.5"
                                    >
                                        <Newspaper className="w-4 h-4 text-brand-600" />
                                        <span>{language === 'bn' ? 'নিউজ কার্ড বানান' : 'News Card Maker'}</span>
                                    </Link>

                                    <Link
                                        href="/remove-bg"
                                        className="px-4 py-3 text-xs font-bold text-slate-700 bg-white/80 hover:bg-white border border-slate-200 rounded-full active:scale-95 transition-all flex items-center gap-1.5"
                                    >
                                        <Scissors className="w-3.5 h-3.5 text-brand-600" />
                                        <span>{language === 'bn' ? 'ব্যাকগ্রাউন্ড রিমুভার' : 'BG Remover'}</span>
                                    </Link>
                                </div>

                                {/* Live Trust Metrics Strip */}
                                <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-2.5 text-xs font-bold text-slate-600">
                                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-emerald-100 shadow-2xs">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                        {(stats?.totalCampaigns || 0).toLocaleString()}+ {language === 'bn' ? 'রেডি ফ্রেম' : 'Ready Frames'}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-emerald-100 shadow-2xs">
                                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                                        {(stats?.totalSupporters || 0).toLocaleString()}+ {language === 'bn' ? 'ডাউনলোড' : 'Downloads'}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-emerald-100 shadow-2xs">
                                        <span className="w-2 h-2 rounded-full bg-teal-500" />
                                        {language === 'bn' ? 'HD কোয়ালিটি' : 'Ultra HD PNG'}
                                    </span>
                                </div>
                            </div>

                            {/* Right Staggered 2×2 Hero Collage (PhotocardBD Style) */}
                            <div className="lg:col-span-6">
                                <div className="grid grid-cols-2 gap-3.5 sm:gap-4 max-w-md mx-auto lg:max-w-none">
                                    {collageItems.map((card, i) => {
                                        const cardInner = (
                                            <div className={`group bg-white rounded-[22px] p-2.5 border border-emerald-100 shadow-card hover:shadow-card-hover transition-all duration-300 ${i % 2 === 1 ? 'sm:translate-y-5' : ''}`}>
                                                <div className="aspect-square rounded-[16px] bg-brand-50/70 overflow-hidden relative flex items-center justify-center p-2 border border-emerald-100/60">
                                                    <img
                                                        src={card.src}
                                                        alt={card.title}
                                                        loading={i < 2 ? 'eager' : 'lazy'}
                                                        decoding="async"
                                                        fetchPriority={i === 0 ? 'high' : 'auto'}
                                                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-sm"
                                                        onError={(e) => { (e.currentTarget as HTMLElement).style.opacity = '0.2'; }}
                                                    />
                                                    {card.views > 0 && (
                                                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/90 text-white text-[10px] font-extrabold shadow-xs">
                                                            <Flame className="w-2.5 h-2.5 fill-white" />
                                                            {card.views.toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] sm:text-xs font-extrabold text-slate-800 line-clamp-1 mt-2 px-1 group-hover:text-brand-600 transition-colors">
                                                    {card.title}
                                                </p>
                                            </div>
                                        );
                                        return card.slug ? (
                                            <Link key={i} href={`/campaigns/${card.slug}`}>{cardInner}</Link>
                                        ) : (
                                            <div key={i}>{cardInner}</div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* FLOATING SEARCH BAR */}
            <section className="max-w-4xl mx-auto px-4 -mt-6 sm:-mt-7 relative z-30">
                <form
                    onSubmit={handleSearchSubmit}
                    className="bg-white rounded-3xl sm:rounded-full shadow-card border border-emerald-200/80 p-2 flex flex-col sm:flex-row items-center gap-2"
                >
                    <div className="flex-1 flex items-center gap-3 px-3.5 w-full">
                        <Search className="w-4 h-4 text-brand-600 shrink-0" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={t('searchPlaceholder')}
                            className="w-full border-0 focus:ring-0 text-xs sm:text-sm text-slate-800 placeholder-slate-400 py-2 font-medium bg-transparent"
                        />
                    </div>

                    <div className="h-6 w-px bg-emerald-100 hidden sm:block" />

                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="w-full sm:w-44 border-0 bg-transparent text-xs font-bold text-slate-600 py-2 focus:ring-0 cursor-pointer"
                    >
                        <option value="">{t('allCategories')}</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.slug}>
                                {language === 'bn' && c.name_bn ? c.name_bn : c.name}
                            </option>
                        ))}
                    </select>

                    <button
                        type="submit"
                        className="w-full sm:w-auto px-7 py-2.5 emerald-gradient hover:opacity-95 text-white font-extrabold text-xs rounded-full shadow-md shadow-brand-600/20 transition-all active:scale-95 shrink-0"
                    >
                        {language === 'bn' ? 'খুঁজুন' : t('explore')}
                    </button>
                </form>
            </section>

            {/* CATEGORIES DIRECTORY */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6">
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900">{t('categories')}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {language === 'bn' ? 'পছন্দের ক্যাটাগরি অনুযায়ী ফ্রেম বেছে নিন' : 'Explore campaigns by themes and interests'}
                        </p>
                    </div>
                    <Link href="/categories" className="text-xs font-extrabold text-brand-600 hover:text-brand-700 flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200">
                        <span>{t('viewAll')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                    {categories.map((cat) => (
                        <Link
                            key={cat.id}
                            href={`/categories/${cat.slug}`}
                            className="p-4 bg-white rounded-[20px] border border-emerald-100 hover:border-brand-500 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all text-center flex flex-col items-center group"
                        >
                            <div className="mb-2.5 group-hover:scale-105 transition-transform">
                                {getCategoryIcon(cat.icon)}
                            </div>
                            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                                {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                            </h3>
                            <span className="text-[11px] text-slate-400 mt-0.5 font-semibold">
                                {cat.campaigns_count ?? 1} {language === 'bn' ? 'টি ফ্রেম' : 'frames'}
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* PRIMARY CAMPAIGN SECTIONS (Latest First by default, or Trending First via Super Admin Settings) */}
            {(() => {
                const latestSection = cfg.show_latest && recentCampaigns.length > 0 ? (
                    <section key="latest" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="p-1.5 rounded-xl bg-emerald-50 text-brand-600 border border-emerald-200">
                                        <Clock className="w-4 h-4" />
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                                        {language === 'bn' ? 'সর্বশেষ যুক্ত ফ্রেমসমূহ' : 'Latest Added Frames'}
                                    </h2>
                                    <span className="px-2.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-black">
                                        {language === 'bn' ? 'নতুন আগে' : 'NEWEST FIRST'}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    {language === 'bn'
                                        ? 'ওয়েবসাইটে নতুন যুক্ত হওয়া প্রতিটি ফটো ফ্রেম এখানে সবার আগে দেখতে পাবেন'
                                        : 'Freshly published photo frames appear here first automatically'}
                                </p>
                            </div>

                            <Link href="/explore?sort=latest" className="text-xs font-extrabold text-brand-600 hover:text-brand-700 flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200 self-start sm:self-auto shrink-0">
                                <span>{t('viewAll')}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        {/* Instant Category Filter Pills (Zero Reload) */}
                        {categories.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-4 [-webkit-overflow-scrolling:touch]">
                                <button
                                    type="button"
                                    onClick={() => setLatestCatFilter('all')}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-all shrink-0 ${
                                        latestCatFilter === 'all'
                                            ? 'emerald-gradient text-white border-transparent shadow-xs'
                                            : 'bg-white text-slate-600 border-emerald-100 hover:border-brand-300 hover:text-brand-700'
                                    }`}
                                >
                                    {language === 'bn' ? 'সব ফ্রেম' : 'All Frames'}
                                </button>
                                {categories
                                    .filter((cat) => recentCampaigns.some((rc) => rc.category?.slug === cat.slug))
                                    .map((cat) => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => setLatestCatFilter(cat.slug)}
                                            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-all shrink-0 ${
                                                latestCatFilter === cat.slug
                                                    ? 'emerald-gradient text-white border-transparent shadow-xs'
                                                    : 'bg-white text-slate-600 border-emerald-100 hover:border-brand-300 hover:text-brand-700'
                                            }`}
                                        >
                                            {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                                        </button>
                                    ))}
                            </div>
                        )}

                        {filteredLatestCampaigns.length > 0 ? (
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
                                {filteredLatestCampaigns.map((camp) => (
                                    <CampaignCard key={camp.id} campaign={camp} />
                                ))}
                            </div>
                        ) : (
                            <div className="p-8 text-center bg-white rounded-2xl border border-emerald-100 text-xs text-slate-500">
                                {language === 'bn' ? 'এই ক্যাটাগরিতে সাম্প্রতিক কোনো ফ্রেম নেই।' : 'No recent frames in this category.'}
                            </div>
                        )}
                    </section>
                ) : null;

                const trendingSection = cfg.show_trending && trendingCampaigns.length > 0 ? (
                    <section key="trending" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="p-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                                        <Flame className="w-4 h-4 fill-rose-500" />
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">{t('trendingSection')}</h2>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">{t('trendingDesc')}</p>
                            </div>

                            <Link href="/trending" className="text-xs font-extrabold text-brand-600 hover:text-brand-700 flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200">
                                <span>{t('viewAll')}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
                            {trendingCampaigns.map((camp) => (
                                <CampaignCard key={camp.id} campaign={camp} />
                            ))}
                        </div>
                    </section>
                ) : null;

                return cfg.primary_section === 'trending' ? (
                    <>
                        {trendingSection}
                        {latestSection}
                    </>
                ) : (
                    <>
                        {latestSection}
                        {trendingSection}
                    </>
                );
            })()}

            {/* SPONSOR AD SLOT */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-4">
                <AdSlot slot="home_between_sections" />
            </div>

            {/* SECTION 2: FEATURED CAMPAIGNS (4-col desktop / 2-col mobile) */}
            {cfg.show_featured && featuredCampaigns.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="p-1.5 rounded-xl bg-brand-100 text-brand-600 border border-emerald-200">
                                    <Star className="w-4 h-4 fill-brand-600" />
                                </span>
                                <h2 className="text-xl sm:text-2xl font-black text-slate-900">{t('featuredSection')}</h2>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">{t('featuredDesc')}</p>
                        </div>

                        <Link href="/explore?sort=featured" className="text-xs font-extrabold text-brand-600 hover:text-brand-700 flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200">
                            <span>{t('viewAll')}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
                        {featuredCampaigns.map((camp) => (
                            <CampaignCard key={camp.id} campaign={camp} />
                        ))}
                    </div>
                </section>
            )}

            {/* HOW IT WORKS (Clean 3-step emerald cards) */}
            <section className="bg-white py-12 border-y border-emerald-100 my-6">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-xl mx-auto space-y-2 mb-8">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-3.5 py-1 rounded-full border border-emerald-200">
                            {language === 'bn' ? 'মাত্র ৩টি সহজ ধাপে' : 'Fast & Effortless'}
                        </span>
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                            {language === 'bn' ? 'কীভাবে ফ্রেম তৈরি করবেন?' : 'How It Works'}
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-center">
                        {[
                            {
                                icon: Compass,
                                title: language === 'bn' ? '১. পছন্দের ফ্রেম বাছুন' : '1. Choose Frame',
                                desc: language === 'bn' ? 'হাজারো ট্রেন্ডিং, জাতীয় দিবস বা ইভেন্ট ফ্রেম থেকে আপনার পছন্দেরটি সিলেক্ট করুন।' : 'Pick from trending national events, cultural festivals, or community causes.',
                            },
                            {
                                icon: Upload,
                                title: language === 'bn' ? '২. আপনার ছবি বসান' : '2. Fit Your Photo',
                                desc: language === 'bn' ? 'গ্যালারি থেকে ছবি আপলোড করে সহজেই জুম, রোটেট ও পজিশন ঠিক করে নিন।' : 'Instant touch controls: zoom, rotate, and center your portrait effortlessly.',
                            },
                            {
                                icon: Download,
                                title: language === 'bn' ? '৩. HD ডাউনলোড ও শেয়ার' : '3. Save & Celebrate',
                                desc: language === 'bn' ? 'এক ক্লিকেই ক্রিস্টাল-ক্লিয়ার HD ছবি ডাউনলোড করে ফেসবুক বা হোয়াটসঅ্যাপে শেয়ার করুন।' : 'Download in crystal-clear Ultra HD PNG and set as your profile picture.',
                            },
                        ].map((step, idx) => {
                            const Icon = step.icon;
                            return (
                                <div key={idx} className="p-6 rounded-[22px] bg-[#f0fdf4]/70 border border-emerald-100 space-y-3 hover:bg-white hover:shadow-card-hover transition-all group">
                                    <div className="w-12 h-12 mx-auto rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-md shadow-brand-600/20 group-hover:scale-110 transition-transform">
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <h3 className="text-sm sm:text-base font-black text-slate-900">{step.title}</h3>
                                    <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* EDITOR'S CHOICE COLLECTION */}
            {cfg.show_editors_choice && editorsChoiceCampaigns.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                                {language === 'bn' ? 'এডিটরস চয়েস কালেকশন' : "Editor's Choice Collection"}
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {language === 'bn' ? 'এডিটরদের বাছাইকৃত সেরা ক্যাম্পেইন ফ্রেম' : 'Hand-picked campaign frames by our editorial team'}
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
                        {editorsChoiceCampaigns.map((camp) => (
                            <CampaignCard key={camp.id} campaign={camp} />
                        ))}
                    </div>
                </section>
            )}

            {/* MINT TUTORIAL VIDEOS BAND */}
            {tutorialVideos.length > 0 && (
                <section className="bg-emerald-50/90 border-y border-emerald-200/70 py-10 my-6">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                                <span className="p-1.5 rounded-xl bg-brand-600 text-white">
                                    <PlayCircle className="w-5 h-5" />
                                </span>
                                <span>{language === 'bn' ? (tutorialSectionTitle || 'ভিডিও টিউটোরিয়াল ও গাইড') : 'Video Tutorials'}</span>
                            </h2>
                            <Link href="/tutorials" className="text-xs font-extrabold text-brand-700 hover:text-brand-800 flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200">
                                <span>{language === 'bn' ? 'সকল ভিডিও' : 'All Videos'}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {tutorialVideos.map((v) => (
                                <div key={v.id} className="bg-white rounded-[20px] border border-emerald-100 overflow-hidden shadow-card hover:shadow-card-hover transition-all">
                                    <div className="aspect-video bg-slate-900">
                                        <iframe src={v.video_url} title={v.title} className="w-full h-full" allowFullScreen />
                                    </div>
                                    <div className="p-4 flex items-center justify-between gap-2">
                                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 line-clamp-1">
                                            {language === 'bn' ? (v.title_bn || v.title) : v.title}
                                        </h3>
                                        {v.duration && (
                                            <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[10px] font-extrabold shrink-0">
                                                {v.duration}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* LIVE COMMUNITY SUPPORTERS SHOWCASE */}
            {cfg.show_community_wall && visibleCommunityItems.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="p-5 sm:p-8 rounded-[24px] bg-white border border-emerald-100 shadow-card space-y-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="p-1.5 rounded-xl bg-brand-50 text-brand-600">
                                        <Sparkles className="w-5 h-5" />
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                                        {language === 'bn' ? 'লাইভ কমিউনিটি ফিড — সাম্প্রতিক ফ্রেম ব্যবহারকারী' : 'Live Community Wall'}
                                    </h2>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    {language === 'bn'
                                        ? 'যেকোনো ছবিতে ট্যাপ করে বড় করে দেখুন, লাইক দিন এবং ১ ক্লিকে একই ফ্রেমে নিজের ছবি বানান'
                                        : 'Tap any photo to preview in HD, like, or personalize the same frame in 1 click'}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                                <div className="inline-flex bg-emerald-50/80 p-1 rounded-full border border-emerald-100 text-xs font-extrabold">
                                    <button
                                        type="button"
                                        onClick={() => setCommunityTab('latest')}
                                        className={`px-3 py-1 rounded-full transition-all ${
                                            communityTab === 'latest' ? 'emerald-gradient text-white shadow-2xs' : 'text-slate-600 hover:text-brand-700'
                                        }`}
                                    >
                                        {language === 'bn' ? 'সর্বশেষ' : 'Latest'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCommunityTab('popular')}
                                        className={`px-3 py-1 rounded-full transition-all ${
                                            communityTab === 'popular' ? 'emerald-gradient text-white shadow-2xs' : 'text-slate-600 hover:text-brand-700'
                                        }`}
                                    >
                                        {language === 'bn' ? 'বেশি লাইক' : 'Popular'}
                                    </button>
                                </div>

                                <Link
                                    href="/explore"
                                    className="px-4 py-2 bg-brand-50 text-brand-700 hover:bg-brand-100 border border-emerald-200 rounded-full text-xs font-extrabold transition-all flex items-center gap-1.5"
                                >
                                    <Camera className="w-4 h-4 text-brand-600" />
                                    <span>{language === 'bn' ? 'সব ফ্রেম দেখুন' : 'Explore All'}</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                            {visibleCommunityItems.map((supporter) => {
                                const isLiked = likedSupporterIds.has(supporter.id);
                                return (
                                    <div
                                        key={supporter.id}
                                        onClick={() => setLightboxSupporter(supporter)}
                                        className="group cursor-pointer rounded-2xl border border-emerald-100 overflow-hidden bg-white hover:border-brand-400 hover:shadow-card-hover transition-all flex flex-col justify-between"
                                    >
                                        <div className="w-full aspect-square overflow-hidden bg-slate-50 relative">
                                            <img
                                                src={(supporter as any).thumb_url || supporter.photo_url}
                                                alt={supporter.supporter_name}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                loading="lazy"
                                                decoding="async"
                                                onError={() => {
                                                    setBrokenSupporterIds((prev) => {
                                                        const next = new Set(prev);
                                                        next.add(supporter.id);
                                                        return next;
                                                    });
                                                }}
                                            />
                                            {supporter.is_featured && (
                                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black shadow-xs">
                                                    ★ সেরা
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={(e) => handleLikeCommunityPhoto(supporter, e)}
                                                className={`absolute top-1.5 right-1.5 backdrop-blur-xs text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 transition-all active:scale-90 ${
                                                    isLiked
                                                        ? 'bg-rose-600 text-white shadow-sm'
                                                        : 'bg-black/55 hover:bg-rose-600 text-white'
                                                }`}
                                                title={language === 'bn' ? 'লাইক দিন' : 'Like'}
                                            >
                                                <Heart className={`w-2.5 h-2.5 ${isLiked ? 'fill-white text-white' : 'fill-rose-400 text-rose-400'}`} />
                                                <span>{supporter.likes_count}</span>
                                            </button>
                                        </div>
                                        <div className="p-2 sm:p-2.5 bg-white border-t border-emerald-50 space-y-0.5">
                                            <div className="font-bold text-[11px] sm:text-xs text-slate-800 truncate flex items-center gap-1">
                                                <User className="w-3 h-3 text-brand-600 shrink-0" />
                                                <span className="truncate">{supporter.supporter_name}</span>
                                            </div>
                                            <div className="text-[10px] text-brand-600 font-semibold truncate">
                                                {supporter.campaign_title}
                                            </div>
                                            <div className="text-[9px] text-slate-400">
                                                {language === 'bn' ? supporter.time_ago : (supporter.time_ago_en || supporter.time_ago)}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>
            )}

            {/* Community Photo HD Lightbox Modal */}
            {lightboxSupporter && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setLightboxSupporter(null)}
                >
                    <div
                        className="bg-white rounded-[28px] max-w-md w-full overflow-hidden shadow-2xl border border-emerald-100 animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3 emerald-gradient text-white flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-black truncate">{lightboxSupporter.supporter_name}</div>
                                <div className="text-[10px] text-emerald-100 truncate">
                                    {lightboxSupporter.campaign_title} · {language === 'bn' ? lightboxSupporter.time_ago : (lightboxSupporter.time_ago_en || lightboxSupporter.time_ago)}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLightboxSupporter(null)}
                                className="p-1.5 rounded-full hover:bg-white/20 shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="bg-slate-950 p-3 flex items-center justify-center">
                            <img
                                src={lightboxSupporter.photo_url}
                                alt={lightboxSupporter.supporter_name}
                                className="max-h-[56vh] w-auto object-contain rounded-2xl shadow-lg"
                            />
                        </div>

                        <div className="p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleLikeCommunityPhoto(lightboxSupporter)}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border transition-all active:scale-95 ${
                                        likedSupporterIds.has(lightboxSupporter.id)
                                            ? 'bg-rose-600 text-white border-rose-600'
                                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                    }`}
                                >
                                    <Heart className={`w-4 h-4 ${likedSupporterIds.has(lightboxSupporter.id) ? 'fill-white' : ''}`} />
                                    <span>{likedSupporterIds.has(lightboxSupporter.id) ? 'লাইক দিয়েছেন' : 'লাইক দিন'} ({lightboxSupporter.likes_count})</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        const shareUrl = `${window.location.origin}/campaigns/${lightboxSupporter.campaign_slug}`;
                                        navigator.clipboard?.writeText(shareUrl);
                                        setLightboxCopied(true);
                                        setTimeout(() => setLightboxCopied(false), 1800);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                                >
                                    {lightboxCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                                    <span>{lightboxCopied ? 'লিংক কপি হয়েছে' : 'শেয়ার লিংক'}</span>
                                </button>
                            </div>

                            {lightboxSupporter.campaign_slug && (
                                <Link
                                    href={`/campaigns/${lightboxSupporter.campaign_slug}/editor`}
                                    className="w-full py-2.5 px-4 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md"
                                >
                                    <Camera className="w-4 h-4" />
                                    <span>{language === 'bn' ? 'এই ফ্রেমে আপনার ছবি বানান' : 'Use This Frame Now'}</span>
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* DEEP EMERALD CREATOR CTA BANNER WITH GLASS HOTLINE/EMAIL PILLS */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="relative rounded-[28px] overflow-hidden emerald-gradient p-7 sm:p-12 text-white shadow-xl">
                    <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                        <div className="max-w-xl space-y-4">
                            <span className="inline-block px-3.5 py-1 bg-white/15 backdrop-blur-md border border-white/25 rounded-full text-xs font-extrabold tracking-wide">
                                {language === 'bn' ? 'ক্রিয়েটর ও প্রতিষ্ঠানের জন্য' : 'Empowering Organizations & Creators'}
                            </span>
                            <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                                {language === 'bn'
                                    ? 'আজই আপনার নিজস্ব ফটো ফ্রেম বা নিউজ কার্ড তৈরি করুন'
                                    : 'Start Your Own Viral Visual Campaign Today'}
                            </h2>
                            <p className="text-xs sm:text-base text-emerald-100 leading-relaxed">
                                {language === 'bn'
                                    ? 'স্বচ্ছ PNG ফ্রেম আপলোড করে নিজস্ব শেয়ারেবল লিংক তৈরি করুন এবং কয়েক মিনিটেই হাজারো মানুষের কাছে পৌঁছে যান।'
                                    : 'Upload your organization or event frame in transparent PNG, get a unique custom link, and mobilize thousands of supporters in minutes.'}
                            </p>
                            <div className="pt-1 flex flex-wrap gap-3">
                                <Link
                                    href="/campaigns/create"
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-white text-brand-700 font-extrabold text-xs sm:text-sm rounded-full shadow-lg hover:bg-emerald-50 active:scale-95 transition-all"
                                >
                                    <span>{t('createCampaign')}</span>
                                    <ArrowRight className="w-4 h-4" />
                                </Link>
                                <Link
                                    href="/pricing"
                                    className="inline-flex items-center gap-2 px-5 py-3 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-extrabold text-xs sm:text-sm rounded-full backdrop-blur-md transition-all"
                                >
                                    <span>{language === 'bn' ? 'প্রিমিয়াম প্যাকেজ দেখুন' : 'View Plans'}</span>
                                </Link>
                            </div>
                        </div>

                        {/* Glassmorphic Contact Pills */}
                        <div className="flex flex-col gap-3 w-full sm:w-auto sm:min-w-[240px]">
                            {hotline && (
                                <a
                                    href={`tel:${hotline}`}
                                    className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                                        <PhoneCall className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold">
                                            {language === 'bn' ? 'হটলাইন সাপোর্ট' : 'Hotline'}
                                        </p>
                                        <p className="text-sm font-black text-white">{hotline}</p>
                                    </div>
                                </a>
                            )}
                            {supportEmail && (
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                                        <Mail className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold">
                                            {language === 'bn' ? 'ইমেইল সাপোর্ট' : 'Email'}
                                        </p>
                                        <p className="text-sm font-black text-white">{supportEmail}</p>
                                    </div>
                                </a>
                            )}
                            {whatsappHref && (
                                <a
                                    href={whatsappHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md transition-all"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-emerald-400/30 flex items-center justify-center shrink-0">
                                        <MessageCircle className="w-5 h-5 text-white" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold">WhatsApp</p>
                                        <p className="text-sm font-black text-white">{language === 'bn' ? 'সরাসরি চ্যাট করুন' : 'Chat Directly'}</p>
                                    </div>
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </section>
        </MainLayout>
    );
}
