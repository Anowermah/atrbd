import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Bell, Send, Trash2, Users, Eye, Megaphone } from 'lucide-react';

interface BroadcastItem {
    id: number;
    audience: string;
    title: string;
    message: string;
    type: string;
    link?: string | null;
    sender_name: string;
    recipients_count: number;
    delivered_count: number;
    read_count: number;
    read_rate: number;
    created_at_bd: string;
}

interface Props {
    stats: {
        totalSent: number;
        totalUnread: number;
        broadcastsCount: number;
        activeUsers: number;
        creatorsCount: number;
        verifiedCount: number;
        incompleteCount: number;
    };
    broadcasts: BroadcastItem[];
}

const AUDIENCE_LABELS: Record<string, string> = {
    all: 'সব অ্যাক্টিভ ইউজার',
    users: 'শুধু সাধারণ ইউজার',
    creators: 'শুধু ক্রিয়েটর ও টিম',
    verified: 'KYC ভেরিফাইড',
    incomplete_profile: 'অসম্পূর্ণ প্রোফাইল (<১০০%)',
};

export default function AdminNotifications({ stats, broadcasts = [] }: Props) {
    const form = useForm({
        audience: 'all',
        title: '',
        message: '',
        type: 'notice',
        link: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!confirm('আপনি কি নিশ্চিতভাবে নির্বাচিত গ্রুপের সবাইকে ইন-অ্যাপ নটিফিকেশন পাঠাতে চান?')) return;
        form.post('/admin/notifications/broadcast', {
            preserveScroll: true,
            onSuccess: () => form.reset('title', 'message', 'link'),
        });
    };

    const handleDelete = (id: number) => {
        if (!confirm('এই ব্রডকাস্ট নোটিশ এবং এর কপিগুলো মুছে ফেলবেন?')) return;
        router.delete(`/admin/notifications/broadcasts/${id}`, { preserveScroll: true });
    };

    return (
        <AdminLayout
            title="ইন-অ্যাপ নটিফিকেশন ব্রডকাস্ট সেন্টার"
            subtitle="নির্দিষ্ট গ্রুপে ১ ক্লিকে ইন-অ্যাপ বেল নোটিশ পাঠান এবং কে কতজন পড়েছেন তা দেখুন"
        >
            <Head title="ইন-অ্যাপ নটিফিকেশন | ATRBD Admin" />

            <div className="space-y-5">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {[
                        { label: 'মোট পাঠানো', value: stats.totalSent, icon: Bell, cls: 'bg-emerald-50 text-brand-700' },
                        { label: 'মোট অপঠিত', value: stats.totalUnread, icon: Eye, cls: 'bg-amber-50 text-amber-700' },
                        { label: 'অ্যাক্টিভ ইউজার', value: stats.activeUsers, icon: Users, cls: 'bg-sky-50 text-sky-700' },
                        { label: 'অসম্পূর্ণ প্রোফাইল', value: stats.incompleteCount, icon: Megaphone, cls: 'bg-rose-50 text-rose-700' },
                    ].map((card) => {
                        const Icon = card.icon;
                        return (
                            <div key={card.label} className="bg-white rounded-[22px] border border-emerald-100 shadow-card p-4 flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-[11px] font-bold text-slate-500">{card.label}</p>
                                    <p className="text-xl font-black text-slate-900 mt-0.5">{card.value.toLocaleString('en-US')}</p>
                                </div>
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.cls}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Broadcast Form */}
                <form onSubmit={handleSubmit} className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-4">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                        <Send className="w-4 h-4 text-brand-600" /> নতুন ব্রডকাস্ট নোটিশ পাঠান
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-1">প্রাপক গ্রুপ *</label>
                            <select
                                value={form.data.audience}
                                onChange={(e) => form.setData('audience', e.target.value)}
                                className="w-full rounded-xl border-slate-200 text-xs font-bold"
                            >
                                <option value="all">সব অ্যাক্টিভ ইউজার ({stats.activeUsers})</option>
                                <option value="users">শুধু সাধারণ ইউজার</option>
                                <option value="creators">ক্রিয়েটর ও টিম ({stats.creatorsCount})</option>
                                <option value="verified">KYC ভেরিফাইড ({stats.verifiedCount})</option>
                                <option value="incomplete_profile">অসম্পূর্ণ প্রোফাইল ({stats.incompleteCount})</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-1">ধরন *</label>
                            <select
                                value={form.data.type}
                                onChange={(e) => form.setData('type', e.target.value)}
                                className="w-full rounded-xl border-slate-200 text-xs font-bold"
                            >
                                <option value="notice">অ্যাডমিন নোটিশ</option>
                                <option value="promo">অফার / প্রোমোশন</option>
                                <option value="info">তথ্য (Info)</option>
                                <option value="success">সুখবর (Success)</option>
                                <option value="warning">সতর্কতা (Warning)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-extrabold text-slate-700 mb-1">লিংক (ঐচ্ছিক)</label>
                            <input
                                type="text"
                                placeholder="/profile বা /pricing"
                                value={form.data.link}
                                onChange={(e) => form.setData('link', e.target.value)}
                                className="w-full rounded-xl border-slate-200 text-xs"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-extrabold text-slate-700 mb-1">শিরোনাম *</label>
                        <input
                            type="text"
                            required
                            placeholder="যেমন: নতুন ঈদ ফটো ফ্রেম যুক্ত হয়েছে!"
                            value={form.data.title}
                            onChange={(e) => form.setData('title', e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs font-bold"
                        />
                        {form.errors.title && <p className="text-xs text-rose-600 mt-1">{form.errors.title}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-extrabold text-slate-700 mb-1">বার্তা *</label>
                        <textarea
                            rows={3}
                            required
                            placeholder="বিস্তারিত বার্তা লিখুন..."
                            value={form.data.message}
                            onChange={(e) => form.setData('message', e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                        {form.errors.message && <p className="text-xs text-rose-600 mt-1">{form.errors.message}</p>}
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                        >
                            <Send className="w-3.5 h-3.5" />
                            <span>{form.processing ? 'পাঠানো হচ্ছে...' : 'ব্রডকাস্ট পাঠান'}</span>
                        </button>
                    </div>
                </form>

                {/* Broadcast History & Read Rate Analytics */}
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-emerald-50 bg-brand-50/30">
                        <h3 className="text-sm font-black text-slate-900">সাম্প্রতিক ব্রডকাস্ট ও রিড রিপোর্ট ({broadcasts.length})</h3>
                    </div>
                    {broadcasts.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-400">এখনো কোনো ব্রডকাস্ট নোটিশ পাঠানো হয়নি।</div>
                    ) : (
                        <div className="divide-y divide-emerald-50">
                            {broadcasts.map((b) => (
                                <div key={b.id} className="p-4 sm:p-5 space-y-2.5">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="space-y-1 min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-black text-slate-900">{b.title}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-[10px] font-extrabold">
                                                    {AUDIENCE_LABELS[b.audience] || b.audience}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600">{b.message}</p>
                                            <p className="text-[11px] text-slate-400">
                                                প্রেরক: {b.sender_name} · {b.created_at_bd}
                                                {b.link ? ` · লিংক: ${b.link}` : ''}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(b.id)}
                                            className="p-2 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 shrink-0"
                                            title="মুছে ফেলুন"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                                            <span>পড়েছেন: {b.read_count} / {b.delivered_count} জন</span>
                                            <span className="text-brand-700">{b.read_rate}% Read Rate</span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                                            <div
                                                className="h-full emerald-gradient rounded-full transition-all"
                                                style={{ width: `${Math.min(100, b.read_rate)}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
