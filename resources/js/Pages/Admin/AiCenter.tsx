import React, { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Sparkles,
    Sliders,
    BookOpen,
    History,
    CheckCircle2,
    XCircle,
    FlaskConical,
    Save,
    Trash2,
    Search,
    Bot,
    Cpu,
    ExternalLink,
    Activity,
} from 'lucide-react';

interface AiLogItem {
    id: number;
    mode: string;
    prompt: string;
    reply_preview?: string;
    engine: string;
    model?: string;
    matched_count: number;
    ip_address?: string;
    user?: { name: string; email: string } | null;
    created_at?: string;
}

interface AiCenterProps {
    isSuperAdmin: boolean;
    stats: {
        totalRequests: number;
        todayRequests: number;
        geminiRequests: number;
        localRequests: number;
        captionRequests: number;
        headlineRequests: number;
    };
    logs: AiLogItem[];
    aiConfig: {
        ai_assistant_enabled: boolean;
        ai_chat_widget_enabled: boolean;
        ai_studio_page_enabled: boolean;
        ai_caption_generator_enabled: boolean;
        ai_news_headline_enabled: boolean;
        enable_ai_bg_removal: boolean;
        ai_auto_center_enabled: boolean;
        has_gemini_key: boolean;
        masked_gemini_key: string;
        gemini_model: string;
        ai_temperature: number;
        ai_max_tokens: number;
        ai_daily_limit_free: number;
        ai_daily_limit_pro: number;
        ai_bot_name: string;
        ai_bot_name_bn: string;
        ai_welcome_message_bn: string;
        ai_welcome_message_en: string;
        ai_suggestions: string;
        ai_system_prompt: string;
        ai_knowledge_base: string;
        ai_last_test_status: string;
        ai_last_test_message: string;
        ai_last_test_at: string;
    };
}

