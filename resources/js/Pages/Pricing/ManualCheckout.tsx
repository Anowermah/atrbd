import React, { useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { Copy, Check, CheckCircle2, Clock, Smartphone, ShieldCheck } from 'lucide-react';

interface ManualCheckoutProps {
    transaction: {
        transaction_id: string;
        amount: number;
        status: string;
        item_name: string;
        manual_submission?: {
            mfs_provider: string;
            sender_phone: string;
            trx_id: string;
            note?: string;
            submitted_at?: string;
        } | null;
    };
    manualConfig: {
        bkash: string;
        nagad: string;
        rocket: string;
        instructions: string;
    };
}

export default function ManualCheckout({ transaction, manualConfig }: ManualCheckoutProps) {
    const { flash } = usePage().props as any;
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const form = useForm({
        mfs_provider: (transaction.manual_submission?.mfs_provider || 'bkash') as 'bkash' | 'nagad' | 'rocket',
        sender_phone: transaction.manual_submission?.sender_phone || '',
        trx_id: transaction.manual_submission?.trx_id || '',
        note: transaction.manual_submission?.note || '',
    });

    const copyNum = async (key: string, val: string) => {
        try {
            await navigator.clipboard.writeText(val);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 1800);
        } catch {
            // ignore
        }
    };

    const numbers = [
        { key: 'bkash', label: 'bKash (Send Money)', number: manualConfig.bkash, tone: 'bg-pink-50 border-pink-200 text-pink-900' },
        { key: 'nagad', label: 'Nagad (Send Money)', number: manualConfig.nagad, tone: 'bg-orange-50 border-orange-200 text-orange-900' },
        { key: 'rocket', label: 'Rocket (Send Money)', number: manualConfig.rocket, tone: 'bg-purple-50 border-purple-200 text-purple-900' },
    ].filter((n) => n.number);

    return (
        <MainLayout>
            <Head title="ম্যানুয়াল Send Money পেমেন্ট — ATRBD" />

            <div className="max-w-2xl mx-auto px-4 py-10 space-y-5">
                <div className="bg-white rounded-[28px] border border-emerald-100 shadow-card p-6 sm:p-8 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-50 pb-4">
                        <div>
                            <div className="text-[11px] font-black text-brand-700 uppercase">Send Money + TrxID ভেরিফিকেশন</div>
                            <h1 className="text-xl font-black text-slate-900 mt-0.5">{transaction.item_name}</h1>
                            <div className="text-xs text-slate-400 font-mono mt-0.5">Ref: {transaction.transaction_id}</div>
                        </div>
                        <div className="px-4 py-2 rounded-2xl emerald-gradient text-white text-lg font-black">
                            ৳{Math.round(transaction.amount)}
                        </div>
                    </div>

                    {flash?.success && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>{flash.success}</span>
                        </div>
                    )}

                    {transaction.status === 'pending_review' && (
                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-start gap-2.5">
                            <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                                <div className="font-black">আপনার TrxID রিভিউয়ের জন্য জমা আছে</div>
                                <div className="text-[11px] mt-0.5">
                                    মাধ্যম: {transaction.manual_submission?.mfs_provider?.toUpperCase()} · TrxID: <span className="font-mono">{transaction.manual_submission?.trx_id}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Payment Numbers */}
                    <div className="space-y-2.5">
                        <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                            <Smartphone className="w-4 h-4 text-brand-600" /> নিচের যেকোনো নম্বরে ৳{Math.round(transaction.amount)} Send Money করুন:
                        </div>
                        {numbers.length === 0 ? (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-bold">
                                অ্যাডমিন এখনো Send Money নম্বর যুক্ত করেননি। অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-2">
                                {numbers.map((n) => (
                                    <div key={n.key} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${n.tone}`}>
                                        <div>
                                            <div className="text-[11px] font-bold opacity-80">{n.label}</div>
                                            <div className="text-base font-black font-mono tracking-wide">{n.number}</div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => copyNum(n.key, n.number)}
                                            className="px-3 py-1.5 rounded-xl bg-white/90 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1 shadow-2xs"
                                        >
                                            {copiedKey === n.key ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                            <span>{copiedKey === n.key ? 'কপি হয়েছে' : 'নম্বর কপি'}</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {manualConfig.instructions && (
                            <p className="text-[11px] text-slate-500 leading-relaxed">{manualConfig.instructions}</p>
                        )}
                    </div>

                    {/* TrxID Submission Form */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(`/payments/manual/${transaction.transaction_id}`, { preserveScroll: true });
                        }}
                        className="space-y-3.5 pt-2 border-t border-emerald-50 text-xs"
                    >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">মাধ্যম *</label>
                                <select
                                    value={form.data.mfs_provider}
                                    onChange={(e) => form.setData('mfs_provider', e.target.value as any)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    <option value="bkash">bKash</option>
                                    <option value="nagad">Nagad</option>
                                    <option value="rocket">Rocket</option>
                                </select>
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">আপনার সেন্ডার নম্বর *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="017XXXXXXXX"
                                    value={form.data.sender_phone}
                                    onChange={(e) => form.setData('sender_phone', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">Transaction ID (TrxID) *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="যেমন: BKA8X92J1L"
                                    value={form.data.trx_id}
                                    onChange={(e) => form.setData('trx_id', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-mono uppercase font-bold"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-50"
                        >
                            <ShieldCheck className="w-4 h-4" />
                            <span>{form.processing ? 'জমা হচ্ছে...' : 'TrxID জমা দিন ও যাচাইয়ের জন্য পাঠান'}</span>
                        </button>
                    </form>

                    <div className="text-center">
                        <Link href="/dashboard/transactions" className="text-xs font-bold text-brand-700 hover:underline">
                            ← আমার লেনদেন তালিকায় ফিরে যান
                        </Link>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
