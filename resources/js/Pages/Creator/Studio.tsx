import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import CreatorIdCard from '@/Components/CreatorIdCard';
import {
    Award,
    Upload,
    Layers,
    Wallet,
    TrendingUp,
    CheckCircle2,
    Lock,
    Clock,
    XCircle,
    Trash2,
    ExternalLink,
    Plus,
    Sparkles,
    FileCode2,
    Image as ImageIcon,
    ArrowUpRight,
} from 'lucide-react';

interface Tier {
    level: number;
    name: string;
    name_bn: string;
    min_sales: number;
    creator_percent: number;
    platform_percent: number;
    sales_count?: number;
}

interface EligibilityCheck {
    key: string;
    label_bn: string;
    passed: boolean;
    required: boolean;
    action_url: string;
}

interface StudioProps {
    isCreator?: boolean;
    applicationEnabled?: boolean;
    eligibility?: {
        eligible: boolean;
        profile_percent: number;
        min_profile_percent: number;
        checks: EligibilityCheck[];
    };
    latestApplication?: {
        id: number;
        status: 'pending' | 'approved' | 'rejected';
        category_focus?: string | null;
        portfolio_url?: string | null;
        pitch: string;
        sample_work_note?: string | null;
        admin_note?: string | null;
        created_at?: string | null;
        reviewed_at?: string | null;
    } | null;
    currentTier: Tier & { sales_count: number };
    nextTier: Tier | null;
    tiers: Tier[];
    stats: {
        campaignsCount: number;
        resourcesCount: number;
        salesCount: number;
        totalGrossSales: number;
        totalNetEarned: number;
        walletBalance: number;
        totalWithdrawn: number;
    };
    permissions: {
        upload_frames: boolean;
        upload_resources: boolean;
        sell_paid_designs: boolean;
        auto_publish: boolean;
    };
    policies: {
        require_campaign_approval: boolean;
        require_resource_approval: boolean;
        min_withdrawal_amount: number;
    };
    myCampaigns: any[];
    myResources: any[];
    recentSales: any[];
}

