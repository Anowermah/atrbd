import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import DashboardNav from '@/Components/DashboardNav';
import { Gift, Copy, Check, Users, Wallet, Award } from 'lucide-react';

export default function Refer({
    referralCode,
    referralUrl,
    stats,
    bonusLogs = [],
}: {
    referralCode: string;
    referralUrl: string;
    stats: { joinedCount: number; paidCount: number; earnings: number };
    bonusLogs: any[];
}) {
    const [copied, setCopied] = useState(false);

    const copyLink = () => {
        navigator.clipboard?.writeText(referralUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const whatsappShare = `https://wa.me/?text=${encodeURIComponent(`এটিআর বিডি-তে যোগ দিন এবং ৭ দিন ফ্রি বিজনেস ট্রায়াল পান: ${referralUrl}`)}`;
    const fbShare = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralUrl)}`;

    return (
        <MainLayout>
            <Head title="বন্ধুকে আনুন, পুরস্কার নিন (২০% রেফারেল)" />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="rounded-3xl bg-gradient-to-r from-amber-500 to-orange-600 text-white p-6 sm:p-8 shadow-lg space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold">
                        <Gift className="w-4 h-4" /> ২০% রেফারেল কমিশন
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black">বন্ধুকে আনুন, আজীবন আয় করুন!</h1>
                    <p className="text-xs sm:text-sm text-white/90 max-w-2xl">
                        আপনার লিংক দিয়ে বন্ধু জয়েন করলে সে পাবে ৫ দিনের বদলে ৭ দিন ফ্রি ট্রায়াল, আর সে কোনো প্যাকেজ কিনলে দামের ২০% সরাসরি আপনার ওয়ালেটে যোগ হবে! (৳৫০০ হলেই বিকাশ/নগদে তুলুন)
                    </p>
                </div>

                <DashboardNav />

                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-2xs">
                    <label className="text-xs font-extrabold text-slate-800 block">আপনার রেফারেল লিংক (কোড: {referralCode})</label>
                    <div className="flex flex-wrap gap-2">
                        <input type="text" readOnly value={referralUrl} className="flex-1 min-w-[220px] rounded-xl border-slate-200 bg-slate-50 text-xs font-mono" />
                        <button type="button" onClick={copyLink} className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5">
                            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                            <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
                        </button>
                        <a href={whatsappShare} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">WhatsApp</a>
                        <a href={fbShare} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold">Facebook</a>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center">
                        <Users className="w-6 h-6 text-brand-600 mx-auto mb-1" />
                        <p className="text-2xl font-black text-slate-900">{stats.joinedCount}</p>
                        <p className="text-xs text-slate-500 font-semibold">যোগ দিয়েছেন</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center">
                        <Award className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                        <p className="text-2xl font-black text-slate-900">{stats.paidCount}</p>
                        <p className="text-xs text-slate-500 font-semibold">প্যাকেজ নিয়েছেন</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center">
                        <Wallet className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
                        <p className="text-2xl font-black text-emerald-700">৳{Math.round(stats.earnings)}</p>
                        <p className="text-xs text-slate-500 font-semibold">আপনার মোট আয়</p>
                    </div>
                </div>

                {bonusLogs.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                        <h2 className="text-sm font-extrabold text-slate-900">রেফারেল বোনাস ইতিহাস</h2>
                        <div className="divide-y divide-slate-100">
                            {bonusLogs.map((b: any) => (
                                <div key={b.id} className="py-2.5 flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-700">{b.note}</span>
                                    <span className="font-extrabold text-emerald-700">+৳{Number(b.amount).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
