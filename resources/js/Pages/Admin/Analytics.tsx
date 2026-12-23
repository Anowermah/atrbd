import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    BarChart3,
    TrendingUp,
    Users,
    Eye,
    Smartphone,
    Monitor,
    Globe,
    Layers,
    Sparkles,
    CheckCircle2,
    ExternalLink,
    Activity,
} from 'lucide-react';

interface DailyPoint {
    date: string;
    iso?: string;
    visitors: number;
    views: number;
}

interface TopPageRow {
    path: string;
    views: number;
    unique_visitors: number;
}

interface TopCampaignRow {
    id: number;
    title: string;
    title_bn?: string | null;
    slug: string;
    supporters_count: number;
    views_count?: number;
    status?: string;
}

interface AnalyticsProps {
    stats: {
        totalUsers: number;
        newUsers7d?: number;
        verifiedUsers?: number;
        totalCampaigns: number;
        publishedCampaigns?: number;
        totalPhotos: number;
        totalSupporters: number;
        totalCampaignViews?: number;
        topCampaigns: TopCampaignRow[];
    };
    visitorStats?: {
        trackingActive?: boolean;
        todayVisitors: number;
        todayViews?: number;
        yesterdayVisitors: number;
        yesterdayViews?: number;
        last7DaysVisitors: number;
        last30DaysVisitors: number;
        totalUniqueVisitors: number;
        totalPageViews: number;
        mobileVisitors: number;
        desktopVisitors: number;
        topPages: TopPageRow[];
        dailyTrend: DailyPoint[];
    };
}

