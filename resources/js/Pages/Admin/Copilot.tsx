import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { ShieldCheck, Sparkles, CheckCircle2, Clock, XCircle, AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';

interface AuditLog {
    id: number;
    prompt: string;
    action_key: string;
    action_type: string;
    status: string;
    result_summary?: string | null;
    engine: string;
    user_name: string;
    created_at?: string;
}

interface Props {
    logs: AuditLog[];
}

export default function AdminCopilotPage({ logs = [] }: Props) {
    const statusBadge = (status: string) => {
        switch (status) {
            case 'confirmed':
            case 'executed':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> {status === 'confirmed' ? 'অনুমোদিত' : 'সম্পন্ন'}
                    </span>
                );
            case 'pending_confirm':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                        <Clock className="w-3 h-3" /> অনুমোদন বাকি
                    </span>
                );
            case 'reverted':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold">
                        <RotateCcw className="w-3 h-3" /> Undo হয়েছে
                    </span>
                );
            case 'cancelled':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">
                        <XCircle className="w-3 h-3" /> বাতিল
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> ব্যর্থ
                    </span>
                );
        }
    };

    return (
        <AdminLayout
            title="Super Admin AI Copilot"
            subtitle="নিরাপদ কমান্ড অডিট লগ — নিচে ডানদিকে Admin Copilot বাটন থেকে সরাসরি কমান্ড দিন"
        >
            <Head title="Super Admin AI Copilot | ATRBD" />

            <div className="space-y-6">
                <div className="rounded-[24px] bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" /> ধাপ ১ ও ২ — শুধুমাত্র Super Admin (`Alt+A`)
                        </div>
                        <h2 className="text-xl font-black flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-amber-300 fill-amber-300" />
                            <span>নিরাপদ অ্যাকশন ও রিপোর্ট হাব</span>
                        </h2>
                        <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                            কোনো কাঁচা SQL বা গোপন API Key এক্সপোজ করা হয় না। পরিবর্তনমূলক কাজগুলো (ক্যাশ ক্লিয়ার, মেইনটেন্যান্স মোড) সবসময় আপনার অনুমোদন কার্ডের মাধ্যমে সম্পন্ন হয়।
                        </p>
                    </div>
                    <Link
                        href="/admin/ai"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-slate-900 text-xs font-extrabold shrink-0"
                    >
                        <span>AI সেটিংস</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                    <h3 className="text-sm font-black text-slate-900">সাম্প্রতিক Copilot অডিট লগ ({logs.length})</h3>
                    {logs.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                            এখনো কোনো Copilot কমান্ড চালানো হয়নি। নিচে ডানদিকের <strong>Admin Copilot</strong> বাটনে ক্লিক করে শুরু করুন।
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {logs.map((l) => (
                                <div key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                    <div className="space-y-0.5 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-black text-slate-900">{l.prompt}</span>
                                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[11px]">
                                                {l.action_key}
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 text-[11px] font-bold">
                                                {l.engine}
                                            </span>
                                        </div>
                                        {l.result_summary && (
                                            <p className="text-[11px] text-slate-500 truncate max-w-2xl">{l.result_summary}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2.5 shrink-0">
                                        {statusBadge(l.status)}
                                        <span className="text-[11px] text-slate-400 whitespace-nowrap">{l.created_at}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
