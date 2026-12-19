import React from 'react';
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

export default function TutorialsIndex({ videos }: { videos: VideoItem[] }) {
    return (
        <MainLayout>
            <Head title="টিউটোরিয়াল ভিডিও গ্যালারি" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                        <PlayCircle className="w-6 h-6 text-rose-600" />
                        <span>ভিডিও টিউটোরিয়াল ও গাইড</span>
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">ফ্রেম তৈরি, নিউজ কার্ড বানানো ও AI টুল ব্যবহারের সহজ ভিডিও টিউটোরিয়াল।</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {videos.map((v) => (
                        <div key={v.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                            <div className="aspect-video bg-slate-900">
                                <iframe src={v.video_url} title={v.title} className="w-full h-full" allowFullScreen />
                            </div>
                            <div className="p-4">
                                <span className="text-[10px] font-bold uppercase text-brand-600">{v.category} {v.duration ? `· ${v.duration}` : ''}</span>
                                <h3 className="text-sm font-extrabold text-slate-900 mt-1">{v.title_bn || v.title}</h3>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </MainLayout>
    );
}
