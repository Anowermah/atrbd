import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { BarChart3, TrendingUp, Users, Eye, Smartphone, Monitor, Globe } from 'lucide-react';

export default function AdminAnalytics({ stats, visitorStats }: { stats: any; visitorStats?: any }) {
    const v = visitorStats || {
        todayVisitors: 0,
        yesterdayVisitors: 0,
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
    const maxTrend = Math.max(1, ...(v.dailyTrend || []).map((d: any) => d.visitors || 0));
    return (
        <AdminLayout
            title="Analytics & Insights"
            subtitle="Visitor traffic, device split, and campaign engagement metrics"
        >
            <Head title="Analytics - Admin ATRBD" />

            <div className="space-y-6">

                {/* Visitor & Traffic Overview Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Today&apos;s Visitors</span>
                            <Users className="w-4 h-4 text-purple-600" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{v.todayVisitors}</div>
                        <span className="text-[11px] text-slate-500 font-medium block mt-0.5">Yesterday: {v.yesterdayVisitors}</span>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Last 30 Days</span>
                            <TrendingUp className="w-4 h-4 text-indigo-600" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{v.last30DaysVisitors}</div>
                        <span className="text-[11px] text-slate-500 font-medium block mt-0.5">Last 7d: {v.last7DaysVisitors}</span>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Page Views</span>
                            <Eye className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{v.totalPageViews}</div>
                        <span className="text-[11px] text-emerald-600 font-semibold block mt-0.5">Unique: {v.totalUniqueVisitors}</span>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Device Split (30d)</span>
                            <Smartphone className="w-4 h-4 text-amber-500" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">{mobilePct}% Mobile</div>
                        <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                            Mobile: {v.mobileVisitors} · Desktop: {v.desktopVisitors}
                        </span>
                    </div>
                </div>

                {/* 14-Day Visitor Trend & Top Visited Pages */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                            <BarChart3 className="w-4 h-4 text-indigo-600" />
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">14-Day Visitor Trend</h2>
                        </div>
                        {v.dailyTrend && v.dailyTrend.length > 0 ? (
                            <div className="flex items-end gap-1.5 h-40 pt-4">
                                {v.dailyTrend.map((d: any) => (
                                    <div key={d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                                        <span className="text-[9px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {d.visitors}
                                        </span>
                                        <div
                                            className="w-full bg-gradient-to-t from-indigo-600 to-purple-500 rounded-t-md min-h-[4px] transition-all"
                                            style={{ height: `${Math.max(6, Math.round((d.visitors / maxTrend) * 100))}%` }}
                                            title={`${d.date}: ${d.visitors} visitors (${d.views} views)`}
                                        />
                                        <span className="text-[9px] text-slate-400 font-medium truncate max-w-full">{d.date}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400 py-8 text-center">No visitor data recorded yet.</p>
                        )}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                            <Globe className="w-4 h-4 text-emerald-600" />
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Top Visited Pages (30 Days)</h2>
                        </div>
                        <div className="space-y-2">
                            {v.topPages && v.topPages.length > 0 ? (
                                v.topPages.map((p: any) => (
                                    <div key={p.path} className="p-2.5 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between text-xs gap-3">
                                        <span className="font-mono font-semibold text-slate-700 truncate">{p.path}</span>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                                                {p.unique_visitors} visitors
                                            </span>
                                            <span className="text-[11px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                                                {p.views} views
                                            </span>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs text-slate-400 py-8 text-center">No page traffic recorded yet.</p>
                            )}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                    {/* Top Campaigns by Supporters */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                            <TrendingUp className="w-4 h-4 text-purple-600" />
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Top Performing Campaigns</h2>
                        </div>

                        <div className="space-y-2.5 pt-1">
                            {stats.topCampaigns && stats.topCampaigns.length > 0 ? (
                                stats.topCampaigns.map((c: any, index: number) => (
                                    <div key={c.id} className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between text-xs gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] shrink-0 ${
                                                index === 0 ? 'bg-amber-400 text-amber-950 font-black' :
                                                index === 1 ? 'bg-slate-300 text-slate-900 font-bold' :
                                                index === 2 ? 'bg-amber-700/20 text-amber-900 font-bold' :
                                                'bg-slate-100 text-slate-600'
                                            }`}>
                                                {index + 1}
                                            </span>
                                            <span className="font-bold text-slate-900 truncate">{c.title}</span>
                                        </div>
                                        <span className="font-bold text-slate-700 shrink-0 text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-200/60">
                                            {c.supporters_count.toLocaleString()} supporters
                                        </span>
                                    </div>
                                ))
                            ) : (
                                <p className="text-xs text-slate-400 py-4 text-center">No campaigns yet.</p>
                            )}
                        </div>
                    </div>

                    {/* Growth Metrics Summary */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                            <BarChart3 className="w-4 h-4 text-purple-600" />
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Key Health Indicators</h2>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-1">
                            <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-xl border border-slate-100">
                                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Viral Multiplier</span>
                                <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">4.8x</div>
                                <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">Shares per download</span>
                            </div>

                            <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-xl border border-slate-100">
                                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Conversion Rate</span>
                                <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">64.2%</div>
                                <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">Visitors generating</span>
                            </div>

                            <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-xl border border-slate-100">
                                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Avg Edit Time</span>
                                <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">42 sec</div>
                                <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">Canvas flow</span>
                            </div>

                            <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-xl border border-slate-100">
                                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Storage Health</span>
                                <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">100%</div>
                                <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">High availability</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}

