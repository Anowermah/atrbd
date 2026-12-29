import React, { useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import { useLanguage } from '@/Context/LanguageContext';
import { getFontStack } from '@/lib/canvasTextHelpers';
import { CalendarDays, Download, Package, Upload, MapPin, Sun, Clock, History, Loader2 } from 'lucide-react';

interface DistrictItem {
    slug: string;
    name: string;
    name_bn: string;
    division_bn: string;
}

interface DailyBundle {
    district: DistrictItem;
    day: 'today' | 'tomorrow';
    dates: { english_bn: string; english_en: string; bangla: string; hijri: string; weekday_bn: string };
    prayerTimes: { fajr: string; sunrise: string; dhuhr: string; asr: string; maghrib: string; isha: string; sehri_end: string; iftar: string };
    weather: { temp_c: number; feels_like: number; humidity: number; condition_bn: string };
    divisionWeather: { name_bn: string; temp_c: number; condition_bn: string }[];
    history: { year: string; text: string };
}

type DailyCardKind = 'namaz' | 'weather' | 'date' | 'history';

function DailyCardCanvas({
    kind,
    styleVariant,
    bundle,
    historyText,
    orgName,
    logoImg,
    primaryColor,
    ratio,
    onReady,
}: {
    kind: DailyCardKind;
    styleVariant: 1 | 2;
    bundle: DailyBundle;
    historyText: string;
    orgName: string;
    logoImg: HTMLImageElement | null;
    primaryColor: string;
    ratio: '4:5' | '1:1';
    onReady?: (key: string, canvas: HTMLCanvasElement) => void;
}) {
    const ref = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const w = 1080;
        const h = ratio === '4:5' ? 1350 : 1080;
        canvas.width = w;
        canvas.height = h;
        const font = getFontStack('Hind Siliguri');

        // Background gradient by card kind & style variant
        const palettes: Record<DailyCardKind, [string, string]> = {
            namaz: styleVariant === 1 ? ['#064E3B', '#0F172A'] : ['#1E3A8A', '#0F172A'],
            weather: styleVariant === 1 ? ['#0284C7', '#1E293B'] : ['#0F172A', '#334155'],
            date: styleVariant === 1 ? ['#4C1D95', '#1E1B4B'] : ['#991B1B', '#18181B'],
            history: styleVariant === 1 ? ['#78350F', '#1C1917'] : ['#1E293B', '#09090B'],
        };
        const [c1, c2] = palettes[kind];
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Top Bar
        ctx.fillStyle = primaryColor;
        ctx.fillRect(0, 0, w, 16);

        if (logoImg) {
            const lh = 52;
            const lw = Math.min(180, (logoImg.width / Math.max(1, logoImg.height)) * lh);
            ctx.drawImage(logoImg, 48, 48, lw, lh);
        } else {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 32px ${font}`;
            ctx.fillText(orgName || 'ATRBD', 48, 86);
        }

        // District & Date pill
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.roundRect(w - 380, 50, 332, 54, 27);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.font = `800 24px ${font}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${bundle.district.name_bn} · ${bundle.dates.weekday_bn}`, w - 214, 85);

        ctx.textAlign = 'center';
        if (kind === 'namaz') {
            ctx.fillStyle = '#FACC15';
            ctx.font = `800 48px ${font}`;
            ctx.fillText('আজকের নামাজের সময়সূচি', w / 2, 195);
            ctx.fillStyle = '#CBD5E1';
            ctx.font = `600 28px ${font}`;
            ctx.fillText(`${bundle.dates.english_bn} · ${bundle.dates.hijri}`, w / 2, 245);

            const rows = [
                ['ফজর', bundle.prayerTimes.fajr],
                ['যোহর', bundle.prayerTimes.dhuhr],
                ['আসর', bundle.prayerTimes.asr],
                ['মাগরিব', bundle.prayerTimes.maghrib],
                ['এশা', bundle.prayerTimes.isha],
            ];
            rows.forEach(([label, time], i) => {
                const y = 320 + i * (ratio === '4:5' ? 145 : 110);
                ctx.fillStyle = 'rgba(255,255,255,0.10)';
                ctx.beginPath();
                ctx.roundRect(90, y, w - 180, ratio === '4:5' ? 115 : 88, 22);
                ctx.fill();
                ctx.textAlign = 'left';
                ctx.fillStyle = '#FFFFFF';
                ctx.font = `800 36px ${font}`;
                ctx.fillText(label, 140, y + (ratio === '4:5' ? 68 : 54));
                ctx.textAlign = 'right';
                ctx.fillStyle = '#FACC15';
                ctx.fillText(time, w - 140, y + (ratio === '4:5' ? 68 : 54));
            });
        } else if (kind === 'weather') {
            ctx.fillStyle = '#FACC15';
            ctx.font = `800 46px ${font}`;
            ctx.fillText(`${bundle.district.name_bn} জেলার আবহাওয়া`, w / 2, 195);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `900 130px ${font}`;
            ctx.fillText(`${bundle.weather.temp_c}°C`, w / 2, 360);
            ctx.fillStyle = '#BAE6FD';
            ctx.font = `700 36px ${font}`;
            ctx.fillText(`${bundle.weather.condition_bn} · আর্দ্রতা ${bundle.weather.humidity}%`, w / 2, 430);

            // 8 Division Weather Grid
            bundle.divisionWeather.slice(0, 8).forEach((dv, idx) => {
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                const bx = 70 + col * 485;
                const by = 500 + row * (ratio === '4:5' ? 155 : 110);
                ctx.fillStyle = 'rgba(255,255,255,0.10)';
                ctx.beginPath();
                ctx.roundRect(bx, by, 455, ratio === '4:5' ? 125 : 90, 20);
                ctx.fill();
                ctx.textAlign = 'left';
                ctx.fillStyle = '#FFFFFF';
                ctx.font = `700 30px ${font}`;
                ctx.fillText(dv.name_bn, bx + 28, by + 54);
                ctx.textAlign = 'right';
                ctx.fillStyle = '#FACC15';
                ctx.fillText(`${dv.temp_c}°C`, bx + 425, by + 54);
            });
        } else if (kind === 'date') {
            ctx.fillStyle = '#FACC15';
            ctx.font = `800 48px ${font}`;
            ctx.fillText('আজকের তারিখ পঞ্জিকা', w / 2, 210);

            const blocks = [
                ['ইংরেজি তারিখ', bundle.dates.english_bn],
                ['বাংলা সন', bundle.dates.bangla],
                ['হিজরি সন', bundle.dates.hijri],
                ['বার', bundle.dates.weekday_bn],
            ];
            blocks.forEach(([title, val], i) => {
                const y = 290 + i * (ratio === '4:5' ? 195 : 145);
                ctx.fillStyle = 'rgba(255,255,255,0.12)';
                ctx.beginPath();
                ctx.roundRect(80, y, w - 160, ratio === '4:5' ? 160 : 120, 26);
                ctx.fill();
                ctx.textAlign = 'center';
                ctx.fillStyle = '#CBD5E1';
                ctx.font = `600 28px ${font}`;
                ctx.fillText(title, w / 2, y + 52);
                ctx.fillStyle = '#FFFFFF';
                ctx.font = `800 42px ${font}`;
                ctx.fillText(val, w / 2, y + (ratio === '4:5' ? 112 : 90));
            });
        } else {
            ctx.fillStyle = '#FACC15';
            ctx.font = `800 48px ${font}`;
            ctx.fillText('ইতিহাসের আজকের দিনে', w / 2, 200);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 58px ${font}`;
            ctx.fillText(`${bundle.history.year} সাল`, w / 2, 290);

            ctx.fillStyle = 'rgba(255,255,255,0.11)';
            ctx.beginPath();
            ctx.roundRect(75, 350, w - 150, h - 520, 32);
            ctx.fill();

            ctx.font = `600 40px ${font}`;
            const words = historyText.split(/\s+/);
            const lines: string[] = [];
            let cur = '';
            for (const wd of words) {
                const t = cur ? `${cur} ${wd}` : wd;
                if (ctx.measureText(t).width > w - 240 && cur) {
                    lines.push(cur);
                    cur = wd;
                } else {
                    cur = t;
                }
            }
            if (cur) lines.push(cur);

            ctx.fillStyle = '#F8FAFC';
            lines.slice(0, 8).forEach((ln, idx) => {
                ctx.fillText(ln, w / 2, 460 + idx * 66);
            });
        }

        // Footer
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, h - 76, w, 76);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#E2E8F0';
        ctx.font = `700 24px ${font}`;
        ctx.fillText(`${orgName || 'ATRBD'} · Daily Ready Card`, w / 2, h - 28);

        onReady?.(`${kind}_${styleVariant}`, canvas);
    }, [kind, styleVariant, bundle, historyText, orgName, logoImg, primaryColor, ratio]);

    const handleDownload = () => {
        if (!ref.current) return;
        const a = document.createElement('a');
        a.href = ref.current.toDataURL('image/png', 1.0);
        a.download = `daily-${kind}-${bundle.district.slug}-${styleVariant}.png`;
        a.click();
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
            <canvas ref={ref} className="w-full h-auto block bg-slate-900" />
            <div className="p-3 flex items-center justify-between border-t border-slate-100">
                <span className="text-xs font-bold text-slate-700 capitalize">{kind} · Style #{styleVariant}</span>
                <button
                    type="button"
                    onClick={handleDownload}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG</span>
                </button>
            </div>
        </div>
    );
}

