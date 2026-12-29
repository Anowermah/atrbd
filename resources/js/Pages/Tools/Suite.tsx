import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';

interface Props {
    activeTool: string;
    districts: { slug: string; name: string; name_bn: string; division_bn: string; lat: number; lng: number }[];
    bundle: any;
    examRoutines: { id: number; title: string; title_bn?: string; board_name: string; exam_year: string; subjects: { date: string; subject: string; time: string }[] }[];
}

function numberToEnglishWords(num: number): string {
    if (num === 0) return 'Zero Taka';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const twoDigits = (n: number): string => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`);
    const crore = Math.floor(num / 10000000);
    const lakh = Math.floor((num % 10000000) / 100000);
    const thousand = Math.floor((num % 100000) / 1000);
    const hundred = Math.floor((num % 1000) / 100);
    const rest = num % 100;
    const parts: string[] = [];
    if (crore) parts.push(`${twoDigits(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (hundred) parts.push(`${ones[hundred]} Hundred`);
    if (rest) parts.push(twoDigits(rest));
    return `${parts.join(' ')} Taka Only`;
}

function numberToBanglaWords(num: number): string {
    if (num === 0) return 'শূন্য টাকা';
    const units = ['', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
        'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
        'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ',
        'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
        'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
        'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
        'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
        'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
        'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই',
        'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই'];
    const crore = Math.floor(num / 10000000);
    const lakh = Math.floor((num % 10000000) / 100000);
    const thousand = Math.floor((num % 100000) / 1000);
    const hundred = Math.floor((num % 1000) / 100);
    const rest = num % 100;
    const parts: string[] = [];
    if (crore) parts.push(`${units[crore] || crore} কোটি`);
    if (lakh) parts.push(`${units[lakh] || lakh} লক্ষ`);
    if (thousand) parts.push(`${units[thousand] || thousand} হাজার`);
    if (hundred) parts.push(`${units[hundred]} শত`);
    if (rest) parts.push(`${units[rest] || rest}`);
    return `${parts.join(' ')} টাকা মাত্র`;
}

export default function ToolsSuite({ activeTool, districts, bundle, examRoutines }: Props) {
    // 1. Age Calculator State
    const [dob, setDob] = useState('1998-05-15');
    const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10));
    const ageResult = useMemo(() => {
        const d1 = new Date(dob);
        const d2 = new Date(targetDate);
        if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d1 > d2) return null;
        let years = d2.getFullYear() - d1.getFullYear();
        let months = d2.getMonth() - d1.getMonth();
        let days = d2.getDate() - d1.getDate();
        if (days < 0) {
            months--;
            days += new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
        }
        if (months < 0) {
            years--;
            months += 12;
        }
        return { years, months, days };
    }, [dob, targetDate]);

    // 2. Taka in Words State
    const [takaAmount, setTakaAmount] = useState(125500);

    // 3. Land Measurement State (Base: Square Feet)
    const [landValue, setLandValue] = useState(1);
    const [landUnit, setLandUnit] = useState<'decimal' | 'katha' | 'bigha' | 'acre' | 'sqft'>('katha');
    const landFactors = { decimal: 435.6, katha: 720, bigha: 14400, acre: 43560, sqft: 1 };
    const totalSqft = (Number(landValue) || 0) * landFactors[landUnit];

    // 4. GPA / CGPA State
    const [courses, setCourses] = useState([{ name: 'বাংলা / Subject 1', gp: 5.0, credit: 1 }, { name: 'ইংরেজি / Subject 2', gp: 4.0, credit: 1 }]);
    const totalCredits = courses.reduce((s, c) => s + (Number(c.credit) || 0), 0);
    const gpa = totalCredits > 0 ? (courses.reduce((s, c) => s + (Number(c.gp) || 0) * (Number(c.credit) || 0), 0) / totalCredits).toFixed(2) : '0.00';

    // 5. Zakat State
    const [cashAssets, setCashAssets] = useState(250000);
    const [goldValue, setGoldValue] = useState(150000);
    const [liabilities, setLiabilities] = useState(20000);
    const [nisab, setNisab] = useState(110000);
    const netZakatable = Math.max(0, cashAssets + goldValue - liabilities);
    const zakatPayable = netZakatable >= nisab ? Math.round(netZakatable * 0.025) : 0;

    // Tour division filter
    const [divisionFilter, setDivisionFilter] = useState('সব');
    const divisions = ['সব', ...Array.from(new Set(districts.map((d) => d.division_bn)))];

    const holidays = [
        { date: '২১ ফেব্রুয়ারি', title: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস' },
        { date: '২৬ মার্চ', title: 'স্বাধীনতা ও জাতীয় দিবস' },
        { date: '১৪ এপ্রিল', title: 'পহেলা বৈশাখ (বাংলা নববর্ষ)' },
        { date: '১ মে', title: 'মে দিবস' },
        { date: '১৬ ডিসেম্বর', title: 'বিজয় দিবস' },
        { date: '২৫ ডিসেম্বর', title: 'বড়দিন' },
    ];

    const festivals = [
        { name: 'পহেলা বৈশাখ', target: '2027-04-14' },
        { name: 'স্বাধীনতা দিবস (২৬ মার্চ)', target: '2027-03-26' },
        { name: 'বিজয় দিবস (১৬ ডিসেম্বর)', target: '2026-12-16' },
    ];

    return (
        <MainLayout>
            <Head title={`Tool: ${activeTool}`} />
            <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
                <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Link href="/" className="hover:text-brand-700">হোম</Link>
                    <span>/</span>
                    <Link href="/tools" className="hover:text-brand-700">ইউটিলিটি টুলস</Link>
                    <span>/</span>
                    <span className="text-slate-900 font-bold">{activeTool}</span>
                </nav>
                <Link href="/tools" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
                    <ArrowLeft className="w-4 h-4" /> সব টুলসের তালিকায় ফিরুন
                </Link>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
                    {activeTool === 'age-calculator' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">বয়স ক্যালকুলেটর (Age Calculator)</h1>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-slate-600 block mb-1">জন্ম তারিখ</label>
                                    <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-xl border-slate-200 text-sm" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-600 block mb-1">আজকের / লক্ষ্য তারিখ</label>
                                    <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="w-full rounded-xl border-slate-200 text-sm" />
                                </div>
                            </div>
                            {ageResult && (
                                <div className="p-5 rounded-2xl bg-brand-50 border border-brand-200 text-center">
                                    <p className="text-2xl font-black text-brand-900">
                                        {ageResult.years} বছর {ageResult.months} মাস {ageResult.days} দিন
                                    </p>
                                </div>
                            )}
                        </>
                    )}

                    {activeTool === 'taka-in-words' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">টাকা কথায় রূপান্তর (বাংলা ও ইংরেজি)</h1>
                            <input
                                type="number"
                                min={0}
                                max={999999999}
                                value={takaAmount}
                                onChange={(e) => setTakaAmount(Math.max(0, parseInt(e.target.value || '0', 10)))}
                                className="w-full rounded-xl border-slate-200 text-lg font-bold"
                            />
                            <div className="space-y-3">
                                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                                    <p className="text-[11px] font-bold text-emerald-700">বাংলায়:</p>
                                    <p className="text-base font-extrabold text-emerald-950">{numberToBanglaWords(takaAmount)}</p>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                                    <p className="text-[11px] font-bold text-slate-500">In English:</p>
                                    <p className="text-base font-extrabold text-slate-900">{numberToEnglishWords(takaAmount)}</p>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTool === 'land-calculator' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">জমি মাপার ক্যালকুলেটর (বাংলাদেশ)</h1>
                            <div className="grid grid-cols-2 gap-3">
                                <input type="number" step="0.01" value={landValue} onChange={(e) => setLandValue(parseFloat(e.target.value || '0'))} className="rounded-xl border-slate-200 text-sm font-bold" />
                                <select value={landUnit} onChange={(e) => setLandUnit(e.target.value as any)} className="rounded-xl border-slate-200 text-sm font-bold">
                                    <option value="decimal">শতাংশ (Decimal)</option>
                                    <option value="katha">কাঠা (Katha)</option>
                                    <option value="bigha">বিঘা (Bigha)</option>
                                    <option value="acre">একর (Acre)</option>
                                    <option value="sqft">বর্গফুট (Sq Ft)</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                                {[
                                    ['শতাংশ', (totalSqft / 435.6).toFixed(2)],
                                    ['কাঠা', (totalSqft / 720).toFixed(2)],
                                    ['বিঘা', (totalSqft / 14400).toFixed(3)],
                                    ['একর', (totalSqft / 43560).toFixed(4)],
                                    ['বর্গফুট', totalSqft.toFixed(1)],
                                ].map(([lbl, val]) => (
                                    <div key={lbl} className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                                        <p className="text-base font-black text-amber-950">{val}</p>
                                        <p className="text-[11px] font-bold text-amber-800">{lbl}</p>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {activeTool === 'gpa-calculator' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">GPA ও CGPA ক্যালকুলেটর</h1>
                            <div className="space-y-2">
                                {courses.map((c, idx) => (
                                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                        <input type="text" value={c.name} onChange={(e) => setCourses(courses.map((it, i) => i === idx ? { ...it, name: e.target.value } : it))} className="col-span-6 rounded-xl border-slate-200 text-xs" />
                                        <input type="number" step="0.25" min="0" max="5" value={c.gp} onChange={(e) => setCourses(courses.map((it, i) => i === idx ? { ...it, gp: parseFloat(e.target.value || '0') } : it))} className="col-span-3 rounded-xl border-slate-200 text-xs" placeholder="GP" />
                                        <input type="number" step="0.5" min="0.5" value={c.credit} onChange={(e) => setCourses(courses.map((it, i) => i === idx ? { ...it, credit: parseFloat(e.target.value || '1') } : it))} className="col-span-2 rounded-xl border-slate-200 text-xs" placeholder="Credit" />
                                        <button type="button" onClick={() => setCourses(courses.filter((_, i) => i !== idx))} className="col-span-1 text-red-500 flex justify-center"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center justify-between">
                                <button type="button" onClick={() => setCourses([...courses, { name: `Subject ${courses.length + 1}`, gp: 4.0, credit: 1 }])} className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold flex items-center gap-1">
                                    <Plus className="w-3.5 h-3.5" /> বিষয় যোগ করুন
                                </button>
                                <div className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-900 text-base font-black">GPA / CGPA: {gpa}</div>
                            </div>
                        </>
                    )}

                    {activeTool === 'zakat-calculator' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">যাকাত ক্যালকুলেটর</h1>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div>
                                    <label className="font-bold block mb-1">নগদ টাকা ও ব্যাংক ব্যালেন্স (৳)</label>
                                    <input type="number" value={cashAssets} onChange={(e) => setCashAssets(Number(e.target.value || 0))} className="w-full rounded-xl border-slate-200 text-sm" />
                                </div>
                                <div>
                                    <label className="font-bold block mb-1">স্বর্ণ, রৌপ্য ও ব্যবসায়িক পণ্য (৳)</label>
                                    <input type="number" value={goldValue} onChange={(e) => setGoldValue(Number(e.target.value || 0))} className="w-full rounded-xl border-slate-200 text-sm" />
                                </div>
                                <div>
                                    <label className="font-bold block mb-1">ঋণ / দায় (৳)</label>
                                    <input type="number" value={liabilities} onChange={(e) => setLiabilities(Number(e.target.value || 0))} className="w-full rounded-xl border-slate-200 text-sm" />
                                </div>
                                <div>
                                    <label className="font-bold block mb-1">নিসাব সীমা (৳)</label>
                                    <input type="number" value={nisab} onChange={(e) => setNisab(Number(e.target.value || 0))} className="w-full rounded-xl border-slate-200 text-sm" />
                                </div>
                            </div>
                            <div className="p-5 rounded-2xl bg-teal-50 border border-teal-200 text-center space-y-1">
                                <p className="text-xs font-bold text-teal-800">নিট যাকাতযোগ্য সম্পদ: ৳{netZakatable.toLocaleString()}</p>
                                <p className="text-2xl font-black text-teal-950">প্রদেয় যাকাত (২.৫%): ৳{zakatPayable.toLocaleString()}</p>
                            </div>
                        </>
                    )}

                    {(activeTool === 'namaz-time' || activeTool === 'ramadan') && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h1 className="text-2xl font-extrabold text-slate-900">
                                    {activeTool === 'ramadan' ? 'রমজান সেহরি ও ইফতার সময়সূচি' : '৬৪ জেলার নামাজের সময়সূচি'} ({bundle.district.name_bn})
                                </h1>
                                <select
                                    value={bundle.district.slug}
                                    onChange={(e) => router.get(`/${activeTool}`, { district: e.target.value })}
                                    className="rounded-xl border-slate-200 text-xs font-bold"
                                >
                                    {districts.map((d) => <option key={d.slug} value={d.slug}>{d.name_bn}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {[
                                    ['সেহরির শেষ সময়', bundle.prayerTimes.sehri_end],
                                    ['ফজর', bundle.prayerTimes.fajr],
                                    ['সূর্যোদয়', bundle.prayerTimes.sunrise],
                                    ['যোহর', bundle.prayerTimes.dhuhr],
                                    ['আসর', bundle.prayerTimes.asr],
                                    ['ইফতার / মাগরিব', bundle.prayerTimes.maghrib],
                                    ['এশা', bundle.prayerTimes.isha],
                                ].map(([name, time]) => (
                                    <div key={name} className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                                        <p className="text-[11px] font-bold text-emerald-700">{name}</p>
                                        <p className="text-sm font-black text-emerald-950 mt-0.5">{time}</p>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {activeTool === 'calendar' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">আজকের বাংলা, ইংরেজি ও হিজরি পঞ্জিকা</h1>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200">
                                    <p className="text-xs font-bold text-rose-700">বাংলা সন</p>
                                    <p className="text-xl font-black text-rose-950 mt-1">{bundle.dates.bangla}</p>
                                </div>
                                <div className="p-5 rounded-2xl bg-indigo-50 border border-indigo-200">
                                    <p className="text-xs font-bold text-indigo-700">ইংরেজি ও হিজরি</p>
                                    <p className="text-lg font-black text-indigo-950 mt-1">{bundle.dates.english_bn} · {bundle.dates.weekday_bn}</p>
                                    <p className="text-sm font-bold text-indigo-800 mt-1">{bundle.dates.hijri}</p>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTool === 'holidays' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">বাংলাদেশের সরকারি ছুটির তালিকা (২০২৬-২০২৭)</h1>
                            <div className="divide-y divide-slate-100">
                                {holidays.map((h) => (
                                    <div key={h.date} className="py-3 flex items-center justify-between text-sm">
                                        <span className="font-bold text-slate-900">{h.title}</span>
                                        <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold">{h.date}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {activeTool === 'kobe' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">জাতীয় ও উৎসব দিবস কাউন্টডাউন</h1>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {festivals.map((f) => {
                                    const diffDays = Math.max(0, Math.ceil((new Date(f.target).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
                                    return (
                                        <div key={f.name} className="p-5 rounded-2xl bg-orange-50 border border-orange-200 text-center">
                                            <p className="text-3xl font-black text-orange-950">{diffDays} দিন</p>
                                            <p className="text-xs font-bold text-orange-800 mt-1">{f.name}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {activeTool === 'tour' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">বাংলাদেশের ৬৪ জেলা ভ্রমণ গাইড</h1>
                            <div className="flex flex-wrap gap-1.5">
                                {divisions.map((dv) => (
                                    <button
                                        key={dv}
                                        type="button"
                                        onClick={() => setDivisionFilter(dv)}
                                        className={`px-3 py-1 rounded-xl text-xs font-bold border ${divisionFilter === dv ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'}`}
                                    >
                                        {dv}
                                    </button>
                                ))}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                {districts
                                    .filter((d) => divisionFilter === 'সব' || d.division_bn === divisionFilter)
                                    .map((d) => (
                                        <Link
                                            key={d.slug}
                                            href={`/daily-card?district=${d.slug}`}
                                            className="p-3 rounded-xl border border-slate-200 hover:border-brand-400 hover:bg-brand-50/40 text-xs"
                                        >
                                            <p className="font-extrabold text-slate-900">{d.name_bn}</p>
                                            <p className="text-[10px] text-slate-500">{d.division_bn} বিভাগ</p>
                                        </Link>
                                    ))}
                            </div>
                        </>
                    )}

                    {activeTool === 'exam-routine' && (
                        <>
                            <h1 className="text-2xl font-extrabold text-slate-900">বোর্ড পরীক্ষার রুটিন</h1>
                            {examRoutines.map((r) => (
                                <div key={r.id} className="space-y-3">
                                    <h2 className="text-base font-extrabold text-brand-700">{r.title_bn || r.title} ({r.board_name})</h2>
                                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                                        {r.subjects.map((s, idx) => (
                                            <div key={idx} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white">
                                                <span className="font-bold text-slate-900">{s.subject}</span>
                                                <span className="text-slate-600">{s.date} · {s.time}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                </div>
                <AdSlot slot="utility_tools_page" className="my-2" />
            </div>
        </MainLayout>
    );
}
