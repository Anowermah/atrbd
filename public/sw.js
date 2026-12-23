/* FrameFusion PWA Service Worker (Laravel + Inertia.js Safe) */
const STATIC_CACHE = 'framefusion-static-v2';
const MEDIA_CACHE = 'framefusion-media-v2';
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [
    OFFLINE_URL,
    '/manifest.webmanifest',
    '/favicon.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/apple-touch-icon.png',
];

const BYPASS_PREFIXES = [
    '/admin',
    '/dashboard',
    '/profile',
    '/login',
    '/register',
    '/logout',
    '/password',
    '/forgot-password',
    '/reset-password',
    '/verify-email',
    '/auth/',
    '/api/',
    '/phone/',
    '/ads/',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(STATIC_CACHE)
            .then((cache) => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
            .catch(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    const keepCaches = new Set([STATIC_CACHE, MEDIA_CACHE]);
    event.waitUntil(
        caches
            .keys()
            .then((names) =>
                Promise.all(
                    names.map((name) => (keepCaches.has(name) ? Promise.resolve() : caches.delete(name)))
                )
            )
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

function shouldBypass(request, url) {
    if (request.method !== 'GET') {
        return true;
    }
    if (url.origin !== self.location.origin) {
        return true;
    }
    // Never intercept Inertia XHR requests (preserves CSRF & live auth state)
    if (request.headers.get('X-Inertia') === 'true') {
        return true;
    }
    if (BYPASS_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(prefix))) {
        return true;
    }
    return false;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    if (shouldBypass(request, url)) {
        return;
    }

    // 1. Immutable hashed Vite assets & static icons -> Cache-First
    if (
        url.pathname.startsWith('/build/assets/') ||
        url.pathname.startsWith('/icons/') ||
        url.pathname === '/favicon.svg' ||
        url.pathname === '/favicon.ico' ||
        url.pathname === '/apple-touch-icon.png' ||
        url.pathname === '/manifest.webmanifest'
    ) {
        event.respondWith(
            caches.match(request).then((cached) => {
                if (cached) {
                    return cached;
                }
                return fetch(request).then((response) => {
                    if (response && response.ok && response.type === 'basic') {
                        const clone = response.clone();
                        caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
                    }
                    return response;
                });
            })
        );
        return;
    }

    // 2. Public campaign frame images -> Stale-While-Revalidate
    if (url.pathname.startsWith('/storage/frames/')) {
        event.respondWith(
            caches.open(MEDIA_CACHE).then((cache) =>
                cache.match(request).then((cached) => {
                    const networkFetch = fetch(request)
                        .then((response) => {
                            if (response && response.ok) {
                                cache.put(request, response.clone());
                            }
                            return response;
                        })
                        .catch(() => cached);

                    return cached || networkFetch;
                })
            )
        );
        return;
    }

    // 3. Top-level HTML page navigations -> Network-First with offline fallback
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(() =>
                caches.match(OFFLINE_URL).then((offlinePage) => offlinePage || new Response('Offline', { status: 503 }))
            )
        );
    }
});
