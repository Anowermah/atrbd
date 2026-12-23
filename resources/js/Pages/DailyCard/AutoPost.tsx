import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import {
    CalendarClock,
    CheckCircle2,
    ArrowLeft,
    Sparkles,
    Send,
    Lock,
    Globe,
    MessageSquare,
    Clock,
    AlertTriangle,
    Save,
    Share2,
} from 'lucide-react';

interface BrandAutoPost {
    org_name?: string;
    daily_autopost_enabled: boolean;
    daily_autopost_time: string;
    daily_autopost_district: string;
    daily_autopost_cards: string[];
    facebook_page: string;
    fb_page_id: string;
    has_fb_token: boolean;
    telegram_channel_id: string;
    has_telegram_token: boolean;
    autopost_webhook_url: string;
    last_run_at?: string | null;
    last_status?: string | null;
    last_message?: string | null;
}

interface Props {
    districts: { slug: string; name_bn: string; division_bn?: string }[];
    requirePro: boolean;
    hasActivePro: boolean;
    samplePreview: string;
    brand: BrandAutoPost | null;
}

const CARD_MODULES = [
    { id: 'prayer', label: 'আজকের নামাজের সময়সূচি ও সাহরি-ইফতার' },
    { id: 'weather', label: '৬৪ জেলার লাইভ আবহাওয়া রিপোর্ট' },
    { id: 'date', label: 'বাংলা, ইংরেজি ও হিজরি তারিখ' },
    { id: 'history', label: 'ইতিহাসের আজকের দিনে' },
] as const;

