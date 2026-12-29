import React, { useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    MessageSquareText, Send, Settings, History, Search, CheckCircle2,
    AlertTriangle, Sparkles, Smartphone, Wallet, FlaskConical, Key, ExternalLink
} from 'lucide-react';

interface SmsUserItem {
    id: number;
    name: string;
    email: string;
    phone: string;
    phone_verified_at?: string | null;
    role: string;
    status?: string;
    kyc_status?: string;
}

interface SmsLogItem {
    id: number;
    audience_type: string;
    audience_label?: string;
    message: string;
    recipients_count: number;
    sent_count: number;
    failed_count: number;
    status: string;
    error_summary?: string;
    created_at?: string;
    sender?: { name: string; email: string };
}

interface SmsCenterProps {
    users: SmsUserItem[];
    counts: {
        all_with_phone: number;
        phone_verified: number;
        creators: number;
        users: number;
        kyc_verified: number;
        kyc_unverified: number;
        suspended: number;
    };
    logs: SmsLogItem[];
    smsConfig: {
        enable_sms_verification: boolean;
        enable_sms_otp_login?: boolean;
        bulksms_sender_id: string;
        bulksms_api_url: string;
        has_api_key: boolean;
        configured: boolean;
    };
}

const SMS_TEMPLATES = [
    {
        label: 'সাইট তথ্য ও ভিজিট',
        message: 'প্রিয় {name}, ATRBD (https://atrbd.com)-এ নতুন ফটো ফ্রেম ও নিউজ কার্ড মেকার যুক্ত হয়েছে। এখনই ভিজিট করুন: https://atrbd.com',
    },
    {
        label: 'অ্যাকাউন্ট / নোটিশ',
        message: 'প্রিয় {name}, আপনার ATRBD অ্যাকাউন্ট সম্পর্কিত জরুরি নোটিশ রয়েছে। ড্যাশবোর্ডে লগইন করুন: https://atrbd.com/dashboard',
    },
    {
        label: 'KYC ভেরিফিকেশন',
        message: 'প্রিয় {name}, ATRBD-তে ক্রিয়েটর ইনকাম ও উত্তোলন চালু করতে KYC ভেরিফিকেশন সম্পন্ন করুন: https://atrbd.com/dashboard?open=kyc',
    },
    {
        label: 'প্রিমিয়াম অফার',
        message: 'বিশেষ অফার! ATRBD প্রিমিয়াম নিউজ কার্ড ও রিল প্যাকেজে ছাড় চলছে। বিস্তারিত দেখুন: https://atrbd.com/pricing',
    },
];

