import React, { useState, useEffect, useRef } from 'react';
import { usePage, Link } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Sparkles,
    X,
    Send,
    Upload,
    RefreshCw,
    ArrowRight,
    Image as ImageIcon,
    Package,
    Wand2,
    Copy,
    Check,
    Square,
    ThumbsUp,
    ThumbsDown,
    Mic,
    MicOff,
    Volume2,
    VolumeX,
    Newspaper,
    MessageSquareText,
} from 'lucide-react';
import AiFrameMiniStudio from '@/Components/AiFrameMiniStudio';
import { renderAiMessage, canSpeakInBrowser, speakAiText, stopSpeaking } from '@/lib/aiMessageRenderer';

interface ActionLink {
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
    actions?: ActionLink[];
    followUps?: string[];
    limitReached?: boolean;
    loginRequired?: boolean;
    loginUrl?: string;
    promptForUpload?: boolean;
    selectedCampaign?: any;
}

const STORAGE_KEY = 'atrbd_ai_chat_v1';
const MAX_PERSISTED_MESSAGES = 25;

function loadStoredMessages(): ChatMessage[] {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((m) => m && typeof m.id === 'string' && typeof m.text === 'string' && (m.sender === 'bot' || m.sender === 'user'))
            .slice(-MAX_PERSISTED_MESSAGES);
    } catch {
        return [];
    }
}

