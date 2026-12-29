import React, { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Wand2, Plus, Trash2, Edit2, Check, X, Sparkles, UserCheck,
    Calendar, Award, Megaphone, CreditCard, Gift, Heart,
    Type, Palette, AlignLeft, AlignCenter, AlignRight, WrapText,
    Search, Layers, CheckCircle2, Eye, Sliders, Maximize2, Copy,
    AlertCircle, ArrowUp, ArrowDown
} from 'lucide-react';
import { BANGLA_FONT_OPTIONS, getFontStack } from '@/lib/canvasTextHelpers';
import {
    TextFieldConfig,
    TEXT_COLOR_SWATCHES,
    SHADOW_COLOR_SWATCHES,
} from '@/Components/DynamicLayoutBuilder';

interface CampaignType {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    icon: string;
    aspect_ratio: string;
    default_fields: string[];
    field_presets?: Record<string, Partial<TextFieldConfig>> | null;
    is_active: boolean;
    campaigns_count?: number;
}

const AVAILABLE_FIELDS = [
    { id: 'photo', label: 'ছবি (Photo Slot)', labelBn: 'ছবি', isText: false },
    { id: 'name', label: 'নাম (Full Name)', labelBn: 'আপনার নাম', isText: true },
    { id: 'designation', label: 'পদবি (Designation)', labelBn: 'পদবি / পরিচয়', isText: true },
    { id: 'organization', label: 'প্রতিষ্ঠান / ঠিকানা (Org/Address)', labelBn: 'প্রতিষ্ঠান / ঠিকানা', isText: true },
    { id: 'slogan', label: 'স্লোগান / বার্তা (Slogan)', labelBn: 'স্লোগান / বার্তা', isText: true },
];

const ICON_OPTIONS = [
    { id: 'Sparkles', icon: Sparkles, label: 'Sparkles' },
    { id: 'UserCheck', icon: UserCheck, label: 'Profile' },
    { id: 'Calendar', icon: Calendar, label: 'Event' },
    { id: 'Award', icon: Award, label: 'Award' },
    { id: 'Megaphone', icon: Megaphone, label: 'Campaign' },
    { id: 'CreditCard', icon: CreditCard, label: 'ID Card' },
    { id: 'Gift', icon: Gift, label: 'Greeting' },
    { id: 'Heart', icon: Heart, label: 'Social' },
];

const RATIO_OPTIONS = ['1:1', '4:5', '3:4', '9:16', '16:9'] as const;

const hexToRgba = (hex: string, opacity: number): string => {
    const clean = (hex || '#064e3b').replace('#', '');
    if (clean.length !== 6) return `rgba(6, 78, 59, ${opacity})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, opacity))})`;
};

const DEFAULT_PRESET = (fieldId: string, idx: number = 0): Partial<TextFieldConfig> => {
    const labelMap: Record<string, string> = {
        name: 'আপনার নাম',
        designation: 'পদবি / পরিচয়',
        organization: 'প্রতিষ্ঠান / ঠিকানা',
        slogan: 'স্লোগান / বার্তা',
    };
    const defaultYMap: Record<string, number> = {
        name: 78,
        designation: 86,
        organization: 92,
        slogan: 12,
    };
    const defaultSizeMap: Record<string, number> = {
        name: 44,
        designation: 28,
        organization: 22,
        slogan: 30,
    };
    const defaultColorMap: Record<string, string> = {
        name: '#FFFFFF',
        designation: '#FDE047',
        organization: '#E2E8F0',
        slogan: '#FFFFFF',
    };

    return {
        labelBn: labelMap[fieldId] || fieldId,
        fontFamily: fieldId === 'name' || fieldId === 'slogan' ? 'Bornomala' : 'Hind Siliguri',
        fontWeight: fieldId === 'designation' || fieldId === 'organization' ? '600' : 'bold',
        fontSize: defaultSizeMap[fieldId] ?? 30,
        color: defaultColorMap[fieldId] ?? '#FFFFFF',
        align: 'center',
        shadowEnabled: true,
        shadowColor: '#000000',
        shadowBlur: 6,
        shadowOffsetX: 0,
        shadowOffsetY: 2,
        strokeEnabled: false,
        strokeColor: '#000000',
        strokeWidth: 2,
        bgEnabled: false,
        bgColor: '#064e3b',
        bgOpacity: 0.65,
        bgRadius: 16,
        autoShrink: true,
        rotation: 0,
        letterSpacing: 0,
        maxWidth: 82,
        maxLines: 2,
        lineHeight: 1.25,
        x: 50,
        y: defaultYMap[fieldId] ?? Math.min(92, 68 + idx * 8),
    };
};

interface TemplatePack {
    id: string;
    label: string;
    name: string;
    name_bn: string;
    icon: string;
    aspect_ratio: string;
    fields: string[];
    presets: Record<string, Partial<TextFieldConfig>>;
}

