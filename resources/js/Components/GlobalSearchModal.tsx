import React, { useEffect, useRef, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Search,
    X,
    Loader2,
    Image as ImageIcon,
    FolderOpen,
    Newspaper,
    Package,
    UserCheck,
    Wrench,
    PlayCircle,
    BarChart3,
    ArrowRight,
    Crown,
    Sparkles,
} from 'lucide-react';

interface GlobalSearchGroups {
    campaigns: Array<{
        id: number;
        title: string;
        subtitle: string;
        slug: string;
        thumbnail_url?: string;
        is_premium?: boolean;
        price?: number;
        url: string;
    }>;
    categories: Array<{ id: number; title: string; slug: string; url: string }>;
    templates: Array<{ id: number; title: string; subtitle: string; is_premium?: boolean; url: string }>;
    resources: Array<{
        id: number;
        title: string;
        subtitle: string;
        preview_url?: string;
        is_premium?: boolean;
        price?: number;
        url: string;
    }>;
    creators: Array<{
        id: number;
        title: string;
        subtitle: string;
        avatar_url?: string;
        is_verified?: boolean;
        url: string;
    }>;
    tools: Array<{ id: string; title: string; subtitle: string; url: string }>;
    tutorials: Array<{ id: number; title: string; subtitle: string; url: string }>;
    polls: Array<{ id: number; title: string; subtitle: string; url: string }>;
}

const EMPTY_GROUPS: GlobalSearchGroups = {
    campaigns: [],
    categories: [],
    templates: [],
    resources: [],
    creators: [],
    tools: [],
    tutorials: [],
    polls: [],
};

const QUICK_TAGS = [
    'ঈদ',
    'জন্মদিন',
    'নিউজ কার্ড',
    'নামাজ',
    'PSD',
    'রিল ভিডিও',
    'বিজয় দিবস',
    'যাকাত',
];

