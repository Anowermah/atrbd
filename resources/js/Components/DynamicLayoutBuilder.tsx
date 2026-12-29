import React, { useState, useRef } from 'react';
import {
    Type, Sparkles, Check, Sliders, AlignLeft, AlignCenter,
    AlignRight, Palette, Maximize2, Layers, WrapText, RotateCcw, Copy
} from 'lucide-react';
import { BANGLA_FONT_OPTIONS, getFontStack } from '@/lib/canvasTextHelpers';

export interface TextFieldConfig {
    id: string;
    label: string;
    labelBn: string;
    enabled: boolean;
    x: number; // percentage 0-100
    y: number; // percentage 0-100
    fontSize: number; // px on 1080px canvas
    color: string;
    align: 'left' | 'center' | 'right';
    fontFamily?: string;
    fontWeight?: 'normal' | '600' | 'bold' | '800';
    shadowEnabled?: boolean;
    shadowColor?: string;
    shadowBlur?: number;
    shadowOffsetX?: number;
    shadowOffsetY?: number;
    strokeEnabled?: boolean;
    strokeColor?: string;
    strokeWidth?: number;
    bgEnabled?: boolean;
    bgColor?: string;
    bgOpacity?: number;
    bgRadius?: number;
    autoShrink?: boolean;
    rotation?: number;
    letterSpacing?: number;
    maxWidth?: number; // percentage 20-96 of canvas width
    maxLines?: 1 | 2 | 3; // 1 = single line, 2 = double line wrap, 3 = triple line wrap
    lineHeight?: number; // 1.0 - 1.6
}

export interface LayoutConfig {
    enablePhoto: boolean;
    fields: TextFieldConfig[];
}

export const TEXT_COLOR_SWATCHES = [
    '#FFFFFF', '#FDE047', '#F59E0B', '#10B981', '#38BDF8', '#0F172A', '#DC2626', '#1E3A8A',
];

export const SHADOW_COLOR_SWATCHES = [
    '#000000', '#0F172A', '#1E293B', '#7C2D12', '#14532D', '#FFFFFF',
];

export const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
    enablePhoto: true,
    fields: [
        {
            id: 'name',
            label: 'Full Name',
            labelBn: 'আপনার নাম',
            enabled: false,
            x: 50,
            y: 80,
            fontSize: 44,
            color: '#FFFFFF',
            align: 'center',
            fontFamily: 'Bornomala',
            fontWeight: 'bold',
            shadowEnabled: true,
            shadowColor: '#000000',
            shadowBlur: 6,
            maxWidth: 82,
            maxLines: 2,
            lineHeight: 1.25,
        },
        {
            id: 'designation',
            label: 'Designation / Title',
            labelBn: 'পদবি / পরিচয়',
            enabled: false,
            x: 50,
            y: 87,
            fontSize: 28,
            color: '#FDE047',
            align: 'center',
            fontFamily: 'Hind Siliguri',
            fontWeight: '600',
            shadowEnabled: true,
            shadowColor: '#000000',
            shadowBlur: 5,
            maxWidth: 80,
            maxLines: 2,
            lineHeight: 1.25,
        },
        {
            id: 'organization',
            label: 'Organization / Address',
            labelBn: 'প্রতিষ্ঠান / ঠিকানা',
            enabled: false,
            x: 50,
            y: 92,
            fontSize: 22,
            color: '#E2E8F0',
            align: 'center',
            fontFamily: 'Hind Siliguri',
            fontWeight: '600',
            shadowEnabled: true,
            shadowColor: '#000000',
            shadowBlur: 4,
            maxWidth: 84,
            maxLines: 2,
            lineHeight: 1.25,
        },
        {
            id: 'slogan',
            label: 'Custom Slogan',
            labelBn: 'স্লোগান / বার্তা',
            enabled: false,
            x: 50,
            y: 12,
            fontSize: 30,
            color: '#FFFFFF',
            align: 'center',
            fontFamily: 'Bornomala',
            fontWeight: 'bold',
            shadowEnabled: true,
            shadowColor: '#000000',
            shadowBlur: 6,
            maxWidth: 86,
            maxLines: 2,
            lineHeight: 1.25,
        },
    ],
};

export interface CampaignTypeItem {
    id: number;
    name: string;
    name_bn?: string;
    aspect_ratio: string;
    default_fields: string[];
    field_presets?: Record<string, Partial<TextFieldConfig>> | null;
}

interface DynamicLayoutBuilderProps {
    campaignTypes?: CampaignTypeItem[];
    selectedTypeId: number | string;
    onSelectTypeId: (id: number | string) => void;
    layoutConfig: LayoutConfig;
    onChangeLayout: (config: LayoutConfig) => void;
    previewImageUrl?: string | null;
    aspectRatio?: '1:1' | '4:5' | '3:4' | '9:16' | '16:9' | string;
    onChangeAspectRatio?: (ratio: '1:1' | '4:5' | '3:4' | '9:16' | '16:9') => void;
}

