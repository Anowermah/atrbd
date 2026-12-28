import React, { useState, useRef, useEffect } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { BANGLA_FONT_OPTIONS, getFontStack } from '@/lib/canvasTextHelpers';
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
    Download,
    Palette,
    Image as ImageIcon,
    Square,
    ThumbsUp,
    ThumbsDown,
    Mic,
    MicOff,
    Volume2,
    VolumeX,
} from 'lucide-react';
import AiFrameMiniStudio from '@/Components/AiFrameMiniStudio';
import { renderAiMessage, canSpeakInBrowser, speakAiText, stopSpeaking } from '@/lib/aiMessageRenderer';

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
        image_gen_enabled?: boolean;
        gemini_configured?: boolean;
        provider_name?: string;
        daily_limit?: number;
        remaining_today?: number;
        bonus_credits?: number;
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
    logId?: number | null;
    feedback?: 'up' | 'down' | null;
    campaigns?: any[];
    resources?: any[];
    actions?: ActionCard[];
    followUps?: string[];
    loginRequired?: boolean;
    loginUrl?: string;
    promptForUpload?: boolean;
    selectedCampaign?: any;
}

const STUDIO_CHAT_STORAGE_KEY = 'atrbd_ai_studio_chat_v1';
const STUDIO_MAX_MESSAGES = 30;

