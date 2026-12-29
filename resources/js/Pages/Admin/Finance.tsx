import React, { useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Wallet,
    TrendingUp,
    ArrowDownLeft,
    ArrowUpRight,
    Award,
    BookOpen,
    Sliders,
    Download,
    CheckCircle2,
    XCircle,
    Search,
    ShieldCheck,
    CreditCard,
    Users,
    Clock,
    Info,
    Save,
    ExternalLink,
    Layers,
    Sparkles,
} from 'lucide-react';

interface FinanceSummary {
    grossGatewayInflow: number;
    todayInflow: number;
    monthInflow: number;
    walletSpentTotal: number;
    subscriptionRevenue: number;
    designGrossSales: number;
    designPlatformCommission: number;
    designCreatorEarnings: number;
    walletDepositsTotal: number;
    referralExpenseTotal: number;
    withdrawalFeeRevenue: number;
    platformNetRevenue: number;
    totalUserWalletLiability: number;
    totalPaidOutWithdrawals: number;
    pendingWithdrawalsAmount: number;
    pendingWithdrawalsCount: number;
    ownerSafeNetBalance: number;
}

interface GatewayRow {
    gateway: string;
    count: number;
    amount: number;
}

interface CreatorRow {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    role: string;
    kyc_status: string;
    campaigns_count: number;
    level: number;
    level_name: string;
    creator_percent: number;
    platform_percent: number;
    sales_count: number;
    gross_sales: number;
    platform_commission: number;
    creator_net_earned: number;
    wallet_balance: number;
    total_withdrawn: number;
}

interface WithdrawalItem {
    id: number;
    user_id: number;
    amount: number | string;
    gateway: string;
    account_number?: string | null;
    status: string;
    reference_id?: string | null;
    note?: string | null;
    created_at: string;
    user?: {
        id: number;
        name: string;
        email: string;
        phone?: string | null;
        wallet_balance?: number;
        kyc_status?: string;
    } | null;
}

interface LedgerRow {
    id: number;
    reference_id?: string | null;
    category: string;
    direction: string;
    payment_gateway?: string | null;
    gross_amount: number | string;
    platform_commission_percent: number | string;
    platform_amount: number | string;
    creator_amount: number | string;
    creator_level?: string | null;
    item_title?: string | null;
    status: string;
    note?: string | null;
    created_at: string;
    payer?: { id: number; name: string; email: string } | null;
    beneficiary?: { id: number; name: string; email: string } | null;
    admin?: { id: number; name: string } | null;
}

interface PaymentTxRow {
    id: number;
    transaction_id: string;
    gateway: string;
    payable_type: string;
    amount: number | string;
    paid_at?: string | null;
    created_at: string;
    user?: { id: number; name: string; email: string } | null;
}

interface CommissionTier {
    level: number;
    name: string;
    name_bn: string;
    min_sales: number;
    creator_percent: number;
    platform_percent: number;
}

interface FinanceConfig {
    creator_commission_tiers: CommissionTier[];
    referral_commission_percent: number;
    min_withdrawal_amount: number;
    withdrawal_fee_percent: number;
}

interface Props {
    summary: FinanceSummary;
    gatewayBreakdown: GatewayRow[];
    creators: CreatorRow[];
    pendingWithdrawals: WithdrawalItem[];
    completedWithdrawals: WithdrawalItem[];
    ledgers: LedgerRow[];
    recentPayments: PaymentTxRow[];
    financeConfig: FinanceConfig;
    filters: {
        category: string;
        gateway: string;
        search: string;
    };
}

