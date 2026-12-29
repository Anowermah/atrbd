import React, { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import {
    Layers, Image as ImageIcon, FileText, Sliders,
    Eye, CheckCircle2, Upload, ArrowRight, ArrowLeft,
    Sparkles, AlertCircle, Info, Type, Gift, Award, Calendar, Trash2
} from 'lucide-react';
import SlotConfigurator, { DEFAULT_SLOTS_CONFIG, SlotsConfig } from './SlotConfigurator';
import DynamicLayoutBuilder, { DEFAULT_LAYOUT_CONFIG, LayoutConfig, applyCampaignTypeToLayout } from './DynamicLayoutBuilder';
import { inspectFrameImage, slugifyCampaignTitle, FrameInspectionResult } from '@/lib/frameInspect';

const WIZARD_DRAFT_KEY = 'atrbd_campaign_wizard_draft_v1';

interface CategoryItem {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
}

interface CampaignWizardProps {
    categories: CategoryItem[];
    campaignTypes?: any[];
    canSellPaid?: boolean;
    allowMultiFrame?: boolean;
    maxFrames?: number;
}

export default function CampaignWizard({
    categories,
    campaignTypes = [],
    canSellPaid = false,
    allowMultiFrame = true,
    maxFrames = 5,
}: CampaignWizardProps) {
    const { language, t } = useLanguage();
    const isBn = language === 'bn';
    const [wizardMode, setWizardMode] = useState<'quick' | 'full'>('quick');
    const [step, setStep] = useState(2);

    // Form State
    const [campaignType, setCampaignType] = useState<'frame' | 'custom_text' | 'event_notice' | 'greeting_card' | 'sticker_badge' | 'background'>('frame');
    const [frameFile, setFrameFile] = useState<File | null>(null);
    const [framePreviewUrl, setFramePreviewUrl] = useState<string | null>(null);
    const [ogImageFile, setOgImageFile] = useState<File | null>(null);
    const [ogPreviewUrl, setOgPreviewUrl] = useState<string | null>(null);
    const [primaryFrameLabel, setPrimaryFrameLabel] = useState('');
    const [frameInspection, setFrameInspection] = useState<FrameInspectionResult | null>(null);
    const [frameError, setFrameError] = useState<string | null>(null);

    const [title, setTitle] = useState('');
    const [titleBn, setTitleBn] = useState('');
    const [slug, setSlug] = useState('');
    const [slugEdited, setSlugEdited] = useState(false);
    const [description, setDescription] = useState('');
    const [descriptionBn, setDescriptionBn] = useState('');
    const [categoryId, setCategoryId] = useState<number | ''>(categories[0]?.id || '');
    const [tags, setTags] = useState('');
    const [captionTemplate, setCaptionTemplate] = useState('');
    const [actionLinkUrl, setActionLinkUrl] = useState('');
    const [actionLinkText, setActionLinkText] = useState('');
    const [extraFrames, setExtraFrames] = useState<File[]>([]);
    const [extraPreviewUrls, setExtraPreviewUrls] = useState<string[]>([]);
    const [extraFrameLabels, setExtraFrameLabels] = useState<string[]>([]);
    const [visibility, setVisibility] = useState<'public' | 'unlisted' | 'private'>('public');
    const [enableShowcase, setEnableShowcase] = useState(true);
    const [showcaseMode, setShowcaseMode] = useState<'instant' | 'approval'>('instant');
    const [isPremium, setIsPremium] = useState(false);
    const [price, setPrice] = useState<number>(30);
    const [draftRestored, setDraftRestored] = useState(false);

    // Photo Area & Slots Config
    const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:5' | '3:4' | '9:16' | '16:9'>('1:1');
    const [defaultZoom, setDefaultZoom] = useState(1);
    const [slotsConfig, setSlotsConfig] = useState<SlotsConfig>(DEFAULT_SLOTS_CONFIG);
    const [campaignTypeId, setCampaignTypeId] = useState<number | string>('');
    const [layoutConfig, setLayoutConfig] = useState<LayoutConfig>(DEFAULT_LAYOUT_CONFIG);

    // Submission & Errors
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // AI Campaign Co-Pilot
    const [copilotTopic, setCopilotTopic] = useState('');
    const [copilotLoading, setCopilotLoading] = useState(false);
    const [copilotNotice, setCopilotNotice] = useState<string | null>(null);

    const handleRunCopilot = async () => {
        const topic = (copilotTopic || titleBn || title).trim();
        if (!topic || copilotLoading) {
            setCopilotNotice(language === 'bn' ? 'প্রথমে ক্যাম্পেইনের মূল বিষয় লিখুন।' : 'Enter a short topic first.');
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
                body: JSON.stringify({
                    topic,
                    category_name: cat?.name || 'Photo Frame',
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success || !data?.suggestion) {
                setCopilotNotice(data?.message || 'AI পরামর্শ আনা যায়নি।');
                return;
            }
            const s = data.suggestion;
            if (s.title) setTitle(s.title);
            if (s.title_bn) setTitleBn(s.title_bn);
            if (s.slug) setSlug(s.slug);
            if (s.description) setDescription(s.description);
            if (s.description_bn) setDescriptionBn(s.description_bn);
            if (s.tags) setTags(s.tags);
            if (s.caption_template) setCaptionTemplate(s.caption_template);
            setCopilotNotice(language === 'bn' ? '✨ সব তথ্য AI দিয়ে অটো-ফিল করা হয়েছে!' : '✨ Campaign details auto-filled!');
        } catch {
            setCopilotNotice('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
        } finally {
            setCopilotLoading(false);
        }
    };

    // Restore saved local draft on mount (prevents losing work on refresh)
    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const raw = localStorage.getItem(WIZARD_DRAFT_KEY);
            if (!raw) return;
            const d = JSON.parse(raw);
            if (d.title || d.titleBn || d.description) {
                if (d.campaignType) setCampaignType(d.campaignType);
                if (d.campaignTypeId !== undefined) setCampaignTypeId(d.campaignTypeId);
                if (d.primaryFrameLabel) setPrimaryFrameLabel(d.primaryFrameLabel);
                if (d.title) setTitle(d.title);
                if (d.titleBn) setTitleBn(d.titleBn);
                if (d.slug) setSlug(d.slug);
                if (d.description) setDescription(d.description);
                if (d.descriptionBn) setDescriptionBn(d.descriptionBn);
                if (d.categoryId) setCategoryId(d.categoryId);
                if (d.tags) setTags(d.tags);
                if (d.captionTemplate) setCaptionTemplate(d.captionTemplate);
                if (d.actionLinkUrl) setActionLinkUrl(d.actionLinkUrl);
                if (d.actionLinkText) setActionLinkText(d.actionLinkText);
                if (d.aspectRatio) setAspectRatio(d.aspectRatio);
                if (d.defaultZoom) setDefaultZoom(Number(d.defaultZoom));
                if (d.visibility) setVisibility(d.visibility);
                if (typeof d.enableShowcase === 'boolean') setEnableShowcase(d.enableShowcase);
                if (d.showcaseMode === 'instant' || d.showcaseMode === 'approval') setShowcaseMode(d.showcaseMode);
                if (d.slotsConfig && typeof d.slotsConfig === 'object') setSlotsConfig(d.slotsConfig);
                if (d.layoutConfig && Array.isArray(d.layoutConfig.fields)) setLayoutConfig(d.layoutConfig);
                if (typeof d.isPremium === 'boolean') setIsPremium(d.isPremium);
                if (d.price) setPrice(Number(d.price));
                setDraftRestored(true);
            }
        } catch {
            // Ignore corrupt draft
        }
    }, []);

    // Auto-save text/config draft
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (!title && !titleBn && !description) return;
        try {
            localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify({
                campaignType, campaignTypeId, primaryFrameLabel,
                title, titleBn, slug, description, descriptionBn,
                categoryId, tags, captionTemplate, actionLinkUrl, actionLinkText,
                aspectRatio, defaultZoom, visibility,
                enableShowcase, showcaseMode, slotsConfig, layoutConfig,
                isPremium, price,
            }));
        } catch {
            // Ignore quota errors
        }
    }, [campaignType, campaignTypeId, primaryFrameLabel, title, titleBn, slug, description, descriptionBn, categoryId, tags, captionTemplate, actionLinkUrl, actionLinkText, aspectRatio, defaultZoom, visibility, enableShowcase, showcaseMode, slotsConfig, layoutConfig, isPremium, price]);

    // Revoke preview object URLs to avoid memory leaks
    useEffect(() => {
        return () => {
            if (framePreviewUrl) URL.revokeObjectURL(framePreviewUrl);
        };
    }, [framePreviewUrl]);

    useEffect(() => {
        return () => {
            if (ogPreviewUrl) URL.revokeObjectURL(ogPreviewUrl);
        };
    }, [ogPreviewUrl]);

    useEffect(() => {
        return () => {
            extraPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
        };
    }, [extraPreviewUrls]);

    // Bangla-safe auto slug generator from title
    const handleTitleChange = (val: string) => {
        setTitle(val);
        if (!slugEdited) {
            setSlug(val.trim() ? slugifyCampaignTitle(val) : '');
        }
    };

    // File Upload Handler + PNG transparency & resolution inspection
    const handleFrameFile = async (file: File) => {
        setFrameError(null);
        if (!['image/png', 'image/webp'].includes(file.type)) {
            setFrameError(isBn ? 'অনুগ্রহ করে স্বচ্ছ PNG অথবা WebP ফাইল আপলোড করুন।' : 'Please upload a transparent PNG or WebP file.');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setFrameError(isBn ? 'ফাইলের সাইজ ১০MB-এর বেশি হতে পারবে না।' : 'File exceeds the 10MB limit.');
            return;
        }

        if (framePreviewUrl) {
            URL.revokeObjectURL(framePreviewUrl);
        }
        setFrameFile(file);
        const url = URL.createObjectURL(file);
        setFramePreviewUrl(url);

        try {
            const report = await inspectFrameImage(file, isBn ? 'bn' : 'en');
            setFrameInspection(report);
            if (['1:1', '4:5', '3:4', '9:16', '16:9'].includes(report.aspectHint)) {
                setAspectRatio(report.aspectHint as '1:1' | '4:5' | '3:4' | '9:16' | '16:9');
            }
        } catch {
            setFrameInspection(null);
        }
    };

    const maxExtraAllowed = allowMultiFrame ? Math.max(0, maxFrames - 1) : 0;

    const handleAddExtraFrames = (files: FileList | null) => {
        if (!files || maxExtraAllowed <= 0) return;
        setFrameError(null);
        const remaining = maxExtraAllowed - extraFrames.length;
        if (remaining <= 0) {
            setFrameError(isBn ? `সর্বোচ্চ ${maxFrames}টি ফ্রেম (১ মূল + ${maxExtraAllowed} অতিরিক্ত) যোগ করা যাবে।` : `Maximum ${maxFrames} frames allowed.`);
            return;
        }
        const validFiles: File[] = [];
        for (const f of Array.from(files)) {
            if (!['image/png', 'image/webp'].includes(f.type)) {
                setFrameError(isBn ? `"${f.name}" — শুধু PNG বা WebP সমর্থিত।` : `"${f.name}" must be PNG or WebP.`);
                continue;
            }
            if (f.size > 10 * 1024 * 1024) {
                setFrameError(isBn ? `"${f.name}" — ফাইলের সাইজ ১০MB-এর বেশি।` : `"${f.name}" exceeds 10MB.`);
                continue;
            }
            validFiles.push(f);
            if (validFiles.length >= remaining) break;
        }
        if (validFiles.length === 0) return;
        setExtraFrames((prev) => [...prev, ...validFiles]);
        setExtraPreviewUrls((prev) => [...prev, ...validFiles.map((f) => URL.createObjectURL(f))]);
        setExtraFrameLabels((prev) => [...prev, ...validFiles.map(() => '')]);
    };

    const handleRemoveExtraFrame = (idx: number) => {
        const urlToRevoke = extraPreviewUrls[idx];
        if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
        setExtraFrames((prev) => prev.filter((_, i) => i !== idx));
        setExtraPreviewUrls((prev) => prev.filter((_, i) => i !== idx));
        setExtraFrameLabels((prev) => prev.filter((_, i) => i !== idx));
    };

    // Validation per step
    const canProceed = () => {
        if (step === 1) return true;
        if (step === 2) return !!frameFile;
        if (step === 3) return title.trim().length > 2 && slug.trim().length > 1 && !!categoryId;
        if (step === 4) return true;
        if (step === 5) return true;
        return true;
    };

    // Submit handler
    const handleSubmit = (status: 'published' | 'draft') => {
        setErrors({});
        setFrameError(null);
        if (!frameFile || !title.trim() || !slug.trim()) {
            setErrors({ general: isBn ? 'অনুগ্রহ করে ফ্রেম ফাইল, শিরোনাম ও স্লাগ সঠিকভাবে পূরণ করুন।' : 'Please fill out frame file, title, and slug.' });
            return;
        }

        setIsSubmitting(true);
        const formData = new FormData();
        formData.append('campaign_type', campaignType);
        formData.append('frame_file', frameFile);
        if (ogImageFile) {
            formData.append('og_image_file', ogImageFile);
        }
        if (primaryFrameLabel.trim()) {
            formData.append('primary_frame_label', primaryFrameLabel.trim());
        }
        formData.append('title', title);
        formData.append('title_bn', titleBn);
        formData.append('slug', slug);
        formData.append('description', description);
        formData.append('description_bn', descriptionBn);
        formData.append('category_id', String(categoryId));
        formData.append('tags', tags);
        formData.append('caption_template', captionTemplate);
        formData.append('action_link_url', actionLinkUrl);
        formData.append('action_link_text', actionLinkText);
        extraFrames.forEach((f, idx) => {
            formData.append('extra_frames[]', f);
            formData.append('extra_frame_labels[]', (extraFrameLabels[idx] || '').trim());
        });
        formData.append('visibility', visibility);
        formData.append('enable_showcase', enableShowcase ? '1' : '0');
        formData.append('showcase_mode', showcaseMode);
        formData.append('status', status);
        formData.append('aspect_ratio', aspectRatio);
        formData.append('default_zoom', String(defaultZoom));
        if (campaignType === 'event_notice') {
            formData.append('slots_config', JSON.stringify(slotsConfig));
        }
        if (campaignTypeId) {
            formData.append('campaign_type_id', String(campaignTypeId));
        }
        formData.append('layout_config', JSON.stringify(layoutConfig));
        if (canSellPaid && isPremium) {
            formData.append('is_premium', '1');
            formData.append('price', String(Math.max(10, price || 30)));
        }

        router.post('/campaigns', formData, {
            onSuccess: () => {
                try { localStorage.removeItem(WIZARD_DRAFT_KEY); } catch {}
                setIsSubmitting(false);
            },
            onError: (errs) => {
                setErrors(errs);
                setIsSubmitting(false);
            },
        });
    };

    const stepsList = wizardMode === 'quick'
        ? [
            { num: 2, label: isBn ? 'ডিজাইন আপলোড' : 'Upload Frame', icon: ImageIcon },
            { num: 3, label: isBn ? 'তথ্য ও ক্যাটাগরি' : 'Details', icon: FileText },
            { num: 6, label: isBn ? 'পাবলিশ' : 'Publish', icon: CheckCircle2 },
        ]
        : [
            { num: 1, label: t('step1'), icon: Layers },
            { num: 2, label: t('step2'), icon: ImageIcon },
            { num: 3, label: t('step3'), icon: FileText },
            { num: 4, label: t('step4'), icon: Sliders },
            { num: 5, label: t('step5'), icon: Eye },
            { num: 6, label: t('step6'), icon: CheckCircle2 },
        ];

    const stepOrder = wizardMode === 'quick' ? [2, 3, 6] : [1, 2, 3, 4, 5, 6];
    const currentIdx = Math.max(0, stepOrder.indexOf(step));
    const prevStepNum = currentIdx > 0 ? stepOrder[currentIdx - 1] : null;
    const nextStepNum = currentIdx < stepOrder.length - 1 ? stepOrder[currentIdx + 1] : null;

    return (
        <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-gray-100 shadow-card p-3.5 sm:p-10 space-y-6 sm:space-y-8">
            {/* Quick 3-Step vs Full 6-Step Mode Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200/80 text-xs font-extrabold">
                    <button
                        type="button"
                        onClick={() => {
                            setWizardMode('quick');
                            if (![2, 3, 6].includes(step)) {
                                setStep(step < 3 ? 2 : step === 3 ? 3 : 6);
                            }
                        }}
                        className={`px-3.5 py-1.5 rounded-xl transition-all ${
                            wizardMode === 'quick' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                        }`}
                    >
                        {isBn ? '⚡ দ্রুত ৩ ধাপ' : '⚡ Quick 3-Step'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setWizardMode('full')}
                        className={`px-3.5 py-1.5 rounded-xl transition-all ${
                            wizardMode === 'full' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                        }`}
                    >
                        {isBn ? '🛠️ অ্যাডভান্সড (৬ ধাপ)' : '🛠️ Advanced (6-Step)'}
                    </button>
                </div>
                {wizardMode === 'quick' && (
                    <span className="text-[11px] font-semibold text-slate-500">
                        {isBn ? 'কাস্টম স্লট/লেআউট দরকার হলে অ্যাডভান্সড মোডে যান' : 'Switch to Advanced for custom slot builders'}
                    </span>
                )}
            </div>

            {/* Step Wizard Progress Bar */}
            <div className="border-b border-gray-100 pb-5 sm:pb-6">
                <div className="flex items-center justify-between">
                    {stepsList.map((s, idx) => {
                        const Icon = s.icon;
                        const isCurrent = step === s.num;
                        const isCompleted = currentIdx > idx;
                        return (
                            <div key={s.num} className="flex-1 flex flex-col items-center relative">
                                <button
                                    type="button"
                                    onClick={() => isCompleted && setStep(s.num)}
                                    disabled={!isCompleted && !isCurrent}
                                    className={`w-7 h-7 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs transition-all z-10 ${
                                        isCompleted
                                            ? 'bg-green-500 text-white'
                                            : isCurrent
                                            ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25 ring-2 sm:ring-4 ring-brand-100'
                                            : 'bg-gray-100 text-gray-400'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </button>
                                <span className={`text-[11px] font-semibold mt-2 hidden sm:block ${isCurrent ? 'text-brand-600' : 'text-gray-400'}`}>
                                    {s.label}
                                </span>

                                {/* Connecting Line */}
                                {idx < stepsList.length - 1 && (
                                    <div 
                                        className={`absolute top-3.5 sm:top-5 left-1/2 w-full h-[2px] -z-0 ${
                                            currentIdx > idx ? 'bg-green-500' : 'bg-gray-100'
                                        }`}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Draft Restored Notice */}
            {draftRestored && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-emerald-900">
                    <span>{isBn ? 'আপনার আগের অসম্পূর্ণ খসড়াটি স্বয়ংক্রিয়ভাবে পুনরুদ্ধার করা হয়েছে (শুধু ফ্রেম ছবিটি আবার দিন)।' : 'Your previous text draft was restored (please re-select your frame file).'}</span>
                    <button
                        type="button"
                        onClick={() => {
                            try { localStorage.removeItem(WIZARD_DRAFT_KEY); } catch {}
                            setTitle(''); setTitleBn(''); setSlug(''); setDescription(''); setDescriptionBn('');
                            setTags(''); setCaptionTemplate(''); setActionLinkUrl(''); setActionLinkText('');
                            setDraftRestored(false);
                        }}
                        className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-rose-600 hover:bg-rose-50 text-[11px]"
                    >
                        {isBn ? 'খসড়া মুছুন' : 'Discard'}
                    </button>
                </div>
            )}

            {/* Inline Server / Form Error Summary */}
            {Object.keys(errors).length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1.5">
                    <div className="font-black flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{isBn ? 'দয়া করে নিচের ত্রুটিগুলো ঠিক করুন:' : 'Please fix the following errors:'}</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] font-semibold">
                        {Object.entries(errors).map(([key, msg]) => (
                            <li key={key}>{String(msg)}</li>
                        ))}
                    </ul>
                </div>
            )}

            {/* STEP 1: CAMPAIGN TYPE */}
            {step === 1 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{t('step1')}</h2>
                        <p className="text-xs text-gray-500 mt-1">
                            {language === 'bn' 
                                ? 'আপনার ফ্রেমের ধরণ নির্বাচন করুন (সাধারণ ফ্রেম অথবা কাস্টম নাম/বার্তা যুক্ত অ্যাডভান্সড ফ্রেম)' 
                                : 'Select how supporters will interact and composite their photos with your design'}
                        </p>
                    </div>

                    {/* Admin-Defined Dynamic Campaign Types */}
                    {campaignTypes.length > 0 && (
                        <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50/80 to-indigo-50/70 border border-purple-200/80 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                                    <Sparkles className="w-4 h-4 text-purple-600" />
                                    <span>{language === 'bn' ? 'কাস্টম ক্যাম্পেইনের ধরণ (Admin Templates)' : 'Custom Campaign Types'}</span>
                                </span>
                                <span className="text-[10px] font-bold text-purple-700 bg-white px-2 py-0.5 rounded-full border border-purple-200">
                                    {campaignTypes.length}টি উপলব্ধ
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {campaignTypes.map((ct: any) => {
                                    const isSelected = String(campaignTypeId) === String(ct.id);
                                    return (
                                        <button
                                            key={ct.id}
                                            type="button"
                                            onClick={() => {
                                                setCampaignTypeId(ct.id);
                                                setCampaignType('frame');
                                                const applied = applyCampaignTypeToLayout(layoutConfig, ct);
                                                if (applied.aspectRatio) {
                                                    setAspectRatio(applied.aspectRatio);
                                                }
                                                setLayoutConfig(applied.layout);
                                            }}
                                            className={`p-3 rounded-2xl border-2 text-left transition-all ${
                                                isSelected
                                                    ? 'border-purple-600 bg-white shadow-sm ring-2 ring-purple-200'
                                                    : 'border-purple-200/70 bg-white/70 hover:bg-white hover:border-purple-400'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-extrabold text-slate-900 truncate">
                                                    {ct.name_bn || ct.name}
                                                </span>
                                                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">
                                                    {ct.aspect_ratio}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-1 mt-1.5">
                                                {(ct.default_fields || []).slice(0, 4).map((f: string) => (
                                                    <span key={f} className="text-[9px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                                        {f}
                                                    </span>
                                                ))}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {/* 1. Classic Frame */}
                        <div
                            onClick={() => {
                                setCampaignType('frame');
                                setCampaignTypeId('');
                            }}
                            className={`p-5 rounded-3xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                                campaignType === 'frame' && !campaignTypeId
                                    ? 'border-brand-500 bg-brand-50/40 shadow-xs ring-2 ring-brand-100'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <div>
                                <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 border border-brand-100 flex items-center justify-center mb-3 shadow-xs">
                                    <Layers className="w-6 h-6" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{t('frameTwibbon')}</h3>
                                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                    {t('frameTwibbonDesc')}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-brand-600">
                                <span>{language === 'bn' ? 'স্ট্যান্ডার্ড কাটআউট' : 'Standard Cutout'}</span>
                            </div>
                        </div>

                        {/* 2. Custom Text & Name Badge (Advanced) */}
                        <div
                            onClick={() => {
                                setCampaignType('custom_text');
                                setCampaignTypeId('');
                            }}
                            className={`p-5 rounded-3xl border-2 cursor-pointer transition-all flex flex-col justify-between relative ${
                                campaignType === 'custom_text'
                                    ? 'border-violet-600 bg-violet-50/40 shadow-xs ring-2 ring-violet-100'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <span className="absolute top-3.5 right-3.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-violet-100 text-violet-700 border border-violet-200">
                                {language === 'bn' ? 'অ্যাডভান্সড' : 'Advanced'}
                            </span>
                            <div>
                                <div className="w-12 h-12 rounded-2xl bg-violet-50 text-violet-600 border border-violet-100 flex items-center justify-center mb-3 shadow-xs">
                                    <Type className="w-6 h-6" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{t('customTextType')}</h3>
                                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                    {t('customTextTypeDesc')}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-violet-600">
                                <span>{language === 'bn' ? 'ইন্টারেক্টিভ নাম ও টেক্সট' : 'Interactive Custom Text'}</span>
                            </div>
                        </div>

                        {/* 3. Event & Notice Poster (Juma'ar Khutbah, Mahfil, Seminars) */}
                        <div
                            onClick={() => {
                                setCampaignType('event_notice');
                                setCampaignTypeId('');
                            }}
                            className={`p-5 rounded-3xl border-2 cursor-pointer transition-all flex flex-col justify-between relative ${
                                campaignType === 'event_notice'
                                    ? 'border-blue-600 bg-blue-50/40 shadow-xs ring-2 ring-blue-100'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <span className="absolute top-3.5 right-3.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-100 text-blue-700 border border-blue-200">
                                {language === 'bn' ? 'পোস্টার ও খুতবা' : 'Event Poster'}
                            </span>
                            <div>
                                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center mb-3 shadow-xs">
                                    <Calendar className="w-6 h-6" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{t('eventNoticeType')}</h3>
                                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                    {t('eventNoticeTypeDesc')}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-blue-600">
                                <span>{language === 'bn' ? 'তারিখ, সময়, স্থান, নাম ও নোটিশ' : 'Date, Time, Venue, Name & Notice'}</span>
                            </div>
                        </div>

                        {/* 4. Greeting & Festival Card (Advanced) */}
                        <div
                            onClick={() => {
                                setCampaignType('greeting_card');
                                setCampaignTypeId('');
                            }}
                            className={`p-5 rounded-3xl border-2 cursor-pointer transition-all flex flex-col justify-between relative ${
                                campaignType === 'greeting_card'
                                    ? 'border-rose-500 bg-rose-50/40 shadow-xs ring-2 ring-rose-100'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <span className="absolute top-3.5 right-3.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200">
                                {language === 'bn' ? 'উৎসব ও কার্ড' : 'Festive'}
                            </span>
                            <div>
                                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center mb-3 shadow-xs">
                                    <Gift className="w-6 h-6" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{t('greetingCardType')}</h3>
                                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                    {t('greetingCardTypeDesc')}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-rose-600">
                                <span>{language === 'bn' ? 'শুভেচ্ছা বার্তা' : 'Wishes & Greeting'}</span>
                            </div>
                        </div>

                        {/* 4. Supporter Badge & Seal */}
                        <div
                            onClick={() => {
                                setCampaignType('sticker_badge');
                                setCampaignTypeId('');
                            }}
                            className={`p-5 rounded-3xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                                campaignType === 'sticker_badge'
                                    ? 'border-emerald-500 bg-emerald-50/40 shadow-xs ring-2 ring-emerald-100'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <div>
                                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center mb-3 shadow-xs">
                                    <Award className="w-6 h-6" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{t('stickerBadgeType')}</h3>
                                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                    {t('stickerBadgeTypeDesc')}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-emerald-600">
                                <span>{language === 'bn' ? 'সিল ও ক্রেস্ট' : 'Seal & Badge'}</span>
                            </div>
                        </div>

                        {/* 5. Background Canvas */}
                        <div
                            onClick={() => {
                                setCampaignType('background');
                                setCampaignTypeId('');
                            }}
                            className={`p-5 rounded-3xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                                campaignType === 'background'
                                    ? 'border-amber-500 bg-amber-50/40 shadow-xs ring-2 ring-amber-100'
                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                            }`}
                        >
                            <div>
                                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center mb-3 shadow-xs">
                                    <ImageIcon className="w-6 h-6" />
                                </div>
                                <h3 className="text-sm font-bold text-gray-900">{t('backgroundTwibbon')}</h3>
                                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                                    {t('backgroundTwibbonDesc')}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold text-amber-600">
                                <span>{language === 'bn' ? 'ব্যাকড্রপ আর্টওয়ার্ক' : 'Backdrop Canvas'}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 2: UPLOAD DESIGN */}
            {step === 2 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{t('step2')}</h2>
                        <p className="text-xs text-gray-500 mt-1">{t('uploadFrameHint')}</p>
                    </div>

                    <div className="border-2 border-dashed border-gray-200 rounded-3xl p-8 text-center hover:border-brand-400 transition-colors bg-gray-50/50">
                        {framePreviewUrl ? (
                            <div className="space-y-4">
                                <div 
                                    className="max-w-xs mx-auto aspect-square rounded-2xl overflow-hidden border border-gray-200 p-2 shadow-sm"
                                    style={{
                                        backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                        backgroundSize: '16px 16px',
                                        backgroundColor: '#FFFFFF',
                                    }}
                                >
                                    <img src={framePreviewUrl} alt="Frame Preview" className="w-full h-full object-contain" />
                                </div>
                                <label className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 rounded-xl cursor-pointer">
                                    <Upload className="w-4 h-4" />
                                    <span>Change Frame File</span>
                                    <input
                                        type="file"
                                        accept="image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => e.target.files?.[0] && handleFrameFile(e.target.files[0])}
                                    />
                                </label>
                            </div>
                        ) : (
                            <label className="flex flex-col items-center justify-center cursor-pointer py-8">
                                <div className="w-16 h-16 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center mb-4">
                                    <Upload className="w-8 h-8" />
                                </div>
                                <h3 className="text-base font-bold text-gray-900">{t('uploadFrameTitle')}</h3>
                                <p className="text-xs text-gray-500 max-w-sm mt-1">{t('uploadFrameHint')}</p>
                                <span className="mt-4 px-5 py-2.5 bg-brand-500 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-brand-600">
                                    Browse Files
                                </span>
                                <input
                                    type="file"
                                    accept="image/png,image/webp"
                                    className="hidden"
                                    onChange={(e) => e.target.files?.[0] && handleFrameFile(e.target.files[0])}
                                />
                            </label>
                        )}
                    </div>

                    {frameError && (
                        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{frameError}</span>
                        </div>
                    )}

                    {frameInspection && (
                        <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                            frameInspection.warnings.length > 0
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}>
                            <div className="flex flex-wrap items-center gap-2 font-extrabold">
                                <span className="inline-flex items-center gap-1">
                                    {frameInspection.warnings.length > 0 ? <AlertCircle className="w-4 h-4 text-amber-600" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                                    <span>{frameInspection.width}×{frameInspection.height}px</span>
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-white/80 text-[10px] border border-current/20">
                                    {frameInspection.hasTransparency
                                        ? (isBn ? `স্বচ্ছ অংশ: ${Math.round(frameInspection.transparentRatio * 100)}% ✓` : `Transparent: ${Math.round(frameInspection.transparentRatio * 100)}% ✓`)
                                        : (isBn ? 'স্বচ্ছ অংশ পাওয়া যায়নি!' : 'No transparency detected!')}
                                </span>
                                {frameInspection.aspectHint !== 'other' && (
                                    <span className="px-2 py-0.5 rounded-full bg-white/80 text-[10px] border border-current/20">
                                        {frameInspection.aspectHint}
                                    </span>
                                )}
                            </div>
                            {frameInspection.warnings.map((w, i) => (
                                <p key={i} className="text-[11px] font-semibold leading-snug">{w}</p>
                            ))}
                        </div>
                    )}

                    {framePreviewUrl && (
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1">
                                    {isBn ? 'মূল ফ্রেমের লেবেল (ঐচ্ছিক — যেমন: পুরুষ / সাধারণ)' : 'Primary Frame Label (Optional)'}
                                </label>
                                <input
                                    type="text"
                                    maxLength={60}
                                    value={primaryFrameLabel}
                                    onChange={(e) => setPrimaryFrameLabel(e.target.value)}
                                    placeholder={isBn ? 'যেমন: মূল ফ্রেম' : 'e.g. Default Frame'}
                                    className="w-full sm:max-w-xs px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                                />
                            </div>

                            {allowMultiFrame && maxExtraAllowed > 0 && (
                                <div className="p-4 rounded-2xl bg-violet-50/50 border border-violet-100 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <span className="text-xs font-bold text-slate-900 block">
                                                {isBn ? `অতিরিক্ত ফ্রেম ভেরিয়েশন (${extraFrames.length}/${maxExtraAllowed})` : `Extra Frame Variations (${extraFrames.length}/${maxExtraAllowed})`}
                                            </span>
                                            <span className="text-[11px] text-slate-500">
                                                {isBn ? 'পুরুষ/মহিলা, অতিথি/অংশগ্রহণকারী বা ভিন্ন রঙের বিকল্প যোগ করুন' : 'Add labeled variations like Male/Female, Speaker/Attendee, or colors'}
                                            </span>
                                        </div>
                                        {extraFrames.length < maxExtraAllowed && (
                                            <label className="px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all shadow-xs shrink-0">
                                                + {isBn ? 'ভেরিয়েশন যোগ' : 'Add Variation'}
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

                                    {extraFrames.length > 0 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                            {extraFrames.map((f, idx) => (
                                                <div key={idx} className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-violet-200 shadow-2xs">
                                                    <img
                                                        src={extraPreviewUrls[idx]}
                                                        alt={f.name}
                                                        className="w-11 h-11 rounded-lg object-contain bg-slate-100 border border-slate-200 shrink-0"
                                                    />
                                                    <div className="flex-1 min-w-0 space-y-1">
                                                        <input
                                                            type="text"
                                                            maxLength={60}
                                                            value={extraFrameLabels[idx] || ''}
                                                            onChange={(e) => setExtraFrameLabels((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                                                            placeholder={isBn ? `লেবেল #${idx + 2} (যেমন: মহিলা)` : `Label #${idx + 2}`}
                                                            className="w-full px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200"
                                                        />
                                                        <p className="text-[10px] text-slate-400 truncate">{f.name}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveExtraFrame(idx)}
                                                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                                                        aria-label="ভেরিয়েশন মুছুন"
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
                    )}
                </div>
            )}

            {/* STEP 3: CAMPAIGN DETAILS */}
            {step === 3 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{t('step3')}</h2>
                        <p className="text-xs text-gray-500 mt-1">Provide clear details to help people discover and support your cause</p>
                    </div>

                    {/* AI Campaign Co-Pilot Box */}
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                                <Sparkles className="w-4 h-4 text-emerald-600" />
                                <span>{language === 'bn' ? 'AI কো-পাইলট (১ ক্লিকে সব তথ্য লিখুন)' : 'AI Campaign Co-Pilot'}</span>
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                                {language === 'bn' ? 'বাংলা + ইংরেজি SEO' : 'Bilingual SEO'}
                            </span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                value={copilotTopic}
                                onChange={(e) => setCopilotTopic(e.target.value)}
                                placeholder={language === 'bn' ? 'বিষয় লিখুন (যেমন: পবিত্র ঈদ মোবারক ২০২৬ / মাহফিল পোস্টার)...' : 'Topic (e.g. Eid Mubarak 2026 Greeting Frame)...'}
                                className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-emerald-200 bg-white"
                            />
                            <button
                                type="button"
                                onClick={handleRunCopilot}
                                disabled={copilotLoading}
                                className="px-4 py-2 rounded-xl emerald-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-60 shrink-0"
                            >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>{copilotLoading ? 'তৈরি হচ্ছে...' : '✨ AI দিয়ে অটো-ফিল'}</span>
                            </button>
                        </div>
                        {copilotNotice && (
                            <p className="text-[11px] font-bold text-emerald-800">{copilotNotice}</p>
                        )}
                    </div>

                    <div className="space-y-4">
                        {/* Title (English) */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('titleLabel')} (English) *</label>
                            <input
                                type="text"
                                required
                                value={title}
                                onChange={(e) => handleTitleChange(e.target.value)}
                                placeholder="e.g. 55th National Independence Day"
                                className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                            />
                        </div>

                        {/* Title (Bengali) */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('titleLabel')} (বাংলা - ঐচ্ছিক)</label>
                            <input
                                type="text"
                                value={titleBn}
                                onChange={(e) => setTitleBn(e.target.value)}
                                placeholder="যেমন: মহান স্বাধীনতা দিবস ২০২৬"
                                className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-bengali"
                            />
                        </div>

                        {/* Slug */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('slugLabel')} *</label>
                            <div className="flex items-center">
                                <span className="px-3 py-2.5 text-xs text-gray-500 bg-gray-100 border border-r-0 border-gray-200 rounded-l-xl select-none">
                                    /campaigns/
                                </span>
                                <input
                                    type="text"
                                    required
                                    value={slug}
                                    onChange={(e) => {
                                        setSlugEdited(true);
                                        setSlug(e.target.value);
                                    }}
                                    placeholder="independence-day-2026"
                                    className="flex-1 px-4 py-2.5 text-sm rounded-r-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                                />
                            </div>
                        </div>

                        {/* Category */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('categoryLabel')} *</label>
                            <select
                                value={categoryId}
                                onChange={(e) => setCategoryId(Number(e.target.value))}
                                className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                            >
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {language === 'bn' && c.name_bn ? c.name_bn : c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Description (English) */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('descriptionLabel')} (English)</label>
                            <textarea
                                rows={3}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Tell supporters why they should join your campaign..."
                                className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                            />
                        </div>

                        {/* Description (Bengali) */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('descriptionLabel')} (বাংলা - ঐচ্ছিক)</label>
                            <textarea
                                rows={3}
                                value={descriptionBn}
                                onChange={(e) => setDescriptionBn(e.target.value)}
                                placeholder="ক্যাম্পেইনের বার্তা লিখুন..."
                                className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-bengali"
                            />
                        </div>

                        {/* Tags */}
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-700">{t('tagsLabel')}</label>
                            <input
                                type="text"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                                placeholder="independence, celebration, bangladesh"
                                className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                            />
                        </div>

                        {/* Smart Caption & Auto-Hashtags Template (Twibbonize Feature) */}
                        <div className="p-4 rounded-2xl bg-violet-50/60 border border-violet-100 space-y-3">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-slate-800 block">
                                    {language === 'bn' ? 'স্মার্ট সোশ্যাল ক্যাপশন ও হ্যাশট্যাগ (ঐচ্ছিক)' : 'Smart Social Caption Template (Optional)'}
                                </label>
                                <span className="text-[11px] text-slate-500 block">
                                    {language === 'bn' ? 'সমর্থকরা ফ্রেম ডাউনলোড করে ১-ক্লিকে এই ক্যাপশনটি সোশ্যাল মিডিয়ায় শেয়ার করতে পারবে' : 'Supporters can 1-click copy this preset caption & hashtags when sharing their photo'}
                                </span>
                                <textarea
                                    rows={2}
                                    value={captionTemplate}
                                    onChange={(e) => setCaptionTemplate(e.target.value)}
                                    placeholder={language === 'bn' ? 'যেমন: আমি এই ক্যাম্পেইনকে সমর্থন করছি! আপনার ছবি তৈরি করুন... #ATRBD' : 'e.g. I support this campaign! Frame your photo at... #ATRBD #Twibbon'}
                                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-violet-200 bg-white focus:ring-2 focus:ring-brand-500"
                                />
                            </div>

                            {/* External Action / Donation / RSVP Link */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-800">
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
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-800">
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
                </div>
            )}

            {/* STEP 4: PLACEMENT SETTINGS */}
            {step === 4 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{t('step4')}</h2>
                        <p className="text-xs text-gray-500 mt-1">Configure default canvas proportions and initial photo zoom</p>
                    </div>

                    <div className="space-y-5">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-700 block">{t('aspectRatio')}</label>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                {[
                                    { id: '1:1', label: '1:1 Square', desc: '1080×1080' },
                                    { id: '4:5', label: '4:5 Portrait', desc: '1080×1350' },
                                    { id: '3:4', label: '3:4 Poster', desc: '1080×1440' },
                                    { id: '9:16', label: '9:16 Story', desc: '1080×1920' },
                                    { id: '16:9', label: '16:9 Banner', desc: '1920×1080' },
                                ].map((ratio) => (
                                    <button
                                        key={ratio.id}
                                        type="button"
                                        onClick={() => setAspectRatio(ratio.id as any)}
                                        className={`p-4 rounded-2xl border-2 text-left transition-all ${
                                            aspectRatio === ratio.id
                                                ? 'border-brand-500 bg-brand-50 text-brand-700'
                                                : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                        }`}
                                    >
                                        <div className="font-bold text-sm">{ratio.label}</div>
                                        <div className="text-[11px] text-gray-500 mt-1">{ratio.desc}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs font-bold text-gray-700">
                                <span>Default Initial Zoom</span>
                                <span>{Math.round(defaultZoom * 100)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0.5"
                                max="2"
                                step="0.1"
                                value={defaultZoom}
                                onChange={(e) => setDefaultZoom(parseFloat(e.target.value))}
                                className="w-full accent-brand-500"
                            />
                        </div>

                        {(campaignType === 'custom_text' || campaignType === 'greeting_card') && (
                            <div className="p-4 rounded-2xl bg-gradient-to-r from-violet-50 to-indigo-50 border border-violet-100/80 flex items-start gap-3">
                                <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0 mt-0.5">
                                    <Sparkles className="w-4 h-4" />
                                </div>
                                <div className="text-xs">
                                    <span className="font-bold text-violet-900 block">
                                        {language === 'bn' ? 'অ্যাডভান্সড কাস্টম টেক্সট সক্রিয়' : 'Advanced Interactive Text Active'}
                                    </span>
                                    <span className="text-violet-700/80 mt-0.5 block leading-relaxed">
                                        {language === 'bn' 
                                            ? 'সাপোর্টাররা ফটো স্টুডিওতে তাদের নিজের নাম, পদবী, জেলা বা শুভেচ্ছা বার্তা লিখে ফ্রেমের সাথে অ্যাডজাস্ট করে ডাউনলোড করতে পারবেন।'
                                            : 'Supporters will be able to type and customize their own name, designation, district, or personal message directly on this frame.'}
                                    </span>
                                </div>
                            </div>
                        )}

                        {campaignType === 'event_notice' && (
                            <div className="pt-6 border-t border-gray-100">
                                <SlotConfigurator
                                    frameUrl={framePreviewUrl || ''}
                                    config={slotsConfig}
                                    onChange={(newConf) => setSlotsConfig(newConf)}
                                    aspectRatio={aspectRatio}
                                />
                            </div>
                        )}

                        {campaignType === 'event_notice' ? (
                            <details className="pt-4 border-t border-gray-100">
                                <summary className="cursor-pointer p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs font-extrabold text-emerald-900 flex items-center justify-between list-none">
                                    <span className="flex items-center gap-2">
                                        <Info className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                                        <span>{isBn ? 'ঐচ্ছিক: অতিরিক্ত ডাইনামিক টেক্সট ফিল্ড যুক্ত করুন' : 'Optional: Add Extra Dynamic Text Fields'}</span>
                                    </span>
                                    <span className="text-[11px] font-bold text-emerald-700">{isBn ? 'খুলুন ▾' : 'Expand ▾'}</span>
                                </summary>
                                <div className="mt-4">
                                    <DynamicLayoutBuilder
                                        campaignTypes={campaignTypes}
                                        selectedTypeId={campaignTypeId}
                                        onSelectTypeId={setCampaignTypeId}
                                        layoutConfig={layoutConfig}
                                        onChangeLayout={setLayoutConfig}
                                        previewImageUrl={framePreviewUrl}
                                        aspectRatio={aspectRatio}
                                        onChangeAspectRatio={setAspectRatio}
                                    />
                                </div>
                            </details>
                        ) : (
                            <div className="pt-6 border-t border-gray-100 space-y-2">
                                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-[11px] font-semibold text-emerald-900 flex items-center gap-2">
                                    <Info className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                                    <span>
                                        {isBn
                                            ? 'ঐচ্ছিক: নিচের ডাইনামিক লেআউট বিল্ডার দিয়ে সাপোর্টারদের জন্য নাম/পদবী/তারিখ ইত্যাদি অতিরিক্ত কাস্টম ফিল্ড যুক্ত ও সাজাতে পারবেন।'
                                            : 'Optional: Use the dynamic layout builder below to add and position custom supporter fields (name, role, date).'}
                                    </span>
                                </div>
                                <DynamicLayoutBuilder
                                    campaignTypes={campaignTypes}
                                    selectedTypeId={campaignTypeId}
                                    onSelectTypeId={setCampaignTypeId}
                                    layoutConfig={layoutConfig}
                                    onChangeLayout={setLayoutConfig}
                                    previewImageUrl={framePreviewUrl}
                                    aspectRatio={aspectRatio}
                                    onChangeAspectRatio={setAspectRatio}
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* STEP 5: PREVIEW */}
            {step === 5 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{t('step5')}</h2>
                        <p className="text-xs text-gray-500 mt-1">Review your campaign frame before publishing to the community</p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-6 items-center">
                        <div
                            className={`w-64 rounded-2xl overflow-hidden border-2 border-brand-200 relative p-2 shadow-lg ${
                                aspectRatio === '4:5'
                                    ? 'aspect-[4/5]'
                                    : aspectRatio === '3:4'
                                        ? 'aspect-[3/4]'
                                        : aspectRatio === '9:16'
                                            ? 'aspect-[9/16]'
                                            : aspectRatio === '16:9'
                                                ? 'aspect-video w-80'
                                                : 'aspect-square'
                            }`}
                            style={{
                                backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
                                backgroundSize: '16px 16px',
                                backgroundColor: '#F8FAFC',
                            }}
                        >
                            {framePreviewUrl && (
                                <img src={framePreviewUrl} alt="Frame" className="w-full h-full object-contain" />
                            )}
                        </div>

                        <div className="space-y-3 flex-1 text-sm">
                            <div>
                                <span className="text-xs text-gray-400 uppercase font-bold tracking-wider">Title</span>
                                <h3 className="text-lg font-extrabold text-gray-900">{title}</h3>
                                {titleBn && <p className="text-sm text-gray-600 font-bengali">{titleBn}</p>}
                            </div>

                            <div>
                                <span className="text-xs text-gray-400 uppercase font-bold tracking-wider">URL</span>
                                <p className="text-xs text-brand-600 font-mono">/campaigns/{slug}</p>
                            </div>

                            {description && (
                                <div>
                                    <span className="text-xs text-gray-400 uppercase font-bold tracking-wider">Description</span>
                                    <p className="text-xs text-gray-600 leading-relaxed">{description}</p>
                                </div>
                            )}

                            {/* Active Advanced Config Summary */}
                            <div className="flex flex-wrap gap-1.5 pt-2">
                                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                                    {aspectRatio}
                                </span>
                                <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 text-[11px] font-bold">
                                    {campaignTypeId
                                        ? (campaignTypes.find((ct: any) => String(ct.id) === String(campaignTypeId))?.name_bn
                                            || campaignTypes.find((ct: any) => String(ct.id) === String(campaignTypeId))?.name
                                            || campaignType)
                                        : campaignType}
                                </span>
                                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${isPremium && canSellPaid ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                                    {isPremium && canSellPaid ? `PRO ৳${Math.max(10, price || 30)}` : (isBn ? 'ফ্রি' : 'Free')}
                                </span>
                                {layoutConfig.fields.filter((f) => f.enabled).map((f) => (
                                    <span key={f.id} className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                        {f.labelBn || f.label}
                                    </span>
                                ))}
                            </div>

                            {ogPreviewUrl && (
                                <div className="pt-2 space-y-1">
                                    <span className="text-[11px] text-gray-400 uppercase font-bold tracking-wider block">
                                        {isBn ? 'কাস্টম শেয়ার ব্যানার' : 'Custom Share Banner'}
                                    </span>
                                    <img src={ogPreviewUrl} alt="Custom OG" className="w-48 aspect-[1200/630] object-cover rounded-xl border border-emerald-200" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 6: PUBLISH */}
            {step === 6 && (
                <div className="space-y-6 text-center py-6 animate-in fade-in duration-200">
                    <div className="w-16 h-16 mx-auto rounded-full bg-green-100 text-green-600 flex items-center justify-center">
                        <Sparkles className="w-8 h-8" />
                    </div>

                    <div>
                        <h2 className="text-2xl font-black text-gray-900">Ready to Launch!</h2>
                        <p className="text-xs text-gray-500 max-w-md mx-auto mt-1">
                            Your campaign is prepared. You can publish it immediately to make it live for the world or save as draft.
                        </p>
                    </div>

                    {canSellPaid && (
                        <div className="max-w-md mx-auto p-4 rounded-2xl bg-brand-50/60 border border-emerald-200 text-left space-y-2.5">
                            <label className="flex items-center justify-between cursor-pointer text-xs font-extrabold text-slate-900">
                                <span>পেইড (PRO) ফ্রেম হিসেবে বিক্রি করুন</span>
                                <input
                                    type="checkbox"
                                    checked={isPremium}
                                    onChange={(e) => setIsPremium(e.target.checked)}
                                    className="rounded text-brand-600 focus:ring-brand-500"
                                />
                            </label>
                            {isPremium && (
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                        ফ্রেমের দাম (৳) — বিক্রি হলে আপনার লেভেল অনুযায়ী কমিশন ওয়ালেটে জমা হবে
                                    </label>
                                    <input
                                        type="number"
                                        min={10}
                                        max={50000}
                                        value={price}
                                        onChange={(e) => setPrice(Number(e.target.value) || 10)}
                                        className="w-full px-3 py-2 rounded-xl border border-emerald-200 text-xs font-black bg-white"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Optional Custom 1200x630 Share Banner */}
                    <div className="max-w-md mx-auto p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-left space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <p className="text-xs font-extrabold text-slate-900">
                                    {isBn ? 'কাস্টম শেয়ার ইমেজ (1200×630 — ঐচ্ছিক)' : 'Custom Share Banner (1200×630 — Optional)'}
                                </p>
                                <p className="text-[11px] text-slate-600">
                                    {isBn ? 'বাংলায় নিখুঁত Facebook/WhatsApp প্রিভিউ চাইলে দিন।' : 'Optional custom banner for Facebook/WhatsApp link previews.'}
                                </p>
                            </div>
                            <label className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shrink-0">
                                {isBn ? 'আপলোড' : 'Upload'}
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    className="hidden"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        setOgImageFile(f);
                                        setOgPreviewUrl(URL.createObjectURL(f));
                                    }}
                                />
                            </label>
                        </div>
                        {ogPreviewUrl && (
                            <div className="relative">
                                <img src={ogPreviewUrl} alt="Share Banner Preview" className="w-full aspect-[1200/630] object-cover rounded-xl border border-emerald-200" />
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOgImageFile(null);
                                        setOgPreviewUrl(null);
                                    }}
                                    className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-slate-900/80 text-white text-[10px] font-bold"
                                >
                                    {isBn ? 'বাদ দিন' : 'Clear'}
                                </button>
                            </div>
                        )}
                    </div>

                    {wizardMode === 'quick' && (
                        <button
                            type="button"
                            onClick={() => {
                                setWizardMode('full');
                                setStep(4);
                            }}
                            className="text-xs font-bold text-brand-700 hover:underline"
                        >
                            {isBn ? '⚙️ স্লট বা কাস্টম লেআউট কনফিগার করতে চান? অ্যাডভান্সড ধাপ ৪ খুলুন' : '⚙️ Want custom slots or layout? Open Advanced Step 4'}
                        </button>
                    )}

                    <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto pt-4">
                        <button
                            type="button"
                            onClick={() => handleSubmit('published')}
                            disabled={isSubmitting}
                            className="flex-1 py-3 px-6 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl shadow-md shadow-brand-500/25 active:scale-95 transition-all text-xs"
                        >
                            {isSubmitting ? 'Publishing...' : t('publishButton')}
                        </button>

                        <button
                            type="button"
                            onClick={() => handleSubmit('draft')}
                            disabled={isSubmitting}
                            className="flex-1 py-3 px-6 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-all text-xs"
                        >
                            {t('saveDraftButton')}
                        </button>
                    </div>
                </div>
            )}

            {/* Bottom Wizard Navigation Buttons */}
            <div className="border-t border-gray-100 pt-6 flex items-center justify-between">
                {prevStepNum !== null ? (
                    <button
                        type="button"
                        onClick={() => setStep(prevStepNum)}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-all"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>{isBn ? 'আগের ধাপ' : 'Previous'}</span>
                    </button>
                ) : <div />}

                {nextStepNum !== null && (
                    <button
                        type="button"
                        onClick={() => setStep(nextStepNum)}
                        disabled={!canProceed()}
                        className={`flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white rounded-xl shadow-md transition-all ${
                            canProceed()
                                ? 'bg-brand-500 hover:bg-brand-600 shadow-brand-500/25 active:scale-95'
                                : 'bg-gray-300 cursor-not-allowed'
                        }`}
                    >
                        <span>{isBn ? 'পরবর্তী ধাপ' : 'Next Step'}</span>
                        <ArrowRight className="w-4 h-4" />
                    </button>
                )}
            </div>
        </div>
    );
}

