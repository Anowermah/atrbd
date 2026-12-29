import React, { useEffect, useMemo, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { profileHref } from '@/lib/profileUrl';
import { Award, ShieldCheck, Users, UserPlus, Check, Search, Zap, Trophy, X, Sparkles } from 'lucide-react';

interface CreatorItem {
    id: number;
    rank: number;
    name: string;
    username?: string | null;
    avatar_url?: string | null;
    bio?: string | null;
    role?: string;
    is_verified: boolean;
    campaigns_count: number;
    supporters_sum: number;
    followers_count: number;
    is_following: boolean;
}

interface XpLeaderItem {
    id: number;
    rank: number;
    name: string;
    username?: string | null;
    avatar_url?: string | null;
    role: string;
    is_verified: boolean;
    xp_points: number;
    lifetime_xp: number;
    user_level: number;
    level_title_bn: string;
    badges_count: number;
    is_following?: boolean;
}

type TabKey = 'creators' | 'xp';
type SortKey = 'supporters' | 'followers' | 'designs';

function AvatarCircle({
    name,
    avatarUrl,
    sizeClass,
    roundedClass,
    toneClass,
}: {
    name?: string | null;
    avatarUrl?: string | null;
    sizeClass: string;
    roundedClass: string;
    toneClass: string;
}) {
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [avatarUrl]);

    const initial = ((name || '').trim().charAt(0) || '?').toUpperCase();

    return (
        <div className={`${sizeClass} ${roundedClass} ${toneClass} font-black flex items-center justify-center shrink-0 overflow-hidden`}>
            {avatarUrl && !imgFailed ? (
                <img
                    src={avatarUrl}
                    alt={name || 'User'}
                    loading="lazy"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                />
            ) : (
                initial
            )}
        </div>
    );
}

function rankBadgeClass(rank: number): string {
    if (rank === 1) return 'bg-amber-400 text-slate-950';
    if (rank === 2) return 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100';
    if (rank === 3) return 'bg-orange-200 text-orange-900 dark:bg-orange-900/50 dark:text-orange-200';
    return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
}

