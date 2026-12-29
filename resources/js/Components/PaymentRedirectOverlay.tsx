import React from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

interface PaymentRedirectOverlayProps {
    show: boolean;
    gateway?: string;
}

export default function PaymentRedirectOverlay({ show, gateway = 'bkash' }: PaymentRedirectOverlayProps) {
    if (!show || !['bkash', 'sslcommerz'].includes(gateway)) {
        return null;
    }

    const isBkash = gateway === 'bkash';

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-[9998] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center space-y-4">
                <div
                    className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center shadow-sm ${
                        isBkash ? 'bg-[#E2136E]/10 text-[#E2136E]' : 'bg-emerald-50 text-emerald-700'
                    }`}
                >
                    <Loader2 className="w-7 h-7 animate-spin" />
                </div>

                <div className="space-y-1.5">
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                        {isBkash ? 'বিকাশ পেমেন্ট পেজে নেওয়া হচ্ছে...' : 'নিরাপদ পেমেন্ট গেটওয়েতে নেওয়া হচ্ছে...'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {isBkash
                            ? 'bKash সার্ভারের সংযোগের কারণে ৩–৬ সেকেন্ড সময় লাগতে পারে। অনুগ্রহ করে পেজটি বন্ধ করবেন না বা Back চাপবেন না।'
                            : 'অনুগ্রহ করে কয়েক সেকেন্ড অপেক্ষা করুন — পেজটি বন্ধ করবেন না।'}
                    </p>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>২৫৬-বিট এনক্রিপ্টেড নিরাপদ সেশন</span>
                </div>
            </div>
        </div>
    );
}
