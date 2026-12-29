import React, { Suspense, lazy, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import MobileBottomNav from '@/Components/MobileBottomNav';
import AdSlot from '@/Components/AdSlot';
import ProfileCompletionBanner from '@/Components/ProfileCompletionBanner';
import { Megaphone, ShieldAlert, X } from 'lucide-react';

// Lazy-load non-critical floating widgets so initial page render stays ultra-fast
const AiChatWidget = lazy(() => import('@/Components/AiChatWidget'));
const AdPopupModal = lazy(() => import('@/Components/AdPopupModal'));
const StickyFooterAd = lazy(() => import('@/Components/StickyFooterAd'));
const PwaInstallBanner = lazy(() => import('@/Components/PwaInstallBanner'));
const GoogleOneTap = lazy(() => import('@/Components/GoogleOneTap'));

interface MainLayoutProps {
    children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
    const { auth, platform_settings } = usePage().props as any;
    const { url } = usePage();
    const [bannerDismissed, setBannerDismissed] = useState(false);

    const isMaintenance = Boolean(platform_settings?.maintenance_mode);
    const isAdmin = auth?.user?.role === 'admin' || auth?.user?.role === 'super_admin';
    const isImpersonating = Boolean(auth?.impersonating);
    const hasAnnouncement = platform_settings?.announcement_enabled && platform_settings?.announcement_text && !bannerDismissed;
    const isAiStudioPage = url.startsWith('/ai-studio');
    const isEditorPage = url.includes('/editor');
    const isBgRemoverPage = url.startsWith('/remove-bg');

    return (
        <div className="min-h-screen flex flex-col bg-mint-dots font-sans antialiased text-[#0f172a] dark:text-slate-100 w-full max-w-full min-w-0 overflow-x-clip">
            {/* Non-sticky Top Strips (keeps mobile scrolled viewport roomy) */}
            {isImpersonating && (
                <div className="bg-amber-500 text-slate-950 px-3 sm:px-6 py-2 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 z-50">
                    <div className="flex items-center gap-2 min-w-0">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                            Impersonating: {auth?.user?.name || auth?.user?.email}
                        </span>
                    </div>
                    <Link
                        href="/stop-impersonating"
                        method="post"
                        as="button"
                        className="px-3 py-1 rounded-full bg-slate-950 text-white hover:bg-slate-800 text-[11px] font-extrabold shrink-0 transition-colors"
                    >
                        Back to Super Admin
                    </Link>
                </div>
            )}
            {isMaintenance && isAdmin && (
                <div className="bg-amber-400 text-slate-950 text-xs font-extrabold px-4 py-1.5 text-center">
                    ⚠️ Maintenance Mode চালু আছে — সাধারণ ভিজিটররা সাইট দেখতে পাচ্ছেন না (শুধু অ্যাডমিন প্রিভিউ)।
                </div>
            )}
            {hasAnnouncement && (
                <aside
                    aria-label="Announcement"
                    className="bg-gradient-to-r from-[#0a6b0a] via-[#065f46] to-[#047857] text-white text-xs font-semibold px-4 py-2 flex items-center justify-between shadow-xs"
                >
                    <div className="flex-1 flex items-center justify-center gap-2 text-center">
                        <Megaphone className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                        <span>{platform_settings.announcement_text}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setBannerDismissed(true)}
                        className="p-1 hover:bg-white/20 rounded-md transition-colors shrink-0 ml-2"
                        title="Dismiss announcement"
                        aria-label="Dismiss announcement"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </aside>
            )}

            {/* Sticky Navigation Bar Only */}
            <div className="sticky top-0 z-40 w-full shrink-0">
                <Navbar />
            </div>

            {/* Top Header Ad Placement */}
            {!isAiStudioPage && !isEditorPage && !isBgRemoverPage && (
                <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <AdSlot slot="header_top" className="my-2" />
                </div>
            )}

            <main className="flex-1 w-full max-w-full min-w-0">
                <ProfileCompletionBanner />
                {children}
            </main>
            <Footer />
            <MobileBottomNav />

            <Suspense fallback={null}>
                {!isAiStudioPage && !isEditorPage && !isBgRemoverPage && <AiChatWidget />}

                {/* Interstitial Popup & Sticky Footer Floating Ads */}
                {!isEditorPage && !isBgRemoverPage && (
                    <>
                        <AdPopupModal />
                        <StickyFooterAd />
                    </>
                )}

                {/* PWA Install & Offline Banner */}
                <PwaInstallBanner />
                <GoogleOneTap />
            </Suspense>
        </div>
    );
}
