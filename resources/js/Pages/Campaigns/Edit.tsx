import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Layers, Image as ImageIcon, FileText, Sliders,
    Upload, ArrowLeft, CheckCircle2, AlertCircle, Save, Sparkles, Copy, Trash2
} from 'lucide-react';
import SlotConfigurator, { DEFAULT_SLOTS_CONFIG, SlotsConfig } from '@/Components/SlotConfigurator';
import DynamicLayoutBuilder, { DEFAULT_LAYOUT_CONFIG, LayoutConfig } from '@/Components/DynamicLayoutBuilder';
import { inspectFrameImage, FrameInspectionResult } from '@/lib/frameInspect';

interface CategoryItem {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
}

interface FrameRecord {
    id: number;
    label?: string | null;
    frame_url: string;
    aspect_ratio?: string;
    photo_area_config?: {
        zoom?: number;
    };
}

interface CampaignEditProps {
    campaign: {
        id: number;
        title: string;
        title_bn?: string;
        slug: string;
        category_id: number;
        description?: string;
        description_bn?: string;
        frame_url: string;
        thumbnail_url?: string;
        og_image_url?: string | null;
        campaign_type?: string;
        caption_template?: string;
        action_link_url?: string;
        action_link_text?: string;
        enable_showcase?: boolean;
        showcase_mode?: string;
        slots_config?: any;
        is_premium?: boolean;
        price?: number;
        visibility: 'public' | 'unlisted' | 'private';
        status: 'published' | 'draft';
        tags?: string;
        primary_frame?: FrameRecord & { id?: number };
        frames?: FrameRecord[];
    };
    categories: CategoryItem[];
    campaignTypes?: any[];
    canSellPaid?: boolean;
    allowMultiFrame?: boolean;
    maxFrames?: number;
}

