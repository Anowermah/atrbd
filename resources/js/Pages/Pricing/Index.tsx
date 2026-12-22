import React, { useEffect, useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { CheckCircle2, Sparkles, CreditCard, ShieldCheck } from 'lucide-react';

interface PlanItem {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    billing_cycle: string;
    duration_days: number;
    price: string | number;
    features: string[];
    is_popular: boolean;
}

export default function PricingIndex({
    plans,
    activeSubscription,
}: {
    plans: PlanItem[];
    activeSubscription: { plan?: PlanItem; ends_at?: string } | null;
}) {
    const { language } = useLanguage();
    const { flash, platform_settings } = usePage().props as any;

    const availableGateways = useMemo(() => {
        const list: { id: 'bkash' | 'nagad' | 'rocket' | 'sslcommerz'; label: string }[] = [];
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
        return list;
    }, [platform_settings]);

    const [gateway, setGateway] = useState<'bkash' | 'nagad' | 'rocket' | 'sslcommerz'>(
        () => availableGateways[0]?.id || 'bkash'
    );
    const [processingPlanId, setProcessingPlanId] = useState<number | null>(null);

    useEffect(() => {
        if (availableGateways.length > 0 && !availableGateways.some((g) => g.id === gateway)) {
            setGateway(availableGateways[0].id);
        }
    }, [availableGateways, gateway]);

    const handleSubscribe = (planId: number) => {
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

    const gatewayBadgeText = availableGateways.map((g) => g.label).join(' · ') || 'অনলাইন পেমেন্ট';

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'প্রাইসিং ও সাবস্ক্রিপশন' : 'Pricing & Plans'} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
                <div className="text-center max-w-2xl mx-auto space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-extrabold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{gatewayBadgeText}</span>
                    </span>
                    <h1 className="text-3xl font-extrabold text-slate-900">
                        {language === 'bn' ? 'সহজ ও সাশ্রয়ী প্রাইসিং প্ল্যান' : 'Simple & Affordable Plans'}
                    </h1>
                    <p className="text-sm text-slate-500">
                        {language === 'bn' ? 'ওয়াটারমার্ক-মুক্ত নিউজ কার্ড, ৬৪ জেলার ডেইলি কার্ড, রিল ভিডিও ও সব PRO রিসোর্স আনলক করুন।' : 'Unlock watermark-free cards, 64-district daily cards, Reel videos & all PRO resources.'}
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
                    <div className="max-w-xl mx-auto p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between">
                        <span>সক্রিয় প্ল্যান: {activeSubscription.plan?.name_bn || activeSubscription.plan?.name}</span>
                        <span>মেয়াদ: {activeSubscription.ends_at?.slice(0, 10)}</span>
                    </div>
                )}

                {/* Gateway Selector */}
                <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-center gap-2 shadow-2xs">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1 mr-2">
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
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border ${
                                    gateway === g.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                            >
                                {g.label}
                            </button>
                        ))
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {plans.map((plan) => (
                        <div
                            key={plan.id}
                            className={`bg-white rounded-3xl p-6 border flex flex-col justify-between shadow-xs ${
                                plan.is_popular ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-slate-200'
                            }`}
                        >
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-extrabold text-slate-900">{plan.name_bn || plan.name}</h3>
                                    {plan.is_popular && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-bold">জনপ্রিয়</span>
                                    )}
                                </div>
                                <div className="text-3xl font-black text-slate-900">
                                    ৳{Math.round(Number(plan.price))}
                                    <span className="text-xs font-semibold text-slate-500 ml-1">/ {plan.duration_days} দিন</span>
                                </div>
                                <ul className="space-y-2 pt-2">
                                    {(plan.features || []).map((f, i) => (
                                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700 font-medium">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                            <span>{f}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <button
                                type="button"
                                disabled={processingPlanId !== null || availableGateways.length === 0}
                                onClick={() => handleSubscribe(plan.id)}
                                className={`mt-6 w-full py-3 rounded-xl text-xs font-extrabold transition-all disabled:opacity-60 ${
                                    plan.is_popular ? 'bg-brand-600 hover:bg-brand-700 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'
                                }`}
                            >
                                {availableGateways.length === 0
                                    ? 'পেমেন্ট বর্তমানে বন্ধ'
                                    : processingPlanId === plan.id
                                        ? 'পেমেন্ট পেজে নেওয়া হচ্ছে...'
                                        : `${availableGateways.find((g) => g.id === gateway)?.label || gateway.toUpperCase()} দিয়ে সাবস্ক্রাইব করুন`}
                            </button>
                        </div>
                    ))}
                </div>

                {availableGateways.length > 0 && (
                    <div className="text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>নিরাপদ অনলাইন পেমেন্ট — {gatewayBadgeText}</span>
                    </div>
                )}
            </div>
        </MainLayout>
    );
}
