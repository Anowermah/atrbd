import React from 'react';
import { Head, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';

interface TxProps {
    transaction_id: string;
    gateway: string;
    amount: string | number;
    currency: string;
    metadata?: { item_name?: string };
}

export default function SandboxCheckout({
    transaction,
    sandboxToken,
}: {
    transaction: TxProps;
    sandboxToken: string;
}) {
    const complete = (result: 'success' | 'fail' | 'cancel') => {
        router.post(`/payments/callback/${transaction.gateway}`, {
            tx: transaction.transaction_id,
            result,
            sandbox_token: sandboxToken,
        });
    };

    return (
        <MainLayout>
            <Head title="Checkout Confirmation" />
            <div className="max-w-md mx-auto px-4 py-14">
                <div className="bg-white rounded-3xl border border-slate-200 p-7 shadow-lg space-y-5 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
                        <ShieldCheck className="w-7 h-7" />
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase text-brand-600">{transaction.gateway} Gateway Checkout</p>
                        <h1 className="text-xl font-extrabold text-slate-900 mt-1">{transaction.metadata?.item_name || 'FrameFusion Order'}</h1>
                        <p className="text-2xl font-black text-slate-900 mt-2">৳{Math.round(Number(transaction.amount))} {transaction.currency}</p>
                        <p className="text-[11px] text-slate-500 font-mono mt-1">TX: {transaction.transaction_id}</p>
                    </div>
                    <div className="space-y-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => complete('success')}
                            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                        >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>পেমেন্ট সম্পন্ন করুন (Confirm Payment)</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => complete('cancel')}
                            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <XCircle className="w-4 h-4" />
                            <span>বাতিল করুন</span>
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
