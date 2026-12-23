import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import {
    LifeBuoy,
    Plus,
    Send,
    CheckCircle2,
    Clock,
    MessageSquare,
    ArrowLeft,
    ShieldCheck,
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
    created_at?: string;
    last_replied_at?: string;
    replies: ReplyItem[];
}

const CATEGORY_LABELS: Record<string, string> = {
    payment: 'পেমেন্ট / bKash / ওয়ালেট',
    kyc: 'KYC ও অ্যাকাউন্ট ভেরিফিকেশন',
    design: 'ফ্রেম / ডিজাইন / ডাউনলোড',
    withdraw: 'টাকা উত্তোলন (উইথড্র)',
    account: 'লগইন / পাসওয়ার্ড / প্রোফাইল',
    general: 'সাধারণ জিজ্ঞাসা',
};

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
    open: { label: 'খোলা', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    in_progress: { label: 'উত্তর দেওয়া হয়েছে', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
    resolved: { label: 'সমাধান হয়েছে', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    closed: { label: 'বন্ধ', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export default function DashboardSupport({ tickets = [] }: { tickets: TicketItem[] }) {
    const { flash } = usePage().props as any;
    const [selectedId, setSelectedId] = useState<number | null>(tickets[0]?.id ?? null);
    const [showNewForm, setShowNewForm] = useState<boolean>(tickets.length === 0);

    const activeTicket = tickets.find((t) => t.id === selectedId) || tickets[0] || null;

    const createForm = useForm({
        category: 'general',
        priority: 'normal',
        subject: '',
        message: '',
    });

    const replyForm = useForm({
        message: '',
    });

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/dashboard/support', {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset();
                setShowNewForm(false);
            },
        });
    };

    const handleReply = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeTicket || !replyForm.data.message.trim()) return;
        replyForm.post(`/dashboard/support/${activeTicket.id}/reply`, {
            preserveScroll: true,
            onSuccess: () => replyForm.reset(),
        });
    };

    return (
        <MainLayout>
            <Head title="সাপোর্ট ও হেল্প ডেস্ক | ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Hero Header */}
                <div className="rounded-[24px] emerald-gradient p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-100 hover:text-white mb-1">
                            <ArrowLeft className="w-3.5 h-3.5" /> ড্যাশবোর্ডে ফিরে যান
                        </Link>
                        <h1 className="text-2xl font-black flex items-center gap-2">
                            <LifeBuoy className="w-6 h-6 text-amber-300" />
                            <span>সাপোর্ট ও হেল্প ডেস্ক</span>
                        </h1>
                        <p className="text-xs text-emerald-100">
                            পেমেন্ট, KYC, উইথড্র বা ডিজাইন-সংক্রান্ত যেকোনো সমস্যায় টিকিট খুলুন—আমাদের টিম দ্রুত সমাধান দেবে।
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowNewForm((v) => !v)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold shadow-md shrink-0 self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4" />
                        <span>{showNewForm ? 'টিকিট তালিকা দেখুন' : 'নতুন টিকিট খুলুন'}</span>
                    </button>
                </div>

                {flash?.success && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                        ✅ {flash.success}
                    </div>
                )}

                {showNewForm && (
                    <form
                        onSubmit={handleCreate}
                        className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs"
                    >
                        <h2 className="text-base font-black text-slate-900">নতুন সাপোর্ট টিকিট তৈরি করুন</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">সমস্যার ধরন *</label>
                                <select
                                    value={createForm.data.category}
                                    onChange={(e) => createForm.setData('category', e.target.value)}
                                    className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                >
                                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                                        <option key={k} value={k}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">গুরুত্ব (Priority)</label>
                                <select
                                    value={createForm.data.priority}
                                    onChange={(e) => createForm.setData('priority', e.target.value)}
                                    className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                >
                                    <option value="low">সাধারণ (Low)</option>
                                    <option value="normal">মাঝারি (Normal)</option>
                                    <option value="high">গুরুত্বপূর্ণ (High)</option>
                                    <option value="urgent">জরুরি (Urgent)</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">বিষয় *</label>
                            <input
                                type="text"
                                required
                                value={createForm.data.subject}
                                onChange={(e) => createForm.setData('subject', e.target.value)}
                                placeholder="যেমন: bKash পেমেন্ট করেছি কিন্তু প্ল্যান চালু হয়নি"
                                className="w-full rounded-2xl border-slate-200 text-xs"
                            />
                            {createForm.errors.subject && <p className="text-rose-600 font-bold mt-1">{createForm.errors.subject}</p>}
                        </div>
                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">বিস্তারিত বিবরণ *</label>
                            <textarea
                                rows={4}
                                required
                                value={createForm.data.message}
                                onChange={(e) => createForm.setData('message', e.target.value)}
                                placeholder="আপনার সমস্যাটি বিস্তারিত লিখুন (ট্রানজেকশন আইডি বা তারিখ থাকলে উল্লেখ করুন)..."
                                className="w-full rounded-2xl border-slate-200 text-xs"
                            />
                            {createForm.errors.message && <p className="text-rose-600 font-bold mt-1">{createForm.errors.message}</p>}
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="submit"
                                disabled={createForm.processing}
                                className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50"
                            >
                                {createForm.processing ? 'জমা হচ্ছে...' : 'টিকিট সাবমিট করুন'}
                            </button>
                        </div>
                    </form>
                )}

                {/* Ticket List + Thread View */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 space-y-2.5">
                        <h3 className="text-sm font-black text-slate-900 px-2">আপনার টিকিটসমূহ ({tickets.length})</h3>
                        {tickets.length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-400">কোনো সাপোর্ট টিকিট এখনো খোলা হয়নি।</div>
                        ) : (
                            <div className="space-y-2">
                                {tickets.map((t) => {
                                    const badge = STATUS_BADGES[t.status] || STATUS_BADGES.open;
                                    const isSel = activeTicket?.id === t.id;
                                    return (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setSelectedId(t.id)}
                                            className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                                                isSel
                                                    ? 'border-brand-600 bg-brand-50/70 shadow-xs'
                                                    : 'border-emerald-100 bg-white hover:bg-emerald-50/40'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="font-mono text-[11px] font-black text-brand-700">#{t.ticket_number}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badge.cls}`}>
                                                    {badge.label}
                                                </span>
                                            </div>
                                            <div className="text-xs font-extrabold text-slate-900 line-clamp-1">{t.subject}</div>
                                            <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                                                <span>{CATEGORY_LABELS[t.category] || t.category}</span>
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="w-3 h-3" /> {t.last_replied_at || t.created_at}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                        {!activeTicket ? (
                            <div className="p-12 text-center text-xs text-slate-400">
                                <MessageSquare className="w-8 h-8 mx-auto mb-2 text-emerald-200" />
                                বামদিক থেকে একটি টিকিট সিলেক্ট করুন অথবা নতুন টিকিট খুলুন।
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-emerald-50">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-black text-brand-700">#{activeTicket.ticket_number}</span>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${(STATUS_BADGES[activeTicket.status] || STATUS_BADGES.open).cls}`}>
                                                {(STATUS_BADGES[activeTicket.status] || STATUS_BADGES.open).label}
                                            </span>
                                        </div>
                                        <h3 className="text-base font-black text-slate-900 mt-1">{activeTicket.subject}</h3>
                                        <p className="text-[11px] text-slate-500">{CATEGORY_LABELS[activeTicket.category] || activeTicket.category}</p>
                                    </div>
                                    {activeTicket.status !== 'resolved' && activeTicket.status !== 'closed' && (
                                        <button
                                            type="button"
                                            onClick={() => router.post(`/dashboard/support/${activeTicket.id}/close`, {}, { preserveScroll: true })}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold"
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5" /> সমাধান হয়েছে
                                        </button>
                                    )}
                                </div>

                                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                                    {activeTicket.replies.map((r) => (
                                        <div
                                            key={r.id}
                                            className={`p-3.5 rounded-2xl text-xs space-y-1 ${
                                                r.is_admin
                                                    ? 'bg-emerald-50 border border-emerald-200 mr-6'
                                                    : 'bg-slate-50 border border-slate-200 ml-6'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between text-[11px] font-extrabold">
                                                <span className={r.is_admin ? 'text-brand-700 inline-flex items-center gap-1' : 'text-slate-700'}>
                                                    {r.is_admin && <ShieldCheck className="w-3.5 h-3.5" />}
                                                    {r.author_name}
                                                </span>
                                                <span className="text-slate-400 font-normal">{r.created_at}</span>
                                            </div>
                                            <p className="text-slate-800 whitespace-pre-line leading-relaxed">{r.message}</p>
                                        </div>
                                    ))}
                                </div>

                                <form onSubmit={handleReply} className="pt-3 border-t border-emerald-50 flex gap-2">
                                    <input
                                        type="text"
                                        required
                                        value={replyForm.data.message}
                                        onChange={(e) => replyForm.setData('message', e.target.value)}
                                        placeholder="আপনার উত্তর লিখুন..."
                                        className="flex-1 rounded-full border-slate-200 text-xs px-4"
                                    />
                                    <button
                                        type="submit"
                                        disabled={replyForm.processing}
                                        className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                                    >
                                        <Send className="w-3.5 h-3.5" /> পাঠান
                                    </button>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
