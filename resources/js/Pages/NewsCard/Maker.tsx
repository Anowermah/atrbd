import React, { useEffect, useRef, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import { useLanguage } from '@/Context/LanguageContext';
import { BANGLA_FONT_OPTIONS } from '@/lib/canvasTextHelpers';
import { NewsCardPayload, NewsCardTemplateConfig, renderNewsCardToCanvas } from '@/lib/newsCardRenderer';
import { QRCodeCanvas } from 'qrcode.react';
import {
    Link2, Upload, Sparkles, Type, Heart, Download, Package, Video,
    X, ChevronLeft, ChevronRight, QrCode, Palette, Layers, Loader2, Trash2, Check, Lock, Crown, Share2
} from 'lucide-react';

interface BrandProps {
    org_name?: string;
    logo_url?: string;
    sponsor_ad_image_url?: string;
    primary_color?: string;
    highlight_color?: string;
    default_font?: string;
    default_ratio?: '4:5' | '1:1';
}

interface MakerProps {
    templates: NewsCardTemplateConfig[];
    selectedTemplateId: number;
    brand: BrandProps | null;
    favoriteIds: number[];
    guestQuota: { used: number; limit: number; isAuthenticated: boolean };
    hasActivePro?: boolean;
    freeCardsRemaining?: number | null;
}

function TemplatePreviewCard({
    template,
    payload,
    isFavorite,
    canUsePro,
    onToggleFavorite,
    onSelect,
}: {
    template: NewsCardTemplateConfig;
    payload: NewsCardPayload;
    isFavorite: boolean;
    canUsePro: boolean;
    onToggleFavorite: (id: number) => void;
    onSelect: () => void;
}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const isLocked = Boolean(template.is_premium) && !canUsePro;

    useEffect(() => {
        if (canvasRef.current) {
            renderNewsCardToCanvas(canvasRef.current, template, payload);
        }
    }, [template, payload]);

    return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col">
            <div onClick={onSelect} className="cursor-pointer bg-slate-100 relative group">
                <canvas ref={canvasRef} className="w-full h-auto block" />
                {template.is_premium && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shadow-sm">
                        <Lock className="w-2.5 h-2.5" /> PRO
                    </span>
                )}
                <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-extrabold shadow-md">
                        {isLocked ? 'প্রিভিউ / PRO আনলক' : 'বড় করে দেখুন / ডাউনলোড'}
                    </span>
                </div>
            </div>
            <div className="p-3 flex items-center justify-between gap-2 border-t border-slate-100">
                <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{template.name_bn || template.name}</p>
                    <p className="text-[10px] text-slate-500 uppercase">
                        {template.category}{template.is_premium ? ' · PRO' : ''}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => onToggleFavorite(template.id)}
                    className={`p-1.5 rounded-lg border transition-colors ${
                        isFavorite ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-slate-200 text-slate-400 hover:text-rose-500'
                    }`}
                    title="Favorite"
                >
                    <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500' : ''}`} />
                </button>
            </div>
        </div>
    );
}

