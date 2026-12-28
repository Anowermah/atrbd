import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Mic,
    Volume2,
    CheckCircle2,
    AlertTriangle,
    Trash2,
    ExternalLink,
    Sliders,
    History,
} from 'lucide-react';

interface AiVoiceControlProps {
    isSuperAdmin: boolean;
    settings: {
        ai_voice_studio_enabled: boolean;
        ai_voice_require_login: boolean;
        ai_voice_require_pro: boolean;
        ai_voice_free_engine_enabled: boolean;
        social_reels_ai_voice_enabled: boolean;
        ai_tts_provider: string;
        ai_tts_model: string;
        ai_tts_voice: string;
        ai_tts_custom_url: string;
        has_tts_api_key: boolean;
        has_openai_key: boolean;
        ai_voice_max_chars_free: number;
        ai_voice_max_chars_pro: number;
        ai_voice_daily_limit_free: number;
        ai_voice_daily_limit_pro: number;
    };
    stats: {
        total: number;
        today: number;
        totalChars: number;
        failed: number;
    };
    logs: any[];
}

export default function AiVoiceControl({ settings, stats, logs = [] }: AiVoiceControlProps) {
    const [testing, setTesting] = useState(false);
    const [testRes, setTestRes] = useState<{ ok: boolean; message: string; url?: string | null } | null>(null);

    const form = useForm({
        ai_voice_studio_enabled: settings.ai_voice_studio_enabled,
        ai_voice_require_login: settings.ai_voice_require_login,
        ai_voice_require_pro: settings.ai_voice_require_pro,
        ai_voice_free_engine_enabled: settings.ai_voice_free_engine_enabled,
        social_reels_ai_voice_enabled: settings.social_reels_ai_voice_enabled,
        ai_tts_provider: settings.ai_tts_provider || 'auto',
        ai_tts_api_key: '',
        ai_tts_model: settings.ai_tts_model || 'tts-1',
        ai_tts_voice: settings.ai_tts_voice || 'nova',
        ai_tts_custom_url: settings.ai_tts_custom_url || '',
        ai_voice_max_chars_free: settings.ai_voice_max_chars_free,
        ai_voice_max_chars_pro: settings.ai_voice_max_chars_pro,
        ai_voice_daily_limit_free: settings.ai_voice_daily_limit_free,
        ai_voice_daily_limit_pro: settings.ai_voice_daily_limit_pro,
    });

    const runLiveTest = async () => {
        setTesting(true);
        setTestRes(null);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || '';
            const resp = await fetch('/admin/ai-voice/test', {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
            });
            const data = await resp.json();
            setTestRes({ ok: Boolean(data.ok), message: data.message || '', url: data.url });
        } catch {
            setTestRes({ ok: false, message: 'ভয়েস টেস্ট সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setTesting(false);
        }
    };

    return (
        <AdminLayout
            title="বাংলা AI ভয়েস স্টুডিও কন্ট্রোল"
            subtitle="বাংলা MP3 ভয়েস ইঞ্জিন, ফ্রি ও ক্লাউড TTS API, অক্ষর ও দৈনিক লিমিট এবং সব অডিও লগ নিয়ন্ত্রণ করুন"
            actions={
                <a
                    href="/ai-voice"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                    <span>ভয়েস স্টুডিও দেখুন</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                </a>
            }
        >
            <Head title="বাংলা AI ভয়েস কন্ট্রোল — সুপার অ্যাডমিন" />

            <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: 'মোট ভয়েস তৈরি', val: stats.total, tone: 'bg-emerald-50 text-brand-700 border-emerald-100' },
                        { label: 'আজ তৈরি', val: stats.today, tone: 'bg-sky-50 text-sky-700 border-sky-100' },
                        { label: 'মোট অক্ষর প্রসেসড', val: stats.totalChars.toLocaleString(), tone: 'bg-purple-50 text-purple-700 border-purple-100' },
                        { label: 'ব্যর্থ চেষ্টা', val: stats.failed, tone: 'bg-rose-50 text-rose-700 border-rose-100' },
                    ].map((k) => (
                        <div key={k.label} className={`p-4 rounded-2xl border ${k.tone}`}>
                            <div className="text-[11px] font-bold opacity-80">{k.label}</div>
                            <div className="text-2xl font-black mt-0.5">{k.val}</div>
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post('/admin/ai-voice/settings', {
                                preserveScroll: true,
                                onSuccess: () => form.setData('ai_tts_api_key', ''),
                            });
                        }}
                        className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs"
                    >
                        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Sliders className="w-4 h-4 text-brand-600" /> AI ভয়েস ইঞ্জিন ও অ্যাক্সেস কন্ট্রোল
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <label className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 font-bold cursor-pointer">
                                <span>বাংলা AI ভয়েস স্টুডিও (/ai-voice) চালু</span>
                                <input type="checkbox" checked={form.data.ai_voice_studio_enabled} onChange={(e) => form.setData('ai_voice_studio_enabled', e.target.checked)} className="rounded text-brand-600" />
                            </label>
                            <label className="flex items-center justify-between p-3 rounded-2xl bg-sky-50/70 border border-sky-200 font-bold cursor-pointer">
                                <span>ফ্রি বাংলা MP3 ইঞ্জিন (Zero-Cost)</span>
                                <input type="checkbox" checked={form.data.ai_voice_free_engine_enabled} onChange={(e) => form.setData('ai_voice_free_engine_enabled', e.target.checked)} className="rounded text-sky-600" />
                            </label>
                            <label className="flex items-center justify-between p-3 rounded-2xl bg-purple-50/70 border border-purple-200 font-bold cursor-pointer">
                                <span>অটো-রিলস ও Shorts-এ AI ভয়েসওভার</span>
                                <input type="checkbox" checked={form.data.social_reels_ai_voice_enabled} onChange={(e) => form.setData('social_reels_ai_voice_enabled', e.target.checked)} className="rounded text-purple-600" />
                            </label>
                            <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200 font-bold cursor-pointer">
                                <span>লগইন বাধ্যতামূলক</span>
                                <input type="checkbox" checked={form.data.ai_voice_require_login} onChange={(e) => form.setData('ai_voice_require_login', e.target.checked)} className="rounded text-brand-600" />
                            </label>
                            <label className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/70 border border-amber-200 font-bold cursor-pointer sm:col-span-2">
                                <span>শুধুমাত্র PRO সাবস্ক্রাইবারদের জন্য সীমাবদ্ধ রাখুন</span>
                                <input type="checkbox" checked={form.data.ai_voice_require_pro} onChange={(e) => form.setData('ai_voice_require_pro', e.target.checked)} className="rounded text-amber-600" />
                            </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">TTS প্রোভাইডার</label>
                                <select
                                    value={form.data.ai_tts_provider}
                                    onChange={(e) => form.setData('ai_tts_provider', e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    <option value="auto">Auto (ক্লাউড কী থাকলে ক্লাউড, নইলে ফ্রি বাংলা MP3)</option>
                                    <option value="free_bangla">Built-in ফ্রি বাংলা MP3 ইঞ্জিন (কোনো API কী লাগবে না)</option>
                                    <option value="openai">OpenAI TTS (tts-1 / tts-1-hd)</option>
                                    <option value="elevenlabs">ElevenLabs Multilingual v2</option>
                                    <option value="custom">Custom TTS API Endpoint</option>
                                    <option value="browser">শুধু ব্রাউজার প্রিভিউ</option>
                                </select>
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">
                                    ক্লাউড TTS API Key {settings.has_tts_api_key ? '(সেভ আছে)' : settings.has_openai_key ? '(OpenAI Key পাওয়া গেছে)' : '(ঐচ্ছিক)'}
                                </label>
                                <input
                                    type="password"
                                    value={form.data.ai_tts_api_key}
                                    onChange={(e) => form.setData('ai_tts_api_key', e.target.value)}
                                    placeholder="OpenAI / ElevenLabs API Key"
                                    className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">TTS মডেল</label>
                                <input type="text" value={form.data.ai_tts_model} onChange={(e) => form.setData('ai_tts_model', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">ডিফল্ট ভয়েস / Voice ID</label>
                                <input type="text" value={form.data.ai_tts_voice} onChange={(e) => form.setData('ai_tts_voice', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">ফ্রি সর্বোচ্চ অক্ষর</label>
                                <input type="number" min={100} value={form.data.ai_voice_max_chars_free} onChange={(e) => form.setData('ai_voice_max_chars_free', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">PRO সর্বোচ্চ অক্ষর</label>
                                <input type="number" min={200} value={form.data.ai_voice_max_chars_pro} onChange={(e) => form.setData('ai_voice_max_chars_pro', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">ফ্রি দৈনিক লিমিট</label>
                                <input type="number" min={0} value={form.data.ai_voice_daily_limit_free} onChange={(e) => form.setData('ai_voice_daily_limit_free', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">PRO দৈনিক লিমিট</label>
                                <input type="number" min={0} value={form.data.ai_voice_daily_limit_pro} onChange={(e) => form.setData('ai_voice_daily_limit_pro', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                            </div>
                        </div>

                        {form.data.ai_tts_provider === 'custom' && (
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">Custom TTS Endpoint URL</label>
                                <input type="url" value={form.data.ai_tts_custom_url} onChange={(e) => form.setData('ai_tts_custom_url', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                            </div>
                        )}

                        <button type="submit" disabled={form.processing} className="px-6 py-2.5 rounded-full emerald-gradient text-white font-extrabold shadow-sm disabled:opacity-50">
                            {form.processing ? 'সংরক্ষণ হচ্ছে...' : 'ভয়েস স্টুডিও সেটিংস সেভ করুন'}
                        </button>
                    </form>

                    {/* Live Voice Test Panel */}
                    <div className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <Volume2 className="w-4 h-4 text-brand-600" /> লাইভ বাংলা MP3 অডিও টেস্ট
                        </h3>
                        <p className="text-slate-500">
                            বর্তমান কনফিগার করা প্রোভাইডার দিয়ে ১ ক্লিকেই বাংলা অডিও তৈরি করে শুনে যাচাই করুন।
                        </p>
                        <button
                            type="button"
                            disabled={testing}
                            onClick={runLiveTest}
                            className="w-full py-3 rounded-full emerald-gradient text-white font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Mic className="w-4 h-4" />
                            <span>{testing ? 'টেস্ট অডিও তৈরি হচ্ছে...' : 'বাংলা ভয়েস টেস্ট করুন'}</span>
                        </button>

                        {testRes && (
                            <div className={`p-4 rounded-2xl border space-y-2.5 ${testRes.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                                <div className="font-bold flex items-center gap-1.5">
                                    {testRes.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-rose-600" />}
                                    <span>{testRes.message}</span>
                                </div>
                                {testRes.url && <audio controls src={testRes.url} className="w-full" />}
                            </div>
                        )}
                    </div>
                </div>

                {/* Recent Voice Generations Log */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <History className="w-4 h-4 text-brand-600" /> সাম্প্রতিক তৈরি বাংলা ভয়েস লগ ({logs.length})
                    </h3>
                    {logs.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6">কোনো ভয়েস লগ এখনো নেই।</p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {logs.map((l) => (
                                <div key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="font-extrabold text-slate-900 truncate">{l.title}</div>
                                        <div className="text-[10px] text-slate-500">
                                            {l.user_name} · {l.voice_preset} · {l.provider} · {l.char_count} অক্ষর · {l.created_at}
                                        </div>
                                        {l.audio_url && <audio controls src={l.audio_url} className="h-8 max-w-sm w-full" />}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => router.delete(`/admin/ai-voice/logs/${l.id}`, { preserveScroll: true })}
                                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 shrink-0"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
