import React, { useEffect, useMemo, useState } from 'react';
import PaymentRedirectOverlay from '@/Components/PaymentRedirectOverlay';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import PaymentGatewaySelector, { buildGatewayOptions, GatewayId, resolveDefaultGateway } from '@/Components/PaymentGatewaySelector';
import { Volume2, Video, ArrowLeft, Wallet, CreditCard, Sparkles } from 'lucide-react';

interface Props {
    kind: 'voice' | 'reel' | 'ai';
    walletBalance: number;
    remainingReels: number;
    remainingVoices: number;
    aiBonusCredits?: number;
    packPricing?: {
        voice_10: number;
        voice_20: number;
        voice_50: number;
        voice_unit_default: number;
        voice_unit_200: number;
        voice_unit_500: number;
        reel_10: number;
        reel_30: number;
        reel_100: number;
        reel_unit_default: number;
        ai_50?: number;
        ai_200?: number;
        ai_500?: number;
        ai_unit_default?: number;
    };
}

export default function BuyPack({ kind: initialKind, walletBalance, remainingReels, remainingVoices, aiBonusCredits = 0, packPricing }: Props) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const isLoggedIn = Boolean(auth?.user);
    const [kind, setKind] = useState<'voice' | 'reel' | 'ai'>(initialKind);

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
    const [customQty, setCustomQty] = useState<number>(100);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (availableGateways.length > 0 && !availableGateways.some((g) => g.id === gateway)) {
            setGateway(availableGateways[0].id);
        }
    }, [availableGateways, gateway]);

    const pp = {
        voice_10: 50,
        voice_20: 95,
        voice_50: 225,
        voice_unit_default: 4,
        voice_unit_200: 3.5,
        voice_unit_500: 3,
        reel_10: 49,
        reel_30: 129,
        reel_100: 349,
        reel_unit_default: 3.5,
        ai_50: 29,
        ai_200: 99,
        ai_500: 199,
        ai_unit_default: 0.45,
        ...(packPricing || {}),
    };

    const voicePacks = [
        { qty: 10, price: pp.voice_10, label: '১০টি AI কণ্ঠ', badge: 'স্টার্টার' },
        { qty: 20, price: pp.voice_20, label: '২০টি AI কণ্ঠ', badge: 'জনপ্রিয়' },
        { qty: 50, price: pp.voice_50, label: '৫০টি AI কণ্ঠ', badge: 'সাশ্রয়ী' },
    ];

    const reelPacks = [
        { qty: 10, price: pp.reel_10, label: '১০টি রিল ভিডিও', badge: 'বেসিক' },
        { qty: 30, price: pp.reel_30, label: '৩০টি রিল ভিডিও', badge: 'জনপ্রিয়' },
        { qty: 100, price: pp.reel_100, label: '১০০টি রিল ভিডিও', badge: 'প্রো প্যাক' },
    ];

    const aiPacks = [
        { qty: 50, price: pp.ai_50, label: '৫০টি AI ক্রেডিট', badge: 'স্টার্টার' },
        { qty: 200, price: pp.ai_200, label: '২০০টি AI ক্রেডিট', badge: 'জনপ্রিয়' },
        { qty: 500, price: pp.ai_500, label: '৫০০টি AI ক্রেডিট', badge: 'সুপার ভ্যালু' },
    ];

    const packs = kind === 'voice' ? voicePacks : (kind === 'reel' ? reelPacks : aiPacks);
    const customUnitRate =
        kind === 'voice'
            ? customQty >= 500
                ? pp.voice_unit_500
                : customQty >= 200
                    ? pp.voice_unit_200
                    : pp.voice_unit_default
            : kind === 'ai'
                ? pp.ai_unit_default
                : pp.reel_unit_default;

    const buy = (qty: number) => {
        if (!isLoggedIn) {
            router.visit(`/login?redirect=${encodeURIComponent(`/news-card/buy-pack?kind=${kind}`)}`);
            return;
        }
        if (availableGateways.length === 0) return;
        setProcessing(true);
        router.post(
            '/checkout',
            {
                item_type: kind === 'voice' ? 'voice_pack' : (kind === 'reel' ? 'reel_pack' : 'ai_pack'),
                quantity: qty,
                gateway,
            },
            {
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <MainLayout>
            <Head title="AI কণ্ঠ ও রিল ভিডিও প্যাক কিনুন">
                <link rel="dns-prefetch" href="https://payment.bkash.com" />
                <link rel="preconnect" href="https://payment.bkash.com" crossOrigin="anonymous" />
            </Head>
            <PaymentRedirectOverlay show={processing} gateway={gateway} />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
                    <ArrowLeft className="w-4 h-4" /> ড্যাশবোর্ডে ফিরুন
                </Link>

                {flash?.success && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold">
                        {flash.error}
                    </div>
                )}

                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                                <Sparkles className="w-6 h-6 text-brand-600" />
                                <span>রিল ভিডিও ও AI কণ্ঠ প্যাক</span>
                            </h1>
                            <p className="text-xs text-slate-500 mt-1">
                                বর্তমান ব্যালেন্স: রিল {remainingReels}টি · AI কণ্ঠ {remainingVoices}টি · AI বোনাস ক্রেডিট {aiBonusCredits}টি · ওয়ালেট ৳{Math.round(walletBalance)}
                            </p>
                        </div>

                        <div className="flex flex-wrap bg-slate-100 p-1 rounded-xl text-xs font-bold gap-1">
                            <button
                                type="button"
                                onClick={() => setKind('voice')}
                                className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 ${kind === 'voice' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                            >
                                <Volume2 className="w-4 h-4 text-purple-600" /> AI কণ্ঠ (৪৫ দিন)
                            </button>
                            <button
                                type="button"
                                onClick={() => setKind('reel')}
                                className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 ${kind === 'reel' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                            >
                                <Video className="w-4 h-4 text-rose-600" /> রিল ভিডিও (৯০ দিন)
                            </button>
                            <button
                                type="button"
                                onClick={() => setKind('ai')}
                                className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 ${kind === 'ai' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                            >
                                <Sparkles className="w-4 h-4 text-emerald-600" /> AI ক্রেডিট
                            </button>
                        </div>
                    </div>

                    {/* Payment Gateway */}
                    <div className="flex flex-wrap items-center gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                        <span className="font-bold text-slate-700 flex items-center gap-1 mr-1">
                            <CreditCard className="w-4 h-4 text-brand-600" /> পেমেন্ট:
                        </span>
                        <PaymentGatewaySelector
                            options={gatewayOptions}
                            value={gateway}
                            onChange={setGateway}
                            variant="pills"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        {packs.map((p) => (
                            <div key={p.qty} className="rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 hover:border-brand-400 transition-all">
                                <div>
                                    <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[10px] font-bold">{p.badge}</span>
                                    <h3 className="text-lg font-extrabold text-slate-900 mt-2">{p.label}</h3>
                                    <p className="text-2xl font-black text-slate-900 mt-1">৳{p.price}</p>
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        {kind === 'ai' ? 'মেয়াদ: আনলিমিটেড (ব্যবহৃত না হওয়া পর্যন্ত)' : `মেয়াদ: ${kind === 'voice' ? '৪৫ দিন' : '৯০ দিন'}`}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={processing}
                                    onClick={() => buy(p.qty)}
                                    className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-extrabold disabled:opacity-60"
                                >
                                    {processing ? 'অপেক্ষা করুন...' : 'এখনই কিনুন'}
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Custom Quantity */}
                    <div className="p-5 rounded-2xl bg-indigo-50/60 border border-indigo-200 flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1">
                            <h3 className="text-sm font-extrabold text-indigo-950">কাস্টম পরিমাণ (বাল্ক ছাড়)</h3>
                            <p className="text-xs text-indigo-700">১০০ / ২০০ / ৫০০+ ক্রেডিট নিলে প্রতি ক্রেডিট মাত্র ৳{customUnitRate}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <input
                                type="number"
                                min={10}
                                max={2000}
                                value={customQty}
                                onChange={(e) => setCustomQty(Math.max(10, Number(e.target.value || 100)))}
                                className="w-28 rounded-xl border-indigo-200 text-xs font-bold"
                            />
                            <button
                                type="button"
                                onClick={() => buy(customQty)}
                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5"
                            >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>কিনুন (৳{Math.round(customQty * customUnitRate)})</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
