import React, { useState, useRef, useEffect } from 'react';
import PaymentRedirectOverlay from '@/Components/PaymentRedirectOverlay';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import CampaignCard, { CampaignData } from '@/Components/CampaignCard';
import Breadcrumbs from '@/Components/Breadcrumbs';
import AdSlot from '@/Components/AdSlot';
import { useLanguage } from '@/Context/LanguageContext';
import PaymentGatewaySelector, { buildGatewayOptions, GatewayId, resolveDefaultGateway } from '@/Components/PaymentGatewaySelector';
import { QRCodeCanvas } from 'qrcode.react';
import {
    Users, Eye, Calendar, Share2, Copy,
    Bookmark, Flag, ArrowRight, Camera,
    Check, Sparkles, MessageSquare, ThumbsUp,
    ShieldAlert, X, Heart, Edit, QrCode, Download,
    ExternalLink, BadgeCheck, CheckCircle2, MessageCircle,
    Trash2, CheckCheck, ZoomIn, Clock, User, Lock, ShoppingCart
} from 'lucide-react';

export interface SupporterShowcaseItem {
    id: number | string;
    supporter_name: string;
    photo_url: string;
    likes_count: number;
    is_featured?: boolean;
    time_ago: string;
}

interface CampaignShowProps {
    campaign: CampaignData & {
        description?: string;
        description_bn?: string;
        start_date?: string;
        tags?: string;
        caption_template?: string;
        action_link_url?: string;
        action_link_text?: string;
        og_image_url?: string;
        direct_frame_url?: string;
        canonical_url?: string;
        enable_showcase?: boolean;
        showcase_mode?: string;
        primary_frame?: {
            aspect_ratio?: string;
        };
        frames?: {
            id: number;
            frame_url: string;
            aspect_ratio?: string;
        }[];
        gallery_posts?: {
            id: number;
            image_url: string;
            caption?: string;
            likes_count: number;
            comments_count: number;
            user: { name: string; avatar_url?: string };
            comments?: { id: number; content: string; user: { name: string } }[];
        }[];
    };
    relatedCampaigns: CampaignData[];
    hasPurchased?: boolean;
    enabledGateways?: Record<string, boolean>;
    showcaseSupporters?: SupporterShowcaseItem[];
    pendingSupporters?: { id: number; supporter_name: string; photo_url: string; time_ago: string }[];
    canManageShowcase?: boolean;
}

