import React, { useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    Sparkles,
    X,
    Send,
    ShieldCheck,
    AlertTriangle,
    CheckCircle2,
    XCircle,
    ArrowRight,
    Mic,
    MicOff,
    History,
    RefreshCw,
    Copy,
    Check,
    RotateCcw,
} from 'lucide-react';
import { renderAiMessage } from '@/lib/aiMessageRenderer';

interface CopilotMetric {
    label: string;
    value: string;
}

interface CopilotItem {
    title: string;
    subtitle: string;
    badge?: string;
    href?: string;
}

interface CopilotLink {
    label: string;
    href: string;
}

interface PendingAction {
    log_id: number;
    action_key: string;
    title: string;
    description: string;
    risk: 'low' | 'medium' | 'high' | string;
    confirm_label: string;
    reversible?: boolean;
}

interface CopilotMessage {
    id: string;
    sender: 'admin' | 'copilot';
    text: string;
    timestamp: string;
    metrics?: CopilotMetric[];
    items?: CopilotItem[];
    links?: CopilotLink[];
    pendingAction?: PendingAction | null;
    actionStatus?: 'pending_confirm' | 'confirmed' | 'cancelled' | 'reverted' | 'failed';
    actionResultText?: string;
    canUndo?: boolean;
}

const SESSION_KEY = 'atrbd_admin_copilot_session_v1';
const QUICK_COMMANDS = [
    'আজকের আয়',
    'পেন্ডিং কাজ',
    'পেন্ডিং ফ্রেম দেখাও',
    'এরর লগ',
    'মিসিং ডিমান্ড',
    'মিডিয়া স্টোরেজ',
    '৭ দিনের প্রোমো ড্রাফট',
    'সাইট হেলথ',
    'ক্যাশ ক্লিয়ার',
];

const DEFAULT_WELCOME: CopilotMessage = {
    id: 'welcome',
    sender: 'copilot',
    text: 'স্বাগতম সুপার অ্যাডমিন! আমি আপনার **Super Admin Copilot (ধাপ ১ ও ২)**।\n\nরিপোর্ট দেখা, ফ্রেম অ্যাপ্রুভ/পিন/প্রাইস, ইউজার ক্রেডিট, হোমপেজ টেম্পলেট, প্রোমো ড্রাফট, ক্রন বা ক্যাশ — সবই এখান থেকে করা যাবে (`Alt+A` চেপে খুলুন/বন্ধ করুন)। পরিবর্তনমূলক সব কাজ আপনার **অনুমোদন** ছাড়া হবে না।',
    timestamp: '',
};

function loadSessionMessages(): CopilotMessage[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.sessionStorage.getItem(SESSION_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.slice(-30);
    } catch {
        return [];
    }
}

