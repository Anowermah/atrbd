import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { Newspaper, Sparkles, Lock, Heart, ArrowRight, Video, CalendarDays, Palette } from 'lucide-react';

interface TemplateItem {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    category: string;
    style_key: string;
    config?: { bg?: string; accent?: string; text?: string };
    is_premium: boolean;
    is_no_photo: boolean;
    uses_count: number;
}

interface Props {
    templates: TemplateItem[];
    activeCategory: string;
    favoriteIds: number[];
    hasActivePro?: boolean;
}

const CATEGORIES = [
    { id: 'all', label: 'All', labelBn: 'সব' },
    { id: 'general', label: 'General', labelBn: 'সাধারণ' },
    { id: 'tv', label: 'TV Channel', labelBn: 'টিভি চ্যানেল' },
    { id: 'newspaper', label: 'Newspaper', labelBn: 'পত্রিকা' },
    { id: 'portal', label: 'Online Portal', labelBn: 'অনলাইন পোর্টাল' },
    { id: 'radio', label: 'Radio', labelBn: 'রেডিও' },
    { id: 'quote', label: 'Quote', labelBn: 'উক্তি' },
    { id: 'obituary', label: 'Obituary', labelBn: 'শোক সংবাদ' },
    { id: 'poll', label: 'Poll Card', labelBn: 'পোল কার্ড' },
    { id: 'score', label: 'Score / Vote', labelBn: 'স্কোর ও ভোট' },
    { id: 'talkshow', label: 'Talkshow', labelBn: 'টকশো' },
    { id: 'no_photo', label: 'No-Photo', labelBn: 'ছবি ছাড়া' },
];

export default function NewsCardIndex({ templates, activeCategory, favoriteIds, hasActivePro = false }: Props) {
    const { language } = useLanguage();

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'নিউজ ফটো কার্ড মেকার' : 'News Photo Card Maker'} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
                {/* Hero Banner */}
                <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white p-6 sm:p-10 shadow-xl relative overflow-hidden">
                    <div className="max-w-3xl space-y-4 relative z-10">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold border border-white/15">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{language === 'bn' ? 'নিউজ কার্ড স্টুডিও (নতুন)' : 'News Card Studio (New)'}</span>
                        </span>
                        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                            {language === 'bn'
                                ? 'লিংক দিলেই ১ ক্লিকে তৈরি করুন প্রফেশনাল নিউজ ফটো কার্ড'
                                : 'Create Professional News Photo Cards in 1 Click'}
                        </h1>
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                            {language === 'bn'
                                ? 'যেকোনো খবরের URL পেস্ট করুন, সর্বোচ্চ ৪টি ছবি বা ছবি-ছাড়া টেমপ্লেট বেছে নিন, বাংলা ফন্ট ও হাইলাইট যুক্ত করে ডাউনলোড বা রিল বানান।'
                                : 'Paste any article link to auto-import headline & photo, customize 10+ Bangla fonts, multi-photo layouts, QR links, and download in bulk ZIP.'}
                        </p>
                        <div className="flex flex-wrap gap-3 pt-2">
                            <Link
                                href="/news-card/maker"
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm shadow-lg transition-all"
                            >
                                <Newspaper className="w-4 h-4" />
                                <span>{language === 'bn' ? 'নিউজ কার্ড তৈরি করুন' : 'Open Card Maker'}</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                            <Link
                                href="/daily-card"
                                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/15 transition-all"
                            >
                                <CalendarDays className="w-4 h-4" />
                                <span>{language === 'bn' ? 'ডেইলি রেডি কার্ড' : 'Daily Cards'}</span>
                            </Link>
                            <Link
                                href="/news-card/video"
                                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/15 transition-all"
                            >
                                <Video className="w-4 h-4" />
                                <span>{language === 'bn' ? 'রিল ভিডিও মেকার' : 'Reel Maker'}</span>
                            </Link>
                            <Link
                                href="/news-card/setup"
                                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/15 transition-all"
                            >
                                <Palette className="w-4 h-4" />
                                <span>{language === 'bn' ? 'ব্র্যান্ড সেটআপ' : 'Brand Setup'}</span>
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Category Filter Bar */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            type="button"
                            onClick={() => router.get('/news-card', cat.id === 'all' ? {} : { category: cat.id }, { preserveScroll: true })}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                                activeCategory === cat.id
                                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            {language === 'bn' ? cat.labelBn : cat.label}
                        </button>
                    ))}
                </div>

                {/* Templates Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {templates.map((tpl) => {
                        const bg = tpl.config?.bg || '#FFFFFF';
                        const accent = tpl.config?.accent || '#D32F2F';
                        const textCol = tpl.config?.text || '#0F172A';
                        const isFav = favoriteIds.includes(tpl.id);

                        return (
                            <div
                                key={tpl.id}
                                className="group bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col"
                            >
                                <div
                                    className="aspect-[4/5] p-5 flex flex-col justify-between relative"
                                    style={{ backgroundColor: bg, color: textCol }}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                                            {tpl.category}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {isFav && <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />}
                                            {tpl.is_premium && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                                                    <Lock className="w-3 h-3" /> PRO
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {!tpl.is_no_photo && (
                                        <div
                                            className="h-32 rounded-xl border border-dashed flex items-center justify-center text-xs font-semibold opacity-75"
                                            style={{ borderColor: accent }}
                                        >
                                            {language === 'bn' ? 'নিউজ ছবির স্থান' : 'Photo Area'}
                                        </div>
                                    )}

                                    <div className="space-y-2">
                                        <span
                                            className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                                            style={{ backgroundColor: accent }}
                                        >
                                            {tpl.is_no_photo ? 'Text Only' : 'News Card'}
                                        </span>
                                        <p className="text-base font-extrabold leading-snug">
                                            {language === 'bn' ? (tpl.name_bn || tpl.name) : tpl.name}
                                        </p>
                                    </div>
                                </div>

                                <div className="p-3.5 bg-white border-t border-slate-100 flex items-center justify-between">
                                    <div className="min-w-0">
                                        <h3 className="text-xs font-bold text-slate-900 truncate">
                                            {language === 'bn' ? (tpl.name_bn || tpl.name) : tpl.name}
                                        </h3>
                                        <p className="text-[11px] text-slate-500">
                                            {tpl.uses_count} {language === 'bn' ? 'বার ব্যবহৃত' : 'uses'}
                                        </p>
                                    </div>
                                    {tpl.is_premium && !hasActivePro ? (
                                        <Link
                                            href="/pricing"
                                            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 transition-colors"
                                        >
                                            <Lock className="w-3 h-3" />
                                            <span>{language === 'bn' ? 'PRO আনলক' : 'Unlock PRO'}</span>
                                        </Link>
                                    ) : (
                                        <Link
                                            href={`/news-card/maker?tpl=${tpl.id}`}
                                            className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors"
                                        >
                                            {language === 'bn' ? 'ব্যবহার করুন' : 'Use'}
                                        </Link>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </MainLayout>
    );
}
