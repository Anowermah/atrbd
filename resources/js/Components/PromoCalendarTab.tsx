import React, { useMemo, useState } from 'react';
import {
    AlertCircle,
    Calendar,
    Check,
    CheckCircle2,
    Clock,
    Download,
    ExternalLink,
    Save,
    Sparkles,
    Trash2,
} from 'lucide-react';
import type { ConnectedSocialTarget, PromoPreset, PromoTheme } from '@/Components/PromoStudioTab';

export interface CalendarPlanRow {
    day: string;
    label_bn: string;
    enabled: boolean;
    feature_key: string;
    theme: string;
}

export interface CalendarSettingsProp {
    enabled: boolean;
    mode: 'approval' | 'auto';
    time: string;
    language: 'bn' | 'en';
    plan: CalendarPlanRow[];
}

export interface CalendarQueueItem {
    id: number;
    platform: string;
    media_type: string;
    source_type: string;
    social_account_id: number | null;
    account_name?: string | null;
    title: string;
    caption: string;
    first_comment?: string | null;
    media_url?: string | null;
    status: string;
    scheduled_at?: string | null;
    scheduled_label?: string | null;
    published_label?: string | null;
    remote_permalink?: string | null;
    error_message?: string | null;
}

export interface PromoCalendarProp {
    settings: CalendarSettingsProp;
    items: CalendarQueueItem[];
    counts: {
        draft: number;
        scheduled: number;
        published: number;
        failed: number;
    };
}

