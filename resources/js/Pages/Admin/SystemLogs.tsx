import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Activity,
    Trash2,
    RefreshCw,
    Database,
    CheckCircle2,
    AlertTriangle,
    HardDrive,
    Terminal,
} from 'lucide-react';

interface SystemLogsProps {
    health: {
        php: string;
        laravel: string;
        env: string;
        debug: boolean;
        gd: boolean;
        ffmpeg: boolean;
        disk_free_gb: number | null;
        log_size_kb: number;
        missing_tables: string[];
        cron: { state: string; label: string; minutes_ago: number | null };
    };
    logLines: string[];
}

export default function SystemLogs({ health, logLines = [] }: SystemLogsProps) {
    const [filter, setFilter] = useState<'all' | 'error'>('all');
    const [busy, setBusy] = useState(false);

    const visibleLines =
        filter === 'error'
            ? logLines.filter((l) => /ERROR|CRITICAL|Exception|local\.ERROR|production\.ERROR/i.test(l))
            : logLines;

    const clearCache = () => {
        setBusy(true);
        router.post('/admin/clear-cache', {}, { preserveScroll: true, onFinish: () => setBusy(false) });
    };

    const clearLog = () => {
        if (!confirm('laravel.log পরিষ্কার করবেন?')) return;
        setBusy(true);
        router.post('/admin/system-logs/clear', {}, { preserveScroll: true, onFinish: () => setBusy(false) });
    };

    return (
        <AdminLayout
            title="সিস্টেম ও লগ"
            actions={
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={clearCache}
                        className="px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-xs font-extrabold inline-flex items-center gap-1"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> ক্যাশ ক্লিয়ার
                    </button>
                    <a
                        href="/admin/backup/sql"
                        className="px-3 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1"
                    >
                        <Database className="w-3.5 h-3.5" /> SQL ব্যাকআপ
                    </a>
                </div>
            }
        >
            <Head title="সিস্টেম ও লগ — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Compact Health Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                        { label: 'PHP / Laravel', value: `${health.php} · v${health.laravel}`, ok: true },
                        { label: 'মোড', value: health.debug ? 'DEBUG ON' : health.env.toUpperCase(), ok: !health.debug },
                        { label: 'GD / FFmpeg', value: `${health.gd ? 'GD ✓' : 'GD ✗'} · ${health.ffmpeg ? 'FFmpeg ✓' : 'FFmpeg ✗'}`, ok: health.gd },
                        { label: 'ক্রন স্ট্যাটাস', value: health.cron?.label || 'অজানা', ok: health.cron?.state === 'healthy' },
                        { label: 'ফ্রি ডিস্ক', value: health.disk_free_gb !== null ? `${health.disk_free_gb} GB` : '—', ok: true },
                        { label: 'লগ সাইজ', value: `${health.log_size_kb} KB`, ok: health.log_size_kb < 20480 },
                    ].map((card) => (
                        <div key={card.label} className="bg-white rounded-2xl border border-emerald-100 p-3.5 shadow-2xs">
                            <div className="text-[10px] font-bold text-slate-400 flex items-center justify-between">
                                <span>{card.label}</span>
                                {card.ok ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                                )}
                            </div>
                            <div className="text-xs font-black text-slate-900 mt-1 truncate">{card.value}</div>
                        </div>
                    ))}
                </div>

                {health.missing_tables.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-bold flex items-center gap-2">
                        <HardDrive className="w-4 h-4 shrink-0" />
                        <span>অনুপস্থিত টেবিল: {health.missing_tables.join(', ')}</span>
                    </div>
                )}

                {/* Minimal Error Log Viewer */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                            <Terminal className="w-4 h-4 text-brand-600" />
                            <span>সর্বশেষ লগ ({visibleLines.length} লাইন)</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="inline-flex bg-slate-100 p-0.5 rounded-full text-[11px] font-bold">
                                <button
                                    type="button"
                                    onClick={() => setFilter('all')}
                                    className={`px-3 py-1 rounded-full ${filter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
                                >
                                    সব
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFilter('error')}
                                    className={`px-3 py-1 rounded-full ${filter === 'error' ? 'bg-rose-600 text-white' : 'text-slate-500'}`}
                                >
                                    শুধু এরর
                                </button>
                            </div>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={clearLog}
                                className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-extrabold inline-flex items-center gap-1"
                            >
                                <Trash2 className="w-3 h-3" /> লগ মুছুন
                            </button>
                        </div>
                    </div>
                    <div className="p-4 bg-slate-950 text-emerald-200 font-mono text-[11px] leading-relaxed max-h-[32rem] overflow-auto">
                        {visibleLines.length === 0 ? (
                            <div className="text-slate-400 text-center py-8 flex items-center justify-center gap-2">
                                <Activity className="w-4 h-4 text-emerald-400" /> কোনো এরর লগ নেই ✓
                            </div>
                        ) : (
                            visibleLines.map((line, i) => (
                                <div
                                    key={i}
                                    className={`whitespace-pre-wrap break-all py-0.5 ${
                                        /ERROR|CRITICAL|Exception/i.test(line) ? 'text-rose-300' : 'text-slate-300'
                                    }`}
                                >
                                    {line}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
