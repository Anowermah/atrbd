import React, { useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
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
    FileCheck2,
    History,
    XCircle,
    Award,
    Gift,
    Link2,
    Copy,
    Check,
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
    profile_percent?: number;
    avatar_url?: string | null;
    custom_permissions: Record<string, boolean>;
    effective: {
        admin: Record<string, boolean>;
        creator: Record<string, boolean>;
    };
}

interface CreatorApplicationItem {
    id: number;
    status: 'pending' | 'approved' | 'rejected';
    category_focus?: string | null;
    portfolio_url?: string | null;
    pitch: string;
    sample_work_note?: string | null;
    profile_percent_snapshot: number;
    admin_note?: string | null;
    created_at?: string | null;
    reviewed_at?: string | null;
    reviewer_name?: string | null;
    user: {
        id: number;
        name: string;
        email: string;
        phone?: string | null;
        role: string;
        kyc_status: string;
        is_verified: boolean;
        avatar_url?: string | null;
        xp_points: number;
        user_level: number;
    } | null;
}

interface RoleLogItem {
    id: number;
    actor_name: string;
    target_user_id: number;
    target_name: string;
    target_email: string;
    old_role: string;
    new_role: string;
    reason?: string | null;
    source: string;
    ip_address?: string | null;
    created_at?: string | null;
}

interface Policies {
    default_admin_permissions: Record<string, boolean>;
    require_campaign_approval: boolean;
    require_resource_approval: boolean;
    allow_creator_frame_uploads: boolean;
    allow_creator_resource_uploads: boolean;
    allow_creator_paid_uploads: boolean;
    require_kyc_for_portfolio: boolean;
    profile_nudge_enabled: boolean;
    profile_100_reward_ai_credits: number;
    profile_100_reward_free_cards: number;
    creator_application_enabled: boolean;
    creator_min_profile_percent: number;
    creator_require_email_verified: boolean;
    creator_require_phone_verified: boolean;
    creator_require_kyc_for_apply: boolean;
    kyc_auto_verify_badge: boolean;
    kyc_auto_promote_creator: boolean;
    admin_require_100_profile: boolean;
    admin_require_verified_email: boolean;
    admin_require_verified_phone: boolean;
    admin_require_kyc: boolean;
}

interface BadgeRow {
    id: number;
    key: string;
    name: string;
    name_bn: string;
    description_bn?: string | null;
    category: string;
    icon: string;
    points: number;
    color: string;
    is_active: boolean;
}

interface InviteRow {
    id: number;
    email?: string | null;
    role: 'admin' | 'creator';
    note?: string | null;
    status: 'active' | 'accepted' | 'expired' | 'revoked';
    creator_name: string;
    accepted_by_name?: string | null;
    accepted_by_email?: string | null;
    expires_at: string;
    accepted_at?: string | null;
}

interface Props {
    adminPermissionsMeta: Record<string, string>;
    creatorPermissionsMeta: Record<string, string>;
    admins: ManagedUser[];
    creators: ManagedUser[];
    applications?: CreatorApplicationItem[];
    roleLogs?: RoleLogItem[];
    badges?: BadgeRow[];
    invites?: InviteRow[];
    policies: Policies;
    filters: { search: string; role: string };
}

type AccessTab = 'policies' | 'admins' | 'creators' | 'applications' | 'audit' | 'badges' | 'invites';

