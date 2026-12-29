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
    const siteName = platform_settings?.site_name || 'ATRBD';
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
                    <img
                        src="/icons/icon-192.png?v=5"
                        alt={siteName}
                        width={iconSize}
                        height={iconSize}
                        style={{ width: iconSize, height: iconSize }}
                        className="rounded-xl object-contain shrink-0 drop-shadow-sm transition-transform hover:scale-105 duration-200"
                    />
                </div>
            )}
            <div className="flex flex-col shrink-0">
                <div className={`flex items-center leading-none ${textSize}`}>
                    {siteName === 'ATRBD' ? (
                        <span className="font-black tracking-tight inline-flex items-center">
                            <span className={inverted ? 'text-white' : 'text-slate-900'}>ATR</span>
                            <span className={inverted ? 'text-emerald-300' : 'text-brand-600'}>BD</span>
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
