import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    ArrowLeft, UserCheck, Shield, Ban, CheckCircle2, Layers, LogIn,
    Save, ExternalLink, Key, Trash2, Smartphone, Wallet, Crown,
    ShieldCheck, Bell, History, Gift, FileText, Mail, MessageSquareText
} from 'lucide-react';

export default function AdminUserProfile({
    targetUser,
    campaigns = [],
    totalSupporters = 0,
    walletTransactions = [],
    latestKyc = null,
    activeSubscription = null,
    availablePlans = [],
    loginHistories = [],
    referralStats = { count: 0, earnings: 0, code: '' },
}: {
    targetUser: any;
    campaigns: any[];
    totalSupporters: number;
    walletTransactions?: any[];
    latestKyc?: any;
    activeSubscription?: any;
    availablePlans?: any[];
    loginHistories?: any[];
    referralStats?: { count: number; earnings: number; code?: string };
}) {
    const { auth, errors = {} } = usePage().props as any;
    const isSuperAdmin = auth?.user?.role === 'super_admin';
    const isSelf = auth?.user?.id === targetUser.id;
    const canModify = !(targetUser.role === 'super_admin' && !isSuperAdmin);
    const isActive = (targetUser.status || 'active') === 'active';

    const [name, setName] = useState(targetUser.name || '');
    const [email, setEmail] = useState(targetUser.email || '');
    const [phone, setPhone] = useState(targetUser.phone || '');
    const [bio, setBio] = useState(targetUser.bio || '');
    const [isSaving, setIsSaving] = useState(false);

    const [newPassword, setNewPassword] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);

    // Wallet adjust state
    const [walletDirection, setWalletDirection] = useState<'credit' | 'debit'>('credit');
    const [walletAmount, setWalletAmount] = useState<string>('100');
    const [walletNote, setWalletNote] = useState('');
    const [savingWallet, setSavingWallet] = useState(false);

    // Manual subscription state
    const [selectedPlanId, setSelectedPlanId] = useState<string>(availablePlans[0]?.id ? String(availablePlans[0].id) : '');
    const [planDays, setPlanDays] = useState<string>('');
    const [savingPlan, setSavingPlan] = useState(false);

    // Direct notification state
    const [notifTitle, setNotifTitle] = useState('');
    const [notifMessage, setNotifMessage] = useState('');
    const [sendingNotif, setSendingNotif] = useState(false);

    // Direct Email notice state (Super Admin)
    const [emailSubject, setEmailSubject] = useState('');
    const [emailBody, setEmailBody] = useState('');
    const [sendingEmail, setSendingEmail] = useState(false);

    // Direct SMS state (Super Admin)
    const [smsPhone, setSmsPhone] = useState(targetUser.phone || '');
    const [smsMessage, setSmsMessage] = useState('');
    const [sendingSms, setSendingSms] = useState(false);

    // Inline KYC note
    const [kycNote, setKycNote] = useState('');
    const [reviewingKyc, setReviewingKyc] = useState(false);

    const handleSaveProfile = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        router.put(`/admin/users/${targetUser.id}`, { name, email, phone: phone.trim() || null, bio }, {
            preserveScroll: true,
            onFinish: () => setIsSaving(false),
        });
    };

    const handleRoleChange = (newRole: string) => {
        router.post(`/admin/users/${targetUser.id}/role`, { role: newRole }, { preserveScroll: true });
    };

    const handleResetPassword = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 8) return;
        setSavingPassword(true);
        router.post(`/admin/users/${targetUser.id}/reset-password`, { password: newPassword }, {
            preserveScroll: true,
            onSuccess: () => setNewPassword(''),
            onFinish: () => setSavingPassword(false),
        });
    };

    const handleWalletAdjust = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingWallet(true);
        router.post(`/admin/users/${targetUser.id}/wallet-adjust`, {
            direction: walletDirection,
            amount: Number(walletAmount),
            note: walletNote,
        }, {
            preserveScroll: true,
            onSuccess: () => setWalletNote(''),
            onFinish: () => setSavingWallet(false),
        });
    };

    const handleAssignPlan = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedPlanId) return;
        setSavingPlan(true);
        router.post(`/admin/users/${targetUser.id}/subscription`, {
            plan_id: Number(selectedPlanId),
            duration_days: planDays ? Number(planDays) : null,
        }, {
            preserveScroll: true,
            onSuccess: () => setPlanDays(''),
            onFinish: () => setSavingPlan(false),
        });
    };

    const handleSendNotification = (e: React.FormEvent) => {
        e.preventDefault();
        setSendingNotif(true);
        router.post(`/admin/users/${targetUser.id}/notify`, {
            title: notifTitle,
            message: notifMessage,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setNotifTitle('');
                setNotifMessage('');
            },
            onFinish: () => setSendingNotif(false),
        });
    };

    const handleSendEmail = (e: React.FormEvent) => {
        e.preventDefault();
        setSendingEmail(true);
        router.post(`/admin/users/${targetUser.id}/send-email`, {
            subject: emailSubject,
            body: emailBody,
            also_notify_in_app: true,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setEmailSubject('');
                setEmailBody('');
            },
            onFinish: () => setSendingEmail(false),
        });
    };

    const handleSendSms = (e: React.FormEvent) => {
        e.preventDefault();
        setSendingSms(true);
        router.post(`/admin/users/${targetUser.id}/send-sms`, {
            phone: smsPhone,
            message: smsMessage,
            also_notify_in_app: false,
        }, {
            preserveScroll: true,
            onSuccess: () => setSmsMessage(''),
            onFinish: () => setSendingSms(false),
        });
    };

    const handleKycDecision = (status: 'verified' | 'rejected') => {
        if (!latestKyc) return;
        setReviewingKyc(true);
        router.post(`/admin/photocard-hub/kyc/${latestKyc.id}`, {
            status,
            admin_note: kycNote,
        }, {
            preserveScroll: true,
            onFinish: () => setReviewingKyc(false),
        });
    };

    const handleTogglePhoneVerify = () => router.post(`/admin/users/${targetUser.id}/toggle-phone-verification`, {}, { preserveScroll: true });
    const handleToggleStatus = () => router.post(`/admin/users/${targetUser.id}/toggle-status`, {}, { preserveScroll: true });
    const handleToggleVerify = () => router.post(`/admin/users/${targetUser.id}/toggle-verification`, {}, { preserveScroll: true });

    const handleImpersonate = () => {
        if (!confirm(`${targetUser.name}-এর অ্যাকাউন্টে প্রবেশ করতে চান?`)) return;
        router.post(`/admin/users/${targetUser.id}/impersonate`);
    };

    const handleDeleteUser = () => {
        if (confirm(`আপনি কি নিশ্চিতভাবে "${targetUser.name}" (${targetUser.email}) অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলতে চান?`)) {
            router.delete(`/admin/users/${targetUser.id}`, {
                onSuccess: () => router.visit('/admin/users'),
            });
        }
    };

    return (
        <AdminLayout
            title={targetUser.name}
            subtitle={targetUser.email}
            actions={
                <div className="flex items-center gap-2">
                    <Link
                        href="/admin/users"
                        className="px-3.5 py-2 rounded-full bg-white border border-emerald-200 hover:bg-brand-50 text-brand-700 text-xs font-extrabold flex items-center gap-1.5"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>সব ইউজার</span>
                    </Link>
                    {isSuperAdmin && !isSelf && (
                        <button
                            type="button"
                            onClick={handleImpersonate}
                            className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                        >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>ইউজার হিসেবে লগইন</span>
                        </button>
                    )}
                </div>
            }
        >
            <Head title={`${targetUser.name} - ইউজার প্রোফাইল`} />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: Summary, Profile Edit, Password & Danger */}
                <div className="lg:col-span-5 space-y-5">
                    {/* Profile Summary Card */}
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-full emerald-gradient text-white font-black text-2xl flex items-center justify-center overflow-hidden shrink-0 shadow-md">
                                {targetUser.avatar_url ? (
                                    <img src={targetUser.avatar_url} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    targetUser.name?.charAt(0)?.toUpperCase() || 'U'
                                )}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-base font-black text-slate-900 truncate">{targetUser.name}</span>
                                    {targetUser.is_verified && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-brand-700 border border-emerald-200">
                                            <CheckCircle2 className="w-3 h-3" /> Verified
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5 mt-1.5 text-[11px] flex-wrap">
                                    <span className="px-2.5 py-0.5 rounded-full bg-brand-50 font-extrabold text-brand-700 uppercase">
                                        {targetUser.role}
                                    </span>
                                    <span className={`px-2.5 py-0.5 rounded-full font-bold ${isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                                        {isActive ? 'Active' : 'Suspended'}
                                    </span>
                                    {targetUser.phone && (
                                        <span className={`px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${targetUser.phone_verified_at ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-700'}`}>
                                            <Smartphone className="w-3 h-3" /> {targetUser.phone} {targetUser.phone_verified_at ? '✓' : ''}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-emerald-50 text-center">
                            <div className="p-2.5 rounded-2xl bg-brand-50/60 border border-emerald-100">
                                <div className="text-[10px] font-bold text-slate-500">ওয়ালেট</div>
                                <div className="text-base font-black text-brand-700 mt-0.5">৳{Number(targetUser.wallet_balance || 0).toFixed(0)}</div>
                            </div>
                            <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                                <div className="text-[10px] font-bold text-slate-500">ফ্রেম</div>
                                <div className="text-base font-black text-slate-900 mt-0.5">{targetUser.campaigns_count ?? campaigns.length}</div>
                            </div>
                            <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                                <div className="text-[10px] font-bold text-slate-500">রেফারেল</div>
                                <div className="text-base font-black text-slate-900 mt-0.5">{referralStats.count}</div>
                            </div>
                        </div>

                        {/* Role Control */}
                        <div className="pt-2 border-t border-emerald-50 space-y-1.5">
                            <label className="text-[11px] font-extrabold text-slate-600 block">অ্যাকাউন্ট রোল</label>
                            <select
                                value={targetUser.role}
                                disabled={!canModify}
                                onChange={(e) => handleRoleChange(e.target.value)}
                                className="w-full rounded-2xl border-slate-200 text-xs font-bold focus:border-brand-600 focus:ring-brand-600 disabled:opacity-60"
                            >
                                <option value="user">User</option>
                                <option value="creator">Creator</option>
                                <option value="admin">Admin</option>
                                {(isSuperAdmin || targetUser.role === 'super_admin') && (
                                    <option value="super_admin">👑 Super Admin</option>
                                )}
                            </select>
                        </div>

                        {/* Quick Toggle Actions */}
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-50">
                            <button type="button" onClick={handleToggleVerify} className="flex-1 py-2 px-3 rounded-full border border-emerald-200 bg-brand-50/70 hover:bg-brand-100 text-xs font-bold text-brand-700 flex items-center justify-center gap-1">
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{targetUser.is_verified ? 'আনভেরিফাই' : 'ভেরিফাই'}</span>
                            </button>
                            <button type="button" disabled={!canModify} onClick={handleTogglePhoneVerify} className="flex-1 py-2 px-3 rounded-full border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-bold text-sky-700 flex items-center justify-center gap-1 disabled:opacity-60">
                                <Smartphone className="w-3.5 h-3.5" />
                                <span>{targetUser.phone_verified_at ? 'ফোন আনভেরিফাই' : 'ফোন ভেরিফাই'}</span>
                            </button>
                            {!isSelf && canModify && (
                                <button type="button" onClick={handleToggleStatus} className={`flex-1 py-2 px-3 rounded-full border text-xs font-bold flex items-center justify-center gap-1 ${isActive ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800' : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'}`}>
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>{isActive ? 'সাসপেন্ড' : 'অ্যাক্টিভ'}</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Edit Profile Form */}
                    <form onSubmit={handleSaveProfile} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                        <h2 className="text-sm font-black text-slate-900 pb-2 border-b border-emerald-50 flex items-center gap-2">
                            <Shield className="w-4 h-4 text-brand-600" /> প্রোফাইল তথ্য এডিট
                        </h2>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">নাম</label>
                            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-2xl border-slate-200 text-xs" required />
                            {errors?.name && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.name}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">ইমেইল</label>
                            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-2xl border-slate-200 text-xs" required />
                            {errors?.email && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.email}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">মোবাইল নম্বর (১১ ডিজিট)</label>
                            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017XXXXXXXX" className="w-full rounded-2xl border-slate-200 text-xs" />
                            {errors?.phone && <p className="text-[11px] text-rose-600 font-semibold mt-1">{errors.phone}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">বায়ো</label>
                            <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-2xl border-slate-200 text-xs" />
                        </div>
                        <button type="submit" disabled={isSaving || !canModify} className="w-full py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-60">
                            <Save className="w-3.5 h-3.5" /> {isSaving ? 'সেভ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
                        </button>
                    </form>

                    {/* Password Reset & Delete */}
                    {canModify && (
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <form onSubmit={handleResetPassword} className="space-y-2.5">
                                <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Key className="w-4 h-4 text-amber-600" /> পাসওয়ার্ড রিসেট
                                </h2>
                                <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)" className="w-full rounded-2xl border-slate-200 text-xs" />
                                <button type="submit" disabled={savingPassword || newPassword.length < 8} className="w-full py-2 rounded-full bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-extrabold">
                                    {savingPassword ? 'আপডেট হচ্ছে...' : 'পাসওয়ার্ড আপডেট'}
                                </button>
                            </form>

                            {!isSelf && (
                                <div className="pt-3 border-t border-slate-100">
                                    <button type="button" onClick={handleDeleteUser} className="w-full py-2.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5">
                                        <Trash2 className="w-3.5 h-3.5" /> অ্যাকাউন্ট স্থায়ীভাবে মুছুন
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* RIGHT COLUMN: Wallet, Subscription, Inline KYC, Direct Notification, Campaigns, Login History */}
                <div className="lg:col-span-7 space-y-5">
                    {/* 1. WALLET ADJUST + MANUAL SUBSCRIPTION (2-Col Grid) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Wallet Control */}
                        <form onSubmit={handleWalletAdjust} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                    <Wallet className="w-4 h-4 text-brand-600" /> ওয়ালেট ব্যালেন্স
                                </h3>
                                <span className="text-sm font-black text-brand-700">৳{Number(targetUser.wallet_balance || 0).toFixed(2)}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                                <button type="button" onClick={() => setWalletDirection('credit')} className={`py-1.5 rounded-full text-xs font-extrabold ${walletDirection === 'credit' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                    + যোগ (Credit)
                                </button>
                                <button type="button" onClick={() => setWalletDirection('debit')} className={`py-1.5 rounded-full text-xs font-extrabold ${walletDirection === 'debit' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                    - কর্তন (Debit)
                                </button>
                            </div>
                            <input type="number" min={1} required value={walletAmount} onChange={(e) => setWalletAmount(e.target.value)} placeholder="টাকার পরিমাণ" className="w-full rounded-2xl border-slate-200 text-xs font-bold" />
                            <input type="text" value={walletNote} onChange={(e) => setWalletNote(e.target.value)} placeholder="কারণ/নোট (ঐচ্ছিক)" className="w-full rounded-2xl border-slate-200 text-xs" />
                            <button type="submit" disabled={savingWallet || !canModify} className="w-full py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50">
                                {savingWallet ? 'প্রসেস হচ্ছে...' : 'ব্যালেন্স আপডেট করুন'}
                            </button>
                        </form>

                        {/* Manual Subscription Assignment */}
                        <form onSubmit={handleAssignPlan} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                    <Crown className="w-4 h-4 text-amber-500" /> প্রিমিয়াম প্যাকেজ
                                </h3>
                                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700">
                                    {activeSubscription?.plan?.name || 'ফ্রি প্ল্যান'}
                                </span>
                            </div>
                            {activeSubscription && (
                                <p className="text-[11px] text-slate-500">
                                    মেয়াদ: {activeSubscription.ends_at ? activeSubscription.ends_at.slice(0, 10) : 'আনলিমিটেড'} · রিল: {activeSubscription.remaining_reels} · ভয়েস: {activeSubscription.remaining_voices}
                                </p>
                            )}
                            <select value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)} className="w-full rounded-2xl border-slate-200 text-xs font-bold">
                                {availablePlans.length === 0 && <option value="">কোনো অ্যাক্টিভ প্ল্যান নেই</option>}
                                {availablePlans.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name_bn || p.name} (৳{Number(p.price).toFixed(0)} · {p.duration_days} দিন)
                                    </option>
                                ))}
                            </select>
                            <input type="number" min={1} value={planDays} onChange={(e) => setPlanDays(e.target.value)} placeholder="কাস্টম দিন (খালি রাখলে প্ল্যানের ডিফল্ট)" className="w-full rounded-2xl border-slate-200 text-xs" />
                            <button type="submit" disabled={savingPlan || !selectedPlanId} className="w-full py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold disabled:opacity-50">
                                {savingPlan ? 'চালু হচ্ছে...' : 'ম্যানুয়ালি প্যাকেজ চালু করুন'}
                            </button>
                        </form>
                    </div>

                    {/* 2. INLINE KYC REVIEW */}
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                <ShieldCheck className="w-4 h-4 text-brand-600" /> KYC ভেরিফিকেশন স্ট্যাটাস
                            </h3>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${targetUser.kyc_status === 'verified' ? 'bg-emerald-50 text-brand-700' : targetUser.kyc_status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                                {targetUser.kyc_status || 'unverified'}
                            </span>
                        </div>

                        {latestKyc ? (
                            <div className="space-y-3 text-xs">
                                <div className="flex flex-wrap items-center gap-2 text-slate-600 font-semibold">
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">ধরন: {latestKyc.document_type}</span>
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200">নম্বর: {latestKyc.document_number}</span>
                                    <a href={`/admin/photocard-hub/kyc/${latestKyc.id}/document/selfie`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold inline-flex items-center gap-1">
                                        <FileText className="w-3 h-3" /> সেলফি
                                    </a>
                                    <a href={`/admin/photocard-hub/kyc/${latestKyc.id}/document/front`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold inline-flex items-center gap-1">
                                        <FileText className="w-3 h-3" /> Front
                                    </a>
                                    {latestKyc.back_image_url && (
                                        <a href={`/admin/photocard-hub/kyc/${latestKyc.id}/document/back`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold inline-flex items-center gap-1">
                                            <FileText className="w-3 h-3" /> Back
                                        </a>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input type="text" value={kycNote} onChange={(e) => setKycNote(e.target.value)} placeholder="অ্যাডমিন নোট (ঐচ্ছিক)" className="flex-1 min-w-[180px] rounded-2xl border-slate-200 text-xs" />
                                    <button type="button" disabled={reviewingKyc} onClick={() => handleKycDecision('verified')} className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                        ✓ অনুমোদন
                                    </button>
                                    <button type="button" disabled={reviewingKyc} onClick={() => handleKycDecision('rejected')} className="px-4 py-2 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold">
                                        ✕ বাতিল
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400">এই ইউজার এখনো কোনো KYC ডকুমেন্ট জমা দেননি।</p>
                        )}
                    </div>

                    {/* 3. DIRECT IN-APP NOTIFICATION & EMAIL NOTICE */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <form onSubmit={handleSendNotification} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                <Bell className="w-4 h-4 text-brand-600" /> ইন-অ্যাপ নটিফিকেশন পাঠান
                            </h3>
                            <input type="text" required value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="শিরোনাম (যেমন: পেমেন্ট আপডেট)" className="w-full rounded-2xl border-slate-200 text-xs font-bold" />
                            <textarea rows={2} required value={notifMessage} onChange={(e) => setNotifMessage(e.target.value)} placeholder="বার্তা লিখুন..." className="w-full rounded-2xl border-slate-200 text-xs" />
                            <button type="submit" disabled={sendingNotif} className="w-full py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-xs font-extrabold">
                                {sendingNotif ? 'পাঠানো হচ্ছে...' : 'নটিফিকেশন পাঠান'}
                            </button>
                        </form>

                        {isSuperAdmin && (
                            <form onSubmit={handleSendEmail} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                        <Mail className="w-4 h-4 text-brand-600" /> সরাসরি ইমেইল নোটিশ
                                    </h3>
                                    <Link href="/admin/emails" className="text-[10px] font-extrabold text-brand-600 hover:underline">
                                        বাল্ক মেইল →
                                    </Link>
                                </div>
                                <input type="text" required value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="ইমেইলের বিষয় (Subject)..." className="w-full rounded-2xl border-slate-200 text-xs font-bold" />
                                <textarea rows={2} required value={emailBody} onChange={(e) => setEmailBody(e.target.value)} placeholder={`${targetUser.email} ঠিকানায় নোটিশ লিখুন...`} className="w-full rounded-2xl border-slate-200 text-xs" />
                                <button type="submit" disabled={sendingEmail} className="w-full py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                    {sendingEmail ? 'মেইল যাচ্ছে...' : 'ইমেইল পাঠান'}
                                </button>
                            </form>
                        )}
                    </div>

                    {/* 3B. DIRECT SMS NOTICE (Super Admin) */}
                    {isSuperAdmin && (
                        <form onSubmit={handleSendSms} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                    <MessageSquareText className="w-4 h-4 text-brand-600" /> সরাসরি SMS পাঠান
                                </h3>
                                <Link href="/admin/sms" className="text-[10px] font-extrabold text-brand-600 hover:underline">
                                    বাল্ক SMS সেন্টার →
                                </Link>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <input
                                    type="tel"
                                    required
                                    value={smsPhone}
                                    onChange={(e) => setSmsPhone(e.target.value)}
                                    placeholder="017XXXXXXXX"
                                    className="rounded-2xl border-slate-200 text-xs font-mono font-bold"
                                />
                                <input
                                    type="text"
                                    required
                                    value={smsMessage}
                                    onChange={(e) => setSmsMessage(e.target.value)}
                                    placeholder="SMS বার্তা লিখুন (যেমন: প্রিয় {name}, ATRBD থেকে নোটিশ...)"
                                    className="sm:col-span-2 rounded-2xl border-slate-200 text-xs"
                                />
                            </div>
                            <div className="flex justify-end">
                                <button type="submit" disabled={sendingSms} className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold">
                                    {sendingSms ? 'SMS যাচ্ছে...' : 'SMS পাঠান'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* 4. USER'S CAMPAIGNS */}
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-50">
                            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Layers className="w-4 h-4 text-brand-600" />
                                <span>ইউজারের ফ্রেম ও ক্যাম্পেইন ({campaigns.length} · মোট সাপোর্টার {totalSupporters})</span>
                            </h2>
                        </div>

                        {campaigns.length > 0 ? (
                            <div className="space-y-2.5">
                                {campaigns.map((c: any) => (
                                    <div key={c.id} className="p-3 rounded-2xl bg-brand-50/40 border border-emerald-100 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="text-xs font-extrabold text-slate-900 truncate">{c.title_bn || c.title}</div>
                                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                                                <span>{c.supporters_count || 0} সাপোর্টার</span>
                                                <span>·</span>
                                                <span className="uppercase font-bold text-brand-700">{c.status}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <Link href={`/campaigns/${c.slug}`} className="px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-xs font-bold text-slate-700 hover:text-brand-700 flex items-center gap-1">
                                                <ExternalLink className="w-3 h-3" /> দেখুন
                                            </Link>
                                            <Link href={`/campaigns/${c.id}/edit`} className="px-3 py-1.5 rounded-full bg-brand-600 text-white text-xs font-bold">
                                                এডিট
                                            </Link>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400 py-6 text-center">এই ইউজার এখনো কোনো ফ্রেম তৈরি করেননি।</p>
                        )}
                    </div>

                    {/* 5. RECENT WALLET & LOGIN HISTORY (2-Col) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                <Gift className="w-4 h-4 text-amber-500" /> সাম্প্রতিক লেনদেন ও রেফারেল
                            </h3>
                            <p className="text-[11px] text-slate-500 font-semibold">
                                রেফারেল কোড: <span className="font-mono text-brand-700">{referralStats.code || '—'}</span> · রেফারেল আয়: ৳{referralStats.earnings.toFixed(0)}
                            </p>
                            {walletTransactions.length === 0 ? (
                                <p className="text-xs text-slate-400 py-3">কোনো লেনদেন নেই।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50 text-xs">
                                    {walletTransactions.slice(0, 5).map((tx: any) => (
                                        <div key={tx.id} className="py-2 flex items-center justify-between">
                                            <span className="text-slate-700 font-semibold truncate pr-2">{tx.note || tx.type}</span>
                                            <span className="font-black text-brand-700 shrink-0">৳{Number(tx.amount).toFixed(0)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                <History className="w-4 h-4 text-brand-600" /> সাম্প্রতিক লগইন হিস্টোরি
                            </h3>
                            {loginHistories.length === 0 ? (
                                <p className="text-xs text-slate-400 py-3">কোনো লগইন হিস্টোরি নেই।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50 text-xs">
                                    {loginHistories.slice(0, 5).map((h: any) => (
                                        <div key={h.id} className="py-2 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-bold text-slate-800 truncate">{h.device_label || 'Web'}</p>
                                                <p className="text-[10px] text-slate-400">{h.ip_address}</p>
                                            </div>
                                            <span className="text-[10px] text-slate-400 shrink-0">{h.logged_in_at?.slice(0, 16).replace('T', ' ')}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
