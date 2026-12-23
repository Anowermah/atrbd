import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Tag,
    Users,
    Database,
    Plus,
    Trash2,
    Power,
    Save,
    Download,
    ShieldCheck,
    Gift,
    Sparkles,
    FileJson,
    Award,
    CheckCircle2,
    Smartphone,
} from 'lucide-react';

interface CouponItem {
    id: number;
    code: string;
    description?: string;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    min_amount: number;
    max_discount: number | null;
    applies_to: string;
    usage_limit: number | null;
    used_count: number;
    expires_at?: string | null;
    is_expired: boolean;
    is_active: boolean;
}

interface Props {
    isSuperAdmin: boolean;
    coupons: CouponItem[];
    referralStats: {
        totalReferredUsers: number;
        totalReferralPaid: number;
        topReferrers: { id: number; name: string; email: string; referral_code?: string; referred_count: number; earned: number }[];
        recentReferrals: { id: number; user_name: string; user_email: string; amount: number; note?: string; created_at?: string }[];
    };
    growthSettings: {
        enable_coupons: boolean;
        enable_referral_program: boolean;
        referral_commission_percent: number;
        trial_days_default: number;
        trial_days_referred: number;
        enable_free_watermark: boolean;
        free_watermark_text: string;
        enable_pwa_install_prompt: boolean;
    };
    backupSummary: {
        driver: string;
        tableCount: number;
        totalRows: number;
        tables: { name: string; rows: number }[];
    };
}

