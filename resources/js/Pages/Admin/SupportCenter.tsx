import React, { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    LifeBuoy,
    Send,
    Search,
    CheckCircle2,
    Clock,
    ShieldCheck,
    User,
    Mail,
    Phone,
} from 'lucide-react';

interface ReplyItem {
    id: number;
    is_admin: boolean;
    author_name: string;
    message: string;
    created_at?: string;
}

interface TicketItem {
    id: number;
    ticket_number: string;
    category: string;
    priority: string;
    subject: string;
    status: string;
    user?: { id: number; name: string; email: string; phone?: string } | null;
    created_at?: string;
    last_replied_at?: string;
    replies: ReplyItem[];
}

const CATEGORY_LABELS: Record<string, string> = {
    payment: 'পেমেন্ট',
    kyc: 'KYC',
    design: 'ডিজাইন/ফ্রেম',
    withdraw: 'উইথড্র',
    account: 'অ্যাকাউন্ট',
    general: 'সাধারণ',
};

const STATUS_META: Record<string, { label: string; cls: string }> = {
    open: { label: 'নতুন / খোলা', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
    in_progress: { label: 'চলমান', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
    resolved: { label: 'সমাধান', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    closed: { label: 'বন্ধ', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export default function AdminSupportCenter({
    tickets = [],
    stats,
}: {
    tickets: TicketItem[];
    stats: { total: number; open: number; in_progress: number; resolved: number };
}) {
    const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all');
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState<number | null>(tickets[0]?.id ?? null);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return tickets.filter((t) => {
            if (statusFilter === 'open' && t.status !== 'open') return false;
            if (statusFilter === 'in_progress' && t.status !== 'in_progress') return false;
            if (statusFilter === 'resolved' && !['resolved', 'closed'].includes(t.status)) return false;
            if (!q) return true;
            return (
                t.ticket_number.toLowerCase().includes(q) ||
                t.subject.toLowerCase().includes(q) ||
                (t.user?.name || '').toLowerCase().includes(q) ||
                (t.user?.email || '').toLowerCase().includes(q)
            );
        });
    }, [tickets, statusFilter, search]);

    const activeTicket = filtered.find((t) => t.id === selectedId) || filtered[0] || null;

    const replyForm = useForm({
        message: '',
        status: 'in_progress',
    });

    const handleReply = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeTicket || !replyForm.data.message.trim()) return;
        replyForm.post(`/admin/support/${activeTicket.id}/reply`, {
            preserveScroll: true,
            onSuccess: () => replyForm.setData('message', ''),
        });
    };

    return (
        <AdminLayout
            title="সাপোর্ট টিকিট ও হেল্প ডেস্ক"
            subtitle="ইউজারের পেমেন্ট, KYC, উইথড্র ও সাধারণ সমস্যার টিকিটে দ্রুত রিপ্লাই দিন (অটো ইমেইল ও নোটিফিকেশনসহ)"
        >
            <Head title="সাপোর্ট টিকিট — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {[
                        { label: 'মোট টিকিট', val: stats.total, cls: 'text-slate-900' },
                        { label: 'নতুন / অপেক্ষমাণ', val: stats.open, cls: 'text-rose-600' },
                        { label: 'চলমান (In Progress)', val: stats.in_progress, cls: 'text-sky-700' },
                        { label: 'সমাধান হয়েছে', val: stats.resolved, cls: 'text-emerald-700' },
                    ].map((s) => (
                        <div key={s.label} className="bg-white rounded-[20px] border border-emerald-100 shadow-card p-4">
                            <div className="text-[11px] font-bold text-slate-500">{s.label}</div>
                            <div className={`text-2xl font-black mt-1 ${s.cls}`}>{s.val}</div>
                        </div>
                    ))}
                </div>

                {/* Filter & Search Bar */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1">
                        {([
                            { id: 'all', label: `সব (${stats.total})` },
                            { id: 'open', label: `নতুন (${stats.open})` },
                            { id: 'in_progress', label: `চলমান (${stats.in_progress})` },
                            { id: 'resolved', label: `সমাধান (${stats.resolved})` },
                        ] as const).map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setStatusFilter(f.id)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
                                    statusFilter === f.id ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 hover:bg-brand-50'
                                }`}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full sm:w-auto sm:min-w-[220px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="টিকিট নম্বর, নাম বা বিষয় খুঁজুন..."
                            className="w-full pl-9 pr-3 py-1.5 rounded-full border-slate-200 text-xs"
                        />
                    </div>
                </div>

                {/* Two-column Ticket Inbox */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 space-y-2 max-h-[640px] overflow-y-auto">
                        {filtered.length === 0 ? (
                            <div className="p-10 text-center text-xs text-slate-400">কোনো সাপোর্ট টিকিট পাওয়া যায়নি।</div>
                        ) : (
                            filtered.map((t) => {
                                const st = STATUS_META[t.status] || STATUS_META.open;
                                const isSel = activeTicket?.id === t.id;
                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setSelectedId(t.id)}
                                        className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                                            isSel ? 'border-brand-600 bg-brand-50/70' : 'border-emerald-100 hover:bg-emerald-50/40'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <span className="font-mono text-[11px] font-black text-brand-700">#{t.ticket_number}</span>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${st.cls}`}>{st.label}</span>
                                        </div>
                                        <div className="text-xs font-extrabold text-slate-900 line-clamp-1">{t.subject}</div>
                                        <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-2">
                                            <span className="truncate">{t.user?.name || 'User'} · {CATEGORY_LABELS[t.category] || t.category}</span>
                                            <span className="shrink-0 inline-flex items-center gap-1 text-[10px]">
                                                <Clock className="w-3 h-3" /> {t.last_replied_at || t.created_at}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                        {!activeTicket ? (
                            <div className="p-14 text-center text-xs text-slate-400">
                                <LifeBuoy className="w-9 h-9 mx-auto mb-2 text-emerald-200" />
                                বামদিক থেকে একটি টিকিট সিলেক্ট করে বিস্তারিত দেখুন ও রিপ্লাই দিন।
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-emerald-50">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-black text-brand-700">#{activeTicket.ticket_number}</span>
                                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold">
                                                {CATEGORY_LABELS[activeTicket.category] || activeTicket.category}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-extrabold uppercase">
                                                {activeTicket.priority}
                                            </span>
                                        </div>
                                        <h3 className="text-base font-black text-slate-900 mt-1">{activeTicket.subject}</h3>
                                        {activeTicket.user && (
                                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                                                <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                                                    <User className="w-3 h-3" /> {activeTicket.user.name}
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <Mail className="w-3 h-3" /> {activeTicket.user.email}
                                                </span>
                                                {activeTicket.user.phone && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <Phone className="w-3 h-3" /> {activeTicket.user.phone}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <select
                                        value={activeTicket.status}
                                        onChange={(e) =>
                                            router.post(
                                                `/admin/support/${activeTicket.id}/status`,
                                                { status: e.target.value },
                                                { preserveScroll: true }
                                            )
                                        }
                                        className="rounded-full border-emerald-200 bg-brand-50 text-xs font-extrabold text-brand-800 py-1.5 px-3"
                                    >
                                        <option value="open">খোলা (Open)</option>
                                        <option value="in_progress">চলমান (In Progress)</option>
                                        <option value="resolved">সমাধান (Resolved)</option>
                                        <option value="closed">বন্ধ (Closed)</option>
                                    </select>
                                </div>

                                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                                    {activeTicket.replies.map((r) => (
                                        <div
                                            key={r.id}
                                            className={`p-3.5 rounded-2xl text-xs space-y-1 ${
                                                r.is_admin
                                                    ? 'bg-emerald-50 border border-emerald-200 ml-6'
                                                    : 'bg-slate-50 border border-slate-200 mr-6'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between text-[11px] font-extrabold">
                                                <span className={r.is_admin ? 'text-brand-700 inline-flex items-center gap-1' : 'text-slate-800'}>
                                                    {r.is_admin && <ShieldCheck className="w-3.5 h-3.5" />}
                                                    {r.author_name}
                                                </span>
                                                <span className="text-slate-400 font-normal">{r.created_at}</span>
                                            </div>
                                            <p className="text-slate-800 whitespace-pre-line leading-relaxed">{r.message}</p>
                                        </div>
                                    ))}
                                </div>

                                <form onSubmit={handleReply} className="pt-3 border-t border-emerald-50 space-y-2.5">
                                    <textarea
                                        rows={3}
                                        required
                                        value={replyForm.data.message}
                                        onChange={(e) => replyForm.setData('message', e.target.value)}
                                        placeholder="ইউজারের সমস্যার সমাধান বা উত্তর লিখুন (ইমেইল ও নোটিফিকেশন অটো চলে যাবে)..."
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                                            <span>উত্তর দেওয়ার পর স্ট্যাটাস:</span>
                                            <select
                                                value={replyForm.data.status}
                                                onChange={(e) => replyForm.setData('status', e.target.value)}
                                                className="rounded-xl border-slate-200 text-xs font-extrabold py-1"
                                            >
                                                <option value="in_progress">চলমান</option>
                                                <option value="resolved">সমাধান হয়েছে</option>
                                                <option value="closed">বন্ধ</option>
                                            </select>
                                        </label>
                                        <button
                                            type="submit"
                                            disabled={replyForm.processing}
                                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                                        >
                                            <Send className="w-3.5 h-3.5" />
                                            <span>{replyForm.processing ? 'পাঠানো হচ্ছে...' : 'রিপ্লাই পাঠান'}</span>
                                        </button>
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
