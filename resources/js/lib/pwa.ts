import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
    interface Window {
        __atrbdDeferredPrompt?: BeforeInstallPromptEvent | null;
        __atrbdSwReg?: ServiceWorkerRegistration | null;
    }
}

export function detectStandalone(): boolean {
    if (typeof window === 'undefined') {
        return false;
    }
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as any).standalone)
    );
}

export function detectIosSafari(): boolean {
    if (typeof window === 'undefined') {
        return false;
    }
    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opios/.test(ua);
    return isIos && isSafari;
}

export function usePwa() {
    const [canInstall, setCanInstall] = useState<boolean>(() =>
        typeof window !== 'undefined' ? Boolean(window.__atrbdDeferredPrompt) : false
    );
    const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
    const [isIosSafari] = useState<boolean>(() => detectIosSafari());
    const [isOffline, setIsOffline] = useState<boolean>(() =>
        typeof navigator !== 'undefined' ? !navigator.onLine : false
    );
    const [updateAvailable, setUpdateAvailable] = useState<boolean>(() =>
        typeof window !== 'undefined' ? Boolean(window.__atrbdSwReg?.waiting) : false
    );
    const [installing, setInstalling] = useState(false);
    const [updating, setUpdating] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const syncPrompt = () => {
            setCanInstall(Boolean(window.__atrbdDeferredPrompt) && !detectStandalone());
        };
        const handleBeforeInstall = (e: Event) => {
            e.preventDefault();
            window.__atrbdDeferredPrompt = e as BeforeInstallPromptEvent;
            setCanInstall(true);
        };
        const handleInstalled = () => {
            window.__atrbdDeferredPrompt = null;
            setCanInstall(false);
            setIsStandalone(true);
        };
        const handleOnline = () => setIsOffline(false);
        const handleOffline = () => setIsOffline(true);
        const handleUpdateReady = () => setUpdateAvailable(true);

        syncPrompt();

        window.addEventListener('beforeinstallprompt', handleBeforeInstall);
        window.addEventListener('atrbd:pwa-installable', syncPrompt);
        window.addEventListener('appinstalled', handleInstalled);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        window.addEventListener('atrbd:pwa-update-ready', handleUpdateReady);

        // Also check existing SW registration if already mounted
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration('/').then((reg) => {
                if (reg) {
                    window.__atrbdSwReg = reg;
                    if (reg.waiting) {
                        setUpdateAvailable(true);
                    }
                }
            }).catch(() => {});
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
            window.removeEventListener('atrbd:pwa-installable', syncPrompt);
            window.removeEventListener('appinstalled', handleInstalled);
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener('atrbd:pwa-update-ready', handleUpdateReady);
        };
    }, []);

    const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
        const promptEvent = typeof window !== 'undefined' ? window.__atrbdDeferredPrompt : null;
        if (!promptEvent) {
            return 'unavailable';
        }
        setInstalling(true);
        try {
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice.outcome === 'accepted') {
                window.__atrbdDeferredPrompt = null;
                setCanInstall(false);
            }
            return choice.outcome;
        } catch {
            return 'dismissed';
        } finally {
            setInstalling(false);
        }
    }, []);

    const applyUpdate = useCallback(async () => {
        if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
            window.location.reload();
            return;
        }
        setUpdating(true);
        try {
            const reg = window.__atrbdSwReg || (await navigator.serviceWorker.getRegistration('/'));
            if (reg?.waiting) {
                let reloaded = false;
                navigator.serviceWorker.addEventListener(
                    'controllerchange',
                    () => {
                        if (!reloaded) {
                            reloaded = true;
                            window.location.reload();
                        }
                    },
                    { once: true }
                );
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                // Fallback reload if controllerchange doesn't fire within 1.5s
                window.setTimeout(() => {
                    if (!reloaded) {
                        reloaded = true;
                        window.location.reload();
                    }
                }, 1500);
            } else {
                window.location.reload();
            }
        } catch {
            window.location.reload();
        }
    }, []);

    const checkForUpdates = useCallback(async (): Promise<boolean> => {
        if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
            return false;
        }
        try {
            const reg = window.__atrbdSwReg || (await navigator.serviceWorker.getRegistration('/'));
            if (!reg) {
                return false;
            }
            await reg.update();
            if (reg.waiting || reg.installing) {
                setUpdateAvailable(true);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }, []);

    return {
        canInstall,
        isStandalone,
        isIosSafari,
        isOffline,
        updateAvailable,
        installing,
        updating,
        triggerInstall,
        applyUpdate,
        checkForUpdates,
    };
}
