import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import {
    Radio,
    RefreshCw,
    Search,
    Newspaper,
    Mic,
    Wand2,
    ExternalLink,
    Clock,
    Filter,
} from 'lucide-react';

interface MonitorSource {
    id: string;
    name: string;
    url: string;
    category: string;
    enabled: boolean;
}

interface MonitorItem {
    id: string;
    title: string;
    summary: string;
    url: string;
    image: string | null;
    source_id: string;
    source_name: string;
    category: string;
    timestamp: number;
    time_human: string;
    time_formatted: string;
}

interface Props {
    sources: MonitorSource[];
    initialFeed: {
        items: MonitorItem[];
        fetched_at: string;
        active_sources: number;
        failed_sources: number;
    };
    cacheMinutes: number;
}

export default function LiveMonitor({ sources = [], initialFeed, cacheMinutes = 5 }: Props) {
    const [items, setItems] = useState<MonitorItem[]>(initialFeed?.items || []);
    const [fetchedAt, setFetchedAt] = useState<string>(initialFeed?.fetched_at || '');
    const [activeSources, setActiveSources] = useState<number>(initialFeed?.active_sources || 0);
    const [loading, setLoading] = useState(false);
    const [autoRefresh, setAutoRefresh] = useState(true);

    const [query, setQuery] = useState('');
    const [selectedSource, setSelectedSource] = useState<string>('all');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    const categories = useMemo(() => {
        const set = new Set<string>();
        sources.forEach((s) => s.category && set.add(s.category));
        return Array.from(set);
    }, [sources]);

    const fetchFeed = async (force = false) => {
        setLoading(true);
        try {
            const res = await fetch(`/monitor/feed${force ? '?refresh=1' : ''}`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = await res.json();
                if (data?.ok && Array.isArray(data.items)) {
                    setItems(data.items);
                    setFetchedAt(data.fetched_at || '');
                    setActiveSources(Number(data.active_sources || 0));
                }
            }
        } catch {
            // keep existing feed
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!autoRefresh) return;
        const ms = Math.max(2, cacheMinutes) * 60 * 1000;
        const timer = window.setInterval(() => fetchFeed(false), ms);
        return () => window.clearInterval(timer);
    }, [autoRefresh, cacheMinutes]);

    const filteredItems = useMemo(() => {
        const q = query.trim().toLowerCase();
        return items.filter((item) => {
            if (selectedSource !== 'all' && item.source_id !== selectedSource) return false;
            if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
            if (q && !item.title.toLowerCase().includes(q) && !item.summary.toLowerCase().includes(q) && !item.source_name.toLowerCase().includes(q)) {
                return false;
            }
            return true;
        });
    }, [items, query, selectedSource, selectedCategory]);

    return (
        <MainLayout>
            <Head title="নিউজরুম লাইভ মনিটর — ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                {/* Header Hero */}
                <div className="rounded-[28px] emerald-gradient text-white p-6 sm:p-7 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-extrabold mb-2">
                            <Radio className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                            <span>লাইভ নিউজরুম ড্যাশবোর্ড · {activeSources}টি সক্রিয় সোর্স</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">নিউজরুম লাইভ মনিটর</h1>
                        <p className="text-xs sm:text-sm text-emerald-100 mt-1">
                            দেশের শীর্ষ সংবাদমাধ্যমের সর্বশেষ খবর এক স্ক্রিনে — ১ ক্লিকে ফটোকার্ড, AI ভয়েস বা অটো রিরাইট করুন।
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/15 border border-white/20 text-xs font-extrabold cursor-pointer">
                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={(e) => setAutoRefresh(e.target.checked)}
                                className="rounded text-emerald-600"
                            />
                            <span>অটো রিফ্রেশ</span>
                        </label>
                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => fetchFeed(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-black shadow-sm disabled:opacity-60"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                            <span>{loading ? 'আপডেট হচ্ছে...' : 'লাইভ রিফ্রেশ'}</span>
                        </button>
                    </div>
                </div>

                {/* Search & Filters */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="শিরোনাম, জেলা বা কীওয়ার্ড দিয়ে খুঁজুন..."
                                className="w-full pl-10 pr-4 py-2.5 rounded-2xl border-slate-200 text-xs font-bold focus:border-brand-500 focus:ring-brand-500"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <Filter className="w-4 h-4 text-brand-600 shrink-0 hidden sm:block" />
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="rounded-2xl border-slate-200 text-xs font-extrabold"
                            >
                                <option value="all">সব ক্যাটাগরি</option>
                                {categories.map((cat) => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                            <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                                <Clock className="w-3 h-3 inline mr-1" />
                                {fetchedAt || 'লাইভ'}
                            </span>
                        </div>
                    </div>

                    {/* Source Pills */}
                    <div className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            onClick={() => setSelectedSource('all')}
                            className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-all ${
                                selectedSource === 'all'
                                    ? 'emerald-gradient text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-brand-700'
                            }`}
                        >
                            সবগুলো ({items.length})
                        </button>
                        {sources.map((src) => (
                            <button
                                key={src.id}
                                type="button"
                                onClick={() => setSelectedSource(src.id)}
                                className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-all ${
                                    selectedSource === src.id
                                        ? 'emerald-gradient text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-brand-700'
                                }`}
                            >
                                {src.name}
                            </button>
                        ))}
                    </div>
                </div>

                {/* News Grid */}
                {filteredItems.length === 0 ? (
                    <div className="bg-white rounded-[24px] border border-emerald-100 p-12 text-center space-y-2">
                        <Newspaper className="w-10 h-10 text-emerald-300 mx-auto" />
                        <div className="text-sm font-black text-slate-700">কোনো খবর পাওয়া যায়নি</div>
                        <p className="text-xs text-slate-500">ফিল্টার পরিবর্তন করুন বা উপরের "লাইভ রিফ্রেশ" বাটনে ক্লিক করুন।</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredItems.map((item) => (
                            <article
                                key={item.id}
                                className="bg-white rounded-[22px] border border-emerald-100 shadow-card hover:shadow-lg transition-all overflow-hidden flex flex-col"
                            >
                                {item.image && (
                                    <div className="aspect-[16/9] bg-slate-100 overflow-hidden relative">
                                        <img
                                            src={item.image}
                                            alt={item.title}
                                            loading="lazy"
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                                            }}
                                        />
                                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-extrabold backdrop-blur-sm">
                                            {item.source_name}
                                        </span>
                                    </div>
                                )}

                                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-brand-700 font-extrabold">
                                                {item.source_name} · {item.category}
                                            </span>
                                            <span>{item.time_human}</span>
                                        </div>
                                        <h2 className="text-sm font-black text-slate-900 leading-snug line-clamp-3">
                                            {item.title}
                                        </h2>
                                        {item.summary && (
                                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{item.summary}</p>
                                        )}
                                    </div>

                                    <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                                        <Link
                                            href={`/news-card?url=${encodeURIComponent(item.url)}`}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold shadow-xs"
                                        >
                                            <Newspaper className="w-3 h-3" />
                                            <span>ফটোকার্ড</span>
                                        </Link>
                                        <Link
                                            href={`/ai-voice?text=${encodeURIComponent(item.title)}`}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-extrabold"
                                        >
                                            <Mic className="w-3 h-3" />
                                            <span>ভয়েস</span>
                                        </Link>
                                        <Link
                                            href={`/news-card/auto-news?url=${encodeURIComponent(item.url)}`}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-extrabold"
                                        >
                                            <Wand2 className="w-3 h-3" />
                                            <span>রিরাইট</span>
                                        </Link>
                                        <a
                                            href={item.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-brand-700"
                                            title="মূল নিউজ পড়ুন"
                                        >
                                            <ExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