export default function GlobalSearchModal({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
    const { language } = useLanguage();
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [groups, setGroups] = useState<GlobalSearchGroups>(EMPTY_GROUPS);
    const [total, setTotal] = useState(0);

    useEffect(() => {
        if (!open) return;
        const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open, onClose]);

    useEffect(() => {
        if (!open) return;
        const trimmed = query.trim();
        if (!trimmed) {
            setGroups(EMPTY_GROUPS);
            setTotal(0);
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        setLoading(true);

        const timer = window.setTimeout(async () => {
            try {
                const resp = await fetch(`/api/search/global?q=${encodeURIComponent(trimmed)}`, {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                if (!resp.ok) return;
                const data = await resp.json();
                if (data?.success && data.groups) {
                    setGroups({ ...EMPTY_GROUPS, ...data.groups });
                    setTotal(Number(data.total || 0));
                }
            } catch {
                // Ignore abort / network hiccups
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 200);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [query, open]);

    if (!open) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = query.trim();
        onClose();
        router.visit(trimmed ? `/explore?search=${encodeURIComponent(trimmed)}` : '/explore');
    };

    return (
        <div
            className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-10 sm:pt-16 overflow-y-auto"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Search Input Header */}
                <form onSubmit={handleSubmit} className="p-3 sm:p-4 border-b border-emerald-100 flex items-center gap-2.5 bg-emerald-50/40">
                    <Search className="w-5 h-5 text-brand-600 shrink-0 ml-1" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={
                            language === 'bn'
                                ? 'ফ্রেম, নিউজ কার্ড, PSD রিসোর্স, ক্রিয়েটর বা টুল খুঁজুন (বাংলা / English)...'
                                : 'Search frames, news cards, resources, creators, or tools...'
                        }
                        className="flex-1 bg-transparent border-0 focus:ring-0 text-sm sm:text-base font-semibold text-slate-900 placeholder-slate-400 p-1"
                    />
                    {loading && <Loader2 className="w-4 h-4 animate-spin text-brand-600 shrink-0" />}
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="p-1.5 rounded-full hover:bg-slate-200/70 text-slate-500 text-xs font-bold"
                            title="Clear"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-500 hover:text-slate-800 shrink-0"
                    >
                        ESC
                    </button>
                </form>

                {/* Modal Body */}
                <div className="max-h-[68vh] overflow-y-auto p-4 space-y-5">
                    {!query.trim() ? (
                        <div className="space-y-4">
                            <div>
                                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                    <span>জনপ্রিয় সার্চ কীওয়ার্ড</span>
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {QUICK_TAGS.map((tag) => (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => setQuery(tag)}
                                            className="px-3.5 py-1.5 rounded-full bg-emerald-50 hover:bg-brand-600 text-brand-800 hover:text-white border border-emerald-200 text-xs font-bold transition-colors"
                                        >
                                            {tag}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <p className="text-xs text-slate-500">
                                বাংলা বা ইংরেজিতে (যেমন <span className="font-bold text-slate-700">eid</span>,{' '}
                                <span className="font-bold text-slate-700">ঈদ ২০২৬</span>,{' '}
                                <span className="font-bold text-slate-700">নামাজ</span>,{' '}
                                <span className="font-bold text-slate-700">PSD</span>) টাইপ করলে পুরো সাইট থেকে তাৎক্ষণিক ফলাফল আসবে।
                            </p>
                        </div>
                    ) : !loading && total === 0 ? (
                        <div className="py-10 text-center space-y-2">
                            <p className="text-sm font-extrabold text-slate-800">“{query}” দিয়ে সরাসরি কিছু পাওয়া যায়নি</p>
                            <p className="text-xs text-slate-500">অন্য বানান বা ছোট কীওয়ার্ড লিখে দেখুন অথবা সব ফ্রেম ব্রাউজ করুন।</p>
                        </div>
                    ) : (
                        <>
                            {groups.campaigns.length > 0 && (
                                <section className="space-y-2">
                                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                        <ImageIcon className="w-3.5 h-3.5 text-brand-600" />
                                        <span>ফটো ফ্রেম ({groups.campaigns.length})</span>
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {groups.campaigns.map((item) => (
                                            <Link
                                                key={item.id}
                                                href={item.url}
                                                onClick={onClose}
                                                className="flex items-center gap-3 p-2.5 rounded-2xl border border-slate-100 hover:border-brand-300 hover:bg-emerald-50/40 transition-all"
                                            >
                                                <img
                                                    src={item.thumbnail_url || '/storage/frames/bangladesh-independence.png'}
                                                    alt={item.title}
                                                    className="w-11 h-11 rounded-xl object-contain bg-slate-100 border border-slate-200 shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-extrabold text-slate-900 truncate">{item.title}</p>
                                                    <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                                                </div>
                                                {item.is_premium && (
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black inline-flex items-center gap-0.5 shrink-0">
                                                        <Crown className="w-2.5 h-2.5" /> PRO
                                                    </span>
                                                )}
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {groups.tools.length > 0 && (
                                <section className="space-y-2">
                                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                        <Wrench className="w-3.5 h-3.5 text-teal-600" />
                                        <span>টুলস ও স্টুডিও ({groups.tools.length})</span>
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {groups.tools.map((item) => (
                                            <Link
                                                key={item.id}
                                                href={item.url}
                                                onClick={onClose}
                                                className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-slate-100 hover:border-teal-300 hover:bg-teal-50/40 transition-all"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-extrabold text-slate-900 truncate">{item.title}</p>
                                                    <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                                                </div>
                                                <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {groups.templates.length > 0 && (
                                <section className="space-y-2">
                                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                        <Newspaper className="w-3.5 h-3.5 text-indigo-600" />
                                        <span>নিউজ কার্ড টেমপ্লেট ({groups.templates.length})</span>
                                    </h3>
                                    <div className="space-y-1.5">
                                        {groups.templates.map((tpl) => (
                                            <Link
                                                key={tpl.id}
                                                href={tpl.url}
                                                onClick={onClose}
                                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-100 hover:border-indigo-300 hover:bg-indigo-50/40 transition-all"
                                            >
                                                <span className="text-xs font-bold text-slate-900 truncate">{tpl.title}</span>
                                                <span className="text-[10px] font-extrabold text-indigo-700 shrink-0">
                                                    {tpl.subtitle} {tpl.is_premium ? '· PRO' : ''}
                                                </span>
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {groups.resources.length > 0 && (
                                <section className="space-y-2">
                                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                        <Package className="w-3.5 h-3.5 text-amber-600" />
                                        <span>ডিজাইন রিসোর্স ({groups.resources.length})</span>
                                    </h3>
                                    <div className="space-y-1.5">
                                        {groups.resources.map((res) => (
                                            <Link
                                                key={res.id}
                                                href={res.url}
                                                onClick={onClose}
                                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-100 hover:border-amber-300 hover:bg-amber-50/40 transition-all"
                                            >
                                                <span className="text-xs font-bold text-slate-900 truncate">{res.title}</span>
                                                <span className="text-[10px] font-extrabold text-slate-500 shrink-0">{res.subtitle}</span>
                                            </Link>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {(groups.categories.length > 0 || groups.creators.length > 0 || groups.tutorials.length > 0 || groups.polls.length > 0) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                    {groups.categories.length > 0 && (
                                        <div className="space-y-1.5">
                                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                                <FolderOpen className="w-3.5 h-3.5" /> ক্যাটাগরি
                                            </h3>
                                            <div className="flex flex-wrap gap-1.5">
                                                {groups.categories.map((cat) => (
                                                    <Link
                                                        key={cat.id}
                                                        href={cat.url}
                                                        onClick={onClose}
                                                        className="px-3 py-1 rounded-full bg-slate-100 hover:bg-brand-600 text-slate-700 hover:text-white text-xs font-bold transition-colors"
                                                    >
                                                        {cat.title}
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {groups.creators.length > 0 && (
                                        <div className="space-y-1.5">
                                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                                <UserCheck className="w-3.5 h-3.5" /> ক্রিয়েটর
                                            </h3>
                                            <div className="space-y-1">
                                                {groups.creators.map((cr) => (
                                                    <Link
                                                        key={cr.id}
                                                        href={cr.url}
                                                        onClick={onClose}
                                                        className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-brand-50 text-xs font-bold text-slate-800"
                                                    >
                                                        <span className="truncate">{cr.title}</span>
                                                        <span className="text-[10px] text-slate-500">{cr.subtitle}</span>
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {groups.tutorials.length > 0 && (
                                        <div className="space-y-1.5">
                                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                                <PlayCircle className="w-3.5 h-3.5" /> টিউটোরিয়াল
                                            </h3>
                                            {groups.tutorials.map((tut) => (
                                                <Link
                                                    key={tut.id}
                                                    href={tut.url}
                                                    onClick={onClose}
                                                    className="block px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-brand-50 text-xs font-bold text-slate-800 truncate"
                                                >
                                                    {tut.title}
                                                </Link>
                                            ))}
                                        </div>
                                    )}

                                    {groups.polls.length > 0 && (
                                        <div className="space-y-1.5">
                                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                                <BarChart3 className="w-3.5 h-3.5" /> জনমত পোল
                                            </h3>
                                            {groups.polls.map((p) => (
                                                <Link
                                                    key={p.id}
                                                    href={p.url}
                                                    onClick={onClose}
                                                    className="block px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-brand-50 text-xs font-bold text-slate-800 truncate"
                                                >
                                                    {p.title}
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer CTA */}
                {query.trim() && (
                    <div className="px-4 py-2.5 border-t border-emerald-100 bg-slate-50/70 flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-semibold">মোট ফলাফল: {total}টি</span>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            className="inline-flex items-center gap-1 font-extrabold text-brand-700 hover:underline"
                        >
                            <span>সব ফ্রেম এক্সপ্লোর পেজে দেখুন</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
