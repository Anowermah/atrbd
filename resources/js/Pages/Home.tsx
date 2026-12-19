import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import CampaignCard, { CampaignData } from '@/Components/CampaignCard';
import HeroEventSlider, { HeroSlideData } from '@/Components/HeroEventSlider';
import AdSlot from '@/Components/AdSlot';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Search, Sparkles, Flame, Star, ArrowRight,
    Upload, Sliders, Download, CheckCircle, Shield,
    Users, HeartHandshake, Flag, GraduationCap, Cpu,
    Trophy, Briefcase, ChevronRight, Compass, Heart,
    Camera, User, Scissors, PlayCircle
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
    supporter_name: string;
    photo_url: string;
    likes_count: number;
    campaign_title: string;
    campaign_slug: string;
    time_ago: string;
}

interface HomeProps {
    categories: CategoryData[];
    trendingCampaigns: CampaignData[];
    featuredCampaigns: CampaignData[];
    recentCampaigns: CampaignData[];
    editorsChoiceCampaigns?: CampaignData[];
    tutorialVideos?: { id: number; title: string; title_bn?: string; video_url: string; duration?: string }[];
    heroSlides?: HeroSlideData[];
    communitySupporters?: CommunitySupporterItem[];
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
    heroSlides = [],
    communitySupporters = [],
    stats,
}: HomeProps) {
    const { platform_settings } = usePage().props as any;
    const { language, t } = useLanguage();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.visit(`/explore?search=${encodeURIComponent(searchTerm)}&category=${selectedCategory}`);
    };

    const getCategoryIcon = (iconName: string) => {
        switch (iconName) {
            case 'Flag': 
                return (
                    <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/60 shadow-xs flex items-center justify-center">
                        <Flag className="w-5 h-5" />
                    </div>
                );
            case 'GraduationCap': 
                return (
                    <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/60 shadow-xs flex items-center justify-center">
                        <GraduationCap className="w-5 h-5" />
                    </div>
                );
            case 'Cpu': 
                return (
                    <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-200/60 shadow-xs flex items-center justify-center">
                        <Cpu className="w-5 h-5" />
                    </div>
                );
            case 'HeartHandshake': 
                return (
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60 shadow-xs flex items-center justify-center">
                        <HeartHandshake className="w-5 h-5" />
                    </div>
                );
            case 'Trophy': 
                return (
                    <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/60 shadow-xs flex items-center justify-center">
                        <Trophy className="w-5 h-5" />
                    </div>
                );
            default: 
                return (
                    <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/60 shadow-xs flex items-center justify-center">
                        <Briefcase className="w-5 h-5" />
                    </div>
                );
        }
    };

    return (
        <MainLayout>
            <Head title="Visual Campaign Platform" />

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
                <section className="relative overflow-hidden pt-8 pb-16 lg:pt-16 lg:pb-24 bg-gradient-to-b from-brand-50/60 via-white to-[#F8F9FC]">
                {/* Decorative background glows */}
                <div className="absolute top-10 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-tr from-brand-500/10 via-purple-500/10 to-accent/10 blur-3xl -z-10 rounded-full" />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                        {/* Hero Text */}
                        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-100/70 text-brand-700 text-xs font-bold border border-brand-200">
                                <Sparkles className="w-3.5 h-3.5 text-brand-600 animate-pulse" />
                                <span>{platform_settings?.hero_badge || t('trustedBy')}</span>
                            </div>

                            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-gray-900 tracking-tight leading-tight sm:leading-[1.15]">
                                {platform_settings?.hero_title || t('heroTitle')}
                            </h1>

                            <p className="text-xs sm:text-base text-gray-600 max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
                                {platform_settings?.hero_subtitle || t('heroSubtitle')}
                            </p>

                            {/* Hero Action Buttons */}
                            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1 sm:pt-2 w-full max-w-lg mx-auto lg:mx-0">
                                <Link
                                    href="/explore"
                                    className="w-full sm:w-auto px-6 sm:px-7 py-2.5 sm:py-3 text-xs font-black text-white bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 rounded-full shadow-md shadow-violet-500/25 active:scale-95 transition-all text-center flex items-center justify-center gap-2"
                                >
                                    <span>{platform_settings?.hero_cta_text || t('exploreCampaigns')}</span>
                                    <ArrowRight className="w-4 h-4" />
                                </Link>

                                <Link
                                    href="/remove-bg"
                                    className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 text-xs font-extrabold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 rounded-full shadow-xs active:scale-95 transition-all text-center flex items-center justify-center gap-1.5"
                                >
                                    <Scissors className="w-3.5 h-3.5 text-purple-600" />
                                    <span>{language === 'bn' ? 'ফটো ব্যাকগ্রাউন্ড রিমুভার' : 'BG Remover'}</span>
                                </Link>

                                <Link
                                    href="/campaigns/create"
                                    className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 text-xs font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-full shadow-xs active:scale-95 transition-all text-center"
                                >
                                    {platform_settings?.hero_secondary_cta_text || t('startCampaign')}
                                </Link>
                            </div>

                            {/* Mobile Visual Frame Preview (Sleek showcase for small screens) */}
                            <div className="block sm:hidden my-2 max-w-[240px] mx-auto aspect-square rounded-2xl bg-white p-2.5 shadow-xl border border-slate-100 relative">
                                <div
                                    className="w-full h-full rounded-xl overflow-hidden relative flex items-center justify-center"
                                    style={{
                                        backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                        backgroundSize: '12px 12px',
                                        backgroundColor: '#f8fafc',
                                    }}
                                >
                                    <img
                                        src="/storage/frames/bangladesh-independence.png"
                                        alt="Popular Frame"
                                        className="w-full h-full object-contain filter drop-shadow-md"
                                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                                    />
                                </div>
                                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-full shadow-md border border-slate-100 text-[10px] font-bold text-emerald-600 flex items-center gap-1 whitespace-nowrap">
                                    <Flame className="w-3 h-3 fill-emerald-500" />
                                    <span>{language === 'bn' ? 'জনপ্রিয় ফ্রেম টেমপ্লেট' : 'Popular Frames'}</span>
                                </div>
                            </div>

                            {/* Minimalist Trust Badges */}
                            <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-2.5 text-xs font-semibold text-slate-500">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/60 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    1-Click Instant
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/60 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
                                    Ultra HD PNG
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/60 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    100% Free
                                </span>
                            </div>
                        </div>

                        {/* Hero Visual Collage */}
                        <div className="hidden sm:flex lg:col-span-5 relative items-center justify-center overflow-hidden py-4 max-w-full">
                            <div className="relative w-full max-w-[420px] aspect-square">
                                {/* Sample Floating Twibbon Cards Collage */}
                                <div className="absolute top-0 right-4 w-52 sm:w-60 aspect-square rounded-3xl bg-white p-3 shadow-2xl border border-gray-100 rotate-6 hover:rotate-0 transition-transform duration-300 z-20">
                                    <div
                                        className="w-full h-full rounded-2xl overflow-hidden relative"
                                        style={{
                                            backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                            backgroundSize: '12px 12px',
                                        }}
                                    >
                                        <img
                                            src="/storage/frames/bangladesh-independence.png"
                                            alt="Independence Day"
                                            className="w-full h-full object-contain filter drop-shadow-md"
                                        />
                                    </div>
                                    <div className="absolute -bottom-3 -left-3 bg-white px-3 py-1.5 rounded-full shadow-md border border-gray-100 text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                                        <Flame className="w-3.5 h-3.5 fill-emerald-500" />
                                        14.2k Supporters
                                    </div>
                                </div>

                                <div className="absolute bottom-2 left-4 w-52 sm:w-60 aspect-square rounded-3xl bg-white p-3 shadow-2xl border border-gray-100 -rotate-6 hover:rotate-0 transition-transform duration-300 z-10">
                                    <div
                                        className="w-full h-full rounded-2xl overflow-hidden relative"
                                        style={{
                                            backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                            backgroundSize: '12px 12px',
                                        }}
                                    >
                                        <img
                                            src="/storage/frames/graduation-2026.png"
                                            alt="Graduation Pride"
                                            className="w-full h-full object-contain filter drop-shadow-md"
                                        />
                                    </div>
                                    <div className="absolute -top-3 -right-3 bg-white px-3 py-1.5 rounded-full shadow-md border border-gray-100 text-[11px] font-bold text-brand-600 flex items-center gap-1">
                                        <Star className="w-3.5 h-3.5 fill-brand-500" />
                                        Featured Campaign
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            )}

            {/* SEARCH & DISCOVERY BAR */}
            <section className="max-w-4xl mx-auto px-4 -mt-6 sm:-mt-8 relative z-30">
                <form
                    onSubmit={handleSearchSubmit}
                    className="bg-white rounded-3xl sm:rounded-full shadow-xl shadow-slate-200/50 border border-slate-200/80 p-2 sm:p-2 flex flex-col sm:flex-row items-center gap-2"
                >
                    <div className="flex-1 flex items-center gap-3 px-3.5 w-full">
                        <Search className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={t('searchPlaceholder')}
                            className="w-full border-0 focus:ring-0 text-xs sm:text-sm text-slate-800 placeholder-slate-400 py-2 font-medium"
                        />
                    </div>

                    <div className="h-6 w-[1px] bg-slate-200 hidden sm:block" />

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
                        className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-full shadow-sm shadow-violet-500/25 transition-all active:scale-95 shrink-0"
                    >
                        {t('explore')}
                    </button>
                </form>
            </section>

            {/* MOBILE QUICK-ACTION APP STRIP (bKash & MyGP style) */}
            <section className="block sm:hidden max-w-7xl mx-auto px-4 mt-6 w-full max-w-full overflow-hidden">
                <div className="flex items-center justify-between mb-2.5 px-0.5">
                    <span className="text-xs font-black text-gray-900 tracking-tight">
                        {language === 'bn' ? '🔥 ট্রেন্ডিং ও জনপ্রিয় ফ্রেম' : '🔥 Popular Quick Actions'}
                    </span>
                    <Link href="/explore" className="text-[11px] font-bold text-brand-600 flex items-center">
                        <span>{language === 'bn' ? 'সব দেখুন' : 'See all'}</span>
                        <ChevronRight className="w-3 h-3 ml-0.5" />
                    </Link>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none scroll-smooth [-webkit-overflow-scrolling:touch]">
                    {/* 1. Trending shortcut */}
                    <Link
                        href="/trending"
                        className="flex flex-col items-center justify-center p-3 rounded-2xl bg-gradient-to-b from-amber-50 to-white border border-amber-100/80 shadow-xs shrink-0 w-22 text-center active:scale-95 transition-transform"
                    >
                        <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/25 mb-1.5">
                            <Flame className="w-5 h-5 fill-white" />
                        </div>
                        <span className="text-[11px] font-bold text-gray-800 line-clamp-1">
                            {language === 'bn' ? 'ট্রেন্ডিং' : 'Trending'}
                        </span>
                    </Link>

                    {/* 2. Create Frame shortcut */}
                    <Link
                        href="/campaigns/create"
                        className="flex flex-col items-center justify-center p-3 rounded-2xl bg-gradient-to-b from-purple-50 to-white border border-purple-100/80 shadow-xs shrink-0 w-22 text-center active:scale-95 transition-transform"
                    >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shadow-purple-600/25 mb-1.5">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold text-gray-800 line-clamp-1">
                            {language === 'bn' ? 'নতুন ফ্রেম' : 'New Frame'}
                        </span>
                    </Link>

                    {/* Categories shortcuts */}
                    {categories.slice(0, 5).map((cat) => (
                        <Link
                            key={cat.id}
                            href={`/explore?category=${cat.slug}`}
                            className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-gray-100 shadow-xs shrink-0 w-22 text-center active:scale-95 transition-transform"
                        >
                            <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center mb-1.5 border border-gray-100">
                                {getCategoryIcon(cat.icon)}
                            </div>
                            <span className="text-[11px] font-bold text-gray-800 line-clamp-1">
                                {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* CATEGORIES DIRECTORY SECTION */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-8">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-black text-gray-900">{t('categories')}</h2>
                        <p className="text-xs text-gray-500 mt-0.5">Explore campaigns by themes and interests</p>
                    </div>
                    <Link href="/categories" className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1">
                        <span>{t('viewAll')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                    {categories.map((cat) => (
                        <Link
                            key={cat.id}
                            href={`/explore?category=${cat.slug}`}
                            className="p-4 bg-white rounded-2xl border border-gray-100 hover:border-brand-300 shadow-xs hover:shadow-card-hover transition-all text-center flex flex-col items-center group"
                        >
                            <div className="w-12 h-12 rounded-xl bg-gray-50 group-hover:bg-brand-50 flex items-center justify-center mb-3 transition-colors">
                                {getCategoryIcon(cat.icon)}
                            </div>
                            <h3 className="text-xs font-bold text-gray-900 group-hover:text-brand-600 transition-colors line-clamp-1">
                                {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                            </h3>
                            <span className="text-[10px] text-gray-400 mt-0.5">
                                {cat.campaigns_count ?? 1} campaigns
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* SECTION 1: TRENDING CAMPAIGNS */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="p-1 rounded-lg bg-amber-100 text-amber-600">
                                <Flame className="w-4 h-4 fill-amber-500" />
                            </span>
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900">{t('trendingSection')}</h2>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">{t('trendingDesc')}</p>
                    </div>

                    <Link href="/trending" className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1">
                        <span>{t('viewAll')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {trendingCampaigns.map((camp) => (
                        <CampaignCard key={camp.id} campaign={camp} />
                    ))}
                </div>
            </section>

            {/* MEGA BILLBOARD / SPONSOR BANNER */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-6">
                <AdSlot slot="home_between_sections" />
            </div>

            {/* HOW IT WORKS SECTION (Minimal & Icon-rich) */}
            <section className="bg-white py-14 border-y border-slate-100 my-8">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-xl mx-auto space-y-2 mb-10">
                        <span className="text-[10px] font-black uppercase tracking-wider text-violet-600 bg-violet-50 px-3 py-1 rounded-full border border-violet-100">
                            Fast & Effortless
                        </span>
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">How FrameFusion Works</h2>
                        <p className="text-xs text-slate-500">
                            Three simple steps to celebrate and share your visual photo frame
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-center">
                        {/* Step 1 */}
                        <div className="p-6 rounded-3xl bg-slate-50/70 border border-slate-100 space-y-3 hover:bg-white hover:shadow-card-hover transition-all group">
                            <div className="w-12 h-12 mx-auto rounded-2xl bg-violet-100/70 text-violet-600 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                                <Compass className="w-6 h-6 stroke-[2]" />
                            </div>
                            <h3 className="text-sm font-black text-slate-900">1. Choose Frame</h3>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                                Pick from trending national events, cultural festivals, or community causes.
                            </p>
                        </div>

                        {/* Step 2 */}
                        <div className="p-6 rounded-3xl bg-slate-50/70 border border-slate-100 space-y-3 hover:bg-white hover:shadow-card-hover transition-all group">
                            <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-100/70 text-indigo-600 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                                <Upload className="w-6 h-6 stroke-[2]" />
                            </div>
                            <h3 className="text-sm font-black text-slate-900">2. Fit Your Photo</h3>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                                Instant touch controls: zoom, rotate, and center your portrait effortlessly.
                            </p>
                        </div>

                        {/* Step 3 */}
                        <div className="p-6 rounded-3xl bg-slate-50/70 border border-slate-100 space-y-3 hover:bg-white hover:shadow-card-hover transition-all group">
                            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100/70 text-emerald-600 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                                <Download className="w-6 h-6 stroke-[2]" />
                            </div>
                            <h3 className="text-sm font-black text-slate-900">3. Save & Celebrate</h3>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                                Download in crystal-clear Ultra HD PNG and set as your profile picture.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 2: FEATURED CAMPAIGNS */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="p-1 rounded-lg bg-purple-100 text-purple-600">
                                <Star className="w-4 h-4 fill-purple-500" />
                            </span>
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900">{t('featuredSection')}</h2>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">{t('featuredDesc')}</p>
                    </div>

                    <Link href="/explore?sort=featured" className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1">
                        <span>{t('viewAll')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {featuredCampaigns.map((camp) => (
                        <CampaignCard key={camp.id} campaign={camp} />
                    ))}
                </div>
            </section>

            {/* EDITOR'S CHOICE COLLECTION */}
            {editorsChoiceCampaigns.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                                {language === 'bn' ? 'এডিটরস চয়েস কালেকশন' : "Editor's Choice Collection"}
                            </h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                {language === 'bn' ? 'এডিটরদের বাছাইকৃত সেরা ক্যাম্পেইন ফ্রেম' : 'Hand-picked campaign frames by our editorial team'}
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {editorsChoiceCampaigns.map((camp) => (
                            <CampaignCard key={camp.id} campaign={camp} />
                        ))}
                    </div>
                </section>
            )}

            {/* TUTORIAL VIDEOS & QUICK SUITE */}
            {tutorialVideos.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black text-gray-900 flex items-center gap-2">
                                <PlayCircle className="w-6 h-6 text-rose-600" />
                                <span>{language === 'bn' ? 'ভিডিও টিউটোরিয়াল ও গাইড' : 'Video Tutorials'}</span>
                            </h2>
                        </div>
                        <Link href="/tutorials" className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1">
                            <span>{language === 'bn' ? 'সকল ভিডিও দেখুন' : 'View All Videos'}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {tutorialVideos.map((v) => (
                            <div key={v.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                                <div className="aspect-video bg-slate-900">
                                    <iframe src={v.video_url} title={v.title} className="w-full h-full" allowFullScreen />
                                </div>
                                <div className="p-3.5">
                                    <h3 className="text-xs font-extrabold text-slate-900 line-clamp-1">{language === 'bn' ? (v.title_bn || v.title) : v.title}</h3>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* LIVE COMMUNITY SUPPORTERS SHOWCASE */}
            {communitySupporters && communitySupporters.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <div className="p-6 sm:p-10 rounded-3xl bg-white border border-slate-200/80 shadow-card space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="p-1.5 rounded-xl bg-purple-50 text-purple-600">
                                        <Sparkles className="w-5 h-5 text-amber-500 fill-amber-400" />
                                    </span>
                                    <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                                        {language === 'bn' ? 'লাইভ কমিউনিটি ফিড — সাম্প্রতিক ফ্রেম ব্যবহারকারী' : 'Live Community Wall — Recent Supporters'}
                                    </h2>
                                </div>
                                <p className="text-xs text-gray-500 mt-1">
                                    {language === 'bn' 
                                        ? 'সারা দেশের ব্যবহারকারীরা বিভিন্ন ক্যাম্পেইনে যুক্ত হয়ে নিজেদের ছবি ফ্রেম করছেন' 
                                        : 'Real-time showcase of users personalizing campaign photo frames nationwide'}
                                </p>
                            </div>

                            <Link 
                                href="/explore" 
                                className="px-4 py-2 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 self-start sm:self-auto"
                            >
                                <Camera className="w-4 h-4 text-purple-600" />
                                <span>{language === 'bn' ? 'সব ক্যাম্পেইন দেখুন' : 'Explore All Frames'}</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        {/* Supporter Cards Grid / Ribbon */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
                            {communitySupporters.map((supporter) => (
                                <Link
                                    key={supporter.id}
                                    href={`/campaigns/${supporter.campaign_slug}`}
                                    className="group rounded-2xl border border-slate-200/80 overflow-hidden bg-white hover:border-purple-300 hover:shadow-lg transition-all flex flex-col justify-between"
                                >
                                    <div className="w-full aspect-square overflow-hidden bg-slate-50 relative">
                                        <img 
                                            src={supporter.photo_url} 
                                            alt={supporter.supporter_name} 
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                            loading="lazy"
                                        />
                                        <div className="absolute top-1.5 right-1.5 bg-black/50 backdrop-blur-xs text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                                            <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                                            <span>{supporter.likes_count}</span>
                                        </div>
                                    </div>
                                    <div className="p-2 sm:p-2.5 bg-white border-t border-slate-100 space-y-0.5">
                                        <div className="font-bold text-[11px] sm:text-xs text-slate-800 truncate flex items-center gap-1">
                                            <User className="w-3 h-3 text-purple-600 shrink-0" />
                                            <span className="truncate">{supporter.supporter_name}</span>
                                        </div>
                                        <div className="text-[10px] text-purple-600 font-semibold truncate">
                                            {supporter.campaign_title}
                                        </div>
                                        <div className="text-[9px] text-slate-400">
                                            {supporter.time_ago}
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* CTA SECTION FOR CREATORS */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-brand-600 via-brand-500 to-purple-600 p-8 sm:p-14 text-white shadow-xl">
                    <div className="relative z-10 max-w-xl space-y-4">
                        <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold tracking-wider uppercase">
                            Empowering Organizations & Creators
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                            Start Your Own Viral Visual Campaign Today
                        </h2>
                        <p className="text-sm sm:text-base text-white/80 leading-relaxed font-normal">
                            Upload your organization or event frame in transparent PNG, get a unique custom link, and mobilize thousands of supporters in minutes.
                        </p>
                        <div className="pt-2">
                            <Link
                                href="/campaigns/create"
                                className="inline-flex items-center gap-2 px-6 py-3.5 bg-white text-brand-600 font-extrabold text-xs rounded-xl shadow-lg hover:bg-gray-50 active:scale-95 transition-all"
                            >
                                <span>{t('createCampaign')}</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        </MainLayout>
    );
}

