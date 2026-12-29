import React, { useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Mail, Send, Users, Settings, History, Search, CheckCircle2,
    AlertTriangle, Sparkles, Check, Server, FlaskConical, Eye
} from 'lucide-react';

interface UserItem {
    id: number;
    name: string;
    email: string;
    role: string;
    status?: string;
    kyc_status?: string;
}

interface EmailLogItem {
    id: number;
    audience_type: string;
    audience_label?: string;
    subject: string;
    body: string;
    recipients_count: number;
    sent_count: number;
    failed_count: number;
    status: string;
    error_summary?: string;
    created_at?: string;
    sender?: { name: string; email: string };
}

interface EmailCenterProps {
    users: UserItem[];
    counts: {
        all_active: number;
        creators: number;
        users: number;
        admins: number;
        kyc_verified: number;
        kyc_unverified: number;
        suspended: number;
    };
    logs: EmailLogItem[];
    smtpConfig: {
        mail_mailer: string;
        mail_host: string;
        mail_port: number;
        mail_scheme: string;
        mail_username: string;
        has_password: boolean;
        mail_from_address: string;
        mail_from_name: string;
        configured: boolean;
    };
    automationConfig?: {
        enable_email_verification: boolean;
        auto_email_welcome: boolean;
        auto_email_payments: boolean;
        auto_email_kyc: boolean;
        auto_email_withdrawals: boolean;
        auto_email_creator_updates: boolean;
        auto_email_admin_alerts: boolean;
    };
}

const NOTICE_TEMPLATES = [
    {
        label: 'জরুরি অ্যাকাউন্ট নোটিশ',
        subject: 'গুরুত্বপূর্ণ অ্যাকাউন্ট নোটিশ — ATRBD',
        body: 'আপনার ATRBD অ্যাকাউন্ট সম্পর্কিত একটি গুরুত্বপূর্ণ আপডেট রয়েছে।\n\nঅনুগ্রহ করে আপনার ড্যাশবোর্ডে লগইন করে বিস্তারিত দেখে নিন। কোনো প্রশ্ন থাকলে info@atrbd.com ঠিকানায় আমাদের সাথে যোগাযোগ করুন।',
        actionText: 'ড্যাশবোর্ডে যান',
        actionUrl: 'https://atrbd.com/dashboard',
    },
    {
        label: 'KYC ভেরিফিকেশন রিমাইন্ডার',
        subject: 'আপনার KYC ভেরিফিকেশন সম্পন্ন করুন — ATRBD',
        body: 'আপনার ক্রিয়েটর পোর্টফোলিও এবং ওয়ালেট উত্তোলন সুবিধা চালু করতে অনুগ্রহ করে আপনার NID/পাসপোর্ট দিয়ে KYC ভেরিফিকেশন সম্পন্ন করুন।\n\nভেরিফিকেশন সম্পন্ন হলেই আপনি ডিজাইন সেল ও রেফারেল থেকে আয় উত্তোলন করতে পারবেন।',
        actionText: 'এখনই ভেরিফাই করুন',
        actionUrl: 'https://atrbd.com/dashboard?open=kyc',
    },
    {
        label: 'প্রিমিয়াম অফার / প্যাকেজ',
        subject: 'বিশেষ অফার! ATRBD প্রিমিয়াম প্যাকেজে ছাড় চলছে',
        body: 'ATRBD-তে এখন প্রিমিয়াম নিউজ ফটো কার্ড, রিল ভিডিও এবং AI ভয়েস প্যাকেজে বিশেষ ছাড় চলছে।\n\nএখনই আপনার পছন্দের প্যাকেজটি বেছে নিয়ে আনলিমিটেড প্রিমিয়াম সুবিধা উপভোগ করুন।',
        actionText: 'প্যাকেজ দেখুন',
        actionUrl: 'https://atrbd.com/pricing',
    },
    {
        label: 'নতুন ফিচার আপডেট',
        subject: 'ATRBD-তে যুক্ত হয়েছে নতুন ডিজাইন ও ফিচার!',
        body: 'আমরা আনন্দের সাথে জানাচ্ছি যে ATRBD (atrbd.com)-এ নতুন প্রিমিয়াম ফ্রেম, উন্নত ড্যাশবোর্ড এবং দ্রুত নিউজ কার্ড মেকার যুক্ত করা হয়েছে।\n\nএখনই ভিজিট করে নতুন ফিচারগুলো ব্যবহার করে দেখুন।',
        actionText: 'নতুন ফ্রেম দেখুন',
        actionUrl: 'https://atrbd.com/explore',
    },
];

