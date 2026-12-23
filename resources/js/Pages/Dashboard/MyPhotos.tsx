import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { useLanguage } from '@/Context/LanguageContext';
import { Download, Image as ImageIcon, Wand2 } from 'lucide-react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export default function MyPhotos({ photos }: { photos: { data?: any[]; links?: PaginationLink[] } }) {
    const { language, t } = useLanguage();
    const list = photos?.data || [];
    const links = photos?.links || [];

    return (
        <MainLayout>
            <Head title="আমার তৈরি ফটোসমূহ | ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <DashboardNav />

                <div className="bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                            <ImageIcon className="w-6 h-6 text-brand-600" />
                            <span>{language === 'bn' ? 'আমার তৈরি ফটোসমূহ' : t('myPhotos')}</span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">আপনার তৈরি ও ডাউনলোড করা ফটো ফ্রেমগুলোর ইতিহাস</p>
                    </div>
                    <Link href="/explore" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs">
                        নতুন ফ্রেম খুঁজুন
                    </Link>
                </div>

                {list.length > 0 ? (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                            {list.map((item: any) => (
                                <div key={item.id} className="bg-white rounded-[22px] border border-emerald-100 shadow-card overflow-hidden flex flex-col justify-between group hover:shadow-card-hover transition-all">
                                    <div className="aspect-square bg-brand-50/40 p-2.5 relative flex items-center justify-center">
                                        <img src={item.image_url} alt={item.campaign?.title || 'Generated'} className="w-full h-full object-contain rounded-xl" />
                                    </div>
                                    <div className="p-3.5 border-t border-emerald-50 space-y-2">
                                        <h4 className="text-xs font-black text-slate-900 truncate">
                                            {item.campaign?.title_bn || item.campaign?.title || 'ফ্রেমযুক্ত ফটো'}
                                        </h4>
                                        <div className="flex items-center justify-between gap-2 text-[11px]">
                                            <span className="uppercase text-[10px] font-bold text-slate-400">
                                                {item.format || 'PNG'} · {item.quality || 'HD'}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <a
                                                    href={item.image_url}
                                                    download
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 font-extrabold"
                                                >
                                                    <Download className="w-3 h-3" /> ডাউনলোড
                                                </a>
                                                {item.campaign?.slug && (
                                                    <Link
                                                        href={`/campaigns/${item.campaign.slug}/editor`}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                                                        title="আবার এডিট করুন"
                                                    >
                                                        <Wand2 className="w-3 h-3" />
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {links.length > 3 && (
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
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
                ) : (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-10 sm:p-14 text-center text-xs text-slate-400 space-y-3">
                        <ImageIcon className="w-10 h-10 mx-auto text-emerald-200" />
                        <p className="font-bold text-slate-600">এখনো কোনো ফটো তৈরি করা হয়নি। পছন্দের ফ্রেম বেছে নিয়ে প্রথম ফটো তৈরি করুন!</p>
                        <Link href="/explore" className="inline-block px-5 py-2.5 rounded-full emerald-gradient text-white font-extrabold shadow-xs">
                            ফ্রেম এক্সপ্লোর করুন
                        </Link>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
