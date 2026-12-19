import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Sparkles, BarChart3, PlayCircle, CreditCard, Star } from 'lucide-react';

export default function PhotocardHub({
    newsTemplates,
    resources,
    polls,
    tutorials,
    plans,
    transactions,
    campaigns,
    pendingKyc = [],
    pendingWithdrawals = [],
    recentSupportMessages = [],
    gatewayConfig,
}: any) {
    const pollForm = useForm({ question_bn: '', options_raw: "হ্যাঁ\nনা" });
    const videoForm = useForm({ title_bn: '', video_url: '', category: 'news-card' });
    const supportReplyForm = useForm({ user_id: recentSupportMessages[0]?.user_id || '', message: '' });
    const settingsForm = useForm({
        openweather_api_key: gatewayConfig.openweather_api_key || '',
        sslcommerz_store_id: gatewayConfig.sslcommerz_store_id || '',
        sslcommerz_store_password: '',
        payment_sandbox_mode: gatewayConfig.payment_sandbox_mode ?? true,
    });

    return (
        <AdminLayout title="PhotoCard BD Hub">
            <Head title="PhotoCard BD Hub — Admin" />
            <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                    <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-brand-600" />
                        <span>নিউজ কার্ড, পোল, রিসোর্স ও পেমেন্ট ম্যানেজার</span>
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        মোট টেমপ্লেট: {newsTemplates.length} · রিসোর্স: {resources.length} · পোল: {polls.length} · টিউটোরিয়াল: {tutorials.length} · প্ল্যান: {plans.length}
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Create Poll */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            pollForm.post('/admin/photocard-hub/polls', { onSuccess: () => pollForm.reset() });
                        }}
                        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                    >
                        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                            <BarChart3 className="w-4 h-4 text-brand-600" /> নতুন পোল যুক্ত করুন
                        </h2>
                        <input
                            type="text"
                            required
                            placeholder="পোলের প্রশ্ন (বাংলায়)..."
                            value={pollForm.data.question_bn}
                            onChange={(e) => pollForm.setData('question_bn', e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                        <textarea
                            rows={3}
                            required
                            placeholder="প্রতি লাইনে ১টি করে অপশন দিন"
                            value={pollForm.data.options_raw}
                            onChange={(e) => pollForm.setData('options_raw', e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                        <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">পোল প্রকাশ করুন</button>
                    </form>

                    {/* Add Tutorial Video */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            videoForm.post('/admin/photocard-hub/tutorials', { onSuccess: () => videoForm.reset() });
                        }}
                        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                    >
                        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                            <PlayCircle className="w-4 h-4 text-rose-600" /> টিউটোরিয়াল ভিডিও যুক্ত করুন
                        </h2>
                        <input
                            type="text"
                            required
                            placeholder="ভিডিওর শিরোনাম..."
                            value={videoForm.data.title_bn}
                            onChange={(e) => videoForm.setData('title_bn', e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                        <input
                            type="url"
                            required
                            placeholder="YouTube Embed URL (https://www.youtube.com/embed/...)"
                            value={videoForm.data.video_url}
                            onChange={(e) => videoForm.setData('video_url', e.target.value)}
                            className="w-full rounded-xl border-slate-200 text-xs"
                        />
                        <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">ভিডিও যুক্ত করুন</button>
                    </form>
                </div>

                {/* Editor's Choice & Premium Frame Toggles */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-amber-500" /> ক্যাম্পেইন Editor&apos;s Choice ও Premium নিয়ন্ত্রণ
                    </h2>
                    <div className="divide-y divide-slate-100">
                        {campaigns.slice(0, 8).map((c: any) => (
                            <div key={c.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-slate-800">{c.title_bn || c.title}</span>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => router.post(`/admin/photocard-hub/campaigns/${c.id}/flags`, { is_editors_choice: !c.is_editors_choice })}
                                        className={`px-2.5 py-1 rounded-lg font-bold border ${c.is_editors_choice ? 'bg-amber-500 text-white border-amber-500' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
                                    >
                                        Editor&apos;s Choice
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.post(`/admin/photocard-hub/campaigns/${c.id}/flags`, { is_premium: !c.is_premium, price: c.is_premium ? 0 : 30 })}
                                        className={`px-2.5 py-1 rounded-lg font-bold border ${c.is_premium ? 'bg-purple-600 text-white border-purple-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
                                    >
                                        {c.is_premium ? `PRO (৳${Math.round(Number(c.price || 30))})` : 'Free'}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* API & Payment Gateway Settings */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        settingsForm.post('/admin/photocard-hub/gateway-settings');
                    }}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-emerald-600" /> Weather & BD Payment Gateway API
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                            type="text"
                            placeholder="OpenWeatherMap API Key"
                            value={settingsForm.data.openweather_api_key}
                            onChange={(e) => settingsForm.setData('openweather_api_key', e.target.value)}
                            className="rounded-xl border-slate-200 text-xs"
                        />
                        <input
                            type="text"
                            placeholder="SSLCommerz Store ID"
                            value={settingsForm.data.sslcommerz_store_id}
                            onChange={(e) => settingsForm.setData('sslcommerz_store_id', e.target.value)}
                            className="rounded-xl border-slate-200 text-xs"
                        />
                        <input
                            type="password"
                            placeholder="SSLCommerz Store Password"
                            value={settingsForm.data.sslcommerz_store_password}
                            onChange={(e) => settingsForm.setData('sslcommerz_store_password', e.target.value)}
                            className="rounded-xl border-slate-200 text-xs"
                        />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                            type="checkbox"
                            checked={settingsForm.data.payment_sandbox_mode}
                            onChange={(e) => settingsForm.setData('payment_sandbox_mode', e.target.checked)}
                            className="rounded text-brand-600"
                        />
                        <span>Payment Sandbox Mode চালু রাখুন</span>
                    </label>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">সেটিংস সেভ করুন</button>
                </form>

                {/* Recent Transactions */}
                {transactions.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                        <h2 className="text-sm font-extrabold text-slate-900">সাম্প্রতিক পেমেন্ট লেনদেন</h2>
                        <div className="space-y-1.5">
                            {transactions.map((t: any) => (
                                <div key={t.id} className="text-xs flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl">
                                    <span>{t.transaction_id} · {t.gateway.toUpperCase()} · {t.user?.email}</span>
                                    <span className="font-bold">৳{Math.round(Number(t.amount))} ({t.status})</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Pending KYC Verifications */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h2 className="text-sm font-extrabold text-slate-900">পেন্ডিং KYC ভেরিফিকেশন ({pendingKyc.length})</h2>
                    {pendingKyc.length === 0 ? (
                        <p className="text-xs text-slate-400">কোনো পেন্ডিং KYC নেই।</p>
                    ) : (
                        <div className="space-y-2">
                            {pendingKyc.map((k: any) => (
                                <div key={k.id} className="p-3 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                        <p className="font-bold text-slate-900">{k.user?.name} ({k.user?.email})</p>
                                        <p className="text-[11px] text-slate-500">{k.document_type.toUpperCase()} · {k.document_number}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <a href={k.selfie_url} target="_blank" rel="noreferrer" className="text-brand-600 underline">সেলফি</a>
                                        <a href={k.front_image_url} target="_blank" rel="noreferrer" className="text-brand-600 underline">সামনে</a>
                                        <button type="button" onClick={() => router.post(`/admin/photocard-hub/kyc/${k.id}`, { status: 'approved' })} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">অনুমোদন</button>
                                        <button type="button" onClick={() => router.post(`/admin/photocard-hub/kyc/${k.id}`, { status: 'rejected' })} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold">বাতিল</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Pending Withdrawals */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h2 className="text-sm font-extrabold text-slate-900">পেন্ডিং টাকা উত্তোলন ({pendingWithdrawals.length})</h2>
                    {pendingWithdrawals.length === 0 ? (
                        <p className="text-xs text-slate-400">কোনো পেন্ডিং উত্তোলন নেই।</p>
                    ) : (
                        <div className="space-y-2">
                            {pendingWithdrawals.map((w: any) => (
                                <div key={w.id} className="p-3 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span>{w.user?.name} · {w.gateway?.toUpperCase()} ({w.account_number}) — ৳{Math.round(Number(w.amount))}</span>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => router.post(`/admin/photocard-hub/withdrawals/${w.id}`, { status: 'completed' })} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">পরিশোধিত</button>
                                        <button type="button" onClick={() => router.post(`/admin/photocard-hub/withdrawals/${w.id}`, { status: 'rejected' })} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold">বাতিল ও রিফান্ড</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Support Chat Inbox */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <h2 className="text-sm font-extrabold text-slate-900">ইউজার সাপোর্ট ইনবক্স ({recentSupportMessages.length})</h2>
                    {recentSupportMessages.slice(0, 5).map((m: any) => (
                        <div key={m.id} className="p-2.5 rounded-xl bg-slate-50 text-xs flex items-center justify-between gap-2">
                            <span><strong>{m.user?.name}:</strong> {m.message}</span>
                            <button type="button" onClick={() => supportReplyForm.setData('user_id', m.user_id)} className="text-[11px] font-bold text-brand-600 hover:underline shrink-0">উত্তর দিন</button>
                        </div>
                    ))}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            supportReplyForm.post('/admin/photocard-hub/support-reply', { onSuccess: () => supportReplyForm.setData('message', '') });
                        }}
                        className="flex flex-wrap gap-2"
                    >
                        <input type="number" required placeholder="User ID" value={supportReplyForm.data.user_id} onChange={(e) => supportReplyForm.setData('user_id', e.target.value)} className="w-24 rounded-xl border-slate-200 text-xs" />
                        <input type="text" required placeholder="সাপোর্ট উত্তর লিখুন..." value={supportReplyForm.data.message} onChange={(e) => supportReplyForm.setData('message', e.target.value)} className="flex-1 rounded-xl border-slate-200 text-xs" />
                        <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">পাঠান</button>
                    </form>
                </div>
            </div>
        </AdminLayout>
    );
}
