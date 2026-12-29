import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
    id: number;
    type: ToastType;
    message: string;
    duration: number;
}

export interface FlashMessages {
    success?: string | null;
    error?: string | null;
    login_required_notice?: string | null;
}

type ToastListener = (type: ToastType, message: string, duration?: number) => void;

const listeners = new Set<ToastListener>();
let toastSequence = 1;

function emitToast(type: ToastType, message: string, duration?: number): void {
    const cleanMessage = String(message || '').trim();
    if (!cleanMessage) {
        return;
    }

    const defaultDuration = type === 'error' ? 5500 : type === 'warning' ? 5000 : 4000;
    listeners.forEach((listener) => listener(type, cleanMessage, duration ?? defaultDuration));
}

export const toast = {
    success: (message: string, duration?: number) => emitToast('success', message, duration),
    error: (message: string, duration?: number) => emitToast('error', message, duration),
    info: (message: string, duration?: number) => emitToast('info', message, duration),
    warning: (message: string, duration?: number) => emitToast('warning', message, duration),
};

interface ToastContextType {
    toast: typeof toast;
    showToast: (type: ToastType, message: string, duration?: number) => void;
    dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextType>({
    toast,
    showToast: emitToast,
    dismissToast: () => {},
});

const STYLES: Record<ToastType, { wrap: string; icon: string; bar: string; Icon: React.ElementType; role: 'status' | 'alert' }> = {
    success: {
        wrap: 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800/80 text-slate-900 dark:text-slate-100',
        icon: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300',
        bar: 'bg-emerald-500',
        Icon: CheckCircle2,
        role: 'status',
    },
    error: {
        wrap: 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800/80 text-slate-900 dark:text-slate-100',
        icon: 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300',
        bar: 'bg-rose-500',
        Icon: AlertCircle,
        role: 'alert',
    },
    warning: {
        wrap: 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800/80 text-slate-900 dark:text-slate-100',
        icon: 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300',
        bar: 'bg-amber-500',
        Icon: AlertTriangle,
        role: 'alert',
    },
    info: {
        wrap: 'bg-white dark:bg-slate-900 border-sky-200 dark:border-sky-800/80 text-slate-900 dark:text-slate-100',
        icon: 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300',
        bar: 'bg-sky-500',
        Icon: Info,
        role: 'status',
    },
};

export const ToastProvider: React.FC<{ children: React.ReactNode; initialFlash?: FlashMessages }> = ({
    children,
    initialFlash,
}) => {
    const [items, setItems] = useState<ToastItem[]>([]);
    const lastSeenRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
    const timersRef = useRef<Map<number, number>>(new Map());

    const dismissToast = useCallback((id: number) => {
        const timer = timersRef.current.get(id);
        if (timer) {
            window.clearTimeout(timer);
            timersRef.current.delete(id);
        }
        setItems((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const pushToast = useCallback(
        (type: ToastType, message: string, duration = 4000) => {
            const clean = String(message || '').trim();
            if (!clean) {
                return;
            }
            const dedupeKey = `${type}:${clean}`;
            const now = Date.now();
            if (lastSeenRef.current.key === dedupeKey && now - lastSeenRef.current.at < 600) {
                return;
            }
            lastSeenRef.current = { key: dedupeKey, at: now };

            const id = toastSequence++;
            setItems((prev) => [...prev.slice(-3), { id, type, message: clean, duration }]);

            const timer = window.setTimeout(() => {
                dismissToast(id);
            }, duration);
            timersRef.current.set(id, timer);
        },
        [dismissToast]
    );

    const handleFlash = useCallback(
        (flash?: FlashMessages | null) => {
            if (!flash) {
                return;
            }
            if (flash.success) {
                pushToast('success', flash.success, 4200);
            }
            if (flash.error) {
                pushToast('error', flash.error, 6000);
            }
            if (flash.login_required_notice) {
                pushToast('info', flash.login_required_notice, 5000);
            }
        },
        [pushToast]
    );

    useEffect(() => {
        listeners.add(pushToast);
        return () => {
            listeners.delete(pushToast);
            timersRef.current.forEach((timer) => window.clearTimeout(timer));
            timersRef.current.clear();
        };
    }, [pushToast]);

    useEffect(() => {
        handleFlash(initialFlash);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const removeListener = router.on('success', (event: any) => {
            handleFlash(event?.detail?.page?.props?.flash);
        });
        return () => {
            if (typeof removeListener === 'function') {
                removeListener();
            }
        };
    }, [handleFlash]);

    const pauseTimer = (id: number) => {
        const timer = timersRef.current.get(id);
        if (timer) {
            window.clearTimeout(timer);
            timersRef.current.delete(id);
        }
    };

    const resumeTimer = (item: ToastItem) => {
        if (timersRef.current.has(item.id)) {
            return;
        }
        const timer = window.setTimeout(() => dismissToast(item.id), 2000);
        timersRef.current.set(item.id, timer);
    };

    return (
        <ToastContext.Provider value={{ toast, showToast: pushToast, dismissToast }}>
            {children}
            {items.length > 0 && (
                <div
                    aria-live="polite"
                    className="fixed top-4 right-4 sm:top-20 sm:right-5 z-[9999] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
                >
                    {items.map((item) => {
                        const style = STYLES[item.type];
                        const Icon = style.Icon;
                        return (
                            <div
                                key={item.id}
                                role={style.role}
                                onMouseEnter={() => pauseTimer(item.id)}
                                onMouseLeave={() => resumeTimer(item)}
                                className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl shadow-slate-900/10 dark:shadow-black/40 backdrop-blur-sm transition-all duration-200 ${style.wrap}`}
                            >
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.icon}`}>
                                    <Icon className="w-4 h-4" />
                                </div>
                                <p className="flex-1 text-[13px] font-semibold leading-snug pt-0.5 break-words">
                                    {item.message}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => dismissToast(item.id)}
                                    aria-label="Close notification"
                                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                                <span className={`absolute left-0 right-0 bottom-0 h-0.5 opacity-80 ${style.bar}`} />
                            </div>
                        );
                    })}
                </div>
            )}
        </ToastContext.Provider>
    );
};

export const useToast = () => useContext(ToastContext);