type FinanceTab = 'overview' | 'creators' | 'payouts' | 'ledger' | 'levels';

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
    subscription: { label: 'সাবস্ক্রিপশন', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    voice_pack: { label: 'ভয়েস প্যাক', color: 'bg-teal-50 text-teal-700 border-teal-200' },
    reel_pack: { label: 'রিল প্যাক', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
    design_sale: { label: 'ডিজাইন বিক্রি', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    resource_sale: { label: 'রিসোর্স বিক্রি', color: 'bg-violet-50 text-violet-700 border-violet-200' },
    wallet_deposit: { label: 'ওয়ালেট ডিপোজিট', color: 'bg-sky-50 text-sky-700 border-sky-200' },
    referral_bonus: { label: 'রেফারেল বোনাস', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    withdrawal_payout: { label: 'উত্তোলন পরিশোধ', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    admin_adjustment: { label: 'অ্যাডমিন অ্যাডজাস্ট', color: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const LEVEL_STYLES: Record<number, string> = {
    1: 'bg-slate-100 text-slate-700 border-slate-200',
    2: 'bg-sky-50 text-sky-700 border-sky-200',
    3: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    4: 'bg-amber-50 text-amber-800 border-amber-300',
};

function fmtBdt(value: number | string | null | undefined): string {
    const num = Number(value ?? 0);
    if (Number.isNaN(num)) return '৳0';
    return `৳${num.toLocaleString('en-US', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(dt?: string | null): string {
    if (!dt) return '—';
    try {
        return new Date(dt).toLocaleString('bn-BD', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return dt;
    }
}

export default function AdminFinance({
    summary,
    gatewayBreakdown = [],
    creators = [],
    pendingWithdrawals = [],
    completedWithdrawals = [],
    pendingManualPayments = [],
    ledgers = [],
    recentPayments = [],
    financeConfig,
    filters,
}: Props & { pendingManualPayments?: any[] }) {
    const initialTab: FinanceTab = useMemo(() => {
        if (typeof window !== 'undefined') {
            const p = new URLSearchParams(window.location.search);
            const t = p.get('tab') as FinanceTab | null;
            if (t && ['overview', 'creators', 'payouts', 'ledger', 'levels'].includes(t)) {
                return t;
            }
            if (p.get('category') || p.get('gateway') || p.get('search')) {
                return 'ledger';
            }
        }
        return 'overview';
    }, []);

    const [activeTab, setActiveTab] = useState<FinanceTab>(initialTab);
    const [creatorSearch, setCreatorSearch] = useState('');

    // Ledger filter state
    const [catFilter, setCatFilter] = useState(filters?.category || 'all');
    const [gwFilter, setGwFilter] = useState(filters?.gateway || 'all');
    const [ledgerSearch, setLedgerSearch] = useState(filters?.search || '');

    // Payout review state per pending row
    const [payoutRefs, setPayoutRefs] = useState<Record<number, string>>({});
    const [payoutNotes, setPayoutNotes] = useState<Record<number, string>>({});
    const [processingPayoutId, setProcessingPayoutId] = useState<number | null>(null);

    // Commission Tiers & Rules form state
    const [tiers, setTiers] = useState<CommissionTier[]>(
        financeConfig?.creator_commission_tiers?.length
            ? financeConfig.creator_commission_tiers
            : [
                  { level: 1, name: 'Starter', name_bn: 'লেভেল ১ (স্টার্টার)', min_sales: 0, creator_percent: 70, platform_percent: 30 },
                  { level: 2, name: 'Rising', name_bn: 'লেভেল ২ (রাইজিং)', min_sales: 10, creator_percent: 75, platform_percent: 25 },
                  { level: 3, name: 'Pro', name_bn: 'লেভেল ৩ (প্রো)', min_sales: 50, creator_percent: 80, platform_percent: 20 },
                  { level: 4, name: 'Master', name_bn: 'লেভেল ৪ (মাস্টার)', min_sales: 150, creator_percent: 85, platform_percent: 15 },
              ]
    );
    const [referralPct, setReferralPct] = useState<number>(financeConfig?.referral_commission_percent ?? 20);
    const [minWithdraw, setMinWithdraw] = useState<number>(financeConfig?.min_withdrawal_amount ?? 500);
    const [withdrawFeePct, setWithdrawFeePct] = useState<number>(financeConfig?.withdrawal_fee_percent ?? 0);
    const [savingSettings, setSavingSettings] = useState(false);

    const filteredCreators = useMemo(() => {
        const q = creatorSearch.trim().toLowerCase();
        if (!q) return creators;
        return creators.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                c.email.toLowerCase().includes(q) ||
                (c.phone || '').toLowerCase().includes(q) ||
                c.level_name.toLowerCase().includes(q)
        );
    }, [creators, creatorSearch]);

    const applyLedgerFilters = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        router.get(
            '/admin/finance',
            {
                tab: 'ledger',
                category: catFilter,
                gateway: gwFilter,
                search: ledgerSearch,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleReviewWithdrawal = (id: number, status: 'completed' | 'rejected') => {
        const ref = (payoutRefs[id] || '').trim();
        const note = (payoutNotes[id] || '').trim();
        const confirmMsg =
            status === 'completed'
                ? 'আপনি কি নিশ্চিতভাবে এই উত্তোলনটি পরিশোধ (Approve) করতে চান? এটি স্থায়ী অডিট লেজারে সংরক্ষিত হবে।'
                : 'আপনি কি উত্তোলন আবেদনটি বাতিল করে টাকা ইউজারের ওয়ালেটে ফেরত দিতে চান?';

        if (!confirm(confirmMsg)) return;

        setProcessingPayoutId(id);
        router.post(
            `/admin/finance/withdrawals/${id}`,
            { status, payout_ref: ref, note },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'উত্তোলন আবেদন আপডেট করা যায়নি।');
                },
                onFinish: () => setProcessingPayoutId(null),
            }
        );
    };

    const updateTierField = (idx: number, field: keyof CommissionTier, value: string | number) => {
        setTiers((prev) =>
            prev.map((item, i) => {
                if (i !== idx) return item;
                if (field === 'creator_percent') {
                    const num = Math.max(10, Math.min(100, Number(value) || 0));
                    return {
                        ...item,
                        creator_percent: num,
                        platform_percent: Number((100 - num).toFixed(2)),
                    };
                }
                if (field === 'min_sales' || field === 'level') {
                    return { ...item, [field]: Math.max(0, Number(value) || 0) };
                }
                return { ...item, [field]: String(value) };
            })
        );
    };

    const [processingManualId, setProcessingManualId] = useState<number | null>(null);

    const handleReviewManualPayment = (mp: any, action: 'approve' | 'reject') => {
        const msg =
            action === 'approve'
                ? `আপনি কি নিশ্চিতভাবে ${mp.user_name}-এর ৳${Math.round(Number(mp.amount))} (TrxID: ${mp.trx_id}) পেমেন্ট অনুমোদন করবেন?`
                : `আপনি কি ${mp.user_name}-এর (TrxID: ${mp.trx_id}) পেমেন্ট আবেদনটি বাতিল করতে চান?`;
        if (!confirm(msg)) {
            return;
        }
        setProcessingManualId(mp.id);
        router.post(
            `/admin/finance/manual-payments/${mp.id}`,
            { action },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'ম্যানুয়াল পেমেন্ট প্রসেস করা যায়নি।');
                },
                onFinish: () => setProcessingManualId(null),
            }
        );
    };

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingSettings(true);
        router.post(
            '/admin/finance/settings',
            {
                referral_commission_percent: referralPct,
                min_withdrawal_amount: minWithdraw,
                withdrawal_fee_percent: withdrawFeePct,
                creator_commission_tiers: tiers as any,
            },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'ফিন্যান্স সেটিংস সেভ করা যায়নি।');
                },
                onFinish: () => setSavingSettings(false),
            }
        );
    };

    const tabs: { id: FinanceTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
        { id: 'overview', label: 'হিসাবের সারসংক্ষেপ', icon: Wallet },
        { id: 'creators', label: 'ক্রিয়েটর ইনকাম ও লেভেল', icon: Award },
        { id: 'payouts', label: 'উত্তোলন / পেআউট', icon: ArrowUpRight, badge: summary?.pendingWithdrawalsCount || 0 },
        { id: 'ledger', label: 'অডিট লেজার খাতা', icon: BookOpen },
        { id: 'levels', label: 'লেভেল ও কমিশন কন্ট্রোল', icon: Sliders },
    ];

    return (
        <AdminLayout
            title="ফিন্যান্স, আয়-ব্যয় ও ক্রিয়েটর লেভেল হিসাব"
            subtitle="সাবস্ক্রিপশন আয়, ডিজাইন কমিশন, ইউজার ওয়ালেট দায়, পেআউট ও অডিট লেজার নিয়ন্ত্রণ"
            actions={
                <a
                    href="/admin/finance/export-csv"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold transition-colors"
                >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">CSV রিপোর্ট</span>
                </a>
            }
        >
            <Head title="ফিন্যান্স ও হিসাব-নিকাশ | ATRBD Super Admin" />

            <div className="space-y-5">
                {pendingManualPayments.length > 0 && (
                    <div className="bg-amber-50/80 rounded-[24px] border border-amber-200 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-black text-amber-950">
                                পেন্ডিং ম্যানুয়াল Send Money (TrxID) পেমেন্ট ({pendingManualPayments.length}টি)
                            </h3>
                            <span className="text-[11px] font-bold text-amber-800">অনুমোদন করলেই সার্ভিস ও ইনভয়েস অটো চালু হবে</span>
                        </div>
                        <div className="space-y-2">
                            {pendingManualPayments.map((mp: any) => (
                                <div key={mp.id} className="p-3.5 rounded-2xl bg-white border border-amber-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div className="space-y-0.5">
                                        <div className="font-black text-slate-900">
                                            {mp.user_name} <span className="font-normal text-slate-500">({mp.user_email})</span> — <span className="text-brand-700">৳{Math.round(Number(mp.amount))}</span>
                                        </div>
                                        <div className="text-[11px] text-slate-600">
                                            {mp.item_name} · <strong className="uppercase">{mp.mfs_provider}</strong> · সেন্ডার: <span className="font-mono font-bold">{mp.sender_phone}</span> · TrxID: <span className="font-mono font-black text-slate-900">{mp.trx_id}</span> · {mp.submitted_at}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            disabled={processingManualId === mp.id}
                                            onClick={() => handleReviewManualPayment(mp, 'approve')}
                                            className="px-3.5 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold disabled:opacity-50"
                                        >
                                            {processingManualId === mp.id ? 'প্রসেস হচ্ছে...' : '✓ অনুমোদন'}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={processingManualId === mp.id}
                                            onClick={() => handleReviewManualPayment(mp, 'reject')}
                                            className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-[11px] font-extrabold disabled:opacity-50"
                                        >
                                            বাতিল
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Top 5 Balance-Sheet KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between mb-3">
                            <span className="w-10 h-10 rounded-2xl bg-emerald-50 text-brand-700 flex items-center justify-center">
                                <ArrowDownLeft className="w-5 h-5" />
                            </span>
                            <span className="text-[11px] font-extrabold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full">
                                আজ {fmtBdt(summary?.todayInflow)}
                            </span>
                        </div>
                        <div className="text-2xl font-black text-slate-900">{fmtBdt(summary?.grossGatewayInflow)}</div>
                        <div className="text-xs font-bold text-slate-600 mt-1">মোট গেটওয়ে আয় (bKash/অনলাইন)</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">গত ৩০ দিন: {fmtBdt(summary?.monthInflow)}</div>
                    </div>

                    <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between mb-3">
                            <span className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
                                <TrendingUp className="w-5 h-5" />
                            </span>
                            <span className="text-[11px] font-extrabold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">
                                নিট লাভ
                            </span>
                        </div>
                        <div className="text-2xl font-black text-teal-700">{fmtBdt(summary?.platformNetRevenue)}</div>
                        <div className="text-xs font-bold text-slate-600 mt-1">প্ল্যাটফর্ম নিট রেভিনিউ</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">সাবস্ক্রিপশন + কমিশন − রেফারেল</div>
                    </div>

                    <div className="bg-white rounded-[24px] p-5 border border-amber-200/80 shadow-card">
                        <div className="flex items-center justify-between mb-3">
                            <span className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
                                <Users className="w-5 h-5" />
                            </span>
                            <span className="text-[11px] font-extrabold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                                সংরক্ষিত দায়
                            </span>
                        </div>
                        <div className="text-2xl font-black text-amber-700">{fmtBdt(summary?.totalUserWalletLiability)}</div>
                        <div className="text-xs font-bold text-slate-600 mt-1">ইউজার ওয়ালেট পাওনা (দায়)</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">ক্রিয়েটর আয় + ডিপোজিট + রেফারেল</div>
                    </div>

                    <div className="bg-white rounded-[24px] p-5 border border-rose-200/80 shadow-card">
                        <div className="flex items-center justify-between mb-3">
                            <span className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                <ArrowUpRight className="w-5 h-5" />
                            </span>
                            {summary?.pendingWithdrawalsCount > 0 ? (
                                <span className="text-[11px] font-extrabold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full">
                                    পেন্ডিং {summary.pendingWithdrawalsCount}টি
                                </span>
                            ) : (
                                <span className="text-[11px] font-extrabold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                                    ক্লিয়ার
                                </span>
                            )}
                        </div>
                        <div className="text-2xl font-black text-slate-900">{fmtBdt(summary?.totalPaidOutWithdrawals)}</div>
                        <div className="text-xs font-bold text-slate-600 mt-1">ইউজারদের পরিশোধিত উত্তোলন</div>
                        <div className="text-[11px] text-rose-600 font-semibold mt-0.5">
                            পেন্ডিং দাবি: {fmtBdt(summary?.pendingWithdrawalsAmount)}
                        </div>
                    </div>

                    <div className="emerald-gradient rounded-[24px] p-5 text-white shadow-card">
                        <div className="flex items-center justify-between mb-3">
                            <span className="w-10 h-10 rounded-2xl bg-white/15 text-white flex items-center justify-center">
                                <ShieldCheck className="w-5 h-5" />
                            </span>
                            <span className="text-[11px] font-extrabold bg-white/20 text-white px-2.5 py-1 rounded-full">
                                নিরাপদ ব্যালেন্স
                            </span>
                        </div>
                        <div className="text-2xl font-black">{fmtBdt(summary?.ownerSafeNetBalance)}</div>
                        <div className="text-xs font-bold text-emerald-100 mt-1">মালিকের নিরাপদ উত্তোলনযোগ্য</div>
                        <div className="text-[11px] text-emerald-100/90 mt-0.5">গেটওয়ে আয় − পেআউট − ইউজার দায়</div>
                    </div>
                </div>

                {/* Unified Emerald Pill Tab Bar */}
                <div className="bg-white rounded-[22px] p-2 border border-emerald-100 shadow-card flex items-center gap-1.5 overflow-x-auto">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                    active
                                        ? 'emerald-gradient text-white shadow-sm shadow-brand-600/20'
                                        : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{tab.label}</span>
                                {tab.badge && tab.badge > 0 ? (
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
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

                {/* TAB 1: BALANCE SHEET & OVERVIEW */}
                {activeTab === 'overview' && (
                    <div className="space-y-5">
                        {/* Money Flow & Accounting Explanation Banner */}
                        <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                                    <Info className="w-5 h-5" />
                                </div>
                                <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                                    <h3 className="text-sm font-black text-slate-900">
                                        সাইটের টাকা কোথায় থাকে এবং হিসাব কীভাবে কাজ করে?
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                                        <div className="p-3.5 rounded-2xl bg-brand-50/60 border border-emerald-100">
                                            <div className="font-extrabold text-brand-800 mb-1">১. সাবস্ক্রিপশন ও প্যাকের টাকা</div>
                                            <p>
                                                ইউজারের পেমেন্ট সরাসরি আপনার মার্চেন্ট bKash / গেটওয়ে অ্যাকাউন্টে জমা হয়। এর{' '}
                                                <strong>১০০% সাইটের রেভিনিউ</strong> (রেফারেল থাকলে শুধু রেফারেল % বাদ যায়)।
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100">
                                            <div className="font-extrabold text-indigo-800 mb-1">২. ক্রিয়েটর ডিজাইন বিক্রির টাকা</div>
                                            <p>
                                                পেমেন্ট আপনার মার্চেন্ট অ্যাকাউন্টে আসে, কিন্তু সিস্টেম স্বয়ংক্রিয়ভাবে ক্রিয়েটরের{' '}
                                                <strong>লেভেল (L1–L4)</strong> অনুযায়ী তাঁর অংশ ওয়ালেটে জমা করে এবং বাকি অংশ{' '}
                                                <strong>সাইটের কমিশন</strong> হিসেবে লেজারে লিখে রাখে।
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-100">
                                            <div className="font-extrabold text-amber-800 mb-1">৩. মালিকের নিরাপদ ব্যালেন্স সূত্র</div>
                                            <p>
                                                আপনার মার্চেন্ট অ্যাকাউন্টে থাকা টাকা থেকে <strong>ইউজার ওয়ালেট দায়</strong> ও{' '}
                                                <strong>পেন্ডিং উত্তোলন</strong> আলাদা রেখে বাকি টাকা (<strong>মালিকের নিরাপদ নিট ব্যালেন্স</strong>)
                                                আপনি নিশ্চিন্তে তুলতে পারবেন।
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Breakdown Grid: Revenue by Category + Gateway Breakdown */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            {/* Sector Breakdown */}
                            <div className="lg:col-span-2 bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card">
                                <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                                    <Layers className="w-4 h-4 text-brand-600" />
                                    খাতওয়ারি আয়-ব্যয়ের পূর্ণাঙ্গ হিসাব
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold text-slate-600">সাবস্ক্রিপশন ও AI প্যাক বিক্রি</div>
                                            <div className="text-[11px] text-slate-400">প্ল্যাটফর্মের নিজস্ব পণ্য (১০০%)</div>
                                        </div>
                                        <div className="text-lg font-black text-brand-700">{fmtBdt(summary?.subscriptionRevenue)}</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold text-slate-600">ডিজাইন ও রিসোর্স মোট বিক্রি</div>
                                            <div className="text-[11px] text-slate-400">ক্রিয়েটর + সাইট কমিশন (গ্রস)</div>
                                        </div>
                                        <div className="text-lg font-black text-indigo-700">{fmtBdt(summary?.designGrossSales)}</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-100 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold text-slate-600">ডিজাইন থেকে সাইটের কমিশন</div>
                                            <div className="text-[11px] text-slate-400">লেভেল অনুযায়ী প্ল্যাটফর্মের লাভ</div>
                                        </div>
                                        <div className="text-lg font-black text-teal-700">{fmtBdt(summary?.designPlatformCommission)}</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-violet-50/50 border border-violet-100 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold text-slate-600">ক্রিয়েটরদের নিট ডিজাইন আয়</div>
                                            <div className="text-[11px] text-slate-400">ক্রিয়েটর ওয়ালেটে ক্রেডিট হয়েছে</div>
                                        </div>
                                        <div className="text-lg font-black text-violet-700">{fmtBdt(summary?.designCreatorEarnings)}</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-sky-50/50 border border-sky-100 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold text-slate-600">ইউজার ওয়ালেট ডিপোজিট</div>
                                            <div className="text-[11px] text-slate-400">ব্যয়িত ওয়ালেট: {fmtBdt(summary?.walletSpentTotal)}</div>
                                        </div>
                                        <div className="text-lg font-black text-sky-700">{fmtBdt(summary?.walletDepositsTotal)}</div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-100 flex items-center justify-between">
                                        <div>
                                            <div className="text-xs font-bold text-slate-600">রেফারেল বোনাস ব্যয়</div>
                                            <div className="text-[11px] text-slate-400">উত্তোলন ফি আয়: {fmtBdt(summary?.withdrawalFeeRevenue)}</div>
                                        </div>
                                        <div className="text-lg font-black text-amber-700">−{fmtBdt(summary?.referralExpenseTotal)}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Gateway Breakdown */}
                            <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card">
                                <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                                    <CreditCard className="w-4 h-4 text-brand-600" />
                                    গেটওয়ে অনুযায়ী জমার হিসাব
                                </h3>
                                {gatewayBreakdown.length > 0 ? (
                                    <div className="space-y-2.5">
                                        {gatewayBreakdown.map((g) => (
                                            <div
                                                key={g.gateway}
                                                className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100"
                                            >
                                                <div>
                                                    <div className="text-xs font-black uppercase text-slate-800">{g.gateway}</div>
                                                    <div className="text-[11px] text-slate-500">{g.count} টি সফল লেনদেন</div>
                                                </div>
                                                <div className="text-sm font-black text-brand-700">{fmtBdt(g.amount)}</div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="py-10 text-center text-xs text-slate-400">এখনো কোনো সফল পেমেন্ট রেকর্ড হয়নি।</div>
                                )}
                            </div>
                        </div>

                        {/* Recent Paid Gateway Transactions (for bKash statement reconciliation) */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                            <div className="px-5 py-4 border-b border-emerald-50 flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900">সাম্প্রতিক সফল পেমেন্ট (bKash স্টেটমেন্ট মিলানোর জন্য)</h3>
                                    <p className="text-[11px] text-slate-500">সর্বশেষ ৪০টি Paid ট্রানজেকশন</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('ledger')}
                                    className="text-xs font-extrabold text-brand-700 hover:underline"
                                >
                                    পূর্ণ লেজার দেখুন →
                                </button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-brand-50/60 text-slate-600 font-extrabold border-b border-emerald-100">
                                        <tr>
                                            <th className="px-5 py-3">তারিখ</th>
                                            <th className="px-4 py-3">ট্রানজেকশন ID</th>
                                            <th className="px-4 py-3">ইউজার</th>
                                            <th className="px-4 py-3">খাত</th>
                                            <th className="px-4 py-3">গেটওয়ে</th>
                                            <th className="px-5 py-3 text-right">টাকার পরিমাণ</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-emerald-50">
                                        {recentPayments.length > 0 ? (
                                            recentPayments.map((tx) => (
                                                <tr key={tx.id} className="hover:bg-brand-50/30">
                                                    <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                                                        {fmtDate(tx.paid_at || tx.created_at)}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono font-bold text-slate-800">{tx.transaction_id}</td>
                                                    <td className="px-4 py-3">
                                                        {tx.user ? (
                                                            <Link href={`/admin/users/${tx.user.id}`} className="font-bold text-slate-900 hover:text-brand-700">
                                                                {tx.user.name}
                                                                <span className="block text-[10px] font-normal text-slate-400">{tx.user.email}</span>
                                                            </Link>
                                                        ) : (
                                                            '—'
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600">{tx.payable_type.split('\\').pop()}</td>
                                                    <td className="px-4 py-3">
                                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-brand-700 border border-emerald-200">
                                                            {tx.gateway}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-black text-slate-900">{fmtBdt(tx.amount)}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} className="py-10 text-center text-slate-400">
                                                    কোনো সফল পেমেন্ট পাওয়া যায়নি।
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: CREATOR EARNINGS & LEVELS */}
                {activeTab === 'creators' && (
                    <div className="space-y-5">
                        {/* Level Summary Strip */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {tiers.map((t) => (
                                <div key={t.level} className="bg-white rounded-[22px] p-4 border border-emerald-100 shadow-card">
                                    <div className="flex items-center justify-between mb-2">
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                                                LEVEL_STYLES[t.level] || LEVEL_STYLES[1]
                                            }`}
                                        >
                                            L{t.level} · {t.name}
                                        </span>
                                        <span className="text-[11px] font-bold text-slate-500">ন্যূনতম {t.min_sales}+ বিক্রি</span>
                                    </div>
                                    <div className="text-sm font-black text-slate-900">{t.name_bn}</div>
                                    <div className="mt-2 flex items-center justify-between text-xs font-bold">
                                        <span className="text-brand-700">ক্রিয়েটর: {t.creator_percent}%</span>
                                        <span className="text-slate-500">সাইট কমিশন: {t.platform_percent}%</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                            <div className="px-5 py-4 border-b border-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900">ক্রিয়েটর ও ওয়ালেট হোল্ডারদের হিসাব</h3>
                                    <p className="text-[11px] text-slate-500">ডিজাইন বিক্রি, লেভেল অনুযায়ী কমিশন বিভাজন, ওয়ালেট পাওনা ও উত্তোলন</p>
                                </div>
                                <div className="relative w-full sm:w-72">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={creatorSearch}
                                        onChange={(e) => setCreatorSearch(e.target.value)}
                                        placeholder="নাম, ইমেইল বা লেভেল খুঁজুন..."
                                        className="w-full pl-9 pr-3 py-2 text-xs rounded-full border border-emerald-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-brand-50/60 text-slate-600 font-extrabold border-b border-emerald-100">
                                        <tr>
                                            <th className="px-5 py-3">ক্রিয়েটর</th>
                                            <th className="px-4 py-3">লেভেল ও রেট</th>
                                            <th className="px-4 py-3 text-center">ডিজাইন / বিক্রি</th>
                                            <th className="px-4 py-3 text-right">মোট বিক্রি (গ্রস)</th>
                                            <th className="px-4 py-3 text-right">সাইট কমিশন</th>
                                            <th className="px-4 py-3 text-right">ক্রিয়েটর নিট আয়</th>
                                            <th className="px-4 py-3 text-right">বর্তমান ওয়ালেট</th>
                                            <th className="px-5 py-3 text-right">মোট উত্তোলন</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-emerald-50">
                                        {filteredCreators.length > 0 ? (
                                            filteredCreators.map((c) => (
                                                <tr key={c.id} className="hover:bg-brand-50/30">
                                                    <td className="px-5 py-3">
                                                        <Link href={`/admin/users/${c.id}`} className="font-extrabold text-slate-900 hover:text-brand-700 inline-flex items-center gap-1">
                                                            <span>{c.name}</span>
                                                            <ExternalLink className="w-3 h-3 text-slate-400" />
                                                        </Link>
                                                        <div className="text-[11px] text-slate-500">{c.email}</div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                                                                LEVEL_STYLES[c.level] || LEVEL_STYLES[1]
                                                            }`}
                                                        >
                                                            {c.level_name}
                                                        </span>
                                                        <div className="text-[10px] text-slate-500 mt-0.5">
                                                            ক্রিয়েটর {c.creator_percent}% · সাইট {c.platform_percent}%
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <span className="font-black text-slate-800">{c.campaigns_count}</span>
                                                        <span className="text-slate-400"> / </span>
                                                        <span className="font-black text-brand-700">{c.sales_count}</span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-bold text-slate-700">{fmtBdt(c.gross_sales)}</td>
                                                    <td className="px-4 py-3 text-right font-extrabold text-teal-700">{fmtBdt(c.platform_commission)}</td>
                                                    <td className="px-4 py-3 text-right font-extrabold text-indigo-700">{fmtBdt(c.creator_net_earned)}</td>
                                                    <td className="px-4 py-3 text-right font-black text-amber-700">{fmtBdt(c.wallet_balance)}</td>
                                                    <td className="px-5 py-3 text-right font-bold text-slate-600">{fmtBdt(c.total_withdrawn)}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={8} className="py-10 text-center text-slate-400">
                                                    কোনো ক্রিয়েটর বা ওয়ালেট ব্যালেন্সধারী ইউজার পাওয়া যায়নি।
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 3: WITHDRAWALS / PAYOUTS MANAGER */}
                {activeTab === 'payouts' && (
                    <div className="space-y-5">
                        {/* Pending Withdrawals */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                            <div className="px-5 py-4 border-b border-emerald-50 flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-amber-600" />
                                        পেন্ডিং উত্তোলন আবেদন ({pendingWithdrawals.length}টি · মোট {fmtBdt(summary?.pendingWithdrawalsAmount)})
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        ইউজারকে bKash/Nagad/Rocket-এ টাকা পাঠিয়ে TrxID লিখে “পরিশোধ সম্পন্ন” বাটনে ক্লিক করুন
                                    </p>
                                </div>
                            </div>

                            {pendingWithdrawals.length > 0 ? (
                                <div className="divide-y divide-emerald-50">
                                    {pendingWithdrawals.map((w) => {
                                        const isBusy = processingPayoutId === w.id;
                                        return (
                                            <div key={w.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-lg font-black text-slate-900">{fmtBdt(w.amount)}</span>
                                                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-pink-50 text-pink-700 border border-pink-200">
                                                            {w.gateway}
                                                        </span>
                                                        <span className="font-mono text-xs font-extrabold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
                                                            {w.account_number || 'নম্বর নেই'}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs font-bold text-slate-700">
                                                        {w.user ? (
                                                            <Link href={`/admin/users/${w.user.id}`} className="hover:text-brand-700 hover:underline">
                                                                {w.user.name} ({w.user.email})
                                                            </Link>
                                                        ) : (
                                                            `User #${w.user_id}`
                                                        )}
                                                        {w.user?.kyc_status === 'verified' && (
                                                            <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700">
                                                                KYC ভেরিফাইড
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400">
                                                        আবেদন: {fmtDate(w.created_at)} · Ref: {w.reference_id || `#${w.id}`}
                                                    </div>
                                                </div>

                                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                                    <input
                                                        type="text"
                                                        value={payoutRefs[w.id] || ''}
                                                        onChange={(e) => setPayoutRefs((p) => ({ ...p, [w.id]: e.target.value }))}
                                                        placeholder="bKash TrxID (ঐচ্ছিক)"
                                                        className="px-3 py-2 rounded-xl border border-emerald-200 text-xs w-full sm:w-44 focus:border-brand-500 focus:ring-brand-500"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={payoutNotes[w.id] || ''}
                                                        onChange={(e) => setPayoutNotes((p) => ({ ...p, [w.id]: e.target.value }))}
                                                        placeholder="অ্যাডমিন নোট..."
                                                        className="px-3 py-2 rounded-xl border border-emerald-200 text-xs w-full sm:w-44 focus:border-brand-500 focus:ring-brand-500"
                                                    />
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handleReviewWithdrawal(w.id, 'completed')}
                                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
                                                    >
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        <span>পরিশোধ সম্পন্ন</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handleReviewWithdrawal(w.id, 'rejected')}
                                                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold disabled:opacity-50 whitespace-nowrap"
                                                    >
                                                        <XCircle className="w-3.5 h-3.5" />
                                                        <span>বাতিল ও রিফান্ড</span>
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="py-12 text-center text-xs text-slate-400">
                                    কোনো পেন্ডিং উত্তোলন আবেদন নেই। সব হিসাব পরিষ্কার আছে!
                                </div>
                            )}
                        </div>

                        {/* Completed / Rejected Payout History */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                            <div className="px-5 py-4 border-b border-emerald-50">
                                <h3 className="text-sm font-black text-slate-900">সম্পন্ন ও বাতিল উত্তোলন ইতিহাস (সর্বশেষ ৩০টি)</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-brand-50/60 text-slate-600 font-extrabold border-b border-emerald-100">
                                        <tr>
                                            <th className="px-5 py-3">তারিখ</th>
                                            <th className="px-4 py-3">ইউজার</th>
                                            <th className="px-4 py-3">গেটওয়ে ও নম্বর</th>
                                            <th className="px-4 py-3">TrxID / নোট</th>
                                            <th className="px-4 py-3">স্ট্যাটাস</th>
                                            <th className="px-5 py-3 text-right">পরিমাণ</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-emerald-50">
                                        {completedWithdrawals.length > 0 ? (
                                            completedWithdrawals.map((w) => (
                                                <tr key={w.id} className="hover:bg-brand-50/30">
                                                    <td className="px-5 py-3 text-slate-500 whitespace-nowrap">{fmtDate(w.created_at)}</td>
                                                    <td className="px-4 py-3 font-bold text-slate-800">{w.user?.name || `User #${w.user_id}`}</td>
                                                    <td className="px-4 py-3">
                                                        <span className="uppercase font-extrabold text-slate-700">{w.gateway}</span>
                                                        <span className="ml-1.5 font-mono text-slate-500">{w.account_number || ''}</span>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                                                        <span className="font-mono font-bold text-slate-800">{w.reference_id}</span>
                                                        {w.note ? <span className="block text-[11px] text-slate-400 truncate">{w.note}</span> : null}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {w.status === 'completed' ? (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                পরিশোধিত
                                                            </span>
                                                        ) : (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                                                                বাতিল ও রিফান্ড
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-black text-slate-900">{fmtBdt(w.amount)}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} className="py-10 text-center text-slate-400">
                                                    কোনো পূর্ববর্তী উত্তোলন রেকর্ড পাওয়া যায়নি।
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 4: FULL AUDIT LEDGER */}
                {activeTab === 'ledger' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                        <form
                            onSubmit={applyLedgerFilters}
                            className="p-4 border-b border-emerald-50 flex flex-wrap items-center justify-between gap-3 bg-brand-50/30"
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={catFilter}
                                    onChange={(e) => setCatFilter(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white focus:border-brand-500 focus:ring-brand-500"
                                >
                                    <option value="all">সব ক্যাটাগরি</option>
                                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                                        <option key={k} value={k}>
                                            {v.label}
                                        </option>
                                    ))}
                                </select>

                                <select
                                    value={gwFilter}
                                    onChange={(e) => setGwFilter(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white focus:border-brand-500 focus:ring-brand-500"
                                >
                                    <option value="all">সব গেটওয়ে</option>
                                    <option value="bkash">bKash</option>
                                    <option value="nagad">Nagad</option>
                                    <option value="rocket">Rocket</option>
                                    <option value="sslcommerz">SSLCommerz</option>
                                    <option value="wallet">Wallet</option>
                                    <option value="referral">Referral</option>
                                    <option value="admin">Admin</option>
                                </select>

                                <input
                                    type="text"
                                    value={ledgerSearch}
                                    onChange={(e) => setLedgerSearch(e.target.value)}
                                    placeholder="TrxID, আইটেম বা নোট খুঁজুন..."
                                    className="px-3 py-2 rounded-xl border border-emerald-200 text-xs w-56 bg-white focus:border-brand-500 focus:ring-brand-500"
                                />

                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold shadow-xs"
                                >
                                    ফিল্টার করুন
                                </button>
                            </div>

                            <a
                                href="/admin/finance/export-csv"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>Excel / CSV ডাউনলোড</span>
                            </a>
                        </form>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-brand-50/60 text-slate-600 font-extrabold border-b border-emerald-100">
                                    <tr>
                                        <th className="px-5 py-3">তারিখ ও Ref</th>
                                        <th className="px-4 py-3">খাত ও বিবরণ</th>
                                        <th className="px-4 py-3">প্রদানকারী / প্রাপক</th>
                                        <th className="px-4 py-3 text-right">মোট (গ্রস)</th>
                                        <th className="px-4 py-3 text-right">সাইটের অংশ</th>
                                        <th className="px-5 py-3 text-right">ক্রিয়েটর / ইউজার</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-50">
                                    {ledgers.length > 0 ? (
                                        ledgers.map((row) => {
                                            const cat = CATEGORY_LABELS[row.category] || {
                                                label: row.category,
                                                color: 'bg-slate-100 text-slate-700 border-slate-200',
                                            };
                                            const siteAmt = Number(row.platform_amount || 0);
                                            return (
                                                <tr key={row.id} className="hover:bg-brand-50/30">
                                                    <td className="px-5 py-3 whitespace-nowrap">
                                                        <div className="font-mono font-bold text-slate-800">{row.reference_id || `#${row.id}`}</div>
                                                        <div className="text-[10px] text-slate-400">{fmtDate(row.created_at)}</div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${cat.color}`}>
                                                                {cat.label}
                                                            </span>
                                                            {row.payment_gateway && (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-600">
                                                                    {row.payment_gateway}
                                                                </span>
                                                            )}
                                                            {row.creator_level && (
                                                                <span className="text-[10px] font-bold text-indigo-600">{row.creator_level}</span>
                                                            )}
                                                        </div>
                                                        <div className="font-bold text-slate-800">{row.item_title || '—'}</div>
                                                        {row.note && <div className="text-[11px] text-slate-500 max-w-sm truncate">{row.note}</div>}
                                                    </td>
                                                    <td className="px-4 py-3 text-[11px] text-slate-600">
                                                        {row.payer && <div>দাতা: <span className="font-bold text-slate-800">{row.payer.name}</span></div>}
                                                        {row.beneficiary && (
                                                            <div>প্রাপক: <span className="font-bold text-brand-700">{row.beneficiary.name}</span></div>
                                                        )}
                                                        {row.admin && <div className="text-[10px] text-slate-400">অ্যাডমিন: {row.admin.name}</div>}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-black text-slate-900">{fmtBdt(row.gross_amount)}</td>
                                                    <td
                                                        className={`px-4 py-3 text-right font-black ${
                                                            siteAmt < 0 ? 'text-rose-600' : siteAmt > 0 ? 'text-brand-700' : 'text-slate-400'
                                                        }`}
                                                    >
                                                        {siteAmt > 0 ? `+${fmtBdt(siteAmt)}` : siteAmt < 0 ? `−${fmtBdt(Math.abs(siteAmt))}` : '৳0'}
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-black text-indigo-700">
                                                        {Number(row.creator_amount || 0) !== 0 ? fmtBdt(row.creator_amount) : '—'}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={6} className="py-12 text-center text-slate-400">
                                                এই ফিল্টারে এখনো কোনো অডিট লেজার এন্ট্রি পাওয়া যায়নি। নতুন লেনদেন হলেই স্বয়ংক্রিয়ভাবে এখানে যুক্ত হবে।
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 5: CREATOR COMMISSION LEVELS & PAYOUT RULES */}
                {activeTab === 'levels' && (
                    <form onSubmit={handleSaveSettings} className="space-y-5">
                        <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 text-brand-600" />
                                        ক্রিয়েটর লেভেল ও ডিজাইন বিক্রির কমিশন সিস্টেম
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        ক্রিয়েটরের মোট বিক্রির সংখ্যা অনুযায়ী স্বয়ংক্রিয়ভাবে তাঁর লেভেল উন্নীত হবে এবং সাইট কমিশন সমন্বয় হবে।
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {tiers.map((tier, idx) => (
                                    <div key={tier.level} className="p-4 rounded-2xl bg-brand-50/40 border border-emerald-100 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                                                    LEVEL_STYLES[tier.level] || LEVEL_STYLES[1]
                                                }`}
                                            >
                                                লেভেল {tier.level}
                                            </span>
                                            <span className="text-xs font-extrabold text-brand-700">
                                                ক্রিয়েটর {tier.creator_percent}% · সাইট {tier.platform_percent}%
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-extrabold text-slate-600 mb-1">ইংরেজি নাম</label>
                                                <input
                                                    type="text"
                                                    value={tier.name}
                                                    onChange={(e) => updateTierField(idx, 'name', e.target.value)}
                                                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-extrabold text-slate-600 mb-1">বাংলা শিরোনাম</label>
                                                <input
                                                    type="text"
                                                    value={tier.name_bn}
                                                    onChange={(e) => updateTierField(idx, 'name_bn', e.target.value)}
                                                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-extrabold text-slate-600 mb-1">ন্যূনতম বিক্রি (টি)</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={tier.min_sales}
                                                    onChange={(e) => updateTierField(idx, 'min_sales', e.target.value)}
                                                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-extrabold text-slate-600 mb-1">ক্রিয়েটর আয় (%)</label>
                                                <input
                                                    type="number"
                                                    min={10}
                                                    max={100}
                                                    step="0.5"
                                                    value={tier.creator_percent}
                                                    onChange={(e) => updateTierField(idx, 'creator_percent', e.target.value)}
                                                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card">
                            <h3 className="text-sm font-black text-slate-900 mb-4">উত্তোলন (Withdrawal) ও রেফারেল নিয়মাবলী</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">রেফারেল কমিশন (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        value={referralPct}
                                        onChange={(e) => setReferralPct(Number(e.target.value) || 0)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 text-sm font-bold"
                                        required
                                    />
                                    <p className="text-[11px] text-slate-400 mt-1">সাবস্ক্রিপশন/প্যাক বিক্রিতে রেফারার পাবেন</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ন্যূনতম উত্তোলন (৳)</label>
                                    <input
                                        type="number"
                                        min={50}
                                        max={50000}
                                        value={minWithdraw}
                                        onChange={(e) => setMinWithdraw(Number(e.target.value) || 50)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 text-sm font-bold"
                                        required
                                    />
                                    <p className="text-[11px] text-slate-400 mt-1">এর নিচে ইউজার উত্তোলন রিকোয়েস্ট দিতে পারবে না</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">উত্তোলন প্রসেসিং ফি (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={20}
                                        step="0.5"
                                        value={withdrawFeePct}
                                        onChange={(e) => setWithdrawFeePct(Number(e.target.value) || 0)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 text-sm font-bold"
                                        required
                                    />
                                    <p className="text-[11px] text-slate-400 mt-1">0% রাখলে ইউজার পূর্ণ টাকা পাবেন</p>
                                </div>
                            </div>

                            <div className="mt-5 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={savingSettings}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm shadow-brand-600/20 hover:opacity-95 disabled:opacity-60"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{savingSettings ? 'সংরক্ষণ হচ্ছে...' : 'লেভেল ও নিয়ম সংরক্ষণ করুন'}</span>
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </div>
        </AdminLayout>
    );
}
