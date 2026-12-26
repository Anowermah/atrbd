import { usePage } from '@inertiajs/react';

export default function SocialAuthButtons({ mode = 'login' }: { mode?: 'login' | 'register' }) {
    const { platform_settings } = usePage().props as any;

    const showGoogle = platform_settings?.google_login_enabled !== false;
    const showFacebook = platform_settings?.facebook_login_enabled !== false;

    if (!showGoogle && !showFacebook) {
        return null;
    }

    const buildAuthHref = (basePath: string) => {
        if (typeof window === 'undefined') return basePath;
        const params = new URLSearchParams(window.location.search);
        const out = new URLSearchParams();
        const redirectParam = params.get('redirect');
        const refParam = params.get('ref');
        if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
            out.set('redirect', redirectParam);
        }
        if (refParam) {
            out.set('ref', refParam);
        }
        const qs = out.toString();
        return qs ? `${basePath}?${qs}` : basePath;
    };

    const isRegister = mode === 'register';

    return (
        <>
            <div className="space-y-2.5">
                {showGoogle && (
                    <a
                        href={buildAuthHref('/auth/google')}
                        className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 transition-all active:scale-[0.99]"
                    >
                        <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                                fill="#4285F4"
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                                fill="#34A853"
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                                fill="#FBBC05"
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                            />
                            <path
                                fill="#EA4335"
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                            />
                        </svg>
                        <span>{isRegister ? 'Sign up with Google' : 'Continue with Google'}</span>
                    </a>
                )}

                {showFacebook && (
                    <a
                        href={buildAuthHref('/auth/facebook')}
                        className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] px-4 py-2.5 text-sm font-semibold text-white shadow-xs focus:outline-none focus:ring-2 focus:ring-[#1877F2] focus:ring-offset-2 transition-all active:scale-[0.99]"
                    >
                        <svg className="h-5 w-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                        </svg>
                        <span>{isRegister ? 'Sign up with Facebook' : 'Continue with Facebook'}</span>
                    </a>
                )}
            </div>

            <div className="relative my-5 flex items-center justify-center">
                <div className="w-full border-t border-gray-200" />
                <span className="absolute bg-white px-3 text-xs uppercase tracking-wider text-gray-400">
                    {isRegister ? 'Or register with email' : 'Or continue with email'}
                </span>
            </div>
        </>
    );
}