export default function Edit({
    campaign,
    categories,
    campaignTypes = [],
    canSellPaid = false,
    allowMultiFrame = true,
    maxFrames = 5,
}: CampaignEditProps) {
    const { language } = useLanguage();
    const isBn = language === 'bn';
    const { errors: serverErrors } = usePage().props as any;

    // Form State
    const [title, setTitle] = useState(campaign.title || '');
    const [titleBn, setTitleBn] = useState(campaign.title_bn || '');
    const [slug, setSlug] = useState(campaign.slug || '');
    const [categoryId, setCategoryId] = useState<number>(campaign.category_id || categories[0]?.id || 1);
    const [campaignTypeId, setCampaignTypeId] = useState<number | string>((campaign as any).campaign_type_id || '');
    const [layoutConfig, setLayoutConfig] = useState<LayoutConfig>(() => {
        const saved = (campaign as any).layout_config;
        if (saved && Array.isArray(saved.fields)) {
            return saved;
        }
        return DEFAULT_LAYOUT_CONFIG;
    });
    const [description, setDescription] = useState(campaign.description || '');
    const [descriptionBn, setDescriptionBn] = useState(campaign.description_bn || '');
    const [tags, setTags] = useState(campaign.tags || '');
    const [captionTemplate, setCaptionTemplate] = useState(campaign.caption_template || '');
    const [actionLinkUrl, setActionLinkUrl] = useState(campaign.action_link_url || '');
    const [actionLinkText, setActionLinkText] = useState(campaign.action_link_text || '');
    const [enableShowcase, setEnableShowcase] = useState(campaign.enable_showcase !== false);
    const [showcaseMode, setShowcaseMode] = useState<'instant' | 'approval'>((campaign.showcase_mode as any) || 'instant');
    const [visibility, setVisibility] = useState<'public' | 'unlisted' | 'private'>(campaign.visibility || 'public');
    const [status, setStatus] = useState<'published' | 'draft'>(campaign.status || 'published');
    const [campaignType, setCampaignType] = useState<string>(campaign.campaign_type || 'frame');
    const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:5' | '3:4' | '9:16' | '16:9'>(
        (campaign.primary_frame?.aspect_ratio as any) || '1:1'
    );
    const [defaultZoom, setDefaultZoom] = useState<number>(
        campaign.primary_frame?.photo_area_config?.zoom || 1
    );

    const [slotsConfig, setSlotsConfig] = useState<SlotsConfig>(() => {
        let conf = campaign.slots_config;
        if (typeof conf === 'string') {
            try {
                conf = JSON.parse(conf);
            } catch (e) {
                conf = null;
            }
        }
        return {
            photo_slot: { ...DEFAULT_SLOTS_CONFIG.photo_slot, ...(conf?.photo_slot || {}) },
            date_slot: { ...DEFAULT_SLOTS_CONFIG.date_slot, ...(conf?.date_slot || {}) },
            time_slot: { ...DEFAULT_SLOTS_CONFIG.time_slot, ...(conf?.time_slot || {}) },
            venue_slot: { ...DEFAULT_SLOTS_CONFIG.venue_slot, ...(conf?.venue_slot || {}) },
            topic_slot: { ...DEFAULT_SLOTS_CONFIG.topic_slot, ...(conf?.topic_slot || {}) },
            badge_slot: { ...DEFAULT_SLOTS_CONFIG.badge_slot, ...(conf?.badge_slot || {}) },
            name_slot: { ...DEFAULT_SLOTS_CONFIG.name_slot, ...(conf?.name_slot || {}) },
        };
    });

    const [isPremium, setIsPremium] = useState<boolean>(Boolean(campaign.is_premium));
    const [price, setPrice] = useState<number>(Math.max(10, Number(campaign.price || 30)));

    // Frame replacement & multi-frame variation management
    const allExistingFrames = campaign.frames || [];
    const primaryFrameId = campaign.primary_frame?.id ?? allExistingFrames[0]?.id ?? null;
    const [primaryFrameLabel, setPrimaryFrameLabel] = useState<string>(
        campaign.primary_frame?.label || allExistingFrames[0]?.label || ''
    );
    const [existingExtraLabels, setExistingExtraLabels] = useState<Record<number, string>>(() => {
        const map: Record<number, string> = {};
        allExistingFrames.forEach((f) => {
            if (f.id !== primaryFrameId) {
                map[f.id] = f.label || '';
            }
        });
        return map;
    });
    const [removedFrameIds, setRemovedFrameIds] = useState<number[]>([]);
    const [newExtraFrames, setNewExtraFrames] = useState<File[]>([]);
    const [newExtraPreviewUrls, setNewExtraPreviewUrls] = useState<string[]>([]);
    const [newExtraLabels, setNewExtraLabels] = useState<string[]>([]);

    const [frameFile, setFrameFile] = useState<File | null>(null);
    const [frameInspection, setFrameInspection] = useState<FrameInspectionResult | null>(null);
    const [frameError, setFrameError] = useState<string | null>(null);
    const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
    const initialFrame = campaign.frame_url ? (campaign.frame_url.startsWith('http') || campaign.frame_url.startsWith('/') ? campaign.frame_url : '/' + campaign.frame_url) : '';
    const [previewUrl, setPreviewUrl] = useState<string>(initialFrame);
    const [ogImageFile, setOgImageFile] = useState<File | null>(null);
    const [ogPreviewUrl, setOgPreviewUrl] = useState<string>(campaign.og_image_url || '');
    const [ogObjectUrl, setOgObjectUrl] = useState<string | null>(null);
    const [removeOgImage, setRemoveOgImage] = useState(false);

    useEffect(() => {
        return () => {
            if (ogObjectUrl) {
                URL.revokeObjectURL(ogObjectUrl);
            }
        };
    }, [ogObjectUrl]);

    // AI Campaign Co-Pilot
    const [copilotTopic, setCopilotTopic] = useState('');
    const [copilotLoading, setCopilotLoading] = useState(false);
    const [copilotNotice, setCopilotNotice] = useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        return () => {
            if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
        };
    }, [previewObjectUrl]);

    useEffect(() => {
        return () => {
            newExtraPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
        };
    }, [newExtraPreviewUrls]);

    const visibleExistingExtras = allExistingFrames.filter(
        (f) => f.id !== primaryFrameId && !removedFrameIds.includes(f.id)
    );
    const totalActiveFrames = 1 + visibleExistingExtras.length + newExtraFrames.length;
    const remainingSlots = allowMultiFrame ? Math.max(0, maxFrames - totalActiveFrames) : 0;

    const handleRunCopilot = async () => {
        const topic = (copilotTopic || titleBn || title).trim();
        if (!topic || copilotLoading) {
            setCopilotNotice(isBn ? 'প্রথমে ক্যাম্পেইনের মূল বিষয় লিখুন।' : 'Enter a short topic first.');
            return;
        }
        setCopilotLoading(true);
        setCopilotNotice(null);
        try {
            const cat = categories.find((c) => Number(c.id) === Number(categoryId));
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/api/ai/campaign-copilot', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({ topic, category_name: cat?.name || 'Photo Frame' }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success || !data?.suggestion) {
                setCopilotNotice(data?.message || (isBn ? 'AI পরামর্শ আনা যায়নি।' : 'Failed to fetch AI suggestion.'));
                return;
            }
            const s = data.suggestion;
            if (s.title) setTitle(s.title);
            if (s.title_bn) setTitleBn(s.title_bn);
            if (s.description) setDescription(s.description);
            if (s.description_bn) setDescriptionBn(s.description_bn);
            if (s.tags) setTags(s.tags);
            if (s.caption_template) setCaptionTemplate(s.caption_template);
            setCopilotNotice(isBn ? '✨ সব তথ্য AI দিয়ে আপডেট করা হয়েছে!' : '✨ Campaign details updated via AI!');
        } catch {
            setCopilotNotice(isBn ? 'নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।' : 'Network error. Please try again.');
        } finally {
            setCopilotLoading(false);
        }
    };

    const handleFrameChange = async (file: File) => {
        setFrameError(null);
        if (!['image/png', 'image/webp'].includes(file.type)) {
            setFrameError(isBn ? 'অনুগ্রহ করে স্বচ্ছ PNG অথবা WebP ফাইল আপলোড করুন।' : 'Please upload a transparent PNG or WebP image.');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            setFrameError(isBn ? 'ফাইলের সাইজ ১০MB-এর বেশি হতে পারবে না।' : 'File exceeds 10MB limit.');
            return;
        }

        if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
        const objUrl = URL.createObjectURL(file);
        setFrameFile(file);
        setPreviewObjectUrl(objUrl);
        setPreviewUrl(objUrl);

        try {
            const report = await inspectFrameImage(file, isBn ? 'bn' : 'en');
            setFrameInspection(report);
        } catch {
            setFrameInspection(null);
        }
    };

    const handleAddExtraFrames = (files: FileList | null) => {
        if (!files || remainingSlots <= 0) return;
        setFrameError(null);
        const valid: File[] = [];
        for (const f of Array.from(files)) {
            if (!['image/png', 'image/webp'].includes(f.type)) {
                setFrameError(isBn ? `"${f.name}" — শুধু PNG বা WebP সমর্থিত।` : `"${f.name}" must be PNG or WebP.`);
                continue;
            }
            if (f.size > 10 * 1024 * 1024) {
                setFrameError(isBn ? `"${f.name}" — ফাইলের সাইজ ১০MB-এর বেশি।` : `"${f.name}" exceeds 10MB.`);
                continue;
            }
            valid.push(f);
            if (valid.length >= remainingSlots) break;
        }
        if (valid.length === 0) return;
        setNewExtraFrames((prev) => [...prev, ...valid]);
        setNewExtraPreviewUrls((prev) => [...prev, ...valid.map((f) => URL.createObjectURL(f))]);
        setNewExtraLabels((prev) => [...prev, ...valid.map(() => '')]);
    };

    const handleRemoveNewExtra = (idx: number) => {
        const u = newExtraPreviewUrls[idx];
        if (u) URL.revokeObjectURL(u);
        setNewExtraFrames((prev) => prev.filter((_, i) => i !== idx));
        setNewExtraPreviewUrls((prev) => prev.filter((_, i) => i !== idx));
        setNewExtraLabels((prev) => prev.filter((_, i) => i !== idx));
    };

    const combinedErrors: Record<string, string> = { ...(serverErrors || {}), ...errors };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setErrors({});
        setFrameError(null);

        const formData = new FormData();
        formData.append('title', title);
        formData.append('title_bn', titleBn);
        formData.append('slug', slug);
        formData.append('category_id', String(categoryId));
        formData.append('campaign_type', campaignType);
        formData.append('description', description);
        formData.append('description_bn', descriptionBn);
        formData.append('tags', tags);
        formData.append('caption_template', captionTemplate);
        formData.append('action_link_url', actionLinkUrl);
        formData.append('action_link_text', actionLinkText);
        formData.append('visibility', visibility);
        formData.append('enable_showcase', enableShowcase ? '1' : '0');
        formData.append('showcase_mode', showcaseMode);
        formData.append('status', status);
        formData.append('aspect_ratio', aspectRatio);
        formData.append('default_zoom', String(defaultZoom));
        formData.append('primary_frame_label', primaryFrameLabel.trim());
        if (canSellPaid) {
            formData.append('is_premium', isPremium ? '1' : '0');
            formData.append('price', String(isPremium ? Math.max(10, price || 30) : 0));
        }
        if (campaignType === 'event_notice') {
            formData.append('slots_config', JSON.stringify(slotsConfig));
        }
        formData.append('campaign_type_id', campaignTypeId ? String(campaignTypeId) : '');
        formData.append('layout_config', JSON.stringify(layoutConfig));

        if (frameFile) {
            formData.append('frame_file', frameFile);
        }
        if (ogImageFile) {
            formData.append('og_image_file', ogImageFile);
        } else if (removeOgImage) {
            formData.append('remove_og_image', '1');
        }

        Object.entries(existingExtraLabels).forEach(([fid, val]) => {
            formData.append(`existing_frame_labels[${fid}]`, val.trim());
        });
        removedFrameIds.forEach((fid) => {
            formData.append('remove_frame_ids[]', String(fid));
        });
        newExtraFrames.forEach((f, idx) => {
            formData.append('extra_frames[]', f);
            formData.append('extra_frame_labels[]', (newExtraLabels[idx] || '').trim());
        });

        router.post(`/campaigns/${campaign.id}`, formData, {
            onSuccess: () => {
                setIsSubmitting(false);
            },
            onError: (errs) => {
                setErrors(errs);
                setIsSubmitting(false);
            },
        });
    };

    return (
        <MainLayout>
            <Head title={`Edit Campaign | ${campaign.title}`} />

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
                {/* Header with Back button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-xs">
                    <div className="flex items-center gap-3">
                        <Link
                            href={`/campaigns/${campaign.slug}`}
                            className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors"
                            title="Back to Campaign"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md">
                                Edit Campaign
                            </span>
                            <h1 className="text-xl sm:text-2xl font-black text-gray-900 mt-0.5">
                                {campaign.title}
                            </h1>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => router.post(`/campaigns/${campaign.id}/duplicate`)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors"
                            title="একই ডিজাইন দিয়ে নতুন খসড়া ক্লোন করুন"
                        >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ক্লোন' : 'Clone'}</span>
                        </button>
                        <Link
                            href={`/campaigns/${campaign.slug}`}
                            className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-900 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
                        >
                            Cancel
                        </Link>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={isSubmitting}
                            className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-brand-500 hover:bg-brand-600 rounded-xl shadow-xs transition-all active:scale-95 disabled:opacity-60"
                        >
                            <Save className="w-4 h-4" />
                            <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
                        </button>
                    </div>
                </div>

                {/* Inline Server / Form Error Summary */}
                {Object.keys(combinedErrors).length > 0 && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1.5">
                        <div className="font-black flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>{isBn ? 'দয়া করে নিচের ত্রুটিগুলো ঠিক করুন:' : 'Please fix the following errors:'}</span>
                        </div>
                        <ul className="list-disc list-inside space-y-0.5 text-[11px] font-semibold">
                            {Object.entries(combinedErrors).map(([k, v]) => (
                                <li key={k}>{String(v)}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Form Body */}
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* General Information */}
                    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-6">
                        <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                            <FileText className="w-5 h-5 text-brand-500" />
                            <span>Basic Details</span>
                        </h2>

                        {/* AI Campaign Co-Pilot */}
                        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200 space-y-2">
                            <span className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                                <Sparkles className="w-4 h-4 text-emerald-600" />
                                <span>{isBn ? 'AI কো-পাইলট (১ ক্লিকে বাংলা + ইংরেজি তথ্য আপডেট)' : 'AI Campaign Co-Pilot'}</span>
                            </span>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    value={copilotTopic}
                                    onChange={(e) => setCopilotTopic(e.target.value)}
                                    placeholder={isBn ? 'বিষয় লিখুন (খালি রাখলে বর্তমান টাইটেল ব্যবহৃত হবে)...' : 'Short topic...'}
                                    className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-emerald-200 bg-white"
                                />
                                <button
                                    type="button"
                                    disabled={copilotLoading}
                                    onClick={handleRunCopilot}
                                    className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold whitespace-nowrap disabled:opacity-60"
                                >
                                    {copilotLoading ? (isBn ? 'তৈরি হচ্ছে...' : 'Generating...') : (isBn ? 'AI দিয়ে লিখুন' : 'Auto-Fill')}
                                </button>
                            </div>
                            {copilotNotice && <p className="text-[11px] font-bold text-emerald-800">{copilotNotice}</p>}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Campaign Title (English) *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                />
                                {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Campaign Title (বাংলা)
                                </label>
                                <input
                                    type="text"
                                    value={titleBn}
                                    onChange={(e) => setTitleBn(e.target.value)}
                                    placeholder="ক্যাম্পেইনের বাংলা শিরোনাম"
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    URL Slug *
                                </label>
                                <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 overflow-hidden focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
                                    <span className="px-3 text-xs text-gray-400 font-mono">/campaigns/</span>
                                    <input
                                        type="text"
                                        required
                                        value={slug}
                                        onChange={(e) => setSlug(e.target.value)}
                                        className="w-full py-2.5 pr-3 text-sm bg-transparent border-0 focus:ring-0"
                                    />
                                </div>
                                {errors.slug && <p className="text-xs text-red-500 mt-1">{errors.slug}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Category *
                                </label>
                                <select
                                    value={categoryId}
                                    onChange={(e) => setCategoryId(Number(e.target.value))}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                >
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {language === 'bn' && cat.name_bn ? cat.name_bn : cat.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Campaign Type Selector */}
                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                {language === 'bn' ? 'ক্যাম্পেইনের ধরণ (Campaign Type)' : 'Campaign Type'}
                            </label>
                            <select
                                value={campaignType}
                                onChange={(e) => setCampaignType(e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                            >
                                <option value="frame">{language === 'bn' ? 'ক্লাসিক ফ্রেম টুইবন (স্বচ্ছ কাটআউট)' : 'Classic Frame Twibbon (Standard Cutout)'}</option>
                                <option value="event_notice">{language === 'bn' ? 'ইভেন্ট, মাহফিল ও নোটিশ পোস্টার (তারিখ, সময়, স্থান, নাম ও পদবি)' : 'Event, Mahfil & Notice Poster (Date, Time, Venue, Name, Title)'}</option>
                                <option value="custom_text">{language === 'bn' ? 'কাস্টম নাম ও লেখা ফ্রেম (অ্যাডভান্সড টেক্সট)' : 'Name & Custom Text Frame (Advanced)'}</option>
                                <option value="greeting_card">{language === 'bn' ? 'শুভেচ্ছা ও উৎসব কার্ড (উৎসব ও কার্ড)' : 'Greeting & Celebration Card (Festive)'}</option>
                                <option value="sticker_badge">{language === 'bn' ? 'ক্যাম্পেইন সিল ও ব্যাজ (লোগো/সিল)' : 'Supporter Seal & Badge'}</option>
                                <option value="background">{language === 'bn' ? 'ব্যাকগ্রাউন্ড ক্যানভাস' : 'Background Canvas'}</option>
                            </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Description (English)
                                </label>
                                <textarea
                                    rows={3}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Description (বাংলা)
                                </label>
                                <textarea
                                    rows={3}
                                    value={descriptionBn}
                                    onChange={(e) => setDescriptionBn(e.target.value)}
                                    placeholder="ক্যাম্পেইনের বিস্তারিত বিবরণ"
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                Tags (comma separated)
                            </label>
                            <input
                                type="text"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                                placeholder="independence, bangladesh, celebrate"
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                            />
                        </div>

                        {/* Smart Caption & External Action Link (Twibbonize Feature) */}
                        <div className="p-4 rounded-2xl bg-violet-50/60 border border-violet-100 space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1">
                                    {language === 'bn' ? 'স্মার্ট সোশ্যাল ক্যাপশন ও হ্যাশট্যাগ (ঐচ্ছিক)' : 'Smart Social Caption Template (Optional)'}
                                </label>
                                <textarea
                                    rows={2}
                                    value={captionTemplate}
                                    onChange={(e) => setCaptionTemplate(e.target.value)}
                                    placeholder={language === 'bn' ? 'যেমন: আমি এই ক্যাম্পেইনকে সমর্থন করছি! আপনার ছবি তৈরি করুন... #ATRBD' : 'e.g. I support this campaign! Frame your photo at... #ATRBD #Twibbon'}
                                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-violet-200 bg-white focus:ring-2 focus:ring-brand-500"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                    <label className="block text-xs font-bold text-slate-800 mb-1">
                                        {language === 'bn' ? 'অ্যাকশন লিংক URL (ঐচ্ছিক)' : 'External Action Link URL (Optional)'}
                                    </label>
                                    <input
                                        type="url"
                                        value={actionLinkUrl}
                                        onChange={(e) => setActionLinkUrl(e.target.value)}
                                        placeholder="https://example.com/donate"
                                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-violet-200 bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-800 mb-1">
                                        {language === 'bn' ? 'বাটন লেবেল' : 'Button Label'}
                                    </label>
                                    <input
                                        type="text"
                                        value={actionLinkText}
                                        onChange={(e) => setActionLinkText(e.target.value)}
                                        placeholder={language === 'bn' ? 'যেমন: অনুদান দিন / রেজিস্ট্রেশন' : 'e.g. Donate Now / Register'}
                                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-violet-200 bg-white"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Community Supporters Showcase Settings */}
                        <div className="p-4 sm:p-5 bg-gradient-to-br from-purple-50/70 to-indigo-50/70 rounded-2xl border border-purple-200/80 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <div className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                        <Sparkles className="w-4 h-4 text-amber-500 fill-amber-400" />
                                        <span>{language === 'bn' ? 'কমিউনিটি ওয়াল ও সাপোর্টার শোকেস' : 'Community Wall & Supporter Showcase'}</span>
                                    </div>
                                    <p className="text-[11px] text-purple-700 mt-0.5">
                                        {language === 'bn' 
                                            ? 'ব্যবহারকারীদের ফ্রেমযুক্ত ছবি ক্যাম্পেইন পেজে শোকেস হিসেবে প্রদর্শিত হবে, যা ভাইরাল অংশগ্রহণ বাড়ায়।'
                                            : 'Display supporter framed photos on the campaign wall to boost social proof and engagement.'}
                                    </p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                    <input 
                                        type="checkbox" 
                                        checked={enableShowcase} 
                                        onChange={(e) => setEnableShowcase(e.target.checked)} 
                                        className="sr-only peer" 
                                    />
                                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                                </label>
                            </div>

                            {enableShowcase && (
                                <div className="pt-3 border-t border-purple-200/70 space-y-2">
                                    <label className="text-xs font-bold text-purple-900 block">
                                        {language === 'bn' ? 'প্রকাশনার ধরণ (Moderation Mode):' : 'Publishing Mode:'}
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => setShowcaseMode('instant')}
                                            className={`p-3 rounded-xl border text-left transition-all ${
                                                showcaseMode === 'instant'
                                                    ? 'border-purple-600 bg-white text-purple-900 shadow-xs'
                                                    : 'border-purple-200/60 bg-white/60 text-slate-700 hover:bg-white'
                                            }`}
                                        >
                                            <div className="font-bold text-xs flex items-center justify-between">
                                                <span>{language === 'bn' ? '১. সরাসরি প্রকাশ (Instant)' : '1. Instant Publish'}</span>
                                                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-extrabold">{language === 'bn' ? 'রিকমেন্ডেড' : 'Recommended'}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mt-1">
                                                {language === 'bn' ? 'ডাউনলোড করলেই সরাসরি ছবি যুক্ত হবে (প্রয়োজনে আপনি যেকোনো সময় হাইড বা ডিলিট করতে পারবেন)' : 'Photos appear immediately on download. You can hide or delete anytime.'}
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setShowcaseMode('approval')}
                                            className={`p-3 rounded-xl border text-left transition-all ${
                                                showcaseMode === 'approval'
                                                    ? 'border-purple-600 bg-white text-purple-900 shadow-xs'
                                                    : 'border-purple-200/60 bg-white/60 text-slate-700 hover:bg-white'
                                            }`}
                                        >
                                            <div className="font-bold text-xs flex items-center justify-between">
                                                <span>{language === 'bn' ? '২. অনুমোদন সাপেক্ষ (Approval)' : '2. Require Approval'}</span>
                                                <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-extrabold">{language === 'bn' ? 'মডারেটেড' : 'Moderated'}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mt-1">
                                                {language === 'bn' ? 'ছবি পেন্ডিং থাকবে, আপনি ড্যাশবোর্ড থেকে Approve করলে তবেই প্রকাশ পাবে' : 'Photos are held in queue until you approve them from dashboard.'}
                                            </p>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Frame Visual / Replace Frame */}
                    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-6">
                        <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                            <ImageIcon className="w-5 h-5 text-brand-500" />
                            <span>Campaign Frame Overlay</span>
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                            {/* Current Preview */}
                            <div className="sm:col-span-4 flex flex-col items-center">
                                <div 
                                    className="w-40 h-40 rounded-2xl border border-gray-200 p-2 flex items-center justify-center relative overflow-hidden bg-white shadow-xs"
                                    style={{
                                        backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                                        backgroundSize: '12px 12px'
                                    }}
                                >
                                    {previewUrl && (
                                        <img
                                            src={previewUrl}
                                            alt="ক্যাম্পেইন ফ্রেম প্রিভিউ"
                                            className="w-full h-full object-contain filter drop-shadow-sm"
                                            onError={(e) => {
                                                (e.currentTarget as HTMLElement).style.display = 'none';
                                            }}
                                        />
                                    )}
                                </div>
                                <span className="text-[11px] text-gray-500 font-semibold mt-2">
                                    {frameFile ? 'New Frame Selected' : 'Current Frame'}
                                </span>
                            </div>

                            {/* Upload Replacement */}
                            <div className="sm:col-span-8 space-y-3">
                                <p className="text-xs text-gray-600">
                                    Want to replace this campaign frame? Upload a high-resolution transparent PNG or WebP (1080x1080 recommended, max 10MB).
                                </p>

                                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 hover:border-brand-400 rounded-2xl bg-gray-50/50 hover:bg-brand-50/20 cursor-pointer transition-all">
                                    <Upload className="w-6 h-6 text-brand-500 mb-1" />
                                    <span className="text-xs font-bold text-gray-700">Click to choose a replacement PNG frame</span>
                                    <span className="text-[10px] text-gray-400">Leaves existing frame unchanged if no file chosen</span>
                                    <input
                                        type="file"
                                        accept="image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => e.target.files?.[0] && handleFrameChange(e.target.files[0])}
                                    />
                                </label>
                                {frameFile && (
                                    <p className="text-xs text-green-600 font-semibold flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Replacement selected: {frameFile.name} ({(frameFile.size / 1024).toFixed(1)} KB)
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Settings & Visibility */}
                    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-6">
                        <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                            <Sliders className="w-5 h-5 text-brand-500" />
                            <span>Publishing & Photo Area Settings</span>
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Status
                                </label>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value as any)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                >
                                    <option value="published">Published (Live to Public)</option>
                                    <option value="draft">Draft (Hidden)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Visibility
                                </label>
                                <select
                                    value={visibility}
                                    onChange={(e) => setVisibility(e.target.value as any)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                >
                                    <option value="public">Public (Visible in explore & search)</option>
                                    <option value="unlisted">Unlisted (Accessible only via link)</option>
                                    <option value="private">Private (Only you can access)</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Default Aspect Ratio
                                </label>
                                <select
                                    value={aspectRatio}
                                    onChange={(e) => setAspectRatio(e.target.value as any)}
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                                >
                                    <option value="1:1">1:1 Square (1080x1080)</option>
                                    <option value="4:5">4:5 Portrait (1080x1350)</option>
                                    <option value="3:4">3:4 Poster (1080x1440)</option>
                                    <option value="9:16">9:16 Story (1080x1920)</option>
                                    <option value="16:9">16:9 Banner (1920x1080)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                    Default Photo Zoom ({defaultZoom}x)
                                </label>
                                <input
                                    type="range"
                                    min="0.5"
                                    max="2.0"
                                    step="0.05"
                                    value={defaultZoom}
                                    onChange={(e) => setDefaultZoom(parseFloat(e.target.value))}
                                    className="w-full accent-brand-500 cursor-pointer mt-2"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Frame Inspection, Labels & Variations Manager */}
                    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-4">
                        <h2 className="text-base font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                            <Layers className="w-5 h-5 text-violet-600" />
                            <span>{isBn ? 'ফ্রেম লেবেল ও অতিরিক্ত ভেরিয়েশন' : 'Frame Labels & Variations'}</span>
                        </h2>

                        {frameError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{frameError}</span>
                            </div>
                        )}

                        {frameInspection && (
                            <div className={`p-3 rounded-xl border text-xs space-y-1 ${
                                frameInspection.warnings.length > 0 ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            }`}>
                                <p className="font-extrabold">
                                    {frameInspection.width}×{frameInspection.height}px · {frameInspection.hasTransparency ? (isBn ? `স্বচ্ছ অংশ ${Math.round(frameInspection.transparentRatio * 100)}% ✓` : `Transparent ${Math.round(frameInspection.transparentRatio * 100)}% ✓`) : (isBn ? 'স্বচ্ছ অংশ পাওয়া যায়নি!' : 'No transparency!')}
                                </p>
                                {frameInspection.warnings.map((w, i) => <p key={i} className="text-[11px]">{w}</p>)}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                {isBn ? 'মূল ফ্রেমের লেবেল (ঐচ্ছিক)' : 'Primary Frame Label (Optional)'}
                            </label>
                            <input
                                type="text"
                                maxLength={60}
                                value={primaryFrameLabel}
                                onChange={(e) => setPrimaryFrameLabel(e.target.value)}
                                placeholder={isBn ? 'যেমন: মূল ফ্রেম / পুরুষ' : 'e.g. Main Frame'}
                                className="w-full sm:max-w-xs px-3.5 py-2 text-xs rounded-xl border border-gray-200"
                            />
                        </div>

                        {/* Optional Custom 1200x630 Share Banner (Ideal for Bangla OG Preview) */}
                        <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="text-xs font-extrabold text-slate-900">
                                        {isBn ? 'কাস্টম সোশ্যাল শেয়ার ইমেজ (1200×630 — ঐচ্ছিক)' : 'Custom Social Share Image (1200×630 — Optional)'}
                                    </p>
                                    <p className="text-[11px] text-slate-600">
                                        {isBn
                                            ? 'Facebook/WhatsApp শেয়ারে নিখুঁত বাংলা টেক্সট দেখাতে আপনার তৈরি 1200×630 ব্যানার আপলোড করুন। ফাঁকা রাখলে অটো-ব্যানার তৈরি হবে।'
                                            : 'Upload a 1200×630 banner for crisp Bangla typography on Facebook/WhatsApp link previews.'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <label className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer">
                                        {isBn ? 'শেয়ার ব্যানার আপলোড' : 'Upload Banner'}
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                setOgImageFile(file);
                                                setRemoveOgImage(false);
                                                const nextObjUrl = URL.createObjectURL(file);
                                                setOgObjectUrl(nextObjUrl);
                                                setOgPreviewUrl(nextObjUrl);
                                            }}
                                        />
                                    </label>
                                    {ogPreviewUrl && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setOgImageFile(null);
                                                setOgPreviewUrl('');
                                                setRemoveOgImage(true);
                                            }}
                                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                                        >
                                            {isBn ? 'মুছুন' : 'Remove'}
                                        </button>
                                    )}
                                </div>
                            </div>
                            {ogPreviewUrl && (
                                <img
                                    src={ogPreviewUrl}
                                    alt="OG Preview"
                                    className="w-full max-w-sm aspect-[1200/630] object-cover rounded-xl border border-emerald-200 bg-slate-900"
                                />
                            )}
                        </div>

                        {allowMultiFrame && (
                            <div className="space-y-3 pt-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-700">
                                        {isBn ? `মোট ভেরিয়েশন: ${totalActiveFrames}/${maxFrames}` : `Total Frames: ${totalActiveFrames}/${maxFrames}`}
                                    </span>
                                    {remainingSlots > 0 && (
                                        <label className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer">
                                            + {isBn ? 'নতুন ভেরিয়েশন যোগ করুন' : 'Add Variation'}
                                            <input
                                                type="file"
                                                accept="image/png,image/webp"
                                                multiple
                                                className="hidden"
                                                onChange={(e) => {
                                                    handleAddExtraFrames(e.target.files);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                    )}
                                </div>

                                {(visibleExistingExtras.length > 0 || newExtraFrames.length > 0) && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {visibleExistingExtras.map((f, idx) => (
                                            <div key={f.id} className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 border border-slate-200">
                                                <img src={f.frame_url} alt={f.label || `Variation ${idx + 2}`} className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 shrink-0" />
                                                <input
                                                    type="text"
                                                    maxLength={60}
                                                    value={existingExtraLabels[f.id] ?? ''}
                                                    onChange={(e) => setExistingExtraLabels((prev) => ({ ...prev, [f.id]: e.target.value }))}
                                                    placeholder={isBn ? `লেবেল #${idx + 2}` : `Label #${idx + 2}`}
                                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-white"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setRemovedFrameIds((prev) => [...prev, f.id])}
                                                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                                                    aria-label="মুছে ফেলুন"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                        {newExtraFrames.map((f, idx) => (
                                            <div key={`new-${idx}`} className="flex items-center gap-2.5 p-2 rounded-xl bg-violet-50/70 border border-violet-200">
                                                <img src={newExtraPreviewUrls[idx]} alt={f.name} className="w-11 h-11 rounded-lg object-contain bg-white border border-violet-200 shrink-0" />
                                                <input
                                                    type="text"
                                                    maxLength={60}
                                                    value={newExtraLabels[idx] || ''}
                                                    onChange={(e) => setNewExtraLabels((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                                                    placeholder={isBn ? 'নতুন লেবেল (যেমন: অতিথি)' : 'New label'}
                                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-violet-200 bg-white"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveNewExtra(idx)}
                                                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                                                    aria-label="বাতিল করুন"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Pricing Section (for eligible creators & admins) */}
                    {canSellPaid && (
                        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-emerald-200/80 shadow-xs space-y-3">
                            <label className="flex items-center justify-between cursor-pointer text-sm font-extrabold text-slate-900">
                                <span>{isBn ? 'পেইড (PRO) ফ্রেম হিসেবে বিক্রি করুন' : 'Sell as Paid (PRO) Frame'}</span>
                                <input
                                    type="checkbox"
                                    checked={isPremium}
                                    onChange={(e) => setIsPremium(e.target.checked)}
                                    className="rounded text-brand-600 focus:ring-brand-500"
                                />
                            </label>
                            {isPremium && (
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 mb-1">
                                        {isBn ? 'ফ্রেমের দাম (৳)' : 'Frame Price (BDT)'}
                                    </label>
                                    <input
                                        type="number"
                                        min={10}
                                        max={50000}
                                        value={price}
                                        onChange={(e) => setPrice(Number(e.target.value) || 10)}
                                        className="w-full sm:max-w-xs px-3.5 py-2 text-sm font-black rounded-xl border border-emerald-200 bg-emerald-50/40"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Event & Notice Slot Configuration */}
                    {campaignType === 'event_notice' && (
                        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-6">
                            <SlotConfigurator
                                frameUrl={previewUrl || ''}
                                config={slotsConfig}
                                onChange={(newConf) => setSlotsConfig(newConf)}
                                aspectRatio={aspectRatio}
                            />
                        </div>
                    )}

                    {/* Canva-Style Dynamic Layout Builder (collapsed when Event Notice primary builder is active) */}
                    {campaignType === 'event_notice' ? (
                        <details className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-100 shadow-xs">
                            <summary className="cursor-pointer text-sm font-extrabold text-slate-800 flex items-center justify-between list-none">
                                <span>{isBn ? 'ঐচ্ছিক: অতিরিক্ত ডাইনামিক টেক্সট ফিল্ড যুক্ত করুন (Dynamic Layout Builder)' : 'Optional: Add Extra Dynamic Text Fields'}</span>
                                <span className="text-xs font-bold text-brand-700">{isBn ? 'খুলুন ▾' : 'Expand ▾'}</span>
                            </summary>
                            <div className="mt-5">
                                <DynamicLayoutBuilder
                                    campaignTypes={campaignTypes}
                                    selectedTypeId={campaignTypeId}
                                    onSelectTypeId={setCampaignTypeId}
                                    layoutConfig={layoutConfig}
                                    onChangeLayout={setLayoutConfig}
                                    previewImageUrl={previewUrl}
                                    aspectRatio={aspectRatio}
                                    onChangeAspectRatio={setAspectRatio}
                                />
                            </div>
                        </details>
                    ) : (
                        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-xs space-y-6">
                            <DynamicLayoutBuilder
                                campaignTypes={campaignTypes}
                                selectedTypeId={campaignTypeId}
                                onSelectTypeId={setCampaignTypeId}
                                layoutConfig={layoutConfig}
                                onChangeLayout={setLayoutConfig}
                                previewImageUrl={previewUrl}
                                aspectRatio={aspectRatio}
                                onChangeAspectRatio={setAspectRatio}
                            />
                        </div>
                    )}

                    {/* Bottom Save Action */}
                    <div className="flex items-center justify-end gap-3 pt-4">
                        <Link
                            href={`/campaigns/${campaign.slug}`}
                            className="px-6 py-3 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex items-center gap-2 px-8 py-3 text-sm font-bold text-white bg-brand-500 hover:bg-brand-600 rounded-xl shadow-md shadow-brand-500/25 active:scale-95 transition-all disabled:opacity-60"
                        >
                            <Save className="w-4 h-4" />
                            <span>{isSubmitting ? 'Saving Changes...' : 'Save Changes'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </MainLayout>
    );
}