function getCsrfToken(): string {
    return (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
}

function platformLabel(platform: string): { label: string; cls: string } {
    if (platform === 'linkedin') return { label: 'LinkedIn', cls: 'bg-sky-100 text-sky-800 border-sky-200' };
    if (platform === 'youtube_channel') return { label: 'YouTube', cls: 'bg-rose-100 text-rose-800 border-rose-200' };
    return { label: 'Facebook', cls: 'bg-blue-100 text-blue-800 border-blue-200' };
}

function statusBadge(status: string): { label: string; cls: string } {
    if (status === 'draft') return { label: 'অনুমোদন বাকি', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
    if (status === 'scheduled') return { label: 'শিডিউলড', cls: 'bg-sky-100 text-sky-800 border-sky-200' };
    if (status === 'published') return { label: 'প্রকাশিত', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    if (status === 'failed') return { label: 'ব্যর্থ', cls: 'bg-rose-100 text-rose-800 border-rose-200' };
    return { label: status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

export default function PromoCalendarTab({
    calendar,
    presets = [],
    themes = [],
    connectedTargets = [],
}: {
    calendar?: PromoCalendarProp;
    presets?: PromoPreset[];
    themes?: PromoTheme[];
    connectedTargets?: ConnectedSocialTarget[];
}) {
    const [enabled, setEnabled] = useState(Boolean(calendar?.settings?.enabled));
    const [mode, setMode] = useState<'approval' | 'auto'>(calendar?.settings?.mode || 'approval');
    const [time, setTime] = useState(calendar?.settings?.time || '10:00');
    const [language, setLanguage] = useState<'bn' | 'en'>(calendar?.settings?.language || 'bn');
    const [plan, setPlan] = useState<CalendarPlanRow[]>(calendar?.settings?.plan || []);

    const [items, setItems] = useState<CalendarQueueItem[]>(calendar?.items || []);
    const [counts, setCounts] = useState(calendar?.counts || { draft: 0, scheduled: 0, published: 0, failed: 0 });
    const [filter, setFilter] = useState<'all' | 'draft' | 'scheduled' | 'published' | 'failed'>('all');

    const [channels, setChannels] = useState<string[]>(['facebook', 'youtube', 'linkedin']);
    const [savingSettings, setSavingSettings] = useState(false);
    const [generatingDays, setGeneratingDays] = useState<number | null>(null);
    const [approvingAll, setApprovingAll] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [editingMap, setEditingMap] = useState<Record<number, { caption: string; accountId: string; scheduledAt: string }>>({});
    const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

    const visibleItems = useMemo(
        () => (filter === 'all' ? items : items.filter((i) => i.status === filter)),
        [items, filter]
    );

    const toggleChannel = (ch: string) => {
        setChannels((prev) => (prev.includes(ch) ? (prev.length > 1 ? prev.filter((x) => x !== ch) : prev) : [...prev, ch]));
    };

    const updatePlanRow = (day: string, patch: Partial<CalendarPlanRow>) => {
        setPlan((prev) => prev.map((r) => (r.day === day ? { ...r, ...patch } : r)));
    };

    const handleSaveSettings = async () => {
        setSavingSettings(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/social-automation/promo-calendar/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
                body: JSON.stringify({ enabled, mode, time, language, plan }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok) {
                if (data.settings?.plan) setPlan(data.settings.plan);
                setNotice({ ok: true, text: data.message || 'সেটিংস সংরক্ষিত হয়েছে!' });
            } else {
                setNotice({ ok: false, text: data?.message || 'সেটিংস সেভ করা যায়নি।' });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setSavingSettings(false);
        }
    };

    const handleGenerateDays = async (days: number) => {
        setGeneratingDays(days);
        setNotice(null);
        try {
            const res = await fetch('/admin/social-automation/promo-calendar/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
                body: JSON.stringify({ days, channels, mode }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok) {
                setItems(data.items || []);
                if (data.counts) setCounts(data.counts);
                setNotice({ ok: true, text: data.message });
            } else {
                setNotice({ ok: false, text: data?.message || 'ক্যালেন্ডার তৈরি ব্যর্থ হয়েছে।' });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setGeneratingDays(null);
        }
    };

    const handleApproveAll = async () => {
        setApprovingAll(true);
        setNotice(null);
        try {
            const res = await fetch('/admin/social-automation/promo-calendar/approve-all', {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data) {
                setItems(data.items || items);
                if (data.counts) setCounts(data.counts);
                setNotice({ ok: Boolean(data.ok), text: data.message });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setApprovingAll(false);
        }
    };

    const handleApproveOne = async (item: CalendarQueueItem) => {
        const draftEdit = editingMap[item.id];
        setBusyId(item.id);
        setNotice(null);
        try {
            const res = await fetch(`/admin/social-automation/promo-calendar/${item.id}/approve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
                body: JSON.stringify({
                    social_account_id: draftEdit?.accountId ? Number(draftEdit.accountId) : item.social_account_id,
                    caption: draftEdit?.caption ?? item.caption,
                    scheduled_at: draftEdit?.scheduledAt || item.scheduled_at,
                }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok) {
                setItems(data.items || []);
                if (data.counts) setCounts(data.counts);
                setNotice({ ok: true, text: data.message });
            } else {
                setNotice({ ok: false, text: data?.message || 'অনুমোদন করা যায়নি।' });
            }
        } catch {
            setNotice({ ok: false, text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
        } finally {
            setBusyId(null);
        }
    };

    const handleDeleteOne = async (id: number) => {
        if (!window.confirm('এই ড্রাফট/পোস্টটি মুছে ফেলতে চান?')) return;
        setBusyId(id);
        setNotice(null);
        try {
            const res = await fetch(`/admin/social-automation/promo-calendar/${id}`, {
                method: 'DELETE',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': getCsrfToken() },
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.ok) {
                setItems(data.items || []);
                if (data.counts) setCounts(data.counts);
                setNotice({ ok: true, text: data.message });
            }
        } catch {
            setNotice({ ok: false, text: 'ড্রাফট মুছে ফেলা যায়নি।' });
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-5 text-xs">
            {/* Section A: Weekly Plan & Automation Controls */}
            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-50 pb-3">
                    <div>
                        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-brand-600" />
                            <span>৭ / ৩০ দিনের অটো কনটেন্ট ক্যালেন্ডার ও অ্যাপ্রুভাল কিউ</span>
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            সপ্তাহের প্রতিটি দিনের জন্য আলাদা ATRBD ফিচার ও থিম নির্ধারণ করুন — ড্রাফট অনুমোদন করে অথবা ফুল অটো মোডে পোস্ট করুন।
                        </p>
                    </div>
                    <button
                        type="button"
                        disabled={savingSettings}
                        onClick={handleSaveSettings}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingSettings ? 'সংরক্ষণ হচ্ছে...' : 'প্ল্যান সেভ করুন'}</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 font-bold text-slate-800 cursor-pointer">
                        <span>দৈনিক অটো-জেনারেশন</span>
                        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="rounded text-brand-600 focus:ring-brand-500" />
                    </label>
                    <select value={mode} onChange={(e) => setMode(e.target.value as 'approval' | 'auto')} className="rounded-xl border-slate-200 text-xs font-bold">
                        <option value="approval">অ্যাপ্রুভাল মোড (আগে ড্রাফট — নিরাপদ ★)</option>
                        <option value="auto">ফুল অটো মোড (সরাসরি শিডিউল)</option>
                    </select>
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3">
                        <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="font-bold text-slate-600 shrink-0">সময়:</span>
                        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="border-0 bg-transparent text-xs font-bold w-full focus:ring-0" />
                    </div>
                    <select value={language} onChange={(e) => setLanguage(e.target.value as 'bn' | 'en')} className="rounded-xl border-slate-200 text-xs font-bold">
                        <option value="bn">ভাষা: বাংলা</option>
                        <option value="en">ভাষা: English</option>
                    </select>
                </div>

                {/* 7-day rotation matrix */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
                    {plan.map((row) => (
                        <div key={row.day} className={`p-3 rounded-2xl border space-y-2 ${row.enabled ? 'bg-white border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-65'}`}>
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-slate-900 text-xs">{row.label_bn}</span>
                                <input
                                    type="checkbox"
                                    checked={row.enabled}
                                    onChange={(e) => updatePlanRow(row.day, { enabled: e.target.checked })}
                                    className="rounded text-brand-600 focus:ring-brand-500"
                                />
                            </div>
                            <select
                                value={row.feature_key}
                                onChange={(e) => updatePlanRow(row.day, { feature_key: e.target.value })}
                                className="w-full rounded-xl border-slate-200 text-[11px] font-bold py-1.5"
                            >
                                {presets.map((p) => (
                                    <option key={p.key} value={p.key}>{p.label_bn}</option>
                                ))}
                            </select>
                            <select
                                value={row.theme}
                                onChange={(e) => updatePlanRow(row.day, { theme: e.target.value })}
                                className="w-full rounded-xl border-slate-200 text-[11px] py-1.5"
                            >
                                {themes.map((t) => (
                                    <option key={t.id} value={t.id}>{t.name_bn}</option>
                                ))}
                            </select>
                        </div>
                    ))}
                </div>

                {/* One-click Bulk Generator */}
                <div className="pt-3 border-t border-emerald-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-600">প্ল্যাটফর্ম:</span>
                        {(['facebook', 'youtube', 'linkedin'] as const).map((ch) => (
                            <button
                                key={ch}
                                type="button"
                                onClick={() => toggleChannel(ch)}
                                className={`px-3 py-1 rounded-full text-[11px] font-extrabold border transition-all ${
                                    channels.includes(ch) ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                                }`}
                            >
                                {ch === 'facebook' ? 'Facebook' : ch === 'youtube' ? 'YouTube' : 'LinkedIn'}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={generatingDays !== null}
                            onClick={() => handleGenerateDays(7)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50"
                        >
                            <Sparkles className={`w-3.5 h-3.5 ${generatingDays === 7 ? 'animate-spin' : ''}`} />
                            <span>{generatingDays === 7 ? 'তৈরি হচ্ছে...' : '৭ দিনের প্ল্যান তৈরি'}</span>
                        </button>
                        <button
                            type="button"
                            disabled={generatingDays !== null}
                            onClick={() => handleGenerateDays(30)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold disabled:opacity-50"
                        >
                            <Calendar className={`w-3.5 h-3.5 ${generatingDays === 30 ? 'animate-spin' : ''}`} />
                            <span>{generatingDays === 30 ? 'তৈরি হচ্ছে...' : '৩০ দিনের প্ল্যান তৈরি'}</span>
                        </button>
                        {counts.draft > 0 && (
                            <button
                                type="button"
                                disabled={approvingAll}
                                onClick={handleApproveAll}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold disabled:opacity-50"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{approvingAll ? 'চলছে...' : `সব ড্রাফট অনুমোদন (${counts.draft})`}</span>
                            </button>
                        )}
                    </div>
                </div>

                {notice && (
                    <div className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${notice.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                        {notice.ok ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                        <span>{notice.text}</span>
                    </div>
                )}
            </div>

            {/* Section B: Approval Queue List */}
            <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-slate-900">অ্যাপ্রুভাল কিউ ও ক্যালেন্ডার পোস্ট ({visibleItems.length})</h4>
                    <div className="flex flex-wrap gap-1.5">
                        {([
                            { id: 'all', label: `সব (${items.length})` },
                            { id: 'draft', label: `অনুমোদন বাকি (${counts.draft})` },
                            { id: 'scheduled', label: `শিডিউলড (${counts.scheduled})` },
                            { id: 'published', label: `প্রকাশিত (${counts.published})` },
                            { id: 'failed', label: `ব্যর্থ (${counts.failed})` },
                        ] as const).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilter(tab.id)}
                                className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                                    filter === tab.id ? 'emerald-gradient text-white border-transparent' : 'bg-white text-slate-600 border-slate-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {visibleItems.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-slate-500">
                        এখনো কোনো ক্যালেন্ডার পোস্ট নেই। উপরের <strong>“৭ দিনের প্ল্যান তৈরি”</strong> বা <strong>“৩০ দিনের প্ল্যান তৈরি”</strong> বাটনে ক্লিক করুন।
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {visibleItems.map((item) => {
                            const pBadge = platformLabel(item.platform);
                            const sBadge = statusBadge(item.status);
                            const edit = editingMap[item.id] || {
                                caption: item.caption,
                                accountId: item.social_account_id ? String(item.social_account_id) : '',
                                scheduledAt: item.scheduled_at || '',
                            };
                            const matchingAccounts = connectedTargets.filter((a) => a.platform === item.platform);

                            return (
                                <div key={item.id} className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-white">
                                    <div className="flex items-start gap-3">
                                        {item.media_url ? (
                                            <a href={item.media_url} target="_blank" rel="noreferrer" className="w-24 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 block">
                                                <img src={item.media_url} alt={item.title} className="w-full h-auto block" loading="lazy" />
                                            </a>
                                        ) : null}
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${pBadge.cls}`}>{pBadge.label}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sBadge.cls}`}>{sBadge.label}</span>
                                                <span className="text-[11px] font-semibold text-slate-500">{item.scheduled_label}</span>
                                            </div>
                                            <h5 className="text-xs font-black text-slate-900 line-clamp-2">{item.title}</h5>
                                            {item.error_message && <p className="text-[11px] text-rose-600">{item.error_message}</p>}
                                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                {item.media_url && (
                                                    <a href={item.media_url} download className="text-[11px] font-bold text-slate-700 hover:underline inline-flex items-center gap-1">
                                                        <Download className="w-3 h-3" /> PNG
                                                    </a>
                                                )}
                                                {item.remote_permalink && (
                                                    <a href={item.remote_permalink} target="_blank" rel="noreferrer" className="text-[11px] font-bold text-brand-700 hover:underline inline-flex items-center gap-1">
                                                        <ExternalLink className="w-3 h-3" /> পোস্ট দেখুন
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {item.status === 'draft' ? (
                                        <div className="space-y-2 pt-2 border-t border-slate-100">
                                            <textarea
                                                rows={3}
                                                value={edit.caption}
                                                onChange={(e) => setEditingMap((prev) => ({ ...prev, [item.id]: { ...edit, caption: e.target.value } }))}
                                                className="w-full rounded-xl border-slate-200 text-xs"
                                            />
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <select
                                                    value={edit.accountId}
                                                    onChange={(e) => setEditingMap((prev) => ({ ...prev, [item.id]: { ...edit, accountId: e.target.value } }))}
                                                    className="rounded-xl border-slate-200 text-[11px] font-bold"
                                                >
                                                    <option value="">অ্যাকাউন্ট বেছে নিন ({matchingAccounts.length})</option>
                                                    {matchingAccounts.map((a) => (
                                                        <option key={a.id} value={a.id}>{a.account_name}</option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="datetime-local"
                                                    value={edit.scheduledAt}
                                                    onChange={(e) => setEditingMap((prev) => ({ ...prev, [item.id]: { ...edit, scheduledAt: e.target.value } }))}
                                                    className="rounded-xl border-slate-200 text-[11px]"
                                                />
                                            </div>
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    type="button"
                                                    disabled={busyId === item.id}
                                                    onClick={() => handleDeleteOne(item.id)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold"
                                                >
                                                    <Trash2 className="w-3 h-3" /> বাদ দিন
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busyId === item.id}
                                                    onClick={() => handleApproveOne(item)}
                                                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full emerald-gradient text-white text-[11px] font-extrabold disabled:opacity-50"
                                                >
                                                    <Check className="w-3 h-3" /> অনুমোদন ও শিডিউল
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-[11px] text-slate-600 line-clamp-2 pt-2 border-t border-slate-100">{item.caption}</p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
