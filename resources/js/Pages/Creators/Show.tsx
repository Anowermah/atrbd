import React, { useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import CreatorIdCard from '@/Components/CreatorIdCard';
import {
    Award,
    BadgeCheck,
    Briefcase,
    Check,
    Copy,
    ExternalLink,
    Globe,
    Heart,
    Image as ImageIcon,
    Layers,
    MapPin,
    Share2,
    ShieldCheck,
    UserPlus,
    Users,
    Zap,
} from 'lucide-react';

interface PublicProfile {
    id: number;
    name: string;
    username?: string | null;
    avatar_url?: string | null;
    bio?: string | null;
    district?: string | null;
    designation?: string | null;
    organization?: string | null;
    social_links: Record<string, string>;
    role: string;
    is_verified: boolean;
    is_creator: boolean;
    xp_points: number;
    user_level: number;
    level_title_bn: string;
    joined_label?: string | null;
    profile_url: string;
}

interface Props {
    profile: PublicProfile;
    stats: {
        campaigns_count: number;
        resources_count: number;
        supporters_sum: number;
        followers_count: number;
        badges_count: number;
    };
    isFollowing: boolean;
    badges: { id: number; key: string; name_bn: string; description_bn?: string; icon: string; points: number }[];
    campaigns: any[];
    resources: any[];
}

const SOCIAL_LABELS: Record<string, string> = {
    facebook: 'Facebook',
    whatsapp: 'WhatsApp',
    website: 'Website',
    youtube: 'YouTube',
    instagram: 'Instagram',
    linkedin: 'LinkedIn',
    behance: 'Behance',
};

export default function CreatorShow({
    profile,
    stats,
    isFollowing: initialFollowing,
    badges = [],
    campaigns = [],
    resources = [],
}: Props) {
    const { auth } = usePage().props as any;
    const isOwner = Number(auth?.user?.id) === Number(profile.id);
    const [following, setFollowing] = useState(initialFollowing);
    const [followersCount, setFollowersCount] = useState(stats.followers_count);
    const [followBusy, setFollowBusy] = useState(false);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [copied, setCopied] = useState(false);
    const [showIdCard, setShowIdCard] = useState(false);

    const handleFollow = async () => {
        if (followBusy || isOwner) return;
        setFollowBusy(true);
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const resp = await fetch(`/creators/${profile.id}/follow`, {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
            });
            if (resp.status === 401) {
                toast.warning('ফলো করতে অনুগ্রহ করে লগইন করুন।');
                return;
            }
            if (resp.status === 419) {
                toast.error('সেশন মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন।');
                return;
            }
            let data: { success?: boolean; following?: boolean; followers_count?: number; message?: string } = {};
            try {
                data = await resp.json();
            } catch {
                data = {};
            }
            if (!resp.ok || !data.success) {
                toast.error(data.message || 'ফলো আপডেট করা যায়নি। আবার চেষ্টা করুন।');
                return;
            }
            setFollowing(Boolean(data.following));
            setFollowersCount(Number(data.followers_count ?? followersCount));
        } catch {
            toast.error('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
        } finally {
            setFollowBusy(false);
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(profile.profile_url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // ignore clipboard failure
        }
    };

    return (
        <MainLayout>
            <Head title={profile.username ? `${profile.name} (@${profile.username}) — ATRBD` : `${profile.name} — ATRBD`} />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                {/* Profile Hero Card */}
                <div className="bg-white rounded-[28px] border border-emerald-100 shadow-card overflow-hidden">
                    <div className="h-24 sm:h-32 emerald-gradient relative">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_60%)]" />
                    </div>
                    <div className="px-5 sm:px-8 pb-6 -mt-12 sm:-mt-14 space-y-5 relative z-10">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                            <div className="flex items-end gap-4 min-w-0">
                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl emerald-gradient text-white font-black text-4xl flex items-center justify-center ring-4 ring-white shadow-lg overflow-hidden shrink-0">
                                    {profile.avatar_url && !avatarFailed ? (
                                        <img
                                            src={profile.avatar_url}
                                            alt={profile.name}
                                            onError={() => setAvatarFailed(true)}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        ((profile.name || '').trim().charAt(0) || '?').toUpperCase()
                                    )}
                                </div>
                                <div className="min-w-0 pb-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{profile.name}</h1>
                                        {profile.is_verified && (
                                            <BadgeCheck className="w-5 h-5 text-blue-600 shrink-0" aria-label="Verified" />
                                        )}
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-black">
                                            <Zap className="w-3 h-3 text-amber-500" /> Lv.{profile.user_level} · {profile.level_title_bn}
                                        </span>
                                    </div>
                                    <p className="text-xs font-bold text-slate-500 mt-0.5">
                                        {profile.username ? `@${profile.username}` : `সদস্য #${profile.id}`}
                                        {profile.joined_label ? ` · যুক্ত: ${profile.joined_label}` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {!isOwner && (
                                    <button
                                        type="button"
                                        disabled={followBusy}
                                        aria-pressed={following}
                                        onClick={handleFollow}
                                        className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all disabled:opacity-60 ${
                                            following
                                                ? 'bg-slate-900 text-white'
                                                : 'emerald-gradient text-white shadow-sm hover:opacity-95'
                                        }`}
                                    >
                                        {following ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                                        <span>{following ? 'ফলো করছেন' : 'ফলো করুন'}</span>
                                    </button>
                                )}
                                {profile.is_creator && (
                                    <button
                                        type="button"
                                        onClick={() => setShowIdCard((v) => !v)}
                                        className="px-4 py-2 rounded-full bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 text-xs font-extrabold inline-flex items-center gap-1.5"
                                    >
                                        <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                                        <span>{showIdCard ? 'আইডি কার্ড লুকান' : 'ক্রিয়েটর কার্ড'}</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={handleCopyLink}
                                    className="px-3.5 py-2 rounded-full bg-white text-slate-700 border border-slate-200 hover:border-brand-400 text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    <span>{copied ? 'কপি হয়েছে' : 'লিংক কপি'}</span>
                                </button>
                                {isOwner && (
                                    <Link
                                        href="/profile"
                                        className="px-3.5 py-2 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold"
                                    >
                                        এডিট করুন
                                    </Link>
                                )}
                            </div>
                        </div>

                        {/* Bio & Metadata */}
                        <div className="space-y-3">
                            {profile.bio && (
                                <p className="text-sm text-slate-700 leading-relaxed max-w-3xl whitespace-pre-line">{profile.bio}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
                                {(profile.designation || profile.organization) && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Briefcase className="w-3.5 h-3.5 text-brand-600" />
                                        {[profile.designation, profile.organization].filter(Boolean).join(' · ')}
                                    </span>
                                )}
                                {profile.district && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-brand-600" />
                                        {profile.district}
                                    </span>
                                )}
                            </div>

                            {Object.keys(profile.social_links || {}).length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                    {Object.entries(profile.social_links).map(([key, url]) => (
                                        <a
                                            key={key}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer nofollow"
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 hover:border-brand-400 hover:text-brand-700 text-[11px] font-bold text-slate-700 transition-all"
                                        >
                                            <Globe className="w-3 h-3" />
                                            <span>{SOCIAL_LABELS[key] || key}</span>
                                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Stats Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-emerald-50">
                            <div className="rounded-2xl bg-slate-50 p-3 text-center">
                                <p className="text-lg font-black text-slate-900">{stats.campaigns_count}</p>
                                <p className="text-[11px] text-slate-500 font-bold">ফ্রেম</p>
                            </div>
                            <div className="rounded-2xl bg-slate-50 p-3 text-center">
                                <p className="text-lg font-black text-slate-900">{stats.supporters_sum.toLocaleString('en-US')}</p>
                                <p className="text-[11px] text-slate-500 font-bold">ব্যবহার</p>
                            </div>
                            <div className="rounded-2xl bg-slate-50 p-3 text-center">
                                <p className="text-lg font-black text-slate-900 flex items-center justify-center gap-1">
                                    <Users className="w-4 h-4 text-brand-600" /> {followersCount}
                                </p>
                                <p className="text-[11px] text-slate-500 font-bold">ফলোয়ার</p>
                            </div>
                            <div className="rounded-2xl bg-amber-50 p-3 text-center">
                                <p className="text-lg font-black text-amber-800">{profile.xp_points.toLocaleString('en-US')}</p>
                                <p className="text-[11px] text-amber-700 font-bold">XP পয়েন্ট</p>
                            </div>
                            <div className="rounded-2xl bg-emerald-50 p-3 text-center col-span-2 sm:col-span-1">
                                <p className="text-lg font-black text-brand-800">{stats.badges_count}</p>
                                <p className="text-[11px] text-brand-700 font-bold">অর্জিত ব্যাজ</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Official QR Creator Card Drawer */}
                {showIdCard && profile.is_creator && (
                    <CreatorIdCard profile={profile} stats={{ ...stats, followers_count: followersCount }} />
                )}

                {/* Earned Badges */}
                {badges.length > 0 && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-3">
                        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Award className="w-5 h-5 text-amber-500" /> অর্জিত ব্যাজসমূহ ({badges.length})
                        </h2>
                        <div className="flex flex-wrap gap-2.5">
                            {badges.map((b) => (
                                <div
                                    key={b.id}
                                    title={b.description_bn || b.name_bn}
                                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs font-extrabold text-brand-900"
                                >
                                    <Award className="w-3.5 h-3.5 text-amber-500" />
                                    <span>{b.name_bn}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Published Campaigns */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <ImageIcon className="w-5 h-5 text-brand-600" /> প্রকাশিত ফটো ফ্রেম ({campaigns.length})
                        </h2>
                        <Link href="/creators" className="text-xs font-extrabold text-brand-700 hover:underline inline-flex items-center gap-1">
                            <Share2 className="w-3.5 h-3.5" /> সব ক্রিয়েটর
                        </Link>
                    </div>

                    {campaigns.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs font-bold text-slate-500">
                            এখনো কোনো পাবলিক ফ্রেম প্রকাশ করা হয়নি।
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                            {campaigns.map((c) => (
                                <Link
                                    key={c.id}
                                    href={`/${c.slug}`}
                                    className="group bg-white rounded-2xl border border-emerald-100 overflow-hidden shadow-2xs hover:shadow-card transition-all"
                                >
                                    <div className="aspect-square bg-slate-50 overflow-hidden relative">
                                        <img
                                            src={c.thumbnail_url || c.frame_url}
                                            alt={c.title_bn || c.title}
                                            loading="lazy"
                                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                                        />
                                        {c.is_premium && (
                                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                                                PRO ৳{c.price}
                                            </span>
                                        )}
                                    </div>
                                    <div className="p-3 space-y-1">
                                        <h3 className="text-xs font-extrabold text-slate-900 line-clamp-1">{c.title_bn || c.title}</h3>
                                        <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                                            <Heart className="w-3 h-3 text-rose-500" /> {c.supporters_count || 0} ব্যবহার
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                {/* Published Design Resources */}
                {resources.length > 0 && (
                    <div className="space-y-4">
                        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                            <Layers className="w-5 h-5 text-brand-600" /> ডিজাইন রিসোর্স ({resources.length})
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {resources.map((r) => (
                                <Link
                                    key={r.id}
                                    href={`/design-resources/${r.slug}`}
                                    className="bg-white rounded-2xl border border-emerald-100 p-4 flex items-center gap-3 hover:shadow-card transition-all"
                                >
                                    <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                                        {r.preview_url && <img src={r.preview_url} alt={r.title_bn || r.title} className="w-full h-full object-cover" />}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-xs font-extrabold text-slate-900 truncate">{r.title_bn || r.title}</h3>
                                        <p className="text-[11px] text-slate-500 uppercase mt-0.5">
                                            {r.file_format} · {r.is_premium ? `PRO ৳${r.price}` : 'ফ্রি'}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
