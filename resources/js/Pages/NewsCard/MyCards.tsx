import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { Download, Newspaper, ArrowLeft } from 'lucide-react';

interface SavedCardItem {
    id: number;
    headline: string;
    rendered_url?: string;
    module_type: string;
    created_at: string;
    template?: { name: string; name_bn?: string };
}

export default function MyCards({ cards }: { cards: { data?: SavedCardItem[] } | SavedCardItem[] }) {
    const { language } = useLanguage();
    const list: SavedCardItem[] = Array.isArray(cards) ? cards : (cards?.data || []);

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'আমার সেভ করা নিউজ কার্ড' : 'My Saved News Cards'} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <Link href="/news-card/maker" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-2">
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>{language === 'bn' ? 'নিউজ কার্ড মেকার' : 'News Card Maker'}</span>
                        </Link>
                        <h1 className="text-2xl font-extrabold text-slate-900">
                            {language === 'bn' ? 'আমার তৈরি করা নিউজ কার্ড' : 'My Saved News Cards'}
                        </h1>
                    </div>
                    <Link href="/news-card/maker" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
                        {language === 'bn' ? '+ নতুন কার্ড বানান' : '+ New Card'}
                    </Link>
                </div>

                {list.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
                        <Newspaper className="w-10 h-10 text-slate-300 mx-auto" />
                        <p className="text-sm font-bold text-slate-700">
                            {language === 'bn' ? 'এখনো কোনো নিউজ কার্ড সেভ করা হয়নি' : 'No saved news cards yet'}
                        </p>
                        <Link href="/news-card/maker" className="inline-block px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
                            {language === 'bn' ? 'প্রথম কার্ড তৈরি করুন' : 'Create First Card'}
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {list.map((c) => (
                            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
                                {c.rendered_url && (
                                    <img src={c.rendered_url} alt={c.headline} loading="lazy" decoding="async" className="w-full aspect-[4/5] object-cover bg-slate-100" />
                                )}
                                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-brand-600">
                                            {c.template?.name_bn || c.template?.name || c.module_type}
                                        </span>
                                        <p className="text-xs font-bold text-slate-900 mt-1 line-clamp-2">{c.headline}</p>
                                    </div>
                                    {c.rendered_url && (
                                        <a
                                            href={c.rendered_url}
                                            download={`news-card-${c.id}.png`}
                                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>{language === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                                        </a>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