function loadStudioMessages(): ChatMessage[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(STUDIO_CHAT_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((m) => m && typeof m.id === 'string' && typeof m.text === 'string' && (m.sender === 'bot' || m.sender === 'user'))
            .slice(-STUDIO_MAX_MESSAGES);
    } catch {
        return [];
    }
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

const POSTER_THEMES: {
    id: string;
    label: string;
    bg1: string;
    bg2: string;
    accent: string;
    text: string;
    subtext: string;
    badgeBg: string;
    badgeText: string;
}[] = [
    { id: 'emerald', label: 'এমারাল্ড গোল্ড', bg1: '#064e3b', bg2: '#022c22', accent: '#f59e0b', text: '#ffffff', subtext: '#d1fae5', badgeBg: '#f59e0b', badgeText: '#064e3b' },
    { id: 'royal', label: 'রয়্যাল নীল', bg1: '#1e3a8a', bg2: '#0f172a', accent: '#38bdf8', text: '#ffffff', subtext: '#e0f2fe', badgeBg: '#38bdf8', badgeText: '#0f172a' },
    { id: 'crimson', label: 'অফার রেড', bg1: '#991b1b', bg2: '#450a0a', accent: '#facc15', text: '#ffffff', subtext: '#fee2e2', badgeBg: '#facc15', badgeText: '#450a0a' },
    { id: 'sunset', label: 'সোনালী সূর্যাস্ত', bg1: '#7c2d12', bg2: '#431407', accent: '#fbbf24', text: '#ffffff', subtext: '#ffedd5', badgeBg: '#fbbf24', badgeText: '#431407' },
    { id: 'ivory', label: 'ক্লাসিক ক্রিম', bg1: '#fffbeb', bg2: '#fef3c7', accent: '#065f46', text: '#0f172a', subtext: '#334155', badgeBg: '#065f46', badgeText: '#ffffff' },
];

export default function AiStudioIndex({ categories, featuredCampaigns, aiSettings }: Props) {
    const { language } = useLanguage();
    const { auth, platform_settings } = usePage().props as any;
    const isProOrAdmin = Boolean(auth?.user?.is_pro || auth?.user?.role === 'admin' || auth?.user?.role === 'super_admin');
    const freeWatermarkEnabled = platform_settings?.enable_free_watermark !== false;
    const freeWatermarkText = (platform_settings?.free_watermark_text || 'atrbd.com') as string;

    const botName = language === 'bn' ? (aiSettings.bot_name_bn || 'এটিআর বিডি এআই') : (aiSettings.bot_name || 'ATRBD AI');
    const welcomeText = language === 'bn'
        ? (aiSettings.welcome_bn || 'স্বাগতম! আপনি কী ধরণের ফ্রেম, নিউজ কার্ড, ক্যাপশন বা ডিজাইন রিসোর্স খুঁজছেন? আমাকে জানান!')
        : (aiSettings.welcome_en || 'Welcome! What frame, news card, caption, or design resource are you looking for?');

    const resolveInitialTab = (): 'chat' | 'poster' | 'caption' | 'headline' => {
        if (typeof window === 'undefined') return 'chat';
        const raw = new URLSearchParams(window.location.search).get('tab');
        if (raw === 'poster') return 'poster';
        if (raw === 'caption' && aiSettings.caption_enabled !== false) return 'caption';
        if (raw === 'headline' && aiSettings.headline_enabled !== false) return 'headline';
        return 'chat';
    };

    const [studioTab, setStudioTab] = useState<'chat' | 'poster' | 'caption' | 'headline'>(resolveInitialTab);
    const [remainingToday, setRemainingToday] = useState<number>(aiSettings.remaining_today ?? 30);

    // Tab 4: AI Bangla Poster & Quote Card Maker
    const [posterTopic, setPosterTopic] = useState('');
    const [posterStyle, setPosterStyle] = useState<'islamic' | 'greeting' | 'offer' | 'motivation' | 'notice'>('greeting');
    const [posterBrand, setPosterBrand] = useState('');
    const [posterThemeId, setPosterThemeId] = useState('emerald');
    const [posterFont, setPosterFont] = useState('Bornomala');
    const [posterBadge, setPosterBadge] = useState('আন্তরিক শুভেচ্ছা');
    const [posterHeadline, setPosterHeadline] = useState('শুভ জুম্মা মোবারক');
    const [posterBody, setPosterBody] = useState('আল্লাহ তাআলা আমাদের সকলকে সুস্থতা, শান্তি ও বরকতময় জীবন দান করুন। আপনার ও আপনার পরিবারের প্রতি রইল আন্তরিক দোয়া।');
    const [posterFooter, setPosterFooter] = useState('ATRBD ডিজাইন স্টুডিও');
    const [posterLoading, setPosterLoading] = useState(false);
    const [posterError, setPosterError] = useState<string | null>(null);
    const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

    // Tab 1: Smart Chat + Frame Mini Studio
    const [messages, setMessages] = useState<ChatMessage[]>(() => {
        const stored = loadStudioMessages();
        return stored.length > 0
            ? stored
            : [
                  {
                      id: 'init-1',
                      sender: 'bot',
                      text: welcomeText,
                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  },
              ];
    });
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [speechSupported, setSpeechSupported] = useState(false);
    const [speakingId, setSpeakingId] = useState<string | null>(null);
    const [ttsSupported, setTtsSupported] = useState(false);
    const [photosByMsgId, setPhotosByMsgId] = useState<Record<string, { file: File; url: string }>>({});
    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const recognitionRef = useRef<any>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            setSpeechSupported(Boolean(SR));
            setTtsSupported(canSpeakInBrowser());
        }
        return () => {
            abortRef.current?.abort();
            stopSpeaking();
            try {
                recognitionRef.current?.stop();
            } catch {
                // noop
            }
        };
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined' || messages.length === 0) return;
        try {
            const compact = messages.slice(-STUDIO_MAX_MESSAGES).map((m) => ({
                id: m.id,
                sender: m.sender,
                text: m.text,
                timestamp: m.timestamp,
                logId: m.logId ?? null,
                feedback: m.feedback ?? null,
                campaigns: Array.isArray(m.campaigns) ? m.campaigns.slice(0, 6) : undefined,
                resources: Array.isArray(m.resources) ? m.resources.slice(0, 3) : undefined,
                actions: Array.isArray(m.actions) ? m.actions.slice(0, 4) : undefined,
                followUps: Array.isArray(m.followUps) ? m.followUps.slice(0, 3) : undefined,
                loginRequired: m.loginRequired,
                loginUrl: m.loginUrl,
                promptForUpload: m.promptForUpload,
                selectedCampaign: m.selectedCampaign,
            }));
            window.localStorage.setItem(STUDIO_CHAT_STORAGE_KEY, JSON.stringify(compact));
        } catch {
            // ignore quota errors
        }
    }, [messages]);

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

    const handleStopGeneration = () => {
        abortRef.current?.abort();
        abortRef.current = null;
        setIsLoading(false);
    };

    const handleToggleSpeak = (msg: ChatMessage) => {
        if (speakingId === msg.id) {
            stopSpeaking();
            setSpeakingId(null);
            return;
        }
        setSpeakingId(msg.id);
        speakAiText(msg.text, /[\u0980-\u09FF]/.test(msg.text) ? 'bn' : 'en', () => {
            setSpeakingId((prev) => (prev === msg.id ? null : prev));
        });
    };

    const handleFeedback = async (msg: ChatMessage, value: 'up' | 'down') => {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, feedback: value } : m)));
        if (!msg.logId) return;
        try {
            await fetch('/api/ai/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken() },
                body: JSON.stringify({ log_id: msg.logId, feedback: value }),
            });
        } catch {
            // ignore
        }
    };

    const handleToggleVoice = () => {
        if (!speechSupported) return;
        if (isListening) {
            try {
                recognitionRef.current?.stop();
            } catch {
                // noop
            }
            setIsListening(false);
            return;
        }
        try {
            const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            const recognition = new SR();
            recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
            recognition.interimResults = true;
            recognition.maxAlternatives = 1;
            recognition.onresult = (event: any) => {
                const transcript = Array.from(event.results || [])
                    .map((r: any) => r[0]?.transcript || '')
                    .join(' ')
                    .trim();
                if (transcript) setInputValue(transcript);
            };
            recognition.onerror = () => setIsListening(false);
            recognition.onend = () => setIsListening(false);
            recognitionRef.current = recognition;
            setIsListening(true);
            recognition.start();
        } catch {
            setIsListening(false);
        }
    };

    const handleSendMessage = async (userText: string) => {
        const query = userText.trim();
        if (!query || isLoading) return;

        if (isListening) {
            try {
                recognitionRef.current?.stop();
            } catch {
                // noop
            }
            setIsListening(false);
        }

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const botMsgId = 'b-' + (Date.now() + 1);
        const historyPayload = messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text }));
        setMessages((prev) => [...prev, { id: 'u-' + Date.now(), sender: 'user', text: query, timestamp: time }]);
        setInputValue('');
        setIsLoading(true);

        const controller = new AbortController();
        abortRef.current = controller;

        const applyJsonResponse = (data: any) => {
            if (typeof data?.remaining_today === 'number') {
                setRemainingToday(data.remaining_today);
            }
            const hasActions = Array.isArray(data?.actions) && data.actions.length > 0;
            setMessages((prev) => [
                ...prev,
                {
                    id: botMsgId,
                    sender: 'bot',
                    text: data.reply,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    logId: typeof data?.log_id === 'number' ? data.log_id : null,
                    campaigns: data.campaigns?.length ? data.campaigns : hasActions ? [] : (featuredCampaigns || []).slice(0, 4),
                    resources: data.resources || [],
                    actions: data.actions || [],
                    followUps: Array.isArray(data.follow_ups) ? data.follow_ups : [],
                },
            ]);
        };

        try {
            const payload = JSON.stringify({
                message: query,
                history: historyPayload,
            });

            const res = await fetch('/api/ai/chat/stream', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'text/event-stream, application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: payload,
                signal: controller.signal,
            });

            const contentType = res.headers.get('content-type') || '';
            if (res.status === 401) {
                const errData = await res.json().catch(() => null);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: 'login-' + Date.now(),
                        sender: 'bot',
                        text: errData?.message || 'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন করুন।',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        loginRequired: true,
                        loginUrl: errData?.login_url || '/login',
                    },
                ]);
                return;
            }
            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: 'err-' + Date.now(),
                        sender: 'bot',
                        text: errData?.reply || errData?.message || 'দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যায়নি।',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
                return;
            }

            if (contentType.includes('text/event-stream') && res.body) {
                const reader = res.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                let streamedMeta: { campaigns?: any[]; resources?: any[]; actions?: ActionCard[] } = {};
                let accumulatedText = '';

                setMessages((prev) => [
                    ...prev,
                    {
                        id: botMsgId,
                        sender: 'bot',
                        text: '',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        campaigns: [],
                        resources: [],
                        actions: [],
                    },
                ]);

                const processEvent = (rawEvent: string) => {
                    const lines = rawEvent.split(/\r?\n/);
                    let evName = 'message';
                    let evData = '';
                    for (const line of lines) {
                        if (line.startsWith('event:')) evName = line.slice(6).trim();
                        else if (line.startsWith('data:')) evData += line.slice(5).trim();
                    }
                    if (!evData) return;
                    const parsed = JSON.parse(evData);
                    if (evName === 'meta') {
                        streamedMeta = parsed;
                        const hasActions = Array.isArray(parsed.actions) && parsed.actions.length > 0;
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === botMsgId
                                    ? {
                                          ...m,
                                          campaigns: parsed.campaigns?.length ? parsed.campaigns : hasActions ? [] : (featuredCampaigns || []).slice(0, 4),
                                          resources: parsed.resources || [],
                                          actions: parsed.actions || [],
                                          followUps: Array.isArray(parsed.follow_ups) ? parsed.follow_ups : [],
                                      }
                                    : m
                            )
                        );
                    } else if (evName === 'delta' && parsed.text) {
                        accumulatedText += parsed.text;
                        setMessages((prev) => prev.map((m) => (m.id === botMsgId ? { ...m, text: accumulatedText } : m)));
                    } else if (evName === 'done') {
                        if (typeof parsed.remaining_today === 'number') {
                            setRemainingToday(parsed.remaining_today);
                        }
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === botMsgId
                                    ? {
                                          ...m,
                                          logId: typeof parsed.log_id === 'number' ? parsed.log_id : m.logId ?? null,
                                          campaigns:
                                              !accumulatedText && !streamedMeta.campaigns?.length && !streamedMeta.actions?.length
                                                  ? (featuredCampaigns || []).slice(0, 4)
                                                  : m.campaigns,
                                      }
                                    : m
                            )
                        );
                    }
                };

                while (true) {
                    const { value, done } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    const parts = buffer.split(/\r?\n\r?\n/);
                    buffer = parts.pop() || '';
                    for (const part of parts) {
                        if (part.trim()) processEvent(part);
                    }
                }
                if (buffer.trim()) processEvent(buffer);
                return;
            }

            const data = await res.json().catch(() => null);
            if (data) {
                applyJsonResponse(data);
            }
        } catch (err: any) {
            if (err?.name === 'AbortError') {
                setMessages((prev) =>
                    prev.map((m) => (m.id === botMsgId && !m.text ? { ...m, text: 'উত্তর তৈরি থামানো হয়েছে।' } : m))
                );
                return;
            }
            try {
                const fbRes = await fetch('/api/ai/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken() },
                    body: JSON.stringify({ message: query, history: historyPayload }),
                });
                const fbData = await fbRes.json().catch(() => null);
                if (fbRes.ok && fbData?.success) {
                    applyJsonResponse(fbData);
                    return;
                }
            } catch {
                // Fall through to local card suggestion
            }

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
            abortRef.current = null;
            setIsLoading(false);
        }
    };

    const handleSelectCampaign = (campaign: any) => {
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

    const handlePhotoForMessage = (msgId: string, file: File) => {
        setPhotosByMsgId((prev) => {
            const existing = prev[msgId];
            if (existing?.url) URL.revokeObjectURL(existing.url);
            return { ...prev, [msgId]: { file, url: URL.createObjectURL(file) } };
        });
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

    useEffect(() => {
        if (studioTab !== 'poster' || !posterCanvasRef.current) return;
        const canvas = posterCanvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const W = 1080;
        const H = 1080;
        canvas.width = W;
        canvas.height = H;

        const theme = POSTER_THEMES.find((t) => t.id === posterThemeId) || POSTER_THEMES[0];
        const fontStack = getFontStack(posterFont);

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, theme.bg1);
        grad.addColorStop(1, theme.bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Subtle radial glow
        const glow = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.5, 620);
        glow.addColorStop(0, `${theme.accent}2e`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        // Decorative inner frame
        ctx.save();
        ctx.strokeStyle = `${theme.accent}88`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(48, 48, W - 96, H - 96, 40);
        ctx.stroke();
        ctx.strokeStyle = `${theme.accent}33`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(66, 66, W - 132, H - 132, 30);
        ctx.stroke();
        ctx.restore();

        // Top Badge pill
        const badgeText = posterBadge.trim() || 'বিশেষ বার্তা';
        ctx.save();
        ctx.font = `700 30px ${fontStack}`;
        const bw = Math.min(720, ctx.measureText(badgeText).width + 76);
        const bh = 66;
        const bx = (W - bw) / 2;
        const by = 132;
        ctx.fillStyle = theme.badgeBg;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 33);
        ctx.fill();
        ctx.fillStyle = theme.badgeText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, W / 2, by + bh / 2 + 2);
        ctx.restore();

        const wrapText = (text: string, maxW: number, font: string, maxLines: number): string[] => {
            ctx.save();
            ctx.font = font;
            const words = text.trim().split(/\s+/).filter(Boolean);
            const lines: string[] = [];
            let cur = '';
            for (const w of words) {
                const test = cur ? `${cur} ${w}` : w;
                if (ctx.measureText(test).width > maxW && cur) {
                    lines.push(cur);
                    cur = w;
                    if (lines.length >= maxLines - 1) break;
                } else {
                    cur = test;
                }
            }
            if (cur && lines.length < maxLines) lines.push(cur);
            ctx.restore();
            return lines;
        };

        // Headline
        const headlineFont = `800 72px ${fontStack}`;
        const headLines = wrapText(posterHeadline || 'আপনার শিরোনাম', 840, headlineFont, 3);
        ctx.save();
        ctx.font = headlineFont;
        ctx.fillStyle = theme.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = 14;
        let curY = 300;
        for (const line of headLines) {
            ctx.fillText(line, W / 2, curY);
            curY += 94;
        }
        ctx.restore();

        // Divider line
        ctx.save();
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.roundRect(W / 2 - 90, curY - 12, 180, 6, 3);
        ctx.fill();
        ctx.restore();

        // Body message
        const bodyFont = `500 42px ${fontStack}`;
        const bodyLines = wrapText(posterBody || '', 840, bodyFont, 6);
        ctx.save();
        ctx.font = bodyFont;
        ctx.fillStyle = theme.subtext;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let bodyY = curY + 62;
        for (const line of bodyLines) {
            ctx.fillText(line, W / 2, bodyY);
            bodyY += 64;
        }
        ctx.restore();

        // Footer brand
        const footText = posterFooter.trim();
        if (footText) {
            ctx.save();
            ctx.font = `700 32px ${fontStack}`;
            ctx.fillStyle = theme.accent;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`— ${footText} —`, W / 2, H - 138);
            ctx.restore();
        }

        // Optional Free-tier Watermark
        if (freeWatermarkEnabled && !isProOrAdmin) {
            const wm = freeWatermarkText || 'atrbd.com';
            ctx.save();
            ctx.font = `700 22px ${fontStack}`;
            const tw = ctx.measureText(wm).width;
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.roundRect(W - tw - 110, H - 108, tw + 34, 38, 19);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(wm, W - tw / 2 - 93, H - 88);
            ctx.restore();
        }
    }, [studioTab, posterThemeId, posterFont, posterBadge, posterHeadline, posterBody, posterFooter, freeWatermarkEnabled, isProOrAdmin, freeWatermarkText]);

    const handleGeneratePoster = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!posterTopic.trim() || posterLoading) return;
        setPosterLoading(true);
        setPosterError(null);
        try {
            const res = await fetch('/api/ai/poster', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({
                    topic: posterTopic,
                    style: posterStyle,
                    brand_name: posterBrand,
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success || !data?.card) {
                setPosterError(data?.message || 'পোস্টার কনটেন্ট তৈরি করা যায়নি।');
                return;
            }
            setPosterBadge(data.card.badge || '');
            setPosterHeadline(data.card.headline || '');
            setPosterBody(data.card.body || '');
            setPosterFooter(data.card.footer || '');
            if (typeof data.remaining_today === 'number') {
                setRemainingToday(data.remaining_today);
            }
        } catch {
            setPosterError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
        } finally {
            setPosterLoading(false);
        }
    };

    const handleDownloadPoster = () => {
        const canvas = posterCanvasRef.current;
        if (!canvas) return;
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png', 1.0);
        link.download = `atrbd-ai-poster-${Date.now()}.png`;
        link.click();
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
                                <>
                                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30">
                                        আজকে বাকি: {remainingToday} বার
                                    </span>
                                    <Link
                                        href="/news-card/buy-pack?kind=ai"
                                        className="inline-flex items-center px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black transition"
                                    >
                                        + ক্রেডিট কিনুন
                                    </Link>
                                </>
                            )}
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            ফ্রেম, বাংলা ক্যাপশন ও নিউজ হেডলাইন — একসাথে AI দিয়ে তৈরি করুন
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
                            চ্যাট করে মুহূর্তেই পছন্দের ফ্রেম খুঁজে নিন, ১ ক্লিকে আকর্ষণীয় বাংলা পোস্টার ক্যাপশন লিখুন অথবা খবরের জন্য ভাইরাল নিউজ কার্ড শিরোনাম তৈরি করুন।
                        </p>
                    </div>

                    <div className="grid grid-cols-2 sm:inline-flex sm:flex-wrap gap-1.5 bg-white/15 p-1.5 rounded-2xl border border-white/20 shrink-0 w-full sm:w-auto self-start">
                        <button
                            type="button"
                            onClick={() => setStudioTab('chat')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all ${
                                studioTab === 'chat' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                            }`}
                        >
                            <Layers className="w-4 h-4 shrink-0" /> <span className="truncate">ফ্রেম ও চ্যাট</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setStudioTab('poster')}
                            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all ${
                                studioTab === 'poster' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                            }`}
                        >
                            <ImageIcon className="w-4 h-4 shrink-0" /> <span className="truncate">AI পোস্টার</span>
                        </button>
                        {aiSettings.caption_enabled !== false && (
                            <button
                                type="button"
                                onClick={() => setStudioTab('caption')}
                                className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all ${
                                    studioTab === 'caption' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                                }`}
                            >
                                <MessageSquareText className="w-4 h-4 shrink-0" /> <span className="truncate">ক্যাপশন AI</span>
                            </button>
                        )}
                        {aiSettings.headline_enabled !== false && (
                            <button
                                type="button"
                                onClick={() => setStudioTab('headline')}
                                className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all ${
                                    studioTab === 'headline' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/15'
                                }`}
                            >
                                <Newspaper className="w-4 h-4 shrink-0" /> <span className="truncate">নিউজ হেডলাইন</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* TAB 1: SMART FRAME & DESIGN CHAT */}
                {studioTab === 'chat' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-8 bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden flex flex-col h-[68vh] min-h-[460px] sm:h-[640px]">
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
                                    onClick={() => {
                                        abortRef.current?.abort();
                                        stopSpeaking();
                                        setSpeakingId(null);
                                        setIsLoading(false);
                                        try {
                                            window.localStorage.removeItem(STUDIO_CHAT_STORAGE_KEY);
                                        } catch {
                                            // noop
                                        }
                                        setMessages([
                                            {
                                                id: 'reset-' + Date.now(),
                                                sender: 'bot',
                                                text: welcomeText,
                                                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                            },
                                        ]);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-xs font-bold text-slate-600 hover:text-brand-700"
                                >
                                    <RefreshCw className="w-3.5 h-3.5" /> নতুন চ্যাট
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#f9fdfb]">
                                {messages.map((msg, msgIdx) => {
                                    const isLatestBot = msg.sender === 'bot' && msgIdx === messages.length - 1;
                                    return (
                                    <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-2`}>
                                        <div
                                            className={`max-w-[88%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                                                msg.sender === 'user'
                                                    ? 'emerald-gradient text-white rounded-br-sm font-semibold shadow-sm'
                                                    : 'bg-white border border-emerald-100 text-slate-800 rounded-bl-sm shadow-2xs'
                                            }`}
                                        >
                                            {msg.text
                                                ? renderAiMessage(msg.text, msg.sender === 'user')
                                                : isLoading && msg.sender === 'bot'
                                                  ? (
                                                      <span className="inline-flex items-center gap-1.5 text-brand-700 text-xs font-bold">
                                                          <Sparkles className="w-3.5 h-3.5 animate-spin" />
                                                          {botName} উত্তর তৈরি করছে...
                                                      </span>
                                                    )
                                                  : null}
                                        </div>

                                        {msg.loginRequired && (
                                            <div className="flex flex-wrap gap-2">
                                                <Link href={msg.loginUrl || '/login'} className="px-4 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                                    লগইন করুন
                                                </Link>
                                                <Link href="/register" className="px-4 py-1.5 rounded-full bg-white border border-emerald-200 text-brand-700 text-xs font-extrabold">
                                                    নতুন অ্যাকাউন্ট
                                                </Link>
                                            </div>
                                        )}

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
                                                    userPhotoFile={photosByMsgId[msg.id]?.file || null}
                                                    userPhotoUrl={photosByMsgId[msg.id]?.url || ''}
                                                    onPhotoChange={(file: File) => handlePhotoForMessage(msg.id, file)}
                                                    language={language}
                                                />
                                            </div>
                                        )}

                                        {/* Copy, Read-Aloud & Feedback controls */}
                                        {msg.sender === 'bot' && msg.text && !msg.id.startsWith('init-') && !msg.id.startsWith('reset-') && (
                                            <div className="flex items-center gap-1.5 px-1">
                                                <span className="text-[11px] text-slate-400">{msg.timestamp}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(msg.text, `chat-${msg.id}`)}
                                                    className="p-1 rounded-md text-slate-400 hover:text-brand-700 hover:bg-emerald-50"
                                                    title="কপি করুন"
                                                >
                                                    {copiedIdx === `chat-${msg.id}` ? <Check className="w-3.5 h-3.5 text-brand-600" /> : <Copy className="w-3.5 h-3.5" />}
                                                </button>
                                                {ttsSupported && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleSpeak(msg)}
                                                        className={`p-1 rounded-md ${speakingId === msg.id ? 'text-brand-700 bg-emerald-100' : 'text-slate-400 hover:text-brand-700 hover:bg-emerald-50'}`}
                                                        title={speakingId === msg.id ? 'পড়া থামান' : 'পড়ে শুনুন'}
                                                    >
                                                        {speakingId === msg.id ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                                                    </button>
                                                )}
                                                {msg.logId && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleFeedback(msg, 'up')}
                                                            className={`p-1 rounded-md ${msg.feedback === 'up' ? 'text-brand-700 bg-emerald-100' : 'text-slate-400 hover:text-brand-700 hover:bg-emerald-50'}`}
                                                            title="সহায়ক হয়েছে"
                                                        >
                                                            <ThumbsUp className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleFeedback(msg, 'down')}
                                                            className={`p-1 rounded-md ${msg.feedback === 'down' ? 'text-rose-700 bg-rose-100' : 'text-slate-400 hover:text-rose-700 hover:bg-rose-50'}`}
                                                            title="উন্নতি প্রয়োজন"
                                                        >
                                                            <ThumbsDown className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        )}

                                        {/* Contextual Follow-Up Chips */}
                                        {isLatestBot && !isLoading && msg.followUps && msg.followUps.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                {msg.followUps.map((chip) => (
                                                    <button
                                                        key={chip}
                                                        type="button"
                                                        onClick={() => handleSendMessage(chip)}
                                                        className="px-3 py-1 rounded-full bg-white hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200 text-[11px] font-bold transition-colors"
                                                    >
                                                        ↳ {chip}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    );
                                })}

                                {isLoading && messages[messages.length - 1]?.sender !== 'bot' && (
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
                                {speechSupported && (
                                    <button
                                        type="button"
                                        onClick={handleToggleVoice}
                                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                            isListening ? 'bg-rose-500 text-white border-rose-500' : 'bg-emerald-50 text-brand-700 border-emerald-200 hover:bg-emerald-100'
                                        }`}
                                        title={isListening ? 'শোনা বন্ধ করুন' : 'ভয়েস দিয়ে বলুন'}
                                    >
                                        {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                                    </button>
                                )}
                                <input
                                    type="text"
                                    maxLength={1000}
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    placeholder={isListening ? 'শুনছি... কথা বলুন' : 'কী ফ্রেম, পোস্টার বা সাহায্য লাগবে লিখুন...'}
                                    className="flex-1 rounded-full border-emerald-200 focus:border-brand-600 focus:ring-brand-600 text-xs sm:text-sm px-4 py-2.5"
                                />
                                {isLoading ? (
                                    <button
                                        type="button"
                                        onClick={handleStopGeneration}
                                        className="px-4 py-2.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
                                    >
                                        <Square className="w-3.5 h-3.5 fill-white" />
                                        <span className="hidden sm:inline">থামান</span>
                                    </button>
                                ) : (
                                    <button
                                        type="submit"
                                        disabled={!inputValue.trim()}
                                    className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">পাঠান</span>
                                </button>
                                )}
                            </form>
                            {inputValue.length > 800 && (
                                <div className="px-4 pb-2 bg-white text-right text-[11px] font-bold text-amber-700">
                                    {inputValue.length}/1000
                                </div>
                            )}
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

                {/* TAB 4: AI BANGLA POSTER & QUOTE CARD MAKER */}
                {studioTab === 'poster' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                            <form onSubmit={handleGeneratePoster} className="space-y-3.5">
                                <div>
                                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                        <Wand2 className="w-4 h-4 text-brand-600" /> AI বাংলা পোস্টার ও কোট কার্ড মেকার
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        শুধু বিষয় লিখুন—AI সুন্দর বাংলা বার্তা লিখে দেবে এবং ডানদিকে তাৎক্ষণিক HD পোস্টার প্রস্তুত হবে!
                                    </p>
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">পোস্টারের ধরন</label>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {([
                                            { id: 'greeting', label: 'শুভেচ্ছা' },
                                            { id: 'islamic', label: 'ইসলামিক' },
                                            { id: 'offer', label: 'অফার/বিজ্ঞাপন' },
                                            { id: 'motivation', label: 'উক্তি/অনুপ্রেরণা' },
                                            { id: 'notice', label: 'নোটিশ/ইভেন্ট' },
                                        ] as const).map((st) => (
                                            <button
                                                key={st.id}
                                                type="button"
                                                onClick={() => setPosterStyle(st.id)}
                                                className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border ${
                                                    posterStyle === st.id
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
                                    <label className="block font-extrabold text-slate-700 mb-1">কী বিষয়ে পোস্টার বানাতে চান? *</label>
                                    <input
                                        type="text"
                                        required
                                        value={posterTopic}
                                        onChange={(e) => setPosterTopic(e.target.value)}
                                        placeholder="যেমন: জুম্মা মোবারক, ঈদ সেল ৫০% ছাড়, পহেলা বৈশাখ..."
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">আপনার নাম বা প্রতিষ্ঠানের নাম (ঐচ্ছিক)</label>
                                    <input
                                        type="text"
                                        value={posterBrand}
                                        onChange={(e) => setPosterBrand(e.target.value)}
                                        placeholder="যেমন: এটিআর ফ্যাশন হাউস / আপনার নাম"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>

                                {posterError && (
                                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{posterError}</div>
                                )}

                                <button
                                    type="submit"
                                    disabled={posterLoading}
                                    className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50 inline-flex items-center justify-center gap-2"
                                >
                                    <Sparkles className={`w-4 h-4 ${posterLoading ? 'animate-spin' : ''}`} />
                                    <span>{posterLoading ? 'AI পোস্টার তৈরি করছে...' : 'AI দিয়ে পোস্টার কনটেন্ট লিখুন'}</span>
                                </button>
                            </form>

                            {/* Manual Live Tweaks */}
                            <div className="pt-4 border-t border-emerald-50 space-y-3">
                                <div className="text-[11px] font-black text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                                    <Palette className="w-3.5 h-3.5 text-brand-600" /> ডিজাইন ও লেখা কাস্টমাইজ করুন
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {POSTER_THEMES.map((th) => (
                                        <button
                                            key={th.id}
                                            type="button"
                                            onClick={() => setPosterThemeId(th.id)}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold border ${
                                                posterThemeId === th.id ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'
                                            }`}
                                        >
                                            <span className="w-3 h-3 rounded-full border border-black/15" style={{ background: th.bg1 }} />
                                            <span>{th.label}</span>
                                        </button>
                                    ))}
                                </div>
                                <select
                                    value={posterFont}
                                    onChange={(e) => setPosterFont(e.target.value)}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    {BANGLA_FONT_OPTIONS.map((f) => (
                                        <option key={f.id} value={f.id}>{f.labelBn}</option>
                                    ))}
                                </select>
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        value={posterBadge}
                                        onChange={(e) => setPosterBadge(e.target.value)}
                                        placeholder="ব্যাজ"
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={posterFooter}
                                        onChange={(e) => setPosterFooter(e.target.value)}
                                        placeholder="নিচের নাম/ব্র্যান্ড"
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                </div>
                                <input
                                    type="text"
                                    value={posterHeadline}
                                    onChange={(e) => setPosterHeadline(e.target.value)}
                                    placeholder="মূল শিরোনাম"
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                />
                                <textarea
                                    rows={3}
                                    value={posterBody}
                                    onChange={(e) => setPosterBody(e.target.value)}
                                    placeholder="বিস্তারিত বার্তা..."
                                    className="w-full rounded-xl border-slate-200 text-xs"
                                />
                            </div>
                        </div>

                        <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900">লাইভ HD পোস্টার প্রিভিউ (1080×1080)</h3>
                                    {freeWatermarkEnabled && !isProOrAdmin && (
                                        <p className="text-[11px] text-amber-700 font-semibold">
                                            ফ্রি প্রিভিউতে ছোট ওয়াটারমার্ক থাকবে — <Link href="/pricing" className="underline font-extrabold">PRO নিলে ওয়াটারমার্ক ছাড়াই ডাউনলোড করুন</Link>
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={handleDownloadPoster}
                                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md hover:opacity-95"
                                >
                                    <Download className="w-4 h-4" />
                                    <span>HD PNG ডাউনলোড</span>
                                </button>
                            </div>
                            <div className="max-w-lg mx-auto rounded-2xl overflow-hidden shadow-xl border border-slate-200 bg-slate-900">
                                <canvas ref={posterCanvasRef} className="w-full h-auto block" />
                            </div>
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
