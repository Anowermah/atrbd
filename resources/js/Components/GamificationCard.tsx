import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Award,
    CheckCircle2,
    Crown,
    Flame,
    Gift,
    Image,
    MailCheck,
    PhoneCall,
    ShieldCheck,
    Sparkles,
    Trophy,
    Users,
    Wallet,
    Zap,
} from 'lucide-react';

export interface BadgeItem {
    id: number;
    key: string;
    name: string;
    name_bn: string;
    description_bn?: string | null;
    category: string;
    icon: string;
    points: number;
    color: string;
    earned: boolean;
    awarded_at?: string | null;
}

export interface GamificationData {
    enabled: boolean;
    points_enabled: boolean;
    badges_enabled: boolean;
    levels_enabled: boolean;
    xp_points: number;
    level: number;
    level_title_bn: string;
    max_level: number;
    next_level: number | null;
    current_level_xp: number;
    next_level_xp: number;
    xp_to_next: number;
    progress_percent: number;
    login_streak?: number;
    longest_streak?: number;
    rewards?: { key: string; label_bn: string; desc_bn: string; cost_xp: number }[];
    earned_badges_count: number;
    total_badges_count: number;
    badges: BadgeItem[];
    recent_xp: { id: number; event_key: string; points: number; description_bn: string; created_at: string }[];
}

function renderBadgeIcon(icon: string, className: string) {
    switch (icon) {
        case 'sparkles':
            return <Sparkles className={className} />;
        case 'mail-check':
            return <MailCheck className={className} />;
        case 'phone-call':
            return <PhoneCall className={className} />;
        case 'check-circle':
            return <CheckCircle2 className={className} />;
        case 'image':
            return <Image className={className} />;
        case 'users':
            return <Users className={className} />;
        case 'shield-check':
            return <ShieldCheck className={className} />;
        case 'crown':
            return <Crown className={className} />;
        case 'wallet':
            return <Wallet className={className} />;
        case 'trophy':
            return <Trophy className={className} />;
        default:
            return <Award className={className} />;
    }
}

export default function GamificationCard({
    data,
    compact = false,
}: {
    data?: GamificationData | null;
    compact?: boolean;
}) {
    const [redeemingKey, setRedeemingKey] = useState<string | null>(null);

    if (!data || !data.enabled) return null;

    const handleRedeem = (rewardKey: string, label: string, cost: number) => {
        if (!confirm(`${cost} XP খরচ করে "${label}" রিডিম করতে চান?`)) return;
        setRedeemingKey(rewardKey);
        router.post(
            '/dashboard/xp/redeem',
            { reward_key: rewardKey },
            {
                preserveScroll: true,
                onFinish: () => setRedeemingKey(null),
            }
        );
    };

    return (
        <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-emerald-500 text-white flex flex-col items-center justify-center shrink-0 shadow-md">
                        <span className="text-[10px] font-bold leading-none opacity-90">LV</span>
                        <span className="text-xl font-black leading-none mt-0.5">{data.level}</span>
                    </div>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-black text-slate-900">
                                {data.level_title_bn}
                            </h3>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-extrabold">
                                <Zap className="w-3 h-3 text-amber-500" /> {Number(data.xp_points ?? 0).toLocaleString('en-US')} XP
                            </span>
                            {Number(data.login_streak ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 text-[11px] font-extrabold">
                                    <Flame className="w-3 h-3 text-orange-500" /> {data.login_streak} দিনের স্ট্রিক
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {data.next_level
                                ? `লেভেল ${data.next_level}-এ যেতে আর ${data.xp_to_next} XP প্রয়োজন`
                                : `অভিনন্দন! আপনি সর্বোচ্চ লেভেল (${data.max_level}) অর্জন করেছেন`}
                        </p>
                    </div>
                </div>

                {data.badges_enabled && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-brand-700 border border-emerald-200 text-xs font-extrabold">
                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                        <span>
                            ব্যাজ: {data.earned_badges_count}/{data.total_badges_count}
                        </span>
                    </div>
                )}
            </div>

            {data.levels_enabled && (
                <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400 rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(3, data.progress_percent)}%` }}
                        />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                        <span>Lv.{data.level} ({data.current_level_xp} XP)</span>
                        <span>{data.progress_percent}%</span>
                        <span>{data.next_level ? `Lv.${data.next_level} (${data.next_level_xp} XP)` : 'MAX'}</span>
                    </div>
                </div>
            )}

            {data.badges_enabled && Array.isArray(data.badges) && data.badges.length > 0 && (
                <div className={`grid ${compact ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'} gap-2.5`}>
                    {data.badges.map((badge) => (
                        <div
                            key={badge.id}
                            title={badge.description_bn || badge.name_bn}
                            className={`rounded-2xl border p-3 text-center space-y-1 transition-all ${
                                badge.earned
                                    ? 'bg-emerald-50/70 border-emerald-200 shadow-2xs'
                                    : 'bg-slate-50/70 border-slate-200/80 opacity-55 grayscale'
                            }`}
                        >
                            <div
                                className={`w-8 h-8 mx-auto rounded-xl flex items-center justify-center ${
                                    badge.earned ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500'
                                }`}
                            >
                                {renderBadgeIcon(badge.icon, 'w-4 h-4')}
                            </div>
                            <p className="text-[11px] font-extrabold text-slate-900 line-clamp-1">{badge.name_bn}</p>
                            <p className="text-[10px] font-bold text-brand-700">+{badge.points} XP</p>
                        </div>
                    ))}
                </div>
            )}

            {data.points_enabled && Array.isArray(data.rewards) && data.rewards.length > 0 && (
                <div className="pt-3 border-t border-emerald-50 space-y-2.5">
                    <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-brand-600" /> XP রিওয়ার্ড স্টোর (রিডিম করুন)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {data.rewards.map((rw) => {
                            const canAfford = data.xp_points >= rw.cost_xp;
                            return (
                                <div key={rw.key} className="rounded-2xl border border-emerald-100 bg-emerald-50/35 p-3 flex flex-col justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-black text-slate-900">{rw.label_bn}</p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">{rw.desc_bn}</p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!canAfford || redeemingKey === rw.key}
                                        onClick={() => handleRedeem(rw.key, rw.label_bn, rw.cost_xp)}
                                        className={`w-full py-1.5 rounded-full text-[11px] font-extrabold transition-all ${
                                            canAfford
                                                ? 'emerald-gradient text-white shadow-2xs hover:opacity-95'
                                                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                        }`}
                                    >
                                        {redeemingKey === rw.key ? 'রিডিম হচ্ছে...' : `${rw.cost_xp} XP দিয়ে নিন`}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {!compact && Array.isArray(data.recent_xp) && data.recent_xp.length > 0 && (
                <div className="pt-3 border-t border-emerald-50 space-y-2">
                    <h4 className="text-xs font-black text-slate-800">সাম্প্রতিক XP অর্জন</h4>
                    <div className="divide-y divide-slate-100">
                        {data.recent_xp.slice(0, 6).map((item) => (
                            <div key={item.id} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-700 font-semibold truncate">{item.description_bn}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[10px] text-slate-400">{item.created_at}</span>
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-brand-700 font-black text-[10px]">
                                        +{item.points} XP
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
