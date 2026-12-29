import React, { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { BadgeCheck, Download, ShieldCheck, Zap } from 'lucide-react';

interface CreatorIdCardProps {
    profile: {
        id: number;
        name: string;
        username?: string | null;
        avatar_url?: string | null;
        district?: string | null;
        designation?: string | null;
        is_verified: boolean;
        xp_points: number;
        user_level: number;
        level_title_bn: string;
        joined_label?: string | null;
        profile_url: string;
    };
    stats?: {
        campaigns_count?: number;
        followers_count?: number;
        supporters_sum?: number;
    };
}

export default function CreatorIdCard({ profile, stats }: CreatorIdCardProps) {
    const qrWrapRef = useRef<HTMLDivElement>(null);

    const handleDownloadPng = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 640;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, 1080, 640);
        grad.addColorStop(0, '#022c22');
        grad.addColorStop(0.55, '#065f46');
        grad.addColorStop(1, '#047857');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 640);

        // Decorative glow circles
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.beginPath();
        ctx.arc(980, 90, 210, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
        ctx.beginPath();
        ctx.arc(100, 590, 220, 0, Math.PI * 2);
        ctx.fill();

        // Inner card border
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(32, 32, 1016, 576);

        // Brand Header
        ctx.fillStyle = '#fbbf24';
        ctx.font = '900 28px sans-serif';
        ctx.fillText('ATRBD', 72, 95);
        ctx.fillStyle = '#d1fae5';
        ctx.font = '700 18px sans-serif';
        ctx.fillText(profile.is_verified ? 'OFFICIAL VERIFIED CREATOR CARD' : 'OFFICIAL CREATOR CARD', 72, 126);

        // ID Badge top-right
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(790, 68, 220, 44);
        ctx.fillStyle = '#fef3c7';
        ctx.font = '800 18px sans-serif';
        ctx.fillText(`ID: #ATR-${String(profile.id).padStart(4, '0')}`, 815, 97);

        // Name & Handle
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 48px sans-serif';
        ctx.fillText(profile.name.slice(0, 24), 72, 245);

        const handleText = profile.username ? `@${profile.username}` : `ID #ATR-${String(profile.id).padStart(4, '0')}`;
        ctx.fillStyle = '#6ee7b7';
        ctx.font = '700 24px sans-serif';
        ctx.fillText(handleText, 72, 286);

        ctx.fillStyle = '#ecfdf5';
        ctx.font = '600 22px sans-serif';
        const roleLine = [profile.designation || 'ATRBD Creator', profile.district || 'Bangladesh'].join(' • ');
        ctx.fillText(roleLine.slice(0, 42), 72, 336);

        // Level & XP Pill
        ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
        ctx.fillRect(72, 382, 300, 48);
        ctx.fillStyle = '#fde68a';
        ctx.font = '800 22px sans-serif';
        ctx.fillText(`Lv.${profile.user_level} • ${profile.xp_points} XP`, 96, 414);

        // Stats Footer
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(72, 470, 560, 88);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '700 16px sans-serif';
        ctx.fillText('FRAMES', 108, 502);
        ctx.fillText('FOLLOWERS', 268, 502);
        ctx.fillText('SUPPORTERS', 458, 502);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 28px sans-serif';
        ctx.fillText(String(stats?.campaigns_count ?? 0), 108, 538);
        ctx.fillText(String(stats?.followers_count ?? 0), 268, 538);
        ctx.fillText(String(stats?.supporters_sum ?? 0), 458, 538);

        // QR Code Box (from live rendered QRCodeCanvas)
        const qrCanvas = qrWrapRef.current?.querySelector('canvas');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(768, 220, 240, 240);
        if (qrCanvas) {
            ctx.drawImage(qrCanvas, 784, 236, 208, 208);
        }
        ctx.fillStyle = '#d1fae5';
        ctx.font = '700 16px sans-serif';
        ctx.fillText('SCAN TO VERIFY', 816, 492);
        const urlText = profile.username
            ? 'atrbd.com/@' + profile.username.slice(0, 20)
            : `atrbd.com/u/${profile.id}`;
        const fileSlug = profile.username || `u${profile.id}`;
        ctx.fillStyle = '#6ee7b7';
        ctx.font = '600 14px sans-serif';
        ctx.fillText(urlText, 776, 520);

        const link = document.createElement('a');
        link.download = `atrbd-creator-card-${fileSlug}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    return (
        <div className="bg-white rounded-[24px] border border-emerald-200 shadow-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-brand-600" />
                        অফিসিয়াল ক্রিয়েটর আইডি কার্ড (QR ভেরিফায়েড)
                    </h3>
                    <p className="text-xs text-slate-500">QR কোড স্ক্যান করলেই আপনার পাবলিক প্রোফাইল ওপেন হবে।</p>
                </div>
                <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm hover:opacity-95"
                >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG ডাউনলোড</span>
                </button>
            </div>

            <div className="rounded-3xl p-5 sm:p-6 text-white bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 border border-amber-300/40 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black tracking-wider text-amber-300">ATRBD</span>
                        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                            #ATR-{String(profile.id).padStart(4, '0')}
                        </span>
                        {profile.is_verified && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/30 border border-blue-300/40 text-[10px] font-extrabold">
                                <BadgeCheck className="w-3 h-3 text-sky-200" /> Verified Creator
                            </span>
                        )}
                    </div>
                    <div>
                        <p className="text-xl sm:text-2xl font-black truncate">{profile.name}</p>
                        <p className="text-xs font-bold text-emerald-200">
                            {profile.username ? `@${profile.username}` : `সদস্য #${profile.id}`}
                        </p>
                    </div>
                    <p className="text-xs text-emerald-100">
                        {[profile.designation || 'ATRBD Creator', profile.district || 'বাংলাদেশ'].join(' · ')}
                    </p>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-extrabold">
                        <Zap className="w-3.5 h-3.5 text-amber-300" /> Lv.{profile.user_level} · {profile.level_title_bn} · {profile.xp_points} XP
                    </span>
                </div>

                <div ref={qrWrapRef} className="bg-white rounded-2xl p-2.5 self-start sm:self-center shrink-0 text-center shadow-lg">
                    <QRCodeCanvas value={profile.profile_url} size={116} level="M" includeMargin={false} />
                    <p className="text-[9px] font-extrabold text-slate-600 mt-1">SCAN TO VERIFY</p>
                </div>
            </div>
        </div>
    );
}
