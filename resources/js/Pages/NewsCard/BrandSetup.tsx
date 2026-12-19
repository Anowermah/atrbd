import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { BANGLA_FONT_OPTIONS } from '@/lib/canvasTextHelpers';
import { Palette, Upload, CheckCircle2, ArrowLeft, Globe, Send, Image as ImageIcon, CalendarClock } from 'lucide-react';

interface BrandProps {
    org_name?: string;
    logo_url?: string;
    primary_color?: string;
    highlight_color?: string;
    default_font?: string;
    default_ratio?: '4:5' | '1:1';
    website_url?: string;
    facebook_page?: string;
    youtube_channel?: string;
    phone?: string;
    card_language?: 'bn' | 'en';
    sponsor_ad_name?: string;
    sponsor_ad_image_url?: string;
    sponsor_ad_note?: string;
    telegram_channel_id?: string;
    daily_autopost_enabled?: boolean;
    daily_autopost_time?: string;
    daily_autopost_district?: string;
}

export default function BrandSetup({ brand, hasTelegramToken = false }: { brand: BrandProps | null; hasTelegramToken?: boolean }) {
    const { language } = useLanguage();
    const [savedMsg, setSavedMsg] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        org_name: brand?.org_name || '',
        primary_color: brand?.primary_color || '#d32f2f',
        highlight_color: brand?.highlight_color || '#facc15',
        default_font: brand?.default_font || 'Hind Siliguri',
        default_ratio: brand?.default_ratio || '4:5',
        website_url: brand?.website_url || '',
        facebook_page: brand?.facebook_page || '',
        youtube_channel: brand?.youtube_channel || '',
        phone: brand?.phone || '',
        card_language: brand?.card_language || 'bn',
        sponsor_ad_name: brand?.sponsor_ad_name || '',
        sponsor_ad_note: brand?.sponsor_ad_note || '',
        telegram_bot_token: '',
        telegram_channel_id: brand?.telegram_channel_id || '',
        daily_autopost_enabled: brand?.daily_autopost_enabled ?? false,
        daily_autopost_time: brand?.daily_autopost_time || '08:00',
        daily_autopost_district: brand?.daily_autopost_district || 'dhaka',
        logo_file: null as File | null,
        ad_image_file: null as File | null,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/news-card/brand', {
            forceFormData: true,
            onSuccess: () => setSavedMsg(true),
        });
    };

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'প্রতিষ্ঠান ও ব্র্যান্ড সেটআপ' : 'Organization & Brand Setup'} />
            <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href="/news-card/maker" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
                        <ArrowLeft className="w-4 h-4" />
                        <span>{language === 'bn' ? 'নিউজ কার্ড মেকারে ফিরুন' : 'Back to News Card Maker'}</span>
                    </Link>
                    <Link href="/daily-card/auto-post" className="text-xs font-bold text-brand-600 hover:underline">
                        ডেইলি অটো-পোস্ট শিডিউলার →
                    </Link>
                </div>

                {savedMsg && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>ব্র্যান্ড, স্পন্সর বিজ্ঞাপন ব্যানার ও অটোমেশন সেটিংস সফলভাবে সেভ হয়েছে!</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* 1. Organization Info & Colors */}
                    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
                                <Palette className="w-5 h-5" />
                            </div>
                            <div>
                                <h1 className="text-xl font-extrabold text-slate-900">প্রতিষ্ঠানের তথ্য ও ব্র্যান্ডিং</h1>
                                <p className="text-xs text-slate-500">প্রতিবার কার্ড তৈরিতে অটোমেটিক আপনার লোগো, রঙ ও সোশ্যাল তথ্য যুক্ত হবে</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">প্রতিষ্ঠান / পেজের নাম *</label>
                                <input type="text" required value={data.org_name} onChange={(e) => setData('org_name', e.target.value)} placeholder="দৈনিক বাংলা নিউজ" className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">মোবাইল / হটলাইন</label>
                                <input type="tel" value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="017XXXXXXXX" className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">ওয়েবসাইট</label>
                                <input type="url" value={data.website_url} onChange={(e) => setData('website_url', e.target.value)} placeholder="https://yoursite.com" className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">ফেসবুক পেজ লিংক</label>
                                <input type="text" value={data.facebook_page} onChange={(e) => setData('facebook_page', e.target.value)} placeholder="https://fb.com/yourpage" className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">ইউটিউব চ্যানেল</label>
                                <input type="text" value={data.youtube_channel} onChange={(e) => setData('youtube_channel', e.target.value)} placeholder="https://youtube.com/@channel" className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">কার্ডের ভাষা</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button type="button" onClick={() => setData('card_language', 'bn')} className={`py-2 rounded-xl border text-xs font-bold ${data.card_language === 'bn' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200'}`}>🇧🇩 বাংলা</button>
                                    <button type="button" onClick={() => setData('card_language', 'en')} className={`py-2 rounded-xl border text-xs font-bold ${data.card_language === 'en' ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200'}`}>🇬🇧 English</button>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-slate-700 block mb-1">প্রতিষ্ঠানের লোগো (PNG/WebP, সর্বোচ্চ ৩MB)</label>
                            {brand?.logo_url && <img src={brand.logo_url} alt="Current Logo" className="h-12 mb-2 rounded border p-1 bg-slate-50" />}
                            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer">
                                <Upload className="w-4 h-4 text-brand-600" />
                                <span>{data.logo_file ? data.logo_file.name : 'লোগো ফাইল বেছে নিন'}</span>
                                <input type="file" accept="image/*" className="hidden" onChange={(e) => setData('logo_file', e.target.files?.[0] || null)} />
                            </label>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div>
                                <label className="text-[11px] font-bold text-slate-700 block mb-1">মূল ব্র্যান্ড রঙ</label>
                                <input type="color" value={data.primary_color} onChange={(e) => setData('primary_color', e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer p-1" />
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-700 block mb-1">হাইলাইট রঙ</label>
                                <input type="color" value={data.highlight_color} onChange={(e) => setData('highlight_color', e.target.value)} className="w-full h-10 rounded-xl border border-slate-200 cursor-pointer p-1" />
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-700 block mb-1">ডিফল্ট ফন্ট</label>
                                <select value={data.default_font} onChange={(e) => setData('default_font', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-semibold">
                                    {BANGLA_FONT_OPTIONS.map((f) => <option key={f.id} value={f.id}>{f.labelBn}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-700 block mb-1">ডিফল্ট সাইজ</label>
                                <select value={data.default_ratio} onChange={(e) => setData('default_ratio', e.target.value as '4:5' | '1:1')} className="w-full rounded-xl border-slate-200 text-xs font-semibold">
                                    <option value="4:5">4:5 Portrait</option>
                                    <option value="1:1">1:1 Square</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* 2. Sponsor Ad Banner (1080x140) */}
                    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
                        <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <ImageIcon className="w-5 h-5 text-amber-600" />
                            <span>স্পন্সর বিজ্ঞাপন ব্যানার (আদর্শ সাইজ: 1080×140 px)</span>
                        </h2>
                        <p className="text-xs text-slate-500">আপনার স্পন্সরের ব্যানার আপলোড করলে প্রতিটি নিউজ কার্ডের নিচে অটোমেটিক যুক্ত হবে।</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input type="text" placeholder="বিজ্ঞাপনের নাম (যেমন: স্পন্সর XYZ)" value={data.sponsor_ad_name} onChange={(e) => setData('sponsor_ad_name', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                            <input type="text" placeholder="নোট (ঐচ্ছিক)" value={data.sponsor_ad_note} onChange={(e) => setData('sponsor_ad_note', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                        </div>
                        {brand?.sponsor_ad_image_url && (
                            <img src={brand.sponsor_ad_image_url} alt="Sponsor Banner" className="w-full max-h-20 object-contain rounded-xl border border-slate-200 bg-slate-50 p-1" />
                        )}
                        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer">
                            <Upload className="w-4 h-4" />
                            <span>{data.ad_image_file ? data.ad_image_file.name : 'বিজ্ঞাপন ব্যানার আপলোড করুন'}</span>
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => setData('ad_image_file', e.target.files?.[0] || null)} />
                        </label>
                    </div>

                    {/* 3. Telegram & Daily Auto-Post Integrations */}
                    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
                        <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                            <Send className="w-5 h-5 text-sky-600" />
                            <span>টেলিগ্রাম চ্যানেল ও ডেইলি অটো-পোস্ট</span>
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                                type="password"
                                placeholder={hasTelegramToken ? 'Telegram Bot Token সেভ করা আছে (পরিবর্তন করতে লিখুন)' : 'Telegram Bot Token (ঐচ্ছিক)'}
                                value={data.telegram_bot_token}
                                onChange={(e) => setData('telegram_bot_token', e.target.value)}
                                className="rounded-xl border-slate-200 text-xs"
                            />
                            <input
                                type="text"
                                placeholder="Telegram Channel ID (@yourchannel)"
                                value={data.telegram_channel_id}
                                onChange={(e) => setData('telegram_channel_id', e.target.value)}
                                className="rounded-xl border-slate-200 text-xs"
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100">
                            <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                <input type="checkbox" checked={data.daily_autopost_enabled} onChange={(e) => setData('daily_autopost_enabled', e.target.checked)} className="rounded text-brand-600" />
                                <CalendarClock className="w-4 h-4 text-brand-600" />
                                <span>প্রতিদিন ডেইলি কার্ড অটো-পোস্ট শিডিউল চালু করুন</span>
                            </label>
                            <input type="time" value={data.daily_autopost_time} onChange={(e) => setData('daily_autopost_time', e.target.value)} className="rounded-xl border-slate-200 text-xs font-bold" />
                            <Link href="/news-card/automation" className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1 ml-auto">
                                <Globe className="w-3.5 h-3.5" /> ওয়েবসাইট/RSS অটো-পোস্ট →
                            </Link>
                        </div>
                    </div>

                    {Object.keys(errors).length > 0 && (
                        <p className="text-xs text-red-600 font-semibold">{Object.values(errors)[0]}</p>
                    )}

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow-md transition-all"
                    >
                        {processing ? 'সংরক্ষণ হচ্ছে...' : 'সব ব্র্যান্ড ও অটোমেশন সেটিংস সেভ করুন'}
                    </button>
                </form>
            </div>
        </MainLayout>
    );
}
