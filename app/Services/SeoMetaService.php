<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SeoMetaService
{
    /**
     * Resolve complete server-side SEO metadata and JSON-LD graph for the current Inertia page.
     *
     * @param  array<string, mixed>  $page
     * @return array<string, mixed>
     */
    public function resolve(Request $request, array $page): array
    {
        $siteName = (string) PlatformSetting::get('site_name', config('app.name', 'ATRBD'));
        $siteTagline = (string) PlatformSetting::get('site_tagline', 'Create. Customize. Celebrate.');
        $metaTitleSetting = trim((string) PlatformSetting::get('meta_title', ''));
        $defaultDescription = (string) PlatformSetting::get(
            'meta_description',
            'বাংলাদেশের জনপ্রিয় ফটো ফ্রেম, টুইবন, নিউজ ফটো কার্ড, AI ডিজাইন স্টুডিও ও ইউটিলিটি টুলস প্ল্যাটফর্ম — ATRBD (atrbd.com)।'
        );
        $defaultKeywords = (string) PlatformSetting::get(
            'meta_keywords',
            'atrbd, ফটো ফ্রেম, photo frame bangladesh, news photo card, twibbon bangladesh, campaign frame, ai background remover, নিউজ কার্ড মেকার, atrbd.com'
        );
        $twitterHandle = (string) PlatformSetting::get('twitter_handle', '@atrbd');
        $googleVerification = (string) PlatformSetting::get('google_site_verification', '');
        $facebookDomainVerification = (string) PlatformSetting::get('facebook_domain_verification', 'gk7meroc71wme4horkvig4upw3zuak');

        $defaultOg = $this->resolveDefaultOgImage($siteName);
        $component = (string) ($page['component'] ?? '');
        $props = is_array($page['props'] ?? null) ? $page['props'] : [];
        $path = trim($request->path(), '/');

        $htmlLang = 'bn';
        $ogLocale = 'bn_BD';
        $ogLocaleAlternate = 'en_US';
        $robots = $this->isPrivatePath($path, $component)
            ? 'noindex, nofollow'
            : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

        $metaTitle = $metaTitleSetting !== '' ? $metaTitleSetting : "{$siteName} - {$siteTagline}";
        $metaDescription = $defaultDescription;
        $metaKeywords = $defaultKeywords;
        $canonicalUrl = url()->current();
        $ogType = 'website';
        $ogImage = $defaultOg['url'];
        $ogImageWidth = $defaultOg['width'];
        $ogImageHeight = $defaultOg['height'];
        $ogImageType = $defaultOg['type'];
        $ogImageAlt = $siteName;
        $graph = [];

        $homeCrumb = ['name' => 'হোম', 'url' => url('/')];

        if ($component === 'Campaigns/Editor') {
            $campaignData = is_array($props['campaign'] ?? null) ? $props['campaign'] : [];
            $slug = (string) ($campaignData['slug'] ?? '');
            $title = $this->formatBilingualTitle($campaignData['title'] ?? 'Photo Editor', $campaignData['title_bn'] ?? null);
            $metaTitle = "{$title} — ফটো এডিটর | {$siteName}";
            $metaDescription = $this->extractCampaignDescription($campaignData, $defaultDescription);
            $canonicalUrl = $slug !== '' ? route('campaigns.show', $slug) : url()->current();
            $robots = 'noindex, follow';
            if ($slug !== '') {
                $ver = ! empty($campaignData['updated_at']) ? strtotime((string) $campaignData['updated_at']) : null;
                $ogImage = route('campaigns.og-image', $slug).($ver ? '?v='.$ver : '');
                $ogImageWidth = 1200;
                $ogImageHeight = 630;
                $ogImageType = $this->resolveOgMimeType((string) ($campaignData['og_image_url'] ?? ''));
                $ogImageAlt = (string) ($campaignData['title'] ?? $siteName);
            }
        } elseif ($component === 'Campaigns/Show' && is_array($props['campaign'] ?? null) && ! empty($props['campaign']['slug'])) {
            $campaignData = $props['campaign'];
            $slug = (string) $campaignData['slug'];
            $title = $this->formatBilingualTitle($campaignData['title'] ?? 'Campaign Frame', $campaignData['title_bn'] ?? null);
            $categoryData = is_array($campaignData['category'] ?? null) ? $campaignData['category'] : null;
            $catLabel = $categoryData ? ($categoryData['name_bn'] ?? $categoryData['name'] ?? '') : '';

            $metaTitle = $catLabel !== '' ? "{$title} | {$catLabel} | {$siteName}" : "{$title} | {$siteName}";
            $metaDescription = $this->extractCampaignDescription($campaignData, $defaultDescription);
            $metaKeywords = (! empty($campaignData['tags']) ? $campaignData['tags'].', ' : '').$defaultKeywords;
            $canonicalUrl = route('campaigns.show', $slug);
            $ogType = 'article';
            $ver = ! empty($campaignData['updated_at']) ? strtotime((string) $campaignData['updated_at']) : null;
            $ogImage = route('campaigns.og-image', $slug).($ver ? '?v='.$ver : '');
            $ogImageWidth = 1200;
            $ogImageHeight = 630;
            $ogImageType = $this->resolveOgMimeType((string) ($campaignData['og_image_url'] ?? ''));
            $ogImageAlt = (string) ($campaignData['title_bn'] ?? $campaignData['title'] ?? $siteName);

            $creativeWork = [
                '@type' => 'CreativeWork',
                'name' => $campaignData['title_bn'] ?? $campaignData['title'] ?? '',
                'alternateName' => $campaignData['title'] ?? '',
                'headline' => $metaTitle,
                'description' => $metaDescription,
                'inLanguage' => ! empty($campaignData['title_bn']) ? 'bn-BD' : 'en',
                'keywords' => $campaignData['tags'] ?? $defaultKeywords,
                'image' => $ogImage,
                'url' => $canonicalUrl,
                'datePublished' => $campaignData['created_at'] ?? now()->toIso8601String(),
                'dateModified' => $campaignData['updated_at'] ?? ($campaignData['created_at'] ?? now()->toIso8601String()),
                'publisher' => [
                    '@type' => 'Organization',
                    'name' => $siteName,
                    'logo' => [
                        '@type' => 'ImageObject',
                        'url' => url('/icons/icon-512.png?v=5'),
                    ],
                ],
            ];

            if (! empty($campaignData['creator']['name'])) {
                $creativeWork['author'] = [
                    '@type' => 'Person',
                    'name' => (string) $campaignData['creator']['name'],
                ];
            }

            if (! empty($campaignData['is_premium']) && (float) ($campaignData['price'] ?? 0) > 0) {
                $creativeWork['offers'] = [
                    '@type' => 'Offer',
                    'price' => number_format((float) $campaignData['price'], 2, '.', ''),
                    'priceCurrency' => 'BDT',
                    'availability' => 'https://schema.org/InStock',
                    'url' => $canonicalUrl,
                ];
            }

            $crumbs = [$homeCrumb];
            if ($categoryData && ! empty($categoryData['slug'])) {
                $crumbs[] = [
                    'name' => (string) ($categoryData['name_bn'] ?? $categoryData['name']),
                    'url' => route('categories.show', $categoryData['slug']),
                ];
            } else {
                $crumbs[] = ['name' => 'এক্সপ্লোর', 'url' => route('campaigns.explore')];
            }
            $crumbs[] = ['name' => (string) ($campaignData['title_bn'] ?? $campaignData['title'] ?? 'ফ্রেম'), 'url' => $canonicalUrl];

            $graph[] = $creativeWork;
            $graph[] = $this->breadcrumbSchema($crumbs);
        } elseif ($component === 'Resources/Show' && is_array($props['resource'] ?? null) && ! empty($props['resource']['slug'])) {
            $resource = $props['resource'];
            $slug = (string) $resource['slug'];
            $title = $this->formatBilingualTitle($resource['title'] ?? 'Design Resource', $resource['title_bn'] ?? null);
            $catName = Str::headline((string) ($resource['category'] ?? 'design'));
            $metaTitle = "{$title} ({$catName} ".strtoupper((string) ($resource['file_format'] ?? '')).") | {$siteName}";
            $descRaw = trim(strip_tags((string) ($resource['description'] ?? '')));
            $metaDescription = $descRaw !== ''
                ? Str::limit($descRaw, 160)
                : "{$title} — {$catName} ডিজাইন রিসোর্স (".strtoupper((string) ($resource['file_format'] ?? 'FILE')).") ডাউনলোড করুন {$siteName} থেকে।";
            $metaKeywords = "{$catName}, {$resource['file_format']}, design resource bangladesh, {$defaultKeywords}";
            $canonicalUrl = route('resources.show', $slug);
            $ogType = ! empty($resource['is_premium']) ? 'product' : 'article';
            if (! empty($resource['preview_url']) && ! str_ends_with(strtolower((string) $resource['preview_url']), '.svg')) {
                $previewFull = str_starts_with((string) $resource['preview_url'], 'http')
                    ? (string) $resource['preview_url']
                    : url((string) $resource['preview_url']);
                $ogImage = $previewFull;
                $ogImageAlt = $title;
                $dims = $this->localImageDimensions((string) $resource['preview_url']);
                if ($dims !== null) {
                    $ogImageWidth = $dims['width'];
                    $ogImageHeight = $dims['height'];
                    $ogImageType = $dims['type'];
                }
            }

            $resSchema = [
                '@type' => ! empty($resource['is_premium']) ? 'Product' : 'CreativeWork',
                'name' => (string) ($resource['title_bn'] ?? $resource['title']),
                'description' => $metaDescription,
                'image' => $ogImage,
                'url' => $canonicalUrl,
                'datePublished' => $resource['created_at'] ?? now()->toIso8601String(),
                'dateModified' => $resource['updated_at'] ?? ($resource['created_at'] ?? now()->toIso8601String()),
                'offers' => [
                    '@type' => 'Offer',
                    'price' => ! empty($resource['is_premium']) ? number_format((float) ($resource['price'] ?? 0), 2, '.', '') : '0',
                    'priceCurrency' => 'BDT',
                    'availability' => 'https://schema.org/InStock',
                    'url' => $canonicalUrl,
                ],
            ];
            if (! empty($resource['creator']['name'])) {
                $resSchema['brand'] = [
                    '@type' => 'Person',
                    'name' => (string) $resource['creator']['name'],
                ];
            }

            $graph[] = $resSchema;
            $graph[] = $this->breadcrumbSchema([
                $homeCrumb,
                ['name' => 'ডিজাইন রিসোর্স', 'url' => route('resources.index')],
                ['name' => (string) ($resource['title_bn'] ?? $resource['title']), 'url' => $canonicalUrl],
            ]);
        } elseif ($component === 'Creators/Show' && ! empty($props['profile'])) {
            $prof = (array) $props['profile'];
            $pName = trim((string) ($prof['name'] ?? 'Creator'));
            $pUser = trim((string) ($prof['username'] ?? ''));
            $pBio = trim(strip_tags((string) ($prof['bio'] ?? '')));
            $metaTitle = "{$pName} (@{$pUser}) — ক্রিয়েটর প্রোফাইল | {$siteName}";
            $metaDescription = Str::limit($pBio !== '' ? $pBio : "{$pName}-এর তৈরি বাংলা ফটো ফ্রেম, ডিজাইন রিসোর্স ও ব্যাজ পোর্টফোলিও দেখুন {$siteName}-এ।", 160);
            $metaKeywords = "{$pName}, {$pUser}, atrbd creator, photo frame designer bangladesh, {$defaultKeywords}";
            $canonicalUrl = url('/@'.$pUser);
            if (! empty($prof['avatar_url'])) {
                $ogImage = str_starts_with((string) $prof['avatar_url'], 'http')
                    ? (string) $prof['avatar_url']
                    : url((string) $prof['avatar_url']);
            }
            $graph[] = [
                '@type' => 'ProfilePage',
                'name' => $metaTitle,
                'url' => $canonicalUrl,
                'mainEntity' => [
                    '@type' => 'Person',
                    'name' => $pName,
                    'alternateName' => '@'.$pUser,
                    'description' => $metaDescription,
                    'image' => $ogImage,
                    'url' => $canonicalUrl,
                ],
            ];
            $graph[] = $this->breadcrumbSchema([
                $homeCrumb,
                ['name' => 'ক্রিয়েটর', 'url' => route('creators.index')],
                ['name' => $pName, 'url' => $canonicalUrl],
            ]);
        } elseif ($component === 'Campaigns/Explore') {
            $activeCategory = is_array($props['activeCategory'] ?? null) ? $props['activeCategory'] : null;
            $hasFilterQuery = $request->filled('search')
                || $request->filled('q')
                || ($request->filled('tier') && $request->query('tier') !== 'all')
                || ($request->filled('sort') && $request->query('sort') !== 'trending')
                || ((int) $request->query('page', 1) > 1);

            if ($activeCategory && ! empty($activeCategory['slug'])) {
                $catTitle = $this->formatBilingualTitle($activeCategory['name'] ?? 'Category', $activeCategory['name_bn'] ?? null);
                $catDesc = trim(strip_tags((string) ($activeCategory['description_bn'] ?? $activeCategory['description'] ?? '')));
                $metaTitle = "{$catTitle} ফটো ফ্রেম ও ক্যাম্পেইন | {$siteName}";
                $metaDescription = $catDesc !== ''
                    ? Str::limit($catDesc, 160)
                    : "{$catTitle} সম্পর্কিত জনপ্রিয় বাংলা ফটো ফ্রেম, টুইবন ও সোশ্যাল ক্যাম্পেইন। ১ ক্লিকে নিজের ছবি যুক্ত করে HD ডাউনলোড করুন।";
                $metaKeywords = "{$catTitle}, {$activeCategory['slug']} frame, {$defaultKeywords}";
                $canonicalUrl = route('categories.show', $activeCategory['slug']);
                $catVer = ! empty($activeCategory['updated_at']) ? strtotime((string) $activeCategory['updated_at']) : null;
                $ogImage = route('categories.og-image', $activeCategory['slug']).($catVer ? '?v='.$catVer : '');
                $ogImageWidth = 1200;
                $ogImageHeight = 630;
                $ogImageType = 'image/png';
                $ogImageAlt = $catTitle;
                $graph[] = $this->breadcrumbSchema([
                    $homeCrumb,
                    ['name' => 'ক্যাটাগরি', 'url' => route('campaigns.categories')],
                    ['name' => (string) ($activeCategory['name_bn'] ?? $activeCategory['name']), 'url' => $canonicalUrl],
                ]);
                if ($hasFilterQuery) {
                    $robots = 'noindex, follow';
                }
            } else {
                $metaTitle = "ফটো ফ্রেম ও ক্যাম্পেইন এক্সপ্লোর করুন | {$siteName}";
                $metaDescription = 'বাংলাদেশের হাজারো ট্রেন্ডিং ফটো ফ্রেম, টুইবন ও সোশ্যাল মিডিয়া ক্যাম্পেইন খুঁজুন। পছন্দসই ফ্রেমে ছবি বসিয়ে ১ ক্লিকে HD ডাউনলোড করুন।';
                $canonicalUrl = route('campaigns.explore');
                $graph[] = $this->breadcrumbSchema([
                    $homeCrumb,
                    ['name' => 'এক্সপ্লোর', 'url' => $canonicalUrl],
                ]);
                if ($hasFilterQuery || $request->filled('category')) {
                    $robots = 'noindex, follow';
                }
            }
        } elseif ($component === 'Tools/Suite' && ! empty($props['activeTool'])) {
            $toolMeta = $this->toolSeo((string) $props['activeTool'], $siteName);
            $metaTitle = $toolMeta['title'];
            $metaDescription = $toolMeta['description'];
            $metaKeywords = $toolMeta['keywords'].', '.$defaultKeywords;
            $canonicalUrl = $toolMeta['canonical'];
            $graph[] = $this->softwareAppSchema($toolMeta['app_name'], $metaDescription, $canonicalUrl, 'UtilitiesApplication');
            $graph[] = $this->breadcrumbSchema([
                $homeCrumb,
                ['name' => 'ইউটিলিটি টুলস', 'url' => route('tools.index')],
                ['name' => $toolMeta['app_name'], 'url' => $canonicalUrl],
            ]);
        } else {
            $staticMeta = $this->componentSeo($component, $siteName, $siteTagline, $metaTitleSetting, $defaultDescription, $defaultKeywords, $request);
            $metaTitle = $staticMeta['title'];
            $metaDescription = $staticMeta['description'];
            $metaKeywords = $staticMeta['keywords'];
            $canonicalUrl = $staticMeta['canonical'];
            if (isset($staticMeta['robots'])) {
                $robots = $staticMeta['robots'];
            }
            $graph = $staticMeta['graph'] ?? [];
        }

        if ($component === 'Home') {
            $org = $this->organizationSchema($siteName, $defaultDescription);
            $website = [
                '@type' => 'WebSite',
                'name' => $siteName,
                'url' => url('/'),
                'inLanguage' => 'bn-BD',
                'description' => $defaultDescription,
                'potentialAction' => [
                    '@type' => 'SearchAction',
                    'target' => url('/explore').'?search={search_term_string}',
                    'query-input' => 'required name=search_term_string',
                ],
            ];
            array_unshift($graph, $website, $org);
        } elseif ($graph === [] && ! str_starts_with($robots, 'noindex')) {
            $graph[] = $this->organizationSchema($siteName, $defaultDescription);
        }

        return [
            'html_lang' => $htmlLang,
            'site_name' => $siteName,
            'title' => $metaTitle,
            'description' => $metaDescription,
            'keywords' => $metaKeywords,
            'canonical' => $canonicalUrl,
            'robots' => $robots,
            'og_type' => $ogType,
            'og_locale' => $ogLocale,
            'og_locale_alternate' => $ogLocaleAlternate,
            'og_image' => $ogImage,
            'og_image_width' => $ogImageWidth,
            'og_image_height' => $ogImageHeight,
            'og_image_type' => $ogImageType,
            'og_image_alt' => $ogImageAlt,
            'twitter_handle' => $twitterHandle,
            'google_verification' => $googleVerification,
            'facebook_domain_verification' => $facebookDomainVerification,
            'json_ld' => [
                '@context' => 'https://schema.org',
                '@graph' => $graph,
            ],
        ];
    }

    /**
     * Resolve MIME type for an optional custom OG image URL.
     */
    private function resolveOgMimeType(string $path): string
    {
        $ext = strtolower(pathinfo(parse_url($path, PHP_URL_PATH) ?: '', PATHINFO_EXTENSION));

        return match ($ext) {
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            default => 'image/png',
        };
    }

    /**
     * Unicode-safe slug helper so pure Bengali titles never produce empty slugs or filenames.
     */
    public static function slugify(string $value, string $fallback = 'item'): string
    {
        $ascii = Str::slug($value);
        if ($ascii !== '') {
            return $ascii;
        }

        $unicode = trim((string) preg_replace('/[^\p{L}\p{N}]+/u', '-', mb_strtolower(trim($value), 'UTF-8')), '-');
        if ($unicode !== '') {
            return Str::limit($unicode, 120, '');
        }

        return $fallback;
    }

    /**
     * Determine whether a route path or Inertia component should be blocked from indexing.
     */
    private function isPrivatePath(string $path, string $component): bool
    {
        $privatePrefixes = [
            'login',
            'register',
            'forgot-password',
            'reset-password',
            'verify-email',
            'confirm-password',
            'logout',
            'dashboard',
            'profile',
            'admin',
            'creator',
            'campaigns/create',
            'payments',
            'payment',
            'checkout',
            'bkash',
            'invoices',
            'support',
            'notifications',
            'social-automation',
            'news-card/setup',
            'news-card/my-cards',
            'news-card/automation',
            'news-card/auto-news',
            'news-card/buy-pack',
            'daily-card/auto-post',
            'phone',
            'auth',
        ];

        foreach ($privatePrefixes as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                return true;
            }
        }

        if (preg_match('#^campaigns/[^/]+/(edit|editor)$#', $path) === 1) {
            return true;
        }

        if (preg_match('#^(Admin|Auth|Dashboard|Profile|Creator|Support|Social)/#', $component) === 1) {
            return true;
        }

        return in_array($component, ['Dashboard', 'Welcome', 'Campaigns/Create', 'Campaigns/Edit', 'Campaigns/Editor'], true);
    }

    /**
     * Resolve metadata for static/directory Inertia pages.
     *
     * @return array<string, mixed>
     */
    private function componentSeo(
        string $component,
        string $siteName,
        string $siteTagline,
        string $metaTitleSetting,
        string $defaultDescription,
        string $defaultKeywords,
        Request $request
    ): array {
        $homeCrumb = ['name' => 'হোম', 'url' => url('/')];

        switch ($component) {
            case 'Home':
                return [
                    'title' => $metaTitleSetting !== '' ? $metaTitleSetting : "{$siteName} - {$siteTagline}",
                    'description' => $defaultDescription,
                    'keywords' => $defaultKeywords,
                    'canonical' => url('/'),
                    'graph' => [
                        $this->faqSchema([
                            [
                                'q' => 'ATRBD-তে কি ফ্রিতে ফটো ফ্রেম তৈরি করা যায়?',
                                'a' => 'হ্যাঁ, ATRBD-তে শত শত ফ্রি ফটো ফ্রেম, টুইবন ও নিউজ কার্ড টেমপ্লেট সম্পূর্ণ ফ্রিতে ব্যবহার করে HD কোয়ালিটিতে ডাউনলোড করা যায়।',
                            ],
                            [
                                'q' => 'নিউজ ফটো কার্ড মেকার কীভাবে কাজ করে?',
                                'a' => 'যেকোনো বাংলা নিউজ লিংক পেস্ট করুন অথবা শিরোনাম ও ছবি দিয়ে ব্র্যান্ডেড টেমপ্লেট সিলেক্ট করে এক ক্লিকে নিউজ ফটো কার্ড ডাউনলোড করুন।',
                            ],
                            [
                                'q' => 'AI ব্যাকগ্রাউন্ড রিমুভার ব্যবহার করতে কি কোনো সফটওয়্যার লাগে?',
                                'a' => 'না, সরাসরি ব্রাউজারেই ১ ক্লিকে ছবির ব্যাকগ্রাউন্ড রিমুভ করে ট্রান্সপারেন্ট PNG ডাউনলোড করা যায়।',
                            ],
                        ]),
                    ],
                ];

            case 'Campaigns/Trending':
                return [
                    'title' => "ট্রেন্ডিং ফটো ফ্রেম ও ভাইরাল ক্যাম্পেইন | {$siteName}",
                    'description' => 'বাংলাদেশে এখন সবচেয়ে বেশি ব্যবহৃত ও ট্রেন্ডিং ফটো ফ্রেম, প্রোফাইল পিকচার ব্যাজ এবং সোশ্যাল ক্যাম্পেইনগুলো দেখুন।',
                    'keywords' => "trending photo frame, viral twibbon bangladesh, {$defaultKeywords}",
                    'canonical' => route('campaigns.trending'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'ট্রেন্ডিং', 'url' => route('campaigns.trending')]])],
                ];

            case 'Campaigns/Categories':
                return [
                    'title' => "সব ফটো ফ্রেম ক্যাটাগরি | {$siteName}",
                    'description' => 'জাতীয় দিবস, ইসলামিক, ঈদ, রাজনৈতিক, শিক্ষা, উৎসব ও সামাজিক ক্যাম্পেইনসহ সব ক্যাটাগরির ফটো ফ্রেম এক জায়গায়।',
                    'keywords' => "photo frame categories, bangladesh festival frame, {$defaultKeywords}",
                    'canonical' => route('campaigns.categories'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'ক্যাটাগরি', 'url' => route('campaigns.categories')]])],
                ];

            case 'NewsCard/Index':
                return [
                    'title' => "নিউজ ফটো কার্ড মেকার — ১ ক্লিকে বাংলা নিউজ কার্ড | {$siteName}",
                    'description' => 'অনলাইন নিউজ পোর্টাল ও ফেসবুক পেজের জন্য প্রফেশনাল বাংলা নিউজ ফটো কার্ড তৈরি করুন। অটো নিউজ লিংক ইমপোর্ট, ব্রেকিং ও স্পোর্টস টেমপ্লেট।',
                    'keywords' => "নিউজ ফটো কার্ড মেকার, news photo card maker bangladesh, bangla news card generator, {$defaultKeywords}",
                    'canonical' => route('news-card.index'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD নিউজ ফটো কার্ড মেকার', 'অনলাইন নিউজ পোর্টাল ও পেজের জন্য ১-ক্লিক বাংলা নিউজ ফটো কার্ড মেকার।', route('news-card.index')),
                        $this->breadcrumbSchema([$homeCrumb, ['name' => 'নিউজ কার্ড', 'url' => route('news-card.index')]]),
                    ],
                ];

            case 'NewsCard/Maker':
                return [
                    'title' => "লাইভ নিউজ কার্ড ডিজাইনার স্টুডিও | {$siteName}",
                    'description' => 'শিরোনাম, ছবি ও লোগো বসিয়ে মুহূর্তেই HD নিউজ ফটো কার্ড ডিজাইন ও ডাউনলোড করুন।',
                    'keywords' => "news card maker, live news card editor, {$defaultKeywords}",
                    'canonical' => route('news-card.maker'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD লাইভ নিউজ কার্ড স্টুডিও', 'ব্রাউজারেই বাংলা নিউজ ফটো কার্ড ডিজাইন ও HD এক্সপোর্ট স্টুডিও।', route('news-card.maker')),
                        $this->breadcrumbSchema([
                            $homeCrumb,
                            ['name' => 'নিউজ কার্ড', 'url' => route('news-card.index')],
                            ['name' => 'মেকার স্টুডিও', 'url' => route('news-card.maker')],
                        ]),
                    ],
                ];

            case 'NewsCard/VideoMaker':
                return [
                    'title' => "নিউজ ভিডিও ও রিলস মেকার (AI ভয়েস ও স্ক্রিপ্টসহ) | {$siteName}",
                    'description' => 'নিউজ শিরোনাম থেকে AI স্ক্রিপ্ট ও বাংলা ভয়েসওভারসহ আকর্ষণীয় শর্ট নিউজ ভিডিও/রিলস তৈরি করুন।',
                    'keywords' => "news video maker bangla, ai news reels generator, {$defaultKeywords}",
                    'canonical' => route('news-card.video'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD নিউজ ভিডিও মেকার', 'AI স্ক্রিপ্ট ও বাংলা ভয়েসসহ নিউজ রিলস মেকার।', route('news-card.video')),
                        $this->breadcrumbSchema([
                            $homeCrumb,
                            ['name' => 'নিউজ কার্ড', 'url' => route('news-card.index')],
                            ['name' => 'ভিডিও মেকার', 'url' => route('news-card.video')],
                        ]),
                    ],
                ];

            case 'NewsCard/ApiDocs':
                return [
                    'title' => "নিউজ কার্ড ওয়েবহুক ও API ডকুমেন্টেশন | {$siteName}",
                    'description' => 'WordPress বা কাস্টম নিউজ পোর্টাল থেকে অটোমেটিক নিউজ ফটো কার্ড জেনারেট করতে ATRBD API ও Webhook ইন্টিগ্রেশন গাইড।',
                    'keywords' => "news card api, webhook news card generator, {$defaultKeywords}",
                    'canonical' => route('news-card.api-docs'),
                    'graph' => [
                        $this->breadcrumbSchema([
                            $homeCrumb,
                            ['name' => 'নিউজ কার্ড', 'url' => route('news-card.index')],
                            ['name' => 'API ডকুমেন্টেশন', 'url' => route('news-card.api-docs')],
                        ]),
                    ],
                ];

            case 'DailyCard/Index':
                return [
                    'title' => "৬৪ জেলার ডেইলি রেডি কার্ড — আজকের তারিখ, নামাজ ও হাদিস | {$siteName}",
                    'description' => 'বাংলাদেশের ৬৪ জেলার জন্য প্রতিদিনের রেডি সোশ্যাল কার্ড: বাংলা-ইংরেজি-হিজরি তারিখ, নামাজের সময়, কোরআন আয়াত, হাদিস ও শুভেচ্ছা কার্ড।',
                    'keywords' => "daily ready card bangladesh, আজকের তারিখ কার্ড, নামাজের সময় কার্ড, {$defaultKeywords}",
                    'canonical' => route('daily-card.index'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'ডেইলি রেডি কার্ড', 'url' => route('daily-card.index')]])],
                ];

            case 'AiStudio/Index':
                return [
                    'title' => "ATRBD AI ডিজাইন স্টুডিও — ক্যাপশন, পোস্টার ও ব্যাকগ্রাউন্ড | {$siteName}",
                    'description' => 'কৃত্রিম বুদ্ধিমত্তা (AI) দিয়ে বাংলা ক্যাপশন, নিউজ হেডলাইন, উৎসবের পোস্টার আইডিয়া ও স্মার্ট ফটো ব্যাকগ্রাউন্ড তৈরি করুন মুহূর্তেই।',
                    'keywords' => "ai design studio bangla, ai caption generator bangla, ai poster maker, {$defaultKeywords}",
                    'canonical' => route('ai.studio'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD AI ডিজাইন স্টুডিও', 'AI ক্যাপশন, হেডলাইন, পোস্টার ও ব্যাকগ্রাউন্ড জেনারেটর।', route('ai.studio')),
                        $this->breadcrumbSchema([$homeCrumb, ['name' => 'AI স্টুডিও', 'url' => route('ai.studio')]]),
                    ],
                ];

            case 'Tools/BgRemover':
                return [
                    'title' => "ফ্রি AI ব্যাকগ্রাউন্ড রিমুভার — ১ ক্লিকে ছবির ব্যাকগ্রাউন্ড সরান | {$siteName}",
                    'description' => 'কোনো ওয়াটারমার্ক ছাড়াই ১ ক্লিকে ছবির ব্যাকগ্রাউন্ড রিমুভ করে HD ট্রান্সপারেন্ট PNG ডাউনলোড করুন। পাসপোর্ট ছবি ও ফ্রেমের জন্য সেরা ফ্রি টুল।',
                    'keywords' => "background remover bangla, remove bg free hd, ছবির ব্যাকগ্রাউন্ড রিমুভ, {$defaultKeywords}",
                    'canonical' => route('tools.bg-remover'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD AI ব্যাকগ্রাউন্ড রিমুভার', '১ ক্লিকে ফ্রিতে ছবির ব্যাকগ্রাউন্ড সরানোর অনলাইন AI টুল।', route('tools.bg-remover')),
                        $this->faqSchema([
                            [
                                'q' => 'ব্যাকগ্রাউন্ড রিমুভ করতে কি ছবি সার্ভারে সেভ হয়?',
                                'a' => 'না, আধুনিক ব্রাউজার-ভিত্তিক AI মডেল সরাসরি আপনার ডিভাইসে ব্যাকগ্রাউন্ড প্রসেস করে, তাই আপনার ছবি নিরাপদ থাকে।',
                            ],
                            [
                                'q' => 'ট্রান্সপারেন্ট PNG কি ফ্রিতে ডাউনলোড করা যাবে?',
                                'a' => 'হ্যাঁ, কোনো সফটওয়্যার ছাড়াই সরাসরি উচ্চ রেজোলিউশনের PNG ফাইল ডাউনলোড করতে পারবেন।',
                            ],
                        ]),
                        $this->breadcrumbSchema([
                            $homeCrumb,
                            ['name' => 'ইউটিলিটি টুলস', 'url' => route('tools.index')],
                            ['name' => 'AI ব্যাকগ্রাউন্ড রিমুভার', 'url' => route('tools.bg-remover')],
                        ]),
                    ],
                ];

            case 'Tools/AiVoiceStudio':
                return [
                    'title' => "বাংলা AI ভয়েস স্টুডিও — ফ্রি টেক্সট থেকে MP3 অডিও | {$siteName}",
                    'description' => 'যেকোনো বাংলা বা ইংরেজি লেখা থেকে ১ ক্লিকে প্রাকৃতিক AI ভয়েস ও ডাউনলোডযোগ্য MP3 নারেশন তৈরি করুন। নিউজ রিল, ইউটিউব ও ফেসবুক ভিডিওর জন্য সেরা।',
                    'keywords' => "bangla ai voice generator, text to speech bangla mp3, বাংলা ভয়েস জেনারেটর, {$defaultKeywords}",
                    'canonical' => route('ai.voice'),
                    'graph' => [
                        $this->softwareAppSchema('বাংলা AI ভয়েস স্টুডিও', 'বাংলা লেখা থেকে MP3 অডিও নারেশন তৈরির AI টুল।', route('ai.voice')),
                        $this->breadcrumbSchema([$homeCrumb, ['name' => 'বাংলা AI ভয়েস স্টুডিও', 'url' => route('ai.voice')]]),
                    ],
                ];

            case 'Tools/SiteChecker':
                return [
                    'title' => "ফ্রি নিউজ সাইট চেকার — SEO, স্পিড ও RSS অডিট রিপোর্ট | {$siteName}",
                    'description' => 'আপনার নিউজ পোর্টাল বা ওয়েবসাইটের SEO, লোড স্পিড, Open Graph, মোবাইল রেডি ও RSS ফিড বিনামূল্যে স্ক্যান করে তাৎক্ষণিক অডিট রিপোর্ট পান।',
                    'keywords' => "free seo checker bangladesh, news portal audit, ওয়েবসাইট চেকার, {$defaultKeywords}",
                    'canonical' => route('site-checker.index'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD নিউজ সাইট চেকার', 'ফ্রি SEO, স্পিড ও RSS অডিট স্ক্যানার।', route('site-checker.index')),
                        $this->breadcrumbSchema([$homeCrumb, ['name' => 'নিউজ সাইট চেকার', 'url' => route('site-checker.index')]]),
                    ],
                ];

            case 'Tools/BotStudio':
                return [
                    'title' => "Telegram ও WhatsApp ফটোকার্ড বট স্টুডিও | {$siteName}",
                    'description' => 'টেলিগ্রাম বা হোয়াটসঅ্যাপে শুধু সংবাদের লিংক বা ছবি পাঠিয়ে স্বয়ংক্রিয়ভাবে ব্র্যান্ডেড নিউজ ফটো কার্ড তৈরি করুন।',
                    'keywords' => "telegram photocard bot, whatsapp news card bot, ফটোকার্ড বট, {$defaultKeywords}",
                    'canonical' => route('bots.studio'),
                    'graph' => [
                        $this->softwareAppSchema('ATRBD ফটোকার্ড বট স্টুডিও', 'Telegram ও WhatsApp ভিত্তিক স্বয়ংক্রিয় নিউজ ফটোকার্ড বট।', route('bots.studio')),
                        $this->breadcrumbSchema([$homeCrumb, ['name' => 'ফটোকার্ড বট স্টুডিও', 'url' => route('bots.studio')]]),
                    ],
                ];

            case 'Tools/Directory':
                return [
                    'title' => "১৪+ ফ্রি বাংলাদেশি ইউটিলিটি টুলস — নামাজ, ক্যালেন্ডার, যাকাত, জমি | {$siteName}",
                    'description' => 'বয়স, টাকা কথায়, জমি মাপা, GPA/CGPA, যাকাত ক্যালকুলেটর, ৬৪ জেলার নামাজ-রমজান সময়সূচি, বাংলা ক্যালেন্ডার, ছুটি, সাইট চেকার ও AI ভয়েস এক জায়গায়।',
                    'keywords' => "bangladesh utility tools, নামাজের সময়সূচি, জমি মাপার ক্যালকুলেটর, যাকাত ক্যালকুলেটর, {$defaultKeywords}",
                    'canonical' => route('tools.index'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'ইউটিলিটি টুলস', 'url' => route('tools.index')]])],
                ];

            case 'Resources/Index':
                $hasFilter = $request->filled('search') || $request->filled('q') || ($request->filled('category') && $request->query('category') !== 'all') || ((int) $request->query('page', 1) > 1);

                return [
                    'title' => "ডিজাইন রিসোর্স হাব — বাংলা ক্যালিগ্রাফি, টাইপোগ্রাফি, PSD, ভেক্টর | {$siteName}",
                    'description' => 'ফ্রি ও প্রিমিয়াম বাংলা ক্যালিগ্রাফি, টাইপোগ্রাফি, ভেক্টর, লোগো, আইকন ও PSD টেমপ্লেট ডাউনলোড করুন।',
                    'keywords' => "bangla calligraphy, psd template bangladesh, vector png free, {$defaultKeywords}",
                    'canonical' => route('resources.index'),
                    'robots' => $hasFilter ? 'noindex, follow' : null,
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'ডিজাইন রিসোর্স', 'url' => route('resources.index')]])],
                ];

            case 'Creators/Index':
                return [
                    'title' => "শীর্ষ ডিজাইনার ও ক্রিয়েটর লিডারবোর্ড | {$siteName}",
                    'description' => 'ATRBD-র সেরা ফটো ফ্রেম ডিজাইনার ও ভেরিফায়েড ক্রিয়েটরদের প্রোফাইল ও জনপ্রিয় কাজগুলো দেখুন।',
                    'keywords' => "atrbd creators, photo frame designers bangladesh, {$defaultKeywords}",
                    'canonical' => route('creators.index'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'ক্রিয়েটর', 'url' => route('creators.index')]])],
                ];

            case 'Polls/Index':
                return [
                    'title' => "পাবলিক পোল ও কমিউনিটি মতামত | {$siteName}",
                    'description' => 'চলমান কমিউনিটি ভোটিং ও পাবলিক পোলে অংশগ্রহণ করুন এবং লাইভ ফলাফল দেখুন।',
                    'keywords' => "public poll bangladesh, community voting, {$defaultKeywords}",
                    'canonical' => route('polls.index'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'পাবলিক পোল', 'url' => route('polls.index')]])],
                ];

            case 'Tutorials/Index':
                return [
                    'title' => "টিউটোরিয়াল ভিডিও ও গাইডলাইন | {$siteName}",
                    'description' => 'কীভাবে ফটো ফ্রেম তৈরি করবেন, নিউজ কার্ড ডিজাইন করবেন এবং AI স্টুডিও ব্যবহার করবেন — সহজ ভিডিও টিউটোরিয়াল।',
                    'keywords' => "photo frame tutorial bangla, news card tutorial, {$defaultKeywords}",
                    'canonical' => route('tutorials.index'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'টিউটোরিয়াল', 'url' => route('tutorials.index')]])],
                ];

            case 'Static/Pricing':
                return [
                    'title' => "প্রাইসিং ও PRO প্ল্যান — বিকাশ পেমেন্টসহ | {$siteName}",
                    'description' => 'ফ্রি ও PRO সাবস্ক্রিপশন প্যাকেজ তুলনা করুন। বিকাশ পেমেন্টের মাধ্যমে সাথে সাথে প্রিমিয়াম ফ্রেম, নিউজ কার্ড ও AI ফিচার আনলক করুন।',
                    'keywords' => "atrbd pricing, pro plan bangladesh, bkash payment, {$defaultKeywords}",
                    'canonical' => route('pricing'),
                    'graph' => [
                        $this->faqSchema([
                            [
                                'q' => 'কীভাবে পেমেন্ট করব?',
                                'a' => 'বিকাশ অনলাইন পেমেন্ট গেটওয়ের মাধ্যমে তাৎক্ষণিক পেমেন্ট করে PRO প্ল্যান বা প্রিমিয়াম ফ্রেম আনলক করা যায়।',
                            ],
                            [
                                'q' => 'PRO প্ল্যানে কী কী সুবিধা আছে?',
                                'a' => 'আনলিমিটেড নিউজ ফটো কার্ড, ওয়াটারমার্কমুক্ত HD এক্সপোর্ট, প্রিমিয়াম টেমপ্লেট অ্যাক্সেস ও বাড়তি AI ব্যবহারের সুবিধা।',
                            ],
                        ]),
                        $this->breadcrumbSchema([$homeCrumb, ['name' => 'প্রাইসিং', 'url' => route('pricing')]]),
                    ],
                ];

            case 'Static/HowItWorks':
                return [
                    'title' => "কীভাবে ব্যবহার করবেন — ধাপে ধাপে গাইড | {$siteName}",
                    'description' => 'ফ্রেম নির্বাচন, ছবি আপলোড, জুম/ক্রপ অ্যাডজাস্ট ও HD ডাউনলোড — ৩টি সহজ ধাপে ATRBD ব্যবহার করার সম্পূর্ণ গাইড।',
                    'keywords' => "how to use atrbd, photo frame guide bangla, {$defaultKeywords}",
                    'canonical' => route('how-it-works'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'কীভাবে কাজ করে', 'url' => route('how-it-works')]])],
                ];

            case 'Static/About':
                return [
                    'title' => "আমাদের সম্পর্কে | {$siteName}",
                    'description' => "{$siteName} বাংলাদেশের ডিজিটাল ফটো ফ্রেম, নিউজ ফটো কার্ড ও AI ডিজাইন প্ল্যাটফর্ম সম্পর্কে বিস্তারিত জানুন।",
                    'keywords' => "about atrbd, {$defaultKeywords}",
                    'canonical' => route('about'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'আমাদের সম্পর্কে', 'url' => route('about')]])],
                ];

            case 'Static/Contact':
                return [
                    'title' => "যোগাযোগ করুন | {$siteName}",
                    'description' => "{$siteName} টিমের সাথে সাপোর্ট, পার্টনারশিপ বা কাস্টম ফ্রেম ক্যাম্পেইনের জন্য যোগাযোগ করুন।",
                    'keywords' => "contact atrbd, support, {$defaultKeywords}",
                    'canonical' => route('contact'),
                    'graph' => [$this->breadcrumbSchema([$homeCrumb, ['name' => 'যোগাযোগ', 'url' => route('contact')]])],
                ];

            case 'Static/Privacy':
                return [
                    'title' => "গোপনীয়তা নীতি (Privacy Policy) | {$siteName}",
                    'description' => "{$siteName} ব্যবহারকারীদের ছবি, ডেটা সুরক্ষা ও গোপনীয়তা নীতিমালা।",
                    'keywords' => "privacy policy, {$defaultKeywords}",
                    'canonical' => route('privacy'),
                ];

            case 'Static/Terms':
                return [
                    'title' => "ব্যবহারের শর্তাবলি (Terms of Service) | {$siteName}",
                    'description' => "{$siteName} প্ল্যাটফর্ম, পেমেন্ট ও ডিজাইন রিসোর্স ব্যবহারের শর্তাবলি।",
                    'keywords' => "terms of service, {$defaultKeywords}",
                    'canonical' => route('terms'),
                ];

            default:
                $pageTitle = is_string($request->route()?->getName()) ? null : null;

                return [
                    'title' => $pageTitle ?: ($metaTitleSetting !== '' ? $metaTitleSetting : "{$siteName} - {$siteTagline}"),
                    'description' => $defaultDescription,
                    'keywords' => $defaultKeywords,
                    'canonical' => url()->current(),
                    'graph' => [],
                ];
        }
    }

    /**
     * Resolve rich unique SEO copy for all 12 Bangladesh utility tools.
     *
     * @return array{title: string, app_name: string, description: string, keywords: string, canonical: string}
     */
    private function toolSeo(string $slug, string $siteName): array
    {
        $map = [
            'age-calculator' => [
                'app_name' => 'বয়স ক্যালকুলেটর',
                'title' => "বয়স ক্যালকুলেটর — সঠিক বছর, মাস ও দিন হিসাব | {$siteName}",
                'description' => 'জন্ম তারিখ থেকে আজকের দিন বা যেকোনো তারিখে আপনার সঠিক বয়স বছর, মাস ও দিনে নির্ভুলভাবে হিসাব করুন।',
                'keywords' => 'বয়স ক্যালকুলেটর, age calculator bangladesh, boyos hisab',
                'canonical' => route('tools.show', 'age-calculator'),
            ],
            'taka-in-words' => [
                'app_name' => 'টাকা কথায় রূপান্তর',
                'title' => "টাকা কথায় রূপান্তর (বাংলা ও ইংরেজি) | {$siteName}",
                'description' => 'যেকোনো অঙ্কের টাকা ১ ক্লিকে বাংলায় (কোটি/লক্ষ/হাজার) ও ইংরেজিতে (Taka Only) নির্ভুলভাবে কথায় রূপান্তর করুন।',
                'keywords' => 'টাকা কথায়, taka in words bangla, amount to words converter',
                'canonical' => route('tools.show', 'taka-in-words'),
            ],
            'land-calculator' => [
                'app_name' => 'জমি মাপার ক্যালকুলেটর',
                'title' => "জমি মাপার ক্যালকুলেটর — শতাংশ, কাঠা, বিঘা, একর | {$siteName}",
                'description' => 'বাংলাদেশের প্রচলিত মাপে জমি কনভার্টার: শতাংশ, কাঠা, বিঘা, একর ও বর্গফুটের নির্ভুল রূপান্তর।',
                'keywords' => 'জমি মাপার ক্যালকুলেটর, land calculator bangladesh, shotangsho katha bigha',
                'canonical' => route('tools.show', 'land-calculator'),
            ],
            'gpa-calculator' => [
                'app_name' => 'GPA ও CGPA ক্যালকুলেটর',
                'title' => "GPA ও CGPA ক্যালকুলেটর — SSC, HSC ও বিশ্ববিদ্যালয় | {$siteName}",
                'description' => 'SSC, HSC, অনার্স ও মাস্টার্সের সাবজেক্ট/ক্রেডিট অনুযায়ী সঠিক GPA ও CGPA হিসাব করার সহজ ফ্রি ক্যালকুলেটর।',
                'keywords' => 'gpa calculator bangladesh, cgpa calculator, ssc hsc gpa hisab',
                'canonical' => route('tools.show', 'gpa-calculator'),
            ],
            'zakat-calculator' => [
                'app_name' => 'যাকাত ক্যালকুলেটর',
                'title' => "যাকাত ক্যালকুলেটর — নিসাবসহ ২.৫% যাকাত হিসাব | {$siteName}",
                'description' => 'নগদ টাকা, স্বর্ণ ও ঋণ বাদ দিয়ে নিসাব অনুযায়ী আপনার নির্ভুল ২.৫% যাকাতের পরিমাণ বের করুন।',
                'keywords' => 'যাকাত ক্যালকুলেটর, zakat calculator bangladesh, zakat hisab',
                'canonical' => route('tools.show', 'zakat-calculator'),
            ],
            'namaz-time' => [
                'app_name' => '৬৪ জেলার নামাজের সময়সূচি',
                'title' => "আজকের নামাজের সময়সূচি — বাংলাদেশের ৬৪ জেলা | {$siteName}",
                'description' => 'ঢাকা, চট্টগ্রাম, রাজশাহী, সিলেটসহ বাংলাদেশের ৬৪ জেলার প্রতিদিনের ফজর, জোহর, আসর, মাগরিব ও এশার সঠিক সময়সূচি।',
                'keywords' => 'আজকের নামাজের সময়সূচি, namaz time bangladesh, 64 district prayer time',
                'canonical' => route('tools.namaz-time'),
            ],
            'ramadan' => [
                'app_name' => 'রমজান সেহরি ও ইফতার সূচি',
                'title' => "সেহরি ও ইফতারের সময়সূচি — জেলাভিত্তিক রমজান ক্যালেন্ডার | {$siteName}",
                'description' => 'বাংলাদেশের ৬৪ জেলার সেহরির শেষ সময় ও ইফতারের সময়সূচি এক ক্লিকে দেখুন।',
                'keywords' => 'সেহরি ও ইফতারের সময়সূচি, ramadan calendar bangladesh, sehri iftar time',
                'canonical' => route('tools.ramadan'),
            ],
            'calendar' => [
                'app_name' => 'বাংলা, ইংরেজি ও হিজরি ক্যালেন্ডার',
                'title' => "আজকের বাংলা, ইংরেজি ও হিজরি তারিখ ক্যালেন্ডার | {$siteName}",
                'description' => 'আজকের বাংলা সন, ইংরেজি তারিখ ও হিজরি ক্যালেন্ডারসহ পূর্ণাঙ্গ মাসিক পঞ্জিকা।',
                'keywords' => 'বাংলা ক্যালেন্ডার, আজকের বাংলা তারিখ, hijri calendar bangladesh',
                'canonical' => route('tools.calendar'),
            ],
            'holidays' => [
                'app_name' => 'সরকারি ছুটির তালিকা',
                'title' => "বাংলাদেশের সরকারি ছুটির তালিকা (২০২৬-২৭) | {$siteName}",
                'description' => '২০২৬ ও ২০২৭ সালের বাংলাদেশের সব সাধারণ, নির্বাহী ও জাতীয় ছুটির সম্পূর্ণ তালিকা।',
                'keywords' => 'সরকারি ছুটির তালিকা ২০২৬, bangladesh govt holidays 2026 2027',
                'canonical' => route('tools.holidays'),
            ],
            'kobe' => [
                'app_name' => 'উৎসব ও দিবস কাউন্টডাউন',
                'title' => "কবে কোন দিবস — ঈদ, বৈশাখ ও জাতীয় দিবস কাউন্টডাউন | {$siteName}",
                'description' => 'পহেলা বৈশাখ, স্বাধীনতা দিবস, বিজয় দিবস ও প্রধান উৎসবগুলোর আর কত দিন বাকি তা লাইভ দেখুন।',
                'keywords' => 'উৎসব কাউন্টডাউন, পহেলা বৈশাখ কবে, festival countdown bangladesh',
                'canonical' => route('tools.kobe'),
            ],
            'tour' => [
                'app_name' => '৬৪ জেলার ভ্রমণ গাইড',
                'title' => "বাংলাদেশের ৬৪ জেলার ভ্রমণ গাইড ও দর্শনীয় স্থান | {$siteName}",
                'description' => '৮ বিভাগের সব ৬৪ জেলার তালিকা ও ভ্রমণ তথ্যের সহজ ডিরেক্টরি।',
                'keywords' => '৬৪ জেলার ভ্রমণ গাইড, bangladesh tour guide 64 districts',
                'canonical' => route('tools.tour'),
            ],
            'exam-routine' => [
                'app_name' => 'বোর্ড পরীক্ষার রুটিন',
                'title' => "SSC, HSC ও বোর্ড পরীক্ষার রুটিন ও সময়সূচি | {$siteName}",
                'description' => 'বাংলাদেশের শিক্ষা বোর্ডগুলোর সর্বশেষ SSC, HSC ও পরীক্ষার রুটিন তারিখ ও সময়সহ।',
                'keywords' => 'বোর্ড পরীক্ষার রুটিন, ssc exam routine, hsc exam routine bangladesh',
                'canonical' => route('tools.exam-routine'),
            ],
        ];

        return $map[$slug] ?? [
            'app_name' => Str::headline($slug),
            'title' => Str::headline($slug)." | ইউটিলিটি টুলস | {$siteName}",
            'description' => "ফ্রি বাংলাদেশি অনলাইন ইউটিলিটি টুলস — {$siteName}।",
            'keywords' => "{$slug}, utility tool bangladesh",
            'canonical' => route('tools.show', $slug),
        ];
    }

    /**
     * Resolve default 1200x630 OG image metadata accurately.
     *
     * @return array{url: string, width: int, height: int, type: string}
     */
    private function resolveDefaultOgImage(string $siteName): array
    {
        $customOg = trim((string) PlatformSetting::get('og_default_image', ''));
        if ($customOg !== '') {
            $url = str_starts_with($customOg, 'http') ? $customOg : url($customOg);
            $dims = $this->localImageDimensions($customOg);

            return [
                'url' => $url,
                'width' => $dims['width'] ?? 1200,
                'height' => $dims['height'] ?? 630,
                'type' => $dims['type'] ?? 'image/png',
            ];
        }

        if (file_exists(public_path('images/og-default.png'))) {
            return [
                'url' => url('/images/og-default.png'),
                'width' => 1200,
                'height' => 630,
                'type' => 'image/png',
            ];
        }

        return [
            'url' => url('/apple-touch-icon.png'),
            'width' => 180,
            'height' => 180,
            'type' => 'image/png',
        ];
    }

    /**
     * Safely read dimensions of a local public asset if present.
     *
     * @return array{width: int, height: int, type: string}|null
     */
    private function localImageDimensions(string $pathOrUrl): ?array
    {
        $path = parse_url($pathOrUrl, PHP_URL_PATH);
        if (! is_string($path) || $path === '') {
            return null;
        }
        $localPath = public_path(ltrim($path, '/'));
        if (! file_exists($localPath) || ! is_file($localPath)) {
            return null;
        }
        $info = @getimagesize($localPath);
        if (! is_array($info) || empty($info[0]) || empty($info[1])) {
            return null;
        }

        return [
            'width' => (int) $info[0],
            'height' => (int) $info[1],
            'type' => (string) ($info['mime'] ?? 'image/png'),
        ];
    }

    /**
     * Format bilingual title cleanly without repeating identical text.
     */
    private function formatBilingualTitle(string $enTitle, ?string $bnTitle): string
    {
        $en = trim($enTitle);
        $bn = trim((string) $bnTitle);
        if ($bn !== '' && $bn !== $en) {
            return "{$en} - {$bn}";
        }

        return $en !== '' ? $en : $bn;
    }

    /**
     * Build truncated campaign meta description.
     *
     * @param  array<string, mixed>  $campaignData
     */
    private function extractCampaignDescription(array $campaignData, string $defaultDescription): string
    {
        $raw = ! empty($campaignData['description_bn'])
            ? strip_tags((string) $campaignData['description_bn'])
            : (! empty($campaignData['description']) ? strip_tags((string) $campaignData['description']) : $defaultDescription);

        return Str::limit(trim($raw) !== '' ? trim($raw) : $defaultDescription, 160);
    }

    /**
     * @return array<string, mixed>
     */
    private function organizationSchema(string $siteName, string $defaultDescription): array
    {
        $orgEmail = (string) PlatformSetting::get('contact_email', 'info@atrbd.com');
        $orgPhone = (string) PlatformSetting::get('contact_phone', '+880 1777-028791');
        $orgAddress = (string) PlatformSetting::get('contact_address', 'শিলন্দা, শিয়ালকোল, সিরাজগঞ্জ (Shilonda, Shialkol, Sirajganj, Bangladesh)');

        $sameAs = array_values(array_filter([
            trim((string) PlatformSetting::get('social_facebook', '')),
            trim((string) PlatformSetting::get('social_twitter', '')),
            trim((string) PlatformSetting::get('social_instagram', '')),
            trim((string) PlatformSetting::get('social_youtube', '')),
        ], fn (string $u) => str_starts_with($u, 'http://') || str_starts_with($u, 'https://')));

        $org = [
            '@type' => 'Organization',
            'name' => $siteName,
            'url' => url('/'),
            'description' => $defaultDescription,
            'logo' => url('/icons/icon-512.png?v=5'),
            'email' => $orgEmail,
            'telephone' => $orgPhone,
            'contactPoint' => [
                '@type' => 'ContactPoint',
                'telephone' => $orgPhone,
                'email' => $orgEmail,
                'contactType' => 'customer support',
                'areaServed' => 'BD',
                'availableLanguage' => ['bn', 'en'],
            ],
            'address' => [
                '@type' => 'PostalAddress',
                'streetAddress' => $orgAddress,
                'addressLocality' => 'Sirajganj',
                'addressCountry' => 'BD',
            ],
        ];

        if ($sameAs !== []) {
            $org['sameAs'] = $sameAs;
        }

        return $org;
    }

    /**
     * @param  list<array{name: string, url: string}>  $items
     * @return array<string, mixed>
     */
    private function breadcrumbSchema(array $items): array
    {
        $list = [];
        foreach ($items as $idx => $item) {
            $list[] = [
                '@type' => 'ListItem',
                'position' => $idx + 1,
                'name' => $item['name'],
                'item' => $item['url'],
            ];
        }

        return [
            '@type' => 'BreadcrumbList',
            'itemListElement' => $list,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function softwareAppSchema(string $name, string $description, string $url, string $category = 'MultimediaApplication'): array
    {
        return [
            '@type' => 'SoftwareApplication',
            'name' => $name,
            'description' => $description,
            'url' => $url,
            'applicationCategory' => $category,
            'operatingSystem' => 'Web Browser',
            'inLanguage' => 'bn-BD',
            'offers' => [
                '@type' => 'Offer',
                'price' => '0',
                'priceCurrency' => 'BDT',
            ],
        ];
    }

    /**
     * @param  list<array{q: string, a: string}>  $faqs
     * @return array<string, mixed>
     */
    private function faqSchema(array $faqs): array
    {
        return [
            '@type' => 'FAQPage',
            'mainEntity' => array_map(fn (array $f) => [
                '@type' => 'Question',
                'name' => $f['q'],
                'acceptedAnswer' => [
                    '@type' => 'Answer',
                    'text' => $f['a'],
                ],
            ], $faqs),
        ];
    }
}
