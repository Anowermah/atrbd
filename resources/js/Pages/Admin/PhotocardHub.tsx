import React, { useEffect, useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Sparkles,
    BarChart3,
    PlayCircle,
    CreditCard,
    Star,
    ShieldCheck,
    Wallet,
    Newspaper,
    Package,
    BookOpen,
    Trash2,
    Eye,
    EyeOff,
    Crown,
    Rss,
    Search,
    Save,
    CheckCircle2,
    XCircle,
    RefreshCw,
    Edit2,
    ArrowUp,
    ArrowDown,
    X,
    CalendarClock,
    Plus,
    Send,
    Download,
} from 'lucide-react';

type HubTab = 'finance' | 'gateway' | 'templates' | 'plans' | 'resources' | 'community';

function PlanRowEditor({ plan }: { plan: any }) {
    const form = useForm({
        name_bn: plan.name_bn || plan.name || '',
        price: Number(plan.price || 0),
        duration_days: Number(plan.duration_days || 30),
        reel_limit: Number(plan.reel_limit || 0),
        ai_voice_limit: Number(plan.ai_voice_limit || 0),
        features_text: Array.isArray(plan.features) ? plan.features.join('\n') : '',
        is_popular: Boolean(plan.is_popular),
        is_active: plan.is_active !== false,
    });

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.put(`/admin/photocard-hub/plans/${plan.id}`, { preserveScroll: true });
            }}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-900 uppercase">
                    {plan.slug} ({plan.billing_cycle})
                </span>
                <div className="flex items-center gap-3 text-xs font-semibold">
                    <label className="flex items-center gap-1.5">
                        <input
                            type="checkbox"
                            checked={form.data.is_popular}
                            onChange={(e) => form.setData('is_popular', e.target.checked)}
                            className="rounded text-amber-500"
                        />
                        <span>Popular</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                        <input
                            type="checkbox"
                            checked={form.data.is_active}
                            onChange={(e) => form.setData('is_active', e.target.checked)}
                            className="rounded text-emerald-600"
                        />
                        <span>Active</span>
                    </label>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                <div className="col-span-2 sm:col-span-1">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">প্ল্যান নাম (বাংলা)</label>
                    <input
                        type="text"
                        required
                        value={form.data.name_bn}
                        onChange={(e) => form.setData('name_bn', e.target.value)}
                        className="w-full rounded-xl border-slate-200 text-xs"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">মূল্য (৳)</label>
                    <input
                        type="number"
                        min={0}
                        required
                        value={form.data.price}
                        onChange={(e) => form.setData('price', Number(e.target.value))}
                        className="w-full rounded-xl border-slate-200 text-xs"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">মেয়াদ (দিন)</label>
                    <input
                        type="number"
                        min={1}
                        required
                        value={form.data.duration_days}
                        onChange={(e) => form.setData('duration_days', Number(e.target.value))}
                        className="w-full rounded-xl border-slate-200 text-xs"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">রিল লিমিট</label>
                    <input
                        type="number"
                        min={0}
                        required
                        value={form.data.reel_limit}
                        onChange={(e) => form.setData('reel_limit', Number(e.target.value))}
                        className="w-full rounded-xl border-slate-200 text-xs"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">AI ভয়েস লিমিট</label>
                    <input
                        type="number"
                        min={0}
                        required
                        value={form.data.ai_voice_limit}
                        onChange={(e) => form.setData('ai_voice_limit', Number(e.target.value))}
                        className="w-full rounded-xl border-slate-200 text-xs"
                    />
                </div>
            </div>

            <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    প্ল্যানের সুবিধাসমূহ / ফিচার লিস্ট (প্রতি লাইনে একটি ফিচার লিখুন)
                </label>
                <textarea
                    rows={3}
                    value={form.data.features_text}
                    onChange={(e) => form.setData('features_text', e.target.value)}
                    placeholder="যেমন:&#10;ওয়াটারমার্ক-মুক্ত নিউজ কার্ড&#10;৬৪ জেলার ডেইলি কার্ড অটো পোস্ট প্রো"
                    className="w-full rounded-xl border-slate-200 text-xs"
                />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                    type="button"
                    onClick={() => {
                        if (confirm(`"${plan.name_bn || plan.name}" প্ল্যানটি মুছে ফেলবেন?`)) {
                            router.delete(`/admin/photocard-hub/plans/${plan.id}`, { preserveScroll: true });
                        }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
                >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>মুছুন</span>
                </button>
                <button
                    type="submit"
                    disabled={form.processing}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold disabled:opacity-50"
                >
                    <Save className="w-3.5 h-3.5" />
                    <span>{form.processing ? 'সেভ হচ্ছে...' : 'প্ল্যান আপডেট'}</span>
                </button>
            </div>
        </form>
    );
}

