import React, { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    Wand2, Plus, Trash2, Edit2, Check, X, Sparkles, UserCheck,
    Calendar, Award, Megaphone, CreditCard, Gift, Heart,
    Type, Palette, AlignLeft, AlignCenter, AlignRight, WrapText,
    Search, Layers, CheckCircle2, Eye, Sliders, Maximize2, Copy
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

const DEFAULT_PRESET = (fieldId: string, idx: number = 0): Partial<TextFieldConfig> => {
    const labelMap: Record<string, string> = {
        name: 'আপনার নাম',
        designation: 'পদবি / পরিচয়',
        organization: 'প্রতিষ্ঠান / ঠিকানা',
        slogan: 'স্লোগান / বার্তা',
    };
    const defaultYMap: Record<string, number> = {
        name: 80,
        designation: 87,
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

export default function AdminCampaignTypes({ campaignTypes = [] }: { campaignTypes: CampaignType[] }) {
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
    const [searchQuery, setSearchQuery] = useState('');
    const [samplePreviewText, setSamplePreviewText] = useState('বাংলাদেশ আমাদের প্রিয় জন্মভূমি ও গর্বের প্রতীক');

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

    const resetForm = () => {
        setEditingId(null);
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
        if (!name.trim()) return;
        setIsSubmitting(true);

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

        if (editingId) {
            router.put(`/admin/campaign-types/${editingId}`, payload, {
                onFinish: () => {
                    setIsSubmitting(false);
                    resetForm();
                },
            });
        } else {
            router.post('/admin/campaign-types', payload, {
                onFinish: () => {
                    setIsSubmitting(false);
                    resetForm();
                },
            });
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

    const handleDelete = (id: number) => {
        if (!confirm('এই ক্যাম্পেইন টাইপটি মুছে ফেলতে চান?')) return;
        router.delete(`/admin/campaign-types/${id}`, { preserveScroll: true });
    };

    const activePreset = activePresetKey && textFields.includes(activePresetKey)
        ? getPreset(activePresetKey)
        : null;

    const filteredTypes = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return campaignTypes;
        return campaignTypes.filter((ct) =>
            ct.name.toLowerCase().includes(q)
            || (ct.name_bn || '').toLowerCase().includes(q)
            || (ct.aspect_ratio || '').toLowerCase().includes(q),
        );
    }, [campaignTypes, searchQuery]);

    const totalLinked = campaignTypes.reduce((sum, ct) => sum + (ct.campaigns_count || 0), 0);
    const activeCount = campaignTypes.filter((ct) => ct.is_active).length;
    const styledCount = campaignTypes.filter((ct) => ct.field_presets && Object.keys(ct.field_presets).length > 0).length;

    return (
        <AdminLayout
            title="ক্যাম্পেইন টাইপ ও প্রিসেট স্টুডিও"
            subtitle="ক্যাম্পেইন তৈরির ডিফল্ট ক্যানভাস রেশিও, ফন্ট, শ্যাডো কালার, অ্যালাইনমেন্ট ও ডাবল-লাইন প্রিসেট সেট করুন"
        >
            <Head title="ক্যাম্পেইন টাইপ - অ্যাডমিন ATRBD" />

            <div className="space-y-6">
                {/* Summary Metric Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl emerald-gradient text-white flex items-center justify-center shrink-0">
                            <Layers className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500">মোট টাইপ</div>
                            <div className="text-xl font-black text-slate-900">{campaignTypes.length}টি</div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500">সক্রিয় (Active)</div>
                            <div className="text-xl font-black text-emerald-700">{activeCount}টি</div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500">ফন্ট/শ্যাডো প্রিসেট</div>
                            <div className="text-xl font-black text-amber-700">{styledCount}টি</div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-2xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                            <Wand2 className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-[11px] font-bold text-slate-500">যুক্ত ক্যাম্পেইন</div>
                            <div className="text-xl font-black text-indigo-700">{totalLinked}টি</div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    {/* LEFT: Create / Edit Campaign Type & Preset Designer */}
                    <form onSubmit={handleSubmit} className="xl:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-5">
                        <div className="flex items-center justify-between pb-3 border-b border-emerald-50">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl emerald-gradient text-white flex items-center justify-center shadow-xs">
                                    <Wand2 className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-black text-slate-900">
                                        {editingId ? 'ক্যাম্পেইন টাইপ এডিট করুন' : 'নতুন ক্যাম্পেইন টাইপ তৈরি করুন'}
                                    </h2>
                                    <p className="text-[11px] text-slate-500">ফিল্ড ও টেক্সট স্টাইল প্রিসেটসহ</p>
                                </div>
                            </div>
                            {editingId && (
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-600 hover:bg-slate-200 flex items-center gap-1"
                                >
                                    <X className="w-3.5 h-3.5" /> বাতিল
                                </button>
                            )}
                        </div>

                        {/* Names & Icon */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Type Name (English) *</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Election Poster, ID Card"
                                    className="w-full rounded-xl border-slate-200 text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Type Name (বাংলা)</label>
                                <input
                                    type="text"
                                    value={nameBn}
                                    onChange={(e) => setNameBn(e.target.value)}
                                    placeholder="যেমন: নির্বাচনী পোস্টার, শুভেচ্ছা কার্ড"
                                    className="w-full rounded-xl border-slate-200 text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                />
                            </div>
                        </div>

                        {/* Icon Picker + Status + Aspect Ratio */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">আইকন নির্বাচন করুন</label>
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
                                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50'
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
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">ডিফল্ট ক্যানভাস রেশিও</label>
                                    <div className="grid grid-cols-5 gap-1">
                                        {['1:1', '4:5', '3:4', '9:16', '16:9'].map((r) => (
                                            <button
                                                key={r}
                                                type="button"
                                                onClick={() => setAspectRatio(r)}
                                                className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                                                    aspectRatio === r
                                                        ? 'emerald-gradient text-white border-emerald-600'
                                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                                                }`}
                                            >
                                                {r}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                                    <span className="text-xs font-bold text-slate-700">স্ট্যাটাস</span>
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

                        {/* Default Enabled Fields */}
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-700">ডিফল্ট ফিল্ডসমূহ (ক্লিক করে অন/অফ করুন)</label>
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
                                                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-2xs'
                                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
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
                                            className="px-3 py-1.5 rounded-xl border bg-indigo-50 border-indigo-300 text-indigo-900 text-xs font-bold flex items-center gap-1.5"
                                        >
                                            <span>{customF}</span>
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
                                    className="flex-1 rounded-xl border-slate-200 text-xs focus:ring-emerald-500 focus:border-emerald-500"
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

                        {/* Default Field Typography, Shadow, Alignment & Double-line Preset Configurator */}
                        {textFields.length > 0 && (
                            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/50 border border-emerald-200/80 space-y-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-100">
                                    <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                        <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>ডিফল্ট ফন্ট, শ্যাডো ও ডাবল-লাইন প্রিসেট</span>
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
                                                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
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

                                {activePreset && (
                                    <>
                                        {/* Live Mini Text Preview */}
                                        <div className="bg-slate-900 rounded-xl p-3.5 border border-slate-700 space-y-2">
                                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                                                <span className="flex items-center gap-1">
                                                    <Eye className="w-3 h-3 text-emerald-400" /> লাইভ প্রিসেট প্রিভিউ
                                                </span>
                                                <span>
                                                    প্রস্থ {activePreset.maxWidth ?? 82}% · সর্বোচ্চ {activePreset.maxLines ?? 2} লাইন
                                                </span>
                                            </div>
                                            <div
                                                className="mx-auto border border-dashed border-amber-400/70 px-2.5 py-1.5 transition-all"
                                                style={{
                                                    width: `${activePreset.maxWidth ?? 82}%`,
                                                    textAlign: (activePreset.align as any) || 'center',
                                                    fontFamily: getFontStack(activePreset.fontFamily),
                                                    fontWeight: activePreset.fontWeight || 'bold',
                                                    fontSize: `${Math.max(12, Math.round((activePreset.fontSize || 30) * 0.45))}px`,
                                                    color: activePreset.color || '#FFFFFF',
                                                    lineHeight: activePreset.lineHeight ?? 1.25,
                                                    letterSpacing: activePreset.letterSpacing ? `${(activePreset.letterSpacing * 0.4).toFixed(1)}px` : undefined,
                                                    transform: activePreset.rotation ? `rotate(${activePreset.rotation}deg)` : undefined,
                                                    backgroundColor: activePreset.bgEnabled ? (activePreset.bgColor || '#064e3b') : 'transparent',
                                                    borderRadius: `${Math.round((activePreset.bgRadius ?? 16) * 0.5)}px`,
                                                    textShadow: activePreset.shadowEnabled !== false
                                                        ? `${Math.round((activePreset.shadowOffsetX ?? 0) * 0.5)}px ${Math.round((activePreset.shadowOffsetY ?? 2) * 0.5)}px ${Math.max(1, Math.round((activePreset.shadowBlur ?? 6) * 0.6))}px ${activePreset.shadowColor || '#000000'}`
                                                        : 'none',
                                                    WebkitTextStroke: activePreset.strokeEnabled && (activePreset.strokeWidth ?? 2) > 0
                                                        ? `${Math.max(0.5, (activePreset.strokeWidth ?? 2) * 0.45)}px ${activePreset.strokeColor || '#000000'}`
                                                        : undefined,
                                                    display: '-webkit-box',
                                                    WebkitLineClamp: activePreset.maxLines ?? 2,
                                                    WebkitBoxOrient: 'vertical',
                                                    overflow: 'hidden',
                                                    wordBreak: 'break-word',
                                                }}
                                            >
                                                {samplePreviewText}
                                            </div>
                                            <input
                                                type="text"
                                                value={samplePreviewText}
                                                onChange={(e) => setSamplePreviewText(e.target.value)}
                                                placeholder="প্রিভিউ পরীক্ষা করতে লম্বা টেক্সট লিখুন..."
                                                className="w-full rounded-lg bg-slate-800 border-slate-700 text-slate-200 text-[11px] py-1 px-2.5 focus:ring-emerald-500 focus:border-emerald-500"
                                            />
                                        </div>

                                        {/* Font & Alignment */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                                                    <Type className="w-3 h-3 text-emerald-600" />
                                                    <span>ফন্ট (Font Family)</span>
                                                </label>
                                                <select
                                                    value={activePreset.fontFamily || 'Bornomala'}
                                                    onChange={(e) => updatePreset(activePresetKey, { fontFamily: e.target.value })}
                                                    style={{ fontFamily: getFontStack(activePreset.fontFamily) }}
                                                    className="w-full rounded-xl border-slate-200 text-xs font-bold bg-white"
                                                >
                                                    {BANGLA_FONT_OPTIONS.map((font) => (
                                                        <option key={font.id} value={font.id}>
                                                            {font.labelBn}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 block mb-1">অ্যালাইনমেন্ট (Alignment)</label>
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
                                                                        : 'bg-white text-slate-600 border-slate-200'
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

                                        {/* Text Area Width + Double Line Control */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div>
                                                <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                                                    <Maximize2 className="w-3 h-3 text-amber-600" />
                                                    <span>টেক্সট এরিয়া প্রস্থ ({activePreset.maxWidth ?? 82}%)</span>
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
                                                <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                                                    <WrapText className="w-3 h-3 text-amber-600" />
                                                    <span>সর্বোচ্চ লাইন (ডাবল-লাইন)</span>
                                                </label>
                                                <div className="grid grid-cols-3 gap-1">
                                                    {[
                                                        { val: 1, label: '১ লাইন' },
                                                        { val: 2, label: '২ লাইন' },
                                                        { val: 3, label: '৩ লাইন' },
                                                    ].map((opt) => (
                                                        <button
                                                            key={opt.val}
                                                            type="button"
                                                            onClick={() => updatePreset(activePresetKey, { maxLines: opt.val as 1 | 2 | 3 })}
                                                            className={`py-1 rounded-lg text-[10px] font-bold border ${
                                                                (activePreset.maxLines ?? 2) === opt.val
                                                                    ? 'bg-amber-600 text-white border-amber-600'
                                                                    : 'bg-white text-slate-700 border-slate-200'
                                                            }`}
                                                        >
                                                            {opt.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Text Color + Shadow Color & Blur */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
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
                                                    <label className="text-[10px] font-bold text-slate-600">
                                                        শ্যাডো কালার ({activePreset.shadowBlur ?? 6}px)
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
                                                <input
                                                    type="range"
                                                    min="0"
                                                    max="24"
                                                    disabled={activePreset.shadowEnabled === false}
                                                    value={activePreset.shadowBlur ?? 6}
                                                    onChange={(e) => updatePreset(activePresetKey, { shadowBlur: Number(e.target.value) })}
                                                    className="w-full accent-slate-800 h-1.5"
                                                />
                                            </div>
                                        </div>

                                        {/* Pro Preset Effects: Stroke, Background Pill & Auto-Shrink */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70">
                                            <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-bold text-slate-700">আউটলাইন / স্ট্রোক ({activePreset.strokeWidth ?? 2}px)</span>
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

                                            <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-bold text-slate-700">ব্যাকগ্রাউন্ড পিল ও অটো-ফিট</span>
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
                                                <div className={`flex items-center gap-1.5 ${!activePreset.bgEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                                                    <input
                                                        type="color"
                                                        value={activePreset.bgColor || '#064e3b'}
                                                        onChange={(e) => updatePreset(activePresetKey, { bgColor: e.target.value })}
                                                        className="w-6 h-6 rounded border border-slate-200 p-0.5 cursor-pointer"
                                                    />
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="40"
                                                        value={activePreset.bgRadius ?? 16}
                                                        onChange={(e) => updatePreset(activePresetKey, { bgRadius: Number(e.target.value) })}
                                                        className="flex-1 accent-emerald-600 h-1"
                                                    />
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
                            className="w-full py-3 px-4 rounded-full emerald-gradient hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-[0.99] transition-all"
                        >
                            <Plus className="w-4 h-4" />
                            <span>{editingId ? 'ক্যাম্পেইন টাইপ ও প্রিসেট আপডেট করুন' : 'নতুন ক্যাম্পেইন টাইপ সেভ করুন'}</span>
                        </button>
                    </form>

                    {/* RIGHT: Existing Campaign Types Directory */}
                    <div className="xl:col-span-6 bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-50">
                            <h2 className="text-sm font-black text-slate-900">
                                তৈরিকৃত ক্যাম্পেইন টাইপসমূহ ({filteredTypes.length}টি)
                            </h2>
                            <div className="relative w-full sm:w-56">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="টাইপ খুঁজুন..."
                                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border-slate-200 text-xs focus:ring-emerald-500 focus:border-emerald-500"
                                />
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
                                                    ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-200'
                                                    : 'bg-slate-50/70 border-slate-200/80 hover:border-emerald-200 hover:bg-white'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-10 h-10 rounded-xl emerald-gradient text-white flex items-center justify-center shrink-0 shadow-2xs">
                                                        <IconComp className="w-4 h-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="text-xs font-black text-slate-900 truncate">
                                                                {ct.name_bn || ct.name}
                                                            </span>
                                                            {ct.name_bn && ct.name_bn !== ct.name && (
                                                                <span className="text-[11px] text-slate-500 truncate">({ct.name})</span>
                                                            )}
                                                            <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                                                                {ct.aspect_ratio}
                                                            </span>
                                                            <span className="text-[10px] font-bold bg-slate-200/80 text-slate-700 px-2 py-0.5 rounded-full">
                                                                {ct.campaigns_count ?? 0} ক্যাম্পেইন
                                                            </span>
                                                        </div>
                                                        <div className="flex flex-wrap gap-1 mt-1.5">
                                                            {(ct.default_fields || []).map((f) => {
                                                                const fp = presets[f];
                                                                return (
                                                                    <span
                                                                        key={f}
                                                                        className="text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
                                                                    >
                                                                        <span>{fp?.labelBn || f}</span>
                                                                        {fp?.fontFamily && (
                                                                            <span className="text-[9px] text-emerald-700 bg-emerald-50 px-1 rounded">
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
                                                        className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-indigo-700 hover:border-indigo-300 transition-all"
                                                        title="ডুপ্লিকেট / ক্লোন করুন"
                                                    >
                                                        <Copy className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEdit(ct)}
                                                        className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-emerald-700 hover:border-emerald-300 transition-all"
                                                        title="Edit"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(ct.id)}
                                                        className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-all"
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