function getCsrfToken(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

export default function NewsCardMaker({
    templates,
    brand,
    favoriteIds: initialFavs,
    guestQuota,
    hasActivePro = false,
    freeCardsRemaining = null,
}: MakerProps) {
    const { language } = useLanguage();
    const { auth, platform_settings } = usePage().props as any;
    const isProOrAdmin = Boolean(hasActivePro || auth?.user?.is_pro || auth?.user?.role === 'admin' || auth?.user?.role === 'super_admin');
    const freeWatermarkEnabled = platform_settings?.enable_free_watermark !== false;
    const freeWatermarkText = (platform_settings?.free_watermark_text || 'atrbd.com') as string;
    const proRatiosEnabled = platform_settings?.news_card_pro_ratios_enabled !== false;
    const top10Enabled = platform_settings?.news_card_top10_enabled !== false;
    const photoEffectsEnabled = platform_settings?.news_card_photo_effects_enabled !== false;

    const [step, setStep] = useState<1 | 2>(1);
    const [articleUrl, setArticleUrl] = useState('');
    const [isFetchingUrl, setIsFetchingUrl] = useState(false);
    const [urlError, setUrlError] = useState('');

    const [headline, setHeadline] = useState(() => {
        if (typeof window !== 'undefined') {
            const p = new URLSearchParams(window.location.search).get('headline');
            if (p && p.trim()) return p.trim();
        }
        return 'বাংলাদেশে *ডিজিটাল* ফটো কার্ড তৈরিতে নতুন মাইলফলক';
    });
    const [subtitle, setSubtitle] = useState('যেকোনো খবরের লিংক পেস্ট করেই ১ ক্লিকে তৈরি করুন আকর্ষণীয় নিউজ ফটো কার্ড');
    const [aiHeadlineLoading, setAiHeadlineLoading] = useState(false);
    const [aiHeadlineSuggestions, setAiHeadlineSuggestions] = useState<{ headline: string; subtitle: string }[]>([]);
    const [aiHeadlineError, setAiHeadlineError] = useState('');
    const [categoryBadge, setCategoryBadge] = useState('জাতীয়');
    const [orgName, setOrgName] = useState(brand?.org_name || 'ATRBD News');
    const [qrLink, setQrLink] = useState('');
    const [ratio, setRatio] = useState<'4:5' | '1:1' | '16:9' | '9:16'>(brand?.default_ratio || '4:5');
    const [photoEffect, setPhotoEffect] = useState<'none' | 'blur_backdrop' | 'bw_dramatic'>('none');
    const [fontFamily, setFontFamily] = useState(brand?.default_font || 'Hind Siliguri');
    const [primaryColor, setPrimaryColor] = useState(brand?.primary_color || '#d32f2f');
    const [highlightColor, setHighlightColor] = useState(brand?.highlight_color || '#facc15');
    const [useBrandColors, setUseBrandColors] = useState(Boolean(brand));
    const [moduleType, setModuleType] = useState<NewsCardPayload['moduleType']>('standard');
    const [moduleData, setModuleData] = useState({
        quoteAuthor: '',
        pollOptionA: '👍 সমর্থন করি',
        pollOptionB: '👎 সমর্থন করি না',
        scoreLeft: 'বাংলাদেশ: ২৫০/৪',
        scoreRight: 'প্রতিপক্ষ: ১৮০/১০',
        talkshowGuest: '',
        talkshowTime: 'রাত ১০টা',
        top10Items: '',
    });

    const [photos, setPhotos] = useState<HTMLImageElement[]>([]);
    const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
    const [sponsorAdImg, setSponsorAdImg] = useState<HTMLImageElement | null>(null);
    const [favoriteIds, setFavoriteIds] = useState<number[]>(initialFavs);
    const [designFilter, setDesignFilter] = useState<'all' | 'favorites' | 'no_photo'>('all');
    const [modalIndex, setModalIndex] = useState<number | null>(null);
    const [guestUsed, setGuestUsed] = useState(guestQuota.used);
    const [freeCardsLeft, setFreeCardsLeft] = useState<number | null>(freeCardsRemaining ?? null);
    const [isZipDownloading, setIsZipDownloading] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');

    const qrBoxRef = useRef<HTMLDivElement | null>(null);
    const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const [qrCanvasEl, setQrCanvasEl] = useState<HTMLCanvasElement | null>(null);

    useEffect(() => {
        if (brand?.logo_url) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => setLogoImg(img);
            img.src = brand.logo_url;
        }
        if (brand?.sponsor_ad_image_url) {
            const adImg = new Image();
            adImg.crossOrigin = 'anonymous';
            adImg.onload = () => setSponsorAdImg(adImg);
            adImg.src = brand.sponsor_ad_image_url;
        }
    }, [brand?.logo_url, brand?.sponsor_ad_image_url]);

    useEffect(() => {
        if (!qrLink.trim()) {
            setQrCanvasEl(null);
            return;
        }
        const timer = setTimeout(() => {
            const el = qrBoxRef.current?.querySelector('canvas') as HTMLCanvasElement | null;
            setQrCanvasEl(el);
        }, 80);
        return () => clearTimeout(timer);
    }, [qrLink]);

    const payload: NewsCardPayload = {
        headline,
        subtitle,
        categoryBadge,
        orgName,
        logoImg,
        sponsorAdImg,
        photos,
        ratio,
        photoEffect,
        fontFamily,
        primaryColor,
        highlightColor,
        useBrandColors,
        moduleType,
        moduleData,
        showDate: true,
        showWatermark: freeWatermarkEnabled && !isProOrAdmin,
        watermarkText: freeWatermarkText,
        qrCanvas: qrCanvasEl,
    };

    const handleAiHeadlineSuggest = async () => {
        const sourceText = `${headline} ${subtitle}`.trim();
        if (sourceText.length < 6) {
            setAiHeadlineError('AI সাজেশনের জন্য আগে অন্তত একটি ছোট বিষয় বা শিরোনাম লিখুন।');
            return;
        }
        setAiHeadlineLoading(true);
        setAiHeadlineError('');
        try {
            const resp = await fetch('/api/ai/headline', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    news_text: sourceText,
                    style: moduleType === 'breaking' ? 'breaking' : 'viral',
                }),
            });
            const data = await resp.json();
            if (!resp.ok || !data.success) {
                setAiHeadlineError(data.message || 'AI হেডলাইন তৈরি করা যায়নি।');
            } else {
                setAiHeadlineSuggestions(Array.isArray(data.items) ? data.items : []);
            }
        } catch {
            setAiHeadlineError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
        } finally {
            setAiHeadlineLoading(false);
        }
    };

    const loadImageSafe = (src: string): Promise<HTMLImageElement | null> => {
        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });
    };

    const handleFetchUrl = async () => {
        if (!articleUrl.trim()) return;
        setIsFetchingUrl(true);
        setUrlError('');
        try {
            const resp = await fetch('/api/news-card/fetch-url', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({ url: articleUrl.trim() }),
            });
            const data = await resp.json();
            if (!resp.ok || !data.success) {
                setUrlError(data.error || 'নিউজ তথ্য আনতে সমস্যা হয়েছে');
                return;
            }
            if (data.title) setHeadline(data.title);
            if (data.subtitle) setSubtitle(data.subtitle);
            if (data.site_name && !brand?.org_name) setOrgName(data.site_name);
            setQrLink(articleUrl.trim());

            if (Array.isArray(data.images) && data.images.length > 0) {
                const loaded: HTMLImageElement[] = [];
                for (const imgUrl of data.images.slice(0, 4)) {
                    const proxied = `/api/news-card/image-proxy?url=${encodeURIComponent(imgUrl)}`;
                    const loadedImg = await loadImageSafe(proxied);
                    if (loadedImg) loaded.push(loadedImg);
                }
                if (loaded.length > 0) {
                    setPhotos(loaded);
                }
            }
            setStatusMsg(language === 'bn' ? 'নিউজ লিংক থেকে তথ্য যুক্ত হয়েছে!' : 'Imported from article URL!');
        } catch {
            setUrlError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে');
        } finally {
            setIsFetchingUrl(false);
        }
    };

    const handlePhotoUpload = async (files: FileList | null) => {
        if (!files) return;
        const incoming: HTMLImageElement[] = [];
        for (const file of Array.from(files).slice(0, 4 - photos.length)) {
            const url = URL.createObjectURL(file);
            const img = await loadImageSafe(url);
            if (img) incoming.push(img);
        }
        if (incoming.length > 0) {
            setPhotos((prev) => [...prev, ...incoming].slice(0, 4));
        }
    };

    const handleToggleFavorite = async (templateId: number) => {
        if (!guestQuota.isAuthenticated) {
            toast.warning(language === 'bn' ? 'পছন্দের তালিকায় রাখতে লগইন করুন।' : 'Please log in to save favorites.');
            return;
        }
        const resp = await fetch('/api/news-card/favorite', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({ template_id: templateId }),
        });
        const data = await resp.json();
        if (data.success && Array.isArray(data.favoriteIds)) {
            setFavoriteIds(data.favoriteIds);
        }
    };

    const filteredTemplates = templates.filter((tpl) => {
        if (designFilter === 'favorites') return favoriteIds.includes(tpl.id);
        if (designFilter === 'no_photo') return tpl.is_no_photo;
        return true;
    });

    useEffect(() => {
        if (modalIndex !== null && modalCanvasRef.current && filteredTemplates[modalIndex]) {
            renderNewsCardToCanvas(modalCanvasRef.current, filteredTemplates[modalIndex], payload);
        }
    }, [modalIndex, filteredTemplates, payload]);

    const handleDownloadSingle = async (tpl: NewsCardTemplateConfig) => {
        if (tpl.is_premium && !isProOrAdmin) {
            setStatusMsg(language === 'bn' ? 'এই PRO ডিজাইনটি ব্যবহার করতে আপনার প্রিমিয়াম (PRO) প্ল্যান প্রয়োজন।' : 'PRO plan required for this template.');
            return;
        }
        if (!guestQuota.isAuthenticated && guestUsed >= guestQuota.limit) {
            setStatusMsg(language === 'bn' ? 'গেস্ট হিসেবে ২টি ফ্রি কার্ড শেষ হয়েছে। আনলিমিটেড ডাউনলোডের জন্য লগইন করুন।' : 'Guest limit reached (2 cards). Please log in.');
            return;
        }
        if (guestQuota.isAuthenticated && !isProOrAdmin && freeCardsLeft !== null && freeCardsLeft <= 0) {
            setStatusMsg(language === 'bn' ? 'আপনার ফ্রি নিউজ কার্ড কোটা শেষ হয়ে গেছে। আনলিমিটেড কার্ড তৈরি করতে PRO প্ল্যান নিন।' : 'Free news card quota exhausted. Upgrade to PRO.');
            return;
        }

        const offscreen = document.createElement('canvas');
        renderNewsCardToCanvas(offscreen, tpl, payload);
        const dataUrl = offscreen.toDataURL('image/png', 1.0);

        const resp = await fetch('/api/news-card/save', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({
                template_id: tpl.id,
                headline,
                subtitle,
                category_badge: categoryBadge,
                qr_link: qrLink,
                module_type: moduleType,
                module_data: moduleData,
                rendered_base64: dataUrl,
            }),
        });
        const res = await resp.json().catch(() => ({}));
        if (!resp.ok || !res.success) {
            setStatusMsg(res.message || 'ডাউনলোডে সমস্যা হয়েছে');
            return;
        }
        if (typeof res.guest_used === 'number') setGuestUsed(res.guest_used);
        if (typeof res.free_cards_remaining === 'number') setFreeCardsLeft(res.free_cards_remaining);

        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `atrbd-news-${tpl.slug}.png`;
        a.click();
    };

    const handleBulkZipDownload = async () => {
        if (!guestQuota.isAuthenticated) {
            router.visit('/login?redirect=/news-card/maker');
            return;
        }
        const eligibleTemplates = isProOrAdmin ? filteredTemplates : filteredTemplates.filter((t) => !t.is_premium);
        if (eligibleTemplates.length === 0) {
            setStatusMsg('বাল্ক ZIP ডাউনলোডের জন্য কোনো ফ্রি টেমপ্লেট নেই — PRO প্ল্যান আনলক করুন।');
            return;
        }
        if (!isProOrAdmin && freeCardsLeft !== null && freeCardsLeft <= 0) {
            setStatusMsg('আপনার ফ্রি নিউজ কার্ড কোটা শেষ হয়ে গেছে। আনলিমিটেড ডাউনলোডের জন্য PRO প্ল্যান নিন।');
            return;
        }
        setIsZipDownloading(true);
        try {
            const chosen = eligibleTemplates.slice(0, 8);
            const batch = chosen.map((tpl) => {
                const c = document.createElement('canvas');
                renderNewsCardToCanvas(c, tpl, payload);
                return {
                    filename: `${tpl.slug}.png`,
                    data_url: c.toDataURL('image/png', 0.95),
                };
            });

            const resp = await fetch('/api/news-card/download-zip', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    cards: batch,
                    template_ids: chosen.map((t) => t.id),
                }),
            });
            if (!resp.ok) {
                const err = await resp.json().catch(() => ({}));
                setStatusMsg(err?.message || 'ZIP ডাউনলোড করা যায়নি।');
                return;
            }
            const blob = await resp.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'atrbd-news-cards.zip';
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setIsZipDownloading(false);
        }
    };

    const activeModalTemplate = modalIndex !== null ? filteredTemplates[modalIndex] : null;

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'নিউজ কার্ড মেকার স্টুডিও' : 'News Card Maker Studio'} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                        {language === 'bn' ? 'লাইভ নিউজ কার্ড মেকার স্টুডিও' : 'Live News Card Maker Studio'}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {language === 'bn'
                            ? 'শিরোনাম, ছবি ও ব্র্যান্ড লোগো বসিয়ে মুহূর্তেই HD নিউজ ফটো কার্ড ডিজাইন ও ডাউনলোড করুন।'
                            : 'Paste a news URL or type a headline to create branded HD news photo cards.'}
                    </p>
                </div>
                {/* Top Step Bar */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setStep(1)}
                            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                                step === 1 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            ১. {language === 'bn' ? 'লেখা ও ছবি' : 'Content & Photos'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setStep(2)}
                            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                                step === 2 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            ২. {language === 'bn' ? `ডিজাইন গ্যালারি (${filteredTemplates.length})` : `Designs (${filteredTemplates.length})`}
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        {isProOrAdmin ? (
                            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold inline-flex items-center gap-1">
                                <Crown className="w-3.5 h-3.5" /> PRO আনলিমিটেড
                            </span>
                        ) : guestQuota.isAuthenticated && freeCardsLeft !== null ? (
                            <Link
                                href="/pricing"
                                className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold hover:bg-amber-100"
                            >
                                ফ্রি কার্ড বাকি: {freeCardsLeft}টি · PRO নিন
                            </Link>
                        ) : (
                            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                                {language === 'bn' ? `ফ্রি কোটা: ${guestUsed}/${guestQuota.limit}` : `Guest: ${guestUsed}/${guestQuota.limit}`}
                            </span>
                        )}
                        <Link href="/news-card/setup" className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1">
                            <Palette className="w-3.5 h-3.5 text-brand-600" />
                            <span>{language === 'bn' ? 'ব্র্যান্ড' : 'Brand'}</span>
                        </Link>
                        <Link href="/news-card/my-cards" className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50">
                            {language === 'bn' ? 'সেভড কার্ড' : 'My Cards'}
                        </Link>
                    </div>
                </div>

                {statusMsg && (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                        <span>{statusMsg}</span>
                        <div className="flex items-center gap-2">
                            {(statusMsg.includes('PRO') || statusMsg.includes('কোটা') || statusMsg.includes('প্রিমিয়াম')) && (
                                <Link href="/pricing" className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-black">
                                    PRO প্ল্যান দেখুন
                                </Link>
                            )}
                            <button type="button" onClick={() => setStatusMsg('')}><X className="w-4 h-4" /></button>
                        </div>
                    </div>
                )}

                {step === 1 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* Left Input Panel */}
                        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
                            {/* URL Auto-Import */}
                            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 space-y-2.5">
                                <label className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                                    <Link2 className="w-4 h-4 text-indigo-600" />
                                    <span>{language === 'bn' ? 'নিউজ লিংক পেস্ট করুন (অটো-ইমপোর্ট)' : 'Auto-Import from News URL'}</span>
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="url"
                                        value={articleUrl}
                                        onChange={(e) => setArticleUrl(e.target.value)}
                                        placeholder="https://example.com/news/123"
                                        className="flex-1 rounded-xl border-indigo-200 text-xs bg-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleFetchUrl}
                                        disabled={isFetchingUrl}
                                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                                    >
                                        {isFetchingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        <span>{language === 'bn' ? 'আনুন' : 'Fetch'}</span>
                                    </button>
                                </div>
                                {urlError && <p className="text-[11px] text-red-600 font-semibold">{urlError}</p>}
                            </div>

                            {/* Headline & Subtitle */}
                            <div className="space-y-3">
                                <div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                        <label className="text-xs font-bold text-slate-700">
                                            {language === 'bn' ? 'মূল শিরোনাম (*শব্দ* লিখলে হাইলাইট হবে)' : 'Headline (*word* highlights)'}
                                        </label>
                                        <button
                                            type="button"
                                            onClick={handleAiHeadlineSuggest}
                                            disabled={aiHeadlineLoading}
                                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold transition-colors disabled:opacity-50"
                                        >
                                            {aiHeadlineLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-emerald-600" />}
                                            <span>{aiHeadlineLoading ? 'AI লিখছে...' : '✨ AI হেডলাইন সাজেশন'}</span>
                                        </button>
                                    </div>
                                    <textarea
                                        rows={2}
                                        value={headline}
                                        onChange={(e) => setHeadline(e.target.value)}
                                        className="w-full rounded-xl border-slate-200 text-sm font-bold"
                                    />
                                    {aiHeadlineError && <p className="text-[11px] text-rose-600 font-bold mt-1">{aiHeadlineError}</p>}
                                    {aiHeadlineSuggestions.length > 0 && (
                                        <div className="mt-2 p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                                            <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-900">
                                                <span>AI প্রস্তাবিত শিরোনাম (ক্লিক করে বসান):</span>
                                                <button type="button" onClick={() => setAiHeadlineSuggestions([])} className="text-slate-400 hover:text-slate-700">
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            {aiHeadlineSuggestions.map((s, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => {
                                                        setHeadline(s.headline);
                                                        if (s.subtitle) setSubtitle(s.subtitle);
                                                        setAiHeadlineSuggestions([]);
                                                    }}
                                                    className="w-full text-left p-2 rounded-xl bg-white hover:bg-emerald-100/60 border border-emerald-100 transition-colors"
                                                >
                                                    <div className="text-xs font-extrabold text-slate-900">{s.headline}</div>
                                                    {s.subtitle && <div className="text-[11px] text-slate-500 mt-0.5">{s.subtitle}</div>}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-bold text-slate-700 block mb-1">
                                            {language === 'bn' ? 'উপ-শিরোনাম (ঐচ্ছিক)' : 'Subtitle'}
                                        </label>
                                        <input
                                            type="text"
                                            value={subtitle}
                                            onChange={(e) => setSubtitle(e.target.value)}
                                            className="w-full rounded-xl border-slate-200 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-700 block mb-1">
                                            {language === 'bn' ? 'ক্যাটাগরি ব্যাজ' : 'Category Badge'}
                                        </label>
                                        <input
                                            type="text"
                                            value={categoryBadge}
                                            onChange={(e) => setCategoryBadge(e.target.value)}
                                            className="w-full rounded-xl border-slate-200 text-xs"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Photos (Up to 4) */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-700">
                                        {language === 'bn' ? `খবরের ছবি (সর্বোচ্চ ৪টি) — ${photos.length}/4` : `Photos (Max 4) — ${photos.length}/4`}
                                    </label>
                                    {photos.length < 4 && (
                                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" />
                                            <span>{language === 'bn' ? 'ছবি যোগ করুন' : 'Add Photos'}</span>
                                            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => handlePhotoUpload(e.target.files)} />
                                        </label>
                                    )}
                                </div>
                                {photos.length > 0 && (
                                    <div className="grid grid-cols-4 gap-2">
                                        {photos.map((p, idx) => (
                                            <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                                                <img src={p.src} alt={`আপলোডকৃত নিউজ ছবি ${idx + 1}`} className="w-full h-full object-cover" />
                                                <button
                                                    type="button"
                                                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                                                    className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Card Module Selector */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-700 block">
                                    {language === 'bn' ? 'কার্ডের ধরন / মডিউল' : 'Card Module'}
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {([
                                        { id: 'standard', label: 'সাধারণ' },
                                        { id: 'breaking', label: 'ব্রেকিং নিউজ' },
                                        { id: 'quote', label: 'উক্তি' },
                                        { id: 'obituary', label: 'শোক সংবাদ' },
                                        { id: 'poll', label: 'পোল' },
                                        { id: 'score', label: 'স্কোর/ভোট' },
                                        { id: 'talkshow', label: 'টকশো' },
                                        ...(top10Enabled ? [{ id: 'top10', label: '📰 রাতের টপ-১০' }] : []),
                                    ] as { id: NewsCardPayload['moduleType']; label: string }[]).map((m) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => setModuleType(m.id)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                                moduleType === m.id ? 'bg-brand-600 text-white border-brand-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                                            }`}
                                        >
                                            {m.label}
                                        </button>
                                    ))}
                                </div>

                                {moduleType === 'quote' && (
                                    <input
                                        type="text"
                                        placeholder="বক্তার নাম..."
                                        value={moduleData.quoteAuthor}
                                        onChange={(e) => setModuleData({ ...moduleData, quoteAuthor: e.target.value })}
                                        className="w-full rounded-xl border-slate-200 text-xs mt-2"
                                    />
                                )}
                                {moduleType === 'poll' && (
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <input type="text" value={moduleData.pollOptionA} onChange={(e) => setModuleData({ ...moduleData, pollOptionA: e.target.value })} className="rounded-xl border-slate-200 text-xs" />
                                        <input type="text" value={moduleData.pollOptionB} onChange={(e) => setModuleData({ ...moduleData, pollOptionB: e.target.value })} className="rounded-xl border-slate-200 text-xs" />
                                    </div>
                                )}
                                {moduleType === 'score' && (
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <input type="text" value={moduleData.scoreLeft} onChange={(e) => setModuleData({ ...moduleData, scoreLeft: e.target.value })} className="rounded-xl border-slate-200 text-xs" />
                                        <input type="text" value={moduleData.scoreRight} onChange={(e) => setModuleData({ ...moduleData, scoreRight: e.target.value })} className="rounded-xl border-slate-200 text-xs" />
                                    </div>
                                )}
                                {moduleType === 'talkshow' && (
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <input type="text" placeholder="অতিথির নাম..." value={moduleData.talkshowGuest} onChange={(e) => setModuleData({ ...moduleData, talkshowGuest: e.target.value })} className="rounded-xl border-slate-200 text-xs" />
                                        <input type="text" placeholder="সময়..." value={moduleData.talkshowTime} onChange={(e) => setModuleData({ ...moduleData, talkshowTime: e.target.value })} className="rounded-xl border-slate-200 text-xs" />
                                    </div>
                                )}
                                {moduleType === 'top10' && (
                                    <div className="mt-2 space-y-1">
                                        <label className="text-[11px] font-bold text-slate-600 block">প্রতি লাইনে ১টি শিরোনাম লিখুন (সর্বোচ্চ ১০টি):</label>
                                        <textarea
                                            rows={5}
                                            value={moduleData.top10Items}
                                            onChange={(e) => setModuleData({ ...moduleData, top10Items: e.target.value })}
                                            placeholder={'১ম শিরোনাম...\n২য় শিরোনাম...\n৩য় শিরোনাম...'}
                                            className="w-full rounded-xl border-slate-200 text-xs"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Org, QR, Size, Font & Colors */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                                <div>
                                    <label className="text-[11px] font-bold text-slate-700 block mb-1">প্রতিষ্ঠানের নাম</label>
                                    <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1 mb-1">
                                        <QrCode className="w-3.5 h-3.5 text-brand-600" />
                                        <span>QR লিংক (ঐচ্ছিক)</span>
                                    </label>
                                    <input type="url" value={qrLink} onChange={(e) => setQrLink(e.target.value)} placeholder="https://..." className="w-full rounded-xl border-slate-200 text-xs" />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1 mb-1">
                                        <Type className="w-3.5 h-3.5 text-brand-600" />
                                        <span>বাংলা ফন্ট</span>
                                    </label>
                                    <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs font-semibold">
                                        {BANGLA_FONT_OPTIONS.map((f) => (
                                            <option key={f.id} value={f.id}>{f.labelBn}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-slate-700 block mb-1">সাইজ রেশিও</label>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        <button type="button" onClick={() => setRatio('4:5')} className={`py-1.5 rounded-xl border text-[11px] font-bold ${ratio === '4:5' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200'}`}>4:5 ফেসবুক</button>
                                        <button type="button" onClick={() => setRatio('1:1')} className={`py-1.5 rounded-xl border text-[11px] font-bold ${ratio === '1:1' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200'}`}>1:1 স্কয়ার</button>
                                        {proRatiosEnabled && (
                                            <>
                                                <button type="button" onClick={() => setRatio('16:9')} className={`py-1.5 rounded-xl border text-[11px] font-bold ${ratio === '16:9' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200'}`}>16:9 ইউটিউব</button>
                                                <button type="button" onClick={() => setRatio('9:16')} className={`py-1.5 rounded-xl border text-[11px] font-bold ${ratio === '9:16' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200'}`}>9:16 রিলস</button>
                                            </>
                                        )}
                                    </div>
                                </div>
                                {photoEffectsEnabled && (
                                    <div className="sm:col-span-2">
                                        <label className="text-[11px] font-bold text-slate-700 block mb-1">প্রো ছবি ইফেক্ট (ব্যাকড্রপ)</label>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            {([
                                                { id: 'none', label: 'স্বাভাবিক' },
                                                { id: 'blur_backdrop', label: '✨ প্রো ব্লার ব্যাকড্রপ' },
                                                { id: 'bw_dramatic', label: '🖤 সাদাকালো ড্রামাটিক' },
                                            ] as const).map((ef) => (
                                                <button
                                                    key={ef.id}
                                                    type="button"
                                                    onClick={() => setPhotoEffect(ef.id)}
                                                    className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold ${
                                                        photoEffect === ef.id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600'
                                                    }`}
                                                >
                                                    {ef.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-4 pt-1">
                                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input type="checkbox" checked={useBrandColors} onChange={(e) => setUseBrandColors(e.target.checked)} className="rounded text-brand-600" />
                                    <span>কাস্টম ব্র্যান্ড কালার ব্যবহার করুন</span>
                                </label>
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="font-semibold">প্রাইমারি:</span>
                                    <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-7 h-7 rounded border p-0" />
                                    <span className="font-semibold">হাইলাইট:</span>
                                    <input type="color" value={highlightColor} onChange={(e) => setHighlightColor(e.target.value)} className="w-7 h-7 rounded border p-0" />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2"
                            >
                                <Layers className="w-4 h-4" />
                                <span>{language === 'bn' ? `২. ডিজাইন গ্যালারি দেখুন (${templates.length}টি টেমপ্লেট)` : `View All ${templates.length} Live Designs`}</span>
                            </button>
                        </div>

                        {/* Right Live Quick Preview */}
                        <div className="lg:col-span-5 space-y-3">
                            <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-xs">
                                <p className="text-xs font-extrabold text-slate-800 mb-3 flex items-center gap-1.5">
                                    <Check className="w-4 h-4 text-emerald-600" />
                                    <span>{language === 'bn' ? 'লাইভ প্রিভিউ' : 'Live Preview'}</span>
                                </p>
                                {templates[0] && (
                                    <TemplatePreviewCard
                                        template={templates[0]}
                                        payload={payload}
                                        isFavorite={favoriteIds.includes(templates[0].id)}
                                        canUsePro={isProOrAdmin}
                                        onToggleFavorite={handleToggleFavorite}
                                        onSelect={() => setStep(2)}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    /* STEP 2: Multi-Template Rendered Gallery */
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                {([
                                    { id: 'all', label: 'সব ডিজাইন' },
                                    { id: 'favorites', label: `আমার পছন্দ (${favoriteIds.length})` },
                                    { id: 'no_photo', label: 'ছবি ছাড়া' },
                                ] as const).map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setDesignFilter(tab.id)}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                                            designFilter === tab.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-2">
                                <Link
                                    href={`/news-card/video?headline=${encodeURIComponent(headline)}`}
                                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
                                >
                                    <Video className="w-4 h-4" />
                                    <span>এই খবরের রিল ভিডিও বানান</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleBulkZipDownload}
                                    disabled={isZipDownloading}
                                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                                >
                                    {isZipDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Package className="w-4 h-4" />}
                                    <span>সব ডাউনলোড (ZIP)</span>
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                            {filteredTemplates.map((tpl, idx) => (
                                <TemplatePreviewCard
                                    key={tpl.id}
                                    template={tpl}
                                    payload={payload}
                                    isFavorite={favoriteIds.includes(tpl.id)}
                                    canUsePro={isProOrAdmin}
                                    onToggleFavorite={handleToggleFavorite}
                                    onSelect={() => setModalIndex(idx)}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Hidden QR Canvas Source */}
                {qrLink.trim() && (
                    <div ref={qrBoxRef} className="hidden" aria-hidden="true">
                        <QRCodeCanvas value={qrLink.trim()} size={256} includeMargin />
                    </div>
                )}

                {/* Fullscreen Swipeable Carousel Modal */}
                {activeModalTemplate && modalIndex !== null && (
                    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl">
                            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                                <span className="text-xs font-extrabold text-slate-900">
                                    {activeModalTemplate.name_bn || activeModalTemplate.name} ({modalIndex + 1} / {filteredTemplates.length})
                                </span>
                                <button type="button" onClick={() => setModalIndex(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="bg-slate-900 relative flex items-center justify-center p-4">
                                <button
                                    type="button"
                                    onClick={() => setModalIndex((modalIndex - 1 + filteredTemplates.length) % filteredTemplates.length)}
                                    className="absolute left-3 p-2 rounded-full bg-white/90 text-slate-900 shadow"
                                >
                                    <ChevronLeft className="w-5 h-5" />
                                </button>
                                <canvas ref={modalCanvasRef} className="max-h-[60vh] w-auto rounded-xl shadow-lg" />
                                <button
                                    type="button"
                                    onClick={() => setModalIndex((modalIndex + 1) % filteredTemplates.length)}
                                    className="absolute right-3 p-2 rounded-full bg-white/90 text-slate-900 shadow"
                                >
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="p-4 flex items-center gap-2">
                                {activeModalTemplate.is_premium && !isProOrAdmin ? (
                                    <Link
                                        href="/pricing"
                                        className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5"
                                    >
                                        <Lock className="w-4 h-4" />
                                        <span>PRO প্ল্যান দিয়ে আনলক করুন</span>
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadSingle(activeModalTemplate)}
                                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                                    >
                                        <Download className="w-4 h-4" />
                                        <span>ডাউনলোড (PNG)</span>
                                    </button>
                                )}
                                <Link
                                    href={`/social-automation?tab=compose&title=${encodeURIComponent(headline.replace(/\*/g, ''))}&caption=${encodeURIComponent(`${headline.replace(/\*/g, '')}\n\n${subtitle}`)}`}
                                    className="px-3.5 py-2.5 rounded-xl emerald-gradient text-white text-xs font-extrabold flex items-center gap-1.5"
                                    title="ফেসবুক পেজে পোস্ট বা শিডিউল করুন"
                                >
                                    <Share2 className="w-4 h-4" />
                                    <span>অটো-পোস্ট</span>
                                </Link>
                                <Link
                                    href={`/news-card/video?headline=${encodeURIComponent(headline)}`}
                                    className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
                                >
                                    <Video className="w-4 h-4" />
                                    <span>রিল</span>
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
                <AdSlot slot="news_card_panel" className="my-2" />
            </div>
        </MainLayout>
    );
}
