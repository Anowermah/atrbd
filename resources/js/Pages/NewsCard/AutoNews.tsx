import React from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { Sparkles, Rss, ShieldAlert, Check, X, RefreshCw, Share2 } from 'lucide-react';

interface SourceItem {
    id: number;
    name: string;
    rss_url: string;
    category: string;
}

interface DraftItem {
    id: number;
    title: string;
    body: string;
    category: string;
    is_sensitive: boolean;
    sensitive_reason?: string;
    status: string;
    source_urls?: string[];
}

export default function AutoNews({ sources, drafts }: { sources: SourceItem[]; drafts: DraftItem[] }) {
    const { data, setData, post, processing, reset } = useForm({
        name: '',
        rss_url: '',
        category: 'national',
    });

    const addSource = (e: React.FormEvent) => {
        e.preventDefault();
        post('/news-card/auto-news/sources', { onSuccess: () => reset() });
    };

    return (
        <MainLayout>
            <Head title="অটো নিউজ — AI নিউজ অ্যাগ্রিগেটর ও রিরাইটার" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="rounded-3xl bg-gradient-to-r from-emerald-900 to-slate-900 text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-extrabold flex items-center gap-2">
                            <Sparkles className="w-6 h-6 text-amber-400" />
                            <span>অটো নিউজ (AI নিউজ অ্যাগ্রিগেটর ও রিরাইটার)</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1">
                            ট্রেন্ডিং RSS সোর্স থেকে খবর এনে Gemini AI দিয়ে মৌলিক বাংলা সংবাদ তৈরি করে। ধর্ম, আদালত, হতাহত ও নির্বাচন ফলাফল-সংক্রান্ত খবর নিরাপদে ড্রাফট হিসেবে হোল্ড করে।
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.post('/news-card/auto-news/run')}
                        className="px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                    >
                        <RefreshCw className="w-4 h-4" />
                        <span>নতুন খবর আনুন ও লিখুন</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-4 space-y-4">
                        <form onSubmit={addSource} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
                            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                <Rss className="w-4 h-4 text-orange-500" />
                                <span>নতুন সোর্স যোগ করুন</span>
                            </h2>
                            <input type="text" required placeholder="মিডিয়ার নাম" value={data.name} onChange={(e) => setData('name', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                            <input type="url" required placeholder="RSS Feed URL" value={data.rss_url} onChange={(e) => setData('rss_url', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                            <input type="text" required placeholder="ক্যাটাগরি" value={data.category} onChange={(e) => setData('category', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                            <button type="submit" disabled={processing} className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold">
                                সোর্স সেভ করুন
                            </button>
                        </form>

                        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                            <h3 className="text-xs font-extrabold text-slate-700">যুক্ত সোর্সসমূহ ({sources.length})</h3>
                            {sources.map((s) => (
                                <div key={s.id} className="p-2.5 rounded-xl bg-slate-50 text-xs">
                                    <p className="font-bold text-slate-900">{s.name}</p>
                                    <p className="text-[10px] text-slate-500 truncate">{s.rss_url}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-8 space-y-4">
                        {drafts.length === 0 ? (
                            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                                এখনো কোনো AI নিউজ ড্রাফট নেই। সোর্স যোগ করে "নতুন খবর আনুন ও লিখুন" বাটনে ক্লিক করুন।
                            </div>
                        ) : (
                            drafts.map((d) => (
                                <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">{d.status}</span>
                                            {d.is_sensitive && (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                                                    <ShieldAlert className="w-3 h-3" /> {d.sensitive_reason}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <Link
                                                href={`/social-automation?tab=compose&title=${encodeURIComponent(d.title)}&caption=${encodeURIComponent(`${d.title}\n\n${d.body}`)}&first_comment=${encodeURIComponent(d.source_urls?.[0] ? `বিস্তারিত: ${d.source_urls[0]}` : '')}`}
                                                className="px-3 py-1 rounded-lg emerald-gradient text-white text-[11px] font-bold flex items-center gap-1"
                                            >
                                                <Share2 className="w-3 h-3" /> ফেসবুকে শিডিউল
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/news-card/auto-news/drafts/${d.id}/status`, { status: 'published' })}
                                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1"
                                            >
                                                <Check className="w-3 h-3" /> অনুমোদন ও প্রকাশ
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/news-card/auto-news/drafts/${d.id}/status`, { status: 'rejected' })}
                                                className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1"
                                            >
                                                <X className="w-3 h-3" /> বাতিল
                                            </button>
                                        </div>
                                    </div>
                                    <h3 className="text-base font-extrabold text-slate-900">{d.title}</h3>
                                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{d.body}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
