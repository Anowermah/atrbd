import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import CampaignCard from '@/Components/CampaignCard';
import { useLanguage } from '@/Context/LanguageContext';
import { Bookmark } from 'lucide-react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export default function Saved({ savedCampaigns }: { savedCampaigns: { data?: any[]; links?: PaginationLink[] } }) {
    const { language, t } = useLanguage();
    const list = (savedCampaigns?.data || []).filter((sc: any) => Boolean(sc?.campaign));
    const links = savedCampaigns?.links || [];

    return (
        <MainLayout>
            <Head title="সেভ করা ফ্রেমসমূহ | ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <DashboardNav />

                <div className="bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Bookmark className="w-6 h-6 text-brand-600" />
                            <span>{language === 'bn' ? 'সেভ করা ফ্রেমসমূহ' : t('savedCampaigns')}</span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">পরে ব্যবহার করার জন্য বুকমার্ক করে রাখা ফ্রেমগুলো</p>
                    </div>
                    <Link href="/explore" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs">
                        আরও ফ্রেম দেখুন
                    </Link>
                </div>

                {list.length > 0 ? (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                            {list.map((sc: any) => (
                                <CampaignCard key={sc.id} campaign={{ ...sc.campaign, is_saved: true }} />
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
                        <Bookmark className="w-10 h-10 mx-auto text-emerald-200" />
                        <p className="font-bold text-slate-600">এখনো কোনো ফ্রেম সেভ করা হয়নি। পছন্দের ফ্রেমে বুকমার্ক আইকনে ক্লিক করে সেভ করুন!</p>
                        <Link href="/explore" className="inline-block px-5 py-2.5 rounded-full emerald-gradient text-white font-extrabold shadow-xs">
                            {t('exploreCampaigns')}
                        </Link>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
