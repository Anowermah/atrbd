import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { toast } from '@/Context/ToastContext';
import { slugifyCampaignTitle } from '@/lib/frameInspect';
import {
    Edit2, Trash2, X, Star, ExternalLink, Flag, GraduationCap, Cpu,
    HeartHandshake, Trophy, Briefcase, Sparkles, Moon, BookOpen, Megaphone,
    Camera, Music, Globe, Calendar, Gift, Palette,
} from 'lucide-react';

interface CategoryItem {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    icon?: string;
    description?: string;
    description_bn?: string;
    is_featured?: boolean;
    order?: number;
    campaigns_count?: number;
}

const ICON_MAP: Record<string, React.ElementType> = {
    Flag,
    GraduationCap,
    Cpu,
    HeartHandshake,
    Trophy,
    Briefcase,
    Sparkles,
    Moon,
    BookOpen,
    Megaphone,
    Camera,
    Music,
    Globe,
    Calendar,
    Gift,
    Palette,
};

const ICON_OPTIONS = Object.keys(ICON_MAP);

export default function AdminCategories({ categories = [] }: { categories: CategoryItem[] }) {
    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [slug, setSlug] = useState('');
    const [slugTouched, setSlugTouched] = useState(false);
    const [icon, setIcon] = useState('Briefcase');
    const [order, setOrder] = useState(0);
    const [description, setDescription] = useState('');
    const [descriptionBn, setDescriptionBn] = useState('');
    const [isFeatured, setIsFeatured] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);

    const resetCreateForm = () => {
        setName('');
        setNameBn('');
        setSlug('');
        setSlugTouched(false);
        setIcon('Briefcase');
        setOrder(0);
        setDescription('');
        setDescriptionBn('');
        setIsFeatured(false);
        setErrors({});
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setErrors({});
        router.post(
            '/admin/categories',
            {
                name,
                name_bn: nameBn,
                slug: slug || slugifyCampaignTitle(name || nameBn),
                icon,
                order,
                description,
                description_bn: descriptionBn,
                is_featured: isFeatured,
            },
            {
                preserveScroll: true,
                onSuccess: () => resetCreateForm(),
                onError: (errs) => {
                    setErrors(errs as Record<string, string>);
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'ক্যাটাগরি তৈরি করা যায়নি।');
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingCategory) {
            return;
        }
        setSaving(true);
        setErrors({});
        router.put(
            `/admin/categories/${editingCategory.id}`,
            {
                name: editingCategory.name,
                name_bn: editingCategory.name_bn || '',
                slug: editingCategory.slug || slugifyCampaignTitle(editingCategory.name || editingCategory.name_bn || ''),
                icon: editingCategory.icon || 'Briefcase',
                order: editingCategory.order || 0,
                description: editingCategory.description || '',
                description_bn: editingCategory.description_bn || '',
                is_featured: Boolean(editingCategory.is_featured),
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingCategory(null),
                onError: (errs) => {
                    setErrors(errs as Record<string, string>);
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'ক্যাটাগরি আপডেট করা যায়নি।');
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const handleDelete = (category: CategoryItem) => {
        if ((category.campaigns_count ?? 0) > 0) {
            toast.warning(`"${category.name}"-এ ${category.campaigns_count}টি ফ্রেম যুক্ত আছে। আগে সেগুলো অন্য ক্যাটাগরিতে নিন।`);
            return;
        }
        if (confirm(`আপনি কি নিশ্চিতভাবে "${category.name}" ক্যাটাগরিটি মুছে ফেলবেন?`)) {
            router.delete(`/admin/categories/${category.id}`, {
                preserveScroll: true,
                onError: () => toast.error('ক্যাটাগরি মুছে ফেলা যায়নি।'),
            });
        }
    };

    const currentIconKey = editingCategory ? (editingCategory.icon || 'Briefcase') : icon;
    const PreviewIcon = ICON_MAP[currentIconKey] || Briefcase;

    return (
        <AdminLayout
            title="ক্যাটাগরি ম্যানেজার"
            subtitle="ফ্রেম ও ক্যাম্পেইন ক্যাটাগরি, বাংলা নাম/বিবরণ, আইকন, ফিচার্ড ও ক্রম (Order) নিয়ন্ত্রণ করুন"
        >
            <Head title="ক্যাটাগরি ম্যানেজমেন্ট - অ্যাডমিন ATRBD" />

            <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    {/* Add / Edit Category Form */}
                    <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-emerald-100 dark:border-slate-800 shadow-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between border-b border-emerald-50 dark:border-slate-800 pb-3">
                            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                <span className="w-7 h-7 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
                                    <PreviewIcon className="w-4 h-4" />
                                </span>
                                <span>{editingCategory ? `এডিট: ${editingCategory.name}` : 'নতুন ক্যাটাগরি যোগ করুন'}</span>
                            </h2>
                            {editingCategory && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingCategory(null);
                                        setErrors({});
                                    }}
                                    className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
                                >
                                    <X className="w-3.5 h-3.5" />
                                    <span>বাতিল</span>
                                </button>
                            )}
                        </div>

                        <form onSubmit={editingCategory ? handleUpdate : handleCreate} className="space-y-3.5 text-xs">
                            <div className="space-y-1">
                                <label className="font-bold text-slate-700 dark:text-slate-200">নাম (ইংরেজি) *</label>
                                <input
                                    type="text"
                                    required
                                    value={editingCategory ? editingCategory.name : name}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (editingCategory) {
                                            setEditingCategory({ ...editingCategory, name: val });
                                        } else {
                                            setName(val);
                                            if (!slugTouched) {
                                                setSlug(slugifyCampaignTitle(val || nameBn));
                                            }
                                        }
                                    }}
                                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-0"
                                    placeholder="e.g. Festivals & Holidays"
                                />
                                {errors.name && <p className="text-[11px] font-bold text-rose-600">{errors.name}</p>}
                            </div>

                            <div className="space-y-1">
                                <label className="font-bold text-slate-700 dark:text-slate-200">নাম (বাংলা)</label>
                                <input
                                    type="text"
                                    value={editingCategory ? (editingCategory.name_bn || '') : nameBn}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (editingCategory) {
                                            setEditingCategory({ ...editingCategory, name_bn: val });
                                        } else {
                                            setNameBn(val);
                                            if (!slugTouched && !name.trim()) {
                                                setSlug(slugifyCampaignTitle(val));
                                            }
                                        }
                                    }}
                                    className="w-full p-2.5 rounded-xl border border-slate-200 font-bengali focus:border-brand-500 focus:ring-0"
                                    placeholder="যেমন: উৎসব ও দিবস"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="font-bold text-slate-700 dark:text-slate-200">URL Slug (বাংলা সাপোর্টসহ) *</label>
                                <input
                                    type="text"
                                    required
                                    value={editingCategory ? editingCategory.slug : slug}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (editingCategory) {
                                            setEditingCategory({ ...editingCategory, slug: val });
                                        } else {
                                            setSlugTouched(true);
                                            setSlug(val);
                                        }
                                    }}
                                    className="w-full p-2.5 rounded-xl border border-slate-200 font-mono text-[11px] focus:border-brand-500 focus:ring-0"
                                    placeholder="e.g. festivals-holidays"
                                />
                                {errors.slug && <p className="text-[11px] font-bold text-rose-600">{errors.slug}</p>}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700 dark:text-slate-200">আইকন (১৬টি)</label>
                                    <select
                                        value={currentIconKey}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (editingCategory) {
                                                setEditingCategory({ ...editingCategory, icon: val });
                                            } else {
                                                setIcon(val);
                                            }
                                        }}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                                    >
                                        {ICON_OPTIONS.map((ico) => (
                                            <option key={ico} value={ico}>{ico}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="font-bold text-slate-700 dark:text-slate-200">ক্রম (Order)</label>
                                    <input
                                        type="number"
                                        value={editingCategory ? (editingCategory.order ?? 0) : order}
                                        onChange={(e) => {
                                            const val = parseInt(e.target.value, 10) || 0;
                                            if (editingCategory) {
                                                setEditingCategory({ ...editingCategory, order: val });
                                            } else {
                                                setOrder(val);
                                            }
                                        }}
                                        className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-0"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="font-bold text-slate-700 dark:text-slate-200">বিবরণ (বাংলা - SEO মেটাতেও ব্যবহৃত হয়)</label>
                                <textarea
                                    rows={2}
                                    value={editingCategory ? (editingCategory.description_bn || '') : descriptionBn}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (editingCategory) {
                                            setEditingCategory({ ...editingCategory, description_bn: val });
                                        } else {
                                            setDescriptionBn(val);
                                        }
                                    }}
                                    className="w-full p-2.5 rounded-xl border border-slate-200 font-bengali focus:border-brand-500 focus:ring-0"
                                    placeholder="এই ক্যাটাগরির ফ্রেমগুলো সম্পর্কে সংক্ষিপ্ত বাংলা বিবরণ..."
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="font-bold text-slate-700 dark:text-slate-200">বিবরণ (ইংরেজি - ঐচ্ছিক)</label>
                                <textarea
                                    rows={2}
                                    value={editingCategory ? (editingCategory.description || '') : description}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (editingCategory) {
                                            setEditingCategory({ ...editingCategory, description: val });
                                        } else {
                                            setDescription(val);
                                        }
                                    }}
                                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-brand-500 focus:ring-0"
                                    placeholder="Brief summary of campaigns in this category"
                                />
                            </div>

                            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={editingCategory ? Boolean(editingCategory.is_featured) : isFeatured}
                                    onChange={(e) => {
                                        const val = e.target.checked;
                                        if (editingCategory) {
                                            setEditingCategory({ ...editingCategory, is_featured: val });
                                        } else {
                                            setIsFeatured(val);
                                        }
                                    }}
                                    className="rounded text-amber-500 focus:ring-amber-400"
                                />
                                <span className="font-bold text-amber-900 flex items-center gap-1">
                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                    <span>ফিচার্ড ক্যাটাগরি (হোম/টপ লিস্টে হাইলাইট)</span>
                                </span>
                            </label>

                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full py-2.5 emerald-gradient hover:opacity-95 text-white font-extrabold rounded-full transition-all shadow-sm shadow-brand-600/20 active:scale-95 disabled:opacity-50"
                            >
                                {saving ? 'সংরক্ষণ হচ্ছে...' : editingCategory ? 'ক্যাটাগরি আপডেট করুন' : 'নতুন ক্যাটাগরি তৈরি করুন'}
                            </button>
                        </form>
                    </div>

                    {/* Category List */}
                    <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[24px] border border-emerald-100 dark:border-slate-800 shadow-card overflow-hidden">
                        <div className="p-4 border-b border-emerald-50 dark:border-slate-800 flex items-center justify-between bg-brand-50/40">
                            <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                                মোট ক্যাটাগরি: {categories.length}টি
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                                ফিচার্ড: {categories.filter((c) => c.is_featured).length}টি
                            </span>
                        </div>

                        {/* MOBILE CARDS */}
                        <div className="block sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
                            {categories.map((c) => {
                                const RowIcon = ICON_MAP[c.icon || 'Briefcase'] || Briefcase;
                                return (
                                    <div key={c.id} className="p-3.5 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex items-start gap-2.5">
                                                <span className="w-8 h-8 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0 mt-0.5">
                                                    <RowIcon className="w-4 h-4" />
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">{c.name}</span>
                                                        {c.name_bn && (
                                                            <span className="text-slate-500 font-normal font-bengali text-xs">({c.name_bn})</span>
                                                        )}
                                                        {c.is_featured && (
                                                            <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                                                        )}
                                                        <span className="text-[10px] font-mono text-slate-400 font-semibold bg-slate-100 px-1.5 py-0.5 rounded">
                                                            #{c.order ?? 0}
                                                        </span>
                                                    </div>
                                                    <a
                                                        href={`/categories/${c.slug}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-[10px] font-mono text-brand-600 hover:underline inline-flex items-center gap-1 mt-0.5"
                                                    >
                                                        <span>/categories/{c.slug}</span>
                                                        <ExternalLink className="w-2.5 h-2.5" />
                                                    </a>
                                                    {(c.description_bn || c.description) && (
                                                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{c.description_bn || c.description}</p>
                                                    )}
                                                </div>
                                            </div>
                                            <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 font-bold text-[10px] shrink-0 border border-purple-100">
                                                {c.campaigns_count ?? 0}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-end gap-1 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingCategory(c);
                                                    setErrors({});
                                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg hover:text-purple-600"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                                <span>এডিট</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(c)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 bg-rose-50 border border-rose-200/80 rounded-lg hover:bg-rose-100"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                <span>মুছুন</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* DESKTOP TABLE */}
                        <div className="hidden sm:block overflow-x-auto">
                            <table className="w-full text-left text-xs text-slate-600">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                                    <tr>
                                        <th className="p-3">Order</th>
                                        <th className="p-3">ক্যাটাগরি</th>
                                        <th className="p-3">ক্যানোনিকাল লিংক</th>
                                        <th className="p-3">ফ্রেম</th>
                                        <th className="p-3 text-right">অ্যাকশন</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {categories.map((c) => {
                                        const RowIcon = ICON_MAP[c.icon || 'Briefcase'] || Briefcase;
                                        return (
                                            <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                                                <td className="p-3 font-mono text-slate-400 font-bold">#{c.order ?? 0}</td>
                                                <td className="p-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <span className="w-8 h-8 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
                                                            <RowIcon className="w-4 h-4" />
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                                                <span>{c.name}</span>
                                                                {c.name_bn && (
                                                                    <span className="text-slate-500 font-normal font-bengali">({c.name_bn})</span>
                                                                )}
                                                                {c.is_featured && (
                                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                                                                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                                                                        ফিচার্ড
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {(c.description_bn || c.description) && (
                                                                <p className="text-[11px] text-slate-400 truncate max-w-xs">{c.description_bn || c.description}</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-3 font-mono text-[11px]">
                                                    <a
                                                        href={`/categories/${c.slug}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-brand-600 hover:underline inline-flex items-center gap-1"
                                                    >
                                                        <span>/categories/{c.slug}</span>
                                                        <ExternalLink className="w-3 h-3" />
                                                    </a>
                                                </td>
                                                <td className="p-3">
                                                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 font-bold text-[10px]">
                                                        {c.campaigns_count ?? 0}
                                                    </span>
                                                </td>
                                                <td className="p-3 text-right space-x-1 whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingCategory(c);
                                                            setErrors({});
                                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-purple-600 rounded-lg"
                                                        title="Edit Category"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(c)}
                                                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                                                        title="Delete Category"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
