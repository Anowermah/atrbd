import React, { useMemo, useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    ChevronDown,
    ChevronUp,
    ExternalLink,
    Eye,
    EyeOff,
    Layout,
    RotateCcw,
    Save,
    ShieldAlert,
    Smartphone,
    Sparkles,
} from 'lucide-react';
import type { HomeLayoutTemplate, HomeSectionConfig } from '@/Components/HomeSections';

export interface HomeTemplatePreset {
    id: HomeLayoutTemplate;
    name_bn: string;
    name_en: string;
    desc_bn: string;
    desc_en: string;
    badge_bn?: string;
    section_order: string[];
    mobile_compact_default: boolean;
}

export interface HomeBuilderConfigProp {
    is_super_admin: boolean;
    template: HomeLayoutTemplate;
    templates: HomeTemplatePreset[];
    sections: HomeSectionConfig[];
    default_sections: HomeSectionConfig[];
    primary_section: 'latest' | 'trending';
}

function getCsrfToken(): string {
    return (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
}

function TemplateWireframe({ templateId }: { templateId: HomeLayoutTemplate }) {
    if (templateId === 'feature_hub') {
        return (
            <div className="w-full h-24 rounded-xl bg-slate-50 border border-slate-200 p-2 flex flex-col gap-1.5">
                <div className="h-4 rounded-md bg-emerald-500/80 w-full" />
                <div className="grid grid-cols-3 gap-1">
                    <div className="h-3 rounded bg-amber-300/90" />
                    <div className="h-3 rounded bg-rose-300/90" />
                    <div className="h-3 rounded bg-sky-300/90" />
                </div>
                <div className="grid grid-cols-2 gap-1 flex-1">
                    <div className="rounded bg-indigo-200/90" />
                    <div className="rounded bg-teal-200/90" />
                </div>
                <div className="grid grid-cols-4 gap-1">
                    <div className="h-2.5 rounded bg-slate-300" />
                    <div className="h-2.5 rounded bg-slate-300" />
                    <div className="h-2.5 rounded bg-slate-300" />
                    <div className="h-2.5 rounded bg-slate-300" />
                </div>
            </div>
        );
    }

    if (templateId === 'classic_showcase') {
        return (
            <div className="w-full h-24 rounded-xl bg-slate-50 border border-slate-200 p-2 flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-1.5 h-8">
                    <div className="rounded-md bg-emerald-500/80" />
                    <div className="grid grid-cols-2 gap-0.5">
                        <div className="rounded bg-emerald-200" />
                        <div className="rounded bg-emerald-300" />
                        <div className="rounded bg-teal-200" />
                        <div className="rounded bg-emerald-200" />
                    </div>
                </div>
                <div className="grid grid-cols-6 gap-0.5">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-2 rounded bg-slate-300" />
                    ))}
                </div>
                <div className="grid grid-cols-4 gap-1 flex-1">
                    <div className="rounded bg-emerald-200/80" />
                    <div className="rounded bg-emerald-200/80" />
                    <div className="rounded bg-emerald-200/80" />
                    <div className="rounded bg-emerald-200/80" />
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-24 rounded-xl bg-slate-50 border border-slate-200 p-2 flex flex-col gap-1.5 items-center">
            <div className="w-3/4 h-full rounded-lg bg-white border border-emerald-200 p-1.5 flex flex-col gap-1 shadow-2xs">
                <div className="h-4 rounded bg-emerald-500/85" />
                <div className="grid grid-cols-3 gap-0.5">
                    <div className="h-2.5 rounded bg-emerald-100" />
                    <div className="h-2.5 rounded bg-rose-100" />
                    <div className="h-2.5 rounded bg-sky-100" />
                </div>
                <div className="grid grid-cols-2 gap-0.5 flex-1">
                    <div className="rounded bg-slate-200" />
                    <div className="rounded bg-slate-200" />
                </div>
                <div className="h-2 rounded bg-emerald-100 w-full" />
            </div>
        </div>
    );
}

