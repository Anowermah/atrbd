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
    RotateCcw,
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
    complete_profiles?: number;
}

function UserAvatar({ user }: { user: UserItem }) {
    const [imgFailed, setImgFailed] = useState(false);
    const rawUrl = (user.avatar_url || '').trim();
    const normalizedUrl = rawUrl
        ? rawUrl.startsWith('http') || rawUrl.startsWith('/')
            ? rawUrl
            : `/${rawUrl}`
        : '';

    return (
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-emerald-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
            {normalizedUrl && !imgFailed ? (
                <img
                    src={normalizedUrl}
                    alt={user.name}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                />
            ) : (
                user.name?.charAt(0)?.toUpperCase() || 'U'
            )}
        </div>
    );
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

    const safeFilters = filters && typeof filters === 'object' && !Array.isArray(filters) ? filters : {};
    const [search, setSearch] = useState(typeof safeFilters.search === 'string' ? safeFilters.search : '');
    const [role, setRole] = useState(typeof safeFilters.role === 'string' ? safeFilters.role : '');
    const [status, setStatus] = useState(typeof safeFilters.status === 'string' ? safeFilters.status : '');
    const [verified, setVerified] = useState(typeof safeFilters.verified === 'string' ? safeFilters.verified : '');
    const [profileFilter, setProfileFilter] = useState(typeof safeFilters.profile === 'string' ? safeFilters.profile : '');
    const [sortBy, setSortBy] = useState(typeof safeFilters.sort === 'string' ? safeFilters.sort : '');

    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    // Reset password modal state
    const [resettingUser, setResettingUser] = useState<UserItem | null>(null);
    const [newPassword, setNewPassword] = useState('');
    const [savingPassword, setSavingPassword] = useState(false);

    const hasActiveFilters = Boolean(search || role || status || verified || profileFilter || sortBy);
    const rows: UserItem[] = Array.isArray(users?.data) ? users.data : [];

    const applyFilters = (next: {
        search?: string;
        role?: string;
        status?: string;
        verified?: string;
        profile?: string;
        sort?: string;
    }) => {
        const query: Record<string, string> = {};
        if (next.search) query.search = next.search;
        if (next.role) query.role = next.role;
        if (next.status) query.status = next.status;
        if (next.verified) query.verified = next.verified;
        if (next.profile) query.profile = next.profile;
        if (next.sort) query.sort = next.sort;

        router.get('/admin/users', query, { preserveState: true, preserveScroll: true });
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search, role, status, verified, profile: profileFilter, sort: sortBy });
    };

    const handleResetFilters = () => {
        setSearch('');
        setRole('');
        setStatus('');
        setVerified('');
        setProfileFilter('');
        setSortBy('');
        router.get('/admin/users', {}, { preserveState: true, preserveScroll: true });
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
                `নিশ্চিতভাবে "${user.name}" (${user.email}) অ্যাকাউন্টটি স্থায়ীভাবে ডিলিট করবেন? এটি আর ফিরিয়ে আনা যাবে না।`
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

    const selectableRows = rows.filter((u) => u.id !== currentUserId && canModifyTarget(u));
    const allSelected = selectableRows.length > 0 && selectableRows.every((u) => selectedIds.includes(u.id));
    const toggleSelectAll = () => setSelectedIds(allSelected ? [] : selectableRows.map((u) => u.id));
    const toggleSelectOne = (id: number) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const runBulkAction = (action: 'activate' | 'suspend' | 'verify' | 'unverify') => {
        if (selectedIds.length === 0) return;
        router.post(
            '/admin/users/bulk',
            { ids: selectedIds, action },
            { preserveScroll: true, onSuccess: () => setSelectedIds([]) }
        );
    };

    const statPills = [
        {
            label: 'মোট ইউজার',
            value: summary?.total ?? users?.total ?? rows.length,
            icon: Users,
            cls: 'bg-blue-50 text-blue-700 border-blue-100',
            active: !hasActiveFilters,
            onClick: handleResetFilters,
        },
        {
            label: 'সক্রিয়',
            value: summary?.active ?? 0,
            icon: CheckCircle2,
            cls: 'bg-emerald-50 text-emerald-700 border-emerald-100',
            active: status === 'active' && !verified,
            onClick: () => {
                setStatus('active');
                setVerified('');
                applyFilters({ search, role, status: 'active', verified: '', profile: profileFilter, sort: sortBy });
            },
        },
        {
            label: 'ভেরিফাইড',
            value: summary?.verified ?? 0,
            icon: BadgeCheck,
            cls: 'bg-indigo-50 text-indigo-700 border-indigo-100',
            active: verified === '1',
            onClick: () => {
                const next = verified === '1' ? '' : '1';
                setVerified(next);
                applyFilters({ search, role, status, verified: next, profile: profileFilter, sort: sortBy });
            },
        },
        {
            label: 'সাসপেন্ডেড',
            value: summary?.suspended ?? 0,
            icon: Ban,
            cls: 'bg-rose-50 text-rose-700 border-rose-100',
            active: status === 'suspended',
            onClick: () => {
                setStatus('suspended');
                setVerified('');
                applyFilters({ search, role, status: 'suspended', verified: '', profile: profileFilter, sort: sortBy });
            },
        },
    ];

    return (
        <AdminLayout
            title="ইউজার ও রোল ম্যানেজমেন্ট"
            subtitle="নিবন্ধিত ইউজার, রোল, ভেরিফিকেশন, পাসওয়ার্ড ও স্ট্যাটাস নিয়ন্ত্রণ"
        >
            <Head title="ইউজার ও রোল - অ্যাডমিন ATRBD" />

            <div className="space-y-5">
                {/* Clickable Summary KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {statPills.map((s) => {
                        const Icon = s.icon;
                        return (
                            <button
                                key={s.label}
                                type="button"
                                onClick={s.onClick}
                                className={`text-left bg-white rounded-[22px] border shadow-card p-4 sm:p-5 flex items-center justify-between gap-3 transition-all ${
                                    s.active ? 'border-brand-500 ring-2 ring-brand-500/15' : 'border-emerald-100 hover:border-brand-300'
                                }`}
                            >
                                <div>
                                    <div className="text-[11px] font-bold text-slate-500">{s.label}</div>
                                    <div className="text-xl font-black text-slate-900 mt-0.5">{s.value}</div>
                                </div>
                                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${s.cls}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Users Table & Filters Card */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                    {/* Clean Wrapping Responsive Filter Bar */}
                    <form
                        onSubmit={handleSearch}
                        className="flex flex-wrap items-center gap-2 pb-3.5 border-b border-slate-100"
                    >
                        <div className="relative flex-1 min-w-[210px] sm:max-w-xs">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="নাম, ইমেইল, @ইউজারনেম বা মোবাইল..."
                                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                            />
                        </div>

                        <select
                            value={role}
                            onChange={(e) => {
                                const next = e.target.value;
                                setRole(next);
                                applyFilters({ search, role: next, status, verified, profile: profileFilter, sort: sortBy });
                            }}
                            className="text-xs py-2 px-2.5 rounded-xl border-slate-200 bg-white font-bold text-slate-700 focus:border-brand-500 focus:ring-brand-500"
                        >
                            <option value="">সব রোল</option>
                            <option value="user">ইউজার</option>
                            <option value="creator">ক্রিয়েটর</option>
                            <option value="admin">অ্যাডমিন</option>
                            <option value="super_admin">সুপার অ্যাডমিন</option>
                        </select>

                        <select
                            value={status}
                            onChange={(e) => {
                                const next = e.target.value;
                                setStatus(next);
                                applyFilters({ search, role, status: next, verified, profile: profileFilter, sort: sortBy });
                            }}
                            className="text-xs py-2 px-2.5 rounded-xl border-slate-200 bg-white font-bold text-slate-700 focus:border-brand-500 focus:ring-brand-500"
                        >
                            <option value="">সব স্ট্যাটাস</option>
                            <option value="active">সক্রিয়</option>
                            <option value="suspended">সাসপেন্ডেড</option>
                        </select>

                        <select
                            value={profileFilter}
                            onChange={(e) => {
                                const next = e.target.value;
                                setProfileFilter(next);
                                applyFilters({ search, role, status, verified, profile: next, sort: sortBy });
                            }}
                            className="text-xs py-2 px-2.5 rounded-xl border-slate-200 bg-white font-bold text-slate-700 focus:border-brand-500 focus:ring-brand-500"
                        >
                            <option value="">সব প্রোফাইল</option>
                            <option value="complete">১০০% সম্পন্ন</option>
                            <option value="incomplete">অসম্পূর্ণ</option>
                        </select>

                        <select
                            value={sortBy}
                            onChange={(e) => {
                                const next = e.target.value;
                                setSortBy(next);
                                applyFilters({ search, role, status, verified, profile: profileFilter, sort: next });
                            }}
                            className="text-xs py-2 px-2.5 rounded-xl border-slate-200 bg-white font-bold text-slate-700 focus:border-brand-500 focus:ring-brand-500"
                        >
                            <option value="">সর্বশেষ</option>
                            <option value="xp">সর্বোচ্চ XP</option>
                        </select>

                        <button
                            type="submit"
                            className="px-4 py-2 emerald-gradient hover:opacity-95 text-white rounded-xl text-xs font-extrabold transition-all shadow-xs"
                        >
                            খুঁজুন
                        </button>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                                title="ফিল্টার রিসেট করুন"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>রিসেট</span>
                            </button>
                        )}

                        <span className="ml-auto text-xs text-slate-500 font-bold whitespace-nowrap">
                            মোট: <strong className="text-slate-900">{users?.total ?? rows.length}</strong> জন
                        </span>
                    </form>

                    {/* Bulk Action Bar */}
                    {selectedIds.length > 0 && (
                        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-black text-emerald-950">{selectedIds.length} জন ইউজার নির্বাচিত</span>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => runBulkAction('activate')}
                                    className="px-3 py-1.5 rounded-full emerald-gradient text-white font-extrabold"
                                >
                                    ✓ সক্রিয় করুন
                                </button>
                                <button
                                    type="button"
                                    onClick={() => runBulkAction('verify')}
                                    className="px-3 py-1.5 rounded-full bg-indigo-100 text-indigo-700 hover:bg-indigo-200 font-extrabold"
                                >
                                    ভেরিফাইড দিন
                                </button>
                                <button
                                    type="button"
                                    onClick={() => runBulkAction('suspend')}
                                    className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200 font-extrabold"
                                >
                                    সাসপেন্ড
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="px-2.5 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 font-bold"
                                >
                                    বাতিল
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Empty State */}
                    {rows.length === 0 ? (
                        <div className="py-12 text-center space-y-2.5">
                            <Users className="w-10 h-10 mx-auto text-emerald-200" />
                            <div className="text-sm font-black text-slate-700">কোনো ইউজার পাওয়া যায়নি</div>
                            <p className="text-xs text-slate-500">সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।</p>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>সব ইউজার দেখুন</span>
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* MOBILE & TABLET CARD VIEW (< lg) */}
                            <div className="block lg:hidden space-y-3">
                                {rows.map((u: UserItem) => {
                                    const isSelf = u.id === currentUserId;
                                    const editable = canModifyTarget(u);
                                    const isActive = (u.status || 'active') === 'active';

                                    return (
                                        <div
                                            key={u.id}
                                            className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80 space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-2.5">
                                                <Link href={`/admin/users/${u.id}`} className="flex items-start gap-2.5 min-w-0 group">
                                                    <UserAvatar user={u} />
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-black text-slate-900 group-hover:text-brand-600 truncate text-sm">
                                                                {u.name}
                                                            </span>
                                                            {u.is_verified && (
                                                                <BadgeCheck className="w-4 h-4 text-blue-500 fill-blue-50 shrink-0" />
                                                            )}
                                                            {isSelf && (
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[9px] font-black text-slate-600">
                                                                    আপনি
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-xs text-slate-500 block truncate">{u.email}</span>
                                                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                            {u.username && (
                                                                <span className="text-[10px] text-purple-600 font-mono">@{u.username}</span>
                                                            )}
                                                            {typeof u.profile_percent === 'number' && (
                                                                <span
                                                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                                                                        u.profile_percent >= 100
                                                                            ? 'bg-emerald-100 text-emerald-700'
                                                                            : 'bg-amber-50 text-amber-700'
                                                                    }`}
                                                                >
                                                                    প্রোফাইল {u.profile_percent}%
                                                                </span>
                                                            )}
                                                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[9px] font-black">
                                                                Lv.{u.user_level ?? 1} · {u.xp_points ?? 0} XP
                                                            </span>
                                                            {u.phone && (
                                                                <span className="text-[10px] text-indigo-600 font-semibold inline-flex items-center gap-0.5">
                                                                    <Smartphone className="w-2.5 h-2.5" />
                                                                    {u.phone} {u.phone_verified_at ? '✓' : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </Link>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                                        isActive
                                                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                                            : 'bg-rose-100 text-rose-700 border border-rose-200'
                                                    }`}
                                                >
                                                    {isActive ? 'সক্রিয়' : 'সাসপেন্ড'}
                                                </span>
                                            </div>

                                            <div className="flex items-center justify-between text-xs text-slate-500 pt-1.5 border-t border-slate-200/60">
                                                <span>
                                                    ফ্রেম: <strong className="text-slate-800">{u.campaigns_count ?? 0}</strong>
                                                </span>
                                                <span>
                                                    ছবি তৈরি: <strong className="text-slate-800">{u.generated_photos_count ?? 0}</strong>
                                                </span>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                                <select
                                                    value={u.role}
                                                    disabled={!editable || isSelf}
                                                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                                    className={`flex-1 min-w-[120px] text-xs py-1.5 px-2.5 rounded-xl font-bold border transition-all disabled:opacity-60 ${
                                                        u.role === 'super_admin'
                                                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                                                            : u.role === 'admin'
                                                            ? 'bg-purple-50 text-purple-900 border-purple-200'
                                                            : u.role === 'creator'
                                                            ? 'bg-blue-50 text-blue-900 border-blue-200'
                                                            : 'bg-white text-slate-700 border-slate-200 font-medium'
                                                    }`}
                                                >
                                                    <option value="user">ইউজার</option>
                                                    <option value="creator">ক্রিয়েটর</option>
                                                    <option value="admin">অ্যাডমিন</option>
                                                    {(isSuperAdmin || u.role === 'super_admin') && (
                                                        <option value="super_admin">👑 সুপার অ্যাডমিন</option>
                                                    )}
                                                </select>

                                                <Link
                                                    href={`/admin/users/${u.id}`}
                                                    className="px-3 py-1.5 bg-brand-50 text-brand-700 rounded-xl text-xs font-extrabold shrink-0"
                                                >
                                                    প্রোফাইল
                                                </Link>

                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleVerification(u.id)}
                                                    className={`p-1.5 rounded-xl transition-all shrink-0 ${
                                                        u.is_verified
                                                            ? 'bg-blue-100 text-blue-700 border border-blue-200'
                                                            : 'bg-white border border-slate-200 text-slate-400 hover:text-blue-600'
                                                    }`}
                                                    title={u.is_verified ? 'ভেরিফাইড ব্যাজ সরান' : 'ভেরিফাইড ক্রিয়েটর ব্যাজ দিন'}
                                                >
                                                    <BadgeCheck className="w-4 h-4" />
                                                </button>

                                                {!isSelf && editable && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleStatus(u.id)}
                                                        className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold shrink-0 ${
                                                            isActive ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                                                        }`}
                                                    >
                                                        {isActive ? 'সাসপেন্ড' : 'চালু'}
                                                    </button>
                                                )}

                                                {editable && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setResettingUser(u);
                                                            setNewPassword('');
                                                        }}
                                                        className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-brand-600 rounded-xl shrink-0"
                                                        title="পাসওয়ার্ড রিসেট"
                                                    >
                                                        <Key className="w-4 h-4" />
                                                    </button>
                                                )}

                                                {isSuperAdmin && !isSelf && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleImpersonate(u)}
                                                        className="p-1.5 bg-amber-50 text-amber-700 rounded-xl shrink-0"
                                                        title="এই ইউজার হিসেবে লগইন করুন"
                                                    >
                                                        <LogIn className="w-4 h-4" />
                                                    </button>
                                                )}

                                                {!isSelf && editable && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteUser(u)}
                                                        className="p-1.5 bg-rose-50 text-rose-600 rounded-xl shrink-0"
                                                        title="ইউজার ডিলিট"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* DESKTOP TABLE VIEW (lg+) */}
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-left text-xs text-slate-600">
                                    <thead className="bg-slate-50 text-[11px] font-extrabold text-slate-500 border-y border-slate-200/70">
                                        <tr>
                                            <th className="py-3 pl-3 pr-1 w-8">
                                                <input
                                                    type="checkbox"
                                                    checked={allSelected}
                                                    onChange={toggleSelectAll}
                                                    className="rounded text-brand-600"
                                                    aria-label="সব নির্বাচন করুন"
                                                />
                                            </th>
                                            <th className="p-3">ইউজার</th>
                                            <th className="p-3">রোল</th>
                                            <th className="p-3">স্ট্যাটাস</th>
                                            <th className="p-3 text-center">ফ্রেম / ছবি</th>
                                            <th className="p-3 text-right">অ্যাকশন</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.map((u: UserItem) => {
                                            const isSelf = u.id === currentUserId;
                                            const editable = canModifyTarget(u);
                                            const isActive = (u.status || 'active') === 'active';

                                            return (
                                                <tr
                                                    key={u.id}
                                                    className={`hover:bg-slate-50/70 transition-colors ${
                                                        selectedIds.includes(u.id) ? 'bg-emerald-50/40' : ''
                                                    }`}
                                                >
                                                    <td className="py-3 pl-3 pr-1 align-middle w-8">
                                                        {!isSelf && editable ? (
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedIds.includes(u.id)}
                                                                onChange={() => toggleSelectOne(u.id)}
                                                                className="rounded text-brand-600"
                                                                aria-label={`Select ${u.name}`}
                                                            />
                                                        ) : null}
                                                    </td>
                                                    <td className="p-3 max-w-[300px]">
                                                        <Link href={`/admin/users/${u.id}`} className="flex items-center gap-2.5 group min-w-0">
                                                            <UserAvatar user={u} />
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="font-black text-slate-900 group-hover:text-brand-600 transition-colors truncate">
                                                                        {u.name}
                                                                    </span>
                                                                    {u.is_verified && (
                                                                        <BadgeCheck className="w-4 h-4 text-blue-500 fill-blue-50 shrink-0" />
                                                                    )}
                                                                    {isSelf && (
                                                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-black text-slate-500 shrink-0">
                                                                            আপনি
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span className="text-[11px] text-slate-400 block truncate">{u.email}</span>
                                                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                                    {u.username && (
                                                                        <span className="text-[10px] text-purple-600 font-mono">@{u.username}</span>
                                                                    )}
                                                                    {typeof u.profile_percent === 'number' && (
                                                                        <span
                                                                            className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                                                                                u.profile_percent >= 100
                                                                                    ? 'bg-emerald-100 text-emerald-700'
                                                                                    : 'bg-amber-50 text-amber-700'
                                                                            }`}
                                                                        >
                                                                            {u.profile_percent}%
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
                                                    <td className="p-3 whitespace-nowrap">
                                                        <select
                                                            value={u.role}
                                                            disabled={!editable || isSelf}
                                                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                                                            className={`text-xs py-1.5 px-2 rounded-lg font-bold border transition-all disabled:opacity-60 ${
                                                                u.role === 'super_admin'
                                                                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                                                                    : u.role === 'admin'
                                                                    ? 'bg-purple-50 text-purple-900 border-purple-200'
                                                                    : u.role === 'creator'
                                                                    ? 'bg-blue-50 text-blue-900 border-blue-200'
                                                                    : 'bg-white text-slate-700 border-slate-200 font-medium'
                                                            }`}
                                                        >
                                                            <option value="user">ইউজার</option>
                                                            <option value="creator">ক্রিয়েটর</option>
                                                            <option value="admin">অ্যাডমিন</option>
                                                            {(isSuperAdmin || u.role === 'super_admin') && (
                                                                <option value="super_admin">👑 সুপার অ্যাডমিন</option>
                                                            )}
                                                        </select>
                                                    </td>
                                                    <td className="p-3 whitespace-nowrap">
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                                                isActive
                                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            }`}
                                                        >
                                                            {isActive ? 'সক্রিয়' : 'সাসপেন্ড'}
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-center whitespace-nowrap font-bold text-slate-800">
                                                        <span>{u.campaigns_count ?? 0}</span>
                                                        <span className="text-slate-300 mx-1">/</span>
                                                        <span className="text-slate-600">{u.generated_photos_count ?? 0}</span>
                                                    </td>
                                                    <td className="p-3 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1">
                                                            <Link
                                                                href={`/admin/users/${u.id}`}
                                                                className="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors"
                                                                title="সম্পূর্ণ প্রোফাইল দেখুন"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" />
                                                                <span>প্রোফাইল</span>
                                                            </Link>

                                                            {isSuperAdmin && !isSelf && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleImpersonate(u)}
                                                                    className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition-colors"
                                                                    title="এই ইউজার হিসেবে লগইন করুন"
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
                                                                title={u.is_verified ? 'ভেরিফাইড ব্যাজ সরান' : 'ভেরিফাইড ক্রিয়েটর ব্যাজ দিন'}
                                                            >
                                                                <BadgeCheck className="w-4 h-4" />
                                                            </button>

                                                            {!isSelf && editable && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleToggleStatus(u.id)}
                                                                    className={`px-2 py-1.5 rounded-lg text-[11px] font-extrabold transition-all ${
                                                                        isActive
                                                                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                                                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                                    }`}
                                                                >
                                                                    {isActive ? 'সাসপেন্ড' : 'চালু'}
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
                                                                    title="পাসওয়ার্ড রিসেট"
                                                                >
                                                                    <Key className="w-4 h-4" />
                                                                </button>
                                                            )}

                                                            {!isSelf && editable && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteUser(u)}
                                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                                    title="ইউজার ডিলিট"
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
                        </>
                    )}

                    {/* Pagination */}
                    {users?.links && users.links.length > 3 && (
                        <div className="flex flex-wrap items-center justify-center gap-1 pt-4 border-t border-slate-100">
                            {users.links.map((link: any, idx: number) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                        link.active
                                            ? 'bg-brand-600 text-white'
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

            {/* Reset Password Modal */}
            {resettingUser && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl border border-slate-200">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="min-w-0">
                                <h3 className="text-sm font-black text-slate-900 truncate">
                                    পাসওয়ার্ড রিসেট: {resettingUser.name}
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
                                    placeholder="নতুন শক্তিশালী পাসওয়ার্ড লিখুন"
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
                                    বাতিল
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingPassword || newPassword.length < 8}
                                    className="px-4 py-2 emerald-gradient hover:opacity-95 disabled:opacity-50 text-white rounded-xl font-extrabold"
                                >
                                    {savingPassword ? 'সেভ হচ্ছে...' : 'পাসওয়ার্ড সেভ করুন'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
