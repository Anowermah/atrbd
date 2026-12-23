import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Download, Smartphone, WifiOff, X, Share } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'ff_pwa_install_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export default function PwaInstallBanner() {
    const { platform_settings } = (usePage?.()?.props || {}) as any;
    const pwaEnabled = platform_settings?.enable_pwa_install_prompt !== false;
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [showBanner, setShowBanner] = useState(false);
    const [isIosHint, setIsIosHint] = useState(false);
    const [installing, setInstalling] = useState(false);
    const [isOffline, setIsOffline] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const updateOnline = () => setIsOffline(!navigator.onLine);
        updateOnline();
        window.addEventListener('online', updateOnline);
        window.addEventListener('offline', updateOnline);

        // Hide if already running as an installed PWA
        const isStandalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            Boolean((window.navigator as any).standalone);

        if (isStandalone) {
            return () => {
                window.removeEventListener('online', updateOnline);
                window.removeEventListener('offline', updateOnline);
            };
        }

        // Respect 7-day user dismissal
        try {
            const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
            if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) {
                return () => {
                    window.removeEventListener('online', updateOnline);
                    window.removeEventListener('offline', updateOnline);
                };
            }
        } catch {
            // Ignore localStorage restrictions
        }

        // Detect iOS Safari (no beforeinstallprompt support)
        const ua = window.navigator.userAgent.toLowerCase();
        const isIos = /iphone|ipad|ipod/.test(ua);
        const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opios/.test(ua);

        let iosTimer: number | undefined;
        if (isIos && isSafari) {
            iosTimer = window.setTimeout(() => {
                setIsIosHint(true);
                setShowBanner(true);
            }, 4000);
        }

        const handleBeforeInstallPrompt = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
            setIsIosHint(false);
            setShowBanner(true);
        };

        const handleAppInstalled = () => {
            setShowBanner(false);
            setDeferredPrompt(null);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            if (iosTimer) {
                window.clearTimeout(iosTimer);
            }
            window.removeEventListener('online', updateOnline);
            window.removeEventListener('offline', updateOnline);
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleDismiss = () => {
        setShowBanner(false);
        try {
            window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
            // Ignore storage errors
        }
    };

    const handleInstallClick = async () => {
        if (!deferredPrompt) {
            return;
        }
        setInstalling(true);
        try {
            await deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                setShowBanner(false);
                setDeferredPrompt(null);
            }
        } catch {
            // Ignore prompt errors
        } finally {
            setInstalling(false);
        }
    };

    return (
        <>
            {/* Live Offline Status Pill */}
            {isOffline && (
                <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-bold shadow-lg flex items-center gap-2">
                    <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন (Offline)</span>
                </div>
            )}

            {/* Install App Banner */}
            {pwaEnabled && showBanner && (
                <div className="fixed bottom-20 sm:bottom-5 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-sm z-40">
                    <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl border border-white/10 shadow-2xl p-3.5 flex items-center gap-3">
                        <img
                            src="/icons/icon-192.png"
                            alt="ATRBD App"
                            className="w-11 h-11 rounded-xl shrink-0 shadow-md"
                        />

                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                <span className="text-xs font-black tracking-tight truncate">
                                    ATRBD অ্যাপ ইনস্টল করুন
                                </span>
                            </div>
                            {isIosHint ? (
                                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                                    নিচের <Share className="w-3 h-3 inline text-sky-300 mx-0.5" /> <strong>Share</strong> বাটনে ট্যাপ করে{' '}
                                    <strong>Add to Home Screen</strong> নির্বাচন করুন।
                                </p>
                            ) : (
                                <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                                    ১ ট্যাপে হোম স্ক্রিনে রাখুন, দ্রুত ওপেন হবে
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {!isIosHint && (
                                <button
                                    type="button"
                                    disabled={installing}
                                    onClick={handleInstallClick}
                                    className="px-3 py-2 rounded-xl bg-gradient-to-r from-brand-500 to-violet-500 hover:from-brand-400 hover:to-violet-400 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md active:scale-95 transition-all disabled:opacity-60"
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
