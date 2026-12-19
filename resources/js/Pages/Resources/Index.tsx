import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { Search, Download, Lock, Layers } from 'lucide-react';

interface ResourceItem {
    id: number;
    title: string;
    title_bn?: string;
    category: string;
    preview_url?: string;
    file_format: string;
    file_size_kb: number;
    is_premium: boolean;
    price: string | number;
    downloads_count: number;
}

export default function ResourcesIndex({
    resources,
    filters,
}: {
    resources: { data?: ResourceItem[] };
    filters: { search: string; category: string; tier: string; sort: string };
}) {
    const { language } = useLanguage();
    const [search, setSearch] = useState(filters.search || '');
    const items = resources?.data || [];

    const applyFilter = (patch: Record<string, string>) => {
        router.get('/design-resources', { ...filters, search, ...patch }, { preserveScroll: true });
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

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'ডিজাইন রিসোর্স হাব' : 'Design Resources Hub'} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                                <Layers className="w-6 h-6 text-brand-600" />
                                <span>{language === 'bn' ? 'ডিজাইন রিসোর্স হাব' : 'Design Resources Hub'}</span>
                            </h1>
                            <p className="text-xs text-slate-500 mt-1">
                                Calligraphy, Typography, Vector, Logo, Icon ও PSD Template — Free ও PRO কালেকশন।
                            </p>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter({ search });
                            }}
                            className="flex gap-2 w-full sm:w-auto"
                        >
                            <div className="relative flex-1 sm:w-64">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Trending: Typography, Calligraphy, Logo..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border-slate-200 text-xs"
                                />
                            </div>
                            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">খুঁজুন</button>
                        </form>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex flex-wrap gap-1.5">
                            {categories.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => applyFilter({ category: c.id })}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                        filters.category === c.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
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
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase border ${
                                        filters.tier === tier ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-700 border-slate-200'
                                    }`}
                                >
                                    {tier}
                                </button>
                            ))}
                            <select
                                value={filters.sort}
                                onChange={(e) => applyFilter({ sort: e.target.value })}
                                className="rounded-xl border-slate-200 text-xs font-bold"
                            >
                                <option value="newest">Newest</option>
                                <option value="popular">Popular</option>
                                <option value="downloads">Downloads</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {items.map((item) => (
                        <div key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
                            <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                                <img src={item.preview_url || '/storage/frames/bangladesh-independence.png'} alt={item.title} className="w-full h-full object-contain p-4" />
                                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-bold uppercase">
                                    {item.category} · {item.file_format}
                                </span>
                                {item.is_premium && (
                                    <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1">
                                        <Lock className="w-3 h-3" /> PRO ৳{Math.round(Number(item.price))}
                                    </span>
                                )}
                            </div>
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900">{item.title_bn || item.title}</h3>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        {item.file_size_kb} KB · {item.downloads_count} ডাউনলোড
                                    </p>
                                </div>
                                <a
                                    href={`/design-resources/${item.id}/download`}
                                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>ডাউনলোড ({item.file_format})</span>
                                </a>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </MainLayout>
    );
}
