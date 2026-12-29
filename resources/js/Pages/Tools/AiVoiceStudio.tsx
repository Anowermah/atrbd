import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import {
    Mic,
    Sparkles,
    Download,
    Link2,
    Volume2,
    Trash2,
    Film,
    Wand2,
    CheckCircle2,
    AlertTriangle,
    Crown,
} from 'lucide-react';

interface VoiceItem {
    id: number;
    title: string;
    script_text: string;
    char_count: number;
    voice_preset: string;
    provider: string;
    audio_url?: string | null;
    duration_sec: number;
    status: string;
    created_at: string;
}

interface AiVoiceStudioProps {
    voiceConfig: {
        enabled: boolean;
        require_pro: boolean;
        has_pro: boolean;
        max_chars: number;
        daily_limit: number;
        today_used: number;
        free_engine_enabled: boolean;
        tts_provider: string;
    };
    history: VoiceItem[];
}

const VOICE_PRESETS = [
    { id: 'সংবাদ পাঠক (পুরুষ)', label: '🎙️ সংবাদ পাঠক (পুরুষ)', desc: 'স্পষ্ট নিউজ ও ব্রেকিং টোন' },
    { id: 'সংবাদ পাঠিকা (নারী)', label: '🎤 সংবাদ পাঠিকা (নারী)', desc: 'প্রাণবন্ত টিভি বুলেটিন কণ্ঠ' },
    { id: 'ডকুমেন্টারি (গম্ভীর)', label: '🎬 ডকুমেন্টারি (গম্ভীর)', desc: 'প্রতিবেদন ও গল্প বলার স্টাইল' },
    { id: 'ইসলামিক ওয়াজ/বয়ান', label: '🕌 ইসলামিক ওয়াজ/বয়ান', desc: 'শান্ত ও মাধুর্যপূর্ণ উপস্থাপনা' },
    { id: 'রিলস এনার্জেটিক', label: '⚡ রিলস এনার্জেটিক', desc: 'YouTube Shorts ও FB Reels' },
];

