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
        <!-- Google Fonts: Inter, Hind Siliguri, Noto Serif Bengali, Noto Sans Bengali, Anek Bangla, Tiro Bangla, Baloo Da 2, Galada, Mina, Atma -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@400;500;600;700;800&family=Atma:wght@500;700&family=Baloo+Da+2:wght@500;600;700;800&family=Galada&family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700;800&family=Mina:wght@400;700&family=Noto+Sans+Bengali:wght@400;600;700;800&family=Noto+Serif+Bengali:wght@400;600;700;800&family=Tiro+Bangla:ital@0;1&display=swap">
        <link href="https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@400;500;600;700;800&family=Atma:wght@500;700&family=Baloo+Da+2:wght@500;600;700;800&family=Galada&family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700;800&family=Mina:wght@400;700&family=Noto+Sans+Bengali:wght@400;600;700;800&family=Noto+Serif+Bengali:wght@400;600;700;800&family=Tiro+Bangla:ital@0;1&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
        <noscript>
            <link href="https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@400;500;600;700;800&family=Atma:wght@500;700&family=Baloo+Da+2:wght@500;600;700;800&family=Galada&family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700;800&family=Mina:wght@400;700&family=Noto+Sans+Bengali:wght@400;600;700;800&family=Noto+Serif+Bengali:wght@400;600;700;800&family=Tiro+Bangla:ital@0;1&display=swap" rel="stylesheet">
        </noscript>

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
        <!-- Initial Instant Loader (Smoothly fades out once React mounts) -->
        <div id="initial-page-loader" style="position:fixed;inset:0;z-index:99999;background:#f0fdf4;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Bornomala','Hind Siliguri',system-ui,-apple-system,sans-serif;transition:opacity 0.25s ease-out;">
            <div style="width:52px;height:52px;border-radius:16px;background:linear-gradient(135deg,{{ e($uiPrimaryColor) }},{{ e($uiSecondaryColor) }});display:flex;align-items:center;justify-content:center;box-shadow:0 12px 28px -6px rgba(10,107,10,0.32);margin-bottom:16px;">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
                    <circle cx="9" cy="9" r="2"/>
                    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
                </svg>
            </div>
            <div style="width:24px;height:24px;border:3px solid #dcfce7;border-top-color:{{ e($uiPrimaryColor) }};border-radius:50%;animation:ffSpin 0.75s linear infinite;"></div>
            <style>@keyframes ffSpin{to{transform:rotate(360deg)}}</style>
            <div id="loader-fallback-prompt" style="display:none;margin-top:16px;text-align:center;">
                <p style="font-size:12px;color:#64748B;margin:0 0 8px 0;">লোড হতে কিছুটা সময় নিচ্ছে?</p>
                <button onclick="window.location.reload()" style="padding:6px 14px;font-size:11px;font-weight:700;color:{{ e($uiPrimaryColor) }};background:#dcfce7;border:1px solid #86efac;border-radius:8px;cursor:pointer;">রিফ্রেশ করুন</button>
            </div>
            <script>
                setTimeout(function(){
                    var fb = document.getElementById('loader-fallback-prompt');
                    if (fb) fb.style.display = 'block';
                }, 4000);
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
