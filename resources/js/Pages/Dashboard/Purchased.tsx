import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { ShoppingBag } from 'lucide-react';

export default function Purchased({ items }: { items: { data?: any[] } | any[] }) {
    const list = Array.isArray(items) ? items : (items?.data || []);

    return (
        <MainLayout>
            <Head title="আমার কেনা আইটেমসমূহ" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                            <ShoppingBag className="w-6 h-6 text-brand-600" /> আমার কেনা আইটেমসমূহ
                        </h1>
                        <p className="text-xs text-slate-500">আপনার কেনা প্রিমিয়াম প্যাকেজ, ফ্রেম ও ডিজাইন রিসোর্স</p>
                    </div>
                    <Link href="/pricing" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">প্যাকেজ দেখুন</Link>
                </div>

                <DashboardNav />

                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs">
                    {list.length === 0 ? (
                        <div className="text-center py-10 space-y-2">
                            <p className="text-xs text-slate-500 font-semibold">আপনি এখনো কোনো ফ্রেম বা ডিজাইন কিনেননি।</p>
                            <Link href="/pricing" className="inline-block px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">প্রাইসিং দেখুন</Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {list.map((item: any) => (
                                <div key={item.id} className="py-3 flex items-center justify-between text-xs">
                                    <div>
                                        <p className="font-bold text-slate-900">{item.title}</p>
                                        <p className="text-[10px] text-slate-400">{item.created_at?.slice(0, 10)}</p>
                                    </div>
                                    <span className="font-black text-emerald-700">৳{Math.round(Number(item.amount))}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
