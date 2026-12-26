import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Share2,
    Save,
    Play,
    Copy,
    Check,
    RotateCcw,
    CheckCircle2,
    AlertTriangle,
    ExternalLink,
    Clock,
    Cpu,
    ShieldCheck,
} from 'lucide-react';

interface Props {
    isSuperAdmin: boolean;
    settings: {
        social_automation_enabled: boolean;
        social_automation_require_pro: boolean;
        meta_app_id: string;
        has_meta_app_secret: boolean;
        meta_graph_version: string;
        oauth_callback_url: string;
        cron_web_url: string;
        cron_last_run_at: string;
        cron_last_summary: string;
    };
    capabilities: {
        gd: boolean;
        banglaFont: boolean;
        ffmpeg: boolean;
    };
    stats: {
        accounts: number;
        activeRules: number;
        scheduledPosts: number;
        publishedPosts: number;
        failedPosts: number;
    };
    accounts: any[];
    rules: any[];
    recentPosts: any[];
}

export default function AdminSocialAutomation({
    isSuperAdmin,
    settings,
    capabilities,
    stats,
    accounts = [],
    rules = [],
    recentPosts = [],
}: Props) {
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [runningCron, setRunningCron] = useState(false);

    const form = useForm({
        social_automation_enabled: settings.social_automation_enabled,
        social_automation_require_pro: settings.social_automation_require_pro,
        meta_app_id: settings.meta_app_id || '',
        meta_app_secret: '',
        meta_graph_version: settings.meta_graph_version || 'v21.0',
    });

    const copyText = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            // fallback
        }
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1800);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/social-automation/settings', {
            preserveScroll: true,
            onSuccess: () => form.setData('meta_app_secret', ''),
        });
    };

    const handleRunCronNow = () => {
        setRunningCron(true);
        router.post(
            '/admin/social-automation/run-now',
            {},
            {
                preserveScroll: true,
                onFinish: () => setRunningCron(false),
            }
        );
    };

    return (
        <AdminLayout
            title="সোশ্যাল অটোমেশন ও ক্রন মনিটর"
            subtitle="Meta Facebook OAuth, অটো ফটোকার্ড/রিলস ইঞ্জিন ও সার্ভার ক্রন জব নিয়ন্ত্রণ করুন"
        >
            <Head title="সোশ্যাল অটোমেশন — সুপার অ্যাডমিন" />

            <div className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                        { label: 'যুক্ত ফেসবুক পেজ', val: stats.accounts, tone: 'text-slate-900' },
                        { label: 'সক্রিয় অটো-রুল', val: stats.activeRules, tone: 'text-brand-700' },
                        { label: 'শিডিউল কিউ', val: stats.scheduledPosts, tone: 'text-sky-700' },
                        { label: 'সফল প্রকাশিত', val: stats.publishedPosts, tone: 'text-emerald-700' },
                        { label: 'ব্যর্থ পোস্ট', val: stats.failedPosts, tone: 'text-rose-600' },
                    ].map((k) => (
                        <div key={k.label} className="bg-white rounded-2xl border border-emerald-100 shadow-card p-4">
                            <div className="text-[11px] font-bold text-slate-500">{k.label}</div>
                            <div className={`text-2xl font-black mt-1 ${k.tone}`}>{k.val}</div>
                        </div>
                    ))}
                </div>

                {/* Main Grid: Meta App Config + Cron & Server Capabilities */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left: Meta OAuth & Master Switches */}
                    <form onSubmit={handleSave} className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Share2 className="w-4 h-4 text-brand-600" /> Meta (Facebook / Instagram) App সেটিংস
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <a
                                    href="https://developers.facebook.com/apps/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-[11px] font-bold"
                                >
                                    <span>Meta Developers</span>
                                    <ExternalLink className="w-3 h-3" />
                                </a>
                                <a
                                    href="https://developers.facebook.com/apps/create/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold"
                                >
                                    <span>নতুন App</span>
                                    <ExternalLink className="w-3 h-3" />
                                </a>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="p-3.5 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-2">
                                <div>
                                    <div className="font-extrabold text-slate-900">সোশ্যাল অটোমেশন</div>
                                    <div className="text-[10px] text-slate-500">মাস্টার সুইচ (চালু/বন্ধ)</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => form.setData('social_automation_enabled', !form.data.social_automation_enabled)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                                        form.data.social_automation_enabled ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                                    }`}
                                >
                                    {form.data.social_automation_enabled ? 'চালু' : 'বন্ধ'}
                                </button>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-[#f9fdfb] border border-emerald-100 flex items-center justify-between gap-2">
                                <div>
                                    <div className="font-extrabold text-slate-900">PRO প্যাকেজ বাধ্যতামূলক</div>
                                    <div className="text-[10px] text-slate-500">বন্ধ করলে ফ্রি ইউজারও পাবে</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => form.setData('social_automation_require_pro', !form.data.social_automation_require_pro)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                                        form.data.social_automation_require_pro ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                                    }`}
                                >
                                    {form.data.social_automation_require_pro ? 'PRO' : 'ফ্রি'}
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">Meta App ID</label>
                                <input
                                    type="text"
                                    value={form.data.meta_app_id}
                                    onChange={(e) => form.setData('meta_app_id', e.target.value)}
                                    placeholder="যেমন: 123456789012345"
                                    className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                />
                            </div>
                            <div>
                                <label className="block font-extrabold text-slate-700 mb-1">Graph API Version</label>
                                <input
                                    type="text"
                                    value={form.data.meta_graph_version}
                                    onChange={(e) => form.setData('meta_graph_version', e.target.value)}
                                    placeholder="v21.0"
                                    className="w-full rounded-xl border-slate-200 font-mono text-xs"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block font-extrabold text-slate-700 mb-1">
                                Meta App Secret {settings.has_meta_app_secret && <span className="text-emerald-600">(সংরক্ষিত আছে)</span>}
                            </label>
                            <input
                                type="password"
                                value={form.data.meta_app_secret}
                                onChange={(e) => form.setData('meta_app_secret', e.target.value)}
                                placeholder={settings.has_meta_app_secret ? 'পরিবর্তন করতে নতুন Secret লিখুন...' : 'Meta App Secret পেস্ট করুন'}
                                className="w-full rounded-xl border-slate-200 font-mono text-xs"
                            />
                        </div>

                        {/* OAuth Callback URL box */}
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                            <span className="text-[11px] font-extrabold text-slate-600 block">
                                Valid OAuth Redirect URI (Meta Developer Console-এ এটি বসান):
                            </span>
                            <div className="flex items-center gap-2">
                                <code className="flex-1 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 truncate">
                                    {settings.oauth_callback_url}
                                </code>
                                <button
                                    type="button"
                                    onClick={() => copyText('oauth', settings.oauth_callback_url)}
                                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1"
                                >
                                    {copiedKey === 'oauth' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                    <span>{copiedKey === 'oauth' ? 'কপি' : 'কপি'}</span>
                                </button>
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-60"
                            >
                                <Save className="w-4 h-4" />
                                <span>{form.processing ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}</span>
                            </button>
                        </div>
                    </form>

                    {/* Right: Server Capabilities & Cron Setup */}
                    <div className="lg:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <Cpu className="w-4 h-4 text-brand-600" /> সার্ভার ক্যাপাবিলিটি ও ক্রন মনিটর
                            </h3>
                            <button
                                type="button"
                                disabled={runningCron}
                                onClick={handleRunCronNow}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold shadow-xs disabled:opacity-60"
                            >
                                <Play className="w-3.5 h-3.5" />
                                <span>{runningCron ? 'চলছে...' : 'এখনই ক্রন রান করুন'}</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {[
                                { label: 'PHP GD ইঞ্জিন', ok: capabilities.gd, desc: capabilities.gd ? 'ফটোকার্ড সক্রিয়' : 'GD নেই' },
                                { label: 'বাংলা TTF ফন্ট', ok: capabilities.banglaFont, desc: capabilities.banglaFont ? 'HindSiliguri রেডি' : 'ফন্ট নেই' },
                                { label: 'FFmpeg (অটো রিলস)', ok: capabilities.ffmpeg, desc: capabilities.ffmpeg ? 'সার্ভার রিলস চালু' : 'ব্রাউজার রিলস মোড' },
                            ].map((cap) => (
                                <div key={cap.label} className={`p-3 rounded-2xl border ${cap.ok ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'}`}>
                                    <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                                        {cap.ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                                        <span>{cap.label}</span>
                                    </div>
                                    <div className="text-[10px] text-slate-600 mt-1">{cap.desc}</div>
                                </div>
                            ))}
                        </div>

                        <div className="p-3.5 rounded-2xl bg-brand-50/70 border border-emerald-200/80 space-y-1">
                            <div className="font-extrabold text-brand-800 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" /> সর্বশেষ ক্রন স্ট্যাটাস: {settings.cron_last_run_at || 'এখনো চলেনি'}
                            </div>
                            <p className="text-[11px] text-slate-700">{settings.cron_last_summary || 'cPanel Cron বা Web-Cron সেট করলে প্রতি ৫ মিনিটে অটোমেটিক চলবে।'}</p>
                        </div>

                        {/* cPanel Cron Command */}
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                            <span className="text-[11px] font-extrabold text-slate-700 block">উপায় ১ — cPanel Cron Job (প্রতি ১ মিনিট):</span>
                            <div className="flex items-center gap-2">
                                <code className="flex-1 text-[10px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 overflow-x-auto whitespace-nowrap">
                                    * * * * * cd /home/USERNAME/public_html && php artisan schedule:run &gt;&gt; /dev/null 2&gt;&amp;1
                                </code>
                                <button
                                    type="button"
                                    onClick={() => copyText('cpanel', '* * * * * cd /home/USERNAME/public_html && php artisan schedule:run >> /dev/null 2>&1')}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold"
                                >
                                    {copiedKey === 'cpanel' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                        </div>

                        {/* Secure Web-Cron URL */}
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold text-slate-700">উপায় ২ — সিকিউর Web-Cron URL (cron-job.org / cPanel curl):</span>
                                {isSuperAdmin && (
                                    <button
                                        type="button"
                                        onClick={() => router.post('/admin/social-automation/cron-token', {}, { preserveScroll: true })}
                                        className="text-[10px] font-bold text-rose-600 hover:underline inline-flex items-center gap-0.5"
                                    >
                                        <RotateCcw className="w-3 h-3" /> নতুন টোকেন
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <code className="flex-1 text-[10px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 truncate">
                                    {settings.cron_web_url}
                                </code>
                                <button
                                    type="button"
                                    onClick={() => copyText('webcron', settings.cron_web_url)}
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold"
                                >
                                    {copiedKey === 'webcron' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Connected Pages & Recent Posts Monitoring */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3 text-xs">
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-brand-600" /> যুক্ত করা পেজসমূহ ({accounts.length})
                        </h3>
                        {accounts.length === 0 ? (
                            <p className="text-slate-400 py-6 text-center">কোনো পেজ এখনো যুক্ত হয়নি।</p>
                        ) : (
                            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                {accounts.map((a) => (
                                    <div key={a.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="font-extrabold text-slate-900 truncate">{a.account_name}</div>
                                            <div className="text-[11px] text-slate-500 truncate">
                                                ইউজার: {a.user_name} · ID: {a.account_id} {a.ig_username ? `· IG @${a.ig_username}` : ''}
                                            </div>
                                            {a.last_error && <div className="text-[10px] text-rose-600 mt-0.5 truncate">{a.last_error}</div>}
                                        </div>
                                        <span className="text-[10px] font-bold text-slate-500 shrink-0">{a.last_posted_at || 'পোস্ট হয়নি'}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 space-y-3 text-xs">
                        <h3 className="text-sm font-black text-slate-900">সাম্প্রতিক অটো-পোস্ট ও শিডিউল লগ ({recentPosts.length})</h3>
                        {recentPosts.length === 0 ? (
                            <p className="text-slate-400 py-6 text-center">এখনো কোনো অটো-পোস্ট লগ নেই।</p>
                        ) : (
                            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                {recentPosts.map((p) => (
                                    <div key={p.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="font-extrabold text-slate-900 truncate">{p.title || p.source_type}</div>
                                            <div className="text-[11px] text-slate-500 truncate">
                                                {p.account_name} · {p.media_type} · {p.published_at || p.scheduled_at}
                                            </div>
                                            {p.error_message && <div className="text-[10px] text-rose-600 truncate mt-0.5">{p.error_message}</div>}
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                                p.status === 'published'
                                                    ? 'bg-emerald-100 text-emerald-700'
                                                    : p.status === 'failed'
                                                      ? 'bg-rose-100 text-rose-700'
                                                      : 'bg-sky-100 text-sky-700'
                                            }`}>
                                                {p.status}
                                            </span>
                                            {p.remote_permalink && (
                                                <a href={p.remote_permalink} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
