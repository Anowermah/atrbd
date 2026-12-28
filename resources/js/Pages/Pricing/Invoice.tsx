import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { Printer, CheckCircle2, ArrowLeft } from 'lucide-react';

interface InvoiceProps {
    invoice: {
        transaction_id: string;
        gateway: string;
        gateway_ref?: string | null;
        amount: number;
        original_amount: number;
        discount_amount: number;
        coupon_code?: string | null;
        item_name: string;
        status: string;
        paid_at: string;
        customer: {
            name: string;
            email: string;
            phone: string;
            address: string;
        };
    };
    company: {
        name: string;
        email: string;
        phone: string;
        address: string;
        website: string;
    };
}

export default function Invoice({ invoice, company }: InvoiceProps) {
    return (
        <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:p-0">
            <Head title={`ইনভয়েস #${invoice.transaction_id} — ${company.name}`} />

            <div className="max-w-2xl mx-auto space-y-4">
                {/* Action Bar (hidden when printing PDF) */}
                <div className="flex items-center justify-between gap-2 print:hidden">
                    <Link
                        href="/dashboard/transactions"
                        className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> লেনদেনে ফিরে যান
                    </Link>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                    >
                        <Printer className="w-4 h-4" /> প্রিন্ট / PDF সেভ করুন
                    </button>
                </div>

                {/* Printable Invoice Sheet */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-lg p-8 space-y-6 print:shadow-none print:border-0 print:rounded-none">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
                        <div>
                            <div className="text-2xl font-black text-brand-700 tracking-tight">{company.name}</div>
                            <div className="text-xs text-slate-500 mt-1 space-y-0.5">
                                <div>{company.address}</div>
                                <div>{company.phone} · {company.email}</div>
                                <div>{company.website}</div>
                            </div>
                        </div>
                        <div className="text-right space-y-1">
                            <div className="text-xs font-black uppercase tracking-widest text-slate-400">পেমেন্ট ইনভয়েস</div>
                            <div className="text-sm font-black font-mono text-slate-900">#{invoice.transaction_id}</div>
                            <div className="text-[11px] text-slate-500">{invoice.paid_at}</div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                                <CheckCircle2 className="w-3 h-3" /> {invoice.status === 'paid' ? 'PAID / পরিশোধিত' : invoice.status}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                            <div className="text-[10px] font-black uppercase text-slate-400">গ্রাহকের তথ্য</div>
                            <div className="font-black text-slate-900">{invoice.customer.name}</div>
                            {invoice.customer.email && <div className="text-slate-600">{invoice.customer.email}</div>}
                            {invoice.customer.phone && <div className="text-slate-600 font-mono">{invoice.customer.phone}</div>}
                            {invoice.customer.address && <div className="text-slate-500">{invoice.customer.address}</div>}
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                            <div className="text-[10px] font-black uppercase text-slate-400">পেমেন্ট বিবরণ</div>
                            <div>
                                <span className="text-slate-500">মাধ্যম:</span>{' '}
                                <strong className="uppercase text-slate-900">{invoice.gateway}</strong>
                            </div>
                            {invoice.gateway_ref && (
                                <div>
                                    <span className="text-slate-500">TrxID / রেফারেন্স:</span>{' '}
                                    <strong className="font-mono text-slate-900">{invoice.gateway_ref}</strong>
                                </div>
                            )}
                            <div>
                                <span className="text-slate-500">কারেন্সি:</span> <strong className="text-slate-900">BDT (৳)</strong>
                            </div>
                        </div>
                    </div>

                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 text-left text-[10px] uppercase text-slate-400">
                                <th className="py-2.5">সার্ভিস / বিবরণ</th>
                                <th className="py-2.5 text-right">পরিমাণ (৳)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            <tr>
                                <td className="py-3.5 font-extrabold text-slate-900">{invoice.item_name}</td>
                                <td className="py-3.5 text-right font-bold text-slate-800">৳{invoice.original_amount.toFixed(2)}</td>
                            </tr>
                            {invoice.discount_amount > 0 && (
                                <tr>
                                    <td className="py-2.5 text-emerald-700 font-bold">
                                        কুপন ছাড় {invoice.coupon_code ? `(${invoice.coupon_code})` : ''}
                                    </td>
                                    <td className="py-2.5 text-right font-bold text-emerald-700">−৳{invoice.discount_amount.toFixed(2)}</td>
                                </tr>
                            )}
                        </tbody>
                        <tfoot>
                            <tr className="border-t-2 border-slate-900">
                                <td className="py-3.5 text-sm font-black text-slate-900">সর্বমোট পরিশোধিত</td>
                                <td className="py-3.5 text-right text-lg font-black text-brand-700">৳{invoice.amount.toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>

                    <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-400">
                        এটি {company.name}-এর স্বয়ংক্রিয়ভাবে তৈরি বৈধ ডিজিটাল পেমেন্ট রসিদ। ধন্যবাদ!
                    </div>
                </div>
            </div>
        </div>
    );
}
