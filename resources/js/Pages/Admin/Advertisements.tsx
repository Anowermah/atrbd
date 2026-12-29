import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { toast } from '@/Context/ToastContext';
import {
    Megaphone, Plus, Trash2, Edit2, Eye, EyeOff,
    ExternalLink, Upload, X, Calendar, Monitor,
    Smartphone, Laptop, MousePointerClick, BarChart3,
    CheckCircle2, AlertCircle, Info, Sparkles, Filter,
    Layers, RefreshCw, Code2, Image as ImageIcon, Clock,
    Crown, FileText, Settings,
} from 'lucide-react';

interface AdItem {
    id: number;
    title: string;
    slot: string;
    size_variant: string;
    custom_width?: number | null;
    custom_height?: number | null;
    type: 'image' | 'code';
    image_url?: string;
    image_fit?: 'contain' | 'cover';
    target_url?: string;
    open_in_new_tab: boolean;
    code_snippet?: string;
    device_target: 'all' | 'desktop' | 'mobile';
    audience_target?: 'all' | 'guests_only' | 'users_only' | 'creators_only';
    hide_for_pro?: boolean;
    can_skip?: boolean;
    skip_timer_seconds?: number;
    popup_delay_seconds: number;
    popup_frequency: 'once_per_session' | 'once_per_24h' | 'always';
    is_active: boolean;
    start_date?: string;
    end_date?: string;
    impressions_count: number;
    clicks_count: number;
    order: number;
    created_at: string;
}

interface SlotMeta {
    id: string;
    name: string;
    desc: string;
    recommended_variants: string[];
}

interface VariantMeta {
    label: string;
    width: number | null;
    height: number | null;
    aspect: string;
    desc: string;
}

interface AdsSettingsProp {
    ad_free_for_pro: boolean;
    ads_placeholder_enabled: boolean;
    ads_placeholder_url: string;
    ads_txt_content: string;
    is_super_admin: boolean;
}

