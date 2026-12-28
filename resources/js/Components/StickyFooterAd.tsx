import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { X } from 'lucide-react';

export default function StickyFooterAd() {
    const { active_ads } = usePage().props as { active_ads?: Record<string, any[]> };
    const [isDismissed, setIsDismissed] = useState(false);
    const [ad, setAd] = useState<any | null>(null);

    useEffect(() => {
        const stickyAds = active_ads?.['footer_sticky'] || [];
        if (stickyAds.length === 0) return;

        const candidateAd = stickyAds[0];
        const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
        const isPreview = typeof window !== 'undefined' && (window.location.search.includes('preview_ad') || window.location.search.includes('test_ad'));

        if (!isPreview) {
            if (candidateAd.device_target === 'desktop' && isMobile) return;
            if (candidateAd.device_target === 'mobile' && !isMobile) return;

            const sessionKey = `ad_sticky_dismissed_${candidateAd.id}`;
            if (sessionStorage.getItem(sessionKey)) {
                setIsDismissed(true);
                return;
            }
        }

        setAd(candidateAd);

        // Record impression
        const impKey = `ad_sticky_imp_${candidateAd.id}`;
        if (!sessionStorage.getItem(impKey)) {
            sessionStorage.setItem(impKey, '1');
            fetch(`/ads/${candidateAd.id}/impression`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
            }).catch(() => {});
        }
    }, [active_ads]);

    if (!ad || isDismissed) return null;

    const handleDismiss = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        setIsDismissed(true);
        sessionStorage.setItem(`ad_sticky_dismissed_${ad.id}`, '1');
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

    return (
        <div className="fixed bottom-[4.25rem] md:bottom-0 left-0 right-0 z-40 px-2 sm:px-4 pb-1.5 pt-1 pointer-events-none">
            <div className="max-w-4xl mx-auto relative pointer-events-auto bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden flex items-center justify-between p-1 sm:p-2 animate-in slide-in-from-bottom-5 duration-300">
                {/* Close Button */}
                <button
                    type="button"
                    onClick={handleDismiss}
                    className="absolute -top-1 -right-1 z-10 w-6 h-6 flex items-center justify-center bg-slate-900 text-white rounded-full shadow-md hover:bg-rose-600 transition-all active:scale-95 text-xs"
                    aria-label="বিজ্ঞাপন বন্ধ করুন"
                >
                    <X className="w-3.5 h-3.5" />
                </button>

                {/* Banner Content */}
                <div className="w-full flex items-center justify-center">
                    {ad.type === 'image' && ad.image_url ? (
                        ad.target_url && (ad.target_url.startsWith('/') || /^https?:\/\//i.test(ad.target_url.trim())) ? (
                            <a
                                href={ad.target_url}
                                target={ad.open_in_new_tab ? '_blank' : '_self'}
                                rel="noreferrer noopener"
                                onClick={handleClick}
                                className="w-full flex items-center justify-center overflow-hidden rounded-xl max-h-14 sm:max-h-20"
                            >
                                <img
                                    src={ad.image_url}
                                    alt={ad.title}
                                    className="max-h-14 sm:max-h-20 w-auto object-contain"
                                />
                            </a>
                        ) : (
                            <div className="w-full flex items-center justify-center overflow-hidden rounded-xl max-h-14 sm:max-h-20">
                                <img
                                    src={ad.image_url}
                                    alt={ad.title}
                                    className="max-h-16 sm:max-h-20 w-auto object-contain"
                                />
                            </div>
                        )
                    ) : ad.type === 'code' && ad.code_snippet ? (
                        <div
                            className="w-full text-center max-h-20 overflow-hidden"
                            dangerouslySetInnerHTML={{ __html: ad.code_snippet }}
                        />
                    ) : null}
                </div>
            </div>
        </div>
    );
}
