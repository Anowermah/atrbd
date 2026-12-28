import React from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Radio, Plus, Trash2, RefreshCw, RotateCcw, Save, ExternalLink } from 'lucide-react';

interface MonitorSource {
    id: string;
    name: string;
    url: string;
    category: string;
    enabled: boolean;
}

interface Props {
    config: {
        news_monitor_enabled: boolean;
        news_monitor_cache_minutes: number;
        news_monitor_max_items: number;
    };
    sources: MonitorSource[];
}

export default function AdminNewsMonitor({ config, sources = [] }: Props) {
    const settingsForm = useForm({
        news_monitor_enabled: config.news_monitor_enabled,
        news_monitor_cache_minutes: config.news_monitor_cache_minutes || 5,
        news_monitor_max_items: config.news_monitor_max_items || 80,
    });

    const addForm = useForm({
        name: '',
        url: '',
        category: 'জাতীয়',
    });

    const saveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.post('/admin/news-monitor/settings', { preserveScroll: true });
    };

    const addSource = (e: React.FormEvent) => {
        e.preventDefault();
        addForm.post('/admin/news-monitor/sources', {
            preserveScroll: true,
            onSuccess: () => addForm.reset('name', 'url'),
        });
    };

    return (
        <AdminLayout
            title="নিউজরুম লাইভ মনিটর কন্ট্রোল"
            subtitle="RSS নিউজ সোর্স, ক্যাশ সময় ও মাস্টার সুইচ নিয়ন্ত্রণ"
            actions={
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => router.post('/admin/news-monitor/clear-cache', {}, { preserveScroll: true })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-emerald-200 text-brand-700 text-xs font-extrabold hover:bg-emerald-50"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>ক্যাশ রিফ্রেশ</span>
                    </button>
                    <Link
                        href="/monitor"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold"
                    >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>লাইভ পেজ</span>
                    </Link>
                </div>
            }
        >
            <Head title="নিউজরুম মনিটর কন্ট্রোল | Super Admin" />

            <div className="space-y-5">
                {/* Master Settings */}
                <form
                    onSubmit={saveSettings}
                    className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4 text-xs"
                >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                        <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 cursor-pointer">
                            <div>
                                <div className="font-black text-slate-900">লাইভ মনিটর চালু</div>
                                <div className="text-[11px] text-slate-500">/monitor পেজ এক্সেস</div>
                            </div>
                            <input
                                type="checkbox"
                                checked={settingsForm.data.news_monitor_enabled}
                                onChange={(e) => settingsForm.setData('news_monitor_enabled', e.target.checked)}
                                className="rounded text-brand-600"
                            />
                        </label>

                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">ক্যাশ সময় (মিনিট)</label>
                            <input
                                type="number"
                                min={1}
                                max={60}
                                value={settingsForm.data.news_monitor_cache_minutes}
                                onChange={(e) => settingsForm.setData('news_monitor_cache_minutes', Number(e.target.value))}
                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                            />
                        </div>

                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">সর্বোচ্চ খবর সংখ্যা</label>
                            <input
                                type="number"
                                min={20}
                                max={200}
                                value={settingsForm.data.news_monitor_max_items}
                                onChange={(e) => settingsForm.setData('news_monitor_max_items', Number(e.target.value))}
                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={settingsForm.processing}
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm shrink-0"
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>সেভ করুন</span>
                    </button>
                </form>

                {/* Add New RSS Source */}
                <form
                    onSubmit={addSource}
                    className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3 text-xs"
                >
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <Plus className="w-4 h-4 text-brand-600" /> নতুন RSS নিউজ সোর্স যোগ করুন
                        </h3>
                        <button
                            type="button"
                            onClick={() => router.post('/admin/news-monitor/reset-defaults', {}, { preserveScroll: true })}
                            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-slate-500 hover:text-brand-700"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>ডিফল্ট ১৫টি রিস্টোর</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <input
                            type="text"
                            required
                            value={addForm.data.name}
                            onChange={(e) => addForm.setData('name', e.target.value)}
                            placeholder="পত্রিকার নাম (যেমন: মানবজমিন)"
                            className="rounded-2xl border-slate-200 text-xs font-bold"
                        />
                        <input
                            type="url"
                            required
                            value={addForm.data.url}
                            onChange={(e) => addForm.setData('url', e.target.value)}
                            placeholder="https://example.com/rss.xml"
                            className="md:col-span-2 rounded-2xl border-slate-200 font-mono text-xs"
                        />
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={addForm.data.category}
                                onChange={(e) => addForm.setData('category', e.target.value)}
                                placeholder="ক্যাটাগরি"
                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                            />
                            <button
                                type="submit"
                                disabled={addForm.processing}
                                className="px-4 py-2 rounded-2xl emerald-gradient text-white text-xs font-extrabold shrink-0"
                            >
                                যোগ
                            </button>
                        </div>
                    </div>
                    {addForm.errors.url && <p className="text-xs font-bold text-rose-600">{addForm.errors.url}</p>}
                </form>

                {/* Sources List */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-emerald-50 flex items-center justify-between">
                        <span className="text-xs font-black text-slate-900 flex items-center gap-2">
                            <Radio className="w-4 h-4 text-brand-600" />
                            যুক্ত সোর্স ({sources.length}টি)
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                            সক্রিয়: {sources.filter((s) => s.enabled).length}টি
                        </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {sources.map((src) => (
                            <div key={src.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div className="min-w-0">
                                    <div className="font-black text-slate-900 flex items-center gap-2">
                                        <span>{src.name}</span>
                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-extrabold">
                                            {src.category}
                                        </span>
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-400 truncate max-w-md">{src.url}</div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => router.post(`/admin/news-monitor/sources/${src.id}/toggle`, {}, { preserveScroll: true })}
                                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                                            src.enabled ? 'emerald-gradient text-white' : 'bg-slate-200 text-slate-600'
                                        }`}
                                    >
                                        {src.enabled ? 'চালু' : 'বন্ধ'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.delete(`/admin/news-monitor/sources/${src.id}`, { preserveScroll: true })}
                                        className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50"
                                        title="ডিলিট"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