export default function HomepageBuilderTab({
    config,
    onPrimarySectionSaved,
}: {
    config?: HomeBuilderConfigProp;
    onPrimarySectionSaved?: (primarySection: 'latest' | 'trending') => void;
}) {
    const isSuperAdmin = Boolean(config?.is_super_admin);
    const templates = config?.templates || [];
    const defaultSections = config?.default_sections || [];

    const [selectedTemplate, setSelectedTemplate] = useState<HomeLayoutTemplate>(config?.template || 'minimal_mobile');
    const [primarySection, setPrimarySection] = useState<'latest' | 'trending'>(config?.primary_section || 'latest');
    const [sections, setSections] = useState<HomeSectionConfig[]>(() => config?.sections || defaultSections);
    const [expandedKey, setExpandedKey] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const enabledCount = useMemo(() => sections.filter((s) => s.enabled).length, [sections]);
    const NO_LIMIT_KEYS = new Set(['hero_search', 'how_it_works', 'creator_cta']);

    const moveSection = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= sections.length) return;
        setSections((prev) => {
            const next = [...prev];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
        setDirty(true);
    };

    const updateSection = (key: string, patch: Partial<HomeSectionConfig>) => {
        setSections((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
        setDirty(true);
    };

    const applyTemplatePreset = (preset: HomeTemplatePreset, reorderSections: boolean) => {
        setSelectedTemplate(preset.id);
        setDirty(true);
        if (!reorderSections) return;

        setSections((prev) => {
            const byKey = new Map(prev.map((s) => [s.key, s]));
            const ordered: HomeSectionConfig[] = [];
            for (const key of preset.section_order) {
                const found = byKey.get(key);
                if (found) {
                    ordered.push({ ...found, mobile_compact: preset.mobile_compact_default });
                    byKey.delete(key);
                }
            }
            for (const rest of byKey.values()) {
                ordered.push(rest);
            }
            return ordered;
        });
        setNotice({
            type: 'success',
            text: `“${preset.name_bn}” টেম্পলেটের ক্রমবিন্যাস প্রয়োগ হয়েছে। কার্যকর করতে “লেআউট সংরক্ষণ করুন” বাটনে ক্লিক করুন।`,
        });
    };

    const handleSave = async () => {
        if (!isSuperAdmin) return;
        setSaving(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/homepage-layout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    template: selectedTemplate,
                    primary_section: primarySection,
                    sections: sections.map((s) => ({
                        key: s.key,
                        enabled: s.enabled,
                        label_bn: s.label_bn,
                        label_en: s.label_en,
                        mobile_compact: s.mobile_compact,
                        item_limit: s.item_limit,
                    })),
                }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success) {
                if (Array.isArray(data.sections)) setSections(data.sections);
                if (data.template) setSelectedTemplate(data.template);
                if (data.primary_section) {
                    setPrimarySection(data.primary_section);
                    onPrimarySectionSaved?.(data.primary_section);
                }
                setDirty(false);
                setNotice({ type: 'success', text: data.message || 'হোমপেজ লেআউট সংরক্ষিত হয়েছে!' });
            } else {
                setNotice({ type: 'error', text: data?.message || 'লেআউট সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' });
            }
        } catch {
            setNotice({ type: 'error', text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setSaving(false);
        }
    };

    const handleReset = async () => {
        if (!isSuperAdmin) return;
        if (!window.confirm('আপনি কি নিশ্চিতভাবে হোমপেজ লেআউট ও সেকশন ক্রম ফ্যাক্টরি ডিফল্টে রিসেট করতে চান?')) {
            return;
        }
        setResetting(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/homepage-layout/reset', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success) {
                setSelectedTemplate(data.template || 'minimal_mobile');
                setPrimarySection(data.primary_section || 'latest');
                onPrimarySectionSaved?.(data.primary_section || 'latest');
                setSections(data.sections || defaultSections);
                setDirty(false);
                setNotice({ type: 'success', text: data.message || 'ডিফল্ট টেম্পলেটে রিসেট সম্পন্ন হয়েছে!' });
            } else {
                setNotice({ type: 'error', text: data?.message || 'রিসেট করা যায়নি।' });
            }
        } catch {
            setNotice({ type: 'error', text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setResetting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                    <h3 className="text-lg font-black text-gray-900 flex flex-wrap items-center gap-2">
                        <Layout className="w-5 h-5 text-brand-600" />
                        <span>হোমপেজ বিল্ডার ও লেআউট টেম্পলেট</span>
                        {dirty && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                                অসংরক্ষিত পরিবর্তন আছে
                            </span>
                        )}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                        ধাপে ধাপে ফিচার চালু/বন্ধ করুন, সেকশনের ক্রমবিন্যাস সাজান এবং ৩টি রেডি টেম্পলেট থেকে পছন্দমতো লেআউট বেছে নিন বা ডিফল্ট করুন।
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                        href="/"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-gray-200 hover:border-brand-300 text-xs font-extrabold text-gray-700"
                    >
                        <span>হোমপেজ দেখুন</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {isSuperAdmin && (
                        <>
                            <button
                                type="button"
                                onClick={handleReset}
                                disabled={resetting || saving}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-extrabold disabled:opacity-50"
                            >
                                <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
                                <span>{resetting ? 'রিসেট হচ্ছে...' : 'ডিফল্ট রিসেট'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={saving || resetting}
                                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                            >
                                <Save className="w-3.5 h-3.5" />
                                <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'লেআউট সংরক্ষণ করুন'}</span>
                            </button>
                        </>
                    )}
                </div>
            </div>

            {!isSuperAdmin && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                    <span>শুধুমাত্র সুপার অ্যাডমিন হোমপেজ টেম্পলেট ও সেকশনের ক্রমবিন্যাস পরিবর্তন করতে পারবেন। আপনি এখন রিড-অনলি ভিউ দেখছেন।</span>
                </div>
            )}

            {notice && (
                <div
                    className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                        notice.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{notice.text}</span>
                </div>
            )}

            {/* Template Picker */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-brand-600" />
                        <span>১. হোমপেজ লেআউট টেম্পলেট নির্বাচন করুন ({templates.length}টি টেম্পলেট)</span>
                    </h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {templates.map((preset) => {
                        const isSelected = selectedTemplate === preset.id;
                        return (
                            <div
                                key={preset.id}
                                className={`rounded-2xl border p-4 space-y-3 transition-all ${
                                    isSelected
                                        ? 'border-brand-500 bg-emerald-50/50 ring-2 ring-brand-500/20 shadow-sm'
                                        : 'border-gray-200 bg-white hover:border-brand-300'
                                }`}
                            >
                                <TemplateWireframe templateId={preset.id} />
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-black text-slate-900">{preset.name_bn}</span>
                                        {isSelected ? (
                                            <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-black shrink-0">
                                                সক্রিয়
                                            </span>
                                        ) : (
                                            preset.badge_bn && (
                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                                                    {preset.badge_bn}
                                                </span>
                                            )
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-600 leading-relaxed">{preset.desc_bn}</p>
                                </div>
                                {isSuperAdmin && (
                                    <div className="flex flex-wrap gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => applyTemplatePreset(preset, false)}
                                            className={`flex-1 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all ${
                                                isSelected
                                                    ? 'bg-brand-600 text-white border-brand-600'
                                                    : 'bg-white text-slate-700 border-gray-200 hover:border-brand-400'
                                            }`}
                                        >
                                            {isSelected ? 'সিলেক্ট করা হয়েছে' : 'সিলেক্ট করুন'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyTemplatePreset(preset, true)}
                                            className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-100/80 hover:bg-emerald-200/80 text-emerald-900 transition-all"
                                            title="টেম্পলেটের প্রস্তাবিত সেকশন ক্রম প্রয়োগ করুন"
                                        >
                                            ক্রম প্রয়োগ
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Section Ordering + Live Mini Order Preview */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-black text-slate-900">
                            ২. সেকশন চালু/বন্ধ ও ক্রমবিন্যাস ({enabledCount}/{sections.length} সক্রিয়)
                        </h4>
                        <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold text-slate-600">প্রথম ফ্রেম ট্যাব:</span>
                            <select
                                value={primarySection}
                                onChange={(e) => {
                                    setPrimarySection(e.target.value as 'latest' | 'trending');
                                    setDirty(true);
                                }}
                                disabled={!isSuperAdmin}
                                className="rounded-xl border-gray-200 text-xs font-bold py-1 pr-7"
                            >
                                <option value="latest">সর্বশেষ ফ্রেম আগে</option>
                                <option value="trending">ট্রেন্ডিং ফ্রেম আগে</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2.5">
                        {sections.map((section, idx) => {
                            const expanded = expandedKey === section.key;
                            return (
                                <div
                                    key={section.key}
                                    className={`rounded-2xl border transition-all ${
                                        section.enabled ? 'bg-white border-emerald-200/90' : 'bg-slate-50 border-slate-200 opacity-75'
                                    }`}
                                >
                                    <div className="p-3 sm:p-3.5 flex items-center gap-2.5 sm:gap-3">
                                        <span className="w-7 h-7 rounded-xl bg-emerald-50 border border-emerald-200 text-brand-700 text-xs font-black flex items-center justify-center shrink-0">
                                            {idx + 1}
                                        </span>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="text-xs sm:text-sm font-black text-slate-900 truncate">
                                                    {section.label_bn}
                                                </span>
                                                <code className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                                    {section.key}
                                                </code>
                                                {section.mobile_compact && (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[9px] font-bold">
                                                        <Smartphone className="w-2.5 h-2.5" /> মিনিমাল
                                                    </span>
                                                )}
                                            </div>
                                            {section.desc_bn && (
                                                <p className="text-[11px] text-slate-500 truncate mt-0.5">{section.desc_bn}</p>
                                            )}
                                        </div>

                                        {isSuperAdmin && (
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => moveSection(idx, -1)}
                                                    disabled={idx === 0}
                                                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30"
                                                    title="উপরে নিন"
                                                >
                                                    <ArrowUp className="w-3.5 h-3.5 text-slate-700" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => moveSection(idx, 1)}
                                                    disabled={idx === sections.length - 1}
                                                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30"
                                                    title="নিচে নিন"
                                                >
                                                    <ArrowDown className="w-3.5 h-3.5 text-slate-700" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateSection(section.key, { enabled: !section.enabled })}
                                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border inline-flex items-center gap-1 transition-all ${
                                                        section.enabled
                                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                                            : 'bg-white text-slate-600 border-slate-300'
                                                    }`}
                                                    title={section.enabled ? 'বন্ধ করুন' : 'চালু করুন'}
                                                >
                                                    {section.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                                    <span className="hidden sm:inline">{section.enabled ? 'চালু' : 'বন্ধ'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedKey(expanded ? null : section.key)}
                                                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50"
                                                    title="বিস্তারিত সেটিংস"
                                                >
                                                    {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {expanded && isSuperAdmin && (
                                        <div className="px-3.5 pb-3.5 pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50/70 rounded-b-2xl">
                                            <div>
                                                <label className="font-bold text-slate-700 block mb-1">বাংলা শিরোনাম</label>
                                                <input
                                                    type="text"
                                                    value={section.label_bn}
                                                    onChange={(e) => updateSection(section.key, { label_bn: e.target.value })}
                                                    className="w-full rounded-xl border-gray-200 text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="font-bold text-slate-700 block mb-1">English Title</label>
                                                <input
                                                    type="text"
                                                    value={section.label_en}
                                                    onChange={(e) => updateSection(section.key, { label_en: e.target.value })}
                                                    className="w-full rounded-xl border-gray-200 text-xs"
                                                />
                                            </div>
                                            {NO_LIMIT_KEYS.has(section.key) ? (
                                                <div className="flex items-center px-3 py-2 rounded-xl bg-white border border-dashed border-gray-200 text-[11px] text-slate-500 self-end h-[38px]">
                                                    আইটেম সংখ্যা প্রযোজ্য নয়
                                                </div>
                                            ) : (
                                                <div>
                                                    <label className="font-bold text-slate-700 block mb-1">সর্বোচ্চ আইটেম সংখ্যা</label>
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        max={24}
                                                        value={section.item_limit}
                                                        onChange={(e) =>
                                                            updateSection(section.key, {
                                                                item_limit: Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                                                            })
                                                        }
                                                        className="w-full rounded-xl border-gray-200 text-xs"
                                                    />
                                                </div>
                                            )}
                                            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-gray-200 font-bold text-slate-700 cursor-pointer self-end h-[38px]">
                                                <span>মোবাইলে মিনিমাল</span>
                                                <input
                                                    type="checkbox"
                                                    checked={section.mobile_compact}
                                                    onChange={(e) => updateSection(section.key, { mobile_compact: e.target.checked })}
                                                    className="rounded text-brand-600 focus:ring-brand-500"
                                                />
                                            </label>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Live Mobile Order Preview */}
                <div className="xl:col-span-4">
                    <div className="sticky top-24 rounded-3xl border border-slate-200 bg-slate-900 p-4 text-white shadow-lg space-y-3">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-extrabold flex items-center gap-1.5">
                                <Smartphone className="w-4 h-4 text-emerald-400" />
                                <span>মোবাইল প্রিভিউ ক্রম</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                {templates.find((t) => t.id === selectedTemplate)?.name_bn || selectedTemplate}
                            </span>
                        </div>
                        <div className="bg-slate-800/90 rounded-2xl p-2.5 space-y-1.5 border border-slate-700/80">
                            {sections.filter((s) => s.enabled).length === 0 ? (
                                <p className="text-[11px] text-amber-300 text-center py-6">কোনো সেকশন চালু নেই!</p>
                            ) : (
                                sections
                                    .filter((s) => s.enabled)
                                    .map((s, i) => (
                                        <div
                                            key={s.key}
                                            className="px-2.5 py-2 rounded-xl bg-slate-900/90 border border-slate-700 flex items-center justify-between gap-2 text-[11px]"
                                        >
                                            <span className="font-bold text-emerald-300 shrink-0">#{i + 1}</span>
                                            <span className="flex-1 truncate font-semibold text-slate-100">{s.label_bn}</span>
                                            <span className="text-[9px] text-slate-400 shrink-0">
                                                {s.mobile_compact ? 'কমপ্যাক্ট' : 'বিস্তৃত'}
                                            </span>
                                        </div>
                                    ))
                            )}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                            টিপস: যেকোনো ফিচার ধাপে ধাপে চালু করতে শুধু ডানপাশের Eye বাটন চাপুন এবং শেষে “লেআউট সংরক্ষণ করুন” ক্লিক করুন।
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
