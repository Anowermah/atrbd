import React, { useEffect, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import GamificationCard, { GamificationData } from '@/Components/GamificationCard';
import { useLanguage } from '@/Context/LanguageContext';
import PaymentGatewaySelector, { buildGatewayOptions, GatewayId, resolveDefaultGateway } from '@/Components/PaymentGatewaySelector';
import { usePwa } from '@/lib/pwa';
import {
    Layers, Eye, PlusCircle, ArrowRight, Wallet, ArrowUpRight, ArrowDownLeft,
    ShieldCheck, ShieldAlert, Gift, Sparkles, Newspaper, Video, CalendarDays,
    Palette, MessageCircle, Send, History, ShoppingBag, Receipt, X, CheckCircle2,
    Crown, Settings, LogOut, Copy, Check, Headphones, Clock, Mail, Phone, Smartphone,
    Radio, Mic, Bot, ExternalLink, FileSpreadsheet
} from 'lucide-react';

interface OverviewProps {
    stats: {
        totalCampaigns: number;
        liveCampaigns: number;
        pendingCampaigns: number;
        totalViews: number;
        totalSupporters: number;
        generatedPhotos: number;
        savedCampaigns: number;
        purchasedCount: number;
    };
    wallet: {
        balance: number;
        kycStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
        latestKyc?: { status: string; admin_note?: string } | null;
        minWithdrawal?: number;
        withdrawalFeePercent?: number;
    };
    quotas: {
        freeCards: number;
        reels: number;
        voices: number;
        planName?: string | null;
        planEndsAt?: string | null;
    };
    trial: {
        eligible: boolean;
        days: number;
        startedAt?: string | null;
    };
    referral: {
        code: string;
        url: string;
        joinedCount: number;
        earnings: number;
        commissionPercent?: number;
    };
    recentCampaigns: any[];
    purchasedItems: any[];
    loginHistories: { id: number; ip_address?: string; device_label?: string; logged_in_at?: string }[];
    supportMessages: { id: number; sender_type: string; message: string; created_at?: string }[];
    profileCompletion?: {
        percent: number;
        is_complete: boolean;
        missing: { key: string; label_bn: string; tab: string; weight: number; earned: number }[];
    } | null;
    gamification?: GamificationData | null;
}

const QUICK_SUPPORT_QUESTIONS = [
    'প্যাকেজের দাম কত?',
    'রিল ভিডিও ও AI কণ্ঠ কিভাবে বানাব?',
    'প্রতিষ্ঠানের লোগো ও ওয়েবসাইট সেটআপ কিভাবে করব?',
    'পেমেন্ট অ্যাক্টিভেশন সমস্যা',
];

export default function Overview({
    stats,
    wallet,
    quotas,
    trial,
    referral,
    recentCampaigns = [],
    purchasedItems = [],
    loginHistories = [],
    supportMessages: initialSupport = [],
    profileCompletion = null,
    gamification = null,
}: OverviewProps) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const user = auth?.user;
    const { language } = useLanguage();
    const { canInstall, isStandalone, installing, triggerInstall } = usePwa();

    const depositGatewayOptions = buildGatewayOptions({
        platformSettings: platform_settings,
        includeWallet: false,
    });
    const depositGateways = depositGatewayOptions.filter((g) => g.enabled);

    const [activeSectionTab, setActiveSectionTab] = useState<'frames' | 'purchased'>('frames');
    const [frameFilter, setFrameFilter] = useState<'all' | 'published' | 'pending' | 'draft'>('all');
    const [avatarFailed, setAvatarFailed] = useState(false);

    // Modals
    const [addMoneyOpen, setAddMoneyOpen] = useState(false);
    const [withdrawOpen, setWithdrawOpen] = useState(false);
    const [kycPromptOpen, setKycPromptOpen] = useState(false);
    const [kycModalOpen, setKycModalOpen] = useState(false);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const openParam = new URLSearchParams(window.location.search).get('open');
            if (openParam === 'kyc' && wallet.kycStatus !== 'verified') {
                setKycModalOpen(true);
            }
        }
    }, [wallet.kycStatus]);
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [liveChatOpen, setLiveChatOpen] = useState(false);
    const [copiedRef, setCopiedRef] = useState(false);

    // Support Chat State
    const [chatMessages, setChatMessages] = useState(initialSupport);
    const [chatInput, setChatInput] = useState('');
    const [sendingChat, setSendingChat] = useState(false);

    const minWithdrawal = Math.max(50, Number(wallet.minWithdrawal ?? 500));
    const withdrawalFeePct = Number(wallet.withdrawalFeePercent ?? 0);

    // Forms
    const depositForm = useForm({ amount: 100, gateway: resolveDefaultGateway(depositGatewayOptions) });
    const withdrawForm = useForm({ amount: minWithdrawal, gateway: 'bkash', account_number: user?.phone || '' });
    const kycForm = useForm({
        document_type: 'nid',
        document_number: '',
        selfie_file: null as File | null,
        front_file: null as File | null,
        back_file: null as File | null,
    });

    const handleWithdrawClick = () => {
        if (wallet.kycStatus !== 'verified') {
            setKycPromptOpen(true);
            return;
        }
        setWithdrawOpen(true);
    };

    const handleCopyReferral = async () => {
        try {
            await navigator.clipboard.writeText(referral.url);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = referral.url;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        setCopiedRef(true);
        setTimeout(() => setCopiedRef(false), 2000);
    };

    const sendChat = async (text: string) => {
        const msg = text.trim();
        if (!msg) return;
        setSendingChat(true);
        setChatInput('');
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const resp = await fetch('/dashboard/support/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                body: JSON.stringify({ message: msg }),
            });
            const data = await resp.json();
            if (data.success && Array.isArray(data.messages)) {
                setChatMessages((prev) => [...prev, ...data.messages]);
            }
        } finally {
            setSendingChat(false);
        }
    };

    const filteredFrames = recentCampaigns.filter((c) => {
        if (frameFilter === 'all') return true;
        return c.status === frameFilter;
    });

    const statCards = [
        {
            label: language === 'bn' ? 'মোট ডিজাইন' : 'Total Designs',
            value: stats.totalCampaigns,
            icon: Layers,
            tile: 'bg-sky-50 text-sky-600 border-sky-100',
            valColor: 'text-slate-900',
        },
        {
            label: language === 'bn' ? 'লাইভ ডিজাইন' : 'Live Designs',
            value: stats.liveCampaigns,
            icon: CheckCircle2,
            tile: 'bg-emerald-50 text-brand-600 border-emerald-100',
            valColor: 'text-brand-700',
        },
        {
            label: language === 'bn' ? 'পেন্ডিং' : 'Pending',
            value: stats.pendingCampaigns,
            icon: Clock,
            tile: 'bg-amber-50 text-amber-600 border-amber-100',
            valColor: 'text-amber-600',
        },
        {
            label: language === 'bn' ? 'মোট ভিউ' : 'Total Views',
            value: stats.totalViews.toLocaleString(),
            icon: Eye,
            tile: 'bg-indigo-50 text-indigo-600 border-indigo-100',
            valColor: 'text-indigo-700',
        },
    ];

    const kycBadge = wallet.kycStatus === 'verified'
        ? { text: 'Verified · ইনকাম চালু', cls: 'bg-emerald-50 text-brand-700 border-emerald-200', icon: ShieldCheck }
        : wallet.kycStatus === 'pending'
            ? { text: 'KYC রিভিউ পেন্ডিং', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: ShieldAlert }
            : { text: '🔒 Earning Locked', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: ShieldAlert };
    const KycIcon = kycBadge.icon;

    const whatsappSupport = platform_settings?.social_whatsapp
        ? (platform_settings.social_whatsapp.startsWith('http')
            ? platform_settings.social_whatsapp
            : `https://wa.me/${platform_settings.social_whatsapp.replace(/[^0-9]/g, '')}`)
        : '/contact';

    return (
        <MainLayout>
            <Head title={`ড্যাশবোর্ড - ${user?.name || 'User'}`} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                {flash?.success && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold shadow-2xs">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold shadow-2xs">
                        {flash.error}
                    </div>
                )}

                {/* 1. PROFILE HEADER CARD (PhotocardBD style) */}
                <div className="bg-white rounded-[24px] border border-emerald-100/90 p-5 sm:p-6 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="flex items-center gap-4 sm:gap-5">
                        <div className="relative shrink-0">
                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full emerald-gradient text-white font-black text-3xl flex items-center justify-center overflow-hidden ring-4 ring-white shadow-lg">
                                {user?.avatar_url && !avatarFailed ? (
                                    <img
                                        src={user.avatar_url}
                                        alt={user?.name}
                                        onError={() => setAvatarFailed(true)}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span>{user?.name?.charAt(0)?.toUpperCase() || 'U'}</span>
                                )}
                            </div>
                            <span
                                className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-emerald-500 border-[3px] border-white shadow-xs"
                                title="Online"
                            />
                        </div>

                        <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{user?.name}</h1>
                                <button
                                    type="button"
                                    onClick={() => wallet.kycStatus !== 'verified' && setKycModalOpen(true)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${kycBadge.cls}`}
                                >
                                    <KycIcon className="w-3 h-3" /> {kycBadge.text}
                                </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-semibold">
                                {user?.phone && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-brand-700 border border-emerald-100">
                                        <Phone className="w-3 h-3" /> {user.phone}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-50 text-slate-600 border border-slate-200/80 truncate max-w-[260px]">
                                    <Mail className="w-3 h-3 shrink-0" /> {user?.email}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/pricing"
                            className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:opacity-95 transition-all"
                        >
                            <Crown className="w-3.5 h-3.5 text-amber-300" /> প্রিমিয়াম
                        </Link>
                        <Link
                            href="/profile"
                            className="px-4 py-2 rounded-full bg-white text-slate-700 border border-slate-200 hover:border-brand-400 hover:text-brand-700 text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                            <Settings className="w-3.5 h-3.5" /> সেটিংস
                        </Link>
                        {user?.username && (
                            <Link
                                href={`/@${user.username}`}
                                className="px-4 py-2 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-extrabold flex items-center gap-1.5 transition-all"
                            >
                                <ExternalLink className="w-3.5 h-3.5" /> পাবলিক প্রোফাইল
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() => setHistoryModalOpen(true)}
                            className="px-4 py-2 rounded-full bg-white text-slate-700 border border-slate-200 hover:border-brand-400 hover:text-brand-700 text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                            <History className="w-3.5 h-3.5" /> হিস্টোরি
                        </button>
                        <Link
                            href="/campaigns/create"
                            className="px-4 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-600 hover:text-white text-xs font-extrabold flex items-center gap-1.5 transition-all"
                        >
                            <PlusCircle className="w-3.5 h-3.5" /> ফ্রেম যুক্ত করুন
                        </Link>
                        {canInstall && !isStandalone && (
                            <button
                                type="button"
                                disabled={installing}
                                onClick={() => triggerInstall()}
                                className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-60"
                            >
                                <Smartphone className="w-3.5 h-3.5 text-amber-300" />
                                <span>{installing ? 'ইনস্টল হচ্ছে...' : 'অ্যাপ ইনস্টল'}</span>
                            </button>
                        )}
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            className="px-4 py-2 rounded-full bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-xs font-bold flex items-center gap-1.5 transition-all"
                        >
                            <LogOut className="w-3.5 h-3.5" /> লগআউট
                        </Link>
                    </div>
                </div>

                {/* Floating Subnav */}
                <DashboardNav />

                {/* Profile 100% Completion Card (shown prominently until 100%) */}
                {profileCompletion && !profileCompletion.is_complete && (
                    <div className="bg-white rounded-[22px] border border-emerald-200/90 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 bg-emerald-50 text-brand-700 border border-emerald-200">
                                {profileCompletion.percent}%
                            </div>
                            <div className="min-w-0 flex-1">
                                <h2 className="text-sm font-black text-slate-900">
                                    প্রোফাইল {profileCompletion.percent}% সম্পন্ন — আর {Array.isArray(profileCompletion.missing) ? profileCompletion.missing.length : 0}টি ধাপ বাকি
                                </h2>
                                <div className="mt-1.5 h-2 w-full max-w-md rounded-full bg-emerald-100 overflow-hidden">
                                    <div
                                        className="h-full emerald-gradient rounded-full transition-all duration-500"
                                        style={{ width: `${Math.max(4, profileCompletion.percent)}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Link
                                href={`/profile?tab=${(Array.isArray(profileCompletion.missing) && profileCompletion.missing[0]?.tab) || 'personal'}`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95"
                            >
                                <span>১০০% করুন</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                )}

                {/* User XP, Level & Badges */}
                <GamificationCard data={gamification} compact />

                {/* 2. WARM AMBER REFERRAL STRIP */}
                <div className="rounded-[20px] bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border border-amber-200/90 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-start sm:items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-400/20 text-amber-700 flex items-center justify-center shrink-0">
                            <Gift className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-black text-amber-950">
                                বন্ধুকে আনুন, পুরস্কার নিন ({Math.round(Number(referral.commissionPercent ?? 20))}% কমিশন)
                            </h2>
                            <p className="text-xs text-amber-800">
                                বন্ধু প্যাকেজ নিলে দামের {Math.round(Number(referral.commissionPercent ?? 20))}% আপনার ওয়ালেটে — ৳{minWithdrawal} হলেই বিকাশ/নগদে তুলুন।
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handleCopyReferral}
                            className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-all"
                        >
                            {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedRef ? 'কপি হয়েছে' : 'লিংক কপি'}</span>
                        </button>
                        <Link
                            href="/refer"
                            className="px-4 py-2 rounded-full bg-white text-amber-900 border border-amber-300 hover:bg-amber-100 text-xs font-extrabold transition-all"
                        >
                            লিংক নিন →
                        </Link>
                    </div>
                </div>

                {/* 3. ASYMMETRIC WALLET CARD + 2×2 KPI GRID */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Left 1/3: Deep Emerald Wallet Card */}
                    <div className="lg:col-span-4 relative overflow-hidden emerald-gradient text-white rounded-[24px] p-6 flex flex-col justify-between shadow-lg">
                        <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/10 blur-xl pointer-events-none" />
                        <div className="relative z-10 flex items-start justify-between">
                            <div>
                                <span className="text-xs text-emerald-100 font-bold flex items-center gap-1.5">
                                    <Wallet className="w-4 h-4 text-amber-300" /> আমার ওয়ালেট
                                </span>
                                <div className="text-4xl font-black mt-2 tracking-tight">৳{wallet.balance.toFixed(2)}</div>
                            </div>
                            <Link href="/dashboard/transactions" className="text-[11px] font-extrabold text-emerald-100 hover:text-white bg-white/15 px-3 py-1 rounded-full border border-white/20">
                                লেনদেন →
                            </Link>
                        </div>

                        <div className="relative z-10 grid grid-cols-2 gap-2.5 mt-6">
                            <button
                                type="button"
                                onClick={() => setAddMoneyOpen(true)}
                                className="py-2.5 px-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
                            >
                                <ArrowDownLeft className="w-4 h-4" /> + টাকা যোগ
                            </button>
                            <button
                                type="button"
                                onClick={handleWithdrawClick}
                                className="py-2.5 px-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 backdrop-blur-md text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
                            >
                                <ArrowUpRight className="w-4 h-4" /> টাকা তুলুন
                            </button>
                        </div>
                    </div>

                    {/* Right 2/3: 2×2 KPI Grid */}
                    <div className="lg:col-span-8 grid grid-cols-2 gap-4">
                        {statCards.map((sc, i) => {
                            const Icon = sc.icon;
                            return (
                                <div key={i} className="p-5 bg-white rounded-[22px] border border-emerald-100/90 shadow-card hover:shadow-card-hover transition-all flex items-center justify-between gap-3">
                                    <div>
                                        <div className={`text-2xl sm:text-3xl font-black ${sc.valColor}`}>{sc.value}</div>
                                        <span className="text-xs font-bold text-slate-500 mt-1 block">{sc.label}</span>
                                    </div>
                                    <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${sc.tile}`}>
                                        <Icon className="w-6 h-6" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* 4. SOLID EMERALD TRIAL / PLAN PROMO BAR */}
                {trial.eligible ? (
                    <div className="rounded-[20px] emerald-gradient text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                        <div className="flex items-center gap-3">
                            <span className="text-xl">🎁</span>
                            <div>
                                <h2 className="text-sm sm:text-base font-black">
                                    নতুনদের উপহার: বিজনেস প্যাকেজ {trial.days} দিন একদম ফ্রি!
                                </h2>
                                <p className="text-xs text-emerald-100">সব প্রিমিয়াম নিউজ কার্ড, রিল ও AI ভয়েস এখনই ট্রাই করুন।</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => router.post('/dashboard/trial/start')}
                            className="px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow-sm shrink-0 transition-all"
                        >
                            {trial.days} দিন ফ্রি শুরু করুন
                        </button>
                    </div>
                ) : (
                    <div className="rounded-[20px] emerald-gradient text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                                <Crown className="w-5 h-5 text-amber-300" />
                            </div>
                            <div>
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">সক্রিয় প্ল্যান</span>
                                <h2 className="text-sm sm:text-base font-black">{quotas.planName || 'ফ্রি অ্যাকাউন্ট'}</h2>
                                <p className="text-xs text-emerald-100">
                                    {quotas.planEndsAt ? `মেয়াদ শেষ: ${quotas.planEndsAt}` : 'আপগ্রেড করে আনলিমিটেড প্রিমিয়াম সুবিধা আনলক করুন'}
                                </p>
                            </div>
                        </div>
                        <Link href="/pricing" className="px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shrink-0">
                            আপগ্রেড করুন
                        </Link>
                    </div>
                )}

                {/* 5. NEWS CARD DASHBOARD DOCK (Mint-to-white gradient card) */}
                <div className="rounded-[24px] bg-gradient-to-br from-[#f0fdf4] via-white to-white border border-emerald-200/80 p-5 sm:p-6 space-y-4 shadow-card">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-md shadow-brand-600/20 shrink-0">
                                <Newspaper className="w-6 h-6" />
                            </div>
                            <div>
                                <h2 className="text-base sm:text-lg font-black text-slate-900">নিউজ কার্ড ও স্টুডিও</h2>
                                <p className="text-xs text-slate-500">এক ক্লিকে পত্রিকা-মানের নিউজ ফটো কার্ড ও ভিডিও রিল তৈরি করুন</p>
                            </div>
                        </div>
                        <span className="px-3.5 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold">
                            🎁 ফ্রি: {quotas.freeCards}টি কার্ড বাকি
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="px-3 py-1 rounded-full bg-white border border-emerald-200 text-slate-700">রিল ভিডিও: {quotas.reels}টি</span>
                        <span className="px-3 py-1 rounded-full bg-white border border-emerald-200 text-slate-700">AI কণ্ঠ: {quotas.voices}টি</span>
                        <Link href="/news-card/buy-pack?kind=voice" className="px-3.5 py-1 rounded-full bg-brand-600 text-white hover:bg-brand-700 font-extrabold">
                            + প্যাক কিনুন
                        </Link>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs font-extrabold">
                        <Link href="/news-card/maker" className="p-3.5 rounded-2xl emerald-gradient text-white shadow-md shadow-brand-600/20 flex flex-col items-center justify-center gap-1.5 text-center hover:opacity-95 transition-all">
                            <Newspaper className="w-5 h-5" />
                            <span>কার্ড বানান</span>
                        </Link>
                        <Link href="/monitor" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Radio className="w-5 h-5 text-rose-500" />
                            <span>লাইভ মনিটর</span>
                        </Link>
                        <Link href="/bulk-studio" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                            <span>বাল্ক সার্টিফিকেট</span>
                        </Link>
                        <Link href="/news-card/video" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Video className="w-5 h-5 text-brand-600" />
                            <span>ভিডিও রিল</span>
                        </Link>
                        <Link href="/ai-voice" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Mic className="w-5 h-5 text-purple-600" />
                            <span>বাংলা AI ভয়েস</span>
                        </Link>
                        <Link href="/bots" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Bot className="w-5 h-5 text-sky-600" />
                            <span>TG / WA বট</span>
                        </Link>
                        <Link href="/news-card/my-cards" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Layers className="w-5 h-5 text-brand-600" />
                            <span>আমার কার্ড</span>
                        </Link>
                        <Link href="/news-card/setup" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Palette className="w-5 h-5 text-brand-600" />
                            <span>প্রতিষ্ঠান সেটআপ</span>
                        </Link>
                        <Link href="/daily-card" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <CalendarDays className="w-5 h-5 text-brand-600" />
                            <span>আজকের কার্ড</span>
                        </Link>
                        <Link href="/daily-card/auto-post" className="relative p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[9px] font-black">প্রো</span>
                            <Sparkles className="w-5 h-5 text-amber-500" />
                            <span>অটো পোস্ট</span>
                        </Link>
                        <Link href="/social-automation" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Sparkles className="w-5 h-5 text-emerald-600" />
                            <span>সোশ্যাল হাব</span>
                        </Link>
                        <Link href="/pricing" className="p-3.5 rounded-2xl bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-emerald-100 flex flex-col items-center justify-center gap-1.5 text-center transition-all">
                            <Crown className="w-5 h-5 text-amber-500" />
                            <span>প্যাকেজ নিন</span>
                        </Link>
                    </div>

                    <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 font-semibold">
                        💡 টিপস: প্রথমবার কার্ড বানানোর আগে{' '}
                        <Link href="/news-card/setup" className="underline font-extrabold text-brand-700">প্রতিষ্ঠান সেটআপে</Link>{' '}
                        গিয়ে আপনার লোগো ও ব্র্যান্ড রঙ সেট করে নিন।
                    </div>
                </div>

                {/* 6. ADMIN SUPPORT CARD */}
                <div className="bg-white rounded-[22px] border border-emerald-100/90 p-5 flex flex-wrap items-center justify-between gap-4 shadow-card">
                    <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-600 border border-emerald-200 flex items-center justify-center shrink-0">
                            <Headphones className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-slate-900">অ্যাডমিনের সহায়তা প্রয়োজন?</h3>
                            <p className="text-xs text-slate-500">যেকোনো প্রশ্ন, পেমেন্ট বা ওয়েবসাইট ইন্টিগ্রেশনের জন্য সরাসরি কথা বলুন।</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <a href={whatsappSupport} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95 transition-all">
                            হোয়াটসঅ্যাপ
                        </a>
                        <button
                            type="button"
                            onClick={() => setLiveChatOpen(true)}
                            className="px-4 py-2 rounded-full bg-white text-brand-700 border border-emerald-200 hover:bg-brand-50 text-xs font-extrabold flex items-center gap-1.5 transition-all"
                        >
                            <MessageCircle className="w-4 h-4" /> লাইভ চ্যাট
                        </button>
                    </div>
                </div>

                {/* 7. COLLECTION / PURCHASED / TRANSACTIONS TABLE CARD */}
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveSectionTab('frames')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all ${
                                activeSectionTab === 'frames' ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-slate-700 border border-emerald-100 hover:bg-brand-50'
                            }`}
                        >
                            🖼️ আমার ফ্রেম ({recentCampaigns.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSectionTab('purchased')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeSectionTab === 'purchased' ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-slate-700 border border-emerald-100 hover:bg-brand-50'
                            }`}
                        >
                            <ShoppingBag className="w-3.5 h-3.5" /> কেনা আইটেম ({purchasedItems.length})
                        </button>
                        <Link
                            href="/dashboard/transactions"
                            className="px-4 py-2 rounded-full bg-white text-slate-700 border border-emerald-100 text-xs font-extrabold flex items-center gap-1.5 hover:bg-brand-50 transition-all"
                        >
                            <Receipt className="w-3.5 h-3.5" /> লেনদেন
                        </Link>
                    </div>

                    <div className="bg-white rounded-[24px] border border-emerald-100/90 shadow-card p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-50">
                            <h3 className="text-base font-black text-slate-900">
                                {activeSectionTab === 'frames' ? 'ফটো ফ্রেম কালেকশন' : 'কেনা ডিজাইন ও প্যাকেজ'}
                            </h3>

                            {activeSectionTab === 'frames' && (
                                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                                    {([
                                        { id: 'all', label: 'সব' },
                                        { id: 'published', label: '🟢 লাইভ' },
                                        { id: 'pending', label: '🟠 পেন্ডিং' },
                                        { id: 'draft', label: 'ড্রাফট' },
                                    ] as const).map((st) => (
                                        <button
                                            key={st.id}
                                            type="button"
                                            onClick={() => setFrameFilter(st.id)}
                                            className={`px-3 py-1 rounded-full border transition-all ${
                                                frameFilter === st.id
                                                    ? 'border-brand-600 bg-brand-50 text-brand-700 font-extrabold'
                                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                            }`}
                                        >
                                            {st.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {activeSectionTab === 'frames' ? (
                            filteredFrames.length > 0 ? (
                                <div className="divide-y divide-emerald-50">
                                    {filteredFrames.map((c) => (
                                        <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <img src={c.frame_url} alt={c.title} className="w-11 h-11 rounded-xl object-contain bg-brand-50 border border-emerald-100 p-1 shrink-0" />
                                                <div className="min-w-0">
                                                    <h4 className="font-extrabold text-slate-900 truncate">{c.title_bn || c.title}</h4>
                                                    <span className="text-[11px] text-slate-500">{c.views_count || 0} ভিউ · {c.supporters_count} ব্যবহার</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className={`px-2.5 py-0.5 text-[10px] font-extrabold rounded-full ${c.status === 'published' ? 'bg-emerald-50 text-brand-700 border border-emerald-200' : c.status === 'rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                                                    {c.status === 'published' ? 'লাইভ' : c.status === 'pending' ? 'পেন্ডিং' : c.status === 'draft' ? 'ড্রাফট' : c.status === 'rejected' ? 'বাতিল' : c.status}
                                                </span>
                                                <Link href={`/campaigns/${c.slug}`} className="p-2 text-brand-600 hover:bg-brand-50 rounded-full transition-colors">
                                                    <ArrowRight className="w-4 h-4" />
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-10 space-y-2">
                                    <p className="text-sm font-bold text-slate-600">কোনো ফ্রেম পাওয়া যায়নি</p>
                                    <p className="text-xs text-slate-400">আপনার প্রথম ফটো ফ্রেম আপলোড করে কমিউনিটির সাথে শেয়ার করুন।</p>
                                    <Link href="/campaigns/create" className="inline-flex items-center gap-1.5 mt-2 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                        <PlusCircle className="w-3.5 h-3.5" /> নতুন ফ্রেম যুক্ত করুন
                                    </Link>
                                </div>
                            )
                        ) : (
                            purchasedItems.length > 0 ? (
                                <div className="divide-y divide-emerald-50">
                                    {purchasedItems.map((it) => (
                                        <div key={it.id} className="py-3 flex items-center justify-between text-xs">
                                            <div>
                                                <p className="font-extrabold text-slate-900">{it.title}</p>
                                                <p className="text-[11px] text-slate-400">{it.created_at?.slice(0, 10)}</p>
                                            </div>
                                            <span className="font-black text-brand-700">৳{Math.round(Number(it.amount))}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-10 text-xs text-slate-400 font-semibold">
                                    আপনি এখনো কোনো ফ্রেম বা ডিজাইন কিনেননি।
                                </div>
                            )
                        )}
                    </div>
                </div>
            </div>

            {/* MODAL 1: Add Money */}
            {addMoneyOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            depositForm.post('/dashboard/wallet/deposit');
                        }}
                        className="bg-white rounded-[24px] max-w-md w-full p-6 space-y-4 shadow-2xl border border-emerald-100"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">ওয়ালেটে টাকা যোগ করুন</h3>
                            <button type="button" onClick={() => setAddMoneyOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100"><X className="w-4 h-4" /></button>
                        </div>
                        <p className="text-xs text-slate-500">
                            সরাসরি পে করুন — সঙ্গে সঙ্গে যোগ হবে · {depositGateways.map((g) => g.label).join(' / ') || 'কোনো গেটওয়ে চালু নেই'} (ন্যূনতম ৳৫০)
                        </p>
                        <input
                            type="number"
                            min={50}
                            required
                            value={depositForm.data.amount}
                            onChange={(e) => depositForm.setData('amount', Number(e.target.value))}
                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-bold"
                        />
                        {depositForm.errors.amount && <p className="text-xs font-bold text-rose-600">{depositForm.errors.amount}</p>}
                        {depositForm.errors.gateway && <p className="text-xs font-bold text-rose-600">{depositForm.errors.gateway}</p>}
                        <div className="space-y-2">
                            <label className="text-xs font-extrabold text-slate-700 block">পেমেন্ট মাধ্যম নির্বাচন করুন</label>
                            <PaymentGatewaySelector
                                options={depositGatewayOptions}
                                value={(depositForm.data.gateway as GatewayId) || 'bkash'}
                                onChange={(id) => depositForm.setData('gateway', id)}
                                variant="list"
                            />
                        </div>
                        <button type="submit" disabled={depositForm.processing || depositGateways.length === 0} className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50 shadow-md">
                            {depositForm.processing ? 'প্রসেস হচ্ছে...' : 'টাকা যোগ করুন'}
                        </button>
                    </form>
                </div>
            )}

            {/* MODAL 2: KYC Required Prompt */}
            {kycPromptOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-[24px] max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border border-emerald-100">
                        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
                        <h3 className="text-base font-black text-slate-900">ভেরিফিকেশন প্রয়োজন!</h3>
                        <p className="text-xs text-slate-600">টাকা উত্তোলনের আগে আপনাকে NID/পাসপোর্ট দিয়ে একাউন্ট ভেরিফাই করতে হবে।</p>
                        <div className="grid grid-cols-2 gap-2">
                            <button type="button" onClick={() => setKycPromptOpen(false)} className="py-2.5 rounded-full bg-slate-100 text-xs font-bold">বাতিল</button>
                            <button
                                type="button"
                                onClick={() => {
                                    setKycPromptOpen(false);
                                    setKycModalOpen(true);
                                }}
                                className="py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold"
                            >
                                এখনই ভেরিফাই করুন
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 3: KYC Verification Center */}
            {kycModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            kycForm.post('/dashboard/kyc', {
                                forceFormData: true,
                                onSuccess: () => setKycModalOpen(false),
                            });
                        }}
                        className="bg-white rounded-[24px] max-w-md w-full p-6 space-y-3.5 shadow-2xl border border-emerald-100"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">ভেরিফিকেশন সেন্টার (KYC)</h3>
                            <button type="button" onClick={() => setKycModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100"><X className="w-4 h-4" /></button>
                        </div>
                        <select value={kycForm.data.document_type} onChange={(e) => kycForm.setData('document_type', e.target.value)} className="w-full rounded-2xl border-slate-200 text-xs font-bold">
                            <option value="nid">জাতীয় পরিচয়পত্র (NID)</option>
                            <option value="passport">পাসপোর্ট</option>
                            <option value="driving_license">ড্রাইভিং লাইসেন্স</option>
                        </select>
                        <input
                            type="text"
                            required
                            placeholder="ডকুমেন্ট নম্বর (যেমন: 1234567890)"
                            value={kycForm.data.document_number}
                            onChange={(e) => kycForm.setData('document_number', e.target.value)}
                            className="w-full rounded-2xl border-slate-200 text-xs"
                        />
                        <div className="space-y-2 text-xs">
                            <label className="block font-bold">আপনার সেলফি * (সর্বোচ্চ ৫MB)</label>
                            <input type="file" required accept="image/*" onChange={(e) => kycForm.setData('selfie_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                            <label className="block font-bold">ডকুমেন্টের সামনের অংশ (Front Side) *</label>
                            <input type="file" required accept="image/*" onChange={(e) => kycForm.setData('front_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                            <label className="block font-bold">ডকুমেন্টের পেছনের অংশ (Back Side)</label>
                            <input type="file" accept="image/*" onChange={(e) => kycForm.setData('back_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                        </div>
                        {Object.values(kycForm.errors).length > 0 && (
                            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700 space-y-0.5">
                                {Object.values(kycForm.errors).map((err, i) => (
                                    <div key={i}>{String(err)}</div>
                                ))}
                            </div>
                        )}
                        <button type="submit" disabled={kycForm.processing} className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold">
                            {kycForm.processing ? 'জমা হচ্ছে...' : 'তথ্য জমা দিন'}
                        </button>
                    </form>
                </div>
            )}

            {/* MODAL 4: Withdraw Money */}
            {withdrawOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            withdrawForm.post('/dashboard/wallet/withdraw', { onSuccess: () => setWithdrawOpen(false) });
                        }}
                        className="bg-white rounded-[24px] max-w-md w-full p-6 space-y-4 shadow-2xl border border-emerald-100"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">টাকা উত্তোলন (bKash / Nagad / Rocket)</h3>
                            <button type="button" onClick={() => setWithdrawOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100"><X className="w-4 h-4" /></button>
                        </div>
                        <div className="p-3 rounded-2xl bg-brand-50/70 border border-emerald-100 text-xs text-slate-700 flex items-center justify-between">
                            <span>উপলব্ধ ব্যালেন্স: <strong className="text-brand-700">৳{wallet.balance.toFixed(2)}</strong></span>
                            <span>ন্যূনতম: <strong>৳{minWithdrawal}</strong></span>
                        </div>
                        {wallet.balance < minWithdrawal ? (
                            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                                টাকা উত্তোলনের জন্য আপনার ওয়ালেটে কমপক্ষে ৳{minWithdrawal} ব্যালেন্স থাকতে হবে।
                            </div>
                        ) : (
                            <>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">উত্তোলনের পরিমাণ (৳)</label>
                                    <input
                                        type="number"
                                        min={minWithdrawal}
                                        max={Math.floor(wallet.balance)}
                                        required
                                        value={withdrawForm.data.amount}
                                        onChange={(e) => withdrawForm.setData('amount', Number(e.target.value))}
                                        className="w-full rounded-2xl border-emerald-200 text-sm font-bold"
                                    />
                                    {withdrawalFeePct > 0 && (
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            প্রসেসিং ফি ({withdrawalFeePct}%): ৳{((withdrawForm.data.amount || 0) * (withdrawalFeePct / 100)).toFixed(2)} · আপনি পাবেন: ৳{((withdrawForm.data.amount || 0) * (1 - withdrawalFeePct / 100)).toFixed(2)}
                                        </p>
                                    )}
                                    {withdrawForm.errors.amount && <p className="text-xs font-bold text-rose-600 mt-1">{withdrawForm.errors.amount}</p>}
                                </div>
                                <select value={withdrawForm.data.gateway} onChange={(e) => withdrawForm.setData('gateway', e.target.value)} className="w-full rounded-2xl border-emerald-200 text-xs font-bold">
                                    <option value="bkash">bKash Personal</option>
                                    <option value="nagad">Nagad Personal</option>
                                    <option value="rocket">Rocket</option>
                                </select>
                                <div>
                                    <input
                                        type="text"
                                        required
                                        placeholder="১১ ডিজিটের মোবাইল নম্বর (যেমন: 017XXXXXXXX)"
                                        value={withdrawForm.data.account_number}
                                        onChange={(e) => withdrawForm.setData('account_number', e.target.value)}
                                        className="w-full rounded-2xl border-emerald-200 text-xs"
                                    />
                                    {withdrawForm.errors.account_number && <p className="text-xs font-bold text-rose-600 mt-1">{withdrawForm.errors.account_number}</p>}
                                </div>
                                <button type="submit" disabled={withdrawForm.processing} className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50">
                                    {withdrawForm.processing ? 'জমা হচ্ছে...' : 'উত্তোলন আবেদন জমা দিন'}
                                </button>
                            </>
                        )}
                    </form>
                </div>
            )}

            {/* MODAL 5: Login History */}
            {historyModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-[24px] max-w-lg w-full p-6 space-y-4 shadow-2xl border border-emerald-100">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">লগইন হিস্টোরি</h3>
                            <button type="button" onClick={() => setHistoryModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100"><X className="w-4 h-4" /></button>
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                            {loginHistories.length === 0 ? (
                                <p className="text-xs text-slate-500 py-6 text-center">কোনো লগইন হিস্টোরি পাওয়া যায়নি।</p>
                            ) : (
                                loginHistories.map((h) => (
                                    <div key={h.id} className="py-2.5 flex items-center justify-between text-xs">
                                        <div>
                                            <p className="font-bold text-slate-900">{h.device_label || 'Web Session'}</p>
                                            <p className="text-[11px] text-slate-500">IP: {h.ip_address || '127.0.0.1'}</p>
                                        </div>
                                        <span className="text-[11px] text-slate-400">{h.logged_in_at || ''}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 6: Live Support Chat */}
            {liveChatOpen && (
                <div className="fixed bottom-20 md:bottom-4 right-3 sm:right-4 z-50 w-96 max-w-[calc(100vw-1.5rem)] bg-white rounded-[24px] border border-emerald-200 shadow-2xl overflow-hidden flex flex-col">
                    <div className="emerald-gradient text-white p-4 flex items-center justify-between gap-2">
                        <div>
                            <p className="text-xs font-extrabold">সাপোর্ট টিম · অনলাইন</p>
                            <Link href="/dashboard/support" className="text-[10px] text-amber-200 underline font-bold">
                                পূর্ণ সাপোর্ট টিকিট খুলুন →
                            </Link>
                        </div>
                        <button type="button" onClick={() => setLiveChatOpen(false)} className="p-1 rounded-full hover:bg-white/20"><X className="w-4 h-4" /></button>
                    </div>
                    <div className="p-3 h-64 overflow-y-auto space-y-2 bg-brand-50/40">
                        {chatMessages.length === 0 && (
                            <p className="text-[11px] text-slate-500 text-center py-4">স্বাগতম! আপনার প্রশ্ন নির্বাচন করুন বা নিচে লিখুন।</p>
                        )}
                        {chatMessages.map((m) => (
                            <div key={m.id} className={`flex ${m.sender_type === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-xs ${m.sender_type === 'user' ? 'bg-brand-600 text-white' : 'bg-white border border-emerald-100 text-slate-800'}`}>
                                    {m.message}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="p-2 bg-white border-t border-emerald-50 flex flex-wrap gap-1">
                        {QUICK_SUPPORT_QUESTIONS.map((q) => (
                            <button key={q} type="button" onClick={() => sendChat(q)} className="px-2.5 py-1 rounded-full bg-brand-50 hover:bg-brand-100 text-[10px] font-bold text-brand-700">
                                {q}
                            </button>
                        ))}
                    </div>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            sendChat(chatInput);
                        }}
                        className="p-2.5 border-t border-emerald-50 flex gap-2 bg-white"
                    >
                        <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder="লিখুন..."
                            className="flex-1 rounded-full border-emerald-200 focus:border-brand-600 focus:ring-brand-600 text-xs px-3.5"
                        />
                        <button type="submit" disabled={sendingChat} className="w-9 h-9 rounded-full emerald-gradient text-white flex items-center justify-center shrink-0">
                            <Send className="w-3.5 h-3.5" />
                        </button>
                    </form>
                </div>
            )}
        </MainLayout>
    );
}