export default function AiChatWidget() {
    const { auth, platform_settings, active_ads, featuredCampaigns, trendingCampaigns, recentCampaigns, active_campaigns_pool } = (usePage?.()?.props || {}) as any;
    const hasMobileStickyAd = Array.isArray(active_ads?.footer_sticky) && active_ads.footer_sticky.length > 0;
    const { language } = useLanguage();

    const isEnabled =
        platform_settings?.ai_assistant_enabled !== false &&
        platform_settings?.ai_chat_widget_enabled !== false;

    const loginRequiredForAi =
        !auth?.user &&
        Boolean(
            platform_settings?.require_login_full_site ||
                platform_settings?.require_login_for_tools ||
                platform_settings?.require_login_ai_studio
        );

    const loginNoticeText =
        (platform_settings?.require_login_message as string) ||
        'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।';

    const botName =
        language === 'bn'
            ? platform_settings?.ai_bot_name_bn || 'এটিআর বিডি এআই'
            : platform_settings?.ai_bot_name || 'ATRBD AI';

    const defaultWelcome =
        language === 'bn'
            ? platform_settings?.ai_welcome_message_bn ||
              'স্বাগতম! আপনি কী ধরনের ফ্রেম, পোস্টার বা টুল খুঁজছেন? আমাকে জানান (যেমন: বিজয় দিবস, জন্মদিন, নিউজ কার্ড বা AI ভয়েস)।'
            : platform_settings?.ai_welcome_message_en ||
              'Welcome! What kind of frame, poster, or tool are you looking for? Tell me (e.g. Victory Day, Birthday, News Card, AI Voice).';

    const rawSuggestions =
        platform_settings?.ai_suggestions ||
        'বিজয় দিবসের ফ্রেম\nজন্মদিনের শুভেচ্ছা ফ্রেম\nমাহফিল নোটিশ পোস্টার\nসাধারণ ফ্রেম';
    const suggestions = String(rawSuggestions)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [hydrated, setHydrated] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [remainingToday, setRemainingToday] = useState<number | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isListening, setIsListening] = useState(false);
    const [speechSupported, setSpeechSupported] = useState(false);
    const [speakingId, setSpeakingId] = useState<string | null>(null);
    const [ttsSupported, setTtsSupported] = useState(false);
    const [photosByMsgId, setPhotosByMsgId] = useState<Record<string, { file: File; url: string }>>({});

    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const uploadTargetMsgIdRef = useRef<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const recognitionRef = useRef<any>(null);
    const photosRef = useRef<Record<string, { file: File; url: string }>>({});

    photosRef.current = photosByMsgId;

    // Detect browser voice recognition & speech synthesis support
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            setSpeechSupported(Boolean(SR));
            setTtsSupported(canSpeakInBrowser());
        }
    }, []);

    // Close on Escape & auto-focus desktop input when opened
    useEffect(() => {
        if (!isOpen) {
            stopSpeaking();
            setSpeakingId(null);
            return;
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        if (window.innerWidth >= 640 && !loginRequiredForAi) {
            setTimeout(() => inputRef.current?.focus(), 60);
        }
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, loginRequiredForAi]);

    // Hydrate chat history from localStorage once
    useEffect(() => {
        if (hydrated) return;
        const stored = loadStoredMessages();
        if (stored.length > 0) {
            setMessages(stored);
        } else {
            setMessages([
                {
                    id: 'welcome-1',
                    sender: 'bot',
                    text: defaultWelcome,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
            ]);
        }
        setHydrated(true);
    }, [hydrated, defaultWelcome]);

    // Persist chat messages (skip transient File objects / object URLs)
    useEffect(() => {
        if (!hydrated || messages.length === 0) return;
        try {
            const compact = messages.slice(-MAX_PERSISTED_MESSAGES).map((m) => ({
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
                limitReached: m.limitReached,
                loginRequired: m.loginRequired,
                loginUrl: m.loginUrl,
                promptForUpload: m.promptForUpload,
                selectedCampaign: m.selectedCampaign,
            }));
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
        } catch {
            // Ignore quota errors in private browsing
        }
    }, [messages, hydrated]);

    // Cleanup object URLs and voice recognition on unmount
    useEffect(() => {
        return () => {
            abortRef.current?.abort();
            stopSpeaking();
            try {
                recognitionRef.current?.stop();
            } catch {
                // noop
            }
            Object.values(photosRef.current).forEach((entry) => {
                if (entry?.url) URL.revokeObjectURL(entry.url);
            });
        };
    }, []);

    // Auto-scroll when open
    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen, isLoading]);

    if (!isEnabled) {
        return null;
    }

    const csrfToken = () =>
        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || '';

    const buildUniquePool = (): any[] => {
        const availablePool = [
            ...(Array.isArray(active_campaigns_pool) ? active_campaigns_pool : []),
            ...(Array.isArray(featuredCampaigns) ? featuredCampaigns : []),
            ...(Array.isArray(trendingCampaigns) ? trendingCampaigns : []),
            ...(Array.isArray(recentCampaigns) ? recentCampaigns : []),
        ];
        const uniquePool: any[] = [];
        const seenIds = new Set();
        for (const item of availablePool) {
            if (item && item.id && !seenIds.has(item.id)) {
                seenIds.add(item.id);
                uniquePool.push(item);
            }
        }
        return uniquePool;
    };

    const handleStopGeneration = () => {
        abortRef.current?.abort();
        abortRef.current = null;
        setIsLoading(false);
    };

    const handleCopy = (id: string, text: string) => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setCopiedId(id);
        setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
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
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({ log_id: msg.logId, feedback: value }),
            });
        } catch {
            // Keep optimistic state quietly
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
        const isQueryBn = /[\u0980-\u09FF]/.test(query) || language === 'bn';
        const botMsgId = 'bot-' + (Date.now() + 1);
        const historyPayload = messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text }));

        setMessages((prev) => [
            ...prev,
            { id: 'user-' + Date.now(), sender: 'user', text: query, timestamp: time },
        ]);
        setInputValue('');
        setIsLoading(true);

        const uniquePool = buildUniquePool();
        const controller = new AbortController();
        abortRef.current = controller;

        const applyJsonReply = (data: any) => {
            if (typeof data?.remaining_today === 'number') {
                setRemainingToday(data.remaining_today);
            }
            const matchedCampaigns = Array.isArray(data?.campaigns) && data.campaigns.length > 0
                ? data.campaigns
                : uniquePool.slice(0, 4);

            setMessages((prev) => [
                ...prev,
                {
                    id: botMsgId,
                    sender: 'bot',
                    text: data.reply,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    logId: typeof data?.log_id === 'number' ? data.log_id : null,
                    campaigns: matchedCampaigns,
                    resources: Array.isArray(data.resources) ? data.resources : [],
                    actions: Array.isArray(data.actions) ? data.actions : [],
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

            if (res.status === 401) {
                const errJson = await res.json().catch(() => null);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: 'login-' + Date.now(),
                        sender: 'bot',
                        text: errJson?.message || loginNoticeText,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        loginRequired: true,
                        loginUrl: errJson?.login_url || '/login',
                    },
                ]);
                return;
            }

            if (res.status === 429) {
                const errJson = await res.json().catch(() => null);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: 'limit-' + Date.now(),
                        sender: 'bot',
                        text: errJson?.reply || 'আজকের AI ব্যবহারের লিমিট শেষ হয়েছে। অতিরিক্ত AI ক্রেডিট কিনুন অথবা PRO প্যাকেজ নিন।',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        limitReached: true,
                    },
                ]);
                return;
            }

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.message || `HTTP ${res.status}`);
            }

            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('text/event-stream') && res.body) {
                const reader = res.body.getReader();
                const decoder = new TextDecoder();
                let buffer = '';
                let accumulatedText = '';
                let streamedHasMeta = false;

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
                        streamedHasMeta = true;
                        const hasActions = Array.isArray(parsed.actions) && parsed.actions.length > 0;
                        const matched =
                            Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0
                                ? parsed.campaigns
                                : hasActions
                                  ? []
                                  : uniquePool.slice(0, 4);
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === botMsgId
                                    ? {
                                          ...m,
                                          campaigns: matched,
                                          resources: Array.isArray(parsed.resources) ? parsed.resources : [],
                                          actions: Array.isArray(parsed.actions) ? parsed.actions : [],
                                          followUps: Array.isArray(parsed.follow_ups) ? parsed.follow_ups : [],
                                      }
                                    : m
                            )
                        );
                    } else if (evName === 'delta' && parsed.text) {
                        accumulatedText += parsed.text;
                        setMessages((prev) =>
                            prev.map((m) => (m.id === botMsgId ? { ...m, text: accumulatedText } : m))
                        );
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
                                              !streamedHasMeta && (!m.campaigns || m.campaigns.length === 0)
                                                  ? uniquePool.slice(0, 4)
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
            if (data?.success) {
                applyJsonReply(data);
                return;
            }
            throw new Error(data?.message || 'Invalid response');
        } catch (err: any) {
            if (err?.name === 'AbortError') {
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === botMsgId && !m.text
                            ? { ...m, text: isQueryBn ? 'উত্তর তৈরি থামানো হয়েছে।' : 'Generation stopped.' }
                            : m
                    )
                );
                return;
            }

            // Graceful JSON endpoint fallback before local pool fallback
            try {
                const fbRes = await fetch('/api/ai/chat', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': csrfToken(),
                    },
                    body: JSON.stringify({ message: query, history: historyPayload }),
                });
                const fbData = await fbRes.json().catch(() => null);
                if (fbRes.ok && fbData?.success) {
                    applyJsonReply(fbData);
                    return;
                }
            } catch {
                // Fall through to in-memory filter
            }

            const lowerQuery = query.toLowerCase();
            const words = lowerQuery.split(/\s+/).filter((w) => w.length > 1);
            const filtered = uniquePool.filter((c: any) => {
                const haystack = `${c.title || ''} ${c.title_bn || ''} ${c.tags || ''}`.toLowerCase();
                return haystack.includes(lowerQuery) || words.some((w) => haystack.includes(w));
            });
            const fallbackFrames = filtered.length > 0 ? filtered.slice(0, 4) : uniquePool.slice(0, 4);

            const fallbackReply = isQueryBn
                ? fallbackFrames.length > 0
                    ? `নেটওয়ার্ক সংযোগে সাময়িক সমস্যা হচ্ছে। তবে নিচের ${fallbackFrames.length}টি ফ্রেম বেছে নিয়ে এখনই ছবি সাজাতে পারবেন:`
                    : 'নেটওয়ার্ক সংযোগে সাময়িক সমস্যা হচ্ছে। একটু পরে আবার চেষ্টা করুন।'
                : 'Connection issue detected. Pick any frame below to start customizing:';

            setMessages((prev) => [
                ...prev,
                {
                    id: 'bot-fallback-' + Date.now(),
                    sender: 'bot',
                    text: fallbackReply,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    campaigns: fallbackFrames,
                },
            ]);
        } finally {
            abortRef.current = null;
            setIsLoading(false);
        }
    };

    const handleSelectCampaign = (campaign: any) => {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const title = language === 'bn' && campaign.title_bn ? campaign.title_bn : campaign.title;

        setMessages((prev) => [
            ...prev,
            {
                id: 'prompt-' + Date.now(),
                sender: 'bot',
                text:
                    language === 'bn'
                        ? `চমৎকার পছন্দ! "${title}" ফ্রেমটি প্রস্তুত। নিচের বাটনে ট্যাপ করে আপনার ছবি আপলোড করুন—জুম, পজিশন ও নাম যুক্ত করার সব কন্ট্রোল এখানেই পাবেন:`
                        : `Great choice! "${title}" is ready. Upload your photo below for zoom, move, and name controls:`,
                timestamp: time,
                promptForUpload: true,
                selectedCampaign: campaign,
            },
        ]);
    };

    const handlePhotoForMessage = (msgId: string, file: File) => {
        setPhotosByMsgId((prev) => {
            const existing = prev[msgId];
            if (existing?.url) URL.revokeObjectURL(existing.url);
            return {
                ...prev,
                [msgId]: { file, url: URL.createObjectURL(file) },
            };
        });
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const targetId = uploadTargetMsgIdRef.current;
        if (file && targetId) {
            handlePhotoForMessage(targetId, file);
        }
        e.target.value = '';
    };

    const handleResetChat = () => {
        abortRef.current?.abort();
        abortRef.current = null;
        stopSpeaking();
        setSpeakingId(null);
        setIsLoading(false);
        Object.values(photosRef.current).forEach((entry) => {
            if (entry?.url) URL.revokeObjectURL(entry.url);
        });
        setPhotosByMsgId({});
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch {
            // noop
        }
        setMessages([
            {
                id: 'welcome-' + Date.now(),
                sender: 'bot',
                text: defaultWelcome,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
        ]);
    };

    return (
        <>
            {/* Shared hidden file input for per-message upload buttons */}
            <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileInputChange}
                className="hidden"
            />

            {/* Floating Trigger Button */}
            <div className={`fixed ${hasMobileStickyAd ? 'bottom-[9.25rem]' : 'bottom-[5.25rem]'} md:bottom-6 right-3 sm:right-6 z-40`}>
                {!isOpen ? (
                    <button
                        type="button"
                        onClick={() => setIsOpen(true)}
                        className="group relative flex items-center justify-center gap-2.5 w-11 h-11 sm:w-auto sm:h-auto sm:px-4 sm:py-3 rounded-full emerald-gradient text-white shadow-lg shadow-brand-600/25 hover:scale-105 active:scale-95 transition-all duration-200 ring-2 sm:ring-4 ring-white"
                        title={language === 'bn' ? 'এআই সহকারীর সাথে চ্যাট করুন' : 'Chat with AI Studio'}
                        aria-label={language === 'bn' ? 'এআই সহকারী' : 'AI Assistant'}
                    >
                        <Sparkles className="w-5 h-5 text-amber-300 fill-amber-300 shrink-0" />
                        <span className="text-xs sm:text-sm font-black tracking-tight hidden sm:inline">
                            {botName}
                        </span>
                        <span className="bg-white/20 text-[11px] font-bold px-1.5 py-0.5 rounded-full hidden sm:inline">
                            AI
                        </span>
                    </button>
                ) : null}
            </div>

            {/* Expanded Interactive Chat Window */}
            {isOpen && (
                <div className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 flex flex-col sm:w-[420px] sm:max-h-[660px] h-[100dvh] sm:h-[86vh] bg-white sm:rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200">
                    {/* Header */}
                    <div className="emerald-gradient text-white p-3.5 sm:p-4 flex items-center justify-between shrink-0 shadow-md">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-amber-300 shrink-0">
                                <Sparkles className="w-5 h-5 fill-amber-300" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-sm font-black tracking-tight leading-tight flex items-center gap-1.5 truncate">
                                    <span className="truncate">{botName}</span>
                                    {remainingToday !== null && remainingToday < 9000 && (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-400/25 text-amber-100 border border-amber-200/30 text-[11px] font-bold shrink-0">
                                            {remainingToday <= 5 ? (
                                                <Link href="/news-card/buy-pack?kind=ai" className="underline">
                                                    বাকি {remainingToday}
                                                </Link>
                                            ) : (
                                                <>বাকি {remainingToday}</>
                                            )}
                                        </span>
                                    )}
                                </h3>
                                <p className="text-[11px] text-emerald-100 font-medium truncate">
                                    {language === 'bn' ? 'স্মার্ট ফ্রেম, টুল ও ক্যাপশন সহকারী' : 'Smart Frame & Tool Assistant'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={handleResetChat}
                                className="p-2 text-white/85 hover:text-white hover:bg-white/20 rounded-xl transition-colors"
                                title={language === 'bn' ? 'চ্যাট নতুন করে শুরু করুন' : 'Reset Chat'}
                                aria-label={language === 'bn' ? 'চ্যাট রিসেট' : 'Reset Chat'}
                            >
                                <RefreshCw className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="p-2 text-white/85 hover:text-white hover:bg-white/20 rounded-xl transition-colors active:scale-90"
                                title={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
                                aria-label={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>

                    {/* Studio Quick Shortcuts */}
                    {!loginRequiredForAi && (
                        <div className="px-3 py-2 bg-emerald-50/70 border-b border-emerald-100 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
                            <Link
                                href="/ai-studio?tab=poster"
                                onClick={() => setIsOpen(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-brand-800 hover:bg-brand-600 hover:text-white text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                            >
                                <Wand2 className="w-3 h-3" /> পোস্টার
                            </Link>
                            <Link
                                href="/ai-studio?tab=caption"
                                onClick={() => setIsOpen(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-brand-800 hover:bg-brand-600 hover:text-white text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                            >
                                <MessageSquareText className="w-3 h-3" /> ক্যাপশন
                            </Link>
                            <Link
                                href="/ai-studio?tab=headline"
                                onClick={() => setIsOpen(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-brand-800 hover:bg-brand-600 hover:text-white text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                            >
                                <Newspaper className="w-3 h-3" /> হেডলাইন
                            </Link>
                            <Link
                                href="/ai-voice"
                                onClick={() => setIsOpen(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-brand-800 hover:bg-brand-600 hover:text-white text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                            >
                                <Volume2 className="w-3 h-3" /> AI ভয়েস
                            </Link>
                        </div>
                    )}

                    {/* Body */}
                    {loginRequiredForAi ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#f9fdfb] space-y-4">
                            <div className="w-14 h-14 rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-lg">
                                <Sparkles className="w-7 h-7 text-amber-300" />
                            </div>
                            <div className="space-y-1.5">
                                <h4 className="text-base font-black text-slate-900">লগইন প্রয়োজন</h4>
                                <p className="text-xs text-slate-600 leading-relaxed max-w-xs">{loginNoticeText}</p>
                            </div>
                            <div className="flex flex-col w-full max-w-xs gap-2 pt-1">
                                <Link
                                    href="/login"
                                    className="w-full py-2.5 px-4 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md text-center"
                                >
                                    ফ্রি লগইন করুন
                                </Link>
                                <Link
                                    href="/register"
                                    className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-emerald-50 text-brand-700 border border-emerald-200 text-xs font-extrabold text-center"
                                >
                                    নতুন অ্যাকাউন্ট তৈরি করুন
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-4 bg-[#f9fdfb]">
                                {messages.map((msg, msgIdx) => {
                                    const msgPhoto = photosByMsgId[msg.id];
                                    const isLatestBot = msg.sender === 'bot' && msgIdx === messages.length - 1;
                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-1.5`}
                                        >
                                            <div className="flex items-end gap-1.5 max-w-[92%]">
                                                {msg.sender === 'bot' && (
                                                    <div className="w-6 h-6 rounded-full emerald-gradient text-white flex items-center justify-center shrink-0 mb-1">
                                                        <Sparkles className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                                                    </div>
                                                )}

                                                <div
                                                    className={`p-3 rounded-2xl text-[13px] leading-relaxed shadow-2xs ${
                                                        msg.sender === 'user'
                                                            ? 'emerald-gradient text-white rounded-br-sm font-medium'
                                                            : 'bg-white text-slate-800 border border-emerald-100 rounded-bl-sm'
                                                    }`}
                                                >
                                                    {msg.text
                                                        ? renderAiMessage(msg.text, msg.sender === 'user', () => setIsOpen(false))
                                                        : isLoading && msg.sender === 'bot'
                                                          ? (
                                                              <span className="inline-flex items-center gap-1.5 text-brand-700 text-xs font-semibold">
                                                                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                                                                  {botName} লিখছে...
                                                              </span>
                                                            )
                                                          : null}
                                                </div>
                                            </div>

                                            {/* Login CTA bubble */}
                                            {msg.loginRequired && (
                                                <div className="flex flex-wrap gap-1.5 pl-7">
                                                    <Link
                                                        href={msg.loginUrl || '/login'}
                                                        onClick={() => setIsOpen(false)}
                                                        className="px-3.5 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs"
                                                    >
                                                        লগইন করুন
                                                    </Link>
                                                    <Link
                                                        href="/register"
                                                        onClick={() => setIsOpen(false)}
                                                        className="px-3.5 py-1.5 rounded-full bg-white border border-emerald-200 text-brand-700 text-xs font-extrabold"
                                                    >
                                                        নতুন অ্যাকাউন্ট
                                                    </Link>
                                                </div>
                                            )}

                                            {/* Limit Reached CTA */}
                                            {msg.limitReached && (
                                                <div className="flex flex-wrap gap-1.5 pl-7">
                                                    <Link
                                                        href="/news-card/buy-pack?kind=ai"
                                                        onClick={() => setIsOpen(false)}
                                                        className="px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 shadow-xs"
                                                    >
                                                        <Sparkles className="w-3.5 h-3.5" />
                                                        <span>AI ক্রেডিট কিনুন</span>
                                                    </Link>
                                                    <Link
                                                        href="/pricing"
                                                        onClick={() => setIsOpen(false)}
                                                        className="px-3 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-xs"
                                                    >
                                                        <span>PRO প্যাকেজ</span>
                                                    </Link>
                                                </div>
                                            )}

                                            {/* Smart 1-Click Tool Actions */}
                                            {msg.actions && msg.actions.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 w-full pt-0.5 pl-7">
                                                    {msg.actions.map((act) => (
                                                        <Link
                                                            key={act.href}
                                                            href={act.href}
                                                            onClick={() => setIsOpen(false)}
                                                            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 text-xs font-bold inline-flex items-center gap-1 transition-colors"
                                                        >
                                                            <Wand2 className="w-3.5 h-3.5 shrink-0" />
                                                            <span>{act.label}</span>
                                                            <ArrowRight className="w-3 h-3 shrink-0" />
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Matching Design Resources */}
                                            {msg.resources && msg.resources.length > 0 && (
                                                <div className="w-full space-y-1.5 pt-0.5">
                                                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 px-1">
                                                        <Package className="w-3.5 h-3.5 text-brand-600" />
                                                        {language === 'bn' ? 'ম্যাচিং ডিজাইন রিসোর্স:' : 'Design Resources:'}
                                                    </span>
                                                    <div className="space-y-1">
                                                        {msg.resources.map((resItem: any) => (
                                                            <Link
                                                                key={resItem.id}
                                                                href="/design-resources"
                                                                onClick={() => setIsOpen(false)}
                                                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-100 hover:border-brand-400 text-xs font-bold text-slate-800"
                                                            >
                                                                <span className="truncate">{resItem.title_bn || resItem.title}</span>
                                                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-brand-700 text-[11px] font-black shrink-0">
                                                                    {resItem.is_premium ? `৳${Math.round(Number(resItem.price || 0))}` : 'Free'}
                                                                </span>
                                                            </Link>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Matching Campaign Cards */}
                                            {msg.campaigns && msg.campaigns.length > 0 && (
                                                <div className="w-full space-y-2 pt-1">
                                                    <span className="text-[11px] font-bold text-slate-500 block px-1">
                                                        {language === 'bn' ? 'পছন্দসই ফ্রেম বেছে নিন:' : 'Matching frames:'}
                                                    </span>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {msg.campaigns.map((camp: any) => {
                                                            const campTitle =
                                                                language === 'bn' && camp.title_bn ? camp.title_bn : camp.title;
                                                            const imgUrl = camp.thumbnail_url || camp.frame_url;
                                                            return (
                                                                <div
                                                                    key={camp.id}
                                                                    className="bg-white rounded-2xl border border-emerald-100 p-2 shadow-2xs hover:shadow-md hover:border-brand-300 transition-all flex flex-col justify-between group"
                                                                >
                                                                    <div className="aspect-square w-full rounded-xl bg-emerald-50/40 overflow-hidden relative mb-2 flex items-center justify-center">
                                                                        <img
                                                                            src={imgUrl}
                                                                            alt={campTitle || 'ফ্রেম প্রিভিউ'}
                                                                            loading="lazy"
                                                                            className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                                                                            {campTitle}
                                                                        </h4>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleSelectCampaign(camp)}
                                                                            className="mt-2 w-full py-1.5 px-2 bg-emerald-50 hover:bg-brand-600 hover:text-white text-brand-800 font-bold text-[11px] rounded-xl transition-colors flex items-center justify-center gap-1 active:scale-95"
                                                                        >
                                                                            <span>{language === 'bn' ? 'ফ্রেমটি নিন' : 'Select'}</span>
                                                                            <ArrowRight className="w-3 h-3" />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Per-Message In-Chat Photo Studio */}
                                            {msg.promptForUpload && msg.selectedCampaign && (
                                                <div className="w-full">
                                                    {msgPhoto ? (
                                                        <AiFrameMiniStudio
                                                            campaign={msg.selectedCampaign}
                                                            userPhotoFile={msgPhoto.file}
                                                            userPhotoUrl={msgPhoto.url}
                                                            onPhotoChange={(file) => handlePhotoForMessage(msg.id, file)}
                                                            language={language}
                                                            compact={true}
                                                        />
                                                    ) : (
                                                        <div className="w-full bg-white rounded-2xl border border-emerald-200 p-3.5 shadow-sm space-y-3">
                                                            <div className="flex items-center gap-2 border-b border-emerald-50 pb-2">
                                                                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-brand-700 flex items-center justify-center shrink-0">
                                                                    <Upload className="w-4 h-4" />
                                                                </div>
                                                                <span className="text-xs font-bold text-slate-800">
                                                                    {language === 'bn' ? 'ছবি নির্বাচন করুন' : 'Select Photo to Frame'}
                                                                </span>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    uploadTargetMsgIdRef.current = msg.id;
                                                                    fileInputRef.current?.click();
                                                                }}
                                                                className="w-full py-3 px-3 rounded-xl border-2 border-dashed border-emerald-300 hover:border-brand-600 bg-emerald-50/50 hover:bg-emerald-50 text-brand-800 font-extrabold text-xs flex items-center justify-center gap-2 transition-colors"
                                                            >
                                                                <ImageIcon className="w-4 h-4 text-brand-600" />
                                                                <span>{language === 'bn' ? 'আপনার ছবি আপলোড করুন' : 'Upload Your Photo'}</span>
                                                            </button>

                                                            <Link
                                                                href={`/campaigns/${msg.selectedCampaign.slug}/editor`}
                                                                onClick={() => setIsOpen(false)}
                                                                className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                                                            >
                                                                <ArrowRight className="w-3.5 h-3.5" />
                                                                <span>{language === 'bn' ? 'ফুল স্টুডিও এডিটরে খুলুন' : 'Open Full Studio Editor'}</span>
                                                            </Link>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {/* Timestamp + Copy + Read-Aloud + Feedback Actions */}
                                            <div className={`flex items-center gap-2 px-1 ${msg.sender === 'bot' ? 'pl-7' : ''}`}>
                                                <span className="text-[11px] text-slate-400">{msg.timestamp}</span>
                                                {msg.sender === 'bot' && msg.text && !msg.id.startsWith('welcome-') && (
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopy(msg.id, msg.text)}
                                                            className="p-1 rounded-md text-slate-400 hover:text-brand-700 hover:bg-emerald-50 transition-colors"
                                                            title="কপি করুন"
                                                            aria-label="কপি করুন"
                                                        >
                                                            {copiedId === msg.id ? (
                                                                <Check className="w-3.5 h-3.5 text-brand-600" />
                                                            ) : (
                                                                <Copy className="w-3.5 h-3.5" />
                                                            )}
                                                        </button>
                                                        {ttsSupported && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleSpeak(msg)}
                                                                className={`p-1 rounded-md transition-colors ${
                                                                    speakingId === msg.id
                                                                        ? 'text-brand-700 bg-emerald-100'
                                                                        : 'text-slate-400 hover:text-brand-700 hover:bg-emerald-50'
                                                                }`}
                                                                title={speakingId === msg.id ? 'পড়া থামান' : 'পড়ে শুনুন'}
                                                                aria-label={speakingId === msg.id ? 'পড়া থামান' : 'পড়ে শুনুন'}
                                                            >
                                                                {speakingId === msg.id ? (
                                                                    <VolumeX className="w-3.5 h-3.5" />
                                                                ) : (
                                                                    <Volume2 className="w-3.5 h-3.5" />
                                                                )}
                                                            </button>
                                                        )}
                                                        {msg.logId && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleFeedback(msg, 'up')}
                                                                    className={`p-1 rounded-md transition-colors ${
                                                                        msg.feedback === 'up'
                                                                            ? 'text-brand-700 bg-emerald-100'
                                                                            : 'text-slate-400 hover:text-brand-700 hover:bg-emerald-50'
                                                                    }`}
                                                                    title="সহায়ক হয়েছে"
                                                                    aria-label="সহায়ক হয়েছে"
                                                                >
                                                                    <ThumbsUp className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleFeedback(msg, 'down')}
                                                                    className={`p-1 rounded-md transition-colors ${
                                                                        msg.feedback === 'down'
                                                                            ? 'text-rose-700 bg-rose-100'
                                                                            : 'text-slate-400 hover:text-rose-700 hover:bg-rose-50'
                                                                    }`}
                                                                    title="উন্নতি প্রয়োজন"
                                                                    aria-label="উন্নতি প্রয়োজন"
                                                                >
                                                                    <ThumbsDown className="w-3.5 h-3.5" />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Contextual Follow-Up Chips on latest bot message */}
                                            {isLatestBot && !isLoading && msg.followUps && msg.followUps.length > 0 && (
                                                <div className="flex flex-wrap gap-1.5 pl-7 pt-0.5">
                                                    {msg.followUps.map((chip) => (
                                                        <button
                                                            key={chip}
                                                            type="button"
                                                            onClick={() => handleSendMessage(chip)}
                                                            className="px-2.5 py-1 rounded-full bg-white hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200 text-[11px] font-bold transition-colors"
                                                        >
                                                            ↳ {chip}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                                {isLoading && (messages[messages.length - 1]?.sender !== 'bot') && (
                                    <div className="flex items-center justify-between gap-2 text-brand-700 text-xs px-3 py-2 bg-white rounded-xl border border-emerald-100 w-fit">
                                        <div className="flex items-center gap-2">
                                            <Sparkles className="w-3.5 h-3.5 animate-spin" />
                                            <span>{botName} উত্তর লিখছে...</span>
                                        </div>
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>

                            {/* Quick Suggestions */}
                            {suggestions.length > 0 && (
                                <div className="bg-emerald-50/50 px-3 py-2 border-t border-emerald-100 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0 [-webkit-overflow-scrolling:touch]">
                                    {suggestions.map((chip: string, idx: number) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handleSendMessage(chip)}
                                            className="px-3 py-1 rounded-full bg-white hover:bg-brand-600 text-[11px] font-bold text-slate-700 hover:text-white border border-emerald-200 transition-colors shrink-0 whitespace-nowrap"
                                        >
                                            {chip}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Composer */}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSendMessage(inputValue);
                                }}
                                className="p-2.5 sm:p-3 bg-white border-t border-emerald-100 flex items-center gap-2 shrink-0"
                            >
                                {speechSupported && (
                                    <button
                                        type="button"
                                        onClick={handleToggleVoice}
                                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                            isListening
                                                ? 'bg-rose-500 text-white border-rose-500'
                                                : 'bg-emerald-50 text-brand-700 border-emerald-200 hover:bg-emerald-100'
                                        }`}
                                        title={isListening ? 'শোনা বন্ধ করুন' : 'ভয়েস দিয়ে বলুন'}
                                        aria-label={isListening ? 'শোনা বন্ধ করুন' : 'ভয়েস ইনপুট'}
                                    >
                                        {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                                    </button>
                                )}

                                <input
                                    ref={inputRef}
                                    type="text"
                                    maxLength={1000}
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    placeholder={
                                        isListening
                                            ? language === 'bn'
                                                ? 'শুনছি... কথা বলুন'
                                                : 'Listening...'
                                            : language === 'bn'
                                              ? 'কোন ফ্রেম বা টুল লাগবে লিখুন...'
                                              : 'Ask for any frame or tool...'
                                    }
                                    className="flex-1 py-2 px-3.5 rounded-full border border-emerald-200 text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                                />

                                {isLoading ? (
                                    <button
                                        type="button"
                                        onClick={handleStopGeneration}
                                        className="w-9 h-9 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm active:scale-90 transition-transform"
                                        title={language === 'bn' ? 'থামান' : 'Stop'}
                                        aria-label={language === 'bn' ? 'থামান' : 'Stop'}
                                    >
                                        <Square className="w-3.5 h-3.5 fill-white" />
                                    </button>
                                ) : (
                                    <button
                                        type="submit"
                                        disabled={!inputValue.trim()}
                                        className="w-9 h-9 rounded-full emerald-gradient hover:opacity-95 text-white flex items-center justify-center shrink-0 shadow-md shadow-brand-600/25 active:scale-90 transition-transform disabled:opacity-40"
                                        title={language === 'bn' ? 'পাঠান' : 'Send'}
                                        aria-label={language === 'bn' ? 'পাঠান' : 'Send'}
                                    >
                                        <Send className="w-4 h-4 ml-0.5" />
                                    </button>
                                )}
                            </form>
                            {inputValue.length > 800 && (
                                <div className="px-4 pb-1.5 bg-white text-right text-[11px] font-bold text-amber-700">
                                    {inputValue.length}/1000
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </>
    );
}
