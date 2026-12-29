import React, { useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { Award, ShieldCheck, Users, UserPlus, Check, Search, Zap, Trophy } from 'lucide-react';

interface CreatorItem {
    id: number;
    name: string;
    username: string;
    avatar_url?: string;
    bio?: string;
    is_verified: boolean;
    campaigns_count: number;
    supporters_sum: number;
    followers_count: number;
    is_following: boolean;
}

interface XpLeaderItem {
    id: number;
    name: string;
    username: string;
    avatar_url?: string | null;
    role: string;
    is_verified: boolean;
    xp_points: number;
    user_level: number;
    level_title_bn: string;
    badges_count: number;
}

export default function CreatorsIndex({
    creators: initialCreators,
    xpLeaderboard = [],
    search = '',
}: {
    creators: CreatorItem[];
    xpLeaderboard?: XpLeaderItem[];
    search?: string;
}) {
    const [creators, setCreators] = useState<CreatorItem[]>(initialCreators);
    const [searchQuery, setSearchQuery] = useState(search);
    const [activeTab, setActiveTab] = useState<'creators' | 'xp'>('creators');

    const visibleCreators = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return creators;
        return creators.filter(
            (c) =>
                (c.name || '').toLowerCase().includes(q) ||
                (c.username || '').toLowerCase().includes(q) ||
                (c.bio || '').toLowerCase().includes(q)
        );
    }, [creators, searchQuery]);

    const handleFollow = async (creatorId: number) => {
        const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
        const resp = await fetch(`/creators/${creatorId}/follow`, {
            method: 'POST',
            headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
        });
        if (resp.status === 401) {
            toast.warning('ফলো করতে লগইন করুন।');
            return;
        }
        const data = await resp.json();
        if (data.success) {
            setCreators((prev) =>
                prev.map((c) =>
                    c.id === creatorId
                        ? { ...c, is_following: data.following, followers_count: data.followers_count }
                        : c
                )
            );
        }
    };

    return (
        <MainLayout>
            <Head title="ক্রিয়েটর লিডারবোর্ড" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                            <Award className="w-6 h-6 text-amber-500" />
                            <span>টপ ফ্রেম ক্রিয়েটর লিডারবোর্ড</span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-1">জনপ্রিয় ডিজাইনারদের ফলো করুন এবং তাদের তৈরি ফ্রেম পোর্টফোলিও দেখুন।</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                router.get('/creators', searchQuery.trim() ? { search: searchQuery.trim() } : {}, { preserveState: true, preserveScroll: true });
                            }}
                            className="relative"
                        >
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="ক্রিয়েটর খুঁজুন (নাম / @ইউজারনেম)..."
                                className="pl-8 pr-3 py-2 rounded-xl border-slate-200 text-xs font-semibold w-56 focus:border-brand-500 focus:ring-brand-500"
                            />
                        </form>
                        <Link href="/creator/studio" className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-xs font-bold">
                            + ক্রিয়েটর হন / স্টুডিও
                        </Link>
                    </div>
                </div>

                {/* Tab Switcher: Creators vs XP Leaderboard */}
                <div className="inline-flex rounded-full bg-white border border-emerald-100 p-1.5 shadow-2xs gap-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('creators')}
                        className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                            activeTab === 'creators' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 hover:bg-brand-50'
                        }`}
                    >
                        <Award className="w-3.5 h-3.5" />
                        <span>টপ ক্রিয়েটর</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('xp')}
                        className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                            activeTab === 'xp' ? 'emerald-gradient text-white shadow-xs' : 'text-slate-600 hover:bg-brand-50'
                        }`}
                    >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>টপ মেম্বার (XP লিডারবোর্ড)</span>
                    </button>
                </div>

                {activeTab === 'xp' ? (
                    xpLeaderboard.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-bold text-slate-500">
                            এখনো কোনো মেম্বার XP অর্জন করেননি। প্রোফাইল ১০০% করে প্রথম হন!
                        </div>
                    ) : (
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden divide-y divide-slate-100">
                            {xpLeaderboard.map((m, idx) => (
                                <div key={m.id} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span
                                            className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                                                idx === 0
                                                    ? 'bg-amber-400 text-slate-950'
                                                    : idx === 1
                                                        ? 'bg-slate-200 text-slate-800'
                                                        : idx === 2
                                                            ? 'bg-orange-200 text-orange-900'
                                                            : 'bg-slate-100 text-slate-500'
                                            }`}
                                        >
                                            #{idx + 1}
                                        </span>
                                        <div className="w-10 h-10 rounded-full emerald-gradient text-white font-black flex items-center justify-center shrink-0 overflow-hidden">
                                            {m.avatar_url ? (
                                                <img src={m.avatar_url} alt={m.name} className="w-full h-full object-cover" />
                                            ) : (
                                                m.name.charAt(0).toUpperCase()
                                            )}
                                        </div>
                                        <Link href={`/@${m.username}`} className="min-w-0 group">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-sm font-extrabold text-slate-900 group-hover:text-brand-700 truncate">{m.name}</span>
                                                {m.is_verified && <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />}
                                            </div>
                                            <p className="text-[11px] text-slate-500 truncate">
                                                @{m.username} · Lv.{m.user_level} {m.level_title_bn} · {m.badges_count} ব্যাজ
                                            </p>
                                        </Link>
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-black shrink-0">
                                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                                        {m.xp_points.toLocaleString('en-US')} XP
                                    </span>
                                </div>
                            ))}
                        </div>
                    )
                ) : visibleCreators.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-bold text-slate-500">
                        কোনো ক্রিয়েটর পাওয়া যায়নি।
                    </div>
                ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {visibleCreators.map((c, idx) => (
                        <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 font-black flex items-center justify-center text-lg">
                                        {c.name.charAt(0)}
                                    </div>
                                    <Link href={c.username ? `/@${c.username}` : '/creators'} className="block group">
                                        <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-brand-700 flex items-center gap-1">
                                            <span>{c.name}</span>
                                            {c.is_verified && <ShieldCheck className="w-4 h-4 text-blue-600" />}
                                        </h3>
                                        <p className="text-[11px] text-slate-500">@{c.username} · #{idx + 1}</p>
                                    </Link>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleFollow(c.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border ${
                                        c.is_following ? 'bg-slate-900 text-white border-slate-900' : 'bg-brand-50 text-brand-700 border-brand-200'
                                    }`}
                                >
                                    {c.is_following ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                                    <span>{c.is_following ? 'Following' : 'Follow'}</span>
                                </button>
                            </div>
                            <p className="text-xs text-slate-600 line-clamp-2">{c.bio || 'Creative frame designer on ATRBD.'}</p>
                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                                <div>
                                    <p className="text-sm font-black text-slate-900">{c.campaigns_count}</p>
                                    <p className="text-[10px] text-slate-500">ডিজাইন</p>
                                </div>
                                <div>
                                    <p className="text-sm font-black text-slate-900">{c.supporters_sum}</p>
                                    <p className="text-[10px] text-slate-500">ব্যবহার</p>
                                </div>
                                <div>
                                    <p className="text-sm font-black text-slate-900 flex items-center justify-center gap-1">
                                        <Users className="w-3.5 h-3.5 text-brand-600" /> {c.followers_count}
                                    </p>
                                    <p className="text-[10px] text-slate-500">ফলোয়ার</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                )}
            </div>
        </MainLayout>
    );
}
