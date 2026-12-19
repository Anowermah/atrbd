import React from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { Wallet, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

export default function Transactions({
    walletBalance,
    walletTransactions,
    paymentTransactions,
}: {
    walletBalance: number;
    walletTransactions: { data?: any[] } | any[];
    paymentTransactions: any[];
}) {
    const wList = Array.isArray(walletTransactions) ? walletTransactions : (walletTransactions?.data || []);

    return (
        <MainLayout>
            <Head title="ওয়ালেট লেনদেন ইতিহাস" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Wallet className="w-6 h-6 text-brand-600" /> ওয়ালেট লেনদেন ইতিহাস
                        </h1>
                        <p className="text-xs text-slate-500">ডিপোজিট, উত্তোলন, রেফারেল বোনাস এবং প্যাকেজ পেমেন্টের তালিকা</p>
                    </div>
                    <div className="px-4 py-2 rounded-2xl bg-slate-900 text-white text-sm font-black">
                        ব্যালেন্স: ৳{walletBalance.toFixed(2)}
                    </div>
                </div>

                <DashboardNav />

                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-4">
                    <h2 className="text-sm font-extrabold text-slate-900">ওয়ালেট লেনদেন</h2>
                    {wList.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6">এখনো কোনো ওয়ালেট লেনদেন নেই।</p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {wList.map((tx: any) => (
                                <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${tx.type === 'withdraw' || tx.type === 'purchase' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                            {tx.type === 'withdraw' || tx.type === 'purchase' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-900">{tx.note || tx.type}</p>
                                            <p className="text-[10px] text-slate-400">{tx.reference_id} · {tx.created_at?.slice(0, 10)}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-black text-slate-900">৳{Number(tx.amount).toFixed(2)}</p>
                                        <span className="text-[10px] uppercase font-bold text-slate-500">{tx.status}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {paymentTransactions.length > 0 && (
                    <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-3">
                        <h2 className="text-sm font-extrabold text-slate-900">গেটওয়ে পেমেন্টসমূহ</h2>
                        <div className="divide-y divide-slate-100">
                            {paymentTransactions.map((pt: any) => (
                                <div key={pt.id} className="py-2.5 flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-800">{pt.metadata?.item_name || pt.transaction_id} ({pt.gateway})</span>
                                    <span className="font-extrabold">৳{Math.round(Number(pt.amount))} · {pt.status}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
