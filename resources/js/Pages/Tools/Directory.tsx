import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import {
    Calculator, Banknote, Ruler, GraduationCap, HeartHandshake,
    Clock, Moon, Calendar, Flag, Timer, MapPin, BookOpen, Scissors, Search, ShieldCheck
} from 'lucide-react';

const TOOL_CARDS = [
    { href: '/checker', title: 'ফ্রি নিউজ সাইট চেকার ও অডিট রিপোর্ট', desc: 'যেকোনো নিউজ সাইটের SEO, গতি, SSL ও নিরাপত্তা অডিট', icon: ShieldCheck, color: 'text-emerald-700 bg-emerald-50' },
    { href: '/remove-bg', title: 'AI ব্যাকগ্রাউন্ড রিমুভার', desc: '১ ক্লিকে ছবির ব্যাকগ্রাউন্ড সরান', icon: Scissors, color: 'text-purple-600 bg-purple-50' },
    { href: '/tools/age-calculator', title: 'বয়স ক্যালকুলেটর', desc: 'সঠিক বছর, মাস, দিন ও পরবর্তী জন্মদিন', icon: Calculator, color: 'text-blue-600 bg-blue-50' },
    { href: '/tools/taka-in-words', title: 'টাকা কথায় (বাংলা ও ইংরেজি)', desc: 'যেকোনো অঙ্ক বাংলা ও ইংরেজি কথায় রূপান্তর', icon: Banknote, color: 'text-emerald-600 bg-emerald-50' },
    { href: '/tools/land-calculator', title: 'জমি মাপার ক্যালকুলেটর', desc: 'শতাংশ, কাঠা, বিঘা, একর ও বর্গফুট', icon: Ruler, color: 'text-amber-600 bg-amber-50' },
    { href: '/tools/gpa-calculator', title: 'GPA ও CGPA ক্যালকুলেটর', desc: 'SSC, HSC ও বিশ্ববিদ্যালয়ের রেজাল্ট হিসাব', icon: GraduationCap, color: 'text-indigo-600 bg-indigo-50' },
    { href: '/tools/zakat-calculator', title: 'যাকাত ক্যালকুলেটর', desc: 'নিসাবসহ ২.৫% যাকাত নির্ণয়', icon: HeartHandshake, color: 'text-teal-600 bg-teal-50' },
    { href: '/namaz-time', title: '৬৪ জেলার নামাজের সময়সূচি', desc: 'প্রতিদিনের ফজর থেকে এশার ওয়াক্ত', icon: Clock, color: 'text-green-600 bg-green-50' },
    { href: '/ramadan', title: 'রমজান সেহরি ও ইফতার সূচি', desc: 'জেলাভিত্তিক সেহরি ও ইফতারের সময়', icon: Moon, color: 'text-violet-600 bg-violet-50' },
    { href: '/calendar', title: 'বাংলা, ইংরেজি ও হিজরি ক্যালেন্ডার', desc: 'আজকের পূর্ণাঙ্গ পঞ্জিকা ও মাসিক ক্যালেন্ডার', icon: Calendar, color: 'text-rose-600 bg-rose-50' },
    { href: '/holidays', title: 'সরকারি ছুটির তালিকা (২০২৬-২৭)', desc: 'বাংলাদেশের সব সাধারণ ও নির্বাহী ছুটি', icon: Flag, color: 'text-red-600 bg-red-50' },
    { href: '/kobe', title: 'উৎসব ও দিবস কাউন্টডাউন', desc: 'ঈদ, পহেলা বৈশাখ ও জাতীয় দিবসের আর কত দিন', icon: Timer, color: 'text-orange-600 bg-orange-50' },
    { href: '/tour', title: '৬৪ জেলার ভ্রমণ গাইড', desc: '৮ বিভাগের সব জেলা ও দর্শনীয় স্থান', icon: MapPin, color: 'text-cyan-600 bg-cyan-50' },
    { href: '/exam-routine', title: 'বোর্ড পরীক্ষার রুটিন', desc: 'SSC, HSC ও বোর্ড পরীক্ষার সময়সূচি', icon: BookOpen, color: 'text-slate-700 bg-slate-100' },
];

export default function ToolsDirectory() {
    const [searchQuery, setSearchQuery] = useState('');

    const visibleTools = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return TOOL_CARDS;
        return TOOL_CARDS.filter(
            (t) =>
                t.title.toLowerCase().includes(q) ||
                t.desc.toLowerCase().includes(q) ||
                t.href.toLowerCase().includes(q)
        );
    }, [searchQuery]);

    return (
        <MainLayout>
            <Head title="ফ্রি বাংলাদেশি ইউটিলিটি টুলস" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">বাংলাদেশি ফ্রি ইউটিলিটি টুলস</h1>
                        <p className="text-sm text-slate-500 mt-1">দৈনন্দিন হিসাব-নিকাশ, নিউজ সাইট চেকার, নামাজ-রমজান সময়সূচি, ক্যালেন্ডার ও শিক্ষামূলক ১৪টি ফ্রি টুল।</p>
                    </div>
                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="টুল খুঁজুন (নামাজ, যাকাত, GPA...)"
                            className="pl-9 pr-4 py-2 rounded-2xl border-slate-200 text-xs font-semibold w-64 focus:border-brand-500 focus:ring-brand-500"
                        />
                    </div>
                </div>

                {visibleTools.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-bold text-slate-500">
                        “{searchQuery}” নামে কোনো টুল খুঁজে পাওয়া যায়নি।
                    </div>
                ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {visibleTools.map((tool) => {
                        const Icon = tool.icon;
                        return (
                            <Link
                                key={tool.href}
                                href={tool.href}
                                className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md hover:border-brand-300 transition-all flex items-start gap-4"
                            >
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tool.color}`}>
                                    <Icon className="w-6 h-6" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-extrabold text-slate-900">{tool.title}</h2>
                                    <p className="text-xs text-slate-500 mt-1">{tool.desc}</p>
                                </div>
                            </Link>
                        );
                    })}
                </div>
                )}
                <AdSlot slot="utility_tools_page" className="my-2" />
            </div>
        </MainLayout>
    );
}
