import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { ShoppingBag, Download, ExternalLink } from 'lucide-react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export default function Purchased({ items }: { items: { data?: any[]; links?: PaginationLink[] } | any[] }) {
    const list = Array.isArray(items) ? items : items?.data || [];
    const links: PaginationLink[] = Array.isArray(items) ? [] : items?.links || [];

    return (
        <MainLayout>
            <Head title="আমার কেনা আইটেমসমূহ | ATRBD" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <DashboardNav />

                <div className="bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                            <ShoppingBag className="w-6 h-6 text-brand-600" /> আমার কেনা আইটেমসমূহ
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">আপনার কেনা প্রিমিয়াম প্যাকেজ, ফ্রেম ও ডিজাইন রিসোর্স এখান থেকে সরাসরি ডাউনলোড বা ওপেন করুন</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link href="/design-resources" className="px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold">
                            ডিজাইন রিসোর্স
                        </Link>
                        <Link href="/pricing" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs">
                            প্যাকেজ দেখুন
                        </Link>
                    </div>
                </div>

                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                    {list.length === 0 ? (
                        <div className="text-center py-14 space-y-2.5">
                            <ShoppingBag className="w-10 h-10 text-emerald-200 mx-auto" />
                            <p className="text-xs text-slate-500 font-bold">আপনি এখনো কোনো ফ্রেম, রিসোর্স বা প্যাকেজ কিনেননি।</p>
                            <Link href="/pricing" className="inline-block px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                প্রাইসিং ও প্যাকেজ দেখুন
                            </Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-emerald-50">
                            {list.map((item: any) => (
                                <div key={item.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-brand-50/25 transition-colors">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-brand-700 border border-emerald-200">
                                                {item.kind_label || 'কেনা আইটেম'}
                                            </span>
                                            <p className="font-black text-slate-900 text-sm">{item.title}</p>
                                        </div>
                                        <p className="text-[11px] text-slate-400">ক্রয়ের তারিখ: {item.created_at?.slice(0, 10)}</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-black text-brand-700 text-sm">৳{Math.round(Number(item.amount))}</span>
                                        {item.action_url && (
                                            <a
                                                href={item.action_url}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95"
                                            >
                                                {item.action_url.includes('/download') ? (
                                                    <Download className="w-3.5 h-3.5" />
                                                ) : (
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                )}
                                                <span>{item.action_label || 'ওপেন করুন'}</span>
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ))}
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
            </div>
        </MainLayout>
    );
}
