import React, { useEffect, useState, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import { X, ExternalLink, Clock, Play } from 'lucide-react';
import { AdData } from './AdSlot';

export default function AdPopupModal() {
    const { active_ads, auth } = usePage().props as { active_ads?: Record<string, any[]>; auth?: { user?: any } };
    const [isVisible, setIsVisible] = useState(false);
    const [ad, setAd] = useState<any | null>(null);
    const [countdown, setCountdown] = useState<number>(5);
    const [canDismiss, setCanDismiss] = useState<boolean>(false);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        const popupAds = active_ads?.['popup_modal'] || [];
        if (popupAds.length === 0) return;

        const candidateAd = popupAds[0];
        const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
        const isPreview = typeof window !== 'undefined' && (window.location.search.includes('preview_ad') || window.location.search.includes('test_ad'));
        const isAdmin = auth?.user?.role === 'admin' || auth?.user?.role === 'super_admin';

        // Device check (bypass on admin preview)
        if (!isPreview) {
            if (candidateAd.device_target === 'desktop' && isMobile) return;
            if (candidateAd.device_target === 'mobile' && !isMobile) return;
        }

        // Frequency Cap check (bypass for admin or preview)
        const sessionKey = `ad_popup_shown_${candidateAd.id}`;
        const localKey = `ad_popup_24h_${candidateAd.id}`;

        if (!isPreview && !isAdmin) {
            if (candidateAd.popup_frequency === 'once_per_session') {
                if (sessionStorage.getItem(sessionKey)) return;
            } else if (candidateAd.popup_frequency === 'once_per_24h') {
                const lastShown = localStorage.getItem(localKey);
                if (lastShown) {
                    const diffHours = (Date.now() - parseInt(lastShown, 10)) / (1000 * 60 * 60);
                    if (diffHours < 24) return;
                }
            }
        }

        // Delay timer (immediate for preview, or fast 1s if delay is 0/1)
        const delaySeconds = isPreview ? 0.3 : (candidateAd.popup_delay_seconds !== undefined ? Math.max(0.5, candidateAd.popup_delay_seconds) : 1.5);
        const timer = setTimeout(() => {
            setAd(candidateAd);
            setIsVisible(true);

            // Initialize skip countdown timer
            const skipTimer = candidateAd.can_skip !== false ? (candidateAd.skip_timer_seconds ?? 5) : 10;
            setCountdown(skipTimer);
            setCanDismiss(skipTimer === 0);

            // Track impression
            fetch(`/ads/${candidateAd.id}/impression`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
            }).catch(() => {});
        }, delaySeconds * 1000);

        return () => clearTimeout(timer);
    }, [active_ads, auth]);

    // Handle skip countdown timer ticking
    useEffect(() => {
        if (!isVisible || !ad) return;

        if (countdown > 0) {
            timerRef.current = setTimeout(() => {
                setCountdown((prev) => {
                    const next = prev - 1;
                    if (next <= 0) {
                        setCanDismiss(true);
                        return 0;
                    }
                    return next;
                });
            }, 1000);
        } else {
            setCanDismiss(true);
        }

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [isVisible, ad, countdown]);

    if (!isVisible || !ad) return null;

    const handleClose = () => {
        setIsVisible(false);
        if (ad) {
            sessionStorage.setItem(`ad_popup_shown_${ad.id}`, '1');
            localStorage.setItem(`ad_popup_24h_${ad.id}`, Date.now().toString());
        }
    };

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

    // Modal sizing by variant
    const getModalContainerClasses = () => {
        switch (ad.size_variant) {
            case 'popup_portrait':
                return 'max-w-[480px] aspect-[5/7] max-h-[85vh]';
            case 'popup_landscape':
                return 'max-w-[720px] aspect-[8/5] max-h-[80vh]';
            case 'popup_square':
            default:
                return 'max-w-[540px] aspect-square max-h-[85vh]';
        }
    };

    const isContain = ad.image_fit === 'contain';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-300">
            {/* Backdrop click to dismiss if countdown reached */}
            <div className="fixed inset-0" onClick={() => canDismiss && handleClose()} />

            {/* Modal Box */}
            <div
                className={`relative z-10 w-full ${getModalContainerClasses()} bg-white rounded-3xl shadow-2xl overflow-hidden border border-white/20 transform transition-all animate-in zoom-in-95 duration-300 flex flex-col`}
                style={ad.custom_width && ad.custom_height ? { maxWidth: `${ad.custom_width}px`, aspectRatio: `${ad.custom_width}/${ad.custom_height}` } : undefined}
            >
                {/* Top Control Bar: Countdown Timer & Skip Button */}
                <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
                    {/* Live Countdown Badge */}
                    {!canDismiss && countdown > 0 && (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/85 text-white/95 text-xs font-bold shadow-lg backdrop-blur-md border border-white/10 select-none animate-pulse">
                            <Clock className="w-3.5 h-3.5 text-amber-400" />
                            <span>{countdown}s পর স্কিপ</span>
                        </div>
                    )}

                    {/* High-visibility Skip Button once countdown is done */}
                    {canDismiss && (
                        <button
                            type="button"
                            onClick={handleClose}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white text-xs font-extrabold shadow-xl backdrop-blur-md border border-white/20 active:scale-95 transition-all cursor-pointer group"
                            aria-label="বিজ্ঞাপন স্কিপ করুন"
                        >
                            <span>স্কিপ করুন</span>
                            <X className="w-4 h-4 text-rose-400 group-hover:text-rose-300" />
                        </button>
                    )}

                    {/* Standard Icon Dismiss Button (enabled once canDismiss) */}
                    {canDismiss && (
                        <button
                            type="button"
                            onClick={handleClose}
                            className="w-8 h-8 flex items-center justify-center bg-slate-900/80 hover:bg-slate-900 text-white rounded-full shadow-lg backdrop-blur-md border border-white/10 transition-all active:scale-95 cursor-pointer"
                            aria-label="বন্ধ করুন"
                            title="বিজ্ঞাপন বন্ধ করুন"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>

                {/* Ad Content */}
                {ad.type === 'image' && ad.image_url ? (
                    ad.target_url && (ad.target_url.startsWith('/') || /^https?:\/\//i.test(ad.target_url.trim())) ? (
                        <a
                            href={ad.target_url}
                            target={ad.open_in_new_tab ? '_blank' : '_self'}
                            rel="noreferrer noopener"
                            onClick={handleClick}
                            className="w-full h-full block relative group cursor-pointer overflow-hidden bg-slate-950 flex items-center justify-center"
                        >
                            <img
                                src={ad.image_url}
                                alt={ad.title}
                                className={`w-full h-full ${isContain ? 'object-contain' : 'object-cover'} object-center transition-transform duration-500 group-hover:scale-[1.01]`}
                            />
                            {/* Sponsor Indicator */}
                            <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-md bg-slate-900/75 text-white/90 text-[10px] font-bold backdrop-blur-md border border-white/10">
                                Sponsored
                            </span>
                        </a>
                    ) : (
                        <div className="w-full h-full relative overflow-hidden bg-slate-950 flex items-center justify-center">
                            <img
                                src={ad.image_url}
                                alt={ad.title}
                                className={`w-full h-full ${isContain ? 'object-contain' : 'object-cover'} object-center`}
                            />
                            <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-md bg-slate-900/75 text-white/90 text-[10px] font-bold backdrop-blur-md border border-white/10">
                                Sponsored
                            </span>
                        </div>
                    )
                ) : ad.type === 'code' && ad.code_snippet ? (
                    <div
                        className="w-full h-full p-4 overflow-auto flex items-center justify-center bg-white"
                        dangerouslySetInnerHTML={{ __html: ad.code_snippet }}
                    />
                ) : null}
            </div>
        </div>
    );
}
