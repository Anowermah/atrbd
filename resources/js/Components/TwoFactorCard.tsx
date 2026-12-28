import React, { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';

export default function TwoFactorCard() {
    const { auth, flash } = usePage().props as any;
    const enabled = Boolean(auth?.user?.two_factor_enabled);
    const recoveryCodes: string[] = Array.isArray(flash?.two_factor_recovery_codes)
        ? flash.two_factor_recovery_codes
        : [];
    const [copied, setCopied] = useState(false);

    const form = useForm({ password: '' });

    const submitAction = (url: string) => {
        form.post(url, {
            preserveScroll: true,
            onSuccess: () => form.reset('password'),
        });
    };

    const handleCopyCodes = async () => {
        try {
            await navigator.clipboard.writeText(recoveryCodes.join('\n'));
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // ignore clipboard failure
        }
    };

    return (
        <div className="bg-white rounded-[24px] border border-emerald-200 shadow-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-brand-600" />
                        <span>টু-ফ্যাক্টর সিকিউরিটি (Email 2FA)</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                        চালু করলে পাসওয়ার্ডের পর ইমেইল OTP অথবা রিকভারি কোড লাগবে (লকআউট এড়াতে ৮টি রিকভারি কোড দেওয়া হয়)।
                    </p>
                </div>
                <span
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                        enabled
                            ? 'bg-emerald-50 text-brand-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                    }`}
                >
                    {enabled ? 'চালু আছে ✓' : 'বন্ধ আছে'}
                </span>
            </div>

            {recoveryCodes.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-black text-amber-950">
                            ⚠️ এই ৮টি রিকভারি কোড এখনই কপি করে নিরাপদ স্থানে রাখুন (পরে আর দেখানো হবে না):
                        </p>
                        <button
                            type="button"
                            onClick={handleCopyCodes}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-[11px] font-extrabold"
                        >
                            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copied ? 'কপি হয়েছে' : 'সব কপি করুন'}</span>
                        </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs font-bold text-slate-900">
                        {recoveryCodes.map((code) => (
                            <div key={code} className="bg-white rounded-xl border border-amber-200 px-2.5 py-1.5 text-center">
                                {code}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="space-y-2.5">
                <input
                    type="password"
                    required
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    placeholder="নিশ্চিত করতে আপনার বর্তমান পাসওয়ার্ড লিখুন"
                    className="w-full max-w-md rounded-2xl border-slate-200 text-xs font-semibold"
                />
                {form.errors.password && <p className="text-xs font-bold text-rose-600">{form.errors.password}</p>}

                <div className="flex flex-wrap gap-2">
                    {!enabled ? (
                        <button
                            type="button"
                            disabled={form.processing || !form.data.password}
                            onClick={() => submitAction('/two-factor/enable')}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50"
                        >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{form.processing ? 'চালু হচ্ছে...' : 'Email 2FA চালু করুন'}</span>
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                disabled={form.processing || !form.data.password}
                                onClick={() => submitAction('/two-factor/recovery-codes')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-extrabold disabled:opacity-50"
                            >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>নতুন রিকভারি কোড</span>
                            </button>
                            <button
                                type="button"
                                disabled={form.processing || !form.data.password}
                                onClick={() => submitAction('/two-factor/disable')}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold disabled:opacity-50"
                            >
                                <ShieldOff className="w-3.5 h-3.5" />
                                <span>2FA বন্ধ করুন</span>
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
