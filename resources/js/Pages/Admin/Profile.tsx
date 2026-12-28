import React, { useRef, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import TwoFactorCard from '@/Components/TwoFactorCard';
import {
    Camera, ShieldCheck, Key, Users, Activity, LogOut, History,
    Save, CheckCircle2, RefreshCw, CreditCard, Lock, Mail, Phone, ExternalLink
} from 'lucide-react';

interface AdminProfileProps {
    adminUser: any;
    loginHistories: { id: number; ip_address?: string; device_label?: string; logged_in_at?: string }[];
    adminTeam: { id: number; name: string; email: string; phone?: string; role: string; status?: string; avatar_url?: string; created_at?: string }[];
    platformSummary: {
        totalUsers: number;
        totalCampaigns: number;
        pendingCampaigns: number;
        pendingKyc: number;
        maintenanceMode: boolean;
        bkashEnabled: boolean;
        phpVersion: string;
        laravelVersion: string;
    };
}

export default function AdminProfile({
    adminUser,
    loginHistories = [],
    adminTeam = [],
    platformSummary,
}: AdminProfileProps) {
    const [activeTab, setActiveTab] = useState<'info' | 'security' | 'team' | 'system'>('info');
    const [avatarPreview, setAvatarPreview] = useState<string | null>(adminUser?.avatar_url || null);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [clearingCache, setClearingCache] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const profileForm = useForm({
        name: adminUser?.name || '',
        email: adminUser?.email || '',
        phone: adminUser?.phone || '',
        bio: adminUser?.bio || '',
        avatar: null as File | null,
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const logoutOthersForm = useForm({
        password: '',
    });

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        if (!file) return;
        profileForm.setData('avatar', file);
        setAvatarFailed(false);
        setAvatarPreview(URL.createObjectURL(file));
    };

    const submitProfile = (e: React.FormEvent) => {
        e.preventDefault();
        profileForm.post('/admin/profile', {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const submitPassword = (e: React.FormEvent) => {
        e.preventDefault();
        passwordForm.post('/admin/profile/password', {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
        });
    };

    const submitLogoutOthers = (e: React.FormEvent) => {
        e.preventDefault();
        logoutOthersForm.post('/admin/profile/logout-others', {
            preserveScroll: true,
            onSuccess: () => logoutOthersForm.reset(),
        });
    };

    const handleClearCache = () => {
        setClearingCache(true);
        router.post('/admin/clear-cache', {}, { preserveScroll: true, onFinish: () => setClearingCache(false) });
    };

    const isSuperAdmin = adminUser?.role === 'super_admin';

    return (
        <AdminLayout
            title="অ্যাডমিন প্রোফাইল ও সিকিউরিটি"
            subtitle="আপনার ব্যক্তিগত তথ্য, পাসওয়ার্ড, লগইন সেশন এবং অ্যাডমিন টিম পরিচালনা করুন"
        >
            <Head title="অ্যাডমিন প্রোফাইল" />

            <div className="space-y-6">
                {/* Admin Identity Header Card */}
                <div className="rounded-[24px] emerald-gradient p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-center gap-4">
                        <div className="relative shrink-0">
                            <div className="w-20 h-20 rounded-full bg-white/20 border-4 border-white/40 text-white font-black text-2xl flex items-center justify-center overflow-hidden shadow-md">
                                {avatarPreview && !avatarFailed ? (
                                    <img
                                        src={avatarPreview}
                                        alt={adminUser?.name}
                                        onError={() => setAvatarFailed(true)}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span>{adminUser?.name?.charAt(0)?.toUpperCase() || 'A'}</span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab('info');
                                    fileInputRef.current?.click();
                                }}
                                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white text-brand-700 border-2 border-brand-600 flex items-center justify-center shadow-md hover:scale-105 transition-transform"
                                title="প্রোফাইল ছবি পরিবর্তন"
                            >
                                <Camera className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-xl sm:text-2xl font-black">{adminUser?.name}</h2>
                                <span className="px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                                    {isSuperAdmin ? '👑 Super Admin' : 'Admin'}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-100 font-semibold">
                                <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {adminUser?.email}</span>
                                {adminUser?.phone && (
                                    <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {adminUser.phone}</span>
                                )}
                            </div>
                            {adminUser?.bio && <p className="text-xs text-emerald-100/90 max-w-xl">{adminUser.bio}</p>}
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Link href="/admin/settings" className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold">
                            সাইট সেটিংস
                        </Link>
                        <button
                            type="button"
                            onClick={handleClearCache}
                            disabled={clearingCache}
                            className="px-4 py-2 rounded-full bg-white text-brand-700 hover:bg-emerald-50 text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin' : ''}`} /> ক্যাশ ক্লিয়ার
                        </button>
                    </div>
                </div>

                {/* Clean 4-Tab Pill Bar */}
                <div className="bg-white rounded-full p-1.5 border border-emerald-100 shadow-card inline-flex flex-wrap gap-1">
                    {([
                        { id: 'info', label: 'প্রোফাইল তথ্য', icon: ShieldCheck },
                        { id: 'security', label: 'পাসওয়ার্ড ও সেশন', icon: Key },
                        { id: 'team', label: `অ্যাডমিন টিম (${adminTeam.length})`, icon: Users },
                        { id: 'system', label: 'সিস্টেম স্ন্যাপশট', icon: Activity },
                    ] as const).map((t) => {
                        const Icon = t.icon;
                        const active = activeTab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setActiveTab(t.id)}
                                className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                    active ? 'emerald-gradient text-white shadow-sm' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{t.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: PROFILE INFO */}
                {activeTab === 'info' && (
                    <form onSubmit={submitProfile} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8 max-w-3xl space-y-5">
                        <div className="flex items-center justify-between border-b border-emerald-50 pb-4">
                            <div>
                                <h3 className="text-base font-black text-slate-900">ব্যক্তিগত তথ্য ও প্রোফাইল ছবি</h3>
                                <p className="text-xs text-slate-500">অ্যাডমিন প্যানেল থেকেই সরাসরি আপনার তথ্য আপডেট করুন</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-4 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 hover:bg-brand-100 text-xs font-extrabold flex items-center gap-1.5"
                            >
                                <Camera className="w-3.5 h-3.5" /> ছবি আপলোড
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleAvatarChange}
                                className="hidden"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">সম্পূর্ণ নাম *</label>
                                <input
                                    type="text"
                                    required
                                    value={profileForm.data.name}
                                    onChange={(e) => profileForm.setData('name', e.target.value)}
                                    className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                />
                                {profileForm.errors.name && <p className="text-xs text-rose-600 mt-1">{profileForm.errors.name}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">মোবাইল নম্বর</label>
                                <input
                                    type="tel"
                                    value={profileForm.data.phone}
                                    onChange={(e) => profileForm.setData('phone', e.target.value)}
                                    placeholder="017XXXXXXXX"
                                    className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">ইমেইল এড্রেস *</label>
                            <input
                                type="email"
                                required
                                value={profileForm.data.email}
                                onChange={(e) => profileForm.setData('email', e.target.value)}
                                className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                            />
                            {profileForm.errors.email && <p className="text-xs text-rose-600 mt-1">{profileForm.errors.email}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-1.5">পদবি / বায়ো</label>
                            <textarea
                                rows={3}
                                value={profileForm.data.bio}
                                onChange={(e) => profileForm.setData('bio', e.target.value)}
                                placeholder="যেমন: Founder & Super Admin, ATRBD"
                                className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-2">
                            {profileForm.recentlySuccessful && (
                                <span className="text-xs font-extrabold text-brand-700 flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4" /> সংরক্ষিত হয়েছে
                                </span>
                            )}
                            <button
                                type="submit"
                                disabled={profileForm.processing}
                                className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md flex items-center gap-1.5 disabled:opacity-50"
                            >
                                <Save className="w-3.5 h-3.5" />
                                <span>{profileForm.processing ? 'সেভ হচ্ছে...' : 'প্রোফাইল সেভ করুন'}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* TAB 2: SECURITY, PASSWORD & LOGIN SESSIONS */}
                {activeTab === 'security' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-6 space-y-5">
                            <form onSubmit={submitPassword} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                    <Key className="w-4 h-4 text-brand-600" /> পাসওয়ার্ড পরিবর্তন করুন
                                </h3>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1">বর্তমান পাসওয়ার্ড</label>
                                    <input
                                        type="password"
                                        required
                                        value={passwordForm.data.current_password}
                                        onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                    {passwordForm.errors.current_password && <p className="text-xs text-rose-600 mt-1">{passwordForm.errors.current_password}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1">নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)</label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={passwordForm.data.password}
                                        onChange={(e) => passwordForm.setData('password', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                    {passwordForm.errors.password && <p className="text-xs text-rose-600 mt-1">{passwordForm.errors.password}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-extrabold text-slate-700 mb-1">নতুন পাসওয়ার্ড পুনরায় লিখুন</label>
                                    <input
                                        type="password"
                                        required
                                        value={passwordForm.data.password_confirmation}
                                        onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                        className="w-full rounded-2xl border-slate-200 text-sm"
                                    />
                                </div>
                                <button type="submit" disabled={passwordForm.processing} className="w-full py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm">
                                    {passwordForm.processing ? 'আপডেট হচ্ছে...' : 'পাসওয়ার্ড আপডেট করুন'}
                                </button>
                            </form>

                            <form onSubmit={submitLogoutOthers} className="bg-white rounded-[24px] border border-amber-200 shadow-card p-6 space-y-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <LogOut className="w-4 h-4 text-amber-600" /> অন্য সব ডিভাইস থেকে লগআউট
                                </h3>
                                <p className="text-xs text-slate-500">
                                    যদি মনে হয় অন্য কোনো ব্রাউজার বা ডিভাইসে আপনার অ্যাডমিন অ্যাকাউন্ট লগইন করা আছে, বর্তমান পাসওয়ার্ড দিয়ে সবগুলো বন্ধ করে দিন।
                                </p>
                                <div className="flex gap-2">
                                    <input
                                        type="password"
                                        required
                                        placeholder="বর্তমান পাসওয়ার্ড"
                                        value={logoutOthersForm.data.password}
                                        onChange={(e) => logoutOthersForm.setData('password', e.target.value)}
                                        className="flex-1 rounded-2xl border-slate-200 text-xs"
                                    />
                                    <button type="submit" disabled={logoutOthersForm.processing} className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shrink-0">
                                        সব লগআউট
                                    </button>
                                </div>
                                {logoutOthersForm.errors.password && <p className="text-xs text-rose-600">{logoutOthersForm.errors.password}</p>}
                            </form>

                            <TwoFactorCard />
                        </div>

                        <div className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                <History className="w-4 h-4 text-brand-600" /> সাম্প্রতিক অ্যাডমিন লগইন হিস্টোরি
                            </h3>
                            {loginHistories.length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">কোনো লগইন হিস্টোরি রেকর্ড হয়নি।</p>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {loginHistories.map((h) => (
                                        <div key={h.id} className="py-3 flex items-center justify-between text-xs">
                                            <div>
                                                <p className="font-extrabold text-slate-900">{h.device_label || 'Web Browser'}</p>
                                                <p className="text-[11px] text-slate-500">IP: {h.ip_address || '127.0.0.1'}</p>
                                            </div>
                                            <span className="text-[11px] font-bold text-slate-400">{h.logged_in_at?.slice(0, 16).replace('T', ' ')}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 3: ADMIN TEAM */}
                {activeTab === 'team' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black text-slate-900">অ্যাডমিন ও সুপার অ্যাডমিন টিম</h3>
                                <p className="text-xs text-slate-500">প্ল্যাটফর্মের অ্যাডমিন অ্যাক্সেস থাকা সকল অ্যাকাউন্ট</p>
                            </div>
                            <Link href="/admin/users" className="px-4 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold hover:bg-brand-100">
                                সব ইউজার ম্যানেজ করুন →
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {adminTeam.map((member) => (
                                <div key={member.id} className="p-4 rounded-2xl bg-brand-50/40 border border-emerald-100 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-11 rounded-full emerald-gradient text-white font-black text-sm flex items-center justify-center shrink-0 overflow-hidden">
                                            {member.avatar_url ? (
                                                <img src={member.avatar_url} alt="" className="w-full h-full object-cover" />
                                            ) : (
                                                member.name.charAt(0).toUpperCase()
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-black text-slate-900 truncate">{member.name}</p>
                                            <p className="text-[11px] text-slate-500 truncate">{member.email}</p>
                                            <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${member.role === 'super_admin' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-brand-700'}`}>
                                                {member.role === 'super_admin' ? '👑 Super Admin' : 'Admin'}
                                            </span>
                                        </div>
                                    </div>
                                    <Link href={`/admin/users/${member.id}`} className="p-2 rounded-full bg-white border border-emerald-200 text-brand-700 hover:bg-brand-600 hover:text-white transition-colors shrink-0">
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </Link>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* TAB 4: SYSTEM SNAPSHOT */}
                {activeTab === 'system' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-1">
                            <span className="text-xs font-bold text-slate-500">প্ল্যাটফর্ম ইউজার ও ফ্রেম</span>
                            <div className="text-2xl font-black text-slate-900">{platformSummary.totalUsers.toLocaleString()} / {platformSummary.totalCampaigns.toLocaleString()}</div>
                            <p className="text-[11px] text-slate-400">পেন্ডিং ফ্রেম: {platformSummary.pendingCampaigns} · পেন্ডিং KYC: {platformSummary.pendingKyc}</p>
                        </div>

                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-1">
                            <span className="text-xs font-bold text-slate-500 flex items-center gap-1"><CreditCard className="w-3.5 h-3.5 text-brand-600" /> bKash গেটওয়ে</span>
                            <div className={`text-2xl font-black ${platformSummary.bkashEnabled ? 'text-brand-700' : 'text-rose-600'}`}>
                                {platformSummary.bkashEnabled ? 'চালু আছে' : 'বন্ধ আছে'}
                            </div>
                            <Link href="/admin/photocard-hub" className="text-[11px] font-extrabold text-brand-600 hover:underline">পেমেন্ট কন্ট্রোল →</Link>
                        </div>

                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-1">
                            <span className="text-xs font-bold text-slate-500 flex items-center gap-1"><Lock className="w-3.5 h-3.5 text-amber-600" /> মেইনটেন্যান্স মোড</span>
                            <div className={`text-2xl font-black ${platformSummary.maintenanceMode ? 'text-amber-600' : 'text-brand-700'}`}>
                                {platformSummary.maintenanceMode ? 'চালু' : 'বন্ধ (লাইভ)'}
                            </div>
                            <Link href="/admin" className="text-[11px] font-extrabold text-brand-600 hover:underline">ওভারভিউ থেকে বদলান →</Link>
                        </div>

                        <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-5 space-y-1">
                            <span className="text-xs font-bold text-slate-500">সার্ভার ইনফো</span>
                            <div className="text-lg font-black text-slate-900">PHP {platformSummary.phpVersion}</div>
                            <p className="text-[11px] text-slate-400">Laravel {platformSummary.laravelVersion}</p>
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
