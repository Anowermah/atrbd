import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import {
    Bot,
    Send,
    MessageCircle,
    CheckCircle2,
    Sparkles,
    Download,
    Share2,
    ExternalLink,
    Palette,
    Link2,
    Unlink,
    AlertTriangle,
    Copy,
    Check,
    Smartphone,
} from 'lucide-react';

interface BotStudioProps {
    botConfig: {
        telegram_enabled: boolean;
        telegram_configured: boolean;
        telegram_username: string;
        telegram_require_pro: boolean;
        telegram_daily_limit_free: number;
        telegram_daily_limit_pro: number;
        whatsapp_enabled: boolean;
        whatsapp_configured: boolean;
        whatsapp_display_number: string;
        whatsapp_wa_me: string;
        whatsapp_require_pro: boolean;
        whatsapp_daily_limit_free: number;
        whatsapp_daily_limit_pro: number;
    };
    connection: {
        telegram_connected: boolean;
        telegram_username?: string | null;
        telegram_first_name?: string | null;
        whatsapp_phone: string;
        link_token?: string | null;
        default_style: 'breaking' | 'classic' | 'dark' | 'quote';
        brand_name: string;
        theme_color: string;
        auto_post_account_id?: number | null;
        cards_generated_count: number;
        is_blocked: boolean;
    } | null;
    fbPages: { id: number; account_name: string; avatar_url?: string }[];
    logs: {
        id: number;
        platform: string;
        input_type: string;
        headline: string;
        source_url?: string | null;
        style: string;
        card_url?: string | null;
        posted_to_facebook: boolean;
        status: string;
        created_at: string;
    }[];
}

const STYLES = [
    { id: 'breaking', label: '🔴 ব্রেকিং নিউজ', desc: 'ডার্ক ওভারলে + লাল/ব্র্যান্ড ব্রেকিং পিল' },
    { id: 'classic', label: '📰 ক্ল্যাসিক পত্রিকা', desc: 'সাদা পরিচ্ছন্ন নিউজপেপার লেআউট' },
    { id: 'dark', label: '🌙 ডার্ক গোল্ড', desc: 'সোনালি এডিটোরিয়াল প্রিমিয়াম স্টাইল' },
    { id: 'quote', label: '✨ উক্তি / কোট', desc: 'ছবি ছাড়া স্টাইলিশ বাংলা কোট কার্ড' },
] as const;

