import React from 'react';
import { Head, Link } from '@inertiajs/react';
import UserDashboardLayout from '@/Layouts/UserDashboardLayout';
import { Wallet, ArrowDownLeft, ArrowUpRight, CreditCard } from 'lucide-react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export default function Transactions({
    walletBalance,
    walletTransactions,
    paymentTransactions,
}: {
    walletBalance: number;
    walletTransactions: { data?: any[]; links?: PaginationLink[] } | any[];
    paymentTransactions: any[];
}) {
    const wList = Array.isArray(walletTransactions) ? walletTransactions : walletTransactions?.data || [];
    const links: PaginationLink[] = Array.isArray(walletTransactions) ? [] : walletTransactions?.links || [];

    const statusBadge = (status: string) => {
        if (status === 'completed' || status === 'paid') {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-brand-700 border border-emerald-200">সম্পন্ন</span>;
        }
        if (status === 'pending_review') {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-50 text-sky-700 border border-sky-200">যাচাই চলছে</span>;
        }
        if (status === 'pending') {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">পেন্ডিং</span>;
        }
        if (status === 'failed') {
            return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">ব্যর্থ</span>;
        }
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">বাতিল</span>;
    };

    return (
        <UserDashboardLayout>
            <Head title="ওয়ালেট লেনদেন ইতিহাস | ATRBD" />
            <div className="space-y-5">

                <div className="bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Wallet className="w-6 h-6 text-brand-600" /> ওয়ালেট লেনদেন ইতিহাস
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">ডিপোজিট, ডিজাইন বিক্রির আয়, উত্তোলন, রেফারেল বোনাস এবং প্যাকেজ পেমেন্টের তালিকা</p>
                    </div>
                    <div className="px-5 py-2.5 rounded-full emerald-gradient text-white text-sm font-black shadow-sm">
                        ব্যালেন্স: ৳{Number(walletBalance || 0).toFixed(2)}
                    </div>
                </div>

                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                    <div className="px-5 py-4 border-b border-emerald-50">
                        <h2 className="text-sm font-black text-slate-900">ওয়ালেট লেনদেন</h2>
                    </div>
                    {wList.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-10">এখনো কোনো ওয়ালেট লেনদেন নেই।</p>
                    ) : (
                        <div className="divide-y divide-emerald-50">
                            {wList.map((tx: any) => {
                                const isDebit = tx.type === 'withdraw' || tx.type === 'purchase';
                                return (
                                    <div key={tx.id} className="p-4 sm:px-5 flex items-center justify-between gap-3 text-xs hover:bg-brand-50/25">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${isDebit ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-brand-700'}`}>
                                                {isDebit ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-extrabold text-slate-900 truncate">{tx.note || tx.type}</p>
                                                <p className="text-[11px] text-slate-400 font-mono">
                                                    {tx.reference_id} · {tx.created_at?.slice(0, 10)}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0 space-y-0.5">
                                            <p className={`font-black text-sm ${isDebit ? 'text-rose-600' : 'text-brand-700'}`}>
                                                {isDebit ? '−' : '+'}৳{Number(tx.amount).toFixed(2)}
                                            </p>
                                            <div>{statusBadge(tx.status)}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {links.length > 3 && (
                        <div className="px-5 py-4 border-t border-emerald-50 flex flex-wrap items-center justify-center gap-1.5 bg-brand-50/20">
                            {links.map((link, idx) =>
                                link.url ? (
                                    <Link
                                        key={idx}
                                        href={link.url}
                                        preserveScroll
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                                            link.active
                                                ? 'emerald-gradient text-white shadow-xs'
                                                : 'bg-white text-slate-600 border border-emerald-100 hover:bg-brand-50'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ) : (
                                    <span
                                        key={idx}
                                        className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-300"
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                )
                            )}
                        </div>
                    )}
                </div>

                {paymentTransactions.length > 0 && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 p-5 shadow-card space-y-3">
                        <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-brand-600" /> অনলাইন গেটওয়ে পেমেন্টসমূহ
                        </h2>
                        <div className="divide-y divide-emerald-50">
                            {paymentTransactions.map((pt: any) => (
                                <div key={pt.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                        <span className="font-extrabold text-slate-800">{pt.metadata?.item_name || pt.transaction_id}</span>
                                        <span className="ml-2 px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[10px] font-black uppercase">
                                            {pt.gateway}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-black text-slate-900">৳{Math.round(Number(pt.amount))}</span>
                                        {statusBadge(pt.status)}
                                        {pt.status === 'paid' && (
                                            <Link
                                                href={`/payments/invoice/${pt.transaction_id}`}
                                                className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-[10px] font-extrabold"
                                            >
                                                ইনভয়েস PDF
                                            </Link>
                                        )}
                                        {pt.gateway === 'manual_mfs' && (pt.status === 'pending' || pt.status === 'pending_review') && (
                                            <Link
                                                href={`/payments/manual/${pt.transaction_id}`}
                                                className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-[10px] font-extrabold"
                                            >
                                                TrxID দেখুন
                                            </Link>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </UserDashboardLayout>
    );
}
