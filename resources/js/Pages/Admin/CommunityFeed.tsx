import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Camera,
    CheckCircle2,
    Eye,
    EyeOff,
    Heart,
    Search,
    Star,
    Trash2,
    Save,
    ExternalLink,
    X,
    CheckCheck,
    ShieldCheck,
} from 'lucide-react';

interface FeedItem {
    id: number;
    campaign_id: number;
    supporter_name: string;
    photo_url: string;
    status: 'published' | 'pending' | 'hidden' | string;
    likes_count: number;
    is_featured: boolean;
    campaign_title: string;
    campaign_slug: string;
    user_email?: string | null;
    created_at?: string;
}

interface Props {
    items: FeedItem[];
    stats: {
        total: number;
        published: number;
        pending: number;
        hidden: number;
        featured: number;
    };
    filters: {
        status: string;
        search: string;
    };
    feedSettings: {
        home_show_community_wall: boolean;
        require_showcase_approval: boolean;
        home_community_limit: number;
    };
}

export default function AdminCommunityFeed({ items = [], stats, filters, feedSettings }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [previewItem, setPreviewItem] = useState<FeedItem | null>(null);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    const allSelected = items.length > 0 && items.every((it) => selectedIds.includes(it.id));
    const toggleSelectAll = () => setSelectedIds(allSelected ? [] : items.map((it) => it.id));
    const toggleSelectOne = (id: number) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const runBulk = (action: 'publish' | 'hide' | 'feature' | 'delete') => {
        if (selectedIds.length === 0) return;
        if (action === 'delete' && !confirm(`নিশ্চিতভাবে নির্বাচিত ${selectedIds.length}টি ছবি ডিলিট করবেন?`)) return;
        router.post(
            '/admin/community-feed/bulk',
            { ids: selectedIds, action },
            { preserveScroll: true, onSuccess: () => setSelectedIds([]) }
        );
    };

    const settingsForm = useForm({
        home_show_community_wall: feedSettings.home_show_community_wall,
        require_showcase_approval: feedSettings.require_showcase_approval,
        home_community_limit: feedSettings.home_community_limit || 12,
    });

    const applyFilter = (nextStatus: string, nextSearch: string = search) => {
        router.get(
            '/admin/community-feed',
            { status: nextStatus, search: nextSearch },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.post('/admin/community-feed/settings', { preserveScroll: true });
    };

    return (
        <AdminLayout
            title="লাইভ কমিউনিটি ফিড মডারেশন"
            subtitle="হোমপেজের সাম্প্রতিক ফ্রেম ব্যবহারকারীদের ছবি অ্যাপ্রুভ, হাইড, ফিচার বা ডিলিট করুন"
        >
            <Head title="কমিউনিটি ফিড মডারেশন — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                        { label: 'মোট ছবি', val: stats.total, cls: 'text-slate-900' },
                        { label: 'প্রকাশিত', val: stats.published, cls: 'text-emerald-700' },
                        { label: 'অপেক্ষমাণ (Pending)', val: stats.pending, cls: 'text-amber-600' },
                        { label: 'ফিচার্ড (★)', val: stats.featured, cls: 'text-purple-700' },
                        { label: 'লুকানো (Hidden)', val: stats.hidden, cls: 'text-slate-500' },
                    ].map((s) => (
                        <div key={s.label} className="bg-white rounded-[20px] border border-emerald-100 shadow-card p-4">
                            <div className="text-[11px] font-bold text-slate-500">{s.label}</div>
                            <div className={`text-2xl font-black mt-1 ${s.cls}`}>{s.val}</div>
                        </div>
                    ))}
                </div>

                {/* Global Feed Control Bar */}
                <form
                    onSubmit={handleSaveSettings}
                    className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <label className="inline-flex items-center gap-2 font-extrabold text-slate-800 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.home_show_community_wall}
                                onChange={(e) => settingsForm.setData('home_show_community_wall', e.target.checked)}
                                className="rounded text-brand-600 focus:ring-brand-500"
                            />
                            <span>হোমপেজে কমিউনিটি ফিড দেখান</span>
                        </label>

                        <label className="inline-flex items-center gap-2 font-extrabold text-amber-900 cursor-pointer bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.require_showcase_approval}
                                onChange={(e) => settingsForm.setData('require_showcase_approval', e.target.checked)}
                                className="rounded text-amber-600 focus:ring-amber-500"
                            />
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                            <span>অ্যাডমিন অ্যাপ্রুভাল ছাড়া ছবি পাবলিশ হবে না</span>
                        </label>

                        <div className="inline-flex items-center gap-2">
                            <span className="font-bold text-slate-600">হোমপেজে সংখ্যা:</span>
                            <select
                                value={settingsForm.data.home_community_limit}
                                onChange={(e) => settingsForm.setData('home_community_limit', Number(e.target.value))}
                                className="rounded-xl border-slate-200 text-xs font-extrabold py-1"
                            >
                                <option value={6}>৬টি</option>
                                <option value={12}>১২টি (প্রস্তাবিত ★)</option>
                                <option value={18}>১৮টি</option>
                                <option value={24}>২৪টি</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {stats.pending > 0 && (
                            <button
                                type="button"
                                onClick={() => router.post('/admin/community-feed/approve-all', {}, { preserveScroll: true })}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-xs"
                            >
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>সব পেন্ডিং অ্যাপ্রুভ ({stats.pending})</span>
                            </button>
                        )}
                        <button
                            type="submit"
                            disabled={settingsForm.processing}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                        >
                            <Save className="w-3.5 h-3.5" />
                            <span>{settingsForm.processing ? 'সেভ হচ্ছে...' : 'সেটিংস সেভ'}</span>
                        </button>
                    </div>
                </form>

                {/* Filter Pills + Search */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1">
                        {[
                            { id: 'all', label: `সব (${stats.total})` },
                            { id: 'pending', label: `পেন্ডিং (${stats.pending})` },
                            { id: 'published', label: `প্রকাশিত (${stats.published})` },
                            { id: 'featured', label: `ফিচার্ড (${stats.featured})` },
                            { id: 'hidden', label: `লুকানো (${stats.hidden})` },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => applyFilter(tab.id)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                                    filters.status === tab.id ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 hover:bg-brand-50'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter(filters.status, search);
                        }}
                        className="relative w-full sm:w-64"
                    >
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="নাম বা ফ্রেম খুঁজুন..."
                            className="w-full pl-9 pr-3 py-1.5 rounded-full border-slate-200 text-xs"
                        />
                    </form>
                </div>

                {/* Gallery Grid */}
                {items.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-[18px] border border-emerald-100 px-4 py-2.5 text-xs">
                        <label className="inline-flex items-center gap-2 font-extrabold text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={toggleSelectAll}
                                className="rounded text-brand-600"
                            />
                            <span>সব নির্বাচন করুন ({selectedIds.length}/{items.length})</span>
                        </label>
                        {selectedIds.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button type="button" onClick={() => runBulk('publish')} className="px-3 py-1 rounded-full emerald-gradient text-white font-extrabold">
                                    ✓ প্রকাশ
                                </button>
                                <button type="button" onClick={() => runBulk('feature')} className="px-3 py-1 rounded-full bg-purple-100 text-purple-700 font-extrabold">
                                    ★ ফিচার
                                </button>
                                <button type="button" onClick={() => runBulk('hide')} className="px-3 py-1 rounded-full bg-slate-200 text-slate-700 font-extrabold">
                                    লুকান
                                </button>
                                <button type="button" onClick={() => runBulk('delete')} className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 font-extrabold">
                                    ডিলিট
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {items.length === 0 ? (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-14 text-center space-y-2">
                        <Camera className="w-10 h-10 mx-auto text-emerald-200" />
                        <p className="text-sm font-black text-slate-700">কোনো কমিউনিটি ছবি পাওয়া যায়নি</p>
                        <p className="text-xs text-slate-400">ইউজাররা ফ্রেম দিয়ে ছবি তৈরি করলে এখানে দেখাবে।</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                        {items.map((item) => (
                            <div
                                key={item.id}
                                className={`bg-white rounded-[20px] border shadow-card overflow-hidden flex flex-col justify-between group ${
                                    selectedIds.includes(item.id) ? 'border-brand-500 ring-2 ring-brand-500/25' : 'border-emerald-100'
                                }`}
                            >
                                <div className="relative aspect-square bg-slate-100 overflow-hidden">
                                    <label
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute top-2 right-2 z-10 w-6 h-6 rounded-lg bg-white/90 shadow-sm flex items-center justify-center cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.includes(item.id)}
                                            onChange={() => toggleSelectOne(item.id)}
                                            className="rounded text-brand-600"
                                        />
                                    </label>
                                    <img
                                        src={item.photo_url}
                                        alt={item.supporter_name}
                                        onClick={() => setPreviewItem(item)}
                                        className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                                        onError={(e) => {
                                            (e.currentTarget as HTMLImageElement).src = '/storage/frames/bangladesh-independence.png';
                                        }}
                                    />
                                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[9px] font-black shadow-xs ${
                                                item.status === 'published'
                                                    ? 'bg-emerald-600 text-white'
                                                    : item.status === 'pending'
                                                    ? 'bg-amber-500 text-white'
                                                    : 'bg-slate-700 text-white'
                                            }`}
                                        >
                                            {item.status === 'published' ? 'লাইভ' : item.status === 'pending' ? 'পেন্ডিং' : 'লুকানো'}
                                        </span>
                                        {item.is_featured && (
                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-purple-600 text-white shadow-xs">
                                                ★ ফিচার্ড
                                            </span>
                                        )}
                                    </div>
                                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold flex items-center gap-1">
                                        <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                                        <span>{item.likes_count}</span>
                                    </div>
                                </div>

                                <div className="p-3 space-y-2">
                                    <div className="min-w-0">
                                        <div className="text-xs font-extrabold text-slate-900 truncate">{item.supporter_name}</div>
                                        <div className="text-[10px] text-brand-700 font-semibold truncate">{item.campaign_title}</div>
                                        <div className="text-[9px] text-slate-400">{item.created_at}</div>
                                    </div>

                                    <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-emerald-50">
                                        {item.status !== 'published' ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(`/admin/community-feed/${item.id}/status`, { status: 'published' }, { preserveScroll: true })
                                                }
                                                className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold inline-flex items-center justify-center gap-1"
                                                title="প্রকাশ করুন"
                                            >
                                                <CheckCircle2 className="w-3 h-3" /> প্রকাশ
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(`/admin/community-feed/${item.id}/status`, { status: 'hidden' }, { preserveScroll: true })
                                                }
                                                className="flex-1 py-1 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-extrabold inline-flex items-center justify-center gap-1"
                                                title="লুকান"
                                            >
                                                <EyeOff className="w-3 h-3" /> হাইড
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => router.post(`/admin/community-feed/${item.id}/feature`, {}, { preserveScroll: true })}
                                            className={`p-1.5 rounded-lg border ${
                                                item.is_featured
                                                    ? 'bg-purple-600 text-white border-purple-600'
                                                    : 'bg-white text-slate-500 border-slate-200 hover:text-purple-600'
                                            }`}
                                            title="ফিচার টগল"
                                        >
                                            <Star className="w-3 h-3" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (confirm('এই ছবিটি কমিউনিটি ফিড থেকে স্থায়ীভাবে মুছে ফেলতে চান?')) {
                                                    router.delete(`/admin/community-feed/${item.id}`, { preserveScroll: true });
                                                }
                                            }}
                                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                                            title="ডিলিট করুন"
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Fullscreen Preview Modal */}
            {previewItem && (
                <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setPreviewItem(null)}>
                    <div
                        className="bg-white rounded-[26px] max-w-lg w-full overflow-hidden shadow-2xl border border-emerald-100"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3 emerald-gradient text-white flex items-center justify-between">
                            <div className="min-w-0">
                                <div className="text-xs font-black truncate">{previewItem.supporter_name}</div>
                                <div className="text-[10px] text-emerald-100 truncate">{previewItem.campaign_title}</div>
                            </div>
                            <button type="button" onClick={() => setPreviewItem(null)} className="p-1 rounded-full hover:bg-white/20">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="bg-slate-900 p-3 flex items-center justify-center max-h-[65vh]">
                            <img src={previewItem.photo_url} alt={previewItem.supporter_name} className="max-h-[60vh] w-auto object-contain rounded-xl" />
                        </div>
                        <div className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-slate-500">
                                {previewItem.created_at} {previewItem.user_email ? `· ${previewItem.user_email}` : ''}
                            </span>
                            {previewItem.campaign_slug && (
                                <Link
                                    href={`/campaigns/${previewItem.campaign_slug}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 font-extrabold border border-emerald-200"
                                >
                                    <span>ফ্রেম পেজ দেখুন</span>
                                    <ExternalLink className="w-3 h-3" />
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
