import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import { LayoutDashboard, PlusCircle, Image, Bookmark, Settings, Wallet, ShoppingBag, Users, Bell, Sparkles, LifeBuoy, Share2 } from 'lucide-react';

export default function DashboardNav() {
    const { url, props } = usePage();
    const { language, t } = useLanguage();
    const unreadNotifs = Number((props as any)?.notifications_summary?.unreadCount || 0);

    const links = [
        { href: '/dashboard', label: t('dashboard'), icon: LayoutDashboard, exact: true },
        { href: '/creator/studio', label: language === 'bn' ? 'ক্রিয়েটর স্টুডিও' : 'Creator Studio', icon: Sparkles },
        { href: '/social-automation', label: language === 'bn' ? 'অটো-পোস্ট (FB/Reels)' : 'Auto-Post', icon: Share2 },
        { href: '/dashboard/campaigns', label: t('myCampaigns'), icon: PlusCircle },
        { href: '/dashboard/photos', label: t('myPhotos'), icon: Image },
        { href: '/dashboard/saved', label: t('savedCampaigns'), icon: Bookmark },
        { href: '/dashboard/purchased', label: language === 'bn' ? 'কেনা আইটেম' : 'Purchased', icon: ShoppingBag },
        { href: '/dashboard/transactions', label: language === 'bn' ? 'লেনদেন' : 'Transactions', icon: Wallet },
        { href: '/refer', label: language === 'bn' ? 'রেফার ও আয়' : 'Refer & Earn', icon: Users },
        { href: '/dashboard/support', label: language === 'bn' ? 'সাপোর্ট টিকিট' : 'Support', icon: LifeBuoy },
        { href: '/notifications', label: language === 'bn' ? 'নটিফিকেশন' : 'Notifications', icon: Bell, badge: unreadNotifs },
        { href: '/profile', label: t('profileSettings'), icon: Settings },
    ];

    return (
        <div className="bg-white/95 backdrop-blur-md p-1.5 rounded-full border border-emerald-100 shadow-card w-full max-w-full overflow-hidden">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-0.5 text-xs font-bold scroll-smooth [-webkit-overflow-scrolling:touch]">
                {links.map((item) => {
                    const Icon = item.icon;
                    const isActive = item.exact ? url === item.href : url.startsWith(item.href);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full transition-all shrink-0 active:scale-95 ${
                                isActive
                                    ? 'bg-brand-600 text-white shadow-sm font-extrabold'
                                    : 'text-slate-600 hover:text-brand-700 hover:bg-brand-50'
                            }`}
                        >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-brand-600/70'}`} />
                            <span className="whitespace-nowrap">{item.label}</span>
                            {(item as any).badge > 0 && (
                                <span
                                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                        isActive ? 'bg-amber-300 text-slate-950' : 'bg-rose-600 text-white'
                                    }`}
                                >
                                    {(item as any).badge > 99 ? '99+' : (item as any).badge}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