export default function BotStudio({ botConfig, connection, fbPages = [], logs = [] }: BotStudioProps) {
    const { auth, flash } = usePage().props as any;
    const isLoggedIn = Boolean(auth?.user);
    const [copied, setCopied] = useState(false);

    const prefForm = useForm({
        whatsapp_phone: connection?.whatsapp_phone || auth?.user?.phone || '',
        brand_name: connection?.brand_name || auth?.user?.name || 'ATRBD News',
        default_style: connection?.default_style || 'breaking',
        theme_color: connection?.theme_color || '#b91c1c',
        auto_post_account_id: connection?.auto_post_account_id ? String(connection.auto_post_account_id) : '',
    });

    const tgStartLink =
        botConfig.telegram_username && connection?.link_token
            ? `https://t.me/${botConfig.telegram_username}?start=${connection.link_token}`
            : botConfig.telegram_username
              ? `https://t.me/${botConfig.telegram_username}`
              : '';

    const copyCommand = async () => {
        if (!connection?.link_token) return;
        try {
            await navigator.clipboard.writeText(`/start ${connection.link_token}`);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore
        }
    };

    return (
        <MainLayout>
            <Head title="Telegram ও WhatsApp ফটোকার্ড বট — ATRBD" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
                {/* Hero Header */}
                <div className="rounded-[28px] emerald-gradient p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-2.5 max-w-2xl">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-extrabold">
                            <Bot className="w-3.5 h-3.5 text-amber-300" />
                            <span>২-সেকেন্ডে চ্যাট ফটোকার্ড বট (Telegram + WhatsApp)</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black leading-tight">
                            মোবাইলে Telegram বা WhatsApp-এ লিংক/ছবি পাঠান — ফটোকার্ড রেডি!
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                            কোনো এডিটর না খুলেই ঘটনাস্থল থেকে ছবি + শিরোনাম অথবা যেকোনো নিউজ লিংক আমাদের বটে সেন্ড করুন।
                            বট আপনার নিজস্ব লোগো-স্টাইলে HD ফটোকার্ড বানিয়ে দেবে এবং ১ ক্লিকেই Facebook পেজে পোস্ট করবে।
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <Link
                            href="/social-automation"
                            className="px-4 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                        >
                            <Share2 className="w-4 h-4" /> সোশ্যাল অটোমেশন
                        </Link>
                        <Link
                            href="/ai-voice"
                            className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <Sparkles className="w-4 h-4" /> বাংলা AI ভয়েস
                        </Link>
                    </div>
                </div>

                {flash?.success && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {connection?.is_blocked && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                        ⛔ অ্যাডমিন আপনার বট অ্যাক্সেস সাময়িকভাবে স্থগিত করেছেন। সহায়তার জন্য সাপোর্টে যোগাযোগ করুন।
                    </div>
                )}

                {/* 2 Platform Cards: Telegram + WhatsApp */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Telegram Bot Card */}
                    <div className="bg-white rounded-[24px] border border-sky-200/80 shadow-card p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                                    <Send className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-black text-slate-900">Telegram ফটোকার্ড বট</h2>
                                    <p className="text-[11px] text-slate-500">
                                        {botConfig.telegram_username ? `@${botConfig.telegram_username}` : '১০০% ফ্রি · গ্রুপ ও ইনবক্স সাপোর্ট'}
                                    </p>
                                </div>
                            </div>
                            <span
                                className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                                    botConfig.telegram_enabled && botConfig.telegram_configured
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-amber-100 text-amber-800'
                                }`}
                            >
                                {!botConfig.telegram_enabled
                                    ? 'বন্ধ আছে'
                                    : botConfig.telegram_configured
                                      ? 'সক্রিয়'
                                      : 'সেটআপ পেন্ডিং'}
                            </span>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-100 text-xs text-slate-700 space-y-1.5">
                            <div className="font-extrabold text-sky-900">কীভাবে ব্যবহার করবেন:</div>
                            <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                                <li>নিচের বাটনে ক্লিক করে আপনার ATRBD অ্যাকাউন্ট Telegram বটের সাথে লিংক করুন।</li>
                                <li>বটে যেকোনো <strong>নিউজ লিংক</strong>, <strong>ছবি + শিরোনাম</strong> অথবা <strong>বাংলা লেখা</strong> পাঠান।</li>
                                <li>২ সেকেন্ডে HD ফটোকার্ড পাবেন + নিচের বাটন থেকে স্টাইল বদলান বা ১ ক্লিকে FB পেজে পোস্ট করুন!</li>
                            </ol>
                            <div className="text-[10px] font-bold text-sky-800 pt-1">
                                দৈনিক লিমিট: ফ্রি {botConfig.telegram_daily_limit_free}টি · PRO {botConfig.telegram_daily_limit_pro}টি
                            </div>
                        </div>

                        {!isLoggedIn ? (
                            <Link
                                href="/login"
                                className="w-full py-2.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2"
                            >
                                <Link2 className="w-4 h-4" /> লগইন করে Telegram বট কানেক্ট করুন
                            </Link>
                        ) : connection?.telegram_connected ? (
                            <div className="space-y-2.5">
                                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2 font-bold text-emerald-900">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                        <span>
                                            সংযুক্ত: {connection.telegram_first_name || 'Telegram'}{' '}
                                            {connection.telegram_username ? `(@${connection.telegram_username})` : ''}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => router.post('/bots/telegram/disconnect', {}, { preserveScroll: true })}
                                        className="text-[11px] font-bold text-rose-600 hover:underline inline-flex items-center gap-1"
                                    >
                                        <Unlink className="w-3 h-3" /> বিচ্ছিন্ন
                                    </button>
                                </div>
                                {botConfig.telegram_username && (
                                    <a
                                        href={`https://t.me/${botConfig.telegram_username}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="w-full py-2.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                                    >
                                        <Send className="w-3.5 h-3.5" /> Telegram-এ @{botConfig.telegram_username} খুলুন
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                <button
                                    type="button"
                                    onClick={() => router.post('/bots/telegram/link', {}, { preserveScroll: true })}
                                    className="w-full py-2.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                                >
                                    <Link2 className="w-4 h-4" /> Telegram কানেক্ট লিংক তৈরি করুন
                                </button>
                                {connection?.link_token && (
                                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                                        <div className="font-extrabold text-amber-900">
                                            ১ ক্লিকে বট ওপেন করে Start চাপুন:
                                        </div>
                                        {tgStartLink && (
                                            <a
                                                href={tgStartLink}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="w-full py-2 rounded-xl bg-sky-600 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                                            >
                                                <Send className="w-3.5 h-3.5" /> Telegram বটে কানেক্ট করুন →
                                            </a>
                                        )}
                                        <div className="flex items-center gap-2">
                                            <code className="flex-1 bg-white px-2.5 py-1.5 rounded-lg border border-amber-200 font-mono text-[11px] truncate">
                                                /start {connection.link_token}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={copyCommand}
                                                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-[11px] font-bold inline-flex items-center gap-1"
                                            >
                                                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                                <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* WhatsApp Bot Card */}
                    <div className="bg-white rounded-[24px] border border-emerald-200/90 shadow-card p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                    <MessageCircle className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-black text-slate-900">WhatsApp ফটোকার্ড বট</h2>
                                    <p className="text-[11px] text-slate-500">
                                        {botConfig.whatsapp_display_number || 'Official Meta WhatsApp Cloud API'}
                                    </p>
                                </div>
                            </div>
                            <span
                                className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                                    botConfig.whatsapp_enabled && botConfig.whatsapp_configured
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-amber-100 text-amber-800'
                                }`}
                            >
                                {!botConfig.whatsapp_enabled
                                    ? 'বন্ধ আছে'
                                    : botConfig.whatsapp_configured
                                      ? 'সক্রিয়'
                                      : 'সেটআপ পেন্ডিং'}
                            </span>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-slate-700 space-y-1.5">
                            <div className="font-extrabold text-emerald-900">কীভাবে ব্যবহার করবেন:</div>
                            <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                                <li>নিচের সেটিংস ফর্মে আপনার <strong>WhatsApp মোবাইল নম্বর</strong> (যেমন: 017XXXXXXXX) সেভ করুন।</li>
                                <li>ATRBD WhatsApp নম্বরে যেকোনো <strong>নিউজ লিংক</strong> বা <strong>ছবি + শিরোনাম</strong> মেসেজ করুন।</li>
                                <li>সরাসরি WhatsApp চ্যাটেই HD ফটোকার্ড এবং <strong>স্টাইল বদলানো / FB পোস্ট</strong> বাটন পেয়ে যাবেন!</li>
                            </ol>
                            <div className="text-[10px] font-bold text-emerald-800 pt-1">
                                দৈনিক লিমিট: ফ্রি {botConfig.whatsapp_daily_limit_free}টি · PRO {botConfig.whatsapp_daily_limit_pro}টি
                            </div>
                        </div>

                        {botConfig.whatsapp_wa_me ? (
                            <a
                                href={botConfig.whatsapp_wa_me}
                                target="_blank"
                                rel="noreferrer"
                                className="w-full py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm"
                            >
                                <MessageCircle className="w-4 h-4" /> WhatsApp-এ ফটোকার্ড বট চালু করুন
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                        ) : (
                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold">
                                সুপার অ্যাডমিন `/admin/bots` থেকে WhatsApp ডিসপ্লে নম্বর ও Cloud API সেট করলেই এখানে ১-ক্লিক চ্যাট বাটন চালু হবে।
                            </div>
                        )}
                    </div>
                </div>

                {/* User Bot Branding, Style & Auto-Post Preferences */}
                {isLoggedIn && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            prefForm.post('/bots/preferences', { preserveScroll: true });
                        }}
                        className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Palette className="w-4 h-4 text-brand-600" /> আমার বট ব্র্যান্ডিং ও ডিফল্ট ফটোকার্ড সেটিংস
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Telegram ও WhatsApp বট থেকে তৈরি প্রতিটি কার্ডে এই ব্র্যান্ড নাম, কালার ও স্টাইল ব্যবহৃত হবে
                                </p>
                            </div>
                            <span className="text-xs font-extrabold text-brand-700 bg-brand-50 px-3 py-1 rounded-full border border-emerald-200">
                                মোট তৈরি কার্ড: {connection?.cards_generated_count || 0}টি
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">পোর্টাল / ব্র্যান্ড নাম *</label>
                                <input
                                    type="text"
                                    required
                                    value={prefForm.data.brand_name}
                                    onChange={(e) => prefForm.setData('brand_name', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1 flex items-center gap-1">
                                    <Smartphone className="w-3.5 h-3.5 text-brand-600" /> আপনার WhatsApp নম্বর
                                </label>
                                <input
                                    type="text"
                                    placeholder="017XXXXXXXX"
                                    value={prefForm.data.whatsapp_phone}
                                    onChange={(e) => prefForm.setData('whatsapp_phone', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">থিম কালার</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={prefForm.data.theme_color}
                                        onChange={(e) => prefForm.setData('theme_color', e.target.value)}
                                        className="w-10 h-9 rounded-lg border border-slate-200 cursor-pointer"
                                    />
                                    <input
                                        type="text"
                                        value={prefForm.data.theme_color}
                                        onChange={(e) => prefForm.setData('theme_color', e.target.value)}
                                        className="flex-1 rounded-xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">১-ক্লিক Facebook পেজ</label>
                                <select
                                    value={prefForm.data.auto_post_account_id}
                                    onChange={(e) => prefForm.setData('auto_post_account_id', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    <option value="">-- কোনো পেজ সিলেক্ট করা নেই --</option>
                                    {fbPages.map((p) => (
                                        <option key={p.id} value={String(p.id)}>
                                            {p.account_name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-2">ডিফল্ট ফটোকার্ড স্টাইল</label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                {STYLES.map((st) => (
                                    <button
                                        key={st.id}
                                        type="button"
                                        onClick={() => prefForm.setData('default_style', st.id)}
                                        className={`p-3 rounded-2xl border text-left transition-all ${
                                            prefForm.data.default_style === st.id
                                                ? 'bg-brand-50 border-brand-500 ring-2 ring-brand-500/20'
                                                : 'bg-slate-50/70 border-slate-200 hover:border-brand-300'
                                        }`}
                                    >
                                        <div className="text-xs font-black text-slate-900">{st.label}</div>
                                        <div className="text-[10px] text-slate-500 mt-0.5">{st.desc}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={prefForm.processing}
                                className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                            >
                                {prefForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'বট সেটিংস সংরক্ষণ করুন'}
                            </button>
                        </div>
                    </form>
                )}

                {/* Recent Bot Generated Photocards */}
                {isLoggedIn && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                        <h3 className="text-base font-black text-slate-900">বট দিয়ে তৈরি সাম্প্রতিক ফটোকার্ড ({logs.length})</h3>
                        {logs.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-8">
                                এখনো Telegram বা WhatsApp বট দিয়ে কোনো ফটোকার্ড তৈরি করা হয়নি।
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {logs.map((l) => (
                                    <div key={l.id} className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/50 flex flex-col">
                                        {l.card_url && (
                                            <img src={l.card_url} alt={l.headline} className="w-full aspect-square object-cover bg-slate-900" />
                                        )}
                                        <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                                            <div>
                                                <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                                                    <span className={`px-2 py-0.5 rounded-full ${l.platform === 'telegram' ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                        {l.platform === 'telegram' ? 'Telegram' : 'WhatsApp'} · {l.style}
                                                    </span>
                                                    <span className="text-slate-400">{l.created_at}</span>
                                                </div>
                                                <p className="text-xs font-extrabold text-slate-900 mt-1.5 line-clamp-2">{l.headline}</p>
                                            </div>
                                            <div className="flex items-center gap-2 pt-1">
                                                {l.card_url && (
                                                    <a
                                                        href={l.card_url}
                                                        download
                                                        className="flex-1 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 text-[11px] font-bold text-slate-700 inline-flex items-center justify-center gap-1"
                                                    >
                                                        <Download className="w-3.5 h-3.5" /> ডাউনলোড
                                                    </a>
                                                )}
                                                {l.posted_to_facebook ? (
                                                    <span className="flex-1 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-[11px] font-extrabold text-center">
                                                        ✓ FB-এ পোস্ট হয়েছে
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => router.post(`/bots/logs/${l.id}/post-fb`, {}, { preserveScroll: true })}
                                                        className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1"
                                                    >
                                                        <Share2 className="w-3 h-3" /> FB পোস্ট
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
