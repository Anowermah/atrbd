import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { buildZipBlob, ZipEntry } from '@/lib/miniZip';
import {
    Layers,
    Upload,
    Download,
    FileSpreadsheet,
    Sparkles,
    Lock,
    CheckCircle2,
    Loader2,
    Type,
    Image as ImageIcon,
} from 'lucide-react';

interface FrameOption {
    id: number;
    title: string;
    slug: string;
    frame_url: string;
}

interface Props {
    frames: FrameOption[];
    maxRows: number;
    allowCustomBg: boolean;
    requirePro: boolean;
    canUseBulk: boolean;
}

interface TextLayer {
    id: 'col1' | 'col2' | 'col3';
    label: string;
    enabled: boolean;
    xPct: number;
    yPct: number;
    fontSize: number;
    color: string;
    bold: boolean;
}

const PRESETS = [
    { id: 'certificate', label: 'সার্টিফিকেট (1600×1130)', width: 1600, height: 1130 },
    { id: 'idcard', label: 'আইডি কার্ড (720×1080)', width: 720, height: 1080 },
    { id: 'square', label: 'বর্গাকার ফ্রেম (1080×1080)', width: 1080, height: 1080 },
];

const FONTS = [
    { id: 'Bornomala', label: 'বর্ণমালা' },
    { id: 'Hind Siliguri', label: 'হিন্দ শিলিগুড়ি' },
    { id: 'Anek Bangla', label: 'অনেক বাংলা' },
    { id: 'Noto Serif Bengali', label: 'নোটো সেরিফ' },
];

const SAMPLE_CSV = `মো. আনোয়ার হোসেন,প্রধান সমন্বয়ক,ID-2026-001
ফাতেমা আক্তার,সিনিয়র ডিজাইনার,ID-2026-002
রাশেদুল ইসলাম,নিউজ এডিটর,ID-2026-003
তানভীর আহমেদ,কনটেন্ট ক্রিয়েটর,ID-2026-004
নুসরাত জাহান,মার্কেটিং লিড,ID-2026-005`;

function parseRows(raw: string, limit: number): { col1: string; col2: string; col3: string }[] {
    return raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.toLowerCase().startsWith('name,'))
        .slice(0, limit)
        .map((line) => {
            const parts = line.split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
            return {
                col1: parts[0] || '',
                col2: parts[1] || '',
                col3: parts[2] || '',
            };
        })
        .filter((r) => r.col1 !== '');
}

