import React, { useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import { PageProps } from '@/types';
import {
    User, Briefcase, ShieldCheck, Camera, Lock, CheckCircle2,
    AlertTriangle, Globe, Phone, History, ArrowLeft, Clock, X
} from 'lucide-react';

interface LoginHistoryItem {
    id: number;
    ip_address?: string;
    device_label?: string;
    logged_in_at?: string;
}

export default function Edit({
    mustVerifyEmail,
    status,
    kycStatus = 'unverified',
    latestKyc = null,
    loginHistories = [],
}: PageProps<{
    mustVerifyEmail: boolean;
    status?: string;
    kycStatus?: string;
    latestKyc?: { id: number; status: string; admin_note?: string } | null;
    loginHistories?: LoginHistoryItem[];
}>) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const user = auth?.user;
    const [activeTab, setActiveTab] = useState<'personal' | 'portfolio' | 'security'>('personal');
    const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatar_url || null);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [kycModalOpen, setKycModalOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const kycForm = useForm({
        document_type: 'nid',
        document_number: '',
        selfie_file: null as File | null,
        front_file: null as File | null,
        back_file: null as File | null,
    });

    // Phone OTP state (synced with personalForm phone)
    const [phoneInput, setPhoneInput] = useState(user?.phone || '');
    const [otpInput, setOtpInput] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [sendingOtp, setSendingOtp] = useState(false);
    const [verifyingOtp, setVerifyingOtp] = useState(false);
    const [otpError, setOtpError] = useState<string | null>(null);
    const [otpSuccess, setOtpSuccess] = useState<string | null>(null);
    const smsOtpEnabled = platform_settings?.enable_sms_verification !== false;

    const personalForm = useForm({
        _method: 'patch',
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        avatar: null as File | null,
    });

    const portfolioForm = useForm({
        _method: 'patch',
        username: user?.username || '',
        bio: user?.bio || '',
        social_links: {
            facebook: user?.social_links?.facebook || '',
            whatsapp: user?.social_links?.whatsapp || '',
            website: user?.social_links?.website || '',
        },
    });

    const requireKycForPortfolio = platform_settings?.require_kyc_for_portfolio !== false;
    const isPortfolioUnlocked = !requireKycForPortfolio || kycStatus === 'verified' || ['admin', 'super_admin'].includes(user?.role);

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        if (!file) return;
        personalForm.setData('avatar', file);
        setAvatarFailed(false);
        setAvatarPreview(URL.createObjectURL(file));
    };

    const submitPersonal = (e: React.FormEvent) => {
        e.preventDefault();
        personalForm.post(route('profile.update'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setPhoneInput(personalForm.data.phone);
                personalForm.setData('avatar', null);
            },
        });
    };

    const submitPortfolio = (e: React.FormEvent) => {
        e.preventDefault();
        portfolioForm.post(route('profile.update'), {
            preserveScroll: true,
        });
    };

    const handleSendOtp = () => {
        setOtpError(null);
        setOtpSuccess(null);
        setSendingOtp(true);
        router.post('/phone/send-otp', { phone: phoneInput }, {
            preserveScroll: true,
            onSuccess: (page: any) => {
                const flashErr = page?.props?.flash?.error;
                const flashOk = page?.props?.flash?.success;
                if (flashErr) {
                    setOtpSent(false);
                    setOtpError(flashErr);
                } else {
                    setOtpSent(true);
                    setOtpSuccess(flashOk || 'আপনার মোবাইলে ৬ ডিজিটের ভেরিফিকেশন কোড (OTP) পাঠানো হয়েছে।');
                }
                if (page?.props?.auth?.user?.phone) {
                    personalForm.setData('phone', page.props.auth.user.phone);
                    setPhoneInput(page.props.auth.user.phone);
                }
            },
            onError: (errs: any) => {
                setOtpSent(false);
                setOtpError(errs?.phone || Object.values(errs || {})[0] || 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।');
            },
            onFinish: () => setSendingOtp(false),
        });
    };

    const handleVerifyOtp = () => {
        setOtpError(null);
        setOtpSuccess(null);
        setVerifyingOtp(true);
        router.post('/phone/verify-otp', { otp: otpInput }, {
            preserveScroll: true,
            onSuccess: (page: any) => {
                const flashErr = page?.props?.flash?.error;
                const flashOk = page?.props?.flash?.success;
                if (flashErr) {
                    setOtpError(flashErr);
                } else {
                    setOtpSent(false);
                    setOtpInput('');
                    setOtpSuccess(flashOk || 'আপনার মোবাইল নম্বরটি সফলভাবে ভেরিফাইড হয়েছে!');
                }
            },
            onError: (errs: any) => {
                setOtpError(errs?.otp || Object.values(errs || {})[0] || 'ভুল OTP কোড দিয়েছেন।');
            },
            onFinish: () => setVerifyingOtp(false),
        });
    };

    return (
        <MainLayout>
            <Head title="প্রোফাইল সেটিংস" />

            {/* Soft Radial Mint Hero Header (PhotocardBD style) */}
            <section className="relative bg-gradient-to-b from-emerald-100/80 via-[#f0fdf4] to-transparent pt-8 pb-16 border-b border-emerald-100/70">
                <div className="max-w-3xl mx-auto px-4 text-center space-y-2.5">
                    <div className="flex items-center justify-center gap-2">
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-brand-700 border border-emerald-200 text-[11px] font-extrabold hover:bg-brand-50 transition-all"
                        >
                            <ArrowLeft className="w-3 h-3" /> ড্যাশবোর্ড
                        </Link>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-600 text-white text-[11px] font-extrabold">
                            প্রোফাইল সেটিংস
                        </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                        হ্যালো, {user?.name?.split(' ')[0]} 👋
                    </h1>
                    <p className="text-xs font-bold text-slate-500">
                        {user?.username ? `@${user.username}` : user?.email}
                    </p>
                </div>

                {/* Floating 3-Tab Pill Switcher on Hero Boundary */}
                <div className="max-w-xl mx-auto px-4 -mb-22 mt-6 relative z-20">
                    <div className="bg-white rounded-full p-1.5 shadow-card border border-emerald-100 grid grid-cols-3 gap-1">
                        <button
                            type="button"
                            onClick={() => setActiveTab('personal')}
                            className={`py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'personal' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                            }`}
                        >
                            <User className="w-3.5 h-3.5" />
                            <span>ব্যক্তিগত তথ্য</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('portfolio')}
                            className={`py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'portfolio' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                            }`}
                        >
                            <Briefcase className="w-3.5 h-3.5" />
                            <span>পোর্টফোলিও</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('security')}
                            className={`py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'security' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                            }`}
                        >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>সিকিউরিটি</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Centered Main Card */}
            <div className="max-w-3xl mx-auto px-4 pt-12 pb-16 space-y-6">
                {flash?.success && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold">
                        {flash.error}
                    </div>
                )}

                {/* TAB 1: PERSONAL INFO */}
                {activeTab === 'personal' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8 space-y-6">
                        <form onSubmit={submitPersonal} className="space-y-6">
                            {/* Avatar Upload */}
                            <div className="flex flex-col items-center text-center space-y-2">
                                <div className="relative">
                                    <div className="w-24 h-24 rounded-full emerald-gradient text-white font-black text-3xl flex items-center justify-center overflow-hidden ring-4 ring-emerald-50 shadow-md">
                                        {avatarPreview && !avatarFailed ? (
                                            <img
                                                src={avatarPreview}
                                                alt={user?.name}
                                                onError={() => setAvatarFailed(true)}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <span>{user?.name?.charAt(0)?.toUpperCase() || 'U'}</span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="absolute bottom-0 right-0 w-8 h-8 rounded-full emerald-gradient text-white border-2 border-white flex items-center justify-center shadow-md hover:scale-105 transition-transform"
                                        title="ছবি পরিবর্তন করুন"
                                    >
                                        <Camera className="w-4 h-4" />
                                    </button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleAvatarChange}
                                        className="hidden"
                                    />
                                </div>
                                <p className="text-[11px] text-slate-400 font-semibold">
                                    JPG, PNG বা WEBP · সর্বোচ্চ সাইজ ২MB
                                </p>
                                {personalForm.errors.avatar && (
                                    <p className="text-xs font-bold text-rose-600">{personalForm.errors.avatar}</p>
                                )}
                            </div>

                            {/* Name & Phone 2-column */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">আপনার সম্পূর্ণ নাম *</label>
                                    <input
                                        type="text"
                                        required
                                        value={personalForm.data.name}
                                        onChange={(e) => personalForm.setData('name', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                    />
                                    {personalForm.errors.name && <p className="text-xs font-bold text-rose-600 mt-1">{personalForm.errors.name}</p>}
                                </div>

                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                        <label className="block text-xs font-extrabold text-slate-700">মোবাইল নম্বর (১১ ডিজিট)</label>
                                        {user?.phone_verified_at && (
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 text-[10px] font-extrabold">
                                                ✓ ভেরিফাইড
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        type="tel"
                                        readOnly={Boolean(user?.phone_verified_at)}
                                        value={personalForm.data.phone}
                                        onChange={(e) => {
                                            if (user?.phone_verified_at) return;
                                            personalForm.setData('phone', e.target.value);
                                            setPhoneInput(e.target.value);
                                        }}
                                        placeholder="017XXXXXXXX বা +88017XXXXXXXX"
                                        className={`w-full rounded-2xl text-sm font-semibold ${
                                            user?.phone_verified_at
                                                ? 'border-emerald-200 bg-emerald-50/40 text-slate-600 cursor-not-allowed'
                                                : 'border-slate-200 focus:border-brand-600 focus:ring-brand-600'
                                        }`}
                                    />
                                    {user?.phone_verified_at && (
                                        <p className="text-[11px] text-slate-500 mt-1">ভেরিফাইড নম্বর নিরাপত্তার স্বার্থে লক করা হয়েছে। পরিবর্তনের জন্য সাপোর্টে যোগাযোগ করুন।</p>
                                    )}
                                    {personalForm.errors.phone && <p className="text-xs font-bold text-rose-600 mt-1">{personalForm.errors.phone}</p>}
                                </div>
                            </div>

                            {/* Email */}
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <label className="block text-xs font-extrabold text-slate-700">ইমেইল এড্রেস</label>
                                    {user?.email_verified_at ? (
                                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 text-[10px] font-extrabold">
                                            ✓ ইমেইল ভেরিফাইড
                                        </span>
                                    ) : (
                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-extrabold">
                                            ভেরিফাইড নয়
                                        </span>
                                    )}
                                </div>
                                <input
                                    type="email"
                                    required
                                    readOnly={Boolean(user?.email_verified_at)}
                                    value={personalForm.data.email}
                                    onChange={(e) => {
                                        if (user?.email_verified_at) return;
                                        personalForm.setData('email', e.target.value);
                                    }}
                                    className={`w-full rounded-2xl text-sm font-semibold ${
                                        user?.email_verified_at
                                            ? 'border-emerald-200 bg-emerald-50/40 text-slate-600 cursor-not-allowed'
                                            : 'border-slate-200 focus:border-brand-600 focus:ring-brand-600'
                                    }`}
                                />
                                {user?.email_verified_at && (
                                    <p className="text-[11px] text-slate-500 mt-1">ভেরিফাইড ইমেইল নিরাপত্তার স্বার্থে লক করা হয়েছে।</p>
                                )}
                                {personalForm.errors.email && <p className="text-xs font-bold text-rose-600 mt-1">{personalForm.errors.email}</p>}

                                {mustVerifyEmail && user?.email_verified_at === null && platform_settings?.enable_email_verification !== false && (
                                    <div className="mt-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                                        <span className="font-bold">আপনার ইমেইল এখনো ভেরিফাই করা হয়নি।</span>
                                        <Link
                                            href={route('verification.send')}
                                            method="post"
                                            as="button"
                                            className="px-3.5 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold transition-colors"
                                        >
                                            ভেরিফিকেশন লিংক পাঠান
                                        </Link>
                                        {status === 'verification-link-sent' && (
                                            <span className="w-full text-brand-700 font-extrabold">✓ আপনার ইমেইলে নতুন ভেরিফিকেশন লিংক পাঠানো হয়েছে! ইনবক্স চেক করুন।</span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                {personalForm.recentlySuccessful && (
                                    <span className="text-xs font-extrabold text-brand-700 flex items-center gap-1">
                                        <CheckCircle2 className="w-4 h-4" /> সেভ হয়েছে
                                    </span>
                                )}
                                <button
                                    type="submit"
                                    disabled={personalForm.processing}
                                    className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md hover:opacity-95 disabled:opacity-50 transition-all"
                                >
                                    {personalForm.processing ? 'সেভ হচ্ছে...' : 'তথ্য সেভ করুন'}
                                </button>
                            </div>
                        </form>

                        {/* SMS OTP Verification Card */}
                        <div className="pt-6 border-t border-emerald-100 space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                        <Phone className="w-4 h-4 text-brand-600" /> মোবাইল নম্বর ভেরিফিকেশন (SMS OTP)
                                    </h3>
                                    <p className="text-xs text-slate-500">আপনার ১১ ডিজিটের বাংলাদেশি নম্বর OTP দিয়ে ভেরিফাই করুন (017... / +88017... / বাংলা সংখ্যা সাপোর্টেড)।</p>
                                </div>
                                {user?.phone_verified_at ? (
                                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 text-[11px] font-extrabold">
                                        ✓ ভেরিফাইড ({user.phone})
                                    </span>
                                ) : (
                                    <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-extrabold">
                                        ভেরিফাইড নয়
                                    </span>
                                )}
                            </div>

                            {user?.phone_verified_at ? (
                                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />
                                    <span>আপনার মোবাইল নম্বর ({user.phone}) সফলভাবে ভেরিফাইড হয়েছে। পুনরায় OTP কোড পাঠানোর প্রয়োজন নেই।</span>
                                </div>
                            ) : (
                                <>
                                    {!smsOtpEnabled && (
                                        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                                            SMS OTP ভেরিফিকেশন বর্তমানে সুপার অ্যাডমিন দ্বারা বন্ধ আছে। অ্যাডমিন প্যানেলের "SMS OTP ভেরিফিকেশন" সুইচ চালু করলে OTP পাঠানো যাবে।
                                        </div>
                                    )}

                                    <div className="flex flex-wrap gap-2">
                                        <input
                                            type="tel"
                                            value={phoneInput}
                                            onChange={(e) => {
                                                setPhoneInput(e.target.value);
                                                setOtpError(null);
                                                setOtpSuccess(null);
                                            }}
                                            placeholder="017XXXXXXXX"
                                            className="flex-1 min-w-[200px] rounded-2xl border-slate-200 text-xs font-bold"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleSendOtp}
                                            disabled={sendingOtp || !phoneInput.trim() || !smsOtpEnabled}
                                            className="px-5 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-600 hover:text-white text-xs font-extrabold disabled:opacity-50 transition-all"
                                        >
                                            {sendingOtp ? 'পাঠানো হচ্ছে...' : 'OTP কোড পাঠান'}
                                        </button>
                                    </div>
                                    {otpError && (
                                        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                                            {otpError}
                                        </div>
                                    )}
                                    {otpSuccess && (
                                        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                                            {otpSuccess}
                                        </div>
                                    )}

                                    {otpSent && (
                                        <div className="p-3.5 bg-brand-50 rounded-2xl border border-emerald-200 flex flex-wrap items-center gap-2">
                                            <input
                                                type="text"
                                                maxLength={6}
                                                value={otpInput}
                                                onChange={(e) => setOtpInput(e.target.value)}
                                                placeholder="৬ ডিজিটের OTP"
                                                className="w-40 rounded-xl border-emerald-200 text-xs font-mono font-bold text-center tracking-widest"
                                            />
                                            <button
                                                type="button"
                                                onClick={handleVerifyOtp}
                                                disabled={verifyingOtp || otpInput.length !== 6}
                                                className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50"
                                            >
                                                {verifyingOtp ? 'যাচাই হচ্ছে...' : 'ভেরিফাই করুন'}
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: CREATOR PORTFOLIO (With KYC Blur-Lock) */}
                {activeTab === 'portfolio' && (
                    <div className="relative bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8 overflow-hidden">
                        {!isPortfolioUnlocked && (
                            <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-sm flex items-center justify-center p-6">
                                <div className="bg-white rounded-[24px] border border-emerald-200 shadow-2xl max-w-md w-full p-6 text-center space-y-3">
                                    {kycStatus === 'pending' ? (
                                        <>
                                            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
                                                <Clock className="w-6 h-6" />
                                            </div>
                                            <h3 className="text-base font-black text-slate-900">KYC রিভিউয়ের অপেক্ষায় আছে</h3>
                                            <p className="text-xs text-slate-600 leading-relaxed">
                                                আপনার ভেরিফিকেশন ডকুমেন্ট জমা হয়েছে। অ্যাডমিন অনুমোদন করলেই পোর্টফোলিও ও ক্রিয়েটর ইনকাম অটোমেটিক আনলক হয়ে যাবে।
                                            </p>
                                            <Link
                                                href="/dashboard"
                                                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold hover:bg-brand-100"
                                            >
                                                ড্যাশবোর্ডে ফিরে যান
                                            </Link>
                                        </>
                                    ) : (
                                        <>
                                            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
                                                <Lock className="w-6 h-6" />
                                            </div>
                                            <h3 className="text-base font-black text-slate-900">
                                                {kycStatus === 'rejected' ? 'KYC পুনরায় জমা দিন' : 'পোর্টফোলিও লক করা আছে'}
                                            </h3>
                                            <p className="text-xs text-slate-600 leading-relaxed">
                                                {kycStatus === 'rejected'
                                                    ? (latestKyc?.admin_note
                                                        ? `কারণ: ${latestKyc.admin_note} — অনুগ্রহ করে সঠিক ডকুমেন্ট দিয়ে পুনরায় জমা দিন।`
                                                        : 'আপনার আগের KYC আবেদনটি বাতিল হয়েছে। অনুগ্রহ করে সঠিক ডকুমেন্ট দিয়ে পুনরায় জমা দিন।')
                                                    : 'ক্রিয়েটর পোর্টফোলিও সেটআপ করতে এবং ডিজাইন সেল করে ইনকাম করতে আপনার NID/পাসপোর্ট দিয়ে KYC ভেরিফিকেশন সম্পন্ন করুন।'}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setKycModalOpen(true)}
                                                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md hover:opacity-95 transition-all"
                                            >
                                                {kycStatus === 'rejected' ? 'পুনরায় KYC জমা দিন' : 'এখনই একাউন্ট ভেরিফাই করুন'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}

                        <form onSubmit={submitPortfolio} className={`space-y-4 ${!isPortfolioUnlocked ? 'select-none pointer-events-none opacity-60' : ''}`}>
                            <div>
                                <h2 className="text-base font-black text-slate-900">ক্রিয়েটর পোর্টফোলিও ও সোশ্যাল লিংক</h2>
                                <p className="text-xs text-slate-500">আপনার পাবলিক ক্রিয়েটর প্রোফাইলে এই তথ্যগুলো দেখাবে।</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ইউজারনেম (ইউনিক লিংক)</label>
                                    <div className="flex items-center rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                                        <span className="px-3 text-xs font-bold text-slate-400">@</span>
                                        <input
                                            type="text"
                                            value={portfolioForm.data.username}
                                            onChange={(e) => portfolioForm.setData('username', e.target.value)}
                                            placeholder="yourname"
                                            className="w-full border-0 bg-white text-sm font-semibold focus:ring-0"
                                        />
                                    </div>
                                    {portfolioForm.errors.username && <p className="text-xs font-bold text-rose-600 mt-1">{portfolioForm.errors.username}</p>}
                                </div>

                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ওয়েবসাইট</label>
                                    <div className="relative">
                                        <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                                        <input
                                            type="text"
                                            value={portfolioForm.data.social_links.website}
                                            onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, website: e.target.value })}
                                            placeholder="https://yoursite.com"
                                            className="w-full pl-9 rounded-2xl border-slate-200 text-sm font-semibold"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">আপনার সম্পর্কে (Bio)</label>
                                <textarea
                                    rows={3}
                                    value={portfolioForm.data.bio}
                                    onChange={(e) => portfolioForm.setData('bio', e.target.value)}
                                    placeholder="গ্রাফিক ডিজাইনার / কনটেন্ট ক্রিয়েটর..."
                                    className="w-full rounded-2xl border-slate-200 text-sm"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ফেসবুক প্রোফাইল লিংক</label>
                                    <input
                                        type="text"
                                        value={portfolioForm.data.social_links.facebook}
                                        onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, facebook: e.target.value })}
                                        placeholder="https://facebook.com/username"
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">হোয়াটসঅ্যাপ নম্বর</label>
                                    <input
                                        type="text"
                                        value={portfolioForm.data.social_links.whatsapp}
                                        onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, whatsapp: e.target.value })}
                                        placeholder="017XXXXXXXX"
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                {portfolioForm.recentlySuccessful && (
                                    <span className="text-xs font-extrabold text-brand-700 flex items-center gap-1">
                                        <CheckCircle2 className="w-4 h-4" /> পোর্টফোলিও সেভ হয়েছে
                                    </span>
                                )}
                                <button
                                    type="submit"
                                    disabled={portfolioForm.processing}
                                    className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50"
                                >
                                    {portfolioForm.processing ? 'আপডেট হচ্ছে...' : 'পোর্টফোলিও আপডেট করুন'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* TAB 3: SECURITY & PASSWORD */}
                {activeTab === 'security' && (
                    <div className="space-y-5">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8">
                            <UpdatePasswordForm className="max-w-xl" />
                        </div>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8 space-y-4">
                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                <History className="w-4 h-4 text-brand-600" /> সাম্প্রতিক লগইন হিস্টোরি
                            </h3>
                            {loginHistories.length === 0 ? (
                                <p className="text-xs text-slate-400">কোনো লগইন হিস্টোরি পাওয়া যায়নি।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {loginHistories.map((h) => (
                                        <div key={h.id} className="py-2.5 flex items-center justify-between text-xs">
                                            <div>
                                                <p className="font-bold text-slate-900">{h.device_label || 'Web Session'}</p>
                                                <p className="text-[11px] text-slate-500">IP: {h.ip_address || '127.0.0.1'}</p>
                                            </div>
                                            <span className="text-[11px] text-slate-400">{h.logged_in_at?.slice(0, 16).replace('T', ' ')}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-[24px] border border-rose-200/80 shadow-card p-6 sm:p-8">
                            <div className="flex items-center gap-2 text-rose-700 text-xs font-extrabold mb-3">
                                <AlertTriangle className="w-4 h-4" /> বিপজ্জনক জোন (Danger Zone)
                            </div>
                            <DeleteUserForm className="max-w-xl" />
                        </div>
                    </div>
                )}
            </div>

            {/* Direct Inline KYC Verification Modal */}
            {kycModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            kycForm.post('/dashboard/kyc', {
                                forceFormData: true,
                                preserveScroll: true,
                                onSuccess: () => {
                                    setKycModalOpen(false);
                                    kycForm.reset();
                                },
                            });
                        }}
                        className="bg-white rounded-[24px] max-w-md w-full p-6 space-y-3.5 shadow-2xl border border-emerald-100"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">ভেরিফিকেশন সেন্টার (KYC)</h3>
                            <button type="button" onClick={() => setKycModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-500">
                            আপনার তথ্য সম্পূর্ণ গোপন ও নিরাপদ স্টোরেজে সংরক্ষিত থাকে।
                        </p>
                        <select
                            value={kycForm.data.document_type}
                            onChange={(e) => kycForm.setData('document_type', e.target.value)}
                            className="w-full rounded-2xl border-slate-200 text-xs font-bold"
                        >
                            <option value="nid">জাতীয় পরিচয়পত্র (NID)</option>
                            <option value="passport">পাসপোর্ট</option>
                            <option value="driving_license">ড্রাইভিং লাইসেন্স</option>
                        </select>
                        <input
                            type="text"
                            required
                            placeholder="ডকুমেন্ট নম্বর (যেমন: 1234567890)"
                            value={kycForm.data.document_number}
                            onChange={(e) => kycForm.setData('document_number', e.target.value)}
                            className="w-full rounded-2xl border-slate-200 text-xs"
                        />
                        <div className="space-y-2 text-xs">
                            <label className="block font-bold">আপনার সেলফি * (সর্বোচ্চ ৫MB)</label>
                            <input type="file" required accept="image/*" onChange={(e) => kycForm.setData('selfie_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                            <label className="block font-bold">ডকুমেন্টের সামনের অংশ (Front Side) *</label>
                            <input type="file" required accept="image/*" onChange={(e) => kycForm.setData('front_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                            <label className="block font-bold">ডকুমেন্টের পেছনের অংশ (Back Side)</label>
                            <input type="file" accept="image/*" onChange={(e) => kycForm.setData('back_file', e.target.files?.[0] || null)} className="w-full text-xs" />
                        </div>
                        {Object.values(kycForm.errors).length > 0 && (
                            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700 space-y-0.5">
                                {Object.values(kycForm.errors).map((err, i) => (
                                    <div key={i}>{String(err)}</div>
                                ))}
                            </div>
                        )}
                        <button type="submit" disabled={kycForm.processing} className="w-full py-3 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50">
                            {kycForm.processing ? 'জমা হচ্ছে...' : 'KYC তথ্য জমা দিন'}
                        </button>
                    </form>
                </div>
            )}
        </MainLayout>
    );
}
