import React, { useEffect, useMemo, useState } from 'react';
import PaymentRedirectOverlay from '@/Components/PaymentRedirectOverlay';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import PaymentGatewaySelector, { buildGatewayOptions, GatewayId, resolveDefaultGateway } from '@/Components/PaymentGatewaySelector';
import { CheckCircle2, Sparkles, CreditCard, ShieldCheck, ArrowRight, Tag, X } from 'lucide-react';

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
    activeSubscription: { subscription_plan_id?: number; plan?: PlanItem; ends_at?: string } | null;
    walletBalance?: number;
}) {
    const { language } = useLanguage();
    const { auth, flash, platform_settings } = usePage().props as any;
    const isLoggedIn = Boolean(auth?.user);

    const gatewayOptions = useMemo(
        () =>
            buildGatewayOptions({
                platformSettings: platform_settings,
                includeWallet: isLoggedIn,
                walletBalance,
            }),
        [platform_settings, isLoggedIn, walletBalance]
    );
    const availableGateways = useMemo(() => gatewayOptions.filter((g) => g.enabled), [gatewayOptions]);

    const [gateway, setGateway] = useState<GatewayId>(() => resolveDefaultGateway(gatewayOptions));
    const [processingPlanId, setProcessingPlanId] = useState<number | null>(null);
    const [couponInput, setCouponInput] = useState('');
    const [couponChecking, setCouponChecking] = useState(false);
    const [couponError, setCouponError] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{
        code: string;
        discount_type: 'percent' | 'fixed';
        discount_value: number;
        max_discount: number | null;
        min_amount: number;
        message: string;
    } | null>(null);

    const couponsEnabled = platform_settings?.enable_coupons !== false;

    const getDiscountedPrice = (price: number): { finalPrice: number; saved: number } => {
        if (!appliedCoupon || price < appliedCoupon.min_amount) {
            return { finalPrice: price, saved: 0 };
        }
        let disc = appliedCoupon.discount_type === 'fixed'
            ? appliedCoupon.discount_value
            : Math.round(price * (appliedCoupon.discount_value / 100));
        if (appliedCoupon.max_discount && appliedCoupon.max_discount > 0) {
            disc = Math.min(disc, appliedCoupon.max_discount);
        }
        disc = Math.min(disc, Math.max(0, price - 1));
        return { finalPrice: Math.max(1, price - disc), saved: disc };
    };

    const handleApplyCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = couponInput.trim().toUpperCase();
        if (!code || couponChecking) return;
        setCouponChecking(true);
        setCouponError('');
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const samplePrice = plans.length > 0 ? Math.max(...plans.map((p) => Number(p.price) || 0), 100) : 100;
            const res = await fetch('/api/coupons/validate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({ code, amount: samplePrice, item_type: 'plan' }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.ok) {
                setAppliedCoupon(null);
                setCouponError(data?.message || 'কুপন কোডটি সঠিক নয়।');
                return;
            }
            setAppliedCoupon({
                code: data.code,
                discount_type: data.discount_type,
                discount_value: Number(data.discount_value || 0),
                max_discount: data.max_discount !== null ? Number(data.max_discount) : null,
                min_amount: Number(data.min_amount || 0),
                message: data.message,
            });
        } catch {
            setCouponError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
        } finally {
            setCouponChecking(false);
        }
    };

    useEffect(() => {
        if (availableGateways.length > 0 && !availableGateways.some((g) => g.id === gateway)) {
            setGateway(availableGateways[0].id);
        }
    }, [availableGateways, gateway]);

    const handleSubscribe = (planId: number) => {
        if (!isLoggedIn) {
            router.visit('/login?redirect=/pricing');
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
                coupon_code: appliedCoupon?.code || undefined,
            },
            {
                onFinish: () => setProcessingPlanId(null),
            }
        );
    };

    const gatewayBadgeText = availableGateways.map((g) => g.label.split(' ')[0]).join(' · ') || 'অনলাইন পেমেন্ট';

    return (
        <MainLayout>
            <Head title={language === 'bn' ? 'সহজ ও সাশ্রয়ী প্রাইসিং প্ল্যান | ATRBD' : 'Pricing & Plans | ATRBD'}>
                <link rel="dns-prefetch" href="https://payment.bkash.com" />
                <link rel="preconnect" href="https://payment.bkash.com" crossOrigin="anonymous" />
            </Head>
            <PaymentRedirectOverlay show={processingPlanId !== null} gateway={gateway} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
                <div className="text-center max-w-2xl mx-auto space-y-3">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-emerald-200 text-xs font-extrabold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{gatewayBadgeText}</span>
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
                        {language === 'bn' ? 'সহজ ও সাশ্রয়ী প্রাইসিং প্ল্যান' : 'Simple & Affordable Plans'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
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
                <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 rounded-[22px] border border-emerald-100 dark:border-slate-800 p-4 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 shadow-card">
                    <span className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5 shrink-0">
                        <CreditCard className="w-4 h-4 text-brand-600" /> পেমেন্ট মাধ্যম:
                    </span>
                    <PaymentGatewaySelector
                        options={gatewayOptions}
                        value={gateway}
                        onChange={setGateway}
                        variant="pills"
                    />
                </div>

                {/* Promo / Coupon Code Bar */}
                {couponsEnabled && (
                    <div className="max-w-xl mx-auto bg-white rounded-[22px] border border-emerald-100 p-4 shadow-card space-y-2">
                        <form onSubmit={handleApplyCoupon} className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-700 inline-flex items-center gap-1.5">
                                <Tag className="w-4 h-4 text-brand-600" /> প্রোমো / কুপন কোড:
                            </span>
                            <input
                                type="text"
                                value={couponInput}
                                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                placeholder="যেমন: EID25 বা ATR50"
                                className="flex-1 min-w-[150px] rounded-full border-slate-200 text-xs font-mono font-bold uppercase px-4 py-1.5"
                            />
                            <button
                                type="submit"
                                disabled={couponChecking || !couponInput.trim()}
                                className="px-4 py-1.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-xs disabled:opacity-50"
                            >
                                {couponChecking ? 'যাচাই হচ্ছে...' : 'প্রয়োগ করুন'}
                            </button>
                            {appliedCoupon && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAppliedCoupon(null);
                                        setCouponInput('');
                                        setCouponError('');
                                    }}
                                    className="p-1.5 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100"
                                    title="কুপন সরান"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </form>
                        {appliedCoupon && (
                            <p className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                                🎉 {appliedCoupon.code} সক্রিয় (
                                {appliedCoupon.discount_type === 'fixed'
                                    ? `৳${appliedCoupon.discount_value} ছাড়`
                                    : `${appliedCoupon.discount_value}% ছাড়`}
                                ) — নিচের প্ল্যানগুলোতে ছাড়ের দাম দেখুন!
                            </p>
                        )}
                        {couponError && <p className="text-xs font-bold text-rose-600">{couponError}</p>}
                    </div>
                )}

                {/* Plans Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {plans.map((plan) => {
                        const basePrice = Math.round(Number(plan.price));
                        const { finalPrice, saved } = getDiscountedPrice(basePrice);
                        const isCurrentPlan = Boolean(activeSubscription && Number(activeSubscription.subscription_plan_id) === Number(plan.id));
                        const endsAtMs = activeSubscription?.ends_at ? Date.parse(activeSubscription.ends_at) : 0;
                        const daysLeft = endsAtMs > 0 ? Math.ceil((endsAtMs - Date.now()) / (1000 * 60 * 60 * 24)) : 0;
                        const isLockedCurrent = isCurrentPlan && daysLeft > 3;
                        const isRenewableCurrent = isCurrentPlan && daysLeft <= 3;
                        const hasOtherActivePlan = Boolean(activeSubscription && !isCurrentPlan);
                        return (
                        <div
                            key={plan.id}
                            className={`bg-white rounded-[26px] p-6 border flex flex-col justify-between shadow-card transition-all hover:shadow-card-hover ${
                                isCurrentPlan
                                    ? 'border-emerald-500 ring-2 ring-emerald-500/25 relative'
                                    : plan.is_popular
                                        ? 'border-brand-600 ring-2 ring-brand-600/20 relative'
                                        : 'border-emerald-100'
                            }`}
                        >
                            <div className="space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-lg font-black text-slate-900">{plan.name_bn || plan.name}</h3>
                                    {isCurrentPlan ? (
                                        <span className="px-3 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                                            ✓ বর্তমান প্ল্যান
                                        </span>
                                    ) : plan.is_popular ? (
                                        <span className="px-3 py-0.5 rounded-full emerald-gradient text-white text-[10px] font-black">
                                            জনপ্রিয়
                                        </span>
                                    ) : null}
                                </div>
                                <div className="flex items-baseline flex-wrap gap-2">
                                    <div className="text-3xl font-black text-brand-700">
                                        ৳{Math.round(finalPrice)}
                                        <span className="text-xs font-bold text-slate-500 ml-1">/ {plan.duration_days} দিন</span>
                                    </div>
                                    {saved > 0 && (
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-sm font-bold text-slate-400 line-through">৳{basePrice}</span>
                                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">
                                                ৳{Math.round(saved)} ছাড়
                                            </span>
                                        </div>
                                    )}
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
                                disabled={isLockedCurrent || processingPlanId !== null || (isLoggedIn && availableGateways.length === 0)}
                                onClick={() => handleSubscribe(plan.id)}
                                className={`mt-6 w-full py-3 rounded-full text-xs font-extrabold transition-all disabled:opacity-70 ${
                                    isLockedCurrent
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 cursor-default'
                                        : plan.is_popular || isRenewableCurrent
                                            ? 'emerald-gradient text-white shadow-sm shadow-brand-600/20 hover:opacity-95'
                                            : 'bg-brand-50 hover:bg-brand-600 text-brand-700 hover:text-white border border-emerald-200'
                                }`}
                            >
                                {!isLoggedIn
                                    ? 'লগইন করে সাবস্ক্রাইব করুন'
                                    : isLockedCurrent
                                        ? `✓ সক্রিয় আছে (মেয়াদ: ${activeSubscription?.ends_at?.slice(0, 10) || ''})`
                                        : availableGateways.length === 0
                                            ? 'পেমেন্ট বর্তমানে বন্ধ'
                                            : processingPlanId === plan.id
                                                ? 'পেমেন্ট পেজে নেওয়া হচ্ছে...'
                                                : isRenewableCurrent
                                                    ? 'রিনিউ করুন (বাকি মেয়াদ ও ক্রেডিট যোগ হবে)'
                                                    : hasOtherActivePlan
                                                        ? 'প্ল্যান বদলান / আপগ্রেড করুন (ক্রেডিট যোগ হবে)'
                                                        : `${availableGateways.find((g) => g.id === gateway)?.label || gateway.toUpperCase()} দিয়ে সাবস্ক্রাইব করুন`}
                            </button>
                        </div>
                        );
                    })}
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
