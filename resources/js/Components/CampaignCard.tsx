import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { useLanguage } from '@/Context/LanguageContext';
import { Users, Flame, Crown, Sparkles, Bookmark, ArrowRight, BadgeCheck, Eye } from 'lucide-react';

export interface CampaignData {
    id: number;
    title: string;
    title_bn?: string;
    slug: string;
    description?: string;
    description_bn?: string;
    frame_url: string;
    thumbnail_url?: string;
    thumb_url?: string;
    campaign_type: string;
    is_trending: boolean;
    is_featured: boolean;
    is_pinned?: boolean;
    created_at?: string;
    supporters_count: number;
    views_count: number;
    is_saved?: boolean;
    is_premium?: boolean;
    price?: number;
    creator?: {
        id: number;
        name: string;
        username?: string;
        avatar_url?: string;
        is_verified?: boolean;
    };
    category?: {
        id: number;
        name: string;
        name_bn?: string;
        slug: string;
    };
}

interface CampaignCardProps {
    campaign: CampaignData;
}

export default function CampaignCard({ campaign }: CampaignCardProps) {
    const { language, t } = useLanguage();
    const { auth } = usePage().props as any;
    const [saved, setSaved] = useState(campaign.is_saved ?? false);
    const [saving, setSaving] = useState(false);
    const [imageError, setImageError] = useState(false);

    const title = language === 'bn' && campaign.title_bn ? campaign.title_bn : campaign.title;
    const categoryName = language === 'bn' && campaign.category?.name_bn ? campaign.category.name_bn : campaign.category?.name;

    const rawImg = campaign.thumb_url || campaign.thumbnail_url || campaign.frame_url || '';
    const imageUrl = rawImg ? (rawImg.startsWith('http') || rawImg.startsWith('/') ? rawImg : '/' + rawImg) : '';

    const handleToggleSave = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!auth?.user) {
            router.visit('/login');
            return;
        }

        setSaving(true);
        fetch(`/campaigns/${campaign.id}/save`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
            },
        })
            .then((res) => res.json())
            .then((data) => {
                setSaved(data.saved);
            })
            .finally(() => setSaving(false));
    };

    const metricCount = (campaign.views_count || campaign.supporters_count || 0).toLocaleString();
    const isNew = !campaign.is_pinned && Boolean(campaign.created_at) && Date.now() - new Date(campaign.created_at as string).getTime() < 7 * 24 * 60 * 60 * 1000;
    const isPro = Boolean(campaign.is_premium || Number(campaign.price || 0) > 0);
    const mobileBadgeKey = isPro ? 'pro' : campaign.is_pinned ? 'pinned' : isNew ? 'new' : campaign.is_trending ? 'trending' : campaign.is_featured ? 'featured' : null;

    return (
        <div className="group relative bg-white rounded-[18px] sm:rounded-[20px] border border-slate-200/80 sm:border-emerald-100/90 shadow-xs sm:shadow-card hover:shadow-card-hover hover:-translate-y-1.5 transition-all duration-300 flex flex-col overflow-hidden active:scale-[0.99] p-2 sm:p-3">
            {/* Inner 1:1 Square Frame Preview */}
            <div className="relative aspect-square w-full rounded-[14px] sm:rounded-[15px] bg-gradient-to-br from-[#f0fdf4] to-slate-50 p-2 sm:p-3 flex items-center justify-center overflow-hidden border border-emerald-100/60">
                <Link href={`/campaigns/${campaign.slug}`} className="absolute inset-0 p-2 sm:p-3 flex items-center justify-center">
                    <div
                        className="hidden sm:block absolute inset-0 opacity-20"
                        style={{
                            backgroundImage: 'radial-gradient(#86efac 1px, transparent 1px)',
                            backgroundSize: '14px 14px',
                        }}
                    />

                    {imageUrl && !imageError ? (
                        <img
                            src={imageUrl}
                            alt={title}
                            className="relative z-10 w-full h-full object-contain filter drop-shadow-sm group-hover:scale-[1.06] transition-transform duration-300"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                                setImageError(true);
                            }}
                        />
                    ) : (
                        <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-2 text-center bg-brand-50/60 rounded-xl border border-dashed border-emerald-200">
                            <Sparkles className="w-6 h-6 text-brand-500 mb-1" />
                            <span className="text-xs font-bold text-slate-700 line-clamp-1">{title}</span>
                        </div>
                    )}
                </Link>

                {/* Top-Left Status Pills (at most 1 crisp badge on mobile; full stack on desktop) */}
                <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-20 flex flex-col gap-1 pointer-events-none">
                    {campaign.is_pinned && (
                        <span className={`${mobileBadgeKey === 'pinned' ? 'inline-flex' : 'hidden sm:inline-flex'} items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-600 text-white shadow-sm`}>
                            <span>📌 {language === 'bn' ? 'পিন' : 'Pinned'}</span>
                        </span>
                    )}
                    {isNew && (
                        <span className={`${mobileBadgeKey === 'new' ? 'inline-flex' : 'hidden sm:inline-flex'} items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-brand-600 text-white shadow-sm`}>
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{language === 'bn' ? 'নতুন' : 'NEW'}</span>
                        </span>
                    )}
                    {isPro && (
                        <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-amber-500 to-yellow-500 text-white shadow-sm">
                            <Crown className="w-3 h-3 fill-white" />
                            <span>৳{Math.round(Number(campaign.price || 30))}</span>
                        </span>
                    )}
                    {campaign.is_trending && (
                        <span className={`${mobileBadgeKey === 'trending' ? 'inline-flex' : 'hidden sm:inline-flex'} items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm`}>
                            <Flame className="w-3 h-3 fill-white" />
                            <span>{metricCount}</span>
                        </span>
                    )}
                    {campaign.is_featured && !campaign.is_trending && !isPro && (
                        <span className={`${mobileBadgeKey === 'featured' ? 'inline-flex' : 'hidden sm:inline-flex'} items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-brand-600 text-white shadow-sm`}>
                            <Crown className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                            <span>{language === 'bn' ? 'সেরা' : 'Featured'}</span>
                        </span>
                    )}
                </div>

                {/* Bookmark button (hidden on mobile to keep frame preview clear) */}
                <button
                    onClick={handleToggleSave}
                    disabled={saving}
                    className={`hidden sm:flex absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full backdrop-blur-md items-center justify-center transition-all ${
                        saved
                            ? 'bg-brand-600 text-white shadow-md'
                            : 'bg-white/90 text-slate-500 hover:text-brand-600 hover:bg-white shadow-xs'
                    }`}
                    title={saved ? t('saved') : t('saveCampaign')}
                >
                    <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-white' : ''}`} />
                </button>
            </div>

            {/* Card Info Body (minimal & comfortably readable on mobile) */}
            <div className="pt-2.5 sm:pt-3 px-0.5 sm:px-1 pb-0.5 sm:pb-1 flex-1 flex flex-col justify-between">
                <div>
                    {categoryName && (
                        <span className="hidden sm:inline-block text-[11px] font-extrabold tracking-wide text-brand-700 bg-brand-50 border border-emerald-200/70 px-2 py-0.5 rounded-full mb-1.5">
                            {categoryName}
                        </span>
                    )}

                    <Link href={`/campaigns/${campaign.slug}`} className="block">
                        <h3 className="text-[13px] sm:text-[15px] font-extrabold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-2 sm:line-clamp-1 leading-snug">
                            {title}
                        </h3>
                    </Link>

                    <p className="hidden sm:flex text-xs text-slate-500 mt-1 line-clamp-1 items-center gap-1">
                        <span className="truncate font-medium text-slate-600">{campaign.creator?.name || 'ATRBD Creator'}</span>
                        {campaign.creator?.is_verified && (
                            <span title="Verified Creator" className="inline-flex shrink-0">
                                <BadgeCheck className="w-3.5 h-3.5 text-brand-600 fill-emerald-50" />
                            </span>
                        )}
                    </p>
                </div>

                <div className="pt-2 mt-2 sm:pt-2.5 sm:mt-2.5 border-t border-slate-100 sm:border-emerald-50 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                        <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                            {(campaign.supporters_count ?? 0).toLocaleString()}
                        </span>
                        {campaign.views_count > 0 && (
                            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
                                <Eye className="w-3 h-3" />
                                {campaign.views_count.toLocaleString()}
                            </span>
                        )}
                    </div>

                    <Link
                        href={`/campaigns/${campaign.slug}/editor`}
                        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-brand-700 bg-brand-50 hover:bg-brand-600 hover:text-white rounded-full border border-emerald-200/80 transition-all group-hover:bg-brand-600 group-hover:text-white group-hover:border-brand-600 active:scale-95 shrink-0"
                    >
                        <span className="sm:hidden">{language === 'bn' ? 'ব্যবহার' : 'Use'}</span>
                        <span className="hidden sm:inline">{language === 'bn' ? 'ব্যবহার করুন' : 'Use'}</span>
                        <ArrowRight className="w-3 h-3 hidden sm:inline" />
                    </Link>
                </div>
            </div>
        </div>
    );
}
