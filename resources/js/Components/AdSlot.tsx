import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { ExternalLink, Info } from 'lucide-react';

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
}

export default function AdSlot({
    slot,
    ad: customAd,
    className = '',
    fallback = null,
    showLabel = true,
}: AdSlotProps) {
    const { active_ads } = usePage().props as { active_ads?: Record<string, AdData[]> };
    const containerRef = useRef<HTMLDivElement>(null);
    const [hasImpressionRecorded, setHasImpressionRecorded] = useState(false);
    const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 768 : false);

    // Pick ad from props or global shared active_ads
    const adsForSlot = active_ads?.[slot] || [];
    const ad = customAd || (adsForSlot.length > 0 ? adsForSlot[0] : null);

    // Detect mobile viewport
    useEffect(() => {
        const checkDevice = () => {
            setIsMobile(window.innerWidth < 768);
        };
        checkDevice();
        window.addEventListener('resize', checkDevice);
        return () => window.removeEventListener('resize', checkDevice);
    }, []);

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
        return fallback ? <>{fallback}</> : null;
    }

    // Filter by device target
    if (ad.device_target === 'desktop' && isMobile) return null;
    if (ad.device_target === 'mobile' && !isMobile) return null;

    const handleClick = () => {
        try {
            fetch(`/ads/${ad.id}/click`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
            }).catch(() => {});
        } catch (_) {}
    };

    // Styling rules based on size_variant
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

    return (
        <div
            ref={containerRef}
            className={`relative group mx-auto flex flex-col items-center justify-center my-4 overflow-hidden rounded-2xl ${className}`}
        >
            {/* Sponsor Label */}
            {showLabel && (
                <div className="w-full flex items-center justify-between px-2 py-0.5 text-[10px] text-slate-400 font-semibold tracking-wider uppercase select-none">
                    <span className="flex items-center gap-1">
                        <span>বিজ্ঞাপন</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-[9px] text-slate-400 font-normal">Sponsored</span>
                    </span>
                    {ad.title && (
                        <span className="text-[9px] text-slate-400 font-normal truncate max-w-[150px]">
                            {ad.title}
                        </span>
                    )}
                </div>
            )}

            {/* Ad Content */}
            {ad.type === 'image' && ad.image_url ? (
                ad.target_url && (ad.target_url.startsWith('/') || /^https?:\/\//i.test(ad.target_url.trim())) ? (
                    <a
                        href={ad.target_url}
                        target={ad.open_in_new_tab ? '_blank' : '_self'}
                        rel="noreferrer noopener"
                        onClick={handleClick}
                        style={ad.custom_width && ad.custom_height ? { maxWidth: `${ad.custom_width}px`, aspectRatio: `${ad.custom_width}/${ad.custom_height}` } : undefined}
                        className={`relative block overflow-hidden rounded-xl border border-slate-200/80 shadow-2xs hover:shadow-md transition-all duration-300 active:scale-[0.99] bg-slate-900/5 ${getVariantClasses()}`}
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
                        style={ad.custom_width && ad.custom_height ? { maxWidth: `${ad.custom_width}px`, aspectRatio: `${ad.custom_width}/${ad.custom_height}` } : undefined}
                        className={`relative overflow-hidden rounded-xl border border-slate-200/80 shadow-2xs bg-slate-900/5 ${getVariantClasses()}`}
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
                <div
                    style={ad.custom_width && ad.custom_height ? { maxWidth: `${ad.custom_width}px`, aspectRatio: `${ad.custom_width}/${ad.custom_height}` } : undefined}
                    className={`relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50 flex items-center justify-center ${getVariantClasses()}`}
                    dangerouslySetInnerHTML={{ __html: ad.code_snippet }}
                />
            ) : null}
        </div>
    );
}