export default function AiVoiceStudio({ voiceConfig, history: initialHistory = [] }: AiVoiceStudioProps) {
    const [title, setTitle] = useState('');
    const [scriptText, setScriptText] = useState('');
    const [voicePreset, setVoicePreset] = useState(VOICE_PRESETS[0].id);
    const [newsUrl, setNewsUrl] = useState('');
    const [aiTopic, setAiTopic] = useState('');

    const [extracting, setExtracting] = useState(false);
    const [writingScript, setWritingScript] = useState(false);
    const [generating, setGenerating] = useState(false);

    const [history, setHistory] = useState<VoiceItem[]>(initialHistory);
    const [latestItem, setLatestItem] = useState<VoiceItem | null>(initialHistory[0] || null);
    const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const csrfToken = () =>
        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || '';

    const handleExtractUrl = async () => {
        if (!newsUrl.trim()) return;
        setExtracting(true);
        setStatusMsg(null);
        try {
            const resp = await fetch('/ai-voice/extract-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken(), Accept: 'application/json' },
                body: JSON.stringify({ url: newsUrl.trim() }),
            });
            const data = await resp.json();
            if (data.ok) {
                if (data.title) setTitle(data.title);
                setScriptText(data.script || '');
                setStatusMsg({ type: 'ok', text: 'নিউজ লিংক থেকে স্ক্রিপ্ট সংগ্রহ করা হয়েছে!' });
            } else {
                setStatusMsg({ type: 'err', text: data.message || 'লিংক থেকে লেখা আনা যায়নি।' });
            }
        } catch {
            setStatusMsg({ type: 'err', text: 'সার্ভার সংযোগে সমস্যা হয়েছে।' });
        } finally {
            setExtracting(false);
        }
    };

    const handleAiScript = async () => {
        if (!aiTopic.trim()) return;
        setWritingScript(true);
        setStatusMsg(null);
        try {
            const resp = await fetch('/ai-voice/ai-script', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken(), Accept: 'application/json' },
                body: JSON.stringify({ topic: aiTopic.trim(), tone: voicePreset }),
            });
            const data = await resp.json();
            if (data.ok && data.script) {
                if (!title.trim()) setTitle(aiTopic.trim().slice(0, 80));
                setScriptText(data.script);
                setStatusMsg({ type: 'ok', text: 'AI দিয়ে বাংলা রিলস ভয়েসওভার স্ক্রিপ্ট তৈরি হয়েছে!' });
            } else {
                setStatusMsg({ type: 'err', text: data.message || 'AI স্ক্রিপ্ট তৈরি ব্যর্থ হয়েছে।' });
            }
        } catch {
            setStatusMsg({ type: 'err', text: 'AI স্ক্রিপ্ট তৈরিতে সমস্যা হয়েছে।' });
        } finally {
            setWritingScript(false);
        }
    };

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!scriptText.trim()) return;
        setGenerating(true);
        setStatusMsg(null);
        try {
            const resp = await fetch('/ai-voice/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken(), Accept: 'application/json' },
                body: JSON.stringify({
                    title: title.trim() || undefined,
                    script_text: scriptText.trim(),
                    voice_preset: voicePreset,
                }),
            });
            const data = await resp.json();
            if (data.ok && data.item) {
                setLatestItem(data.item);
                setHistory((prev) => [data.item, ...prev]);
                setStatusMsg({ type: 'ok', text: data.message || 'বাংলা AI ভয়েস MP3 তৈরি হয়েছে!' });
            } else {
                setStatusMsg({ type: 'err', text: data.message || 'অডিও তৈরি করা যায়নি।' });
            }
        } catch {
            setStatusMsg({ type: 'err', text: 'ভয়েস জেনারেশনে সার্ভার ত্রুটি হয়েছে।' });
        } finally {
            setGenerating(false);
        }
    };

    const previewInBrowser = () => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window) || !scriptText.trim()) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(scriptText.trim());
        utter.lang = 'bn-BD';
        window.speechSynthesis.speak(utter);
    };

    return (
        <MainLayout>
            <Head title="বাংলা AI ভয়েস স্টুডিও — ATRBD" />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
                {/* Hero */}
                <div className="rounded-[28px] emerald-gradient p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2 max-w-2xl">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-extrabold">
                            <Mic className="w-3.5 h-3.5 text-amber-300" />
                            <span>বাংলা AI ভয়েস ও নিউজ বুলেটিন অডিও স্টুডিও</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black">
                            বাংলা লেখা বা নিউজ লিংক থেকে ১ ক্লিকে প্রফেশনাল MP3 ভয়েসওভার
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100">
                            Facebook Reels, YouTube Shorts ও নিউজ বুলেটিনের জন্য বাংলা স্ক্রিপ্ট লিখুন বা নিউজ লিংক দিন—সাথে সাথে ডাউনলোডযোগ্য MP3 অডিও তৈরি করুন।
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                        <Link
                            href="/news-card/video"
                            className="px-4 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                            <Film className="w-4 h-4" /> রিল ভিডিও মেকার
                        </Link>
                        <Link
                            href="/social-automation"
                            className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <Sparkles className="w-4 h-4" /> YouTube Shorts অটো-পোস্ট
                        </Link>
                    </div>
                </div>

                {voiceConfig.require_pro && !voiceConfig.has_pro && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                        <div className="flex items-center gap-2 font-bold">
                            <Crown className="w-4 h-4 text-amber-600" />
                            <span>বাংলা AI ভয়েস স্টুডিও বর্তমানে PRO সাবস্ক্রাইবারদের জন্য নির্ধারিত।</span>
                        </div>
                        <Link href="/pricing" className="px-4 py-1.5 rounded-full bg-amber-600 text-white font-extrabold">
                            PRO প্যাকেজ দেখুন →
                        </Link>
                    </div>
                )}

                {statusMsg && (
                    <div
                        className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                            statusMsg.type === 'ok'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-rose-50 border-rose-200 text-rose-900'
                        }`}
                    >
                        {statusMsg.type === 'ok' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        )}
                        <span>{statusMsg.text}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left 7 Cols: Script Input + Helpers */}
                    <form onSubmit={handleGenerate} className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                        {/* Quick Helpers: News URL & AI Script */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                                <label className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
                                    <Link2 className="w-3.5 h-3.5 text-brand-600" /> নিউজ লিংক থেকে টেক্সট আনুন
                                </label>
                                <div className="flex gap-1.5">
                                    <input
                                        type="url"
                                        value={newsUrl}
                                        onChange={(e) => setNewsUrl(e.target.value)}
                                        placeholder="https://..."
                                        className="flex-1 rounded-xl border-slate-200 text-xs bg-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={extracting}
                                        onClick={handleExtractUrl}
                                        className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold shrink-0 disabled:opacity-50"
                                    >
                                        {extracting ? '...' : 'আনুন'}
                                    </button>
                                </div>
                            </div>
                            <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2">
                                <label className="text-[11px] font-extrabold text-purple-900 flex items-center gap-1">
                                    <Wand2 className="w-3.5 h-3.5 text-purple-600" /> AI রিলস স্ক্রিপ্ট লেখক
                                </label>
                                <div className="flex gap-1.5">
                                    <input
                                        type="text"
                                        value={aiTopic}
                                        onChange={(e) => setAiTopic(e.target.value)}
                                        placeholder="যেমন: ঢাকার আবহাওয়া আপডেট"
                                        className="flex-1 rounded-xl border-purple-200 text-xs bg-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={writingScript}
                                        onClick={handleAiScript}
                                        className="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-[11px] font-bold shrink-0 disabled:opacity-50"
                                    >
                                        {writingScript ? '...' : 'লিখুন'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">অডিওর শিরোনাম (ঐচ্ছিক)</label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="যেমন: আজকের সকালের প্রধান সংবাদ"
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="font-extrabold text-slate-700">বাংলা বা ইংরেজি ভয়েস স্ক্রিপ্ট *</label>
                                    <span className="text-[11px] font-bold text-slate-500">
                                        {scriptText.length} / {voiceConfig.max_chars} অক্ষর · আজ ব্যবহৃত: {voiceConfig.today_used}/{voiceConfig.daily_limit}
                                    </span>
                                </div>
                                <textarea
                                    required
                                    rows={6}
                                    maxLength={voiceConfig.max_chars}
                                    value={scriptText}
                                    onChange={(e) => setScriptText(e.target.value)}
                                    placeholder="এখানে আপনার সংবাদ বা ভয়েসওভারের লেখা পেস্ট করুন..."
                                    className="w-full rounded-2xl border-slate-200 text-sm leading-relaxed"
                                />
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-2">ভয়েস স্টাইল নির্বাচন করুন</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {VOICE_PRESETS.map((vp) => (
                                        <button
                                            key={vp.id}
                                            type="button"
                                            onClick={() => setVoicePreset(vp.id)}
                                            className={`p-2.5 rounded-xl border text-left transition-all ${
                                                voicePreset === vp.id
                                                    ? 'bg-brand-50 border-brand-500 ring-2 ring-brand-500/20'
                                                    : 'bg-slate-50 border-slate-200 hover:border-brand-300'
                                            }`}
                                        >
                                            <div className="text-xs font-black text-slate-900">{vp.label}</div>
                                            <div className="text-[10px] text-slate-500">{vp.desc}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 pt-2">
                            <button
                                type="submit"
                                disabled={generating || !scriptText.trim()}
                                className="flex-1 py-3 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md inline-flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                <Mic className="w-4 h-4" />
                                <span>{generating ? 'MP3 অডিও তৈরি হচ্ছে...' : 'বাংলা AI ভয়েস (MP3) তৈরি করুন'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={previewInBrowser}
                                className="px-4 py-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                            >
                                <Volume2 className="w-4 h-4" /> দ্রুত শুনুন
                            </button>
                        </div>
                    </form>

                    {/* Right 5 Cols: Live Audio Player + History */}
                    <div className="lg:col-span-5 space-y-5">
                        {latestItem?.audio_url && (
                            <div className="bg-white rounded-[24px] border border-emerald-200 shadow-card p-5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-black text-brand-700 flex items-center gap-1.5">
                                        <Volume2 className="w-4 h-4" /> সর্বশেষ তৈরি অডিও
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[10px] font-extrabold">
                                        {latestItem.provider} · ~{latestItem.duration_sec}s
                                    </span>
                                </div>
                                <p className="text-xs font-extrabold text-slate-900">{latestItem.title}</p>
                                <audio controls src={latestItem.audio_url} className="w-full" />
                                <div className="flex items-center gap-2">
                                    <a
                                        href={latestItem.audio_url}
                                        download
                                        className="flex-1 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                                    >
                                        <Download className="w-3.5 h-3.5" /> MP3 ডাউনলোড
                                    </a>
                                    <Link
                                        href="/news-card/video"
                                        className="flex-1 py-2 rounded-full bg-slate-900 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                                    >
                                        <Film className="w-3.5 h-3.5" /> রিলস ভিডিও বানান
                                    </Link>
                                </div>
                            </div>
                        )}

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <h3 className="text-sm font-black text-slate-900">আমার ভয়েস লাইব্রেরি ({history.length})</h3>
                            {history.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-6">কোনো তৈরি অডিও এখনো নেই।</p>
                            ) : (
                                <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
                                    {history.map((item) => (
                                        <div key={item.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="font-extrabold text-slate-900 truncate">{item.title}</div>
                                                    <div className="text-[10px] text-slate-500">
                                                        {item.voice_preset} · {item.char_count} অক্ষর · {item.created_at}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        router.delete(`/ai-voice/${item.id}`, {
                                                            preserveScroll: true,
                                                            onSuccess: () => setHistory((prev) => prev.filter((x) => x.id !== item.id)),
                                                        });
                                                    }}
                                                    className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 shrink-0"
                                                    title="মুছুন"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            {item.audio_url && (
                                                <div className="space-y-1.5">
                                                    <audio controls src={item.audio_url} className="w-full h-9" />
                                                    <a
                                                        href={item.audio_url}
                                                        download
                                                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-brand-700 hover:underline"
                                                    >
                                                        <Download className="w-3 h-3" /> MP3 ডাউনলোড করুন
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <AdSlot slot="checker_voice_page" className="my-2" />
            </div>
        </MainLayout>
    );
}