export default function AdminAdvertisements({
    advertisements = [],
    slots = [],
    variants = {},
    adsSettings,
    stats = { total: 0, active: 0, impressions: 0, clicks: 0, ctr: '0%' },
    filters = { slot: '', status: '', audience: '' }
}: {
    advertisements: AdItem[];
    slots: SlotMeta[];
    variants: Record<string, VariantMeta>;
    adsSettings?: AdsSettingsProp;
    stats: {
        total: number;
        active: number;
        impressions: number;
        clicks: number;
        ctr: string;
    };
    filters: {
        slot?: string;
        status?: string;
        audience?: string;
    };
}) {
    const [selectedSlotFilter, setSelectedSlotFilter] = useState<string>(filters.slot || '');
    const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>(filters.status || '');
    const [selectedAudienceFilter, setSelectedAudienceFilter] = useState<string>(filters.audience || '');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [savingSettings, setSavingSettings] = useState(false);
    const [settingsForm, setSettingsForm] = useState({
        ad_free_for_pro: adsSettings?.ad_free_for_pro ?? true,
        ads_placeholder_enabled: adsSettings?.ads_placeholder_enabled ?? false,
        ads_placeholder_url: adsSettings?.ads_placeholder_url ?? '/contact',
        ads_txt_content: adsSettings?.ads_txt_content ?? '',
    });
    const [editingAd, setEditingAd] = useState<AdItem | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        title: '',
        slot: 'popup_modal',
        size_variant: 'popup_square',
        custom_width: '' as string | number,
        custom_height: '' as string | number,
        type: 'image' as 'image' | 'code',
        image_url: '',
        image_fit: 'contain' as 'contain' | 'cover',
        target_url: '',
        open_in_new_tab: true,
        code_snippet: '',
        device_target: 'all' as 'all' | 'desktop' | 'mobile',
        audience_target: 'all' as 'all' | 'guests_only' | 'users_only' | 'creators_only',
        hide_for_pro: false,
        can_skip: true,
        skip_timer_seconds: 5,
        popup_delay_seconds: 3,
        popup_frequency: 'once_per_session' as 'once_per_session' | 'once_per_24h' | 'always',
        order: 0,
        is_active: true,
        start_date: '',
        end_date: '',
    });

    const openCreateModal = () => {
        setEditingAd(null);
        setFormData({
            title: '',
            slot: 'popup_modal',
            size_variant: 'popup_square',
            custom_width: '',
            custom_height: '',
            type: 'image',
            image_url: '',
            image_fit: 'contain',
            target_url: '',
            open_in_new_tab: true,
            code_snippet: '',
            device_target: 'all',
            audience_target: 'all',
            hide_for_pro: false,
            can_skip: true,
            skip_timer_seconds: 5,
            popup_delay_seconds: 3,
            popup_frequency: 'once_per_session',
            order: 0,
            is_active: true,
            start_date: '',
            end_date: '',
        });
        setImagePreview(null);
        setImageFile(null);
        setIsModalOpen(true);
    };

    const openEditModal = (ad: AdItem) => {
        setEditingAd(ad);
        setFormData({
            title: ad.title,
            slot: ad.slot,
            size_variant: ad.size_variant,
            custom_width: ad.custom_width || '',
            custom_height: ad.custom_height || '',
            type: ad.type,
            image_url: ad.image_url || '',
            image_fit: ad.image_fit || 'contain',
            target_url: ad.target_url || '',
            open_in_new_tab: ad.open_in_new_tab !== false,
            code_snippet: ad.code_snippet || '',
            device_target: ad.device_target || 'all',
            audience_target: ad.audience_target || 'all',
            hide_for_pro: Boolean(ad.hide_for_pro),
            can_skip: ad.can_skip !== false,
            skip_timer_seconds: ad.skip_timer_seconds ?? 5,
            popup_delay_seconds: ad.popup_delay_seconds || 3,
            popup_frequency: ad.popup_frequency || 'once_per_session',
            order: ad.order || 0,
            is_active: ad.is_active,
            start_date: ad.start_date ? ad.start_date.substring(0, 16) : '',
            end_date: ad.end_date ? ad.end_date.substring(0, 16) : '',
        });
        setImagePreview(ad.image_url || null);
        setImageFile(null);
        setIsModalOpen(true);
    };

    const handleSlotChange = (newSlot: string) => {
        const found = slots.find(s => s.id === newSlot);
        let defaultVariant = formData.size_variant;
        if (found && found.recommended_variants && found.recommended_variants.length > 0) {
            defaultVariant = found.recommended_variants[0];
        }
        setFormData(prev => ({ ...prev, slot: newSlot, size_variant: defaultVariant }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        const payload = new FormData();
        payload.append('title', formData.title);
        payload.append('slot', formData.slot);
        payload.append('size_variant', formData.size_variant);
        if (formData.custom_width) payload.append('custom_width', formData.custom_width.toString());
        if (formData.custom_height) payload.append('custom_height', formData.custom_height.toString());
        payload.append('type', formData.type);
        payload.append('image_fit', formData.image_fit);
        payload.append('target_url', formData.target_url);
        payload.append('open_in_new_tab', formData.open_in_new_tab ? '1' : '0');
        payload.append('code_snippet', formData.code_snippet);
        payload.append('device_target', formData.device_target);
        payload.append('audience_target', formData.audience_target);
        payload.append('hide_for_pro', formData.hide_for_pro ? '1' : '0');
        payload.append('can_skip', formData.can_skip ? '1' : '0');
        payload.append('skip_timer_seconds', formData.skip_timer_seconds.toString());
        payload.append('popup_delay_seconds', formData.popup_delay_seconds.toString());
        payload.append('popup_frequency', formData.popup_frequency);
        payload.append('order', formData.order.toString());
        payload.append('is_active', formData.is_active ? '1' : '0');

        if (formData.start_date) payload.append('start_date', formData.start_date);
        if (formData.end_date) payload.append('end_date', formData.end_date);

        if (imageFile) {
            payload.append('image_file', imageFile);
        } else if (formData.image_url) {
            payload.append('image_url', formData.image_url);
        }

        if (editingAd) {
            router.post(`/admin/advertisements/${editingAd.id}`, payload, {
                forceFormData: true,
                onSuccess: () => {
                    setIsModalOpen(false);
                    setIsSubmitting(false);
                },
                onError: () => setIsSubmitting(false),
            });
        } else {
            router.post('/admin/advertisements', payload, {
                forceFormData: true,
                onSuccess: () => {
                    setIsModalOpen(false);
                    setIsSubmitting(false);
                },
                onError: () => setIsSubmitting(false),
            });
        }
    };

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingSettings(true);
        const body: Record<string, string | boolean> = {
            ad_free_for_pro: settingsForm.ad_free_for_pro,
            ads_placeholder_enabled: settingsForm.ads_placeholder_enabled,
            ads_placeholder_url: settingsForm.ads_placeholder_url,
        };
        if (adsSettings?.is_super_admin) {
            body.ads_txt_content = settingsForm.ads_txt_content;
        }
        router.post('/admin/advertisements/settings', body, {
            preserveScroll: true,
            onSuccess: () => toast.success('বিজ্ঞাপন সেটিংস সংরক্ষিত হয়েছে!'),
            onError: (errs) => {
                const first = Object.values(errs || {})[0];
                toast.error(first ? String(first) : 'সেটিংস সংরক্ষণ করা যায়নি।');
            },
            onFinish: () => setSavingSettings(false),
        });
    };

    const handleToggle = (id: number) => {
        router.post(`/admin/advertisements/${id}/toggle`, {}, {
            preserveScroll: true,
        });
    };

    const handleDelete = (id: number, title: string) => {
        if (confirm(`আপনি কি নিশ্চিত যে "${title}" বিজ্ঞাপনটি মুছে ফেলতে চান?`)) {
            router.delete(`/admin/advertisements/${id}`, {
                preserveScroll: true,
            });
        }
    };

    const applyFilters = (newSlot?: string, newStatus?: string, newAudience?: string) => {
        const slot = newSlot !== undefined ? newSlot : selectedSlotFilter;
        const status = newStatus !== undefined ? newStatus : selectedStatusFilter;
        const audience = newAudience !== undefined ? newAudience : selectedAudienceFilter;

        router.get('/admin/advertisements', {
            slot: slot || undefined,
            status: status || undefined,
            audience: audience || undefined,
        }, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    return (
        <AdminLayout
            title="বিজ্ঞাপন ও ব্যানার ম্যানেজার"
            subtitle="পপআপ, মেগা ব্যানার, লিডারবোর্ড, ইন-ফিড ও সাইডবার বিজ্ঞাপন এবং স্লট নিয়ন্ত্রণ করুন"
            actions={
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsSizeGuideOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-brand-50 text-slate-700 border border-emerald-200 text-xs font-bold rounded-full transition-all"
                    >
                        <Info className="w-3.5 h-3.5 text-brand-600" />
                        <span className="hidden md:inline">সাইজ গাইড</span>
                    </button>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 emerald-gradient hover:opacity-95 text-white text-xs font-extrabold rounded-full shadow-sm shadow-brand-600/20 active:scale-95 transition-all"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>নতুন বিজ্ঞাপন</span>
                    </button>
                </div>
            }
        >
            <Head title="বিজ্ঞাপন ম্যানেজমেন্ট - অ্যাডমিন" />

            <div className="space-y-5">
                {/* Statistics Overview */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-white p-5 rounded-[22px] border border-emerald-100 shadow-card space-y-1">
                        <p className="text-xs font-bold text-slate-500">মোট বিজ্ঞাপন</p>
                        <p className="text-2xl font-black text-slate-900">{stats.total}</p>
                    </div>
                    <div className="bg-white p-5 rounded-[22px] border border-emerald-100 shadow-card space-y-1">
                        <p className="text-xs font-bold text-brand-700">সক্রিয় বিজ্ঞাপন</p>
                        <p className="text-2xl font-black text-brand-700">{stats.active}</p>
                    </div>
                    <div className="bg-white p-5 rounded-[22px] border border-emerald-100 shadow-card space-y-1">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-slate-500">ইমপ্রেশন (Views)</p>
                            <Eye className="w-4 h-4 text-slate-400" />
                        </div>
                        <p className="text-2xl font-black text-slate-900">{stats.impressions.toLocaleString()}</p>
                    </div>
                    <div className="bg-white p-5 rounded-[22px] border border-emerald-100 shadow-card space-y-1">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-slate-500">মোট ক্লিক (Clicks)</p>
                            <MousePointerClick className="w-4 h-4 text-brand-600" />
                        </div>
                        <p className="text-2xl font-black text-brand-700">{stats.clicks.toLocaleString()}</p>
                    </div>
                    <div className="bg-white p-5 rounded-[22px] border border-emerald-100 shadow-card space-y-1 col-span-2 lg:col-span-1">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-teal-700">গড় CTR রেট</p>
                            <BarChart3 className="w-4 h-4 text-teal-600" />
                        </div>
                        <p className="text-2xl font-black text-teal-700">{stats.ctr}</p>
                    </div>
                </div>

                {/* Global Settings: PRO Ad-Free, Sponsor Placeholder & ads.txt */}
                <div className="bg-white rounded-[22px] border border-emerald-100 shadow-card overflow-hidden">
                    <button
                        type="button"
                        onClick={() => setIsSettingsOpen((v) => !v)}
                        className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-emerald-50/40 transition-colors"
                    >
                        <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
                                <Settings className="w-4 h-4" />
                            </span>
                            <div>
                                <p className="text-xs sm:text-sm font-black text-slate-900">
                                    গ্লোবাল অ্যাড সেটিংস: PRO অ্যাড-ফ্রি, স্পন্সর ফলব্যাক ও ads.txt
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    {settingsForm.ad_free_for_pro ? 'PRO ইউজাররা অ্যাড-ফ্রি ✓' : 'PRO ইউজাররাও বিজ্ঞাপন দেখবে'} ·{' '}
                                    {settingsForm.ads_placeholder_enabled ? '“এখানে বিজ্ঞাপন দিন” চালু ✓' : 'ফলব্যাক কার্ড বন্ধ'} ·{' '}
                                    <a href="/ads.txt" target="_blank" rel="noreferrer" className="text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>/ads.txt</a>
                                </p>
                            </div>
                        </div>
                        <span className="text-xs font-extrabold text-brand-700">
                            {isSettingsOpen ? 'বন্ধ করুন' : 'সেটিংস খুলুন'}
                        </span>
                    </button>

                    {isSettingsOpen && (
                        <form onSubmit={handleSaveSettings} className="px-5 pb-5 pt-2 border-t border-emerald-50 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/70 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={settingsForm.ad_free_for_pro}
                                        onChange={(e) => setSettingsForm({ ...settingsForm, ad_free_for_pro: e.target.checked })}
                                        className="w-4 h-4 mt-0.5 text-brand-600 rounded focus:ring-brand-500"
                                    />
                                    <div className="text-xs">
                                        <p className="font-extrabold text-amber-950 flex items-center gap-1">
                                            <Crown className="w-3.5 h-3.5 text-amber-600" />
                                            PRO সাবস্ক্রাইবারদের জন্য সম্পূর্ণ অ্যাড-ফ্রি
                                        </p>
                                        <p className="text-[11px] text-amber-800/80 mt-0.5">চালু থাকলে অ্যাক্টিভ PRO প্ল্যানের সদস্যরা কোনো পপআপ, স্টিকি বা ব্যানার দেখবে না।</p>
                                    </div>
                                </label>

                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                                    <label className="flex items-start gap-2.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={settingsForm.ads_placeholder_enabled}
                                            onChange={(e) => setSettingsForm({ ...settingsForm, ads_placeholder_enabled: e.target.checked })}
                                            className="w-4 h-4 mt-0.5 text-brand-600 rounded focus:ring-brand-500"
                                        />
                                        <div className="text-xs">
                                            <p className="font-extrabold text-slate-900">খালি স্লটে “এখানে বিজ্ঞাপন দিন” ফলব্যাক দেখান</p>
                                            <p className="text-[11px] text-slate-500">যে স্লটে কোনো অ্যাক্টিভ অ্যাড নেই সেখানে ছোট স্পন্সর যোগাযোগ কার্ড দেখাবে।</p>
                                        </div>
                                    </label>
                                    <input
                                        type="text"
                                        value={settingsForm.ads_placeholder_url}
                                        onChange={(e) => setSettingsForm({ ...settingsForm, ads_placeholder_url: e.target.value })}
                                        placeholder="/contact অথবা https://wa.me/8801XXXXXXXXX"
                                        className="w-full text-xs rounded-xl border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                            </div>

                            {adsSettings?.is_super_admin && (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                                        <FileText className="w-3.5 h-3.5 text-brand-600" />
                                        <span>Google AdSense /ads.txt কন্টেন্ট (শুধু সুপার অ্যাডমিন)</span>
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={settingsForm.ads_txt_content}
                                        onChange={(e) => setSettingsForm({ ...settingsForm, ads_txt_content: e.target.value })}
                                        placeholder="google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0"
                                        className="w-full font-mono text-[11px] rounded-xl border-slate-200 bg-slate-50 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                            )}

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={savingSettings}
                                    className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs hover:opacity-95 disabled:opacity-60"
                                >
                                    {savingSettings ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-[22px] border border-emerald-100 shadow-card">
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5 mr-1">
                            <Filter className="w-3.5 h-3.5" /> ফিল্টার:
                        </span>
                        <select
                            value={selectedSlotFilter}
                            onChange={(e) => {
                                setSelectedSlotFilter(e.target.value);
                                applyFilters(e.target.value, undefined);
                            }}
                            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:ring-brand-500 focus:border-brand-500"
                        >
                            <option value="">সকল স্লট / স্থান</option>
                            {slots.map(s => (
                                <option key={s.id} value={s.id}>{s.name.split('(')[0]}</option>
                            ))}
                        </select>

                        <select
                            value={selectedStatusFilter}
                            onChange={(e) => {
                                setSelectedStatusFilter(e.target.value);
                                applyFilters(undefined, e.target.value, undefined);
                            }}
                            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:ring-brand-500 focus:border-brand-500"
                        >
                            <option value="">সকল স্ট্যাটাস</option>
                            <option value="active">সক্রিয় (Active)</option>
                            <option value="inactive">নিষ্ক্রিয় (Inactive)</option>
                        </select>

                        <select
                            value={selectedAudienceFilter}
                            onChange={(e) => {
                                setSelectedAudienceFilter(e.target.value);
                                applyFilters(undefined, undefined, e.target.value);
                            }}
                            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:ring-brand-500 focus:border-brand-500"
                        >
                            <option value="">সকল অডিয়েন্স</option>
                            <option value="all">🌐 All Visitors</option>
                            <option value="guests_only">👤 Guests Only</option>
                            <option value="users_only">👥 Logged-in Users</option>
                            <option value="creators_only">🎨 Creators Only</option>
                        </select>

                        {(selectedSlotFilter || selectedStatusFilter || selectedAudienceFilter) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedSlotFilter('');
                                    setSelectedStatusFilter('');
                                    setSelectedAudienceFilter('');
                                    applyFilters('', '', '');
                                }}
                                className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline px-2 py-1"
                            >
                                ফিল্টার মুছুন
                            </button>
                        )}
                    </div>

                    <div className="text-xs text-slate-500 self-end sm:self-auto">
                        মোট {advertisements.length} টি বিজ্ঞাপন পাওয়া গেছে
                    </div>
                </div>

                {/* Advertisements List */}
                {advertisements.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4">
                        <div className="w-16 h-16 bg-brand-50 text-brand-600 rounded-2xl flex items-center justify-center mx-auto">
                            <Megaphone className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-lg font-bold text-slate-900">কোনো বিজ্ঞাপন পাওয়া যায়নি</h3>
                            <p className="text-sm text-slate-500 max-w-md mx-auto">
                                আপনার সাইটে এখনো কোনো বিজ্ঞাপন যোগ করা হয়নি অথবা বর্তমান ফিল্টারের সাথে মিলছে না।
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold rounded-2xl shadow-md transition-all"
                        >
                            <Plus className="w-4 h-4" />
                            <span>প্রথম বিজ্ঞাপন তৈরি করুন</span>
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {advertisements.map((ad) => {
                            const variant = variants[ad.size_variant] || { label: ad.size_variant, width: null, height: null, desc: '' };
                            const slot = slots.find(s => s.id === ad.slot) || { name: ad.slot };
                            const ctr = ad.impressions_count > 0 ? ((ad.clicks_count / ad.impressions_count) * 100).toFixed(2) : '0.00';

                            return (
                                <div
                                    key={ad.id}
                                    className={`bg-white rounded-3xl border transition-all overflow-hidden flex flex-col justify-between ${
                                        ad.is_active ? 'border-slate-200/90 shadow-2xs hover:shadow-md' : 'border-slate-200/60 opacity-75'
                                    }`}
                                >
                                    <div>
                                        {/* Visual Preview / Media Header */}
                                        <div className="relative bg-slate-900/5 aspect-video overflow-hidden border-b border-slate-100 flex items-center justify-center">
                                            {ad.type === 'image' && ad.image_url ? (
                                                <img
                                                    src={ad.image_url}
                                                    alt={ad.title}
                                                    className={`w-full h-full ${ad.image_fit === 'contain' ? 'object-contain p-1' : 'object-cover'}`}
                                                    onError={(e) => {
                                                        (e.target as HTMLElement).style.display = 'none';
                                                    }}
                                                />
                                            ) : ad.type === 'code' ? (
                                                <div className="flex flex-col items-center justify-center gap-2 text-slate-400 p-4 text-center">
                                                    <Code2 className="w-8 h-8 text-indigo-500" />
                                                    <span className="text-xs font-mono font-semibold text-slate-600 line-clamp-2">
                                                        Custom Script / AdSense Code
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center text-slate-400">
                                                    <ImageIcon className="w-8 h-8" />
                                                    <span className="text-xs mt-1">ছবি নেই</span>
                                                </div>
                                            )}

                                            {/* Status Badge */}
                                            <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                                                <span
                                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-md shadow-xs ${
                                                        ad.is_active
                                                            ? 'bg-emerald-500/90 text-white'
                                                            : 'bg-slate-700/80 text-slate-200'
                                                    }`}
                                                >
                                                    {ad.is_active ? '● সক্রিয়' : '○ বন্ধ'}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/90 text-slate-700 shadow-xs backdrop-blur-md">
                                                    {ad.device_target === 'desktop' ? '🖥️ Desktop' : ad.device_target === 'mobile' ? '📱 Mobile' : '🌐 All Dev'}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 shadow-xs">
                                                    {ad.audience_target === 'guests_only' ? '👤 গেস্ট' : ad.audience_target === 'users_only' ? '👥 ইউজার' : ad.audience_target === 'creators_only' ? '🎨 ক্রিয়েটর' : '🌐 All Users'}
                                                </span>
                                                {ad.slot === 'popup_modal' && (
                                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/60 shadow-xs">
                                                        ⏱️ {ad.can_skip !== false ? `${ad.skip_timer_seconds ?? 5}s স্কিপ` : 'নো স্কিপ'}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Slot Type Tag */}
                                            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold">
                                                <span className="px-2 py-1 rounded-lg bg-slate-900/80 text-white backdrop-blur-md line-clamp-1">
                                                    {slot.name.split('(')[0]}
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <span className="px-1.5 py-0.5 rounded bg-slate-800/70 text-slate-200 text-[10px]">
                                                        {ad.image_fit === 'cover' ? 'কভার' : 'কনটেইন'}
                                                    </span>
                                                    {variant.width && (
                                                        <span className="px-2 py-1 rounded-lg bg-white/90 text-slate-800 backdrop-blur-md font-mono text-[10px]">
                                                            {variant.width}x{variant.height}px
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Card Body */}
                                        <div className="p-5 space-y-4">
                                            <div className="space-y-1">
                                                <h4 className="font-bold text-slate-900 text-base line-clamp-1" title={ad.title}>
                                                    {ad.title}
                                                </h4>
                                                <p className="text-xs text-slate-500 font-medium">
                                                    ভেরিয়েন্ট: <span className="font-bold text-slate-700">{variant.label.split('(')[0]}</span>
                                                </p>
                                                {ad.target_url && (
                                                    <a
                                                        href={ad.target_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-xs text-brand-600 hover:text-brand-700 flex items-center gap-1 line-clamp-1 font-mono pt-1"
                                                    >
                                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                                        <span>{ad.target_url}</span>
                                                    </a>
                                                )}
                                            </div>

                                            {/* Performance Counters */}
                                            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-2xl border border-slate-100 text-center">
                                                <div>
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase">ভিউ</p>
                                                    <p className="text-xs font-black text-slate-800">{ad.impressions_count.toLocaleString()}</p>
                                                </div>
                                                <div className="border-x border-slate-200">
                                                    <p className="text-[10px] font-bold text-brand-500 uppercase">ক্লিক</p>
                                                    <p className="text-xs font-black text-brand-600">{ad.clicks_count.toLocaleString()}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-bold text-purple-500 uppercase">CTR</p>
                                                    <p className="text-xs font-black text-purple-600">{ctr}%</p>
                                                </div>
                                            </div>

                                            {/* Popup specifics if slot is popup */}
                                            {ad.slot === 'popup_modal' && (
                                                <div className="text-[11px] text-slate-500 bg-amber-50/80 text-amber-800 p-2 rounded-xl flex items-center gap-1.5 border border-amber-200/50">
                                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                                    <span>
                                                        দেরি: {ad.popup_delay_seconds}s | ফ্রিকোয়েন্সি:{' '}
                                                        {ad.popup_frequency === 'once_per_session' ? 'সেশনে ১ বার' : ad.popup_frequency === 'once_per_24h' ? '২৪ ঘণ্টায় ১ বার' : 'প্রতি পেজে'}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Action Bar */}
                                    <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleToggle(ad.id)}
                                                className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all ${
                                                    ad.is_active
                                                        ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                                        : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                                }`}
                                            >
                                                {ad.is_active ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'}
                                            </button>

                                            <a
                                                href={ad.slot === 'explore_in_feed' ? '/explore?preview_ad=1' : '/?preview_ad=1'}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="px-2.5 py-1.5 text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
                                                title="সাইটে সরাসরি লাইভ দেখুন"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                <span>লাইভ টেস্ট</span>
                                            </a>
                                        </div>

                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(ad)}
                                                className="p-2 text-slate-600 hover:text-brand-600 hover:bg-slate-200/70 rounded-xl transition-all"
                                                title="এডিট করুন"
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(ad.id, ad.title)}
                                                className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-all"
                                                title="মুছে ফেলুন"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Create & Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8 max-h-[90vh] flex flex-col">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50">
                            <div className="flex items-center gap-2.5">
                                <span className="p-2 bg-brand-50 text-brand-600 rounded-xl">
                                    <Megaphone className="w-5 h-5" />
                                </span>
                                <div>
                                    <h3 className="text-lg font-bold text-slate-900">
                                        {editingAd ? 'বিজ্ঞাপন এডিট করুন' : 'নতুন বিজ্ঞাপন তৈরি করুন'}
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        স্থান, সাইজ ভেরিয়েন্ট এবং লিংক নির্ধারণ করুন
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-all"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form Body */}
                        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 flex-1">
                            {/* Title & Active */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2 space-y-1">
                                    <label className="text-xs font-bold text-slate-700">বিজ্ঞাপনের নাম / ক্যাম্পেইন টাইটেল *</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.title}
                                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                        placeholder="যেমন: দারাজ ১১.১১ অফার বা ওয়াফিলাইফ নবান্নের হাট"
                                        className="w-full text-sm rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700">স্ট্যাটাস</label>
                                    <label className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer text-sm font-semibold text-slate-700 hover:bg-slate-100">
                                        <input
                                            type="checkbox"
                                            checked={formData.is_active}
                                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                            className="w-4 h-4 text-brand-600 rounded focus:ring-brand-500"
                                        />
                                        <span>সরাসরি সক্রিয় করুন</span>
                                    </label>
                                </div>
                            </div>

                            {/* Slot Placement Selection */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                                    <span>বিজ্ঞাপনের স্থান / স্লট (Placement Slot) *</span>
                                    <span className="text-slate-400 font-normal">কোথায় বিজ্ঞাপন প্রদর্শিত হবে</span>
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {slots.map((s) => {
                                        const isSelected = formData.slot === s.id;
                                        return (
                                            <div
                                                key={s.id}
                                                onClick={() => handleSlotChange(s.id)}
                                                className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all ${
                                                    isSelected
                                                        ? 'border-brand-600 bg-brand-50/50 shadow-xs ring-1 ring-brand-500'
                                                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className={`text-xs font-bold ${isSelected ? 'text-brand-900' : 'text-slate-800'}`}>
                                                        {s.name.split('(')[0]}
                                                    </span>
                                                    {isSelected && <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />}
                                                </div>
                                                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                                                    {s.desc}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Size Variant Picker */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-700">
                                        অ্যাডের সাইজ ও ভেরিয়েন্ট (Ad Size Variant) *
                                    </label>
                                    <span className="text-[11px] font-semibold text-brand-600">
                                        {variants[formData.size_variant]?.width
                                            ? `${variants[formData.size_variant].width}x${variants[formData.size_variant].height} px`
                                            : 'Custom Dimensions'}
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1.5 border border-slate-200 rounded-2xl bg-slate-50/50 scrollbar-thin">
                                    {Object.entries(variants).map(([vKey, vData]) => {
                                        const isSelected = formData.size_variant === vKey;
                                        const slotMeta = slots.find(s => s.id === formData.slot);
                                        const isRecommended = slotMeta?.recommended_variants?.includes(vKey);

                                        return (
                                            <div
                                                key={vKey}
                                                onClick={() => setFormData({ ...formData, size_variant: vKey })}
                                                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all relative ${
                                                    isSelected
                                                        ? 'border-brand-600 bg-white shadow-xs ring-1 ring-brand-500 font-bold'
                                                        : 'border-slate-200/80 bg-white/70 hover:bg-white hover:border-slate-300'
                                                }`}
                                            >
                                                {isRecommended && (
                                                    <span className="absolute top-1.5 right-1.5 text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-full">
                                                        সেরা মানানসই
                                                    </span>
                                                )}
                                                <p className="text-xs text-slate-800 font-semibold line-clamp-1">
                                                    {vData.label.split('(')[0]}
                                                </p>
                                                <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                                    {vData.width ? `${vData.width} × ${vData.height} px` : 'Fluid / Auto'}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Ad Type: Image vs Code */}
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-slate-700">বিজ্ঞাপনের ধরণ (Ad Type) *</label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'image' })}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-bold transition-all ${
                                            formData.type === 'image'
                                                ? 'border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-500'
                                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <ImageIcon className="w-4 h-4" />
                                        <span>ছবি ব্যানার (Image Banner)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, type: 'code' })}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-bold transition-all ${
                                            formData.type === 'code'
                                                ? 'border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-500'
                                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <Code2 className="w-4 h-4" />
                                        <span>কাস্টম কোড / AdSense Script</span>
                                    </button>
                                </div>
                            </div>

                            {/* Image Input Options */}
                            {formData.type === 'image' ? (
                                <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700">কম্পিউটার থেকে ছবি আপলোড করুন</label>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleFileChange}
                                                className="w-full text-xs text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700">অথবা ছবির সরাসরি URL দিন</label>
                                            <input
                                                type="url"
                                                value={formData.image_url}
                                                onChange={(e) => {
                                                    setFormData({ ...formData, image_url: e.target.value });
                                                    setImagePreview(e.target.value);
                                                }}
                                                placeholder="https://example.com/banner.jpg"
                                                className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                            />
                                        </div>
                                    </div>

                                    {/* Image Preview Box */}
                                    {imagePreview && (
                                        <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-white max-h-48 flex items-center justify-center p-2">
                                            <img
                                                src={imagePreview}
                                                alt="Preview"
                                                className="max-h-40 max-w-full object-contain rounded-lg"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setImagePreview(null);
                                                    setImageFile(null);
                                                    setFormData({ ...formData, image_url: '' });
                                                }}
                                                className="absolute top-2 right-2 p-1.5 bg-slate-900/70 text-white hover:bg-rose-600 rounded-lg backdrop-blur-md transition-all"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-1 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                        <Code2 className="w-4 h-4 text-indigo-500" />
                                        <span>HTML কোড / Google AdSense কোড স্নিপেট</span>
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={formData.code_snippet}
                                        onChange={(e) => setFormData({ ...formData, code_snippet: e.target.value })}
                                        placeholder="<script async src='https://pagead2.googlesyndication.com...'></script><ins class='adsbygoogle' ...></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script>"
                                        className="w-full text-xs font-mono rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                    <p className="text-[11px] text-slate-500">
                                        গুগল অ্যাডসেন্স বা যেকোনো থার্ড পার্টি বিজ্ঞাপনের কোড এখানে সরাসরি বসানো যাবে।
                                    </p>
                                </div>
                            )}

                            {/* Target URL & Click Option */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2 space-y-1">
                                    <label className="text-xs font-bold text-slate-700">বিজ্ঞাপনে ক্লিক করলে যে লিংকে যাবে (Target URL)</label>
                                    <input
                                        type="url"
                                        value={formData.target_url}
                                        onChange={(e) => setFormData({ ...formData, target_url: e.target.value })}
                                        placeholder="https://example.com/offer"
                                        className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700">নতুন ট্যাবে ওপেন</label>
                                    <label className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer text-xs font-semibold text-slate-700 hover:bg-slate-100">
                                        <input
                                            type="checkbox"
                                            checked={formData.open_in_new_tab}
                                            onChange={(e) => setFormData({ ...formData, open_in_new_tab: e.target.checked })}
                                            className="w-4 h-4 text-brand-600 rounded focus:ring-brand-500"
                                        />
                                        <span>Target: _blank</span>
                                    </label>
                                </div>
                            </div>

                            {/* Image Fit & Custom Dimensions */}
                            {formData.type === 'image' && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 bg-slate-50/70 rounded-2xl border border-slate-200">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-700">ছবির ফিটিং মোড (Image Fit) *</label>
                                        <select
                                            value={formData.image_fit}
                                            onChange={(e) => setFormData({ ...formData, image_fit: e.target.value as any })}
                                            className="w-full text-xs font-semibold rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                        >
                                            <option value="contain">🖼️ কনটেইন (Contain - সম্পূর্ণ ব্যানার অক্ষত থাকবে, কোনো অংশ কাটবে না)</option>
                                            <option value="cover">📐 কভার (Cover - পুরো ব্যানার ফ্রেম পূর্ণ করবে)</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-700">কাস্টম প্রস্থ (Width px) - ঐচ্ছিক</label>
                                        <input
                                            type="number"
                                            value={formData.custom_width}
                                            onChange={(e) => setFormData({ ...formData, custom_width: e.target.value })}
                                            placeholder="যেমন: 600"
                                            className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-700">কাস্টম উচ্চতা (Height px) - ঐচ্ছিক</label>
                                        <input
                                            type="number"
                                            value={formData.custom_height}
                                            onChange={(e) => setFormData({ ...formData, custom_height: e.target.value })}
                                            placeholder="যেমন: 400"
                                            className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Audience & Device Targeting */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700">অ্যাড কাকে দেখানো হবে (Audience Target) *</label>
                                    <select
                                        value={formData.audience_target}
                                        onChange={(e) => setFormData({ ...formData, audience_target: e.target.value as any })}
                                        className="w-full text-xs font-semibold rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    >
                                        <option value="all">🌐 সকল ভিজিটরকে (লগইন করা ও গেস্ট সবাই)</option>
                                        <option value="guests_only">👤 শুধুমাত্র অনিবন্ধিত / গেস্ট ভিজিটরকে</option>
                                        <option value="users_only">👥 শুধুমাত্র লগইনকৃত সাধারণ ইউজারকে</option>
                                        <option value="creators_only">🎨 শুধুমাত্র ফ্রেম ক্রিয়েটর ও অ্যাডমিনকে</option>
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700">ডিভাইস টার্গেটিং *</label>
                                    <select
                                        value={formData.device_target}
                                        onChange={(e) => setFormData({ ...formData, device_target: e.target.value as any })}
                                        className="w-full text-xs font-semibold rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    >
                                        <option value="all">সকল ডিভাইসে (কম্পিউটার ও মোবাইল)</option>
                                        <option value="desktop">শুধুমাত্র ডেস্কটপ / কম্পিউটারে</option>
                                        <option value="mobile">শুধুমাত্র মোবাইলে</option>
                                    </select>
                                </div>
                            </div>

                            <label className="flex items-center gap-2 p-3 bg-emerald-50/60 rounded-xl border border-emerald-200/70 cursor-pointer text-xs font-bold text-emerald-950">
                                <input
                                    type="checkbox"
                                    checked={formData.hide_for_pro}
                                    onChange={(e) => setFormData({ ...formData, hide_for_pro: e.target.checked })}
                                    className="w-4 h-4 text-brand-600 rounded focus:ring-brand-500"
                                />
                                <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>PRO সাবস্ক্রাইবারদের কাছে এই বিজ্ঞাপনটি লুকিয়ে রাখুন (গ্লোবাল অ্যাড-ফ্রি বন্ধ থাকলেও)</span>
                            </label>

                            {/* Popup Specific Controls: Skip, Timer, Delay, Frequency */}
                            {formData.slot === 'popup_modal' ? (
                                <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200/70 space-y-4">
                                    <div className="flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-amber-600" />
                                        <h4 className="text-xs font-bold text-amber-950">পপআপ স্কিপ ও টাইমার সেটিংস</h4>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700">স্কিপ অপশন</label>
                                            <label className="flex items-center gap-2 p-2 bg-white rounded-xl border border-amber-200 cursor-pointer text-xs font-semibold text-slate-700 hover:bg-amber-50/50">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.can_skip}
                                                    onChange={(e) => setFormData({ ...formData, can_skip: e.target.checked })}
                                                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                                                />
                                                <span>স্কিপ সক্রিয়</span>
                                            </label>
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700">স্কিপ টাইমার (সেকেন্ড)</label>
                                            <select
                                                value={formData.skip_timer_seconds}
                                                onChange={(e) => setFormData({ ...formData, skip_timer_seconds: parseInt(e.target.value) || 0 })}
                                                className="w-full text-xs font-semibold rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500 bg-white"
                                            >
                                                <option value={0}>তাৎক্ষণিক স্কিপ (০ সেকেন্ড)</option>
                                                <option value={3}>৩ সেকেন্ড পর স্কিপ</option>
                                                <option value={5}>৫ সেকেন্ড পর স্কিপ (স্ট্যান্ডার্ড)</option>
                                                <option value={10}>১০ সেকেন্ড পর স্কিপ</option>
                                                <option value={15}>১৫ সেকেন্ড পর স্কিপ</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700">পপআপ আসার সময় (দেরি)</label>
                                            <select
                                                value={formData.popup_delay_seconds}
                                                onChange={(e) => setFormData({ ...formData, popup_delay_seconds: parseInt(e.target.value) || 0 })}
                                                className="w-full text-xs font-semibold rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500 bg-white"
                                            >
                                                <option value={1}>১ সেকেন্ড পর</option>
                                                <option value={2}>২ সেকেন্ড পর</option>
                                                <option value={3}>৩ সেকেন্ড পর (স্ট্যান্ডার্ড)</option>
                                                <option value={5}>৫ সেকেন্ড পর</option>
                                                <option value={10}>১০ সেকেন্ড পর</option>
                                            </select>
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-700">ফ্রিকোয়েন্সি</label>
                                            <select
                                                value={formData.popup_frequency}
                                                onChange={(e) => setFormData({ ...formData, popup_frequency: e.target.value as any })}
                                                className="w-full text-xs font-semibold rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500 bg-white"
                                            >
                                                <option value="once_per_session">সেশনে ১ বার</option>
                                                <option value="once_per_24h">২৪ ঘণ্টায় ১ বার</option>
                                                <option value="always">প্রতি পেজ রিফ্রেশে</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700">অগ্রাধিকার ক্রম (Order Priority)</label>
                                    <input
                                        type="number"
                                        value={formData.order}
                                        onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                                        placeholder="0"
                                        className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                            )}

                            {/* Schedule Duration */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 bg-slate-50/70 rounded-2xl border border-slate-200">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                        <span>শুরুর তারিখ ও সময় (ঐচ্ছিক)</span>
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={formData.start_date}
                                        onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                        className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                        <span>সমাপ্তির তারিখ ও সময় (ঐচ্ছিক)</span>
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={formData.end_date}
                                        onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                        className="w-full text-xs rounded-xl border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                    />
                                </div>
                            </div>

                            {/* Modal Footer Buttons */}
                            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                                >
                                    বাতিল
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                            <span>সংরক্ষণ হচ্ছে...</span>
                                        </>
                                    ) : (
                                        <span>{editingAd ? 'আপডেট করুন' : 'তৈরি করুন'}</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Size Guide Modal */}
            {isSizeGuideOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4 max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <Info className="w-5 h-5 text-brand-600" />
                                <span>বিজ্ঞাপনের সাইজ ও মাপের নির্দেশিকা (Ad Size Guide)</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsSizeGuideOpen(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            {Object.entries(variants).map(([vKey, vData]) => (
                                <div key={vKey} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-bold text-slate-900">{vData.label}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">{vData.desc}</p>
                                    </div>
                                    <div className="text-right shrink-0 ml-4">
                                        <span className="text-xs font-mono font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg border border-brand-200/50">
                                            {vData.width ? `${vData.width} × ${vData.height} px` : 'Auto'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