function fmtBdt(v: number | string | null | undefined): string {
    const num = Number(v ?? 0);
    if (Number.isNaN(num)) return '৳0';
    return `৳${num.toLocaleString('en-US', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export default function CreatorStudio({
    isCreator = true,
    applicationEnabled = true,
    eligibility,
    latestApplication = null,
    currentTier,
    nextTier,
    tiers = [],
    stats,
    permissions,
    policies,
    myCampaigns = [],
    myResources = [],
    recentSales = [],
}: StudioProps) {
    const { auth, flash } = usePage().props as any;
    const authUser = auth?.user;
    const [activeTab, setActiveTab] = useState<'resources' | 'frames' | 'earnings'>('resources');

    const applyForm = useForm({
        category_focus: 'ফটো ফ্রেম ও ক্যাম্পেইন',
        portfolio_url: '',
        pitch: '',
        sample_work_note: '',
    });

    const handleApplySubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyForm.post('/creator/apply', {
            preserveScroll: true,
        });
    };

    const uploadForm = useForm<{
        title: string;
        title_bn: string;
        category: string;
        resource_file: File | null;
        preview_file: File | null;
        is_premium: boolean;
        price: number;
    }>({
        title: '',
        title_bn: '',
        category: 'psd',
        resource_file: null,
        preview_file: null,
        is_premium: false,
        price: 50,
    });

    const handleUploadSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!uploadForm.data.resource_file) {
            alert('অনুগ্রহ করে একটি ডিজাইন ফাইল নির্বাচন করুন।');
            return;
        }
        uploadForm.post('/design-resources', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                uploadForm.reset('title', 'title_bn', 'resource_file', 'preview_file', 'is_premium');
            },
        });
    };

    const handleDeleteResource = (id: number) => {
        if (!confirm('আপনি কি নিশ্চিতভাবে এই ডিজাইন রিসোর্সটি মুছে ফেলতে চান?')) return;
        router.delete(`/creator/studio/resources/${id}`, { preserveScroll: true });
    };

    const progressPct = nextTier
        ? Math.min(100, Math.round((stats.salesCount / Math.max(1, nextTier.min_sales)) * 100))
        : 100;

    const statusBadge = (status: string) => {
        if (status === 'published') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-brand-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" /> লাইভ
                </span>
            );
        }
        if (status === 'pending') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                    <Clock className="w-3 h-3" /> অনুমোদনের অপেক্ষায়
                </span>
            );
        }
        if (status === 'rejected') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                    <XCircle className="w-3 h-3" /> বাতিল
                </span>
            );
        }
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">{status}</span>;
    };

    return (
        <MainLayout>
            <Head title="ক্রিয়েটর স্টুডিও — ডিজাইন আপলোড ও আয় | ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <DashboardNav />

                {flash?.success && (
                    <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {!isCreator ? (
                    <div className="space-y-5 max-w-3xl mx-auto">
                        <div className="emerald-gradient rounded-[26px] p-6 sm:p-8 text-white shadow-lg space-y-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold">
                                <Sparkles className="w-3.5 h-3.5" /> ATRBD ক্রিয়েটর প্রোগ্রাম
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-black">ক্রিয়েটর হন, ডিজাইন বিক্রি করে ৭০%–৮৫% আয় করুন</h1>
                            <p className="text-sm text-emerald-100">
                                ফটো ফ্রেম, PSD/Vector রিসোর্স ও প্রিমিয়াম টেমপ্লেট আপলোড করে আপনার ইনকাম শুরু করুন।
                            </p>
                        </div>

                        {eligibility && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                    <h2 className="text-base font-black text-slate-900">যোগ্যতা চেকলিস্ট</h2>
                                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${eligibility.eligible ? 'bg-emerald-50 text-brand-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                                        {eligibility.eligible ? 'আবেদনের যোগ্য' : 'শর্ত বাকি আছে'}
                                    </span>
                                </div>
                                <div className="divide-y divide-slate-100">
                                    {eligibility.checks.map((chk) => (
                                        <div key={chk.key} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                            <div className="flex items-center gap-2 font-bold text-slate-800">
                                                {chk.passed ? (
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                                ) : chk.required ? (
                                                    <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                                                ) : (
                                                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                                                )}
                                                <span>
                                                    {chk.label_bn}
                                                    {!chk.required && <span className="text-slate-400 font-semibold"> (ঐচ্ছিক)</span>}
                                                </span>
                                            </div>
                                            {!chk.passed && (
                                                <Link href={chk.action_url} className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 font-extrabold hover:bg-brand-100 shrink-0">
                                                    সম্পন্ন করুন
                                                </Link>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {latestApplication?.status === 'pending' ? (
                            <div className="bg-amber-50 rounded-[24px] border border-amber-200 p-6 text-center space-y-2">
                                <Clock className="w-8 h-8 text-amber-600 mx-auto" />
                                <h3 className="text-base font-black text-amber-950">আপনার আবেদন রিভিউয়ের অপেক্ষায় আছে</h3>
                                <p className="text-xs text-amber-800">অ্যাডমিন অনুমোদন করলেই ক্রিয়েটর স্টুডিও ও ১০০ XP ব্যাজ আনলক হয়ে যাবে।</p>
                            </div>
                        ) : !applicationEnabled ? (
                            <div className="bg-slate-50 rounded-[24px] border border-slate-200 p-6 text-center text-xs font-bold text-slate-600">
                                ক্রিয়েটর আবেদন বর্তমানে সাময়িকভাবে বন্ধ আছে।
                            </div>
                        ) : (
                            <form onSubmit={handleApplySubmit} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                                <div>
                                    <h3 className="text-base font-black text-slate-900">ক্রিয়েটর হিসেবে আবেদন করুন</h3>
                                    {latestApplication?.status === 'rejected' && (
                                        <p className="text-xs text-rose-700 font-bold mt-1">
                                            আগের আবেদন বাতিল হয়েছিল{latestApplication.admin_note ? `: ${latestApplication.admin_note}` : '।'} প্রয়োজনীয় তথ্য আপডেট করে পুনরায় আবেদন করুন।
                                        </p>
                                    )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ডিজাইনের ধরন *</label>
                                        <select
                                            value={applyForm.data.category_focus}
                                            onChange={(e) => applyForm.setData('category_focus', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                        >
                                            <option value="ফটো ফ্রেম ও ক্যাম্পেইন">ফটো ফ্রেম ও ক্যাম্পেইন</option>
                                            <option value="নিউজ কার্ড টেমপ্লেট">নিউজ কার্ড টেমপ্লেট</option>
                                            <option value="PSD / AI / SVG রিসোর্স">PSD / AI / SVG রিসোর্স</option>
                                            <option value="সোশ্যাল মিডিয়া পোস্টার">সোশ্যাল মিডিয়া পোস্টার</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">পোর্টফোলিও লিংক (ঐচ্ছিক)</label>
                                        <input
                                            type="url"
                                            value={applyForm.data.portfolio_url}
                                            onChange={(e) => applyForm.setData('portfolio_url', e.target.value)}
                                            placeholder="https://behance.net/yourname"
                                            className="w-full rounded-2xl border-slate-200 text-xs"
                                        />
                                        {applyForm.errors.portfolio_url && <p className="text-xs text-rose-600 mt-1">{applyForm.errors.portfolio_url}</p>}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">আপনি কী ধরনের ডিজাইন তৈরি করবেন? *</label>
                                    <textarea
                                        rows={4}
                                        required
                                        value={applyForm.data.pitch}
                                        onChange={(e) => applyForm.setData('pitch', e.target.value)}
                                        placeholder="কমপক্ষে ২০ অক্ষরে আপনার ডিজাইন অভিজ্ঞতা ও পরিকল্পনার কথা লিখুন..."
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                    {applyForm.errors.pitch && <p className="text-xs text-rose-600 mt-1">{applyForm.errors.pitch}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">নোট / রেফারেন্স (ঐচ্ছিক)</label>
                                    <input
                                        type="text"
                                        value={applyForm.data.sample_work_note}
                                        onChange={(e) => applyForm.setData('sample_work_note', e.target.value)}
                                        placeholder="যেমন: ৩ বছরের গ্রাফিক ডিজাইন অভিজ্ঞতা"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={applyForm.processing || !eligibility?.eligible}
                                        className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50"
                                    >
                                        {applyForm.processing ? 'জমা হচ্ছে...' : 'ক্রিয়েটর আবেদন জমা দিন'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                ) : (
                <>
                {/* Creator Hero Banner: Level, Commission Rate & Quick Actions */}
                <div className="emerald-gradient rounded-[26px] p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950">
                                <Award className="w-3.5 h-3.5" />
                                {currentTier.name_bn}
                            </span>
                            <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-emerald-50">
                                আপনার আয়: {currentTier.creator_percent}% · সাইট কমিশন: {currentTier.platform_percent}%
                            </span>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight">ক্রিয়েটর স্টুডিও ও ডিজাইন ইনকাম সেন্টার</h1>
                        <p className="text-xs text-emerald-100 leading-relaxed">
                            আপনার তৈরি ফটো ফ্রেম (`PNG/WEBP`) এবং গ্রাফিক রিসোর্স (`PSD, AI, EPS, SVG, PDF, ZIP`) আপলোড করে আয় করুন।
                            বিক্রি বাড়ার সাথে সাথে আপনার লেভেল স্বয়ংক্রিয়ভাবে উন্নীত হবে!
                        </p>

                        {/* Next Level Progress */}
                        <div className="pt-1 max-w-md space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold text-emerald-100">
                                <span>মোট বিক্রি: {stats.salesCount} টি</span>
                                <span>
                                    {nextTier
                                        ? `পরবর্তী লেভেল (${nextTier.name_bn} · ${nextTier.creator_percent}%): আর ${Math.max(0, nextTier.min_sales - stats.salesCount)} টি বিক্রি`
                                        : 'সর্বোচ্চ মাস্টার লেভেলে পৌঁছেছেন!'}
                                </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                                <div className="h-full bg-amber-300 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                        {permissions.upload_frames && (
                            <Link
                                href="/campaigns/create"
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold shadow-sm"
                            >
                                <Plus className="w-4 h-4" />
                                <span>নতুন ফ্রেম আপলোড</span>
                            </Link>
                        )}
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold"
                        >
                            <ArrowUpRight className="w-4 h-4" />
                            <span>টাকা উত্তোলন (ন্যূনতম ৳{policies.min_withdrawal_amount})</span>
                        </Link>
                    </div>
                </div>

                {/* Permission Badges (Controlled by Super Admin) */}
                <div className="bg-white rounded-[22px] p-4 border border-emerald-100 shadow-card flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-extrabold text-slate-700">আপনার অ্যাকাউন্টের এক্সেস (সুপার অ্যাডমিন নিয়ন্ত্রিত):</span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        {[
                            { ok: permissions.upload_frames, label: 'ফ্রেম আপলোড' },
                            { ok: permissions.upload_resources, label: 'রিসোর্স আপলোড' },
                            { ok: permissions.sell_paid_designs, label: 'পেইড (PRO) বিক্রি' },
                            { ok: permissions.auto_publish, label: 'অটো-পাবলিশ' },
                        ].map((p) => (
                            <span
                                key={p.label}
                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border ${
                                    p.ok
                                        ? 'bg-emerald-50 text-brand-700 border-emerald-200'
                                        : 'bg-slate-50 text-slate-400 border-slate-200'
                                }`}
                            >
                                {p.ok ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                <span>{p.label}</span>
                            </span>
                        ))}
                    </div>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-[22px] p-4 sm:p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                            <span>ওয়ালেট ব্যালেন্স</span>
                            <Wallet className="w-4 h-4 text-brand-600" />
                        </div>
                        <div className="text-2xl font-black text-brand-700 mt-1">{fmtBdt(stats.walletBalance)}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">মোট উত্তোলন: {fmtBdt(stats.totalWithdrawn)}</div>
                    </div>

                    <div className="bg-white rounded-[22px] p-4 sm:p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                            <span>ডিজাইন থেকে নিট আয়</span>
                            <TrendingUp className="w-4 h-4 text-teal-600" />
                        </div>
                        <div className="text-2xl font-black text-slate-900 mt-1">{fmtBdt(stats.totalNetEarned)}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">গ্রস বিক্রি: {fmtBdt(stats.totalGrossSales)}</div>
                    </div>

                    <div className="bg-white rounded-[22px] p-4 sm:p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                            <span>আমার ফটো ফ্রেম</span>
                            <Layers className="w-4 h-4 text-indigo-600" />
                        </div>
                        <div className="text-2xl font-black text-slate-900 mt-1">{stats.campaignsCount}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">হোমপেজ ও এক্সপ্লোরে প্রদর্শিত</div>
                    </div>

                    <div className="bg-white rounded-[22px] p-4 sm:p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                            <span>ডিজাইন রিসোর্স</span>
                            <FileCode2 className="w-4 h-4 text-amber-600" />
                        </div>
                        <div className="text-2xl font-black text-slate-900 mt-1">{stats.resourcesCount}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">/design-resources হাবে প্রদর্শিত</div>
                    </div>
                </div>

                {/* Pill Tab Switcher */}
                <div className="bg-white rounded-[22px] p-2 border border-emerald-100 shadow-card flex items-center gap-1.5 overflow-x-auto">
                    {[
                        { id: 'resources' as const, label: `ডিজাইন রিসোর্স আপলোড (${myResources.length})`, icon: Upload },
                        { id: 'frames' as const, label: `আমার ফটো ফ্রেম (${myCampaigns.length})`, icon: Layers },
                        { id: 'earnings' as const, label: `বিক্রি ও লেভেল হিসাব (${recentSales.length})`, icon: Award },
                    ].map((t) => {
                        const Icon = t.icon;
                        const active = activeTab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setActiveTab(t.id)}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                    active
                                        ? 'emerald-gradient text-white shadow-sm'
                                        : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{t.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: DESIGN RESOURCE UPLOAD & LIST */}
                {activeTab === 'resources' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* Upload Form */}
                        <div className="lg:col-span-5 bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card space-y-4">
                            <div>
                                <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Upload className="w-4 h-4 text-brand-600" />
                                    নতুন ডিজাইন রিসোর্স আপলোড করুন
                                </h2>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    অনুমোদিত ফাইল: <strong>PNG, JPG, WEBP, SVG, PSD, AI, EPS, PDF, ZIP</strong> (সর্বোচ্চ 25MB)।
                                    {policies.require_resource_approval && !permissions.auto_publish
                                        ? ' আপলোডের পর অ্যাডমিন অনুমোদন করলে সাইটে প্রকাশিত হবে।'
                                        : ' আপলোড করার সাথে সাথেই প্রকাশিত হবে।'}
                                </p>
                            </div>

                            {permissions.upload_resources ? (
                                <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">ডিজাইনের নাম (ইংরেজি) *</label>
                                        <input
                                            type="text"
                                            required
                                            value={uploadForm.data.title}
                                            onChange={(e) => uploadForm.setData('title', e.target.value)}
                                            placeholder="e.g. Eid Mubarak Calligraphy PSD"
                                            className="w-full px-3 py-2 rounded-xl border border-emerald-200 focus:border-brand-500 focus:ring-brand-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">বাংলা শিরোনাম (ঐচ্ছিক)</label>
                                        <input
                                            type="text"
                                            value={uploadForm.data.title_bn}
                                            onChange={(e) => uploadForm.setData('title_bn', e.target.value)}
                                            placeholder="যেমন: ঈদ মোবারক ক্যালিগ্রাফি পিএসডি"
                                            className="w-full px-3 py-2 rounded-xl border border-emerald-200 focus:border-brand-500 focus:ring-brand-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">ক্যাটাগরি *</label>
                                        <select
                                            value={uploadForm.data.category}
                                            onChange={(e) => uploadForm.setData('category', e.target.value)}
                                            className="w-full px-3 py-2 rounded-xl border border-emerald-200 font-bold bg-white"
                                        >
                                            <option value="psd">PSD Template (ফটোশপ)</option>
                                            <option value="calligraphy">Calligraphy (ক্যালিগ্রাফি)</option>
                                            <option value="typography">Typography (টাইপোগ্রাফি)</option>
                                            <option value="vector">Vector (ভেক্টর / AI / EPS / SVG)</option>
                                            <option value="logo">Logo (লোগো)</option>
                                            <option value="icon">Icon Pack (আইকন)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">মূল ডিজাইন ফাইল * (Max 25MB)</label>
                                        <input
                                            type="file"
                                            required
                                            accept=".png,.jpg,.jpeg,.webp,.svg,.psd,.ai,.eps,.pdf,.zip"
                                            onChange={(e) => uploadForm.setData('resource_file', e.target.files?.[0] || null)}
                                            className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-brand-50 file:text-brand-700 file:font-bold border border-emerald-200 rounded-xl p-1.5"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                                            <ImageIcon className="w-3.5 h-3.5 text-brand-600" />
                                            প্রিভিউ কভার ছবি (PSD/AI/ZIP-এর জন্য অত্যন্ত জরুরি)
                                        </label>
                                        <input
                                            type="file"
                                            accept=".png,.jpg,.jpeg,.webp"
                                            onChange={(e) => uploadForm.setData('preview_file', e.target.files?.[0] || null)}
                                            className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-slate-100 file:text-slate-700 file:font-bold border border-emerald-200 rounded-xl p-1.5"
                                        />
                                    </div>

                                    {permissions.sell_paid_designs && (
                                        <div className="p-3.5 rounded-2xl bg-brand-50/50 border border-emerald-100 space-y-2.5">
                                            <label className="flex items-center justify-between cursor-pointer">
                                                <span className="font-extrabold text-slate-800">পেইড (PRO) হিসেবে বিক্রি করুন</span>
                                                <input
                                                    type="checkbox"
                                                    checked={uploadForm.data.is_premium}
                                                    onChange={(e) => uploadForm.setData('is_premium', e.target.checked)}
                                                    className="rounded text-brand-600 focus:ring-brand-500"
                                                />
                                            </label>
                                            {uploadForm.data.is_premium && (
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                        বিক্রয় মূল্য (৳) — আপনার আয় হবে {currentTier.creator_percent}% (
                                                        {fmtBdt((Number(uploadForm.data.price) || 0) * (currentTier.creator_percent / 100))})
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={10}
                                                        max={50000}
                                                        value={uploadForm.data.price}
                                                        onChange={(e) => uploadForm.setData('price', Number(e.target.value) || 10)}
                                                        className="w-full px-3 py-2 rounded-xl border border-emerald-200 font-black bg-white"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={uploadForm.processing}
                                        className="w-full py-2.5 rounded-full emerald-gradient text-white font-extrabold shadow-sm hover:opacity-95 disabled:opacity-60"
                                    >
                                        {uploadForm.processing ? 'আপলোড হচ্ছে...' : 'ডিজাইন রিসোর্স আপলোড করুন'}
                                    </button>
                                </form>
                            ) : (
                                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                                    সুপার অ্যাডমিন বর্তমানে আপনার অ্যাকাউন্টের জন্য ডিজাইন রিসোর্স আপলোডের অনুমতি বন্ধ রেখেছেন।
                                </div>
                            )}
                        </div>

                        {/* My Uploaded Resources List */}
                        <div className="lg:col-span-7 bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card space-y-4">
                            <div className="flex items-center justify-between pb-2 border-b border-emerald-50">
                                <h2 className="text-sm font-black text-slate-900">আমার আপলোডকৃত রিসোর্স ({myResources.length})</h2>
                                <Link href="/design-resources" className="text-xs font-extrabold text-brand-700 hover:underline">
                                    রিসোর্স হাব দেখুন →
                                </Link>
                            </div>

                            {myResources.length > 0 ? (
                                <div className="divide-y divide-emerald-50">
                                    {myResources.map((r) => (
                                        <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <img
                                                    src={r.preview_url || '/storage/frames/bangladesh-independence.png'}
                                                    alt={r.title_bn || r.title || 'ডিজাইন রিসোর্স প্রিভিউ'}
                                                    className="w-12 h-12 rounded-xl object-cover bg-slate-100 border border-emerald-100 shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-xs font-black text-slate-900 truncate">{r.title_bn || r.title}</span>
                                                        {statusBadge(r.status)}
                                                        {r.is_premium ? (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900">
                                                                PRO {fmtBdt(r.price)}
                                                            </span>
                                                        ) : (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">Free</span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                                        {r.category} · {r.file_format} · {r.file_size_kb} KB · {r.downloads_count || 0} ডাউনলোড
                                                    </div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteResource(r.id)}
                                                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                                                title="মুছে ফেলুন"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="py-12 text-center text-xs text-slate-400">
                                    আপনি এখনো কোনো ডিজাইন রিসোর্স আপলোড করেননি। বাম পাশের ফর্ম থেকে প্রথম রিসোর্স আপলোড করুন!
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: MY PHOTO FRAMES */}
                {activeTab === 'frames' && (
                    <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-50">
                            <h2 className="text-sm font-black text-slate-900">আমার ফটো ফ্রেম ও ক্যাম্পেইন ({myCampaigns.length})</h2>
                            {permissions.upload_frames && (
                                <Link
                                    href="/campaigns/create"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold"
                                >
                                    <Plus className="w-3.5 h-3.5" /> নতুন ফ্রেম তৈরি করুন
                                </Link>
                            )}
                        </div>

                        {myCampaigns.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {myCampaigns.map((c) => (
                                    <div key={c.id} className="p-3.5 rounded-2xl border border-emerald-100 bg-brand-50/25 flex items-center gap-3">
                                        <img
                                            src={c.frame_url}
                                            alt={c.title_bn || c.title || 'ক্যাম্পেইন ফ্রেম প্রিভিউ'}
                                            className="w-16 h-16 rounded-xl object-contain bg-white border border-emerald-100 p-1 shrink-0"
                                        />
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="text-xs font-black text-slate-900 truncate">{c.title_bn || c.title}</div>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {statusBadge(c.status)}
                                                {c.is_premium && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900">
                                                        PRO {fmtBdt(c.price)}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                {c.supporters_count || 0} ব্যবহার · {c.views_count || 0} ভিউ
                                            </div>
                                            <div className="flex items-center gap-2 pt-0.5 text-[11px] font-bold">
                                                <a href={`/campaigns/${c.slug}`} target="_blank" rel="noreferrer" className="text-brand-700 hover:underline inline-flex items-center gap-0.5">
                                                    দেখুন <ExternalLink className="w-3 h-3" />
                                                </a>
                                                <Link href={`/campaigns/${c.id}/edit`} className="text-slate-600 hover:text-brand-700">
                                                    এডিট
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-10 text-center text-xs text-slate-400">কোনো ফটো ফ্রেম এখনো তৈরি করা হয়নি।</div>
                        )}
                    </div>
                )}

                {/* TAB 3: SALES & LEVEL LADDER */}
                {activeTab === 'earnings' && (
                    <div className="space-y-5">
                        {/* 4-Level Commission Ladder */}
                        <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card space-y-3">
                            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-brand-600" />
                                ক্রিয়েটর লেভেল ও কমিশন চার্ট
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {tiers.map((t) => {
                                    const isCurrent = t.level === currentTier.level;
                                    return (
                                        <div
                                            key={t.level}
                                            className={`p-4 rounded-2xl border ${
                                                isCurrent ? 'bg-emerald-50 border-brand-500 ring-1 ring-brand-500/30' : 'bg-slate-50/70 border-slate-200'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="text-xs font-black text-slate-900">{t.name_bn}</span>
                                                {isCurrent && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black emerald-gradient text-white">বর্তমান</span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-slate-500">ন্যূনতম {t.min_sales}+ বিক্রি</div>
                                            <div className="mt-2 text-xs font-extrabold text-brand-700">
                                                আপনি পাবেন: {t.creator_percent}% · সাইট: {t.platform_percent}%
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Recent Design Sales Table */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                            <div className="px-5 py-4 border-b border-emerald-50">
                                <h2 className="text-sm font-black text-slate-900">সাম্প্রতিক ডিজাইন বিক্রির হিসাব</h2>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-brand-50/60 text-slate-600 font-extrabold border-b border-emerald-100">
                                        <tr>
                                            <th className="px-5 py-3">আইটেম</th>
                                            <th className="px-4 py-3">ক্রেতা</th>
                                            <th className="px-4 py-3">লেভেল</th>
                                            <th className="px-4 py-3 text-right">মোট মূল্য</th>
                                            <th className="px-4 py-3 text-right">সাইট কমিশন</th>
                                            <th className="px-5 py-3 text-right">আপনার নিট আয়</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-emerald-50">
                                        {recentSales.length > 0 ? (
                                            recentSales.map((s) => (
                                                <tr key={s.id} className="hover:bg-brand-50/30">
                                                    <td className="px-5 py-3 font-bold text-slate-900">{s.item_title || 'ডিজাইন'}</td>
                                                    <td className="px-4 py-3 text-slate-600">{s.payer?.name || 'ক্রেতা'}</td>
                                                    <td className="px-4 py-3 text-indigo-700 font-bold">{s.creator_level || '—'}</td>
                                                    <td className="px-4 py-3 text-right font-bold">{fmtBdt(s.gross_amount)}</td>
                                                    <td className="px-4 py-3 text-right text-slate-500">{fmtBdt(s.platform_amount)}</td>
                                                    <td className="px-5 py-3 text-right font-black text-brand-700">+{fmtBdt(s.creator_amount)}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} className="py-10 text-center text-slate-400">
                                                    এখনো কোনো পেইড ডিজাইন বিক্রি হয়নি। পেইড ফ্রেম বা PSD রিসোর্স আপলোড করে আয় শুরু করুন!
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
                {/* Downloadable Official QR Creator ID Card */}
                {authUser?.username ? (
                    <CreatorIdCard
                        profile={{
                            id: Number(authUser.id),
                            name: String(authUser.name || 'Creator'),
                            username: String(authUser.username),
                            avatar_url: authUser.avatar_url,
                            district: authUser.district,
                            designation: authUser.designation,
                            is_verified: Boolean(authUser.is_verified),
                            xp_points: Number(authUser.xp_points ?? 0),
                            user_level: Math.max(1, Number(authUser.user_level ?? 1)),
                            level_title_bn: currentTier.name_bn,
                            profile_url: typeof window !== 'undefined' ? `${window.location.origin}/@${authUser.username}` : `https://atrbd.com/@${authUser.username}`,
                        }}
                        stats={{
                            campaigns_count: stats.campaignsCount,
                            followers_count: 0,
                            supporters_sum: stats.salesCount,
                        }}
                    />
                ) : (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-amber-900">QR ভেরিফায়েড ক্রিয়েটর আইডি কার্ড ও পাবলিক পোর্টফোলিও (`/@username`) পেতে ইউজারনেম সেট করুন।</span>
                        <Link href="/profile?tab=portfolio" className="px-3.5 py-1.5 rounded-full bg-amber-500 text-slate-950 font-extrabold">
                            ইউজারনেম সেট করুন
                        </Link>
                    </div>
                )}
                </>
                )}
            </div>
        </MainLayout>
    );
}