export const buildMergedLayoutField = (base: TextFieldConfig, preset?: Partial<TextFieldConfig>): TextFieldConfig => ({
    fontFamily: 'Bornomala',
    fontWeight: 'bold',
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
    ...base,
    ...(preset || {}),
});

export const applyCampaignTypeToLayout = (
    current: LayoutConfig,
    found: CampaignTypeItem,
): {
    layout: LayoutConfig;
    firstEnabledId?: string;
    aspectRatio?: '1:1' | '4:5' | '3:4' | '9:16' | '16:9';
} => {
    const validRatio = ['1:1', '4:5', '3:4', '9:16', '16:9'].includes(found.aspect_ratio)
        ? (found.aspect_ratio as '1:1' | '4:5' | '3:4' | '9:16' | '16:9')
        : undefined;

    if (!found.default_fields) {
        return { layout: current, aspectRatio: validRatio };
    }

    const presets = found.field_presets || {};
    const builtInIds = current.fields.map((f) => f.id);
    const extraFields: TextFieldConfig[] = found.default_fields
        .filter((df) => df !== 'photo' && !builtInIds.includes(df))
        .map((df, idx) =>
            buildMergedLayoutField(
                {
                    id: df,
                    label: df,
                    labelBn: df,
                    enabled: true,
                    x: 50,
                    y: Math.min(92, 65 + idx * 9),
                    fontSize: 30,
                    color: '#FFFFFF',
                    align: 'center',
                },
                presets[df],
            ),
        );

    const nextFields = [
        ...current.fields.map((f) =>
            buildMergedLayoutField(
                {
                    ...f,
                    enabled: found.default_fields.includes(f.id),
                },
                presets[f.id],
            ),
        ),
        ...extraFields,
    ];

    const firstEnabled = nextFields.find((f) => f.enabled);

    return {
        layout: {
            enablePhoto: found.default_fields.includes('photo'),
            fields: nextFields,
        },
        firstEnabledId: firstEnabled?.id,
        aspectRatio: validRatio,
    };
};

