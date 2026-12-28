import React, { useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import GamificationCard, { GamificationData } from '@/Components/GamificationCard';
import CreatorIdCard from '@/Components/CreatorIdCard';
import TwoFactorCard from '@/Components/TwoFactorCard';
import { PageProps } from '@/types';
import {
    User, Briefcase, ShieldCheck, Camera, Lock, CheckCircle2,
    AlertTriangle, Globe, Phone, History, ArrowLeft, Clock, X, Sparkles, MapPin, Award, Copy, Check, QrCode
} from 'lucide-react';
import { BD_DISTRICTS } from '@/lib/bdDistricts';

interface CompletionItem {
    key: string;
    label_bn: string;
    hint_bn: string;
    weight: number;
    earned: number;
    done: boolean;
    partial: boolean;
    tab: 'personal' | 'portfolio';
}

interface ProfileCompletionData {
    percent: number;
    completed_weight: number;
    total_weight: number;
    is_complete: boolean;
    reward_claimed: boolean;
    items: CompletionItem[];
    missing: CompletionItem[];
    next_item: CompletionItem | null;
}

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
    profileCompletion = null,
    gamification = null,
    creatorStats = { campaigns_count: 0, followers_count: 0, supporters_sum: 0 },
}: PageProps<{
    mustVerifyEmail: boolean;
    status?: string;
    kycStatus?: string;
    latestKyc?: { id: number; status: string; admin_note?: string } | null;
    loginHistories?: LoginHistoryItem[];
    profileCompletion?: ProfileCompletionData | null;
    gamification?: GamificationData | null;
    creatorStats?: { campaigns_count: number; followers_count: number; supporters_sum: number };
}>) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const user = auth?.user;
    const initialTab = (() => {
        if (typeof window === 'undefined') return 'personal';
        const q = new URLSearchParams(window.location.search).get('tab');
        if (q === 'portfolio' || q === 'security' || q === 'personal') return q;
        return 'personal';
    })();
    const [activeTab, setActiveTab] = useState<'personal' | 'portfolio' | 'security'>(initialTab);
    const [copiedProfileUrl, setCopiedProfileUrl] = useState(false);
    const [showQrCard, setShowQrCard] = useState(false);

    const switchTab = (next: 'personal' | 'portfolio' | 'security') => {
        setActiveTab(next);
        try {
            const u = new URL(window.location.href);
            u.searchParams.set('tab', next);
            window.history.replaceState({}, '', u.pathname + u.search);
        } catch {
            // ignore history error
        }
    };

    const handleCopyPublicProfile = async () => {
        if (!user?.username) return;
        const fullUrl = `${window.location.origin}/@${user.username}`;
        try {
            await navigator.clipboard.writeText(fullUrl);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = fullUrl;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        setCopiedProfileUrl(true);
        setTimeout(() => setCopiedProfileUrl(false), 1800);
    };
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
        district: user?.district || '',
        address: user?.address || '',
        designation: user?.designation || '',
        organization: user?.organization || '',
        gender: user?.gender || '',
        date_of_birth: user?.date_of_birth ? String(user.date_of_birth).slice(0, 10) : '',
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
            youtube: user?.social_links?.youtube || '',
            instagram: user?.social_links?.instagram || '',
            linkedin: user?.social_links?.linkedin || '',
            behance: user?.social_links?.behance || '',
        },
    });

    const isKycVerified = kycStatus === 'verified' || ['admin', 'super_admin'].includes(user?.role);

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        if (!file) return;
        personalForm.setData('avatar', file);
        setAvatarFailed(false);
        setAvatarPreview(URL.createObjectURL(file));
    };

    const submitPersonal = (e: React.FormEvent) => {
        e.preventDefault();
        personalForm.post('/profile', {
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
        portfolioForm.post('/profile', {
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

            {/* Soft Radial Mint Hero Header */}
            <section className="relative bg-gradient-to-b from-emerald-100/80 via-[#f0fdf4] to-transparent pt-6 pb-12 border-b border-emerald-100/70">
                <div className="max-w-5xl mx-auto px-4 mb-5">
                    <DashboardNav />
                </div>

                <div className="max-w-3xl mx-auto px-4 text-center space-y-2.5">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-brand-700 border border-emerald-200 text-[11px] font-extrabold hover:bg-brand-50 transition-all"
                        >
                            <ArrowLeft className="w-3 h-3" /> ড্যাশবোর্ড
                        </Link>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-600 text-white text-[11px] font-extrabold">
                            প্রোফাইল সেটিংস
                        </span>
                        {user?.username && (
                            <>
                                <Link
                                    href={`/@${user.username}`}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-extrabold hover:bg-amber-100 transition-all"
                                >
                                    পাবলিক প্রোফাইল ↗
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleCopyPublicProfile}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-slate-700 border border-emerald-200 text-[11px] font-extrabold hover:bg-brand-50 transition-all"
                                >
                                    {copiedProfileUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                    <span>{copiedProfileUrl ? 'লিংক কপি হয়েছে' : 'লিংক কপি'}</span>
                                </button>
                            </>
                        )}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                        হ্যালো, {String(user?.name || 'সদস্য').split(' ')[0]} 👋
                    </h1>
                    <p className="text-xs font-bold text-slate-500">
                        {user?.username ? `@${user.username}` : user?.email}
                    </p>
                </div>

                {/* Floating 3-Tab Pill Switcher on Hero Boundary */}
                <div className="max-w-xl mx-auto px-4 translate-y-6 mt-2 relative z-20">
                    <div className="bg-white rounded-full p-1.5 shadow-card border border-emerald-100 grid grid-cols-3 gap-1">
                        <button
                            type="button"
                            onClick={() => switchTab('personal')}
                            className={`py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'personal' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                            }`}
                        >
                            <User className="w-3.5 h-3.5" />
                            <span>ব্যক্তিগত তথ্য</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => switchTab('portfolio')}
                            className={`py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'portfolio' ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                            }`}
                        >
                            <Briefcase className="w-3.5 h-3.5" />
                            <span>পোর্টফোলিও</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => switchTab('security')}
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

                {/* 100% Profile Completion Progress Card */}
                {profileCompletion && (
                    <div className="bg-white rounded-[24px] border border-emerald-200 shadow-card p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                                <div
                                    className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0 font-black ${
                                        profileCompletion.is_complete
                                            ? 'emerald-gradient text-white shadow-md'
                                            : 'bg-emerald-50 text-brand-700 border border-emerald-200'
                                    }`}
                                >
                                    <span className="text-lg leading-none">{profileCompletion.percent}%</span>
                                    <span className="text-[9px] font-bold opacity-80 mt-0.5">সম্পন্ন</span>
                                </div>
                                <div className="min-w-0">
                                    <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
                                        {profileCompletion.is_complete ? (
                                            <>
                                                <Award className="w-4 h-4 text-amber-500" />
                                                <span>অভিনন্দন! আপনার প্রোফাইল ১০০% সম্পন্ন</span>
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-4 h-4 text-brand-600" />
                                                <span>প্রোফাইল ১০০% সম্পূর্ণ করুন</span>
                                            </>
                                        )}
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {profileCompletion.is_complete
                                            ? 'আপনার সকল প্রোফাইল তথ্য পূরণ হয়েছে ও আপনি ক্রিয়েটর/লেভেল সুবিধার জন্য এগিয়ে আছেন।'
                                            : `আর ${Array.isArray(profileCompletion.missing) ? profileCompletion.missing.length : 0}টি ধাপ বাকি — ১০০% হলেই বোনাস AI ক্রেডিট, ফ্রি নিউজ কার্ড ও ব্যাজ পাবেন!`}
                                    </p>
                                </div>
                            </div>
                            {profileCompletion.is_complete && (
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-extrabold">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" /> Profile 100%
                                </span>
                            )}
                        </div>

                        <div className="h-2.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                            <div
                                className="h-full emerald-gradient rounded-full transition-all duration-500"
                                style={{ width: `${Math.max(3, profileCompletion.percent)}%` }}
                            />
                        </div>

                        {Array.isArray(profileCompletion.missing) && profileCompletion.missing.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {profileCompletion.missing.map((item) => (
                                    <button
                                        key={item.key}
                                        type="button"
                                        onClick={() => switchTab(item.tab)}
                                        title={item.hint_bn}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                                            item.partial
                                                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-400 hover:text-brand-700'
                                        }`}
                                    >
                                        <span>{item.label_bn}</span>
                                        <span className="text-[10px] font-black text-brand-700">+{item.weight - item.earned}%</span>
                                    </button>
                                ))}
                            </div>
                        )}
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
                                            href="/email/verification-notification"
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

                            {/* District, Address, Designation, Organization, Gender & DOB */}
                            <div className="pt-4 border-t border-emerald-50 space-y-4">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                    <MapPin className="w-4 h-4 text-brand-600" /> ঠিকানা ও পেশাগত তথ্য
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">জেলা / অবস্থান *</label>
                                        <select
                                            value={personalForm.data.district}
                                            onChange={(e) => personalForm.setData('district', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                        >
                                            <option value="">জেলা নির্বাচন করুন</option>
                                            {BD_DISTRICTS.map((d) => (
                                                <option key={d} value={d}>{d}</option>
                                            ))}
                                        </select>
                                        {personalForm.errors.district && <p className="text-xs font-bold text-rose-600 mt-1">{personalForm.errors.district}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">সংক্ষিপ্ত ঠিকানা (ঐচ্ছিক)</label>
                                        <input
                                            type="text"
                                            value={personalForm.data.address}
                                            onChange={(e) => personalForm.setData('address', e.target.value)}
                                            placeholder="থানা / এলাকা"
                                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">পেশা / পদবি *</label>
                                        <input
                                            type="text"
                                            value={personalForm.data.designation}
                                            onChange={(e) => personalForm.setData('designation', e.target.value)}
                                            placeholder="যেমন: গ্রাফিক ডিজাইনার, সাংবাদিক, শিক্ষার্থী"
                                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                        />
                                        {personalForm.errors.designation && <p className="text-xs font-bold text-rose-600 mt-1">{personalForm.errors.designation}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">প্রতিষ্ঠান / মিডিয়া / কোম্পানি</label>
                                        <input
                                            type="text"
                                            value={personalForm.data.organization}
                                            onChange={(e) => personalForm.setData('organization', e.target.value)}
                                            placeholder="প্রতিষ্ঠানের নাম"
                                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">লিঙ্গ (ঐচ্ছিক)</label>
                                        <select
                                            value={personalForm.data.gender}
                                            onChange={(e) => personalForm.setData('gender', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                        >
                                            <option value="">নির্বাচন করুন</option>
                                            <option value="male">পুরুষ</option>
                                            <option value="female">নারী</option>
                                            <option value="other">অন্যান্য</option>
                                            <option value="prefer_not_to_say">বলতে চাই না</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">জন্মতারিখ (ঐচ্ছিক)</label>
                                        <input
                                            type="date"
                                            value={personalForm.data.date_of_birth}
                                            onChange={(e) => personalForm.setData('date_of_birth', e.target.value)}
                                            className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                        />
                                        {personalForm.errors.date_of_birth && <p className="text-xs font-bold text-rose-600 mt-1">{personalForm.errors.date_of_birth}</p>}
                                    </div>
                                </div>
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

                {/* TAB 2: CREATOR PORTFOLIO & SOCIAL LINKS (Basic profile unlocked; KYC required for monetization/withdrawals) */}
                {activeTab === 'portfolio' && (
                    <div className="space-y-4">
                        {!isKycVerified && (
                            <div className="rounded-[22px] bg-gradient-to-r from-amber-50 via-white to-emerald-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0 flex-1">
                                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                                        {kycStatus === 'pending' ? <Clock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                                    </div>
                                    <div className="text-xs">
                                        <p className="font-black text-slate-900">
                                            {kycStatus === 'pending'
                                                ? 'KYC রিভিউয়ের অপেক্ষায় আছে'
                                                : kycStatus === 'rejected'
                                                    ? 'KYC পুনরায় জমা দিন'
                                                    : 'পেইড ক্রিয়েটর ইনকাম ও উত্তোলনের জন্য KYC ভেরিফিকেশন প্রয়োজন'}
                                        </p>
                                        <p className="text-slate-600 mt-0.5">
                                            {kycStatus === 'rejected' && latestKyc?.admin_note
                                                ? `কারণ: ${latestKyc.admin_note} — তবে সাধারণ @ইউজারনেম, Bio ও সোশ্যাল লিংক এখনই সেট করতে পারবেন।`
                                                : 'আপনি এখনই @ইউজারনেম, Bio ও সোশ্যাল লিংক পূরণ করে প্রোফাইল ১০০% করতে পারবেন।'}
                                        </p>
                                    </div>
                                </div>
                                {kycStatus !== 'pending' && (
                                    <button
                                        type="button"
                                        onClick={() => setKycModalOpen(true)}
                                        className="px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95 shrink-0"
                                    >
                                        {kycStatus === 'rejected' ? 'পুনরায় KYC জমা দিন' : 'KYC ভেরিফাই করুন'}
                                    </button>
                                )}
                            </div>
                        )}

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8">
                        <form onSubmit={submitPortfolio} className="space-y-4">
                            <div>
                                <h2 className="text-base font-black text-slate-900">ক্রিয়েটর পোর্টফোলিও ও সোশ্যাল লিংক</h2>
                                <p className="text-xs text-slate-500">আপনার পাবলিক প্রোফাইলে এই তথ্যগুলো দেখাবে এবং প্রোফাইল ১০০% করতে সাহায্য করবে।</p>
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
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <label className="block text-xs font-extrabold text-slate-700">আপনার সম্পর্কে (Bio)</label>
                                    <span
                                        className={`text-[11px] font-extrabold ${
                                            portfolioForm.data.bio.trim().length >= 10 ? 'text-brand-700' : 'text-amber-600'
                                        }`}
                                    >
                                        {portfolioForm.data.bio.trim().length >= 10
                                            ? `✓ ${portfolioForm.data.bio.trim().length} অক্ষর (প্রস্তুত)`
                                            : `${portfolioForm.data.bio.trim().length}/১০ অক্ষর (কমপক্ষে ১০ অক্ষর)`}
                                    </span>
                                </div>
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
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ইউটিউব চ্যানেল</label>
                                    <input
                                        type="text"
                                        value={portfolioForm.data.social_links.youtube}
                                        onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, youtube: e.target.value })}
                                        placeholder="https://youtube.com/@channel"
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ইনস্টাগ্রাম</label>
                                    <input
                                        type="text"
                                        value={portfolioForm.data.social_links.instagram}
                                        onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, instagram: e.target.value })}
                                        placeholder="https://instagram.com/username"
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">লিংকডইন</label>
                                    <input
                                        type="text"
                                        value={portfolioForm.data.social_links.linkedin}
                                        onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, linkedin: e.target.value })}
                                        placeholder="https://linkedin.com/in/username"
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">বিহ্যান্স / পোর্টফোলিও</label>
                                    <input
                                        type="text"
                                        value={portfolioForm.data.social_links.behance}
                                        onChange={(e) => portfolioForm.setData('social_links', { ...portfolioForm.data.social_links, behance: e.target.value })}
                                        placeholder="https://behance.net/username"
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

                        {user?.username && (
                            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                            <QrCode className="w-4 h-4 text-brand-600" />
                                            <span>অফিসিয়াল QR ক্রিয়েটর আইডি কার্ড</span>
                                        </h3>
                                        <p className="text-xs text-slate-500">আপনার প্রোফাইল ভেরিফিকেশন ও শেয়ারের জন্য HD PNG কার্ড ডাউনলোড করুন।</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowQrCard((v) => !v)}
                                        className="px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-100 text-brand-700 border border-emerald-200 text-xs font-extrabold"
                                    >
                                        {showQrCard ? 'লুকান' : 'কার্ড দেখুন ও ডাউনলোড'}
                                    </button>
                                </div>
                                {showQrCard && (
                                    <CreatorIdCard
                                        profile={{
                                            id: Number(user.id),
                                            name: String(user.name || 'ATRBD User'),
                                            username: String(user.username),
                                            avatar_url: user.avatar_url || null,
                                            district: user.district || null,
                                            designation: user.designation || null,
                                            is_verified: Boolean(user.is_verified),
                                            xp_points: Number(gamification?.xp_points ?? user.xp_points ?? 0),
                                            user_level: Number(gamification?.level ?? user.user_level ?? 1),
                                            level_title_bn: String(gamification?.level_title_bn || 'সদস্য'),
                                            profile_url: `${typeof window !== 'undefined' ? window.location.origin : ''}/@${user.username}`,
                                        }}
                                        stats={creatorStats}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 3: SECURITY & PASSWORD */}
                {activeTab === 'security' && (
                    <div className="space-y-5">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8">
                            <UpdatePasswordForm className="max-w-xl" />
                        </div>

                        <TwoFactorCard />

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8 space-y-4">
                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                <History className="w-4 h-4 text-brand-600" /> সাম্প্রতিক লগইন হিস্টোরি
                            </h3>
                            {!Array.isArray(loginHistories) || loginHistories.length === 0 ? (
                                <p className="text-xs text-slate-400">কোনো লগইন হিস্টোরি পাওয়া যায়নি।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {loginHistories.map((h) => (
                                        <div key={h.id} className="py-2.5 flex items-center justify-between text-xs">
                                            <div>
                                                <p className="font-bold text-slate-900">{h.device_label || 'Web Session'}</p>
                                                <p className="text-[11px] text-slate-500">IP: {h.ip_address || '127.0.0.1'}</p>
                                            </div>
                                            <span className="text-[11px] text-slate-400">{h.logged_in_at || ''}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-[24px] border border-rose-200/80 shadow-card p-6 sm:p-8">
                            <div className="flex items-center gap-2 text-rose-700 text-xs font-extrabold mb-3">
                                <AlertTriangle className="w-4 h-4" /> বিপজ্জনক জোন (অ্যাকাউন্ট ডিলিট)
                            </div>
                            {user?.role === 'super_admin' ? (
                                <p className="text-xs font-bold text-slate-600">
                                    সুপার অ্যাডমিন অ্যাকাউন্ট নিরাপত্তার স্বার্থে এখান থেকে ডিলিট করা যাবে না।
                                </p>
                            ) : (
                                <DeleteUserForm className="max-w-xl" />
                            )}
                        </div>
                    </div>
                )}

                {/* User XP Level & Earned Badges */}
                <GamificationCard data={gamification} />
            </div>

            {/* Direct Inline KYC Verification Modal */}
            {kycModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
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
