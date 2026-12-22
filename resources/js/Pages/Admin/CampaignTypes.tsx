import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Wand2, Plus, Trash2, Edit2, Check, X } from 'lucide-react';

interface CampaignType {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    icon: string;
    aspect_ratio: string;
    default_fields: string[];
    is_active: boolean;
    campaigns_count?: number;
}

const AVAILABLE_FIELDS = [
    { id: 'photo', label: 'ছবি (Photo)' },
    { id: 'name', label: 'নাম (Name)' },
    { id: 'designation', label: 'পদবি (Designation)' },
    { id: 'organization', label: 'প্রতিষ্ঠান/ঠিকানা (Org/Address)' },
    { id: 'slogan', label: 'স্লোগান/বার্তা (Slogan)' },
];

export default function AdminCampaignTypes({ campaignTypes = [] }: { campaignTypes: CampaignType[] }) {
    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const [defaultFields, setDefaultFields] = useState<string[]>(['photo', 'name']);
    const [customFieldInput, setCustomFieldInput] = useState('');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const toggleField = (fieldId: string) => {
        setDefaultFields((prev) =>
            prev.includes(fieldId) ? prev.filter((f) => f !== fieldId) : [...prev, fieldId]
        );
    };

    const handleAddCustomField = () => {
        const trimmed = customFieldInput.trim();
        if (!trimmed) return;
        if (!defaultFields.includes(trimmed)) {
            setDefaultFields((prev) => [...prev, trimmed]);
        }
        setCustomFieldInput('');
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;
        setIsSubmitting(true);

        const payload = {
            name: name.trim(),
            name_bn: nameBn.trim() || name.trim(),
            aspect_ratio: aspectRatio,
            default_fields: defaultFields,
            is_active: true,
        };

        if (editingId) {
            router.put(`/admin/campaign-types/${editingId}`, payload, {
                onFinish: () => {
                    setIsSubmitting(false);
                    setEditingId(null);
                    setName('');
                    setNameBn('');
                    setAspectRatio('1:1');
                    setDefaultFields(['photo', 'name']);
                },
            });
        } else {
            router.post('/admin/campaign-types', payload, {
                onFinish: () => {
                    setIsSubmitting(false);
                    setName('');
                    setNameBn('');
                    setAspectRatio('1:1');
                    setDefaultFields(['photo', 'name']);
                },
            });
        }
    };

    const handleEdit = (ct: CampaignType) => {
        setEditingId(ct.id);
        setName(ct.name);
        setNameBn(ct.name_bn || '');
        setAspectRatio(ct.aspect_ratio || '1:1');
        setDefaultFields(ct.default_fields || ['photo', 'name']);
    };

    const handleDelete = (id: number) => {
        if (!confirm('এই ক্যাম্পেইন টাইপটি মুছে ফেলতে চান?')) return;
        router.delete(`/admin/campaign-types/${id}`);
    };

    return (
        <AdminLayout
            title="Campaign Types"
            subtitle="Create and customize dynamic campaign types & default Canva-style fields"
        >
            <Head title="Campaign Types - Admin ATRBD" />

            <div className="space-y-6">

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Create / Edit Form */}
                    <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <Wand2 className="w-4 h-4 text-purple-600" />
                                <span>{editingId ? 'Edit Campaign Type' : 'Create Campaign Type'}</span>
                            </h2>
                            {editingId && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingId(null);
                                        setName('');
                                        setNameBn('');
                                    }}
                                    className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
                                >
                                    <X className="w-3.5 h-3.5" /> Cancel
                                </button>
                            )}
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Type Name (English)</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. Election Poster, ID Card, Eid Card"
                                    className="w-full rounded-xl border-slate-200 text-xs focus:ring-purple-500 focus:border-purple-500"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Type Name (বাংলা)</label>
                                <input
                                    type="text"
                                    value={nameBn}
                                    onChange={(e) => setNameBn(e.target.value)}
                                    placeholder="যেমন: নির্বাচনী পোস্টার, আইডি কার্ড"
                                    className="w-full rounded-xl border-slate-200 text-xs focus:ring-purple-500 focus:border-purple-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Default Canvas Ratio</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {['1:1', '4:5', '3:4', '16:9'].map((r) => (
                                        <button
                                            key={r}
                                            type="button"
                                            onClick={() => setAspectRatio(r)}
                                            className={`py-1.5 rounded-xl text-xs font-bold border transition-all ${
                                                aspectRatio === r
                                                    ? 'bg-purple-600 text-white border-purple-600'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            {r}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">Default Enabled Fields</label>
                                <div className="space-y-1.5">
                                    {AVAILABLE_FIELDS.map((f) => {
                                        const active = defaultFields.includes(f.id);
                                        return (
                                            <button
                                                key={f.id}
                                                type="button"
                                                onClick={() => toggleField(f.id)}
                                                className={`w-full px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                                                    active
                                                        ? 'bg-purple-50 border-purple-300 text-purple-900'
                                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                <span>{f.label}</span>
                                                {active && <Check className="w-3.5 h-3.5 text-purple-600" />}
                                            </button>
                                        );
                                    })}
                                    {defaultFields
                                        .filter((f) => !AVAILABLE_FIELDS.some((af) => af.id === f))
                                        .map((customF) => (
                                            <div
                                                key={customF}
                                                className="w-full px-3 py-2 rounded-xl border bg-indigo-50 border-indigo-300 text-indigo-900 text-xs font-semibold flex items-center justify-between"
                                            >
                                                <span>{customF} (Custom)</span>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleField(customF)}
                                                    className="text-rose-500 hover:text-rose-700"
                                                    title="Remove"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                </div>

                                {/* Add Custom Field Input */}
                                <div className="flex gap-2 pt-2">
                                    <input
                                        type="text"
                                        value={customFieldInput}
                                        onChange={(e) => setCustomFieldInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddCustomField();
                                            }
                                        }}
                                        placeholder="ইচ্ছামতো ফিল্ড লিখুন (যেমন: মোবাইল, ব্লাড গ্রুপ)"
                                        className="flex-1 rounded-xl border-slate-200 text-xs focus:ring-purple-500 focus:border-purple-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddCustomField}
                                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                                    >
                                        + যোগ করুন
                                    </button>
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all"
                        >
                            <Plus className="w-4 h-4" />
                            <span>{editingId ? 'Update Campaign Type' : 'Add Campaign Type'}</span>
                        </button>
                    </form>

                    {/* Existing Campaign Types List */}
                    <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-3">
                        <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
                            Configured Campaign Types ({campaignTypes.length})
                        </h2>

                        {campaignTypes.length > 0 ? (
                            <div className="space-y-2.5">
                                {campaignTypes.map((ct) => (
                                    <div key={ct.id} className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-center justify-between gap-3">
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-extrabold text-slate-900">{ct.name}</span>
                                                {ct.name_bn && ct.name_bn !== ct.name && (
                                                    <span className="text-xs text-slate-500">({ct.name_bn})</span>
                                                )}
                                                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                                                    {ct.aspect_ratio}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {(ct.default_fields || []).map((f) => (
                                                    <span key={f} className="text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-md">
                                                        {f}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => handleEdit(ct)}
                                                className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-purple-600 hover:border-purple-200 transition-all"
                                                title="Edit"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(ct.id)}
                                                className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-all"
                                                title="Delete"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400 py-8 text-center">No campaign types created yet. Add one on the left!</p>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