export default function PhotocardHub({
    isSuperAdmin = false,
    bkashStatus = {},
    bkashConfig = {},
    tutorialsConfig = {},
    newsTemplates = [],
    resources = [],
    polls = [],
    tutorials = [],
    routines = [],
    plans = [],
    packPricing = {},
    autopostConfig = {},
    autopostBrands = [],
    portals = [],
    transactions = [],
    campaigns = [],
    pendingKyc = [],
    pendingWithdrawals = [],
    recentSupportMessages = [],
    gatewayConfig = {},
}: any) {
    const { url: currentUrl, props: pageProps } = usePage() as any;
    const requireKycForPortfolio = pageProps?.platform_settings?.require_kyc_for_portfolio !== false;
    const validTabs: HubTab[] = ['finance', 'gateway', 'templates', 'plans', 'resources', 'community'];
    const resolveTabFromUrl = (): HubTab => {
        if (typeof window === 'undefined') return 'finance';
        const raw = new URLSearchParams(window.location.search).get('tab');
        if (raw === 'tutorials') return 'community';
        if (raw === 'bkash') return 'gateway';
        return raw && validTabs.includes(raw as HubTab) ? (raw as HubTab) : 'finance';
    };

    const [activeTab, setActiveTab] = useState<HubTab>(resolveTabFromUrl);
    const [campaignSearch, setCampaignSearch] = useState('');
    const [resourceFilter, setResourceFilter] = useState<'all' | 'pending' | 'published' | 'rejected'>('all');
    const [resourcePrices, setResourcePrices] = useState<Record<number, string>>({});
    const [campaignPrices, setCampaignPrices] = useState<Record<number, string>>({});
    const [previewResource, setPreviewResource] = useState<any | null>(null);
    const [testingBkash, setTestingBkash] = useState(false);
    const [runningAutopostId, setRunningAutopostId] = useState<number | null>(null);
    const [editingTutorialId, setEditingTutorialId] = useState<number | null>(null);

    const filteredResources = useMemo(() => {
        if (resourceFilter === 'all') return resources;
        return resources.filter((r: any) => (r.status || 'published') === resourceFilter);
    }, [resources, resourceFilter]);

    const pendingResourcesCount = useMemo(
        () => resources.filter((r: any) => r.status === 'pending').length,
        [resources]
    );

    const newPlanForm = useForm({
        name: '',
        name_bn: '',
        billing_cycle: 'monthly',
        price: 499,
        duration_days: 30,
        reel_limit: 50,
        ai_voice_limit: 30,
        features_text: 'ওয়াটারমার্ক-মুক্ত নিউজ কার্ড\n৬৪ জেলার ডেইলি কার্ড অটো পোস্ট প্রো\nসব PRO রিসোর্স এক্সেস',
        is_popular: false,
        is_active: true,
    });

    const packPricingForm = useForm({
        voice_10: Number(packPricing?.voice_10 ?? 50),
        voice_20: Number(packPricing?.voice_20 ?? 95),
        voice_50: Number(packPricing?.voice_50 ?? 225),
        voice_unit_default: Number(packPricing?.voice_unit_default ?? 4),
        voice_unit_200: Number(packPricing?.voice_unit_200 ?? 3.5),
        voice_unit_500: Number(packPricing?.voice_unit_500 ?? 3),
        reel_10: Number(packPricing?.reel_10 ?? 49),
        reel_30: Number(packPricing?.reel_30 ?? 129),
        reel_100: Number(packPricing?.reel_100 ?? 349),
        reel_unit_default: Number(packPricing?.reel_unit_default ?? 3.5),
    });

    useEffect(() => {
        setActiveTab(resolveTabFromUrl());
    }, [currentUrl]);

    const bkashForm = useForm({
        bkash_enabled: bkashConfig.bkash_enabled ?? true,
        bkash_sandbox_mode: bkashConfig.bkash_sandbox_mode ?? false,
        bkash_username: bkashConfig.bkash_username || '',
        bkash_password: '',
        bkash_app_key: bkashConfig.bkash_app_key || '',
        bkash_app_secret: '',
        test_after_save: false,
    });

    const pollForm = useForm({ question_bn: '', options_raw: "হ্যাঁ\nনা" });
    const videoForm = useForm({ title_bn: '', video_url: '', category: 'frame', duration: '' });
    const editVideoForm = useForm({ title_bn: '', video_url: '', category: 'frame', duration: '' });
    const tutorialSettingsForm = useForm({
        tutorials_enabled: tutorialsConfig.tutorials_enabled ?? true,
        tutorials_show_on_home: tutorialsConfig.tutorials_show_on_home ?? true,
        tutorials_home_limit: Number(tutorialsConfig.tutorials_home_limit || 3),
        tutorials_home_title: tutorialsConfig.tutorials_home_title || 'ভিডিও টিউটোরিয়াল ও গাইড',
    });

    const tutorialCategories = [
        { id: 'frame', label: 'ফটো ফ্রেম' },
        { id: 'news-card', label: 'নিউজ কার্ড' },
        { id: 'ai', label: 'AI টুলস' },
        { id: 'payment', label: 'পেমেন্ট ও প্যাকেজ' },
        { id: 'general', label: 'সাধারণ গাইড' },
    ];

    const startEditTutorial = (v: any) => {
        setEditingTutorialId(v.id);
        editVideoForm.setData({
            title_bn: v.title_bn || v.title || '',
            video_url: v.video_url || '',
            category: v.category || 'general',
            duration: v.duration || '',
        });
    };
    const routineForm = useForm({
        title_bn: '',
        board_name: 'সকল শিক্ষা বোর্ড',
        exam_year: new Date().getFullYear(),
        exam_date: '',
        pdf_url: '',
    });
    const templateForm = useForm({
        name: '',
        name_bn: '',
        category: 'general',
        style_key: 'classic_paper',
        is_premium: false,
        is_no_photo: false,
    });
    const walletAdjustForm = useForm({
        user_email: '',
        action: 'credit',
        amount: 100,
        note: '',
    });
    const supportReplyForm = useForm({
        user_id: recentSupportMessages[0]?.user_id || '',
        message: '',
    });
    const settingsForm = useForm({
        openweather_api_key: gatewayConfig.openweather_api_key || '',
        sslcommerz_store_id: gatewayConfig.sslcommerz_store_id || '',
        sslcommerz_store_password: '',
        payment_sandbox_mode: gatewayConfig.payment_sandbox_mode ?? false,
        manual_payment_enabled: gatewayConfig.manual_payment_enabled !== false,
        manual_payment_bkash_number: gatewayConfig.manual_payment_bkash_number || '',
        manual_payment_nagad_number: gatewayConfig.manual_payment_nagad_number || '',
        manual_payment_rocket_number: gatewayConfig.manual_payment_rocket_number || '',
        manual_payment_instructions: gatewayConfig.manual_payment_instructions || '',
        referral_commission_percent: gatewayConfig.referral_commission_percent ?? 20,
        trial_days_default: gatewayConfig.trial_days_default ?? 5,
        trial_days_referred: gatewayConfig.trial_days_referred ?? 7,
    });

    const filteredCampaigns = useMemo(() => {
        const q = campaignSearch.trim().toLowerCase();
        if (!q) return campaigns;
        return campaigns.filter(
            (c: any) =>
                (c.title || '').toLowerCase().includes(q) ||
                (c.title_bn || '').toLowerCase().includes(q) ||
                (c.slug || '').toLowerCase().includes(q)
        );
    }, [campaigns, campaignSearch]);

    const tabs: { id: HubTab; label: string; badge?: number; icon: React.ComponentType<{ className?: string }> }[] = [
        {
            id: 'finance',
            label: 'KYC ও সাপোর্ট',
            badge: pendingKyc.length + pendingWithdrawals.length,
            icon: ShieldCheck,
        },
        ...(isSuperAdmin ? [{ id: 'gateway' as HubTab, label: 'bKash ও গেটওয়ে', icon: CreditCard }] : []),
        { id: 'plans', label: `প্ল্যান ও প্যাক (${plans.length})`, icon: Crown },
        { id: 'resources', label: `ডিজাইন রিসোর্স (${resources.length})`, badge: pendingResourcesCount, icon: Package },
        { id: 'templates', label: `নিউজ ও অটো-পোস্ট (${newsTemplates.length})`, icon: Newspaper },
        { id: 'community', label: 'টিউটোরিয়াল ও কমিউনিটি', icon: BookOpen },
    ];

    return (
        <AdminLayout
            title="পেমেন্ট, KYC ও হাব কন্ট্রোল"
            subtitle="bKash ও পেমেন্ট গেটওয়ে, KYC ভেরিফিকেশন, নিউজ টেমপ্লেট, সাবস্ক্রিপশন প্ল্যান, টিউটোরিয়াল ও রিসোর্স কন্ট্রোল"
        >
            <Head title="পেমেন্ট, KYC ও হাব — অ্যাডমিন" />
            <div className="space-y-5">
                {/* Unified Emerald Status & Pill Tabs Banner */}
                <div className="bg-white rounded-[24px] border border-emerald-100 p-4 sm:p-5 shadow-card space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveTab('gateway')}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                                    bkashStatus?.active && bkashStatus?.last_test_status === 'connected'
                                        ? 'bg-emerald-50 text-brand-700 border-emerald-200'
                                        : bkashStatus?.active
                                            ? 'bg-pink-50 text-pink-700 border-pink-200'
                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                            >
                                <span
                                    className={`w-2 h-2 rounded-full ${
                                        bkashStatus?.active && bkashStatus?.last_test_status === 'connected'
                                            ? 'bg-emerald-500'
                                            : bkashStatus?.active
                                                ? 'bg-pink-500'
                                                : 'bg-rose-500'
                                    }`}
                                />
                                <span>
                                    bKash:{' '}
                                    {!bkashStatus?.enabled
                                        ? 'বন্ধ (Disabled)'
                                        : !bkashStatus?.configured
                                            ? 'কনফিগার প্রয়োজন'
                                            : bkashStatus?.last_test_status === 'connected'
                                                ? `সক্রিয় (${bkashStatus?.mode_label})`
                                                : `সেটআপ করা (${bkashStatus?.mode_label})`}
                                </span>
                            </button>
                            <span className="text-xs text-slate-500 font-medium">
                                টেমপ্লেট: {newsTemplates.length} · রিসোর্স: {resources.length} · পোল: {polls.length} · টিউটোরিয়াল: {tutorials.length} · রুটিন: {routines.length} · প্ল্যান: {plans.length}
                            </span>
                        </div>

                        {isSuperAdmin && (
                            <a
                                href="/admin/finance"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold transition-colors"
                            >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>পূর্ণ ফিন্যান্স ও লেজার →</span>
                            </a>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-emerald-50">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                        active
                                            ? 'emerald-gradient text-white shadow-sm shadow-brand-600/20'
                                            : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{tab.label}</span>
                                    {tab.badge && tab.badge > 0 ? (
                                        <span
                                            className={`px-1.5 py-0.5 text-[10px] rounded-full font-black ${
                                                active ? 'bg-amber-300 text-slate-950' : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            {tab.badge}
                                        </span>
                                    ) : null}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* TAB 1: FINANCE, KYC, WITHDRAWALS & SUPPORT */}
                {activeTab === 'finance' && (
                    <div className="space-y-6">
                        {/* Pending KYC */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h2 className="text-sm font-extrabold text-slate-900">
                                    পেন্ডিং KYC ভেরিফিকেশন ({pendingKyc.length}) — প্রাইভেট সিকিউর স্টোরেজ
                                </h2>
                                <button
                                    type="button"
                                    onClick={() =>
                                        router.post(
                                            '/admin/quick-toggle',
                                            { key: 'require_kyc_for_portfolio', value: !requireKycForPortfolio },
                                            { preserveScroll: true }
                                        )
                                    }
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-all ${
                                        requireKycForPortfolio
                                            ? 'bg-emerald-50 text-brand-700 border-emerald-200 hover:bg-emerald-100'
                                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                    }`}
                                >
                                    পোর্টফোলিও KYC লক: {requireKycForPortfolio ? 'চালু (শুধু ভেরিফাইড)' : 'বন্ধ (সবার জন্য খোলা)'}
                                </button>
                            </div>
                            {pendingKyc.length === 0 ? (
                                <p className="text-xs text-slate-400">কোনো পেন্ডিং KYC নেই।</p>
                            ) : (
                                <div className="space-y-2">
                                    {pendingKyc.map((k: any) => (
                                        <div key={k.id} className="p-3 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div>
                                                <p className="font-bold text-slate-900">{k.user?.name} ({k.user?.email})</p>
                                                <p className="text-[11px] text-slate-500">{k.document_type?.toUpperCase()} · {k.document_number}</p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <a href={`/admin/photocard-hub/kyc/${k.id}/document/selfie`} target="_blank" rel="noreferrer" className="text-brand-600 font-bold underline">সেলফি</a>
                                                <a href={`/admin/photocard-hub/kyc/${k.id}/document/front`} target="_blank" rel="noreferrer" className="text-brand-600 font-bold underline">সামনে</a>
                                                {k.back_image_url && (
                                                    <a href={`/admin/photocard-hub/kyc/${k.id}/document/back`} target="_blank" rel="noreferrer" className="text-brand-600 font-bold underline">পেছনে</a>
                                                )}
                                                <button type="button" onClick={() => router.post(`/admin/photocard-hub/kyc/${k.id}`, { status: 'approved' }, { preserveScroll: true })} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">অনুমোদন</button>
                                                <button type="button" onClick={() => router.post(`/admin/photocard-hub/kyc/${k.id}`, { status: 'rejected' }, { preserveScroll: true })} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold">বাতিল</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Quick Jumps to Single-Source Withdrawals & Support (No Duplication) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <a
                                href="/admin/finance?tab=payouts"
                                className="p-4 rounded-2xl bg-white border border-emerald-100 hover:border-brand-300 shadow-2xs flex items-center justify-between"
                            >
                                <span className="font-extrabold text-slate-900">টাকা উত্তোলন ({pendingWithdrawals.length} পেন্ডিং)</span>
                                <span className="text-brand-700 font-extrabold">ফিন্যান্স →</span>
                            </a>
                            <a
                                href="/admin/support"
                                className="p-4 rounded-2xl bg-white border border-emerald-100 hover:border-brand-300 shadow-2xs flex items-center justify-between"
                            >
                                <span className="font-extrabold text-slate-900">সাপোর্ট টিকিট ও মেসেজ</span>
                                <span className="text-brand-700 font-extrabold">সাপোর্ট →</span>
                            </a>
                        </div>

                        {/* Super Admin Manual Wallet Adjustment */}
                        {isSuperAdmin && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    walletAdjustForm.post('/admin/photocard-hub/wallet-adjust', {
                                        preserveScroll: true,
                                        onSuccess: () => walletAdjustForm.reset('amount', 'note'),
                                        onError: (errs) => {
                                            const first = Object.values(errs || {})[0];
                                            toast.error(first ? String(first) : 'ওয়ালেট আপডেট করা যায়নি।');
                                        },
                                    });
                                }}
                                className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3"
                            >
                                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                    <Wallet className="w-4 h-4 text-brand-600" />
                                    <span>ইউজার ওয়ালেট ব্যালেন্স অ্যাডজাস্ট (Super Admin Only)</span>
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                                    <input
                                        type="email"
                                        required
                                        placeholder="ইউজারের ইমেইল..."
                                        value={walletAdjustForm.data.user_email}
                                        onChange={(e) => walletAdjustForm.setData('user_email', e.target.value)}
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                    <select
                                        value={walletAdjustForm.data.action}
                                        onChange={(e) => walletAdjustForm.setData('action', e.target.value)}
                                        className="rounded-xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="credit">টাকা যোগ (Credit +)</option>
                                        <option value="debit">টাকা কর্তন (Debit -)</option>
                                    </select>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        placeholder="পরিমাণ (৳)"
                                        value={walletAdjustForm.data.amount}
                                        onChange={(e) => walletAdjustForm.setData('amount', Number(e.target.value))}
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                    <input
                                        type="text"
                                        required
                                        placeholder="কারণ / নোট..."
                                        value={walletAdjustForm.data.note}
                                        onChange={(e) => walletAdjustForm.setData('note', e.target.value)}
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                </div>
                                <button type="submit" disabled={walletAdjustForm.processing} className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs">
                                    ওয়ালেট আপডেট করুন
                                </button>
                            </form>
                        )}

                        {/* Recent Transactions */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                            <h2 className="text-sm font-extrabold text-slate-900">সাম্প্রতিক পেমেন্ট লেনদেন ({transactions.length})</h2>
                            {transactions.length === 0 ? (
                                <p className="text-xs text-slate-400">কোনো লেনদেন নেই।</p>
                            ) : (
                                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                                    {transactions.map((t: any) => (
                                        <div key={t.id} className="text-xs flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl">
                                            <span><strong>{t.transaction_id}</strong> · {t.gateway?.toUpperCase()} · {t.user?.email}</span>
                                            <span className={`font-bold px-2 py-0.5 rounded-md ${t.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                                ৳{Math.round(Number(t.amount))} ({t.status})
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: NEWS TEMPLATES & PORTAL AUTOMATION */}
                {activeTab === 'templates' && (
                    <div className="space-y-6">
                        {/* News Card Pro & Automation 1-Click Master Switches */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                        <Sparkles className="w-4 h-4 text-brand-600" /> নিউজ কার্ড প্রো ফিচার ও অটোমেশন কন্ট্রোল
                                    </h2>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        নিউজ কার্ড মেকারের প্রো রেশিও, রাতের টপ-১০ মোড ও ব্যাকড্রপ ইফেক্ট ১ ক্লিকে নিয়ন্ত্রণ করুন
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <a
                                        href="/admin/social-automation"
                                        className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-extrabold"
                                    >
                                        সোশ্যাল অটোমেশন ও ক্রন →
                                    </a>
                                    <a
                                        href="/admin/site-checker"
                                        className="px-3 py-1.5 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-extrabold"
                                    >
                                        নিউজ সাইট চেকার →
                                    </a>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                {[
                                    { key: 'news_card_pro_ratios_enabled', label: 'প্রো রেশিও (16:9 ও 9:16)', desc: 'YouTube ও Reels সাইজ' },
                                    { key: 'news_card_top10_enabled', label: 'রাতের টপ-১০ মোড', desc: 'এক কার্ডে ১০ শিরোনাম' },
                                    { key: 'news_card_photo_effects_enabled', label: 'ব্লার ও B&W ব্যাকড্রপ', desc: 'সিনেমাটিক ছবি ইফেক্ট' },
                                    { key: 'wp_plugin_download_enabled', label: 'WordPress প্লাগইন (.zip)', desc: '১-ক্লিক অটো-পোস্ট প্লাগইন' },
                                    { key: 'video_mp4_export_enabled', label: 'HD MP4 রিলস এক্সপোর্ট', desc: 'iPhone ও Shorts সাপোর্ট' },
                                ].map((item) => {
                                    const isOn = pageProps?.platform_settings?.[item.key] !== false;
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onClick={() =>
                                                router.post('/admin/quick-toggle', { key: item.key, value: !isOn }, { preserveScroll: true })
                                            }
                                            className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${
                                                isOn ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-extrabold text-slate-900 truncate">{item.label}</div>
                                                <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                                            </div>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                                    isOn ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {isOn ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                templateForm.post('/admin/photocard-hub/templates', {
                                    preserveScroll: true,
                                    onSuccess: () => templateForm.reset(),
                                    onError: (errs) => {
                                        const first = Object.values(errs || {})[0];
                                        toast.error(first ? String(first) : 'টেমপ্লেট সেভ করা যায়নি।');
                                    },
                                });
                            }}
                            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                        >
                            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                <Newspaper className="w-4 h-4 text-rose-600" /> নতুন নিউজ কার্ড টেমপ্লেট যুক্ত করুন
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                                <input type="text" required placeholder="Template Name (EN)" value={templateForm.data.name} onChange={(e) => templateForm.setData('name', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                                <input type="text" placeholder="বাংলা নাম" value={templateForm.data.name_bn} onChange={(e) => templateForm.setData('name_bn', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                                <select value={templateForm.data.category} onChange={(e) => templateForm.setData('category', e.target.value)} className="rounded-xl border-slate-200 text-xs">
                                    <option value="general">General</option>
                                    <option value="breaking">Breaking</option>
                                    <option value="quote">Quote</option>
                                    <option value="sports">Sports</option>
                                    <option value="politics">Politics</option>
                                    <option value="islamic">Islamic</option>
                                </select>
                                <input type="text" required placeholder="style_key (e.g. classic_paper)" value={templateForm.data.style_key} onChange={(e) => templateForm.setData('style_key', e.target.value)} className="rounded-xl border-slate-200 text-xs font-mono" />
                            </div>
                            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                                <label className="flex items-center gap-1.5">
                                    <input type="checkbox" checked={templateForm.data.is_premium} onChange={(e) => templateForm.setData('is_premium', e.target.checked)} className="rounded text-purple-600" />
                                    <span>PRO টেমপ্লেট</span>
                                </label>
                                <label className="flex items-center gap-1.5">
                                    <input type="checkbox" checked={templateForm.data.is_no_photo} onChange={(e) => templateForm.setData('is_no_photo', e.target.checked)} className="rounded text-brand-600" />
                                    <span>ছবি ছাড়া (Text-Only)</span>
                                </label>
                                <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold">টেমপ্লেট যোগ করুন</button>
                            </div>
                        </form>

                        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                            <h2 className="text-sm font-extrabold text-slate-900">সকল নিউজ কার্ড টেমপ্লেট ({newsTemplates.length})</h2>
                            <div className="divide-y divide-slate-100">
                                {newsTemplates.map((tpl: any) => (
                                    <div key={tpl.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div>
                                            <span className="font-bold text-slate-900">{tpl.name_bn || tpl.name}</span>
                                            <span className="ml-2 text-[11px] text-slate-400 font-mono">{tpl.category} · {tpl.style_key}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button type="button" onClick={() => router.post(`/admin/photocard-hub/templates/${tpl.id}/toggle`, {}, { preserveScroll: true })} className={`px-2.5 py-1 rounded-lg font-bold border inline-flex items-center gap-1 ${tpl.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                                {tpl.is_active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                                <span>{tpl.is_active ? 'চালু' : 'বন্ধ'}</span>
                                            </button>
                                            <button type="button" onClick={() => router.post(`/admin/photocard-hub/templates/${tpl.id}/premium`, {}, { preserveScroll: true })} className={`px-2.5 py-1 rounded-lg font-bold border inline-flex items-center gap-1 ${tpl.is_premium ? 'bg-purple-600 text-white border-purple-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                                                <Crown className="w-3 h-3" />
                                                <span>{tpl.is_premium ? 'PRO' : 'Free'}</span>
                                            </button>
                                            <button type="button" onClick={() => confirm('টেমপ্লেটটি মুছে ফেলবেন?') && router.delete(`/admin/photocard-hub/templates/${tpl.id}`, { preserveScroll: true })} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Daily Card Auto Post Pro Master Control & Monitor */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                        <CalendarClock className="w-4 h-4 text-brand-600" />
                                        ডেইলি কার্ড অটো পোস্ট প্রো কন্ট্রোল ও মনিটর ({autopostBrands.length})
                                    </h2>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        cPanel Cron কমান্ড: <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">* * * * * php artisan schedule:run</code>
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.post(
                                                '/admin/quick-toggle',
                                                { key: 'daily_autopost_enabled', value: !autopostConfig?.daily_autopost_enabled },
                                                { preserveScroll: true }
                                            )
                                        }
                                        className={`px-3 py-1.5 rounded-full text-xs font-extrabold border ${
                                            autopostConfig?.daily_autopost_enabled !== false
                                                ? 'bg-emerald-50 text-brand-700 border-emerald-200'
                                                : 'bg-rose-50 text-rose-700 border-rose-200'
                                        }`}
                                    >
                                        অটো-পোস্ট ফিচার: {autopostConfig?.daily_autopost_enabled !== false ? 'চালু' : 'বন্ধ'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.post(
                                                '/admin/quick-toggle',
                                                { key: 'daily_autopost_require_pro', value: !autopostConfig?.daily_autopost_require_pro },
                                                { preserveScroll: true }
                                            )
                                        }
                                        className={`px-3 py-1.5 rounded-full text-xs font-extrabold border ${
                                            autopostConfig?.daily_autopost_require_pro !== false
                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                : 'bg-sky-50 text-sky-700 border-sky-200'
                                        }`}
                                    >
                                        এক্সেস: {autopostConfig?.daily_autopost_require_pro !== false ? 'শুধু PRO সাবস্ক্রাইবার' : 'সবার জন্য ফ্রি'}
                                    </button>
                                </div>
                            </div>

                            {autopostBrands.length === 0 ? (
                                <p className="text-xs text-slate-400">কোনো ইউজার এখনো ডেইলি অটো-পোস্ট শিডিউল সেট করেননি।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {autopostBrands.map((b: any) => (
                                        <div key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div>
                                                <div className="font-bold text-slate-900">
                                                    {b.org_name}{' '}
                                                    <span className="font-normal text-slate-500">({b.user?.email})</span>
                                                </div>
                                                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                                                    <span>সময়: {b.daily_autopost_time} · জেলা: {b.daily_autopost_district}</span>
                                                    {b.has_telegram && <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-bold">Telegram</span>}
                                                    {b.has_facebook && <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">Facebook</span>}
                                                    {b.has_webhook && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-brand-700 font-bold">Webhook</span>}
                                                    {b.last_run_at && <span>· শেষ রান: {b.last_run_at} ({b.last_status})</span>}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={runningAutopostId === b.id}
                                                    onClick={() => {
                                                        setRunningAutopostId(b.id);
                                                        router.post(
                                                            `/admin/photocard-hub/autopost/${b.id}/run`,
                                                            {},
                                                            { preserveScroll: true, onFinish: () => setRunningAutopostId(null) }
                                                        );
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 font-bold disabled:opacity-50"
                                                >
                                                    <Send className="w-3 h-3" />
                                                    <span>{runningAutopostId === b.id ? 'চলছে...' : 'এখনই রান'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/photocard-hub/autopost/${b.id}/toggle`, {}, { preserveScroll: true })}
                                                    className={`px-2.5 py-1 rounded-lg font-bold border ${
                                                        b.daily_autopost_enabled
                                                            ? 'bg-emerald-50 text-brand-700 border-emerald-200'
                                                            : 'bg-slate-100 text-slate-500 border-slate-200'
                                                    }`}
                                                >
                                                    {b.daily_autopost_enabled ? 'সক্রিয়' : 'বন্ধ'}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* News Pilot Portals Monitor */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-2">
                            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                <Rss className="w-4 h-4 text-orange-500" /> কানেক্টেড নিউজ পাইলট পোর্টাল ({portals.length})
                            </h2>
                            {portals.length === 0 ? (
                                <p className="text-xs text-slate-400">কোনো পোর্টাল যুক্ত নেই।</p>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {portals.map((p: any) => (
                                        <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div>
                                                <span className="font-bold text-slate-900">{p.name}</span>
                                                <span className="ml-2 text-[11px] text-slate-500">{p.user?.email} · {p.feed_type?.toUpperCase()} · {p.site_url}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button type="button" onClick={() => router.post(`/admin/photocard-hub/portals/${p.id}/toggle`, {}, { preserveScroll: true })} className={`px-2.5 py-1 rounded-lg font-bold border ${p.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                                    {p.is_active ? 'সক্রিয়' : 'বন্ধ'}
                                                </button>
                                                <button type="button" onClick={() => confirm('পোর্টাল অটোমেশন মুছবেন?') && router.delete(`/admin/photocard-hub/portals/${p.id}`, { preserveScroll: true })} className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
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

                {/* TAB 2: BKASH & PAYMENT GATEWAYS */}
                {activeTab === 'gateway' && (
                    <div className="space-y-6">
                        {/* bKash Tokenized Checkout Control Card */}
                        <div className="bg-white rounded-[24px] border-2 border-pink-200 p-5 space-y-4 shadow-card">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                                        <span className="px-2 py-0.5 rounded-lg bg-[#E2136E] text-white text-xs font-black">bKash</span>
                                        <span>Tokenized Checkout গেটওয়ে কন্ট্রোল</span>
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Endpoint: <code className="font-mono text-[11px] text-slate-700">{bkashStatus?.endpoint || 'https://tokenized.pay.bka.sh/v1.2.0-beta'}</code>
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                                            bkashStatus?.active
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : 'bg-rose-50 text-rose-700 border-rose-200'
                                        }`}
                                    >
                                        {bkashStatus?.active ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                                        <span>{bkashStatus?.active ? `অ্যাক্টিভ (${bkashStatus?.mode_label})` : 'ইনঅ্যাক্টিভ'}</span>
                                    </span>

                                    {isSuperAdmin && (
                                        <button
                                            type="button"
                                            disabled={testingBkash || !bkashStatus?.configured}
                                            onClick={() => {
                                                setTestingBkash(true);
                                                router.post('/admin/photocard-hub/bkash-test', {}, {
                                                    preserveScroll: true,
                                                    onFinish: () => setTestingBkash(false),
                                                });
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E2136E] hover:bg-[#c51060] text-white text-xs font-bold disabled:opacity-50"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 ${testingBkash ? 'animate-spin' : ''}`} />
                                            <span>{testingBkash ? 'টেস্ট চলছে...' : 'bKash কানেকশন টেস্ট করুন'}</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Credential Check Badges & Live Test Status */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
                                {[
                                    { label: 'Username', ok: bkashStatus?.has_username },
                                    { label: 'Password', ok: bkashStatus?.has_password },
                                    { label: 'App Key', ok: bkashStatus?.has_app_key },
                                    { label: 'App Secret', ok: bkashStatus?.has_app_secret },
                                ].map((item) => (
                                    <div
                                        key={item.label}
                                        className={`px-3 py-2 rounded-xl border flex items-center justify-between ${
                                            item.ok
                                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                                                : 'bg-amber-50/70 border-amber-200 text-amber-800'
                                        }`}
                                    >
                                        <span>{item.label}</span>
                                        <span>{item.ok ? '✓ সেট করা' : '✗ নেই'}</span>
                                    </div>
                                ))}
                            </div>

                            {bkashStatus?.last_test_status && bkashStatus.last_test_status !== 'untested' && (
                                <div
                                    className={`p-3 rounded-xl text-xs border flex flex-wrap items-center justify-between gap-2 ${
                                        bkashStatus.last_test_status === 'connected'
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                            : 'bg-rose-50 border-rose-200 text-rose-900'
                                    }`}
                                >
                                    <span>
                                        <strong>সর্বশেষ API টেস্ট:</strong> {bkashStatus.last_test_message}
                                    </span>
                                    {bkashStatus.last_test_at && (
                                        <span className="text-[11px] opacity-75 font-mono">{bkashStatus.last_test_at}</span>
                                    )}
                                </div>
                            )}

                            {isSuperAdmin ? (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        bkashForm.post('/admin/photocard-hub/bkash-settings', {
                                            preserveScroll: true,
                                            onSuccess: () => {
                                                bkashForm.setData('bkash_password', '');
                                                bkashForm.setData('bkash_app_secret', '');
                                            },
                                            onError: (errs) => {
                                                const first = Object.values(errs || {})[0];
                                                toast.error(first ? String(first) : 'bKash সেটিংস সেভ করা যায়নি।');
                                            },
                                        });
                                    }}
                                    className="space-y-4 pt-2 border-t border-pink-100"
                                >
                                    <div className="flex flex-wrap items-center gap-5 text-xs font-bold">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={bkashForm.data.bkash_enabled}
                                                onChange={(e) => bkashForm.setData('bkash_enabled', e.target.checked)}
                                                className="rounded text-[#E2136E]"
                                            />
                                            <span>bKash পেমেন্ট চালু রাখুন (Active)</span>
                                        </label>

                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={bkashForm.data.bkash_sandbox_mode}
                                                onChange={(e) => bkashForm.setData('bkash_sandbox_mode', e.target.checked)}
                                                className="rounded text-amber-600"
                                            />
                                            <span>bKash Sandbox Mode (লাইভ পেমেন্টের জন্য আনচেক রাখুন)</span>
                                        </label>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-600 mb-1">bKash Username</label>
                                            <input
                                                type="text"
                                                placeholder="যেমন: 01980037591"
                                                value={bkashForm.data.bkash_username}
                                                onChange={(e) => bkashForm.setData('bkash_username', e.target.value)}
                                                className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                bKash Password {bkashStatus?.has_password ? '(সেভ করা আছে — বদলাতে নতুন দিন)' : ''}
                                            </label>
                                            <input
                                                type="password"
                                                placeholder={bkashStatus?.has_password ? '••••••••••••' : 'bKash API Password'}
                                                value={bkashForm.data.bkash_password}
                                                onChange={(e) => bkashForm.setData('bkash_password', e.target.value)}
                                                className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-600 mb-1">bKash App Key</label>
                                            <input
                                                type="text"
                                                placeholder="bKash App Key"
                                                value={bkashForm.data.bkash_app_key}
                                                onChange={(e) => bkashForm.setData('bkash_app_key', e.target.value)}
                                                className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                bKash App Secret {bkashStatus?.has_app_secret ? '(সেভ করা আছে — বদলাতে নতুন দিন)' : ''}
                                            </label>
                                            <input
                                                type="password"
                                                placeholder={bkashStatus?.has_app_secret ? '••••••••••••••••' : 'bKash App Secret'}
                                                value={bkashForm.data.bkash_app_secret}
                                                onChange={(e) => bkashForm.setData('bkash_app_secret', e.target.value)}
                                                className="w-full rounded-xl border-slate-200 text-xs font-mono"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3">
                                        <button
                                            type="submit"
                                            disabled={bkashForm.processing}
                                            onClick={() => bkashForm.setData('test_after_save', false)}
                                            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
                                        >
                                            bKash সেটিংস সেভ করুন
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={bkashForm.processing}
                                            onClick={() => bkashForm.setData('test_after_save', true)}
                                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                                        >
                                            সেভ ও লাইভ টেস্ট করুন
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <p className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
                                    bKash মার্চেন্ট API ক্রেডেনশিয়াল শুধু Super Admin পরিবর্তন ও টেস্ট করতে পারবেন।
                                </p>
                            )}
                        </div>

                        {/* Other Payment Gateways ON/OFF Visibility Manager */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                            <div>
                                <h2 className="text-sm font-extrabold text-slate-900">পেমেন্ট গেটওয়ে চালু / বন্ধ কন্ট্রোল (সাইটে দৃশ্যমানতা)</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    যেই গেটওয়েগুলো চালু (ON) থাকবে, সেগুলো দিয়ে ইউজার পেমেন্ট করতে পারবেন (বর্তমানে bKash রানিং)। বন্ধ গেটওয়েগুলো চেকআউটে &quot;বন্ধ (API নেই)&quot; হিসেবে দেখাবে।
                                </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                {[
                                    { key: 'bkash_enabled', label: 'bKash', desc: 'বিকাশ মার্চেন্ট', active: Boolean(gatewayConfig.bkash_enabled ?? bkashStatus?.enabled) },
                                    { key: 'manual_payment_enabled', label: 'Send Money', desc: 'bKash/Nagad TrxID', active: gatewayConfig.manual_payment_enabled !== false },
                                    { key: 'nagad_enabled', label: 'Nagad', desc: 'নগদ মার্চেন্ট', active: Boolean(gatewayConfig.nagad_enabled) },
                                    { key: 'rocket_enabled', label: 'Rocket', desc: 'রকেট ব্যাংকিং', active: Boolean(gatewayConfig.rocket_enabled) },
                                    { key: 'sslcommerz_enabled', label: 'SSLCommerz', desc: 'কার্ড / ব্যাংক', active: Boolean(gatewayConfig.sslcommerz_enabled) },
                                    { key: 'wallet_payment_enabled', label: 'Wallet', desc: 'ওয়ালেট ব্যালেন্স', active: gatewayConfig.wallet_payment_enabled !== false },
                                ].map((gw) => (
                                    <div
                                        key={gw.key}
                                        className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 ${
                                            gw.active ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50 border-slate-200'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <div className="text-xs font-black text-slate-900">{gw.label}</div>
                                                <div className="text-[11px] text-slate-500">{gw.desc}</div>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                                    gw.active ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                                                }`}
                                            >
                                                {gw.active ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(
                                                    '/admin/quick-toggle',
                                                    { key: gw.key, value: !gw.active },
                                                    { preserveScroll: true }
                                                )
                                            }
                                            className={`w-full py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                                                gw.active
                                                    ? 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
                                                    : 'bg-slate-900 text-white hover:bg-slate-800'
                                            }`}
                                        >
                                            {gw.active ? 'বন্ধ করুন' : 'চালু করুন'}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                settingsForm.post('/admin/photocard-hub/gateway-settings', {
                                    preserveScroll: true,
                                    onError: (errs) => {
                                        const first = Object.values(errs || {})[0];
                                        toast.error(first ? String(first) : 'গেটওয়ে সেটিংস সেভ করা যায়নি।');
                                    },
                                });
                            }}
                            className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4"
                        >
                            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                <CreditCard className="w-4 h-4 text-emerald-600" /> Weather API, SSLCommerz, রেফারেল ও ট্রায়াল কন্ট্রোল
                            </h2>
                            {isSuperAdmin ? (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">OpenWeatherMap API Key</label>
                                        <input type="text" placeholder="OpenWeatherMap API Key" value={settingsForm.data.openweather_api_key} onChange={(e) => settingsForm.setData('openweather_api_key', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">SSLCommerz Store ID</label>
                                        <input type="text" placeholder="SSLCommerz Store ID" value={settingsForm.data.sslcommerz_store_id} onChange={(e) => settingsForm.setData('sslcommerz_store_id', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">SSLCommerz Store Password</label>
                                        <input type="password" placeholder="নতুন পাসওয়ার্ড (অপরিবর্তিত রাখতে ফাঁকা রাখুন)" value={settingsForm.data.sslcommerz_store_password} onChange={(e) => settingsForm.setData('sslcommerz_store_password', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-mono" />
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-amber-700 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
                                    API Key এবং SSLCommerz সিক্রেট শুধু Super Admin পরিবর্তন করতে পারবেন।
                                </p>
                            )}

                            <div className="p-4 rounded-2xl bg-pink-50/40 border border-pink-200/70 space-y-3 text-xs">
                                <div className="font-black text-slate-900">ম্যানুয়াল Send Money (bKash / Nagad / Rocket) নম্বর সেটআপ</div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-1">bKash নম্বর</label>
                                        <input type="text" placeholder="017XXXXXXXX" value={settingsForm.data.manual_payment_bkash_number} onChange={(e) => settingsForm.setData('manual_payment_bkash_number', e.target.value)} className="w-full rounded-xl border-slate-200 bg-white font-mono text-xs" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-1">Nagad নম্বর</label>
                                        <input type="text" placeholder="017XXXXXXXX" value={settingsForm.data.manual_payment_nagad_number} onChange={(e) => settingsForm.setData('manual_payment_nagad_number', e.target.value)} className="w-full rounded-xl border-slate-200 bg-white font-mono text-xs" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-1">Rocket নম্বর</label>
                                        <input type="text" placeholder="017XXXXXXXX" value={settingsForm.data.manual_payment_rocket_number} onChange={(e) => settingsForm.setData('manual_payment_rocket_number', e.target.value)} className="w-full rounded-xl border-slate-200 bg-white font-mono text-xs" />
                                    </div>
                                </div>
                                <input type="text" placeholder="ইউজারদের জন্য নির্দেশনা..." value={settingsForm.data.manual_payment_instructions} onChange={(e) => settingsForm.setData('manual_payment_instructions', e.target.value)} className="w-full rounded-xl border-slate-200 bg-white text-xs" />
                            </div>

                            <div className="p-3 rounded-xl bg-brand-50/50 border border-emerald-100 flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-700">রেফারেল কমিশন ও ফ্রি ট্রায়াল দিন:</span>
                                <a href="/admin/growth" className="font-extrabold text-brand-700 hover:underline">গ্রোথ ও কুপন →</a>
                            </div>

                            <label className="flex items-center gap-2 text-xs font-semibold">
                                <input type="checkbox" checked={settingsForm.data.payment_sandbox_mode} onChange={(e) => settingsForm.setData('payment_sandbox_mode', e.target.checked)} className="rounded text-brand-600" />
                                <span>Payment Sandbox Mode চালু রাখুন (প্রোডাকশনে লাইভ পেমেন্টের জন্য এটি বন্ধ রাখুন)</span>
                            </label>
                            <button type="submit" className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs">সেটিংস সেভ করুন</button>
                        </form>
                    </div>
                )}

                {/* TAB 3: SUBSCRIPTION PLANS & VOICE/REEL PACK PRICING */}
                {activeTab === 'plans' && (
                    <div className="space-y-6">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-sm font-black text-slate-900">সাবস্ক্রিপশন প্ল্যান ও প্রাইসিং কন্ট্রোল ({plans.length})</h2>
                                <a href="/pricing" target="_blank" rel="noreferrer" className="text-xs font-extrabold text-brand-700 hover:underline">
                                    লাইভ প্রাইসিং পেজ দেখুন →
                                </a>
                            </div>

                            {/* Create New Plan Form */}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    newPlanForm.post('/admin/photocard-hub/plans', {
                                        preserveScroll: true,
                                        onSuccess: () => newPlanForm.reset('name', 'name_bn'),
                                        onError: (errs) => {
                                            const first = Object.values(errs || {})[0];
                                            toast.error(first ? String(first) : 'নতুন প্ল্যান তৈরি করা যায়নি।');
                                        },
                                    });
                                }}
                                className="p-4 rounded-2xl bg-brand-50/40 border border-emerald-200 space-y-3 text-xs"
                            >
                                <div className="font-black text-brand-900 flex items-center gap-1.5">
                                    <Plus className="w-4 h-4 text-brand-600" /> নতুন সাবস্ক্রিপশন প্ল্যান তৈরি করুন
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                                    <input
                                        type="text"
                                        required
                                        placeholder="ইংরেজি নাম (Pro Monthly)"
                                        value={newPlanForm.data.name}
                                        onChange={(e) => newPlanForm.setData('name', e.target.value)}
                                        className="rounded-xl border-emerald-200 text-xs bg-white"
                                    />
                                    <input
                                        type="text"
                                        required
                                        placeholder="বাংলা নাম (প্রো মাসিক)"
                                        value={newPlanForm.data.name_bn}
                                        onChange={(e) => newPlanForm.setData('name_bn', e.target.value)}
                                        className="rounded-xl border-emerald-200 text-xs bg-white"
                                    />
                                    <select
                                        value={newPlanForm.data.billing_cycle}
                                        onChange={(e) => newPlanForm.setData('billing_cycle', e.target.value)}
                                        className="rounded-xl border-emerald-200 text-xs font-bold bg-white"
                                    >
                                        <option value="weekly">সাপ্তাহিক</option>
                                        <option value="biweekly">পাক্ষিক</option>
                                        <option value="monthly">মাসিক</option>
                                        <option value="quarterly">৩ মাস</option>
                                        <option value="yearly">বার্ষিক</option>
                                        <option value="lifetime">লাইফটাইম</option>
                                    </select>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        placeholder="মূল্য (৳)"
                                        value={newPlanForm.data.price}
                                        onChange={(e) => newPlanForm.setData('price', Number(e.target.value))}
                                        className="rounded-xl border-emerald-200 text-xs bg-white"
                                    />
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        placeholder="মেয়াদ (দিন)"
                                        value={newPlanForm.data.duration_days}
                                        onChange={(e) => newPlanForm.setData('duration_days', Number(e.target.value))}
                                        className="rounded-xl border-emerald-200 text-xs bg-white"
                                    />
                                    <button
                                        type="submit"
                                        disabled={newPlanForm.processing}
                                        className="px-4 py-2 rounded-full emerald-gradient text-white font-extrabold"
                                    >
                                        + প্ল্যান যোগ
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <input
                                        type="number"
                                        min={0}
                                        placeholder="রিল লিমিট"
                                        value={newPlanForm.data.reel_limit}
                                        onChange={(e) => newPlanForm.setData('reel_limit', Number(e.target.value))}
                                        className="rounded-xl border-emerald-200 text-xs bg-white"
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        placeholder="AI ভয়েস লিমিট"
                                        value={newPlanForm.data.ai_voice_limit}
                                        onChange={(e) => newPlanForm.setData('ai_voice_limit', Number(e.target.value))}
                                        className="rounded-xl border-emerald-200 text-xs bg-white"
                                    />
                                    <label className="flex items-center gap-2 font-bold text-slate-700 px-2">
                                        <input
                                            type="checkbox"
                                            checked={newPlanForm.data.is_popular}
                                            onChange={(e) => newPlanForm.setData('is_popular', e.target.checked)}
                                            className="rounded text-amber-500"
                                        />
                                        <span>জনপ্রিয় (Popular) ব্যাজ</span>
                                    </label>
                                </div>
                                <textarea
                                    rows={2}
                                    placeholder="ফিচার লিস্ট (প্রতি লাইনে একটি)"
                                    value={newPlanForm.data.features_text}
                                    onChange={(e) => newPlanForm.setData('features_text', e.target.value)}
                                    className="w-full rounded-xl border-emerald-200 text-xs bg-white"
                                />
                            </form>

                            <div className="space-y-3">
                                {plans.map((plan: any) => (
                                    <PlanRowEditor key={plan.id} plan={plan} />
                                ))}
                            </div>
                        </div>

                        {/* Add-on Voice & Reel Pack Pricing Control */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                packPricingForm.post('/admin/photocard-hub/pack-pricing', { preserveScroll: true });
                            }}
                            className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4 text-xs"
                        >
                            <h2 className="text-sm font-black text-slate-900">AI কণ্ঠ ও রিল ভিডিও প্যাকের মূল্য কন্ট্রোল (/news-card/buy-pack)</h2>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                {[
                                    { k: 'voice_10', label: '১০টি AI কণ্ঠ (৳)' },
                                    { k: 'voice_20', label: '২০টি AI কণ্ঠ (৳)' },
                                    { k: 'voice_50', label: '৫০টি AI কণ্ঠ (৳)' },
                                    { k: 'voice_unit_default', label: 'কাস্টম কণ্ঠ/পিস (৳)' },
                                    { k: 'voice_unit_500', label: '৫০০+ কণ্ঠ/পিস (৳)' },
                                    { k: 'reel_10', label: '১০টি রিল (৳)' },
                                    { k: 'reel_30', label: '৩০টি রিল (৳)' },
                                    { k: 'reel_100', label: '১০০টি রিল (৳)' },
                                    { k: 'reel_unit_default', label: 'কাস্টম রিল/পিস (৳)' },
                                    { k: 'voice_unit_200', label: '২০০+ কণ্ঠ/পিস (৳)' },
                                ].map((f) => (
                                    <div key={f.k}>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">{f.label}</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            min={0.5}
                                            value={(packPricingForm.data as any)[f.k]}
                                            onChange={(e) => packPricingForm.setData(f.k as any, Number(e.target.value))}
                                            className="w-full rounded-xl border-emerald-200 text-xs font-bold"
                                        />
                                    </div>
                                ))}
                            </div>
                            <button
                                type="submit"
                                disabled={packPricingForm.processing}
                                className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs disabled:opacity-50"
                            >
                                {packPricingForm.processing ? 'সেভ হচ্ছে...' : 'প্যাক প্রাইসিং সংরক্ষণ করুন'}
                            </button>
                        </form>
                    </div>
                )}

                {/* TAB 4: DESIGN RESOURCES & CAMPAIGN FLAGS */}
                {activeTab === 'resources' && (
                    <div className="space-y-6">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                        <Package className="w-4 h-4 text-brand-600" /> ডিজাইন রিসোর্স মডারেশন ও মূল্য নিয়ন্ত্রণ ({resources.length})
                                    </h2>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        ক্রিয়েটরদের আপলোড করা PSD/AI/PNG/ZIP ফাইল প্রিভিউ ও ডাউনলোড করে যাচাই করুন এবং কাস্টম দাম (৳) সেট করুন।
                                    </p>
                                </div>
                                <div className="inline-flex flex-wrap gap-1 bg-brand-50 p-1 rounded-full border border-emerald-100">
                                    {([
                                        { id: 'all', label: `সব (${resources.length})` },
                                        { id: 'pending', label: `পেন্ডিং (${pendingResourcesCount})` },
                                        { id: 'published', label: 'লাইভ' },
                                        { id: 'rejected', label: 'বাতিল' },
                                    ] as const).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setResourceFilter(tab.id)}
                                            className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-all ${
                                                resourceFilter === tab.id
                                                    ? 'emerald-gradient text-white shadow-xs'
                                                    : 'text-slate-600 hover:text-brand-700'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {filteredResources.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-8">এই ফিল্টারে কোনো ডিজাইন রিসোর্স নেই।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {filteredResources.map((res: any) => {
                                        const draftPrice = resourcePrices[res.id] ?? String(Math.round(Number(res.price || 0)));
                                        return (
                                            <div key={res.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewResource(res)}
                                                        className="w-12 h-12 rounded-xl overflow-hidden bg-emerald-50/50 border border-emerald-100 shrink-0 hover:ring-2 hover:ring-brand-500 transition-all"
                                                        title="বড় করে প্রিভিউ দেখুন"
                                                    >
                                                        {res.preview_url ? (
                                                            <img src={res.preview_url} alt={res.title_bn || res.title} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-brand-600">
                                                                <Package className="w-5 h-5" />
                                                            </div>
                                                        )}
                                                    </button>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-bold text-slate-900 truncate max-w-xs">{res.title_bn || res.title}</span>
                                                            {res.file_format && (
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-black uppercase">
                                                                    {res.file_format}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                                            {res.category} · ক্রিয়েটর: <strong>{res.creator?.name || 'Admin'}</strong> · {res.downloads_count || 0} ডাউনলোড
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewResource(res)}
                                                        className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-slate-200 font-bold inline-flex items-center gap-1"
                                                        title="ডিজাইন প্রিভিউ দেখুন"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" /> প্রিভিউ
                                                    </button>
                                                    {res.file_url && (
                                                        <a
                                                            href={res.file_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            download
                                                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200 font-bold inline-flex items-center gap-1 transition-colors"
                                                            title="আপলোড করা মূল ফাইল ডাউনলোড করে চেক করুন"
                                                        >
                                                            <Download className="w-3.5 h-3.5" /> ফাইল
                                                        </a>
                                                    )}
                                                    <select
                                                        value={res.status || 'published'}
                                                        onChange={(e) => router.post(`/admin/photocard-hub/resources/${res.id}/update`, { status: e.target.value }, { preserveScroll: true })}
                                                        className="rounded-lg border-slate-200 text-[11px] font-bold py-1"
                                                    >
                                                        <option value="pending">Pending (পেন্ডিং)</option>
                                                        <option value="published">Published (লাইভ)</option>
                                                        <option value="draft">Draft</option>
                                                        <option value="rejected">Rejected (বাতিল)</option>
                                                    </select>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const nextPremium = !res.is_premium;
                                                            const nextPrice = nextPremium ? Math.max(1, Number(draftPrice) || Number(res.price) || 50) : 0;
                                                            setResourcePrices((prev) => ({ ...prev, [res.id]: String(nextPrice) }));
                                                            router.post(`/admin/photocard-hub/resources/${res.id}/update`, { is_premium: nextPremium, price: nextPrice }, { preserveScroll: true });
                                                        }}
                                                        className={`px-2.5 py-1 rounded-lg font-bold border ${res.is_premium ? 'bg-purple-600 text-white border-purple-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
                                                    >
                                                        {res.is_premium ? 'PRO' : 'Free'}
                                                    </button>
                                                    <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-0.5">
                                                        <span className="text-[11px] font-extrabold text-slate-500">৳</span>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={50000}
                                                            value={draftPrice}
                                                            onChange={(e) => setResourcePrices((prev) => ({ ...prev, [res.id]: e.target.value }))}
                                                            className="w-16 border-0 bg-transparent p-0.5 text-[11px] font-black text-slate-900 focus:ring-0"
                                                            title="কাস্টম দাম (৳)"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const numeric = Math.max(0, Number(draftPrice) || 0);
                                                                router.post(
                                                                    `/admin/photocard-hub/resources/${res.id}/update`,
                                                                    { is_premium: numeric > 0, price: numeric },
                                                                    { preserveScroll: true }
                                                                );
                                                            }}
                                                            className="px-2 py-0.5 rounded bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-extrabold inline-flex items-center gap-0.5"
                                                            title="দাম সংরক্ষণ করুন"
                                                        >
                                                            <Save className="w-3 h-3" /> সেভ
                                                        </button>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => confirm('রিসোর্সটি মুছে ফেলবেন?') && router.delete(`/admin/photocard-hub/resources/${res.id}`, { preserveScroll: true })}
                                                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                                        title="মুছে ফেলুন"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Resource Preview & Quick Approve Modal */}
                        {previewResource && (
                            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setPreviewResource(null)}>
                                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-2xl max-w-lg w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-emerald-50">
                                        <h3 className="text-sm font-black text-slate-900 truncate pr-3">
                                            {previewResource.title_bn || previewResource.title}
                                        </h3>
                                        <button type="button" onClick={() => setPreviewResource(null)} className="p-1 rounded-full hover:bg-slate-100 text-slate-500">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="p-5 space-y-4">
                                        {previewResource.preview_url && (
                                            <div className="rounded-2xl overflow-hidden bg-emerald-50/40 border border-emerald-100 max-h-72 flex items-center justify-center">
                                                <img src={previewResource.preview_url} alt={previewResource.title} className="max-h-72 object-contain" />
                                            </div>
                                        )}
                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                                                <span className="text-[10px] text-slate-400 block">ক্রিয়েটর</span>
                                                <strong className="text-slate-800">{previewResource.creator?.name || 'Admin'}</strong>
                                            </div>
                                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                                                <span className="text-[10px] text-slate-400 block">ফরম্যাট ও মূল্য</span>
                                                <strong className="text-slate-800">
                                                    {(previewResource.file_format || 'FILE').toUpperCase()} · {previewResource.is_premium ? `PRO ৳${Math.round(Number(previewResource.price || 0))}` : 'Free'}
                                                </strong>
                                            </div>
                                        </div>
                                        {previewResource.description && (
                                            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl">
                                                {previewResource.description}
                                            </p>
                                        )}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-50">
                                            {previewResource.file_url ? (
                                                <a
                                                    href={previewResource.file_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    download
                                                    className="px-4 py-2 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-brand-600 hover:text-white transition-colors"
                                                >
                                                    <Download className="w-3.5 h-3.5" /> মূল ফাইল ডাউনলোড করে চেক করুন
                                                </a>
                                            ) : <span />}
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        router.post(`/admin/photocard-hub/resources/${previewResource.id}/update`, { status: 'rejected' }, { preserveScroll: true });
                                                        setPreviewResource(null);
                                                    }}
                                                    className="px-4 py-2 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold hover:bg-rose-100"
                                                >
                                                    বাতিল করুন
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        router.post(`/admin/photocard-hub/resources/${previewResource.id}/update`, { status: 'published' }, { preserveScroll: true });
                                                        setPreviewResource(null);
                                                    }}
                                                    className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs"
                                                >
                                                    অনুমোদন (Live)
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                    <Star className="w-4 h-4 text-amber-500" /> ক্যাম্পেইন ফ্রেম মূল্য ও Editor&apos;s Choice নিয়ন্ত্রণ ({filteredCampaigns.length})
                                </h2>
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        placeholder="ক্যাম্পেইন খুঁজুন..."
                                        value={campaignSearch}
                                        onChange={(e) => setCampaignSearch(e.target.value)}
                                        className="pl-8 pr-3 py-1.5 rounded-xl border-slate-200 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="divide-y divide-emerald-50 max-h-[28rem] overflow-y-auto">
                                {filteredCampaigns.map((c: any) => {
                                    const draftPrice = campaignPrices[c.id] ?? String(Math.round(Number(c.price || 0)));
                                    return (
                                        <div key={c.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                {c.frame_url && (
                                                    <img src={c.frame_url} alt="" className="w-10 h-10 rounded-lg object-contain bg-emerald-50/40 border border-emerald-100 p-0.5 shrink-0" />
                                                )}
                                                <div className="min-w-0">
                                                    <a href={`/campaigns/${c.slug}`} target="_blank" rel="noopener noreferrer" className="font-bold text-slate-800 hover:text-brand-700 truncate block max-w-xs">
                                                        {c.title_bn || c.title}
                                                    </a>
                                                    <span className="text-[10px] text-slate-400">
                                                        {c.creator?.name || 'Admin'} · {c.status || 'published'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <button type="button" onClick={() => router.post(`/admin/photocard-hub/campaigns/${c.id}/flags`, { is_editors_choice: !c.is_editors_choice }, { preserveScroll: true })} className={`px-2.5 py-1 rounded-lg font-bold border ${c.is_editors_choice ? 'bg-amber-500 text-white border-amber-500' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                                                    Editor&apos;s Choice
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const nextPremium = !c.is_premium;
                                                        const nextPrice = nextPremium ? Math.max(1, Number(draftPrice) || Number(c.price) || 30) : 0;
                                                        setCampaignPrices((prev) => ({ ...prev, [c.id]: String(nextPrice) }));
                                                        router.post(`/admin/photocard-hub/campaigns/${c.id}/flags`, { is_premium: nextPremium, price: nextPrice }, { preserveScroll: true });
                                                    }}
                                                    className={`px-2.5 py-1 rounded-lg font-bold border ${c.is_premium ? 'bg-purple-600 text-white border-purple-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
                                                >
                                                    {c.is_premium ? 'PRO' : 'Free'}
                                                </button>
                                                <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-0.5">
                                                    <span className="text-[11px] font-extrabold text-slate-500">৳</span>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={50000}
                                                        value={draftPrice}
                                                        onChange={(e) => setCampaignPrices((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                                        className="w-16 border-0 bg-transparent p-0.5 text-[11px] font-black text-slate-900 focus:ring-0"
                                                        title="কাস্টম দাম (৳)"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const numeric = Math.max(0, Number(draftPrice) || 0);
                                                            router.post(
                                                                `/admin/photocard-hub/campaigns/${c.id}/flags`,
                                                                { is_premium: numeric > 0, price: numeric },
                                                                { preserveScroll: true }
                                                            );
                                                        }}
                                                        className="px-2 py-0.5 rounded bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-extrabold inline-flex items-center gap-0.5"
                                                        title="দাম সংরক্ষণ করুন"
                                                    >
                                                        <Save className="w-3 h-3" /> সেভ
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 5: POLLS, TUTORIALS & EXAM ROUTINES */}
                {activeTab === 'community' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Polls */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        pollForm.post('/admin/photocard-hub/polls', { preserveScroll: true, onSuccess: () => pollForm.reset() });
                                    }}
                                    className="space-y-3"
                                >
                                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                        <BarChart3 className="w-4 h-4 text-brand-600" /> নতুন পোল যুক্ত করুন
                                    </h2>
                                    <input type="text" required placeholder="পোলের প্রশ্ন (বাংলায়)..." value={pollForm.data.question_bn} onChange={(e) => pollForm.setData('question_bn', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                    <textarea rows={3} required placeholder="প্রতি লাইনে ১টি করে অপশন দিন" value={pollForm.data.options_raw} onChange={(e) => pollForm.setData('options_raw', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                    <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">পোল প্রকাশ করুন</button>
                                </form>

                                <div className="pt-3 border-t border-slate-100 space-y-2">
                                    {polls.map((poll: any) => (
                                        <div key={poll.id} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between gap-2 text-xs">
                                            <span className="font-semibold text-slate-800 truncate">{poll.question_bn || poll.question} ({poll.total_votes || 0} ভোট)</span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button type="button" onClick={() => router.post(`/admin/photocard-hub/polls/${poll.id}/toggle`, {}, { preserveScroll: true })} className={`px-2 py-1 rounded-lg font-bold text-[11px] ${poll.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                                    {poll.is_active ? 'চালু' : 'বন্ধ'}
                                                </button>
                                                <button type="button" onClick={() => confirm('পোল মুছবেন?') && router.delete(`/admin/photocard-hub/polls/${poll.id}`, { preserveScroll: true })} className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Tutorials & Guides Full Control Center */}
                            <div className="bg-white rounded-2xl border border-emerald-200/80 p-5 space-y-5 shadow-2xs">
                                {/* Master Visibility & Homepage Display Controls */}
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        tutorialSettingsForm.post('/admin/photocard-hub/tutorials/settings', { preserveScroll: true });
                                    }}
                                    className="p-4 rounded-2xl bg-brand-50/70 border border-emerald-200/70 space-y-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                            <PlayCircle className="w-4 h-4 text-brand-600" /> ভিডিও টিউটোরিয়াল ও গাইড কন্ট্রোল
                                        </h2>
                                        <a href="/tutorials" target="_blank" rel="noreferrer" className="text-[11px] font-extrabold text-brand-700 hover:underline">
                                            পাবলিক পেজ দেখুন →
                                        </a>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-bold">
                                        <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-emerald-100 cursor-pointer">
                                            <span className="text-slate-700">টিউটোরিয়াল মডিউল চালু</span>
                                            <input
                                                type="checkbox"
                                                checked={tutorialSettingsForm.data.tutorials_enabled}
                                                onChange={(e) => tutorialSettingsForm.setData('tutorials_enabled', e.target.checked)}
                                                className="rounded text-brand-600 focus:ring-brand-600"
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-emerald-100 cursor-pointer">
                                            <span className="text-slate-700">হোমপেজে ব্যান্ড দেখান</span>
                                            <input
                                                type="checkbox"
                                                checked={tutorialSettingsForm.data.tutorials_show_on_home}
                                                onChange={(e) => tutorialSettingsForm.setData('tutorials_show_on_home', e.target.checked)}
                                                className="rounded text-brand-600 focus:ring-brand-600"
                                            />
                                        </label>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                                        <input
                                            type="text"
                                            required
                                            placeholder="হোমপেজ সেকশন শিরোনাম"
                                            value={tutorialSettingsForm.data.tutorials_home_title}
                                            onChange={(e) => tutorialSettingsForm.setData('tutorials_home_title', e.target.value)}
                                            className="sm:col-span-2 rounded-xl border-emerald-200 text-xs font-bold"
                                        />
                                        <select
                                            value={tutorialSettingsForm.data.tutorials_home_limit}
                                            onChange={(e) => tutorialSettingsForm.setData('tutorials_home_limit', Number(e.target.value))}
                                            className="rounded-xl border-emerald-200 text-xs font-bold"
                                        >
                                            <option value={3}>হোমপেজে ৩টি</option>
                                            <option value={6}>হোমপেজে ৬টি</option>
                                            <option value={9}>হোমপেজে ৯টি</option>
                                        </select>
                                    </div>

                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={tutorialSettingsForm.processing}
                                            className="px-4 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold flex items-center gap-1.5"
                                        >
                                            <Save className="w-3.5 h-3.5" />
                                            <span>{tutorialSettingsForm.processing ? 'সেভ হচ্ছে...' : 'কন্ট্রোল সেভ করুন'}</span>
                                        </button>
                                    </div>
                                </form>

                                {/* Add New Video Form */}
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        videoForm.post('/admin/photocard-hub/tutorials', {
                                            preserveScroll: true,
                                            onSuccess: () => videoForm.reset('title_bn', 'video_url', 'duration'),
                                            onError: (errs) => {
                                                const first = Object.values(errs || {})[0];
                                                toast.error(first ? String(first) : 'টিউটোরিয়াল ভিডিও সেভ করা যায়নি।');
                                            },
                                        });
                                    }}
                                    className="space-y-3"
                                >
                                    <h3 className="text-xs font-black text-slate-900">নতুন টিউটোরিয়াল ভিডিও যুক্ত করুন</h3>
                                    <input
                                        type="text"
                                        required
                                        placeholder="ভিডিওর শিরোনাম (যেমন: ১০ সেকেন্ডে ফটো ফ্রেম বানানোর নিয়ম)"
                                        value={videoForm.data.title_bn}
                                        onChange={(e) => videoForm.setData('title_bn', e.target.value)}
                                        className="w-full rounded-xl border-slate-200 text-xs font-semibold"
                                    />
                                    <input
                                        type="url"
                                        required
                                        placeholder="যেকোনো YouTube লিংক (watch?v= / youtu.be/ / shorts/ / embed/)..."
                                        value={videoForm.data.video_url}
                                        onChange={(e) => videoForm.setData('video_url', e.target.value)}
                                        className="w-full rounded-xl border-slate-200 text-xs"
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <select
                                            value={videoForm.data.category}
                                            onChange={(e) => videoForm.setData('category', e.target.value)}
                                            className="rounded-xl border-slate-200 text-xs font-bold"
                                        >
                                            {tutorialCategories.map((c) => (
                                                <option key={c.id} value={c.id}>{c.label}</option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            placeholder="সময়কাল (যেমন: 02:30)"
                                            value={videoForm.data.duration}
                                            onChange={(e) => videoForm.setData('duration', e.target.value)}
                                            className="rounded-xl border-slate-200 text-xs"
                                        />
                                    </div>
                                    <button type="submit" disabled={videoForm.processing} className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                        {videoForm.processing ? 'যুক্ত হচ্ছে...' : '+ ভিডিও যুক্ত করুন'}
                                    </button>
                                </form>

                                {/* Tutorial Videos List with Reorder, Edit, Toggle, Delete */}
                                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                                    <div className="text-[11px] font-extrabold text-slate-500">মোট ভিডিও: {tutorials.length}টি</div>
                                    {tutorials.length === 0 ? (
                                        <p className="text-xs text-slate-400 text-center py-4">কোনো টিউটোরিয়াল ভিডিও নেই।</p>
                                    ) : (
                                        tutorials.map((v: any, idx: number) => (
                                            <div key={v.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2.5 text-xs">
                                                {editingTutorialId === v.id ? (
                                                    <form
                                                        onSubmit={(e) => {
                                                            e.preventDefault();
                                                            editVideoForm.put(`/admin/photocard-hub/tutorials/${v.id}`, {
                                                                preserveScroll: true,
                                                                onSuccess: () => setEditingTutorialId(null),
                                                            });
                                                        }}
                                                        className="space-y-2"
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-extrabold text-brand-700">ভিডিও এডিট করুন</span>
                                                            <button type="button" onClick={() => setEditingTutorialId(null)} className="p-1 rounded-lg hover:bg-slate-200">
                                                                <X className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                        <input type="text" required value={editVideoForm.data.title_bn} onChange={(e) => editVideoForm.setData('title_bn', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                                                        <input type="url" required value={editVideoForm.data.video_url} onChange={(e) => editVideoForm.setData('video_url', e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <select value={editVideoForm.data.category} onChange={(e) => editVideoForm.setData('category', e.target.value)} className="rounded-xl border-slate-200 text-xs font-bold">
                                                                {tutorialCategories.map((c) => (
                                                                    <option key={c.id} value={c.id}>{c.label}</option>
                                                                ))}
                                                            </select>
                                                            <input type="text" placeholder="02:30" value={editVideoForm.data.duration} onChange={(e) => editVideoForm.setData('duration', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                                                        </div>
                                                        <div className="flex justify-end gap-2">
                                                            <button type="button" onClick={() => setEditingTutorialId(null)} className="px-3 py-1 rounded-full bg-slate-200 text-slate-700 font-bold">বাতিল</button>
                                                            <button type="submit" disabled={editVideoForm.processing} className="px-4 py-1 rounded-full emerald-gradient text-white font-extrabold">সেভ</button>
                                                        </div>
                                                    </form>
                                                ) : (
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                            {v.thumbnail_url ? (
                                                                <img src={v.thumbnail_url} alt="" className="w-14 h-9 rounded-lg object-cover border border-slate-200 shrink-0" />
                                                            ) : (
                                                                <div className="w-14 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                                                                    <PlayCircle className="w-4 h-4" />
                                                                </div>
                                                            )}
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-slate-900 truncate">{v.title_bn || v.title}</p>
                                                                <p className="text-[10px] text-slate-500">
                                                                    {tutorialCategories.find((c) => c.id === v.category)?.label || v.category}
                                                                    {v.duration ? ` · ${v.duration}` : ''}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                disabled={idx === 0}
                                                                onClick={() => router.post(`/admin/photocard-hub/tutorials/${v.id}/move`, { direction: 'up' }, { preserveScroll: true })}
                                                                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-brand-700 disabled:opacity-30"
                                                                title="উপরে নিন"
                                                            >
                                                                <ArrowUp className="w-3 h-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={idx === tutorials.length - 1}
                                                                onClick={() => router.post(`/admin/photocard-hub/tutorials/${v.id}/move`, { direction: 'down' }, { preserveScroll: true })}
                                                                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-brand-700 disabled:opacity-30"
                                                                title="নিচে নিন"
                                                            >
                                                                <ArrowDown className="w-3 h-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => startEditTutorial(v)}
                                                                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-brand-700"
                                                                title="এডিট করুন"
                                                            >
                                                                <Edit2 className="w-3 h-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => router.post(`/admin/photocard-hub/tutorials/${v.id}/toggle`, {}, { preserveScroll: true })}
                                                                className={`px-2 py-1 rounded-lg font-bold text-[10px] ${v.is_active ? 'bg-emerald-100 text-brand-700' : 'bg-slate-200 text-slate-600'}`}
                                                            >
                                                                {v.is_active ? 'চালু' : 'বন্ধ'}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => confirm('টিউটোরিয়াল মুছবেন?') && router.delete(`/admin/photocard-hub/tutorials/${v.id}`, { preserveScroll: true })}
                                                                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                                                title="মুছুন"
                                                            >
                                                                <Trash2 className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Exam Routines */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    routineForm.post('/admin/photocard-hub/routines', { preserveScroll: true, onSuccess: () => routineForm.reset('title_bn', 'exam_date', 'pdf_url') });
                                }}
                                className="space-y-3"
                            >
                                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                                    <BookOpen className="w-4 h-4 text-indigo-600" /> বোর্ড পরীক্ষার রুটিন ম্যানেজার ({routines.length})
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
                                    <input type="text" required placeholder="রুটিনের শিরোনাম (যেমন: SSC ২০২৭ রুটিন)" value={routineForm.data.title_bn} onChange={(e) => routineForm.setData('title_bn', e.target.value)} className="sm:col-span-2 rounded-xl border-slate-200 text-xs" />
                                    <input type="text" required placeholder="বোর্ডের নাম" value={routineForm.data.board_name} onChange={(e) => routineForm.setData('board_name', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                                    <input type="number" required value={routineForm.data.exam_year} onChange={(e) => routineForm.setData('exam_year', Number(e.target.value))} className="rounded-xl border-slate-200 text-xs" />
                                    <input type="url" placeholder="PDF URL (ঐচ্ছিক)" value={routineForm.data.pdf_url} onChange={(e) => routineForm.setData('pdf_url', e.target.value)} className="rounded-xl border-slate-200 text-xs" />
                                </div>
                                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">রুটিন যুক্ত করুন</button>
                            </form>

                            <div className="pt-3 border-t border-slate-100 space-y-2">
                                {routines.map((r: any) => (
                                    <div key={r.id} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between gap-2 text-xs">
                                        <span><strong>{r.title_bn || r.title}</strong> · {r.board_name} ({r.exam_year})</span>
                                        <div className="flex items-center gap-1.5">
                                            <button type="button" onClick={() => router.post(`/admin/photocard-hub/routines/${r.id}/toggle`, {}, { preserveScroll: true })} className={`px-2 py-1 rounded-lg font-bold text-[11px] ${r.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                                {r.is_active ? 'চালু' : 'বন্ধ'}
                                            </button>
                                            <button type="button" onClick={() => confirm('রুটিন মুছবেন?') && router.delete(`/admin/photocard-hub/routines/${r.id}`, { preserveScroll: true })} className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