export default function AdminAccessControl({
    adminPermissionsMeta,
    creatorPermissionsMeta,
    admins = [],
    creators = [],
    applications = [],
    roleLogs = [],
    badges = [],
    invites = [],
    policies,
    filters,
}: Props) {
    const { flash } = usePage().props as any;
    const generatedInviteUrl: string = String(flash?.generated_invite_url || '');
    const initialTab = (() => {
        if (typeof window === 'undefined') return 'policies' as AccessTab;
        const t = new URLSearchParams(window.location.search).get('tab');
        if (t === 'admins' || t === 'creators' || t === 'applications' || t === 'audit' || t === 'badges' || t === 'invites') return t;
        return 'policies' as AccessTab;
    })();
    const [activeTab, setActiveTab] = useState<AccessTab>(initialTab);
    const [badgeForm, setBadgeForm] = useState({ name: '', name_bn: '', description_bn: '', category: 'Intermediate', icon: 'award', points: 50 });
    const [savingBadge, setSavingBadge] = useState(false);
    const [giftForm, setGiftForm] = useState({ user_id: '', points: 50, reason: '', badge_id: '' });
    const [savingGift, setSavingGift] = useState(false);
    const [inviteForm, setInviteForm] = useState({ role: 'admin', email: '', expires_hours: 72, note: '', permissions: {} as Record<string, boolean> });
    const [savingInvite, setSavingInvite] = useState(false);
    const [copiedInvite, setCopiedInvite] = useState(false);
    const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
    const [reviewingAppId, setReviewingAppId] = useState<number | null>(null);

    // Global policy form state
    const [adminDefaults, setAdminDefaults] = useState<Record<string, boolean>>(policies.default_admin_permissions || {});
    const [globalSwitches, setGlobalSwitches] = useState({
        require_campaign_approval: Boolean(policies.require_campaign_approval),
        require_resource_approval: Boolean(policies.require_resource_approval),
        allow_creator_frame_uploads: Boolean(policies.allow_creator_frame_uploads),
        allow_creator_resource_uploads: Boolean(policies.allow_creator_resource_uploads),
        allow_creator_paid_uploads: Boolean(policies.allow_creator_paid_uploads),
        require_kyc_for_portfolio: Boolean(policies.require_kyc_for_portfolio),
        profile_nudge_enabled: policies.profile_nudge_enabled !== false,
        creator_application_enabled: policies.creator_application_enabled !== false,
        creator_require_email_verified: policies.creator_require_email_verified !== false,
        creator_require_phone_verified: Boolean(policies.creator_require_phone_verified),
        creator_require_kyc_for_apply: Boolean(policies.creator_require_kyc_for_apply),
        kyc_auto_verify_badge: policies.kyc_auto_verify_badge !== false,
        kyc_auto_promote_creator: Boolean(policies.kyc_auto_promote_creator),
        admin_require_100_profile: policies.admin_require_100_profile !== false,
        admin_require_verified_email: policies.admin_require_verified_email !== false,
        admin_require_verified_phone: Boolean(policies.admin_require_verified_phone),
        admin_require_kyc: Boolean(policies.admin_require_kyc),
    });
    const [numericPolicies, setNumericPolicies] = useState({
        profile_100_reward_ai_credits: Number(policies.profile_100_reward_ai_credits ?? 5),
        profile_100_reward_free_cards: Number(policies.profile_100_reward_free_cards ?? 3),
        creator_min_profile_percent: Number(policies.creator_min_profile_percent ?? 80),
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

    const notifyValidationError = (errs: Record<string, string>) => {
        const first = Object.values(errs || {})[0];
        toast.error(first ? String(first) : 'অ্যাকশনটি সম্পন্ন করা যায়নি। তথ্য যাচাই করুন।');
    };

    const handleSavePolicies = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingPolicies(true);
        router.post(
            '/admin/access-control/defaults',
            {
                default_admin_permissions: adminDefaults,
                ...globalSwitches,
                ...numericPolicies,
            },
            {
                preserveScroll: true,
                onError: notifyValidationError,
                onFinish: () => setSavingPolicies(false),
            }
        );
    };

    const handleReviewApp = (appId: number, status: 'approved' | 'rejected') => {
        setReviewingAppId(appId);
        router.post(
            `/admin/access-control/creator-applications/${appId}/review`,
            {
                status,
                admin_note: reviewNotes[appId] || '',
            },
            {
                preserveScroll: true,
                onError: notifyValidationError,
                onFinish: () => setReviewingAppId(null),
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
                onError: notifyValidationError,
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

    const handleCreateBadge = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingBadge(true);
        router.post('/admin/access-control/badges', badgeForm, {
            preserveScroll: true,
            onSuccess: () => setBadgeForm({ name: '', name_bn: '', description_bn: '', category: 'Intermediate', icon: 'award', points: 50 }),
            onError: notifyValidationError,
            onFinish: () => setSavingBadge(false),
        });
    };

    const handleGiftUser = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingGift(true);
        router.post(
            '/admin/access-control/xp-gift',
            {
                user_id: Number(giftForm.user_id),
                points: Number(giftForm.points),
                reason: giftForm.reason,
                badge_id: giftForm.badge_id ? Number(giftForm.badge_id) : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => setGiftForm({ user_id: '', points: 50, reason: '', badge_id: '' }),
                onError: notifyValidationError,
                onFinish: () => setSavingGift(false),
            }
        );
    };

    const handleCreateInvite = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingInvite(true);
        router.post('/admin/access-control/invites', inviteForm, {
            preserveScroll: true,
            onSuccess: () => setInviteForm({ role: 'admin', email: '', expires_hours: 72, note: '', permissions: {} }),
            onError: notifyValidationError,
            onFinish: () => setSavingInvite(false),
        });
    };

    const handleCopyInvite = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setCopiedInvite(true);
            setTimeout(() => setCopiedInvite(false), 1800);
        } catch {
            // ignore clipboard failure
        }
    };

    const pendingAppsCount = applications.filter((a) => a.status === 'pending').length;
    const activeInvitesCount = invites.filter((i) => i.status === 'active').length;
    const tabs: { id: AccessTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
        { id: 'policies', label: 'গ্লোবাল রোল পলিসি', icon: Sliders },
        { id: 'applications', label: 'ক্রিয়েটর আবেদন', icon: FileCheck2, badge: pendingAppsCount },
        { id: 'invites', label: 'ইনভাইট লিংক', icon: Link2, badge: activeInvitesCount },
        { id: 'admins', label: 'অ্যাডমিন টিম এক্সেস', icon: ShieldCheck, badge: admins.length },
        { id: 'creators', label: 'ক্রিয়েটর ও ইউজার এক্সেস', icon: Sparkles, badge: creators.length },
        { id: 'badges', label: 'ব্যাজ ও XP ম্যানেজার', icon: Award, badge: badges.length },
        { id: 'audit', label: 'রোল অডিট লগ', icon: History, badge: roleLogs.length },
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
                                        title: 'পেইড ক্রিয়েটর পোর্টফোলিওতে KYC সতর্কতা/নিয়ম',
                                        desc: 'সাধারণ প্রোফাইল ১০০% খোলা থাকে; পেইড বিক্রি ও উত্তোলনে KYC বাধ্যতামূলক',
                                    },
                                    {
                                        key: 'profile_nudge_enabled' as const,
                                        title: 'অসম্পূর্ণ প্রোফাইলে ১০০% করার ব্যানার দেখান',
                                        desc: 'লগইন করা ইউজারের প্রোফাইল <১০০% হলে হালকা রিমাইন্ডার দেখাবে',
                                    },
                                    {
                                        key: 'creator_application_enabled' as const,
                                        title: 'সেলফ-সার্ভিস ক্রিয়েটর আবেদন চালু',
                                        desc: 'সাধারণ ইউজাররা /creator/studio থেকে আবেদন করতে পারবেন',
                                    },
                                    {
                                        key: 'creator_require_email_verified' as const,
                                        title: 'ক্রিয়েটর আবেদনে ইমেইল ভেরিফিকেশন বাধ্যতামূলক',
                                        desc: 'ইমেইল ভেরিফাই না থাকলে আবেদন করা যাবে না',
                                    },
                                    {
                                        key: 'creator_require_phone_verified' as const,
                                        title: 'ক্রিয়েটর আবেদনে ফোন OTP ভেরিফিকেশন বাধ্যতামূলক',
                                        desc: 'SMS গেটওয়ে চালু থাকলে এটি অন করতে পারেন',
                                    },
                                    {
                                        key: 'creator_require_kyc_for_apply' as const,
                                        title: 'ক্রিয়েটর আবেদনের আগেই KYC বাধ্যতামূলক',
                                        desc: 'চালু থাকলে NID/Passport অনুমোদন ছাড়া আবেদন যাবে না',
                                    },
                                    {
                                        key: 'kyc_auto_verify_badge' as const,
                                        title: 'KYC অনুমোদনে অটো ব্লু-ব্যাজ (is_verified)',
                                        desc: 'KYC অ্যাপ্রুভ হলেই ইউজার অটো ভেরিফাইড ব্যাজ পাবে',
                                    },
                                    {
                                        key: 'kyc_auto_promote_creator' as const,
                                        title: 'KYC অনুমোদনে অটো Creator রোলে আপগ্রেড',
                                        desc: 'চালু থাকলে KYC অ্যাপ্রুভ হলেই সাধারণ user → creator হবে',
                                    },
                                    {
                                        key: 'admin_require_100_profile' as const,
                                        title: 'অ্যাডমিন প্রোমোশনে ১০০% প্রোফাইল বাধ্যতামূলক',
                                        desc: 'অসম্পূর্ণ প্রোফাইলের কাউকে Admin বানানো ব্লক করবে',
                                    },
                                    {
                                        key: 'admin_require_verified_email' as const,
                                        title: 'অ্যাডমিন প্রোমোশনে ইমেইল ভেরিফাইড বাধ্যতামূলক',
                                        desc: 'ভেরিফাইড ইমেইল ছাড়া Admin রোল দেওয়া যাবে না',
                                    },
                                    {
                                        key: 'admin_require_verified_phone' as const,
                                        title: 'অ্যাডমিন প্রোমোশনে ফোন ভেরিফাইড বাধ্যতামূলক',
                                        desc: 'SMS OTP ভেরিফাইড নম্বর ছাড়া Admin প্রোমোশন ব্লক করবে',
                                    },
                                    {
                                        key: 'admin_require_kyc' as const,
                                        title: 'অ্যাডমিন প্রোমোশনে KYC ভেরিফাইড বাধ্যতামূলক',
                                        desc: 'পরিচয়পত্র অনুমোদন ছাড়া Admin রোল দেওয়া যাবে না',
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

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                                <label className="block space-y-1">
                                    <span className="text-[11px] font-extrabold text-slate-700">১০০% প্রোফাইল বোনাস AI ক্রেডিট</span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={500}
                                        value={numericPolicies.profile_100_reward_ai_credits}
                                        onChange={(e) => setNumericPolicies((p) => ({ ...p, profile_100_reward_ai_credits: Number(e.target.value) || 0 }))}
                                        className="w-full rounded-xl border-emerald-200 text-xs font-bold"
                                    />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[11px] font-extrabold text-slate-700">১০০% প্রোফাইল ফ্রি নিউজ কার্ড</span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={500}
                                        value={numericPolicies.profile_100_reward_free_cards}
                                        onChange={(e) => setNumericPolicies((p) => ({ ...p, profile_100_reward_free_cards: Number(e.target.value) || 0 }))}
                                        className="w-full rounded-xl border-emerald-200 text-xs font-bold"
                                    />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[11px] font-extrabold text-slate-700">ক্রিয়েটর আবেদনের ন্যূনতম প্রোফাইল %</span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={numericPolicies.creator_min_profile_percent}
                                        onChange={(e) => setNumericPolicies((p) => ({ ...p, creator_min_profile_percent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))}
                                        className="w-full rounded-xl border-emerald-200 text-xs font-bold"
                                    />
                                </label>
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
                                                        {typeof u.profile_percent === 'number' && (
                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${u.profile_percent >= 100 ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-50 text-slate-600 border border-slate-200'}`}>
                                                                প্রোফাইল {u.profile_percent}%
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

                {/* TAB 4: CREATOR APPLICATIONS */}
                {activeTab === 'applications' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                        <div className="p-4 sm:p-5 border-b border-emerald-50 bg-brand-50/30 flex items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black text-slate-900">ক্রিয়েটর আবেদন কিউ</h3>
                                <p className="text-xs text-slate-500">অনুমোদন করলে ইউজার স্বয়ংক্রিয়ভাবে Creator রোল, ভেরিফাইড ব্যাজ ও ১০০ XP পাবেন।</p>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold">
                                পেন্ডিং: {pendingAppsCount}
                            </span>
                        </div>
                        {applications.length === 0 ? (
                            <div className="py-12 text-center text-xs text-slate-400">এখনো কোনো ক্রিয়েটর আবেদন আসেনি।</div>
                        ) : (
                            <div className="divide-y divide-emerald-50">
                                {applications.map((app) => (
                                    <div key={app.id} className="p-4 sm:p-5 space-y-3">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-black text-slate-900">{app.user?.name || 'User'}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                        app.status === 'pending' ? 'bg-amber-100 text-amber-800' : app.status === 'approved' ? 'bg-emerald-100 text-brand-800' : 'bg-rose-100 text-rose-700'
                                                    }`}>
                                                        {app.status === 'pending' ? 'পেন্ডিং' : app.status === 'approved' ? 'অনুমোদিত' : 'বাতিল'}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                                        প্রোফাইল {app.profile_percent_snapshot}%
                                                    </span>
                                                    {app.user?.kyc_status === 'verified' && (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-brand-700 border border-emerald-200">
                                                            KYC ভেরিফাইড
                                                        </span>
                                                    )}
                                                    {app.user && (
                                                        <span className="text-[11px] text-slate-500">Lv.{app.user.user_level} · {app.user.xp_points} XP</span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-500">{app.user?.email} · {app.category_focus || 'General'} · {app.created_at}</p>
                                            </div>
                                        </div>

                                        <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100 whitespace-pre-line">{app.pitch}</p>

                                        {(app.portfolio_url || app.sample_work_note) && (
                                            <div className="flex flex-wrap items-center gap-3 text-xs">
                                                {app.portfolio_url && (
                                                    <a href={app.portfolio_url} target="_blank" rel="noopener noreferrer" className="text-brand-700 font-bold hover:underline inline-flex items-center gap-1">
                                                        <span>পোর্টফোলিও দেখুন</span>
                                                        <ExternalLink className="w-3 h-3" />
                                                    </a>
                                                )}
                                                {app.sample_work_note && <span className="text-slate-500">নোট: {app.sample_work_note}</span>}
                                            </div>
                                        )}

                                        {app.status === 'pending' ? (
                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                <input
                                                    type="text"
                                                    value={reviewNotes[app.id] || ''}
                                                    onChange={(e) => setReviewNotes((p) => ({ ...p, [app.id]: e.target.value }))}
                                                    placeholder="অ্যাডমিন নোট / কারণ (ঐচ্ছিক)..."
                                                    className="flex-1 min-w-[200px] rounded-xl border-slate-200 text-xs"
                                                />
                                                <button
                                                    type="button"
                                                    disabled={reviewingAppId === app.id}
                                                    onClick={() => handleReviewApp(app.id, 'approved')}
                                                    className="inline-flex items-center gap-1 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50"
                                                >
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> অনুমোদন
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={reviewingAppId === app.id}
                                                    onClick={() => handleReviewApp(app.id, 'rejected')}
                                                    className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold hover:bg-rose-100 disabled:opacity-50"
                                                >
                                                    <XCircle className="w-3.5 h-3.5" /> বাতিল
                                                </button>
                                            </div>
                                        ) : (
                                            <p className="text-[11px] text-slate-400">
                                                রিভিউ করেছেন: {app.reviewer_name || 'Admin'} · {app.reviewed_at}
                                                {app.admin_note ? ` — "${app.admin_note}"` : ''}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 5: BADGES & XP MANAGER */}
                {activeTab === 'badges' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <form onSubmit={handleCreateBadge} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Award className="w-4 h-4 text-amber-500" /> নতুন কাস্টম ব্যাজ তৈরি করুন
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <input
                                        type="text"
                                        required
                                        placeholder="ইংরেজি নাম (যেমন: Contest Winner)"
                                        value={badgeForm.name}
                                        onChange={(e) => setBadgeForm((p) => ({ ...p, name: e.target.value }))}
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                    <input
                                        type="text"
                                        required
                                        placeholder="বাংলা নাম (যেমন: কনটেস্ট বিজয়ী)"
                                        value={badgeForm.name_bn}
                                        onChange={(e) => setBadgeForm((p) => ({ ...p, name_bn: e.target.value }))}
                                        className="rounded-xl border-slate-200 text-xs"
                                    />
                                    <select
                                        value={badgeForm.category}
                                        onChange={(e) => setBadgeForm((p) => ({ ...p, category: e.target.value }))}
                                        className="rounded-xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="Beginner">Beginner</option>
                                        <option value="Intermediate">Intermediate</option>
                                        <option value="Expert">Expert</option>
                                        <option value="Master">Master</option>
                                    </select>
                                    <input
                                        type="number"
                                        min={0}
                                        max={10000}
                                        value={badgeForm.points}
                                        onChange={(e) => setBadgeForm((p) => ({ ...p, points: Number(e.target.value) || 0 }))}
                                        placeholder="পয়েন্ট (XP)"
                                        className="rounded-xl border-slate-200 text-xs font-bold"
                                    />
                                </div>
                                <input
                                    type="text"
                                    placeholder="সংক্ষিপ্ত বিবরণ (বাংলা)"
                                    value={badgeForm.description_bn}
                                    onChange={(e) => setBadgeForm((p) => ({ ...p, description_bn: e.target.value }))}
                                    className="w-full rounded-xl border-slate-200 text-xs"
                                />
                                <button
                                    type="submit"
                                    disabled={savingBadge}
                                    className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50"
                                >
                                    {savingBadge ? 'তৈরি হচ্ছে...' : '+ ব্যাজ যোগ করুন'}
                                </button>
                            </form>

                            <form onSubmit={handleGiftUser} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3">
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Gift className="w-4 h-4 text-brand-600" /> ইউজারকে ম্যানুয়ালি XP / ব্যাজ দিন
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <select
                                        required
                                        value={giftForm.user_id}
                                        onChange={(e) => setGiftForm((p) => ({ ...p, user_id: e.target.value }))}
                                        className="rounded-xl border-slate-200 text-xs font-bold"
                                    >
                                        <option value="">ইউজার নির্বাচন করুন</option>
                                        {[...admins, ...creators].map((u) => (
                                            <option key={u.id} value={u.id}>
                                                {u.name} ({u.email})
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        min={-5000}
                                        max={10000}
                                        required
                                        value={giftForm.points}
                                        onChange={(e) => setGiftForm((p) => ({ ...p, points: Number(e.target.value) || 0 }))}
                                        placeholder="XP (+/-)"
                                        className="rounded-xl border-slate-200 text-xs font-bold"
                                    />
                                    <select
                                        value={giftForm.badge_id}
                                        onChange={(e) => setGiftForm((p) => ({ ...p, badge_id: e.target.value }))}
                                        className="rounded-xl border-slate-200 text-xs font-bold sm:col-span-2"
                                    >
                                        <option value="">শুধু XP (ব্যাজ ছাড়া)</option>
                                        {badges.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name_bn} (+{b.points} XP)
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <input
                                    type="text"
                                    required
                                    placeholder="কারণ লিখুন (যেমন: ঈদ ফ্রেম কনটেস্ট বিজয়ী)"
                                    value={giftForm.reason}
                                    onChange={(e) => setGiftForm((p) => ({ ...p, reason: e.target.value }))}
                                    className="w-full rounded-xl border-slate-200 text-xs"
                                />
                                <button
                                    type="submit"
                                    disabled={savingGift}
                                    className="px-5 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold disabled:opacity-50"
                                >
                                    {savingGift ? 'পাঠানো হচ্ছে...' : 'উপহার / XP পাঠান'}
                                </button>
                            </form>
                        </div>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5">
                            <h3 className="text-sm font-black text-slate-900 mb-3">সকল ব্যাজ ({badges.length})</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {badges.map((b) => (
                                    <div key={b.id} className="rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-xs font-black text-slate-900 truncate">{b.name_bn}</p>
                                            <p className="text-[10px] text-slate-500 truncate">{b.category} · +{b.points} XP · {b.key}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => router.post(`/admin/access-control/badges/${b.id}/toggle`, {}, { preserveScroll: true })}
                                            className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                                                b.is_active ? 'emerald-gradient text-white' : 'bg-slate-200 text-slate-600'
                                            }`}
                                        >
                                            {b.is_active ? 'চালু' : 'বন্ধ'}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB: SIGNED INVITE LINKS */}
                {activeTab === 'invites' && (
                    <div className="space-y-5">
                        {generatedInviteUrl && (
                            <div className="rounded-[22px] bg-emerald-50 border border-emerald-300 p-4 space-y-2">
                                <p className="text-xs font-black text-emerald-950">
                                    ✅ নতুন ইনভাইট লিংক তৈরি হয়েছে (নিরাপত্তার কারণে এটি একবারই দেখানো হচ্ছে — এখনই কপি করুন):
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="text"
                                        readOnly
                                        value={generatedInviteUrl}
                                        className="flex-1 min-w-[220px] rounded-xl border-emerald-200 bg-white font-mono text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleCopyInvite(generatedInviteUrl)}
                                        className="inline-flex items-center gap-1 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold"
                                    >
                                        {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                        <span>{copiedInvite ? 'কপি হয়েছে' : 'লিংক কপি'}</span>
                                    </button>
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleCreateInvite} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Link2 className="w-4 h-4 text-brand-600" /> নতুন সাইনড ইনভাইট লিংক তৈরি করুন
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    মেয়াদসহ এক-বারের ব্যবহারযোগ্য লিংক — ডেটাবেসে শুধুমাত্র SHA-256 হ্যাশ সংরক্ষিত থাকে।
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <select
                                    value={inviteForm.role}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, role: e.target.value, permissions: {} }))}
                                    className="rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    <option value="admin">Admin / মডারেটর</option>
                                    <option value="creator">Official Creator</option>
                                </select>
                                <input
                                    type="email"
                                    placeholder="নির্দিষ্ট ইমেইল (ঐচ্ছিক)"
                                    value={inviteForm.email}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                                    className="rounded-xl border-slate-200 text-xs"
                                />
                                <select
                                    value={inviteForm.expires_hours}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, expires_hours: Number(e.target.value) }))}
                                    className="rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    <option value={24}>২৪ ঘণ্টা মেয়াদ</option>
                                    <option value={72}>৩ দিন (৭২ ঘণ্টা)</option>
                                    <option value={168}>৭ দিন</option>
                                </select>
                                <input
                                    type="text"
                                    placeholder="নোট (যেমন: কনটেন্ট মডারেটর)"
                                    value={inviteForm.note}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, note: e.target.value }))}
                                    className="rounded-xl border-slate-200 text-xs"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {Object.entries(inviteForm.role === 'admin' ? adminPermissionsMeta : creatorPermissionsMeta).map(([k, label]) => {
                                    const on = Boolean(inviteForm.permissions[k]);
                                    return (
                                        <button
                                            key={k}
                                            type="button"
                                            onClick={() => setInviteForm((p) => ({ ...p, permissions: { ...p.permissions, [k]: !p.permissions[k] } }))}
                                            className={`px-3 py-2 rounded-xl border text-left text-[11px] font-bold flex items-center justify-between gap-2 ${
                                                on ? 'bg-emerald-50 border-emerald-300 text-brand-900' : 'bg-slate-50 border-slate-200 text-slate-500'
                                            }`}
                                        >
                                            <span className="truncate">{label}</span>
                                            <span>{on ? '✓' : '+'}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={savingInvite}
                                    className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-50"
                                >
                                    {savingInvite ? 'তৈরি হচ্ছে...' : 'ইনভাইট লিংক তৈরি করুন'}
                                </button>
                            </div>
                        </form>

                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                            <div className="p-4 sm:p-5 border-b border-emerald-50 bg-brand-50/30">
                                <h3 className="text-sm font-black text-slate-900">সকল ইনভাইট লিংক ({invites.length})</h3>
                            </div>
                            {invites.length === 0 ? (
                                <div className="py-10 text-center text-xs text-slate-400">এখনো কোনো ইনভাইট লিংক তৈরি করা হয়নি।</div>
                            ) : (
                                <div className="divide-y divide-emerald-50">
                                    {invites.map((inv) => (
                                        <div key={inv.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                                            <div className="space-y-0.5 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-black uppercase">{inv.role}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                        inv.status === 'active'
                                                            ? 'bg-emerald-100 text-brand-800'
                                                            : inv.status === 'accepted'
                                                                ? 'bg-blue-100 text-blue-800'
                                                                : 'bg-rose-100 text-rose-700'
                                                    }`}>
                                                        {inv.status}
                                                    </span>
                                                    {inv.email && <span className="font-bold text-slate-700">{inv.email}</span>}
                                                </div>
                                                <p className="text-[11px] text-slate-500">
                                                    মেয়াদ: {inv.expires_at}
                                                    {inv.note ? ` · ${inv.note}` : ''}
                                                    {inv.accepted_by_email ? ` · গ্রহণকারী: ${inv.accepted_by_email} (${inv.accepted_at})` : ''}
                                                </p>
                                            </div>
                                            {inv.status === 'active' && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/access-control/invites/${inv.id}/revoke`, {}, { preserveScroll: true })}
                                                    className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-extrabold hover:bg-rose-100"
                                                >
                                                    বাতিল করুন
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 6: ROLE CHANGE AUDIT LOG */}
                {activeTab === 'audit' && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                        <div className="p-4 sm:p-5 border-b border-emerald-50 bg-brand-50/30">
                            <h3 className="text-sm font-black text-slate-900">রোল ও পারমিশন পরিবর্তন অডিট লগ</h3>
                            <p className="text-xs text-slate-500">কে, কখন, কোন কারণে, কার রোল পরিবর্তন করেছেন তার অপরিবর্তনীয় রেকর্ড।</p>
                        </div>
                        {roleLogs.length === 0 ? (
                            <div className="py-12 text-center text-xs text-slate-400">এখনো কোনো রোল পরিবর্তনের লগ নেই।</div>
                        ) : (
                            <div className="divide-y divide-emerald-50 overflow-x-auto">
                                {roleLogs.map((log) => (
                                    <div key={log.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div className="space-y-0.5 min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="font-black text-slate-900">{log.target_name}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">{log.old_role}</span>
                                                <span className="text-slate-400">→</span>
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-brand-800 text-[10px] font-black">{log.new_role}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">{log.source}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-500">
                                                পরিবর্তনকারী: <span className="font-bold text-slate-700">{log.actor_name}</span>
                                                {log.reason ? ` · কারণ: ${log.reason}` : ''}
                                                {log.ip_address ? ` · IP: ${log.ip_address}` : ''}
                                            </p>
                                        </div>
                                        <span className="text-[11px] text-slate-400 shrink-0">{log.created_at}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
