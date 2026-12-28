import React from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { Bot, RefreshCw, Globe, Code2, CheckCircle2, Download } from 'lucide-react';

interface PortalItem {
    id: number;
    name: string;
    site_url: string;
    feed_type: string;
    feed_url?: string;
    api_key: string;
    fb_page_id?: string;
    auto_post_fb: boolean;
    first_comment_link: boolean;
    last_synced_at?: string;
    logs?: { id: number; article_title: string; article_url: string; status: string; message?: string }[];
}

export default function Automation({ portals }: { portals: PortalItem[] }) {
    const { language } = useLanguage();
    const { data, setData, post, processing, reset } = useForm({
        name: '',
        site_url: '',
        feed_type: 'rss',
        feed_url: '',
        fb_page_id: '',
        fb_access_token: '',
        auto_post_fb: false,
        first_comment_link: true,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/news-card/automation/portals', { onSuccess: () => reset() });
    };

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'নিউজ পাইলট — অটোমেশন' : 'News Pilot — Portal Automation'} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="rounded-3xl bg-gradient-to-r from-indigo-900 to-slate-900 text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-extrabold flex items-center gap-2">
                            <Bot className="w-6 h-6 text-amber-400" />
                            <span>নিউজ পাইলট — পোর্টাল ও ফেসবুক অটোমেশন</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1">
                            WordPress, RSS, বা Webhook API দিয়ে নিউজ প্রকাশ হওয়া মাত্র অটো কার্ড তৈরি ও Facebook Page-এ পোস্ট (ফার্স্ট কমেন্টে লিংকসহ)।
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <a
                            href="/news-card/wordpress-plugin/download"
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                        >
                            <Download className="w-4 h-4" />
                            <span>WordPress প্লাগইন (.zip)</span>
                        </a>
                        <Link href="/news-card/auto-news" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold">
                            Auto News (AI)
                        </Link>
                        <Link href="/news-card/api-docs" className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-bold flex items-center gap-1.5">
                            <Code2 className="w-4 h-4" />
                            <span>Developer API</span>
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-3.5 shadow-xs">
                        <h2 className="text-sm font-extrabold text-slate-900">নতুন পোর্টাল যুক্ত করুন</h2>
                        <input type="text" required placeholder="পোর্টালের নাম (যেমন: দৈনিক বাংলা)" value={data.name} onChange={(e) => setData('name', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        <input type="url" required placeholder="সাইট URL (https://yoursite.com)" value={data.site_url} onChange={(e) => setData('site_url', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        <select value={data.feed_type} onChange={(e) => setData('feed_type', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                            <option value="rss">RSS / Atom Feed (Blogger / Laravel / Custom)</option>
                            <option value="wordpress">WordPress Plugin / Feed</option>
                            <option value="html">Non-RSS HTML Scraper</option>
                            <option value="webhook">Developer Webhook API</option>
                        </select>
                        <input type="url" placeholder="RSS Feed URL (ঐচ্ছিক, যেমন: https://site.com/feed)" value={data.feed_url} onChange={(e) => setData('feed_url', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        <input type="text" placeholder="Facebook Page ID (ঐচ্ছিক)" value={data.fb_page_id} onChange={(e) => setData('fb_page_id', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        <input type="password" placeholder="Facebook Page Access Token (ঐচ্ছিক)" value={data.fb_access_token} onChange={(e) => setData('fb_access_token', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                            <input type="checkbox" checked={data.auto_post_fb} onChange={(e) => setData('auto_post_fb', e.target.checked)} className="rounded text-brand-600" />
                            <span>Facebook Page-এ অটো-পোস্ট চালু করুন</span>
                        </label>
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                            <input type="checkbox" checked={data.first_comment_link} onChange={(e) => setData('first_comment_link', e.target.checked)} className="rounded text-brand-600" />
                            <span>রিচ সুরক্ষায় মূল লিংক ফার্স্ট কমেন্টে দিন</span>
                        </label>
                        <button type="submit" disabled={processing} className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold">
                            {processing ? 'সংযুক্ত হচ্ছে...' : 'পোর্টাল যুক্ত করুন'}
                        </button>
                    </form>

                    <div className="lg:col-span-7 space-y-4">
                        {portals.length === 0 ? (
                            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                                এখনো কোনো পোর্টাল যুক্ত করা হয়নি। বাম পাশের ফর্ম দিয়ে যুক্ত করুন।
                            </div>
                        ) : (
                            portals.map((p) => (
                                <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                                <Globe className="w-4 h-4 text-brand-600" />
                                                <span>{p.name}</span>
                                                <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] uppercase">{p.feed_type}</span>
                                            </h3>
                                            <p className="text-[11px] text-slate-500">{p.site_url}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => router.post(`/news-card/automation/portals/${p.id}/sync`)}
                                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5" />
                                            <span>এখনই সিঙ্ক করুন</span>
                                        </button>
                                    </div>
                                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono break-all">
                                        API Key: {p.api_key}
                                    </div>
                                    {p.logs && p.logs.length > 0 && (
                                        <div className="space-y-1.5 pt-2 border-t border-slate-100">
                                            <p className="text-[11px] font-bold text-slate-600">সাম্প্রতিক অটোমেশন লগ:</p>
                                            {p.logs.slice(0, 4).map((l) => (
                                                <div key={l.id} className="text-[11px] flex items-center justify-between bg-slate-50 px-3 py-1.5 rounded-lg">
                                                    <span className="truncate font-semibold text-slate-800 max-w-sm">{l.article_title || l.article_url}</span>
                                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                                        <CheckCircle2 className="w-3 h-3" /> {l.status}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