export default function DailyCardIndex({ districts, bundle: initialBundle }: { districts: DistrictItem[]; bundle: DailyBundle }) {
    const { language } = useLanguage();
    const [bundle, setBundle] = useState<DailyBundle>(initialBundle);
    const [districtSlug, setDistrictSlug] = useState(initialBundle.district.slug);
    const [districtFilter, setDistrictFilter] = useState('');
    const [day, setDay] = useState<'today' | 'tomorrow'>(initialBundle.day);
    const [orgName, setOrgName] = useState('ATRBD Daily');
    const [primaryColor, setPrimaryColor] = useState('#D32F2F');
    const [ratio, setRatio] = useState<'4:5' | '1:1'>('4:5');
    const [historyText, setHistoryText] = useState(initialBundle.history.text);
    const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
    const [loading, setLoading] = useState(false);
    const [zipLoading, setZipLoading] = useState(false);
    const canvasMap = useRef<Record<string, HTMLCanvasElement>>({});

    const reloadData = async (nextDistrict: string, nextDay: 'today' | 'tomorrow') => {
        setLoading(true);
        try {
            const resp = await fetch(`/api/daily-card/data?district=${encodeURIComponent(nextDistrict)}&day=${nextDay}`);
            const data = await resp.json();
            if (data.success && data.bundle) {
                setBundle(data.bundle);
                setHistoryText(data.bundle.history.text);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleLogo = (file?: File) => {
        if (!file) return;
        const img = new Image();
        img.onload = () => setLogoImg(img);
        img.src = URL.createObjectURL(file);
    };

    const handleBulkZip = async () => {
        setZipLoading(true);
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const cards = Object.entries(canvasMap.current).map(([key, c]) => ({
                filename: `daily-${bundle.district.slug}-${key}.png`,
                data_url: c.toDataURL('image/png', 0.95),
            }));
            const resp = await fetch('/api/news-card/download-zip', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
                body: JSON.stringify({ cards }),
            });
            if (!resp.ok) return;
            const blob = await resp.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `daily-cards-${bundle.district.slug}.zip`;
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setZipLoading(false);
        }
    };

    const cardSpecs: { kind: DailyCardKind; style: 1 | 2 }[] = [
        { kind: 'namaz', style: 1 },
        { kind: 'namaz', style: 2 },
        { kind: 'weather', style: 1 },
        { kind: 'weather', style: 2 },
        { kind: 'date', style: 1 },
        { kind: 'date', style: 2 },
        { kind: 'history', style: 1 },
        { kind: 'history', style: 2 },
    ];

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'ডেইলি রেডি কার্ড (৬৪ জেলা)' : 'Daily Ready Cards (64 Districts)'} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                                <CalendarDays className="w-6 h-6 text-brand-600" />
                                <span>{language === 'bn' ? 'ডেইলি রেডি কার্ড জেনারেটর (৬৪ জেলা)' : 'Daily Ready Cards (64 Districts)'}</span>
                            </h1>
                            <p className="text-xs text-slate-500 mt-1">
                                {language === 'bn' ? 'নামাজের সময়, জেলা ও ৮ বিভাগের আবহাওয়া, বাংলা/ইংরেজি/হিজরি তারিখ এবং ইতিহাসের আজকের দিন — ১ ক্লিকে ZIP ডাউনলোড।' : 'Auto-generated Namaz, Weather, Dates & History cards across 64 districts.'}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={handleBulkZip}
                            disabled={zipLoading}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-2 shadow-sm"
                        >
                            {zipLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Package className="w-4 h-4" />}
                            <span>{language === 'bn' ? 'সব ডাউনলোড (ZIP)' : 'Download All (ZIP)'}</span>
                        </button>
                    </div>

                    {/* Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <div>
                            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                                <MapPin className="w-3.5 h-3.5 text-brand-600" />
                                <span>জেলা (৬৪টি)</span>
                            </label>
                            <div className="space-y-1.5">
                                <input
                                    type="text"
                                    value={districtFilter}
                                    onChange={(e) => setDistrictFilter(e.target.value)}
                                    placeholder="জেলা খুঁজুন (ঢাকা, Sylhet...)"
                                    className="w-full rounded-xl border-slate-200 text-xs px-2.5 py-1.5"
                                />
                                <select
                                    value={districtSlug}
                                    onChange={(e) => {
                                        setDistrictSlug(e.target.value);
                                        reloadData(e.target.value, day);
                                    }}
                                    className="w-full rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    {districts
                                        .filter((d) => {
                                            const q = districtFilter.trim().toLowerCase();
                                            if (!q) return true;
                                            return (
                                                d.name.toLowerCase().includes(q) ||
                                                d.name_bn.toLowerCase().includes(q) ||
                                                d.division_bn.toLowerCase().includes(q) ||
                                                d.slug.toLowerCase().includes(q)
                                            );
                                        })
                                        .map((d) => (
                                            <option key={d.slug} value={d.slug}>{d.name_bn} ({d.name})</option>
                                        ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                                <Clock className="w-3.5 h-3.5 text-brand-600" />
                                <span>তারিখ নির্বাচন</span>
                            </label>
                            <div className="grid grid-cols-2 gap-1.5">
                                {(['today', 'tomorrow'] as const).map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => {
                                            setDay(d);
                                            reloadData(districtSlug, d);
                                        }}
                                        className={`py-2 rounded-xl border text-xs font-bold ${day === d ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                                    >
                                        {d === 'today' ? 'আজ' : 'আগামীকাল'}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">পেজ / প্রতিষ্ঠানের নাম</label>
                            <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full rounded-xl border-slate-200 text-xs" />
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">সাইজ ও ব্র্যান্ড রঙ</label>
                            <div className="flex items-center gap-2">
                                <select value={ratio} onChange={(e) => setRatio(e.target.value as '4:5' | '1:1')} className="flex-1 rounded-xl border-slate-200 text-xs font-bold">
                                    <option value="4:5">4:5</option>
                                    <option value="1:1">1:1</option>
                                </select>
                                <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-10 h-9 rounded-xl border p-0.5 cursor-pointer" />
                            </div>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">লোগো (ঐচ্ছিক)</label>
                            <label className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer">
                                <Upload className="w-3.5 h-3.5 text-brand-600" />
                                <span>লোগো দিন</span>
                                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLogo(e.target.files?.[0])} />
                            </label>
                        </div>
                    </div>

                    {/* Editable History Text */}
                    <div>
                        <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                            <History className="w-3.5 h-3.5 text-amber-600" />
                            <span>ইতিহাসের এই দিনে (এডিট করতে পারবেন)</span>
                        </label>
                        <textarea
                            rows={2}
                            value={historyText}
                            onChange={(e) => setHistoryText(e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                    </div>
                </div>

                {loading && (
                    <div className="flex items-center justify-center py-6 text-xs font-bold text-brand-600 gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>ডাটা লোড হচ্ছে...</span>
                    </div>
                )}

                {/* Live Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {cardSpecs.map((spec) => (
                        <DailyCardCanvas
                            key={`${spec.kind}_${spec.style}`}
                            kind={spec.kind}
                            styleVariant={spec.style}
                            bundle={bundle}
                            historyText={historyText}
                            orgName={orgName}
                            logoImg={logoImg}
                            primaryColor={primaryColor}
                            ratio={ratio}
                            onReady={(k, c) => {
                                canvasMap.current[k] = c;
                            }}
                        />
                    ))}
                </div>
                <AdSlot slot="daily_card_page" className="my-2" />
            </div>
        </MainLayout>
    );
}
