import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Bot,
    Send,
    MessageCircle,
    CheckCircle2,
    AlertTriangle,
    Copy,
    Check,
    ShieldBan,
    ShieldCheck,
    Trash2,
    Webhook,
    Users,
    History,
    ExternalLink,
} from 'lucide-react';

interface BotsControlProps {
    isSuperAdmin: boolean;
    platformFilter: string;
    settings: {
        telegram_bot_enabled: boolean;
        telegram_bot_configured: boolean;
        telegram_bot_username: string;
        telegram_webhook_url: string;
        telegram_bot_require_pro: boolean;
        telegram_bot_allow_guests: boolean;
        telegram_bot_daily_limit_free: number;
        telegram_bot_daily_limit_pro: number;
        telegram_bot_welcome_message: string;
        telegram_autopost_enabled: boolean;

        whatsapp_bot_enabled: boolean;
        whatsapp_bot_configured: boolean;
        whatsapp_bot_provider: 'meta_cloud' | 'custom_gateway';
        whatsapp_phone_number_id: string;
        whatsapp_business_account_id: string;
        whatsapp_display_number: string;
        has_whatsapp_access_token: boolean;
        whatsapp_verify_token: string;
        whatsapp_webhook_url: string;
        whatsapp_custom_api_url: string;
        has_whatsapp_custom_api_token: boolean;
        whatsapp_bot_require_pro: boolean;
        whatsapp_bot_allow_guests: boolean;
        whatsapp_bot_daily_limit_free: number;
        whatsapp_bot_daily_limit_pro: number;
        whatsapp_bot_welcome_message: string;
    };
    stats: {
        totalCards: number;
        todayCards: number;
        telegramCards: number;
        whatsappCards: number;
        connectedUsers: number;
        fbPosted: number;
    };
    connections: any[];
    logs: any[];
}

