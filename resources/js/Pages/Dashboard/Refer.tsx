import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { Gift, Copy, Check, Users, Wallet, Award } from 'lucide-react';

export default function Refer({
    referralCode,
    referralUrl,
    referralConfig,
    stats,
    bonusLogs = [],
}: {
    referralCode: string;
    referralUrl: string;
    referralConfig?: {
        commissionPercent: number;
        minWithdrawal: number;
        trialDaysDefault: number;
        trialDaysReferred: number;
    };
    stats: { joinedCount: number; paidCount: number; earnings: number };
    bonusLogs: any[];
}) {
    const [copied, setCopied] = useState(false);

    const pct = referralConfig?.commissionPercent ?? 20;
    const minWithdraw = referralConfig?.minWithdrawal ?? 500;
    const trialDefault = referralConfig?.trialDaysDefault ?? 5;
    const trialReferred = referralConfig?.trialDaysReferred ?? 7;

    const copyLink = () => {
        navigator.clipboard?.writeText(referralUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const whatsappShare = `https://wa.me/?text=${encodeURIComponent(`এটিআর বিডি-তে যোগ দিন এবং ${trialReferred} দিন ফ্রি বিজনেস ট্রায়াল পান: ${referralUrl}`)}`;
    const fbShare = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralUrl)}`;

    return (
        <MainLayout>
            <Head title={`বন্ধুকে আনুন, পুরস্কার নিন (${pct}% রেফারেল) | ATRBD`} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <DashboardNav />

                <div className="rounded-[26px] emerald-gradient text-white p-6 sm:p-8 shadow-lg space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                        <Gift className="w-4 h-4" /> {pct}% রেফারেল কমিশন
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black">বন্ধুকে আনুন, আজীবন আয় করুন!</h1>
                    <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl leading-relaxed">
                        আপনার লিংক দিয়ে বন্ধু জয়েন করলে সে পাবে {trialDefault} দিনের বদলে <strong>{trialReferred} দিন ফ্রি ট্রায়াল</strong>, আর সে কোনো প্যাকেজ বা ডিজাইন কিনলে দামের{' '}
                        <strong>{pct}% সরাসরি আপনার ওয়ালেটে</strong> যোগ হবে! (৳{minWithdraw} হলেই বিকাশ/নগদে তুলুন)
                    </p>
                </div>

                <div className="bg-white rounded-[24px] border border-emerald-100 p-6 space-y-4 shadow-card">
                    <label className="text-xs font-black text-slate-800 block">আপনার রেফারেল লিংক (কোড: {referralCode})</label>
                    <div className="flex flex-wrap gap-2">
                        <input
                            type="text"
                            readOnly
                            value={referralUrl}
                            className="flex-1 min-w-[220px] rounded-full border-emerald-200 bg-brand-50/40 text-xs font-mono px-4"
                        />
                        <button
                            type="button"
                            onClick={copyLink}
                            className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                        >
                            {copied ? <Check className="w-4 h-4 text-amber-300" /> : <Copy className="w-4 h-4" />}
                            <span>{copied ? 'কপি হয়েছে' : 'লিংক কপি'}</span>
                        </button>
                        <a href={whatsappShare} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
                            WhatsApp
                        </a>
                        <a href={fbShare} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold">
                            Facebook
                        </a>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white rounded-[22px] border border-emerald-100 p-5 text-center shadow-card">
                        <Users className="w-6 h-6 text-brand-600 mx-auto mb-1" />
                        <p className="text-2xl font-black text-slate-900">{stats.joinedCount}</p>
                        <p className="text-xs text-slate-500 font-bold">যোগ দিয়েছেন</p>
                    </div>
                    <div className="bg-white rounded-[22px] border border-emerald-100 p-5 text-center shadow-card">
                        <Award className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                        <p className="text-2xl font-black text-slate-900">{stats.paidCount}</p>
                        <p className="text-xs text-slate-500 font-bold">প্যাকেজ নিয়েছেন</p>
                    </div>
                    <div className="bg-white rounded-[22px] border border-emerald-100 p-5 text-center shadow-card">
                        <Wallet className="w-6 h-6 text-brand-700 mx-auto mb-1" />
                        <p className="text-2xl font-black text-brand-700">৳{Math.round(stats.earnings)}</p>
                        <p className="text-xs text-slate-500 font-bold">আপনার মোট আয়</p>
                    </div>
                </div>

                {bonusLogs.length > 0 && (
                    <div className="bg-white rounded-[24px] border border-emerald-100 p-5 shadow-card space-y-2">
                        <h2 className="text-sm font-black text-slate-900 pb-2 border-b border-emerald-50">রেফারেল বোনাস ইতিহাস</h2>
                        <div className="divide-y divide-emerald-50">
                            {bonusLogs.map((b: any) => (
                                <div key={b.id} className="py-3 flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-700">{b.note}</span>
                                    <span className="font-black text-brand-700">+৳{Number(b.amount).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