const TEMPLATE_PACKS: TemplatePack[] = [
    {
        id: 'election',
        label: 'নির্বাচনী পোস্টার',
        name: 'Election Poster',
        name_bn: 'নির্বাচনী পোস্টার',
        icon: 'Megaphone',
        aspect_ratio: '4:5',
        fields: ['photo', 'slogan', 'name', 'designation', 'organization'],
        presets: {
            slogan: { ...DEFAULT_PRESET('slogan'), labelBn: 'নির্বাচনী স্লোগান', y: 12, color: '#FDE047', fontSize: 32, bgEnabled: true, bgColor: '#064e3b', bgOpacity: 0.78 },
            name: { ...DEFAULT_PRESET('name'), labelBn: 'প্রার্থী / সমর্থকের নাম', y: 78, fontFamily: 'Bornomala', fontWeight: '800', fontSize: 46, strokeEnabled: true, strokeColor: '#022c22', strokeWidth: 2 },
            designation: { ...DEFAULT_PRESET('designation'), labelBn: 'পদবি / প্রতীক', y: 86, color: '#FDE047', fontSize: 28 },
            organization: { ...DEFAULT_PRESET('organization'), labelBn: 'এলাকা / ওয়ার্ড', y: 92, color: '#FFFFFF', fontSize: 22 },
        },
    },
    {
        id: 'mahfil',
        label: 'মাহফিল / ইভেন্ট',
        name: 'Event & Mahfil Poster',
        name_bn: 'মাহফিল ও ইভেন্ট পোস্টার',
        icon: 'Calendar',
        aspect_ratio: '3:4',
        fields: ['photo', 'slogan', 'name', 'designation'],
        presets: {
            slogan: { ...DEFAULT_PRESET('slogan'), labelBn: 'অনুষ্ঠানের শিরোনাম', y: 14, fontFamily: 'Noto Serif Bengali', color: '#FEF3C7', fontSize: 34 },
            name: { ...DEFAULT_PRESET('name'), labelBn: 'বক্তা / অতিথির নাম', y: 78, fontFamily: 'Bornomala', color: '#FFFFFF', fontSize: 42 },
            designation: { ...DEFAULT_PRESET('designation'), labelBn: 'তারিখ ও স্থান', y: 87, fontFamily: 'Hind Siliguri', color: '#FDE047', fontSize: 24, maxLines: 2 },
        },
    },
    {
        id: 'greeting',
        label: 'ঈদ / শুভেচ্ছা কার্ড',
        name: 'Festive Greeting Card',
        name_bn: 'ঈদ ও শুভেচ্ছা কার্ড',
        icon: 'Gift',
        aspect_ratio: '1:1',
        fields: ['photo', 'slogan', 'name', 'designation'],
        presets: {
            slogan: { ...DEFAULT_PRESET('slogan'), labelBn: 'শুভেচ্ছা বার্তা', y: 15, fontFamily: 'Baloo Da 2', color: '#FDE047', fontSize: 34 },
            name: { ...DEFAULT_PRESET('name'), labelBn: 'শুভেচ্ছান্তে (নাম)', y: 81, fontFamily: 'Bornomala', color: '#FFFFFF', fontSize: 42 },
            designation: { ...DEFAULT_PRESET('designation'), labelBn: 'পরিচয় / প্রতিষ্ঠান', y: 89, color: '#D1FAE5', fontSize: 24 },
        },
    },
    {
        id: 'idcard',
        label: 'অফিসিয়াল আইডি কার্ড',
        name: 'Official ID Card',
        name_bn: 'অফিসিয়াল আইডি কার্ড',
        icon: 'CreditCard',
        aspect_ratio: '3:4',
        fields: ['photo', 'name', 'designation', 'organization'],
        presets: {
            name: { ...DEFAULT_PRESET('name'), labelBn: 'সদস্যের নাম', y: 68, fontFamily: 'Hind Siliguri', fontWeight: '800', fontSize: 38 },
            designation: { ...DEFAULT_PRESET('designation'), labelBn: 'পদবি / রোল', y: 76, color: '#FDE047', fontSize: 26, bgEnabled: true, bgColor: '#047857', bgOpacity: 0.85, bgRadius: 20 },
            organization: { ...DEFAULT_PRESET('organization'), labelBn: 'প্রতিষ্ঠান / আইডি নং', y: 86, color: '#FFFFFF', fontSize: 22 },
        },
    },
];