export default function SmsCenter({
    users = [],
    counts,
    logs = [],
    smsConfig,
}: SmsCenterProps) {
    const { auth } = usePage().props as any;
    const [activeTab, setActiveTab] = useState<'compose' | 'logs' | 'settings'>('compose');
    const [userSearch, setUserSearch] = useState('');
    const [checkingBalance, setCheckingBalance] = useState(false);

    const sendForm = useForm({
        audience_type: 'custom' as
            | 'custom'
            | 'selected'
            | 'all_with_phone'
            | 'phone_verified'
            | 'role_creator'
            | 'role_user'
            | 'kyc_verified'
            | 'kyc_unverified'
            | 'suspended',
        user_ids: [] as number[],
        custom_numbers: '',
        message: '',
        also_notify_in_app: true,
    });

    const settingsForm = useForm({
        enable_sms_verification: smsConfig.enable_sms_verification ?? true,
        enable_sms_otp_login: smsConfig.enable_sms_otp_login ?? true,
        bulksms_api_key: '',
        bulksms_sender_id: smsConfig.bulksms_sender_id || '',
        bulksms_api_url: smsConfig.bulksms_api_url || 'https://bulksmsbd.net/api/smsapi',
    });

    const testForm = useForm({
        test_phone: auth?.user?.phone || '',
    });

    const filteredUsers = useMemo(() => {
        const q = userSearch.trim().toLowerCase();
        if (!q) return users;
        return users.filter(
            (u) =>
                u.name.toLowerCase().includes(q) ||
                u.phone.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q)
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

    // SMS encoding & segment counter (Unicode Bangla vs English GSM-7)
    const smsMetrics = useMemo(() => {
        const text = sendForm.data.message;
        const len = text.length;
        const isUnicode = /[^\x00-\x7F]/.test(text);
        const singleLimit = isUnicode ? 70 : 160;
        const multiLimit = isUnicode ? 67 : 153;
        const parts = len === 0 ? 0 : len <= singleLimit ? 1 : Math.ceil(len / multiLimit);
        return { len, isUnicode, parts, singleLimit };
    }, [sendForm.data.message]);

    const customNumbersCount = useMemo(() => {
        const raw = sendForm.data.custom_numbers
            .split(/[\r\n,;\s]+/)
            .map((s) => s.replace(/\D+/g, ''))
            .filter((s) => /^(8801|01)[3-9]\d{8}$/.test(s));
        return new Set(raw.map((n) => (n.startsWith('01') ? `88${n}` : n))).size;
    }, [sendForm.data.custom_numbers]);

    const audienceOptions = [
        { id: 'custom', label: `যেকোনো মোবাইল নম্বর (${customNumbersCount}টি বৈধ)` },
        { id: 'selected', label: `নির্বাচিত ইউজার (${sendForm.data.user_ids.length} জন)` },
        { id: 'all_with_phone', label: `ফোনযুক্ত সব ইউজার (${counts.all_with_phone} জন)` },
        { id: 'phone_verified', label: `ফোন ভেরিফাইড ইউজার (${counts.phone_verified} জন)` },
        { id: 'role_creator', label: `ক্রিয়েটর (${counts.creators} জন)` },
        { id: 'role_user', label: `সাধারণ ইউজার (${counts.users} জন)` },
        { id: 'kyc_unverified', label: `KYC আনভেরিফাইড (${counts.kyc_unverified} জন)` },
        { id: 'kyc_verified', label: `KYC ভেরিফাইড (${counts.kyc_verified} জন)` },
        { id: 'suspended', label: `সাসপেন্ডেড ইউজার (${counts.suspended} জন)` },
    ] as const;

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        if (sendForm.data.audience_type === 'selected' && sendForm.data.user_ids.length === 0) {
            toast.warning('কমপক্ষে একজন ইউজার সিলেক্ট করুন।');
            return;
        }
        if (sendForm.data.audience_type === 'custom' && customNumbersCount === 0) {
            toast.warning('কমপক্ষে একটি সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
            return;
        }
        if (!confirm('আপনি কি নিশ্চিতভাবে এই SMS নোটিশটি পাঠাতে চান?')) return;
        sendForm.post('/admin/sms/send', {
            preserveScroll: true,
            onSuccess: () => sendForm.setData('message', ''),
        });
    };

    const handleCheckBalance = () => {
        setCheckingBalance(true);
        router.post('/admin/sms/balance', {}, { preserveScroll: true, onFinish: () => setCheckingBalance(false) });
    };

    return (
        <AdminLayout
            title="সুপার অ্যাডমিন SMS নোটিশ সেন্টার"
            subtitle="যেকোনো ইউজার, গ্রুপ বা কাস্টম মোবাইল নম্বরে সাইটের তথ্য ও জরুরি SMS পাঠান"
        >
            <Head title="SMS নোটিশ সেন্টার - সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Status Banner & Tabs */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                                smsConfig.configured
                                    ? 'bg-emerald-50 text-brand-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                            {smsConfig.configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                            <span>
                                BulkSMSBD: {smsConfig.configured ? `সক্রিয় (${smsConfig.bulksms_sender_id})` : 'API Key ও Sender ID সেটআপ প্রয়োজন'}
                            </span>
                        </span>

                        {smsConfig.configured ? (
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={checkingBalance}
                                    onClick={handleCheckBalance}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold disabled:opacity-50"
                                >
                                    <Wallet className="w-3.5 h-3.5" />
                                    <span>{checkingBalance ? 'চেক হচ্ছে...' : 'ব্যালেন্স চেক'}</span>
                                </button>
                                <a
                                    href="https://bulksmsbd.net/login"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-extrabold transition-colors"
                                >
                                    <span>BulkSMSBD রিচার্জ</span>
                                    <ExternalLink className="w-3 h-3" />
                                </a>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setActiveTab('settings')}
                                className="text-xs font-extrabold text-rose-600 hover:underline"
                            >
                                API ক্রেডেনশিয়াল সেভ করুন →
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
                            <Send className="w-3.5 h-3.5" /> SMS পাঠান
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
                            onClick={() => setActiveTab('settings')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'settings' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:text-brand-700'
                            }`}
                        >
                            <Settings className="w-3.5 h-3.5" /> SMS API সেটআপ
                        </button>
                    </div>
                </div>

                {/* TAB 1: COMPOSE & SEND SMS */}
                {activeTab === 'compose' && (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        <form onSubmit={handleSend} className="xl:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-5">
                            {/* Quick Templates */}
                            <div className="space-y-2">
                                <span className="text-[11px] font-extrabold text-slate-500 flex items-center gap-1">
                                    <Sparkles className="w-3.5 h-3.5 text-brand-600" /> রেডি SMS টেমপ্লেট (১ ক্লিকে বসান)
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {SMS_TEMPLATES.map((tpl) => (
                                        <button
                                            key={tpl.label}
                                            type="button"
                                            onClick={() => sendForm.setData('message', tpl.message)}
                                            className="px-3 py-1.5 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-[11px] font-extrabold transition-all"
                                        >
                                            {tpl.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Audience Selector */}
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-slate-800">কাদের SMS পাঠাবেন? *</label>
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

                            {/* Custom Numbers Input */}
                            {sendForm.data.audience_type === 'custom' && (
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <label className="font-extrabold text-slate-700">মোবাইল নম্বর লিখুন (১টি বা একসাথে অনেকগুলো)</label>
                                        <span className="text-[11px] font-extrabold text-brand-700">বৈধ নম্বর: {customNumbersCount}টি</span>
                                    </div>
                                    <textarea
                                        rows={3}
                                        required
                                        value={sendForm.data.custom_numbers}
                                        onChange={(e) => sendForm.setData('custom_numbers', e.target.value)}
                                        placeholder="017XXXXXXXX, 018XXXXXXXX অথবা প্রতি লাইনে ১টি নম্বর লিখুন..."
                                        className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-xs font-mono"
                                    />
                                    <p className="text-[11px] text-slate-400">
                                        সাইটে রেজিস্ট্রেশন করা নেই এমন যেকোনো বাংলাদেশি মোবাইল নম্বরেও সরাসরি SMS পাঠাতে পারবেন।
                                    </p>
                                </div>
                            )}

                            {/* Multi-Select User Picker */}
                            {sendForm.data.audience_type === 'selected' && (
                                <div className="rounded-2xl border border-emerald-200/80 bg-brand-50/40 p-3.5 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="relative flex-1 min-w-[200px]">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={userSearch}
                                                onChange={(e) => setUserSearch(e.target.value)}
                                                placeholder="ইউজার নাম বা মোবাইল নম্বর খুঁজুন..."
                                                className="w-full pl-8 pr-3 py-1.5 rounded-xl border-emerald-200 text-xs bg-white"
                                            />
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                                            <button type="button" onClick={selectAllFiltered} className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-brand-700">
                                                সব বাছুন
                                            </button>
                                            <button type="button" onClick={clearSelectedUsers} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600">
                                                ক্লিয়ার ({sendForm.data.user_ids.length})
                                            </button>
                                        </div>
                                    </div>

                                    <div className="max-h-48 overflow-y-auto bg-white rounded-xl border border-emerald-100 divide-y divide-emerald-50">
                                        {filteredUsers.length === 0 ? (
                                            <p className="text-xs text-slate-400 text-center py-4">ফোন নম্বরযুক্ত কোনো ইউজার পাওয়া যায়নি।</p>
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
                                                                <span className="text-[11px] text-brand-700 font-mono truncate block">
                                                                    {u.phone} {u.phone_verified_at ? '✓' : ''}
                                                                </span>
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

                            {/* Message Textarea + Smart Counter */}
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="text-xs font-black text-slate-800">SMS বার্তা *</label>
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                                        <button
                                            type="button"
                                            onClick={() => sendForm.setData('message', `${sendForm.data.message}{name}`)}
                                            className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-brand-50 text-slate-700"
                                        >
                                            + {'{name}'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => sendForm.setData('message', `${sendForm.data.message}https://atrbd.com`)}
                                            className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-brand-50 text-slate-700"
                                        >
                                            + atrbd.com
                                        </button>
                                    </div>
                                </div>
                                <textarea
                                    rows={5}
                                    required
                                    maxLength={1000}
                                    value={sendForm.data.message}
                                    onChange={(e) => sendForm.setData('message', e.target.value)}
                                    placeholder="আপনার SMS বার্তা এখানে লিখুন... (যেমন: প্রিয় {name}, ATRBD-তে নতুন আপডেট এসেছে! ভিজিট করুন: https://atrbd.com)"
                                    className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm leading-relaxed"
                                />
                                <div className="flex flex-wrap items-center justify-between text-[11px] font-bold text-slate-500">
                                    <span>
                                        অক্ষর: <strong>{smsMetrics.len}</strong> · ধরন: {smsMetrics.isUnicode ? 'বাংলা/Unicode (৭০/SMS)' : 'English (১৬০/SMS)'}
                                    </span>
                                    <span className="text-brand-700">প্রতি নম্বরে আনুমানিক {smsMetrics.parts} SMS পার্ট</span>
                                </div>
                                {sendForm.errors.message && <p className="text-xs text-rose-600">{sendForm.errors.message}</p>}
                            </div>

                            {sendForm.data.audience_type !== 'custom' && (
                                <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-brand-50/70 border border-emerald-100 cursor-pointer text-xs font-bold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={sendForm.data.also_notify_in_app}
                                        onChange={(e) => sendForm.setData('also_notify_in_app', e.target.checked)}
                                        className="rounded text-brand-600 focus:ring-brand-600"
                                    />
                                    <span>SMS-এর পাশাপাশি ইউজারের ড্যাশবোর্ডে ইন-অ্যাপ নটিফিকেশনও পাঠান</span>
                                </label>
                            )}

                            <button
                                type="submit"
                                disabled={sendForm.processing}
                                className="w-full py-3 rounded-full emerald-gradient text-white text-sm font-extrabold shadow-md hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                            >
                                <Send className="w-4 h-4" />
                                <span>{sendForm.processing ? 'SMS পাঠানো হচ্ছে...' : 'SMS পাঠান'}</span>
                            </button>
                        </form>

                        {/* Right 5 Cols: Mobile Phone SMS Live Preview */}
                        <div className="xl:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4 sticky top-20">
                            <div className="flex items-center justify-between text-xs font-extrabold text-slate-600 pb-2 border-b border-emerald-50">
                                <span className="flex items-center gap-1.5">
                                    <Smartphone className="w-4 h-4 text-brand-600" /> লাইভ মোবাইল SMS প্রিভিউ
                                </span>
                                <span className="text-[11px] font-mono text-brand-700">
                                    Sender: {smsConfig.bulksms_sender_id || 'Not Set'}
                                </span>
                            </div>

                            <div className="mx-auto max-w-[320px] rounded-[28px] bg-slate-900 p-3 shadow-xl">
                                <div className="rounded-[22px] bg-slate-50 overflow-hidden">
                                    <div className="bg-white border-b border-slate-200 px-4 py-3 text-center">
                                        <p className="text-xs font-black text-slate-900">{smsConfig.bulksms_sender_id || 'ATRBD'}</p>
                                        <p className="text-[10px] text-slate-400">Text Message · এখন</p>
                                    </div>
                                    <div className="p-4 min-h-[160px] flex flex-col justify-end">
                                        <div className="bg-emerald-50 border border-emerald-200 text-slate-800 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs whitespace-pre-line leading-relaxed shadow-2xs">
                                            {(sendForm.data.message || 'এখানে আপনার লেখা SMS-টি ঠিক এভাবেই গ্রাহকের মোবাইলে দেখাবে।')
                                                .replace(/\{name\}/g, 'আনোয়ার হোসেন')
                                                .replace(/\{site_name\}/g, 'ATRBD')}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: SENT SMS LOGS */}
                {activeTab === 'logs' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <History className="w-4 h-4 text-brand-600" /> পাঠানো SMS হিস্টোরি
                        </h3>
                        {logs.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-8">এখনো কোনো SMS পাঠানো হয়নি।</p>
                        ) : (
                            <div className="divide-y divide-emerald-50">
                                {logs.map((log) => (
                                    <div key={log.id} className="py-3.5 space-y-1.5 text-xs">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="font-extrabold text-slate-900">{log.audience_label || log.audience_type}</div>
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${log.status === 'sent' ? 'bg-emerald-50 text-brand-700' : log.status === 'partial' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>
                                                    সফল: {log.sent_count}/{log.recipients_count}
                                                </span>
                                                <span className="text-[11px] text-slate-400">{log.created_at?.slice(0, 16).replace('T', ' ')}</span>
                                            </div>
                                        </div>
                                        <p className="text-xs text-slate-600 whitespace-pre-line">{log.message}</p>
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

                {/* TAB 3: BULKSMSBD API SETTINGS & TEST */}
                {activeTab === 'settings' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                settingsForm.post('/admin/sms/settings', {
                                    preserveScroll: true,
                                    onSuccess: () => settingsForm.setData('bulksms_api_key', ''),
                                });
                            }}
                            className="lg:col-span-7 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4"
                        >
                            <div>
                                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Key className="w-4 h-4 text-brand-600" /> BulkSMSBD API ক্রেডেনশিয়াল সেটআপ
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    আপনার API Key ও Sender ID এখানে সেভ করলে SMS নোটিশ এবং মোবাইল OTP ভেরিফিকেশন দুটোই চালু হয়ে যাবে।
                                </p>
                            </div>

                            <div className="space-y-2.5">
                                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-brand-50/70 border border-emerald-100 cursor-pointer text-xs font-bold">
                                    <span className="text-slate-800">ইউজার মোবাইল OTP ভেরিফিকেশন চালু রাখুন</span>
                                    <input
                                        type="checkbox"
                                        checked={settingsForm.data.enable_sms_verification}
                                        onChange={(e) => settingsForm.setData('enable_sms_verification', e.target.checked)}
                                        className="rounded text-brand-600 focus:ring-brand-600"
                                    />
                                </label>
                                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 cursor-pointer text-xs font-bold">
                                    <div>
                                        <span className="text-slate-800 block">পাসওয়ার্ডবিহীন বাংলা মোবাইল SMS OTP লগইন চালু রাখুন</span>
                                        <span className="text-[11px] font-normal text-slate-500">লগইন পেজে মোবাইল নম্বর + ৬-ডিজিট OTP দিয়ে সরাসরি লগইন/সাইন-আপ</span>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={settingsForm.data.enable_sms_otp_login}
                                        onChange={(e) => settingsForm.setData('enable_sms_otp_login', e.target.checked)}
                                        className="rounded text-indigo-600 focus:ring-indigo-600 shrink-0"
                                    />
                                </label>
                            </div>

                            <div className="space-y-3 text-xs">
                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">
                                        API Key {smsConfig.has_api_key ? '(সেভ করা আছে — বদলাতে নতুনটি লিখুন)' : '*'}
                                    </label>
                                    <input
                                        type="password"
                                        required={!smsConfig.has_api_key}
                                        value={settingsForm.data.bulksms_api_key}
                                        onChange={(e) => settingsForm.setData('bulksms_api_key', e.target.value)}
                                        placeholder="আপনার BulkSMSBD API Key লিখুন"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">Sender ID *</label>
                                    <input
                                        type="text"
                                        required
                                        value={settingsForm.data.bulksms_sender_id}
                                        onChange={(e) => settingsForm.setData('bulksms_sender_id', e.target.value)}
                                        placeholder="88096XXXXXXXX"
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono font-bold"
                                    />
                                </div>

                                <div>
                                    <label className="block font-extrabold text-slate-700 mb-1">API Endpoint URL *</label>
                                    <input
                                        type="url"
                                        required
                                        value={settingsForm.data.bulksms_api_url}
                                        onChange={(e) => settingsForm.setData('bulksms_api_url', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-xs font-mono"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                <button type="submit" disabled={settingsForm.processing} className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm">
                                    {settingsForm.processing ? 'সংরক্ষণ হচ্ছে...' : 'SMS API সেভ করুন'}
                                </button>
                                <button
                                    type="button"
                                    disabled={checkingBalance}
                                    onClick={handleCheckBalance}
                                    className="px-5 py-2.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-xs font-extrabold"
                                >
                                    {checkingBalance ? 'চেক হচ্ছে...' : 'লাইভ ব্যালেন্স চেক'}
                                </button>
                                <a
                                    href="https://bulksmsbd.net/login"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 text-xs font-extrabold"
                                >
                                    <span>BulkSMSBD রিচার্জ করুন</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </form>

                        {/* 1-Click Test SMS */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                testForm.post('/admin/sms/test', { preserveScroll: true });
                            }}
                            className="lg:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4"
                        >
                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                <FlaskConical className="w-4 h-4 text-brand-600" /> ১-ক্লিক টেস্ট SMS
                            </h3>
                            <p className="text-xs text-slate-500">
                                API Key ও Sender ID সেভ করার পর আপনার নিজের মোবাইল নম্বরে টেস্ট SMS পাঠিয়ে যাচাই করে নিন।
                            </p>
                            <input
                                type="tel"
                                required
                                value={testForm.data.test_phone}
                                onChange={(e) => testForm.setData('test_phone', e.target.value)}
                                placeholder="017XXXXXXXX"
                                className="w-full rounded-2xl border-slate-200 text-xs font-mono font-bold"
                            />
                            <button type="submit" disabled={testForm.processing} className="w-full py-2.5 rounded-full bg-slate-900 hover:bg-brand-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors">
                                <MessageSquareText className="w-3.5 h-3.5" />
                                <span>{testForm.processing ? 'পাঠানো হচ্ছে...' : 'টেস্ট SMS পাঠান'}</span>
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
