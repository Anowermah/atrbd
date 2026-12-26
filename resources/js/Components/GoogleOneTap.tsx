import { useEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';

declare global {
    interface Window {
        google?: {
            accounts?: {
                id?: {
                    initialize: (config: Record<string, any>) => void;
                    prompt: (cb?: (notification: any) => void) => void;
                    disableAutoSelect?: () => void;
                    cancel?: () => void;
                };
            };
        };
    }
}

export default function GoogleOneTap({ isAuthPage = false }: { isAuthPage?: boolean }) {
    const { auth, platform_settings } = usePage().props as any;
    const initializedClientRef = useRef<string | null>(null);

    const clientId = String(platform_settings?.google_client_id || '').trim();
    const isEnabled =
        !auth?.user &&
        platform_settings?.google_login_enabled !== false &&
        platform_settings?.google_one_tap_enabled !== false &&
        clientId !== '';

    useEffect(() => {
        if (!isEnabled || typeof window === 'undefined') return;

        // Avoid instantly re-logging someone back in right after they clicked Log Out (unless they open /login or /register)
        const hasCooldownCookie = document.cookie.split('; ').some((c) => c.startsWith('atrbd_onetap_cooldown=1'));
        const hasSessionCooldown = sessionStorage.getItem('atrbd_logged_out') === '1';

        if (isAuthPage) {
            sessionStorage.removeItem('atrbd_logged_out');
        } else if (hasCooldownCookie || hasSessionCooldown) {
            return;
        }

        const handleCredentialResponse = async (response: { credential?: string }) => {
            if (!response?.credential) return;
            try {
                const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
                const params = new URLSearchParams(window.location.search);
                const explicitRedirect = params.get('redirect');
                const currentPath = window.location.pathname + window.location.search;
                const targetRedirect =
                    explicitRedirect && explicitRedirect.startsWith('/') && !explicitRedirect.startsWith('//')
                        ? explicitRedirect
                        : !isAuthPage && !window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')
                            ? currentPath
                            : undefined;

                const res = await fetch('/auth/google/one-tap', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': csrf,
                    },
                    body: JSON.stringify({
                        credential: response.credential,
                        redirect: targetRedirect,
                        ref: params.get('ref') || undefined,
                    }),
                });
                const data = await res.json().catch(() => null);
                if (res.ok && data?.success) {
                    sessionStorage.removeItem('atrbd_logged_out');
                    window.location.href = data.redirect_url || '/dashboard';
                }
            } catch {
                // Silent fail — user can still sign in manually
            }
        };

        const initOneTap = () => {
            const gId = window.google?.accounts?.id;
            if (!gId || initializedClientRef.current === clientId) return;
            initializedClientRef.current = clientId;
            try {
                gId.initialize({
                    client_id: clientId,
                    callback: handleCredentialResponse,
                    auto_select: !isAuthPage ? true : false,
                    cancel_on_tap_outside: false,
                    use_fedcm_for_prompt: true,
                    itp_support: true,
                });
                gId.prompt();
            } catch {
                // Silent fallback if browser blocks third-party prompt
            }
        };

        if (window.google?.accounts?.id) {
            initOneTap();
            return;
        }

        let script = document.getElementById('atrbd-gsi-client') as HTMLScriptElement | null;
        if (!script) {
            script = document.createElement('script');
            script.id = 'atrbd-gsi-client';
            script.src = 'https://accounts.google.com/gsi/client';
            script.async = true;
            script.defer = true;
            document.head.appendChild(script);
        }

        script.addEventListener('load', initOneTap);
        return () => {
            script?.removeEventListener('load', initOneTap);
        };
    }, [isEnabled, clientId, isAuthPage]);

    return null;
}
