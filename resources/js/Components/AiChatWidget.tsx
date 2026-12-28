import React, { useState, useEffect, useRef } from 'react';
import { usePage, Link } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import { 
    Sparkles, X, Send, Upload, Download, RefreshCw, 
    ArrowRight, Check, Image as ImageIcon, MessageSquare, 
    User, ChevronDown, CheckCircle2, AlertCircle, Package, Wand2
} from 'lucide-react';
import { compositeFramePhoto } from '@/lib/aiCanvasCompositor';
import AiFrameMiniStudio from '@/Components/AiFrameMiniStudio';

interface ChatMessage {
    id: string;
    sender: 'bot' | 'user';
    text: string;
    timestamp: string;
    campaigns?: any[];
    resources?: any[];
    actions?: { label: string; desc: string; href: string }[];
    limitReached?: boolean;
    promptForUpload?: boolean;
    selectedCampaign?: any;
    finalImage?: string;
}

export default function AiChatWidget() {
    const { auth, platform_settings, active_ads, featuredCampaigns, trendingCampaigns, recentCampaigns, active_campaigns_pool } = (usePage?.()?.props || {}) as any;
    const hasMobileStickyAd = Array.isArray(active_ads?.footer_sticky) && active_ads.footer_sticky.length > 0;
    const { language, t } = useLanguage();

    const isEnabled = (platform_settings?.ai_assistant_enabled !== false) && 
                      (platform_settings?.ai_chat_widget_enabled !== false);
    const loginRequiredForAi = !auth?.user && Boolean(
        platform_settings?.require_login_full_site ||
        platform_settings?.require_login_for_tools ||
        platform_settings?.require_login_ai_studio
    );
    const loginNoticeText = (platform_settings?.require_login_message as string) || 'এই সেবাটি ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন বা নতুন অ্যাকাউন্ট তৈরি করুন।';

    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    // Active customization state
    const [activeCampaign, setActiveCampaign] = useState<any>(null);
    const [userPhotoFile, setUserPhotoFile] = useState<File | null>(null);
    const [userPhotoPreview, setUserPhotoPreview] = useState<string>('');
    const [customName, setCustomName] = useState('');
    const [customTitle, setCustomTitle] = useState('');
    const [isCompositing, setIsCompositing] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const botName = language === 'bn' 
        ? (platform_settings?.ai_bot_name_bn || 'এটিআর বিডি এআই') 
        : (platform_settings?.ai_bot_name || 'ATRBD AI');

    const defaultWelcome = language === 'bn'
        ? (platform_settings?.ai_welcome_message_bn || 'স্বাগতম! আপনি কী ধরণের ফ্রেম তৈরি বা খুঁজতে চান? আমাকে জানান (যেমন: বিজয় দিবস, জন্মদিন, মাহফিল বা রাজনৈতিক পোস্টার)।')
        : (platform_settings?.ai_welcome_message_en || 'Welcome! What kind of campaign frame are you looking for or creating? Tell me (e.g. Victory Day, Birthday, Notice Poster)!');

    const rawSuggestions = platform_settings?.ai_suggestions || "বিজয় দিবসের ফ্রেম\nজন্মদিনের শুভেচ্ছা ফ্রেম\nমাহফিল নোটিশ পোস্টার\nসাধারণ ফ্রেম";
    const suggestions = rawSuggestions.split("\n").map((s: string) => s.trim()).filter(Boolean);

    // Initialize with welcome message on first open
    useEffect(() => {
        if (messages.length === 0) {
            setMessages([
                {
                    id: 'welcome-1',
                    sender: 'bot',
                    text: defaultWelcome,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                }
            ]);
        }
    }, [defaultWelcome]);

    // Scroll to bottom on message update
    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen, isCompositing]);

    if (!isEnabled) {
        return null;
    }

    const handleSendMessage = async (userText: string) => {
        const query = userText.trim();
        if (!query || isLoading) return;

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const isQueryBn = /[\u0980-\u09FF]/.test(query) || language === 'bn';

        // Add user message
        const userMsg: ChatMessage = {
            id: 'user-' + Date.now(),
            sender: 'user',
            text: query,
            timestamp: time,
        };

        setMessages(prev => [...prev, userMsg]);
        setInputValue('');
        setIsLoading(true);

        const availablePool = [
            ...(Array.isArray(active_campaigns_pool) ? active_campaigns_pool : []),
            ...(Array.isArray(featuredCampaigns) ? featuredCampaigns : []),
            ...(Array.isArray(trendingCampaigns) ? trendingCampaigns : []),
            ...(Array.isArray(recentCampaigns) ? recentCampaigns : []),
        ];

        // Deduplicate pool
        const uniquePool: any[] = [];
        const seenIds = new Set();
        for (const item of availablePool) {
            if (item && item.id && !seenIds.has(item.id)) {
                seenIds.add(item.id);
                uniquePool.push(item);
            }
        }

        // Guaranteed fallback frames if pool is empty
        if (uniquePool.length === 0) {
            uniquePool.push(
                {
                    id: 1,
                    title: 'Bangladesh Independence Day',
                    title_bn: 'মহান স্বাধীনতা ও জাতীয় দিবস',
                    slug: 'bangladesh-independence-day',
                    thumbnail_url: '/storage/frames/bangladesh-independence.png',
                    frame_url: '/storage/frames/bangladesh-independence.png',
                    tags: 'independence,bangladesh,26march,freedom,victory',
                },
                {
                    id: 2,
                    title: 'Class of 2026 Graduation Pride',
                    title_bn: 'ক্লাস অফ ২০২৬ গ্র্যাজুয়েশন সেলিব্রেশন',
                    slug: 'class-of-2026-graduation-pride',
                    thumbnail_url: '/storage/frames/graduation-2026.png',
                    frame_url: '/storage/frames/graduation-2026.png',
                    tags: 'graduation,convocation,classof2026,university',
                },
                {
                    id: 6,
                    title: 'Eid Mubarak Festive Greetings',
                    title_bn: 'ঈদ মোবারক শুভেচ্ছা ও আনন্দবার্তা',
                    slug: 'eid-mubarak-festive-greetings',
                    thumbnail_url: '/storage/frames/eid-mubarak.png',
                    frame_url: '/storage/frames/eid-mubarak.png',
                    tags: 'eid,mubarak,celebration,festive,islamic',
                },
                {
                    id: 99,
                    title: 'Juma\'ar Khutbah & Event Poster',
                    title_bn: 'পবিত্র জুম\'আর খুতবা ও মাহফিল পোস্টার ফ্রেম',
                    slug: 'jumar-khutbah-event-poster',
                    thumbnail_url: '/storage/frames/juma-khutbah-template.png',
                    frame_url: '/storage/frames/juma-khutbah-template.png',
                    tags: 'juma,khutbah,islamic,event,poster,notice,mahfil',
                }
            );
        }

        try {
            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({
                    message: query,
                    history: messages.slice(-4).map(m => ({ sender: m.sender, text: m.text })),
                }),
            });

            if (res.status === 401) {
                const errJson = await res.json().catch(() => null);
                setMessages(prev => [
                    ...prev,
                    {
                        id: 'login-' + Date.now(),
                        sender: 'bot',
                        text: `🔒 ${errJson?.message || loginNoticeText}`,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                ]);
                window.location.href = errJson?.login_url || '/login';
                return;
            }

            if (res.status === 429) {
                const errJson = await res.json().catch(() => null);
                setMessages(prev => [
                    ...prev,
                    {
                        id: 'limit-' + Date.now(),
                        sender: 'bot',
                        text: errJson?.reply || 'আজকের AI ব্যবহারের লিমিট শেষ হয়েছে। অতিরিক্ত AI ক্রেডিট কিনুন অথবা PRO প্যাকেজ নিন।',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        limitReached: true,
                    },
                ]);
                return;
            }

            if (!res.ok) {
                const errorData = await res.json().catch(() => null);
                throw new Error(errorData?.message || `Server error: ${res.status}`);
            }

            const data = await res.json();

            if (data.success) {
                // If backend returned campaigns, use them; otherwise use available pool
                const matchedCampaigns = (data.campaigns && data.campaigns.length > 0)
                    ? data.campaigns
                    : uniquePool.slice(0, 4);

                const botMsg: ChatMessage = {
                    id: 'bot-' + Date.now(),
                    sender: 'bot',
                    text: data.reply,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    campaigns: matchedCampaigns,
                    resources: Array.isArray(data.resources) ? data.resources : [],
                    actions: Array.isArray(data.actions) ? data.actions : [],
                };
                setMessages(prev => [...prev, botMsg]);
            } else {
                throw new Error(data.message || 'Error occurred');
            }
        } catch (err) {
            console.warn('AI Chat API fallback activated:', err);

            // Filter in-memory pool for relevant keywords
            const lowerQuery = query.toLowerCase();
            const words = lowerQuery.split(/\s+/).filter(w => w.length > 1);

            const filtered = uniquePool.filter((c: any) => {
                const title = (c.title || '').toLowerCase();
                const titleBn = (c.title_bn || '').toLowerCase();
                const tags = (c.tags || '').toLowerCase();
                const hasFull = title.includes(lowerQuery) || titleBn.includes(lowerQuery) || tags.includes(lowerQuery);
                const hasWord = words.some(w => title.includes(w) || titleBn.includes(w) || tags.includes(w));
                return hasFull || hasWord;
            });

            const fallbackFrames = filtered.length > 0 ? filtered.slice(0, 4) : uniquePool.slice(0, 4);

            let fallbackReply = '';
            if (/(জন্মদিন|birthday|bday|জন্মদিনের)/i.test(query)) {
                fallbackReply = isQueryBn
                    ? 'জন্মদিনের শুভেচ্ছা জানানোর নান্দনিক ফ্রেম নিচে প্রস্তুত! যেকোনো একটি ফ্রেমে ট্যাপ করে আপনার ছবি ও তথ্য দিয়ে ডাউনলোড করে নিন:'
                    : 'Celebrate birthdays with personalized greeting frames! Tap any frame below to upload your photo and customize:';
            } else if (/(বিজয়|বিজয়|victory|১৬ ডিসেম্বর|স্বাধীনতা)/i.test(query)) {
                fallbackReply = isQueryBn
                    ? 'মহান বিজয় দিবস ও জাতীয় উৎসবের জন্য লাল-সবুজের নান্দনিক ফ্রেম নিচে প্রস্তুত! যেকোনো একটি সিলেক্ট করে আপনার ছবি যুক্ত করুন:'
                    : 'Honoring Victory Day! Pick a national commemorative frame below to add your photo and celebrate:';
            } else if (/(মাহফিল|নোটিশ|পোস্টার|ওয়াজ|notice|poster|mahfil)/i.test(query)) {
                fallbackReply = isQueryBn
                    ? 'মাহফিল ও বিশেষ অনুষ্ঠানের অফিশিয়াল নোটিশ পোস্টার ফ্রেম নিচে রয়েছে! তারিখ, সময় ও আপনার ছবি দিয়ে পোস্টার তৈরি করে নিন:'
                    : 'Official notice and event poster frames found! Customize with your details and photo below:';
            } else if (/(ঈদ|eid)/i.test(query)) {
                fallbackReply = isQueryBn
                    ? 'পবিত্র ঈদের শুভেচ্ছা জানানোর ফ্রেম নিচে রয়েছে! আপনার পছন্দের ফ্রেমে ছবি বসিয়ে নিমেষে ডাউনলোড করে নিন:'
                    : 'Celebrate Eid with personalized greeting frames! Tap below to add your photo:';
            } else {
                if (isQueryBn) {
                    fallbackReply = fallbackFrames.length > 0
                        ? `আপনার বর্ণনার সাথে মিল রেখে ${fallbackFrames.length}টি চমৎকার ফ্রেম পেয়েছি! নিচে যেকোনো একটি ফ্রেমে ট্যাপ করে আপনার ছবি দিয়ে তৈরি করে নিন:`
                        : 'আপনার পছন্দের ফ্রেম তৈরির জন্য নিচে জনপ্রিয় ফ্রেমগুলো সাজিয়ে দেওয়া হলো। যেকোনো একটি বেছে নিয়ে ছবি আপলোড করতে পারেন:';
                } else {
                    fallbackReply = fallbackFrames.length > 0
                        ? `Here are ${fallbackFrames.length} great frames for you! Tap any frame below to upload your photo and customize:`
                        : 'Here are popular frames for you. Tap any frame below to upload your photo and get started:';
                }
            }

            setMessages(prev => [
                ...prev,
                {
                    id: 'bot-fallback-' + Date.now(),
                    sender: 'bot',
                    text: fallbackReply,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    campaigns: fallbackFrames,
                }
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectCampaign = (campaign: any) => {
        setActiveCampaign(campaign);
        setUserPhotoFile(null);
        setUserPhotoPreview('');
        setCustomName('');
        setCustomTitle('');

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const title = language === 'bn' && campaign.title_bn ? campaign.title_bn : campaign.title;

        // Bot asks user to upload photo and info
        const promptMsg: ChatMessage = {
            id: 'prompt-' + Date.now(),
            sender: 'bot',
            text: language === 'bn'
                ? `চমৎকার পছন্দ! আপনি "${title}" ফ্রেমটি বেছে নিয়েছেন। এবার নিচের বাটনে ট্যাপ করে আপনার ছবিটি আপলোড করুন। ছবিটি টেনে ইচ্ছামতো পজিশন করা, জুম ও নাম যুক্ত করার সকল কন্ট্রোল পেয়ে যাবেন:`
                : `Great choice! You picked "${title}". Upload your photo below to position it freely with zoom, move, and name controls:`,
            timestamp: time,
            promptForUpload: true,
            selectedCampaign: campaign,
        };

        setMessages(prev => [...prev, promptMsg]);
    };

    const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setUserPhotoFile(file);
            const previewUrl = URL.createObjectURL(file);
            setUserPhotoPreview(previewUrl);
        }
    };

    const handleGenerateFrame = async () => {
        if (!activeCampaign || !userPhotoFile) return;

        setIsCompositing(true);
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        try {
            // Find appropriate frame URL
            const frameUrl = activeCampaign.frame_url || activeCampaign.thumbnail_url;
            
            // Generate composite image
            const finalDataUrl = await compositeFramePhoto({
                frameUrl,
                userImage: userPhotoFile,
                slotConfig: activeCampaign.slot_config || { x: 0.1, y: 0.1, width: 0.8, height: 0.8, shape: 'rectangle' },
                textConfig: {
                    name: customName,
                    designation: customTitle,
                },
                outputSize: 1080,
            });

            // Bot replies with completed image and direct download button
            const successMsg: ChatMessage = {
                id: 'success-' + Date.now(),
                sender: 'bot',
                text: language === 'bn' 
                    ? '🎉 অভিনন্দন! আপনার ছবি ফ্রেমসহ প্রস্তুত হয়ে গেছে। নিচে ডাউনলোড বাটনে চাপ দিয়ে ফুল এইচডি (HD) কোয়ালিটিতে সেভ করুন:' 
                    : '🎉 Awesome! Your photo frame is ready. Click below to download in High Definition:',
                timestamp: time,
                finalImage: finalDataUrl,
                selectedCampaign: activeCampaign,
            };

            setMessages(prev => [...prev, successMsg]);
        } catch (err: any) {
            setMessages(prev => [
                ...prev,
                {
                    id: 'err-' + Date.now(),
                    sender: 'bot',
                    text: language === 'bn' ? 'ছবি প্রসেস করতে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Failed to composite photo. Please try again.',
                    timestamp: time,
                }
            ]);
        } finally {
            setIsCompositing(false);
        }
    };

    const handleDownload = (dataUrl: string, campaignTitle: string) => {
        const a = document.createElement('a');
        a.href = dataUrl;
        const cleanTitle = (campaignTitle || 'atrbd').toLowerCase().replace(/[^a-z0-9]/gi, '-');
        a.download = `${cleanTitle}-frame.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    const handleResetChat = () => {
        setActiveCampaign(null);
        setUserPhotoFile(null);
        setUserPhotoPreview('');
        setCustomName('');
        setCustomTitle('');
        setMessages([
            {
                id: 'welcome-' + Date.now(),
                sender: 'bot',
                text: defaultWelcome,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
        ]);
    };

    return (
        <>
            {/* FLOATING TRIGGER BUTTON (compact calm circle on mobile, lifted if sticky ad active) */}
            <div className={`fixed ${hasMobileStickyAd ? 'bottom-[9.25rem]' : 'bottom-[5.25rem]'} md:bottom-6 right-3 sm:right-6 z-40`}>
                {!isOpen ? (
                    <button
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

            {/* EXPANDED INTERACTIVE CHAT WINDOW */}
            {isOpen && (
                <div className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 flex flex-col sm:w-[420px] sm:max-h-[640px] h-full sm:h-[85vh] bg-white sm:rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-300">
                    {/* Chat Header */}
                    <div className="emerald-gradient text-white p-3.5 sm:p-4 flex items-center justify-between shrink-0 shadow-md">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-amber-300 shadow-xs">
                                <Sparkles className="w-5 h-5 fill-amber-300" />
                            </div>
                            <div>
                                <h3 className="text-sm font-black tracking-tight leading-tight flex items-center gap-1.5">
                                    <span>{botName}</span>
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                </h3>
                                <p className="text-[10px] text-white/80 font-medium">
                                    {language === 'bn' ? 'স্মার্ট ফ্রেম ফাইন্ডার ও অটো-মেকার' : 'Conversational Frame Assistant'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                onClick={handleResetChat}
                                className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-xl transition-all"
                                title={language === 'bn' ? 'চ্যাট নতুন করে শুরু করুন' : 'Reset Chat'}
                            >
                                <RefreshCw className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-xl transition-all active:scale-90"
                                title="Close"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>

                    {/* Chat Messages Body */}
                    {loginRequiredForAi ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-slate-50/70 space-y-4">
                            <div className="w-14 h-14 rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-lg">
                                <Sparkles className="w-7 h-7 text-amber-300" />
                            </div>
                            <div className="space-y-1.5">
                                <h4 className="text-base font-black text-slate-900">লগইন প্রয়োজন</h4>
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
                    <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-4 bg-slate-50/70">
                        {messages.map((msg) => (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-1.5`}
                            >
                                <div className="flex items-end gap-1.5 max-w-[90%]">
                                    {msg.sender === 'bot' && (
                                        <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-violet-600 to-indigo-600 text-white flex items-center justify-center shrink-0 text-[10px] mb-1">
                                            <Sparkles className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                                        </div>
                                    )}

                                    <div
                                        className={`p-3 rounded-2xl text-xs sm:text-[13px] leading-relaxed shadow-xs ${
                                            msg.sender === 'user'
                                                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-br-xs'
                                                : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs'
                                        }`}
                                    >
                                        <p className="whitespace-pre-wrap">{msg.text}</p>
                                    </div>
                                </div>

                                {msg.limitReached && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        <Link
                                            href="/news-card/buy-pack?kind=ai"
                                            className="px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 shadow-xs"
                                        >
                                            <Sparkles className="w-3 h-3" />
                                            <span>AI ক্রেডিট কিনুন</span>
                                        </Link>
                                        <Link
                                            href="/pricing"
                                            className="px-3 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-xs"
                                        >
                                            <span>PRO প্যাকেজ দেখুন</span>
                                        </Link>
                                    </div>
                                )}

                                {/* Smart 1-Click Tool Actions */}
                                {msg.actions && msg.actions.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 w-full pt-0.5">
                                        {msg.actions.map((act) => (
                                            <Link
                                                key={act.href}
                                                href={act.href}
                                                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1 transition-all shadow-2xs"
                                            >
                                                <Wand2 className="w-3 h-3" />
                                                <span>{act.label}</span>
                                                <ArrowRight className="w-3 h-3" />
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {/* Matching Design Resources */}
                                {msg.resources && msg.resources.length > 0 && (
                                    <div className="w-full space-y-1.5 pt-0.5">
                                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1 px-1">
                                            <Package className="w-3 h-3 text-emerald-600" />
                                            {language === 'bn' ? 'ম্যাচিং ডিজাইন রিসোর্স:' : 'Design Resources:'}
                                        </span>
                                        <div className="space-y-1">
                                            {msg.resources.map((resItem: any) => (
                                                <Link
                                                    key={resItem.id}
                                                    href="/design-resources"
                                                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-100 hover:border-emerald-300 text-[11px] font-bold text-slate-800 shadow-2xs"
                                                >
                                                    <span className="truncate">{resItem.title_bn || resItem.title}</span>
                                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-black shrink-0">
                                                        {resItem.is_premium ? `৳${Math.round(Number(resItem.price || 0))}` : 'Free'}
                                                    </span>
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Matching Campaign Cards Ribbon */}
                                {msg.campaigns && msg.campaigns.length > 0 && (
                                    <div className="w-full space-y-2 pt-1">
                                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block px-1">
                                            {language === 'bn' ? 'পছন্দসই ফ্রেম বেছে নিন:' : 'Available matching frames:'}
                                        </span>
                                        <div className="grid grid-cols-2 gap-2">
                                            {msg.campaigns.map((camp: any) => {
                                                const campTitle = language === 'bn' && camp.title_bn ? camp.title_bn : camp.title;
                                                const imgUrl = camp.thumbnail_url || camp.frame_url;
                                                return (
                                                    <div
                                                        key={camp.id}
                                                        className="bg-white rounded-2xl border border-slate-200 p-2 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                                                    >
                                                        <div className="aspect-square w-full rounded-xl bg-slate-100 overflow-hidden relative mb-2 flex items-center justify-center">
                                                            <img
                                                                src={imgUrl}
                                                                alt="ফ্রেম প্রিভিউ"
                                                                className="w-full h-full object-contain filter drop-shadow-sm group-hover:scale-105 transition-transform"
                                                            />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-[11px] font-bold text-slate-900 line-clamp-1">
                                                                {campTitle}
                                                            </h4>
                                                            <button
                                                                onClick={() => handleSelectCampaign(camp)}
                                                                className="mt-2 w-full py-1.5 px-2 bg-violet-50 hover:bg-violet-600 hover:text-white text-violet-700 font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 active:scale-95"
                                                            >
                                                                <span>{language === 'bn' ? '🎯 ফ্রেমটি নিন' : 'Select'}</span>
                                                                <ArrowRight className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Interactive In-Chat Photo Positioning & Customization Studio */}
                                {msg.promptForUpload && (
                                    <div className="w-full">
                                        {userPhotoFile ? (
                                            <AiFrameMiniStudio
                                                campaign={msg.selectedCampaign || activeCampaign}
                                                userPhotoFile={userPhotoFile}
                                                userPhotoUrl={userPhotoPreview}
                                                onPhotoChange={(file) => {
                                                    setUserPhotoFile(file);
                                                    setUserPhotoPreview(URL.createObjectURL(file));
                                                }}
                                                language={language}
                                                compact={true}
                                            />
                                        ) : (
                                            <div className="w-full bg-white rounded-2xl border border-violet-200 p-3.5 shadow-md space-y-3 animate-in fade-in zoom-in-95">
                                                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                                    <div className="w-7 h-7 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                                                        <Upload className="w-4 h-4" />
                                                    </div>
                                                    <span className="text-xs font-bold text-slate-800">
                                                        {language === 'bn' ? 'ছবি নির্বাচন করুন' : 'Select Photo to Frame'}
                                                    </span>
                                                </div>

                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    ref={fileInputRef}
                                                    onChange={handlePhotoChange}
                                                    className="hidden"
                                                />

                                                <button
                                                    type="button"
                                                    onClick={() => fileInputRef.current?.click()}
                                                    className="w-full py-3.5 px-3 rounded-xl border-2 border-dashed border-violet-300 hover:border-violet-500 bg-violet-50/50 hover:bg-violet-50 text-violet-700 font-extrabold text-xs flex items-center justify-center gap-2 transition-all active:scale-98 shadow-xs"
                                                >
                                                    <ImageIcon className="w-4 h-4 text-violet-600" />
                                                    <span>{language === 'bn' ? '📷 আপনার ছবি নির্বাচন করুন' : '📷 Select Your Photo'}</span>
                                                </button>

                                                {(msg.selectedCampaign || activeCampaign) && (
                                                    <Link
                                                        href={`/campaigns/${(msg.selectedCampaign || activeCampaign).slug}/editor`}
                                                        className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all text-center block"
                                                    >
                                                        <ArrowRight className="w-3.5 h-3.5" />
                                                        <span>{language === 'bn' ? '🎨 ফুল স্টুডিও এডিটরে ওপেন করুন' : '🎨 Open in Studio Editor'}</span>
                                                    </Link>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Generated Final Image Card with 1-Click Download Button */}
                                {msg.finalImage && (
                                    <div className="w-full bg-white rounded-2xl border border-emerald-200 p-3 shadow-lg space-y-3 animate-in zoom-in-95">
                                        <div className="aspect-square w-full rounded-xl overflow-hidden bg-slate-900 relative shadow-inner">
                                            <img
                                                src={msg.finalImage}
                                                alt="Final Frame"
                                                className="w-full h-full object-contain"
                                            />
                                        </div>

                                        <div className="flex flex-col gap-2">
                                            <button
                                                onClick={() => handleDownload(msg.finalImage!, msg.selectedCampaign?.title)}
                                                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
                                            >
                                                <Download className="w-4 h-4 stroke-[2.5]" />
                                                <span>{language === 'bn' ? '📥 ফ্রেম ডাউনলোড করুন' : '📥 Download Frame Photo'}</span>
                                            </button>

                                            <button
                                                onClick={() => handleSelectCampaign(msg.selectedCampaign)}
                                                className="w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1.5 transition-all"
                                            >
                                                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                                                <span>{language === 'bn' ? '🔄 অন্য ছবি দিয়ে তৈরি করুন' : 'Try Another Photo'}</span>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <span className="text-[9px] text-slate-400 px-1">{msg.timestamp}</span>
                            </div>
                        ))}

                        {/* Loading Typing Indicator */}
                        {isLoading && (
                            <div className="flex items-center gap-2 text-slate-400 text-xs p-2 bg-white rounded-xl border border-slate-100 w-fit">
                                <Sparkles className="w-3.5 h-3.5 text-violet-600 animate-spin" />
                                <span className="animate-pulse">{botName} উত্তর লিখছে...</span>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Quick Suggestion Chips */}
                    {suggestions.length > 0 && (
                        <div className="bg-slate-100/90 px-3 py-2 border-t border-slate-200/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0 [-webkit-overflow-scrolling:touch]">
                            {suggestions.map((chip: string, idx: number) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleSendMessage(chip)}
                                    className="px-2.5 py-1 rounded-full bg-white hover:bg-violet-50 text-[10px] font-bold text-slate-700 hover:text-violet-700 border border-slate-200/80 shadow-2xs transition-all shrink-0 active:scale-95 whitespace-nowrap"
                                >
                                    🔍 {chip}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Chat Input Bar */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleSendMessage(inputValue);
                        }}
                        className="p-2.5 sm:p-3 bg-white border-t border-slate-200/90 flex items-center gap-2 shrink-0"
                    >
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            placeholder={language === 'bn' ? 'কোন ফ্রেম লাগবে লিখুন...' : 'Describe the frame you need...'}
                            className="flex-1 py-2 px-3.5 rounded-full border border-slate-200 text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
                        />
                        <button
                            type="submit"
                            disabled={!inputValue.trim() || isLoading}
                            className="w-9 h-9 rounded-full emerald-gradient hover:opacity-95 text-white flex items-center justify-center shrink-0 shadow-md shadow-brand-600/25 active:scale-90 transition-transform disabled:opacity-40"
                            title="Send"
                        >
                            <Send className="w-4 h-4 ml-0.5" />
                        </button>
                    </form>
                    </>
                    )}
                </div>
            )}
        </>
    );
}
