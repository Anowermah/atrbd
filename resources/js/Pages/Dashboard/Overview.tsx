import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Layers, Eye, PlusCircle, ArrowRight, Wallet, ArrowUpRight, ArrowDownLeft,
    ShieldCheck, ShieldAlert, Gift, Sparkles, Newspaper, Video, CalendarDays,
    Palette, MessageCircle, Send, History, ShoppingBag, Receipt, X, CheckCircle2,
    Crown, Settings, LogOut, Copy, Check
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
    };
    recentCampaigns: any[];
    purchasedItems: any[];
    loginHistories: { id: number; ip_address?: string; device_label?: string; logged_in_at?: string }[];
    supportMessages: { id: number; sender_type: string; message: string; created_at?: string }[];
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
}: OverviewProps) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const user = auth?.user;
    const { language, t } = useLanguage();

    const depositGateways: { id: string; label: string }[] = [];
    if (platform_settings?.bkash_enabled !== false) {
        depositGateways.push({ id: 'bkash', label: 'bKash' });
    }
    if (Boolean(platform_settings?.nagad_enabled)) {
        depositGateways.push({ id: 'nagad', label: 'Nagad' });
    }
    if (Boolean(platform_settings?.rocket_enabled)) {
        depositGateways.push({ id: 'rocket', label: 'Rocket' });
    }
    if (Boolean(platform_settings?.sslcommerz_enabled)) {
        depositGateways.push({ id: 'sslcommerz', label: 'Card / SSLCommerz' });
    }

    const [activeSectionTab, setActiveSectionTab] = useState<'frames' | 'purchased'>('frames');
    const [frameFilter, setFrameFilter] = useState<'all' | 'published' | 'pending' | 'draft'>('all');

    // Modals
    const [addMoneyOpen, setAddMoneyOpen] = useState(false);
    const [withdrawOpen, setWithdrawOpen] = useState(false);
    const [kycPromptOpen, setKycPromptOpen] = useState(false);
    const [kycModalOpen, setKycModalOpen] = useState(false);
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [liveChatOpen, setLiveChatOpen] = useState(false);
    const [copiedRef, setCopiedRef] = useState(false);

    // Support Chat State
    const [chatMessages, setChatMessages] = useState(initialSupport);
    const [chatInput, setChatInput] = useState('');
    const [sendingChat, setSendingChat] = useState(false);

    // Forms
    const depositForm = useForm({ amount: 100, gateway: depositGateways[0]?.id || 'bkash' });
    const withdrawForm = useForm({ amount: 500, gateway: 'bkash', account_number: user?.phone || '' });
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

    const handleCopyReferral = () => {
        navigator.clipboard?.writeText(referral.url);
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
        { label: language === 'bn' ? 'মোট ডিজাইন' : 'Total Designs', value: stats.totalCampaigns, icon: Layers, color: 'text-brand-600 bg-brand-50' },
        { label: language === 'bn' ? 'লাইভ ডিজাইন' : 'Live Designs', value: stats.liveCampaigns, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
        { label: language === 'bn' ? 'পেন্ডিং' : 'Pending', value: stats.pendingCampaigns, icon: Sparkles, color: 'text-amber-600 bg-amber-50' },
        { label: language === 'bn' ? 'মোট ভিউ' : 'Total Views', value: stats.totalViews.toLocaleString(), icon: Eye, color: 'text-purple-600 bg-purple-50' },
    ];

    const kycBadge = wallet.kycStatus === 'verified'
        ? { text: 'Verified · Earning Unlocked', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: ShieldCheck }
        : wallet.kycStatus === 'pending'
            ? { text: 'KYC Pending Review', cls: 'bg-amber-100 text-amber-800 border-amber-200', icon: ShieldAlert }
            : { text: 'Earning Locked', cls: 'bg-rose-100 text-rose-800 border-rose-200', icon: ShieldAlert };
    const KycIcon = kycBadge.icon;

    return (
        <MainLayout>
            <Head title="User Dashboard - FrameFusion" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {flash?.success && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">{flash.success}</div>
                )}
                {flash?.error && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold">{flash.error}</div>
                )}

                {/* Top Profile & Quick Action Card */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-purple-600 text-white font-black text-xl flex items-center justify-center shrink-0 overflow-hidden">
                            {user?.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> : user?.name?.charAt(0)}
                        </div>
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-lg sm:text-xl font-black text-slate-900">{user?.name}</h1>
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${kycBadge.cls}`}>
                                    <KycIcon className="w-3 h-3" /> {kycBadge.text}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500">
                                {user?.phone ? `${user.phone} · ` : ''}{user?.email}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link href="/pricing" className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-100">
                            <Crown className="w-3.5 h-3.5" /> প্রিমিয়াম
                        </Link>
                        <Link href="/profile" className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200">
                            <Settings className="w-3.5 h-3.5" /> সেটিংস
                        </Link>
                        <button type="button" onClick={() => setHistoryModalOpen(true)} className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200">
                            <History className="w-3.5 h-3.5" /> হিস্টোরি
                        </button>
                        <Link href="/campaigns/create" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-800">
                            <PlusCircle className="w-3.5 h-3.5" /> + ফ্রেম যুক্ত করুন
                        </Link>
                        <Link href="/logout" method="post" as="button" className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-100">
                            <LogOut className="w-3.5 h-3.5" /> লগআউট
                        </Link>
                    </div>
                </div>

                {/* Dashboard Subnav */}
                <DashboardNav />

                {/* 5-Day Free Trial + Referral Banners */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {trial.eligible ? (
                        <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-5 flex items-center justify-between gap-4 shadow-md">
                            <div>
                                <span className="text-[10px] font-extrabold uppercase bg-white/20 px-2 py-0.5 rounded-full">নতুনদের উপহার</span>
                                <h2 className="text-base font-extrabold mt-1">বিজনেস প্যাকেজ {trial.days} দিন একদম ফ্রি!</h2>
                                <p className="text-xs text-white/80">সব প্রিমিয়াম কার্ড, রিল ও AI ভয়েস এখনই ট্রাই করুন।</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => router.post('/dashboard/trial/start')}
                                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shrink-0"
                            >
                                {trial.days} দিন ফ্রি শুরু করুন
                            </button>
                        </div>
                    ) : (
                        <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 text-white p-5 flex items-center justify-between gap-4 shadow-md">
                            <div>
                                <span className="text-[10px] font-extrabold uppercase bg-white/20 px-2 py-0.5 rounded-full">সক্রিয় প্ল্যান</span>
                                <h2 className="text-base font-extrabold mt-1">{quotas.planName || 'ফ্রি অ্যাকাউন্ট'}</h2>
                                <p className="text-xs text-white/80">{quotas.planEndsAt ? `মেয়াদ শেষ: ${quotas.planEndsAt}` : 'আপগ্রেড করে আনলিমিটেড সুবিধা পান'}</p>
                            </div>
                            <Link href="/pricing" className="px-4 py-2 rounded-xl bg-white text-emerald-900 text-xs font-black shrink-0">আপগ্রেড করুন</Link>
                        </div>
                    )}

                    <div className="rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white p-5 flex items-center justify-between gap-4 shadow-md">
                        <div>
                            <h2 className="text-base font-extrabold flex items-center gap-1.5">
                                <Gift className="w-4 h-4" /> বন্ধুকে আনুন, পুরস্কার নিন (২০%)
                            </h2>
                            <p className="text-xs text-white/90 mt-0.5">বন্ধু প্যাকেজ নিলে দামের ২০% আপনার ওয়ালেটে — ৳৫০০ হলেই বিকাশ/নগদে তুলুন।</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <button type="button" onClick={handleCopyReferral} className="px-3 py-2 rounded-xl bg-white text-orange-900 text-xs font-black flex items-center gap-1">
                                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedRef ? 'কপি হয়েছে' : 'লিংক নিন'}</span>
                            </button>
                            <Link href="/refer" className="px-3 py-2 rounded-xl bg-black/25 text-white text-xs font-bold">বিস্তারিত</Link>
                        </div>
                    </div>
                </div>

                {/* Wallet Card + 4 Design Stats */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <div className="lg:col-span-4 bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-6 flex flex-col justify-between shadow-lg">
                        <div className="flex items-start justify-between">
                            <div>
                                <span className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
                                    <Wallet className="w-4 h-4 text-amber-400" /> আমার ওয়ালেট
                                </span>
                                <div className="text-3xl font-black mt-1">৳{wallet.balance.toFixed(2)}</div>
                            </div>
                            <Link href="/dashboard/transactions" className="text-[11px] font-bold text-amber-300 hover:underline">লেনদেন ইতিহাস →</Link>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 mt-5">
                            <button
                                type="button"
                                onClick={() => setAddMoneyOpen(true)}
                                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                            >
                                <ArrowDownLeft className="w-4 h-4" /> টাকা যোগ
                            </button>
                            <button
                                type="button"
                                onClick={handleWithdrawClick}
                                className="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                            >
                                <ArrowUpRight className="w-4 h-4" /> টাকা তুলুন
                            </button>
                        </div>
                    </div>

                    <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                        {statCards.map((sc, i) => {
                            const Icon = sc.icon;
                            return (
                                <div key={i} className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${sc.color}`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <div className="mt-3">
                                        <span className="text-[11px] font-bold text-slate-400 block">{sc.label}</span>
                                        <div className="text-2xl font-black text-slate-900 mt-0.5">{sc.value}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* News Card Hub Section */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                <Newspaper className="w-5 h-5 text-rose-600" /> নিউজ কার্ড ও স্টুডিও হাব
                            </h2>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs font-bold">
                                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">ফ্রি কার্ড: {quotas.freeCards}টি বাকি</span>
                                <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700">রিল ভিডিও: {quotas.reels}টি</span>
                                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700">AI কণ্ঠ: {quotas.voices}টি</span>
                                <Link href="/news-card/buy-pack?kind=voice" className="px-2.5 py-1 rounded-lg bg-brand-600 text-white hover:bg-brand-700">কিনুন</Link>
                            </div>
                        </div>
                        <Link href="/pricing" className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold">প্যাকেজ নিন</Link>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs font-bold">
                        <Link href="/news-card/maker" className="p-3 rounded-2xl bg-rose-50 text-rose-900 hover:bg-rose-100 flex items-center gap-2"><Newspaper className="w-4 h-4" /> কার্ড বানান</Link>
                        <Link href="/news-card/video" className="p-3 rounded-2xl bg-purple-50 text-purple-900 hover:bg-purple-100 flex items-center gap-2"><Video className="w-4 h-4" /> ভিডিও নিউজ</Link>
                        <Link href="/news-card/my-cards" className="p-3 rounded-2xl bg-slate-100 text-slate-900 hover:bg-slate-200 flex items-center gap-2"><Layers className="w-4 h-4" /> আমার কার্ড</Link>
                        <Link href="/news-card/setup" className="p-3 rounded-2xl bg-indigo-50 text-indigo-900 hover:bg-indigo-100 flex items-center gap-2"><Palette className="w-4 h-4" /> প্রতিষ্ঠান সেটআপ</Link>
                        <Link href="/daily-card" className="p-3 rounded-2xl bg-emerald-50 text-emerald-900 hover:bg-emerald-100 flex items-center gap-2"><CalendarDays className="w-4 h-4" /> আজকের কার্ড</Link>
                        <Link href="/daily-card/auto-post" className="p-3 rounded-2xl bg-amber-50 text-amber-900 hover:bg-amber-100 flex items-center gap-2"><Sparkles className="w-4 h-4" /> অটো পোস্ট প্রো</Link>
                    </div>
                </div>

                {/* Support Banner */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
                    <div>
                        <h3 className="text-sm font-extrabold text-slate-900">অ্যাডমিনের সহায়তা প্রয়োজন?</h3>
                        <p className="text-xs text-slate-500">যেকোনো প্রশ্ন, পেমেন্ট বা ওয়েবসাইট ইন্টিগ্রেশনের জন্য সরাসরি কথা বলুন।</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <a href="https://wa.me/8801580578930" target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">হোয়াটসঅ্যাপ</a>
                        <button type="button" onClick={() => setLiveChatOpen(true)} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5">
                            <MessageCircle className="w-4 h-4" /> লাইভ চ্যাট
                        </button>
                    </div>
                </div>

                {/* Bottom Collection Tabs: My Frames / Purchased / Transactions */}
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveSectionTab('frames')}
                                className={`px-4 py-2 rounded-xl text-xs font-extrabold ${activeSectionTab === 'frames' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
                            >
                                🖼️ আমার ফ্রেম ({recentCampaigns.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveSectionTab('purchased')}
                                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${activeSectionTab === 'purchased' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
                            >
                                <ShoppingBag className="w-3.5 h-3.5" /> কেনা আইটেম ({purchasedItems.length})
                            </button>
                            <Link href="/dashboard/transactions" className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold flex items-center gap-1.5 hover:bg-slate-200">
                                <Receipt className="w-3.5 h-3.5" /> লেনদেন
                            </Link>
                        </div>

                        {activeSectionTab === 'frames' && (
                            <div className="flex items-center gap-1.5 text-xs font-bold">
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
                                        className={`px-3 py-1 rounded-lg border ${frameFilter === st.id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600'}`}
                                    >
                                        {st.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {activeSectionTab === 'frames' ? (
                        filteredFrames.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                                {filteredFrames.map((c) => (
                                    <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img src={c.frame_url} alt={c.title} className="w-10 h-10 rounded-xl object-contain bg-slate-50 border border-slate-100 p-0.5 shrink-0" />
                                            <div className="min-w-0">
                                                <h4 className="font-bold text-slate-900 truncate">{c.title_bn || c.title}</h4>
                                                <span className="text-[10px] text-slate-400">{c.views_count || 0} ভিউ · {c.supporters_count} ব্যবহার</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${c.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{c.status}</span>
                                            <Link href={`/campaigns/${c.slug}`} className="p-1.5 text-slate-400 hover:text-purple-600 rounded-lg"><ArrowRight className="w-4 h-4" /></Link>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-xs text-slate-400">কোনো ফ্রেম পাওয়া যায়নি।</div>
                        )
                    ) : (
                        purchasedItems.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                                {purchasedItems.map((it) => (
                                    <div key={it.id} className="py-3 flex items-center justify-between text-xs">
                                        <div>
                                            <p className="font-bold text-slate-900">{it.title}</p>
                                            <p className="text-[10px] text-slate-400">{it.created_at?.slice(0, 10)}</p>
                                        </div>
                                        <span className="font-extrabold text-emerald-700">৳{Math.round(Number(it.amount))}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-xs text-slate-400">আপনি এখনো কোনো ফ্রেম বা ডিজাইন কিনেননি।</div>
                        )
                    )}
                </div>
            </div>

            {/* MODAL 1: Add Money */}
            {addMoneyOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            depositForm.post('/dashboard/wallet/deposit');
                        }}
                        className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-extrabold text-slate-900">ওয়ালেটে টাকা যোগ করুন</h3>
                            <button type="button" onClick={() => setAddMoneyOpen(false)}><X className="w-4 h-4" /></button>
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
                            className="w-full rounded-xl border-slate-200 text-sm font-bold"
                        />
                        {depositGateways.length === 0 ? (
                            <p className="text-xs font-bold text-rose-600">বর্তমানে কোনো ডিপোজিট গেটওয়ে চালু নেই।</p>
                        ) : (
                            <select value={depositForm.data.gateway} onChange={(e) => depositForm.setData('gateway', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                                {depositGateways.map((g) => (
                                    <option key={g.id} value={g.id}>{g.label}</option>
                                ))}
                            </select>
                        )}
                        <button type="submit" disabled={depositForm.processing || depositGateways.length === 0} className="w-full py-3 rounded-xl bg-emerald-600 text-white text-xs font-extrabold disabled:opacity-50">
                            {depositForm.processing ? 'প্রসেস হচ্ছে...' : 'টাকা যোগ করুন'}
                        </button>
                    </form>
                </div>
            )}

            {/* MODAL 2: KYC Required Prompt */}
            {kycPromptOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
                        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
                        <h3 className="text-base font-extrabold text-slate-900">ভেরিফিকেশন প্রয়োজন!</h3>
                        <p className="text-xs text-slate-600">টাকা উত্তোলনের আগে আপনাকে NID/পাসপোর্ট দিয়ে একাউন্ট ভেরিফাই করতে হবে।</p>
                        <div className="grid grid-cols-2 gap-2">
                            <button type="button" onClick={() => setKycPromptOpen(false)} className="py-2.5 rounded-xl bg-slate-100 text-xs font-bold">বাতিল</button>
                            <button
                                type="button"
                                onClick={() => {
                                    setKycPromptOpen(false);
                                    setKycModalOpen(true);
                                }}
                                className="py-2.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                            >
                                এখনই ভেরিফাই করুন
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 3: KYC Verification Center */}
            {kycModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            kycForm.post('/dashboard/kyc', {
                                forceFormData: true,
                                onSuccess: () => setKycModalOpen(false),
                            });
                        }}
                        className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3.5 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-extrabold text-slate-900">ভেরিফিকেশন সেন্টার (KYC)</h3>
                            <button type="button" onClick={() => setKycModalOpen(false)}><X className="w-4 h-4" /></button>
                        </div>
                        <select value={kycForm.data.document_type} onChange={(e) => kycForm.setData('document_type', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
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
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                        <div className="space-y-2 text-xs">
                            <label className="block font-bold">আপনার সেলফি * (সর্বোচ্চ ৫MB)</label>
                            <input type="file" required accept="image/*" onChange={(e) => kycForm.setData('selfie_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                            <label className="block font-bold">ডকুমেন্টের সামনের অংশ (Front Side) *</label>
                            <input type="file" required accept="image/*" onChange={(e) => kycForm.setData('front_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                            <label className="block font-bold">ডকুমেন্টের পেছনের অংশ (Back Side)</label>
                            <input type="file" accept="image/*" onChange={(e) => kycForm.setData('back_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                        </div>
                        <button type="submit" disabled={kycForm.processing} className="w-full py-3 rounded-xl bg-brand-600 text-white text-xs font-extrabold">
                            {kycForm.processing ? 'জমা হচ্ছে...' : 'তথ্য জমা দিন'}
                        </button>
                    </form>
                </div>
            )}

            {/* MODAL 4: Withdraw Money */}
            {withdrawOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            withdrawForm.post('/dashboard/wallet/withdraw', { onSuccess: () => setWithdrawOpen(false) });
                        }}
                        className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-extrabold text-slate-900">টাকা উত্তোলন (bKash / Nagad)</h3>
                            <button type="button" onClick={() => setWithdrawOpen(false)}><X className="w-4 h-4" /></button>
                        </div>
                        <input type="number" min={100} max={wallet.balance} required value={withdrawForm.data.amount} onChange={(e) => withdrawForm.setData('amount', Number(e.target.value))} className="w-full rounded-xl border-slate-200 text-sm font-bold" />
                        <select value={withdrawForm.data.gateway} onChange={(e) => withdrawForm.setData('gateway', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                            <option value="bkash">bKash Personal</option>
                            <option value="nagad">Nagad Personal</option>
                            <option value="rocket">Rocket</option>
                        </select>
                        <input type="text" required placeholder="017XXXXXXXX" value={withdrawForm.data.account_number} onChange={(e) => withdrawForm.setData('account_number', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        <button type="submit" disabled={withdrawForm.processing} className="w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold">আবেদন জমা দিন</button>
                    </form>
                </div>
            )}

            {/* MODAL 5: Login History */}
            {historyModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-extrabold text-slate-900">লগইন হিস্টোরি</h3>
                            <button type="button" onClick={() => setHistoryModalOpen(false)}><X className="w-4 h-4" /></button>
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
                                        <span className="text-[11px] text-slate-400">{h.logged_in_at?.slice(0, 16).replace('T', ' ')}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 6: Live Support Chat */}
            {liveChatOpen && (
                <div className="fixed bottom-4 right-4 z-50 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
                    <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-extrabold">সাপোর্ট টিম · অনলাইন</p>
                            <p className="text-[10px] text-emerald-400">দ্রুত সহায়তা ডেস্ক</p>
                        </div>
                        <button type="button" onClick={() => setLiveChatOpen(false)}><X className="w-4 h-4" /></button>
                    </div>
                    <div className="p-3 h-64 overflow-y-auto space-y-2 bg-slate-50">
                        {chatMessages.length === 0 && (
                            <p className="text-[11px] text-slate-500 text-center py-4">স্বাগতম! আপনার প্রশ্ন নির্বাচন করুন বা নিচে লিখুন।</p>
                        )}
                        {chatMessages.map((m) => (
                            <div key={m.id} className={`flex ${m.sender_type === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-xs ${m.sender_type === 'user' ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-800'}`}>
                                    {m.message}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="p-2 bg-white border-t border-slate-100 flex flex-wrap gap-1">
                        {QUICK_SUPPORT_QUESTIONS.map((q) => (
                            <button key={q} type="button" onClick={() => sendChat(q)} className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700">
                                {q}
                            </button>
                        ))}
                    </div>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            sendChat(chatInput);
                        }}
                        className="p-2.5 border-t border-slate-100 flex gap-2 bg-white"
                    >
                        <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder="লিখুন..."
                            className="flex-1 rounded-xl border-slate-200 text-xs"
                        />
                        <button type="submit" disabled={sendingChat} className="px-3 py-2 rounded-xl bg-brand-600 text-white">
                            <Send className="w-3.5 h-3.5" />
                        </button>
                    </form>
                </div>
            )}
        </MainLayout>
    );
}
