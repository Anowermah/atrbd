import React, { useMemo } from 'react';
import { Link, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav, {
    getDashboardGroups,
    isCreatorOrHigher,
    isDashboardLinkActive,
} from '@/Components/DashboardNav';
import { useLanguage } from '@/Context/LanguageContext';
import { resolveNavFeatures } from '@/lib/navigation';
import { PlusCircle, ShieldCheck, BadgeCheck, ExternalLink } from 'lucide-react';

interface UserDashboardLayoutProps {
    children: React.ReactNode;
    contentClassName?: string;
}

export default function UserDashboardLayout({ children, contentClassName = '' }: UserDashboardLayoutProps) {
    const { url, props } = usePage();
    const pageProps = props as any;
    const user = pageProps?.auth?.user;
    const unreadNotifs = Number(pageProps?.notifications_summary?.unreadCount || 0);
    const { language, t } = useLanguage();
    const isBn = language === 'bn';

    const features = useMemo(() => resolveNavFeatures(pageProps?.platform_settings), [pageProps?.platform_settings]);
    const groups = useMemo(
        () => getDashboardGroups(user, unreadNotifs, features, language, t),
        [user, unreadNotifs, features, language, t]
    );

    const role = String(user?.role || 'user').toLowerCase();
    const isSuperAdmin = role === 'super_admin';
    const isAdmin = role === 'admin' || isSuperAdmin;
    const isCreator = isCreatorOrHigher(user);
    const profilePercent = Number(user?.profile_completion?.percent ?? 0);

    const roleLabel = isSuperAdmin
        ? 'Super Admin'
        : isAdmin
        ? 'Admin'
        : isCreator
        ? (isBn ? 'ক্রিয়েটর' : 'Creator')
        : (isBn ? 'ব্যবহারকারী' : 'Member');

    const roleBadgeCls = isSuperAdmin
        ? 'bg-amber-100 text-amber-800 border-amber-200'
        : isAdmin
        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
        : isCreator
        ? 'bg-sky-100 text-sky-800 border-sky-200'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';

    return (
        <MainLayout>
            <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7">
                {/* Mobile & Tablet Horizontal Tab Bar (< 1024px) */}
                <div className="lg:hidden mb-4">
                    <DashboardNav />
                </div>

                <div className="flex flex-col lg:flex-row items-start gap-5 lg:gap-6">
                    {/* Desktop Grouped Left Sidebar (>= 1024px) */}
                    <aside
                        aria-label={isBn ? 'ড্যাশবোর্ড সাইডবার' : 'Dashboard sidebar'}
                        className="hidden lg:flex flex-col w-[248px] shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-3xl border border-emerald-100/90 dark:border-slate-800 shadow-card overflow-hidden"
                    >
                        {/* Profile Identity Header */}
                        {user && (
                            <div className="p-4 border-b border-emerald-50 dark:border-slate-800 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 space-y-3 shrink-0">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-2xl emerald-gradient text-white font-black text-sm flex items-center justify-center overflow-hidden shadow-xs shrink-0 ring-2 ring-emerald-100 dark:ring-slate-700">
                                        {user.avatar_url ? (
                                            <img src={user.avatar_url} alt={user.name || 'User'} className="w-full h-full object-cover" />
                                        ) : (
                                            String(user.name || 'U').charAt(0).toUpperCase()
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-1">
                                            <p className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">{user.name}</p>
                                            {Boolean(user.is_verified) && (
                                                <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                            )}
                                        </div>
                                        <span className={`inline-flex items-center mt-0.5 px-2 py-0.5 rounded-full text-[9.5px] font-black border ${roleBadgeCls}`}>
                                            {roleLabel}
                                        </span>
                                    </div>
                                </div>

                                {/* Compact Profile Completion Bar */}
                                {profilePercent > 0 && profilePercent < 100 && (
                                    <Link href="/profile" className="block group">
                                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                                            <span>{isBn ? 'প্রোফাইল সম্পন্ন' : 'Profile'}</span>
                                            <span className="text-brand-700 dark:text-emerald-300 font-black group-hover:underline">
                                                {profilePercent}%
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-emerald-100 dark:bg-slate-800 overflow-hidden">
                                            <div
                                                className="h-full emerald-gradient rounded-full transition-all duration-500"
                                                style={{ width: `${Math.min(100, Math.max(5, profilePercent))}%` }}
                                            />
                                        </div>
                                    </Link>
                                )}

                                <Link
                                    href="/campaigns/create"
                                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl emerald-gradient hover:opacity-95 text-white text-xs font-extrabold shadow-xs active:scale-95 transition-all"
                                >
                                    <PlusCircle className="w-3.5 h-3.5" />
                                    <span>{isBn ? 'নতুন ফ্রেম তৈরি' : 'Create Frame'}</span>
                                </Link>
                            </div>
                        )}

                        {/* Grouped Navigation Links */}
                        <nav className="flex-1 overflow-y-auto scrollbar-none p-2.5 space-y-3">
                            {groups.map((group, idx) => (
                                <div key={group.id} className={idx > 0 ? 'pt-2.5 border-t border-slate-100 dark:border-slate-800' : ''}>
                                    <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400 dark:text-slate-500">
                                        {group.heading}
                                    </div>
                                    <div className="space-y-0.5">
                                        {group.items.map((item) => {
                                            const Icon = item.icon;
                                            const active = isDashboardLinkActive(url, item.href, item.exact);
                                            return (
                                                <Link
                                                    key={item.href}
                                                    href={item.href}
                                                    className={`group relative flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[12.5px] transition-all ${
                                                        active
                                                            ? 'bg-emerald-600/[0.11] dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-200 font-extrabold'
                                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800 font-semibold'
                                                    }`}
                                                >
                                                    {active && (
                                                        <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-600 dark:bg-emerald-400" />
                                                    )}
                                                    <span className="flex items-center gap-2.5 min-w-0">
                                                        <Icon
                                                            className={`w-4 h-4 shrink-0 ${
                                                                active
                                                                    ? 'text-brand-700 dark:text-emerald-300'
                                                                    : 'text-slate-400 group-hover:text-brand-600 dark:group-hover:text-emerald-300'
                                                            }`}
                                                        />
                                                        <span className="truncate">{item.label}</span>
                                                    </span>
                                                    {item.badge !== undefined && (
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black leading-none shrink-0 ${
                                                                item.badgeTone === 'rose'
                                                                    ? 'bg-rose-600 text-white'
                                                                    : item.badgeTone === 'amber'
                                                                    ? 'bg-amber-100 text-amber-800 border border-amber-200/80'
                                                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200/80'
                                                            }`}
                                                        >
                                                            {item.badge}
                                                        </span>
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </nav>

                        {/* Admin / Public Profile Footer Switch */}
                        {(isAdmin || user?.username) && (
                            <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-1 shrink-0">
                                {isAdmin && (
                                    <Link
                                        href="/admin"
                                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-brand-50 dark:bg-emerald-950/60 hover:bg-brand-100 dark:hover:bg-emerald-900/60 text-brand-800 dark:text-emerald-200 text-xs font-extrabold transition-colors"
                                    >
                                        <span className="flex items-center gap-2">
                                            <ShieldCheck className="w-3.5 h-3.5" />
                                            <span>{t('adminPanel')}</span>
                                        </span>
                                        <ExternalLink className="w-3 h-3 opacity-70" />
                                    </Link>
                                )}
                            </div>
                        )}
                    </aside>

                    {/* Main Page Content Area */}
                    <div className={`flex-1 min-w-0 w-full space-y-5 ${contentClassName}`}>
                        {children}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
