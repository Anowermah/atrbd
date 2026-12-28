import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Search,
    Key,
    Trash2,
    X,
    BadgeCheck,
    LogIn,
    Eye,
    Users,
    CheckCircle2,
    Ban,
    Smartphone,
} from 'lucide-react';

interface UserItem {
    id: number;
    name: string;
    username?: string;
    email: string;
    phone?: string | null;
    phone_verified_at?: string | null;
    avatar_url?: string | null;
    role: string;
    status: string;
    is_verified?: boolean;
    profile_percent?: number;
    xp_points?: number;
    user_level?: number;
    campaigns_count?: number;
    generated_photos_count?: number;
    created_at: string;
}

interface UsersSummary {
    total: number;
    active: number;
    suspended: number;
    verified: number;
}

export default function UsersPage({
    users,
    summary,
    filters = {},
}: {
    users: any;
    summary?: UsersSummary;
    filters: any;
}) {
    const { auth, errors = {} } = usePage().props as any;
    const isSuperAdmin = auth?.user?.role === 'super_admin';
    const currentUserId = auth?.user?.id;

    const [search, setSearch] = useState(filters.search || '');
    const [role, setRole] = useState(filters.role || '');
    const [status, setStatus] = useState(filters.status || '');
    const [profileFilter, setProfileFilter] = useState(filters.profile || '');
    const [sortBy, setSortBy] = useState(filters.sort || '');

    // Reset password modal state
    const [resettingUser, setResettingUser] = useState<UserItem | null>(null);
    const [newPassword, setNewPassword] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search, role, status, profile: profileFilter, sort: sortBy });
    };

    const applyFilters = (newFilters: any) => {
        const query: Record<string, string> = {};
        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.role) query.role = newFilters.role;
        if (newFilters.status) query.status = newFilters.status;
        if (newFilters.profile) query.profile = newFilters.profile;
        if (newFilters.sort) query.sort = newFilters.sort;

        router.get('/admin/users', query, { preserveState: true, preserveScroll: true });
    };

    const handleRoleChange = (id: number, newRole: string) => {
        router.post(`/admin/users/${id}/role`, { role: newRole }, { preserveScroll: true });
    };

    const handleToggleStatus = (id: number) => {
        router.post(`/admin/users/${id}/toggle-status`, {}, { preserveScroll: true });
    };

    const handleToggleVerification = (id: number) => {
        router.post(`/admin/users/${id}/toggle-verification`, {}, { preserveScroll: true });
    };

    const handleImpersonate = (u: UserItem) => {
        if (!confirm(`${u.name} (${u.email})-এর অ্যাকাউন্টে প্রবেশ করতে চান?`)) {
            return;
        }
        router.post(`/admin/users/${u.id}/impersonate`);
    };

    const handleDeleteUser = (user: UserItem) => {
        if (
            confirm(
                `Are you sure you want to permanently delete user "${user.name}" (${user.email})? This action cannot be undone.`
            )
        ) {
            router.delete(`/admin/users/${user.id}`, { preserveScroll: true });
        }
    };

    const handleResetPasswordSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!resettingUser || newPassword.length < 8) return;

        setSavingPassword(true);
        router.post(
            `/admin/users/${resettingUser.id}/reset-password`,
            { password: newPassword },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setResettingUser(null);
                    setNewPassword('');
                },
                onFinish: () => setSavingPassword(false),
            }
        );
    };

    const canModifyTarget = (target: UserItem): boolean => {
        if (target.role === 'super_admin' && !isSuperAdmin) {
            return false;
        }
        return true;
    };

    const statPills = [
        {
            label: 'মোট ইউজার',
            value: summary?.total ?? users.total ?? users.data?.length ?? 0,
            icon: Users,
            cls: 'bg-blue-50 text-blue-700 border-blue-100',
        },
        {
            label: 'সক্রিয় (Active)',
            value: summary?.active ?? 0,
            icon: CheckCircle2,
            cls: 'bg-emerald-50 text-emerald-700 border-emerald-100',
        },
        {
            label: 'ভেরিফাইড ক্রিয়েটর',
            value: summary?.verified ?? 0,
            icon: BadgeCheck,
            cls: 'bg-indigo-50 text-indigo-700 border-indigo-100',
        },
        {
            label: 'সাসপেন্ডেড',
            value: summary?.suspended ?? 0,
            icon: Ban,
            cls: 'bg-rose-50 text-rose-700 border-rose-100',
        },
    ];

    return (
        <AdminLayout
            title="ইউজার ও রোল ম্যানেজমেন্ট"
            subtitle="নিবন্ধিত ইউজার, রোল, ভেরিফিকেশন, পাসওয়ার্ড ও অ্যাকাউন্ট স্ট্যাটাস নিয়ন্ত্রণ করুন"
        >
            <Head title="ইউজার ও রোল - অ্যাডমিন ATRBD" />

            <div className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {statPills.map((s) => {
                        const Icon = s.icon;
                        return (
                            <div
                                key={s.label}
                                className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 sm:p-5 flex items-center justify-between gap-3"
                            >
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500">{s.label}</div>
                                    <div className="text-xl font-black text-slate-900 mt-0.5">{s.value}</div>
                                </div>
                                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${s.cls}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Users Table & Filters Card */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                    {/* Responsive Filters bar */}
                    <form
                        onSubmit={handleSearch}
                        className="flex flex-col lg:flex-row gap-2.5 lg:items-center justify-between pb-3 border-b border-slate-100"
                    >
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2 w-full lg:w-auto">
                            <div className="relative w-full sm:col-span-2 lg:w-72">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="নাম, ইমেইল, ইউজারনেম বা মোবাইল নম্বর..."
                                    className="w-full text-xs pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                />
                            </div>

                            <select
                                value={role}
                                onChange={(e) => {
                                    setRole(e.target.value);
                                    applyFilters({ search, role: e.target.value, status });
                                }}
                                className="text-xs p-2 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="">All Roles</option>
                                <option value="user">User</option>
                                <option value="creator">Creator</option>
                                <option value="admin">Admin</option>
                                <option value="super_admin">Super Admin</option>
                            </select>

                            <select
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilters({ search, role, status: e.target.value, profile: profileFilter, sort: sortBy });
                                }}
                                className="text-xs p-2 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="">All Statuses</option>
                                <option value="active">Active</option>
                                <option value="suspended">Suspended</option>
                            </select>

                            <select
                                value={profileFilter}
                                onChange={(e) => {
                                    setProfileFilter(e.target.value);
                                    applyFilters({ search, role, status, profile: e.target.value, sort: sortBy });
                                }}
                                className="text-xs p-2 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="">All Profiles</option>
                                <option value="complete">১০০% সম্পন্ন</option>
                                <option value="incomplete">অসম্পূর্ণ</option>
                            </select>

                            <select
                                value={sortBy}
                                onChange={(e) => {
                                    setSortBy(e.target.value);
                                    applyFilters({ search, role, status, profile: profileFilter, sort: e.target.value });
                                }}
                                className="text-xs p-2 rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="">সর্বশেষ</option>
                                <option value="xp">সর্বোচ্চ XP</option>
                            </select>

                            <button
                                type="submit"
                                className="px-4 py-2 emerald-gradient hover:opacity-95 text-white rounded-xl text-xs font-extrabold transition-all sm:col-span-2 lg:col-span-1 shadow-xs"
                            >
                                খুঁজুন
                            </button>
                        </div>

                        <span className="text-xs text-slate-500 font-medium">
                            Showing: <strong className="text-slate-800 font-bold">{users.total ?? users.data?.length ?? 0}</strong> users
                        </span>
                    </form>

                    {/* MOBILE CARD VIEW */}
                    <div className="block sm:hidden space-y-3">
                        {users.data?.map((u: UserItem) => {
                            const isSelf = u.id === currentUserId;
                            const editable = canModifyTarget(u);
                            const isActive = (u.status || 'active') === 'active';

                            return (
                                <div
                                    key={u.id}
                                    className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200/70 space-y-3 shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <Link href={`/admin/users/${u.id}`} className="min-w-0 group">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-bold text-slate-900 group-hover:text-brand-600 truncate text-sm">
                                                    {u.name}
                                                </span>
                                                {u.is_verified && (
                                                    <BadgeCheck
                                                        className="w-4 h-4 text-blue-500 fill-blue-50 shrink-0"
                                                        aria-label="Verified Creator"
                                                    />
                                                )}
                                            </div>
                                            <span className="text-xs text-slate-500 block truncate">{u.email}</span>
                                            {u.phone && (
                                                <span className="text-[11px] text-indigo-600 font-medium inline-flex items-center gap-1 mt-0.5">
                                                    <Smartphone className="w-3 h-3" />
                                                    <span>
                                                        {u.phone} {u.phone_verified_at ? '✓' : ''}
                                                    </span>
                                                </span>
                                            )}
                                        </Link>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                isActive
                                                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                                    : 'bg-rose-100 text-rose-700 border border-rose-200'
                                            }`}
                                        >
                                            {isActive ? 'active' : 'suspended'}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-200/60">
                                        <span>
                                            Campaigns: <strong className="text-slate-800">{u.campaigns_count ?? 0}</strong>
                                        </span>
                                        <span>
                                            Photos: <strong className="text-slate-800">{u.generated_photos_count ?? 0}</strong>
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <select
                                            value={u.role}
                                            disabled={!editable}
                                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                            className={`flex-1 min-w-[120px] text-xs p-2 rounded-xl font-bold border transition-all disabled:opacity-60 ${
                                                u.role === 'super_admin'
                                                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                                                    : u.role === 'admin'
                                                    ? 'bg-purple-50 text-purple-900 border-purple-200'
                                                    : u.role === 'creator'
                                                    ? 'bg-blue-50 text-blue-900 border-blue-200'
                                                    : 'bg-white text-slate-700 border-slate-200 font-medium'
                                            }`}
                                        >
                                            <option value="user">User</option>
                                            <option value="creator">Creator</option>
                                            <option value="admin">Admin</option>
                                            {(isSuperAdmin || u.role === 'super_admin') && (
                                                <option value="super_admin">👑 Super Admin</option>
                                            )}
                                        </select>

                                        <button
                                            type="button"
                                            onClick={() => handleToggleVerification(u.id)}
                                            className={`p-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                                                u.is_verified
                                                    ? 'bg-blue-100 text-blue-700 border border-blue-200'
                                                    : 'bg-white border border-slate-200 text-slate-400 hover:text-blue-600'
                                            }`}
                                            title={u.is_verified ? 'Remove Verified Status' : 'Grant Verified Creator Badge'}
                                        >
                                            <BadgeCheck className="w-4 h-4" />
                                        </button>

                                        {!isSelf && editable && (
                                            <button
                                                type="button"
                                                onClick={() => handleToggleStatus(u.id)}
                                                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                                                    isActive
                                                        ? 'bg-amber-100 text-amber-800'
                                                        : 'bg-emerald-100 text-emerald-800'
                                                }`}
                                            >
                                                {isActive ? 'Suspend' : 'Activate'}
                                            </button>
                                        )}

                                        {editable && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setResettingUser(u);
                                                    setNewPassword('');
                                                }}
                                                className="p-2 bg-white border border-slate-200 text-slate-600 hover:text-brand-600 rounded-xl shrink-0"
                                                title="Reset Password"
                                            >
                                                <Key className="w-4 h-4" />
                                            </button>
                                        )}

                                        <Link
                                            href={`/admin/users/${u.id}`}
                                            className="px-2.5 py-2 bg-brand-50 text-brand-700 rounded-xl text-xs font-bold shrink-0"
                                        >
                                            Profile
                                        </Link>

                                        {isSuperAdmin && !isSelf && (
                                            <button
                                                type="button"
                                                onClick={() => handleImpersonate(u)}
                                                className="p-2 bg-amber-50 text-amber-700 rounded-xl shrink-0"
                                                title="Login as User"
                                            >
                                                <LogIn className="w-4 h-4" />
                                            </button>
                                        )}

                                        {!isSelf && editable && (
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteUser(u)}
                                                className="p-2 bg-rose-50 text-rose-600 rounded-xl shrink-0"
                                                title="Delete User"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* DESKTOP TABLE VIEW */}
                    <div className="hidden sm:block overflow-x-auto">
                        <table className="w-full text-left text-xs text-slate-600">
                            <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                                <tr>
                                    <th className="p-3">User</th>
                                    <th className="p-3">Role</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3">Campaigns</th>
                                    <th className="p-3">Photos</th>
                                    <th className="p-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {users.data?.map((u: UserItem) => {
                                    const isSelf = u.id === currentUserId;
                                    const editable = canModifyTarget(u);
                                    const isActive = (u.status || 'active') === 'active';

                                    return (
                                        <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="p-3">
                                                <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 group">
                                                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-600 text-white font-extrabold flex items-center justify-center shrink-0 overflow-hidden">
                                                        {u.avatar_url ? (
                                                            <img src={u.avatar_url} alt="" className="w-full h-full object-cover" />
                                                        ) : (
                                                            u.name?.charAt(0)?.toUpperCase() || 'U'
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                                                                {u.name}
                                                            </span>
                                                            {u.is_verified && (
                                                                <BadgeCheck
                                                                    className="w-4 h-4 text-blue-500 fill-blue-50 shrink-0"
                                                                    aria-label="Verified Creator"
                                                                />
                                                            )}
                                                            {isSelf && (
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-black text-slate-500">
                                                                    YOU
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[11px] text-slate-400 block">{u.email}</span>
                                                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                                            {u.username && (
                                                                <span className="text-[10px] text-purple-600 font-mono">
                                                                    @{u.username}
                                                                </span>
                                                            )}
                                                            {typeof u.profile_percent === 'number' && (
                                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${u.profile_percent >= 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                                                    প্রোফাইল {u.profile_percent}%
                                                                </span>
                                                            )}
                                                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[9px] font-black">
                                                                Lv.{u.user_level ?? 1} · {u.xp_points ?? 0} XP
                                                            </span>
                                                            {u.phone && (
                                                                <span
                                                                    className={`text-[10px] font-semibold inline-flex items-center gap-0.5 ${
                                                                        u.phone_verified_at ? 'text-emerald-600' : 'text-amber-600'
                                                                    }`}
                                                                >
                                                                    <Smartphone className="w-2.5 h-2.5" />
                                                                    {u.phone} {u.phone_verified_at ? '✓' : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </Link>
                                            </td>
                                            <td className="p-3">
                                                <select
                                                    value={u.role}
                                                    disabled={!editable}
                                                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                                    className={`text-xs p-1.5 rounded-lg font-bold border transition-all disabled:opacity-60 ${
                                                        u.role === 'super_admin'
                                                            ? 'bg-amber-50 text-amber-900 border-amber-300 shadow-sm'
                                                            : u.role === 'admin'
                                                            ? 'bg-purple-50 text-purple-900 border-purple-200'
                                                            : u.role === 'creator'
                                                            ? 'bg-blue-50 text-blue-900 border-blue-200'
                                                            : 'bg-white text-slate-700 border-slate-200 font-medium'
                                                    }`}
                                                >
                                                    <option value="user">User</option>
                                                    <option value="creator">Creator</option>
                                                    <option value="admin">Admin</option>
                                                    {(isSuperAdmin || u.role === 'super_admin') && (
                                                        <option value="super_admin">👑 Super Admin</option>
                                                    )}
                                                </select>
                                            </td>
                                            <td className="p-3">
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                        isActive
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                    }`}
                                                >
                                                    {isActive ? 'active' : 'suspended'}
                                                </span>
                                            </td>
                                            <td className="p-3 font-semibold text-slate-800">{u.campaigns_count ?? 0}</td>
                                            <td className="p-3 font-semibold text-slate-800">
                                                {u.generated_photos_count ?? 0}
                                            </td>
                                            <td className="p-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <Link
                                                        href={`/admin/users/${u.id}`}
                                                        className="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                                                        title="View & Edit Full Profile"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                        <span>Profile</span>
                                                    </Link>

                                                    {isSuperAdmin && !isSelf && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleImpersonate(u)}
                                                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition-colors"
                                                            title="Login as User (Impersonate)"
                                                        >
                                                            <LogIn className="w-4 h-4" />
                                                        </button>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleVerification(u.id)}
                                                        className={`p-1.5 rounded-lg transition-all ${
                                                            u.is_verified
                                                                ? 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                                                : 'text-slate-400 hover:text-blue-600 hover:bg-slate-100'
                                                        }`}
                                                        title={
                                                            u.is_verified
                                                                ? 'Remove Verified Status'
                                                                : 'Grant Verified Creator Badge'
                                                        }
                                                    >
                                                        <BadgeCheck className="w-4 h-4" />
                                                    </button>

                                                    {!isSelf && editable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleStatus(u.id)}
                                                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                                                isActive
                                                                    ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                            }`}
                                                        >
                                                            {isActive ? 'Suspend' : 'Activate'}
                                                        </button>
                                                    )}

                                                    {editable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setResettingUser(u);
                                                                setNewPassword('');
                                                            }}
                                                            className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                            title="Reset User Password"
                                                        >
                                                            <Key className="w-4 h-4" />
                                                        </button>
                                                    )}

                                                    {!isSelf && editable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteUser(u)}
                                                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                            title="Delete User"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {users.links && users.links.length > 3 && (
                        <div className="flex flex-wrap items-center justify-center gap-1 pt-4 border-t border-slate-100">
                            {users.links.map((link: any, idx: number) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                                        link.active
                                            ? 'bg-brand-600 text-white font-bold'
                                            : link.url
                                            ? 'text-slate-600 hover:bg-slate-100'
                                            : 'text-slate-300 pointer-events-none'
                                    }`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Reset Password Modal (fixed z-50 for Tailwind v3) */}
            {resettingUser && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl border border-slate-200">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-black text-slate-900 truncate">
                                    Reset Password: {resettingUser.name}
                                </h3>
                                <p className="text-[11px] text-slate-400 truncate">{resettingUser.email}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setResettingUser(null)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleResetPasswordSubmit} className="space-y-3 text-xs">
                            <div className="space-y-1">
                                <label className="font-bold text-slate-700 block">
                                    নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    autoFocus
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Enter new strong password"
                                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                />
                                {errors?.password && (
                                    <p className="text-[11px] font-semibold text-rose-600 mt-1">{errors.password}</p>
                                )}
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setResettingUser(null)}
                                    className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingPassword || newPassword.length < 8}
                                    className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-xl font-bold"
                                >
                                    {savingPassword ? 'Saving...' : 'Save New Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
