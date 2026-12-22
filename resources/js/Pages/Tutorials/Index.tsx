import React, { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { PlayCircle } from 'lucide-react';

interface VideoItem {
    id: number;
    title: string;
    title_bn?: string;
    video_url: string;
    duration?: string;
    category: string;
}

const CATEGORY_LABELS: Record<string, string> = {
    all: 'সব ভিডিও',
    frame: 'ফটো ফ্রেম',
    'news-card': 'নিউজ কার্ড',
    ai: 'AI টুলস',
    payment: 'পেমেন্ট ও প্যাকেজ',
    general: 'সাধারণ গাইড',
};

export default function TutorialsIndex({ videos = [] }: { videos: VideoItem[] }) {
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    const availableCategories = useMemo(() => {
        const set = new Set<string>(['all']);
        videos.forEach((v) => {
            if (v.category) set.add(v.category);
        });
        return Array.from(set);
    }, [videos]);

    const filteredVideos = useMemo(() => {
        if (selectedCategory === 'all') return videos;
        return videos.filter((v) => v.category === selectedCategory);
    }, [videos, selectedCategory]);

    return (
        <MainLayout>
            <Head title="ভিডিও টিউটোরিয়াল ও গাইড" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                            <span className="p-2 rounded-2xl emerald-gradient text-white shadow-sm">
                                <PlayCircle className="w-6 h-6" />
                            </span>
                            <span>ভিডিও টিউটোরিয়াল ও গাইড</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                            ফ্রেম তৈরি, নিউজ কার্ড বানানো ও AI টুল ব্যবহারের সহজ ভিডিও টিউটোরিয়াল।
                        </p>
                    </div>

                    {availableCategories.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                            {availableCategories.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                                        selectedCategory === cat
                                            ? 'emerald-gradient text-white shadow-sm'
                                            : 'bg-white text-slate-600 border border-emerald-100 hover:bg-brand-50 hover:text-brand-700'
                                    }`}
                                >
                                    {CATEGORY_LABELS[cat] || cat}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {filteredVideos.length === 0 ? (
                    <div className="bg-white rounded-[24px] border border-emerald-100 p-12 text-center shadow-card">
                        <p className="text-sm font-bold text-slate-500">এই ক্যাটাগরিতে এখনো কোনো টিউটোরিয়াল ভিডিও যুক্ত করা হয়নি।</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredVideos.map((v) => (
                            <div key={v.id} className="bg-white rounded-[22px] border border-emerald-100 overflow-hidden shadow-card hover:shadow-card-hover transition-all">
                                <div className="aspect-video bg-slate-900">
                                    <iframe src={v.video_url} title={v.title} className="w-full h-full" allowFullScreen />
                                </div>
                                <div className="p-4 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[10px] font-extrabold">
                                            {CATEGORY_LABELS[v.category] || v.category}
                                        </span>
                                        {v.duration && (
                                            <span className="text-[11px] font-bold text-slate-400">{v.duration}</span>
                                        )}
                                    </div>
                                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{v.title_bn || v.title}</h3>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