export default function Show({ 
    campaign, 
    relatedCampaigns = [], 
    hasPurchased = true,
    enabledGateways = { bkash: true, wallet: true },
    showcaseSupporters = [], 
    pendingSupporters = [],
    canManageShowcase = false 
}: CampaignShowProps) {
    const { language, t } = useLanguage();
    const { auth, flash, platform_settings } = usePage().props as any;

    const enableExternalActionLinks = platform_settings?.enable_external_action_links !== false;
    const enableQrCodeSharing = platform_settings?.enable_qr_code_sharing !== false;
    const enableCampaignCaptions = platform_settings?.enable_campaign_captions !== false;
    const enableCommunityShowcase = platform_settings?.community_showcase_enabled !== false;

    const [saved, setSaved] = useState(campaign.is_saved ?? false);
    const [copied, setCopied] = useState(false);
    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [reportReason, setReportReason] = useState('Inappropriate Content');
    const [reportDescription, setReportDescription] = useState('');
    const [reportSuccess, setReportSuccess] = useState(false);
    const [imageError, setImageError] = useState(false);

    // Twibbonize Suite States: Multi-frame, QR modal, Smart captions
    const allFrames = campaign.frames && campaign.frames.length > 0
        ? campaign.frames
        : [{ id: 0, frame_url: campaign.frame_url }];
    const [selectedFrameIndex, setSelectedFrameIndex] = useState(0);
    const activeFrame = allFrames[selectedFrameIndex] || allFrames[0];

    const gatewayOptions = buildGatewayOptions({
        platformSettings: platform_settings,
        enabledOverrides: enabledGateways,
        includeWallet: Boolean(auth?.user),
        walletBalance: Number(auth?.user?.wallet_balance || 0),
    });
    const enabledGatewayCount = gatewayOptions.filter((g) => g.enabled).length;

    const [qrModalOpen, setQrModalOpen] = useState(false);
    const [buyModalOpen, setBuyModalOpen] = useState(false);
    const [selectedGateway, setSelectedGateway] = useState<GatewayId>(() => resolveDefaultGateway(gatewayOptions));
    const [checkingOut, setCheckingOut] = useState(false);
    const [captionCopied, setCaptionCopied] = useState(false);
    const [aiCaptions, setAiCaptions] = useState<string[]>([]);
    const [aiCaptionLoading, setAiCaptionLoading] = useState(false);
    const [aiCaptionCopiedIdx, setAiCaptionCopiedIdx] = useState<number | null>(null);
    const qrCanvasRef = useRef<HTMLDivElement>(null);

    const handleGenerateAiCampaignCaptions = async () => {
        if (aiCaptionLoading) return;
        setAiCaptionLoading(true);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/api/ai/caption', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    occasion: campaign.title_bn || campaign.title,
                    topic: campaign.description_bn || campaign.description || campaign.tags || '',
                    tone: 'warm',
                    language: language === 'bn' ? 'bn' : 'en',
                }),
            });
            const data = await res.json().catch(() => null);
            if (res.status === 401 && data?.requires_login) {
                window.location.href = data.login_url || '/login';
                return;
            }
            if (res.ok && data?.success && Array.isArray(data.captions)) {
                setAiCaptions(data.captions);
            }
        } catch {
            // silent fallback
        } finally {
            setAiCaptionLoading(false);
        }
    };

    // Community Showcase States & Handlers - Synchronous instant initialization from storage for zero blank state
    const [supportersList, setSupportersList] = useState<SupporterShowcaseItem[]>(() => {
        let initialList = Array.isArray(showcaseSupporters) ? [...showcaseSupporters] : [];
        try {
            // 1. Check all_recent_supporters first
            const rawAll = sessionStorage.getItem(`all_recent_supporters_${campaign.id}`);
            if (rawAll) {
                const allRecent = JSON.parse(rawAll);
                if (Array.isArray(allRecent)) {
                    for (const r of allRecent) {
                        if (r && r.photo_url && !initialList.some(s => s.id === r.id || (s.photo_url && s.photo_url === r.photo_url))) {
                            initialList.unshift(r);
                        }
                    }
                }
            }
            // 2. Check recent_supporter
            const rawStored = sessionStorage.getItem(`recent_supporter_${campaign.id}`);
            if (rawStored) {
                const recentItem = JSON.parse(rawStored);
                if (recentItem && recentItem.photo_url && !initialList.some(s => s.id === recentItem.id || (s.photo_url && s.photo_url === recentItem.photo_url))) {
                    initialList.unshift(recentItem);
                }
            }
            // 3. Fallback to localStorage if sessionStorage was cleared
            if (initialList.length === 0) {
                const rawLocal = localStorage.getItem(`recent_supporter_${campaign.id}`);
                if (rawLocal) {
                    const localItem = JSON.parse(rawLocal);
                    if (localItem && localItem.photo_url) {
                        initialList.unshift(localItem);
                    }
                }
            }
        } catch (e) {}
        return initialList;
    });
    const [pendingList, setPendingList] = useState<any[]>(pendingSupporters);
    const [likedIds, setLikedIds] = useState<Set<number | string>>(new Set());
    const [previewPhoto, setPreviewPhoto] = useState<SupporterShowcaseItem | null>(null);
    const [activeFilter, setActiveFilter] = useState<'all' | 'popular'>('all');

    // Smooth scroll to community wall if navigated with #community-wall
    useEffect(() => {
        if (window.location.hash === '#community-wall') {
            const el = document.getElementById('community-wall');
            if (el) {
                setTimeout(() => {
                    el.scrollIntoView({ behavior: 'smooth' });
                }, 150);
            }
        }
    }, []);

    // Keep supporters list synced with server, session storage, and props
    useEffect(() => {
        let initialList = Array.isArray(showcaseSupporters) ? [...showcaseSupporters] : [];

        // Check if user just framed a photo in this session
        try {
            const rawAll = sessionStorage.getItem(`all_recent_supporters_${campaign.id}`);
            if (rawAll) {
                const allRecent = JSON.parse(rawAll);
                if (Array.isArray(allRecent)) {
                    for (const r of allRecent) {
                        if (r && r.photo_url && !initialList.some(s => s.id === r.id || (s.photo_url && s.photo_url === r.photo_url))) {
                            initialList.unshift(r);
                        }
                    }
                }
            }
            const rawStored = sessionStorage.getItem(`recent_supporter_${campaign.id}`);
            if (rawStored) {
                const recentItem = JSON.parse(rawStored);
                if (recentItem && recentItem.photo_url && !initialList.some(s => s.id === recentItem.id || (s.photo_url && s.photo_url === recentItem.photo_url))) {
                    initialList.unshift(recentItem);
                }
            }
            if (initialList.length === 0) {
                const rawLocal = localStorage.getItem(`recent_supporter_${campaign.id}`);
                if (rawLocal) {
                    const localItem = JSON.parse(rawLocal);
                    if (localItem && localItem.photo_url) {
                        initialList.unshift(localItem);
                    }
                }
            }
        } catch (e) {}

        setSupportersList(prev => {
            const map = new Map();
            for (const item of [...prev, ...initialList]) {
                if (item && item.photo_url) {
                    const key = item.id || item.photo_url;
                    if (!map.has(key)) {
                        map.set(key, item);
                    }
                }
            }
            return Array.from(map.values());
        });
        setPendingList(pendingSupporters || []);

        // Also fetch fresh published supporters list from server in background with retry
        const fetchSupporters = () => {
            fetch(`/campaigns/${campaign.id}/supporters`, { headers: { Accept: 'application/json' } })
                .then(res => res.json())
                .then(data => {
                    if (data?.success && Array.isArray(data.supporters) && data.supporters.length > 0) {
                        setSupportersList(prev => {
                            const incomingIds = new Set(data.supporters.map((s: any) => s.id));
                            const localOnly = prev.filter(p => !incomingIds.has(p.id) && typeof p.id === 'string');
                            return [...localOnly, ...data.supporters];
                        });
                    }
                })
                .catch(() => {});
        };

        fetchSupporters();
        const retryTimer = setTimeout(fetchSupporters, 2000);
        return () => clearTimeout(retryTimer);
    }, [showcaseSupporters, pendingSupporters, campaign.id]);

    const handleLikeSupporter = async (supporterId: number | string) => {
        if (likedIds.has(supporterId)) return;

        setLikedIds(prev => new Set(prev).add(supporterId));
        setSupportersList(prev => prev.map(s => s.id === supporterId ? { ...s, likes_count: s.likes_count + 1 } : s));

        try {
            await fetch(`/campaigns/${campaign.id}/supporters/${supporterId}/like`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
            });
        } catch (e) {
            console.warn(e);
        }
    };

    const handleApproveSupporter = async (supporterId: number | string) => {
        try {
            const res = await fetch(`/campaigns/${campaign.id}/supporters/${supporterId}/status`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
                body: JSON.stringify({ status: 'published' }),
            });
            const data = await res.json();
            if (data.success) {
                const item = pendingList.find(p => p.id === supporterId);
                if (item) {
                    setPendingList(prev => prev.filter(p => p.id !== supporterId));
                    setSupportersList(prev => [{ ...item, likes_count: 0 }, ...prev]);
                }
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleDeleteSupporter = async (supporterId: number | string) => {
        if (!confirm(language === 'bn' ? 'আপনি কি এই ছবিটি মুছে ফেলতে চান?' : 'Are you sure you want to remove this photo?')) {
            return;
        }

        try {
            const res = await fetch(`/campaigns/${campaign.id}/supporters/${supporterId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                },
            });
            const data = await res.json();
            if (data.success) {
                setSupportersList(prev => prev.filter(s => s.id !== supporterId));
                setPendingList(prev => prev.filter(p => p.id !== supporterId));
                if (previewPhoto?.id === supporterId) {
                    setPreviewPhoto(null);
                }
            }
        } catch (e) {
            console.error(e);
        }
    };

    const title = language === 'bn' && campaign.title_bn ? campaign.title_bn : campaign.title;
    const description = language === 'bn' && campaign.description_bn ? campaign.description_bn : campaign.description;
    const categoryName = language === 'bn' && campaign.category?.name_bn ? campaign.category.name_bn : campaign.category?.name;

    const currentUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';

    const smartCaption = campaign.caption_template ||
        (language === 'bn'
            ? `আমি "${title}" ক্যাম্পেইনকে সমর্থন জানিয়ে আমার ছবি তৈরি করেছি! আপনিও এখনই আপনার ছবি ফ্রেম করুন: ${currentUrl} #ATRBD #Twibbon`
            : `I just customized my photo in support of "${title}"! Create yours now at: ${currentUrl} #ATRBD #Campaign #Twibbon`);

    const handleCopyCaption = () => {
        navigator.clipboard.writeText(smartCaption);
        setCaptionCopied(true);
        setTimeout(() => setCaptionCopied(false), 2500);
    };

    const handleDownloadQr = () => {
        const canvas = qrCanvasRef.current?.querySelector('canvas');
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `atrbd-${campaign.slug}-qr.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    const handleCopyLink = () => {
        navigator.clipboard.writeText(currentUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handleNativeShare = () => {
        if (navigator.share) {
            navigator.share({
                title: campaign.title,
                text: campaign.description,
                url: currentUrl,
            }).catch(() => { });
        } else {
            handleCopyLink();
        }
    };

    const handleToggleSave = () => {
        if (!auth?.user) {
            router.visit('/login');
            return;
        }

        fetch(`/campaigns/${campaign.id}/save`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
            },
        })
            .then(res => res.json())
            .then(data => setSaved(data.saved));
    };

    const handleReportSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        fetch(`/campaigns/${campaign.id}/report`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
            },
            body: JSON.stringify({
                reason: reportReason,
                description: reportDescription,
            }),
        })
            .then(res => res.json())
            .then(() => {
                setReportSuccess(true);
                setTimeout(() => {
                    setReportSuccess(false);
                    setReportModalOpen(false);
                }, 2000);
            });
    };

    const shareImageUrl = campaign.og_image_url || (typeof window !== 'undefined' ? `${window.location.origin}/campaigns/${campaign.slug}/og-image` : '');

    return (
        <MainLayout>
            <Head>
                <title>{`${title} | ${categoryName ? categoryName + ' | ' : ''}ATRBD`}</title>
                <meta head-key="description" name="description" content={description || `${title} — ATRBD ফটো ফ্রেমে নিজের ছবি বসিয়ে ১ ক্লিকে HD ডাউনলোড করুন।`} />
                <meta head-key="keywords" name="keywords" content={`${campaign.tags || ''}, ${title}, photo frame, twibbon, campaign`} />
                <link head-key="canonical" rel="canonical" href={campaign.canonical_url || currentUrl} />
                <link rel="dns-prefetch" href="https://payment.bkash.com" />
                <link rel="preconnect" href="https://payment.bkash.com" crossOrigin="anonymous" />

                {/* Open Graph / Facebook / WhatsApp */}
                <meta head-key="og:type" property="og:type" content="article" />
                <meta head-key="og:title" property="og:title" content={`${title} | ATRBD`} />
                <meta head-key="og:description" property="og:description" content={description || `${title} — ATRBD ফটো ফ্রেমে নিজের ছবি বসিয়ে ১ ক্লিকে HD ডাউনলোড করুন।`} />
                <meta head-key="og:url" property="og:url" content={campaign.canonical_url || currentUrl} />
                <meta head-key="og:image" property="og:image" content={shareImageUrl} />
                <meta head-key="og:image:width" property="og:image:width" content="1200" />
                <meta head-key="og:image:height" property="og:image:height" content="630" />

                {/* Twitter / X */}
                <meta head-key="twitter:card" name="twitter:card" content="summary_large_image" />
                <meta head-key="twitter:title" property="twitter:title" content={`${title} | ATRBD`} />
                <meta head-key="twitter:description" name="twitter:description" content={description || `${title} — ATRBD ফটো ফ্রেমে নিজের ছবি বসিয়ে ১ ক্লিকে HD ডাউনলোড করুন।`} />
                <meta head-key="twitter:image" name="twitter:image" content={shareImageUrl} />
            </Head>

            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-12 pb-36 sm:pb-32 md:pb-12 space-y-6 sm:space-y-12">
                <PaymentRedirectOverlay show={checkingOut} gateway={selectedGateway} />
                <Breadcrumbs
                    items={[
                        { label: language === 'bn' ? 'হোম' : 'Home', href: '/' },
                        categoryName && campaign.category?.slug
                            ? { label: categoryName, href: `/categories/${campaign.category.slug}` }
                            : { label: language === 'bn' ? 'এক্সপ্লোর' : 'Explore', href: '/explore' },
                        { label: title },
                    ]}
                />
                {/* Campaign Hero Showcase */}
                <div className="bg-white rounded-3xl border border-gray-100 shadow-card p-4 sm:p-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        {/* Frame Visual Display */}
                        <div className="lg:col-span-5 flex flex-col items-center">
                            <div className="relative w-full max-w-sm aspect-square rounded-3xl bg-linear-to-br from-gray-50 to-gray-100/70 p-4 border border-gray-100 shadow-xl overflow-hidden group">
                                <div
                                    className="w-full h-full rounded-2xl overflow-hidden relative flex items-center justify-center"
                                    style={{
                                        backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                        backgroundSize: '16px 16px',
                                        backgroundColor: '#FFFFFF',
                                    }}
                                >
                                {!imageError ? (
                                    <img
                                        src={activeFrame.frame_url}
                                        alt={title}
                                        decoding="async"
                                        fetchPriority="high"
                                        className="w-full h-full object-contain filter drop-shadow-lg group-hover:scale-105 transition-transform duration-300"
                                        onError={() => setImageError(true)}
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                                        <Sparkles className="w-12 h-12 text-brand-400 mb-2 animate-pulse" />
                                        <span className="text-sm font-semibold text-gray-700">{title}</span>
                                        <span className="text-xs text-gray-400 mt-1">Official Campaign Frame</span>
                                    </div>
                                )}
                                </div>
                            </div>

                            {/* Multi-Frame Variations Carousel */}
                            {allFrames.length > 1 && (
                                <div className="mt-4 w-full max-w-sm">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                                            {language === 'bn' ? 'ফ্রেম ভেরিয়েশন' : 'Frame Variations'} ({allFrames.length})
                                        </span>
                                        <span className="text-[10px] text-brand-600 font-bold bg-brand-50 px-2 py-0.5 rounded-full">
                                            {selectedFrameIndex + 1} / {allFrames.length}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 scrollbar-none w-full max-w-full">
                                        {allFrames.map((f, idx) => (
                                            <button
                                                key={f.id || idx}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedFrameIndex(idx);
                                                    setImageError(false);
                                                }}
                                                className={`relative w-16 h-16 rounded-2xl border-2 p-1.5 bg-white shrink-0 transition-all ${
                                                    selectedFrameIndex === idx
                                                        ? 'border-brand-600 shadow-md ring-2 ring-brand-100 scale-105'
                                                        : 'border-slate-200 opacity-60 hover:opacity-100'
                                                }`}
                                            >
                                                <img src={f.frame_url} alt={`${title} — ভেরিয়েশন ${idx + 1}`} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                                                <span className="absolute bottom-1 right-1 bg-slate-900/80 text-white text-[9px] font-bold px-1 rounded">
                                                    #{idx + 1}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Campaign Meta & Primary CTA */}
                        <div className="lg:col-span-7 space-y-6">
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    {categoryName && (
                                        <Link
                                            href={`/categories/${campaign.category?.slug}`}
                                            className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-50 text-brand-600 hover:bg-brand-100 transition-colors"
                                        >
                                            {categoryName}
                                        </Link>
                                    )}
                                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-green-50 text-green-700">
                                        {t('active')}
                                    </span>
                                    {campaign.campaign_type === 'custom_text' && (
                                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-violet-50 text-violet-700 border border-violet-100 flex items-center gap-1">
                                            <Sparkles className="w-3 h-3 text-amber-500" />
                                            <span>{language === 'bn' ? 'কাস্টম নাম ও টেক্সট' : 'Custom Text Enabled'}</span>
                                        </span>
                                    )}
                                    {campaign.campaign_type === 'event_notice' && (
                                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                                            <Calendar className="w-3 h-3 text-blue-600" />
                                            <span>{language === 'bn' ? 'পোস্টার ও নোটিশ' : 'Poster & Notice'}</span>
                                        </span>
                                    )}
                                    {campaign.campaign_type === 'greeting_card' && (
                                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-100 flex items-center gap-1">
                                            <Sparkles className="w-3 h-3 text-rose-500" />
                                            <span>{language === 'bn' ? 'শুভেচ্ছা কার্ড' : 'Greeting Card'}</span>
                                        </span>
                                    )}
                                </div>

                                <h1 className="text-2xl sm:text-4xl font-black text-gray-900 leading-tight">
                                    {title}
                                </h1>

                                <p className="text-xs text-gray-500 flex items-center gap-1.5 flex-wrap">
                                    <span>{t('creator')}:</span>
                                    <span className="text-gray-900 font-bold">{campaign.creator?.name || 'ATRBD Creator'}</span>
                                    {campaign.creator?.is_verified && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black border border-blue-200">
                                            <BadgeCheck className="w-3.5 h-3.5 text-blue-600 fill-blue-100" />
                                            <span>Verified Creator</span>
                                        </span>
                                    )}
                                </p>
                            </div>

                            {/* Description */}
                            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed font-normal">
                                {description}
                            </p>

                            {/* Stats Chips */}
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-gray-50 border border-gray-100/80">
                                    <div className="w-7 h-7 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                                        <Users className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="leading-tight">
                                        <span className="text-[10px] text-gray-400 block font-semibold uppercase">{t('supporters')}</span>
                                        <span className="text-xs font-black text-gray-900">{campaign.supporters_count.toLocaleString()}</span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-gray-50 border border-gray-100/80">
                                    <div className="w-7 h-7 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                                        <Eye className="w-3.5 h-3.5" />
                                    </div>
                                    <div className="leading-tight">
                                        <span className="text-[10px] text-gray-400 block font-semibold uppercase">{t('views')}</span>
                                        <span className="text-xs font-black text-gray-900">{campaign.views_count.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>

                            {/* MAIN CTA BUTTON: CHOOSE YOUR PHOTO OR UNLOCK PRO */}
                            {flash?.error && (
                                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
                                    {flash.error}
                                </div>
                            )}
                            <div className="pt-2 flex flex-col sm:flex-row gap-3">
                                {campaign.is_premium && !hasPurchased ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!auth?.user) {
                                                router.visit(`/login?redirect=${encodeURIComponent(`/campaigns/${campaign.slug}`)}`);
                                                return;
                                            }
                                            setBuyModalOpen(true);
                                        }}
                                        className="flex-1 py-4 px-6 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-amber-500/25 active:scale-95 transition-all text-center flex items-center justify-center gap-2.5"
                                    >
                                        <Lock className="w-4 h-4" />
                                        <span>
                                            {language === 'bn'
                                                ? `প্রিমিয়াম ফ্রেম আনলক করুন (৳${Math.round(Number(campaign.price || 30))})`
                                                : `Unlock Premium Frame (৳${Math.round(Number(campaign.price || 30))})`}
                                        </span>
                                        <ShoppingCart className="w-4 h-4 ml-1" />
                                    </button>
                                ) : (
                                    <Link
                                        href={`/campaigns/${campaign.slug}/editor${selectedFrameIndex > 0 ? `?frame=${selectedFrameIndex}` : ''}`}
                                        className="flex-1 py-4 px-6 bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-brand-500/25 active:scale-95 transition-all text-center flex items-center justify-center gap-2.5"
                                    >
                                        <Camera className="w-5 h-5" />
                                        <span>{t('chooseYourPhoto')}</span>
                                        <ArrowRight className="w-4 h-4 ml-1" />
                                    </Link>
                                )}

                                {enableExternalActionLinks && campaign.action_link_url && (
                                    <a
                                        href={campaign.action_link_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md shrink-0"
                                    >
                                        <span>{campaign.action_link_text || (language === 'bn' ? 'অফিসিয়াল লিংক' : 'Official Action')}</span>
                                        <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
                                    </a>
                                )}

                                <button
                                    onClick={handleToggleSave}
                                    className={`px-5 py-3.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 ${saved
                                        ? 'border-brand-500 bg-brand-50 text-brand-600 shadow-xs'
                                        : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    <Bookmark className={`w-4 h-4 ${saved ? 'fill-brand-500' : ''}`} />
                                    <span>{saved ? t('saved') : t('saveCampaign')}</span>
                                </button>

                                {auth?.user && (auth.user.id === campaign.creator?.id || auth.user.role === 'admin' || auth.user.role === 'super_admin') && (
                                    <Link
                                        href={`/campaigns/${campaign.id}/edit`}
                                        className="px-5 py-3.5 rounded-2xl border border-brand-200 bg-brand-50/70 hover:bg-brand-100 text-brand-700 text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
                                    >
                                        <Edit className="w-4 h-4 text-brand-600" />
                                        <span>Edit</span>
                                    </Link>
                                )}
                            </div>

                            {/* Social Share Bar */}
                            <div className="pt-2 flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-gray-400 mr-1 flex items-center gap-1">
                                    <Share2 className="w-3.5 h-3.5" />
                                    {t('shareCampaign')}:
                                </span>

                                {enableQrCodeSharing && (
                                    <button
                                        onClick={() => setQrModalOpen(true)}
                                        className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200/80 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
                                        title="Generate Event QR Code"
                                    >
                                        <QrCode className="w-3.5 h-3.5 text-slate-700" />
                                        <span>QR Code</span>
                                    </button>
                                )}

                                <button
                                    onClick={handleCopyLink}
                                    className="px-3.5 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200/70 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                                    <span>{copied ? t('linkCopied') : t('copyLink')}</span>
                                </button>

                                <a
                                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-1.5 bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] border border-[#1877F2]/20 rounded-full text-xs font-semibold active:scale-95 transition-all"
                                >
                                    Facebook
                                </a>

                                <a
                                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(title + '\n' + currentUrl)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-1.5 bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#15803d] dark:text-[#4ade80] border border-[#25D366]/25 rounded-full text-xs font-semibold active:scale-95 transition-all"
                                >
                                    WhatsApp
                                </a>

                                <a
                                    href={`https://t.me/share/url?url=${encodeURIComponent(currentUrl)}&text=${encodeURIComponent(title)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-[#0284c7] border border-sky-200/70 rounded-full text-xs font-semibold active:scale-95 transition-all"
                                >
                                    Telegram
                                </a>

                                <a
                                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentUrl)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hidden sm:inline-flex px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#0a66c2] border border-blue-200/70 rounded-full text-xs font-semibold active:scale-95 transition-all"
                                >
                                    LinkedIn
                                </a>

                                <a
                                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(currentUrl)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hidden sm:inline-flex px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-full text-xs font-semibold active:scale-95 transition-all"
                                >
                                    X
                                </a>

                                <button
                                    onClick={handleNativeShare}
                                    className="px-3.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-600 border border-brand-200/50 rounded-full text-xs font-semibold active:scale-95 transition-all"
                                >
                                    {language === 'bn' ? 'আরও' : 'More'}
                                </button>

                                <button
                                    onClick={() => setReportModalOpen(true)}
                                    className="ml-auto text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                                >
                                    <Flag className="w-3 h-3" />
                                    <span>{t('reportCampaign')}</span>
                                </button>
                            </div>

                            {/* Live OG Share Card Preview (Creator / Admin Only) */}
                            {canManageShowcase && (
                                <details className="rounded-2xl border border-emerald-200/70 bg-emerald-50/40 dark:bg-slate-800/50 p-3 text-xs">
                                    <summary className="cursor-pointer font-extrabold text-emerald-900 dark:text-emerald-300 flex items-center justify-between list-none">
                                        <span>👁️ {language === 'bn' ? 'সোশ্যাল শেয়ার প্রিভিউ (Facebook / WhatsApp কার্ড)' : 'Social Share Card Preview'}</span>
                                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">1200×630</span>
                                    </summary>
                                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                                        <a
                                            href={shareImageUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="sm:col-span-5 block overflow-hidden rounded-xl border border-slate-200 bg-slate-900 aspect-[1200/630]"
                                        >
                                            <img src={shareImageUrl} alt={title} className="w-full h-full object-cover" loading="lazy" />
                                        </a>
                                        <div className="sm:col-span-7 space-y-1.5">
                                            <div className="text-[11px] font-mono text-slate-500 uppercase">atrbd.com</div>
                                            <div className="font-black text-slate-900 dark:text-slate-100 leading-snug">{title}</div>
                                            <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                                                {description || `${title} — ATRBD ফটো ফ্রেমে নিজের ছবি বসিয়ে ১ ক্লিকে HD ডাউনলোড করুন।`}
                                            </p>
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                <Link
                                                    href={`/campaigns/${campaign.id}/edit`}
                                                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 text-emerald-700 font-bold hover:bg-emerald-50"
                                                >
                                                    {language === 'bn' ? 'কাস্টম শেয়ার ইমেজ বদলান' : 'Change Share Image'}
                                                </Link>
                                                <a
                                                    href={`https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(campaign.canonical_url || currentUrl)}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                                                >
                                                    FB Debugger ↗
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                </details>
                            )}

                            {/* Campaign Sidebar / Half-page Banner Ad */}
                            <div className="pt-2">
                                <AdSlot slot="campaign_single_sidebar" className="my-1" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Smart Caption & Auto-Hashtags Engine */}
                {enableCampaignCaptions && (
                <div className="bg-gradient-to-r from-violet-50/70 via-indigo-50/30 to-white rounded-3xl border border-violet-100/90 shadow-card p-5 sm:p-7 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-500/20 shrink-0">
                                <MessageCircle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-extrabold text-slate-900">
                                    {language === 'bn' ? 'স্মার্ট সোশ্যাল ক্যাপশন ও হ্যাশট্যাগ' : 'Smart Social Caption & Auto-Hashtags'}
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    {language === 'bn' ? 'কপি করে আপনার ফ্রেম করা ছবির সাথে ফেসবুক, হোয়াটসঅ্যাপে পোস্ট করুন' : '1-click copy & share along with your customized photo on social networks'}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                            {platform_settings?.ai_assistant_enabled !== false && platform_settings?.ai_caption_generator_enabled !== false && (
                                <button
                                    type="button"
                                    onClick={handleGenerateAiCampaignCaptions}
                                    disabled={aiCaptionLoading}
                                    className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-60"
                                >
                                    <Sparkles className={`w-3.5 h-3.5 ${aiCaptionLoading ? 'animate-spin' : ''}`} />
                                    <span>{aiCaptionLoading ? 'AI লিখছে...' : '✨ AI নতুন ক্যাপশন'}</span>
                                </button>
                            )}
                            <button
                                onClick={handleCopyCaption}
                                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                                    captionCopied
                                        ? 'bg-green-600 text-white shadow-xs'
                                        : 'bg-violet-600 hover:bg-violet-700 text-white shadow-xs'
                                }`}
                            >
                                {captionCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{captionCopied ? (language === 'bn' ? 'কপিকৃত!' : 'Copied!') : (language === 'bn' ? 'ক্যাপশন কপি' : 'Copy Caption')}</span>
                            </button>

                            <a
                                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(smartCaption)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] text-xs font-bold flex items-center gap-1.5 transition-all"
                                title="Share Caption to WhatsApp"
                            >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                            </a>
                        </div>
                    </div>

                    <div className="p-4 bg-white/90 rounded-2xl border border-violet-100 text-xs text-slate-700 font-mono leading-relaxed select-all shadow-2xs break-words break-all overflow-hidden">
                        {smartCaption}
                    </div>

                    {aiCaptions.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-violet-100">
                            <div className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                                <span>AI তৈরি করা নতুন সোশ্যাল ক্যাপশন:</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                {aiCaptions.map((cap, idx) => (
                                    <div key={idx} className="p-3.5 rounded-2xl bg-white border border-emerald-200 flex flex-col justify-between gap-2.5 shadow-2xs">
                                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{cap}</p>
                                        <div className="flex items-center justify-end gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    navigator.clipboard?.writeText(`${cap}\n${currentUrl}`);
                                                    setAiCaptionCopiedIdx(idx);
                                                    setTimeout(() => setAiCaptionCopiedIdx(null), 1800);
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-extrabold"
                                            >
                                                {aiCaptionCopiedIdx === idx ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                <span>{aiCaptionCopiedIdx === idx ? 'কপি হয়েছে' : 'কপি'}</span>
                                            </button>
                                            <a
                                                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${cap}\n${currentUrl}`)}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] text-[11px] font-extrabold"
                                            >
                                                <span>WhatsApp</span>
                                            </a>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
                )}

                {/* Community Supporters Showcase Wall */}
                {enableCommunityShowcase && (
                <div id="community-wall" className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-10 space-y-6 scroll-mt-24">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="p-1.5 rounded-xl bg-purple-50 text-purple-600">
                                    <Sparkles className="w-5 h-5 text-amber-500 fill-amber-400" />
                                </span>
                                <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                                    {language === 'bn' ? 'কমিউনিটি ওয়াল — সাম্প্রতিক ফ্রেম ব্যবহারকারী' : 'Community Wall — Recent Supporters'}
                                </h2>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">
                                {language === 'bn' 
                                    ? 'এই ক্যাম্পেইনে যারা নিজেদের ছবি দিয়ে ফ্রেম তৈরি করেছেন তাদের সাম্প্রতিক পোস্ট'
                                    : 'Live showcase of photos created and shared by community supporters'}
                            </p>
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-auto">
                            {supportersList.length > 0 && (
                                <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600">
                                    <button
                                        onClick={() => setActiveFilter('all')}
                                        className={`px-3 py-1 rounded-lg transition-all ${activeFilter === 'all' ? 'bg-white text-purple-600 shadow-2xs' : 'hover:text-slate-900'}`}
                                    >
                                        {language === 'bn' ? 'সাম্প্রতিক' : 'Recent'}
                                    </button>
                                    <button
                                        onClick={() => setActiveFilter('popular')}
                                        className={`px-3 py-1 rounded-lg transition-all ${activeFilter === 'popular' ? 'bg-white text-purple-600 shadow-2xs' : 'hover:text-slate-900'}`}
                                    >
                                        {language === 'bn' ? 'জনপ্রিয় ❤️' : 'Popular ❤️'}
                                    </button>
                                </div>
                            )}

                            <Link
                                href={`/campaigns/${campaign.slug}/editor`}
                                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 active:scale-95 transition-all flex items-center gap-1.5"
                            >
                                <Camera className="w-3.5 h-3.5" />
                                <span>{language === 'bn' ? '+ নিজের ছবি ফ্রেম করুন' : '+ Frame Your Photo'}</span>
                            </Link>
                        </div>
                    </div>

                    {/* Pending Moderation Notice for Creator/Admin */}
                    {canManageShowcase && pendingList.length > 0 && (
                        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200/90 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-amber-900 font-bold text-xs sm:text-sm">
                                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                                    <span>
                                        {language === 'bn' 
                                            ? `মডারেশন কিউ: ${pendingList.length}টি নতুন ফ্রেম ফটো পর্যালোচনার অপেক্ষায়`
                                            : `Moderation Queue: ${pendingList.length} new photos awaiting approval`}
                                    </span>
                                </div>
                                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-800">
                                    {language === 'bn' ? 'অনুমোদন প্রয়োজন' : 'Approval Required'}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                                {pendingList.map((item) => (
                                    <div key={item.id} className="relative group rounded-xl overflow-hidden bg-white border border-amber-200 shadow-2xs p-1.5 space-y-1.5">
                                        <img src={item.photo_url} alt="Pending" className="w-full aspect-square object-cover rounded-lg" />
                                        <div className="text-[10px] font-bold text-slate-800 truncate px-0.5">
                                            {item.supporter_name}
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <button
                                                onClick={() => handleApproveSupporter(item.id)}
                                                className="flex-1 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center justify-center gap-0.5 transition-colors"
                                                title="Approve & Publish"
                                            >
                                                <Check className="w-3 h-3" />
                                                <span>{language === 'bn' ? 'অনুমোদন' : 'Approve'}</span>
                                            </button>
                                            <button
                                                onClick={() => handleDeleteSupporter(item.id)}
                                                className="p-1 rounded-md bg-red-50 hover:bg-red-100 text-red-600 transition-colors"
                                                title="Delete"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Published Supporters Grid */}
                    {supportersList.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-5">
                            {[...supportersList]
                                .sort((a, b) => {
                                    if (activeFilter === 'popular') {
                                        return (b.likes_count || 0) - (a.likes_count || 0);
                                    }
                                    const bNum = typeof b.id === 'number' ? b.id : 0;
                                    const aNum = typeof a.id === 'number' ? a.id : 0;
                                    if (bNum && aNum) return bNum - aNum;
                                    if (typeof b.id === 'string' && b.id.startsWith('temp-')) return -1;
                                    if (typeof a.id === 'string' && a.id.startsWith('temp-')) return 1;
                                    return 0;
                                })
                                .map((supporter) => (
                                    <div 
                                        key={supporter.id} 
                                        className="group rounded-2xl border border-slate-200/80 overflow-hidden bg-white hover:border-purple-300 hover:shadow-lg transition-all flex flex-col justify-between"
                                    >
                                        {/* Framed Photo with Zoom overlay on click */}
                                        <div 
                                            onClick={() => setPreviewPhoto(supporter)}
                                            className="relative w-full aspect-square overflow-hidden bg-slate-50 cursor-pointer"
                                        >
                                            <img 
                                                src={supporter.photo_url} 
                                                alt={supporter.supporter_name} 
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                                                loading="lazy"
                                                decoding="async"
                                                onError={(e) => {
                                                    // Fallback if image path was moved or temporarily unreachable
                                                    (e.currentTarget as HTMLImageElement).src = campaign.frame_url || '/images/placeholder.png';
                                                }}
                                            />
                                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                                <span className="p-2 rounded-full bg-black/40 backdrop-blur-xs">
                                                    <ZoomIn className="w-5 h-5" />
                                                </span>
                                            </div>

                                            {/* Creator/Admin quick delete button */}
                                            {canManageShowcase && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDeleteSupporter(supporter.id);
                                                    }}
                                                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600/90 text-white opacity-0 group-hover:opacity-100 hover:bg-red-700 transition-all shadow-md"
                                                    title="Delete Supporter Photo"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>

                                        {/* Supporter Details Bar */}
                                        <div className="p-2.5 sm:p-3 flex items-center justify-between gap-2 border-t border-slate-100 bg-white">
                                            <div className="min-w-0 flex-1">
                                                <div className="font-bold text-xs text-slate-800 truncate flex items-center gap-1">
                                                    <User className="w-3 h-3 text-purple-600 shrink-0" />
                                                    <span className="truncate">{supporter.supporter_name}</span>
                                                </div>
                                                <div className="text-[10px] text-slate-400 font-medium">
                                                    {supporter.time_ago}
                                                </div>
                                            </div>

                                            {/* Heart Like Button */}
                                            <button
                                                onClick={() => handleLikeSupporter(supporter.id)}
                                                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold transition-all active:scale-90 ${
                                                    likedIds.has(supporter.id)
                                                        ? 'bg-rose-50 text-rose-600'
                                                        : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50/60'
                                                }`}
                                                title="Like this photo"
                                            >
                                                <Heart className={`w-3.5 h-3.5 ${likedIds.has(supporter.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                                                <span className="text-[11px]">{supporter.likes_count}</span>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    ) : (
                        <div className="py-12 sm:py-16 text-center space-y-3.5 bg-gradient-to-b from-purple-50/40 to-slate-50/40 rounded-2xl border border-dashed border-purple-200">
                            <div className="w-14 h-14 mx-auto rounded-full bg-purple-100/80 text-purple-600 flex items-center justify-center shadow-xs">
                                <Sparkles className="w-7 h-7 text-amber-500 fill-amber-400" />
                            </div>
                            <div className="max-w-md mx-auto space-y-1">
                                <h3 className="text-sm font-bold text-slate-800">
                                    {language === 'bn' ? 'এখনো কোনো ছবি প্রদর্শিত হয়নি' : 'No photos showcase yet'}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {language === 'bn'
                                        ? 'এই ক্যাম্পেইনে আপনার ছবি যুক্ত করে কমিউনিটি ওয়ালে প্রথম সমর্থক হিসেবে স্থান করে নিন!'
                                        : 'Be the very first supporter to feature your framed photo on the community wall!'}
                                </p>
                            </div>
                            <Link
                                href={`/campaigns/${campaign.slug}/editor`}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 active:scale-95 transition-all"
                            >
                                <Camera className="w-4 h-4" />
                                <span>{language === 'bn' ? 'এখনই নিজের ছবি তৈরি করুন' : 'Create Your Framed Photo'}</span>
                            </Link>
                        </div>
                    )}
                </div>
                )}

                {/* Lightbox Preview Modal for Zoomed View */}
                {previewPhoto && (
                    <div 
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150"
                        onClick={() => setPreviewPhoto(null)}
                    >
                        <div 
                            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl relative animate-in zoom-in-95 duration-150"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <button
                                onClick={() => setPreviewPhoto(null)}
                                className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors"
                            >
                                <X className="w-4 h-4" />
                            </button>
                            <div className="w-full aspect-square bg-slate-900 flex items-center justify-center">
                                <img src={previewPhoto.photo_url} alt={previewPhoto.supporter_name} className="w-full h-full object-contain" />
                            </div>
                            <div className="p-4 sm:p-5 flex items-center justify-between bg-white border-t border-slate-100">
                                <div>
                                    <div className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                                        <User className="w-4 h-4 text-purple-600" />
                                        <span>{previewPhoto.supporter_name}</span>
                                    </div>
                                    <div className="text-xs text-slate-400 mt-0.5">{previewPhoto.time_ago}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleLikeSupporter(previewPhoto.id)}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                            likedIds.has(previewPhoto.id) ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-700 hover:bg-rose-50'
                                        }`}
                                    >
                                        <Heart className={`w-4 h-4 ${likedIds.has(previewPhoto.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                                        <span>{previewPhoto.likes_count}</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Related Campaigns */}
                {relatedCampaigns.length > 0 && (
                    <div className="space-y-6">
                        <h2 className="text-xl font-black text-gray-900">Similar Campaigns You May Like</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                            {relatedCampaigns.map((rc) => (
                                <CampaignCard key={rc.id} campaign={rc} />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Mobile Floating Sticky Action Bar (Direct 1-Tap Photo Customizer) */}
            <div className="md:hidden fixed bottom-[calc(4.2rem+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 p-2.5 sm:p-3 pointer-events-none">
                <div className="max-w-md mx-auto pointer-events-auto shadow-2xl rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200/90 p-1.5 sm:p-2 flex items-center gap-2">
                    <Link
                        href={`/campaigns/${campaign.slug}/editor${selectedFrameIndex > 0 ? `?frame=${selectedFrameIndex}` : ''}`}
                        className="flex-1 min-w-0 py-2.5 sm:py-3 px-3 sm:px-4 bg-gradient-to-r from-brand-500 via-indigo-600 to-brand-600 active:scale-95 text-white font-extrabold text-xs rounded-xl shadow-md shadow-brand-500/25 flex items-center justify-center gap-1.5 sm:gap-2 transition-all"
                    >
                        <Camera className="w-4 h-4 shrink-0" />
                        <span className="truncate">{language === 'bn' ? '📸 আপনার ছবি ফ্রেম করুন' : '📸 Customize Your Frame'}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </Link>
                    <button
                        onClick={handleNativeShare}
                        className="p-2.5 sm:p-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition-all active:scale-95 shrink-0"
                        title={language === 'bn' ? 'শেয়ার করুন' : 'Share'}
                    >
                        <Share2 className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* REPORT MODAL */}
            {reportModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <ShieldAlert className="w-5 h-5 text-red-500" />
                                {t('reportCampaign')}
                            </h3>
                            <button onClick={() => setReportModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {reportSuccess ? (
                            <div className="py-6 text-center text-green-600 font-bold text-sm">
                                Thank you! Your report has been submitted to the moderation team.
                            </div>
                        ) : (
                            <form onSubmit={handleReportSubmit} className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-700">Reason</label>
                                    <select
                                        value={reportReason}
                                        onChange={(e) => setReportReason(e.target.value)}
                                        className="w-full text-xs rounded-xl border-gray-200 p-2.5"
                                    >
                                        <option value="Inappropriate Content">Inappropriate Content</option>
                                        <option value="Copyright Infringement">Copyright Infringement</option>
                                        <option value="Misleading Information">Misleading Information</option>
                                        <option value="Spam or Harassment">Spam or Harassment</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-700">Description (Optional)</label>
                                    <textarea
                                        rows={3}
                                        value={reportDescription}
                                        onChange={(e) => setReportDescription(e.target.value)}
                                        placeholder="Please provide additional details..."
                                        className="w-full text-xs rounded-xl border-gray-200 p-2.5"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs transition-all"
                                >
                                    Submit Report
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* INSTANT QR CODE GENERATOR MODAL */}
            {qrModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
                    <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 text-center">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-left">
                                <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                                    <QrCode className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-extrabold text-slate-900">Campaign QR Code</h3>
                                    <p className="text-[10px] text-slate-400">Scan to open campaign instantly</p>
                                </div>
                            </div>
                            <button onClick={() => setQrModalOpen(false)} className="text-gray-400 hover:text-gray-700 p-1">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Printable QR Code Canvas Card */}
                        <div ref={qrCanvasRef} className="p-5 rounded-2xl bg-gradient-to-b from-slate-50 to-white border border-slate-200/80 shadow-inner flex flex-col items-center justify-center space-y-3">
                            <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 inline-block">
                                <QRCodeCanvas
                                    value={currentUrl || `https://atrbd.com/campaigns/${campaign.slug}`}
                                    size={200}
                                    level="H"
                                    includeMargin={true}
                                />
                            </div>
                            <div className="text-center">
                                <span className="text-xs font-black text-slate-900 block truncate max-w-[220px]">{title}</span>
                                <span className="text-[10px] text-slate-400 font-mono">{typeof window !== 'undefined' ? window.location.host : 'atrbd.com'}</span>
                            </div>
                        </div>

                        <div className="space-y-2 pt-1">
                            <button
                                onClick={handleDownloadQr}
                                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                            >
                                <Download className="w-4 h-4" />
                                <span>Download QR Code (PNG)</span>
                            </button>

                            <button
                                onClick={handleCopyLink}
                                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all"
                            >
                                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                                <span>{copied ? 'Link Copied!' : 'Copy Campaign Link'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Premium Campaign Unlock / Checkout Modal */}
            {buyModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900">প্রিমিয়াম ফ্রেম আনলক করুন</h3>
                            <button type="button" onClick={() => setBuyModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/70 space-y-1">
                            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{title}</div>
                            <div className="text-lg font-black text-amber-700 dark:text-amber-300">৳{Math.round(Number(campaign.price || 30))}</div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400">একবার পেমেন্ট করলে আজীবন HD ডাউনলোড করতে পারবেন।</p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-extrabold text-slate-700 block">পেমেন্ট মাধ্যম নির্বাচন করুন</label>
                            <PaymentGatewaySelector
                                options={gatewayOptions}
                                value={selectedGateway}
                                onChange={setSelectedGateway}
                                variant="list"
                            />
                        </div>

                        <button
                            type="button"
                            disabled={checkingOut || enabledGatewayCount === 0}
                            onClick={() => {
                                setCheckingOut(true);
                                router.post(
                                    '/checkout',
                                    {
                                        item_type: 'campaign',
                                        item_id: campaign.id,
                                        gateway: selectedGateway,
                                    },
                                    {
                                        onError: (errs) => {
                                            const first = Object.values(errs || {})[0];
                                            toast.error(first ? String(first) : 'পেমেন্ট শুরু করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
                                        },
                                        onFinish: () => setCheckingOut(false),
                                    }
                                );
                            }}
                            className="w-full py-3.5 rounded-2xl emerald-gradient text-white text-sm font-black shadow-md disabled:opacity-50"
                        >
                            {checkingOut ? 'প্রসেস হচ্ছে...' : `পেমেন্ট সম্পন্ন করুন (৳${Math.round(Number(campaign.price || 30))})`}
                        </button>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}