export default function EmailCenter({
    users = [],
    counts,
    logs = [],
    smtpConfig,
    automationConfig,
}: EmailCenterProps) {
    const { auth } = usePage().props as any;
    const [activeTab, setActiveTab] = useState<'compose' | 'automation' | 'logs' | 'smtp'>('compose');
    const [userSearch, setUserSearch] = useState('');

    const sendForm = useForm({
        audience_type: 'selected' as
            | 'selected'
            | 'all_active'
            | 'role_user'
            | 'role_creator'
            | 'role_admin'
            | 'kyc_verified'
            | 'kyc_unverified'
            | 'suspended'
            | 'custom',
        user_ids: [] as number[],
        custom_emails: '',
        subject: '',
        body: '',
        action_text: 'ড্যাশবোর্ডে যান',
        action_url: 'https://atrbd.com/dashboard',
        also_notify_in_app: true,
    });

    const smtpForm = useForm({
        mail_mailer: smtpConfig.mail_mailer || 'smtp',
        mail_host: smtpConfig.mail_host || 'mail.atrbd.com',
        mail_port: smtpConfig.mail_port || 465,
        mail_scheme: smtpConfig.mail_scheme || 'smtps',
        mail_username: smtpConfig.mail_username || 'info@atrbd.com',
        mail_password: '',
        mail_from_address: smtpConfig.mail_from_address || 'info@atrbd.com',
        mail_from_name: smtpConfig.mail_from_name || 'ATRBD',
    });

    const autoForm = useForm({
        enable_email_verification: automationConfig?.enable_email_verification ?? true,
        auto_email_welcome: automationConfig?.auto_email_welcome ?? true,
        auto_email_payments: automationConfig?.auto_email_payments ?? true,
        auto_email_kyc: automationConfig?.auto_email_kyc ?? true,
        auto_email_withdrawals: automationConfig?.auto_email_withdrawals ?? true,
        auto_email_creator_updates: automationConfig?.auto_email_creator_updates ?? true,
        auto_email_admin_alerts: automationConfig?.auto_email_admin_alerts ?? true,
    });

    const testForm = useForm({
        test_email: auth?.user?.email || 'info@atrbd.com',
    });

    const filteredUsers = useMemo(() => {
        const q = userSearch.trim().toLowerCase();
        if (!q) return users;
        return users.filter(
            (u) =>
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q)
        );
    }, [users, userSearch]);

    const toggleUser = (id: number) => {
        const exists = sendForm.data.user_ids.includes(id);
        sendForm.setData(
            'user_ids',
            exists ? sendForm.data.user_ids.filter((x) => x !== id) : [...sendForm.data.user_ids, id]
        );
    };

    const selectAllFiltered = () => {
        const ids = Array.from(new Set([...sendForm.data.user_ids, ...filteredUsers.map((u) => u.id)]));
        sendForm.setData('user_ids', ids);
    };

    const clearSelectedUsers = () => sendForm.setData('user_ids', []);

    const applyTemplate = (tpl: (typeof NOTICE_TEMPLATES)[number]) => {
        sendForm.setData({
            ...sendForm.data,
            subject: tpl.subject,
            body: tpl.body,
            action_text: tpl.actionText,
            action_url: tpl.actionUrl,
        });
    };

    const audienceOptions = [
        { id: 'selected', label: `নির্বাচিত ইউজার (${sendForm.data.user_ids.length} জন)` },
        { id: 'all_active', label: `সব অ্যাক্টিভ ইউজার (${counts.all_active} জন)` },
        { id: 'role_creator', label: `ক্রিয়েটর (${counts.creators} জন)` },
        { id: 'role_user', label: `সাধারণ ইউজার (${counts.users} জন)` },
        { id: 'kyc_unverified', label: `KYC আনভেরিফাইড (${counts.kyc_unverified} জন)` },
        { id: 'kyc_verified', label: `KYC ভেরিফাইড (${counts.kyc_verified} জন)` },
        { id: 'suspended', label: `সাসপেন্ডেড ইউজার (${counts.suspended} জন)` },
        { id: 'role_admin', label: `অ্যাডমিন টিম (${counts.admins} জন)` },
        { id: 'custom', label: 'কাস্টম ইমেইল লিস্ট' },
    ] as const;

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        if (sendForm.data.audience_type === 'selected' && sendForm.data.user_ids.length === 0) {
            toast.warning('কমপক্ষে একজন ইউজার সিলেক্ট করুন।');
            return;
        }
        if (!confirm('আপনি কি নিশ্চিতভাবে এই ইমেইল নোটিশটি পাঠাতে চান?')) return;
        sendForm.post('/admin/emails/send', {
            preserveScroll: true,
            onSuccess: () => {
                sendForm.setData('subject', '');
                sendForm.setData('body', '');
            },
        });
    };

    return (
        <AdminLayout
            title="সুপার অ্যাডমিন ইমেইল নোটিশ সেন্টার"
            subtitle="যেকোনো ইউজার বা গ্রুপের ইমেইলে অফিসিয়াল নোটিশ পাঠান এবং SMTP সার্ভার নিয়ন্ত্রণ করুন"
        >
            <Head title="ইমেইল নোটিশ সেন্টার - সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Status Banner & Tabs */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                                smtpConfig.configured
                                    ? 'bg-emerald-50 text-brand-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                            {smtpConfig.configured ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                                <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            <span>
                                মেইল সার্ভার: {smtpConfig.mail_mailer.toUpperCase()} · {smtpConfig.mail_from_address}
                            </span>
                        </span>
                        {!smtpConfig.configured && (
                            <button
                                type="button"
                                onClick={() => setActiveTab('smtp')}
                                className="text-xs font-extrabold text-rose-600 hover:underline"
                            >
                                SMTP পাসওয়ার্ড সেটআপ করুন →
                            </button>
                        )}
                    </div>

                    <div className="inline-flex flex-wrap gap-1 bg-brand-50 p-1 rounded-full border border-emerald-100">
                        <button
                            type="button"
                            onClick={() => setActiveTab('compose')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'compose' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:text-brand-700'
                            }`}
                        >
                            <Send className="w-3.5 h-3.5" /> নোটিশ পাঠান
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('automation')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'automation' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:text-brand-700'
                            }`}
                        >
                            <Sparkles className="w-3.5 h-3.5" /> অটো ইমেইল ও ভেরিফিকেশন
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('logs')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'logs' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:text-brand-700'
                            }`}
                        >
                            <History className="w-3.5 h-3.5" /> হিস্টোরি ({logs.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('smtp')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'smtp' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:text-brand-700'
                            }`}
                        >
                            <Settings className="w-3.5 h-3.5" /> SMTP সেটআপ
                        </button>
                    </div>
                </div>

                {/* TAB 1: COMPOSE & SEND NOTICE */}
                {activeTab === 'compose' && (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        {/* Left 7 Cols: Compose Form */}
                        <form onSubmit={handleSend} className="xl:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-5">
                            {/* Quick Templates */}
                            <div className="space-y-2">
                                <span className="text-[11px] font-extrabold text-slate-500 flex items-center gap-1">
                                    <Sparkles className="w-3.5 h-3.5 text-brand-600" /> রেডি নোটিশ টেমপ্লেট (১ ক্লিকে বসান)
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {NOTICE_TEMPLATES.map((tpl) => (
                                        <button
                                            key={tpl.label}
                                            type="button"
                                            onClick={() => applyTemplate(tpl)}
                                            className="px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-[11px] font-extrabold transition-all"
                                        >
                                            {tpl.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Audience Type */}
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-slate-800">কাদের মেইল পাঠাবেন? *</label>
                                <select
                                    value={sendForm.data.audience_type}
                                    onChange={(e) => sendForm.setData('audience_type', e.target.value as any)}
                                    className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-xs font-bold"
                                >
                                    {audienceOptions.map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Multi-Select User Picker when audience_type === 'selected' */}
                            {sendForm.data.audience_type === 'selected' && (
                                <div className="rounded-2xl border border-emerald-200/80 bg-brand-50/40 p-3.5 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="relative flex-1 min-w-[200px]">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={userSearch}
                                                onChange={(e) => setUserSearch(e.target.value)}
                                                placeholder="ইউজার নাম বা ইমেইল দিয়ে খুঁজুন..."
                                                className="w-full pl-8 pr-3 py-1.5 rounded-xl border-emerald-200 text-xs bg-white"
                                            />
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                                            <button type="button" onClick={selectAllFiltered} className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-brand-700 hover:bg-brand-50">
                                                সব বাছুন
                                            </button>
                                            <button type="button" onClick={clearSelectedUsers} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50">
                                                ক্লিয়ার ({sendForm.data.user_ids.length})
                                            </button>
                                        </div>
                                    </div>

                                    <div className="max-h-48 overflow-y-auto bg-white rounded-xl border border-emerald-100 divide-y divide-emerald-50">
                                        {filteredUsers.length === 0 ? (
                                            <p className="text-xs text-slate-400 text-center py-4">কোনো ইউজার পাওয়া যায়নি।</p>
                                        ) : (
                                            filteredUsers.map((u) => {
                                                const checked = sendForm.data.user_ids.includes(u.id);
                                                return (
                                                    <label
                                                        key={u.id}
                                                        className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-brand-50/60 ${checked ? 'bg-brand-50/80' : ''}`}
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => toggleUser(u.id)}
                                                                className="rounded text-brand-600 focus:ring-brand-600"
                                                            />
                                                            <div className="min-w-0">
                                                                <span className="font-bold text-slate-900 truncate block">{u.name}</span>
                                                                <span className="text-[11px] text-slate-500 truncate block">{u.email}</span>
                                                            </div>
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 uppercase shrink-0">
                                                            {u.role}
                                                        </span>
                                                    </label>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Custom Emails Box */}
                            {sendForm.data.audience_type === 'custom' && (
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-extrabold text-slate-700">ইমেইল ঠিকানা (কমা বা নতুন লাইনে লিখুন)</label>
                                    <textarea
                                        rows={3}
                                        required
                                        value={sendForm.data.custom_emails}
                                        onChange={(e) => sendForm.setData('custom_emails', e.target.value)}
                                        placeholder="user1@gmail.com&#10;user2@gmail.com"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                            )}

                            {/* Subject */}
                            <div>
                                <label className="block text-xs font-black text-slate-800 mb-1.5">মেইলের বিষয় (Subject) *</label>
                                <input
                                    type="text"
                                    required
                                    value={sendForm.data.subject}
                                    onChange={(e) => sendForm.setData('subject', e.target.value)}
                                    placeholder="যেমন: আপনার অ্যাকাউন্ট সম্পর্কিত গুরুত্বপূর্ণ নোটিশ"
                                    className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-bold"
                                />
                                {sendForm.errors.subject && <p className="text-xs text-rose-600 mt-1">{sendForm.errors.subject}</p>}
                            </div>

                            {/* Body */}
                            <div>
                                <label className="block text-xs font-black text-slate-800 mb-1.5">নোটিশ বার্তা (Message Body) *</label>
                                <textarea
                                    rows={6}
                                    required
                                    value={sendForm.data.body}
                                    onChange={(e) => sendForm.setData('body', e.target.value)}
                                    placeholder="আপনার নোটিশ বিস্তারিত এখানে লিখুন..."
                                    className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm leading-relaxed"
                                />
                                {sendForm.errors.body && <p className="text-xs text-rose-600 mt-1">{sendForm.errors.body}</p>}
                            </div>

                            {/* Optional Action CTA Button */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 mb-1">বাটন টেক্সট (ঐচ্ছিক)</label>
                                    <input
                                        type="text"
                                        value={sendForm.data.action_text}
                                        onChange={(e) => sendForm.setData('action_text', e.target.value)}
                                        placeholder="ড্যাশবোর্ডে যান"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-semibold"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 mb-1">বাটন লিংক URL (ঐচ্ছিক)</label>
                                    <input
                                        type="url"
                                        value={sendForm.data.action_url}
                                        onChange={(e) => sendForm.setData('action_url', e.target.value)}
                                        placeholder="https://atrbd.com/dashboard"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                            </div>

                            {/* Also Notify In-App */}
                            <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-brand-50/70 border border-emerald-100 cursor-pointer text-xs font-bold text-slate-800">
                                <input
                                    type="checkbox"
                                    checked={sendForm.data.also_notify_in_app}
                                    onChange={(e) => sendForm.setData('also_notify_in_app', e.target.checked)}
                                    className="rounded text-brand-600 focus:ring-brand-600"
                                />
                                <span>মেইলের পাশাপাশি ইউজারের ড্যাশবোর্ডে ইন-অ্যাপ নটিফিকেশনও পাঠান</span>
                            </label>

                            <button
                                type="submit"
                                disabled={sendForm.processing}
                                className="w-full py-3 rounded-full emerald-gradient text-white text-sm font-extrabold shadow-md hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                            >
                                <Send className="w-4 h-4" />
                                <span>{sendForm.processing ? 'মেইল পাঠানো হচ্ছে...' : 'ইমেইল নোটিশ পাঠান'}</span>
                            </button>
                        </form>

                        {/* Right 5 Cols: Live Email Inbox Preview */}
                        <div className="xl:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3 sticky top-20">
                            <div className="flex items-center justify-between text-xs font-extrabold text-slate-600 pb-2 border-b border-emerald-50">
                                <span className="flex items-center gap-1.5">
                                    <Eye className="w-4 h-4 text-brand-600" /> লাইভ মেইল প্রিভিউ
                                </span>
                                <span className="text-[11px] text-slate-400">From: {smtpConfig.mail_from_address}</span>
                            </div>

                            <div className="rounded-2xl overflow-hidden border border-emerald-200/80 bg-[#f0fdf4] p-4">
                                <div className="rounded-2xl overflow-hidden bg-white border border-emerald-100 shadow-sm">
                                    <div className="emerald-gradient px-5 py-4 text-white">
                                        <div className="text-base font-black">{smtpConfig.mail_from_name || 'ATRBD'}</div>
                                        <div className="text-[11px] text-emerald-100 font-semibold">অফিসিয়াল নোটিশ · atrbd.com</div>
                                    </div>
                                    <div className="p-5 space-y-3">
                                        <p className="text-xs font-bold text-slate-900">প্রিয় ব্যবহারকারী,</p>
                                        <h3 className="text-base font-black text-brand-700 leading-snug">
                                            {sendForm.data.subject || 'মেইলের বিষয় এখানে দেখাবে...'}
                                        </h3>
                                        <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed min-h-[70px]">
                                            {sendForm.data.body || 'আপনি যে নোটিশ বার্তাটি লিখবেন তা ঠিক এভাবেই ইউজারের ইমেইল ইনবক্সে দেখাবে।'}
                                        </p>
                                        {sendForm.data.action_text && sendForm.data.action_url && (
                                            <div className="pt-2">
                                                <span className="inline-block px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                                    {sendForm.data.action_text}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="bg-slate-50 border-t border-slate-100 px-5 py-3 text-center text-[10px] text-slate-500">
                                        © {new Date().getFullYear()} ATRBD · {smtpConfig.mail_from_address}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: AUTO EMAIL & VERIFICATION CONTROLS */}
                {activeTab === 'automation' && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            autoForm.post('/admin/emails/automation', { preserveScroll: true });
                        }}
                        className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-5"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-brand-600" /> ইমেইল ভেরিফিকেশন ও অটো আপডেট ইমেইল কন্ট্রোল
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    কোন কোন ইভেন্টে ইউজার ও সুপার অ্যাডমিনের কাছে স্বয়ংক্রিয়ভাবে ব্র্যান্ডেড ইমেইল যাবে তা এখান থেকে চালু বা বন্ধ করুন।
                                </p>
                            </div>
                            <button
                                type="submit"
                                disabled={autoForm.processing}
                                className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                            >
                                {autoForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'অটো-ইমেইল সেটিংস সেভ করুন'}
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {([
                                {
                                    key: 'enable_email_verification',
                                    title: 'ইমেইল ভেরিফিকেশন লিংক (নতুন ইউজার ও প্রোফাইল)',
                                    desc: 'নতুন রেজিস্ট্রেশনে ভেরিফিকেশন মেইল যাবে এবং প্রোফাইল থেকে ১ ক্লিকে ভেরিফিকেশন লিংক পাঠানো যাবে।',
                                },
                                {
                                    key: 'auto_email_welcome',
                                    title: 'নতুন অ্যাকাউন্ট স্বাগতম (Welcome) ইমেইল',
                                    desc: 'নতুন ইউজার সাইনআপ করলেই ফ্রি ট্রায়াল ও ড্যাশবোর্ড গাইডসহ স্বাগতম মেইল যাবে।',
                                },
                                {
                                    key: 'auto_email_payments',
                                    title: 'পেমেন্ট, সাবস্ক্রিপশন ও ওয়ালেট ডিপোজিট রিসিট',
                                    desc: 'bKash/ওয়ালেট পেমেন্ট, প্যাকেজ বা পেইড ডিজাইন ক্রয় সফল হলে ট্রানজেকশন রিসিট ইমেইল যাবে।',
                                },
                                {
                                    key: 'auto_email_kyc',
                                    title: 'KYC ডকুমেন্ট জমা, অনুমোদন ও বাতিল আপডেট',
                                    desc: 'KYC সাবমিট, অ্যাপ্রুভ বা রিজেক্ট (কারণসহ) হলে ইউজারের মেইলে স্বয়ংক্রিয়ভাবে নোটিশ যাবে।',
                                },
                                {
                                    key: 'auto_email_withdrawals',
                                    title: 'টাকা উত্তোলন (Withdrawal) স্ট্যাটাস আপডেট',
                                    desc: 'উত্তোলনের আবেদন, পেমেন্ট সম্পন্ন (TrxID সহ) বা বাতিল/রিফান্ড হলে অটো ইমেইল যাবে।',
                                },
                                {
                                    key: 'auto_email_creator_updates',
                                    title: 'ক্রিয়েটর ফ্রেম/রিসোর্স অনুমোদন ও বিক্রয় ইনকাম মেইল',
                                    desc: 'ক্রিয়েটরের ফ্রেম/রিসোর্স লাইভ বা বাতিল হলে এবং পেইড ডিজাইন বিক্রি হলে আয়ের ইমেইল যাবে।',
                                },
                                {
                                    key: 'auto_email_admin_alerts',
                                    title: 'সুপার অ্যাডমিন অ্যালার্ট ইমেইল (info@atrbd.com)',
                                    desc: 'কোনো ইউজার নতুন KYC বা টাকা উত্তোলনের আবেদন করলে সুপার অ্যাডমিনের মেইলে অ্যালার্ট যাবে।',
                                },
                            ] as const).map((item) => {
                                const enabled = Boolean(autoForm.data[item.key]);
                                return (
                                    <label
                                        key={item.key}
                                        className={`flex items-start justify-between gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${
                                            enabled
                                                ? 'bg-emerald-50/50 border-emerald-200'
                                                : 'bg-slate-50/70 border-slate-200'
                                        }`}
                                    >
                                        <div className="space-y-1">
                                            <div className="text-xs font-black text-slate-900">{item.title}</div>
                                            <p className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</p>
                                        </div>
                                        <div className="shrink-0 pt-0.5">
                                            <input
                                                type="checkbox"
                                                checked={enabled}
                                                onChange={(e) => autoForm.setData(item.key, e.target.checked)}
                                                className="sr-only"
                                            />
                                            <span
                                                className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${
                                                    enabled
                                                        ? 'emerald-gradient text-white shadow-xs'
                                                        : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {enabled ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    </form>
                )}

                {/* TAB 3: SENT LOGS */}
                {activeTab === 'logs' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <History className="w-4 h-4 text-brand-600" /> পাঠানো ইমেইল নোটিশ হিস্টোরি
                        </h3>
                        {logs.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-8">এখনো কোনো ইমেইল নোটিশ পাঠানো হয়নি।</p>
                        ) : (
                            <div className="divide-y divide-emerald-50">
                                {logs.map((log) => (
                                    <div key={log.id} className="py-3.5 space-y-1.5 text-xs">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="font-black text-slate-900">{log.subject}</div>
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${log.status === 'sent' ? 'bg-emerald-50 text-brand-700' : log.status === 'partial' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>
                                                    সফল: {log.sent_count}/{log.recipients_count}
                                                </span>
                                                <span className="text-[11px] text-slate-400">{log.created_at?.slice(0, 16).replace('T', ' ')}</span>
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-slate-500">
                                            প্রাপক: <strong>{log.audience_label || log.audience_type}</strong>
                                            {log.sender?.name ? ` · পাঠিয়েছেন: ${log.sender.name}` : ''}
                                        </p>
                                        {log.error_summary && (
                                            <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5 font-mono">
                                                {log.error_summary}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 3: SMTP SERVER SETUP & 1-CLICK TEST */}
                {activeTab === 'smtp' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                smtpForm.post('/admin/emails/smtp', { preserveScroll: true });
                            }}
                            className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4"
                        >
                            <div>
                                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Server className="w-4 h-4 text-brand-600" /> SMTP মেইল সার্ভার কনফিগারেশন
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    cPanel-এর Email Accounts থেকে তৈরি <code className="font-mono text-brand-700">info@atrbd.com</code>-এর SMTP তথ্য দিন (সাধারণত Host: <code>mail.atrbd.com</code>, Port: <code>465</code>, SSL)।
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">মেইল ড্রাইভার (Mailer)</label>
                                    <select
                                        value={smtpForm.data.mail_mailer}
                                        onChange={(e) => smtpForm.setData('mail_mailer', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="smtp">SMTP (প্রস্তাবিত — cPanel / Gmail)</option>
                                        <option value="sendmail">Server Sendmail (cPanel Default)</option>
                                        <option value="log">Log Only (শুধু টেস্ট লগ)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">এনক্রিপশন (Scheme)</label>
                                    <select
                                        value={smtpForm.data.mail_scheme}
                                        onChange={(e) => smtpForm.setData('mail_scheme', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="smtps">SSL (Port 465 — cPanel)</option>
                                        <option value="smtp">TLS / STARTTLS (Port 587)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">SMTP Host</label>
                                    <input
                                        type="text"
                                        value={smtpForm.data.mail_host}
                                        onChange={(e) => smtpForm.setData('mail_host', e.target.value)}
                                        placeholder="mail.atrbd.com"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">SMTP Port</label>
                                    <input
                                        type="number"
                                        value={smtpForm.data.mail_port}
                                        onChange={(e) => smtpForm.setData('mail_port', Number(e.target.value))}
                                        placeholder="465"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">SMTP Username</label>
                                    <input
                                        type="text"
                                        value={smtpForm.data.mail_username}
                                        onChange={(e) => smtpForm.setData('mail_username', e.target.value)}
                                        placeholder="info@atrbd.com"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">
                                        SMTP Password {smtpConfig.has_password ? '(সেভ করা আছে — বদলাতে লিখুন)' : '*'}
                                    </label>
                                    <input
                                        type="password"
                                        value={smtpForm.data.mail_password}
                                        onChange={(e) => smtpForm.setData('mail_password', e.target.value)}
                                        placeholder="••••••••••••"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">From Email *</label>
                                    <input
                                        type="email"
                                        required
                                        value={smtpForm.data.mail_from_address}
                                        onChange={(e) => smtpForm.setData('mail_from_address', e.target.value)}
                                        placeholder="info@atrbd.com"
                                        className="w-full rounded-2xl border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">From Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={smtpForm.data.mail_from_name}
                                        onChange={(e) => smtpForm.setData('mail_from_name', e.target.value)}
                                        placeholder="ATRBD"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <button type="submit" disabled={smtpForm.processing} className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm">
                                {smtpForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'SMTP সেটিংস সেভ করুন'}
                            </button>
                        </form>

                        {/* 1-Click Test Email */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                testForm.post('/admin/emails/test', { preserveScroll: true });
                            }}
                            className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4"
                        >
                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                <FlaskConical className="w-4 h-4 text-brand-600" /> ১-ক্লিক টেস্ট মেইল
                            </h3>
                            <p className="text-xs text-slate-500">
                                SMTP সেভ করার পর আপনার নিজের ইমেইলে একটি টেস্ট মেইল পাঠিয়ে নিশ্চিত হয়ে নিন যে মেইল ইনবক্সে যাচ্ছে।
                            </p>
                            <input
                                type="email"
                                required
                                value={testForm.data.test_email}
                                onChange={(e) => testForm.setData('test_email', e.target.value)}
                                placeholder="your@email.com"
                                className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                            />
                            <button type="submit" disabled={testForm.processing} className="w-full py-2.5 rounded-full bg-slate-900 hover:bg-brand-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors">
                                <Mail className="w-3.5 h-3.5" />
                                <span>{testForm.processing ? 'পাঠানো হচ্ছে...' : 'টেস্ট মেইল পাঠান'}</span>
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
