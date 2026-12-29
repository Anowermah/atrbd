import React, { useEffect, useRef } from 'react';

export function isSafeAdUrl(raw?: string | null): boolean {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
    return /^https?:\/\//i.test(trimmed);
}

/**
 * Filter slot ads by viewport device and pick a rotated ad (with graceful fallback).
 */
export function filterAdsByDevice<T extends { device_target?: string }>(ads: T[], isMobile: boolean): T[] {
    return ads.filter((ad) => {
        if (ad.device_target === 'desktop' && isMobile) return false;
        if (ad.device_target === 'mobile' && !isMobile) return false;
        return true;
    });
}

/**
 * Track ad click reliably even during immediate navigation/tab switch using sendBeacon.
 */
export function trackAdClick(adId: number): void {
    const url = `/ads/${adId}/click`;
    const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';

    try {
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
            const payload = new FormData();
            if (csrf) payload.append('_token', csrf);
            if (navigator.sendBeacon(url, payload)) {
                return;
            }
        }
    } catch {
        // fallback to keepalive fetch
    }

    try {
        fetch(url, {
            method: 'POST',
            keepalive: true,
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': csrf,
            },
        }).catch(() => {});
    } catch {
        // ignore network errors
    }
}

/**
 * Safely mount raw HTML + AdSense/third-party <script> tags so scripts actually execute
 * (unlike React dangerouslySetInnerHTML which leaves <script> inert).
 */
export default function AdCodeEmbed({
    html,
    className = '',
    style,
}: {
    html: string;
    className?: string;
    style?: React.CSSProperties;
}) {
    const hostRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = hostRef.current;
        if (!container) return;

        container.innerHTML = '';
        if (!html) return;

        const template = document.createElement('template');
        template.innerHTML = html;
        const fragment = template.content.cloneNode(true) as DocumentFragment;
        const scripts = Array.from(fragment.querySelectorAll('script'));

        const appendedScripts: HTMLScriptElement[] = [];
        for (const oldScript of scripts) {
            const newScript = document.createElement('script');
            for (const attr of Array.from(oldScript.attributes)) {
                newScript.setAttribute(attr.name, attr.value);
            }
            if (oldScript.textContent) {
                newScript.textContent = oldScript.textContent;
            }
            oldScript.parentNode?.replaceChild(newScript, oldScript);
            appendedScripts.push(newScript);
        }

        container.appendChild(fragment);

        return () => {
            for (const s of appendedScripts) {
                s.remove();
            }
            container.innerHTML = '';
        };
    }, [html]);

    return <div ref={hostRef} className={className} style={style} />;
}
