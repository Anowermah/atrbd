import React, { useMemo } from 'react';
import { Link, usePage } from '@inertiajs/react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import { useLanguage } from '@/Context/LanguageContext';
import { resolveNavFeatures } from '@/lib/navigation';
import { Heart, ShieldCheck, MapPin, Phone, Mail } from 'lucide-react';

export default function Footer() {
    const { platform_settings } = (usePage?.()?.props || {}) as any;
    const { language, setLanguage, t } = useLanguage();
    const isBn = language === 'bn';
    const features = useMemo(() => resolveNavFeatures(platform_settings), [platform_settings]);

    const siteName = platform_settings?.site_name || 'ATRBD';
    const contactEmail = platform_settings?.contact_email || 'info@atrbd.com';
    const contactPhone = platform_settings?.contact_phone || '+880 1777-028791';
    const contactAddress =
        platform_settings?.contact_address ||
        'শিলন্দা, শিয়ালকোল, সিরাজগঞ্জ (Shilonda, Shialkol, Sirajganj, Bangladesh)';
    const siteTagline = isBn
        ? (platform_settings?.site_tagline_bn || 'তৈরি করুন • সাজান • উদযাপন করুন')
        : (platform_settings?.site_tagline || 'Create • Customize • Celebrate');

    const footerText = platform_settings?.footer_text || `${siteName}. ${t('allRightsReserved') || 'All rights reserved.'}`;

    const whatsappRaw = platform_settings?.social_whatsapp;
    const whatsappUrl = whatsappRaw
        ? (whatsappRaw.startsWith('http') ? whatsappRaw : `https://wa.me/${whatsappRaw.replace(/[^0-9]/g, '')}`)
        : null;
    const telegramRaw = platform_settings?.social_telegram;
    const telegramUrl = telegramRaw
        ? (telegramRaw.startsWith('http') ? telegramRaw : `https://t.me/${telegramRaw.replace(/^@/, '')}`)
        : null;

    // Active payment badges matching Super Admin switches
    const paymentBadges: { id: string; label: string; color: string }[] = [];
    if (platform_settings?.bkash_enabled !== false) {
        paymentBadges.push({ id: 'bkash', label: 'bKash', color: 'bg-[#E2136E] text-white' });
    }
    if (Boolean(platform_settings?.nagad_enabled)) {
        paymentBadges.push({ id: 'nagad', label: 'Nagad', color: 'bg-[#F7941D] text-white' });
    }
    if (Boolean(platform_settings?.rocket_enabled)) {
        paymentBadges.push({ id: 'rocket', label: 'Rocket', color: 'bg-[#8C3494] text-white' });
    }
    if (Boolean(platform_settings?.sslcommerz_enabled)) {
        paymentBadges.push({ id: 'ssl', label: 'SSLCommerz / Cards', color: 'bg-sky-600 text-white' });
    }
    if (platform_settings?.wallet_payment_enabled !== false) {
        paymentBadges.push({ id: 'wallet', label: isBn ? 'ওয়ালেট' : 'Wallet', color: 'bg-emerald-600 text-white' });
    }

    const socialLinks = (
        <>
            {platform_settings?.social_facebook && (
                <a href={platform_settings.social_facebook} target="_blank" rel="noreferrer noopener" aria-label="Facebook" title="Facebook" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
                </a>
            )}
            {platform_settings?.social_twitter && (
                <a href={platform_settings.social_twitter} target="_blank" rel="noreferrer noopener" aria-label="X (Twitter)" title="X" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                </a>
            )}
            {platform_settings?.social_instagram && (
                <a href={platform_settings.social_instagram} target="_blank" rel="noreferrer noopener" aria-label="Instagram" title="Instagram" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                </a>
            )}
            {platform_settings?.social_youtube && (
                <a href={platform_settings.social_youtube} target="_blank" rel="noreferrer noopener" aria-label="YouTube" title="YouTube" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" /></svg>
                </a>
            )}
            {platform_settings?.social_linkedin && (
                <a href={platform_settings.social_linkedin} target="_blank" rel="noreferrer noopener" aria-label="LinkedIn" title="LinkedIn" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" /></svg>
                </a>
            )}
            {telegramUrl && (
                <a href={telegramUrl} target="_blank" rel="noreferrer noopener" aria-label="Telegram" title="Telegram" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" /></svg>
                </a>
            )}
            {whatsappUrl && (
                <a href={whatsappUrl} target="_blank" rel="noreferrer noopener" aria-label="WhatsApp" title="WhatsApp" className="w-9 h-9 rounded-full bg-white/10 hover:bg-emerald-500 border border-white/15 flex items-center justify-center text-white transition-all hover:scale-105">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm.01 1.67c2.2 0 4.26.86 5.82 2.42a8.19 8.19 0 0 1 2.41 5.82c0 4.54-3.7 8.24-8.24 8.24-1.42 0-2.82-.37-4.06-1.07l-.29-.17-3.02.79.81-2.94-.19-.3A8.2 8.2 0 0 1 3.8 11.91c0-4.54 3.7-8.24 8.25-8.24z" /></svg>
                </a>
            )}
        </>
    );

    return (
        <footer className="bg-gradient-to-b from-[#064e3b] via-[#022c22] to-[#011510] text-emerald-100 mt-10 sm:mt-16 w-full border-t border-emerald-800/60">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">

                {/* 1. MOBILE MINIMAL FLAT FOOTER (includes legal, social & payment badges) */}
                <div className="block sm:hidden py-7 pb-24 text-center space-y-4">
                    <div className="flex flex-col items-center justify-center space-y-1">
                        <ApplicationLogo size="sm" showTagline={false} inverted={true} />
                        <p className="text-xs font-medium text-emerald-200/80">{siteTagline}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-bold text-emerald-100">
                        <Link href="/explore" className="hover:text-white">{t('explore')}</Link>
                        {features.isNewsCardEnabled && (
                            <Link href="/news-card" className="hover:text-white">{isBn ? 'নিউজ কার্ড' : 'News Card'}</Link>
                        )}
                        {features.isUtilityToolsEnabled && (
                            <Link href="/tools" className="hover:text-white">{isBn ? 'টুলস' : 'Tools'}</Link>
                        )}
                        <Link href="/pricing" className="hover:text-white">{isBn ? 'প্রাইসিং' : 'Pricing'}</Link>
                        <Link href="/contact" className="hover:text-white">{t('contactUs')}</Link>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-emerald-200/80">
                        <Link href="/about" className="hover:text-white">{t('aboutUs')}</Link>
                        <Link href="/privacy" className="hover:text-white">{t('privacyPolicy')}</Link>
                        <Link href="/terms" className="hover:text-white">{t('termsOfService')}</Link>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2">
                        {socialLinks}
                    </div>

                    {paymentBadges.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                                <ShieldCheck className="w-3 h-3" />
                                {isBn ? 'নিরাপদ পেমেন্ট:' : 'Payments:'}
                            </span>
                            {paymentBadges.map((b) => (
                                <span key={b.id} className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${b.color}`}>
                                    {b.label}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="text-xs text-emerald-200/90 space-y-1 pt-3 border-t border-emerald-800/70">
                        <p>
                            <a href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`} className="hover:text-white">{contactPhone}</a>
                            {' · '}
                            <a href={`mailto:${contactEmail}`} className="hover:text-white">{contactEmail}</a>
                        </p>
                        <p className="text-[11px] text-emerald-300/75">
                            © {new Date().getFullYear()} {siteName}. {t('allRightsReserved') || 'All rights reserved.'}
                        </p>
                    </div>
                </div>

                {/* 2. TABLET & DESKTOP DARK-FOREST 4-COLUMN FOOTER */}
                <div className="hidden sm:block pt-14 pb-24 lg:pb-20">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 pb-10 border-b border-emerald-800/60">
                        {/* Brand & Socials */}
                        <div className="lg:col-span-5 space-y-4">
                            <ApplicationLogo size="md" showTagline={true} inverted={true} />

                            <p className="text-xs sm:text-sm text-emerald-100/80 max-w-md leading-relaxed break-words">
                                {t('footerAbout')}
                            </p>

                            <div className="space-y-1.5 text-xs text-emerald-100/85 pt-1">
                                <div className="flex items-start gap-2">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                                    <span>{contactAddress}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                    <a href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                                        <Phone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                                        <span>{contactPhone}</span>
                                    </a>
                                    <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                                        <Mail className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                                        <span>{contactEmail}</span>
                                    </a>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                {socialLinks}
                            </div>
                        </div>

                        {/* 3 Responsive Link Columns (2 cols on sm, 3 cols on md+) */}
                        <div className="lg:col-span-7 grid grid-cols-2 md:grid-cols-3 gap-8">
                            <div className="space-y-3">
                                <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">{t('explore')}</h4>
                                <ul className="space-y-2 text-xs sm:text-sm text-emerald-200/80 font-medium">
                                    <li><Link href="/explore" className="hover:text-white transition-colors">{t('exploreCampaigns')}</Link></li>
                                    <li><Link href="/trending" className="hover:text-white transition-colors">{t('trending')}</Link></li>
                                    <li><Link href="/categories" className="hover:text-white transition-colors">{t('categories')}</Link></li>
                                    {features.isAiEnabled && (
                                        <li><Link href="/ai-studio" className="hover:text-white transition-colors">{isBn ? 'AI স্টুডিও' : 'AI Studio'}</Link></li>
                                    )}
                                    {features.isBgRemovalEnabled && (
                                        <li><Link href="/remove-bg" className="hover:text-white transition-colors">{isBn ? 'ব্যাকগ্রাউন্ড রিমুভার' : 'BG Remover'}</Link></li>
                                    )}
                                    {features.isNewsCardEnabled && (
                                        <>
                                            <li><Link href="/news-card" className="hover:text-white transition-colors">{isBn ? 'নিউজ কার্ড মেকার' : 'News Card Maker'}</Link></li>
                                            <li><Link href="/news-card/video" className="hover:text-white transition-colors">{isBn ? 'রিল ভিডিও মেকার' : 'Reel Video Maker'}</Link></li>
                                        </>
                                    )}
                                    {features.isDailyCardEnabled && (
                                        <li><Link href="/daily-card" className="hover:text-white transition-colors">{isBn ? 'ডেইলি রেডি কার্ড' : 'Daily Ready Cards'}</Link></li>
                                    )}
                                    {features.isResourcesEnabled && (
                                        <li><Link href="/design-resources" className="hover:text-white transition-colors">{isBn ? 'রিসোর্স হাব' : 'Design Resources'}</Link></li>
                                    )}
                                </ul>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">{t('quickLinks')}</h4>
                                <ul className="space-y-2 text-xs sm:text-sm text-emerald-200/80 font-medium">
                                    <li><Link href="/monitor" className="hover:text-white transition-colors">{isBn ? 'নিউজরুম লাইভ মনিটর' : 'Live Newsroom Monitor'}</Link></li>
                                    <li><Link href="/bulk-studio" className="hover:text-white transition-colors">{isBn ? 'বাল্ক সার্টিফিকেট / আইডি' : 'Bulk Studio'}</Link></li>
                                    {features.isUtilityToolsEnabled && (
                                        <li><Link href="/tools" className="hover:text-white transition-colors">{isBn ? 'ফ্রি ইউটিলিটি টুলস' : 'Free Utility Tools'}</Link></li>
                                    )}
                                    <li><Link href="/checker" className="hover:text-white transition-colors">{isBn ? 'ফ্রি নিউজ সাইট চেকার' : 'Free News Site Checker'}</Link></li>
                                    <li><Link href="/bots" className="hover:text-white transition-colors">{isBn ? 'Telegram ও WhatsApp বট' : 'Telegram & WhatsApp Bots'}</Link></li>
                                    <li><Link href="/ai-voice" className="hover:text-white transition-colors">{isBn ? 'বাংলা AI ভয়েস স্টুডিও' : 'Bangla AI Voice Studio'}</Link></li>
                                    <li><Link href="/social-automation" className="hover:text-white transition-colors">{isBn ? 'সোশ্যাল অটো-পোস্ট' : 'Social Auto-Post'}</Link></li>
                                    <li><Link href="/creators" className="hover:text-white transition-colors">{isBn ? 'ক্রিয়েটর লিডারবোর্ড' : 'Creators Leaderboard'}</Link></li>
                                    {features.isPollsEnabled && (
                                        <li><Link href="/polls" className="hover:text-white transition-colors">{isBn ? 'পাবলিক পোল' : 'Public Polls'}</Link></li>
                                    )}
                                    {features.isTutorialsEnabled && (
                                        <li><Link href="/tutorials" className="hover:text-white transition-colors">{isBn ? 'টিউটোরিয়াল ভিডিও' : 'Tutorial Videos'}</Link></li>
                                    )}
                                    <li><Link href="/pricing" className="hover:text-white transition-colors">{isBn ? 'প্রাইসিং ও প্যাকেজ' : 'Pricing Plans'}</Link></li>
                                    <li><Link href="/dashboard" className="hover:text-white transition-colors">{t('dashboard')}</Link></li>
                                </ul>
                            </div>

                            <div className="space-y-3 col-span-2 md:col-span-1">
                                <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">{t('legal')}</h4>
                                <ul className="space-y-2 text-xs sm:text-sm text-emerald-200/80 font-medium">
                                    <li><Link href="/about" className="hover:text-white transition-colors">{t('aboutUs')}</Link></li>
                                    <li><Link href="/how-it-works" className="hover:text-white transition-colors">{t('howItWorks')}</Link></li>
                                    <li><Link href="/contact" className="hover:text-white transition-colors">{t('contactUs')}</Link></li>
                                    <li><Link href="/privacy" className="hover:text-white transition-colors">{t('privacyPolicy')}</Link></li>
                                    <li><Link href="/terms" className="hover:text-white transition-colors">{t('termsOfService')}</Link></li>
                                </ul>

                                <div className="pt-3">
                                    <span className="text-[10px] font-bold text-emerald-300/75 uppercase tracking-wider block mb-1.5">
                                        {isBn ? 'ভাষা নির্বাচন' : 'Language'}
                                    </span>
                                    <div className="inline-flex rounded-full border border-emerald-700/80 p-0.5 bg-white/10 text-xs font-bold">
                                        <button
                                            type="button"
                                            onClick={() => setLanguage('bn')}
                                            aria-pressed={isBn}
                                            className={`px-3 py-1 rounded-full text-[11px] transition-all ${
                                                isBn ? 'bg-white text-emerald-950 font-black' : 'text-emerald-200 hover:text-white'
                                            }`}
                                        >
                                            বাংলা
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setLanguage('en')}
                                            aria-pressed={!isBn}
                                            className={`px-3 py-1 rounded-full text-[11px] transition-all ${
                                                !isBn ? 'bg-white text-emerald-950 font-black' : 'text-emerald-200 hover:text-white'
                                            }`}
                                        >
                                            English
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Payment Strip & Copyright */}
                    <div className="pt-7 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-emerald-200/75">
                        <p className="break-words">© {new Date().getFullYear()} {footerText}</p>

                        {paymentBadges.length > 0 && (
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    {isBn ? 'নিরাপদ পেমেন্ট:' : 'Secure Payments:'}
                                </span>
                                {paymentBadges.map((b) => (
                                    <span key={b.id} className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold shadow-xs ${b.color}`}>
                                        {b.label}
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center gap-1.5 text-emerald-300/75 text-[11px]">
                            <span>{isBn ? 'বাংলাদেশে ভালোবাসা দিয়ে তৈরি' : 'Made with'}</span>
                            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400 shrink-0" />
                            {!isBn && <span>in Bangladesh</span>}
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    );
}
