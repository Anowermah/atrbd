import React, { useEffect, useRef, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { getFontStack } from '@/lib/canvasTextHelpers';
import { Video, Upload, Play, Download, Volume2, Loader2, Sparkles, Mic, Square, Lock, Crown, Share2 } from 'lucide-react';

const REEL_STYLES = [
    { id: 'news_card', label: 'নিউজ কার্ড', bg: '#09090B', header: '#DC2626' },
    { id: 'tv_news', label: 'টিভি নিউজ', bg: '#0F172A', header: '#B91C1C' },
    { id: 'clean_caption', label: 'ক্লিন ক্যাপশন', bg: '#18181B', header: '#2563EB' },
    { id: 'big_text', label: 'বড় অক্ষর', bg: '#111827', header: '#D97706' },
    { id: 'cinematic', label: 'সিনেমাটিক', bg: '#020617', header: '#7C3AED' },
    { id: 'classic', label: 'ক্লাসিক', bg: '#1E1B4B', header: '#4F46E5' },
    { id: 'breaking', label: 'ব্রেকিং', bg: '#450A0A', header: '#EF4444' },
    { id: 'premium', label: 'প্রিমিয়াম', bg: '#064E3B', header: '#10B981' },
    { id: 'frame', label: 'ফ্রেম', bg: '#1F2937', header: '#EC4899' },
] as const;

const VOICE_PRESETS = [
    'পুরুষ ১ — আরিফ (গম্ভীর সংবাদ)',
    'পুরুষ ২ — তানভীর (দ্রুত ব্রেকিং)',
    'পুরুষ ৩ — রাফি (ডকুমেন্টারি)',
    'পুরুষ ৪ — সাকিব (স্পোর্টস)',
    'পুরুষ ৫ — মাহবুব (টকশো)',
    'পুরুষ ৬ — হাসান (ইসলামিক)',
    'পুরুষ ৭ — জয় (টেক)',
    'নারী ১ — তাসনিম (প্রাইম নিউজ)',
    'নারী ২ — নুসরাত (সফট স্টোরি)',
    'নারী ৩ — ফারহানা (লাইফস্টাইল)',
    'নারী ৪ — মিথিলা (ব্রেকিং)',
    'নারী ৫ — সাদিয়া (ফিচার)',
];

interface ReelQuotaProps {
    isAuthenticated?: boolean;
    hasActivePro?: boolean;
    isAdmin?: boolean;
    remainingReels?: number;
    remainingVoices?: number;
}

export default function VideoMaker({
    initialHeadline,
    quota = {},
}: {
    initialHeadline: string;
    quota?: ReelQuotaProps;
}) {
    const { language } = useLanguage();
    const [reelsLeft, setReelsLeft] = useState<number>(quota.remainingReels ?? 0);
    const [voicesLeft, setVoicesLeft] = useState<number>(quota.remainingVoices ?? 0);
    const [quotaError, setQuotaError] = useState<string>('');
    const [voiceStatusMsg, setVoiceStatusMsg] = useState<string | null>(null);
    const [cloudAudioUrl, setCloudAudioUrl] = useState<string | null>(null);
    const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
    const [headline, setHeadline] = useState(initialHeadline);
    const [voiceScript, setVoiceScript] = useState(initialHeadline);
    const [orgName, setOrgName] = useState('ATRBD News');
    const [locationLabel, setLocationLabel] = useState('ঢাকা');
    const [tickerText, setTickerText] = useState('ব্রেকিং আপডেট · সরাসরি সম্প্রচার · বিস্তারিত কমেন্টে');
    const [durationSec, setDurationSec] = useState<8 | 10 | 12 | 15>(10);
    const [selectedStyle, setSelectedStyle] = useState<string>('news_card');
    const [accentColor, setAccentColor] = useState('#DC2626');
    const [voiceMode, setVoiceMode] = useState<'ai' | 'record' | 'video' | 'music_only'>('ai');
    const [voicePreset, setVoicePreset] = useState(VOICE_PRESETS[0]);
    const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
    const [isMicRecording, setIsMicRecording] = useState(false);
    const [isGeneratingScript, setIsGeneratingScript] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [progress, setProgress] = useState(0);
    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    const [mp4Url, setMp4Url] = useState<string | null>(null);
    const [isRenderingMp4, setIsRenderingMp4] = useState(false);
    const [mp4Error, setMp4Error] = useState<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const micRecorderRef = useRef<MediaRecorder | null>(null);

    const activeStyle = REEL_STYLES.find((s) => s.id === selectedStyle) || REEL_STYLES[0];

    const drawReelFrame = (ctx: CanvasRenderingContext2D, t: number) => {
        const w = 720;
        const h = 1280;
        const font = getFontStack('Hind Siliguri');
        const headerCol = accentColor || activeStyle.header;

        ctx.fillStyle = activeStyle.bg;
        ctx.fillRect(0, 0, w, h);

        if (photo) {
            ctx.save();
            const zoom = 1 + t * 0.14;
            const imgRatio = photo.width / Math.max(1, photo.height);
            let dw = w * zoom;
            let dh = dw / imgRatio;
            if (dh < h * 0.72 * zoom) {
                dh = h * 0.72 * zoom;
                dw = dh * imgRatio;
            }
            ctx.drawImage(photo, (w - dw) / 2, (h * 0.42 - dh / 2), dw, dh);
            ctx.restore();
        } else {
            const g = ctx.createLinearGradient(0, 0, w, h);
            g.addColorStop(0, activeStyle.header);
            g.addColorStop(1, activeStyle.bg);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        }

        const overlay = ctx.createLinearGradient(0, h * 0.35, 0, h);
        overlay.addColorStop(0, 'rgba(9,9,11,0)');
        overlay.addColorStop(0.55, 'rgba(9,9,11,0.88)');
        overlay.addColorStop(1, activeStyle.bg);
        ctx.fillStyle = overlay;
        ctx.fillRect(0, h * 0.35, w, h * 0.65);

        // Top ticker bar
        ctx.fillStyle = headerCol;
        ctx.fillRect(0, 0, w, 86);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 28px ${font}`;
        ctx.textAlign = 'left';
        ctx.fillText(`🔴 ${orgName || 'ATRBD Reel'}`, 32, 54);

        if (locationLabel.trim()) {
            ctx.textAlign = 'right';
            ctx.font = `700 22px ${font}`;
            ctx.fillText(`📍 ${locationLabel}`, w - 28, 52);
        }

        // Progress bar
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(0, 86, w * t, 8);

        // Animated Headline Reveal
        const fontSize = selectedStyle === 'big_text' ? 50 : 42;
        const slideOffset = Math.max(0, 1 - t * 4) * 50;
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 4 + 0.25);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${fontSize}px ${font}`;
        ctx.textAlign = 'center';
        const words = headline.split(/\s+/);
        const lines: string[] = [];
        let cur = '';
        for (const wd of words) {
            const test = cur ? `${cur} ${wd}` : wd;
            if (ctx.measureText(test).width > w - 96 && cur) {
                lines.push(cur);
                cur = wd;
            } else {
                cur = test;
            }
        }
        if (cur) lines.push(cur);

        lines.slice(0, 4).forEach((ln, idx) => {
            ctx.fillText(ln, w / 2, h * 0.66 + slideOffset + idx * (fontSize + 14));
        });
        ctx.restore();

        // Bottom scrolling ticker
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, h - 84, w, 84);
        ctx.fillStyle = '#FACC15';
        ctx.font = `700 22px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(tickerText || 'বিস্তারিত কমেন্টে · ATRBD Video Studio', w / 2, h - 34);
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = 720;
        canvas.height = 1280;
        const ctx = canvas.getContext('2d');
        if (ctx) drawReelFrame(ctx, 0.35);
    }, [headline, orgName, accentColor, photo, selectedStyle, locationLabel, tickerText]);

    const handlePhoto = (file?: File) => {
        if (!file) return;
        const img = new Image();
        img.onload = () => setPhoto(img);
        img.src = URL.createObjectURL(file);
    };

    const handleAiScript = async (mode: 'expand' | 'shorten') => {
        setIsGeneratingScript(true);
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const resp = await fetch('/api/news-card/ai-script', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                body: JSON.stringify({ headline: voiceScript || headline, mode }),
            });
            const data = await resp.json();
            if (data.success && data.script) {
                setVoiceScript(data.script);
            }
        } finally {
            setIsGeneratingScript(false);
        }
    };

    const handleSpeakPreview = () => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(voiceScript || headline);
            utter.lang = 'bn-BD';
            utter.pitch = voicePreset.includes('নারী') ? 1.15 : 0.95;
            window.speechSynthesis.speak(utter);
        }
    };

    const toggleMicRecord = async () => {
        if (isMicRecording && micRecorderRef.current) {
            micRecorderRef.current.stop();
            setIsMicRecording(false);
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const rec = new MediaRecorder(stream);
            const chunks: Blob[] = [];
            rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
            rec.onstop = () => {
                stream.getTracks().forEach((t) => t.stop());
                setRecordedAudioUrl(URL.createObjectURL(new Blob(chunks, { type: 'audio/webm' })));
            };
            micRecorderRef.current = rec;
            rec.start();
            setIsMicRecording(true);
        } catch {
            toast.error('মাইক্রোফোন অ্যাক্সেস পাওয়া যায়নি।');
        }
    };

    const handleGenerateCloudVoice = async () => {
        if (!quota.isAuthenticated) {
            router.visit('/login?redirect=/news-card/video');
            return;
        }
        setIsGeneratingVoice(true);
        setVoiceStatusMsg(null);
        setQuotaError('');
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const resp = await fetch('/api/news-card/ai-voice', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: JSON.stringify({
                    text: voiceScript || headline,
                    voice_preset: voicePreset,
                }),
            });
            const data = await resp.json().catch(() => null);
            if (resp.status === 401) {
                router.visit('/login?redirect=/news-card/video');
                return;
            }
            if (resp.status === 403 && data?.requires_pack) {
                setQuotaError(data.message);
                return;
            }
            if (data?.success && data.audio_url) {
                setCloudAudioUrl(data.audio_url);
                if (typeof data.remaining_voices === 'number') {
                    setVoicesLeft(data.remaining_voices);
                }
                setVoiceStatusMsg(data.message || 'AI বাংলা ভয়েস MP3 প্রস্তুত হয়েছে!');
            } else {
                setVoiceStatusMsg(data?.message || 'ক্লাউড TTS পাওয়া যায়নি—ব্রাউজার ভয়েস প্রিভিউ শোনানো হচ্ছে।');
                handleSpeakPreview();
            }
        } catch {
            setVoiceStatusMsg('ভয়েস জেনারেট করতে সংযোগ সমস্যা হয়েছে।');
        } finally {
            setIsGeneratingVoice(false);
        }
    };

    const handleGenerateReel = async () => {
        setQuotaError('');
        if (!quota.isAuthenticated) {
            router.visit('/login?redirect=/news-card/video');
            return;
        }
        if (!quota.isAdmin && reelsLeft <= 0) {
            setQuotaError('আপনার রিল ভিডিও তৈরির ক্রেডিট শেষ হয়ে গেছে! নতুন রিল প্যাক কিনুন অথবা PRO প্ল্যান নিন।');
            return;
        }

        const canvas = canvasRef.current;
        if (!canvas || typeof MediaRecorder === 'undefined') {
            toast.error('Your browser does not support client-side video recording.');
            return;
        }

        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const consumeResp = await fetch('/api/news-card/consume-reel', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({}),
            });
            const consumeData = await consumeResp.json().catch(() => ({}));
            if (!consumeResp.ok || !consumeData?.success) {
                if (consumeResp.status === 401) {
                    router.visit('/login?redirect=/news-card/video');
                    return;
                }
                setQuotaError(consumeData?.message || 'আপনার রিল ভিডিও ক্রেডিট শেষ হয়ে গেছে। নতুন রিল প্যাক কিনুন।');
                return;
            }
            if (typeof consumeData.remaining_reels === 'number') {
                setReelsLeft(consumeData.remaining_reels);
            }
        } catch {
            setQuotaError('সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন।');
            return;
        }

        setIsRecording(true);
        setProgress(0);
        setVideoUrl(null);

        const stream = canvas.captureStream(30);
        let audioEl: HTMLAudioElement | null = null;
        let audioCtx: AudioContext | null = null;

        const chosenAudioSrc =
            voiceMode === 'ai' && cloudAudioUrl
                ? cloudAudioUrl
                : voiceMode === 'record' && recordedAudioUrl
                    ? recordedAudioUrl
                    : audioFile
                        ? URL.createObjectURL(audioFile)
                        : null;

        if (chosenAudioSrc) {
            try {
                audioEl = new Audio(chosenAudioSrc);
                audioEl.crossOrigin = 'anonymous';
                const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                if (AudioCtx) {
                    audioCtx = new AudioCtx();
                    const source = audioCtx.createMediaElementSource(audioEl);
                    const dest = audioCtx.createMediaStreamDestination();
                    source.connect(dest);
                    source.connect(audioCtx.destination);
                    dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
                }
                audioEl.play().catch(() => {});
            } catch {
                audioEl?.play().catch(() => {});
            }
        } else if (voiceMode === 'ai') {
            handleSpeakPreview();
        }

        const hasAudioTrack = stream.getAudioTracks().length > 0;
        const preferredMime = hasAudioTrack
            ? (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm')
            : (MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm');
        const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
        const chunks: Blob[] = [];
        recorder.ondataavailable = (e) => {
            if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => {
            if (audioEl) audioEl.pause();
            if (audioCtx) audioCtx.close().catch(() => {});
            const blob = new Blob(chunks, { type: 'video/webm' });
            setVideoUrl(URL.createObjectURL(blob));
            setIsRecording(false);
            setProgress(100);
        };

        recorder.start();
        const totalMs = durationSec * 1000;
        const startTime = performance.now();
        const ctx = canvas.getContext('2d');

        const step = (now: number) => {
            const elapsed = now - startTime;
            const t = Math.min(1, elapsed / totalMs);
            if (ctx) drawReelFrame(ctx, t);
            setProgress(Math.round(t * 100));
            if (t < 1) {
                requestAnimationFrame(step);
            } else {
                recorder.stop();
            }
        };
        requestAnimationFrame(step);
    };

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'ভিডিও নিউজ ও রিল স্টুডিও' : 'Video News & Reel Studio'} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                <Video className="w-5 h-5" />
                            </div>
                            <div>
                                <h1 className="text-xl font-extrabold text-slate-900">ভিডিও নিউজ ও রিল স্টুডিও</h1>
                                <p className="text-xs text-slate-500">৯টি রিল স্টাইল, AI কণ্ঠ/ভয়েস রেকর্ড ও AI স্ক্রিপ্ট জেনারেটর</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                            {quota.isAdmin ? (
                                <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold inline-flex items-center gap-1">
                                    <Crown className="w-3.5 h-3.5" /> অ্যাডমিন আনলিমিটেড
                                </span>
                            ) : quota.isAuthenticated ? (
                                <>
                                    <span className={`px-3 py-1.5 rounded-xl border font-bold ${reelsLeft > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                                        বাকি রিল: {reelsLeft}টি · কণ্ঠ: {voicesLeft}টি
                                    </span>
                                    <Link
                                        href="/news-card/buy-pack?kind=reel"
                                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black"
                                    >
                                        + প্যাক কিনুন
                                    </Link>
                                </>
                            ) : (
                                <Link
                                    href="/login?redirect=/news-card/video"
                                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black inline-flex items-center gap-1"
                                >
                                    <Lock className="w-3.5 h-3.5" /> লগইন করুন
                                </Link>
                            )}
                        </div>
                    </div>

                    {quotaError && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                            <span>{quotaError}</span>
                            <div className="flex items-center gap-2">
                                <Link href="/news-card/buy-pack?kind=reel" className="px-3 py-1 rounded-xl bg-rose-600 text-white font-extrabold">
                                    রিল প্যাক কিনুন
                                </Link>
                                <Link href="/pricing" className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-extrabold">
                                    PRO প্ল্যান দেখুন
                                </Link>
                            </div>
                        </div>
                    )}

                    {/* Voice Mode Selector */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-700 block">ভয়েস মোড নির্বাচন করুন</label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {([
                                { id: 'ai', label: 'AI কণ্ঠ' },
                                { id: 'record', label: 'কণ্ঠ রেকর্ড' },
                                { id: 'video', label: 'ভিডিওর কথা' },
                                { id: 'music_only', label: 'শুধু মিউজিক' },
                            ] as const).map((vm) => (
                                <button
                                    key={vm.id}
                                    type="button"
                                    onClick={() => setVoiceMode(vm.id)}
                                    className={`py-2 px-3 rounded-xl border text-xs font-bold ${voiceMode === vm.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                                >
                                    {vm.label}
                                </button>
                            ))}
                        </div>

                        {voiceMode === 'ai' && (
                            <select value={voicePreset} onChange={(e) => setVoicePreset(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                                {VOICE_PRESETS.map((vp) => <option key={vp} value={vp}>{vp}</option>)}
                            </select>
                        )}

                        {voiceMode === 'record' && (
                            <div className="flex items-center gap-3 p-3 rounded-xl bg-rose-50 border border-rose-200">
                                <button
                                    type="button"
                                    onClick={toggleMicRecord}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 ${isMicRecording ? 'bg-slate-900' : 'bg-rose-600'}`}
                                >
                                    {isMicRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                                    <span>{isMicRecording ? 'রেকর্ড থামান' : 'ভয়েস রেকর্ড শুরু করুন'}</span>
                                </button>
                                {recordedAudioUrl && <audio src={recordedAudioUrl} controls className="h-8 flex-1" />}
                            </div>
                        )}
                    </div>

                    {/* Headline & AI Script */}
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-slate-700 block mb-1">ভিডিও শিরোনাম</label>
                            <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full rounded-xl border-slate-200 text-sm font-bold" />
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-bold text-slate-700">AI যা পড়বে (৬০–১২০ শব্দ)</label>
                                <div className="flex gap-1.5">
                                    <button type="button" disabled={isGeneratingScript} onClick={() => handleAiScript('expand')} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100">
                                        {isGeneratingScript ? '...' : '✨ AI দিয়ে লিখুন'}
                                    </button>
                                    <button type="button" disabled={isGeneratingScript} onClick={() => handleAiScript('shorten')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200">
                                        ছোট করুন
                                    </button>
                                </div>
                            </div>
                            <textarea rows={3} value={voiceScript} onChange={(e) => setVoiceScript(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        </div>
                    </div>

                    {/* 9 Reel Styles */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-700 block">কার্ড স্টাইল (৯টি প্রিসেট)</label>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                            {REEL_STYLES.map((st) => (
                                <button
                                    key={st.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedStyle(st.id);
                                        setAccentColor(st.header);
                                    }}
                                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${selectedStyle === st.id ? 'bg-brand-600 text-white border-brand-600' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                                >
                                    {st.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input type="text" placeholder="প্রতিষ্ঠান" value={orgName} onChange={(e) => setOrgName(e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                        <input type="text" placeholder="লোকেশন (ঢাকা)" value={locationLabel} onChange={(e) => setLocationLabel(e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                        <select value={durationSec} onChange={(e) => setDurationSec(Number(e.target.value) as any)} className="rounded-xl border-slate-200 text-xs font-bold">
                            <option value={8}>৮ সেকেন্ড</option>
                            <option value={10}>১০ সেকেন্ড</option>
                            <option value={12}>১২ সেকেন্ড</option>
                            <option value={15}>১৫ সেকেন্ড</option>
                        </select>
                    </div>

                    <input type="text" placeholder="নিচের টিকার টেক্সট..." value={tickerText} onChange={(e) => setTickerText(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer">
                            <Upload className="w-4 h-4 text-brand-600" />
                            <span>{photo ? 'ছবি পরিবর্তন করুন' : 'ব্যাকগ্রাউন্ড ছবি দিন'}</span>
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhoto(e.target.files?.[0])} />
                        </label>
                        <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer">
                            <Volume2 className="w-4 h-4 text-brand-600" />
                            <span>{audioFile ? audioFile.name : 'মিউজিক / অডিও (ঐচ্ছিক)'}</span>
                            <input type="file" accept="audio/*" className="hidden" onChange={(e) => setAudioFile(e.target.files?.[0] || null)} />
                        </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <button type="button" onClick={handleSpeakPreview} className="text-xs font-bold text-brand-600 hover:underline flex items-center gap-1">
                            <Play className="w-3.5 h-3.5" /> ব্রাউজার ভয়েস প্রিভিউ শুনুন
                        </button>
                        {voiceMode === 'ai' && (
                            <button
                                type="button"
                                onClick={handleGenerateCloudVoice}
                                disabled={isGeneratingVoice}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs disabled:opacity-60"
                            >
                                {isGeneratingVoice ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                                <span>{isGeneratingVoice ? 'MP3 তৈরি হচ্ছে...' : '🔊 ক্লাউড AI ভয়েস MP3 তৈরি করুন'}</span>
                            </button>
                        )}
                    </div>

                    {voiceStatusMsg && (
                        <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs space-y-2">
                            <p className="font-bold">{voiceStatusMsg}</p>
                            {cloudAudioUrl && <audio src={cloudAudioUrl} controls className="w-full h-8" />}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={handleGenerateReel}
                            disabled={isRecording}
                            className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                        >
                            {isRecording ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                            <span>{isRecording ? `তৈরি হচ্ছে... ${progress}%` : 'ব্রাউজার ভিডিও (WEBM)'}</span>
                        </button>
                        <button
                            type="button"
                            disabled={isRenderingMp4}
                            onClick={async () => {
                                if (!canvasRef.current) return;
                                setIsRenderingMp4(true);
                                setMp4Error(null);
                                try {
                                    const dataUrl = canvasRef.current.toDataURL('image/png');
                                    const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || '';
                                    const resp = await fetch('/news-card/video/render-mp4', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                                        body: JSON.stringify({
                                            image_data_url: dataUrl,
                                            audio_url: cloudAudioUrl || undefined,
                                            duration_sec: durationSec,
                                        }),
                                    });
                                    const json = await resp.json();
                                    if (json.ok && json.url) {
                                        setMp4Url(json.url);
                                    } else {
                                        setMp4Error(json.message || 'MP4 রেন্ডার করা যায়নি।');
                                    }
                                } catch {
                                    setMp4Error('MP4 সার্ভারে সংযোগ ব্যর্থ হয়েছে।');
                                } finally {
                                    setIsRenderingMp4(false);
                                }
                            }}
                            className="w-full py-3.5 rounded-2xl emerald-gradient text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                        >
                            {isRenderingMp4 ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                            <span>{isRenderingMp4 ? 'HD MP4 রেন্ডার হচ্ছে...' : 'HD MP4 রিলস (iPhone/Shorts)'}</span>
                        </button>
                    </div>

                    {mp4Error && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                            {mp4Error}
                        </div>
                    )}

                    {mp4Url && (
                        <div className="p-4 rounded-2xl bg-brand-50 border border-emerald-200 space-y-3">
                            <div className="text-xs font-black text-brand-800">✅ H.264 MP4 রিলস প্রস্তুত (iPhone, Facebook Reels ও YouTube Shorts)</div>
                            <video src={mp4Url} controls className="w-full max-h-80 rounded-xl bg-black" />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <a href={mp4Url} download="atrbd-news-reel.mp4" className="py-2.5 px-3 rounded-xl emerald-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
                                    <Download className="w-4 h-4" />
                                    <span>HD MP4 ডাউনলোড</span>
                                </a>
                                <Link
                                    href={`/social-automation?tab=compose&media_type=reel&media_url=${encodeURIComponent(mp4Url)}&title=${encodeURIComponent(headline)}&caption=${encodeURIComponent(voiceScript || headline)}`}
                                    className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                                >
                                    <Share2 className="w-4 h-4" />
                                    <span>FB Reels / YouTube Shorts পোস্ট</span>
                                </Link>
                            </div>
                        </div>
                    )}

                    {videoUrl && (
                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                            <video src={videoUrl} controls className="w-full max-h-80 rounded-xl bg-black" />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <a href={videoUrl} download="atrbd-news-reel.webm" className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                                    <Download className="w-4 h-4" />
                                    <span>রিল ডাউনলোড (WEBM)</span>
                                </a>
                                <Link
                                    href={`/social-automation?tab=compose&media_type=reel&title=${encodeURIComponent(headline)}&caption=${encodeURIComponent(voiceScript || headline)}`}
                                    className="py-2.5 px-3 rounded-xl emerald-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                                >
                                    <Share2 className="w-4 h-4" />
                                    <span>ফেসবুক রিলে পোস্ট / শিডিউল</span>
                                </Link>
                            </div>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col items-center">
                    <p className="text-xs font-bold text-slate-500 mb-3">9:16 Reel Canvas Preview ({activeStyle.label})</p>
                    <canvas ref={canvasRef} className="max-h-[540px] w-auto rounded-2xl shadow-lg bg-black" />
                </div>
            </div>
        </MainLayout>
    );
}
