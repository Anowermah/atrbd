import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Globe,
    Save,
    Search,
    Trash2,
    ExternalLink,
    CheckCircle2,
    XCircle,
    ShieldCheck,
} from 'lucide-react';

interface Props {
    isSuperAdmin: boolean;
    settings: {
        site_checker_enabled: boolean;
        site_checker_require_login: boolean;
        site_checker_daily_guest_limit: number;
        site_checker_cta_text: string;
        site_checker_cta_url: string;
    };
    stats: {
        total: number;
        today: number;
        avgScore: number;
        wordpressCount: number;
        rssReadyCount: number;
    };
    logs: any;
    filters: { search?: string };
}

export default function AdminSiteChecker({ settings, stats, logs, filters }: Props) {
    const [search, setSearch] = useState(filters?.search || '');

    const form = useForm({
        site_checker_enabled: settings.site_checker_enabled,
        site_checker_require_login: settings.site_checker_require_login,
        site_checker_daily_guest_limit: settings.site_checker_daily_guest_limit,
        site_checker_cta_text: settings.site_checker_cta_text,
        site_checker_cta_url: settings.site_checker_cta_url,
    });

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/site-checker/settings', { preserveScroll: true });
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/site-checker', search ? { search } : {}, { preserveState: true, preserveScroll: true });
    };

    return (
        <AdminLayout
            title="নিউজ সাইট চেকার কন্ট্রোল"
            subtitle="ফ্রি সাইট অডিট টুল কন্ট্রোল করুন এবং পরীক্ষিত নিউজ পোর্টালগুলোর লিড তালিকা দেখুন"
        >
            <Head title="নিউজ সাইট চেকার — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                        { label: 'মোট চেক হয়েছে', val: stats.total, tone: 'text-slate-900' },
                        { label: 'আজকের চেক', val: stats.today, tone: 'text-brand-700' },
                        { label: 'গড় হেলথ স্কোর', val: `${stats.avgScore}/100`, tone: 'text-emerald-700' },
                        { label: 'WordPress সাইট', val: stats.wordpressCount, tone: 'text-sky-700' },
                        { label: 'RSS প্রস্তুত সাইট', val: stats.rssReadyCount, tone: 'text-amber-700' },
                    ].map((k) => (
                        <div key={k.label} className="bg-white rounded-2xl border border-emerald-100 shadow-card p-4">
                            <div className="text-[11px] font-bold text-slate-500">{k.label}</div>
                            <div className={`text-2xl font-black mt-1 ${k.tone}`}>{k.val}</div>
                        </div>
                    ))}
                </div>

                {/* Super Admin Control Form */}
                <form onSubmit={handleSave} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-50">
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-brand-600" /> সাইট চেকার সুইচ ও রিপোর্ট CTA কন্ট্রোল
                        </h3>
                        <a
                            href="/checker"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 font-extrabold text-[11px]"
                        >
                            <ExternalLink className="w-3.5 h-3.5" /> লাইভ পেজ দেখুন
                        </a>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-3">
                            <div>
                                <div className="font-extrabold text-slate-900">নিউজ সাইট চেকার (/checker)</div>
                                <div className="text-[11px] text-slate-500">পাবলিক ফ্রি অডিট টুল চালু বা বন্ধ করুন।</div>
                            </div>
                            <button
                                type="button"
                                onClick={() => form.setData('site_checker_enabled', !form.data.site_checker_enabled)}
                                className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold ${
                                    form.data.site_checker_enabled ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                                }`}
                            >
                                {form.data.site_checker_enabled ? 'চালু' : 'বন্ধ'}
                            </button>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-3">
                            <div>
                                <div className="font-extrabold text-slate-900">চেক করতে লগইন বাধ্যতামূলক</div>
                                <div className="text-[11px] text-slate-500">চালু করলে গেস্ট ভিজিটরদের আগে ফ্রি লগইন করতে হবে।</div>
                            </div>
                            <button
                                type="button"
                                onClick={() => form.setData('site_checker_require_login', !form.data.site_checker_require_login)}
                                className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold ${
                                    form.data.site_checker_require_login ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                                }`}
                            >
                                {form.data.site_checker_require_login ? 'চালু' : 'বন্ধ'}
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">গেস্ট দৈনিক চেক লিমিট</label>
                            <input
                                type="number"
                                min={1}
                                max={500}
                                value={form.data.site_checker_daily_guest_limit}
                                onChange={(e) => form.setData('site_checker_daily_guest_limit', Number(e.target.value))}
                                className="w-full rounded-xl border-slate-200 text-xs font-bold"
                            />
                        </div>
                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">রিপোর্ট CTA বাটনের লেখা</label>
                            <input
                                type="text"
                                value={form.data.site_checker_cta_text}
                                onChange={(e) => form.setData('site_checker_cta_text', e.target.value)}
                                className="w-full rounded-xl border-slate-200 text-xs font-bold"
                            />
                        </div>
                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">রিপোর্ট CTA লিংক</label>
                            <input
                                type="text"
                                value={form.data.site_checker_cta_url}
                                onChange={(e) => form.setData('site_checker_cta_url', e.target.value)}
                                className="w-full rounded-xl border-slate-200 font-mono text-xs"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-60"
                        >
                            <Save className="w-4 h-4" />
                            <span>{form.processing ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}</span>
                        </button>
                    </div>
                </form>

                {/* Checked Domains Lead Table */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <Globe className="w-4 h-4 text-brand-600" /> পরীক্ষিত ওয়েবসাইট ও পোর্টাল তালিকা ({logs?.total ?? 0})
                        </h3>
                        <form onSubmit={handleSearch} className="flex items-center gap-2">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="ডোমেইন বা CMS খুঁজুন..."
                                    className="pl-8 pr-3 py-1.5 rounded-xl border-slate-200 text-xs"
                                />
                            </div>
                            <button type="submit" className="px-3.5 py-1.5 rounded-xl emerald-gradient text-white text-xs font-extrabold">
                                খুঁজুন
                            </button>
                        </form>
                    </div>

                    {!logs?.data?.length ? (
                        <div className="py-10 text-center text-xs text-slate-400">এখনো কোনো সাইট চেক করা হয়নি।</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-slate-600">
                                <thead className="bg-slate-50 text-[11px] font-extrabold text-slate-600 border-y border-slate-200">
                                    <tr>
                                        <th className="py-2.5 px-3">ডোমেইন ও ইউজার</th>
                                        <th className="py-2.5 px-3">CMS</th>
                                        <th className="py-2.5 px-3 text-center">স্কোর</th>
                                        <th className="py-2.5 px-3 text-center">SSL / RSS / OG</th>
                                        <th className="py-2.5 px-3">সময়</th>
                                        <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {logs.data.map((row: any) => (
                                        <tr key={row.id} className="hover:bg-slate-50/70">
                                            <td className="py-3 px-3 align-middle">
                                                <div className="font-extrabold text-slate-900">{row.domain}</div>
                                                <div className="text-[10px] text-slate-400">{row.user_name} · {row.response_ms} ms</div>
                                            </td>
                                            <td className="py-3 px-3 align-middle font-semibold">{row.cms_detected}</td>
                                            <td className="py-3 px-3 align-middle text-center">
                                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-black">
                                                    {row.score} ({row.grade})
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 align-middle text-center">
                                                <div className="inline-flex items-center gap-2 text-[10px] font-bold">
                                                    <span className={row.has_ssl ? 'text-emerald-600' : 'text-rose-500'}>
                                                        {row.has_ssl ? <CheckCircle2 className="w-3.5 h-3.5 inline" /> : <XCircle className="w-3.5 h-3.5 inline" />} SSL
                                                    </span>
                                                    <span className={row.has_rss ? 'text-emerald-600' : 'text-rose-500'}>
                                                        {row.has_rss ? <CheckCircle2 className="w-3.5 h-3.5 inline" /> : <XCircle className="w-3.5 h-3.5 inline" />} RSS
                                                    </span>
                                                    <span className={row.has_og_tags ? 'text-emerald-600' : 'text-rose-500'}>
                                                        {row.has_og_tags ? <CheckCircle2 className="w-3.5 h-3.5 inline" /> : <XCircle className="w-3.5 h-3.5 inline" />} OG
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-3 align-middle text-[11px] text-slate-500 whitespace-nowrap">{row.created_at}</td>
                                            <td className="py-3 px-3 align-middle text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <a
                                                        href={`/checker?domain=${encodeURIComponent(row.domain)}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-emerald-50"
                                                        title="পুনরায় চেক করুন"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (confirm(`"${row.domain}" লগটি মুছবেন?`)) {
                                                                router.delete(`/admin/site-checker/logs/${row.id}`, { preserveScroll: true });
                                                            }
                                                        }}
                                                        className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-500 hover:bg-rose-50"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {logs?.links?.length > 3 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-3 border-t border-slate-100">
                            {logs.links.map((link: any, i: number) => (
                                <Link
                                    key={i}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                                        link.active ? 'emerald-gradient text-white' : link.url ? 'bg-slate-50 text-slate-600 hover:bg-slate-100' : 'text-slate-300 pointer-events-none'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