export default function AiCenter({ isSuperAdmin, stats, logs = [], aiConfig }: AiCenterProps) {
    const [activeTab, setActiveTab] = useState<'controls' | 'knowledge' | 'logs'>('controls');
    const [logSearch, setLogSearch] = useState('');
    const [testingApi, setTestingApi] = useState(false);

    const form = useForm({
        ai_assistant_enabled: aiConfig.ai_assistant_enabled,
        ai_chat_widget_enabled: aiConfig.ai_chat_widget_enabled,
        ai_studio_page_enabled: aiConfig.ai_studio_page_enabled,
        ai_caption_generator_enabled: aiConfig.ai_caption_generator_enabled,
        ai_news_headline_enabled: aiConfig.ai_news_headline_enabled,
        enable_ai_bg_removal: aiConfig.enable_ai_bg_removal,
        ai_auto_center_enabled: aiConfig.ai_auto_center_enabled,
        gemini_api_key: '',
        clear_gemini_key: false,
        gemini_model: aiConfig.gemini_model || 'gemini-2.5-flash',
        ai_temperature: aiConfig.ai_temperature ?? 0.7,
        ai_max_tokens: aiConfig.ai_max_tokens ?? 512,
        ai_daily_limit_free: aiConfig.ai_daily_limit_free ?? 30,
        ai_daily_limit_pro: aiConfig.ai_daily_limit_pro ?? 200,
        ai_bot_name: aiConfig.ai_bot_name || 'ATRBD AI',
        ai_bot_name_bn: aiConfig.ai_bot_name_bn || 'এটিআর বিডি এআই',
        ai_welcome_message_bn: aiConfig.ai_welcome_message_bn || '',
        ai_welcome_message_en: aiConfig.ai_welcome_message_en || '',
        ai_suggestions: aiConfig.ai_suggestions || '',
        ai_system_prompt: aiConfig.ai_system_prompt || '',
        ai_knowledge_base: aiConfig.ai_knowledge_base || '',
    });

    const filteredLogs = useMemo(() => {
        const q = logSearch.trim().toLowerCase();
        if (!q) return logs;
        return logs.filter(
            (l) =>
                l.prompt.toLowerCase().includes(q) ||
                (l.reply_preview || '').toLowerCase().includes(q) ||
                (l.user?.name || '').toLowerCase().includes(q) ||
                l.mode.toLowerCase().includes(q)
        );
    }, [logs, logSearch]);

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/ai/settings', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('gemini_api_key', '');
                form.setData('clear_gemini_key', false);
            },
        });
    };

    const handleTestGemini = () => {
        setTestingApi(true);
        router.post(
            '/admin/ai/test',
            {
                gemini_api_key: form.data.gemini_api_key,
                gemini_model: form.data.gemini_model,
            },
            {
                preserveScroll: true,
                onFinish: () => setTestingApi(false),
            }
        );
    };

    const featureSwitches: {
        key:
            | 'ai_assistant_enabled'
            | 'ai_chat_widget_enabled'
            | 'ai_studio_page_enabled'
            | 'ai_caption_generator_enabled'
            | 'ai_news_headline_enabled'
            | 'enable_ai_bg_removal'
            | 'ai_auto_center_enabled';
        title: string;
        desc: string;
    }[] = [
        {
            key: 'ai_assistant_enabled',
            title: 'AI মাস্টার সুইচ (পুরো AI সিস্টেম)',
            desc: 'এক ক্লিকে সাইটের সব AI চ্যাটবট, স্টুডিও ও জেনারেটর চালু বা বন্ধ করুন।',
        },
        {
            key: 'ai_chat_widget_enabled',
            title: 'ফ্লোটিং AI চ্যাট বাবল (সব পেজে)',
            desc: 'পাবলিক পেজগুলোর নিচে ডানদিকে ভাসমান এটিআর বিডি এআই চ্যাট আইকন দেখান।',
        },
        {
            key: 'ai_studio_page_enabled',
            title: 'ডেডিকেটেড /ai-studio পেজ',
            desc: 'ফুল-স্ক্রিন ATRBD AI স্টুডিও পেজ ও মেনু লিংক চালু রাখুন।',
        },
        {
            key: 'ai_caption_generator_enabled',
            title: 'বাংলা ক্যাপশন ও পোস্টার টেক্সট AI',
            desc: 'উৎসব, মাহফিল, জন্মদিন ও ব্যবসার জন্য ১ ক্লিকে বাংলা ক্যাপশন ও হ্যাশট্যাগ তৈরি।',
        },
        {
            key: 'ai_news_headline_enabled',
            title: 'নিউজ কার্ড হেডলাইন AI রাইটার',
            desc: 'খবরের মূল অংশ থেকে ২ লাইনের আকর্ষণীয় নিউজ কার্ড শিরোনাম ও সাবটাইটেল তৈরি।',
        },
        {
            key: 'enable_ai_bg_removal',
            title: 'AI ব্যাকগ্রাউন্ড রিমুভার (WASM)',
            desc: 'ফটো এডিটর ও ব্যাকগ্রাউন্ড রিমুভার টুলে ১-ক্লিক ব্যাকগ্রাউন্ড মুছে ফেলার সুবিধা।',
        },
        {
            key: 'ai_auto_center_enabled',
            title: 'AI অটো-সেন্টার ও স্মার্ট ফ্রেম ফিটিং',
            desc: 'আপলোড করা ছবি ফ্রেমের সঠিক জায়গায় স্বয়ংক্রিয়ভাবে বসিয়ে দেবে।',
        },
    ];

    return (
        <AdminLayout
            title="ATRBD AI কন্ট্রোল সেন্টার"
            subtitle="এক জায়গা থেকে AI স্টুডিও, চ্যাটবট, Gemini API, ক্যাপশন/হেডলাইন জেনারেটর, নলেজ বেস ও চ্যাট লগ নিয়ন্ত্রণ করুন"
        >
            <Head title="AI কন্ট্রোল সেন্টার — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Top Status Banner & Quick KPIs */}
                <div className="rounded-[24px] emerald-gradient p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25">
                                <span className={`w-2 h-2 rounded-full ${form.data.ai_assistant_enabled ? 'bg-emerald-300' : 'bg-rose-300'}`} />
                                {form.data.ai_assistant_enabled ? 'AI সিস্টেম সক্রিয়' : 'AI বন্ধ আছে'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25">
                                <Cpu className="w-3.5 h-3.5 text-amber-300" />
                                ইঞ্জিন: {aiConfig.has_gemini_key ? `Gemini (${aiConfig.gemini_model})` : 'ফ্রি লোকাল স্মার্ট ইঞ্জিন'}
                            </span>
                        </div>
                        <h2 className="text-xl font-black flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-amber-300" />
                            <span>{aiConfig.ai_bot_name_bn} — একীভূত AI ম্যানেজমেন্ট</span>
                        </h2>
                        <p className="text-xs text-emerald-100 max-w-2xl">
                            মোট রিকোয়েস্ট: <strong>{stats.totalRequests.toLocaleString()}</strong> · আজকে: <strong>{stats.todayRequests.toLocaleString()}</strong> · Gemini: <strong>{stats.geminiRequests}</strong> · ক্যাপশন: <strong>{stats.captionRequests}</strong> · হেডলাইন: <strong>{stats.headlineRequests}</strong>
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                            href="/ai-studio"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold shadow-sm"
                        >
                            <span>লাইভ AI স্টুডিও দেখুন</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                            type="button"
                            onClick={handleTestGemini}
                            disabled={testingApi}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold disabled:opacity-60"
                        >
                            <FlaskConical className="w-3.5 h-3.5" />
                            <span>{testingApi ? 'টেস্ট হচ্ছে...' : '১-ক্লিক Gemini টেস্ট'}</span>
                        </button>
                    </div>
                </div>

                {/* Pill Tab Navigation */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                        {([
                            { id: 'controls', label: 'ফিচার সুইচ ও Gemini ইঞ্জিন', icon: Sliders },
                            { id: 'knowledge', label: 'বট পরিচয়, প্রম্পট ও নলেজ বেস', icon: BookOpen },
                            { id: 'logs', label: `ব্যবহার রিপোর্ট ও লগ (${logs.length})`, icon: History },
                        ] as const).map((t) => {
                            const Icon = t.icon;
                            const active = activeTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setActiveTab(t.id)}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all ${
                                        active ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{t.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {aiConfig.ai_last_test_message && (
                        <div
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                                aiConfig.ai_last_test_status === 'connected'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                        >
                            {aiConfig.ai_last_test_status === 'connected' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                            )}
                            <span className="max-w-xs truncate" title={aiConfig.ai_last_test_message}>
                                {aiConfig.ai_last_test_message}
                            </span>
                        </div>
                    )}
                </div>

                {/* FORM FOR TABS 1 & 2 */}
                {activeTab !== 'logs' && (
                    <form onSubmit={handleSave} className="space-y-6">
                        {activeTab === 'controls' && (
                            <div className="space-y-6">
                                {/* 7 Master AI Switches */}
                                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-4">
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <Sliders className="w-4 h-4 text-brand-600" /> সব AI মডিউল সুইচ (১ ক্লিকে কন্ট্রোল)
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {featureSwitches.map((sw) => {
                                            const enabled = Boolean(form.data[sw.key]);
                                            return (
                                                <label
                                                    key={sw.key}
                                                    className={`flex items-start justify-between gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                                                        enabled ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-50 border-slate-200'
                                                    }`}
                                                >
                                                    <div className="space-y-0.5">
                                                        <div className="text-xs font-black text-slate-900">{sw.title}</div>
                                                        <p className="text-[11px] text-slate-500">{sw.desc}</p>
                                                    </div>
                                                    <div className="shrink-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={enabled}
                                                            onChange={(e) => form.setData(sw.key, e.target.checked)}
                                                            className="sr-only"
                                                        />
                                                        <span
                                                            className={`inline-flex px-3 py-1 rounded-full text-[11px] font-extrabold ${
                                                                enabled ? 'emerald-gradient text-white shadow-xs' : 'bg-slate-200 text-slate-600'
                                                            }`}
                                                        >
                                                            {enabled ? 'চালু' : 'বন্ধ'}
                                                        </span>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Gemini API, Model & Daily Rate Limits */}
                                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                                <Cpu className="w-4 h-4 text-brand-600" /> Google Gemini API ও দৈনিক লিমিট
                                            </h3>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                API Key না দিলেও ফ্রি লোকাল স্মার্ট বাংলা ইঞ্জিন চলবে; Gemini Key দিলে আরও বুদ্ধিমান চ্যাট, ক্যাপশন ও নিউজ হেডলাইন পাবেন।
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleTestGemini}
                                            disabled={testingApi}
                                            className="px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5"
                                        >
                                            <FlaskConical className="w-3.5 h-3.5" />
                                            <span>{testingApi ? 'টেস্ট হচ্ছে...' : 'API কানেকশন টেস্ট'}</span>
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">
                                                Gemini API Key {aiConfig.has_gemini_key ? `(সেভ করা: ${aiConfig.masked_gemini_key})` : '(ঐচ্ছিক)'}
                                            </label>
                                            <input
                                                type="password"
                                                value={form.data.gemini_api_key}
                                                onChange={(e) => form.setData('gemini_api_key', e.target.value)}
                                                placeholder={aiConfig.has_gemini_key ? 'পরিবর্তন করতে নতুন Key লিখুন...' : 'AIzaSy...'}
                                                className="w-full rounded-2xl border-slate-200 font-mono text-xs"
                                            />
                                            {aiConfig.has_gemini_key && (
                                                <label className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-rose-600 font-bold cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={form.data.clear_gemini_key}
                                                        onChange={(e) => form.setData('clear_gemini_key', e.target.checked)}
                                                        className="rounded text-rose-600"
                                                    />
                                                    <span>সেভ করা API Key মুছে শুধু ফ্রি লোকাল ইঞ্জিন ব্যবহার করুন</span>
                                                </label>
                                            )}
                                        </div>

                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">Gemini মডেল নির্বাচন</label>
                                            <select
                                                value={form.data.gemini_model}
                                                onChange={(e) => form.setData('gemini_model', e.target.value)}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            >
                                                <option value="gemini-2.5-flash">gemini-2.5-flash (দ্রুত ও সেরা — প্রস্তাবিত)</option>
                                                <option value="gemini-2.5-pro">gemini-2.5-pro (সবচেয়ে বুদ্ধিমান)</option>
                                                <option value="gemini-2.0-flash">gemini-2.0-flash (হাই-স্পিড)</option>
                                                <option value="gemini-2.0-flash-lite">gemini-2.0-flash-lite (সর্বনিম্ন খরচ)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">ক্রিয়েটিভিটি (Temperature)</label>
                                            <input
                                                type="number"
                                                step="0.1"
                                                min={0}
                                                max={1.5}
                                                value={form.data.ai_temperature}
                                                onChange={(e) => form.setData('ai_temperature', Number(e.target.value))}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">সর্বোচ্চ উত্তর (Max Tokens)</label>
                                            <input
                                                type="number"
                                                min={100}
                                                max={2048}
                                                value={form.data.ai_max_tokens}
                                                onChange={(e) => form.setData('ai_max_tokens', Number(e.target.value))}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">ফ্রি ইউজার দৈনিক লিমিট</label>
                                            <input
                                                type="number"
                                                min={5}
                                                max={5000}
                                                value={form.data.ai_daily_limit_free}
                                                onChange={(e) => form.setData('ai_daily_limit_free', Number(e.target.value))}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">প্রো (PRO) দৈনিক লিমিট</label>
                                            <input
                                                type="number"
                                                min={10}
                                                max={10000}
                                                value={form.data.ai_daily_limit_pro}
                                                onChange={(e) => form.setData('ai_daily_limit_pro', Number(e.target.value))}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'knowledge' && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-5 text-xs">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Bot className="w-4 h-4 text-brand-600" /> বটের পরিচয়, সিস্টেম প্রম্পট ও সাইট নলেজ বেস
                                </h3>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">AI নাম (বাংলা) *</label>
                                        <input
                                            type="text"
                                            required
                                            value={form.data.ai_bot_name_bn}
                                            onChange={(e) => form.setData('ai_bot_name_bn', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">AI Name (English) *</label>
                                        <input
                                            type="text"
                                            required
                                            value={form.data.ai_bot_name}
                                            onChange={(e) => form.setData('ai_bot_name', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">স্বাগতম বার্তা (বাংলা)</label>
                                        <textarea
                                            rows={3}
                                            value={form.data.ai_welcome_message_bn}
                                            onChange={(e) => form.setData('ai_welcome_message_bn', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-extrabold text-slate-700 mb-1">Welcome Message (English)</label>
                                        <textarea
                                            rows={3}
                                            value={form.data.ai_welcome_message_en}
                                            onChange={(e) => form.setData('ai_welcome_message_en', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 text-xs"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">কুইক সাজেশন চিপস (প্রতি লাইনে একটি)</label>
                                    <textarea
                                        rows={4}
                                        value={form.data.ai_suggestions}
                                        onChange={(e) => form.setData('ai_suggestions', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">কাস্টম সিস্টেম প্রম্পট (এআই কীভাবে কথা বলবে)</label>
                                    <textarea
                                        rows={3}
                                        value={form.data.ai_system_prompt}
                                        onChange={(e) => form.setData('ai_system_prompt', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                        placeholder="তুমি ATRBD-এর অফিসিয়াল বাংলা AI সহকারী..."
                                    />
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">
                                        সাইট নলেজ বেস / FAQ (প্যাকেজ দাম, বিকাশ, সাপোর্ট, ক্রিয়েটর নিয়ম — এআই এগুলো পড়ে উত্তর দেবে)
                                    </label>
                                    <textarea
                                        rows={6}
                                        value={form.data.ai_knowledge_base}
                                        onChange={(e) => form.setData('ai_knowledge_base', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs leading-relaxed"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="inline-flex items-center gap-2 px-7 py-3 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md hover:opacity-95 disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" />
                                <span>{form.processing ? 'সংরক্ষণ হচ্ছে...' : 'সব AI সেটিংস সংরক্ষণ করুন'}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* TAB 3: USAGE ANALYTICS & LIVE LOGS */}
                {activeTab === 'logs' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                            {[
                                { label: 'মোট AI রিকোয়েস্ট', val: stats.totalRequests, sub: `আজকে ${stats.todayRequests}টি` },
                                { label: 'Gemini API উত্তর', val: stats.geminiRequests, sub: `লোকাল ফলব্যাক ${stats.localRequests}টি` },
                                { label: 'ক্যাপশন জেনারেট', val: stats.captionRequests, sub: 'বাংলা/ইংরেজি ক্যাপশন' },
                                { label: 'নিউজ হেডলাইন AI', val: stats.headlineRequests, sub: 'নিউজ কার্ড শিরোনাম' },
                            ].map((card) => (
                                <div key={card.label} className="bg-white rounded-[20px] border border-emerald-100 shadow-card p-4">
                                    <div className="text-[11px] font-bold text-slate-500">{card.label}</div>
                                    <div className="text-2xl font-black text-slate-900 mt-1">{card.val.toLocaleString()}</div>
                                    <div className="text-[10px] font-semibold text-brand-700 mt-0.5">{card.sub}</div>
                                </div>
                            ))}
                        </div>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-brand-600" /> সাম্প্রতিক AI ব্যবহার লগ
                                </h3>
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="relative">
                                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            value={logSearch}
                                            onChange={(e) => setLogSearch(e.target.value)}
                                            placeholder="প্রম্পট বা ইউজার খুঁজুন..."
                                            className="pl-8 pr-3 py-1.5 rounded-full border-slate-200 text-xs"
                                        />
                                    </div>
                                    {isSuperAdmin && logs.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => confirm('সব AI চ্যাট লগ মুছে ফেলবেন?') && router.post('/admin/ai/logs/clear', {}, { preserveScroll: true })}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> লগ ক্লিয়ার
                                        </button>
                                    )}
                                </div>
                            </div>

                            {filteredLogs.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-8">এখনো কোনো AI ব্যবহার লগ জমা হয়নি।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {filteredLogs.map((l) => (
                                        <div key={l.id} className="py-3 space-y-1 text-xs">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[10px] font-black uppercase">
                                                        {l.mode}
                                                    </span>
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                            l.engine === 'gemini' ? 'bg-purple-50 text-purple-700' : 'bg-slate-100 text-slate-600'
                                                        }`}
                                                    >
                                                        {l.engine === 'gemini' ? `Gemini (${l.model || 'flash'})` : 'Local Smart'}
                                                    </span>
                                                    <span className="text-[11px] font-bold text-slate-700">
                                                        {l.user ? l.user.name : `গেস্ট (${l.ip_address || '-'})`}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] text-slate-400">{l.created_at}</span>
                                            </div>
                                            <p className="font-bold text-slate-900">প্রশ্ন: {l.prompt}</p>
                                            {l.reply_preview && (
                                                <p className="text-[11px] text-slate-500 line-clamp-2">উত্তর: {l.reply_preview}</p>
                                            )}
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
