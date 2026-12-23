import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    ShieldCheck,
    Users,
    Sliders,
    Save,
    Search,
    Crown,
    Sparkles,
    CheckCircle2,
    Lock,
    RotateCcw,
    ExternalLink,
} from 'lucide-react';

interface ManagedUser {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    role: 'super_admin' | 'admin' | 'creator' | 'user';
    status: string;
    kyc_status?: string;
    is_verified?: boolean;
    campaigns_count?: number;
    avatar_url?: string | null;
    custom_permissions: Record<string, boolean>;
    effective: {
        admin: Record<string, boolean>;
        creator: Record<string, boolean>;
    };
}

interface Policies {
    default_admin_permissions: Record<string, boolean>;
    require_campaign_approval: boolean;
    require_resource_approval: boolean;
    allow_creator_frame_uploads: boolean;
    allow_creator_resource_uploads: boolean;
    allow_creator_paid_uploads: boolean;
    require_kyc_for_portfolio: boolean;
}

interface Props {
    adminPermissionsMeta: Record<string, string>;
    creatorPermissionsMeta: Record<string, string>;
    admins: ManagedUser[];
    creators: ManagedUser[];
    policies: Policies;
    filters: { search: string; role: string };
}

type AccessTab = 'policies' | 'admins' | 'creators';

