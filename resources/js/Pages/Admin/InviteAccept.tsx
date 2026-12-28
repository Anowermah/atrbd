import React from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';

interface Props {
    token: string;
    invite: {
        role: 'admin' | 'creator';
        email?: string | null;
        note?: string | null;
        status: 'active' | 'accepted' | 'expired' | 'revoked';
        creator_name: string;
        expires_at: string;
        permissions: Record<string, boolean>;
    };
    emailMismatch: boolean;
    adminPermissionsMeta: Record<string, string>;
    creatorPermissionsMeta: Record<string, string>;
}

export default function InviteAccept({
    token,
    invite,
    emailMismatch,
    adminPermissionsMeta,
    creatorPermissionsMeta,
}: Props) {
    const { auth, flash } = usePage().props as any;
    const form = useForm({});
    const meta = invite.role === 'admin' ? adminPermissionsMeta : creatorPermissionsMeta;
    const enabledPermLabels = Object.entries(invite.permissions || {})
        .filter(([, v]) => Boolean(v))
        .map(([k]) => meta[k] || k);

    const handleAccept = () => {
        form.post(`/admin/invite/${token}/accept`);
    };

    const usable = invite.status === 'active' && !emailMismatch;

    return (
        <MainLayout>
            <Head title="ইনভাইটেশন গ্রহণ — ATRBD" />

            <div className="max-w-lg mx-auto px-4 py-12">
                <div className="bg-white rounded-[28px] border border-emerald-100 shadow-card p-6 sm:p-8 space-y-5">
                    <div className="text-center space-y-2">
                        <div className="w-14 h-14 mx-auto rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-md">
                            <ShieldCheck className="w-7 h-7" />
                        </div>
                        <h1 className="text-xl font-black text-slate-900">
                            {invite.role === 'admin' ? 'অ্যাডমিন টিম ইনভাইটেশন' : 'অফিসিয়াল ক্রিয়েটর ইনভাইটেশন'}
                        </h1>
                        <p className="text-xs text-slate-500">
                            আমন্ত্রণ জানিয়েছেন: <span className="font-bold text-slate-800">{invite.creator_name}</span>
                        </p>
                    </div>

                    {flash?.error && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                            {flash.error}
                        </div>
                    )}

                    <div className="rounded-2xl bg-emerald-50/60 border border-emerald-100 p-4 space-y-2 text-xs">
                        <div className="flex justify-between">
                            <span className="text-slate-500 font-semibold">রোল:</span>
                            <span className="font-black text-brand-800 uppercase">{invite.role}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500 font-semibold">মেয়াদ শেষ:</span>
                            <span className="font-bold text-slate-800">{invite.expires_at}</span>
                        </div>
                        {invite.email && (
                            <div className="flex justify-between">
                                <span className="text-slate-500 font-semibold">সংরক্ষিত ইমেইল:</span>
                                <span className="font-bold text-slate-800">{invite.email}</span>
                            </div>
                        )}
                        {invite.note && <p className="pt-1 text-slate-600 border-t border-emerald-100">নোট: {invite.note}</p>}
                    </div>

                    {enabledPermLabels.length > 0 && (
                        <div className="space-y-1.5">
                            <p className="text-xs font-extrabold text-slate-700">প্রাপ্ত এক্সেস পারমিশন:</p>
                            <div className="flex flex-wrap gap-1.5">
                                {enabledPermLabels.map((lbl) => (
                                    <span key={lbl} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                                        {lbl}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {invite.status !== 'active' ? (
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                            {invite.status === 'accepted' ? (
                                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                            ) : invite.status === 'expired' ? (
                                <Clock className="w-6 h-6 text-amber-500 mx-auto" />
                            ) : (
                                <XCircle className="w-6 h-6 text-rose-500 mx-auto" />
                            )}
                            <p className="text-xs font-black text-slate-800">
                                {invite.status === 'accepted'
                                    ? 'এই ইনভাইট লিংকটি ইতিমধ্যেই ব্যবহৃত হয়েছে।'
                                    : invite.status === 'expired'
                                        ? 'এই ইনভাইট লিংকের মেয়াদ শেষ হয়ে গেছে।'
                                        : 'এই ইনভাইট লিংকটি বাতিল করা হয়েছে।'}
                            </p>
                        </div>
                    ) : emailMismatch ? (
                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                            আপনি বর্তমানে <strong>{auth?.user?.email}</strong> দিয়ে লগইন আছেন, কিন্তু এই ইনভাইটটি শুধুমাত্র{' '}
                            <strong>{invite.email}</strong>-এর জন্য।
                        </div>
                    ) : (
                        <button
                            type="button"
                            disabled={!usable || form.processing}
                            onClick={handleAccept}
                            className="w-full py-3 rounded-full emerald-gradient text-white text-sm font-extrabold shadow-md hover:opacity-95 disabled:opacity-50"
                        >
                            {form.processing ? 'চালু হচ্ছে...' : 'ইনভাইট গ্রহণ করুন ও রোল চালু করুন'}
                        </button>
                    )}

                    <div className="text-center">
                        <Link href="/dashboard" className="text-xs font-bold text-slate-500 hover:text-brand-700">
                            ড্যাশবোর্ডে ফিরে যান
                        </Link>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
