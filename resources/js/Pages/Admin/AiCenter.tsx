import React, { useState } from 'react';
import { toast } from '@/Context/ToastContext';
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
    KeyRound,
    RefreshCw,
    Download,
    Volume2,
    Image as ImageIcon,
    Route,
    Coins,
    Clock,
} from 'lucide-react';

type AiProviderId = 'gemini' | 'openai' | 'groq' | 'openrouter' | 'deepseek' | 'claude' | 'custom' | 'local';
type RoutingChoice = 'default' | AiProviderId;

interface AiLogItem {
    id: number;
    mode: string;
    task?: string;
    prompt: string;
    reply_preview?: string;
    engine: string;
    model?: string;
    status?: string;
    fallback_used?: boolean;
    total_tokens?: number;
    estimated_cost_usd?: number;
    latency_ms?: number;
    error_message?: string | null;
    feedback?: 'up' | 'down' | null;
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
        apiRequests: number;
        localRequests: number;
        captionRequests: number;
        headlineRequests: number;
        totalTokens?: number;
        todayTokens?: number;
        totalCostUsd?: number;
        avgLatencyMs?: number;
        fallbackCount?: number;
        failedCount?: number;
        positiveFeedback?: number;
        negativeFeedback?: number;
    };
    missingDemand?: { prompt: string; hits: number; last_seen: string }[];
    providerBreakdown?: { engine: string; count: number; tokens: number; cost: number }[];
    logs: AiLogItem[];
    logPagination?: {
        current_page: number;
        last_page: number;
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    } | null;
    logFilters?: {
        mode?: string;
        engine?: string;
        status?: string;
        q?: string;
    };
    providerStatus: Record<string, { has_key: boolean; masked_key: string }>;
    activeEngine: {
        provider: string;
        name: string;
        model: string;
        configured: boolean;
    };
    aiConfig: {
        ai_provider: AiProviderId;
        ai_fallback_provider?: string;
        ai_task_routing?: { chat: RoutingChoice; copy: RoutingChoice; news: RoutingChoice };
        ai_response_cache_enabled?: boolean;
        ai_log_retention_days?: number;
        ai_assistant_enabled: boolean;
        ai_chat_widget_enabled: boolean;
        ai_studio_page_enabled: boolean;
        ai_caption_generator_enabled: boolean;
        ai_news_headline_enabled: boolean;
        enable_ai_bg_removal: boolean;
        bg_remover_provider?: 'browser' | 'removebg';
        ai_auto_center_enabled: boolean;
        ai_image_generation_enabled?: boolean;
        ai_tts_provider?: string;
        ai_tts_model?: string;
        ai_tts_voice?: string;
        ai_tts_custom_url?: string;
        gemini_model: string;
        openai_model: string;
        groq_model: string;
        openrouter_model: string;
        deepseek_model: string;
        claude_model: string;
        ai_custom_base_url: string;
        ai_custom_model: string;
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

const PROVIDER_CARDS: {
    id: AiProviderId;
    title: string;
    badge: string;
    desc: string;
    keyField?: 'gemini_api_key' | 'openai_api_key' | 'groq_api_key' | 'openrouter_api_key' | 'deepseek_api_key' | 'claude_api_key' | 'ai_custom_api_key';
    modelField?: 'gemini_model' | 'openai_model' | 'groq_model' | 'openrouter_model' | 'deepseek_model' | 'claude_model' | 'ai_custom_model';
    keyPlaceholder?: string;
    modelPresets?: { id: string; label: string }[];
    getKeyUrl?: string;
}[] = [
    {
        id: 'gemini',
        title: 'Google Gemini',
        badge: 'ফ্রি টিয়ার',
        desc: 'দ্রুত বাংলা ও ইংরেজি উত্তর, ফ্রি API টিয়ার।',
        keyField: 'gemini_api_key',
        modelField: 'gemini_model',
        keyPlaceholder: 'AIzaSy...',
        getKeyUrl: 'https://aistudio.google.com/apikey',
        modelPresets: [
            { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (দ্রুত ও সাশ্রয়ী ★)' },
            { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (স্মার্ট ও স্ট্যান্ডার্ড)' },
            { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro (প্রিমিয়াম রিজনিং)' },
            { id: 'gemini-2.0-flash', label: 'gemini-2.0-flash (স্টেবল)' },
        ],
    },
    {
        id: 'openai',
        title: 'OpenAI (ChatGPT)',
        badge: 'জনপ্রিয়',
        desc: 'GPT-4o / 4.1 দিয়ে প্রফেশনাল বাংলা ও কপিরাইটিং।',
        keyField: 'openai_api_key',
        modelField: 'openai_model',
        keyPlaceholder: 'sk-proj-...',
        getKeyUrl: 'https://platform.openai.com/api-keys',
        modelPresets: [
            { id: 'gpt-4o-mini', label: 'gpt-4o-mini (দ্রুত ও সাশ্রয়ী — প্রস্তাবিত)' },
            { id: 'gpt-4.1-mini', label: 'gpt-4.1-mini (নতুন ও স্মার্ট)' },
            { id: 'gpt-4o', label: 'gpt-4o (প্রিমিয়াম)' },
            { id: 'gpt-4.1', label: 'gpt-4.1 (হাই-এন্ড)' },
        ],
    },
    {
        id: 'groq',
        title: 'Groq AI',
        badge: 'ফ্রি ও ফাস্ট',
        desc: 'আল্ট্রা-ফাস্ট Llama 3.3 ও Qwen — ফ্রি টিয়ার আছে।',
        keyField: 'groq_api_key',
        modelField: 'groq_model',
        keyPlaceholder: 'gsk_...',
        getKeyUrl: 'https://console.groq.com/keys',
        modelPresets: [
            { id: 'llama-3.3-70b-versatile', label: 'llama-3.3-70b-versatile (সেরা ও ফ্রি)' },
            { id: 'llama-3.1-8b-instant', label: 'llama-3.1-8b-instant (সুপার ফাস্ট)' },
            { id: 'qwen-qwq-32b', label: 'qwen-qwq-32b (স্মার্ট)' },
        ],
    },
    {
        id: 'openrouter',
        title: 'OpenRouter',
        badge: '১০০+ মডেল',
        desc: '১টা Key দিয়ে ফ্রি (:free) ও পেইড যেকোনো মডেল!',
        keyField: 'openrouter_api_key',
        modelField: 'openrouter_model',
        keyPlaceholder: 'sk-or-v1-...',
        getKeyUrl: 'https://openrouter.ai/keys',
        modelPresets: [
            { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (:free — একদম ফ্রি)' },
            { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (:free — ফ্রি)' },
            { id: 'google/gemini-2.0-flash-exp:free', label: 'Gemini 2.0 Flash (:free — ফ্রি)' },
            { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini' },
            { id: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku' },
        ],
    },
    {
        id: 'deepseek',
        title: 'DeepSeek AI',
        badge: 'কম খরচ',
        desc: 'অত্যন্ত সাশ্রয়ী মূল্যে চমৎকার বাংলা ও টেক্সট AI।',
        keyField: 'deepseek_api_key',
        modelField: 'deepseek_model',
        keyPlaceholder: 'sk-...',
        getKeyUrl: 'https://platform.deepseek.com/api_keys',
        modelPresets: [
            { id: 'deepseek-chat', label: 'deepseek-chat (দ্রুত ও সেরা)' },
            { id: 'deepseek-reasoner', label: 'deepseek-reasoner (ডিপ থিংকিং)' },
        ],
    },
    {
        id: 'claude',
        title: 'Anthropic Claude',
        badge: 'প্রিমিয়াম বাংলা',
        desc: 'সবচেয়ে ন্যাচারাল ও সাবলীল বাংলা লেখার জন্য সেরা।',
        keyField: 'claude_api_key',
        modelField: 'claude_model',
        keyPlaceholder: 'sk-ant-...',
        getKeyUrl: 'https://console.anthropic.com/settings/keys',
        modelPresets: [
            { id: 'claude-3-5-haiku-latest', label: 'claude-3-5-haiku-latest (দ্রুত ও সাশ্রয়ী)' },
            { id: 'claude-sonnet-4-20250514', label: 'claude-sonnet-4 (প্রিমিয়াম)' },
            { id: 'claude-3-7-sonnet-latest', label: 'claude-3-7-sonnet (হাই কোয়ালিটি)' },
        ],
    },
    {
        id: 'custom',
        title: 'কাস্টম API',
        badge: 'যেকোনো AI',
        desc: 'যেকোনো OpenAI-Compatible URL, Key ও Model বসান।',
        keyField: 'ai_custom_api_key',
        modelField: 'ai_custom_model',
        keyPlaceholder: 'Bearer API Key...',
    },
    {
        id: 'local',
        title: 'ফ্রি লোকাল ইঞ্জিন',
        badge: '০ টাকা',
        desc: 'কোনো API Key ছাড়াই বিল্ট-ইন স্মার্ট বাংলা ইঞ্জিন।',
    },
];

export default function AiCenter({
    isSuperAdmin,
    stats,
    missingDemand = [],
    providerBreakdown = [],
    logs = [],
    logPagination = null,
    logFilters = {},
    providerStatus = {},
    activeEngine,
    aiConfig,
}: AiCenterProps) {
    const initialTab: 'controls' | 'knowledge' | 'logs' =
        logFilters.mode || logFilters.engine || logFilters.status || logFilters.q ? 'logs' : 'controls';
    const [activeTab, setActiveTab] = useState<'controls' | 'knowledge' | 'logs'>(initialTab);
    const [logSearch, setLogSearch] = useState(logFilters.q || '');
    const [filterMode, setFilterMode] = useState(logFilters.mode || '');
    const [filterEngine, setFilterEngine] = useState(logFilters.engine || '');
    const [filterStatus, setFilterStatus] = useState(logFilters.status || '');

    const [testingApi, setTestingApi] = useState(false);
    const [fetchingModels, setFetchingModels] = useState(false);
    const [liveModelsMap, setLiveModelsMap] = useState<Record<string, string[]>>({});
    const [liveModelsMsg, setLiveModelsMsg] = useState<string | null>(null);

    const form = useForm({
        ai_provider: (aiConfig.ai_provider || 'gemini') as AiProviderId,
        ai_fallback_provider: aiConfig.ai_fallback_provider || 'none',
        ai_task_routing: aiConfig.ai_task_routing || { chat: 'default', copy: 'default', news: 'default' },
        ai_response_cache_enabled: aiConfig.ai_response_cache_enabled ?? true,
        ai_log_retention_days: aiConfig.ai_log_retention_days ?? 60,
        ai_assistant_enabled: aiConfig.ai_assistant_enabled,
        ai_chat_widget_enabled: aiConfig.ai_chat_widget_enabled,
        ai_studio_page_enabled: aiConfig.ai_studio_page_enabled,
        ai_caption_generator_enabled: aiConfig.ai_caption_generator_enabled,
        ai_news_headline_enabled: aiConfig.ai_news_headline_enabled,
        enable_ai_bg_removal: aiConfig.enable_ai_bg_removal,
        bg_remover_provider: aiConfig.bg_remover_provider || 'browser',
        removebg_api_key: '',
        ai_auto_center_enabled: aiConfig.ai_auto_center_enabled,
        ai_image_generation_enabled: aiConfig.ai_image_generation_enabled ?? false,
        ai_tts_provider: aiConfig.ai_tts_provider || 'auto',
        ai_tts_api_key: '',
        ai_tts_model: aiConfig.ai_tts_model || 'tts-1',
        ai_tts_voice: aiConfig.ai_tts_voice || 'nova',
        ai_tts_custom_url: aiConfig.ai_tts_custom_url || '',
        gemini_api_key: '',
        openai_api_key: '',
        groq_api_key: '',
        openrouter_api_key: '',
        deepseek_api_key: '',
        claude_api_key: '',
        ai_custom_api_key: '',
        clear_active_key: false,
        gemini_model: aiConfig.gemini_model || 'gemini-2.5-flash-lite',
        openai_model: aiConfig.openai_model || 'gpt-4o-mini',
        groq_model: aiConfig.groq_model || 'llama-3.3-70b-versatile',
        openrouter_model: aiConfig.openrouter_model || 'meta-llama/llama-3.3-70b-instruct:free',
        deepseek_model: aiConfig.deepseek_model || 'deepseek-chat',
        claude_model: aiConfig.claude_model || 'claude-3-5-haiku-latest',
        ai_custom_base_url: aiConfig.ai_custom_base_url || '',
        ai_custom_model: aiConfig.ai_custom_model || '',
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

    const selectedProviderMeta = PROVIDER_CARDS.find((p) => p.id === form.data.ai_provider) || PROVIDER_CARDS[0];
    const selectedStatus = providerStatus[form.data.ai_provider] || { has_key: false, masked_key: '' };
    const discoveredModels = liveModelsMap[form.data.ai_provider] || [];

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/ai/settings', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData({
                    ...form.data,
                    gemini_api_key: '',
                    openai_api_key: '',
                    groq_api_key: '',
                    openrouter_api_key: '',
                    deepseek_api_key: '',
                    claude_api_key: '',
                    ai_custom_api_key: '',
                    ai_tts_api_key: '',
                    clear_active_key: false,
                });
            },
        });
    };

    const handleTestProvider = () => {
        setTestingApi(true);
        router.post(
            '/admin/ai/test',
            {
                ai_provider: form.data.ai_provider,
                gemini_api_key: form.data.gemini_api_key,
                openai_api_key: form.data.openai_api_key,
                groq_api_key: form.data.groq_api_key,
                openrouter_api_key: form.data.openrouter_api_key,
                deepseek_api_key: form.data.deepseek_api_key,
                claude_api_key: form.data.claude_api_key,
                ai_custom_api_key: form.data.ai_custom_api_key,
                gemini_model: form.data.gemini_model,
                openai_model: form.data.openai_model,
                groq_model: form.data.groq_model,
                openrouter_model: form.data.openrouter_model,
                deepseek_model: form.data.deepseek_model,
                claude_model: form.data.claude_model,
                ai_custom_base_url: form.data.ai_custom_base_url,
                ai_custom_model: form.data.ai_custom_model,
            },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'AI কানেকশন টেস্ট ব্যর্থ হয়েছে।');
                },
                onFinish: () => setTestingApi(false),
            }
        );
    };

    const handleFetchLiveModels = async () => {
        setFetchingModels(true);
        setLiveModelsMsg(null);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/admin/ai/models', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    ai_provider: form.data.ai_provider,
                    gemini_api_key: form.data.gemini_api_key,
                    openai_api_key: form.data.openai_api_key,
                    groq_api_key: form.data.groq_api_key,
                    openrouter_api_key: form.data.openrouter_api_key,
                    deepseek_api_key: form.data.deepseek_api_key,
                    claude_api_key: form.data.claude_api_key,
                    ai_custom_api_key: form.data.ai_custom_api_key,
                    ai_custom_base_url: form.data.ai_custom_base_url,
                }),
            });
            const data = await res.json().catch(() => null);
            if (data?.ok && Array.isArray(data.models)) {
                setLiveModelsMap((prev) => ({ ...prev, [form.data.ai_provider]: data.models }));
                setLiveModelsMsg(data.message || `${data.models.length}টি মডেল লোড হয়েছে`);
            } else {
                setLiveModelsMsg(data?.message || 'মডেল তালিকা লোড করা যায়নি');
            }
        } catch {
            setLiveModelsMsg('মডেল তালিকা লোড করতে সংযোগ সমস্যা হয়েছে');
        } finally {
            setFetchingModels(false);
        }
    };

    const applyLogFilters = (next?: { q?: string; mode?: string; engine?: string; status?: string }) => {
        const params: Record<string, string> = {};
        const qVal = next?.q ?? logSearch;
        const mVal = next?.mode ?? filterMode;
        const eVal = next?.engine ?? filterEngine;
        const sVal = next?.status ?? filterStatus;
        if (qVal.trim()) params.q = qVal.trim();
        if (mVal) params.mode = mVal;
        if (eVal) params.engine = eVal;
        if (sVal) params.status = sVal;
        router.get('/admin/ai', params, { preserveState: true, preserveScroll: true });
    };

    const featureSwitches: {
        key:
            | 'ai_assistant_enabled'
            | 'ai_chat_widget_enabled'
            | 'ai_studio_page_enabled'
            | 'ai_caption_generator_enabled'
            | 'ai_news_headline_enabled'
            | 'enable_ai_bg_removal'
            | 'ai_auto_center_enabled'
            | 'ai_response_cache_enabled'
            | 'ai_image_generation_enabled';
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
            title: 'নিউজ কার্ড হেডলাইন ও স্ক্রিপ্ট AI',
            desc: 'খবরের মূল অংশ থেকে শিরোনাম, সাবটাইটেল ও রিল ভিডিওর ভয়েস স্ক্রিপ্ট তৈরি।',
        },
        {
            key: 'enable_ai_bg_removal',
            title: 'AI ব্যাকগ্রাউন্ড রিমুভার ও স্টুডিও (WASM)',
            desc: 'ফটো এডিটর ও ব্যাকগ্রাউন্ড রিমুভার টুলে ১-ক্লিক ব্যাকগ্রাউন্ড মুছে ফেলা ও সিন ব্যাকড্রপ।',
        },
        {
            key: 'ai_auto_center_enabled',
            title: 'AI অটো-সেন্টার ও ফেস ফ্রেম ফিটিং',
            desc: 'ছবি আপলোডের সময় স্বয়ংক্রিয়ভাবে মুখ/বিষয়বস্তু শনাক্ত করে ফ্রেমের স্লটে বসাবে।',
        },
        {
            key: 'ai_response_cache_enabled',
            title: 'স্মার্ট প্রম্পট ক্যাশিং (খরচ কমান)',
            desc: 'একই ক্যাপশন/হেডলাইন বা সাধারণ প্রশ্ন বারবার এলে ক্যাশ থেকে $0 খরচে উত্তর দেবে।',
        },
        {
            key: 'ai_image_generation_enabled',
            title: 'ক্লাউড AI ব্যাকড্রপ ইমেজ জেনারেটর',
            desc: 'OpenAI/Gemini কী ব্যবহার করে প্রম্পট থেকে রিমুভ-বিজি স্টুডিও ব্যাকগ্রাউন্ড তৈরি চালু করুন।',
        },
    ];

    return (
        <AdminLayout
            title="ATRBD AI কন্ট্রোল সেন্টার"
            subtitle="মাল্টি-প্রোভাইডার রাউটিং, কস্ট ও টোকেন অ্যানালিটিক্স, লাইভ মডেল লিস্ট এবং ক্লাউড TTS/ব্যাকড্রপ ম্যানেজার"
        >
            <Head title="AI কন্ট্রোল সেন্টার — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Top Status Banner */}
                <div className="rounded-[24px] emerald-gradient p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25">
                                <span className={`w-2 h-2 rounded-full ${form.data.ai_assistant_enabled ? 'bg-emerald-300' : 'bg-rose-300'}`} />
                                {form.data.ai_assistant_enabled ? 'AI সিস্টেম সক্রিয়' : 'AI বন্ধ আছে'}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25">
                                <Cpu className="w-3.5 h-3.5 text-amber-300" />
                                প্রাইমারি ইঞ্জিন: {activeEngine?.configured ? `${activeEngine.name} (${activeEngine.model})` : 'ফ্রি লোকাল স্মার্ট ইঞ্জিন'}
                            </span>
                        </div>
                        <h2 className="text-xl font-black flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-amber-300" />
                            <span>{aiConfig.ai_bot_name_bn} — এন্টারপ্রাইজ AI ম্যানেজার</span>
                        </h2>
                        <p className="text-xs text-emerald-100 max-w-3xl">
                            মোট রিকোয়েস্ট: <strong>{stats.totalRequests.toLocaleString()}</strong> · আজকে: <strong>{stats.todayRequests.toLocaleString()}</strong> · মোট টোকেন: <strong>{(stats.totalTokens || 0).toLocaleString()}</strong> · আনুমানিক খরচ: <strong>${(stats.totalCostUsd || 0).toFixed(4)}</strong> · গড় গতি: <strong>{stats.avgLatencyMs || 0}ms</strong>
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                            href="/ai-studio"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold shadow-sm"
                        >
                            <span>লাইভ AI স্টুডিও</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                            type="button"
                            onClick={handleTestProvider}
                            disabled={testingApi}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold disabled:opacity-60"
                        >
                            <FlaskConical className="w-3.5 h-3.5" />
                            <span>{testingApi ? 'টেস্ট হচ্ছে...' : `${selectedProviderMeta.title} টেস্ট`}</span>
                        </button>
                    </div>
                </div>

                {/* Pill Tab Navigation */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                        {([
                            { id: 'controls', label: 'প্রোভাইডার, রাউটিং ও TTS', icon: Sliders },
                            { id: 'knowledge', label: 'বট পরিচয়, প্রম্পট ও নলেজ বেস', icon: BookOpen },
                            { id: 'logs', label: `কস্ট, অ্যানালিটিক্স ও লগ (${logPagination?.total ?? logs.length})`, icon: History },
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
                                {/* 1. MULTI-PROVIDER AI SELECTOR & CREDENTIALS */}
                                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                                <Cpu className="w-4 h-4 text-brand-600" /> অ্যাক্টিভ AI প্রোভাইডার নির্বাচন করুন
                                            </h3>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                যেকোনো প্রোভাইডার বেছে নিয়ে API Key ও Model সেভ করুন; নিচের টাস্ক রাউটিং দিয়ে ভিন্ন ভিন্ন কাজে আলাদা AI-ও চালানো যাবে।
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleTestProvider}
                                            disabled={testingApi}
                                            className="px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5"
                                        >
                                            <FlaskConical className="w-3.5 h-3.5" />
                                            <span>{testingApi ? 'টেস্ট হচ্ছে...' : '১-ক্লিক লাইভ টেস্ট'}</span>
                                        </button>
                                    </div>

                                    {/* 8 Provider Cards */}
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                        {PROVIDER_CARDS.map((card) => {
                                            const selected = form.data.ai_provider === card.id;
                                            const configured = card.id === 'local' || Boolean(providerStatus[card.id]?.has_key);
                                            return (
                                                <button
                                                    key={card.id}
                                                    type="button"
                                                    onClick={() => {
                                                        form.setData('ai_provider', card.id);
                                                        form.setData('clear_active_key', false);
                                                        setLiveModelsMsg(null);
                                                    }}
                                                    className={`text-left p-3.5 rounded-2xl border transition-all space-y-1 ${
                                                        selected
                                                            ? 'emerald-gradient text-white border-transparent shadow-md'
                                                            : 'bg-[#f9fdfb] hover:bg-white text-slate-800 border-emerald-100 hover:border-brand-400'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="text-xs font-black truncate">{card.title}</span>
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                                                                selected
                                                                    ? 'bg-white/20 text-white'
                                                                    : configured
                                                                    ? 'bg-emerald-100 text-brand-700'
                                                                    : 'bg-slate-200 text-slate-600'
                                                            }`}
                                                        >
                                                            {configured && card.id !== 'local' ? '✓ রেডি' : card.badge}
                                                        </span>
                                                    </div>
                                                    <p className={`text-[10px] leading-snug ${selected ? 'text-emerald-100' : 'text-slate-500'}`}>
                                                        {card.desc}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {/* Active Provider Credential & Model Box */}
                                    {form.data.ai_provider === 'local' ? (
                                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-bold">
                                            ✓ ফ্রি লোকাল স্মার্ট বাংলা ইঞ্জিন নির্বাচিত আছে—কোনো API Key বা খরচের প্রয়োজন নেই।
                                        </div>
                                    ) : (
                                        <div className="p-4 sm:p-5 rounded-2xl bg-[#f9fdfb] border border-emerald-200/80 space-y-4 text-xs">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="font-black text-slate-900 flex items-center gap-1.5">
                                                    <KeyRound className="w-4 h-4 text-brand-600" />
                                                    <span>{selectedProviderMeta.title} কনফিগারেশন</span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={handleFetchLiveModels}
                                                        disabled={fetchingModels}
                                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-emerald-50 text-brand-700 border border-emerald-200 text-[11px] font-extrabold"
                                                    >
                                                        <RefreshCw className={`w-3 h-3 ${fetchingModels ? 'animate-spin' : ''}`} />
                                                        <span>{fetchingModels ? 'লোড হচ্ছে...' : 'মডেল তালিকা রিফ্রেশ'}</span>
                                                    </button>
                                                    {selectedProviderMeta.getKeyUrl && (
                                                        <a
                                                            href={selectedProviderMeta.getKeyUrl}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-[11px] font-extrabold text-brand-700 hover:underline inline-flex items-center gap-1"
                                                        >
                                                            <span>API Key সংগ্রহ</span>
                                                            <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    )}
                                                </div>
                                            </div>

                                            {liveModelsMsg && (
                                                <div className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-[11px] font-bold text-slate-700">
                                                    {liveModelsMsg}
                                                </div>
                                            )}

                                            {form.data.ai_provider === 'custom' && (
                                                <div>
                                                    <label className="block font-extrabold text-slate-700 mb-1">
                                                        Custom API Base URL * (OpenAI-Compatible)
                                                    </label>
                                                    <input
                                                        type="url"
                                                        value={form.data.ai_custom_base_url}
                                                        onChange={(e) => form.setData('ai_custom_base_url', e.target.value)}
                                                        placeholder="https://api.example.com/v1/chat/completions"
                                                        className="w-full rounded-2xl border-slate-200 font-mono text-xs bg-white"
                                                    />
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {selectedProviderMeta.keyField && (
                                                    <div>
                                                        <label className="block font-extrabold text-slate-700 mb-1">
                                                            {selectedProviderMeta.title} API Key{' '}
                                                            {selectedStatus.has_key ? `(সেভ করা: ${selectedStatus.masked_key})` : '*'}
                                                        </label>
                                                        <input
                                                            type="password"
                                                            value={form.data[selectedProviderMeta.keyField]}
                                                            onChange={(e) =>
                                                                selectedProviderMeta.keyField &&
                                                                form.setData(selectedProviderMeta.keyField, e.target.value)
                                                            }
                                                            placeholder={
                                                                selectedStatus.has_key
                                                                    ? 'পরিবর্তন করতে নতুন Key লিখুন...'
                                                                    : selectedProviderMeta.keyPlaceholder || 'API Key...'
                                                            }
                                                            className="w-full rounded-2xl border-slate-200 font-mono text-xs bg-white"
                                                        />
                                                        {selectedStatus.has_key && (
                                                            <label className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-rose-600 font-bold cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={form.data.clear_active_key}
                                                                    onChange={(e) => form.setData('clear_active_key', e.target.checked)}
                                                                    className="rounded text-rose-600"
                                                                />
                                                                <span>এই প্রোভাইডারের সেভ করা API Key মুছে ফেলুন</span>
                                                            </label>
                                                        )}
                                                    </div>
                                                )}

                                                {selectedProviderMeta.modelField && (
                                                    <div>
                                                        <label className="block font-extrabold text-slate-700 mb-1">
                                                            মডেল (Model ID)
                                                        </label>
                                                        <div className="space-y-1.5">
                                                            <select
                                                                value={
                                                                    (discoveredModels.length > 0
                                                                        ? discoveredModels.includes(form.data[selectedProviderMeta.modelField!])
                                                                        : selectedProviderMeta.modelPresets?.some((m) => m.id === form.data[selectedProviderMeta.modelField!]))
                                                                        ? form.data[selectedProviderMeta.modelField!]
                                                                        : '__custom__'
                                                                }
                                                                onChange={(e) => {
                                                                    if (e.target.value !== '__custom__' && selectedProviderMeta.modelField) {
                                                                        form.setData(selectedProviderMeta.modelField, e.target.value);
                                                                    }
                                                                }}
                                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold bg-white"
                                                            >
                                                                {discoveredModels.length > 0
                                                                    ? discoveredModels.map((id) => (
                                                                          <option key={id} value={id}>
                                                                              {id} (লাইভ API)
                                                                          </option>
                                                                      ))
                                                                    : (selectedProviderMeta.modelPresets || []).map((m) => (
                                                                          <option key={m.id} value={m.id}>
                                                                              {m.label}
                                                                          </option>
                                                                      ))}
                                                                <option value="__custom__">কাস্টম মডেল নাম নিচে লিখুন...</option>
                                                            </select>
                                                            <input
                                                                type="text"
                                                                value={form.data[selectedProviderMeta.modelField]}
                                                                onChange={(e) =>
                                                                    selectedProviderMeta.modelField &&
                                                                    form.setData(selectedProviderMeta.modelField, e.target.value)
                                                                }
                                                                placeholder="অথবা যেকোনো নতুন Model ID লিখুন..."
                                                                className="w-full rounded-xl border-slate-200 font-mono text-[11px] bg-white"
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Auto-Failover Backup Provider */}
                                    <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                            <div className="text-xs font-black text-amber-950">ব্যাকআপ AI প্রোভাইডার (অটো-ফেইলওভার)</div>
                                            <p className="text-[11px] text-amber-800/90 mt-0.5">
                                                মূল প্রোভাইডারের কোটা শেষ বা এরর হলে অটোমেটিক এই ব্যাকআপ প্রোভাইডার থেকে উত্তর দেবে (অবশ্যই ওই প্রোভাইডারের API Key সেভ করা থাকতে হবে)।
                                            </p>
                                        </div>
                                        <select
                                            value={form.data.ai_fallback_provider}
                                            onChange={(e) => form.setData('ai_fallback_provider', e.target.value)}
                                            className="rounded-2xl border-amber-300 bg-white text-xs font-extrabold text-slate-800 w-full sm:w-auto sm:min-w-[210px]"
                                        >
                                            <option value="none">কোনোটি নয় (শুধু লোকাল ব্যাকআপ)</option>
                                            {PROVIDER_CARDS.filter((p) => p.id !== 'local' && p.id !== form.data.ai_provider).map((p) => {
                                                const st = providerStatus[p.id];
                                                return (
                                                    <option key={p.id} value={p.id}>
                                                        {p.title} {st?.has_key ? '✓ Key প্রস্তুত' : '(Key দিন)'}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>

                                    {/* Per-Task Model Routing */}
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                                        <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                                            <Route className="w-4 h-4 text-brand-600" />
                                            <span>কাজ অনুযায়ী স্মার্ট প্রোভাইডার রাউটিং (ঐচ্ছিক)</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                            {([
                                                { id: 'chat', label: 'চ্যাট ও সার্চ সহকারী (Chat)' },
                                                { id: 'copy', label: 'ক্যাপশন, পোস্টার ও কো-পাইলট (Copy)' },
                                                { id: 'news', label: 'নিউজ হেডলাইন, রিল স্ক্রিপ্ট ও অটো-নিউজ (News)' },
                                            ] as const).map((taskItem) => (
                                                <div key={taskItem.id} className="bg-white p-3 rounded-xl border border-slate-200">
                                                    <label className="block font-bold text-slate-700 mb-1.5 text-[11px]">{taskItem.label}</label>
                                                    <select
                                                        value={form.data.ai_task_routing[taskItem.id] || 'default'}
                                                        onChange={(e) =>
                                                            form.setData('ai_task_routing', {
                                                                ...form.data.ai_task_routing,
                                                                [taskItem.id]: e.target.value as RoutingChoice,
                                                            })
                                                        }
                                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                                    >
                                                        <option value="default">প্রাইমারি প্রোভাইডার অনুসরণ করবে</option>
                                                        {PROVIDER_CARDS.map((p) => (
                                                            <option key={p.id} value={p.id}>
                                                                {p.title} {p.id !== 'local' && !providerStatus[p.id]?.has_key ? '(Key প্রয়োজন)' : ''}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Temperature, Tokens, Daily Limits & Retention */}
                                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs pt-2 border-t border-emerald-50">
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">ক্রিয়েটিভিটি (Temp)</label>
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
                                            <label className="block font-extrabold text-slate-700 mb-1">Max Tokens</label>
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
                                            <label className="block font-extrabold text-slate-700 mb-1">ফ্রি দৈনিক লিমিট</label>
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
                                            <label className="block font-extrabold text-slate-700 mb-1">PRO দৈনিক লিমিট</label>
                                            <input
                                                type="number"
                                                min={10}
                                                max={10000}
                                                value={form.data.ai_daily_limit_pro}
                                                onChange={(e) => form.setData('ai_daily_limit_pro', Number(e.target.value))}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">লগ সংরক্ষণ (দিন)</label>
                                            <input
                                                type="number"
                                                min={7}
                                                max={365}
                                                value={form.data.ai_log_retention_days}
                                                onChange={(e) => form.setData('ai_log_retention_days', Number(e.target.value))}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* 2. CLOUD VOICE (TTS) — Single-Source Link to /admin/ai-voice */}
                                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div className="flex items-center gap-2.5">
                                        <Volume2 className="w-4 h-4 text-brand-600 shrink-0" />
                                        <span className="font-black text-slate-900">বাংলা AI ভয়েস ও TTS সেটিংস</span>
                                    </div>
                                    <a
                                        href="/admin/ai-voice"
                                        className="px-4 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold"
                                    >
                                        ভয়েস কন্ট্রোল খুলুন →
                                    </a>
                                </div>

                                {/* 3. MASTER AI SWITCHES */}
                                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-4">
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <Sliders className="w-4 h-4 text-brand-600" /> সব AI মডিউল সুইচ (১ ক্লিকে কন্ট্রোল)
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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

                                    {/* Cloud BG Remover Engine (remove.bg optional boost) */}
                                    <div className="pt-3 border-t border-emerald-50 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                        <div>
                                            <label className="block font-extrabold text-slate-700 mb-1">ব্যাকগ্রাউন্ড রিমুভার ইঞ্জিন</label>
                                            <select
                                                value={form.data.bg_remover_provider}
                                                onChange={(e) => form.setData('bg_remover_provider', e.target.value as 'browser' | 'removebg')}
                                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                            >
                                                <option value="browser">অন-ডিভাইস ব্রাউজার AI (ফ্রি · আনলিমিটেড)</option>
                                                <option value="removebg">Cloud remove.bg API (স্টুডিও HD + অটো ফলব্যাক)</option>
                                            </select>
                                        </div>
                                        {isSuperAdmin && (
                                            <div>
                                                <label className="block font-extrabold text-slate-700 mb-1">
                                                    remove.bg API Key {providerStatus.removebg?.has_key ? `(সেভ করা: ${providerStatus.removebg.masked_key})` : '(ঐচ্ছিক)'}
                                                </label>
                                                <input
                                                    type="password"
                                                    value={form.data.removebg_api_key}
                                                    onChange={(e) => form.setData('removebg_api_key', e.target.value)}
                                                    placeholder={providerStatus.removebg?.has_key ? 'পরিবর্তন করতে নতুন Key লিখুন...' : 'remove.bg X-Api-Key...'}
                                                    className="w-full rounded-2xl border-slate-200 font-mono text-xs"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'knowledge' && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-5 text-xs">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Bot className="w-4 h-4 text-brand-600" /> বটের পরিচয়, সিস্টেম প্রম্পট ও সাইট নলেজ বেস
                                </h3>

                                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
                                    ✓ <strong>ডায়নামিক লাইভ কনটেক্সট সক্রিয়:</strong> সাইটের বর্তমান PRO প্যাকেজের দাম, bKash/পেমেন্ট স্ট্যাটাস ও জনপ্রিয় ফ্রেম ক্যাটাগরিগুলো ডাটাবেজ থেকে স্বয়ংক্রিয়ভাবে AI-এর প্রম্পটে যুক্ত হয়। নিচে অতিরিক্ত নিয়মাবলি বা FAQ লিখে দিন।
                                </div>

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
                                    />
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">
                                        সাইট নলেজ বেস / অতিরিক্ত FAQ (সর্বোচ্চ ৫০০০ অক্ষর)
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
                                <span>{form.processing ? 'সংরক্ষণ হচ্ছে...' : 'সব AI প্রোভাইডার ও সেটিংস সেভ করুন'}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* TAB 3: USAGE ANALYTICS, COST & FILTERABLE LOGS */}
                {activeTab === 'logs' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                            {[
                                { label: 'মোট AI রিকোয়েস্ট', val: stats.totalRequests.toLocaleString(), sub: `আজকে ${stats.todayRequests}টি · API ${stats.apiRequests}` },
                                { label: 'মোট টোকেন ব্যবহার', val: (stats.totalTokens || 0).toLocaleString(), sub: `আজকে ${(stats.todayTokens || 0).toLocaleString()} টোকেন` },
                                { label: 'আনুমানিক খরচ (USD)', val: `$${(stats.totalCostUsd || 0).toFixed(4)}`, sub: `গড় গতি: ${stats.avgLatencyMs || 0} ms` },
                                { label: 'ফেইলওভার ও ত্রুটি', val: `${stats.fallbackCount || 0} / ${stats.failedCount || 0}`, sub: `ফেইলওভার ${stats.fallbackCount || 0} · ব্যর্থ ${stats.failedCount || 0}` },
                            ].map((card) => (
                                <div key={card.label} className="bg-white rounded-[20px] border border-emerald-100 shadow-card p-4">
                                    <div className="text-[11px] font-bold text-slate-500">{card.label}</div>
                                    <div className="text-2xl font-black text-slate-900 mt-1">{card.val}</div>
                                    <div className="text-[11px] font-semibold text-brand-700 mt-0.5">{card.sub}</div>
                                </div>
                            ))}
                        </div>

                        {((stats.positiveFeedback || 0) > 0 || (stats.negativeFeedback || 0) > 0) && (
                            <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 flex flex-wrap items-center gap-3 text-xs">
                                <span className="font-black text-slate-800">ইউজার ফিডব্যাক:</span>
                                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 font-bold text-emerald-800">
                                    👍 সহায়ক: {stats.positiveFeedback || 0}
                                </span>
                                <span className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 font-bold text-rose-700">
                                    👎 উন্নতি প্রয়োজন: {stats.negativeFeedback || 0}
                                </span>
                            </div>
                        )}

                        {missingDemand.length > 0 && (
                            <div className="bg-white rounded-[24px] border border-amber-200 shadow-card p-5 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                            <Search className="w-4 h-4 text-amber-600" />
                                            মিসিং ডিমান্ড (যেসব ফ্রেম খুঁজে পাওয়া যায়নি)
                                        </h3>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            শুভেচ্ছা ও টুল প্রশ্ন বাদ দিয়ে আসল যেসব ফ্রেম চাহিদা পূরণ হয়নি — এগুলো দেখে নতুন ট্রেন্ডিং ফ্রেম তৈরি করুন।
                                        </p>
                                    </div>
                                    <Link
                                        href="/campaigns/create"
                                        className="px-3.5 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold"
                                    >
                                        + নতুন ফ্রেম তৈরি করুন
                                    </Link>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                    {missingDemand.map((item, idx) => (
                                        <div
                                            key={`${item.prompt}-${idx}`}
                                            className="p-3 rounded-2xl bg-amber-50/50 border border-amber-100 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <div className="font-bold text-slate-900 truncate">{item.prompt}</div>
                                                <div className="text-[11px] text-slate-500">{item.last_seen}</div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-900 text-[11px] font-black">
                                                    {item.hits} বার
                                                </span>
                                                <Link
                                                    href="/campaigns/create"
                                                    className="px-2 py-0.5 rounded-full bg-white hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200 text-[11px] font-extrabold transition-colors"
                                                >
                                                    + তৈরি
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {providerBreakdown.length > 0 && (
                            <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-black text-slate-800 mr-1">ইঞ্জিন ভিত্তিক ব্যবহার:</span>
                                {providerBreakdown.map((pb) => (
                                    <span key={pb.engine} className="px-3 py-1 rounded-full bg-slate-50 border border-slate-200 font-bold text-slate-700">
                                        {pb.engine.toUpperCase()}: {pb.count} বার · {pb.tokens.toLocaleString()} tok · ${pb.cost.toFixed(4)}
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-brand-600" /> AI ব্যবহার লগ ও কস্ট রিপোর্ট
                                </h3>
                                <div className="flex flex-wrap items-center gap-2">
                                    <a
                                        href="/admin/ai/logs/export"
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold"
                                    >
                                        <Download className="w-3.5 h-3.5" /> CSV ডাউনলোড
                                    </a>
                                    {isSuperAdmin && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => confirm(`${form.data.ai_log_retention_days} দিনের পুরোনো লগ ক্লিন করবেন?`) && router.post('/admin/ai/logs/prune', { days: form.data.ai_log_retention_days }, { preserveScroll: true })}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-extrabold"
                                            >
                                                <Clock className="w-3.5 h-3.5" /> পুরোনো লগ প্রুন
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => confirm('সব AI চ্যাট লগ মুছে ফেলবেন?') && router.post('/admin/ai/logs/clear', {}, { preserveScroll: true })}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" /> সব ক্লিয়ার
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Server Filter Controls */}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyLogFilters();
                                }}
                                className="flex flex-wrap items-center gap-2 text-xs"
                            >
                                <div className="relative flex-1 min-w-[180px]">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={logSearch}
                                        onChange={(e) => setLogSearch(e.target.value)}
                                        placeholder="প্রম্পট, উত্তর বা মডেল খুঁজুন..."
                                        className="w-full pl-8 pr-3 py-1.5 rounded-full border-slate-200 text-xs"
                                    />
                                </div>
                                <select
                                    value={filterMode}
                                    onChange={(e) => {
                                        setFilterMode(e.target.value);
                                        applyLogFilters({ mode: e.target.value });
                                    }}
                                    className="rounded-full border-slate-200 text-xs font-bold"
                                >
                                    <option value="">সব মোড</option>
                                    {['chat', 'caption', 'headline', 'poster', 'script', 'voice', 'copilot', 'bg_backdrop', 'social_caption', 'news_rewrite', 'campaign_audit'].map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                                <select
                                    value={filterStatus}
                                    onChange={(e) => {
                                        setFilterStatus(e.target.value);
                                        applyLogFilters({ status: e.target.value });
                                    }}
                                    className="rounded-full border-slate-200 text-xs font-bold"
                                >
                                    <option value="">সব স্ট্যাটাস</option>
                                    <option value="success">success</option>
                                    <option value="cached">cached</option>
                                    <option value="fallback">fallback</option>
                                    <option value="local">local</option>
                                    <option value="failed">failed</option>
                                </select>
                                <button
                                    type="submit"
                                    className="px-4 py-1.5 rounded-full emerald-gradient text-white font-extrabold"
                                >
                                    ফিল্টার
                                </button>
                            </form>

                            {logs.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-8">কোনো AI ব্যবহার লগ পাওয়া যায়নি।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {logs.map((l) => (
                                        <div key={l.id} className="py-3 space-y-1 text-xs">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[10px] font-black uppercase">
                                                        {l.mode}
                                                    </span>
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                            l.engine !== 'local' ? 'bg-purple-50 text-purple-700' : 'bg-slate-100 text-slate-600'
                                                        }`}
                                                    >
                                                        {l.engine !== 'local' ? `${l.engine.toUpperCase()} (${l.model || 'API'})` : 'Local Smart'}
                                                    </span>
                                                    {l.status && (
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                            l.status === 'failed'
                                                                ? 'bg-rose-100 text-rose-700'
                                                                : l.status === 'fallback'
                                                                    ? 'bg-amber-100 text-amber-800'
                                                                    : l.status === 'cached'
                                                                        ? 'bg-sky-100 text-sky-800'
                                                                        : 'bg-emerald-50 text-emerald-700'
                                                        }`}>
                                                            {l.status}
                                                        </span>
                                                    )}
                                                    {(l.total_tokens || 0) > 0 && (
                                                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-mono">
                                                            <Coins className="w-3 h-3 text-amber-500" />
                                                            {l.total_tokens} tok (${Number(l.estimated_cost_usd || 0).toFixed(5)})
                                                        </span>
                                                    )}
                                                    {(l.latency_ms || 0) > 0 && (
                                                        <span className="text-[10px] text-slate-400 font-mono">{l.latency_ms}ms</span>
                                                    )}
                                                    <span className="text-[11px] font-bold text-slate-700">
                                                        {l.user ? l.user.name : `গেস্ট (${l.ip_address || '-'})`}
                                                    </span>
                                                    {l.feedback === 'up' && (
                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">👍</span>
                                                    )}
                                                    {l.feedback === 'down' && (
                                                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[11px] font-bold">👎</span>
                                                    )}
                                                </div>
                                                <span className="text-[10px] text-slate-400">{l.created_at}</span>
                                            </div>
                                            <p className="font-bold text-slate-900">প্রশ্ন: {l.prompt}</p>
                                            {l.reply_preview && (
                                                <p className="text-[11px] text-slate-500 line-clamp-2">উত্তর: {l.reply_preview}</p>
                                            )}
                                            {l.error_message && (
                                                <p className="text-[11px] text-rose-600 font-semibold">ত্রুটি: {l.error_message}</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {logPagination && logPagination.links.length > 3 && (
                                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-3 border-t border-emerald-50">
                                    {logPagination.links.map((link, idx) => (
                                        <Link
                                            key={idx}
                                            href={link.url || '#'}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                                                link.active
                                                    ? 'emerald-gradient text-white'
                                                    : link.url
                                                        ? 'bg-slate-50 hover:bg-emerald-50 text-slate-700 border border-slate-200'
                                                        : 'text-slate-300 pointer-events-none'
                                            }`}
                                        />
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
