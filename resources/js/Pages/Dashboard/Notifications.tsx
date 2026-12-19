import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { Bell, CheckCheck } from 'lucide-react';

export default function Notifications({ notifications }: { notifications: { data?: any[] } | any[] }) {
    const list = Array.isArray(notifications) ? notifications : (notifications?.data || []);

    return (
        <MainLayout>
            <Head title="নটিফিকেশন সেন্টার" />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Bell className="w-6 h-6 text-brand-600" /> নটিফিকেশন ({list.length})
                        </h1>
                        <p className="text-xs text-slate-500">ওয়ালেট, রেফারেল, KYC ও অ্যাকাউন্ট আপডেটসমূহ</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.post('/notifications/read-all')}
                        className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                        <CheckCheck className="w-4 h-4" /> সব পড়া হয়েছে
                    </button>
                </div>

                <DashboardNav />

                <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs">
                    {list.length === 0 ? (
                        <p className="text-center py-10 text-xs text-slate-400">কোনো নোটিফিকেশন নেই।</p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {list.map((n: any) => (
                                <div key={n.id} className={`py-3.5 px-3 rounded-xl flex items-start justify-between gap-3 ${!n.read_at ? 'bg-brand-50/50' : ''}`}>
                                    <div>
                                        <p className="text-xs font-extrabold text-slate-900">{n.title}</p>
                                        <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                                        <p className="text-[10px] text-slate-400 mt-1">{n.created_at?.slice(0, 16).replace('T', ' ')}</p>
                                    </div>
                                    {n.link && (
                                        <Link href={n.link} className="text-xs font-bold text-brand-600 hover:underline shrink-0">দেখুন →</Link>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
