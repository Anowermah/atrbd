import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { 
    Star, Flame, Trash2, Eye, Edit, Search, 
    Filter, CheckCircle, Clock, AlertTriangle, XCircle, Save 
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

export default function AdminCampaigns({ 
    campaigns, 
    categories = [], 
    filters = {} 
}: { 
    campaigns: any; 
    categories: any[]; 
    filters: any; 
}) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [categoryId, setCategoryId] = useState(filters.category_id || '');
    const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});

    const handleSavePricing = (c: CampaignItem, isPremium: boolean, rawPrice: string | number) => {
        const numeric = isPremium ? Math.max(1, Number(rawPrice) || Number(c.price) || 30) : 0;
        setPriceDrafts((prev) => ({ ...prev, [c.id]: String(numeric) }));
        router.post(`/admin/campaigns/${c.id}/pricing`, { is_premium: isPremium, price: numeric }, { preserveScroll: true });
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search, status, category_id: categoryId });
    };

    const applyFilters = (newFilters: any) => {
        const query: Record<string, string> = {};
        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.status) query.status = newFilters.status;
        if (newFilters.category_id) query.category_id = newFilters.category_id;

        router.get('/admin/campaigns', query, { preserveState: true, preserveScroll: true });
    };

    const handleStatusChange = (id: number, newStatus: string) => {
        router.post(`/admin/campaigns/${id}/status`, { status: newStatus }, { preserveScroll: true });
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
        if (confirm(`Are you sure you want to delete campaign "${c.title}" as an administrator?`)) {
            router.delete(`/admin/campaigns/${c.id}`, { preserveScroll: true });
        }
    };

    const statusBadge = (st: string) => {
        switch (st) {
            case 'published':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-50 text-green-700 border border-green-200">Published</span>;
            case 'pending':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">Pending</span>;
            case 'draft':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">Draft</span>;
            case 'rejected':
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">Rejected</span>;
            default:
                return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-50 text-gray-500">{st}</span>;
        }
    };

    return (
        <AdminLayout
            title="ফ্রেম ও ক্যাম্পেইন ম্যানেজার"
            subtitle="কমিউনিটি ফ্রেম অনুমোদন, ফিচার, ট্রেন্ডিং এবং মডারেশন নিয়ন্ত্রণ করুন"
        >
            <Head title="ফ্রেম ও ক্যাম্পেইন - অ্যাডমিন ATRBD" />

            <div className="space-y-5">
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                    {/* Responsive Filters bar */}
                    <form onSubmit={handleSearch} className="flex flex-col lg:flex-row gap-2.5 lg:items-center justify-between pb-3 border-b border-emerald-50">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2 w-full lg:w-auto">
                            <div className="relative w-full sm:col-span-2 lg:w-64">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="ফ্রেমের নাম বা স্লাগ খুঁজুন..."
                                    className="w-full text-xs pl-9 pr-3.5 py-2 rounded-xl border border-emerald-200 focus:border-brand-500 focus:ring-brand-500"
                                />
                            </div>

                            <select
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilters({ search, status: e.target.value, category_id: categoryId });
                                }}
                                className="text-xs p-2 rounded-xl border-emerald-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="">সব স্ট্যাটাস</option>
                                <option value="published">Published (লাইভ)</option>
                                <option value="pending">Pending (পেন্ডিং)</option>
                                <option value="draft">Draft (খসড়া)</option>
                                <option value="rejected">Rejected (বাতিল)</option>
                            </select>

                            <select
                                value={categoryId}
                                onChange={(e) => {
                                    setCategoryId(e.target.value);
                                    applyFilters({ search, status, category_id: e.target.value });
                                }}
                                className="text-xs p-2 rounded-xl border-emerald-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="">সব ক্যাটাগরি</option>
                                {categories.map((cat: any) => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </select>

                            <button
                                type="submit"
                                className="px-4 py-2 emerald-gradient hover:opacity-95 text-white rounded-xl text-xs font-extrabold transition-all sm:col-span-2 lg:col-span-1 shadow-xs"
                            >
                                ফিল্টার
                            </button>
                        </div>

                        <span className="text-xs text-slate-500 font-semibold">
                            মোট ফ্রেম: <strong className="text-slate-900 font-black">{campaigns.total ?? campaigns.data?.length ?? 0}</strong>
                        </span>
                    </form>

                    {/* MOBILE CARD VIEW (Phone screens - bKash / clean app style) */}
                    <div className="block md:hidden space-y-3">
                        {campaigns.data?.map((c: CampaignItem) => (
                            <div key={c.id} className="p-3.5 bg-slate-50/70 rounded-2xl border border-slate-200/70 space-y-3 shadow-2xs">
                                <div className="flex items-start gap-3">
                                    <img 
                                        src={c.frame_url} 
                                        alt="" 
                                        className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200/80 p-0.5 shrink-0" 
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="font-bold text-slate-900 block truncate text-xs">{c.title}</span>
                                            {statusBadge(c.status)}
                                        </div>
                                        <span className="text-[10px] text-slate-400 font-mono truncate block mt-0.5">/campaigns/{c.slug}</span>
                                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                                            <span className="truncate">By {c.creator?.name || 'Unknown'}</span>
                                            <span>•</span>
                                            <span className="font-semibold text-slate-700 shrink-0">{(c.supporters_count ?? 0).toLocaleString()} users</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Status & Quick Toggles */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            onClick={() => handleToggleFeature(c.id)}
                                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                                                c.is_featured ? 'bg-purple-100 text-purple-700 border border-purple-200' : 'bg-white text-slate-500 border border-slate-200'
                                            }`}
                                        >
                                            ★ Featured
                                        </button>
                                        <button
                                            onClick={() => handleToggleTrending(c.id)}
                                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                                                c.is_trending ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-white text-slate-500 border border-slate-200'
                                            }`}
                                        >
                                            🔥 Trending
                                        </button>
                                        <button
                                            onClick={() => handleTogglePin(c.id)}
                                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                                                c.is_pinned ? 'bg-emerald-600 text-white border border-emerald-600' : 'bg-white text-slate-500 border border-slate-200'
                                            }`}
                                            title="হোমপেজের ১ নম্বরে পিন করুন"
                                        >
                                            📌 {c.is_pinned ? 'Pinned' : 'Pin'}
                                        </button>
                                    </div>

                                    <select
                                        value={c.status}
                                        onChange={(e) => handleStatusChange(c.id, e.target.value)}
                                        className="text-xs py-1 px-2 rounded-lg border-slate-200 bg-white font-medium"
                                    >
                                        <option value="published">Published</option>
                                        <option value="pending">Pending</option>
                                        <option value="draft">Draft</option>
                                        <option value="rejected">Rejected</option>
                                    </select>
                                </div>

                                {/* Pricing Control (Mobile) */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                                    <button
                                        type="button"
                                        onClick={() => handleSavePricing(c, !c.is_premium, priceDrafts[c.id] ?? c.price ?? 30)}
                                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                                            c.is_premium ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-slate-200'
                                        }`}
                                    >
                                        {c.is_premium ? 'PRO (পেইড)' : 'Free (ফ্রি)'}
                                    </button>
                                    <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-0.5">
                                        <span className="text-[11px] font-bold text-slate-500">৳</span>
                                        <input
                                            type="number"
                                            min={0}
                                            max={50000}
                                            value={priceDrafts[c.id] ?? String(Math.round(Number(c.price || 0)))}
                                            onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                            className="w-16 border-0 bg-transparent p-0.5 text-xs font-black text-slate-900 focus:ring-0"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const v = Number(priceDrafts[c.id] ?? c.price ?? 0);
                                                handleSavePricing(c, v > 0, v);
                                            }}
                                            className="px-2 py-0.5 rounded bg-brand-600 text-white text-[10px] font-extrabold inline-flex items-center gap-0.5"
                                        >
                                            <Save className="w-3 h-3" /> সেভ
                                        </button>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center justify-end gap-1.5 pt-1">
                                    <Link
                                        href={`/campaigns/${c.slug}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 bg-white border border-slate-200/80 rounded-xl hover:text-brand-600"
                                        target="_blank"
                                    >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>View</span>
                                    </Link>
                                    <Link
                                        href={`/campaigns/${c.id}/edit`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 bg-white border border-slate-200/80 rounded-xl hover:text-purple-600"
                                    >
                                        <Edit className="w-3.5 h-3.5" />
                                        <span>Edit</span>
                                    </Link>
                                    <button
                                        onClick={() => handleDelete(c)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-rose-600 bg-white border border-rose-200 rounded-xl hover:bg-rose-50"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete</span>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* DESKTOP TABLE VIEW */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-xs text-slate-600">
                            <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                                <tr>
                                    <th className="p-3">Campaign</th>
                                    <th className="p-3">Creator</th>
                                    <th className="p-3">Category</th>
                                    <th className="p-3">Supporters</th>
                                    <th className="p-3">মূল্য (PRO/Free)</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3">Curate</th>
                                    <th className="p-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {campaigns.data?.map((c: CampaignItem) => (
                                    <tr key={c.id} className="hover:bg-slate-50/50">
                                        <td className="p-3 flex items-center gap-3">
                                            <img 
                                                src={c.frame_url} 
                                                alt="" 
                                                className="w-10 h-10 rounded-lg object-contain bg-slate-50 border p-0.5 shrink-0" 
                                            />
                                            <div className="min-w-0 max-w-xs">
                                                <span className="font-bold text-slate-900 block truncate">{c.title}</span>
                                                <span className="text-[10px] text-slate-400 font-mono truncate block">/campaigns/{c.slug}</span>
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            <span className="font-semibold text-slate-800 block">{c.creator?.name || 'Unknown'}</span>
                                            <span className="text-[10px] text-slate-400 block">{c.creator?.email}</span>
                                        </td>
                                        <td className="p-3 font-medium text-slate-700">
                                            {c.category?.name || 'Uncategorized'}
                                        </td>
                                        <td className="p-3 font-bold text-slate-900">
                                            {(c.supporters_count ?? 0).toLocaleString()}
                                        </td>
                                        <td className="p-3 whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSavePricing(c, !c.is_premium, priceDrafts[c.id] ?? c.price ?? 30)}
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                                        c.is_premium ? 'bg-purple-600 text-white border-purple-600' : 'bg-slate-100 text-slate-600 border-slate-200'
                                                    }`}
                                                >
                                                    {c.is_premium ? 'PRO' : 'Free'}
                                                </button>
                                                <div className="inline-flex items-center gap-0.5 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-0.5">
                                                    <span className="text-[10px] font-bold text-slate-500">৳</span>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={50000}
                                                        value={priceDrafts[c.id] ?? String(Math.round(Number(c.price || 0)))}
                                                        onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                                        className="w-14 border-0 bg-transparent p-0 text-[11px] font-black text-slate-900 focus:ring-0"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const v = Number(priceDrafts[c.id] ?? c.price ?? 0);
                                                            handleSavePricing(c, v > 0, v);
                                                        }}
                                                        className="p-1 rounded bg-brand-600 hover:bg-brand-700 text-white"
                                                        title="দাম সেভ করুন"
                                                    >
                                                        <Save className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            <select
                                                value={c.status}
                                                onChange={(e) => handleStatusChange(c.id, e.target.value)}
                                                className="text-xs p-1 rounded-lg border-slate-200 font-semibold bg-white"
                                            >
                                                <option value="published">Published</option>
                                                <option value="pending">Pending</option>
                                                <option value="draft">Draft</option>
                                                <option value="rejected">Rejected</option>
                                            </select>
                                        </td>
                                        <td className="p-3 space-x-1.5 whitespace-nowrap">
                                            <button
                                                onClick={() => handleToggleFeature(c.id)}
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${
                                                    c.is_featured ? 'bg-purple-100 text-purple-700 border border-purple-200' : 'bg-slate-100 text-slate-400'
                                                }`}
                                            >
                                                ★ Featured
                                            </button>
                                            <button
                                                onClick={() => handleToggleTrending(c.id)}
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${
                                                    c.is_trending ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-slate-100 text-slate-400'
                                                }`}
                                            >
                                                🔥 Trending
                                            </button>
                                            <button
                                                onClick={() => handleTogglePin(c.id)}
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${
                                                    c.is_pinned ? 'bg-emerald-600 text-white border border-emerald-600' : 'bg-slate-100 text-slate-400'
                                                }`}
                                                title="হোমপেজের ১ নম্বরে পিন করুন"
                                            >
                                                📌 Pin
                                            </button>
                                        </td>
                                        <td className="p-3 text-right space-x-1 whitespace-nowrap">
                                            <Link
                                                href={`/campaigns/${c.slug}`}
                                                className="p-1.5 text-slate-400 hover:text-purple-600 rounded-lg inline-block"
                                                title="View Public Page"
                                                target="_blank"
                                            >
                                                <Eye className="w-4 h-4" />
                                            </Link>
                                            <Link
                                                href={`/campaigns/${c.id}/edit`}
                                                className="p-1.5 text-slate-400 hover:text-purple-600 rounded-lg inline-block"
                                                title="Edit Campaign"
                                            >
                                                <Edit className="w-4 h-4" />
                                            </Link>
                                            <button
                                                onClick={() => handleDelete(c)}
                                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                                                title="Delete Campaign"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {campaigns.links && campaigns.links.length > 3 && (
                        <div className="flex items-center justify-center gap-1 pt-4 border-t border-gray-100">
                            {campaigns.links.map((link: any, idx: number) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                                        link.active 
                                            ? 'bg-purple-600 text-white font-bold' 
                                            : link.url 
                                                ? 'text-gray-600 hover:bg-gray-100' 
                                                : 'text-gray-300 pointer-events-none'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
