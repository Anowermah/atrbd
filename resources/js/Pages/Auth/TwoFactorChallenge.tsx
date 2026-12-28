import React from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import GuestLayout from '@/Layouts/GuestLayout';
import { ShieldCheck, Mail, RefreshCw } from 'lucide-react';

export default function TwoFactorChallenge({
    maskedEmail,
    mailSent = true,
}: {
    maskedEmail: string;
    mailSent?: boolean;
}) {
    const { flash } = usePage().props as any;
    const form = useForm({ code: '' });
    const resendForm = useForm({});

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/two-factor-challenge');
    };

    const handleResend = () => {
        resendForm.post('/two-factor-challenge/resend');
    };

    return (
        <GuestLayout>
            <Head title="2FA ভেরিফিকেশন — ATRBD" />

            <div className="space-y-4">
                <div className="text-center space-y-1.5">
                    <div className="w-12 h-12 mx-auto rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-md">
                        <ShieldCheck className="w-6 h-6" />
                    </div>
                    <h1 className="text-lg font-black text-slate-900">দুই-স্তরের নিরাপত্তা যাচাই (2FA)</h1>
                    <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-brand-600" />
                        <span>{maskedEmail}-এ পাঠানো ৬ ডিজিটের কোড অথবা রিকভারি কোড দিন।</span>
                    </p>
                </div>

                {!mailSent && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                        SMTP ইমেইল পাঠানো যায়নি — অনুগ্রহ করে আপনার সংরক্ষিত রিকভারি কোড (ATR-XXXX-YYYY) ব্যবহার করুন।
                    </div>
                )}

                {flash?.success && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                        {flash.error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                            OTP কোড অথবা রিকভারি কোড
                        </label>
                        <input
                            type="text"
                            required
                            autoFocus
                            value={form.data.code}
                            onChange={(e) => form.setData('code', e.target.value)}
                            placeholder="123456 বা ATR-XXXX-YYYY"
                            className="w-full rounded-xl border-slate-300 text-center font-mono text-base font-bold tracking-widest focus:border-brand-600 focus:ring-brand-600"
                        />
                        {form.errors.code && (
                            <p className="text-xs font-bold text-rose-600 mt-1.5">{form.errors.code}</p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={form.processing}
                        className="w-full py-2.5 rounded-full emerald-gradient text-white text-sm font-extrabold shadow-md hover:opacity-95 disabled:opacity-50"
                    >
                        {form.processing ? 'যাচাই হচ্ছে...' : 'লগইন নিশ্চিত করুন'}
                    </button>
                </form>

                <div className="flex items-center justify-between pt-2 text-xs font-bold">
                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={resendForm.processing}
                        className="inline-flex items-center gap-1 text-brand-700 hover:underline disabled:opacity-50"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>নতুন কোড পাঠান</span>
                    </button>
                    <Link href="/login" className="text-slate-500 hover:text-slate-800">
                        ← লগইনে ফিরে যান
                    </Link>
                </div>
            </div>
        </GuestLayout>
    );
}