export default function BotsControl({ settings, stats, connections = [], logs = [] }: BotsControlProps) {
    const [tab, setTab] = useState<'telegram' | 'whatsapp' | 'logs'>('telegram');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
    const [busyTest, setBusyTest] = useState(false);
    const [waTestPhone, setWaTestPhone] = useState('');

    const tgForm = useForm({
        telegram_bot_enabled: settings.telegram_bot_enabled,
        telegram_autopost_enabled: settings.telegram_autopost_enabled,
        telegram_bot_token: '',
        telegram_bot_username: settings.telegram_bot_username || '',
        telegram_bot_require_pro: settings.telegram_bot_require_pro,
        telegram_bot_allow_guests: settings.telegram_bot_allow_guests,
        telegram_bot_daily_limit_free: settings.telegram_bot_daily_limit_free,
        telegram_bot_daily_limit_pro: settings.telegram_bot_daily_limit_pro,
        telegram_bot_welcome_message: settings.telegram_bot_welcome_message || '',
    });

    const waForm = useForm({
        whatsapp_bot_enabled: settings.whatsapp_bot_enabled,
        whatsapp_bot_provider: settings.whatsapp_bot_provider || 'meta_cloud',
        whatsapp_phone_number_id: settings.whatsapp_phone_number_id || '',
        whatsapp_business_account_id: settings.whatsapp_business_account_id || '',
        whatsapp_display_number: settings.whatsapp_display_number || '',
        whatsapp_access_token: '',
        whatsapp_custom_api_url: settings.whatsapp_custom_api_url || '',
        whatsapp_custom_api_token: '',
        whatsapp_bot_require_pro: settings.whatsapp_bot_require_pro,
        whatsapp_bot_allow_guests: settings.whatsapp_bot_allow_guests,
        whatsapp_bot_daily_limit_free: settings.whatsapp_bot_daily_limit_free,
        whatsapp_bot_daily_limit_pro: settings.whatsapp_bot_daily_limit_pro,
        whatsapp_bot_welcome_message: settings.whatsapp_bot_welcome_message || '',
    });

    const csrf = () => (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || '';

    const copyVal = async (key: string, val: string) => {
        try {
            await navigator.clipboard.writeText(val);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 2000);
        } catch {
            // ignore
        }
    };

    const runPostJson = async (url: string, body: Record<string, any> = {}) => {
        setBusyTest(true);
        setTestResult(null);
        try {
            const resp = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf(), Accept: 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await resp.json();
            setTestResult({ ok: Boolean(data.ok), message: data.message || JSON.stringify(data) });
        } catch {
            setTestResult({ ok: false, message: 'সার্ভার সংযোগে ত্রুটি হয়েছে।' });
        } finally {
            setBusyTest(false);
        }
    };

    return (
        <AdminLayout
            title="Telegram ও WhatsApp ফটোকার্ড বট কন্ট্রোল"
            subtitle="২-মুখী Telegram ও WhatsApp বট টোকেন, ওয়েবহুক, ফ্রি/PRO লিমিট, ইউজার ব্লক এবং কার্ড লগ নিয়ন্ত্রণ করুন"
            actions={
                <a
                    href="/bots"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                    <span>ইউজার বট পেজ দেখুন</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                </a>
            }
        >
            <Head title="Telegram ও WhatsApp বট কন্ট্রোল — সুপার অ্যাডমিন" />

            <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                    {[
                        { label: 'মোট বট কার্ড', val: stats.totalCards, tone: 'text-brand-700 bg-emerald-50 border-emerald-100' },
                        { label: 'আজ তৈরি', val: stats.todayCards, tone: 'text-sky-700 bg-sky-50 border-sky-100' },
                        { label: 'Telegram কার্ড', val: stats.telegramCards, tone: 'text-blue-700 bg-blue-50 border-blue-100' },
                        { label: 'WhatsApp কার্ড', val: stats.whatsappCards, tone: 'text-teal-700 bg-teal-50 border-teal-100' },
                        { label: 'সংযুক্ত ইউজার', val: stats.connectedUsers, tone: 'text-purple-700 bg-purple-50 border-purple-100' },
                        { label: 'বট → FB পোস্ট', val: stats.fbPosted, tone: 'text-amber-700 bg-amber-50 border-amber-100' },
                    ].map((k) => (
                        <div key={k.label} className={`p-4 rounded-2xl border ${k.tone}`}>
                            <div className="text-[11px] font-bold opacity-80">{k.label}</div>
                            <div className="text-2xl font-black mt-0.5">{k.val}</div>
                        </div>
                    ))}
                </div>

                {/* Pill Tabs */}
                <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-emerald-100 shadow-2xs">
                    {[
                        { id: 'telegram', label: 'Telegram বট সেটআপ', icon: Send },
                        { id: 'whatsapp', label: 'WhatsApp বট সেটআপ', icon: MessageCircle },
                        { id: 'logs', label: `ইউজার ও কার্ড লগ (${logs.length})`, icon: History },
                    ].map((t) => {
                        const Icon = t.icon;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                    setTab(t.id as any);
                                    setTestResult(null);
                                }}
                                className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                                    tab === t.id ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{t.label}</span>
                            </button>
                        );
                    })}
                </div>

                {testResult && (
                    <div
                        className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                            testResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
                        }`}
                    >
                        {testResult.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-rose-600" />}
                        <span className="break-all">{testResult.message}</span>
                    </div>
                )}

                {/* TAB 1: TELEGRAM BOT CONTROL */}
                {tab === 'telegram' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                tgForm.post('/admin/bots/telegram', {
                                    preserveScroll: true,
                                    onSuccess: () => tgForm.setData('telegram_bot_token', ''),
                                });
                            }}
                            className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Send className="w-4 h-4 text-sky-600" /> Telegram বট কনফিগারেশন (@BotFather)
                                </h2>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${settings.telegram_bot_configured ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                                    {settings.telegram_bot_configured ? 'টোকেন সেভ আছে' : 'টোকেন প্রয়োজন'}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-sky-50/70 border border-sky-200 font-bold cursor-pointer">
                                    <span>Telegram ফটোকার্ড বট চালু</span>
                                    <input type="checkbox" checked={tgForm.data.telegram_bot_enabled} onChange={(e) => tgForm.setData('telegram_bot_enabled', e.target.checked)} className="rounded text-sky-600" />
                                </label>
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 font-bold cursor-pointer">
                                    <span>Telegram চ্যানেল অটো-পোস্ট চালু</span>
                                    <input type="checkbox" checked={tgForm.data.telegram_autopost_enabled} onChange={(e) => tgForm.setData('telegram_autopost_enabled', e.target.checked)} className="rounded text-brand-600" />
                                </label>
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/70 border border-amber-200 font-bold cursor-pointer">
                                    <span>শুধুমাত্র PRO ইউজারদের জন্য</span>
                                    <input type="checkbox" checked={tgForm.data.telegram_bot_require_pro} onChange={(e) => tgForm.setData('telegram_bot_require_pro', e.target.checked)} className="rounded text-amber-600" />
                                </label>
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200 font-bold cursor-pointer">
                                    <span>লিংক ছাড়া গেস্ট ইউজার অনুমোদন</span>
                                    <input type="checkbox" checked={tgForm.data.telegram_bot_allow_guests} onChange={(e) => tgForm.setData('telegram_bot_allow_guests', e.target.checked)} className="rounded text-brand-600" />
                                </label>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">
                                        Telegram Bot Token {settings.telegram_bot_configured ? '(সেভ আছে — বদলাতে নতুন দিন)' : '*'}
                                    </label>
                                    <input
                                        type="password"
                                        value={tgForm.data.telegram_bot_token}
                                        onChange={(e) => tgForm.setData('telegram_bot_token', e.target.value)}
                                        placeholder="123456789:AAFxxxxxxxxxxxxxxx"
                                        className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">Bot Username (@ ছাড়া)</label>
                                    <input
                                        type="text"
                                        value={tgForm.data.telegram_bot_username}
                                        onChange={(e) => tgForm.setData('telegram_bot_username', e.target.value)}
                                        placeholder="AtrbdCardBot"
                                        className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ফ্রি ইউজার দৈনিক কার্ড লিমিট</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={tgForm.data.telegram_bot_daily_limit_free}
                                        onChange={(e) => tgForm.setData('telegram_bot_daily_limit_free', Number(e.target.value))}
                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">PRO ইউজার দৈনিক কার্ড লিমিট</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={tgForm.data.telegram_bot_daily_limit_pro}
                                        onChange={(e) => tgForm.setData('telegram_bot_daily_limit_pro', Number(e.target.value))}
                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">বট ওয়েলকাম মেসেজ (/start)</label>
                                <textarea
                                    rows={3}
                                    value={tgForm.data.telegram_bot_welcome_message}
                                    onChange={(e) => tgForm.setData('telegram_bot_welcome_message', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs"
                                />
                            </div>

                            <button type="submit" disabled={tgForm.processing} className="px-6 py-2.5 rounded-full emerald-gradient text-white font-extrabold shadow-sm disabled:opacity-50">
                                {tgForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'Telegram সেটিংস সেভ করুন'}
                            </button>
                        </form>

                        {/* Webhook & Live Test Panel */}
                        <div className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Webhook className="w-4 h-4 text-brand-600" /> ১-ক্লিক Webhook ও লাইভ টেস্ট
                            </h3>
                            <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-600">ATRBD Telegram Webhook URL:</span>
                                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2">
                                    <code className="flex-1 truncate font-mono text-[10px]">{settings.telegram_webhook_url}</code>
                                    <button type="button" onClick={() => copyVal('tg_wh', settings.telegram_webhook_url)} className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold">
                                        {copiedKey === 'tg_wh' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <button
                                    type="button"
                                    disabled={busyTest}
                                    onClick={() => runPostJson('/admin/bots/telegram/test')}
                                    className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold disabled:opacity-50"
                                >
                                    ১. বট কানেকশন টেস্ট করুন (getMe)
                                </button>
                                <button
                                    type="button"
                                    disabled={busyTest}
                                    onClick={() => runPostJson('/admin/bots/telegram/webhook')}
                                    className="w-full py-2.5 rounded-xl emerald-gradient text-white font-extrabold disabled:opacity-50"
                                >
                                    ২. ১ ক্লিকে Webhook রেজিস্টার করুন (setWebhook)
                                </button>
                                <button
                                    type="button"
                                    disabled={busyTest}
                                    onClick={() => runPostJson('/admin/bots/telegram/webhook-info')}
                                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold disabled:opacity-50"
                                >
                                    ৩. Webhook স্ট্যাটাস চেক করুন
                                </button>
                            </div>

                            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100 text-[11px] text-slate-700 space-y-1">
                                <div className="font-extrabold text-sky-900">দ্রুত সেটআপ (২ মিনিট):</div>
                                <ol className="list-decimal list-inside space-y-1">
                                    <li>Telegram-এ <strong>@BotFather</strong> ওপেন করে <code>/newbot</code> দিয়ে টোকেন নিন।</li>
                                    <li>বামের বক্সে টোকেন বসিয়ে <strong>সেভ করুন</strong> চাপুন।</li>
                                    <li>উপরের <strong>Webhook রেজিস্টার করুন</strong> বাটনে চাপলেই বট লাইভ!</li>
                                </ol>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: WHATSAPP BOT CONTROL */}
                {tab === 'whatsapp' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                waForm.post('/admin/bots/whatsapp', {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        waForm.setData('whatsapp_access_token', '');
                                        waForm.setData('whatsapp_custom_api_token', '');
                                    },
                                });
                            }}
                            className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <MessageCircle className="w-4 h-4 text-emerald-600" /> WhatsApp ফটোকার্ড বট কনফিগারেশন
                                </h2>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${settings.whatsapp_bot_configured ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                                    {settings.whatsapp_bot_configured ? 'কনফিগার করা আছে' : 'সেটআপ প্রয়োজন'}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 font-bold cursor-pointer">
                                    <span>WhatsApp বট চালু</span>
                                    <input type="checkbox" checked={waForm.data.whatsapp_bot_enabled} onChange={(e) => waForm.setData('whatsapp_bot_enabled', e.target.checked)} className="rounded text-brand-600" />
                                </label>
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/70 border border-amber-200 font-bold cursor-pointer">
                                    <span>শুধু PRO ইউজার</span>
                                    <input type="checkbox" checked={waForm.data.whatsapp_bot_require_pro} onChange={(e) => waForm.setData('whatsapp_bot_require_pro', e.target.checked)} className="rounded text-amber-600" />
                                </label>
                                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200 font-bold cursor-pointer">
                                    <span>গেস্ট অনুমোদন</span>
                                    <input type="checkbox" checked={waForm.data.whatsapp_bot_allow_guests} onChange={(e) => waForm.setData('whatsapp_bot_allow_guests', e.target.checked)} className="rounded text-brand-600" />
                                </label>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">WhatsApp API প্রোভাইডার</label>
                                <select
                                    value={waForm.data.whatsapp_bot_provider}
                                    onChange={(e) => waForm.setData('whatsapp_bot_provider', e.target.value as any)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    <option value="meta_cloud">Official Meta WhatsApp Business Cloud API (রেকমেন্ডেড ও নিরাপদ)</option>
                                    <option value="custom_gateway">Custom Gateway (UltraMsg / Evolution API / Group Webhook)</option>
                                </select>
                            </div>

                            {waForm.data.whatsapp_bot_provider === 'meta_cloud' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">Phone Number ID *</label>
                                        <input type="text" value={waForm.data.whatsapp_phone_number_id} onChange={(e) => waForm.setData('whatsapp_phone_number_id', e.target.value)} placeholder="109876543210987" className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">Business Account ID (WABA)</label>
                                        <input type="text" value={waForm.data.whatsapp_business_account_id} onChange={(e) => waForm.setData('whatsapp_business_account_id', e.target.value)} placeholder="101234567890123" className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">বট ডিসপ্লে WhatsApp নম্বর (wa.me বাটনের জন্য)</label>
                                        <input type="text" value={waForm.data.whatsapp_display_number} onChange={(e) => waForm.setData('whatsapp_display_number', e.target.value)} placeholder="+8801777028791" className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">
                                            Permanent Access Token {settings.has_whatsapp_access_token ? '(সেভ আছে)' : '*'}
                                        </label>
                                        <input type="password" value={waForm.data.whatsapp_access_token} onChange={(e) => waForm.setData('whatsapp_access_token', e.target.value)} placeholder="EAAG..." className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">Custom Gateway API URL *</label>
                                        <input type="url" value={waForm.data.whatsapp_custom_api_url} onChange={(e) => waForm.setData('whatsapp_custom_api_url', e.target.value)} placeholder="https://api.ultramsg.com/..." className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">
                                            Gateway API Token {settings.has_whatsapp_custom_api_token ? '(সেভ আছে)' : ''}
                                        </label>
                                        <input type="password" value={waForm.data.whatsapp_custom_api_token} onChange={(e) => waForm.setData('whatsapp_custom_api_token', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ফ্রি দৈনিক লিমিট</label>
                                    <input type="number" min={0} value={waForm.data.whatsapp_bot_daily_limit_free} onChange={(e) => waForm.setData('whatsapp_bot_daily_limit_free', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">PRO দৈনিক লিমিট</label>
                                    <input type="number" min={0} value={waForm.data.whatsapp_bot_daily_limit_pro} onChange={(e) => waForm.setData('whatsapp_bot_daily_limit_pro', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                                </div>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">ওয়েলকাম মেসেজ</label>
                                <textarea rows={3} value={waForm.data.whatsapp_bot_welcome_message} onChange={(e) => waForm.setData('whatsapp_bot_welcome_message', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>

                            <button type="submit" disabled={waForm.processing} className="px-6 py-2.5 rounded-full emerald-gradient text-white font-extrabold shadow-sm disabled:opacity-50">
                                {waForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'WhatsApp সেটিংস সেভ করুন'}
                            </button>
                        </form>

                        {/* Meta Webhook Info + Test Send */}
                        <div className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Webhook className="w-4 h-4 text-brand-600" /> Meta Webhook তথ্য ও টেস্ট মেসেজ
                            </h3>
                            <div className="space-y-2.5">
                                <div>
                                    <span className="text-[11px] font-bold text-slate-600">Callback URL (Meta App → WhatsApp → Configuration):</span>
                                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2 mt-1">
                                        <code className="flex-1 truncate font-mono text-[10px]">{settings.whatsapp_webhook_url}</code>
                                        <button type="button" onClick={() => copyVal('wa_wh', settings.whatsapp_webhook_url)} className="px-2 py-1 rounded-lg bg-white border border-slate-200">
                                            {copiedKey === 'wa_wh' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <span className="text-[11px] font-bold text-slate-600">Verify Token:</span>
                                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2 mt-1">
                                        <code className="flex-1 truncate font-mono text-[10px]">{settings.whatsapp_verify_token}</code>
                                        <button type="button" onClick={() => copyVal('wa_vt', settings.whatsapp_verify_token)} className="px-2 py-1 rounded-lg bg-white border border-slate-200">
                                            {copiedKey === 'wa_vt' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 space-y-2">
                                <label className="block font-extrabold text-slate-700">লাইভ টেস্ট WhatsApp মেসেজ পাঠান</label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={waTestPhone}
                                        onChange={(e) => setWaTestPhone(e.target.value)}
                                        placeholder="017XXXXXXXX"
                                        className="flex-1 rounded-xl border-slate-200 text-xs font-mono"
                                    />
                                    <button
                                        type="button"
                                        disabled={busyTest || !waTestPhone.trim()}
                                        onClick={() => runPostJson('/admin/bots/whatsapp/test', { phone: waTestPhone.trim() })}
                                        className="px-4 py-2 rounded-xl emerald-gradient text-white font-extrabold disabled:opacity-50"
                                    >
                                        টেস্ট পাঠান
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 3: CONNECTED USERS & GENERATED CARD LOGS */}
                {tab === 'logs' && (
                    <div className="space-y-6">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Users className="w-4 h-4 text-brand-600" /> সংযুক্ত বট ইউজার ({connections.length})
                            </h3>
                            {connections.length === 0 ? (
                                <p className="text-xs text-slate-400 py-4 text-center">কোনো ইউজার এখনো বট কানেক্ট করেননি।</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left">
                                        <thead>
                                            <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-500">
                                                <th className="py-2 pr-3">ইউজার</th>
                                                <th className="py-2 pr-3">Telegram</th>
                                                <th className="py-2 pr-3">WhatsApp</th>
                                                <th className="py-2 pr-3">ব্র্যান্ড / স্টাইল</th>
                                                <th className="py-2 pr-3">কার্ড</th>
                                                <th className="py-2 text-right">কন্ট্রোল</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {connections.map((c) => (
                                                <tr key={c.id}>
                                                    <td className="py-2.5 pr-3">
                                                        <div className="font-bold text-slate-900">{c.user_name}</div>
                                                        <div className="text-[10px] text-slate-400">{c.user_email}</div>
                                                    </td>
                                                    <td className="py-2.5 pr-3 font-mono text-[11px]">
                                                        {c.telegram_chat_id ? `@${c.telegram_username || c.telegram_chat_id}` : '—'}
                                                    </td>
                                                    <td className="py-2.5 pr-3 font-mono text-[11px]">{c.whatsapp_phone || '—'}</td>
                                                    <td className="py-2.5 pr-3">
                                                        {c.brand_name || '—'} <span className="text-slate-400">({c.default_style})</span>
                                                    </td>
                                                    <td className="py-2.5 pr-3 font-black">{c.cards_generated_count}</td>
                                                    <td className="py-2.5 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => router.post(`/admin/bots/connections/${c.id}/block`, {}, { preserveScroll: true })}
                                                            className={`px-3 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                                                                c.is_blocked ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                                                            }`}
                                                        >
                                                            {c.is_blocked ? <ShieldCheck className="w-3 h-3" /> : <ShieldBan className="w-3 h-3" />}
                                                            <span>{c.is_blocked ? 'আনব্লক' : 'ব্লক'}</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Bot className="w-4 h-4 text-brand-600" /> সাম্প্রতিক বট ফটোকার্ড লগ ({logs.length})
                            </h3>
                            {logs.length === 0 ? (
                                <p className="text-xs text-slate-400 py-4 text-center">কোনো বট ফটোকার্ড লগ এখনো নেই।</p>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {logs.map((l) => (
                                        <div key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                {l.card_url && (
                                                    <img src={l.card_url} alt="" className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0" />
                                                )}
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${l.platform === 'telegram' ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                            {l.platform}
                                                        </span>
                                                        <span className="font-extrabold text-slate-900 truncate max-w-md">{l.headline || '(No headline)'}</span>
                                                        {l.posted_to_facebook && (
                                                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-black">FB Posted</span>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                                        {l.user_name} ({l.sender_name}) · {l.input_type} · {l.style} · {l.created_at}
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => router.delete(`/admin/bots/logs/${l.id}`, { preserveScroll: true })}
                                                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
