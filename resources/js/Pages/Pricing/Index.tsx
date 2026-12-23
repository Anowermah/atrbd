import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { CheckCircle2, Sparkles, CreditCard, ShieldCheck, Wallet, ArrowRight } from 'lucide-react';

interface PlanItem {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    billing_cycle: string;
    duration_days: number;
    price: string | number;
    reel_limit?: number;
    ai_voice_limit?: number;
    features: string[];
    is_popular: boolean;
}

export default function PricingIndex({
    plans,
    activeSubscription,
    walletBalance = 0,
}: {
    plans: PlanItem[];
    activeSubscription: { plan?: PlanItem; ends_at?: string } | null;
    walletBalance?: number;
}) {
    const { language } = useLanguage();
    const { auth, flash, platform_settings } = usePage().props as any;
    const isLoggedIn = Boolean(auth?.user);

    const availableGateways = useMemo(() => {
        const list: { id: 'bkash' | 'nagad' | 'rocket' | 'sslcommerz' | 'wallet'; label: string }[] = [];
        if (platform_settings?.bkash_enabled !== false) {
            list.push({ id: 'bkash', label: 'bKash' });
        }
        if (Boolean(platform_settings?.nagad_enabled)) {
            list.push({ id: 'nagad', label: 'Nagad' });
        }
        if (Boolean(platform_settings?.rocket_enabled)) {
            list.push({ id: 'rocket', label: 'Rocket' });
        }
        if (Boolean(platform_settings?.sslcommerz_enabled)) {
            list.push({ id: 'sslcommerz', label: 'Card / SSLCommerz' });
        }
        if (isLoggedIn && platform_settings?.wallet_payment_enabled !== false) {
            list.push({ id: 'wallet', label: `ওয়ালেট (৳${Math.round(walletBalance)})` });
        }
        return list;
    }, [platform_settings, isLoggedIn, walletBalance]);

    const [gateway, setGateway] = useState<'bkash' | 'nagad' | 'rocket' | 'sslcommerz' | 'wallet'>(
        () => availableGateways[0]?.id || 'bkash'
    );
    const [processingPlanId, setProcessingPlanId] = useState<number | null>(null);

    useEffect(() => {
        if (availableGateways.length > 0 && !availableGateways.some((g) => g.id === gateway)) {
            setGateway(availableGateways[0].id);
        }
    }, [availableGateways, gateway]);

    const handleSubscribe = (planId: number) => {
        if (!isLoggedIn) {
            router.visit('/login');
            return;
        }
        if (availableGateways.length === 0) return;
        setProcessingPlanId(planId);
        router.post(
            '/checkout',
            {
                item_type: 'plan',
                item_id: planId,
                gateway,
            },
            {
                onFinish: () => setProcessingPlanId(null),
            }
        );
    };

    const gatewayBadgeText = availableGateways.map((g) => g.label.split(' ')[0]).join(' · ') || 'অনলাইন পেমেন্ট';

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'সহজ ও সাশ্রয়ী প্রাইসিং প্ল্যান | ATRBD' : 'Pricing & Plans | ATRBD'} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
                <div className="text-center max-w-2xl mx-auto space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{gatewayBadgeText}</span>
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                        {language === 'bn' ? 'সহজ ও সাশ্রয়ী প্রাইসিং প্ল্যান' : 'Simple & Affordable Plans'}
                    </h1>
                    <p className="text-sm text-slate-500">
                        {language === 'bn'
                            ? 'ওয়াটারমার্ক-মুক্ত নিউজ কার্ড, ৬৪ জেলার ডেইলি কার্ড অটো পোস্ট প্রো, রিল ভিডিও ও সব PRO রিসোর্স আনলক করুন।'
                            : 'Unlock watermark-free cards, 64-district daily auto-post, Reel videos & all PRO resources.'}
                    </p>
                </div>

                {flash?.success && (
                    <div className="max-w-xl mx-auto p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold text-center">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="max-w-xl mx-auto p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold text-center">
                        {flash.error}
                    </div>
                )}

                {activeSubscription && (
                    <div className="max-w-xl mx-auto p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-extrabold flex items-center justify-between">
                        <span>✅ সক্রিয় প্ল্যান: {activeSubscription.plan?.name_bn || activeSubscription.plan?.name}</span>
                        <span>মেয়াদ: {activeSubscription.ends_at?.slice(0, 10)}</span>
                    </div>
                )}

                {/* Unified Emerald Gateway Selector */}
                <div className="max-w-2xl mx-auto bg-white rounded-[22px] border border-emerald-100 p-4 flex flex-wrap items-center justify-center gap-2 shadow-card">
                    <span className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5 mr-2">
                        <CreditCard className="w-4 h-4 text-brand-600" /> পেমেন্ট মাধ্যম:
                    </span>
                    {availableGateways.length === 0 ? (
                        <span className="text-xs font-bold text-rose-600">বর্তমানে কোনো অনলাইন পেমেন্ট গেটওয়ে চালু নেই।</span>
                    ) : (
                        availableGateways.map((g) => (
                            <button
                                key={g.id}
                                type="button"
                                onClick={() => setGateway(g.id)}
                                className={`px-4 py-1.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 transition-all ${
                                    gateway === g.id
                                        ? 'emerald-gradient text-white border-brand-600 shadow-xs'
                                        : 'bg-brand-50/40 text-slate-700 border-emerald-100 hover:bg-brand-50'
                                }`}
                            >
                                {g.id === 'wallet' && <Wallet className="w-3.5 h-3.5" />}
                                <span>{g.label}</span>
                            </button>
                        ))
                    )}
                </div>

                {/* Plans Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {plans.map((plan) => (
                        <div
                            key={plan.id}
                            className={`bg-white rounded-[26px] p-6 border flex flex-col justify-between shadow-card transition-all hover:shadow-card-hover ${
                                plan.is_popular ? 'border-brand-600 ring-2 ring-brand-600/20 relative' : 'border-emerald-100'
                            }`}
                        >
                            <div className="space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-lg font-black text-slate-900">{plan.name_bn || plan.name}</h3>
                                    {plan.is_popular && (
                                        <span className="px-3 py-0.5 rounded-full emerald-gradient text-white text-[10px] font-black">
                                            জনপ্রিয়
                                        </span>
                                    )}
                                </div>
                                <div className="text-3xl font-black text-brand-700">
                                    ৳{Math.round(Number(plan.price))}
                                    <span className="text-xs font-bold text-slate-500 ml-1">/ {plan.duration_days} দিন</span>
                                </div>

                                {(Number(plan.reel_limit || 0) > 0 || Number(plan.ai_voice_limit || 0) > 0) && (
                                    <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                                        {Number(plan.reel_limit || 0) > 0 && (
                                            <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-emerald-200">
                                                🎬 {plan.reel_limit} রিল ভিডিও
                                            </span>
                                        )}
                                        {Number(plan.ai_voice_limit || 0) > 0 && (
                                            <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                                                🎙️ {plan.ai_voice_limit} AI কণ্ঠ
                                            </span>
                                        )}
                                    </div>
                                )}

                                <ul className="space-y-2 pt-2 border-t border-emerald-50">
                                    {(plan.features || []).map((f, i) => (
                                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700 font-semibold">
                                            <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                                            <span>{f}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <button
                                type="button"
                                disabled={processingPlanId !== null || (isLoggedIn && availableGateways.length === 0)}
                                onClick={() => handleSubscribe(plan.id)}
                                className={`mt-6 w-full py-3 rounded-full text-xs font-extrabold transition-all disabled:opacity-60 ${
                                    plan.is_popular
                                        ? 'emerald-gradient text-white shadow-sm shadow-brand-600/20 hover:opacity-95'
                                        : 'bg-brand-50 hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200'
                                }`}
                            >
                                {!isLoggedIn
                                    ? 'লগইন করে সাবস্ক্রাইব করুন'
                                    : availableGateways.length === 0
                                        ? 'পেমেন্ট বর্তমানে বন্ধ'
                                        : processingPlanId === plan.id
                                            ? 'পেমেন্ট পেজে নেওয়া হচ্ছে...'
                                            : `${availableGateways.find((g) => g.id === gateway)?.label || gateway.toUpperCase()} দিয়ে সাবস্ক্রাইব করুন`}
                            </button>
                        </div>
                    ))}
                </div>

                {/* Add-on Pack Shortcut + Trust Footer */}
                <div className="bg-white rounded-[22px] border border-emerald-100 p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold">
                        <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0" />
                        <span>নিরাপদ অনলাইন পেমেন্ট — {gatewayBadgeText} · তাৎক্ষণিক অটো অ্যাক্টিভেশন</span>
                    </div>
                    <Link
                        href="/news-card/buy-pack"
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700 hover:underline"
                    >
                        <span>আলাদা AI কণ্ঠ ও রিল ভিডিও প্যাক কিনুন</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            </div>
        </MainLayout>
    );
}
