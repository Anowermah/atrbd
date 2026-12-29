import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Download, Smartphone, WifiOff, X, Share, RefreshCw, Sparkles } from 'lucide-react';
import { usePwa } from '@/lib/pwa';

const DISMISS_KEY = 'atrbd_pwa_install_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

interface PwaInstallBannerProps {
    hideInstallBanner?: boolean;
}

export default function PwaInstallBanner({ hideInstallBanner = false }: PwaInstallBannerProps) {
    const { platform_settings, active_ads } = (usePage?.()?.props || {}) as any;
    const hasMobileStickyAd = Array.isArray(active_ads?.footer_sticky) && active_ads.footer_sticky.length > 0;
    const pwaEnabled = platform_settings?.enable_pwa_install_prompt !== false;
    const bannerTitle = platform_settings?.pwa_banner_title || 'ATRBD অ্যাপ ইনস্টল করুন';
    const bannerSubtitle =
        platform_settings?.pwa_banner_subtitle || '১ ট্যাপে হোম স্ক্রিনে রাখুন, অ্যাপের মতো দ্রুত ওপেন হবে';
    const appIcon = platform_settings?.pwa_custom_icon || '/icons/icon-192.png?v=5';

    const {
        canInstall,
        isStandalone,
        isIosSafari,
        isOffline,
        updateAvailable,
        installing,
        updating,
        triggerInstall,
        applyUpdate,
    } = usePwa();

    const [dismissed, setDismissed] = useState(true);
    const [iosReady, setIosReady] = useState(false);
    const [updateDismissed, setUpdateDismissed] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined' || hideInstallBanner || isStandalone) {
            return;
        }

        let isDismissedRecently = false;
        try {
            const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
            if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) {
                isDismissedRecently = true;
            }
        } catch {
            // Ignore localStorage restrictions
        }

        setDismissed(isDismissedRecently);

        if (!isDismissedRecently && isIosSafari) {
            const timer = window.setTimeout(() => setIosReady(true), 4000);
            return () => window.clearTimeout(timer);
        }
    }, [hideInstallBanner, isStandalone, isIosSafari]);

    const handleDismiss = () => {
        setDismissed(true);
        try {
            window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
            // Ignore storage errors
        }
    };

    const handleInstallClick = async () => {
        const outcome = await triggerInstall();
        if (outcome === 'accepted') {
            setDismissed(true);
        }
    };

    const showInstallBanner =
        !hideInstallBanner &&
        pwaEnabled &&
        !isStandalone &&
        !dismissed &&
        (canInstall || (isIosSafari && iosReady));

    return (
        <>
            {/* Live Offline Status Pill */}
            {isOffline && (
                <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-lg flex items-center gap-2 whitespace-nowrap">
                    <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন (Offline)</span>
                </div>
            )}

            {/* Live New Version Available Update Toast */}
            {updateAvailable && !updateDismissed && (
                <div className="fixed top-16 right-3 sm:right-5 z-50 max-w-xs sm:max-w-sm">
                    <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl border border-white/15 shadow-2xl p-3 flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl emerald-gradient flex items-center justify-center shrink-0">
                            <Sparkles className="w-4 h-4 text-amber-300" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold leading-tight">নতুন আপডেট পাওয়া গেছে!</p>
                            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                                সর্বশেষ ফিচার পেতে এখনই রিফ্রেশ করুন।
                            </p>
                        </div>
                        <button
                            type="button"
                            disabled={updating}
                            onClick={applyUpdate}
                            className="px-3 py-1.5 rounded-xl emerald-gradient text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 shadow-xs active:scale-95 disabled:opacity-60"
                        >
                            <RefreshCw className={`w-3 h-3 ${updating ? 'animate-spin' : ''}`} />
                            <span>{updating ? '...' : 'আপডেট'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setUpdateDismissed(true)}
                            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                            aria-label="Close update notice"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Install App Banner (suppressed on mobile when a sticky footer ad is active to prevent overlap) */}
            {showInstallBanner && (
                <div className={`fixed bottom-[4.9rem] md:bottom-5 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-sm z-40 ${hasMobileStickyAd ? 'hidden md:block' : ''}`}>
                    <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl border border-white/10 shadow-2xl p-3.5 flex items-center gap-3">
                        <img
                            src={appIcon}
                            alt={bannerTitle}
                            className="w-11 h-11 rounded-xl shrink-0 shadow-md object-cover bg-white/10"
                        />

                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                <span className="text-xs font-black tracking-tight truncate">
                                    {bannerTitle}
                                </span>
                            </div>
                            {isIosSafari && !canInstall ? (
                                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                                    নিচের <Share className="w-3 h-3 inline text-sky-300 mx-0.5" /> <strong>Share</strong> বাটনে ট্যাপ করে{' '}
                                    <strong>Add to Home Screen</strong> নির্বাচন করুন।
                                </p>
                            ) : (
                                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">
                                    {bannerSubtitle}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {canInstall && (
                                <button
                                    type="button"
                                    disabled={installing}
                                    onClick={handleInstallClick}
                                    className="px-3 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md active:scale-95 transition-all disabled:opacity-60"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>{installing ? '...' : 'ইনস্টল'}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                                aria-label="Dismiss install banner"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