export default function AdminCopilotDrawer() {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [busyLogId, setBusyLogId] = useState<number | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isListening, setIsListening] = useState(false);
    const [speechSupported, setSpeechSupported] = useState(false);
    const [messages, setMessages] = useState<CopilotMessage[]>(() => {
        const stored = loadSessionMessages();
        return stored.length > 0
            ? stored
            : [{ ...DEFAULT_WELCOME, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }];
    });

    const endRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const recognitionRef = useRef<any>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            setSpeechSupported(Boolean(SR));
        }
    }, []);

    // Persist chat across admin page transitions
    useEffect(() => {
        if (typeof window === 'undefined' || messages.length === 0) return;
        try {
            window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(messages.slice(-30)));
        } catch {
            // ignore quota errors
        }
    }, [messages]);

    // Global Alt+A toggle shortcut inside Admin panel
    useEffect(() => {
        const onGlobalKey = (e: KeyboardEvent) => {
            if (e.altKey && (e.key === 'a' || e.key === 'A')) {
                e.preventDefault();
                setIsOpen((prev) => !prev);
            } else if (e.key === 'Escape' && isOpen) {
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', onGlobalKey);
        return () => window.removeEventListener('keydown', onGlobalKey);
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && window.innerWidth >= 640) {
            setTimeout(() => inputRef.current?.focus(), 60);
        }
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) {
            endRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen, loading]);

    useEffect(() => {
        return () => {
            try {
                recognitionRef.current?.stop();
            } catch {
                // noop
            }
        };
    }, []);

    const csrfToken = () =>
        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null)?.content || '';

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
            const rec = new SR();
            rec.lang = 'bn-BD';
            rec.interimResults = true;
            rec.maxAlternatives = 1;
            rec.onresult = (event: any) => {
                const transcript = Array.from(event.results || [])
                    .map((r: any) => r[0]?.transcript || '')
                    .join(' ')
                    .trim();
                if (transcript) setInput(transcript);
            };
            rec.onerror = () => setIsListening(false);
            rec.onend = () => setIsListening(false);
            recognitionRef.current = rec;
            setIsListening(true);
            rec.start();
        } catch {
            setIsListening(false);
        }
    };

    const sendCommand = async (rawText: string) => {
        const text = rawText.trim();
        if (!text || loading) return;

        if (isListening) {
            try {
                recognitionRef.current?.stop();
            } catch {
                // noop
            }
            setIsListening(false);
        }

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setMessages((prev) => [
            ...prev,
            { id: 'u-' + Date.now(), sender: 'admin', text, timestamp: time },
        ]);
        setInput('');
        setLoading(true);

        try {
            const res = await fetch('/admin/copilot/ask', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({ message: text }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.ok) {
                setMessages((prev) => [
                    ...prev,
                    {
                        id: 'e-' + Date.now(),
                        sender: 'copilot',
                        text: data?.message || data?.reply || 'কমান্ডটি প্রসেস করা যায়নি। আবার চেষ্টা করুন।',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
                return;
            }

            setMessages((prev) => [
                ...prev,
                {
                    id: 'c-' + Date.now(),
                    sender: 'copilot',
                    text: data.reply || '',
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    metrics: Array.isArray(data.metrics) ? data.metrics : [],
                    items: Array.isArray(data.items) ? data.items : [],
                    links: Array.isArray(data.links) ? data.links : [],
                    pendingAction: data.pending_action || null,
                    actionStatus: data.pending_action ? 'pending_confirm' : undefined,
                },
            ]);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: 'err-' + Date.now(),
                    sender: 'copilot',
                    text: 'সার্ভার সংযোগে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।',
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = (id: string, text: string) => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setCopiedId(id);
        setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    };

    const resolvePendingAction = async (
        msgId: string,
        logId: number,
        mode: 'confirm' | 'cancel' | 'undo'
    ) => {
        if (busyLogId !== null) return;
        setBusyLogId(logId);
        try {
            const res = await fetch(`/admin/copilot/${mode}/${logId}`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                },
            });
            const data = await res.json().catch(() => null);
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === msgId
                        ? {
                              ...m,
                              actionStatus:
                                  data?.status ||
                                  (mode === 'confirm'
                                      ? 'confirmed'
                                      : mode === 'undo'
                                        ? 'reverted'
                                        : 'cancelled'),
                              canUndo: mode === 'confirm' ? Boolean(data?.can_undo) : false,
                              actionResultText:
                                  data?.reply ||
                                  (mode === 'confirm'
                                      ? 'কাজটি সম্পন্ন হয়েছে।'
                                      : mode === 'undo'
                                        ? 'পূর্বাবস্থায় ফেরানো হয়েছে।'
                                        : 'কাজটি বাতিল করা হয়েছে।'),
                              links: Array.isArray(data?.links) && data.links.length > 0 ? data.links : m.links,
                          }
                        : m
                )
            );
        } catch {
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === msgId
                        ? {
                              ...m,
                              actionStatus: 'failed',
                              actionResultText: 'নেটওয়ার্ক সমস্যায় অ্যাকশন সম্পন্ন হয়নি।',
                          }
                        : m
                )
            );
        } finally {
            setBusyLogId(null);
        }
    };

    return (
        <>
            {!isOpen && (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900 hover:bg-emerald-900 text-white shadow-xl border border-emerald-400/40 text-xs font-extrabold transition-all hover:scale-105 active:scale-95"
                    title="Super Admin Copilot খুলুন"
                >
                    <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
                    <span>Admin Copilot</span>
                </button>
            )}

            {isOpen && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div
                        className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
                        onClick={() => setIsOpen(false)}
                    />
                    <aside className="relative z-10 w-full sm:max-w-[440px] h-[100dvh] bg-white shadow-2xl border-l border-emerald-100 flex flex-col">
                        {/* Header */}
                        <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                                    <Sparkles className="w-5 h-5 text-amber-300 fill-amber-300" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-black truncate flex items-center gap-1.5">
                                        <span>Super Admin Copilot</span>
                                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    </h3>
                                    <p className="text-[11px] text-slate-300 truncate">
                                        নিরাপদ রিড রিপোর্ট ও কনফার্ম-গেটেড অ্যাকশন
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                <Link
                                    href="/admin/copilot"
                                    onClick={() => setIsOpen(false)}
                                    className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
                                    title="সম্পূর্ণ অডিট লগ"
                                >
                                    <History className="w-4 h-4" />
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        try {
                                            window.sessionStorage.removeItem(SESSION_KEY);
                                        } catch {
                                            // noop
                                        }
                                        setMessages([
                                            {
                                                id: 'w-' + Date.now(),
                                                sender: 'copilot',
                                                text: 'নতুন সেশন শুরু হয়েছে। কী তথ্য দেখতে বা কোন অনুমোদিত কাজ করতে চান বলুন।',
                                                timestamp: new Date().toLocaleTimeString([], {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                }),
                                            },
                                        ]);
                                    }}
                                    className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
                                    title="রিসেট"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
                                    title="বন্ধ করুন"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Quick Commands */}
                        <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
                            {QUICK_COMMANDS.map((cmd) => (
                                <button
                                    key={cmd}
                                    type="button"
                                    onClick={() => sendCommand(cmd)}
                                    className="px-2.5 py-1 rounded-full bg-white hover:bg-slate-900 text-slate-700 hover:text-white border border-slate-200 text-[11px] font-bold whitespace-nowrap transition-colors shrink-0"
                                >
                                    {cmd}
                                </button>
                            ))}
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-3.5 space-y-4 bg-[#f8fafc]">
                            {messages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${
                                        msg.sender === 'admin' ? 'items-end' : 'items-start'
                                    } space-y-2`}
                                >
                                    <div
                                        className={`max-w-[92%] p-3 rounded-2xl text-[13px] leading-relaxed shadow-2xs ${
                                            msg.sender === 'admin'
                                                ? 'bg-slate-900 text-white rounded-br-sm font-medium'
                                                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                                        }`}
                                    >
                                        {renderAiMessage(msg.text, msg.sender === 'admin', () => setIsOpen(false))}
                                    </div>

                                    {/* Metrics Grid */}
                                    {msg.metrics && msg.metrics.length > 0 && (
                                        <div className="grid grid-cols-2 gap-2 w-full">
                                            {msg.metrics.map((m) => (
                                                <div
                                                    key={m.label}
                                                    className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs"
                                                >
                                                    <div className="text-[11px] font-semibold text-slate-500">
                                                        {m.label}
                                                    </div>
                                                    <div className="text-sm font-black text-slate-900 mt-0.5">
                                                        {m.value}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Item List */}
                                    {msg.items && msg.items.length > 0 && (
                                        <div className="w-full space-y-1.5">
                                            {msg.items.map((item, idx) => (
                                                <div
                                                    key={`${item.title}-${idx}`}
                                                    className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-slate-900 truncate">
                                                            {item.title}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 truncate">
                                                            {item.subtitle}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        {item.badge && (
                                                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-black">
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                        {item.href && (
                                                            <Link
                                                                href={item.href}
                                                                onClick={() => setIsOpen(false)}
                                                                className="p-1 rounded-lg bg-emerald-50 hover:bg-brand-600 text-brand-700 hover:text-white transition-colors"
                                                                title="খুলুন"
                                                            >
                                                                <ArrowRight className="w-3.5 h-3.5" />
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Write Action Preview & Confirm Card */}
                                    {msg.pendingAction && (
                                        <div
                                            className={`w-full rounded-2xl border p-3.5 space-y-2.5 shadow-sm ${
                                                msg.pendingAction.risk === 'high'
                                                    ? 'bg-rose-50/70 border-rose-200'
                                                    : 'bg-amber-50/70 border-amber-200'
                                            }`}
                                        >
                                            <div className="flex items-start gap-2">
                                                <AlertTriangle
                                                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                                                        msg.pendingAction.risk === 'high'
                                                            ? 'text-rose-600'
                                                            : 'text-amber-600'
                                                    }`}
                                                />
                                                <div className="min-w-0">
                                                    <div className="text-xs font-black text-slate-900">
                                                        {msg.pendingAction.title}
                                                    </div>
                                                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                                                        {msg.pendingAction.description}
                                                    </p>
                                                </div>
                                            </div>

                                            {msg.actionStatus === 'pending_confirm' ? (
                                                <div className="flex items-center gap-2 pt-1">
                                                    <button
                                                        type="button"
                                                        disabled={busyLogId === msg.pendingAction.log_id}
                                                        onClick={() =>
                                                            resolvePendingAction(
                                                                msg.id,
                                                                msg.pendingAction!.log_id,
                                                                'confirm'
                                                            )
                                                        }
                                                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold text-white transition-opacity disabled:opacity-50 ${
                                                            msg.pendingAction.risk === 'high'
                                                                ? 'bg-rose-600 hover:bg-rose-700'
                                                                : 'bg-brand-600 hover:bg-brand-700'
                                                        }`}
                                                    >
                                                        {busyLogId === msg.pendingAction.log_id
                                                            ? 'চলছে...'
                                                            : msg.pendingAction.confirm_label}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyLogId === msg.pendingAction.log_id}
                                                        onClick={() =>
                                                            resolvePendingAction(
                                                                msg.id,
                                                                msg.pendingAction!.log_id,
                                                                'cancel'
                                                            )
                                                        }
                                                        className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold"
                                                    >
                                                        বাতিল
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                    <div
                                                        className={`flex items-center gap-1.5 text-xs font-bold ${
                                                            msg.actionStatus === 'confirmed'
                                                                ? 'text-emerald-700'
                                                                : msg.actionStatus === 'reverted'
                                                                  ? 'text-sky-700'
                                                                  : msg.actionStatus === 'cancelled'
                                                                    ? 'text-slate-600'
                                                                    : 'text-rose-700'
                                                        }`}
                                                    >
                                                        {msg.actionStatus === 'confirmed' ? (
                                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                        ) : msg.actionStatus === 'reverted' ? (
                                                            <RotateCcw className="w-4 h-4 shrink-0" />
                                                        ) : (
                                                            <XCircle className="w-4 h-4 shrink-0" />
                                                        )}
                                                        <span>{msg.actionResultText}</span>
                                                    </div>
                                                    {msg.actionStatus === 'confirmed' && msg.canUndo && (
                                                        <button
                                                            type="button"
                                                            disabled={busyLogId === msg.pendingAction.log_id}
                                                            onClick={() =>
                                                                resolvePendingAction(
                                                                    msg.id,
                                                                    msg.pendingAction!.log_id,
                                                                    'undo'
                                                                )
                                                            }
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-extrabold shrink-0"
                                                        >
                                                            <RotateCcw className="w-3 h-3" /> Undo
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Direct Links */}
                                    {msg.links && msg.links.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {msg.links.map((lk) => (
                                                <Link
                                                    key={lk.href}
                                                    href={lk.href}
                                                    onClick={() => setIsOpen(false)}
                                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 text-[11px] font-bold transition-colors"
                                                >
                                                    <span>{lk.label}</span>
                                                    <ArrowRight className="w-3 h-3" />
                                                </Link>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex items-center gap-2 px-1">
                                        <span className="text-[11px] text-slate-400">{msg.timestamp}</span>
                                        {msg.sender === 'copilot' && msg.text && (
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(msg.id, msg.text)}
                                                className="p-0.5 rounded text-slate-400 hover:text-brand-700"
                                                title="কপি করুন"
                                            >
                                                {copiedId === msg.id ? (
                                                    <Check className="w-3.5 h-3.5 text-brand-600" />
                                                ) : (
                                                    <Copy className="w-3.5 h-3.5" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {loading && (
                                <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600">
                                    <Sparkles className="w-3.5 h-3.5 text-brand-600 animate-spin" />
                                    <span>বিশ্লেষণ করছি...</span>
                                </div>
                            )}

                            <div ref={endRef} />
                        </div>

                        {/* Composer */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                sendCommand(input);
                            }}
                            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
                        >
                            {speechSupported && (
                                <button
                                    type="button"
                                    onClick={handleToggleVoice}
                                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                        isListening
                                            ? 'bg-rose-500 text-white border-rose-500'
                                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                    }`}
                                    title={isListening ? 'শোনা বন্ধ করুন' : 'বাংলায় বলুন'}
                                >
                                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                                </button>
                            )}
                            <input
                                ref={inputRef}
                                type="text"
                                maxLength={1000}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder={isListening ? 'শুনছি... কথা বলুন' : 'কমান্ড লিখুন (যেমন: আজকের আয়)...'}
                                className="flex-1 py-2 px-3.5 rounded-full border border-slate-300 text-[13px] focus:border-slate-900 focus:ring-slate-900/15"
                            />
                            <button
                                type="submit"
                                disabled={loading || !input.trim()}
                                className="w-9 h-9 rounded-full bg-slate-900 hover:bg-emerald-800 text-white flex items-center justify-center shrink-0 disabled:opacity-40"
                                title="পাঠান"
                            >
                                <Send className="w-4 h-4 ml-0.5" />
                            </button>
                        </form>
                    </aside>
                </div>
            )}
        </>
    );
}