export default function AdminCampaignTypes({ campaignTypes = [] }: { campaignTypes: CampaignType[] }) {
    const pageProps = usePage().props as any;
    const serverErrors = (pageProps?.errors || {}) as Record<string, string>;

    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [icon, setIcon] = useState('Sparkles');
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const [isActive, setIsActive] = useState(true);
    const [defaultFields, setDefaultFields] = useState<string[]>(['photo', 'name']);
    const [fieldPresets, setFieldPresets] = useState<Record<string, Partial<TextFieldConfig>>>({
        name: DEFAULT_PRESET('name', 0),
    });
    const [activePresetKey, setActivePresetKey] = useState<string>('name');
    const [customFieldInput, setCustomFieldInput] = useState('');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [samplePreviewText, setSamplePreviewText] = useState('বাংলাদেশ আমাদের প্রিয় জন্মভূমি ও গর্বের প্রতীক');

    const combinedErrors = { ...serverErrors, ...formErrors };

    const textFields = useMemo(
        () => defaultFields.filter((f) => f !== 'photo'),
        [defaultFields],
    );

    const getPreset = (fieldId: string, idx: number = 0): Partial<TextFieldConfig> => ({
        ...DEFAULT_PRESET(fieldId, idx),
        ...(fieldPresets[fieldId] || {}),
    });

    const updatePreset = (fieldId: string, patch: Partial<TextFieldConfig>) => {
        setFieldPresets((prev) => ({
            ...prev,
            [fieldId]: {
                ...DEFAULT_PRESET(fieldId),
                ...(prev[fieldId] || {}),
                ...patch,
            },
        }));
    };

    const toggleField = (fieldId: string) => {
        setDefaultFields((prev) => {
            const exists = prev.includes(fieldId);
            const next = exists ? prev.filter((f) => f !== fieldId) : [...prev, fieldId];
            if (!exists && fieldId !== 'photo') {
                setFieldPresets((fp) => ({
                    ...fp,
                    [fieldId]: fp[fieldId] || DEFAULT_PRESET(fieldId, next.length),
                }));
                setActivePresetKey(fieldId);
            } else if (exists && activePresetKey === fieldId) {
                const nextText = next.find((f) => f !== 'photo');
                setActivePresetKey(nextText || '');
            }
            return next;
        });
    };

    const moveField = (fieldId: string, dir: -1 | 1) => {
        setDefaultFields((prev) => {
            const idx = prev.indexOf(fieldId);
            const target = idx + dir;
            if (idx < 0 || target < 0 || target >= prev.length) return prev;
            const copy = [...prev];
            [copy[idx], copy[target]] = [copy[target], copy[idx]];
            return copy;
        });
    };

    const handleAddCustomField = () => {
        const trimmed = customFieldInput.trim();
        if (!trimmed) return;
        if (!defaultFields.includes(trimmed)) {
            setDefaultFields((prev) => [...prev, trimmed]);
            setFieldPresets((prev) => ({
                ...prev,
                [trimmed]: DEFAULT_PRESET(trimmed, defaultFields.length),
            }));
        }
        setActivePresetKey(trimmed);
        setCustomFieldInput('');
    };

    const applyTemplatePack = (pack: TemplatePack) => {
        setEditingId(null);
        setFormErrors({});
        setName(pack.name);
        setNameBn(pack.name_bn);
        setIcon(pack.icon);
        setAspectRatio(pack.aspect_ratio);
        setIsActive(true);
        setDefaultFields([...pack.fields]);
        const merged: Record<string, Partial<TextFieldConfig>> = {};
        pack.fields.filter((f) => f !== 'photo').forEach((fid, idx) => {
            merged[fid] = { ...DEFAULT_PRESET(fid, idx), ...(pack.presets[fid] || {}) };
        });
        setFieldPresets(merged);
        const firstText = pack.fields.find((f) => f !== 'photo');
        setActivePresetKey(firstText || '');
    };

    const resetForm = () => {
        setEditingId(null);
        setFormErrors({});
        setName('');
        setNameBn('');
        setIcon('Sparkles');
        setAspectRatio('1:1');
        setIsActive(true);
        setDefaultFields(['photo', 'name']);
        setFieldPresets({ name: DEFAULT_PRESET('name', 0) });
        setActivePresetKey('name');
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) {
            setFormErrors({ name: 'টাইপের ইংরেজি নাম লেখা আবশ্যক।' });
            return;
        }
        setIsSubmitting(true);
        setFormErrors({});

        const activePresets: Record<string, Partial<TextFieldConfig>> = {};
        defaultFields
            .filter((f) => f !== 'photo')
            .forEach((f, idx) => {
                activePresets[f] = getPreset(f, idx);
            });

        const payload: any = {
            name: name.trim(),
            name_bn: nameBn.trim() || name.trim(),
            icon,
            aspect_ratio: aspectRatio,
            default_fields: defaultFields,
            field_presets: activePresets,
            is_active: isActive,
        };

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                resetForm();
            },
            onError: (errs: Record<string, string>) => {
                setFormErrors(errs);
            },
            onFinish: () => {
                setIsSubmitting(false);
            },
        };

        if (editingId) {
            router.put(`/admin/campaign-types/${editingId}`, payload, options);
        } else {
            router.post('/admin/campaign-types', payload, options);
        }
    };

    const handleEdit = (ct: CampaignType) => {
        const fields = Array.isArray(ct.default_fields) && ct.default_fields.length > 0 ? ct.default_fields : ['photo', 'name'];
        const incomingPresets = ct.field_presets || {};
        const mergedPresets: Record<string, Partial<TextFieldConfig>> = {};
        fields
            .filter((f) => f !== 'photo')
            .forEach((f, idx) => {
                mergedPresets[f] = {
                    ...DEFAULT_PRESET(f, idx),
                    ...(incomingPresets[f] || {}),
                };
            });

        setFormErrors({});
        setEditingId(ct.id);
        setName(ct.name);
        setNameBn(ct.name_bn || '');
        setIcon(ct.icon || 'Sparkles');
        setAspectRatio(ct.aspect_ratio || '1:1');
        setIsActive(ct.is_active !== false);
        setDefaultFields(fields);
        setFieldPresets(mergedPresets);
        const firstText = fields.find((f) => f !== 'photo');
        setActivePresetKey(firstText || '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleClone = (ct: CampaignType) => {
        const fields = Array.isArray(ct.default_fields) && ct.default_fields.length > 0 ? ct.default_fields : ['photo', 'name'];
        const incomingPresets = ct.field_presets || {};
        const mergedPresets: Record<string, Partial<TextFieldConfig>> = {};
        fields
            .filter((f) => f !== 'photo')
            .forEach((f, idx) => {
                mergedPresets[f] = {
                    ...DEFAULT_PRESET(f, idx),
                    ...(incomingPresets[f] || {}),
                };
            });

        setFormErrors({});
        setEditingId(null);
        setName(`${ct.name} (Copy)`);
        setNameBn(`${ct.name_bn || ct.name} (কপি)`);
        setIcon(ct.icon || 'Sparkles');
        setAspectRatio(ct.aspect_ratio || '1:1');
        setIsActive(true);
        setDefaultFields(fields);
        setFieldPresets(mergedPresets);
        const firstText = fields.find((f) => f !== 'photo');
        setActivePresetKey(firstText || '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCopyStyleToAllPresets = () => {
        if (!activePresetKey) return;
        const src = getPreset(activePresetKey);
        const shared: Partial<TextFieldConfig> = {
            fontFamily: src.fontFamily,
            fontWeight: src.fontWeight,
            color: src.color,
            align: src.align,
            shadowEnabled: src.shadowEnabled,
            shadowColor: src.shadowColor,
            shadowBlur: src.shadowBlur,
            shadowOffsetX: src.shadowOffsetX,
            shadowOffsetY: src.shadowOffsetY,
            strokeEnabled: src.strokeEnabled,
            strokeColor: src.strokeColor,
            strokeWidth: src.strokeWidth,
            bgEnabled: src.bgEnabled,
            bgColor: src.bgColor,
            bgOpacity: src.bgOpacity,
            bgRadius: src.bgRadius,
            autoShrink: src.autoShrink,
            letterSpacing: src.letterSpacing,
            lineHeight: src.lineHeight,
        };
        setFieldPresets((prev) => {
            const next = { ...prev };
            textFields.forEach((fid, idx) => {
                next[fid] = {
                    ...DEFAULT_PRESET(fid, idx),
                    ...(prev[fid] || {}),
                    ...shared,
                };
            });
            return next;
        });
    };

    const handleToggleActive = (ct: CampaignType) => {
        router.put(`/admin/campaign-types/${ct.id}`, {
            name: ct.name,
            name_bn: ct.name_bn || ct.name,
            icon: ct.icon || 'Sparkles',
            aspect_ratio: ct.aspect_ratio || '1:1',
            default_fields: ct.default_fields || ['photo', 'name'],
            field_presets: (ct.field_presets || {}) as any,
            is_active: !ct.is_active,
        }, { preserveScroll: true });
    };

    const handleDelete = (ct: CampaignType) => {
        const count = ct.campaigns_count || 0;
        const msg = count > 0
            ? `এই ক্যাম্পেইন টাইপটির সাথে ${count}টি ক্যাম্পেইন যুক্ত আছে। মুছে ফেললে সেগুলোর টাইপ লিংক বিচ্ছিন্ন হবে (ফ্রেম মুছবে না)। নিশ্চিত?`
            : 'এই ক্যাম্পেইন টাইপটি মুছে ফেলতে চান?';
        if (!confirm(msg)) return;
        router.delete(`/admin/campaign-types/${ct.id}`, { preserveScroll: true });
    };

    const activePreset = activePresetKey && textFields.includes(activePresetKey)
        ? getPreset(activePresetKey)
        : null;

    const filteredTypes = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return campaignTypes.filter((ct) => {
            if (statusFilter === 'active' && !ct.is_active) return false;
            if (statusFilter === 'inactive' && ct.is_active) return false;
            if (!q) return true;
            return ct.name.toLowerCase().includes(q)
                || (ct.name_bn || '').toLowerCase().includes(q)
                || (ct.slug || '').toLowerCase().includes(q)
                || (ct.aspect_ratio || '').toLowerCase().includes(q);
        });
    }, [campaignTypes, searchQuery, statusFilter]);

    const totalLinked = campaignTypes.reduce((sum, ct) => sum + (ct.campaigns_count || 0), 0);
    const activeCount = campaignTypes.filter((ct) => ct.is_active).length;
    const styledCount = campaignTypes.filter((ct) => ct.field_presets && Object.keys(ct.field_presets).length > 0).length;

    const canvasAspectCls =
        aspectRatio === '4:5'
            ? 'aspect-[4/5] max-w-[260px]'
            : aspectRatio === '3:4'
                ? 'aspect-[3/4] max-w-[250px]'
                : aspectRatio === '9:16'
                    ? 'aspect-[9/16] max-w-[210px]'
                    : aspectRatio === '16:9'
                        ? 'aspect-video max-w-full'
                        : 'aspect-square max-w-[280px]';

    return (
        <AdminLayout
            title="ক্যাম্পেইন টাইপ ও প্রিসেট স্টুডিও"
            subtitle="ক্যাম্পেইন তৈরির ডিফল্ট ক্যানভাস রেশিও, ফন্ট, শ্যাডো, অ্যালাইনমেন্ট, লাইন গ্যাপ ও অবস্থান প্রিসেট সেট করুন"
        >
            <Head title="ক্যাম্পেইন টাইপ - অ্যাডমিন ATRBD" />

            <div className="space-y-6">
                {/* Summary Metric Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-slate-800 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl emerald-gradient text-white flex items-center justify-center shrink-0">
                            <Layers className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">মোট টাইপ</div>
                            <div className="text-xl font-black text-slate-900 dark:text-white">{campaignTypes.length}টি</div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-slate-800 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">সক্রিয় (Active)</div>
                            <div className="text-xl font-black text-emerald-700 dark:text-emerald-300">{activeCount}টি</div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-slate-800 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">ফন্ট/শ্যাডো প্রিসেট</div>
                            <div className="text-xl font-black text-amber-700 dark:text-amber-300">{styledCount}টি</div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-slate-800 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                            <Wand2 className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">যুক্ত ক্যাম্পেইন</div>
                            <div className="text-xl font-black text-indigo-700 dark:text-indigo-300">{totalLinked}টি</div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* LEFT: Create / Edit Campaign Type & Preset Designer */}
                    <form onSubmit={handleSubmit} className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-[24px] border border-emerald-100 dark:border-slate-800 shadow-card p-5 sm:p-6 space-y-5">
                        <div className="flex items-center justify-between pb-3 border-b border-emerald-50 dark:border-slate-800">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl emerald-gradient text-white flex items-center justify-center shadow-xs">
                                    <Wand2 className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-black text-slate-900 dark:text-white">
                                        {editingId ? 'ক্যাম্পেইন টাইপ এডিট করুন' : 'নতুন ক্যাম্পেইন টাইপ তৈরি করুন'}
                                    </h2>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">ফিল্ড ও টেক্সট স্টাইল প্রিসেটসহ</p>
                                </div>
                            </div>
                            {editingId && (
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 flex items-center gap-1"
                                >
                                    <X className="w-3.5 h-3.5" /> বাতিল
                                </button>
                            )}
                        </div>

                        {/* Inline Server / Form Errors */}
                        {Object.keys(combinedErrors).length > 0 && (
                            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                                <div className="font-black flex items-center gap-1.5">
                                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                    <span>দয়া করে নিচের ত্রুটিগুলো ঠিক করুন:</span>
                                </div>
                                <ul className="list-disc list-inside text-[11px] font-semibold space-y-0.5">
                                    {Object.entries(combinedErrors).map(([k, msg]) => (
                                        <li key={k}>{String(msg)}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* 1-Click Starter Template Packs */}
                        {!editingId && (
                            <div className="space-y-1.5">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                                    ১-ক্লিক রেডি টেমপ্লেট প্যাক:
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {TEMPLATE_PACKS.map((pack) => (
                                        <button
                                            key={pack.id}
                                            type="button"
                                            onClick={() => applyTemplatePack(pack)}
                                            className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-extrabold text-emerald-800 dark:text-emerald-200 transition-colors"
                                        >
                                            ✨ {pack.label} ({pack.aspect_ratio})
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Names & Icon */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Type Name (English) *</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Election Poster, ID Card"
                                    className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Type Name (বাংলা)</label>
                                <input
                                    type="text"
                                    value={nameBn}
                                    onChange={(e) => setNameBn(e.target.value)}
                                    placeholder="যেমন: নির্বাচনী পোস্টার, শুভেচ্ছা কার্ড"
                                    className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                />
                            </div>
                        </div>

                        {/* Icon Picker + Status + Aspect Ratio */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">আইকন নির্বাচন করুন</label>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {ICON_OPTIONS.map((opt) => {
                                        const IconComp = opt.icon;
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setIcon(opt.id)}
                                                title={opt.label}
                                                className={`p-2 rounded-xl border flex items-center justify-center transition-all ${
                                                    icon === opt.id
                                                        ? 'emerald-gradient text-white border-emerald-600 shadow-2xs'
                                                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50'
                                                }`}
                                            >
                                                <IconComp className="w-4 h-4" />
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2.5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">ডিফল্ট ক্যানভাস রেশিও</label>
                                    <div className="grid grid-cols-5 gap-1">
                                        {RATIO_OPTIONS.map((r) => (
                                            <button
                                                key={r}
                                                type="button"
                                                onClick={() => setAspectRatio(r)}
                                                className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                                                    aspectRatio === r
                                                        ? 'emerald-gradient text-white border-emerald-600'
                                                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50'
                                                }`}
                                            >
                                                {r}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">স্ট্যাটাস</span>
                                    <button
                                        type="button"
                                        onClick={() => setIsActive(!isActive)}
                                        className={`px-3 py-1 rounded-full text-[10px] font-extrabold border transition-all ${
                                            isActive
                                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                : 'bg-rose-100 text-rose-700 border-rose-200'
                                        }`}
                                    >
                                        {isActive ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয় (Hidden)'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Default Enabled Fields + Reorder */}
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">ডিফল্ট ফিল্ডসমূহ (ক্লিক করে অন/অফ করুন)</label>
                            <div className="flex flex-wrap gap-1.5">
                                {AVAILABLE_FIELDS.map((f) => {
                                    const active = defaultFields.includes(f.id);
                                    return (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => toggleField(f.id)}
                                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                                                active
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-900 dark:text-emerald-200 shadow-2xs'
                                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                                            }`}
                                        >
                                            {active && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                                            <span>{f.label}</span>
                                        </button>
                                    );
                                })}

                                {defaultFields
                                    .filter((f) => !AVAILABLE_FIELDS.some((af) => af.id === f))
                                    .map((customF) => (
                                        <span
                                            key={customF}
                                            className="px-3 py-1.5 rounded-xl border bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 text-indigo-900 dark:text-indigo-200 text-xs font-bold flex items-center gap-1.5"
                                        >
                                            <span>{getPreset(customF).labelBn || customF}</span>
                                            <button
                                                type="button"
                                                onClick={() => toggleField(customF)}
                                                className="text-rose-500 hover:text-rose-700"
                                                title="Remove"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </span>
                                    ))}
                            </div>

                            {defaultFields.length > 1 && (
                                <div className="flex flex-wrap items-center gap-1 pt-1">
                                    <span className="text-[10px] font-bold text-slate-400 mr-1">ক্রমবিন্যাস:</span>
                                    {defaultFields.map((fid, idx) => (
                                        <span key={fid} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                                            <span>{fid === 'photo' ? 'ছবি' : (getPreset(fid).labelBn || fid)}</span>
                                            <button type="button" disabled={idx === 0} onClick={() => moveField(fid, -1)} className="p-0.5 hover:text-emerald-600 disabled:opacity-30" aria-label="উপরে নিন">
                                                <ArrowUp className="w-2.5 h-2.5" />
                                            </button>
                                            <button type="button" disabled={idx === defaultFields.length - 1} onClick={() => moveField(fid, 1)} className="p-0.5 hover:text-emerald-600 disabled:opacity-30" aria-label="নিচে নিন">
                                                <ArrowDown className="w-2.5 h-2.5" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div className="flex gap-2 pt-1">
                                <input
                                    type="text"
                                    value={customFieldInput}
                                    onChange={(e) => setCustomFieldInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddCustomField();
                                        }
                                    }}
                                    placeholder="কাস্টম ফিল্ড যোগ করুন (যেমন: মোবাইল, ওয়ার্ড নং, রক্তের গ্রুপ)"
                                    className="flex-1 rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddCustomField}
                                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                                >
                                    + যোগ করুন
                                </button>
                            </div>
                        </div>

                        {/* Default Field Typography, Shadow, Position & Multi-Line Preset Configurator */}
                        {textFields.length > 0 && (
                            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/50 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/60 border border-emerald-200/80 dark:border-slate-700 space-y-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-100 dark:border-slate-700">
                                    <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>ডিফল্ট ফন্ট, শ্যাডো, অবস্থান ও লাইন প্রিসেট</span>
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                        {textFields.map((fid) => (
                                            <button
                                                key={fid}
                                                type="button"
                                                onClick={() => setActivePresetKey(fid)}
                                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                                    activePresetKey === fid
                                                        ? 'emerald-gradient text-white shadow-2xs'
                                                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                                                }`}
                                            >
                                                {getPreset(fid).labelBn || fid}
                                            </button>
                                        ))}
                                        {textFields.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={handleCopyStyleToAllPresets}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold"
                                                title="এই ফিল্ডের স্টাইল সব ফিল্ডে কপি করুন"
                                            >
                                                <Copy className="w-3 h-3" /> সব ফিল্ডে কপি
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Full Aspect-Ratio Live Canvas Preview showing ALL enabled text fields together */}
                                <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 space-y-2.5">
                                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                                        <span className="flex items-center gap-1 font-bold">
                                            <Eye className="w-3 h-3 text-emerald-400" /> লাইভ ক্যানভাস প্রিভিউ ({aspectRatio})
                                        </span>
                                        <span>{textFields.length}টি টেক্সট ফিল্ড</span>
                                    </div>
                                    <div className={`relative mx-auto w-full rounded-xl overflow-hidden bg-gradient-to-br from-emerald-900 via-slate-900 to-emerald-950 border border-emerald-700/40 ${canvasAspectCls}`}>
                                        {defaultFields.includes('photo') && (
                                            <div className="absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 w-2/5 aspect-square rounded-full border-2 border-dashed border-emerald-300/45 bg-white/5 flex items-center justify-center text-[10px] font-bold text-emerald-200/70">
                                                ছবি
                                            </div>
                                        )}
                                        {textFields.map((fid, idx) => {
                                            const p = getPreset(fid, idx);
                                            const isSelected = fid === activePresetKey;
                                            const textToShow = isSelected ? samplePreviewText : (p.labelBn || fid);
                                            const bgCol = p.bgEnabled ? hexToRgba(p.bgColor || '#064e3b', p.bgOpacity ?? 0.65) : 'transparent';
                                            return (
                                                <button
                                                    key={fid}
                                                    type="button"
                                                    onClick={() => setActivePresetKey(fid)}
                                                    style={{
                                                        left: `${p.x ?? 50}%`,
                                                        top: `${p.y ?? 80}%`,
                                                        width: `${p.maxWidth ?? 82}%`,
                                                        textAlign: (p.align as any) || 'center',
                                                        fontFamily: getFontStack(p.fontFamily),
                                                        fontWeight: p.fontWeight || 'bold',
                                                        fontSize: `${Math.max(8, Math.round((p.fontSize || 30) * 0.28))}px`,
                                                        color: p.color || '#FFFFFF',
                                                        lineHeight: p.lineHeight ?? 1.25,
                                                        letterSpacing: p.letterSpacing ? `${(p.letterSpacing * 0.35).toFixed(1)}px` : undefined,
                                                        transform: `translate(-50%, -50%) rotate(${p.rotation ?? 0}deg)`,
                                                        backgroundColor: bgCol,
                                                        borderRadius: `${Math.round((p.bgRadius ?? 16) * 0.4)}px`,
                                                        textShadow: p.shadowEnabled !== false
                                                            ? `${Math.round((p.shadowOffsetX ?? 0) * 0.4)}px ${Math.round((p.shadowOffsetY ?? 2) * 0.4)}px ${Math.max(1, Math.round((p.shadowBlur ?? 6) * 0.45))}px ${p.shadowColor || '#000000'}`
                                                            : 'none',
                                                        WebkitTextStroke: p.strokeEnabled && (p.strokeWidth ?? 2) > 0
                                                            ? `${Math.max(0.4, (p.strokeWidth ?? 2) * 0.35)}px ${p.strokeColor || '#000000'}`
                                                            : undefined,
                                                        display: '-webkit-box',
                                                        WebkitLineClamp: p.maxLines ?? 2,
                                                        WebkitBoxOrient: 'vertical',
                                                        overflow: 'hidden',
                                                        wordBreak: 'break-word',
                                                    }}
                                                    className={`absolute px-1.5 py-0.5 transition-all ${
                                                        isSelected ? 'ring-1 ring-dashed ring-amber-400/90 z-10' : 'opacity-85 hover:opacity-100'
                                                    }`}
                                                >
                                                    {textToShow}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <input
                                        type="text"
                                        value={samplePreviewText}
                                        onChange={(e) => setSamplePreviewText(e.target.value)}
                                        placeholder="নির্বাচিত ফিল্ডের প্রিভিউ পরীক্ষা করতে টেক্সট লিখুন..."
                                        className="w-full rounded-lg bg-slate-900 border-slate-700 text-slate-200 text-[11px] py-1 px-2.5 focus:ring-emerald-500 focus:border-emerald-500"
                                    />
                                </div>

                                {activePreset && (
                                    <>
                                        {/* Field Label (Bangla) + Font Weight */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                                                    ফিল্ডের বাংলা নাম (Label)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={activePreset.labelBn || ''}
                                                    onChange={(e) => updatePreset(activePresetKey, { labelBn: e.target.value })}
                                                    className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs font-bold"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                                                    ফন্ট ওয়েট (Weight)
                                                </label>
                                                <select
                                                    value={String(activePreset.fontWeight || 'bold')}
                                                    onChange={(e) => updatePreset(activePresetKey, { fontWeight: e.target.value as any })}
                                                    className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs font-bold"
                                                >
                                                    <option value="normal">সাধারণ (400)</option>
                                                    <option value="600">মিডিয়াম বোল্ড (600)</option>
                                                    <option value="bold">বোল্ড (700)</option>
                                                    <option value="800">এক্সট্রা বোল্ড (800)</option>
                                                </select>
                                            </div>
                                        </div>

                                        {/* Font & Alignment */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 mb-1">
                                                    <Type className="w-3 h-3 text-emerald-600" />
                                                    <span>ফন্ট (Font Family)</span>
                                                </label>
                                                <select
                                                    value={activePreset.fontFamily || 'Bornomala'}
                                                    onChange={(e) => updatePreset(activePresetKey, { fontFamily: e.target.value })}
                                                    style={{ fontFamily: getFontStack(activePreset.fontFamily) }}
                                                    className="w-full rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs font-bold bg-white"
                                                >
                                                    {BANGLA_FONT_OPTIONS.map((font) => (
                                                        <option key={font.id} value={font.id}>
                                                            {font.labelBn}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 block mb-1">অ্যালাইনমেন্ট</label>
                                                <div className="grid grid-cols-3 gap-1">
                                                    {[
                                                        { id: 'left', icon: AlignLeft, label: 'বামে' },
                                                        { id: 'center', icon: AlignCenter, label: 'মাঝে' },
                                                        { id: 'right', icon: AlignRight, label: 'ডানে' },
                                                    ].map((item) => {
                                                        const IconComp = item.icon;
                                                        return (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                onClick={() => updatePreset(activePresetKey, { align: item.id as any })}
                                                                className={`py-1.5 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1 ${
                                                                    (activePreset.align || 'center') === item.id
                                                                        ? 'emerald-gradient text-white border-emerald-600'
                                                                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                                }`}
                                                            >
                                                                <IconComp className="w-3 h-3" />
                                                                <span>{item.label}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Default X / Y Position */}
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                                <div className="flex justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                    <span>X অবস্থান</span>
                                                    <span>{activePreset.x ?? 50}%</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="5"
                                                    max="95"
                                                    value={activePreset.x ?? 50}
                                                    onChange={(e) => updatePreset(activePresetKey, { x: Number(e.target.value) })}
                                                    className="w-full accent-emerald-600 h-1.5"
                                                />
                                            </div>
                                            <div>
                                                <div className="flex justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                    <span>Y অবস্থান</span>
                                                    <span>{activePreset.y ?? 80}%</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="5"
                                                    max="95"
                                                    value={activePreset.y ?? 80}
                                                    onChange={(e) => updatePreset(activePresetKey, { y: Number(e.target.value) })}
                                                    className="w-full accent-emerald-600 h-1.5"
                                                />
                                            </div>
                                        </div>

                                        {/* Text Area Width + Double Line Control + Line Height */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 mb-1">
                                                    <Maximize2 className="w-3 h-3 text-amber-600" />
                                                    <span>প্রস্থ ({activePreset.maxWidth ?? 82}%)</span>
                                                </label>
                                                <input
                                                    type="range"
                                                    min="20"
                                                    max="96"
                                                    value={activePreset.maxWidth ?? 82}
                                                    onChange={(e) => updatePreset(activePresetKey, { maxWidth: Number(e.target.value) })}
                                                    className="w-full accent-amber-600 h-1.5"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 mb-1">
                                                    <WrapText className="w-3 h-3 text-amber-600" />
                                                    <span>লাইন সংখ্যা</span>
                                                </label>
                                                <div className="grid grid-cols-3 gap-1">
                                                    {[1, 2, 3].map((val) => (
                                                        <button
                                                            key={val}
                                                            type="button"
                                                            onClick={() => updatePreset(activePresetKey, { maxLines: val as 1 | 2 | 3 })}
                                                            className={`py-1 rounded-lg text-[10px] font-bold border ${
                                                                (activePreset.maxLines ?? 2) === val
                                                                    ? 'bg-amber-600 text-white border-amber-600'
                                                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                                            }`}
                                                        >
                                                            {val}L
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="flex justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                                    <span>লাইন গ্যাপ</span>
                                                    <span>{(activePreset.lineHeight ?? 1.25).toFixed(2)}</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="1"
                                                    max="1.7"
                                                    step="0.05"
                                                    value={activePreset.lineHeight ?? 1.25}
                                                    onChange={(e) => updatePreset(activePresetKey, { lineHeight: Number(e.target.value) })}
                                                    className="w-full accent-amber-600 h-1.5"
                                                />
                                            </div>
                                        </div>

                                        {/* Text Color + Shadow Color, Blur & Offset */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                                    <Palette className="w-3 h-3 text-emerald-600" />
                                                    <span>টেক্সট কালার ও সাইজ ({activePreset.fontSize ?? 30}px)</span>
                                                </label>
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <input
                                                        type="color"
                                                        value={activePreset.color || '#FFFFFF'}
                                                        onChange={(e) => updatePreset(activePresetKey, { color: e.target.value })}
                                                        className="w-7 h-7 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                                                    />
                                                    {TEXT_COLOR_SWATCHES.slice(0, 6).map((hex) => (
                                                        <button
                                                            key={hex}
                                                            type="button"
                                                            onClick={() => updatePreset(activePresetKey, { color: hex })}
                                                            style={{ backgroundColor: hex }}
                                                            className={`w-4.5 h-4.5 rounded-full border ${
                                                                (activePreset.color || '#FFFFFF').toUpperCase() === hex ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-300'
                                                            }`}
                                                        />
                                                    ))}
                                                </div>
                                                <input
                                                    type="range"
                                                    min="16"
                                                    max="84"
                                                    value={activePreset.fontSize ?? 30}
                                                    onChange={(e) => updatePreset(activePresetKey, { fontSize: Number(e.target.value) })}
                                                    className="w-full accent-emerald-600 h-1.5"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                        শ্যাডো কালার ও ব্লার ({activePreset.shadowBlur ?? 6}px)
                                                    </label>
                                                    <button
                                                        type="button"
                                                        onClick={() => updatePreset(activePresetKey, { shadowEnabled: !(activePreset.shadowEnabled !== false) })}
                                                        className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${
                                                            activePreset.shadowEnabled !== false
                                                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                                : 'bg-slate-200 text-slate-600 border-slate-300'
                                                        }`}
                                                    >
                                                        {activePreset.shadowEnabled !== false ? 'Shadow ON' : 'OFF'}
                                                    </button>
                                                </div>
                                                <div className={`flex items-center gap-1.5 flex-wrap ${activePreset.shadowEnabled === false ? 'opacity-40 pointer-events-none' : ''}`}>
                                                    <input
                                                        type="color"
                                                        value={activePreset.shadowColor || '#000000'}
                                                        onChange={(e) => updatePreset(activePresetKey, { shadowColor: e.target.value })}
                                                        className="w-7 h-7 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                                                    />
                                                    {SHADOW_COLOR_SWATCHES.map((hex) => (
                                                        <button
                                                            key={hex}
                                                            type="button"
                                                            onClick={() => updatePreset(activePresetKey, { shadowColor: hex })}
                                                            style={{ backgroundColor: hex }}
                                                            className={`w-4.5 h-4.5 rounded-full border ${
                                                                (activePreset.shadowColor || '#000000').toUpperCase() === hex ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-300'
                                                            }`}
                                                        />
                                                    ))}
                                                </div>
                                                <div className={`grid grid-cols-3 gap-1.5 ${activePreset.shadowEnabled === false ? 'opacity-40 pointer-events-none' : ''}`}>
                                                    <label className="text-[9px] text-slate-500">
                                                        Blur
                                                        <input type="range" min="0" max="24" value={activePreset.shadowBlur ?? 6} onChange={(e) => updatePreset(activePresetKey, { shadowBlur: Number(e.target.value) })} className="w-full accent-slate-800 h-1" />
                                                    </label>
                                                    <label className="text-[9px] text-slate-500">
                                                        Off X ({activePreset.shadowOffsetX ?? 0})
                                                        <input type="range" min="-12" max="12" value={activePreset.shadowOffsetX ?? 0} onChange={(e) => updatePreset(activePresetKey, { shadowOffsetX: Number(e.target.value) })} className="w-full accent-slate-800 h-1" />
                                                    </label>
                                                    <label className="text-[9px] text-slate-500">
                                                        Off Y ({activePreset.shadowOffsetY ?? 2})
                                                        <input type="range" min="-12" max="12" value={activePreset.shadowOffsetY ?? 2} onChange={(e) => updatePreset(activePresetKey, { shadowOffsetY: Number(e.target.value) })} className="w-full accent-slate-800 h-1" />
                                                    </label>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Letter Spacing & Rotation */}
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div>
                                                <div className="flex justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                    <span>অক্ষর ফাঁকা (Spacing)</span>
                                                    <span>{activePreset.letterSpacing ?? 0}px</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="-2"
                                                    max="12"
                                                    step="0.5"
                                                    value={activePreset.letterSpacing ?? 0}
                                                    onChange={(e) => updatePreset(activePresetKey, { letterSpacing: Number(e.target.value) })}
                                                    className="w-full accent-emerald-600 h-1.5"
                                                />
                                            </div>
                                            <div>
                                                <div className="flex justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                    <span>ঘূর্ণন (Rotation)</span>
                                                    <span>{activePreset.rotation ?? 0}°</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="-25"
                                                    max="25"
                                                    value={activePreset.rotation ?? 0}
                                                    onChange={(e) => updatePreset(activePresetKey, { rotation: Number(e.target.value) })}
                                                    className="w-full accent-emerald-600 h-1.5"
                                                />
                                            </div>
                                        </div>

                                        {/* Pro Preset Effects: Stroke, Background Pill (with opacity!) & Auto-Shrink */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                                            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200">আউটলাইন / স্ট্রোক ({activePreset.strokeWidth ?? 2}px)</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => updatePreset(activePresetKey, { strokeEnabled: !activePreset.strokeEnabled })}
                                                        className={`px-2 py-0.5 rounded-full text-[9px] font-black ${activePreset.strokeEnabled ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600'}`}
                                                    >
                                                        {activePreset.strokeEnabled ? 'ON' : 'OFF'}
                                                    </button>
                                                </div>
                                                <div className={`flex items-center gap-1.5 ${!activePreset.strokeEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                                                    <input
                                                        type="color"
                                                        value={activePreset.strokeColor || '#000000'}
                                                        onChange={(e) => updatePreset(activePresetKey, { strokeColor: e.target.value })}
                                                        className="w-6 h-6 rounded border border-slate-200 p-0.5 cursor-pointer"
                                                    />
                                                    <input
                                                        type="range"
                                                        min="1"
                                                        max="6"
                                                        step="0.5"
                                                        value={activePreset.strokeWidth ?? 2}
                                                        onChange={(e) => updatePreset(activePresetKey, { strokeWidth: Number(e.target.value) })}
                                                        className="flex-1 accent-slate-900 h-1"
                                                    />
                                                </div>
                                            </div>

                                            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200">পিল ও অটো-ফিট</span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => updatePreset(activePresetKey, { bgEnabled: !activePreset.bgEnabled })}
                                                            className={`px-2 py-0.5 rounded-full text-[9px] font-black ${activePreset.bgEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                                                        >
                                                            BG {activePreset.bgEnabled ? 'ON' : 'OFF'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => updatePreset(activePresetKey, { autoShrink: !(activePreset.autoShrink !== false) })}
                                                            className={`px-2 py-0.5 rounded-full text-[9px] font-black ${activePreset.autoShrink !== false ? 'bg-amber-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                                                        >
                                                            অটো-ফিট
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className={`space-y-1 ${!activePreset.bgEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="color"
                                                            value={activePreset.bgColor || '#064e3b'}
                                                            onChange={(e) => updatePreset(activePresetKey, { bgColor: e.target.value })}
                                                            className="w-6 h-6 rounded border border-slate-200 p-0.5 cursor-pointer"
                                                        />
                                                        <label className="flex-1 text-[9px] text-slate-500">
                                                            Radius ({activePreset.bgRadius ?? 16})
                                                            <input
                                                                type="range"
                                                                min="0"
                                                                max="40"
                                                                value={activePreset.bgRadius ?? 16}
                                                                onChange={(e) => updatePreset(activePresetKey, { bgRadius: Number(e.target.value) })}
                                                                className="w-full accent-emerald-600 h-1"
                                                            />
                                                        </label>
                                                        <label className="flex-1 text-[9px] text-slate-500">
                                                            Opacity ({Math.round((activePreset.bgOpacity ?? 0.65) * 100)}%)
                                                            <input
                                                                type="range"
                                                                min="0.1"
                                                                max="1"
                                                                step="0.05"
                                                                value={activePreset.bgOpacity ?? 0.65}
                                                                onChange={(e) => updatePreset(activePresetKey, { bgOpacity: Number(e.target.value) })}
                                                                className="w-full accent-emerald-600 h-1"
                                                            />
                                                        </label>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-3 px-4 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-[0.99] transition-all disabled:opacity-60"
                        >
                            <Plus className="w-4 h-4" />
                            <span>{editingId ? 'ক্যাম্পেইন টাইপ ও প্রিসেট আপডেট করুন' : 'নতুন ক্যাম্পেইন টাইপ সেভ করুন'}</span>
                        </button>
                    </form>

                    {/* RIGHT: Existing Campaign Types Directory */}
                    <div className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-[24px] border border-emerald-100 dark:border-slate-800 shadow-card p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-50 dark:border-slate-800">
                            <h2 className="text-sm font-black text-slate-900 dark:text-white">
                                তৈরিকৃত ক্যাম্পেইন টাইপসমূহ ({filteredTypes.length}টি)
                            </h2>
                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[10px] font-bold">
                                    {[
                                        { id: 'all' as const, label: 'সব' },
                                        { id: 'active' as const, label: 'সক্রিয়' },
                                        { id: 'inactive' as const, label: 'বন্ধ' },
                                    ].map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setStatusFilter(f.id)}
                                            className={`px-2.5 py-1 rounded-lg transition-colors ${
                                                statusFilter === f.id
                                                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="relative flex-1 sm:w-48">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="টাইপ বা slug খুঁজুন..."
                                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {filteredTypes.length > 0 ? (
                            <div className="space-y-3">
                                {filteredTypes.map((ct) => {
                                    const IconComp = ICON_OPTIONS.find((i) => i.id === ct.icon)?.icon || Sparkles;
                                    const presets = ct.field_presets || {};
                                    return (
                                        <div
                                            key={ct.id}
                                            className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                                                editingId === ct.id
                                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 ring-2 ring-emerald-200'
                                                    : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700 hover:border-emerald-200 hover:bg-white dark:hover:bg-slate-800'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-10 h-10 rounded-xl emerald-gradient text-white flex items-center justify-center shrink-0 shadow-2xs">
                                                        <IconComp className="w-4 h-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                                                {ct.name_bn || ct.name}
                                                            </span>
                                                            {ct.name_bn && ct.name_bn !== ct.name && (
                                                                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">({ct.name})</span>
                                                            )}
                                                            <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                                                                {ct.aspect_ratio}
                                                            </span>
                                                            <span className="text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-0.5 rounded-full">
                                                                {ct.campaigns_count ?? 0} ক্যাম্পেইন
                                                            </span>
                                                        </div>
                                                        <p className="text-[10px] font-mono text-slate-400 mt-0.5">{ct.slug}</p>
                                                        <div className="flex flex-wrap gap-1 mt-1.5">
                                                            {(ct.default_fields || []).map((f) => {
                                                                const fp = presets[f];
                                                                return (
                                                                    <span
                                                                        key={f}
                                                                        className="text-[10px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
                                                                    >
                                                                        <span>{fp?.labelBn || f}</span>
                                                                        {fp?.fontFamily && (
                                                                            <span className="text-[9px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1 rounded">
                                                                                {fp.fontFamily} · {fp.maxLines ?? 2}L
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleActive(ct)}
                                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                                            ct.is_active
                                                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                                : 'bg-slate-200 text-slate-600 border-slate-300'
                                                        }`}
                                                        title="Toggle Active"
                                                    >
                                                        {ct.is_active ? 'সক্রিয়' : 'বন্ধ'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleClone(ct)}
                                                        className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-700 hover:border-indigo-300 transition-all"
                                                        title="ডুপ্লিকেট / ক্লোন করুন"
                                                    >
                                                        <Copy className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEdit(ct)}
                                                        className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:border-emerald-300 transition-all"
                                                        title="Edit"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(ct)}
                                                        className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-200 transition-all"
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-12 space-y-2 text-slate-400">
                                <Wand2 className="w-10 h-10 mx-auto text-emerald-300" />
                                <p className="text-xs font-bold text-slate-500">
                                    কোনো ক্যাম্পেইন টাইপ পাওয়া যায়নি। বাম পাশ থেকে তৈরি করুন!
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
