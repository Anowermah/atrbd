import '../css/app.css';
import './bootstrap';

import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from '@/Context/LanguageContext';
import { ToastProvider } from '@/Context/ToastContext';
import AppErrorBoundary from '@/Components/AppErrorBoundary';

const appName = import.meta.env.VITE_APP_NAME || 'ATRBD';

const isChunkLoadError = (msg: string): boolean => {
    const lower = String(msg || '').toLowerCase();
    return (
        lower.includes('dynamically imported module') ||
        lower.includes('importing a module script failed') ||
        lower.includes('loading chunk') ||
        lower.includes('loading css chunk') ||
        lower.includes('unable to preload css') ||
        lower.includes('failed to fetch')
    );
};

const recoverFromStaleChunk = (): void => {
    try {
        const lastReload = sessionStorage.getItem('vite_chunk_reload');
        const now = Date.now();
        if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
            sessionStorage.setItem('vite_chunk_reload', now.toString());
            window.location.reload();
        }
    } catch {
        window.location.reload();
    }
};

// Auto-recover from chunk load errors when a new build is deployed
window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recoverFromStaleChunk();
});

window.addEventListener('error', (event) => {
    if (isChunkLoadError(event?.message || '')) {
        event.preventDefault();
        recoverFromStaleChunk();
    }
});

window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = typeof reason === 'string' ? reason : reason?.message || '';
    if (isChunkLoadError(msg)) {
        event.preventDefault();
        recoverFromStaleChunk();
    }
});

// Recover from unhandled router exceptions or stuck requests
router.on('invalid', () => {
    window.location.reload();
});

router.on('exception', (event: any) => {
    if (isChunkLoadError(event?.error?.message || '')) {
        recoverFromStaleChunk();
    }
});

createInertiaApp({
    title: (title) => {
        if (!title || !title.trim()) return appName;
        if (title.includes(appName)) return title;
        return `${title} | ${appName}`;
    },
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.tsx`,
            import.meta.glob('./Pages/**/*.tsx'),
        ).catch((err) => {
            if (isChunkLoadError(err?.message || '')) {
                recoverFromStaleChunk();
            }
            throw err;
        }),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <AppErrorBoundary>
                <LanguageProvider>
                    <ToastProvider initialFlash={(props.initialPage?.props as any)?.flash}>
                        <App {...props} />
                    </ToastProvider>
                </LanguageProvider>
            </AppErrorBoundary>
        );

        // Remove initial page preloader once React mounts
        const loader = document.getElementById('initial-page-loader');
        if (loader) {
            loader.style.opacity = '0';
            setTimeout(() => {
                if (loader.parentNode) loader.parentNode.removeChild(loader);
            }, 300);
        }
    },
    progress: {
        color: '#0a6b0a',
        showSpinner: false,
    },
});
