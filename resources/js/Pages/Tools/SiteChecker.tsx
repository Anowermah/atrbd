import React, { useEffect, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import {
    Search,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    Printer,
    Globe,
    Rss,
    ShieldCheck,
    Sparkles,
    ArrowRight,
    Loader2,
    ExternalLink,
    Clock,
} from 'lucide-react';

interface CheckRow {
    key: string;
    title: string;
    status: 'pass' | 'warn' | 'fail';
    detail: string;
}

interface ScanReport {
    ok: boolean;
    domain: string;
    checked_url: string;
    cms_detected: string;
    score: number;
    grade: string;
    has_ssl: boolean;
    has_rss: boolean;
    has_sitemap: boolean;
    has_og_tags: boolean;
    rss_url?: string | null;
    rss_items_count?: number;
    response_ms: number;
    http_status: number;
    og_preview: {
        title: string;
        description: string;
        image: string;
        site_name: string;
    };
    checks: CheckRow[];
    recommendation: string;
    checked_at: string;
}

interface Props {
    initialDomain?: string;
    ctaText: string;
    ctaUrl: string;
    recentCount: number;
    recentDomains: { domain: string; cms_detected: string; score: number; grade: string }[];
}

export default function SiteChecker({ initialDomain = '', ctaText, ctaUrl, recentCount = 0, recentDomains = [] }: Props) {
    const [domain, setDomain] = useState(initialDomain);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [report, setReport] = useState<ScanReport | null>(null);

    const runScan = async (target?: string) => {
        const input = (target ?? domain).trim();
        if (!input) {
            setError('অনুগ্রহ করে আপনার ওয়েবসাইটের ডোমেইন লিখুন (যেমন: yournews.com)।');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/checker/scan', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                    Accept: 'application/json',
                },
                body: JSON.stringify({ domain: input }),
            });
            const data = await res.json();
            if (!res.ok || !data?.ok) {
                setError(data?.error || 'সাইট চেক করা সম্ভব হয়নি। ডোমেইনটি যাচাই করুন।');
                setReport(null);
            } else {
                setReport(data);
            }
        } catch {
            setError('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (initialDomain) {
            runScan(initialDomain);
        }
    }, []);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        runScan();
    };

    const scoreTone = (s: number) =>
        s >= 80 ? 'text-emerald-600 border-emerald-200 bg-emerald-50' : s >= 60 ? 'text-amber-600 border-amber-200 bg-amber-50' : 'text-rose-600 border-rose-200 bg-rose-50';

    return (
        <MainLayout>
            <Head title="ফ্রি নিউজ সাইট চেকার ও PDF অডিট রিপোর্ট — ATRBD" />

            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 pb-24 md:pb-12">
                {/* Hero Header (hidden on print for clean branded PDF report) */}
                <div className="emerald-gradient rounded-[28px] p-6 sm:p-8 text-white shadow-xl space-y-5 print:hidden">
                    <div className="space-y-2 max-w-2xl">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            বিনামূল্যে ৭-পয়েন্ট নিউজ পোর্টাল ও অটোমেশন অডিট · মোট {recentCount.toLocaleString()}+ সাইট চেক হয়েছে
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            ফ্রি নিউজ সাইট চেকার — আপনার সাইটে অটো-পোস্ট চলবে কি না দেখুন
                        </h1>
                        <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                            কোনো লগইন বা পাসওয়ার্ড ছাড়াই ১ মিনিটে পরীক্ষা করুন আপনার নিউজ পোর্টালের <strong>SSL, CMS (WordPress/Laravel/PHP), RSS ফিড, Sitemap, Facebook প্রিভিউ (OG)</strong> ও অটোমেশন রেডিনেস—সাথে ব্র্যান্ডেড PDF রিপোর্ট ডাউনলোড!
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 max-w-2xl">
                        <div className="relative flex-1">
                            <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={domain}
                                onChange={(e) => setDomain(e.target.value)}
                                placeholder="যেমন: yournewsportal.com"
                                className="w-full pl-10 pr-4 py-3 rounded-2xl border-0 text-sm font-bold text-slate-900 placeholder:text-slate-400 shadow-sm focus:ring-2 focus:ring-amber-300"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={loading}
                            className="px-6 py-3 rounded-2xl bg-slate-950 hover:bg-slate-900 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-60 shrink-0"
                        >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                            <span>{loading ? 'যাচাই হচ্ছে...' : 'ফ্রি পরীক্ষা করুন'}</span>
                        </button>
                    </form>

                    {error && (
                        <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-200/40 text-white text-xs font-bold flex items-center gap-2 max-w-2xl">
                            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                </div>

                {/* Diagnostic Report Card (Print-Ready PDF!) */}
                {report && (
                    <div className="bg-white rounded-[28px] border border-emerald-100 shadow-card p-6 sm:p-8 space-y-6 print:shadow-none print:border-0 print:p-0">
                        {/* Report Header */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                            <div className="space-y-1">
                                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-brand-700">
                                    <ShieldCheck className="w-4 h-4" /> ATRBD সাইট অডিট রিপোর্ট · {report.checked_at}
                                </div>
                                <h2 className="text-xl sm:text-2xl font-black text-slate-900 break-all">{report.domain}</h2>
                                <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span>প্ল্যাটফর্ম: <strong className="text-slate-800">{report.cms_detected}</strong></span>
                                    <span>•</span>
                                    <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {report.response_ms} ms</span>
                                    <span>•</span>
                                    <a href={report.checked_url} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline inline-flex items-center gap-0.5 print:hidden">
                                        ভিজিট <ExternalLink className="w-3 h-3" />
                                    </a>
                                </p>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className={`px-5 py-3 rounded-2xl border text-center min-w-[110px] ${scoreTone(report.score)}`}>
                                    <div className="text-3xl font-black leading-none">{report.score}<span className="text-sm">/100</span></div>
                                    <div className="text-[11px] font-extrabold mt-1">গ্রেড: {report.grade}</div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="px-4 py-3 rounded-2xl emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md print:hidden"
                                >
                                    <Printer className="w-4 h-4" />
                                    <span>PDF রিপোর্ট সেভ করুন</span>
                                </button>
                            </div>
                        </div>

                        {/* Verdict / Recommendation Box */}
                        <div className="p-4 rounded-2xl bg-brand-50 border border-emerald-200 text-xs sm:text-sm text-slate-800 font-semibold leading-relaxed">
                            <span className="font-black text-brand-800 block mb-1">💡 অটোমেশন সুপারিশ:</span>
                            {report.recommendation}
                        </div>

                        {/* 7-Point Checklist */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {report.checks.map((c) => (
                                <div
                                    key={c.key}
                                    className={`p-4 rounded-2xl border flex items-start gap-3 ${
                                        c.status === 'pass'
                                            ? 'bg-emerald-50/50 border-emerald-200/80'
                                            : c.status === 'warn'
                                              ? 'bg-amber-50/60 border-amber-200'
                                              : 'bg-rose-50/60 border-rose-200'
                                    }`}
                                >
                                    {c.status === 'pass' ? (
                                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : c.status === 'warn' ? (
                                        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                                    ) : (
                                        <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0">
                                        <h3 className="text-xs font-black text-slate-900">{c.title}</h3>
                                        <p className="text-[11px] text-slate-600 mt-1 break-words leading-relaxed">{c.detail}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Facebook Share Preview Mockup */}
                        <div className="space-y-2.5 pt-2 border-t border-slate-100">
                            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Facebook শেয়ার প্রিভিউ (Open Graph)</h3>
                            <div className="max-w-lg rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                                {report.og_preview.image ? (
                                    <img src={report.og_preview.image} alt="" className="w-full h-48 object-cover bg-slate-200" />
                                ) : (
                                    <div className="w-full h-32 bg-slate-200/70 flex items-center justify-center text-xs font-bold text-slate-500">
                                        og:image পাওয়া যায়নি
                                    </div>
                                )}
                                <div className="p-3.5 space-y-1">
                                    <p className="text-[10px] uppercase font-bold text-slate-400">{report.domain}</p>
                                    <p className="text-sm font-black text-slate-900 line-clamp-2">{report.og_preview.title || 'কোনো og:title নেই'}</p>
                                    <p className="text-xs text-slate-600 line-clamp-2">{report.og_preview.description || 'কোনো og:description নেই'}</p>
                                </div>
                            </div>
                        </div>

                        {/* CTA Footer */}
                        <div className="p-5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                            <div>
                                <h4 className="text-sm font-black">আপনার সাইটের খবর অটোমেটিক ফটোকার্ড হয়ে ফেসবুকে পোস্ট করতে চান?</h4>
                                <p className="text-xs text-slate-300 mt-0.5">
                                    {report.rss_url
                                        ? `আপনার RSS ফিড (${report.rss_url}) এখনই ATRBD সোশ্যাল অটোমেশনে যুক্ত করুন।`
                                        : 'ATRBD দিয়ে ডেইলি কার্ড, AI পোস্টার ও RSS অটো-পোস্ট চালু করুন ১ ক্লিকে।'}
                                </p>
                            </div>
                            <Link
                                href={ctaUrl || '/social-automation'}
                                className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                            >
                                <span>{ctaText}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                )}

                {/* Recent Checked Portals Strip */}
                {recentDomains.length > 0 && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3 print:hidden">
                        <h3 className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                            <Rss className="w-4 h-4 text-brand-600" /> সাম্প্রতিক পরীক্ষিত ওয়েবসাইটসমূহ
                        </h3>
                        <div className="flex flex-wrap gap-2">
                            {recentDomains.map((item, idx) => (
                                <button
                                    key={`${item.domain}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                        setDomain(item.domain);
                                        runScan(item.domain);
                                    }}
                                    className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-brand-50 border border-slate-200 hover:border-brand-300 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-all"
                                >
                                    <span>{item.domain}</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-white text-[10px] font-black text-brand-700 border border-emerald-200">
                                        {item.score}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                <AdSlot slot="checker_voice_page" className="my-2" />
            </div>
        </MainLayout>
    );
}
