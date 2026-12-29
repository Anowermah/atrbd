/* ATRBD PWA Service Worker (Laravel + Inertia.js Safe) */
const SW_VERSION = 'v8';
const STATIC_CACHE = `atrbd-static-${SW_VERSION}`;
const MEDIA_CACHE = `atrbd-media-${SW_VERSION}`;
const MAX_MEDIA_ENTRIES = 60;
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [
    OFFLINE_URL,
    '/favicon.svg?v=5',
    '/favicon-32x32.png?v=5',
    '/icons/icon-192.png?v=5',
    '/icons/icon-512.png?v=5',
    '/icons/icon-maskable-192.png?v=5',
    '/icons/icon-maskable-512.png?v=5',
    '/apple-touch-icon.png?v=5',
    '/fonts/bornomala/bornomala-regular.woff2',
    '/fonts/bornomala/bornomala-bold.woff2',
];

const BYPASS_PREFIXES = [
    '/admin',
    '/dashboard',
    '/profile',
    '/creator',
    '/notifications',
    '/payment',
    '/payments',
    '/bkash',
    '/checkout',
    '/invoices',
    '/support',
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

async function trimCache(cacheName, maxEntries) {
    try {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();
        if (keys.length > maxEntries) {
            const excess = keys.length - maxEntries;
            await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
        }
    } catch {
        // Ignore quota or trim errors
    }
}

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(STATIC_CACHE)
            .then((cache) =>
                Promise.all(
                    PRECACHE_URLS.map((url) =>
                        cache.add(new Request(url, { cache: 'reload' })).catch(() => Promise.resolve())
                    )
                )
            )
            .catch(() => Promise.resolve())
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
    if (!event.data) {
        return;
    }
    if (event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    if (event.data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
        event.ports[0].postMessage({ version: SW_VERSION });
    }
    if (event.data.type === 'CLEAR_CACHES') {
        event.waitUntil(
            caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n))))
        );
    }
});

function shouldBypass(request, url) {
    if (request.method !== 'GET') {
        return true;
    }
    if (url.origin !== self.location.origin) {
        return true;
    }
    if (url.pathname === '/sw.js') {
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

    // 1. Dynamic / Static Web App Manifest -> Network-First
    if (url.pathname === '/manifest.webmanifest' || url.pathname === '/pwa/manifest.webmanifest') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response && response.ok) {
                        const clone = response.clone();
                        caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
                    }
                    return response;
                })
                .catch(() => caches.match(request))
        );
        return;
    }

    // 2. Immutable hashed Vite assets & self-hosted fonts -> Cache-First
    if (url.pathname.startsWith('/build/assets/') || url.pathname.startsWith('/fonts/')) {
        event.respondWith(
            caches.match(request).then((cached) => {
                if (cached) {
                    return cached;
                }
                return fetch(request).then((response) => {
                    const ct = (response && response.headers && response.headers.get('content-type')) || '';
                    if (response && response.ok && response.type === 'basic' && !ct.includes('text/html')) {
                        const clone = response.clone();
                        caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
                    }
                    return response;
                });
            })
        );
        return;
    }

    // 3. Brand Icons & Favicons -> Stale-While-Revalidate (so new icons never get stuck)
    if (
        url.pathname.startsWith('/icons/') ||
        url.pathname === '/favicon.svg' ||
        url.pathname === '/favicon.ico' ||
        url.pathname === '/favicon-16x16.png' ||
        url.pathname === '/favicon-32x32.png' ||
        url.pathname === '/apple-touch-icon.png'
    ) {
        event.respondWith(
            caches.open(STATIC_CACHE).then((cache) =>
                cache.match(request).then((cached) => {
                    const networkFetch = fetch(request)
                        .then((response) => {
                            if (response && response.ok && response.type === 'basic') {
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

    // 4. Public campaign frame images -> Stale-While-Revalidate with bounded cache size
    if (url.pathname.startsWith('/storage/frames/')) {
        event.respondWith(
            caches.open(MEDIA_CACHE).then((cache) =>
                cache.match(request).then((cached) => {
                    const networkFetch = fetch(request)
                        .then((response) => {
                            if (response && response.ok) {
                                cache.put(request, response.clone()).then(() => trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES));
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

    // 5. Top-level HTML page navigations -> Network-First with branded offline fallback
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(() =>
                caches.match(OFFLINE_URL).then((offlinePage) => offlinePage || new Response('Offline', { status: 503 }))
            )
        );
    }
});

// 6. Web Push Notification receiver & safe same-origin click navigation
self.addEventListener('push', (event) => {
    let payload = {};
    try {
        payload = event.data ? event.data.json() : {};
    } catch {
        payload = { title: 'ATRBD', body: event.data ? event.data.text() : '' };
    }

    const title = String(payload.title || 'ATRBD');
    const rawUrl = String(payload.url || payload.link || '/notifications');
    const safeUrl = rawUrl.startsWith('/') && !rawUrl.startsWith('//') ? rawUrl : '/notifications';

    event.waitUntil(
        self.registration.showNotification(title, {
            body: String(payload.body || payload.message || ''),
            icon: '/icons/icon-192.png?v=5',
            badge: '/icons/icon-192.png?v=5',
            data: { url: safeUrl },
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const rawUrl = String(event.notification?.data?.url || '/notifications');
    const targetUrl = rawUrl.startsWith('/') && !rawUrl.startsWith('//')
        ? new URL(rawUrl, self.location.origin).href
        : new URL('/notifications', self.location.origin).href;

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if ('navigate' in client) {
                        return client.navigate(targetUrl);
                    }
                    return undefined;
                }
            }
            return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
        })
    );
});
