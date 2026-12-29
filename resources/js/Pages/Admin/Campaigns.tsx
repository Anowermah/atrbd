import React, { useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Trash2,
    Eye,
    Edit,
    Search,
    Save,
    Copy,
    Check,
    X,
    ZoomIn,
    RotateCcw,
    Crown,
    ExternalLink,
    Layers,
    Sparkles,
    ShieldAlert,
} from 'lucide-react';

interface CampaignItem {
    id: number;
    title: string;
    slug: string;
    frame_url: string;
    status: string;
    is_featured: boolean;
    is_trending: boolean;
    is_pinned?: boolean;
    is_premium?: boolean;
    price?: number;
    supporters_count: number;
    creator?: {
        id: number;
        name: string;
        email: string;
    };
    category?: {
        id: number;
        name: string;
    };
}

interface CampaignStats {
    total: number;
    published: number;
    pending: number;
    pro: number;
    pinned: number;
}

export default function AdminCampaigns({
    campaigns,
    categories = [],
    stats,
    filters = {},
}: {
    campaigns: any;
    categories: any[];
    stats?: CampaignStats;
    filters: any;
}) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [categoryId, setCategoryId] = useState(filters.category_id || '');
    const [pricing, setPricing] = useState(filters.pricing || '');
    const [curate, setCurate] = useState(filters.curate || '');

    const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});
    const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [previewCampaign, setPreviewCampaign] = useState<CampaignItem | null>(null);
    const [auditingId, setAuditingId] = useState<number | null>(null);
    const [auditResult, setAuditResult] = useState<{
        campaign: CampaignItem;
        engine: string;
        audit: { risk_level: string; verdict: string; notes: string[]; suggested_tags?: string };
    } | null>(null);

    const handleAiAudit = async (c: CampaignItem) => {
        setAuditingId(c.id);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch(`/admin/campaigns/${c.id}/ai-audit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            const data = await res.json().catch(() => null);
            if (data?.success && data?.audit) {
                setAuditResult({ campaign: c, engine: data.engine || 'local', audit: data.audit });
            } else {
                toast.error('AI অডিট সম্পন্ন করা যায়নি।');
            }
        } catch {
            toast.error('AI অডিট করতে নেটওয়ার্ক সমস্যা হয়েছে।');
        } finally {
            setAuditingId(null);
        }
    };

    const hasActiveFilters = Boolean(search || status || categoryId || pricing || curate);

    const applyFilters = (next: {
        search?: string;
        status?: string;
        category_id?: string;
        pricing?: string;
        curate?: string;
    }) => {
        const query: Record<string, string> = {};
        if (next.search) query.search = next.search;
        if (next.status) query.status = next.status;
        if (next.category_id) query.category_id = next.category_id;
        if (next.pricing) query.pricing = next.pricing;
        if (next.curate) query.curate = next.curate;

        router.get('/admin/campaigns', query, { preserveState: true, preserveScroll: true });
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search, status, category_id: categoryId, pricing, curate });
    };

    const handleResetFilters = () => {
        setSearch('');
        setStatus('');
        setCategoryId('');
        setPricing('');
        setCurate('');
        router.get('/admin/campaigns', {}, { preserveState: true, preserveScroll: true });
    };

    const handleSavePricing = (c: CampaignItem, isPremium: boolean, rawPrice: string | number) => {
        const numeric = isPremium ? Math.max(1, Math.round(Number(rawPrice) || Number(c.price) || 30)) : 0;
        setPriceDrafts((prev) => ({ ...prev, [c.id]: String(numeric) }));
        setBusyId(c.id);
        router.post(
            `/admin/campaigns/${c.id}/pricing`,
            { is_premium: isPremium, price: numeric },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingPriceId((curr) => (curr === c.id ? null : curr));
                },
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'প্রাইসিং আপডেট করা যায়নি।');
                },
                onFinish: () => {
                    setBusyId(null);
                },
            }
        );
    };

    const handleStatusChange = (id: number, newStatus: string) => {
        setBusyId(id);
        router.post(
            `/admin/campaigns/${id}/status`,
            { status: newStatus },
            {
                preserveScroll: true,
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'স্ট্যাটাস আপডেট করা যায়নি।');
                },
                onFinish: () => setBusyId(null),
            }
        );
    };

    const handleToggleFeature = (id: number) => {
        router.post(`/admin/campaigns/${id}/feature`, {}, { preserveScroll: true });
    };

    const handleToggleTrending = (id: number) => {
        router.post(`/admin/campaigns/${id}/trending`, {}, { preserveScroll: true });
    };

    const handleTogglePin = (id: number) => {
        router.post(`/admin/campaigns/${id}/pin`, {}, { preserveScroll: true });
    };

    const handleDelete = (c: CampaignItem) => {
        if (confirm(`আপনি কি নিশ্চিতভাবে "${c.title}" ফ্রেমটি ডিলিট করতে চান? এটি আর ফিরিয়ে আনা যাবে না।`)) {
            router.delete(`/admin/campaigns/${c.id}`, { preserveScroll: true });
        }
    };

    const handleCopyLink = async (c: CampaignItem) => {
        const url = `${window.location.origin}/campaigns/${c.slug}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopiedId(c.id);
            setTimeout(() => setCopiedId((curr) => (curr === c.id ? null : curr)), 1800);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = url;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            setCopiedId(c.id);
            setTimeout(() => setCopiedId((curr) => (curr === c.id ? null : curr)), 1800);
        }
    };

    const getStatusSelectClass = (st: string) => {
        switch (st) {
            case 'published':
                return 'bg-emerald-50 text-emerald-700 border-emerald-200 focus:border-emerald-500 focus:ring-emerald-500';
            case 'pending':
                return 'bg-amber-50 text-amber-700 border-amber-200 focus:border-amber-500 focus:ring-amber-500';
            case 'draft':
                return 'bg-slate-100 text-slate-600 border-slate-200 focus:border-slate-400 focus:ring-slate-400';
            case 'rejected':
                return 'bg-rose-50 text-rose-700 border-rose-200 focus:border-rose-500 focus:ring-rose-500';
            default:
                return 'bg-slate-50 text-slate-600 border-slate-200 focus:border-brand-500 focus:ring-brand-500';
        }
    };

    const statusBadge = (st: string) => {
        switch (st) {
            case 'published':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">লাইভ</span>;
            case 'pending':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">পেন্ডিং</span>;
            case 'draft':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">খসড়া</span>;
            case 'rejected':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">বাতিল</span>;
            default:
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 text-slate-500 border border-slate-200">{st}</span>;
        }
    };

    const items: CampaignItem[] = campaigns?.data ?? [];

    const allSelected = items.length > 0 && items.every((c) => selectedIds.includes(c.id));
    const toggleSelectAll = () => {
        if (allSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(items.map((c) => c.id));
        }
    };
    const toggleSelectOne = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };
    const runBulkAction = (action: 'publish' | 'pending' | 'draft' | 'delete') => {
        if (selectedIds.length === 0) return;
        if (action === 'delete' && !confirm(`নিশ্চিতভাবে নির্বাচিত ${selectedIds.length}টি ফ্রেম ডিলিট করবেন?`)) return;
        router.post(
            '/admin/campaigns/bulk',
            { ids: selectedIds, action },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedIds([]),
            }
        );
    };

    return (
        <AdminLayout
            title="ফ্রেম ও ক্যাম্পেইন ম্যানেজার"
            subtitle="কমিউনিটি ফ্রেম অনুমোদন, মূল্য নির্ধারণ, পিন, ফিচার ও মডারেশন নিয়ন্ত্রণ করুন"
        >
            <Head title="ফ্রেম ও ক্যাম্পেইন - অ্যাডমিন ATRBD" />

            <div className="space-y-4">
                {/* Quick Summary Pills */}
                {stats && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className={`text-left p-3 rounded-2xl border transition-all ${
                                !hasActiveFilters
                                    ? 'bg-white border-brand-500 shadow-sm'
                                    : 'bg-white border-slate-200/80 hover:border-brand-300'
                            }`}
                        >
                            <span className="text-[11px] font-bold text-slate-500 block">মোট ফ্রেম</span>
                            <span className="text-lg font-black text-slate-900">{stats.total}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = status === 'published' ? '' : 'published';
                                setStatus(next);
                                applyFilters({ search, status: next, category_id: categoryId, pricing, curate });
                            }}
                            className={`text-left p-3 rounded-2xl border transition-all ${
                                status === 'published'
                                    ? 'bg-emerald-50 border-emerald-400 shadow-sm'
                                    : 'bg-white border-slate-200/80 hover:border-emerald-300'
                            }`}
                        >
                            <span className="text-[11px] font-bold text-emerald-700 block">লাইভ ফ্রেম</span>
                            <span className="text-lg font-black text-emerald-700">{stats.published}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = status === 'pending' ? '' : 'pending';
                                setStatus(next);
                                applyFilters({ search, status: next, category_id: categoryId, pricing, curate });
                            }}
                            className={`text-left p-3 rounded-2xl border transition-all ${
                                status === 'pending'
                                    ? 'bg-amber-50 border-amber-400 shadow-sm'
                                    : 'bg-white border-slate-200/80 hover:border-amber-300'
                            }`}
                        >
                            <span className="text-[11px] font-bold text-amber-700 block">অনুমোদনের অপেক্ষায়</span>
                            <span className="text-lg font-black text-amber-700">{stats.pending}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = pricing === 'pro' ? '' : 'pro';
                                setPricing(next);
                                applyFilters({ search, status, category_id: categoryId, pricing: next, curate });
                            }}
                            className={`text-left p-3 rounded-2xl border transition-all ${
                                pricing === 'pro'
                                    ? 'bg-amber-50 border-amber-400 shadow-sm'
                                    : 'bg-white border-slate-200/80 hover:border-amber-300'
                            }`}
                        >
                            <span className="text-[11px] font-bold text-slate-600 block">PRO (পেইড) ফ্রেম</span>
                            <span className="text-lg font-black text-slate-900">{stats.pro}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = curate === 'pinned' ? '' : 'pinned';
                                setCurate(next);
                                applyFilters({ search, status, category_id: categoryId, pricing, curate: next });
                            }}
                            className={`col-span-2 sm:col-span-1 text-left p-3 rounded-2xl border transition-all ${
                                curate === 'pinned'
                                    ? 'bg-emerald-50 border-emerald-400 shadow-sm'
                                    : 'bg-white border-slate-200/80 hover:border-emerald-300'
                            }`}
                        >
                            <span className="text-[11px] font-bold text-slate-600 block">হোমপেজে পিন করা</span>
                            <span className="text-lg font-black text-slate-900">{stats.pinned}</span>
                        </button>
                    </div>
                )}

                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                    {/* Responsive Filters bar */}
                    <form
                        onSubmit={handleSearch}
                        className="flex flex-col xl:flex-row gap-2.5 xl:items-center justify-between pb-4 border-b border-slate-100"
                    >
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:flex-wrap items-center gap-2 w-full xl:w-auto">
                            <div className="relative w-full sm:col-span-2 lg:col-span-1 xl:w-56">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="ফ্রেমের নাম বা স্লাগ খুঁজুন..."
                                    className="w-full text-xs pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                />
                            </div>

                            <select
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilters({ search, status: e.target.value, category_id: categoryId, pricing, curate });
                                }}
                                className="text-xs py-2 pl-3 pr-8 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500 font-semibold"
                            >
                                <option value="">সব স্ট্যাটাস</option>
                                <option value="published">লাইভ (Published)</option>
                                <option value="pending">পেন্ডিং (Pending)</option>
                                <option value="draft">খসড়া (Draft)</option>
                                <option value="rejected">বাতিল (Rejected)</option>
                            </select>

                            <select
                                value={categoryId}
                                onChange={(e) => {
                                    setCategoryId(e.target.value);
                                    applyFilters({ search, status, category_id: e.target.value, pricing, curate });
                                }}
                                className="text-xs py-2 pl-3 pr-8 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500 font-semibold"
                            >
                                <option value="">সব ক্যাটাগরি</option>
                                {categories.map((cat: any) => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={pricing}
                                onChange={(e) => {
                                    setPricing(e.target.value);
                                    applyFilters({ search, status, category_id: categoryId, pricing: e.target.value, curate });
                                }}
                                className="text-xs py-2 pl-3 pr-8 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500 font-semibold"
                            >
                                <option value="">সব ধরন (Free/PRO)</option>
                                <option value="free">শুধু Free ফ্রেম</option>
                                <option value="pro">শুধু PRO (পেইড) ফ্রেম</option>
                            </select>

                            <select
                                value={curate}
                                onChange={(e) => {
                                    setCurate(e.target.value);
                                    applyFilters({ search, status, category_id: categoryId, pricing, curate: e.target.value });
                                }}
                                className="text-xs py-2 pl-3 pr-8 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500 font-semibold"
                            >
                                <option value="">সব হাইলাইট</option>
                                <option value="pinned">📌 পিন করা</option>
                                <option value="featured">★ Featured</option>
                                <option value="trending">🔥 Trending</option>
                            </select>

                            <div className="flex items-center gap-2">
                                <button
                                    type="submit"
                                    className="px-4 py-2 emerald-gradient hover:opacity-90 text-white rounded-xl text-xs font-extrabold transition-all shadow-xs active:scale-95"
                                >
                                    ফিল্টার
                                </button>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors"
                                        title="সব ফিল্টার মুছুন"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>রিসেট</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <span className="text-xs text-slate-500 font-semibold whitespace-nowrap">
                            দেখানো হচ্ছে: <strong className="text-slate-900 font-black">{campaigns.total ?? items.length}</strong> টি ফ্রেম
                        </span>
                    </form>

                    {/* EMPTY STATE */}
                    {items.length === 0 ? (
                        <div className="py-12 px-4 text-center space-y-3">
                            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                <Layers className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-sm font-extrabold text-slate-800">কোনো ফ্রেম পাওয়া যায়নি</p>
                                <p className="text-xs text-slate-500 mt-0.5">সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।</p>
                            </div>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold shadow-xs"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    সব ফিল্টার রিসেট করুন
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* MOBILE CARD VIEW */}
                            <div className="block md:hidden space-y-3">
                                {items.map((c: CampaignItem) => {
                                    const showPriceEditor = Boolean(c.is_premium) || editingPriceId === c.id;
                                    return (
                                        <div key={c.id} className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3 shadow-2xs">
                                            <div className="flex items-start gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewCampaign(c)}
                                                    className="relative w-12 h-12 rounded-xl overflow-hidden bg-white border border-slate-200 p-0.5 shrink-0 group"
                                                    title="বড় করে দেখুন"
                                                >
                                                    <img src={c.frame_url} alt={c.title} className="w-full h-full object-contain" />
                                                </button>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-1.5">
                                                        <span className="font-extrabold text-slate-900 block truncate text-xs">{c.title}</span>
                                                        {statusBadge(c.status)}
                                                    </div>
                                                    <span className="text-[10px] text-slate-400 font-mono truncate block mt-0.5">/campaigns/{c.slug}</span>
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-slate-500">
                                                        <span className="truncate">{c.creator?.name || 'অজানা'}</span>
                                                        <span>•</span>
                                                        <span className="font-bold text-slate-700 shrink-0">{(c.supporters_count ?? 0).toLocaleString()} ব্যবহার</span>
                                                        {c.is_pinned && (
                                                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">
                                                                📌 পিন করা
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Curate & Status */}
                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70">
                                                <div className="inline-flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleFeature(c.id)}
                                                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                                            c.is_featured
                                                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                                : 'bg-white text-slate-500 border-slate-200'
                                                        }`}
                                                    >
                                                        ★ Featured
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleTrending(c.id)}
                                                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                                            c.is_trending
                                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                : 'bg-white text-slate-500 border-slate-200'
                                                        }`}
                                                    >
                                                        🔥 Trending
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleTogglePin(c.id)}
                                                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                                            c.is_pinned
                                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                                : 'bg-white text-slate-500 border-slate-200'
                                                        }`}
                                                    >
                                                        📌 {c.is_pinned ? 'Pinned' : 'Pin'}
                                                    </button>
                                                </div>

                                                <select
                                                    value={c.status}
                                                    disabled={busyId === c.id}
                                                    onChange={(e) => handleStatusChange(c.id, e.target.value)}
                                                    className={`text-xs py-1.5 pl-2.5 pr-8 rounded-xl border font-bold transition-colors ${getStatusSelectClass(c.status)}`}
                                                >
                                                    <option value="published">লাইভ</option>
                                                    <option value="pending">পেন্ডিং</option>
                                                    <option value="draft">খসড়া</option>
                                                    <option value="rejected">বাতিল</option>
                                                </select>
                                            </div>

                                            {/* Pricing Control (Mobile) */}
                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70">
                                                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
                                                    <button
                                                        type="button"
                                                        disabled={busyId === c.id}
                                                        onClick={() => {
                                                            setEditingPriceId(null);
                                                            if (c.is_premium) {
                                                                handleSavePricing(c, false, 0);
                                                            }
                                                        }}
                                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-colors ${
                                                            !c.is_premium && editingPriceId !== c.id
                                                                ? 'bg-slate-800 text-white'
                                                                : 'text-slate-500 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        Free
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === c.id}
                                                        onClick={() => {
                                                            const nextPrice =
                                                                priceDrafts[c.id] && Number(priceDrafts[c.id]) > 0
                                                                    ? priceDrafts[c.id]
                                                                    : String(Math.max(1, Math.round(Number(c.price || 30))));
                                                            if (!c.is_premium) {
                                                                setPriceDrafts((prev) => ({
                                                                    ...prev,
                                                                    [c.id]: nextPrice,
                                                                }));
                                                                handleSavePricing(c, true, nextPrice);
                                                            } else {
                                                                setPriceDrafts((prev) => ({ ...prev, [c.id]: nextPrice }));
                                                                setEditingPriceId(c.id);
                                                            }
                                                        }}
                                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                                                            showPriceEditor
                                                                ? 'bg-amber-500 text-white'
                                                                : 'text-slate-500 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <Crown className="w-3 h-3" /> PRO
                                                    </button>
                                                </div>

                                                {showPriceEditor && (
                                                    <div className="inline-flex items-center gap-1 bg-white border border-amber-200 rounded-xl px-2 py-1">
                                                        <span className="text-[11px] font-bold text-amber-700">৳</span>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            max={50000}
                                                            value={priceDrafts[c.id] ?? String(Math.max(1, Math.round(Number(c.price || 30))))}
                                                            onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    e.preventDefault();
                                                                    const v = Number(priceDrafts[c.id] ?? c.price ?? 30);
                                                                    handleSavePricing(c, v > 0, v);
                                                                }
                                                            }}
                                                            className="w-16 border-0 bg-transparent p-0 text-xs font-black text-slate-900 focus:ring-0"
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={busyId === c.id}
                                                            onClick={() => {
                                                                const v = Number(priceDrafts[c.id] ?? c.price ?? 30);
                                                                handleSavePricing(c, v > 0, v);
                                                            }}
                                                            className="px-2 py-1 rounded-lg emerald-gradient text-white text-[10px] font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                                                        >
                                                            <Save className="w-3 h-3" /> সেভ
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Action Buttons (Mobile) */}
                                            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                                                <button
                                                    type="button"
                                                    disabled={auditingId === c.id}
                                                    onClick={() => handleAiAudit(c)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200 rounded-xl hover:bg-purple-100 disabled:opacity-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5" />
                                                    <span>{auditingId === c.id ? '...' : 'AI অডিট'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopyLink(c)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                                                >
                                                    {copiedId === c.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                                    <span>{copiedId === c.id ? 'কপি হয়েছে' : 'লিংক'}</span>
                                                </button>
                                                <a
                                                    href={`/campaigns/${c.slug}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span>দেখুন</span>
                                                </a>
                                                <Link
                                                    href={`/campaigns/${c.id}/edit`}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
                                                >
                                                    <Edit className="w-3.5 h-3.5" />
                                                    <span>এডিট</span>
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(c)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 bg-white border border-rose-200 rounded-xl hover:bg-rose-50"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    <span>ডিলিট</span>
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* DESKTOP TABLE VIEW */}
                            {selectedIds.length > 0 && (
                                <div className="mb-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="font-black text-emerald-950">{selectedIds.length}টি ফ্রেম নির্বাচিত</span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <button type="button" onClick={() => runBulkAction('publish')} className="px-3 py-1.5 rounded-full emerald-gradient text-white font-extrabold">
                                            ✓ সব পাবলিশ
                                        </button>
                                        <button type="button" onClick={() => runBulkAction('pending')} className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 font-extrabold hover:bg-amber-200">
                                            পেন্ডিং
                                        </button>
                                        <button type="button" onClick={() => runBulkAction('delete')} className="px-3 py-1.5 rounded-full bg-rose-100 text-rose-700 font-extrabold hover:bg-rose-200">
                                            ডিলিট
                                        </button>
                                        <button type="button" onClick={() => setSelectedIds([])} className="px-2.5 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 font-bold">
                                            বাতিল
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="hidden md:block overflow-x-auto -mx-2 px-2">
                                <table className="w-full text-left text-xs text-slate-600 border-collapse">
                                    <thead className="bg-slate-50/90 text-[11px] font-extrabold text-slate-600 border-y border-slate-200/80">
                                        <tr>
                                            <th className="py-3 pl-3.5 pr-1 w-8">
                                                <input
                                                    type="checkbox"
                                                    checked={allSelected}
                                                    onChange={toggleSelectAll}
                                                    className="rounded text-brand-600"
                                                    aria-label="Select all campaigns"
                                                />
                                            </th>
                                            <th className="py-3 px-3.5">ফ্রেম ও ক্যাম্পেইন</th>
                                            <th className="py-3 px-3">ক্রিয়েটর</th>
                                            <th className="py-3 px-3">ক্যাটাগরি</th>
                                            <th className="py-3 px-3 text-center">ব্যবহার</th>
                                            <th className="py-3 px-3">মূল্য (Free / PRO)</th>
                                            <th className="py-3 px-3">স্ট্যাটাস</th>
                                            <th className="py-3 px-3">হাইলাইট</th>
                                            <th className="py-3 px-3.5 text-right">অ্যাকশন</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {items.map((c: CampaignItem) => {
                                            const showPriceEditor = Boolean(c.is_premium) || editingPriceId === c.id;
                                            return (
                                                <tr key={c.id} className={`hover:bg-slate-50/70 transition-colors ${selectedIds.includes(c.id) ? 'bg-emerald-50/40' : ''}`}>
                                                    <td className="py-3 pl-3.5 pr-1 align-middle w-8">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(c.id)}
                                                            onChange={() => toggleSelectOne(c.id)}
                                                            className="rounded text-brand-600"
                                                            aria-label={`Select ${c.title}`}
                                                        />
                                                    </td>
                                                    <td className="py-3 px-3.5 align-middle">
                                                        <div className="flex items-center gap-3 min-w-[210px]">
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewCampaign(c)}
                                                                className="relative w-11 h-11 rounded-xl overflow-hidden bg-slate-50 border border-slate-200/90 p-0.5 shrink-0 group focus:outline-none focus:ring-2 focus:ring-brand-500"
                                                                title="বড় করে প্রিভিউ দেখুন"
                                                            >
                                                                <img
                                                                    src={c.frame_url}
                                                                    alt={c.title}
                                                                    className="w-full h-full object-contain"
                                                                />
                                                                <span className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                                                    <ZoomIn className="w-4 h-4 text-white" />
                                                                </span>
                                                            </button>
                                                            <div className="min-w-0 max-w-[230px]">
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="font-extrabold text-slate-900 block truncate" title={c.title}>
                                                                        {c.title}
                                                                    </span>
                                                                    {c.is_pinned && (
                                                                        <span
                                                                            className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[9px] font-black shrink-0"
                                                                            title="হোমপেজের ১ নম্বরে পিন করা"
                                                                        >
                                                                            📌 পিন
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span className="text-[10px] text-slate-400 font-mono truncate block mt-0.5" title={`/campaigns/${c.slug}`}>
                                                                    /campaigns/{c.slug}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                                                        <span className="font-bold text-slate-800 block">{c.creator?.name || 'অজানা'}</span>
                                                        <span className="text-[10px] text-slate-400 block">{c.creator?.email}</span>
                                                    </td>

                                                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100/80 text-slate-700 text-[11px] font-semibold">
                                                            {c.category?.name || 'ক্যাটাগরিহীন'}
                                                        </span>
                                                    </td>

                                                    <td className="py-3 px-3 align-middle text-center whitespace-nowrap">
                                                        <span className="inline-flex items-center justify-center min-w-[32px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-900 font-black text-xs">
                                                            {(c.supporters_count ?? 0).toLocaleString()}
                                                        </span>
                                                    </td>

                                                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                                                                <button
                                                                    type="button"
                                                                    disabled={busyId === c.id}
                                                                    onClick={() => {
                                                                        setEditingPriceId(null);
                                                                        if (c.is_premium) {
                                                                            handleSavePricing(c, false, 0);
                                                                        }
                                                                    }}
                                                                    className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-colors ${
                                                                        !c.is_premium && editingPriceId !== c.id
                                                                            ? 'bg-slate-800 text-white shadow-2xs'
                                                                            : 'text-slate-500 hover:bg-white'
                                                                    }`}
                                                                >
                                                                    Free
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={busyId === c.id}
                                                                    onClick={() => {
                                                                        const nextPrice =
                                                                            priceDrafts[c.id] && Number(priceDrafts[c.id]) > 0
                                                                                ? priceDrafts[c.id]
                                                                                : String(Math.max(1, Math.round(Number(c.price || 30))));
                                                                        if (!c.is_premium) {
                                                                            setPriceDrafts((prev) => ({
                                                                                ...prev,
                                                                                [c.id]: nextPrice,
                                                                            }));
                                                                            handleSavePricing(c, true, nextPrice);
                                                                        } else {
                                                                            setPriceDrafts((prev) => ({ ...prev, [c.id]: nextPrice }));
                                                                            setEditingPriceId(c.id);
                                                                        }
                                                                    }}
                                                                    className={`px-2 py-1 rounded-lg text-[10px] font-extrabold inline-flex items-center gap-0.5 transition-colors ${
                                                                        showPriceEditor
                                                                            ? 'bg-amber-500 text-white shadow-2xs'
                                                                            : 'text-slate-500 hover:bg-white'
                                                                    }`}
                                                                >
                                                                    <Crown className="w-2.5 h-2.5" /> PRO
                                                                </button>
                                                            </div>

                                                            {showPriceEditor && (
                                                                <div className="inline-flex items-center gap-1 bg-white border border-amber-200 rounded-xl pl-2 pr-1 py-0.5 shadow-2xs">
                                                                    <span className="text-[11px] font-black text-amber-700">৳</span>
                                                                    <input
                                                                        type="number"
                                                                        min={1}
                                                                        max={50000}
                                                                        value={priceDrafts[c.id] ?? String(Math.max(1, Math.round(Number(c.price || 30))))}
                                                                        onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === 'Enter') {
                                                                                e.preventDefault();
                                                                                const v = Number(priceDrafts[c.id] ?? c.price ?? 30);
                                                                                handleSavePricing(c, v > 0, v);
                                                                            }
                                                                        }}
                                                                        className="w-12 border-0 bg-transparent p-0 text-xs font-black text-slate-900 focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        disabled={busyId === c.id}
                                                                        onClick={() => {
                                                                            const v = Number(priceDrafts[c.id] ?? c.price ?? 30);
                                                                            handleSavePricing(c, v > 0, v);
                                                                        }}
                                                                        className="w-6 h-6 inline-flex items-center justify-center rounded-lg emerald-gradient hover:opacity-90 text-white transition-all active:scale-95 disabled:opacity-50"
                                                                        title="দাম সেভ করুন (Enter)"
                                                                    >
                                                                        <Save className="w-3 h-3" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>

                                                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                                                        <select
                                                            value={c.status}
                                                            disabled={busyId === c.id}
                                                            onChange={(e) => handleStatusChange(c.id, e.target.value)}
                                                            className={`min-w-[112px] text-xs py-1.5 pl-3 pr-8 rounded-xl border font-bold cursor-pointer transition-colors ${getStatusSelectClass(c.status)}`}
                                                        >
                                                            <option value="published">লাইভ</option>
                                                            <option value="pending">পেন্ডিং</option>
                                                            <option value="draft">খসড়া</option>
                                                            <option value="rejected">বাতিল</option>
                                                        </select>
                                                    </td>

                                                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleFeature(c.id)}
                                                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all active:scale-95 ${
                                                                    c.is_featured
                                                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 shadow-2xs'
                                                                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                                                                }`}
                                                            >
                                                                ★ Featured
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleTrending(c.id)}
                                                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all active:scale-95 ${
                                                                    c.is_trending
                                                                        ? 'bg-amber-50 text-amber-700 border-amber-200 shadow-2xs'
                                                                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                                                                }`}
                                                            >
                                                                🔥 Trending
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleTogglePin(c.id)}
                                                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all active:scale-95 ${
                                                                    c.is_pinned
                                                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                                                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                                                                }`}
                                                                title="হোমপেজের ১ নম্বরে পিন করুন"
                                                            >
                                                                📌 {c.is_pinned ? 'Pinned' : 'Pin'}
                                                            </button>
                                                        </div>
                                                    </td>

                                                    <td className="py-3 px-3.5 align-middle text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                disabled={auditingId === c.id}
                                                                onClick={() => handleAiAudit(c)}
                                                                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 transition-all active:scale-95 disabled:opacity-50"
                                                                title="AI সেফটি ও SEO অডিট"
                                                            >
                                                                <Sparkles className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleCopyLink(c)}
                                                                className={`w-8 h-8 inline-flex items-center justify-center rounded-xl border transition-all active:scale-95 ${
                                                                    copiedId === c.id
                                                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-600'
                                                                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:border-slate-300'
                                                                }`}
                                                                title={copiedId === c.id ? 'লিংক কপি হয়েছে!' : 'ফ্রেম লিংক কপি করুন'}
                                                            >
                                                                {copiedId === c.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                                            </button>
                                                            <a
                                                                href={`/campaigns/${c.slug}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-emerald-50 hover:border-emerald-300 transition-all active:scale-95"
                                                                title="নতুন ট্যাবে ফ্রেম পেজ দেখুন"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" />
                                                            </a>
                                                            <Link
                                                                href={`/campaigns/${c.id}/edit`}
                                                                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-amber-50 hover:border-amber-300 transition-all active:scale-95"
                                                                title="ফ্রেম এডিট করুন"
                                                            >
                                                                <Edit className="w-3.5 h-3.5" />
                                                            </Link>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(c)}
                                                                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-rose-200/80 bg-white text-rose-500 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 transition-all active:scale-95"
                                                                title="ফ্রেম ডিলিট করুন"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* Pagination */}
                    {campaigns.links && campaigns.links.length > 3 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-4 border-t border-slate-100">
                            {campaigns.links.map((link: any, idx: number) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                        link.active
                                            ? 'emerald-gradient text-white shadow-xs'
                                            : link.url
                                              ? 'text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/70'
                                              : 'text-slate-300 pointer-events-none'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Frame HD Preview Lightbox Modal */}
            {previewCampaign && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setPreviewCampaign(null)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-black text-slate-900 truncate">{previewCampaign.title}</h3>
                                <p className="text-[11px] text-slate-400 font-mono truncate">/campaigns/{previewCampaign.slug}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewCampaign(null)}
                                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 inline-flex items-center justify-center shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:14px_14px] flex items-center justify-center">
                            <img
                                src={previewCampaign.frame_url}
                                alt={previewCampaign.title}
                                className="max-h-[55vh] w-auto object-contain rounded-2xl shadow-md bg-white/80"
                            />
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                            <div className="flex items-center gap-2 text-xs text-slate-600">
                                {statusBadge(previewCampaign.status)}
                                <span className="font-bold">
                                    {previewCampaign.is_premium ? `PRO (৳${Math.round(Number(previewCampaign.price || 0))})` : 'Free'}
                                </span>
                                <span>•</span>
                                <span>{(previewCampaign.supporters_count ?? 0).toLocaleString()} ব্যবহার</span>
                            </div>
                            <div className="inline-flex items-center gap-2">
                                <Link
                                    href={`/campaigns/${previewCampaign.id}/edit`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold"
                                >
                                    <Edit className="w-3.5 h-3.5" /> এডিট
                                </Link>
                                <a
                                    href={`/campaigns/${previewCampaign.slug}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl emerald-gradient text-white text-xs font-extrabold shadow-xs"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" /> লাইভ পেজ
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* AI Moderation & SEO Audit Modal */}
            {auditResult && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setAuditResult(null)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-purple-200 p-5 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800">
                                    <Sparkles className="w-3 h-3" /> AI অডিট ({auditResult.engine})
                                </span>
                                <h3 className="text-sm font-black text-slate-900 mt-1 truncate">{auditResult.campaign.title}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAuditResult(null)}
                                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 inline-flex items-center justify-center shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                            auditResult.audit.risk_level === 'high'
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : auditResult.audit.risk_level === 'medium'
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}>
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>রিস্ক: {auditResult.audit.risk_level.toUpperCase()} — {auditResult.audit.verdict}</span>
                        </div>

                        <ul className="space-y-1.5 text-xs text-slate-700 list-disc list-inside">
                            {auditResult.audit.notes.map((n, i) => (
                                <li key={i}>{n}</li>
                            ))}
                        </ul>

                        {auditResult.audit.suggested_tags && (
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                                <strong>প্রস্তাবিত ট্যাগ:</strong> <span className="font-mono">{auditResult.audit.suggested_tags}</span>
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    handleStatusChange(auditResult.campaign.id, 'rejected');
                                    setAuditResult(null);
                                }}
                                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                            >
                                বাতিল করুন
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    handleStatusChange(auditResult.campaign.id, 'published');
                                    setAuditResult(null);
                                }}
                                className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold"
                            >
                                লাইভ অনুমোদন করুন
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