export default function AdminAccessControl({
    adminPermissionsMeta,
    creatorPermissionsMeta,
    admins = [],
    creators = [],
    policies,
    filters,
}: Props) {
    const [activeTab, setActiveTab] = useState<AccessTab>('policies');

    // Global policy form state
    const [adminDefaults, setAdminDefaults] = useState<Record<string, boolean>>(policies.default_admin_permissions || {});
    const [globalSwitches, setGlobalSwitches] = useState({
        require_campaign_approval: Boolean(policies.require_campaign_approval),
        require_resource_approval: Boolean(policies.require_resource_approval),
        allow_creator_frame_uploads: Boolean(policies.allow_creator_frame_uploads),
        allow_creator_resource_uploads: Boolean(policies.allow_creator_resource_uploads),
        allow_creator_paid_uploads: Boolean(policies.allow_creator_paid_uploads),
        require_kyc_for_portfolio: Boolean(policies.require_kyc_for_portfolio),
    });
    const [savingPolicies, setSavingPolicies] = useState(false);

    // Local drafts for per-user role & permission editing
    const [userDrafts, setUserDrafts] = useState<Record<number, { role: string; perms: Record<string, boolean> }>>({});
    const [savingUserId, setSavingUserId] = useState<number | null>(null);

    // Creator tab filter
    const [creatorSearch, setCreatorSearch] = useState(filters?.search || '');
    const [creatorRoleFilter, setCreatorRoleFilter] = useState(filters?.role || 'all');

    const adminPermKeys = useMemo(() => Object.keys(adminPermissionsMeta), [adminPermissionsMeta]);
    const creatorPermKeys = useMemo(() => Object.keys(creatorPermissionsMeta), [creatorPermissionsMeta]);

    const getDraft = (u: ManagedUser) => {
        if (userDrafts[u.id]) return userDrafts[u.id];
        return {
            role: u.role,
            perms: {
                ...(u.effective?.admin || {}),
                ...(u.effective?.creator || {}),
            },
        };
    };

    const setUserRoleDraft = (u: ManagedUser, newRole: string) => {
        const cur = getDraft(u);
        setUserDrafts((prev) => ({
            ...prev,
            [u.id]: { ...cur, role: newRole },
        }));
    };

    const toggleUserPermDraft = (u: ManagedUser, permKey: string) => {
        const cur = getDraft(u);
        setUserDrafts((prev) => ({
            ...prev,
            [u.id]: {
                ...cur,
                perms: { ...cur.perms, [permKey]: !cur.perms[permKey] },
            },
        }));
    };

    const handleSavePolicies = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingPolicies(true);
        router.post(
            '/admin/access-control/defaults',
            {
                default_admin_permissions: adminDefaults,
                ...globalSwitches,
            },
            {
                preserveScroll: true,
                onFinish: () => setSavingPolicies(false),
            }
        );
    };

    const handleSaveUser = (u: ManagedUser, resetToDefault = false) => {
        const draft = getDraft(u);
        setSavingUserId(u.id);
        router.post(
            `/admin/access-control/users/${u.id}`,
            {
                role: draft.role,
                permissions: draft.perms,
                reset_to_default: resetToDefault,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (resetToDefault) {
                        setUserDrafts((prev) => {
                            const copy = { ...prev };
                            delete copy[u.id];
                            return copy;
                        });
                    }
                },
                onFinish: () => setSavingUserId(null),
            }
        );
    };

    const handleCreatorSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/admin/access-control',
            { search: creatorSearch, role: creatorRoleFilter },
            { preserveState: true, preserveScroll: true }
        );
    };

    const tabs: { id: AccessTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
        { id: 'policies', label: 'গ্লোবাল রোল পলিসি', icon: Sliders },
        { id: 'admins', label: 'অ্যাডমিন টিম এক্সেস', icon: ShieldCheck, badge: admins.length },
        { id: 'creators', label: 'ক্রিয়েটর ও ইউজার এক্সেস', icon: Sparkles, badge: creators.length },
    ];

    return (
        <AdminLayout
            title="রোল ও এক্সেস পারমিশন কন্ট্রোল"
            subtitle="সুপার অ্যাডমিন থেকে অ্যাডমিন টিম ও ক্রিয়েটরদের কার কী এক্সেস থাকবে তা সম্পূর্ণভাবে নিয়ন্ত্রণ করুন"
        >
            <Head title="এক্সেস ও পারমিশন কন্ট্রোল | ATRBD Super Admin" />

            <div className="space-y-5">
                {/* Summary Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="emerald-gradient rounded-[22px] p-5 text-white shadow-card">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-extrabold bg-white/20 px-2.5 py-0.5 rounded-full">স্তর ১</span>
                            <Crown className="w-5 h-5 text-amber-300" />
                        </div>
                        <div className="text-base font-black">সুপার অ্যাডমিন ড্যাশবোর্ড</div>
                        <p className="text-[11px] text-emerald-100 mt-1">
                            ফিন্যান্স লেজার, bKash কী, ইমেইল/SMS সেন্টার, রোল ও পারমিশন কন্ট্রোল — ১০০% একচেটিয়া নিয়ন্ত্রণ।
                        </p>
                    </div>

                    <div className="bg-white rounded-[22px] p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-extrabold bg-brand-50 text-brand-700 px-2.5 py-0.5 rounded-full">স্তর ২</span>
                            <ShieldCheck className="w-5 h-5 text-brand-600" />
                        </div>
                        <div className="text-base font-black text-slate-900">অ্যাডমিন টিম ({admins.filter((a) => a.role === 'admin').length} জন)</div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            প্রতিটি অ্যাডমিনের জন্য আলাদা মডিউল (ফ্রেম, ইউজার, KYC, Ads, রিপোর্ট, সেটিংস) চালু বা বন্ধ করা যাবে।
                        </p>
                    </div>

                    <div className="bg-white rounded-[22px] p-5 border border-emerald-100 shadow-card">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-extrabold bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full">স্তর ৩</span>
                            <Sparkles className="w-5 h-5 text-amber-600" />
                        </div>
                        <div className="text-base font-black text-slate-900">ক্রিয়েটর স্টুডিও (/creator/studio)</div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            ফ্রেম আপলোড, PSD/AI/SVG/ZIP রিসোর্স আপলোড, পেইড (PRO) বিক্রি ও অটো-পাবলিশ এক্সেস কন্ট্রোল।
                        </p>
                    </div>
                </div>

                {/* Unified Pill Tab Bar */}
                <div className="bg-white rounded-[22px] p-2 border border-emerald-100 shadow-card flex items-center gap-1.5 overflow-x-auto">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                                    active
                                        ? 'emerald-gradient text-white shadow-sm shadow-brand-600/20'
                                        : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{tab.label}</span>
                                {typeof tab.badge === 'number' && (
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                            active ? 'bg-white/25 text-white' : 'bg-brand-50 text-brand-700'
                                        }`}
                                    >
                                        {tab.badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: GLOBAL ROLE POLICIES */}
                {activeTab === 'policies' && (
                    <form onSubmit={handleSavePolicies} className="space-y-5">
                        {/* Default Admin Permissions */}
                        <div className="bg-white rounded-[24px] p-5 sm:p-6 border border-emerald-100 shadow-card space-y-4">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <ShieldCheck className="w-4 h-4 text-brand-600" />
                                    ডিফল্ট অ্যাডমিন (Admin) মডিউল এক্সেস
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    যেকোনো নতুন বা সাধারণ অ্যাডমিন ডিফল্টভাবে কোন কোন মেনু ও ফিচার ব্যবহার করতে পারবে তা নির্ধারণ করুন।
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {adminPermKeys.map((key) => {
                                    const enabled = Boolean(adminDefaults[key]);
                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setAdminDefaults((prev) => ({ ...prev, [key]: !prev[key] }))}
                                            className={`p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                                                enabled
                                                    ? 'bg-brand-50/70 border-emerald-300 text-slate-900'
                                                    : 'bg-slate-50 border-slate-200 text-slate-500'
                                            }`}
                                        >
                                            <span className="text-xs font-extrabold">{adminPermissionsMeta[key]}</span>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                                    enabled ? 'emerald-gradient text-white' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {enabled ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Global Creator Upload & Approval Rules */}
                        <div className="bg-white rounded-[24px] p-5 sm:p-6 border border-emerald-100 shadow-card space-y-4">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-brand-600" />
                                    ক্রিয়েটর ডিজাইন আপলোড, বিক্রি ও অ্যাপ্রুভাল নিয়মাবলী
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    সব ক্রিয়েটর ও ইউজারের জন্য ডিফল্ট আপলোড ক্ষমতা এবং অ্যাডমিন অনুমোদনের নিয়ম সেট করুন।
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {[
                                    {
                                        key: 'allow_creator_frame_uploads' as const,
                                        title: 'ফটো ফ্রেম / ক্যাম্পেইন আপলোড (/campaigns/create)',
                                        desc: 'PNG ও WEBP ফ্রেম আপলোড করার অনুমতি',
                                    },
                                    {
                                        key: 'allow_creator_resource_uploads' as const,
                                        title: 'ডিজাইন রিসোর্স আপলোড (/creator/studio)',
                                        desc: 'PSD, AI, EPS, SVG, PDF, ZIP ও PNG ফাইল আপলোডের অনুমতি',
                                    },
                                    {
                                        key: 'allow_creator_paid_uploads' as const,
                                        title: 'পেইড (PRO) দাম নির্ধারণ ও বিক্রি',
                                        desc: 'ক্রিয়েটর নিজের ফ্রেম/রিসোর্সে টাকা (৳) মূল্য বসিয়ে ইনকাম করতে পারবে',
                                    },
                                    {
                                        key: 'require_campaign_approval' as const,
                                        title: 'ফ্রেম পাবলিশে অ্যাডমিন অনুমোদন বাধ্যতামূলক',
                                        desc: 'চালু থাকলে নতুন ফ্রেম আগে Pending হয়ে অ্যাডমিন রিভিউতে যাবে',
                                    },
                                    {
                                        key: 'require_resource_approval' as const,
                                        title: 'ডিজাইন রিসোর্স পাবলিশে অ্যাডমিন অনুমোদন বাধ্যতামূলক',
                                        desc: 'চালু থাকলে PSD/Vector রিসোর্স অ্যাপ্রুভ না হওয়া পর্যন্ত সাইটে দেখাবে না',
                                    },
                                    {
                                        key: 'require_kyc_for_portfolio' as const,
                                        title: 'ক্রিয়েটর পোর্টফোলিওতে KYC ভেরিফিকেশন বাধ্যতামূলক',
                                        desc: 'চালু থাকলে শুধু KYC ভেরিফাইড ক্রিয়েটর পোর্টফোলিও সেটআপ করতে পারবে',
                                    },
                                ].map((item) => {
                                    const on = globalSwitches[item.key];
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onClick={() => setGlobalSwitches((p) => ({ ...p, [item.key]: !p[item.key] }))}
                                            className={`p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                                                on ? 'bg-brand-50/60 border-emerald-300' : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <div>
                                                <div className="text-xs font-extrabold text-slate-900">{item.title}</div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
                                            </div>
                                            <span
                                                className={`px-3 py-1 rounded-full text-[10px] font-black shrink-0 ${
                                                    on ? 'emerald-gradient text-white' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {on ? 'চালু' : 'বন্ধ'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="pt-2 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={savingPolicies}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm shadow-brand-600/20 hover:opacity-95 disabled:opacity-60"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{savingPolicies ? 'সংরক্ষণ হচ্ছে...' : 'গ্লোবাল পলিসি সংরক্ষণ করুন'}</span>
                                </button>
                            </div>
                        </div>
                    </form>
                )}

                {/* TAB 2: ADMIN TEAM ACCESS */}
                {activeTab === 'admins' && (
                    <div className="space-y-4">
                        {admins.map((admin) => {
                            const draft = getDraft(admin);
                            const isSuper = admin.role === 'super_admin';
                            const busy = savingUserId === admin.id;
                            return (
                                <div key={admin.id} className="bg-white rounded-[24px] p-5 border border-emerald-100 shadow-card space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-50">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full emerald-gradient text-white font-black text-sm flex items-center justify-center overflow-hidden">
                                                {admin.avatar_url ? (
                                                    <img src={admin.avatar_url} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    admin.name.charAt(0).toUpperCase()
                                                )}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <Link href={`/admin/users/${admin.id}`} className="text-sm font-black text-slate-900 hover:text-brand-700 inline-flex items-center gap-1">
                                                        <span>{admin.name}</span>
                                                        <ExternalLink className="w-3 h-3 text-slate-400" />
                                                    </Link>
                                                    <span
                                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                            isSuper ? 'bg-amber-400 text-slate-950' : 'bg-brand-50 text-brand-700 border border-emerald-200'
                                                        }`}
                                                    >
                                                        {isSuper ? '👑 Super Admin' : 'Admin'}
                                                    </span>
                                                </div>
                                                <div className="text-xs text-slate-500">{admin.email}</div>
                                            </div>
                                        </div>

                                        {!isSuper && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <select
                                                    value={draft.role}
                                                    onChange={(e) => setUserRoleDraft(admin, e.target.value)}
                                                    className="px-3 py-1.5 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                                >
                                                    <option value="admin">Admin</option>
                                                    <option value="creator">Creator (ডাউনগ্রেড)</option>
                                                    <option value="user">User (ডাউনগ্রেড)</option>
                                                    <option value="super_admin">Super Admin</option>
                                                </select>
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => handleSaveUser(admin, true)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                                                    title="ডিফল্ট পলিসিতে রিসেট করুন"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" />
                                                    <span>ডিফল্ট</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => handleSaveUser(admin, false)}
                                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs disabled:opacity-50"
                                                >
                                                    <Save className="w-3.5 h-3.5" />
                                                    <span>{busy ? 'সেভ হচ্ছে...' : 'এক্সেস সেভ করুন'}</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {isSuper ? (
                                        <div className="flex items-center gap-2 text-xs font-bold text-brand-700 bg-brand-50/70 px-4 py-2.5 rounded-2xl border border-emerald-100">
                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                            <span>সুপার অ্যাডমিনের সকল মডিউল, ফিন্যান্স, ইমেইল/SMS ও পারমিশন কন্ট্রোলের ১০০% এক্সেস রয়েছে।</span>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                            {adminPermKeys.map((key) => {
                                                const on = Boolean(draft.perms[key]);
                                                return (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        onClick={() => toggleUserPermDraft(admin, key)}
                                                        className={`px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs font-bold transition-all ${
                                                            on
                                                                ? 'bg-emerald-50/70 border-emerald-300 text-brand-900'
                                                                : 'bg-slate-50 border-slate-200 text-slate-400'
                                                        }`}
                                                    >
                                                        <span className="truncate">{adminPermissionsMeta[key]}</span>
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                                                                on ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500'
                                                            }`}
                                                        >
                                                            {on ? 'হ্যাঁ' : 'না'}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* TAB 3: CREATOR & USER ACCESS */}
                {activeTab === 'creators' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                        <form
                            onSubmit={handleCreatorSearch}
                            className="p-4 border-b border-emerald-50 bg-brand-50/30 flex flex-wrap items-center justify-between gap-3"
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-64">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={creatorSearch}
                                        onChange={(e) => setCreatorSearch(e.target.value)}
                                        placeholder="ক্রিয়েটর বা ইউজার খুঁজুন..."
                                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-emerald-200 text-xs bg-white"
                                    />
                                </div>
                                <select
                                    value={creatorRoleFilter}
                                    onChange={(e) => setCreatorRoleFilter(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                >
                                    <option value="all">সব ক্রিয়েটর ও ইউজার</option>
                                    <option value="creator">শুধু ক্রিয়েটর</option>
                                    <option value="user">শুধু সাধারণ ইউজার</option>
                                </select>
                                <button type="submit" className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold">
                                    খুঁজুন
                                </button>
                            </div>
                            <span className="text-xs text-slate-500 font-semibold">মোট দেখানো হচ্ছে: {creators.length} জন</span>
                        </form>

                        <div className="divide-y divide-emerald-50">
                            {creators.length > 0 ? (
                                creators.map((u) => {
                                    const draft = getDraft(u);
                                    const busy = savingUserId === u.id;
                                    return (
                                        <div key={u.id} className="p-4 sm:p-5 space-y-3">
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Link href={`/admin/users/${u.id}`} className="text-xs sm:text-sm font-black text-slate-900 hover:text-brand-700">
                                                            {u.name}
                                                        </Link>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-700">
                                                            {u.role}
                                                        </span>
                                                        {u.kyc_status === 'verified' && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-brand-700 border border-emerald-200">
                                                                KYC ভেরিফাইড
                                                            </span>
                                                        )}
                                                        <span className="text-[11px] text-slate-400">ফ্রেম: {u.campaigns_count ?? 0}</span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">{u.email}</div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <select
                                                        value={draft.role}
                                                        onChange={(e) => setUserRoleDraft(u, e.target.value)}
                                                        className="px-3 py-1.5 rounded-xl border border-emerald-200 text-xs font-bold bg-white"
                                                    >
                                                        <option value="user">User</option>
                                                        <option value="creator">Creator</option>
                                                        <option value="admin">Admin (প্রোমোট)</option>
                                                    </select>
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => handleSaveUser(u, false)}
                                                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs disabled:opacity-50"
                                                    >
                                                        <Save className="w-3.5 h-3.5" />
                                                        <span>{busy ? 'সেভ হচ্ছে...' : 'সেভ'}</span>
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                                {creatorPermKeys.map((key) => {
                                                    const on = Boolean(draft.perms[key]);
                                                    return (
                                                        <button
                                                            key={key}
                                                            type="button"
                                                            onClick={() => toggleUserPermDraft(u, key)}
                                                            className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-[11px] font-bold transition-all ${
                                                                on
                                                                    ? 'bg-emerald-50/70 border-emerald-300 text-brand-900'
                                                                    : 'bg-slate-50 border-slate-200 text-slate-400'
                                                            }`}
                                                        >
                                                            <span className="truncate">{creatorPermissionsMeta[key]}</span>
                                                            {on ? (
                                                                <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                                            ) : (
                                                                <Lock className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="py-12 text-center text-xs text-slate-400">কোনো ইউজার পাওয়া যায়নি।</div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
