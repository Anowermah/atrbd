import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import { 
    Sparkles, ArrowRight, Flame, ChevronLeft, ChevronRight, 
    Star, Shield, Download, CheckCircle, RefreshCw 
} from 'lucide-react';

export interface HeroSlideData {
    id: number;
    title: string;
    title_bn?: string;
    subtitle?: string;
    subtitle_bn?: string;
    badge_text?: string;
    badge_text_bn?: string;
    image_url: string;
    thumb_url?: string | null;
    secondary_image_url?: string | null;
    secondary_thumb_url?: string | null;
    cta_text?: string;
    cta_text_bn?: string;
    cta_link?: string;
    secondary_cta_text?: string;
    secondary_cta_text_bn?: string;
    secondary_cta_link?: string;
    theme_gradient?: string;
    order?: number;
    is_active?: boolean;
}

interface HeroEventSliderProps {
    slides: HeroSlideData[];
    autoplay?: boolean;
    interval?: number;
    fallbackSettings?: Record<string, any>;
}

export default function HeroEventSlider({
    slides = [],
    autoplay = true,
    interval = 5,
    fallbackSettings = {},
}: HeroEventSliderProps) {
    const { language, t } = useLanguage();
    const [current, setCurrent] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);
    const [secImgFailed, setSecImgFailed] = useState<Record<number, boolean>>({});
    const [mainImgFailed, setMainImgFailed] = useState<Record<number, boolean>>({});

    const validSlides = slides.filter(s => s.is_active !== false);
    const total = validSlides.length;

    // Keep current index within bounds if slide count shrinks
    useEffect(() => {
        if (current >= total && total > 0) {
            setCurrent(0);
        }
    }, [current, total]);

    // Next / Prev slide handlers
    const nextSlide = useCallback(() => {
        if (total === 0) return;
        setCurrent(prev => (prev + 1) % total);
    }, [total]);

    const prevSlide = useCallback(() => {
        if (total === 0) return;
        setCurrent(prev => (prev - 1 + total) % total);
    }, [total]);

    // Autoplay timer with pause guard
    useEffect(() => {
        if (!autoplay || isPaused || total <= 1) return;

        const delay = Math.max(3000, (interval || 5) * 1000);
        const timer = setInterval(() => {
            nextSlide();
        }, delay);

        return () => clearInterval(timer);
    }, [autoplay, isPaused, interval, total, nextSlide, current]);

    // Keyboard navigation (left/right arrows)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (total <= 1) return;
            if (e.key === 'ArrowLeft') {
                prevSlide();
            } else if (e.key === 'ArrowRight') {
                nextSlide();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [total, prevSlide, nextSlide]);

    // Safe touch swipe handlers that don't conflict with vertical scrolling
    const handleTouchStart = (e: React.TouchEvent) => {
        setTouchStart({
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
        });
        setIsPaused(false);
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (!touchStart) return;
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        const diffX = touchStart.x - touchEndX;
        const diffY = touchStart.y - touchEndY;

        // Only trigger slide transition if horizontal movement exceeds vertical scroll
        if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
            if (diffX > 0) {
                nextSlide();
            } else {
                prevSlide();
            }
        }
        setTouchStart(null);
        setIsPaused(false);
    };

    // Safe desktop hover (ignores touch events)
    const handleMouseEnter = () => {
        if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
            setIsPaused(true);
        }
    };

    const handleMouseLeave = () => {
        setIsPaused(false);
    };

    // If no active slides exist, render graceful static hero
    if (total === 0) {
        return (
            <section className="relative overflow-hidden pt-8 pb-16 lg:pt-16 lg:pb-24 bg-gradient-to-b from-brand-50/60 via-white to-[#F8F9FC]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto space-y-6">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-100/70 text-brand-700 text-xs font-bold border border-brand-200">
                            <Sparkles className="w-3.5 h-3.5 text-brand-600 animate-pulse" />
                            <span>{fallbackSettings?.hero_badge || t('trustedBy')}</span>
                        </div>
                        <h1 className="text-3xl sm:text-5xl font-black text-gray-900 tracking-tight leading-tight">
                            {fallbackSettings?.hero_title || t('heroTitle')}
                        </h1>
                        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                            {fallbackSettings?.hero_subtitle || t('heroSubtitle')}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <Link
                                href="/explore"
                                className="px-7 py-3 text-xs font-black text-white bg-gradient-to-r from-violet-600 to-indigo-600 rounded-full shadow-md"
                            >
                                {fallbackSettings?.hero_cta_text || t('exploreCampaigns')}
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    const activeSlide = validSlides[current] || validSlides[0];

    // Theme pastel surface gradient (light, breathable, dark-mode safe)
    const getThemeSurface = (theme?: string) => {
        switch (theme) {
            case 'amber':
                return 'from-amber-100/75 via-orange-50/55 to-[#f0fdf4] dark:from-amber-950/35 dark:via-slate-900 dark:to-slate-950';
            case 'crimson':
                return 'from-rose-100/75 via-pink-50/55 to-[#f0fdf4] dark:from-rose-950/35 dark:via-slate-900 dark:to-slate-950';
            case 'ocean':
                return 'from-sky-100/80 via-cyan-50/60 to-[#f0fdf4] dark:from-sky-950/35 dark:via-slate-900 dark:to-slate-950';
            case 'sunset':
                return 'from-orange-100/75 via-rose-50/55 to-[#f0fdf4] dark:from-orange-950/35 dark:via-slate-900 dark:to-slate-950';
            default: // emerald / violet
                return 'from-emerald-100/80 via-teal-50/60 to-[#f0fdf4] dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-950';
        }
    };

    // Fast radial-gradient aurora colors (no heavy filter: blur() cost on mobile)
    const getOrbColors = (theme?: string): [string, string] => {
        switch (theme) {
            case 'amber':
                return ['rgba(251, 191, 36, 0.28)', 'rgba(249, 115, 22, 0.18)'];
            case 'crimson':
                return ['rgba(251, 113, 133, 0.26)', 'rgba(244, 63, 94, 0.16)'];
            case 'ocean':
                return ['rgba(56, 189, 248, 0.28)', 'rgba(20, 184, 166, 0.18)'];
            case 'sunset':
                return ['rgba(251, 146, 60, 0.26)', 'rgba(236, 72, 153, 0.16)'];
            default:
                return ['rgba(16, 185, 129, 0.26)', 'rgba(45, 212, 191, 0.20)'];
        }
    };

    const getThemePill = (theme?: string) => {
        switch (theme) {
            case 'emerald':
                return 'bg-emerald-50 text-emerald-800 border-emerald-200/80';
            case 'amber':
                return 'bg-amber-50 text-amber-800 border-amber-200/80';
            case 'crimson':
                return 'bg-rose-50 text-rose-800 border-rose-200/80';
            case 'ocean':
                return 'bg-blue-50 text-blue-800 border-blue-200/80';
            case 'sunset':
                return 'bg-orange-50 text-orange-800 border-orange-200/80';
            default:
                return 'bg-violet-50 text-violet-800 border-violet-200/80';
        }
    };

    const getThemeButton = (theme?: string) => {
        switch (theme) {
            case 'emerald':
                return 'from-emerald-600 via-teal-600 to-green-600 shadow-emerald-500/25';
            case 'amber':
                return 'from-amber-600 via-orange-500 to-yellow-600 shadow-amber-500/25';
            case 'crimson':
                return 'from-rose-600 via-red-600 to-amber-600 shadow-rose-500/25';
            case 'ocean':
                return 'from-blue-600 via-indigo-600 to-sky-600 shadow-blue-500/25';
            case 'sunset':
                return 'from-orange-500 via-pink-600 to-purple-600 shadow-pink-500/25';
            default:
                return 'from-violet-600 via-indigo-600 to-purple-600 shadow-violet-500/25';
        }
    };

    const titleText = (language === 'bn' && activeSlide.title_bn) ? activeSlide.title_bn : activeSlide.title;
    const subtitleText = (language === 'bn' && activeSlide.subtitle_bn) 
        ? activeSlide.subtitle_bn 
        : (activeSlide.subtitle || fallbackSettings?.hero_subtitle || t('heroSubtitle'));
    const badgeText = (language === 'bn' && activeSlide.badge_text_bn) 
        ? activeSlide.badge_text_bn 
        : (activeSlide.badge_text || fallbackSettings?.hero_badge || t('trustedBy'));
    const ctaText = (language === 'bn' && activeSlide.cta_text_bn) 
        ? activeSlide.cta_text_bn 
        : (activeSlide.cta_text || fallbackSettings?.hero_cta_text || t('exploreCampaigns'));
    const secondaryCtaText = (language === 'bn' && activeSlide.secondary_cta_text_bn) 
        ? activeSlide.secondary_cta_text_bn 
        : (activeSlide.secondary_cta_text || fallbackSettings?.hero_secondary_cta_text || t('startCampaign'));

    const ctaLink = activeSlide.cta_link || '/explore';
    const secondaryCtaLink = activeSlide.secondary_cta_link || '/campaigns/create';

    const mainImageUrl = mainImgFailed[activeSlide.id]
        ? '/storage/frames/bangladesh-independence.png'
        : (activeSlide.thumb_url || activeSlide.image_url || '/storage/frames/bangladesh-independence.png');

    const secondaryImageUrl = activeSlide.secondary_thumb_url || activeSlide.secondary_image_url || '';
    const hasSecondaryImage = Boolean(secondaryImageUrl && !secImgFailed[activeSlide.id]);

    const [orbA, orbB] = getOrbColors(activeSlide.theme_gradient);
    const delayMs = Math.max(3000, (interval || 5) * 1000);

    return (
        <section
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={`relative overflow-hidden pt-5 pb-10 sm:pt-10 sm:pb-16 lg:pt-12 lg:pb-20 bg-gradient-to-br ${getThemeSurface(activeSlide.theme_gradient)} transition-colors duration-700 select-none`}
        >
            {/* Subtle geometric dot grid texture (GPU cheap, zero images) */}
            <div className="hero-dot-grid absolute inset-0 z-0 pointer-events-none" aria-hidden="true" />

            {/* Lightweight radial-gradient aurora orbs (proper z-0 so visible above section bg!) */}
            <div
                className="hero-orb-a absolute -top-24 -right-20 w-[340px] h-[340px] sm:w-[540px] sm:h-[540px] rounded-full z-0 pointer-events-none"
                style={{ background: `radial-gradient(circle, ${orbA} 0%, transparent 70%)` }}
                aria-hidden="true"
            />
            <div
                className="hero-orb-b absolute -bottom-24 -left-20 w-[300px] h-[300px] sm:w-[460px] sm:h-[460px] rounded-full z-0 pointer-events-none"
                style={{ background: `radial-gradient(circle, ${orbB} 0%, transparent 70%)` }}
                aria-hidden="true"
            />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                {/* Carousel Card & Slide Content with Smooth Transition Key */}
                <div 
                    key={`hero-slide-${activeSlide.id}-${current}`}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-12 items-center sm:min-h-[440px] animate-in fade-in zoom-in-[0.98] duration-500"
                >
                    {/* Left Column: Text, Badges, and Action Buttons */}
                    <div className="lg:col-span-7 space-y-3.5 sm:space-y-6 text-center lg:text-left">
                        {/* Event Badge (single clean pill, no double border) */}
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${getThemePill(activeSlide.theme_gradient)}`}>
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>{badgeText}</span>
                        </span>

                        {/* Slide Title */}
                        <h1 className="text-[22px] sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-snug sm:leading-[1.15]">
                            {titleText}
                        </h1>

                        {/* Slide Subtitle */}
                        <p className="text-[13px] sm:text-base text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal line-clamp-2 sm:line-clamp-none">
                            {subtitleText}
                        </p>

                        {/* Compact Mobile Frame Preview Thumbnail */}
                        <Link
                            href={ctaLink}
                            className="hero-frame-float sm:hidden mx-auto w-36 aspect-square rounded-2xl bg-white p-2 shadow-lg ring-1 ring-emerald-200/70 flex items-center justify-center"
                        >
                            <img
                                src={mainImageUrl}
                                alt={titleText}
                                loading={current === 0 ? 'eager' : 'lazy'}
                                decoding="async"
                                fetchPriority={current === 0 ? 'high' : 'auto'}
                                className="w-full h-full object-contain drop-shadow-sm"
                                onError={() => setMainImgFailed(prev => ({ ...prev, [activeSlide.id]: true }))}
                            />
                        </Link>

                        {/* Call-to-Action Buttons (1 clean primary CTA on mobile, both on desktop) */}
                        <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-2.5 sm:gap-3.5 pt-0.5 sm:pt-2 w-full max-w-md mx-auto lg:mx-0">
                            <Link
                                href={ctaLink}
                                className={`w-full sm:w-auto px-6 sm:px-8 py-3 sm:py-3.5 text-sm font-black text-white bg-gradient-to-r ${getThemeButton(activeSlide.theme_gradient)} hover:brightness-110 rounded-full shadow-md active:scale-95 transition-all text-center flex items-center justify-center gap-2`}
                            >
                                <span>{ctaText}</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>

                            <Link
                                href={secondaryCtaLink}
                                className="hidden sm:inline-flex w-full sm:w-auto px-6 sm:px-7 py-3 sm:py-3.5 text-xs sm:text-sm font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200/90 rounded-full shadow-xs active:scale-95 transition-all text-center"
                            >
                                {secondaryCtaText}
                            </Link>
                        </div>

                        {/* Minimalist Trust Features (desktop only for clean mobile above-the-fold) */}
                        <div className="hidden sm:flex pt-2 flex-wrap items-center justify-center lg:justify-start gap-2.5 text-xs font-semibold text-slate-500">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/60 shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                {language === 'bn' ? '১-ক্লিকে ইনস্ট্যান্ট' : '1-Click Instant'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/60 shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
                                {language === 'bn' ? 'আল্ট্রা এইচডি পিএনজি' : 'Ultra HD PNG'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200/60 shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                {language === 'bn' ? '১০০% ফ্রি' : '100% Free'}
                            </span>
                        </div>
                    </div>

                    {/* Right Column: 3D Floating Frames Showcase */}
                    <div className="hidden sm:flex lg:col-span-5 relative items-center justify-center overflow-hidden py-4 max-w-full">
                        <div className="relative w-full max-w-[420px] aspect-square flex items-center justify-center">
                            {/* Main Frame Showcase (Clickable) */}
                            <Link
                                href={ctaLink}
                                className={`hero-frame-float w-56 sm:w-64 aspect-square rounded-3xl bg-white p-3.5 shadow-2xl border border-white/80 ring-1 ring-emerald-200/60 transition-transform duration-300 z-20 block group cursor-pointer ${
                                    hasSecondaryImage ? 'absolute top-0 right-4 rotate-6 hover:rotate-0 hover:scale-105' : 'relative hover:scale-105'
                                }`}
                            >
                                <div
                                    className="w-full h-full rounded-2xl overflow-hidden relative flex items-center justify-center"
                                    style={{
                                        backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                        backgroundSize: '12px 12px',
                                        backgroundColor: '#f8fafc',
                                    }}
                                >
                                    <img
                                        src={mainImageUrl}
                                        alt={titleText}
                                        loading={current === 0 ? 'eager' : 'lazy'}
                                        decoding="async"
                                        fetchPriority={current === 0 ? 'high' : 'auto'}
                                        className="w-full h-full object-contain filter drop-shadow-md group-hover:scale-105 transition-transform duration-300"
                                        onError={() => setMainImgFailed(prev => ({ ...prev, [activeSlide.id]: true }))}
                                    />
                                </div>
                                <div className="absolute -bottom-3 -left-3 bg-white px-3.5 py-1.5 rounded-full shadow-lg border border-slate-100 text-[11px] font-black text-emerald-600 flex items-center gap-1.5">
                                    <Flame className="w-3.5 h-3.5 fill-emerald-500" />
                                    <span>{language === 'bn' ? 'ইভেন্ট ফ্রেম' : 'Featured Frame'}</span>
                                </div>
                            </Link>

                            {/* Secondary Frame Showcase (Offset collage effect) - Only shown if image is valid */}
                            {hasSecondaryImage && (
                                <Link
                                    href={ctaLink}
                                    className="absolute bottom-2 left-4 w-52 sm:w-60 aspect-square rounded-3xl bg-white p-3 shadow-xl border border-slate-100 -rotate-6 hover:rotate-0 hover:scale-105 transition-all duration-300 z-10 block group"
                                >
                                    <div
                                        className="w-full h-full rounded-2xl overflow-hidden relative flex items-center justify-center"
                                        style={{
                                            backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                            backgroundSize: '12px 12px',
                                            backgroundColor: '#f8fafc',
                                        }}
                                    >
                                        <img
                                            src={secondaryImageUrl}
                                            alt={`${titleText} — preview`}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-contain filter drop-shadow-md group-hover:scale-105 transition-transform duration-300"
                                            onError={() => setSecImgFailed(prev => ({ ...prev, [activeSlide.id]: true }))}
                                        />
                                    </div>
                                    <div className="absolute -top-3 -right-3 bg-white px-3 py-1.5 rounded-full shadow-md border border-emerald-100 text-[11px] font-bold text-brand-700 flex items-center gap-1">
                                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                        <span>{language === 'bn' ? 'ট্রেন্ডিং' : 'Trending'}</span>
                                    </div>
                                </Link>
                            )}
                        </div>
                    </div>
                </div>

                {/* Slider Controls: Arrows & Navigation Indicators */}
                {total > 1 && (
                    <div className="mt-3 sm:mt-8 pt-2.5 sm:pt-4 border-t border-slate-200/60 flex items-center justify-between">
                        {/* Slide Dots with animated GPU auto-progress bar */}
                        <div className="flex items-center gap-2">
                            {validSlides.map((s, idx) => {
                                const isActive = idx === current;
                                return (
                                    <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => setCurrent(idx)}
                                        className={`relative overflow-hidden rounded-full transition-all duration-300 ${
                                            isActive
                                                ? 'w-10 sm:w-12 h-2.5 bg-slate-900/15 dark:bg-white/20'
                                                : 'w-2.5 h-2.5 bg-slate-400/45 hover:bg-slate-500/70'
                                        }`}
                                        title={`Slide ${idx + 1}`}
                                        aria-label={`Slide ${idx + 1}`}
                                    >
                                        {isActive && (
                                            <span
                                                key={`prog-${activeSlide.id}-${current}-${autoplay && !isPaused ? 'run' : 'pause'}`}
                                                className="hero-progress-bar absolute inset-0 rounded-full emerald-gradient"
                                                style={{
                                                    animationDuration: `${delayMs}ms`,
                                                    animationPlayState: autoplay && !isPaused ? 'running' : 'paused',
                                                    transform: autoplay ? undefined : 'scaleX(1)',
                                                }}
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Number counter & Left/Right Arrows */}
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            <span className="hidden sm:inline text-xs font-black text-slate-500 tracking-wider">
                                0{current + 1} <span className="text-slate-300">/</span> 0{total}
                            </span>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={prevSlide}
                                    className="w-8 h-8 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-brand-300 text-slate-700 hover:text-brand-700 flex items-center justify-center shadow-xs transition-all active:scale-95"
                                    title="Previous Slide"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={nextSlide}
                                    className="w-8 h-8 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-brand-300 text-slate-700 hover:text-brand-700 flex items-center justify-center shadow-xs transition-all active:scale-95"
                                    title="Next Slide"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Subtle zero-cost bottom curve blending hero tint into page canvas */}
            <svg
                viewBox="0 0 1440 48"
                fill="none"
                preserveAspectRatio="none"
                className="absolute bottom-0 left-0 right-0 w-full h-6 sm:h-9 pointer-events-none z-10 text-[#f0fdf4] dark:text-slate-950"
                aria-hidden="true"
            >
                <path d="M0 24C240 52 480 4 720 22C960 40 1200 10 1440 28V48H0V24Z" fill="currentColor" fillOpacity="0.9" />
            </svg>
        </section>
    );
}
