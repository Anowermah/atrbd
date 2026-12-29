import React, { useState } from 'react';
import PaymentRedirectOverlay from '@/Components/PaymentRedirectOverlay';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import AdSlot from '@/Components/AdSlot';
import Breadcrumbs from '@/Components/Breadcrumbs';
import PaymentGatewaySelector, { buildGatewayOptions, GatewayId, resolveDefaultGateway } from '@/Components/PaymentGatewaySelector';
import { useLanguage } from '@/Context/LanguageContext';
import { profileHref } from '@/lib/profileUrl';
import { ArrowLeft, BadgeCheck, CheckCircle2, Download, FileCode, Lock, ShoppingCart, HardDrive } from 'lucide-react';

interface ResourceDetail {
    id: number;
    user_id?: number;
    title: string;
    title_bn?: string;
    slug: string;
    category: string;
    description?: string;
    preview_url?: string;
    file_format: string;
    file_size_kb: number;
    is_premium: boolean;
    price: string | number;
    downloads_count: number;
    created_at?: string;
    creator?: { id: number; name: string; username?: string | null; is_verified?: boolean } | null;
}

export default function ResourceShow({
    resource,
    relatedResources = [],
    hasPurchased = false,
    enabledGateways = { bkash: true, wallet: true },
}: {
    resource: ResourceDetail;
    relatedResources?: ResourceDetail[];
    hasPurchased?: boolean;
    enabledGateways?: Record<string, boolean>;
}) {
    const { auth, flash, platform_settings } = usePage().props as any;
    const { language } = useLanguage();
    const currentUser = auth?.user;
    const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
    const unlocked =
        !resource.is_premium ||
        Number(resource.price || 0) <= 0 ||
        Boolean(hasPurchased) ||
        Boolean(isAdmin) ||
        (currentUser && Number(currentUser.id) === Number(resource.user_id));

    const gatewayOptions = buildGatewayOptions({
        platformSettings: platform_settings,
        enabledOverrides: enabledGateways,
        includeWallet: Boolean(currentUser),
        walletBalance: Number(currentUser?.wallet_balance || 0),
    });
    const enabledGatewaysList = gatewayOptions.filter((g) => g.enabled);
    const [selectedGateway, setSelectedGateway] = useState<GatewayId>(() => resolveDefaultGateway(gatewayOptions));
    const [showCheckout, setShowCheckout] = useState(false);
    const [checkingOut, setCheckingOut] = useState(false);

    const displayTitle = resource.title_bn || resource.title;
    const metaDesc =
        resource.description?.trim() ||
        `${displayTitle} — ${resource.category} (${resource.file_format}) ডিজাইন রিসোর্স ডাউনলোড করুন ATRBD থেকে।`;
    const canonical =
        typeof window !== 'undefined' ? `${window.location.origin}/design-resources/${resource.slug}` : `/design-resources/${resource.slug}`;

    const handlePurchase = () => {
        if (!currentUser) {
            router.visit(`/login?redirect=/design-resources/${resource.slug}`);
            return;
        }
        if (enabledGatewaysList.length === 0) return;
        setCheckingOut(true);
        router.post(
            '/checkout',
            {
                item_type: 'resource',
                item_id: resource.id,
                gateway: selectedGateway,
            },
            {
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    toast.error(first ? String(first) : 'পেমেন্ট শুরু করা যায়নি। আবার চেষ্টা করুন।');
                },
                onFinish: () => setCheckingOut(false),
            }
        );
    };

    return (
        <MainLayout>
            <Head>
                <title>{`${displayTitle} (${resource.file_format}) | ATRBD`}</title>
                <meta head-key="description" name="description" content={metaDesc} />
                <link head-key="canonical" rel="canonical" href={canonical} />
                <link rel="dns-prefetch" href="https://payment.bkash.com" />
                <link rel="preconnect" href="https://payment.bkash.com" crossOrigin="anonymous" />
                <meta head-key="og:title" property="og:title" content={`${displayTitle} | ATRBD`} />
                <meta head-key="og:description" property="og:description" content={metaDesc} />
                <meta head-key="og:url" property="og:url" content={canonical} />
            </Head>

            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
                <PaymentRedirectOverlay show={checkingOut} gateway={selectedGateway} />
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Breadcrumbs
                        items={[
                            { label: language === 'bn' ? 'হোম' : 'Home', href: '/' },
                            { label: language === 'bn' ? 'ডিজাইন রিসোর্স' : 'Design Resources', href: '/design-resources' },
                            { label: displayTitle },
                        ]}
                    />
                    <Link
                        href="/design-resources"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'সব রিসোর্স দেখুন' : 'All Resources'}</span>
                    </Link>
                </div>

                {flash?.error && (
                    <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                        {flash.error}
                    </div>
                )}
                {flash?.success && (
                    <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                        {flash.success}
                    </div>
                )}

                <div className="bg-white rounded-3xl border border-emerald-100 shadow-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-6">
                        <div className="aspect-[16/11] rounded-2xl bg-brand-50/50 border border-emerald-100 overflow-hidden flex items-center justify-center p-6">
                            <img
                                src={resource.preview_url || '/storage/frames/bangladesh-independence.png'}
                                alt={displayTitle}
                                className="w-full h-full object-contain drop-shadow-sm"
                            />
                        </div>
                    </div>

                    <div className="lg:col-span-6 space-y-5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold uppercase border border-emerald-100">
                                {resource.category}
                            </span>
                            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold uppercase inline-flex items-center gap-1">
                                <FileCode className="w-3.5 h-3.5" />
                                {resource.file_format}
                            </span>
                            {resource.is_premium ? (
                                <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1">
                                    {unlocked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                                    {unlocked ? 'আনলকড' : `PRO ৳${Math.round(Number(resource.price))}`}
                                </span>
                            ) : (
                                <span className="px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-black">
                                    FREE
                                </span>
                            )}
                        </div>

                        <div>
                            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">{displayTitle}</h1>
                            {resource.title_bn && resource.title && resource.title_bn !== resource.title && (
                                <p className="text-sm text-slate-500 font-semibold mt-1">{resource.title}</p>
                            )}
                        </div>

                        <p className="text-sm text-slate-600 leading-relaxed">{metaDesc}</p>

                        <div className="flex flex-wrap gap-4 text-xs text-slate-600 font-semibold py-3 border-y border-emerald-50">
                            <span className="inline-flex items-center gap-1.5">
                                <HardDrive className="w-4 h-4 text-brand-600" />
                                {resource.file_size_kb} KB
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Download className="w-4 h-4 text-brand-600" />
                                {resource.downloads_count} ডাউনলোড
                            </span>
                            {resource.creator && (
                                <span className="inline-flex items-center gap-1">
                                    ক্রিয়েটর:{' '}
                                    {profileHref(resource.creator) ? (
                                        <Link href={profileHref(resource.creator)!} className="font-extrabold text-brand-700 hover:underline">
                                            {resource.creator.name}
                                        </Link>
                                    ) : (
                                        <strong className="text-slate-900">{resource.creator.name}</strong>
                                    )}
                                    {resource.creator.is_verified && <BadgeCheck className="w-4 h-4 text-emerald-600" />}
                                </span>
                            )}
                        </div>

                        {unlocked ? (
                            <a
                                href={`/design-resources/${resource.id}/download`}
                                className="w-full py-3.5 rounded-full emerald-gradient hover:opacity-95 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
                            >
                                <Download className="w-4 h-4" />
                                <span>ডাউনলোড করুন ({resource.file_format})</span>
                            </a>
                        ) : !showCheckout ? (
                            <button
                                type="button"
                                onClick={() => {
                                    if (!currentUser) {
                                        router.visit(`/login?redirect=/design-resources/${resource.slug}`);
                                        return;
                                    }
                                    setShowCheckout(true);
                                }}
                                className="w-full py-3.5 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-950 text-sm font-black flex items-center justify-center gap-2 shadow-sm"
                            >
                                <ShoppingCart className="w-4 h-4" />
                                <span>কিনুন ও আনলক করুন (৳{Math.round(Number(resource.price))})</span>
                            </button>
                        ) : (
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                                <PaymentGatewaySelector
                                    options={gatewayOptions}
                                    value={selectedGateway}
                                    onChange={setSelectedGateway}
                                    variant="list"
                                />
                                <div className="flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowCheckout(false)}
                                        className="px-4 py-2 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                                    >
                                        বাতিল
                                    </button>
                                    <button
                                        type="button"
                                        disabled={checkingOut || enabledGatewaysList.length === 0}
                                        onClick={handlePurchase}
                                        className="px-5 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold disabled:opacity-60"
                                    >
                                        {checkingOut ? 'প্রসেস হচ্ছে...' : `৳${Math.round(Number(resource.price))} পরিশোধ করুন`}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {relatedResources.length > 0 && (
                    <section className="space-y-4 pt-2">
                        <h2 className="text-lg font-black text-slate-900">
                            {language === 'bn' ? 'একই ক্যাটাগরির আরও রিসোর্স' : 'Related Design Resources'}
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {relatedResources.map((item) => (
                                <Link
                                    key={item.id}
                                    href={`/design-resources/${item.slug}`}
                                    className="bg-white rounded-2xl border border-emerald-100 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                                >
                                    <div className="aspect-[16/10] bg-brand-50/40 p-3 flex items-center justify-center">
                                        <img
                                            src={item.preview_url || '/storage/frames/bangladesh-independence.png'}
                                            alt={item.title_bn || item.title}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-full object-contain"
                                        />
                                    </div>
                                    <div className="p-3">
                                        <h3 className="text-xs font-black text-slate-900 truncate">{item.title_bn || item.title}</h3>
                                        <p className="text-[11px] text-slate-500 mt-0.5 uppercase">
                                            {item.file_format} · {item.is_premium ? `PRO ৳${Math.round(Number(item.price))}` : 'FREE'}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
                <AdSlot slot="resources_hub" className="my-2" />
            </div>
        </MainLayout>
    );
}
