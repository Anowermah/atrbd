import React, { useState, useRef, useEffect } from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Sparkles,
    Send,
    RefreshCw,
    ArrowRight,
    Check,
    Copy,
    Layers,
    Newspaper,
    MessageSquareText,
    Package,
    Wand2,
    Cpu,
    ExternalLink,
} from 'lucide-react';
import AiFrameMiniStudio from '@/Components/AiFrameMiniStudio';

interface Props {
    categories: any[];
    featuredCampaigns: any[];
    aiSettings: {
        bot_name: string;
        bot_name_bn: string;
        welcome_bn?: string;
        welcome_en?: string;
        suggestions: string[];
        auto_center?: boolean;
        caption_enabled?: boolean;
        headline_enabled?: boolean;
        bg_removal_enabled?: boolean;
        gemini_configured?: boolean;
        provider_name?: string;
        daily_limit?: number;
        remaining_today?: number;
    };
}

interface ActionCard {
    label: string;
    desc: string;
    href: string;
}

interface ChatMessage {
    id: string;
    sender: 'bot' | 'user';
    text: string;
    timestamp: string;
    campaigns?: any[];
    resources?: any[];
    actions?: ActionCard[];
    promptForUpload?: boolean;
    selectedCampaign?: any;
}

const CAPTION_OCCASIONS = [
    'জন্মদিনের শুভেচ্ছা',
    'ঈদ মোবারক',
    'মাহফিল ও ইসলামিক অনুষ্ঠান',
    'বিজয় ও জাতীয় দিবস',
    'ব্যবসা ও প্রোমোশনাল অফার',
    'বিবাহ ও পারিবারিক অনুষ্ঠান',
    'রাজনৈতিক ও সামাজিক শুভেচ্ছা',
];