export default function AdminAnalytics({ stats, visitorStats }: AnalyticsProps) {
    const v = visitorStats || {
        trackingActive: true,
        todayVisitors: 0,
        todayViews: 0,
        yesterdayVisitors: 0,
        yesterdayViews: 0,
        last7DaysVisitors: 0,
        last30DaysVisitors: 0,
        totalUniqueVisitors: 0,
        totalPageViews: 0,
        mobileVisitors: 0,
        desktopVisitors: 0,
        topPages: [],
        dailyTrend: [],
    };

    const totalDevices = (v.mobileVisitors || 0) + (v.desktopVisitors || 0);
    const mobilePct = totalDevices > 0 ? Math.round((v.mobileVisitors / totalDevices) * 100) : 0;
    const desktopPct = totalDevices > 0 ? 100 - mobilePct : 0;
    const maxTrend = Math.max(1, ...(v.dailyTrend || []).map((d) => d.visitors || 0));
    const viewsPerVisitor = v.totalUniqueVisitors > 0 ? (v.totalPageViews / v.totalUniqueVisitors).toFixed(1) : '0.0';
    const hasTrendVisits = (v.dailyTrend || []).some((d) => (d.visitors || 0) > 0);

    return (
        <AdminLayout
            title="ভিজিটর ও অ্যানালিটিক্স রিপোর্ট"
            subtitle="দৈনিক ভিজিটর (বাংলাদেশ সময়), ডিভাইস পরিসংখ্যান, জনপ্রিয় পেজ ও ক্যাম্পেইন পারফরম্যান্স দেখুন"
        >
            <Head title="ভিজিটর ও অ্যানালিটিক্স রিপোর্ট - অ্যাডমিন ATRBD" />

            <div className="space-y-5">
                {/* Live Tracking Status Banner */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 font-extrabold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            ভিজিটর ট্র্যাকিং সক্রিয় (Asia/Dhaka)
                        </span>
                        <span className="text-slate-500 font-medium hidden sm:inline">
                            সব পাবলিক পেজ ও Inertia নেভিগেশন রিয়েল-টাইমে রেকর্ড হচ্ছে (অ্যাডমিন ও বট বাদে)।
                        </span>
                    </div>
                    <div className="text-xs font-bold text-slate-600">
                        আজকের পেজ ভিউ: <span className="text-brand-700 font-black">{(v.todayViews ?? 0).toLocaleString()}</span> · গতকাল:{' '}
                        <span className="text-slate-800 font-extrabold">{(v.yesterdayViews ?? 0).toLocaleString()}</span>
                    </div>
                </div>

                {/* Visitor & Traffic Overview Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-500">আজকের ভিজিটর</span>
                            <Users className="w-4 h-4 text-brand-600" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{v.todayVisitors.toLocaleString()}</div>
                        <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                            গতকাল: {v.yesterdayVisitors.toLocaleString()} · আজ ভিউ: {(v.todayViews ?? 0).toLocaleString()}
                        </span>
                    </div>

                    <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-500">গত ৩০ দিনের ভিজিটর</span>
                            <TrendingUp className="w-4 h-4 text-teal-600" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{v.last30DaysVisitors.toLocaleString()}</div>
                        <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                            গত ৭ দিন: {v.last7DaysVisitors.toLocaleString()} জন
                        </span>
                    </div>

                    <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-500">মোট পেজ ভিউ</span>
                            <Eye className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{v.totalPageViews.toLocaleString()}</div>
                        <span className="text-[11px] text-brand-700 font-semibold block mt-0.5">
                            সর্বমোট ইউনিক ভিজিটর: {v.totalUniqueVisitors.toLocaleString()}
                        </span>
                    </div>

                    <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-500">ডিভাইস (গত ৩০ দিন)</span>
                            <Smartphone className="w-4 h-4 text-amber-500" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
                            {totalDevices > 0 ? `${mobilePct}% মোবাইল` : 'তথ্য নেই'}
                        </div>
                        <div className="mt-1.5 space-y-1">
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                                <div className="bg-brand-600 h-full" style={{ width: `${mobilePct}%` }} />
                                <div className="bg-sky-500 h-full" style={{ width: `${desktopPct}%` }} />
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
                                <span className="inline-flex items-center gap-1">
                                    <Smartphone className="w-3 h-3 text-brand-600" /> মোবাইল: {v.mobileVisitors}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Monitor className="w-3 h-3 text-sky-600" /> ডেস্কটপ: {v.desktopVisitors}
                                </span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* 14-Day Visitor Trend & Top Visited Pages */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-50">
                            <div className="flex items-center gap-2">
                                <BarChart3 className="w-4 h-4 text-brand-600" />
                                <h2 className="text-sm sm:text-base font-black text-slate-900">১৪ দিনের দৈনিক ভিজিটর ট্রেন্ড</h2>
                            </div>
                            <span className="text-[11px] font-bold text-slate-400">বাংলাদেশ সময়</span>
                        </div>
                        {v.dailyTrend && v.dailyTrend.length > 0 ? (
                            <div className="space-y-2">
                                <div className="flex items-end gap-1.5 h-44 pt-4">
                                    {v.dailyTrend.map((d) => {
                                        const pct = d.visitors > 0 ? Math.max(10, Math.round((d.visitors / maxTrend) * 100)) : 4;
                                        return (
                                            <div key={d.iso || d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                                                <span className="text-[10px] font-black text-brand-700 opacity-80 group-hover:opacity-100">
                                                    {d.visitors > 0 ? d.visitors : ''}
                                                </span>
                                                <div
                                                    className={`w-full rounded-t-md transition-all ${
                                                        d.visitors > 0
                                                            ? 'bg-gradient-to-t from-brand-700 to-emerald-400 group-hover:opacity-90'
                                                            : 'bg-emerald-100/70'
                                                    }`}
                                                    style={{ height: `${pct}%` }}
                                                    title={`${d.date}: ${d.visitors} ভিজিটর (${d.views} পেজ ভিউ)`}
                                                />
                                                <span className="text-[9px] text-slate-500 font-semibold truncate max-w-full">
                                                    {d.date.split(' ')[0]}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                                {!hasTrendVisits && (
                                    <p className="text-[11px] text-slate-400 text-center pt-1">
                                        নতুন ভিজিটর সাইটের পাবলিক পেজে ভিজিট করলেই এখানে দৈনিক গ্রাফ আপডেট হবে।
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400 py-8 text-center">এখনো ভিজিটর ডেটা রেকর্ড হয়নি।</p>
                        )}
                    </div>

                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-50">
                            <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4 text-brand-600" />
                                <h2 className="text-sm sm:text-base font-black text-slate-900">সর্বাধিক ভিজিট হওয়া পেজ (৩০ দিন)</h2>
                            </div>
                            <span className="text-[11px] font-bold text-slate-400">টপ ১০</span>
                        </div>
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                            {v.topPages && v.topPages.length > 0 ? (
                                v.topPages.map((p) => (
                                    <a
                                        key={p.path}
                                        href={p.path}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="p-2.5 bg-brand-50/40 hover:bg-brand-50 rounded-xl border border-emerald-100/80 flex items-center justify-between text-xs gap-3 transition-colors group"
                                    >
                                        <span className="font-mono font-semibold text-slate-700 group-hover:text-brand-700 truncate flex items-center gap-1.5">
                                            <span className="truncate">{p.path}</span>
                                            <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-brand-600 shrink-0" />
                                        </span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[11px] font-extrabold text-brand-700 bg-white px-2.5 py-0.5 rounded-full border border-emerald-200">
                                                {Number(p.unique_visitors).toLocaleString()} ভিজিটর
                                            </span>
                                            <span className="text-[11px] font-bold text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                                                {Number(p.views).toLocaleString()} ভিউ
                                            </span>
                                        </div>
                                    </a>
                                ))
                            ) : (
                                <p className="text-xs text-slate-400 py-8 text-center">
                                    এখনো কোনো পাবলিক পেজের ট্রাফিক রেকর্ড হয়নি।
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Top Campaigns & Real Platform Performance Indicators */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    {/* Top Campaigns by Supporters */}
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-50">
                            <div className="flex items-center gap-2">
                                <TrendingUp className="w-4 h-4 text-brand-600" />
                                <h2 className="text-sm sm:text-base font-black text-slate-900">সেরা পারফর্মিং ফ্রেমসমূহ</h2>
                            </div>
                            <Link href="/admin/campaigns" className="text-xs font-extrabold text-brand-700 hover:underline">
                                সব ফ্রেম →
                            </Link>
                        </div>

                        <div className="space-y-2 pt-1">
                            {stats.topCampaigns && stats.topCampaigns.length > 0 ? (
                                stats.topCampaigns.map((c, index) => (
                                    <a
                                        key={c.id}
                                        href={`/campaigns/${c.slug}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="p-3 bg-brand-50/35 hover:bg-brand-50 rounded-xl border border-emerald-100/70 flex items-center justify-between text-xs gap-3 transition-colors group"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span
                                                className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] shrink-0 ${
                                                    index === 0
                                                        ? 'bg-amber-400 text-amber-950 font-black'
                                                        : index === 1
                                                            ? 'bg-slate-300 text-slate-900 font-bold'
                                                            : index === 2
                                                                ? 'bg-amber-700/20 text-amber-900 font-bold'
                                                                : 'bg-white border border-emerald-100 text-slate-600'
                                                }`}
                                            >
                                                {index + 1}
                                            </span>
                                            <span className="font-bold text-slate-900 group-hover:text-brand-700 truncate">
                                                {c.title_bn || c.title}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="font-extrabold text-brand-700 text-[11px] px-2 py-0.5 rounded-full bg-white border border-emerald-200">
                                                {(c.supporters_count ?? 0).toLocaleString()} ব্যবহার
                                            </span>
                                            <span className="font-bold text-slate-500 text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-200">
                                                {(c.views_count ?? 0).toLocaleString()} ভিউ
                                            </span>
                                        </div>
                                    </a>
                                ))
                            ) : (
                                <p className="text-xs text-slate-400 py-4 text-center">এখনো কোনো ফ্রেম পাওয়া যায়নি।</p>
                            )}
                        </div>
                    </div>

                    {/* Real Live Platform KPIs (replaces hardcoded dummy numbers) */}
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-4 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-emerald-50">
                            <Activity className="w-4 h-4 text-brand-600" />
                            <h2 className="text-sm sm:text-base font-black text-slate-900">প্ল্যাটফর্মের আসল পারফরম্যান্স সূচক</h2>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-1">
                            <div className="p-4 bg-brand-50/50 rounded-2xl border border-emerald-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] text-slate-500 font-bold">মোট ইউজার</span>
                                    <Users className="w-4 h-4 text-brand-600" />
                                </div>
                                <div className="text-2xl font-black text-slate-900 mt-1">{stats.totalUsers.toLocaleString()}</div>
                                <span className="text-[11px] text-brand-700 font-semibold block mt-0.5">
                                    গত ৭ দিনে +{stats.newUsers7d ?? 0} · ভেরিফাইড {stats.verifiedUsers ?? 0}
                                </span>
                            </div>

                            <div className="p-4 bg-teal-50/50 rounded-2xl border border-teal-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] text-slate-500 font-bold">ফ্রেম ও ক্যাম্পেইন</span>
                                    <Layers className="w-4 h-4 text-teal-600" />
                                </div>
                                <div className="text-2xl font-black text-slate-900 mt-1">{stats.totalCampaigns.toLocaleString()}</div>
                                <span className="text-[11px] text-teal-700 font-semibold block mt-0.5">
                                    লাইভ {stats.publishedCampaigns ?? stats.totalCampaigns} · মোট ভিউ {(stats.totalCampaignViews ?? 0).toLocaleString()}
                                </span>
                            </div>

                            <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] text-slate-500 font-bold">তৈরিকৃত ফটো ও সাপোর্টার</span>
                                    <Sparkles className="w-4 h-4 text-amber-600" />
                                </div>
                                <div className="text-2xl font-black text-slate-900 mt-1">{stats.totalSupporters.toLocaleString()}</div>
                                <span className="text-[11px] text-amber-800 font-semibold block mt-0.5">
                                    সংরক্ষিত ফটো রেকর্ড: {stats.totalPhotos.toLocaleString()}
                                </span>
                            </div>

                            <div className="p-4 bg-sky-50/50 rounded-2xl border border-sky-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] text-slate-500 font-bold">গড় পেজ ভিউ / ভিজিটর</span>
                                    <CheckCircle2 className="w-4 h-4 text-sky-600" />
                                </div>
                                <div className="text-2xl font-black text-slate-900 mt-1">{viewsPerVisitor}x</div>
                                <span className="text-[11px] text-sky-700 font-semibold block mt-0.5">
                                    প্রতি ভিজিটরের গড় পেজ ভিজিট
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