export default function DynamicLayoutBuilder({
    campaignTypes = [],
    selectedTypeId,
    onSelectTypeId,
    layoutConfig,
    onChangeLayout,
    previewImageUrl,
    aspectRatio = '1:1',
    onChangeAspectRatio,
}: DynamicLayoutBuilderProps) {
    const [activeFieldId, setActiveFieldId] = useState<string>('name');
    const [customFieldName, setCustomFieldName] = useState('');
    const [draggingFieldId, setDraggingFieldId] = useState<string | null>(null);
    const [sampleTexts, setSampleTexts] = useState<Record<string, string>>({});
    const previewBoxRef = useRef<HTMLDivElement | null>(null);

    const handleTypeChange = (typeId: string) => {
        onSelectTypeId(typeId);
        const found = campaignTypes.find((t) => String(t.id) === typeId);
        if (!found) {
            return;
        }
        const applied = applyCampaignTypeToLayout(layoutConfig, found);
        if (onChangeAspectRatio && applied.aspectRatio) {
            onChangeAspectRatio(applied.aspectRatio);
        }
        if (applied.firstEnabledId) {
            setActiveFieldId(applied.firstEnabledId);
        }
        onChangeLayout(applied.layout);
    };

    const handleAddCustomField = () => {
        const trimmed = customFieldName.trim();
        if (!trimmed) return;
        if (layoutConfig.fields.some((f) => f.id === trimmed)) {
            setActiveFieldId(trimmed);
            setCustomFieldName('');
            return;
        }
        const newField: TextFieldConfig = {
            id: trimmed,
            label: trimmed,
            labelBn: trimmed,
            enabled: true,
            x: 50,
            y: 72,
            fontSize: 30,
            color: '#FFFFFF',
            align: 'center',
            fontFamily: 'Bornomala',
            fontWeight: 'bold',
            shadowEnabled: true,
            shadowColor: '#000000',
            shadowBlur: 6,
            maxWidth: 82,
            maxLines: 2,
            lineHeight: 1.25,
        };
        onChangeLayout({
            ...layoutConfig,
            fields: [...layoutConfig.fields, newField],
        });
        setActiveFieldId(trimmed);
        setCustomFieldName('');
    };

    const toggleField = (id: string) => {
        onChangeLayout({
            ...layoutConfig,
            fields: layoutConfig.fields.map((f) =>
                f.id === id ? buildMergedLayoutField({ ...f, enabled: !f.enabled }) : f
            ),
        });
        setActiveFieldId(id);
    };

    const updateField = (id: string, patch: Partial<TextFieldConfig>) => {
        onChangeLayout({
            ...layoutConfig,
            fields: layoutConfig.fields.map((f) =>
                f.id === id ? buildMergedLayoutField({ ...f, ...patch }) : f
            ),
        });
    };

    const applyStyleToAllFields = (source: TextFieldConfig) => {
        const shared: Partial<TextFieldConfig> = {
            fontFamily: source.fontFamily,
            fontWeight: source.fontWeight,
            color: source.color,
            align: source.align,
            shadowEnabled: source.shadowEnabled,
            shadowColor: source.shadowColor,
            shadowBlur: source.shadowBlur,
            shadowOffsetX: source.shadowOffsetX,
            shadowOffsetY: source.shadowOffsetY,
            strokeEnabled: source.strokeEnabled,
            strokeColor: source.strokeColor,
            strokeWidth: source.strokeWidth,
            bgEnabled: source.bgEnabled,
            bgColor: source.bgColor,
            bgOpacity: source.bgOpacity,
            bgRadius: source.bgRadius,
            autoShrink: source.autoShrink,
            letterSpacing: source.letterSpacing,
        };
        onChangeLayout({
            ...layoutConfig,
            fields: layoutConfig.fields.map((f) => buildMergedLayoutField({ ...f, ...shared })),
        });
    };

    const resetFieldStyle = (id: string) => {
        const def = DEFAULT_LAYOUT_CONFIG.fields.find((d) => d.id === id);
        if (def) {
            updateField(id, { ...def, enabled: true });
        } else {
            updateField(id, {
                x: 50,
                y: 75,
                fontSize: 30,
                color: '#FFFFFF',
                align: 'center',
                fontFamily: 'Bornomala',
                fontWeight: 'bold',
                shadowEnabled: true,
                shadowColor: '#000000',
                shadowBlur: 6,
                maxWidth: 82,
                maxLines: 2,
                lineHeight: 1.25,
            });
        }
    };

    const rawActive = layoutConfig.fields.find((f) => f.id === activeFieldId && f.enabled)
        || layoutConfig.fields.find((f) => f.enabled);
    const activeField = rawActive ? buildMergedLayoutField(rawActive) : undefined;

    const aspectClass = aspectRatio === '4:5'
        ? 'aspect-[4/5]'
        : aspectRatio === '3:4'
            ? 'aspect-[3/4]'
            : aspectRatio === '9:16'
                ? 'aspect-[9/16] max-h-[420px]'
                : aspectRatio === '16:9'
                    ? 'aspect-video'
                    : 'aspect-square';

    return (
        <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/60 border border-emerald-200/80 shadow-xs space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-100">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl emerald-gradient text-white flex items-center justify-center shadow-sm">
                        <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-slate-900">
                            Canva-Style ডাইনামিক টেক্সট ও লেআউট স্টুডিও
                        </h3>
                        <p className="text-[11px] text-slate-500">
                            ফন্ট, শ্যাডো কালার, টেক্সট অ্যালাইনমেন্ট ও ডাবল-লাইন র‍্যাপিং সরাসরি কন্ট্রোল করুন
                        </p>
                    </div>
                </div>
                <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full border border-emerald-200">
                    Dynamic Typography
                </span>
            </div>

            {/* Campaign Type Selector */}
            {campaignTypes.length > 0 && (
                <div className="bg-white/90 p-3.5 rounded-2xl border border-emerald-100">
                    <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                        ক্যাম্পেইনের ধরন (Campaign Type Preset)
                    </label>
                    <select
                        value={selectedTypeId}
                        onChange={(e) => handleTypeChange(e.target.value)}
                        className="w-full rounded-xl border-slate-200 text-xs font-semibold focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50/60"
                    >
                        <option value="">সাধারণ ফ্রেম (Standard Frame)</option>
                        {campaignTypes.map((ct) => (
                            <option key={ct.id} value={ct.id}>
                                {ct.name_bn || ct.name} ({ct.aspect_ratio})
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* Field Toggles */}
            <div className="space-y-2.5">
                <label className="block text-xs font-extrabold text-slate-800">
                    ব্যবহারকারী ছবিতে কী কী যুক্ত করতে পারবেন?
                </label>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => onChangeLayout({ ...layoutConfig, enablePhoto: !layoutConfig.enablePhoto })}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                            layoutConfig.enablePhoto
                                ? 'emerald-gradient text-white border-emerald-600 shadow-xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        {layoutConfig.enablePhoto && <Check className="w-3.5 h-3.5" />}
                        <span>ছবি (Photo)</span>
                    </button>

                    {layoutConfig.fields.map((f) => (
                        <button
                            key={f.id}
                            type="button"
                            onClick={() => toggleField(f.id)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                                f.enabled
                                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            {f.enabled && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                            <span>{f.labelBn}</span>
                        </button>
                    ))}
                </div>

                {/* Add Custom Field */}
                <div className="flex gap-2 pt-1">
                    <input
                        type="text"
                        value={customFieldName}
                        onChange={(e) => setCustomFieldName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomField();
                            }
                        }}
                        placeholder="ইচ্ছামতো নতুন ফিল্ড লিখুন (যেমন: মোবাইল নম্বর, ওয়ার্ড নং, শুভেচ্ছান্তে)"
                        className="flex-1 rounded-xl border-slate-200 bg-white text-xs focus:ring-emerald-500 focus:border-emerald-500"
                    />
                    <button
                        type="button"
                        onClick={handleAddCustomField}
                        className="px-4 py-1.5 rounded-xl emerald-gradient hover:opacity-95 text-white text-xs font-bold shrink-0 shadow-xs"
                    >
                        + যোগ করুন
                    </button>
                </div>
            </div>

            {/* Live Preview + Comprehensive Style Controls */}
            {layoutConfig.fields.some((f) => f.enabled) && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t border-emerald-200/60 items-start">
                    {/* LEFT: Mini Live Interactive Canvas */}
                    <div className="lg:col-span-5 space-y-2.5">
                        <div
                            ref={previewBoxRef}
                            onPointerMove={(e) => {
                                if (!draggingFieldId || !previewBoxRef.current) return;
                                const rect = previewBoxRef.current.getBoundingClientRect();
                                const nx = Math.max(4, Math.min(96, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
                                const ny = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
                                updateField(draggingFieldId, { x: nx, y: ny });
                            }}
                            onPointerUp={() => setDraggingFieldId(null)}
                            onPointerLeave={() => setDraggingFieldId(null)}
                            className={`relative mx-auto w-full ${aspectClass} bg-slate-900 rounded-2xl overflow-hidden border-2 border-slate-200 shadow-inner flex items-center justify-center touch-none select-none`}
                        >
                            {previewImageUrl ? (
                                <img src={previewImageUrl} alt="Frame Preview" className="w-full h-full object-contain pointer-events-none select-none" />
                            ) : (
                                <span className="text-xs text-slate-400">ফ্রেম প্রিভিউ (আগে ফ্রেম আপলোড করুন)</span>
                            )}
                            {layoutConfig.fields.filter((f) => f.enabled).map((rawF) => {
                                const f = buildMergedLayoutField(rawF);
                                const isActive = activeField?.id === f.id;
                                const previewText = sampleTexts[f.id]?.trim() || f.labelBn;
                                const blurPx = f.shadowEnabled !== false ? Math.max(1, Math.round((f.shadowBlur ?? 6) * 0.45)) : 0;
                                const sx = f.shadowEnabled !== false ? Math.round((f.shadowOffsetX ?? 0) * 0.45) : 0;
                                const sy = f.shadowEnabled !== false ? Math.round((f.shadowOffsetY ?? 2) * 0.45) : 0;
                                const textShadowVal = f.shadowEnabled !== false
                                    ? `${sx}px ${sy}px ${blurPx}px ${f.shadowColor || '#000000'}`
                                    : 'none';
                                const baseTransform = f.align === 'center'
                                    ? 'translate(-50%, -50%)'
                                    : f.align === 'right'
                                        ? 'translate(-100%, -50%)'
                                        : 'translate(0, -50%)';
                                const rotDeg = Number(f.rotation ?? 0);
                                const hexToRgba = (hex: string, alpha: number) => {
                                    const clean = hex.replace('#', '');
                                    if (clean.length !== 6) return `rgba(6, 78, 59, ${alpha})`;
                                    const r = parseInt(clean.slice(0, 2), 16);
                                    const g = parseInt(clean.slice(2, 4), 16);
                                    const b = parseInt(clean.slice(4, 6), 16);
                                    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
                                };
                                return (
                                    <div
                                        key={f.id}
                                        onPointerDown={(e) => {
                                            e.stopPropagation();
                                            (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
                                            setActiveFieldId(f.id);
                                            setDraggingFieldId(f.id);
                                        }}
                                        className={`absolute cursor-move px-2 py-1 border-2 border-dashed select-none transition-colors ${
                                            isActive
                                                ? 'border-amber-400 ring-2 ring-amber-400/50 z-10'
                                                : 'border-white/35 hover:border-white/75'
                                        }`}
                                        style={{
                                            left: `${f.x}%`,
                                            top: `${f.y}%`,
                                            width: `${f.maxWidth ?? 82}%`,
                                            transform: rotDeg !== 0 ? `${baseTransform} rotate(${rotDeg}deg)` : baseTransform,
                                            textAlign: f.align,
                                            color: f.color,
                                            backgroundColor: f.bgEnabled
                                                ? hexToRgba(f.bgColor || '#064e3b', f.bgOpacity ?? 0.65)
                                                : isActive
                                                    ? 'rgba(0,0,0,0.42)'
                                                    : 'rgba(0,0,0,0.18)',
                                            borderRadius: `${Math.round((f.bgRadius ?? 16) * 0.45)}px`,
                                            fontFamily: getFontStack(f.fontFamily),
                                            fontSize: `${Math.max(10, Math.round(f.fontSize * 0.34))}px`,
                                            fontWeight: f.fontWeight || 'bold',
                                            lineHeight: f.lineHeight ?? 1.25,
                                            letterSpacing: f.letterSpacing ? `${(f.letterSpacing * 0.35).toFixed(1)}px` : undefined,
                                            textShadow: textShadowVal,
                                            WebkitTextStroke: f.strokeEnabled && (f.strokeWidth ?? 2) > 0
                                                ? `${Math.max(0.5, (f.strokeWidth ?? 2) * 0.4)}px ${f.strokeColor || '#000000'}`
                                                : undefined,
                                            display: '-webkit-box',
                                            WebkitLineClamp: f.maxLines ?? 2,
                                            WebkitBoxOrient: 'vertical',
                                            overflow: 'hidden',
                                            wordBreak: 'break-word',
                                        }}
                                    >
                                        {previewText}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Interactive Test Text Box for verifying double-line wrapping */}
                        {activeField && (
                            <div className="bg-white p-2.5 rounded-xl border border-emerald-100 space-y-1">
                                <label className="text-[10px] font-bold text-slate-500 block">
                                    প্রিভিউতে টেস্ট টেক্সট লিখে লাইন র‍্যাপ পরীক্ষা করুন ({activeField.labelBn}):
                                </label>
                                <input
                                    type="text"
                                    value={sampleTexts[activeField.id] || ''}
                                    onChange={(e) => setSampleTexts((prev) => ({ ...prev, [activeField.id]: e.target.value }))}
                                    placeholder={`যেমন: আসন্ন জাতীয় নির্বাচনে সবার দোয়া ও সমর্থন কামনা করছি (${activeField.maxLines ?? 2} লাইন টেস্ট)`}
                                    className="w-full rounded-lg border-slate-200 text-[11px] py-1 focus:ring-emerald-500 focus:border-emerald-500"
                                />
                            </div>
                        )}
                    </div>

                    {/* RIGHT: Field Inspector Panel */}
                    {activeField && (
                        <div className="lg:col-span-7 space-y-4 bg-white p-4 rounded-2xl border border-emerald-100 shadow-2xs">
                            {/* Field Selector Pills */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                                <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                    <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>{activeField.labelBn} কন্ট্রোল</span>
                                </span>
                                <div className="flex flex-wrap items-center gap-1">
                                    {layoutConfig.fields.filter((f) => f.enabled).map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setActiveFieldId(f.id)}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                                activeField.id === f.id
                                                    ? 'emerald-gradient text-white shadow-2xs'
                                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                            }`}
                                        >
                                            {f.labelBn}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => applyStyleToAllFields(activeField)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold"
                                        title="এই ফিল্ডের ফন্ট, শ্যাডো, আউটলাইন ও ব্যাকগ্রাউন্ড সব ফিল্ডে কপি করুন"
                                    >
                                        <Copy className="w-3 h-3" />
                                        <span>সব ফিল্ডে কপি</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => resetFieldStyle(activeField.id)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                                        title="ডিফল্ট স্টাইলে রিসেট"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            {/* Editable Display Label */}
                            <div>
                                <label className="text-[10px] font-bold text-slate-500 block mb-1">ফিল্ডের নাম (সাপোর্টার যা দেখবে)</label>
                                <input
                                    type="text"
                                    value={activeField.labelBn}
                                    onChange={(e) => updateField(activeField.id, { labelBn: e.target.value, label: e.target.value })}
                                    className="w-full rounded-xl border-slate-200 text-xs font-semibold py-1.5 focus:ring-emerald-500 focus:border-emerald-500"
                                />
                            </div>

                            {/* Font Family + Weight + Size */}
                            <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 space-y-2.5">
                                <div className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1.5">
                                    <Type className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>ফন্ট, সাইজ ও ওজন (Typography)</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 block mb-1">ফন্ট স্টাইল (Font Family)</label>
                                        <select
                                            value={activeField.fontFamily || 'Bornomala'}
                                            onChange={(e) => updateField(activeField.id, { fontFamily: e.target.value })}
                                            style={{ fontFamily: getFontStack(activeField.fontFamily) }}
                                            className="w-full rounded-xl border-slate-200 text-xs font-bold bg-white focus:ring-emerald-500 focus:border-emerald-500"
                                        >
                                            {BANGLA_FONT_OPTIONS.map((font) => (
                                                <option key={font.id} value={font.id}>
                                                    {font.labelBn}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 block mb-1">ফন্ট ওয়েট (Weight)</label>
                                        <div className="grid grid-cols-4 gap-1">
                                            {[
                                                { id: 'normal', label: 'Norm' },
                                                { id: '600', label: 'Semi' },
                                                { id: 'bold', label: 'Bold' },
                                                { id: '800', label: 'Heavy' },
                                            ].map((w) => (
                                                <button
                                                    key={w.id}
                                                    type="button"
                                                    onClick={() => updateField(activeField.id, { fontWeight: w.id as any })}
                                                    className={`py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
                                                        (activeField.fontWeight || 'bold') === w.id
                                                            ? 'bg-slate-900 text-white border-slate-900'
                                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    {w.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 items-center pt-1">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 block">ফন্ট সাইজ ({activeField.fontSize}px)</label>
                                        <input
                                            type="range"
                                            min="14"
                                            max="90"
                                            value={activeField.fontSize}
                                            onChange={(e) => updateField(activeField.id, { fontSize: Number(e.target.value) })}
                                            className="w-full accent-emerald-600 h-1.5"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 block mb-1">টেক্সট অ্যালাইনমেন্ট (Alignment)</label>
                                        <div className="grid grid-cols-3 gap-1">
                                            {[
                                                { id: 'left', icon: AlignLeft, label: 'বামে' },
                                                { id: 'center', icon: AlignCenter, label: 'মাঝে' },
                                                { id: 'right', icon: AlignRight, label: 'ডানে' },
                                            ].map((item) => {
                                                const Icon = item.icon;
                                                return (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        onClick={() => updateField(activeField.id, { align: item.id as any })}
                                                        className={`py-1 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1 transition-all ${
                                                            activeField.align === item.id
                                                                ? 'emerald-gradient text-white border-emerald-600'
                                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <Icon className="w-3 h-3" />
                                                        <span>{item.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Text Area Width & Multi-Line (Double Line) Control */}
                            <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-2.5">
                                <div className="text-[11px] font-extrabold text-amber-950 flex items-center justify-between">
                                    <span className="flex items-center gap-1.5">
                                        <WrapText className="w-3.5 h-3.5 text-amber-600" />
                                        <span>টেক্সট এরিয়া ও ডাবল-লাইন কন্ট্রোল</span>
                                    </span>
                                    <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                                        প্রস্থ {activeField.maxWidth ?? 82}% · {activeField.maxLines ?? 2} লাইন
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                                            <Maximize2 className="w-3 h-3 text-amber-600" />
                                            <span>টেক্সট এরিয়া প্রস্থ ({activeField.maxWidth ?? 82}%)</span>
                                        </label>
                                        <input
                                            type="range"
                                            min="20"
                                            max="96"
                                            value={activeField.maxWidth ?? 82}
                                            onChange={(e) => updateField(activeField.id, { maxWidth: Number(e.target.value) })}
                                            className="w-full accent-amber-600 h-1.5"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-600 block mb-1">সর্বোচ্চ লাইন (লেখা বেশি হলে)</label>
                                        <div className="grid grid-cols-3 gap-1">
                                            {[
                                                { val: 1, label: '১ লাইন' },
                                                { val: 2, label: '২ লাইন (ডাবল)' },
                                                { val: 3, label: '৩ লাইন' },
                                            ].map((opt) => (
                                                <button
                                                    key={opt.val}
                                                    type="button"
                                                    onClick={() => updateField(activeField.id, { maxLines: opt.val as 1 | 2 | 3 })}
                                                    className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border transition-all ${
                                                        (activeField.maxLines ?? 2) === opt.val
                                                            ? 'bg-amber-600 text-white border-amber-600'
                                                            : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/60'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-2 pt-0.5">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500">X অবস্থান ({activeField.x}%)</label>
                                        <input
                                            type="range"
                                            min="4"
                                            max="96"
                                            value={activeField.x}
                                            onChange={(e) => updateField(activeField.id, { x: Number(e.target.value) })}
                                            className="w-full accent-emerald-600 h-1.5"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500">Y অবস্থান ({activeField.y}%)</label>
                                        <input
                                            type="range"
                                            min="5"
                                            max="95"
                                            value={activeField.y}
                                            onChange={(e) => updateField(activeField.id, { y: Number(e.target.value) })}
                                            className="w-full accent-emerald-600 h-1.5"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500">লাইন স্পেসিং ({(activeField.lineHeight ?? 1.25).toFixed(2)}x)</label>
                                        <input
                                            type="range"
                                            min="1.0"
                                            max="1.6"
                                            step="0.05"
                                            value={activeField.lineHeight ?? 1.25}
                                            onChange={(e) => updateField(activeField.id, { lineHeight: Number(e.target.value) })}
                                            className="w-full accent-amber-600 h-1.5"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Text Color & Shadow Color Control */}
                            <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1.5">
                                        <Palette className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>টেক্সট কালার ও শ্যাডো (Shadow Control)</span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => updateField(activeField.id, { shadowEnabled: !(activeField.shadowEnabled !== false) })}
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                                            activeField.shadowEnabled !== false
                                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                : 'bg-slate-200 text-slate-600 border-slate-300'
                                        }`}
                                    >
                                        শ্যাডো: {activeField.shadowEnabled !== false ? 'চালু (ON)' : 'বন্ধ (OFF)'}
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {/* Text Color */}
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-500 block">লেখার রং (Text Color)</label>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <input
                                                type="color"
                                                value={activeField.color}
                                                onChange={(e) => updateField(activeField.id, { color: e.target.value })}
                                                className="w-7 h-7 rounded-lg cursor-pointer border border-slate-200 p-0.5 shrink-0"
                                            />
                                            {TEXT_COLOR_SWATCHES.map((hex) => (
                                                <button
                                                    key={hex}
                                                    type="button"
                                                    onClick={() => updateField(activeField.id, { color: hex })}
                                                    style={{ backgroundColor: hex }}
                                                    className={`w-5 h-5 rounded-full border transition-transform ${
                                                        activeField.color.toUpperCase() === hex ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-300'
                                                    }`}
                                                    title={hex}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Shadow Color + Blur */}
                                    <div className={`space-y-1.5 transition-opacity ${activeField.shadowEnabled === false ? 'opacity-45 pointer-events-none' : ''}`}>
                                        <label className="text-[10px] font-bold text-slate-500 block">
                                            শ্যাডো কালার ও ঝাপসা ({activeField.shadowBlur ?? 6}px)
                                        </label>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <input
                                                type="color"
                                                value={activeField.shadowColor || '#000000'}
                                                onChange={(e) => updateField(activeField.id, { shadowColor: e.target.value })}
                                                className="w-7 h-7 rounded-lg cursor-pointer border border-slate-200 p-0.5 shrink-0"
                                            />
                                            {SHADOW_COLOR_SWATCHES.map((hex) => (
                                                <button
                                                    key={hex}
                                                    type="button"
                                                    onClick={() => updateField(activeField.id, { shadowColor: hex })}
                                                    style={{ backgroundColor: hex }}
                                                    className={`w-5 h-5 rounded-full border transition-transform ${
                                                        (activeField.shadowColor || '#000000').toUpperCase() === hex ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-300'
                                                    }`}
                                                    title={`Shadow: ${hex}`}
                                                />
                                            ))}
                                        </div>
                                        <input
                                            type="range"
                                            min="0"
                                            max="24"
                                            value={activeField.shadowBlur ?? 6}
                                            onChange={(e) => updateField(activeField.id, { shadowBlur: Number(e.target.value) })}
                                            className="w-full accent-slate-800 h-1.5"
                                        />
                                        <div className="grid grid-cols-2 gap-2 pt-1">
                                            <div>
                                                <label className="text-[9px] font-bold text-slate-500">শ্যাডো X ({activeField.shadowOffsetX ?? 0}px)</label>
                                                <input
                                                    type="range"
                                                    min="-15"
                                                    max="15"
                                                    value={activeField.shadowOffsetX ?? 0}
                                                    onChange={(e) => updateField(activeField.id, { shadowOffsetX: Number(e.target.value) })}
                                                    className="w-full accent-slate-700 h-1"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-bold text-slate-500">শ্যাডো Y ({activeField.shadowOffsetY ?? 2}px)</label>
                                                <input
                                                    type="range"
                                                    min="-15"
                                                    max="15"
                                                    value={activeField.shadowOffsetY ?? 2}
                                                    onChange={(e) => updateField(activeField.id, { shadowOffsetY: Number(e.target.value) })}
                                                    className="w-full accent-slate-700 h-1"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Pro Effects: Stroke Outline, Background Pill, Auto-Shrink, Rotation & Letter Spacing */}
                            <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[11px] font-extrabold text-emerald-950 flex items-center gap-1.5">
                                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>আউটলাইন (Stroke), ব্যাকগ্রাউন্ড পিল ও অটো-ফিট</span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => updateField(activeField.id, { autoShrink: !(activeField.autoShrink !== false) })}
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                            activeField.autoShrink !== false
                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                : 'bg-white text-slate-600 border-slate-300'
                                        }`}
                                        title="বেশি বড় লেখায় ফন্ট অটো ছোট হয়ে বক্সে ফিট হবে"
                                    >
                                        অটো-ফিট ফন্ট: {activeField.autoShrink !== false ? 'চালু' : 'বন্ধ'}
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {/* Stroke / Outline */}
                                    <div className="p-2.5 rounded-xl bg-white border border-emerald-100 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-extrabold text-slate-700">টেক্সট আউটলাইন ({activeField.strokeWidth ?? 2}px)</span>
                                            <button
                                                type="button"
                                                onClick={() => updateField(activeField.id, { strokeEnabled: !activeField.strokeEnabled })}
                                                className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                                                    activeField.strokeEnabled ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {activeField.strokeEnabled ? 'ON' : 'OFF'}
                                            </button>
                                        </div>
                                        <div className={`space-y-1.5 ${!activeField.strokeEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <input
                                                    type="color"
                                                    value={activeField.strokeColor || '#000000'}
                                                    onChange={(e) => updateField(activeField.id, { strokeColor: e.target.value })}
                                                    className="w-6 h-6 rounded border border-slate-200 p-0.5 cursor-pointer"
                                                />
                                                {SHADOW_COLOR_SWATCHES.map((hex) => (
                                                    <button
                                                        key={hex}
                                                        type="button"
                                                        onClick={() => updateField(activeField.id, { strokeColor: hex })}
                                                        style={{ backgroundColor: hex }}
                                                        className={`w-4 h-4 rounded-full border ${
                                                            (activeField.strokeColor || '#000000').toUpperCase() === hex ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-300'
                                                        }`}
                                                    />
                                                ))}
                                            </div>
                                            <input
                                                type="range"
                                                min="1"
                                                max="6"
                                                step="0.5"
                                                value={activeField.strokeWidth ?? 2}
                                                onChange={(e) => updateField(activeField.id, { strokeWidth: Number(e.target.value) })}
                                                className="w-full accent-slate-900 h-1"
                                            />
                                        </div>
                                    </div>

                                    {/* Background Pill / Ribbon */}
                                    <div className="p-2.5 rounded-xl bg-white border border-emerald-100 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-extrabold text-slate-700">ব্যাকগ্রাউন্ড পিল / ব্যাজ</span>
                                            <button
                                                type="button"
                                                onClick={() => updateField(activeField.id, { bgEnabled: !activeField.bgEnabled })}
                                                className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                                                    activeField.bgEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {activeField.bgEnabled ? 'ON' : 'OFF'}
                                            </button>
                                        </div>
                                        <div className={`space-y-1.5 ${!activeField.bgEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <input
                                                    type="color"
                                                    value={activeField.bgColor || '#064e3b'}
                                                    onChange={(e) => updateField(activeField.id, { bgColor: e.target.value })}
                                                    className="w-6 h-6 rounded border border-slate-200 p-0.5 cursor-pointer"
                                                />
                                                {['#064e3b', '#0F172A', '#991B1B', '#1E3A8A', '#B45309', '#FFFFFF'].map((hex) => (
                                                    <button
                                                        key={hex}
                                                        type="button"
                                                        onClick={() => updateField(activeField.id, { bgColor: hex })}
                                                        style={{ backgroundColor: hex }}
                                                        className={`w-4 h-4 rounded-full border ${
                                                            (activeField.bgColor || '#064e3b').toUpperCase() === hex ? 'ring-2 ring-emerald-500 scale-110' : 'border-slate-300'
                                                        }`}
                                                    />
                                                ))}
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div>
                                                    <label className="text-[9px] font-bold text-slate-500">অপাসিটি ({Math.round((activeField.bgOpacity ?? 0.65) * 100)}%)</label>
                                                    <input
                                                        type="range"
                                                        min="0.15"
                                                        max="1"
                                                        step="0.05"
                                                        value={activeField.bgOpacity ?? 0.65}
                                                        onChange={(e) => updateField(activeField.id, { bgOpacity: Number(e.target.value) })}
                                                        className="w-full accent-emerald-600 h-1"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-[9px] font-bold text-slate-500">রাউন্ড ({activeField.bgRadius ?? 16}px)</label>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="40"
                                                        value={activeField.bgRadius ?? 16}
                                                        onChange={(e) => updateField(activeField.id, { bgRadius: Number(e.target.value) })}
                                                        className="w-full accent-emerald-600 h-1"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Rotation & Letter Spacing */}
                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-600">টেক্সট রোটেশন ({activeField.rotation ?? 0}°)</label>
                                        <input
                                            type="range"
                                            min="-25"
                                            max="25"
                                            value={activeField.rotation ?? 0}
                                            onChange={(e) => updateField(activeField.id, { rotation: Number(e.target.value) })}
                                            className="w-full accent-emerald-600 h-1.5"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-600">অক্ষর ফাঁক ({activeField.letterSpacing ?? 0}px)</label>
                                        <input
                                            type="range"
                                            min="0"
                                            max="10"
                                            step="0.5"
                                            value={activeField.letterSpacing ?? 0}
                                            onChange={(e) => updateField(activeField.id, { letterSpacing: Number(e.target.value) })}
                                            className="w-full accent-emerald-600 h-1.5"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
