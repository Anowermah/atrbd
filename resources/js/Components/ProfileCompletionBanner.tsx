import React, { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Sparkles, X } from 'lucide-react';

const DISMISS_KEY = 'atrbd_profile_nudge_dismissed_v1';

export default function ProfileCompletionBanner() {
    const { auth, platform_settings } = usePage().props as any;
    const { url } = usePage();
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        try {
            if (window.sessionStorage.getItem(DISMISS_KEY) === '1') {
                setDismissed(true);
            }
        } catch {
            // ignore storage errors
        }
    }, []);

    const completion = auth?.user?.profile_completion;
    const enabled = platform_settings?.profile_nudge_enabled !== false;

    if (
        !auth?.user ||
        !enabled ||
        !completion ||
        completion.is_complete ||
        dismissed ||
        url.startsWith('/profile') ||
        url.startsWith('/admin') ||
        url.startsWith('/remove-bg') ||
        url.includes('/editor')
    ) {
        return null;
    }

    const percent = Number(completion.percent ?? 0);
    const nextTab = completion.next_tab === 'portfolio' ? 'portfolio' : 'personal';

    const handleDismiss = () => {
        setDismissed(true);
        try {
            window.sessionStorage.setItem(DISMISS_KEY, '1');
        } catch {
            // ignore storage errors
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3">
            <div className="rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-teal-50 border border-emerald-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-brand-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {percent}%
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="truncate">
                                প্রোফাইল ১০০% করুন — {completion.next_label ? `পরবর্তী: ${completion.next_label}` : 'বোনাস AI ক্রেডিট ও ব্যাজ জিতুন'}
                            </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full max-w-xs rounded-full bg-emerald-100 overflow-hidden">
                            <div
                                className="h-full emerald-gradient rounded-full transition-all duration-500"
                                style={{ width: `${Math.max(4, Math.min(100, percent))}%` }}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <Link
                        href={`/profile?tab=${nextTab}`}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95"
                    >
                        <span>পূরণ করুন</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <button
                        type="button"
                        onClick={handleDismiss}
                        className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-emerald-100/70 transition-colors"
                        aria-label="বন্ধ করুন"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
