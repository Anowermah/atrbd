import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { CalendarClock, CheckCircle2, ArrowLeft, Sparkles } from 'lucide-react';

export default function DailyAutoPost({ districts, brand }: { districts: any[]; brand: any }) {
    const { data, setData, post, processing } = useForm({
        daily_autopost_enabled: brand?.daily_autopost_enabled ?? true,
        daily_autopost_time: brand?.daily_autopost_time || '08:00',
        daily_autopost_district: brand?.daily_autopost_district || 'dhaka',
        facebook_page: brand?.facebook_page || '',
    });

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        post('/news-card/brand');
    };

    return (
        <MainLayout>
            <Head title="ডেইলি কার্ড অটো পোস্ট প্রো" />
            <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
                <Link href="/daily-card" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
                    <ArrowLeft className="w-4 h-4" /> ডেইলি কার্ডে ফিরুন
                </Link>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <CalendarClock className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-extrabold text-slate-900">ডেইলি কার্ড অটো পোস্ট প্রো</h1>
                            <p className="text-xs text-slate-500">প্রতিদিন নির্ধারিত সময়ে আপনার ফেসবুক পেজ ও টেলিগ্রাম চ্যানেলে নামাজ, আবহাওয়া, তারিখ ও ইতিহাসের কার্ড অটো পোস্ট হবে।</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {['আজকের নামাজের সময়সূচি', '৬৪ জেলার আবহাওয়া রিপোর্ট', 'বাংলা-ইংরেজি-হিজরি তারিখ', 'ইতিহাসের আজকের দিনে'].map((item) => (
                            <div key={item} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 font-bold text-slate-800">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>{item}</span>
                            </div>
                        ))}
                    </div>

                    <form onSubmit={save} className="space-y-4 pt-2 border-t border-slate-100">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                            <input type="checkbox" checked={data.daily_autopost_enabled} onChange={(e) => setData('daily_autopost_enabled', e.target.checked)} className="rounded text-brand-600" />
                            <span>ডেইলি অটো-পোস্ট শিডিউল সক্রিয় করুন</span>
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="text-[11px] font-bold text-slate-600 block mb-1">পোস্ট করার সময়</label>
                                <input type="time" value={data.daily_autopost_time} onChange={(e) => setData('daily_autopost_time', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-600 block mb-1">ডিফল্ট জেলা</label>
                                <select value={data.daily_autopost_district} onChange={(e) => setData('daily_autopost_district', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                                    {districts.map((d) => <option key={d.slug} value={d.slug}>{d.name_bn}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-600 block mb-1">ফেসবুক পেজ URL</label>
                                <input type="text" value={data.facebook_page} onChange={(e) => setData('facebook_page', e.target.value)} placeholder="https://fb.com/yourpage" className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <button type="submit" disabled={processing} className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-extrabold">
                                {processing ? 'সেভ হচ্ছে...' : 'অটো-পোস্ট শিডিউল সেভ করুন'}
                            </button>
                            <Link href="/pricing" className="text-xs font-bold text-amber-700 flex items-center gap-1 hover:underline">
                                <Sparkles className="w-3.5 h-3.5" /> প্যাকেজ দেখুন (৳২৯৯ থেকে) →
                            </Link>
                        </div>
                    </form>
                </div>
            </div>
        </MainLayout>
    );
}