export default function DailyAutoPost({
    districts = [],
    requirePro = true,
    hasActivePro = false,
    samplePreview = '',
    brand,
}: Props) {
    const { auth, flash } = usePage().props as any;
    const isLoggedIn = Boolean(auth?.user);
    const isLocked = requirePro && !hasActivePro;
    const [testing, setTesting] = useState(false);

    const { data, setData, post, processing } = useForm({
        org_name: brand?.org_name || auth?.user?.name || '',
        daily_autopost_enabled: brand?.daily_autopost_enabled ?? true,
        daily_autopost_time: brand?.daily_autopost_time || '08:00',
        daily_autopost_district: brand?.daily_autopost_district || 'dhaka',
        daily_autopost_cards: brand?.daily_autopost_cards?.length
            ? brand.daily_autopost_cards
            : ['prayer', 'weather', 'date', 'history'],
        facebook_page: brand?.facebook_page || '',
        fb_page_id: brand?.fb_page_id || '',
        fb_page_access_token: '',
        telegram_channel_id: brand?.telegram_channel_id || '',
        telegram_bot_token: '',
        autopost_webhook_url: brand?.autopost_webhook_url || '',
    });

    const toggleCard = (id: string) => {
        const exists = data.daily_autopost_cards.includes(id);
        const next = exists
            ? data.daily_autopost_cards.filter((x) => x !== id)
            : [...data.daily_autopost_cards, id];
        if (next.length > 0) {
            setData('daily_autopost_cards', next);
        }
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if (!isLoggedIn) {
            router.visit('/login');
            return;
        }
        post('/daily-card/auto-post', {
            preserveScroll: true,
            onSuccess: () => {
                setData('fb_page_access_token', '');
                setData('telegram_bot_token', '');
            },
        });
    };

    const handleTestPost = () => {
        if (!isLoggedIn) {
            router.visit('/login');
            return;
        }
        setTesting(true);
        router.post(
            '/daily-card/auto-post/test',
            {},
            {
                preserveScroll: true,
                onFinish: () => setTesting(false),
            }
        );
    };

    return (
        <MainLayout>
            <Head title="ডেইলি কার্ড অটো পোস্ট প্রো | ATRBD" />

            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/daily-card"
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700 hover:underline"
                    >
                        <ArrowLeft className="w-4 h-4" /> ৬৪ জেলার ডেইলি কার্ডে ফিরুন
                    </Link>

                    <div className="flex items-center gap-2">
                        {hasActivePro ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 text-xs font-extrabold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> PRO অটো-পোস্ট আনলকড
                            </span>
                        ) : requirePro ? (
                            <Link
                                href="/pricing"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black"
                            >
                                <Sparkles className="w-3.5 h-3.5" /> PRO প্যাকেজ নিন
                            </Link>
                        ) : null}
                    </div>
                </div>

                {flash?.success && (
                    <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* Hero Banner */}
                <div className="emerald-gradient rounded-[26px] p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold">
                            <CalendarClock className="w-3.5 h-3.5 text-amber-300" />
                            <span>Daily Card Auto Post Pro</span>
                        </div>
                        <h1 className="text-2xl font-black tracking-tight">ডেইলি কার্ড অটো পোস্ট প্রো</h1>
                        <p className="text-xs text-emerald-100 max-w-2xl leading-relaxed">
                            প্রতিদিন নির্ধারিত বাংলাদেশ সময়ে আপনার <strong>Telegram চ্যানেল</strong>, <strong>Facebook পেজ</strong> অথবা{' '}
                            <strong>কাস্টম Webhook (Zapier/Make/n8n)</strong>-এ ৬৪ জেলার নামাজ, আবহাওয়া, তারিখ ও ইতিহাসের আপডেট স্বয়ংক্রিয়ভাবে পোস্ট হবে।
                        </p>
                    </div>
                    {isLoggedIn && !isLocked && (
                        <button
                            type="button"
                            disabled={testing}
                            onClick={handleTestPost}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold shadow-sm shrink-0 disabled:opacity-60"
                        >
                            <Send className="w-4 h-4" />
                            <span>{testing ? 'পাঠানো হচ্ছে...' : '১-ক্লিক টেস্ট পোস্ট পাঠান'}</span>
                        </button>
                    )}
                </div>

                {/* Guest or PRO Gate Notice */}
                {!isLoggedIn ? (
                    <div className="bg-white rounded-[24px] p-6 border border-amber-200 shadow-card flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <Lock className="w-5 h-5 text-amber-600 shrink-0" />
                            <div>
                                <div className="text-sm font-black text-slate-900">অটো-পোস্ট সেটআপ করতে আগে লগইন করুন</div>
                                <div className="text-xs text-slate-500">লগইন করে আপনার Telegram Bot বা Facebook Page যুক্ত করলে প্রতিদিন স্বয়ংক্রিয় পোস্ট যাবে।</div>
                            </div>
                        </div>
                        <Link href="/login" className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold">
                            লগইন করুন
                        </Link>
                    </div>
                ) : isLocked ? (
                    <div className="bg-amber-50/80 rounded-[24px] p-5 border border-amber-200 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <Lock className="w-5 h-5 text-amber-700 shrink-0" />
                            <div>
                                <div className="text-sm font-black text-amber-950">এটি একটি PRO অটোমেশন ফিচার</div>
                                <div className="text-xs text-amber-800">অটো-পোস্ট চালু ও সেভ করতে সাশ্রয়ী যেকোনো একটি সাবস্ক্রিপশন প্ল্যান সক্রিয় করুন।</div>
                            </div>
                        </div>
                        <Link href="/pricing" className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold">
                            প্ল্যান দেখুন ও সক্রিয় করুন →
                        </Link>
                    </div>
                ) : null}

                {/* Main 2-Column Layout: Settings Form + Live Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                        onSubmit={handleSave}
                        className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 p-5 sm:p-6 shadow-card space-y-5"
                    >
                        <div className="flex items-center justify-between pb-3 border-b border-emerald-50">
                            <h2 className="text-sm font-black text-slate-900">শিডিউল ও চ্যানেল সেটিংস</h2>
                            <label className="inline-flex items-center gap-2 text-xs font-extrabold text-brand-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.daily_autopost_enabled}
                                    onChange={(e) => setData('daily_autopost_enabled', e.target.checked)}
                                    className="rounded text-brand-600 focus:ring-brand-500"
                                />
                                <span>অটো-পোস্ট চালু</span>
                            </label>
                        </div>

                        {/* Card Modules */}
                        <div className="space-y-2">
                            <label className="text-xs font-extrabold text-slate-700 block">কোন কোন কার্ড প্রতিদিন পোস্ট হবে?</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                                {CARD_MODULES.map((m) => {
                                    const active = data.daily_autopost_cards.includes(m.id);
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => toggleCard(m.id)}
                                            className={`p-3 rounded-2xl border text-left flex items-center gap-2 font-bold transition-all ${
                                                active
                                                    ? 'bg-emerald-50/70 border-emerald-300 text-brand-900'
                                                    : 'bg-slate-50 border-slate-200 text-slate-500'
                                            }`}
                                        >
                                            <CheckCircle2 className={`w-4 h-4 shrink-0 ${active ? 'text-brand-600' : 'text-slate-300'}`} />
                                            <span>{m.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Schedule & District */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            <div>
                                <label className="font-bold text-slate-600 block mb-1">প্রতিষ্ঠান / পেজের নাম</label>
                                <input
                                    type="text"
                                    value={data.org_name}
                                    onChange={(e) => setData('org_name', e.target.value)}
                                    placeholder="যেমন: আমার নিউজ ২৪"
                                    className="w-full rounded-xl border-emerald-200 text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="font-bold text-slate-600 block mb-1">পোস্টের সময় (বাংলাদেশ)</label>
                                <input
                                    type="time"
                                    value={data.daily_autopost_time}
                                    onChange={(e) => setData('daily_autopost_time', e.target.value)}
                                    className="w-full rounded-xl border-emerald-200 text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="font-bold text-slate-600 block mb-1">ডিফল্ট জেলা (৬৪ জেলা)</label>
                                <select
                                    value={data.daily_autopost_district}
                                    onChange={(e) => setData('daily_autopost_district', e.target.value)}
                                    className="w-full rounded-xl border-emerald-200 text-xs font-bold bg-white"
                                >
                                    {districts.map((d) => (
                                        <option key={d.slug} value={d.slug}>
                                            {d.name_bn}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Channel 1: Telegram */}
                        <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200/80 space-y-3 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="font-black text-sky-900 flex items-center gap-1.5">
                                    <MessageSquare className="w-4 h-4 text-sky-600" /> ১. Telegram চ্যানেল / গ্রুপ অটো-পোস্ট
                                </span>
                                {brand?.has_telegram_token && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-brand-700">
                                        Bot Token সেভ করা আছে
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <input
                                    type="password"
                                    value={data.telegram_bot_token}
                                    onChange={(e) => setData('telegram_bot_token', e.target.value)}
                                    placeholder={brand?.has_telegram_token ? 'নতুন Bot Token (বদলাতে চাইলে দিন)' : 'Telegram Bot Token (@BotFather)'}
                                    className="w-full rounded-xl border-sky-200 text-xs font-mono bg-white"
                                />
                                <input
                                    type="text"
                                    value={data.telegram_channel_id}
                                    onChange={(e) => setData('telegram_channel_id', e.target.value)}
                                    placeholder="Channel/Chat ID (যেমন: @mychannel বা -100...)"
                                    className="w-full rounded-xl border-sky-200 text-xs font-mono bg-white"
                                />
                            </div>
                        </div>

                        {/* Channel 2: Facebook Page */}
                        <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-3 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="font-black text-indigo-950 flex items-center gap-1.5">
                                    <Share2 className="w-4 h-4 text-indigo-600" /> ২. Facebook Page Graph API অটো-পোস্ট
                                </span>
                                {brand?.has_fb_token && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-brand-700">
                                        Page Token সেভ করা আছে
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <input
                                    type="text"
                                    value={data.fb_page_id}
                                    onChange={(e) => setData('fb_page_id', e.target.value)}
                                    placeholder="Facebook Page ID (সংখ্যা)"
                                    className="w-full rounded-xl border-indigo-200 text-xs font-mono bg-white"
                                />
                                <input
                                    type="password"
                                    value={data.fb_page_access_token}
                                    onChange={(e) => setData('fb_page_access_token', e.target.value)}
                                    placeholder={brand?.has_fb_token ? 'নতুন Page Token (বদলাতে চাইলে)' : 'Facebook Page Access Token'}
                                    className="w-full rounded-xl border-indigo-200 text-xs font-mono bg-white"
                                />
                            </div>
                            <input
                                type="text"
                                value={data.facebook_page}
                                onChange={(e) => setData('facebook_page', e.target.value)}
                                placeholder="আপনার ফেসবুক পেজ লিংক (ঐচ্ছিক: https://fb.com/yourpage)"
                                className="w-full rounded-xl border-indigo-200 text-xs bg-white"
                            />
                        </div>

                        {/* Channel 3: Custom Webhook */}
                        <div className="p-4 rounded-2xl bg-brand-50/40 border border-emerald-100 space-y-2 text-xs">
                            <label className="font-black text-slate-800 flex items-center gap-1.5">
                                <Globe className="w-4 h-4 text-brand-600" /> ৩. কাস্টম Webhook URL (Zapier / Make / n8n — ঐচ্ছিক)
                            </label>
                            <input
                                type="url"
                                value={data.autopost_webhook_url}
                                onChange={(e) => setData('autopost_webhook_url', e.target.value)}
                                placeholder="https://hook.eu1.make.com/..."
                                className="w-full rounded-xl border-emerald-200 text-xs font-mono bg-white"
                            />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <button
                                type="submit"
                                disabled={processing || isLocked}
                                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" />
                                <span>{processing ? 'সেভ হচ্ছে...' : 'অটো-পোস্ট শিডিউল সেভ করুন'}</span>
                            </button>
                            <Link href="/pricing" className="text-xs font-extrabold text-brand-700 hover:underline flex items-center gap-1">
                                <Sparkles className="w-3.5 h-3.5" /> সব প্যাকেজ দেখুন →
                            </Link>
                        </div>
                    </form>

                    {/* Right Column: Live Post Preview & Last Run Log */}
                    <div className="lg:col-span-5 space-y-4">
                        <div className="bg-white rounded-[24px] border border-emerald-100 p-5 shadow-card space-y-3">
                            <h3 className="text-sm font-black text-slate-900">লাইভ অটো-পোস্ট প্রিভিউ</h3>
                            <div className="p-4 rounded-2xl bg-brand-50/50 border border-emerald-100 text-xs text-slate-800 whitespace-pre-line leading-relaxed font-medium">
                                {samplePreview || 'আজকের ডেইলি কার্ড প্রিভিউ লোড হচ্ছে...'}
                            </div>
                        </div>

                        {brand?.last_run_at && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 p-5 shadow-card space-y-2 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="font-black text-slate-900 flex items-center gap-1.5">
                                        <Clock className="w-4 h-4 text-brand-600" /> সর্বশেষ অটো-পোস্ট স্ট্যাটাস
                                    </span>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                            brand.last_status === 'sent'
                                                ? 'bg-emerald-50 text-brand-700 border border-emerald-200'
                                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                                        }`}
                                    >
                                        {brand.last_status === 'sent' ? 'সফল' : 'ব্যর্থ / স্কিপ'}
                                    </span>
                                </div>
                                <div className="text-[11px] text-slate-500">সময়: {brand.last_run_at}</div>
                                {brand.last_message && (
                                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                                        {brand.last_message}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
