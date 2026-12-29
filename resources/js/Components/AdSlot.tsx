import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Megaphone } from 'lucide-react';
import AdCodeEmbed, { filterAdsByDevice, isSafeAdUrl, trackAdClick } from './AdCodeEmbed';

export interface AdData {
    id: number;
    title: string;
    slot: string;
    size_variant: string;
    type: 'image' | 'code';
    image_url?: string;
    image_fit?: 'contain' | 'cover';
    target_url?: string;
    open_in_new_tab: boolean;
    code_snippet?: string;
    device_target: 'all' | 'desktop' | 'mobile';
    audience_target?: 'all' | 'guests_only' | 'users_only' | 'creators_only';
    hide_for_pro?: boolean;
    can_skip?: boolean;
    skip_timer_seconds?: number;
    custom_width?: number | null;
    custom_height?: number | null;
    order: number;
}

interface AdSlotProps {
    slot: string;
    ad?: AdData;
    className?: string;
    fallback?: React.ReactNode;
    showLabel?: boolean;
    allowPlaceholder?: boolean;
}

export default function AdSlot({
    slot,
    ad: customAd,
    className = '',
    fallback = null,
    showLabel = true,
    allowPlaceholder = true,
}: AdSlotProps) {
    const { active_ads, ads_meta } = usePage().props as {
        active_ads?: Record<string, AdData[]>;
        ads_meta?: { placeholder_enabled?: boolean; placeholder_url?: string };
    };
    const containerRef = useRef<HTMLDivElement>(null);
    const [hasImpressionRecorded, setHasImpressionRecorded] = useState(false);
    const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
    const [rotationSeed] = useState(() => Math.floor(Math.random() * 100000));

    useEffect(() => {
        const checkDevice = () => {
            setIsMobile(window.innerWidth < 768);
        };
        checkDevice();
        window.addEventListener('resize', checkDevice);
        return () => window.removeEventListener('resize', checkDevice);
    }, []);

    // Filter by device FIRST, then rotate across eligible ads sharing the same priority order
    const ad = useMemo(() => {
        if (customAd) {
            const matched = filterAdsByDevice([customAd], isMobile);
            return matched[0] || null;
        }
        const rawSlotAds = active_ads?.[slot] || [];
        const eligible = filterAdsByDevice(rawSlotAds, isMobile);
        if (eligible.length === 0) return null;
        if (eligible.length === 1) return eligible[0];

        const topOrder = eligible[0].order ?? 0;
        const topPool = eligible.filter((item) => (item.order ?? 0) === topOrder);
        return topPool[rotationSeed % topPool.length];
    }, [customAd, active_ads, slot, isMobile, rotationSeed]);

    // IntersectionObserver for impression tracking
    useEffect(() => {
        if (!ad || hasImpressionRecorded) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const entry = entries[0];
                if (entry && entry.isIntersecting) {
                    const sessionKey = `ad_imp_${ad.id}`;
                    if (!sessionStorage.getItem(sessionKey)) {
                        sessionStorage.setItem(sessionKey, '1');
                        fetch(`/ads/${ad.id}/impression`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-Requested-With': 'XMLHttpRequest',
                                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                            },
                        }).catch(() => {});
                    }
                    setHasImpressionRecorded(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.3 }
        );

        if (containerRef.current) {
            observer.observe(containerRef.current);
        }

        return () => observer.disconnect();
    }, [ad, hasImpressionRecorded]);

    if (!ad) {
        if (fallback) return <>{fallback}</>;
        if (allowPlaceholder && ads_meta?.placeholder_enabled && slot !== 'header_top' && slot !== 'download_success_modal') {
            const target = isSafeAdUrl(ads_meta.placeholder_url) ? ads_meta.placeholder_url! : '/contact';
            const isInternal = target.startsWith('/') && !target.startsWith('//');
            const badge = (
                <div className={`w-full rounded-2xl border border-dashed border-emerald-200 dark:border-slate-700 bg-emerald-50/40 dark:bg-slate-900/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:border-brand-400 transition-colors ${className}`}>
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-bold">
                        <Megaphone className="w-4 h-4 text-brand-600 dark:text-emerald-400 shrink-0" />
                        <span>এখানে আপনার বিজ্ঞাপন দিন — হাজারো বাংলাদেশি ডিজাইনার ও পাঠকের কাছে পৌঁছান</span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-brand-700 dark:text-emerald-300 font-extrabold shrink-0">
                        যোগাযোগ করুন →
                    </span>
                </div>
            );
            return isInternal ? (
                <Link href={target} className="block my-3">
                    {badge}
                </Link>
            ) : (
                <a href={target} target="_blank" rel="noreferrer noopener" className="block my-3">
                    {badge}
                </a>
            );
        }
        return null;
    }

    const getVariantClasses = () => {
        switch (ad.size_variant) {
            case 'billboard_panoramic':
                return 'w-full max-w-6xl aspect-[4/1] min-h-[140px] md:min-h-[240px]';
            case 'billboard_mega':
                return 'w-full max-w-5xl aspect-[97/25] min-h-[120px] md:min-h-[220px]';
            case 'leaderboard_super':
                return 'w-full max-w-[970px] min-h-[60px] md:h-[90px]';
            case 'leaderboard_standard':
                return 'w-full max-w-[728px] min-h-[60px] md:h-[90px]';
            case 'rect_large':
                return 'w-full max-w-[336px] min-h-[250px] md:h-[280px]';
            case 'rect_medium':
                return 'w-full max-w-[300px] h-[250px]';
            case 'square_small':
                return 'w-full max-w-[250px] aspect-square';
            case 'half_page':
                return 'w-full max-w-[300px] min-h-[400px] md:h-[600px]';
            case 'skyscraper_wide':
                return 'w-full max-w-[160px] h-[600px]';
            case 'mobile_leaderboard':
                return 'w-full max-w-[320px] h-[50px]';
            case 'mobile_large_banner':
                return 'w-full max-w-[320px] h-[100px]';
            case 'download_dialog_banner':
                return 'w-full max-w-[580px] min-h-[80px] md:h-[130px]';
            case 'sticky_bottom_bar':
                return 'w-full max-w-5xl min-h-[60px] md:h-[80px]';
            default:
                return 'w-full max-w-4xl h-auto';
        }
    };

    const customStyle =
        ad.custom_width && ad.custom_height
            ? { maxWidth: `${ad.custom_width}px`, aspectRatio: `${ad.custom_width}/${ad.custom_height}` }
            : undefined;

    return (
        <div
            ref={containerRef}
            className={`relative group mx-auto flex flex-col items-center justify-center my-4 overflow-hidden rounded-2xl ${className}`}
        >
            {showLabel && (
                <div className="w-full flex items-center justify-between px-2 py-0.5 text-[10px] text-slate-400 dark:text-slate-500 font-semibold tracking-wider uppercase select-none">
                    <span className="flex items-center gap-1">
                        <span>বিজ্ঞাপন</span>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <span className="text-[9px] font-normal">Sponsored</span>
                    </span>
                    {ad.title && (
                        <span className="text-[9px] font-normal truncate max-w-[160px]">
                            {ad.title}
                        </span>
                    )}
                </div>
            )}

            {ad.type === 'image' && isSafeAdUrl(ad.image_url) ? (
                isSafeAdUrl(ad.target_url) ? (
                    <a
                        href={ad.target_url}
                        target={ad.open_in_new_tab ? '_blank' : '_self'}
                        rel="noreferrer noopener"
                        onClick={() => trackAdClick(ad.id)}
                        style={customStyle}
                        className={`relative block overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-2xs hover:shadow-md transition-all duration-300 active:scale-[0.99] bg-slate-900/5 dark:bg-slate-800/40 ${getVariantClasses()}`}
                        title={ad.title}
                    >
                        <img
                            src={ad.image_url}
                            alt={ad.title}
                            className={`w-full h-full ${ad.image_fit === 'contain' ? 'object-contain' : 'object-cover'} object-center rounded-xl`}
                            loading="lazy"
                        />
                    </a>
                ) : (
                    <div
                        style={customStyle}
                        className={`relative overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-2xs bg-slate-900/5 dark:bg-slate-800/40 ${getVariantClasses()}`}
                    >
                        <img
                            src={ad.image_url}
                            alt={ad.title}
                            className={`w-full h-full ${ad.image_fit === 'contain' ? 'object-contain' : 'object-cover'} object-center rounded-xl`}
                            loading="lazy"
                        />
                    </div>
                )
            ) : ad.type === 'code' && ad.code_snippet ? (
                <AdCodeEmbed
                    html={ad.code_snippet}
                    style={customStyle}
                    className={`relative overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center ${getVariantClasses()}`}
                />
            ) : null}
        </div>
    );
}