export default function AiStudioIndex({ categories, featuredCampaigns, aiSettings }: Props) {
    const { language } = useLanguage();

    const botName = language === 'bn' ? (aiSettings.bot_name_bn || 'এটিআর বিডি এআই') : (aiSettings.bot_name || 'ATRBD AI');
    const welcomeText = language === 'bn'
        ? (aiSettings.welcome_bn || 'স্বাগতম! আপনি কী ধরণের ফ্রেম, নিউজ কার্ড, ক্যাপশন বা ডিজাইন রিসোর্স খুঁজছেন? আমাকে জানান!')
        : (aiSettings.welcome_en || 'Welcome! What frame, news card, caption, or design resource are you looking for?');

    const [studioTab, setStudioTab] = useState<'chat' | 'caption' | 'headline'>('chat');
    const [remainingToday, setRemainingToday] = useState<number>(aiSettings.remaining_today ?? 30);

    // Tab 1: Smart Chat + Frame Mini Studio
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: 'init-1',
            sender: 'bot',
            text: welcomeText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
    ]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [userPhotoFile, setUserPhotoFile] = useState<File | null>(null);
    const [userPhotoPreview, setUserPhotoPreview] = useState<string>('');
    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    // Tab 2: Caption & Poster Copy Generator
    const [captionOccasion, setCaptionOccasion] = useState(CAPTION_OCCASIONS[0]);
    const [captionTopic, setCaptionTopic] = useState('');
    const [captionTone, setCaptionTone] = useState<'warm' | 'formal' | 'promotional' | 'islamic' | 'patriotic'>('warm');
    const [captionLang, setCaptionLang] = useState<'bn' | 'en'>('bn');
    const [captionLoading, setCaptionLoading] = useState(false);
    const [captions, setCaptions] = useState<string[]>([]);
    const [captionError, setCaptionError] = useState<string | null>(null);
    const [copiedIdx, setCopiedIdx] = useState<string | null>(null);

    // Tab 3: News Card Headline AI
    const [newsText, setNewsText] = useState('');
    const [headlineStyle, setHeadlineStyle] = useState<'breaking' | 'formal' | 'viral'>('breaking');
    const [headlineLoading, setHeadlineLoading] = useState(false);
    const [headlines, setHeadlines] = useState<{ headline: string; subtitle: string }[]>([]);
    const [headlineError, setHeadlineError] = useState<string | null>(null);

    useEffect(() => {
        if (studioTab === 'chat') {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, studioTab]);

    const csrfToken = () => (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';

    const copyText = (text: string, key: string) => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setCopiedIdx(key);
        setTimeout(() => setCopiedIdx(null), 1800);
    };

    const handleSendMessage = async (userText: string) => {
        const query = userText.trim();
        if (!query || isLoading) return;

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setMessages((prev) => [...prev, { id: 'u-' + Date.now(), sender: 'user', text: query, timestamp: time }]);
        setInputValue('');
        setIsLoading(true);

        try {
            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({
                    message: query,
                    history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
                }),
            });

            const data = await res.json().catch(() => null);
            if (!res.ok) {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: 'err-' + Date.now(),
                        sender: 'bot',
                        text: data?.reply || data?.message || 'দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যায়নি।',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
                return;
            }

            if (typeof data?.remaining_today === 'number') {
                setRemainingToday(data.remaining_today);
            }

            setMessages((prev) => [
                ...prev,
                {
                    id: 'b-' + Date.now(),
                    sender: 'bot',
                    text: data.reply,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    campaigns: data.campaigns?.length ? data.campaigns : (featuredCampaigns || []).slice(0, 4),
                    resources: data.resources || [],
                    actions: data.actions || [],
                },
            ]);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: 'b-fb-' + Date.now(),
                    sender: 'bot',
                    text: 'জনপ্রিয় ফ্রেমগুলো নিচে দেওয়া হলো—যেকোনোটিতে ট্যাপ করে আপনার ছবি যুক্ত করুন:',
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    campaigns: (featuredCampaigns || []).slice(0, 4),
                },
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectCampaign = (campaign: any) => {
        setUserPhotoFile(null);
        setUserPhotoPreview('');
        const title = language === 'bn' && campaign.title_bn ? campaign.title_bn : campaign.title;
        setMessages((prev) => [
            ...prev,
            {
                id: 'p-' + Date.now(),
                sender: 'bot',
                text: `দারুণ পছন্দ! "${title}" ফ্রেমটি নিচে ওপেন হয়েছে—আপনার ছবি আপলোড করে পজিশন ঠিক করে HD ডাউনলোড করুন:`,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                promptForUpload: true,
                selectedCampaign: campaign,
            },
        ]);
    };

    const handleGenerateCaptions = async (e: React.FormEvent) => {
        e.preventDefault();
        setCaptionError(null);
        setCaptionLoading(true);
        try {
            const res = await fetch('/api/ai/caption', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({
                    occasion: captionOccasion,
                    topic: captionTopic,
                    tone: captionTone,
                    language: captionLang,
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success) {
                setCaptionError(data?.message || 'ক্যাপশন তৈরি করা যায়নি।');
                return;
            }
            setCaptions(data.captions || []);
            if (typeof data.remaining_today === 'number') {
                setRemainingToday(data.remaining_today);
            }
        } catch {
            setCaptionError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
        } finally {
            setCaptionLoading(false);
        }
    };

    const handleGenerateHeadlines = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newsText.trim().length < 6) {
            setHeadlineError('অনুগ্রহ করে খবরের বিষয় বা মূল অংশ লিখুন।');
            return;
        }
        setHeadlineError(null);
        setHeadlineLoading(true);
        try {
            const res = await fetch('/api/ai/headline', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({
                    news_text: newsText,
                    style: headlineStyle,
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success) {
                setHeadlineError(data?.message || 'হেডলাইন তৈরি করা যায়নি।');
                return;
            }
            setHeadlines(data.items || []);
            if (typeof data.remaining_today === 'number') {
                setRemainingToday(data.remaining_today);
            }
        } catch {
            setHeadlineError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
        } finally {
            setHeadlineLoading(false);
        }
    };

    return (
        <MainLayout>
            <Head title={`${botName} স্টুডিও | ATRBD`} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Unified Emerald Hero Banner */}
                <div className="rounded-[26px] emerald-gradient p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25">
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                {botName} স্টুডিও
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25">
                                <Cpu className="w-3.5 h-3.5 text-emerald-200" />
                                {aiSettings.provider_name || (aiSettings.gemini_configured ? 'Gemini AI সক্রিয়' : 'স্মার্ট বাংলা AI ইঞ্জিন')}
                            </span>
                            {remainingToday < 9000 && (
                                <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30">
                                    আজকে বাকি: {remainingToday} বার
                                </span>
                            )}
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            ফ্রেম, বাংলা ক্যাপশন ও নিউজ হেডলাইন — একসাথে AI দিয়ে তৈরি করুন
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
                            চ্যাট করে মুহূর্তেই পছন্দের ফ্রেম খুঁজে নিন, ১ ক্লিকে আকর্ষণীয় বাংলা পোস্টার ক্যাপশন লিখুন অথবা খবরের জন্য ভাইরাল নিউজ কার্ড শিরোনাম তৈরি করুন।
                        </p>
                    </div>

                    <div className="inline-flex flex-wrap gap-1.5 bg-white/15 p-1.5 rounded-2xl border border-white/20 shrink-0 self-start">
                        <button
                            type="button"
                            onClick={() => setStudioTab('chat')}
                            className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                                studioTab === 'chat' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                            }`}
                        >
                            <Layers className="w-4 h-4" /> ফ্রেম ও ডিজাইন চ্যাট
                        </button>
                        {aiSettings.caption_enabled !== false && (
                            <button
                                type="button"
                                onClick={() => setStudioTab('caption')}
                                className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                                    studioTab === 'caption' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                                }`}
                            >
                                <MessageSquareText className="w-4 h-4" /> ক্যাপশন AI
                            </button>
                        )}
                        {aiSettings.headline_enabled !== false && (
                            <button
                                type="button"
                                onClick={() => setStudioTab('headline')}
                                className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                                    studioTab === 'headline' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                                }`}
                            >
                                <Newspaper className="w-4 h-4" /> নিউজ হেডলাইন AI
                            </button>
                        )}
                    </div>
                </div>

                {/* TAB 1: SMART FRAME & DESIGN CHAT */}
                {studioTab === 'chat' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-8 bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden flex flex-col h-[640px]">
                            <div className="px-5 py-3.5 border-b border-emerald-50 bg-brand-50/40 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl emerald-gradient text-white flex items-center justify-center shadow-sm">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-black text-slate-900">{botName}</div>
                                        <div className="text-[11px] text-brand-700 font-semibold">ফ্রেম, রিসোর্স ও সাপোর্ট সহকারী</div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setMessages([
                                            {
                                                id: 'reset-' + Date.now(),
                                                sender: 'bot',
                                                text: welcomeText,
                                                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                            },
                                        ])
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-xs font-bold text-slate-600 hover:text-brand-700"
                                >
                                    <RefreshCw className="w-3.5 h-3.5" /> নতুন চ্যাট
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#f9fdfb]">
                                {messages.map((msg) => (
                                    <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-2`}>
                                        <div
                                            className={`max-w-[88%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                                                msg.sender === 'user'
                                                    ? 'emerald-gradient text-white rounded-br-sm font-semibold shadow-sm'
                                                    : 'bg-white border border-emerald-100 text-slate-800 rounded-bl-sm shadow-2xs'
                                            }`}
                                        >
                                            {msg.text}
                                        </div>

                                        {/* Smart 1-Click Tool Action Cards */}
                                        {msg.actions && msg.actions.length > 0 && (
                                            <div className="flex flex-wrap gap-2 max-w-full">
                                                {msg.actions.map((act) => (
                                                    <Link
                                                        key={act.href}
                                                        href={act.href}
                                                        className="px-3.5 py-2 rounded-2xl bg-emerald-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 transition-all inline-flex items-center gap-2 text-xs font-extrabold shadow-2xs"
                                                    >
                                                        <Wand2 className="w-3.5 h-3.5" />
                                                        <span>{act.label}</span>
                                                        <ArrowRight className="w-3.5 h-3.5" />
                                                    </Link>
                                                ))}
                                            </div>
                                        )}

                                        {/* Matching Frames */}
                                        {msg.campaigns && msg.campaigns.length > 0 && (
                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full max-w-xl">
                                                {msg.campaigns.map((c: any) => (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => handleSelectCampaign(c)}
                                                        className="group text-left bg-white rounded-2xl border border-emerald-100 hover:border-brand-500 p-2 shadow-2xs hover:shadow-md transition-all"
                                                    >
                                                        <div className="aspect-square rounded-xl overflow-hidden bg-emerald-50/40 mb-1.5">
                                                            <img
                                                                src={c.thumbnail_url || c.frame_url}
                                                                alt={c.title}
                                                                className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                                                            />
                                                        </div>
                                                        <div className="text-[11px] font-extrabold text-slate-900 truncate">
                                                            {language === 'bn' && c.title_bn ? c.title_bn : c.title}
                                                        </div>
                                                        <div className="text-[10px] font-bold text-brand-700 mt-0.5">ছবি বসান →</div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {/* Matching Design Resources */}
                                        {msg.resources && msg.resources.length > 0 && (
                                            <div className="w-full max-w-xl space-y-1.5">
                                                <div className="text-[11px] font-black text-slate-500 flex items-center gap-1">
                                                    <Package className="w-3.5 h-3.5 text-brand-600" /> ম্যাচিং ডিজাইন রিসোর্স:
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                    {msg.resources.map((res: any) => (
                                                        <Link
                                                            key={res.id}
                                                            href="/design-resources"
                                                            className="p-2.5 rounded-xl bg-white border border-emerald-100 hover:border-brand-400 text-xs flex items-center justify-between gap-2"
                                                        >
                                                            <span className="font-bold text-slate-800 truncate">{res.title_bn || res.title}</span>
                                                            <span className="px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 text-[10px] font-black shrink-0">
                                                                {res.is_premium ? `৳${Math.round(Number(res.price || 0))}` : 'Free'}
                                                            </span>
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Built-in Live Mini Studio */}
                                        {msg.promptForUpload && msg.selectedCampaign && (
                                            <div className="w-full max-w-xl bg-white rounded-2xl border border-emerald-200 p-3 shadow-sm">
                                                <AiFrameMiniStudio
                                                    campaign={msg.selectedCampaign}
                                                    userPhotoFile={userPhotoFile}
                                                    userPhotoUrl={userPhotoPreview}
                                                    onPhotoChange={(file: File) => {
                                                        setUserPhotoFile(file);
                                                        setUserPhotoPreview(URL.createObjectURL(file));
                                                    }}
                                                    language={language}
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {isLoading && (
                                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white border border-emerald-100 text-xs font-bold text-brand-700">
                                        <Sparkles className="w-4 h-4 animate-spin" />
                                        <span>{botName} উত্তর তৈরি করছে...</span>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            {aiSettings.suggestions.length > 0 && (
                                <div className="px-4 py-2 border-t border-emerald-50 bg-white flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                                    {aiSettings.suggestions.map((chip, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handleSendMessage(chip)}
                                            className="px-3 py-1 rounded-full bg-brand-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 text-[11px] font-bold whitespace-nowrap transition-colors"
                                        >
                                            ✨ {chip}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSendMessage(inputValue);
                                }}
                                className="p-3 bg-white border-t border-emerald-100 flex items-center gap-2"
                            >
                                <input
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    placeholder="কী ফ্রেম, পোস্টার বা সাহায্য লাগবে লিখুন..."
                                    className="flex-1 rounded-full border-emerald-200 focus:border-brand-600 focus:ring-brand-600 text-xs sm:text-sm px-4 py-2.5"
                                />
                                <button
                                    type="submit"
                                    disabled={isLoading || !inputValue.trim()}
                                    className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">পাঠান</span>
                                </button>
                            </form>
                        </div>

                        {/* Right Sidebar: Quick Categories & Featured Frames */}
                        <div className="lg:col-span-4 space-y-5">
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <h3 className="text-sm font-black text-slate-900">ক্যাটাগরি অনুযায়ী খুঁজুন</h3>
                                <div className="flex flex-wrap gap-1.5">
                                    {categories.slice(0, 12).map((cat) => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => handleSendMessage(cat.name_bn || cat.name)}
                                            className="px-3 py-1.5 rounded-full bg-brand-50/70 hover:bg-brand-600 text-slate-700 hover:text-white border border-emerald-100 text-xs font-bold transition-colors"
                                        >
                                            {cat.name_bn || cat.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-black text-slate-900">জনপ্রিয় ফ্রেমসমূহ</h3>
                                    <Link href="/explore" className="text-xs font-extrabold text-brand-700 hover:underline">
                                        সব দেখুন →
                                    </Link>
                                </div>
                                <div className="grid grid-cols-2 gap-2.5">
                                    {featuredCampaigns.slice(0, 4).map((c) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => handleSelectCampaign(c)}
                                            className="text-left p-2 rounded-2xl bg-[#f9fdfb] hover:bg-white border border-emerald-100 hover:border-brand-400 transition-all"
                                        >
                                            <img
                                                src={c.thumbnail_url || c.frame_url}
                                                alt={c.title}
                                                className="w-full aspect-square object-contain rounded-xl mb-1.5"
                                            />
                                            <div className="text-[11px] font-bold text-slate-800 truncate">{c.title_bn || c.title}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: BANGLA CAPTION & POSTER TEXT AI */}
                {studioTab === 'caption' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <form
                            onSubmit={handleGenerateCaptions}
                            className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs"
                        >
                            <div>
                                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <MessageSquareText className="w-4 h-4 text-brand-600" /> বাংলা ক্যাপশন ও পোস্টার টেক্সট AI
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    ফ্রেম বা পোস্টারের সাথে শেয়ার করার জন্য ৩টি রেডি ক্যাপশন ও হ্যাশট্যাগ ১ ক্লিকে তৈরি করুন।
                                </p>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1.5">উপলক্ষ বেছে নিন</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {CAPTION_OCCASIONS.map((occ) => (
                                        <button
                                            key={occ}
                                            type="button"
                                            onClick={() => setCaptionOccasion(occ)}
                                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                                                captionOccasion === occ
                                                    ? 'emerald-gradient text-white border-transparent shadow-xs'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-400'
                                            }`}
                                        >
                                            {occ}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ধরন (Tone)</label>
                                    <select
                                        value={captionTone}
                                        onChange={(e) => setCaptionTone(e.target.value as any)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="warm">আন্তরিক ও শুভেচ্ছা</option>
                                        <option value="formal">অফিশিয়াল / গম্ভীর</option>
                                        <option value="promotional">ব্যবসায়িক ও অফার</option>
                                        <option value="islamic">ইসলামিক ও দোয়া</option>
                                        <option value="patriotic">দেশপ্রেমমূলক</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ভাষা</label>
                                    <select
                                        value={captionLang}
                                        onChange={(e) => setCaptionLang(e.target.value as any)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="bn">বাংলা</option>
                                        <option value="en">English</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">অতিরিক্ত তথ্য (নাম, তারিখ বা বিস্তারিত — ঐচ্ছিক)</label>
                                <textarea
                                    rows={3}
                                    value={captionTopic}
                                    onChange={(e) => setCaptionTopic(e.target.value)}
                                    placeholder="যেমন: বন্ধু রাকিবের জন্মদিন, অথবা ঈদ উপলক্ষে আমাদের দোকানে ৩০% ছাড়..."
                                    className="w-full rounded-2xl border-slate-200 text-xs"
                                />
                            </div>

                            {captionError && (
                                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{captionError}</div>
                            )}

                            <button
                                type="submit"
                                disabled={captionLoading}
                                className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50 inline-flex items-center justify-center gap-2"
                            >
                                <Sparkles className={`w-4 h-4 ${captionLoading ? 'animate-spin' : ''}`} />
                                <span>{captionLoading ? 'ক্যাপশন তৈরি হচ্ছে...' : '৩টি ক্যাপশন তৈরি করুন'}</span>
                            </button>
                        </form>

                        <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                            <h3 className="text-sm font-black text-slate-900">তৈরি হওয়া ক্যাপশনসমূহ</h3>
                            {captions.length === 0 ? (
                                <div className="p-10 text-center text-xs text-slate-400 border border-dashed border-emerald-200 rounded-2xl">
                                    বামদিক থেকে উপলক্ষ বেছে নিয়ে "৩টি ক্যাপশন তৈরি করুন" বাটনে ক্লিক করুন।
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {captions.map((cap, idx) => (
                                        <div key={idx} className="p-4 rounded-2xl bg-[#f9fdfb] border border-emerald-100 space-y-2.5">
                                            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">{cap}</p>
                                            <div className="flex justify-end">
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(cap, `cap-${idx}`)}
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200 text-[11px] font-extrabold transition-colors"
                                                >
                                                    {copiedIdx === `cap-${idx}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                                    <span>{copiedIdx === `cap-${idx}` ? 'কপি হয়েছে!' : 'ক্যাপশন কপি করুন'}</span>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 3: NEWS CARD HEADLINE AI */}
                {studioTab === 'headline' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <form
                            onSubmit={handleGenerateHeadlines}
                            className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs"
                        >
                            <div>
                                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Newspaper className="w-4 h-4 text-brand-600" /> নিউজ কার্ড হেডলাইন AI রাইটার
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    খবরের মূল অংশ পেস্ট করুন—AI ফটো কার্ডের জন্য আকর্ষণীয় ২ লাইনের বাংলা শিরোনাম ও সাবটাইটেল বানিয়ে দেবে।
                                </p>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">হেডলাইন স্টাইল</label>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {([
                                        { id: 'breaking', label: 'ব্রেকিং নিউজ' },
                                        { id: 'formal', label: 'পত্রিকা স্টাইল' },
                                        { id: 'viral', label: 'সোশ্যাল ভাইরাল' },
                                    ] as const).map((st) => (
                                        <button
                                            key={st.id}
                                            type="button"
                                            onClick={() => setHeadlineStyle(st.id)}
                                            className={`py-2 rounded-xl text-[11px] font-extrabold border ${
                                                headlineStyle === st.id
                                                    ? 'emerald-gradient text-white border-transparent'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                                            }`}
                                        >
                                            {st.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">খবরের মূল অংশ বা বিষয় লিখুন *</label>
                                <textarea
                                    rows={6}
                                    required
                                    value={newsText}
                                    onChange={(e) => setNewsText(e.target.value)}
                                    placeholder="এখানে খবরের সংক্ষিপ্ত বিবরণ বা লিংকের টেক্সট পেস্ট করুন..."
                                    className="w-full rounded-2xl border-slate-200 text-xs"
                                />
                            </div>

                            {headlineError && (
                                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{headlineError}</div>
                            )}

                            <button
                                type="submit"
                                disabled={headlineLoading}
                                className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50 inline-flex items-center justify-center gap-2"
                            >
                                <Sparkles className={`w-4 h-4 ${headlineLoading ? 'animate-spin' : ''}`} />
                                <span>{headlineLoading ? 'হেডলাইন তৈরি হচ্ছে...' : 'নিউজ হেডলাইন তৈরি করুন'}</span>
                            </button>
                        </form>

                        <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-900">প্রস্তুতকৃত নিউজ কার্ড শিরোনাম</h3>
                                <Link href="/news-card/maker" className="text-xs font-extrabold text-brand-700 hover:underline inline-flex items-center gap-1">
                                    নিউজ কার্ড মেকার <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                            {headlines.length === 0 ? (
                                <div className="p-10 text-center text-xs text-slate-400 border border-dashed border-emerald-200 rounded-2xl">
                                    বামদিকে খবরের টেক্সট লিখে বাটনে ক্লিক করলে ৩টি প্রফেশনাল শিরোনাম এখানে দেখাবে।
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {headlines.map((item, idx) => (
                                        <div key={idx} className="p-4 rounded-2xl bg-[#f9fdfb] border border-emerald-100 space-y-2">
                                            <div className="text-sm sm:text-base font-black text-slate-900">{item.headline}</div>
                                            {item.subtitle && <p className="text-xs text-slate-600">{item.subtitle}</p>}
                                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(`${item.headline}\n${item.subtitle}`, `hl-${idx}`)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-brand-700 text-[11px] font-extrabold hover:bg-brand-50"
                                                >
                                                    {copiedIdx === `hl-${idx}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                                    <span>{copiedIdx === `hl-${idx}` ? 'কপি হয়েছে!' : 'কপি করুন'}</span>
                                                </button>
                                                <Link
                                                    href={`/news-card/maker?headline=${encodeURIComponent(item.headline)}`}
                                                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold shadow-xs"
                                                >
                                                    <span>নিউজ কার্ড বানান</span>
                                                    <ArrowRight className="w-3.5 h-3.5" />
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
