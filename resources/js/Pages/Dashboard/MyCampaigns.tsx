import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import UserDashboardLayout from '@/Layouts/UserDashboardLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { PlusCircle, Trash2, Eye, Power, Edit, Layers, Copy } from 'lucide-react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

const getStatusBadge = (status: string) => {
    switch (status) {
        case 'published':
            return { label: 'লাইভ', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' };
        case 'pending':
            return { label: 'পেন্ডিং', cls: 'bg-amber-50 text-amber-700 border border-amber-200' };
        case 'rejected':
            return { label: 'বাতিল', cls: 'bg-rose-50 text-rose-700 border border-rose-200' };
        default:
            return { label: 'খসড়া', cls: 'bg-slate-100 text-slate-600 border border-slate-200' };
    }
};

export default function MyCampaigns({ campaigns }: { campaigns: { data?: any[]; links?: PaginationLink[] } }) {
    const { language, t } = useLanguage();
    const list = campaigns?.data || [];
    const links = campaigns?.links || [];

    const handleToggleStatus = (id: number) => {
        router.post(`/dashboard/campaigns/${id}/toggle-status`, {}, { preserveScroll: true });
    };

    const handleDelete = (id: number) => {
        if (confirm('আপনি কি নিশ্চিতভাবে এই ক্যাম্পেইনটি স্থায়ীভাবে মুছে ফেলতে চান?')) {
            router.delete(`/dashboard/campaigns/${id}`, { preserveScroll: true });
        }
    };

    const handleDuplicate = (id: number) => {
        router.post(`/campaigns/${id}/duplicate`, {}, { preserveScroll: true });
    };

    return (
        <UserDashboardLayout>
            <Head title="আমার ক্যাম্পেইনসমূহ | ATRBD" />

            <div className="space-y-5">

                <div className="bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Layers className="w-6 h-6 text-brand-600" />
                            <span>{language === 'bn' ? 'আমার ক্যাম্পেইনসমূহ' : t('myCampaigns')}</span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">আপনার তৈরি করা সকল ফ্রেম ও ক্যাম্পেইন এখান থেকে পরিচালনা করুন</p>
                    </div>

                    <Link
                        href="/campaigns/create"
                        className="inline-flex items-center gap-2 px-5 py-2.5 emerald-gradient text-white rounded-full text-xs font-extrabold shadow-xs active:scale-95 transition-all"
                    >
                        <PlusCircle className="w-4 h-4" />
                        <span>{language === 'bn' ? 'নতুন ফ্রেম তৈরি করুন' : t('createCampaign')}</span>
                    </Link>
                </div>

                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                    {list.length > 0 ? (
                        <>
                            {/* MOBILE CARD VIEW FOR MY CAMPAIGNS */}
                            <div className="block sm:hidden divide-y divide-emerald-50">
                                {list.map((c: any) => {
                                    const badge = getStatusBadge(c.status);
                                    return (
                                        <div key={c.id} className="p-4 space-y-3">
                                            <div className="flex items-start gap-3">
                                                <img
                                                    src={c.frame_url}
                                                    alt={c.title}
                                                    className="w-12 h-12 rounded-xl object-contain bg-emerald-50/40 border border-emerald-100 p-0.5 shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-bold text-slate-900 block truncate text-xs">{c.title}</span>
                                                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full shrink-0 ${badge.cls}`}>
                                                            {badge.label}
                                                        </span>
                                                    </div>
                                                    <span className="text-[10px] text-slate-400 font-mono truncate block mt-0.5">/campaigns/{c.slug}</span>
                                                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                                                        <span className="px-2 py-0.5 bg-emerald-50 text-brand-700 rounded-full text-[10px] font-bold">
                                                            {c.category?.name || 'সাধারণ'}
                                                        </span>
                                                        <span>•</span>
                                                        <span className="font-bold text-slate-700">{(c.supporters_count ?? 0).toLocaleString()} জন ব্যবহারকারী</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-emerald-50">
                                                <Link
                                                    href={`/campaigns/${c.slug}`}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200/80 rounded-full hover:text-brand-700 hover:bg-brand-50"
                                                    title="পাবলিক পেজ দেখুন"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span>দেখুন</span>
                                                </Link>
                                                <Link
                                                    href={`/campaigns/${c.id}/edit`}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200/80 rounded-full hover:text-brand-700 hover:bg-brand-50"
                                                    title="এডিট করুন"
                                                >
                                                    <Edit className="w-3.5 h-3.5" />
                                                    <span>এডিট</span>
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDuplicate(c.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 rounded-full hover:bg-indigo-100"
                                                    title="ক্লোন করুন"
                                                >
                                                    <Copy className="w-3.5 h-3.5" />
                                                    <span>ক্লোন</span>
                                                </button>
                                                <button
                                                    onClick={() => handleToggleStatus(c.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200/80 rounded-full hover:bg-amber-100"
                                                    title="স্ট্যাটাস পরিবর্তন"
                                                >
                                                    <Power className="w-3.5 h-3.5" />
                                                    <span>{c.status === 'published' ? 'খসড়া করুন' : 'লাইভ করুন'}</span>
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(c.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200/80 rounded-full hover:bg-rose-100"
                                                    title="মুছে ফেলুন"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* DESKTOP TABLE VIEW */}
                            <div className="hidden sm:block overflow-x-auto">
                                <table className="w-full text-left text-xs text-slate-600">
                                    <thead className="bg-emerald-50/50 text-[11px] font-black text-slate-500 uppercase tracking-wider border-b border-emerald-100">
                                        <tr>
                                            <th className="p-4">ক্যাম্পেইন</th>
                                            <th className="p-4">ক্যাটাগরি</th>
                                            <th className="p-4">ব্যবহারকারী</th>
                                            <th className="p-4">স্ট্যাটাস</th>
                                            <th className="p-4 text-right">অ্যাকশন</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-emerald-50">
                                        {list.map((c: any) => {
                                            const badge = getStatusBadge(c.status);
                                            return (
                                                <tr key={c.id} className="hover:bg-emerald-50/30 transition-colors">
                                                    <td className="p-4 flex items-center gap-3">
                                                        <img
                                                            src={c.frame_url}
                                                            alt={c.title}
                                                            className="w-12 h-12 rounded-xl object-contain bg-emerald-50/40 border border-emerald-100 p-0.5 shrink-0"
                                                        />
                                                        <div>
                                                            <span className="font-bold text-slate-900 block max-w-xs truncate">{c.title}</span>
                                                            <span className="text-[10px] text-slate-400 font-mono">/campaigns/{c.slug}</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-4">
                                                        <span className="px-2.5 py-1 bg-emerald-50 text-brand-700 rounded-full font-bold text-[11px]">
                                                            {c.category?.name || 'সাধারণ'}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 font-extrabold text-slate-900">
                                                        {(c.supporters_count ?? 0).toLocaleString()}
                                                    </td>
                                                    <td className="p-4">
                                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${badge.cls}`}>
                                                            {badge.label}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-right space-x-1">
                                                        <Link
                                                            href={`/campaigns/${c.slug}`}
                                                            className="p-2 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-xl inline-block transition-colors"
                                                            title="পাবলিক পেজ দেখুন"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </Link>
                                                        <Link
                                                            href={`/campaigns/${c.id}/edit`}
                                                            className="p-2 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-xl inline-block transition-colors"
                                                            title="এডিট করুন"
                                                        >
                                                            <Edit className="w-4 h-4" />
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDuplicate(c.id)}
                                                            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
                                                            title="ক্লোন / ডুপ্লিকেট করুন"
                                                        >
                                                            <Copy className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleToggleStatus(c.id)}
                                                            className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition-colors"
                                                            title={c.status === 'published' ? 'খসড়া করুন' : 'লাইভ করুন'}
                                                        >
                                                            <Power className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(c.id)}
                                                            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                                                            title="মুছে ফেলুন"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    ) : (
                        <div className="p-10 sm:p-14 text-center text-xs text-slate-400 space-y-3">
                            <Layers className="w-10 h-10 mx-auto text-emerald-200" />
                            <p className="font-bold text-slate-600">আপনি এখনো কোনো ফ্রেম বা ক্যাম্পেইন তৈরি করেননি।</p>
                            <Link href="/campaigns/create" className="inline-block px-5 py-2.5 emerald-gradient text-white font-extrabold rounded-full shadow-xs">
                                এখনই তৈরি করুন
                            </Link>
                        </div>
                    )}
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
        </UserDashboardLayout>
    );
}