export default function BulkStudio({
    frames = [],
    maxRows = 100,
    allowCustomBg = true,
    requirePro = false,
    canUseBulk = true,
}: Props) {
    const [presetId, setPresetId] = useState<'certificate' | 'idcard' | 'square'>('certificate');
    const [fontFamily, setFontFamily] = useState('Bornomala');
    const [bgColor, setBgColor] = useState('#f0fdf4');
    const [templateImg, setTemplateImg] = useState<HTMLImageElement | null>(null);
    const [selectedFrameId, setSelectedFrameId] = useState<number | null>(null);

    const [csvText, setCsvText] = useState(SAMPLE_CSV);
    const [previewIndex, setPreviewIndex] = useState(0);
    const [generating, setGenerating] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0 });
    const [doneMsg, setDoneMsg] = useState<string | null>(null);

    const [layers, setLayers] = useState<TextLayer[]>([
        { id: 'col1', label: 'কলাম ১ (নাম)', enabled: true, xPct: 50, yPct: 48, fontSize: 64, color: '#064e3b', bold: true },
        { id: 'col2', label: 'কলাম ২ (পদবি / প্রতিষ্ঠান)', enabled: true, xPct: 50, yPct: 60, fontSize: 36, color: '#334155', bold: false },
        { id: 'col3', label: 'কলাম ৩ (আইডি / তারিখ)', enabled: true, xPct: 50, yPct: 72, fontSize: 28, color: '#0a6b0a', bold: true },
    ]);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
    const rows = useMemo(() => parseRows(csvText, maxRows), [csvText, maxRows]);

    const updateLayer = (id: TextLayer['id'], patch: Partial<TextLayer>) => {
        setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    };

    const loadTemplateUrl = (url: string, frameId: number | null = null) => {
        setSelectedFrameId(frameId);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => setTemplateImg(img);
        img.onerror = () => toast.error('টেমপ্লেট ছবিটি লোড করা যায়নি।');
        img.src = url;
    };

    const handleUploadTemplate = (file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            if (typeof e.target?.result === 'string') {
                loadTemplateUrl(e.target.result, null);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleUploadCsv = (file: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            if (typeof e.target?.result === 'string') {
                setCsvText(e.target.result);
                setPreviewIndex(0);
            }
        };
        reader.readAsText(file, 'UTF-8');
    };

    const renderRowToCanvas = (canvas: HTMLCanvasElement, row: { col1: string; col2: string; col3: string }) => {
        canvas.width = preset.width;
        canvas.height = preset.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Background
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, preset.width, preset.height);

        if (templateImg) {
            ctx.drawImage(templateImg, 0, 0, preset.width, preset.height);
        } else {
            // Built-in clean default certificate/ID border when no image selected
            ctx.strokeStyle = '#0a6b0a';
            ctx.lineWidth = Math.round(preset.width * 0.015);
            ctx.strokeRect(36, 36, preset.width - 72, preset.height - 72);
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 4;
            ctx.strokeRect(58, 58, preset.width - 116, preset.height - 116);

            ctx.fillStyle = '#0a6b0a';
            ctx.textAlign = 'center';
            ctx.font = `800 ${Math.round(preset.width * 0.032)}px "${fontFamily}", sans-serif`;
            ctx.fillText(
                presetId === 'idcard' ? 'OFFICIAL ID CARD' : 'CERTIFICATE OF APPRECIATION',
                preset.width / 2,
                Math.round(preset.height * 0.22)
            );
        }

        // Dynamic Text Layers
        layers.forEach((layer) => {
            if (!layer.enabled) return;
            const value = row[layer.id] || '';
            if (!value) return;

            ctx.save();
            ctx.fillStyle = layer.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `${layer.bold ? '800' : '600'} ${layer.fontSize}px "${fontFamily}", sans-serif`;
            const x = (layer.xPct / 100) * preset.width;
            const y = (layer.yPct / 100) * preset.height;
            ctx.fillText(value, x, y, preset.width * 0.86);
            ctx.restore();
        });
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const sample = rows[previewIndex] || rows[0] || { col1: 'মো. আনোয়ার হোসেন', col2: 'প্রধান সমন্বয়ক', col3: 'ID-2026-001' };
        renderRowToCanvas(canvas, sample);
    }, [presetId, fontFamily, bgColor, templateImg, layers, rows, previewIndex]);

    const handleBatchExport = async () => {
        if (!canUseBulk || rows.length === 0 || generating) return;
        setGenerating(true);
        setDoneMsg(null);
        setProgress({ current: 0, total: rows.length });

        try {
            const offscreen = document.createElement('canvas');
            const entries: ZipEntry[] = [];

            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                renderRowToCanvas(offscreen, r);
                const blob = await new Promise<Blob | null>((resolve) => offscreen.toBlob(resolve, 'image/png', 0.96));
                if (blob) {
                    const buf = new Uint8Array(await blob.arrayBuffer());
                    const safeName = r.col1.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 40) || `card_${i + 1}`;
                    entries.push({
                        name: `${String(i + 1).padStart(3, '0')}_${safeName}.png`,
                        data: buf,
                    });
                }
                setProgress({ current: i + 1, total: rows.length });
                if (i % 5 === 0) {
                    await new Promise((res) => setTimeout(res, 10));
                }
            }

            const zipBlob = buildZipBlob(entries);
            const url = URL.createObjectURL(zipBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `atrbd-bulk-${presetId}-${entries.length}-cards.zip`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setDoneMsg(`সফলভাবে ${entries.length}টি HD PNG কার্ড ZIP ফাইলে ডাউনলোড হয়েছে!`);
        } catch {
            toast.error('বাল্ক রেন্ডার করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
        } finally {
            setGenerating(false);
        }
    };

    return (
        <MainLayout>
            <Head title="বাল্ক সার্টিফিকেট, আইডি কার্ড ও ফ্রেম স্টুডিও — ATRBD" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                {/* Header */}
                <div className="rounded-[28px] emerald-gradient text-white p-6 sm:p-7 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-extrabold mb-2">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>১ ক্লিকে সর্বোচ্চ {maxRows}টি পার্সোনালাইজড কার্ড · ইনস্ট্যান্ট ZIP</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">বাল্ক সার্টিফিকেট, আইডি কার্ড ও ফ্রেম স্টুডিও</h1>
                        <p className="text-xs sm:text-sm text-emerald-100 mt-1">
                            CSV তালিকা বা নাম পেস্ট করুন — স্কুল, মাদ্রাসা, ইভেন্ট ও অফিসের জন্য শত শত সার্টিফিকেট/আইডি কার্ড একসাথে তৈরি করুন।
                        </p>
                    </div>
                    {!canUseBulk && requirePro && (
                        <Link
                            href="/pricing"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow-lg shrink-0"
                        >
                            <Lock className="w-4 h-4" />
                            <span>PRO প্ল্যান আপগ্রেড করুন</span>
                        </Link>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left Controls */}
                    <div className="lg:col-span-5 space-y-4">
                        {/* Step 1: Layout & Template */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3 text-xs">
                            <div className="font-black text-slate-900 flex items-center gap-2 text-sm">
                                <ImageIcon className="w-4 h-4 text-brand-600" /> ১. সাইজ ও টেমপ্লেট বাছাই
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {PRESETS.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => setPresetId(p.id as any)}
                                        className={`p-2.5 rounded-2xl border text-[11px] font-extrabold transition-all ${
                                            presetId === p.id
                                                ? 'emerald-gradient text-white border-transparent shadow-xs'
                                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-brand-300'
                                        }`}
                                    >
                                        {p.label.split(' ')[0]}
                                    </button>
                                ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                    <label className="block font-bold text-slate-600 mb-1">বাংলা ফন্ট</label>
                                    <select
                                        value={fontFamily}
                                        onChange={(e) => setFontFamily(e.target.value)}
                                        className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                    >
                                        {FONTS.map((f) => (
                                            <option key={f.id} value={f.id}>{f.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-600 mb-1">ব্যাকগ্রাউন্ড কালার</label>
                                    <input
                                        type="color"
                                        value={bgColor}
                                        onChange={(e) => setBgColor(e.target.value)}
                                        className="w-full h-9 rounded-xl border border-slate-200 cursor-pointer"
                                    />
                                </div>
                            </div>

                            {allowCustomBg && (
                                <label className="flex items-center justify-center gap-2 p-3 rounded-2xl border-2 border-dashed border-emerald-200 hover:border-brand-500 bg-emerald-50/40 cursor-pointer font-extrabold text-brand-700">
                                    <Upload className="w-4 h-4" />
                                    <span>নিজের সার্টিফিকেট / আইডি টেমপ্লেট (PNG/JPG) আপলোড</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="sr-only"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleUploadTemplate(f);
                                        }}
                                    />
                                </label>
                            )}

                            {frames.length > 0 && (
                                <div className="space-y-1.5">
                                    <div className="text-[11px] font-bold text-slate-500">অথবা সাইটের রেডি ফ্রেম থেকে নিন:</div>
                                    <div className="flex gap-2 overflow-x-auto pb-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setTemplateImg(null);
                                                setSelectedFrameId(null);
                                            }}
                                            className={`shrink-0 px-3 py-1.5 rounded-xl border text-[11px] font-extrabold ${
                                                selectedFrameId === null && !templateImg ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200'
                                            }`}
                                        >
                                            ডিফল্ট বর্ডার
                                        </button>
                                        {frames.slice(0, 10).map((f) => (
                                            <button
                                                key={f.id}
                                                type="button"
                                                onClick={() => loadTemplateUrl(f.frame_url, f.id)}
                                                className={`shrink-0 w-12 h-12 rounded-xl border overflow-hidden ${
                                                    selectedFrameId === f.id ? 'border-brand-600 ring-2 ring-brand-500/30' : 'border-slate-200'
                                                }`}
                                                title={f.title}
                                            >
                                                <img src={f.frame_url} alt={f.title} className="w-full h-full object-cover" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Step 2: Text Layers */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3 text-xs">
                            <div className="font-black text-slate-900 flex items-center gap-2 text-sm">
                                <Type className="w-4 h-4 text-brand-600" /> ২. টেক্সট পজিশন ও সাইজ
                            </div>
                            {layers.map((layer) => (
                                <div key={layer.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="inline-flex items-center gap-2 font-black text-slate-800 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={layer.enabled}
                                                onChange={(e) => updateLayer(layer.id, { enabled: e.target.checked })}
                                                className="rounded text-brand-600"
                                            />
                                            <span>{layer.label}</span>
                                        </label>
                                        <input
                                            type="color"
                                            value={layer.color}
                                            onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                                            className="w-7 h-7 rounded-lg border border-slate-200 cursor-pointer"
                                        />
                                    </div>
                                    {layer.enabled && (
                                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                                            <label className="block">
                                                <span className="text-slate-500 font-bold">X ({layer.xPct}%)</span>
                                                <input
                                                    type="range"
                                                    min={10}
                                                    max={90}
                                                    value={layer.xPct}
                                                    onChange={(e) => updateLayer(layer.id, { xPct: Number(e.target.value) })}
                                                    className="w-full accent-brand-600"
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="text-slate-500 font-bold">Y ({layer.yPct}%)</span>
                                                <input
                                                    type="range"
                                                    min={10}
                                                    max={92}
                                                    value={layer.yPct}
                                                    onChange={(e) => updateLayer(layer.id, { yPct: Number(e.target.value) })}
                                                    className="w-full accent-brand-600"
                                                />
                                            </label>
                                            <label className="block">
                                                <span className="text-slate-500 font-bold">সাইজ ({layer.fontSize})</span>
                                                <input
                                                    type="range"
                                                    min={16}
                                                    max={110}
                                                    value={layer.fontSize}
                                                    onChange={(e) => updateLayer(layer.id, { fontSize: Number(e.target.value) })}
                                                    className="w-full accent-brand-600"
                                                />
                                            </label>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Step 3: CSV Data */}
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-slate-900 flex items-center gap-2 text-sm">
                                    <FileSpreadsheet className="w-4 h-4 text-brand-600" /> ৩. নামের তালিকা ({rows.length}/{maxRows})
                                </span>
                                <label className="px-3 py-1 rounded-full bg-emerald-50 text-brand-700 font-extrabold cursor-pointer hover:bg-emerald-100">
                                    CSV আপলোড
                                    <input
                                        type="file"
                                        accept=".csv,.txt"
                                        className="sr-only"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleUploadCsv(f);
                                        }}
                                    />
                                </label>
                            </div>
                            <textarea
                                rows={6}
                                value={csvText}
                                onChange={(e) => {
                                    setCsvText(e.target.value);
                                    setPreviewIndex(0);
                                }}
                                placeholder="নাম, পদবি/প্রতিষ্ঠান, আইডি (প্রতি লাইনে ১ জন)"
                                className="w-full rounded-2xl border-slate-200 font-mono text-xs"
                            />
                        </div>
                    </div>

                    {/* Right Live Preview & Batch Export */}
                    <div className="lg:col-span-7 space-y-4">
                        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-sm font-black text-slate-900 flex items-center gap-2">
                                    <Layers className="w-4 h-4 text-brand-600" />
                                    <span>লাইভ প্রিভিউ ({rows.length > 0 ? `${Math.min(previewIndex + 1, rows.length)} / ${rows.length}` : 'স্যাম্পল'})</span>
                                </div>
                                {rows.length > 1 && (
                                    <div className="flex items-center gap-1.5 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewIndex((p) => (p - 1 + rows.length) % rows.length)}
                                            className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 font-bold"
                                        >
                                            ← পূর্বের
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPreviewIndex((p) => (p + 1) % rows.length)}
                                            className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 font-bold"
                                        >
                                            পরের →
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="rounded-2xl bg-slate-100 p-3 flex items-center justify-center overflow-hidden">
                                <canvas
                                    ref={canvasRef}
                                    className="max-w-full max-h-[520px] rounded-xl shadow-md bg-white"
                                />
                            </div>

                            {doneMsg && (
                                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span>{doneMsg}</span>
                                </div>
                            )}

                            <button
                                type="button"
                                disabled={!canUseBulk || rows.length === 0 || generating}
                                onClick={handleBatchExport}
                                className="w-full py-3.5 rounded-2xl emerald-gradient text-white font-black text-sm shadow-lg hover:opacity-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {generating ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>তৈরি হচ্ছে ({progress.current}/{progress.total})...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-4 h-4" />
                                        <span>সবগুলো ({rows.length}টি) তৈরি ও ZIP ডাউনলোড করুন</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
