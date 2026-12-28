import React, { useMemo, useState } from 'react';
import {
    CalendarClock,
    Check,
    Copy,
    Download,
    ExternalLink,
    Image as ImageIcon,
    RefreshCw,
    Send,
    Sparkles,
    AlertCircle,
} from 'lucide-react';

function FacebookIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
            <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047v-2.66c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971h-1.513c-1.491 0-1.956.931-1.956 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
        </svg>
    );
}

function YouTubeIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
    );
}

function LinkedInIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

export interface PromoPreset {
    key: string;
    label_bn: string;
    path: string;
    theme: string;
    badge: string;
    headline: string;
    subtitle: string;
    bullets: string[];
    cta_text: string;
}

export interface PromoTheme {
    id: string;
    name_bn: string;
    bg_start: string;
    bg_end: string;
    accent: string;
}

export interface ConnectedSocialTarget {
    id: number;
    platform: string;
    account_name: string;
    username?: string | null;
    author_urn?: string;
}

interface PromoCardResult {
    ok: boolean;
    url: string | null;
    format: string;
    width: number;
    height: number;
    error: string | null;
}

function getCsrfToken(): string {
    return (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
}

export default function PromoStudioTab({
    presets = [],
    themes = [],
    connectedTargets = [],
    linkedinConfigured = false,
    linkedinCallbackUrl = '',
}: {
    presets?: PromoPreset[];
    themes?: PromoTheme[];
    connectedTargets?: ConnectedSocialTarget[];
    linkedinConfigured?: boolean;
    linkedinCallbackUrl?: string;
}) {
    const [featureKey, setFeatureKey] = useState<string>(presets[0]?.key || 'photo_frames');
    const [customTopic, setCustomTopic] = useState('');
    const [tone, setTone] = useState<'engaging' | 'informative' | 'professional'>('engaging');
    const [language, setLanguage] = useState<'bn' | 'en'>('bn');
    const [theme, setTheme] = useState<string>(presets[0]?.theme || 'emerald_pro');

    const [generating, setGenerating] = useState(false);
    const [rerendering, setRerendering] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [activeChannel, setActiveChannel] = useState<'facebook' | 'youtube' | 'linkedin'>('facebook');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [notice, setNotice] = useState<{ ok: boolean; text: string; details?: { channel: string; ok: boolean; message: string }[] } | null>(null);

    // Editable card copy
    const [badge, setBadge] = useState('');
    const [headline, setHeadline] = useState('');
    const [subtitle, setSubtitle] = useState('');
    const [bullets, setBullets] = useState<string[]>(['', '', '']);
    const [ctaText, setCtaText] = useState('');
    const [displayUrl, setDisplayUrl] = useState('atrbd.com');
    const [engineUsed, setEngineUsed] = useState<string | null>(null);

    // Platform captions
    const [fbCaption, setFbCaption] = useState('');
    const [fbFirstComment, setFbFirstComment] = useState('');
    const [ytTitle, setYtTitle] = useState('');
    const [ytDesc, setYtDesc] = useState('');
    const [ytTags, setYtTags] = useState('');
    const [ytScript, setYtScript] = useState('');
    const [liPost, setLiPost] = useState('');

    // Rendered PNG cards
    const [cards, setCards] = useState<Record<string, PromoCardResult>>({});

    // Selected connected targets
    const fbAccounts = useMemo(() => connectedTargets.filter((a) => a.platform === 'facebook_page'), [connectedTargets]);
    const ytAccounts = useMemo(() => connectedTargets.filter((a) => a.platform === 'youtube_channel'), [connectedTargets]);
    const liAccounts = useMemo(() => connectedTargets.filter((a) => a.platform === 'linkedin'), [connectedTargets]);

    const [selectedFbId, setSelectedFbId] = useState<string>(() => (fbAccounts[0] ? String(fbAccounts[0].id) : ''));
    const [selectedYtId, setSelectedYtId] = useState<string>(() => (ytAccounts[0] ? String(ytAccounts[0].id) : ''));
    const [selectedLiId, setSelectedLiId] = useState<string>(() => (liAccounts[0] ? String(liAccounts[0].id) : ''));
    const [publishMode, setPublishMode] = useState<'now' | 'schedule'>('schedule');
    const [scheduledAt, setScheduledAt] = useState('');

    const copyText = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 1800);
        } catch {
            // Clipboard blocked
        }
    };

    const handleGenerate = async () => {
        setGenerating(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/social-automation/promo/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    feature_key: featureKey,
                    custom_topic: customTopic,
                    tone,
                    language,
                    theme,
                }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok && data.pack) {
                const p = data.pack;
                setBadge(p.badge || '');
                setHeadline(p.headline || '');
                setSubtitle(p.subtitle || '');
                setBullets([p.bullets?.[0] || '', p.bullets?.[1] || '', p.bullets?.[2] || '']);
                setCtaText(p.cta_text || '');
                setDisplayUrl(p.display_url || 'atrbd.com');
                setTheme(p.theme || theme);
                setEngineUsed(p.ai_used ? `AI (${p.engine})` : 'রেডি টেমপ্লেট');

                setFbCaption(p.copy?.facebook?.caption || '');
                setFbFirstComment(p.copy?.facebook?.first_comment || '');
                setYtTitle(p.copy?.youtube?.title || '');
                setYtDesc(p.copy?.youtube?.description || '');
                setYtTags(p.copy?.youtube?.tags || '');
                setYtScript(p.copy?.youtube?.voice_script || '');
                setLiPost(p.copy?.linkedin?.post_text || '');
                setCards(data.cards || {});

                setNotice({ ok: true, text: '৩টি প্ল্যাটফর্মের ডিজাইন ও পোস্টের লেখা সফলভাবে তৈরি হয়েছে!' });
            } else {
                setNotice({ ok: false, text: data?.message || 'প্রমো প্যাক তৈরি করতে ব্যর্থ হয়েছে।' });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setGenerating(false);
        }
    };

    const handleRerender = async () => {
        if (!headline.trim()) return;
        setRerendering(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/social-automation/promo/rerender', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    badge,
                    headline,
                    subtitle,
                    bullets: bullets.filter((b) => b.trim() !== ''),
                    cta_text: ctaText,
                    display_url: displayUrl,
                    theme,
                }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok) {
                setCards(data.cards || {});
                setNotice({ ok: true, text: 'সব ৪টি ডিজাইন নতুন লেখা ও থিমে আপডেট হয়েছে!' });
            } else {
                setNotice({ ok: false, text: 'ডিজাইন রিরেন্ডার ব্যর্থ হয়েছে।' });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setRerendering(false);
        }
    };

    const handlePublishOrSchedule = async () => {
        const targets: any[] = [];
        if (selectedFbId && fbCaption.trim()) {
            targets.push({
                account_id: Number(selectedFbId),
                channel: 'facebook',
                title: headline,
                caption: fbCaption,
                first_comment: fbFirstComment,
                media_url: cards.facebook?.url || '',
            });
        }
        if (selectedYtId && ytTitle.trim()) {
            targets.push({
                account_id: Number(selectedYtId),
                channel: 'youtube',
                title: ytTitle,
                caption: `${ytDesc}\n\n${ytTags ? 'Tags: ' + ytTags : ''}`.trim(),
                media_url: cards.youtube_shorts?.url || '',
            });
        }
        if (selectedLiId && liPost.trim()) {
            targets.push({
                account_id: Number(selectedLiId),
                channel: 'linkedin',
                title: headline,
                caption: liPost,
                media_url: cards.linkedin?.url || '',
            });
        }

        if (targets.length === 0) {
            setNotice({ ok: false, text: 'কমপক্ষে ১টি যুক্ত অ্যাকাউন্ট (Facebook / YouTube / LinkedIn) নির্বাচন করুন।' });
            return;
        }
        if (publishMode === 'schedule' && !scheduledAt) {
            setNotice({ ok: false, text: 'শিডিউল করার জন্য তারিখ ও সময় নির্বাচন করুন।' });
            return;
        }

        setPublishing(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/social-automation/promo/schedule', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    targets,
                    publish_mode: publishMode,
                    scheduled_at: scheduledAt || null,
                }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data) {
                setNotice({ ok: Boolean(data.ok), text: data.message || 'সম্পন্ন হয়েছে।', details: data.results });
            } else {
                setNotice({ ok: false, text: data?.message || 'পাবলিশ/শিডিউল করা যায়নি।' });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setPublishing(false);
        }
    };

    const hasGenerated = Boolean(headline || Object.keys(cards).length > 0);
    const activeCard =
        activeChannel === 'facebook'
            ? cards.facebook
            : activeChannel === 'linkedin'
              ? cards.linkedin
              : cards.youtube;

    return (
        <div className="space-y-5 text-xs">
            {/* Step 1: Feature Picker + Style + Generate */}
            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-50 pb-3">
                    <div>
                        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-brand-600" />
                            <span>ATRBD প্রমো পোস্ট ও ডিজাইন স্টুডিও</span>
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            ১ ক্লিকে Facebook, YouTube (Thumbnail + Shorts) ও LinkedIn-এর জন্য আলাদা সাইজের PNG ডিজাইন ও মার্কেটিং কপি তৈরি করুন।
                        </p>
                    </div>
                    {engineUsed && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
                            ইঞ্জিন: {engineUsed}
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                        <label className="font-bold text-slate-700 block mb-1">প্রচারের ফিচার</label>
                        <select
                            value={featureKey}
                            onChange={(e) => {
                                const nextKey = e.target.value;
                                setFeatureKey(nextKey);
                                const found = presets.find((p) => p.key === nextKey);
                                if (found?.theme) setTheme(found.theme);
                            }}
                            className="w-full rounded-xl border-slate-200 text-xs font-bold"
                        >
                            {presets.map((p) => (
                                <option key={p.key} value={p.key}>
                                    {p.label_bn}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="font-bold text-slate-700 block mb-1">ভাষা</label>
                        <select value={language} onChange={(e) => setLanguage(e.target.value as 'bn' | 'en')} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                            <option value="bn">বাংলা</option>
                            <option value="en">English (LinkedIn ফ্রেন্ডলি)</option>
                        </select>
                    </div>
                    <div>
                        <label className="font-bold text-slate-700 block mb-1">লেখার টোন</label>
                        <select value={tone} onChange={(e) => setTone(e.target.value as any)} className="w-full rounded-xl border-slate-200 text-xs font-bold">
                            <option value="engaging">উৎসাহী ও আকর্ষণীয়</option>
                            <option value="informative">তথ্যমূলক ও শিক্ষামূলক</option>
                            <option value="professional">প্রফেশনাল / বিজনেস</option>
                        </select>
                    </div>
                    <div>
                        <label className="font-bold text-slate-700 block mb-1">কাস্টম টপিক / অফার (ঐচ্ছিক)</label>
                        <input
                            type="text"
                            value={customTopic}
                            onChange={(e) => setCustomTopic(e.target.value)}
                            placeholder="যেমন: ঈদ স্পেশাল ফ্রেম বা নতুন টুল"
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                    </div>
                </div>

                {/* Color Themes */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-600">ডিজাইন থিম:</span>
                        {themes.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setTheme(t.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold transition-all ${
                                    theme === t.id ? 'border-brand-600 bg-emerald-50 text-brand-900 ring-2 ring-brand-500/20' : 'border-slate-200 bg-white text-slate-700'
                                }`}
                            >
                                <span className="w-3.5 h-3.5 rounded-full border border-white shadow-2xs" style={{ background: `linear-gradient(135deg, ${t.bg_start}, ${t.accent})` }} />
                                <span>{t.name_bn}</span>
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        disabled={generating}
                        onClick={handleGenerate}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md active:scale-95 disabled:opacity-60"
                    >
                        <Sparkles className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
                        <span>{generating ? 'তৈরি হচ্ছে...' : 'ডিজাইন ও লেখা তৈরি করুন'}</span>
                    </button>
                </div>

                {notice && (
                    <div className={`p-3 rounded-2xl border text-xs font-bold space-y-1.5 ${notice.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                        <div className="flex items-center gap-2">
                            {notice.ok ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                            <span>{notice.text}</span>
                        </div>
                        {notice.details && (
                            <ul className="pl-6 list-disc text-[11px] font-semibold space-y-0.5">
                                {notice.details.map((d, i) => (
                                    <li key={i} className={d.ok ? 'text-emerald-800' : 'text-rose-700'}>
                                        <strong>{d.channel.toUpperCase()}:</strong> {d.message}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>

            {hasGenerated && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    {/* Left: Design Editor + Platform Preview */}
                    <div className="xl:col-span-5 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                                <ImageIcon className="w-4 h-4 text-brand-600" />
                                <span>ডিজাইন প্রিভিউ ও এডিটর</span>
                            </h4>
                            <button
                                type="button"
                                disabled={rerendering}
                                onClick={handleRerender}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-brand-800 text-[11px] font-extrabold disabled:opacity-50"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${rerendering ? 'animate-spin' : ''}`} />
                                <span>{rerendering ? 'আপডেট হচ্ছে...' : 'ডিজাইন আপডেট করুন'}</span>
                            </button>
                        </div>

                        {activeCard?.url ? (
                            <div className="space-y-2">
                                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                                    <img src={`${activeCard.url}?t=${Date.now()}`} alt={activeCard.format} className="w-full h-auto block" />
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <span className="font-bold text-slate-500">
                                        {activeCard.width}×{activeCard.height} px
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <a href={activeCard.url} download className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-900 text-white font-bold">
                                            <Download className="w-3 h-3" /> PNG ডাউনলোড
                                        </a>
                                        {activeChannel === 'youtube' && cards.youtube_shorts?.url && (
                                            <a href={cards.youtube_shorts.url} download className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-600 text-white font-bold">
                                                <Download className="w-3 h-3" /> Shorts (9:16)
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="p-6 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-slate-500">
                                {activeCard?.error || 'প্রিভিউ তৈরি হয়নি।'}
                            </div>
                        )}

                        <div className="space-y-2.5 pt-2 border-t border-slate-100">
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">কার্ড ব্যাজ</label>
                                <input type="text" value={badge} onChange={(e) => setBadge(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">মূল শিরোনাম</label>
                                <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 block mb-1">সাবটাইটেল</label>
                                <textarea rows={2} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="font-bold text-slate-700 block">৩টি মূল সুবিধা (কার্ডে দেখাবে)</label>
                                {bullets.map((b, idx) => (
                                    <input
                                        key={idx}
                                        type="text"
                                        value={b}
                                        onChange={(e) => setBullets((prev) => prev.map((it, i) => (i === idx ? e.target.value : it)))}
                                        placeholder={`পয়েন্ট ${idx + 1}`}
                                        className="w-full rounded-xl border-slate-200 text-xs"
                                    />
                                ))}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="font-bold text-slate-700 block mb-1">CTA বাটন</label>
                                    <input type="text" value={ctaText} onChange={(e) => setCtaText(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                </div>
                                <div>
                                    <label className="font-bold text-slate-700 block mb-1">লিংক টেক্সট</label>
                                    <input type="text" value={displayUrl} onChange={(e) => setDisplayUrl(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Platform Copy Tabs + Direct Publish/Schedule */}
                    <div className="xl:col-span-7 space-y-4">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => setActiveChannel('facebook')}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border ${activeChannel === 'facebook' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200'}`}
                                >
                                    <FacebookIcon className="w-3.5 h-3.5" /> Facebook
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveChannel('youtube')}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border ${activeChannel === 'youtube' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-200'}`}
                                >
                                    <YouTubeIcon className="w-3.5 h-3.5" /> YouTube & Shorts
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveChannel('linkedin')}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border ${activeChannel === 'linkedin' ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-slate-700 border-slate-200'}`}
                                >
                                    <LinkedInIcon className="w-3.5 h-3.5" /> LinkedIn
                                </button>
                            </div>

                            {activeChannel === 'facebook' && (
                                <div className="space-y-3">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="font-bold text-slate-700">Facebook পোস্টের লেখা</label>
                                            <button type="button" onClick={() => copyText('fb', fbCaption)} className="text-[11px] font-bold text-brand-700 inline-flex items-center gap-1">
                                                {copiedKey === 'fb' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copiedKey === 'fb' ? 'কপি হয়েছে' : 'কপি'}
                                            </button>
                                        </div>
                                        <textarea rows={7} value={fbCaption} onChange={(e) => setFbCaption(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs leading-relaxed" />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">প্রথম কমেন্টের লিংক (রিচ নিরাপদ রাখতে)</label>
                                        <input type="text" value={fbFirstComment} onChange={(e) => setFbFirstComment(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                    </div>
                                </div>
                            )}

                            {activeChannel === 'youtube' && (
                                <div className="space-y-3">
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">YouTube টাইটেল</label>
                                        <input type="text" value={ytTitle} onChange={(e) => setYtTitle(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-bold" />
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="font-bold text-slate-700">ডেসক্রিপশন</label>
                                            <button type="button" onClick={() => copyText('yt', `${ytTitle}\n\n${ytDesc}`)} className="text-[11px] font-bold text-brand-700 inline-flex items-center gap-1">
                                                {copiedKey === 'yt' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copiedKey === 'yt' ? 'কপি হয়েছে' : 'কপি'}
                                            </button>
                                        </div>
                                        <textarea rows={5} value={ytDesc} onChange={(e) => setYtDesc(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs leading-relaxed" />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">SEO ট্যাগ</label>
                                        <input type="text" value={ytTags} onChange={(e) => setYtTags(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">৩০ সেকেন্ডের Shorts ভয়েস স্ক্রিপ্ট</label>
                                        <textarea rows={3} value={ytScript} onChange={(e) => setYtScript(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                    </div>
                                </div>
                            )}

                            {activeChannel === 'linkedin' && (
                                <div className="space-y-3">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="font-bold text-slate-700">LinkedIn পোস্টের লেখা</label>
                                            <button type="button" onClick={() => copyText('li', liPost)} className="text-[11px] font-bold text-brand-700 inline-flex items-center gap-1">
                                                {copiedKey === 'li' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copiedKey === 'li' ? 'কপি হয়েছে' : 'কপি'}
                                            </button>
                                        </div>
                                        <textarea rows={9} value={liPost} onChange={(e) => setLiPost(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs leading-relaxed" />
                                    </div>
                                    {!liAccounts.length && (
                                        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                            <span>সরাসরি অটো-পোস্ট করতে LinkedIn অ্যাকাউন্ট যুক্ত করুন।</span>
                                            {linkedinConfigured ? (
                                                <a href="/admin/social-automation/linkedin/connect" className="px-3 py-1.5 rounded-full bg-sky-700 text-white font-bold inline-flex items-center gap-1">
                                                    <LinkedInIcon className="w-3 h-3" /> LinkedIn কানেক্ট করুন
                                                </a>
                                            ) : (
                                                <span className="font-bold">Overview ট্যাবে LinkedIn Client ID/Secret দিন</span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* One-Click Multi-Platform Publish / Schedule */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3.5">
                            <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                <CalendarClock className="w-4 h-4 text-brand-600" />
                                <span>একসাথে পাবলিশ বা শিডিউল করুন</span>
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                    <label className="font-bold text-slate-600 block mb-1">Facebook Page</label>
                                    <select value={selectedFbId} onChange={(e) => setSelectedFbId(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs">
                                        <option value="">— পাঠাবেন না —</option>
                                        {fbAccounts.map((a) => (
                                            <option key={a.id} value={a.id}>{a.account_name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="font-bold text-slate-600 block mb-1">YouTube Channel</label>
                                    <select value={selectedYtId} onChange={(e) => setSelectedYtId(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs">
                                        <option value="">— পাঠাবেন না —</option>
                                        {ytAccounts.map((a) => (
                                            <option key={a.id} value={a.id}>{a.account_name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="font-bold text-slate-600 block mb-1">LinkedIn Profile/Page</label>
                                    <select value={selectedLiId} onChange={(e) => setSelectedLiId(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs">
                                        <option value="">— পাঠাবেন না —</option>
                                        {liAccounts.map((a) => (
                                            <option key={a.id} value={a.id}>{a.account_name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <select value={publishMode} onChange={(e) => setPublishMode(e.target.value as 'now' | 'schedule')} className="rounded-xl border-slate-200 text-xs font-bold">
                                        <option value="schedule">শিডিউল কিউতে রাখুন</option>
                                        <option value="now">এখনই পাবলিশ করুন</option>
                                    </select>
                                    {publishMode === 'schedule' && (
                                        <input
                                            type="datetime-local"
                                            value={scheduledAt}
                                            onChange={(e) => setScheduledAt(e.target.value)}
                                            className="rounded-xl border-slate-200 text-xs"
                                        />
                                    )}
                                </div>

                                <button
                                    type="button"
                                    disabled={publishing}
                                    onClick={handlePublishOrSchedule}
                                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-md disabled:opacity-50"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>{publishing ? 'প্রসেস হচ্ছে...' : publishMode === 'now' ? 'এখনই পাবলিশ করুন' : 'শিডিউল সেভ করুন'}</span>
                                </button>
                            </div>

                            {linkedinCallbackUrl && !linkedinConfigured && (
                                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                    <ExternalLink className="w-3 h-3" />
                                    LinkedIn OAuth Redirect URI: <code>{linkedinCallbackUrl}</code>
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
