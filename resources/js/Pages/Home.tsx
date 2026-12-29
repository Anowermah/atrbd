import React, { useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { CampaignData } from '@/Components/CampaignCard';
import HeroEventSlider, { HeroSlideData } from '@/Components/HeroEventSlider';
import AdSlot from '@/Components/AdSlot';
import {
    AutomationAiSuiteSection,
    CategoriesStripSection,
    CategoryData,
    CommunityHubSection,
    CommunitySupporterItem,
    CreatorCtaSection,
    CreatorsResourcesPreviewSection,
    EcosystemStats,
    FeatureEcosystemSection,
    FramesShowroomSection,
    HomeCreatorItem,
    HomeLayoutTemplate,
    HomeLegacyConfig,
    HomePollItem,
    HomeResourceItem,
    HomeSectionConfig,
    HomeXpMemberItem,
    HowItWorksSection,
    PackPricingMap,
    PaymentMethodsMap,
    PricingPlansSection,
    QuickLauncherSection,
    SubscriptionPlanItem,
    TutorialVideoItem,
    UtilityToolsStripSection,
} from '@/Components/HomeSections';
import { useLanguage } from '@/Context/LanguageContext';
import {
    ArrowRight,
    Camera,
    Check,
    Flame,
    Heart,
    Newspaper,
    Scissors,
    Search,
    Share2,
    Sparkles,
    X,
} from 'lucide-react';

interface HomeProps {
    categories: CategoryData[];
    trendingCampaigns: CampaignData[];
    featuredCampaigns: CampaignData[];
    recentCampaigns: CampaignData[];
    editorsChoiceCampaigns?: CampaignData[];
    tutorialVideos?: TutorialVideoItem[];
    tutorialSectionTitle?: string;
    activePolls?: HomePollItem[];
    heroSlides?: HeroSlideData[];
    communitySupporters?: CommunitySupporterItem[];
    homeLayoutTemplate?: HomeLayoutTemplate;
    homeSections?: HomeSectionConfig[];
    homeConfig?: HomeLegacyConfig;
    ecosystemStats?: EcosystemStats;
    subscriptionPlans?: SubscriptionPlanItem[];
    packPricing?: PackPricingMap;
    paymentMethods?: PaymentMethodsMap;
    topCreators?: HomeCreatorItem[];
    topXpMembers?: HomeXpMemberItem[];
    recentResources?: HomeResourceItem[];
    stats: {
        totalSupporters: number;
        totalCampaigns: number;
    };
}

const FALLBACK_SECTIONS: HomeSectionConfig[] = [
    { key: 'hero_search', enabled: true, label_bn: 'হিরো ব্যানার ও সার্চ', label_en: 'Hero Banner & Search', mobile_compact: true, item_limit: 4 },
    { key: 'quick_launcher', enabled: true, label_bn: 'কুইক ফিচার লঞ্চার', label_en: 'Quick Feature Launcher', mobile_compact: true, item_limit: 6 },
    { key: 'frames_showroom', enabled: true, label_bn: 'ফটো ফ্রেম শোরুম', label_en: 'Photo Frames Showroom', mobile_compact: true, item_limit: 8 },
    { key: 'feature_ecosystem', enabled: true, label_bn: 'সব ফিচার ইকোসিস্টেম', label_en: 'Platform Feature Ecosystem', mobile_compact: true, item_limit: 4 },
    { key: 'pricing_plans', enabled: true, label_bn: 'প্রাইসিং, প্যাকেজ ও অ্যাড-অন প্যাক', label_en: 'Pricing Plans & Add-on Packs', mobile_compact: true, item_limit: 4 },
    { key: 'automation_ai_suite', enabled: true, label_bn: 'AI ভয়েস, বট ও অ্যাডভান্সড টুলস', label_en: 'AI Voice, Bots & Pro Suite', mobile_compact: true, item_limit: 6 },
    { key: 'utility_tools', enabled: true, label_bn: '১৪+ ফ্রি বাংলাদেশি টুলস', label_en: '14+ Free Bangladesh Tools', mobile_compact: true, item_limit: 14 },
    { key: 'creators_resources_preview', enabled: true, label_bn: 'টপ ক্রিয়েটর, XP ও রিসোর্স হাব', label_en: 'Top Creators, XP & Resources', mobile_compact: true, item_limit: 4 },
    { key: 'categories_strip', enabled: true, label_bn: 'ক্যাটাগরি ডিরেক্টরি', label_en: 'Categories Directory', mobile_compact: true, item_limit: 8 },
    { key: 'how_it_works', enabled: true, label_bn: 'কীভাবে কাজ করে (৩ ধাপ)', label_en: 'How It Works (3 Steps)', mobile_compact: true, item_limit: 3 },
    { key: 'community_hub', enabled: true, label_bn: 'কমিউনিটি, ভিডিও ও পোল', label_en: 'Community, Tutorials & Polls', mobile_compact: true, item_limit: 6 },
    { key: 'creator_cta', enabled: true, label_bn: 'ক্রিয়েটর ও প্রিমিয়াম ব্যানার', label_en: 'Start Your Visual Campaign & Go PRO', mobile_compact: true, item_limit: 3 },
];

export default function Home({
    categories = [],
    trendingCampaigns = [],
    featuredCampaigns = [],
    recentCampaigns = [],
    editorsChoiceCampaigns = [],
    tutorialVideos = [],
    tutorialSectionTitle,
    activePolls = [],
    heroSlides = [],
    communitySupporters = [],
    homeLayoutTemplate = 'minimal_mobile',
    homeSections,
    homeConfig,
    ecosystemStats,
    subscriptionPlans = [],
    packPricing,
    paymentMethods,
    topCreators = [],
    topXpMembers = [],
    recentResources = [],
    stats,
}: HomeProps) {
    const { platform_settings } = usePage().props as any;
    const { language, t } = useLanguage();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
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

    const activeTemplate: HomeLayoutTemplate =
        homeLayoutTemplate === 'feature_hub' || homeLayoutTemplate === 'classic_showcase'
            ? homeLayoutTemplate
            : 'minimal_mobile';

    const sections = useMemo(
        () => (Array.isArray(homeSections) && homeSections.length > 0 ? homeSections : FALLBACK_SECTIONS),
        [homeSections]
    );

    const cfg: HomeLegacyConfig = {
        primary_section: homeConfig?.primary_section || 'latest',
        latest_limit: homeConfig?.latest_limit || 8,
        show_latest: homeConfig?.show_latest !== false,
        show_trending: homeConfig?.show_trending !== false,
        show_featured: homeConfig?.show_featured !== false,
        show_editors_choice: homeConfig?.show_editors_choice !== false,
        show_community_wall: homeConfig?.show_community_wall !== false,
    };

    const visibleCommunityItems = useMemo(() => {
        const clean = communityItems.filter((s) => !brokenSupporterIds.has(s.id));
        if (communityTab === 'popular') {
            return [...clean].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
        }
        return clean;
    }, [communityItems, brokenSupporterIds, communityTab]);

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

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.visit(`/explore?search=${encodeURIComponent(searchTerm)}&category=${selectedCategory}`);
    };

    const collageItems = useMemo(() => {
        const collageSeen = new Set<number>();
        const collagePool: CampaignData[] = [];
        for (const item of [...recentCampaigns, ...trendingCampaigns, ...featuredCampaigns]) {
            if (item && !collageSeen.has(item.id)) {
                collageSeen.add(item.id);
                collagePool.push(item);
            }
        }
        return [0, 1, 2, 3].map((idx) => {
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
    }, [recentCampaigns, trendingCampaigns, featuredCampaigns, language]);

    const hotline = platform_settings?.contact_phone || platform_settings?.social_whatsapp || '';
    const supportEmail = platform_settings?.contact_email || '';
    const whatsappHref = platform_settings?.social_whatsapp
        ? platform_settings.social_whatsapp.startsWith('http')
            ? platform_settings.social_whatsapp
            : `https://wa.me/${platform_settings.social_whatsapp.replace(/[^0-9]/g, '')}`
        : null;

    const sliderActive =
        platform_settings?.hero_slider_enabled !== false &&
        platform_settings?.hero_slider_enabled !== '0' &&
        platform_settings?.hero_slider_enabled !== 'false' &&
        heroSlides &&
        heroSlides.length > 0;

    const renderSection = (section: HomeSectionConfig) => {
        if (!section.enabled) return null;

        switch (section.key) {
            case 'hero_search': {
                const compactHero = section.mobile_compact && activeTemplate !== 'classic_showcase';
                return (
                    <div key="hero_search" data-home-section="hero_search">
                        {sliderActive ? (
                            <HeroEventSlider
                                slides={heroSlides}
                                autoplay={
                                    platform_settings?.hero_slider_autoplay !== false &&
                                    platform_settings?.hero_slider_autoplay !== '0' &&
                                    platform_settings?.hero_slider_autoplay !== 'false'
                                }
                                interval={Number(platform_settings?.hero_slider_interval) || 5}
                                fallbackSettings={platform_settings}
                            />
                        ) : (
                            <section
                                className={`relative overflow-hidden bg-gradient-to-b from-white via-[#f0fdf4] to-[#f0fdf4] ${
                                    compactHero ? 'pt-6 pb-10 lg:pt-12 lg:pb-16' : 'pt-10 pb-14 lg:pt-14 lg:pb-20'
                                }`}
                            >
                                <div className="absolute -top-24 right-0 w-[520px] h-[520px] bg-emerald-200/35 blur-3xl rounded-full -z-10 pointer-events-none" />
                                <div className="absolute bottom-0 -left-24 w-[420px] h-[420px] bg-teal-200/25 blur-3xl rounded-full -z-10 pointer-events-none" />

                                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
                                        <div className="lg:col-span-6 space-y-3.5 sm:space-y-4 text-center lg:text-left">
                                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-100/80 text-brand-700 text-xs font-extrabold border border-emerald-200">
                                                <Sparkles className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                                <span className="line-clamp-1">
                                                    {platform_settings?.hero_badge ||
                                                        (language === 'bn'
                                                            ? 'ফটো ফ্রেম, নিউজ কার্ড ও AI প্ল্যাটফর্ম'
                                                            : t('trustedBy'))}
                                                </span>
                                            </div>

                                            <h1
                                                className={`font-black text-slate-900 tracking-tight leading-snug sm:leading-[1.2] ${
                                                    compactHero
                                                        ? 'text-2xl sm:text-4xl lg:text-[44px]'
                                                        : 'text-3xl sm:text-4xl lg:text-[46px]'
                                                }`}
                                            >
                                                {platform_settings?.hero_title || t('heroTitle')}
                                            </h1>

                                            <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed line-clamp-2 sm:line-clamp-none">
                                                {platform_settings?.hero_subtitle || t('heroSubtitle')}
                                            </p>

                                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
                                                <Link
                                                    href="/explore"
                                                    className="px-6 py-2.5 sm:py-3 text-sm font-extrabold text-white emerald-gradient hover:opacity-95 rounded-full shadow-md shadow-brand-600/20 active:scale-95 transition-all flex items-center gap-2"
                                                >
                                                    <span>{platform_settings?.hero_cta_text || (language === 'bn' ? 'সব ফ্রেম দেখুন' : t('exploreCampaigns'))}</span>
                                                    <ArrowRight className="w-4 h-4" />
                                                </Link>

                                                <Link
                                                    href="/news-card"
                                                    className={`${compactHero ? 'hidden sm:flex' : 'flex'} px-5 py-2.5 sm:py-3 text-sm font-extrabold text-brand-700 bg-white hover:bg-brand-50 border border-emerald-200 rounded-full shadow-xs active:scale-95 transition-all items-center gap-1.5`}
                                                >
                                                    <Newspaper className="w-4 h-4 text-brand-600" />
                                                    <span>{language === 'bn' ? 'নিউজ কার্ড বানান' : 'News Card'}</span>
                                                </Link>

                                                <Link
                                                    href="/remove-bg"
                                                    className={`${compactHero ? 'hidden sm:flex' : 'flex'} px-4 py-2.5 sm:py-3 text-xs font-bold text-slate-700 bg-white/80 hover:bg-white border border-slate-200 rounded-full active:scale-95 transition-all items-center gap-1.5`}
                                                >
                                                    <Scissors className="w-3.5 h-3.5 text-brand-600" />
                                                    <span>{language === 'bn' ? 'ব্যাকগ্রাউন্ড রিমুভার' : 'BG Remover'}</span>
                                                </Link>
                                            </div>

                                            <div className="hidden sm:flex pt-1 flex-wrap items-center justify-center lg:justify-start gap-2 text-xs font-bold text-slate-600">
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-emerald-100 shadow-2xs">
                                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                                    {(stats?.totalCampaigns || 0).toLocaleString()}+ {language === 'bn' ? 'ফ্রেম' : 'Frames'}
                                                </span>
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-emerald-100 shadow-2xs">
                                                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                                                    {(stats?.totalSupporters || 0).toLocaleString()}+ {language === 'bn' ? 'ডাউনলোড' : 'Downloads'}
                                                </span>
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-emerald-100 shadow-2xs">
                                                    <span className="w-2 h-2 rounded-full bg-teal-500" />
                                                    {language === 'bn' ? '১৪+ ফ্রি টুলস' : '14+ Free Tools'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className={`lg:col-span-6 ${compactHero ? 'hidden lg:block' : 'block'}`}>
                                            <div className="grid grid-cols-2 gap-3.5 sm:gap-4 max-w-md mx-auto lg:max-w-none">
                                                {collageItems.map((card, i) => {
                                                    const cardInner = (
                                                        <div
                                                            className={`group bg-white rounded-[22px] p-2.5 border border-emerald-100 shadow-card hover:shadow-card-hover transition-all duration-300 ${
                                                                i % 2 === 1 ? 'sm:translate-y-5' : ''
                                                            }`}
                                                        >
                                                            <div className="aspect-square rounded-[16px] bg-brand-50/70 overflow-hidden relative flex items-center justify-center p-2 border border-emerald-100/60">
                                                                <img
                                                                    src={card.src}
                                                                    alt={card.title}
                                                                    loading={i < 2 ? 'eager' : 'lazy'}
                                                                    decoding="async"
                                                                    fetchPriority={i === 0 ? 'high' : 'auto'}
                                                                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-sm"
                                                                    onError={(e) => {
                                                                        (e.currentTarget as HTMLElement).style.opacity = '0.2';
                                                                    }}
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
                                                        <Link key={i} href={`/campaigns/${card.slug}`}>
                                                            {cardInner}
                                                        </Link>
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

                        <section className="max-w-4xl mx-auto px-4 mt-2 sm:-mt-6 relative z-30">
                            <form
                                onSubmit={handleSearchSubmit}
                                className="bg-white rounded-full shadow-sm sm:shadow-card border border-emerald-200/80 p-1.5 sm:p-2 flex items-center gap-1.5 sm:gap-2"
                            >
                                <div className="flex-1 flex items-center gap-2 pl-3 pr-1 min-w-0">
                                    <Search className="w-4 h-4 text-brand-600 shrink-0" />
                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        placeholder={language === 'bn' ? 'ফ্রেম, পোস্টার বা ট্যাগ খুঁজুন...' : 'Search frames or tags...'}
                                        className="w-full border-0 focus:ring-0 text-sm text-slate-800 placeholder-slate-400 py-1.5 sm:py-2 font-medium bg-transparent min-w-0"
                                    />
                                </div>

                                <div className="h-6 w-px bg-emerald-100 hidden sm:block" />

                                <select
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    className="hidden sm:block appearance-none w-40 border-0 bg-transparent bg-[length:14px_14px] bg-[right_0.5rem_center] bg-no-repeat pr-7 text-xs font-bold text-slate-600 py-2 focus:ring-0 cursor-pointer truncate"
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
                                    className="px-4 sm:px-7 py-2 sm:py-2.5 emerald-gradient hover:opacity-95 text-white font-extrabold text-xs sm:text-sm rounded-full shadow-sm transition-all active:scale-95 shrink-0"
                                >
                                    {language === 'bn' ? 'খুঁজুন' : t('explore')}
                                </button>
                            </form>
                        </section>
                    </div>
                );
            }

            case 'quick_launcher':
                return (
                    <div key="quick_launcher" data-home-section="quick_launcher">
                        <QuickLauncherSection section={section} language={language} template={activeTemplate} />
                    </div>
                );

            case 'frames_showroom':
                return (
                    <div key="frames_showroom" data-home-section="frames_showroom">
                        <FramesShowroomSection
                            section={section}
                            template={activeTemplate}
                            language={language}
                            categories={categories}
                            recentCampaigns={recentCampaigns}
                            trendingCampaigns={trendingCampaigns}
                            featuredCampaigns={featuredCampaigns}
                            editorsChoiceCampaigns={editorsChoiceCampaigns}
                            homeConfig={cfg}
                        />
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-2">
                            <AdSlot slot="home_between_sections" />
                        </div>
                    </div>
                );

            case 'feature_ecosystem':
                return (
                    <div key="feature_ecosystem" data-home-section="feature_ecosystem">
                        <FeatureEcosystemSection
                            section={section}
                            template={activeTemplate}
                            language={language}
                            stats={ecosystemStats}
                        />
                    </div>
                );

            case 'pricing_plans':
                return (
                    <div key="pricing_plans" data-home-section="pricing_plans">
                        <PricingPlansSection
                            section={section}
                            template={activeTemplate}
                            language={language}
                            plans={subscriptionPlans}
                            packPricing={packPricing}
                            paymentMethods={paymentMethods}
                        />
                    </div>
                );

            case 'automation_ai_suite':
                return (
                    <div key="automation_ai_suite" data-home-section="automation_ai_suite">
                        <AutomationAiSuiteSection
                            section={section}
                            template={activeTemplate}
                            language={language}
                        />
                    </div>
                );

            case 'creators_resources_preview':
                return (
                    <div key="creators_resources_preview" data-home-section="creators_resources_preview">
                        <CreatorsResourcesPreviewSection
                            section={section}
                            language={language}
                            topCreators={topCreators}
                            topXpMembers={topXpMembers}
                            recentResources={recentResources}
                        />
                    </div>
                );

            case 'utility_tools':
                return (
                    <div key="utility_tools" data-home-section="utility_tools">
                        <UtilityToolsStripSection section={section} template={activeTemplate} language={language} />
                    </div>
                );

            case 'categories_strip':
                return (
                    <div key="categories_strip" data-home-section="categories_strip">
                        <CategoriesStripSection
                            section={section}
                            categories={categories}
                            language={language}
                            template={activeTemplate}
                        />
                    </div>
                );

            case 'how_it_works':
                return (
                    <div key="how_it_works" data-home-section="how_it_works">
                        <HowItWorksSection section={section} template={activeTemplate} language={language} />
                    </div>
                );

            case 'community_hub':
                return (
                    <div key="community_hub" data-home-section="community_hub">
                        <CommunityHubSection
                            section={section}
                            template={activeTemplate}
                            language={language}
                            showCommunityWall={cfg.show_community_wall}
                            visibleCommunityItems={visibleCommunityItems}
                            communityTab={communityTab}
                            setCommunityTab={setCommunityTab}
                            likedSupporterIds={likedSupporterIds}
                            onLikeSupporter={handleLikeCommunityPhoto}
                            onOpenLightbox={setLightboxSupporter}
                            onImageError={(id) =>
                                setBrokenSupporterIds((prev) => {
                                    const next = new Set(prev);
                                    next.add(id);
                                    return next;
                                })
                            }
                            tutorialVideos={tutorialVideos}
                            tutorialSectionTitle={tutorialSectionTitle}
                            activePolls={activePolls}
                        />
                    </div>
                );

            case 'creator_cta':
                return (
                    <div key="creator_cta" data-home-section="creator_cta">
                        <CreatorCtaSection
                            section={section}
                            language={language}
                            hotline={hotline}
                            supportEmail={supportEmail}
                            whatsappHref={whatsappHref}
                        />
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'ফটো ফ্রেম, নিউজ কার্ড ও AI প্ল্যাটফর্ম' : 'Visual Campaign, News Card & AI Platform'} />

            <div data-home-template={activeTemplate}>
                {sections.map((section) => renderSection(section))}
            </div>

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
                                    {lightboxSupporter.campaign_title} ·{' '}
                                    {language === 'bn'
                                        ? lightboxSupporter.time_ago
                                        : lightboxSupporter.time_ago_en || lightboxSupporter.time_ago}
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
                                    <span>
                                        {likedSupporterIds.has(lightboxSupporter.id) ? 'লাইক দিয়েছেন' : 'লাইক দিন'} ({lightboxSupporter.likes_count})
                                    </span>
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
        </MainLayout>
    );
}