export default function GrowthCenter({ isSuperAdmin, coupons = [], referralStats, growthSettings, backupSummary }: Props) {
    const initialTab = (() => {
        if (typeof window !== 'undefined') {
            const t = new URLSearchParams(window.location.search).get('tab');
            if (t === 'referral' || t === 'backup') return t;
        }
        return 'coupons';
    })();

    const [activeTab, setActiveTab] = useState<'coupons' | 'referral' | 'backup'>(initialTab);

    const couponForm = useForm({
        code: '',
        description: '',
        discount_type: 'percent' as 'percent' | 'fixed',
        discount_value: 20,
        min_amount: 0,
        max_discount: '',
        applies_to: 'all',
        usage_limit: '',
        expires_at: '',
    });

    const settingsForm = useForm({
        enable_coupons: growthSettings.enable_coupons,
        enable_referral_program: growthSettings.enable_referral_program,
        referral_commission_percent: growthSettings.referral_commission_percent,
        trial_days_default: growthSettings.trial_days_default,
        trial_days_referred: growthSettings.trial_days_referred,
        enable_free_watermark: growthSettings.enable_free_watermark,
        free_watermark_text: growthSettings.free_watermark_text || 'atrbd.com',
        enable_pwa_install_prompt: growthSettings.enable_pwa_install_prompt,
    });

    const handleCreateCoupon = (e: React.FormEvent) => {
        e.preventDefault();
        couponForm.post('/admin/growth/coupons', {
            preserveScroll: true,
            onSuccess: () => couponForm.reset(),
        });
    };

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.post('/admin/growth/settings', { preserveScroll: true });
    };

    const appliesToLabel = (v: string) =>
        ({
            all: 'সব পেমেন্টে',
            plan: 'PRO সাবস্ক্রিপশন',
            pack: 'রিল/ভয়েস প্যাক',
            campaign: 'প্রিমিয়াম ফ্রেম',
            resource: 'ডিজাইন রিসোর্স',
        }[v] || v);

    return (
        <AdminLayout
            title="গ্রোথ, কুপন, রেফারেল ও ব্যাকআপ"
            subtitle="প্রোমো কোড, রেফারেল কমিশন, ফ্রি ওয়াটারমার্ক, PWA ও ১-ক্লিক ডাটাবেজ ব্যাকআপ নিয়ন্ত্রণ করুন"
        >
            <Head title="গ্রোথ ও ব্যাকআপ — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Summary Banner */}
                <div className="rounded-[24px] emerald-gradient p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            মার্কেটিং, আয় বৃদ্ধি ও ডেটা সুরক্ষা কেন্দ্র
                        </div>
                        <h2 className="text-xl font-black">কুপন, রেফারেল, ওয়াটারমার্ক ও ১-ক্লিক ব্যাকআপ</h2>
                        <p className="text-xs text-emerald-100">
                            সক্রিয় কুপন: <strong>{coupons.filter((c) => c.is_active && !c.is_expired).length}</strong> · রেফার্ড ইউজার:{' '}
                            <strong>{referralStats.totalReferredUsers}</strong> · রেফারেল বোনাস দেওয়া হয়েছে:{' '}
                            <strong>৳{Math.round(referralStats.totalReferralPaid).toLocaleString()}</strong> · ডাটাবেজ টেবিল:{' '}
                            <strong>{backupSummary.tableCount}</strong>
                        </p>
                    </div>
                    {isSuperAdmin && (
                        <a
                            href="/admin/backup/sql"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold shadow-sm shrink-0 self-start lg:self-auto"
                        >
                            <Download className="w-4 h-4" />
                            <span>১-ক্লিক SQL ব্যাকআপ</span>
                        </a>
                    )}
                </div>

                {/* Tabs */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-2 flex flex-wrap gap-1">
                    {([
                        { id: 'coupons', label: `কুপন ও প্রোমো কোড (${coupons.length})`, icon: Tag },
                        { id: 'referral', label: 'রেফারেল, ওয়াটারমার্ক ও PWA', icon: Gift },
                        { id: 'backup', label: `ডাটাবেজ ব্যাকআপ (${backupSummary.tableCount} টেবিল)`, icon: Database },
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

                {/* TAB 1: COUPONS */}
                {activeTab === 'coupons' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <form
                            onSubmit={handleCreateCoupon}
                            className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3.5 text-xs"
                        >
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Plus className="w-4 h-4 text-brand-600" /> নতুন কুপন / প্রোমো কোড তৈরি করুন
                            </h3>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">কুপন কোড (ইংরেজি, স্পেস ছাড়া) *</label>
                                <input
                                    type="text"
                                    required
                                    value={couponForm.data.code}
                                    onChange={(e) => couponForm.setData('code', e.target.value.toUpperCase())}
                                    placeholder="যেমন: EID25 বা WELCOME20"
                                    className="w-full rounded-2xl border-slate-200 font-mono text-xs font-bold uppercase"
                                />
                                {couponForm.errors.code && <p className="text-rose-600 font-bold mt-1">{couponForm.errors.code}</p>}
                            </div>

                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">বিবরণ (ঐচ্ছিক)</label>
                                <input
                                    type="text"
                                    value={couponForm.data.description}
                                    onChange={(e) => couponForm.setData('description', e.target.value)}
                                    placeholder="যেমন: ঈদ স্পেশাল ২০% ডিসকাউন্ট"
                                    className="w-full rounded-2xl border-slate-200 text-xs"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ছাড়ের ধরন</label>
                                    <select
                                        value={couponForm.data.discount_type}
                                        onChange={(e) => couponForm.setData('discount_type', e.target.value as 'percent' | 'fixed')}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="percent">শতাংশ (%)</option>
                                        <option value="fixed">নির্দিষ্ট টাকা (৳)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">
                                        ছাড়ের পরিমাণ ({couponForm.data.discount_type === 'percent' ? '%' : '৳'}) *
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        min={1}
                                        max={couponForm.data.discount_type === 'percent' ? 95 : 100000}
                                        value={couponForm.data.discount_value}
                                        onChange={(e) => couponForm.setData('discount_value', Number(e.target.value))}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ন্যূনতম অর্ডার (৳)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={couponForm.data.min_amount}
                                        onChange={(e) => couponForm.setData('min_amount', Number(e.target.value))}
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">সর্বোচ্চ ছাড় (৳, ঐচ্ছিক)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={couponForm.data.max_discount}
                                        onChange={(e) => couponForm.setData('max_discount', e.target.value)}
                                        placeholder="সীমাহীন"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">প্রযোজ্য</label>
                                    <select
                                        value={couponForm.data.applies_to}
                                        onChange={(e) => couponForm.setData('applies_to', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="all">সব কিছুতে</option>
                                        <option value="plan">প্ল্যান</option>
                                        <option value="pack">প্যাক</option>
                                        <option value="campaign">ফ্রেম</option>
                                        <option value="resource">রিসোর্স</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ব্যবহার সীমা</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={couponForm.data.usage_limit}
                                        onChange={(e) => couponForm.setData('usage_limit', e.target.value)}
                                        placeholder="আনলিমিটেড"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">মেয়াদ শেষ</label>
                                    <input
                                        type="date"
                                        value={couponForm.data.expires_at}
                                        onChange={(e) => couponForm.setData('expires_at', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={couponForm.processing}
                                className="w-full py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50"
                            >
                                {couponForm.processing ? 'তৈরি হচ্ছে...' : 'কুপন কোড সংরক্ষণ করুন'}
                            </button>
                        </form>

                        <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                            <h3 className="text-sm font-black text-slate-900">সকল কুপন ও ব্যবহারের তালিকা</h3>
                            {coupons.length === 0 ? (
                                <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-emerald-200 rounded-2xl">
                                    এখনো কোনো কুপন কোড তৈরি করা হয়নি। বামদিক থেকে প্রথম প্রোমো কোড তৈরি করুন।
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {coupons.map((c) => (
                                        <div
                                            key={c.id}
                                            className="p-4 rounded-2xl border border-emerald-100 bg-[#f9fdfb] flex flex-wrap items-center justify-between gap-3"
                                        >
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="px-3 py-1 rounded-lg bg-slate-900 text-amber-300 font-mono text-xs font-black tracking-wider">
                                                        {c.code}
                                                    </span>
                                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                                                        {c.discount_type === 'fixed' ? `৳${c.discount_value} ছাড়` : `${c.discount_value}% ছাড়`}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 text-[10px] font-bold">
                                                        {appliesToLabel(c.applies_to)}
                                                    </span>
                                                    {c.is_expired && (
                                                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                                                            মেয়াদ শেষ
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {c.description || 'সাধারণ ডিসকাউন্ট কুপন'} · ব্যবহৃত:{' '}
                                                    <strong>
                                                        {c.used_count}
                                                        {c.usage_limit ? `/${c.usage_limit}` : ''}
                                                    </strong>
                                                    {c.min_amount > 0 && ` · ন্যূনতম: ৳${c.min_amount}`}
                                                    {c.expires_at && ` · মেয়াদ: ${c.expires_at}`}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/growth/coupons/${c.id}/toggle`, {}, { preserveScroll: true })}
                                                    className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 ${
                                                        c.is_active ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                                                    }`}
                                                >
                                                    <Power className="w-3 h-3" />
                                                    <span>{c.is_active ? 'চালু' : 'বন্ধ'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (confirm(`কুপন "${c.code}" মুছে ফেলতে চান?`)) {
                                                            router.delete(`/admin/growth/coupons/${c.id}`, { preserveScroll: true });
                                                        }
                                                    }}
                                                    className="p-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: REFERRALS, WATERMARK & PWA */}
                {activeTab === 'referral' && (
                    <div className="space-y-5">
                        <form
                            onSubmit={handleSaveSettings}
                            className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-5 text-xs"
                        >
                            <h3 className="text-sm font-black text-slate-900">রেফারেল, ওয়াটারমার্ক ও গ্রোথ সুইচ কন্ট্রোল</h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {([
                                    {
                                        key: 'enable_coupons',
                                        title: 'প্রোমো ও কুপন কোড সিস্টেম',
                                        desc: 'প্রাইসিং পেজে ডিসকাউন্ট কুপন কোড ব্যবহারের অপশন চালু রাখুন।',
                                    },
                                    {
                                        key: 'enable_referral_program',
                                        title: 'রেফারেল ও অ্যাফিলিয়েট বোনাস',
                                        desc: 'রেফার করা ইউজার প্যাকেজ বা ডিজাইন কিনলে রেফারারের ওয়ালেটে অটো কমিশন যাবে।',
                                    },
                                    {
                                        key: 'enable_free_watermark',
                                        title: 'ফ্রি ইউজারদের ওয়াটারমার্ক (PRO-তে বন্ধ)',
                                        desc: 'ফ্রি ইউজারদের নিউজ কার্ড ও AI পোস্টারে ছোট ওয়াটারমার্ক দেখাবে; PRO নিলে উঠে যাবে।',
                                    },
                                    {
                                        key: 'enable_pwa_install_prompt',
                                        title: 'মোবাইল অ্যাপ (PWA) ইনস্টল ব্যানার',
                                        desc: 'ভিজিটরদের মোবাইলে ১-ক্লিকে ATRBD অ্যাপ ইনস্টল করার স্মার্ট ব্যানার দেখান।',
                                    },
                                ] as const).map((sw) => {
                                    const on = Boolean(settingsForm.data[sw.key]);
                                    return (
                                        <div
                                            key={sw.key}
                                            className="p-4 rounded-2xl border border-emerald-100 bg-[#f9fdfb] flex items-center justify-between gap-3"
                                        >
                                            <div>
                                                <div className="font-extrabold text-slate-900">{sw.title}</div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">{sw.desc}</div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => settingsForm.setData(sw.key, !on)}
                                                className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                                                    on ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {on ? 'চালু' : 'বন্ধ'}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-emerald-50">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">রেফারেল কমিশন (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        step={0.5}
                                        value={settingsForm.data.referral_commission_percent}
                                        onChange={(e) => settingsForm.setData('referral_commission_percent', Number(e.target.value))}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">সাধারণ ফ্রি ট্রায়াল (দিন)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={90}
                                        value={settingsForm.data.trial_days_default}
                                        onChange={(e) => settingsForm.setData('trial_days_default', Number(e.target.value))}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">রেফারেল ফ্রি ট্রায়াল (দিন)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={90}
                                        value={settingsForm.data.trial_days_referred}
                                        onChange={(e) => settingsForm.setData('trial_days_referred', Number(e.target.value))}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">ফ্রি ওয়াটারমার্ক লেখা</label>
                                    <input
                                        type="text"
                                        value={settingsForm.data.free_watermark_text}
                                        onChange={(e) => settingsForm.setData('free_watermark_text', e.target.value)}
                                        placeholder="atrbd.com"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={settingsForm.processing}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{settingsForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'গ্রোথ সেটিংস সংরক্ষণ করুন'}</span>
                                </button>
                            </div>
                        </form>

                        {/* Top Referrers & Recent Bonus Payouts */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Award className="w-4 h-4 text-amber-500" /> শীর্ষ রেফারার লিডারবোর্ড
                                </h3>
                                {referralStats.topReferrers.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-6 text-center">এখনো কোনো রেফারেল সাইনআপ নেই।</p>
                                ) : (
                                    <div className="space-y-2">
                                        {referralStats.topReferrers.map((r, idx) => (
                                            <div key={r.id} className="p-3 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between text-xs">
                                                <div>
                                                    <div className="font-extrabold text-slate-900">
                                                        #{idx + 1} {r.name}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">
                                                        {r.email} · কোড: <span className="font-mono font-bold">{r.referral_code || '-'}</span>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="font-black text-brand-700">{r.referred_count} জন</div>
                                                    <div className="text-[11px] text-emerald-700 font-bold">আয়: ৳{Math.round(r.earned)}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Users className="w-4 h-4 text-brand-600" /> সাম্প্রতিক রেফারেল বোনাস লগ
                                </h3>
                                {referralStats.recentReferrals.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-6 text-center">এখনো কোনো রেফারেল বোনাস ক্রেডিট হয়নি।</p>
                                ) : (
                                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                        {referralStats.recentReferrals.map((t) => (
                                            <div key={t.id} className="p-3 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between text-xs">
                                                <div className="min-w-0">
                                                    <div className="font-extrabold text-slate-900 truncate">{t.user_name}</div>
                                                    <div className="text-[11px] text-slate-500 truncate">{t.note}</div>
                                                    <div className="text-[10px] text-slate-400">{t.created_at}</div>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black shrink-0">
                                                    +৳{Math.round(t.amount)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 3: 1-CLICK DATABASE BACKUP */}
                {activeTab === 'backup' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-emerald-50">
                            <div>
                                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <ShieldCheck className="w-5 h-5 text-brand-600" /> ১-ক্লিক ডাটাবেজ ও সেটিংস ব্যাকআপ
                                </h3>
                                <p className="text-xs text-slate-500 mt-1">
                                    ড্রাইভার: <strong className="uppercase">{backupSummary.driver}</strong> · মোট টেবিল:{' '}
                                    <strong>{backupSummary.tableCount}</strong> · মোট রেকর্ড:{' '}
                                    <strong>{backupSummary.totalRows.toLocaleString()}</strong>। শেয়ার্ড হোস্টিং/cPanel-এ সরাসরি ব্রাউজারে `.sql` ফাইল ডাউনলোড হবে।
                                </p>
                            </div>
                            {isSuperAdmin ? (
                                <div className="flex flex-wrap gap-2">
                                    <a
                                        href="/admin/backup/sql"
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md hover:opacity-95"
                                    >
                                        <Download className="w-4 h-4" />
                                        <span>পূর্ণ ডাটাবেজ (.sql) ডাউনলোড</span>
                                    </a>
                                    <a
                                        href="/admin/backup/settings-json"
                                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-800 border border-emerald-200 text-xs font-extrabold"
                                    >
                                        <FileJson className="w-4 h-4" />
                                        <span>সেটিংস (.json)</span>
                                    </a>
                                </div>
                            ) : (
                                <span className="px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                                    শুধুমাত্র সুপার অ্যাডমিন ব্যাকআপ ডাউনলোড করতে পারবেন
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                            {backupSummary.tables.map((t) => (
                                <div key={t.name} className="p-3 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-2 text-xs">
                                    <span className="font-mono text-[11px] font-bold text-slate-700 truncate" title={t.name}>
                                        {t.name}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-brand-700 text-[10px] font-black shrink-0">
                                        {t.rows.toLocaleString()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
