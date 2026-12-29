import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import { useLanguage } from '@/Context/LanguageContext';
import { profileHref } from '@/lib/profileUrl';
import PaymentGatewaySelector, { buildGatewayOptions, GatewayId, resolveDefaultGateway } from '@/Components/PaymentGatewaySelector';
import { Search, Download, Lock, Layers, Upload, ShoppingCart, CheckCircle2, X } from 'lucide-react';

interface ResourceItem {
    id: number;
    user_id?: number;
    title: string;
    title_bn?: string;
    slug?: string;
    category: string;
    preview_url?: string;
    file_format: string;
    file_size_kb: number;
    is_premium: boolean;
    price: string | number;
    downloads_count: number;
    creator?: { id: number; name: string; username?: string | null; is_verified?: boolean } | null;
}

export default function ResourcesIndex({
    resources,
    purchasedResourceIds = [],
    enabledGateways = { bkash: true, wallet: true },
    canUploadResources = false,
    filters,
}: {
    resources: { data?: ResourceItem[] };
    purchasedResourceIds?: number[];
    enabledGateways?: Record<string, boolean>;
    canUploadResources?: boolean;
    canSellPaid?: boolean;
    filters: { search: string; category: string; tier: string; sort: string };
}) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const { language } = useLanguage();
    const currentUser = auth?.user;
    const gatewayOptions = buildGatewayOptions({
        platformSettings: platform_settings,
        enabledOverrides: enabledGateways,
        includeWallet: Boolean(currentUser),
        walletBalance: Number(currentUser?.wallet_balance || 0),
    });
    const safeFilters = filters && typeof filters === 'object' && !Array.isArray(filters)
        ? filters
        : { search: '', category: '', tier: '', sort: 'newest' };
    const [search, setSearch] = useState(typeof safeFilters.search === 'string' ? safeFilters.search : '');
    const [buyingItem, setBuyingItem] = useState<ResourceItem | null>(null);
    const [selectedGateway, setSelectedGateway] = useState<GatewayId>(() => resolveDefaultGateway(gatewayOptions));
    const [checkingOut, setCheckingOut] = useState(false);

    const items = resources?.data || [];
    const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

    const applyFilter = (patch: Record<string, string>) => {
        router.get('/design-resources', { ...safeFilters, search, ...patch }, { preserveScroll: true });
    };

    const categories = [
        { id: 'all', label: 'সব' },
        { id: 'calligraphy', label: 'Calligraphy' },
        { id: 'typography', label: 'Typography' },
        { id: 'vector', label: 'Vector' },
        { id: 'logo', label: 'Logo' },
        { id: 'icon', label: 'Icon' },
        { id: 'psd', label: 'PSD Template' },
    ];

    const canDownload = (item: ResourceItem): boolean => {
        if (!item.is_premium || Number(item.price || 0) <= 0) return true;
        if (!currentUser) return false;
        if (isAdmin || Number(currentUser.id) === Number(item.user_id)) return true;
        return purchasedResourceIds.includes(item.id);
    };

    const enabledGatewaysList = gatewayOptions.filter((g) => g.enabled);

    const handlePurchase = () => {
        if (!buyingItem) return;
        if (!currentUser) {
            router.visit('/login?redirect=/design-resources');
            return;
        }
        if (enabledGatewaysList.length === 0) return;
        setCheckingOut(true);
        router.post(
            '/checkout',
            {
                item_type: 'resource',
                item_id: buyingItem.id,
                gateway: selectedGateway,
            },
            {
                onFinish: () => setCheckingOut(false),
            }
        );
    };

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'ডিজাইন রিসোর্স হাব' : 'Design Resources Hub'} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {flash?.error && (
                    <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                        {flash.error}
                    </div>
                )}
                {flash?.success && (
                    <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                        {flash.success}
                    </div>
                )}

                <div className="bg-white rounded-[24px] border border-emerald-100 p-6 sm:p-8 shadow-card space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                                <Layers className="w-6 h-6 text-brand-600" />
                                <span>{language === 'bn' ? 'ডিজাইন রিসোর্স হাব' : 'Design Resources Hub'}</span>
                            </h1>
                            <p className="text-xs text-slate-500 mt-1">
                                Calligraphy, Typography, Vector, Logo, Icon ও PSD Template — Free ও PRO কালেকশন।
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilter({ search });
                                }}
                                className="flex gap-2 flex-1 sm:flex-initial"
                            >
                                <div className="relative flex-1 sm:w-60">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Typography, Calligraphy, PSD..."
                                        className="w-full pl-9 pr-3 py-2 rounded-full border-emerald-200 text-xs focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                                <button type="submit" className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                    খুঁজুন
                                </button>
                            </form>

                            {currentUser ? (
                                canUploadResources && (
                                    <Link
                                        href="/creator/studio"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold"
                                    >
                                        <Upload className="w-3.5 h-3.5" />
                                        <span>ডিজাইন আপলোড করুন</span>
                                    </Link>
                                )
                            ) : (
                                <Link
                                    href="/login"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>ক্রিয়েটর হিসেবে আপলোড</span>
                                </Link>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-50">
                        <div className="flex flex-wrap gap-1.5">
                            {categories.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => applyFilter({ category: c.id })}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                        filters.category === c.id
                                            ? 'emerald-gradient text-white border-brand-600'
                                            : 'bg-brand-50/50 text-slate-700 border-emerald-100 hover:bg-brand-50'
                                    }`}
                                >
                                    {c.label}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-2">
                            {(['all', 'free', 'pro'] as const).map((tier) => (
                                <button
                                    key={tier}
                                    type="button"
                                    onClick={() => applyFilter({ tier })}
                                    className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase border ${
                                        filters.tier === tier
                                            ? 'emerald-gradient text-white border-brand-600'
                                            : 'bg-white text-slate-700 border-emerald-200'
                                    }`}
                                >
                                    {tier}
                                </button>
                            ))}
                            <select
                                value={typeof safeFilters.sort === 'string' ? safeFilters.sort : 'newest'}
                                onChange={(e) => applyFilter({ sort: e.target.value })}
                                className="rounded-full border-emerald-200 text-xs font-bold"
                            >
                                <option value="newest">নতুন</option>
                                <option value="popular">জনপ্রিয়</option>
                                <option value="downloads">সর্বাধিক ডাউনলোড</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map((item) => {
                        const unlocked = canDownload(item);
                        return (
                            <div key={item.id} className="bg-white rounded-[22px] border border-emerald-100 overflow-hidden shadow-card hover:shadow-card-hover transition-all flex flex-col">
                                <Link href={item.slug ? `/design-resources/${item.slug}` : '/design-resources'} className="aspect-[16/10] bg-brand-50/40 relative overflow-hidden block">
                                    <img
                                        src={item.preview_url || '/storage/frames/bangladesh-independence.png'}
                                        alt={item.title_bn || item.title}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-contain p-4"
                                    />
                                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-bold uppercase">
                                        {item.category} · {item.file_format}
                                    </span>
                                    {item.is_premium ? (
                                        <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1">
                                            {unlocked ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                            {unlocked ? 'আনলকড' : `PRO ৳${Math.round(Number(item.price))}`}
                                        </span>
                                    ) : (
                                        <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                                            FREE
                                        </span>
                                    )}
                                </Link>
                                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                    <div>
                                        <Link href={item.slug ? `/design-resources/${item.slug}` : '/design-resources'} className="hover:text-brand-700 transition-colors">
                                            <h3 className="text-sm font-black text-slate-900">{item.title_bn || item.title}</h3>
                                        </Link>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {item.creator?.name ? (
                                                <>
                                                    ক্রিয়েটর:{' '}
                                                    {profileHref(item.creator) ? (
                                                        <Link href={profileHref(item.creator)!} className="font-bold text-brand-700 hover:underline">
                                                            {item.creator.name}
                                                        </Link>
                                                    ) : (
                                                        item.creator.name
                                                    )}
                                                    {' · '}
                                                </>
                                            ) : null}
                                            {item.file_size_kb} KB · {item.downloads_count} ডাউনলোড
                                        </p>
                                    </div>

                                    {unlocked ? (
                                        <a
                                            href={`/design-resources/${item.id}/download`}
                                            className="w-full py-2.5 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>ডাউনলোড ({item.file_format})</span>
                                        </a>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!currentUser) {
                                                    router.visit('/login?redirect=/design-resources');
                                                    return;
                                                }
                                                setBuyingItem(item);
                                            }}
                                            className="w-full py-2.5 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                                        >
                                            <ShoppingCart className="w-3.5 h-3.5" />
                                            <span>কিনুন (৳{Math.round(Number(item.price))})</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Paid Resource Checkout Modal */}
            {buyingItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
                    <div className="bg-white rounded-[26px] max-w-md w-full p-6 border border-emerald-100 shadow-2xl space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                    প্রিমিয়াম ডিজাইন ক্রয়
                                </span>
                                <h3 className="text-base font-black text-slate-900 mt-1.5">{buyingItem.title_bn || buyingItem.title}</h3>
                                <p className="text-xs text-slate-500">
                                    ফরম্যাট: {buyingItem.file_format} · মূল্য: <strong className="text-brand-700">৳{Math.round(Number(buyingItem.price))}</strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBuyingItem(null)}
                                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-2">
                            <label className="block text-xs font-extrabold text-slate-700">পেমেন্ট মাধ্যম নির্বাচন করুন:</label>
                            <PaymentGatewaySelector
                                options={gatewayOptions}
                                value={selectedGateway}
                                onChange={setSelectedGateway}
                                variant="list"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setBuyingItem(null)}
                                className="px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold"
                            >
                                বাতিল
                            </button>
                            <button
                                type="button"
                                disabled={checkingOut || enabledGatewaysList.length === 0}
                                onClick={handlePurchase}
                                className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-60"
                            >
                                {checkingOut ? 'প্রসেস হচ্ছে...' : `৳${Math.round(Number(buyingItem.price))} পরিশোধ করুন`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-4">
                <AdSlot slot="resources_hub" className="my-2" />
            </div>
        </MainLayout>
    );
}