export default function CreatorsIndex({
    creators: initialCreators,
    xpLeaderboard: initialXpLeaderboard = [],
    myXpRank = null,
    xpEnabled = true,
    search = '',
    activeTab: initialTab = 'creators',
    sort: initialSort = 'supporters',
}: {
    creators: CreatorItem[];
    xpLeaderboard?: XpLeaderItem[];
    myXpRank?: XpLeaderItem | null;
    xpEnabled?: boolean;
    search?: string;
    activeTab?: TabKey;
    sort?: SortKey;
}) {
    const { auth } = usePage().props as { auth?: { user?: { id?: number } | null } };
    const authUserId = auth?.user?.id ? Number(auth.user.id) : null;

    const [creators, setCreators] = useState<CreatorItem[]>(initialCreators);
    const [xpList, setXpList] = useState<XpLeaderItem[]>(initialXpLeaderboard);
    const [searchQuery, setSearchQuery] = useState(search);
    const [activeTab, setActiveTab] = useState<TabKey>(initialTab === 'xp' ? 'xp' : 'creators');
    const [sortBy, setSortBy] = useState<SortKey>(initialSort);
    const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});

    useEffect(() => {
        setCreators(initialCreators);
    }, [initialCreators]);

    useEffect(() => {
        setXpList(initialXpLeaderboard);
    }, [initialXpLeaderboard]);

    useEffect(() => {
        setSearchQuery(search);
    }, [search]);

    useEffect(() => {
        setActiveTab(initialTab === 'xp' ? 'xp' : 'creators');
    }, [initialTab]);

    useEffect(() => {
        setSortBy(initialSort);
    }, [initialSort]);

    const buildParams = (overrides?: { search?: string; tab?: TabKey; sort?: SortKey }) => {
        const nextSearch = (overrides?.search ?? searchQuery).trim();
        const nextTab = overrides?.tab ?? activeTab;
        const nextSort = overrides?.sort ?? sortBy;
        const params: Record<string, string> = {};
        if (nextSearch) params.search = nextSearch;
        if (nextTab === 'xp') params.tab = 'xp';
        if (nextSort !== 'supporters') params.sort = nextSort;
        return params;
    };

    const navigateWithParams = (overrides?: { search?: string; tab?: TabKey; sort?: SortKey }) => {
        router.get('/creators', buildParams(overrides), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleTabChange = (nextTab: TabKey) => {
        setActiveTab(nextTab);
        const params = new URLSearchParams(buildParams({ tab: nextTab }));
        const qs = params.toString();
        window.history.replaceState({}, '', qs ? `/creators?${qs}` : '/creators');
    };

    const handleSortChange = (nextSort: SortKey) => {
        setSortBy(nextSort);
        navigateWithParams({ sort: nextSort });
    };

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

    const visibleXp = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return xpList;
        return xpList.filter(
            (m) =>
                (m.name || '').toLowerCase().includes(q) ||
                (m.username || '').toLowerCase().includes(q) ||
                (m.level_title_bn || '').toLowerCase().includes(q)
        );
    }, [xpList, searchQuery]);

    const handleFollow = async (targetId: number) => {
        if (busyIds[targetId]) return;
        if (authUserId !== null && authUserId === Number(targetId)) {
            toast.warning('আপনি নিজেকে ফলো করতে পারবেন না।');
            return;
        }

        setBusyIds((prev) => ({ ...prev, [targetId]: true }));
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const resp = await fetch(`/creators/${targetId}/follow`, {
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

            const following = Boolean(data.following);
            const nextCount = typeof data.followers_count === 'number' ? data.followers_count : undefined;

            setCreators((prev) =>
                prev.map((c) =>
                    c.id === targetId
                        ? {
                              ...c,
                              is_following: following,
                              followers_count: nextCount !== undefined ? nextCount : c.followers_count,
                          }
                        : c
                )
            );
            setXpList((prev) =>
                prev.map((m) => (m.id === targetId ? { ...m, is_following: following } : m))
            );
        } catch {
            toast.error('নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
        } finally {
            setBusyIds((prev) => {
                const next = { ...prev };
                delete next[targetId];
                return next;
            });
        }
    };

    const pageTitle = activeTab === 'xp' ? 'XP লিডারবোর্ড — টপ মেম্বার' : 'ক্রিয়েটর লিডারবোর্ড';

    return (
        <MainLayout>
            <Head title={pageTitle} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                            {activeTab === 'xp' ? (
                                <>
                                    <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
                                    <span>টপ মেম্বার (XP লিডারবোর্ড)</span>
                                </>
                            ) : (
                                <>
                                    <Award className="w-6 h-6 text-amber-500 shrink-0" />
                                    <span>টপ ফ্রেম ক্রিয়েটর লিডারবোর্ড</span>
                                </>
                            )}
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {activeTab === 'xp'
                                ? 'মোট অর্জিত (লাইফটাইম) XP অনুযায়ী সক্রিয় সদস্যদের র‍্যাঙ্কিং। রিওয়ার্ড রিডিম করলেও র‍্যাঙ্ক কমে না।'
                                : 'জনপ্রিয় ডিজাইনারদের ফলো করুন এবং তাদের প্রকাশিত ফ্রেম পোর্টফোলিও দেখুন।'}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                navigateWithParams({ search: searchQuery });
                            }}
                            className="relative flex-1 sm:flex-none"
                        >
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={
                                    activeTab === 'xp'
                                        ? 'মেম্বার খুঁজুন (নাম / @ইউজারনেম)...'
                                        : 'ক্রিয়েটর খুঁজুন (নাম / @ইউজারনেম)...'
                                }
                                className="pl-8 pr-8 py-2 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold w-full sm:w-60 focus:border-brand-500 focus:ring-brand-500"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    aria-label="সার্চ মুছুন"
                                    onClick={() => {
                                        setSearchQuery('');
                                        navigateWithParams({ search: '' });
                                    }}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </form>
                        <Link
                            href="/creator/studio"
                            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold whitespace-nowrap transition-colors"
                        >
                            + ক্রিয়েটর হন / স্টুডিও
                        </Link>
                    </div>
                </div>

                {/* Tab Switcher & Sort Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                        role="tablist"
                        aria-label="লিডারবোর্ড ট্যাব"
                        className="inline-flex rounded-full bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-1.5 shadow-2xs gap-1"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'creators'}
                            onClick={() => handleTabChange('creators')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'creators'
                                    ? 'emerald-gradient text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-brand-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Award className="w-3.5 h-3.5" />
                            <span>টপ ক্রিয়েটর</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'xp'}
                            onClick={() => handleTabChange('xp')}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                                activeTab === 'xp'
                                    ? 'emerald-gradient text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-brand-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Trophy className="w-3.5 h-3.5" />
                            <span>টপ মেম্বার (XP লিডারবোর্ড)</span>
                        </button>
                    </div>

                    {activeTab === 'creators' && (
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">ক্রম:</span>
                            <select
                                value={sortBy}
                                onChange={(e) => handleSortChange(e.target.value as SortKey)}
                                aria-label="ক্রিয়েটর ক্রমবিন্যাস"
                                className="rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-bold py-1.5 pl-3 pr-8 focus:border-brand-500 focus:ring-brand-500"
                            >
                                <option value="supporters">ব্যবহার অনুযায়ী</option>
                                <option value="followers">ফলোয়ার অনুযায়ী</option>
                                <option value="designs">ডিজাইন অনুযায়ী</option>
                            </select>
                        </div>
                    )}
                </div>

                {activeTab === 'xp' ? (
                    !xpEnabled ? (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                            XP লিডারবোর্ড ফিচারটি বর্তমানে বন্ধ রয়েছে।
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {myXpRank && (
                                <div className="bg-gradient-to-r from-emerald-50 to-amber-50 dark:from-emerald-950/40 dark:to-amber-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 p-4 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${rankBadgeClass(myXpRank.rank)}`}>
                                            #{myXpRank.rank}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                                                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                                <span>আপনার বর্তমান অবস্থান: #{myXpRank.rank}</span>
                                            </p>
                                            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                                Lv.{myXpRank.user_level} {myXpRank.level_title_bn} · {myXpRank.badges_count} ব্যাজ
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-black">
                                            <Zap className="w-3.5 h-3.5 text-amber-500" />
                                            {myXpRank.lifetime_xp.toLocaleString('en-US')} XP
                                        </span>
                                        {myXpRank.xp_points !== myXpRank.lifetime_xp && (
                                            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                                                ব্যালেন্স: {myXpRank.xp_points.toLocaleString('en-US')} XP
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            {visibleXp.length === 0 ? (
                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                                    {searchQuery.trim()
                                        ? 'সার্চ অনুযায়ী কোনো মেম্বার পাওয়া যায়নি।'
                                        : 'এখনো কোনো মেম্বার XP অর্জন করেননি। প্রোফাইল ১০০% করে প্রথম হন!'}
                                </div>
                            ) : (
                                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                                    {visibleXp.map((m) => {
                                        const isSelf = authUserId !== null && authUserId === Number(m.id);
                                        const isBusy = Boolean(busyIds[m.id]);
                                        const memberHref = profileHref(m);
                                        const infoContent = (
                                            <>
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-brand-700 dark:group-hover:text-emerald-400 truncate">
                                                        {m.name}
                                                    </span>
                                                    {m.is_verified && <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />}
                                                    {(m.role === 'admin' || m.role === 'super_admin') && (
                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold shrink-0">
                                                            অ্যাডমিন
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                    {m.username ? `@${m.username} · ` : ''}
                                                    Lv.{m.user_level} {m.level_title_bn} · {m.badges_count} ব্যাজ
                                                </p>
                                            </>
                                        );

                                        return (
                                            <div key={m.id} className="p-3.5 sm:px-6 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${rankBadgeClass(m.rank)}`}>
                                                        #{m.rank}
                                                    </span>
                                                    {memberHref ? (
                                                        <Link href={memberHref} className="flex items-center gap-3 min-w-0 flex-1 group">
                                                            <AvatarCircle
                                                                name={m.name}
                                                                avatarUrl={m.avatar_url}
                                                                sizeClass="w-10 h-10"
                                                                roundedClass="rounded-full"
                                                                toneClass="emerald-gradient text-white"
                                                            />
                                                            <div className="min-w-0 flex-1">{infoContent}</div>
                                                        </Link>
                                                    ) : (
                                                        <>
                                                            <AvatarCircle
                                                                name={m.name}
                                                                avatarUrl={m.avatar_url}
                                                                sizeClass="w-10 h-10"
                                                                roundedClass="rounded-full"
                                                                toneClass="emerald-gradient text-white"
                                                            />
                                                            <div className="min-w-0 flex-1">{infoContent}</div>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0 ml-auto">
                                                    {!isSelf && (
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            aria-pressed={Boolean(m.is_following)}
                                                            onClick={() => handleFollow(m.id)}
                                                            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition-colors disabled:opacity-60 ${
                                                                m.is_following
                                                                    ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                                                                    : 'bg-brand-50 dark:bg-slate-800 text-brand-700 dark:text-emerald-300 border-brand-200 dark:border-slate-700 hover:bg-brand-100 dark:hover:bg-slate-700'
                                                            }`}
                                                        >
                                                            {m.is_following ? <Check className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
                                                            <span className="hidden sm:inline">{m.is_following ? 'ফলো করছেন' : 'ফলো করুন'}</span>
                                                        </button>
                                                    )}
                                                    <div className="text-right">
                                                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-black">
                                                            <Zap className="w-3.5 h-3.5 text-amber-500" />
                                                            {m.lifetime_xp.toLocaleString('en-US')} XP
                                                        </span>
                                                        {m.xp_points !== m.lifetime_xp && (
                                                            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                                                                ব্যালেন্স: {m.xp_points.toLocaleString('en-US')}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )
                ) : visibleCreators.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                        কোনো ক্রিয়েটর পাওয়া যায়নি।
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {visibleCreators.map((c) => {
                            const isSelf = authUserId !== null && authUserId === Number(c.id);
                            const isBusy = Boolean(busyIds[c.id]);
                            const creatorHref = profileHref(c);
                            const creatorHeading = (
                                <>
                                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-brand-700 dark:group-hover:text-emerald-400 flex items-center gap-1 min-w-0">
                                        <span className="truncate">{c.name}</span>
                                        {c.is_verified && <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />}
                                    </h3>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                                        {c.username && <span className="truncate">@{c.username}</span>}
                                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${rankBadgeClass(c.rank)}`}>
                                            #{c.rank}
                                        </span>
                                        {(c.role === 'admin' || c.role === 'super_admin') && (
                                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                                                অ্যাডমিন
                                            </span>
                                        )}
                                    </p>
                                </>
                            );

                            return (
                                <div
                                    key={c.id}
                                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xs"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        {creatorHref ? (
                                            <Link href={creatorHref} className="flex items-center gap-3 min-w-0 flex-1 group">
                                                <AvatarCircle
                                                    name={c.name}
                                                    avatarUrl={c.avatar_url}
                                                    sizeClass="w-12 h-12"
                                                    roundedClass="rounded-2xl"
                                                    toneClass="bg-brand-50 dark:bg-slate-800 text-brand-700 dark:text-emerald-300 text-lg"
                                                />
                                                <div className="min-w-0 flex-1">{creatorHeading}</div>
                                            </Link>
                                        ) : (
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                <AvatarCircle
                                                    name={c.name}
                                                    avatarUrl={c.avatar_url}
                                                    sizeClass="w-12 h-12"
                                                    roundedClass="rounded-2xl"
                                                    toneClass="bg-brand-50 dark:bg-slate-800 text-brand-700 dark:text-emerald-300 text-lg"
                                                />
                                                <div className="min-w-0 flex-1">{creatorHeading}</div>
                                            </div>
                                        )}
                                        {!isSelf && (
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                aria-pressed={Boolean(c.is_following)}
                                                onClick={() => handleFollow(c.id)}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border shrink-0 transition-colors disabled:opacity-60 ${
                                                    c.is_following
                                                        ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                                                        : 'bg-brand-50 dark:bg-slate-800 text-brand-700 dark:text-emerald-300 border-brand-200 dark:border-slate-700 hover:bg-brand-100 dark:hover:bg-slate-700'
                                                }`}
                                            >
                                                {c.is_following ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                                                <span>{c.is_following ? 'ফলো করছেন' : 'ফলো করুন'}</span>
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 min-h-[2rem]">
                                        {c.bio || 'ATRBD-তে সৃজনশীল ফ্রেম ডিজাইনার।'}
                                    </p>
                                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">
                                                {c.campaigns_count.toLocaleString('en-US')}
                                            </p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">ডিজাইন</p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">
                                                {c.supporters_sum.toLocaleString('en-US')}
                                            </p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">ব্যবহার</p>
                                        </div>
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white flex items-center justify-center gap-1">
                                                <Users className="w-3.5 h-3.5 text-brand-600 dark:text-emerald-400" />
                                                {c.followers_count.toLocaleString('en-US')}
                                            </p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">ফলোয়ার</p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
