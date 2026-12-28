import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Layers, Save, ExternalLink } from 'lucide-react';

interface Props {
    config: {
        bulk_studio_enabled: boolean;
        bulk_studio_max_rows: number;
        bulk_studio_require_pro: boolean;
        bulk_studio_allow_custom_bg: boolean;
    };
}

export default function AdminBulkStudio({ config }: Props) {
    const form = useForm({
        bulk_studio_enabled: config.bulk_studio_enabled,
        bulk_studio_max_rows: config.bulk_studio_max_rows || 100,
        bulk_studio_require_pro: config.bulk_studio_require_pro,
        bulk_studio_allow_custom_bg: config.bulk_studio_allow_custom_bg,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/bulk-studio/settings', { preserveScroll: true });
    };

    return (
        <AdminLayout
            title="বাল্ক সার্টিফিকেট ও ফ্রেম স্টুডিও কন্ট্রোল"
            subtitle="CSV বাল্ক কার্ড জেনারেটরের লিমিট ও এক্সেস নিয়ন্ত্রণ"
            actions={
                <Link
                    href="/bulk-studio"
                    target="_blank"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold"
                >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>স্টুডিও খুলুন</span>
                </Link>
            }
        >
            <Head title="বাল্ক স্টুডিও কন্ট্রোল | Super Admin" />

            <form
                onSubmit={handleSubmit}
                className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 max-w-3xl space-y-5 text-xs"
            >
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-brand-600" /> সুপার অ্যাডমিন কন্ট্রোল
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 cursor-pointer">
                        <div>
                            <div className="font-black text-slate-900">বাল্ক স্টুডিও চালু</div>
                            <div className="text-[11px] text-slate-500">/bulk-studio পেজ এক্সেস</div>
                        </div>
                        <input
                            type="checkbox"
                            checked={form.data.bulk_studio_enabled}
                            onChange={(e) => form.setData('bulk_studio_enabled', e.target.checked)}
                            className="rounded text-brand-600"
                        />
                    </label>

                    <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/60 border border-amber-200 cursor-pointer">
                        <div>
                            <div className="font-black text-slate-900">শুধু PRO ইউজারদের জন্য</div>
                            <div className="text-[11px] text-slate-500">ফ্রি ইউজাররা ZIP এক্সপোর্ট করতে পারবে না</div>
                        </div>
                        <input
                            type="checkbox"
                            checked={form.data.bulk_studio_require_pro}
                            onChange={(e) => form.setData('bulk_studio_require_pro', e.target.checked)}
                            className="rounded text-amber-600"
                        />
                    </label>

                    <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                        <div>
                            <div className="font-black text-slate-900">কাস্টম টেমপ্লেট আপলোড</div>
                            <div className="text-[11px] text-slate-500">ইউজার নিজের সার্টিফিকেট PNG দিতে পারবে</div>
                        </div>
                        <input
                            type="checkbox"
                            checked={form.data.bulk_studio_allow_custom_bg}
                            onChange={(e) => form.setData('bulk_studio_allow_custom_bg', e.target.checked)}
                            className="rounded text-brand-600"
                        />
                    </label>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                        <label className="block font-black text-slate-900 mb-1">একসাথে সর্বোচ্চ কার্ড সংখ্যা (৫–৫০০)</label>
                        <input
                            type="number"
                            min={5}
                            max={500}
                            value={form.data.bulk_studio_max_rows}
                            onChange={(e) => form.setData('bulk_studio_max_rows', Number(e.target.value))}
                            className="w-full rounded-xl border-slate-200 text-xs font-bold"
                        />
                    </div>
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm"
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>সেটিংস সেভ করুন</span>
                    </button>
                </div>
            </form>
        </AdminLayout>
    );
}
