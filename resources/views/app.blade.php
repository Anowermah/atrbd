@php
    $seo = app(\App\Services\SeoMetaService::class)->resolve(request(), $page);
    $siteName = $seo['site_name'];
    $faviconUrl = \App\Models\PlatformSetting::get('site_favicon', '/favicon.ico');
    $pwaCustomIcon = trim((string) \App\Models\PlatformSetting::get('pwa_custom_icon', ''));
    $pwaIcon192 = $pwaCustomIcon !== '' ? $pwaCustomIcon : '/icons/icon-192.png?v=4';
    $pwaAppleIcon = $pwaCustomIcon !== '' ? $pwaCustomIcon : '/apple-touch-icon.png?v=4';
    $pwaShortName = trim((string) \App\Models\PlatformSetting::get('pwa_short_name', $siteName)) ?: $siteName;
    $pwaThemeColor = (string) \App\Models\PlatformSetting::get('primary_color', '#0a6b0a');
@endphp
<!DOCTYPE html>
<html lang="{{ $seo['html_lang'] }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        <!-- Standard Primary Meta Tags (Server-Rendered via SeoMetaService) -->
        <title inertia>{{ $seo['title'] }}</title>
        <meta head-key="title" name="title" content="{{ $seo['title'] }}">
        <meta head-key="description" name="description" content="{{ $seo['description'] }}">
        <meta head-key="keywords" name="keywords" content="{{ $seo['keywords'] }}">
        <meta name="author" content="{{ $siteName }}">
        <meta head-key="robots" name="robots" content="{{ $seo['robots'] }}">
        <link head-key="canonical" rel="canonical" href="{{ $seo['canonical'] }}">

        @if(!empty($seo['google_verification']))
            <meta name="google-site-verification" content="{{ $seo['google_verification'] }}">
        @endif
        @if(!empty($seo['facebook_domain_verification']))
            <meta name="facebook-domain-verification" content="{{ $seo['facebook_domain_verification'] }}" />
        @endif

        <!-- Open Graph / Facebook / WhatsApp / LinkedIn -->
        <meta head-key="og:type" property="og:type" content="{{ $seo['og_type'] }}">
        <meta head-key="og:locale" property="og:locale" content="{{ $seo['og_locale'] }}">
        <meta head-key="og:locale:alternate" property="og:locale:alternate" content="{{ $seo['og_locale_alternate'] }}">
        <meta head-key="og:url" property="og:url" content="{{ $seo['canonical'] }}">
        <meta head-key="og:site_name" property="og:site_name" content="{{ $siteName }}">
        <meta head-key="og:title" property="og:title" content="{{ $seo['title'] }}">
        <meta head-key="og:description" property="og:description" content="{{ $seo['description'] }}">
        <meta head-key="og:image" property="og:image" content="{{ $seo['og_image'] }}">
        <meta head-key="og:image:secure_url" property="og:image:secure_url" content="{{ $seo['og_image'] }}">
        <meta head-key="og:image:width" property="og:image:width" content="{{ $seo['og_image_width'] }}">
        <meta head-key="og:image:height" property="og:image:height" content="{{ $seo['og_image_height'] }}">
        <meta head-key="og:image:alt" property="og:image:alt" content="{{ $seo['og_image_alt'] }}">
        <meta head-key="og:image:type" property="og:image:type" content="{{ $seo['og_image_type'] }}">

        <!-- Twitter / X Cards -->
        <meta head-key="twitter:card" name="twitter:card" content="summary_large_image">
        <meta head-key="twitter:url" name="twitter:url" content="{{ $seo['canonical'] }}">
        <meta head-key="twitter:title" name="twitter:title" content="{{ $seo['title'] }}">
        <meta head-key="twitter:description" name="twitter:description" content="{{ $seo['description'] }}">
        <meta head-key="twitter:image" name="twitter:image" content="{{ $seo['og_image'] }}">
        <meta head-key="twitter:image:alt" name="twitter:image:alt" content="{{ $seo['og_image_alt'] }}">
        @if(!empty($seo['twitter_handle']))
            <meta name="twitter:site" content="{{ $seo['twitter_handle'] }}">
            <meta name="twitter:creator" content="{{ $seo['twitter_handle'] }}">
        @endif

        <!-- Favicon & Dynamic PWA Manifest -->
        <link rel="manifest" href="/pwa/manifest.webmanifest">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
        <meta name="apple-mobile-web-app-title" content="{{ $pwaShortName }}">
        <link rel="icon" type="image/x-icon" href="{{ $faviconUrl === '/favicon.ico' ? '/favicon.ico?v=4' : $faviconUrl }}">
        <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=4">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=4">
        <link rel="icon" type="image/png" sizes="192x192" href="{{ $pwaIcon192 }}">
        <link rel="apple-touch-icon" sizes="180x180" href="{{ $pwaAppleIcon }}">
        <link rel="shortcut icon" href="{{ $faviconUrl === '/favicon.ico' ? '/favicon.ico?v=4' : $faviconUrl }}">
        <meta name="theme-color" content="{{ $pwaThemeColor }}">

        <!-- Structured Data (JSON-LD @graph) -->
        @if(!empty($seo['json_ld']['@graph']))
            <script type="application/ld+json">
            {!! json_encode($seo['json_ld'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) !!}
            </script>
        @endif

        <!-- Self-hosted Bornomala (বর্ণমালা) Premium Bangla Font -->
        <link rel="preload" as="font" type="font/woff2" href="/fonts/bornomala/bornomala-regular.woff2" crossorigin="anonymous">
        <link rel="preload" as="font" type="font/woff2" href="/fonts/bornomala/bornomala-bold.woff2" crossorigin="anonymous">
        <!-- Core UI Google Fonts (Non-Blocking); Extra Editor Display Fonts Lazy-Loaded After Idle -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
        <noscript>
            <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
        </noscript>
        <script>
            (function () {
                var loadExtraFonts = function () {
                    if (document.getElementById('atrbd-extra-fonts')) return;
                    var link = document.createElement('link');
                    link.id = 'atrbd-extra-fonts';
                    link.rel = 'stylesheet';
                    link.href = 'https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@400;600;700;800&family=Atma:wght@500;700&family=Baloo+Da+2:wght@500;700;800&family=Galada&family=Mina:wght@400;700&family=Noto+Sans+Bengali:wght@400;600;700;800&family=Noto+Serif+Bengali:wght@400;600;700&family=Tiro+Bangla:ital@0;1&display=swap';
                    document.head.appendChild(link);
                };
                window.addEventListener('load', function () {
                    if ('requestIdleCallback' in window) {
                        window.requestIdleCallback(loadExtraFonts, { timeout: 2500 });
                    } else {
                        setTimeout(loadExtraFonts, 1200);
                    }
                }, { once: true });
            })();
        </script>

        <!-- Google Tag Manager / Google Analytics -->
        @php
            $rawGaId = trim((string) \App\Models\PlatformSetting::get('google_analytics_id', ''));
            $gaId = preg_match('/^(G|GT|GTM|AW|UA)-[A-Za-z0-9-]+$/i', $rawGaId) ? $rawGaId : '';
        @endphp
        @if(!empty($gaId))
            @if(str_starts_with($gaId, 'GTM-'))
                <!-- Google Tag Manager -->
                <script async src="https://www.googletagmanager.com/gtm.js?id={{ $gaId }}"></script>
                <script>
                    window.dataLayer = window.dataLayer || [];
                    function gtag(){dataLayer.push(arguments);}
                    gtag('js', new Date());
                    window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
                </script>
                <!-- End Google Tag Manager -->
            @else
                <!-- Google Analytics (gtag.js) -->
                <script async src="https://www.googletagmanager.com/gtag/js?id={{ $gaId }}"></script>
                <script>
                    window.dataLayer = window.dataLayer || [];
                    function gtag(){dataLayer.push(arguments);}
                    gtag('js', new Date());
                    gtag('config', '{{ $gaId }}');
                </script>
            @endif
        @endif

        @php
            $uiFontFamily = (string) \App\Models\PlatformSetting::get('ui_font_family', 'Bornomala');
            $uiFontScale = max(85, min(125, (int) \App\Models\PlatformSetting::get('ui_font_scale', 100)));
            $uiPrimaryColor = (string) \App\Models\PlatformSetting::get('primary_color', '#0a6b0a');
            $uiSecondaryColor = (string) \App\Models\PlatformSetting::get('secondary_color', '#047857');
            $uiTextColor = (string) \App\Models\PlatformSetting::get('ui_text_color', '#0f172a');
        @endphp
        <style id="atrbd-dynamic-theme">
            :root {
                --ui-font-family: '{{ e($uiFontFamily) }}', 'Hind Siliguri', 'Inter', system-ui, sans-serif;
                --ui-font-scale: {{ $uiFontScale }};
                --brand-primary: {{ e($uiPrimaryColor) }};
                --brand-secondary: {{ e($uiSecondaryColor) }};
                --ui-text-color: {{ e($uiTextColor) }};
            }
        </style>

        <!-- Custom Header Scripts (Admin Database) -->
        {!! \App\Models\PlatformSetting::get('custom_header_scripts', '') !!}

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased bg-[#f0fdf4] text-[#0f172a] selection:bg-brand-600 selection:text-white">
        @if(!empty($gaId) && str_starts_with($gaId, 'GTM-'))
            <!-- Google Tag Manager (noscript) -->
            <noscript><iframe src="https://www.googletagmanager.com/ns.html?id={{ $gaId }}"
            height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
            <!-- End Google Tag Manager (noscript) -->
        @endif
        <!-- Attractive Lightweight Non-Blocking ATRBD Branded Loader (60fps CSS/SVG, Auto-Hides Fast) -->
        <div id="initial-page-loader" aria-hidden="true" style="position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 42%,rgba(240,253,244,0.88),rgba(236,253,245,0.62));backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);transition:opacity 0.28s cubic-bezier(.4,0,.2,1),transform 0.28s ease;">
            <!-- Top Shimmer Progress Bar -->
            <div style="position:fixed;top:0;left:0;right:0;height:3.5px;background:rgba(16,185,129,0.14);overflow:hidden;">
                <div style="height:100%;width:45%;background:linear-gradient(90deg,{{ e($uiPrimaryColor) }},#34d399,#fbbf24,{{ e($uiSecondaryColor) }});animation:atrbdBar 1.05s cubic-bezier(.4,0,.2,1) infinite;border-radius:0 999px 999px 0;"></div>
            </div>
            <!-- Glassmorphic Branded Emblem Card -->
            <div style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:24px 32px;border-radius:26px;background:rgba(255,255,255,0.82);border:1px solid rgba(16,185,129,0.22);box-shadow:0 20px 50px -15px rgba(6,78,59,0.22),0 0 0 1px rgba(255,255,255,0.8) inset;font-family:'Bornomala','Hind Siliguri','Inter',system-ui,sans-serif;">
                <div style="position:relative;width:72px;height:72px;display:flex;align-items:center;justify-content:center;">
                    <span style="position:absolute;inset:0;border-radius:999px;border:3px solid rgba(16,185,129,0.14);border-top-color:{{ e($uiPrimaryColor) }};border-right-color:#34d399;animation:atrbdSpin 0.9s linear infinite;"></span>
                    <span style="position:absolute;inset:8px;border-radius:999px;border:2px dashed rgba(251,191,36,0.75);animation:atrbdSpinRev 2.6s linear infinite;"></span>
                    <div style="width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,{{ e($uiPrimaryColor) }},{{ e($uiSecondaryColor) }});display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px -4px rgba(10,107,10,0.45);animation:atrbdPulse 1.6s ease-in-out infinite;">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M12 4.5L6.5 19H9.3L10.5 15.6H13.5L14.7 19H17.5L12 4.5ZM11.2 13.2L12 10.7L12.8 13.2H11.2Z" fill="#ffffff"/>
                            <circle cx="18.2" cy="6.2" r="2" fill="#fbbf24"/>
                        </svg>
                    </div>
                </div>
                <div style="text-align:center;">
                    <div style="font-size:15px;font-weight:800;letter-spacing:0.06em;color:#064e3b;line-height:1.1;">{{ e($siteName) }}</div>
                    <div style="font-size:11px;font-weight:600;color:#047857;margin-top:4px;display:flex;align-items:center;justify-content:center;gap:4px;">
                        <span>লোড হচ্ছে</span>
                        <span style="display:inline-flex;gap:3px;margin-left:2px;">
                            <i style="width:4px;height:4px;border-radius:999px;background:#10b981;animation:atrbdDot 1.1s infinite ease-in-out 0s;"></i>
                            <i style="width:4px;height:4px;border-radius:999px;background:#10b981;animation:atrbdDot 1.1s infinite ease-in-out 0.18s;"></i>
                            <i style="width:4px;height:4px;border-radius:999px;background:#fbbf24;animation:atrbdDot 1.1s infinite ease-in-out 0.36s;"></i>
                        </span>
                    </div>
                </div>
            </div>
            <style>
                @keyframes atrbdBar{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}
                @keyframes atrbdSpin{to{transform:rotate(360deg)}}
                @keyframes atrbdSpinRev{to{transform:rotate(-360deg)}}
                @keyframes atrbdPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
                @keyframes atrbdDot{0%,80%,100%{transform:translateY(0);opacity:.45}40%{transform:translateY(-3.5px);opacity:1}}
            </style>
            <script>
                setTimeout(function(){
                    var el=document.getElementById('initial-page-loader');
                    if(el){el.style.opacity='0';setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);},300);}
                },2200);
            </script>
        </div>

        @inertia

        <!-- Custom Footer Scripts (Admin Database) -->
        {!! \App\Models\PlatformSetting::get('custom_footer_scripts', '') !!}

        <!-- PWA Early Install Capture & Service Worker Registration -->
        <script>
            window.__atrbdDeferredPrompt = null;
            window.addEventListener('beforeinstallprompt', function (e) {
                e.preventDefault();
                window.__atrbdDeferredPrompt = e;
                window.dispatchEvent(new CustomEvent('atrbd:pwa-installable'));
            });
            if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
                window.addEventListener('load', function () {
                    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function (reg) {
                        window.__atrbdSwReg = reg;
                        if (reg.waiting) {
                            window.dispatchEvent(new CustomEvent('atrbd:pwa-update-ready'));
                        }
                        reg.addEventListener('updatefound', function () {
                            var newWorker = reg.installing;
                            if (!newWorker) return;
                            newWorker.addEventListener('statechange', function () {
                                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                    window.dispatchEvent(new CustomEvent('atrbd:pwa-update-ready'));
                                }
                            });
                        });
                    }).catch(function () {});
                });
            }
        </script>
    </body>
</html>
