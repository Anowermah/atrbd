import React from 'react';
import { usePage } from '@inertiajs/react';

interface LogoProps {
    className?: string;
    showTagline?: boolean;
    size?: 'sm' | 'md' | 'lg';
    inverted?: boolean;
}

export default function ApplicationLogo({ className = '', showTagline = false, size = 'md', inverted = false }: LogoProps) {
    const { platform_settings } = (usePage?.()?.props || {}) as any;
    const siteName = platform_settings?.site_name || 'FrameFusion';
    const siteTagline = platform_settings?.site_tagline || 'Create • Customize • Celebrate';
    const siteLogo = platform_settings?.site_logo;

    const iconSize = size === 'sm' ? 28 : size === 'lg' ? 42 : 34;
    const textSize = size === 'sm' ? 'text-base sm:text-lg' : size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl';

    return (
        <div className={`flex items-center gap-2 font-bold tracking-tight select-none shrink-0 ${className}`}>
            {siteLogo ? (
                <img src={siteLogo} alt={siteName} style={{ height: iconSize }} className="object-contain shrink-0" />
            ) : (
                <div className="relative flex items-center justify-center shrink-0">
                    <svg
                        width={iconSize}
                        height={iconSize}
                        viewBox="0 0 48 48"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="drop-shadow-sm transition-transform hover:scale-105 duration-200"
                    >
                        <rect x="4" y="4" width="40" height="40" rx="13" fill="url(#brandEmeraldGrad)" />
                        <rect x="11" y="11" width="26" height="26" rx="8" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="6 3" />
                        <circle cx="24" cy="24" r="6" fill="#FFFFFF" />
                        <circle cx="34" cy="14" r="3.2" fill="#FBBF24" />
                        <defs>
                            <linearGradient id="brandEmeraldGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
                                <stop stopColor="#0a6b0a" />
                                <stop offset="0.55" stopColor="#047857" />
                                <stop offset="1" stopColor="#10b981" />
                            </linearGradient>
                        </defs>
                    </svg>
                </div>
            )}
            <div className="flex flex-col shrink-0">
                <div className={`flex items-center leading-none ${textSize}`}>
                    {siteName === 'FrameFusion' ? (
                        <span className="font-black tracking-tight inline-flex items-center">
                            <span className={inverted ? 'text-white' : 'text-slate-900'}>Frame</span>
                            <span className={inverted ? 'text-emerald-300' : 'text-brand-600'}>Fusion</span>
                        </span>
                    ) : (
                        <span className={`font-black tracking-tight ${inverted ? 'text-white' : 'text-slate-900'}`}>
                            {siteName}
                        </span>
                    )}
                </div>
                {showTagline && (
                    <span className={`text-[10px] font-medium tracking-wider uppercase mt-0.5 ${inverted ? 'text-emerald-200/80' : 'text-slate-500'}`}>
                        {siteTagline}
                    </span>
                )}
            </div>
        </div>
    );
}
