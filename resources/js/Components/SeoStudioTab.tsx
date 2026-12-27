import React, { useState } from 'react';
import { ExternalLink, RefreshCw, Sparkles, Upload, Globe, CheckCircle2, AlertTriangle, Search } from 'lucide-react';

export interface SeoAuditData {
    site_origin?: string;
    sitemap_url?: string;
    robots_url?: string;
    default_og_exists?: boolean;
    published_campaigns?: number;
    campaigns_missing_description?: number;
    campaigns_missing_tags?: number;
    campaigns_missing_bn_title?: number;
    categories_total?: number;
    categories_missing_description?: number;
    resources_total?: number;
    resources_missing_description?: number;
    estimated_urls?: number;
    sample_issues?: { id: number; title: string; slug: string; missing_description: boolean; missing_tags: boolean }[];
}

function getCsrfToken(): string {
    return (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
}

export default function SeoStudioTab({
    formData,
    handleChange,
    seoAudit = {},
}: {
    formData: Record<string, any>;
    handleChange: (key: string, value: any) => void;
    seoAudit?: SeoAuditData;
}) {
    const [aiTopic, setAiTopic] = useState('');
    const [aiLang, setAiLang] = useState<'bn' | 'en'>('bn');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiNotice, setAiNotice] = useState<string | null>(null);
    const [uploadingOg, setUploadingOg] = useState(false);
    const [rebuilding, setRebuilding] = useState(false);
    const [sitemapStatus, setSitemapStatus] = useState<string | null>(null);

    const origin = seoAudit.site_origin || (typeof window !== 'undefined' ? window.location.origin : 'https://atrbd.com');
    const previewOg = formData.og_default_image?.trim() || (seoAudit.default_og_exists !== false ? '/images/og-default.png' : '/apple-touch-icon.png');
    const titleLen = String(formData.meta_title || '').length;
    const descLen = String(formData.meta_description || '').length;

    const handleRebuildSitemap = async () => {
        setRebuilding(true);
        setSitemapStatus(null);
        try {
            const res = await fetch('/admin/seo/rebuild-sitemap', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success) {
                setSitemapStatus(`রিবিল্ড সম্পন্ন (${data.estimated_urls}টি URL, মোড: ${data.mode}) — ${data.rebuilt_at}`);
            } else {
                setSitemapStatus('সাইটম্যাপ রিবিল্ড ব্যর্থ হয়েছে।');
            }
        } catch {
            setSitemapStatus('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
        } finally {
            setRebuilding(false);
        }
    };

    const handleUploadOg = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingOg(true);
        setAiNotice(null);
        try {
            const fd = new FormData();
            fd.append('og_image', file);
            const res = await fetch('/admin/seo/upload-og', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
                body: fd,
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success && data.url) {
                handleChange('og_default_image', data.url);
                setAiNotice(data.message || 'OG ব্যানার আপলোড হয়েছে।');
            } else {
                setAiNotice(data?.message || 'ইমেজ আপলোড করা যায়নি (সর্বোচ্চ 5MB PNG/JPG/WebP)।');
            }
        } catch {
            setAiNotice('ইমেজ আপলোডের সময় সমস্যা হয়েছে।');
        } finally {
            setUploadingOg(false);
            e.target.value = '';
        }
    };

    const handleAiGenerate = async () => {
        setAiLoading(true);
        setAiNotice(null);
        try {
            const res = await fetch('/admin/seo/ai-generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ topic: aiTopic, language: aiLang }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success && data.meta) {
                handleChange('meta_title', data.meta.meta_title);
                handleChange('meta_description', data.meta.meta_description);
                if (data.meta.meta_keywords) {
                    handleChange('meta_keywords', data.meta.meta_keywords);
                }
                setAiNotice(`AI মেটা তৈরি সম্পন্ন (${data.engine}) — সেভ করতে নিচের Save বাটনে ক্লিক করুন।`);
            } else {
                setAiNotice('AI মেটা তৈরি করা যায়নি।');
            }
        } catch {
            setAiNotice('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
        } finally {
            setAiLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="border-b border-gray-100 pb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-base font-bold text-gray-900">SEO Studio ও Tracking Analytics</h3>
                    <p className="text-xs text-gray-500">লাইভ Google/Facebook প্রিভিউ, সাইটম্যাপ কন্ট্রোল, অডিট ও ১-ক্লিক AI মেটা জেনারেটর</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <a
                        href={seoAudit.sitemap_url || '/sitemap.xml'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100"
                    >
                        <ExternalLink className="w-3.5 h-3.5" /> sitemap.xml
                    </a>
                    <a
                        href={seoAudit.robots_url || '/robots.txt'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-bold hover:bg-slate-100"
                    >
                        <ExternalLink className="w-3.5 h-3.5" /> robots.txt
                    </a>
                    <button
                        type="button"
                        onClick={handleRebuildSitemap}
                        disabled={rebuilding}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold disabled:opacity-60"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${rebuilding ? 'animate-spin' : ''}`} />
                        <span>{rebuilding ? 'রিবিল্ড হচ্ছে...' : 'সাইটম্যাপ রিবিল্ড'}</span>
                    </button>
                </div>
            </div>

            {sitemapStatus && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{sitemapStatus}</span>
                </div>
            )}

            {/* SEO Health KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <div className="text-[11px] font-bold text-emerald-700">আনুমানিক সাইটম্যাপ URL</div>
                    <div className="text-xl font-black text-emerald-950 mt-0.5">{seoAudit.estimated_urls ?? 0}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100">
                    <div className="text-[11px] font-bold text-amber-800">ফ্রেম missing description</div>
                    <div className="text-xl font-black text-amber-950 mt-0.5">{seoAudit.campaigns_missing_description ?? 0}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-600">ফ্রেম missing tags</div>
                    <div className="text-xl font-black text-slate-900 mt-0.5">{seoAudit.campaigns_missing_tags ?? 0}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                    <div className="text-[11px] font-bold text-indigo-700">ক্যাটাগরি/রিসোর্স মিসিং বিবরণ</div>
                    <div className="text-xl font-black text-indigo-950 mt-0.5">
                        {(seoAudit.categories_missing_description ?? 0) + (seoAudit.resources_missing_description ?? 0)}
                    </div>
                </div>
            </div>

            {seoAudit.sample_issues && seoAudit.sample_issues.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>মেটা বিবরণ বা ট্যাগ অনুপস্থিত এমন সাম্প্রতিক ক্যাম্পেইন:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {seoAudit.sample_issues.map((item) => (
                            <a
                                key={item.id}
                                href={`/campaigns/${item.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-amber-200 text-[11px] font-bold text-slate-800 hover:border-amber-400"
                            >
                                <span>{item.title}</span>
                                <span className="text-amber-700">
                                    ({[item.missing_description ? 'বিবরণ' : '', item.missing_tags ? 'ট্যাগ' : ''].filter(Boolean).join(', ')})
                                </span>
                            </a>
                        ))}
                    </div>
                </div>
            )}

            {/* 1-Click AI SEO Generator */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>১-ক্লিক AI SEO Meta জেনারেটর</span>
                </div>
                <div className="flex flex-wrap gap-2">
                    <input
                        type="text"
                        value={aiTopic}
                        onChange={(e) => setAiTopic(e.target.value)}
                        placeholder="ফোকাস বিষয় (ঐচ্ছিক, যেমন: বাংলা ফটো ফ্রেম, ঈদ পোস্টার ও নিউজ কার্ড)"
                        className="flex-1 min-w-[220px] p-2 rounded-xl border border-emerald-200 bg-white text-xs"
                    />
                    <select
                        value={aiLang}
                        onChange={(e) => setAiLang(e.target.value as 'bn' | 'en')}
                        className="p-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                    >
                        <option value="bn">বাংলা</option>
                        <option value="en">English</option>
                    </select>
                    <button
                        type="button"
                        onClick={handleAiGenerate}
                        disabled={aiLoading}
                        className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{aiLoading ? 'তৈরি হচ্ছে...' : 'AI দিয়ে Meta তৈরি করুন'}</span>
                    </button>
                </div>
                {aiNotice && <p className="text-[11px] font-bold text-emerald-800">{aiNotice}</p>}
            </div>

            {/* Meta Inputs */}
            <div className="space-y-4 text-xs">
                <div className="space-y-1">
                    <div className="flex items-center justify-between">
                        <label className="font-bold text-gray-700">Default Meta Title</label>
                        <span className={`text-[10px] font-bold ${titleLen >= 45 && titleLen <= 65 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {titleLen} / 60 অক্ষর
                        </span>
                    </div>
                    <input
                        type="text"
                        value={formData.meta_title}
                        onChange={(e) => handleChange('meta_title', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200"
                    />
                </div>

                <div className="space-y-1">
                    <div className="flex items-center justify-between">
                        <label className="font-bold text-gray-700">Meta Description</label>
                        <span className={`text-[10px] font-bold ${descLen >= 120 && descLen <= 165 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {descLen} / 160 অক্ষর
                        </span>
                    </div>
                    <textarea
                        rows={2}
                        value={formData.meta_description}
                        onChange={(e) => handleChange('meta_description', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200"
                    />
                </div>

                <div className="space-y-1">
                    <label className="font-bold text-gray-700">Meta Keywords (comma separated)</label>
                    <input
                        type="text"
                        value={formData.meta_keywords}
                        onChange={(e) => handleChange('meta_keywords', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200"
                    />
                </div>

                {/* Live Google & Facebook/WhatsApp Previews */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                    <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-1.5">
                        <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Search className="w-3 h-3" /> লাইভ Google সার্চ প্রিভিউ
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
                            <Globe className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{origin}</span>
                        </div>
                        <div className="text-sm font-bold text-[#1a0dab] line-clamp-1">
                            {formData.meta_title || 'ATRBD - Photo Frame & News Card Platform'}
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                            {formData.meta_description || 'Create, customize, and share Bangladeshi photo frames and news cards.'}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
                        <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 bg-white border-b border-slate-100">
                            লাইভ Facebook / WhatsApp শেয়ার প্রিভিউ (1200×630)
                        </div>
                        <div className="aspect-[1200/630] bg-emerald-950 overflow-hidden">
                            <img src={previewOg} alt="OG Share Preview" className="w-full h-full object-cover" />
                        </div>
                        <div className="p-3 bg-white border-t border-slate-100">
                            <div className="text-[10px] uppercase text-slate-400 font-bold truncate">{origin.replace(/^https?:\/\//, '')}</div>
                            <div className="text-xs font-extrabold text-slate-900 truncate mt-0.5">{formData.meta_title || 'ATRBD'}</div>
                            <div className="text-[11px] text-slate-500 line-clamp-1">{formData.meta_description}</div>
                        </div>
                    </div>
                </div>

                {/* OG Banner Upload + Twitter */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="font-bold text-gray-700">Default Share Banner / OG Image</label>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={formData.og_default_image}
                                onChange={(e) => handleChange('og_default_image', e.target.value)}
                                className="flex-1 p-2.5 rounded-xl border border-gray-200"
                                placeholder="/images/og-default.png"
                            />
                            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer shrink-0">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{uploadingOg ? 'আপলোড...' : 'আপলোড'}</span>
                                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleUploadOg} disabled={uploadingOg} />
                            </label>
                        </div>
                        <span className="text-[10px] text-gray-400">ফাঁকা রাখলে ডিফল্ট ১২০০×৬৩০ `/images/og-default.png` ব্যবহৃত হবে</span>
                    </div>

                    <div className="space-y-1">
                        <label className="font-bold text-gray-700">Twitter / X Handle</label>
                        <input
                            type="text"
                            value={formData.twitter_handle}
                            onChange={(e) => handleChange('twitter_handle', e.target.value)}
                            className="w-full p-2.5 rounded-xl border border-gray-200"
                            placeholder="@atrbd"
                        />
                        <span className="text-[10px] text-gray-400">Used for twitter:site and twitter:creator tags</span>
                    </div>
                </div>

                {/* Verification & Analytics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="font-bold text-gray-700">Google Search Console Verification</label>
                        <input
                            type="text"
                            value={formData.google_site_verification}
                            onChange={(e) => handleChange('google_site_verification', e.target.value)}
                            className="w-full p-2.5 rounded-xl border border-gray-200 font-mono text-[11px]"
                            placeholder="google-site-verification token"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="font-bold text-gray-700">Facebook Domain Verification</label>
                        <input
                            type="text"
                            value={formData.facebook_domain_verification}
                            onChange={(e) => handleChange('facebook_domain_verification', e.target.value)}
                            className="w-full p-2.5 rounded-xl border border-gray-200 font-mono text-[11px]"
                            placeholder="gk7meroc71wme4horkvig4upw3zuak"
                        />
                    </div>
                </div>

                <div className="space-y-1">
                    <label className="font-bold text-gray-700">Google Analytics (GA4) / GTM ID</label>
                    <input
                        type="text"
                        value={formData.google_analytics_id}
                        onChange={(e) => handleChange('google_analytics_id', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 font-mono"
                        placeholder="G-XXXXXXXXXX or GTM-XXXXXXX"
                    />
                </div>

                <div className="space-y-1">
                    <label className="font-bold text-gray-700">Custom Header Scripts / HTML (&lt;head&gt;)</label>
                    <textarea
                        rows={3}
                        value={formData.custom_header_scripts}
                        onChange={(e) => handleChange('custom_header_scripts', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 font-mono text-[11px]"
                        placeholder="<!-- Custom verification tags, pixels, or fonts -->"
                    />
                </div>

                <div className="space-y-1">
                    <label className="font-bold text-gray-700">Custom Footer Scripts (&lt;/body&gt;)</label>
                    <textarea
                        rows={3}
                        value={formData.custom_footer_scripts}
                        onChange={(e) => handleChange('custom_footer_scripts', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 font-mono text-[11px]"
                        placeholder="<!-- Live chat widgets, tracking snippets, etc. -->"
                    />
                </div>
            </div>
        </div>
    );
}
