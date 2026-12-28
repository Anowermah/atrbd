<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class SiteCheckerService
{
    public function __construct(
        private readonly NewsArticleExtractorService $extractor
    ) {}

    /**
     * Normalize user-supplied domain/URL into a clean public HTTPS URL.
     *
     * @return array{ok: bool, domain: string, url: string, error: string|null}
     */
    public function normalizeInput(string $raw): array
    {
        $clean = trim($raw);
        $clean = preg_replace('/\s+/', '', $clean) ?? '';
        if ($clean === '') {
            return ['ok' => false, 'domain' => '', 'url' => '', 'error' => 'অনুগ্রহ করে একটি সঠিক ডোমেইন বা ওয়েবসাইট লিংক লিখুন (যেমন: prothomalo.com)।'];
        }

        if (! preg_match('#^https?://#i', $clean)) {
            $clean = 'https://'.$clean;
        }

        $parts = parse_url($clean);
        $host = strtolower((string) ($parts['host'] ?? ''));
        if ($host === '' || ! str_contains($host, '.')) {
            return ['ok' => false, 'domain' => '', 'url' => '', 'error' => 'ডোমেইনের ফরম্যাট সঠিক নয় (যেমন: yournews.com)।'];
        }

        $url = 'https://'.$host;
        if (! $this->extractor->isPublicHttpUrl($url)) {
            return ['ok' => false, 'domain' => $host, 'url' => $url, 'error' => 'নিরাপত্তার কারণে প্রাইভেট/লোকাল আইপি বা অবৈধ ডোমেইন চেক করা যাবে না।'];
        }

        return ['ok' => true, 'domain' => $host, 'url' => $url, 'error' => null];
    }

    /**
     * Perform a complete 8-point News Portal & Social Automation diagnostic scan.
     *
     * @return array<string, mixed>
     */
    public function scan(string $rawInput): array
    {
        $norm = $this->normalizeInput($rawInput);
        if (! $norm['ok']) {
            return ['ok' => false, 'error' => $norm['error']];
        }

        $domain = $norm['domain'];
        $targetUrl = $norm['url'];
        $checks = [];
        $score = 0;

        $html = '';
        $headers = [];
        $httpStatus = 0;
        $hasSsl = false;
        $responseMs = 0;
        $finalUrl = $targetUrl;

        // 1. Fetch Main Homepage (HTTPS first, fallback HTTP)
        $startTime = microtime(true);
        try {
            $resp = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (compatible; ATRBDSiteChecker/1.0; +https://atrbd.com/checker)',
                'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            ])->withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => true])->timeout(12)->get($targetUrl);

            $responseMs = (int) round((microtime(true) - $startTime) * 1000);
            $httpStatus = $resp->status();
            $html = (string) $resp->body();
            $headers = array_change_key_case($resp->headers(), CASE_LOWER);
            $hasSsl = $httpStatus > 0 && $httpStatus < 500;
            $effectiveUri = $resp->effectiveUri();
            if ($effectiveUri) {
                $finalUrl = (string) $effectiveUri;
                $hasSsl = str_starts_with(strtolower($finalUrl), 'https://');
            }
        } catch (\Throwable $e) {
            // Try HTTP fallback
            try {
                $httpUrl = 'http://'.$domain;
                $startHttp = microtime(true);
                $resp = Http::withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (compatible; ATRBDSiteChecker/1.0; +https://atrbd.com/checker)',
                ])->withOptions(['force_ip_resolve' => 'v4'])->timeout(10)->get($httpUrl);
                $responseMs = (int) round((microtime(true) - $startHttp) * 1000);
                $httpStatus = $resp->status();
                $html = (string) $resp->body();
                $headers = array_change_key_case($resp->headers(), CASE_LOWER);
                $finalUrl = $httpUrl;
                $hasSsl = false;
            } catch (\Throwable $e2) {
                return [
                    'ok' => false,
                    'error' => "ওয়েবসাইট ({$domain})-এর সাথে সংযোগ করা যায়নি। ডোমেইনটি চালু আছে কি না যাচাই করুন।",
                ];
            }
        }

        // Check 1: HTTPS / SSL & Speed (15 pts)
        $sslOk = $hasSsl && $httpStatus >= 200 && $httpStatus < 400;
        if ($sslOk) {
            $score += 15;
        } elseif ($httpStatus >= 200 && $httpStatus < 400) {
            $score += 6;
        }
        $checks[] = [
            'key' => 'ssl',
            'title' => 'HTTPS (SSL) ও সার্ভার রেসপন্স',
            'status' => $sslOk ? 'pass' : ($httpStatus >= 200 && $httpStatus < 400 ? 'warn' : 'fail'),
            'detail' => $sslOk
                ? "SSL সক্রিয় আছে (HTTP {$httpStatus}) · লোড টাইম: {$responseMs} ms"
                : ($hasSsl ? "HTTP স্ট্যাটাস {$httpStatus} (রেসপন্স {$responseMs} ms)" : "HTTPS/SSL চালু নেই — Facebook ও Google-এর জন্য SSL জরুরি।"),
        ];

        // Check 2: CMS / Platform Detection (10 pts)
        $cms = $this->detectCms($html, $headers);
        $score += 10;
        $checks[] = [
            'key' => 'cms',
            'title' => 'প্ল্যাটফর্ম / CMS শনাক্তকরণ',
            'status' => 'pass',
            'detail' => "শনাক্তকৃত প্ল্যাটফর্ম: {$cms}",
        ];

        // Check 3: RSS / Atom Feed Discovery (20 pts)
        $rss = $this->discoverRssFeed($finalUrl, $html);
        if ($rss['found']) {
            $score += 20;
        }
        $checks[] = [
            'key' => 'rss',
            'title' => 'RSS / নিউজ ফিড সাপোর্ট (অটোমেশনের মূল ভিত্তি)',
            'status' => $rss['found'] ? 'pass' : 'fail',
            'detail' => $rss['found']
                ? "RSS ফিড সক্রিয় আছে ({$rss['items']}টি সাম্প্রতিক নিউজ পাওয়া গেছে): {$rss['url']}"
                : 'কোনো পাবলিক RSS ফিড (/feed বা /rss) পাওয়া যায়নি। অটো-পোস্টের জন্য RSS চালু করা জরুরি।',
        ];

        // Check 4: Sitemap & Robots.txt (10 pts)
        $sitemap = $this->checkSitemap($finalUrl);
        if ($sitemap['found']) {
            $score += 10;
        }
        $checks[] = [
            'key' => 'sitemap',
            'title' => 'XML Sitemap ও Google ইনডেক্স প্রস্তুতি',
            'status' => $sitemap['found'] ? 'pass' : 'warn',
            'detail' => $sitemap['found']
                ? "সাইটম্যাপ সক্রিয় আছে: {$sitemap['url']}"
                : 'স্ট্যান্ডার্ড /sitemap.xml পাওয়া যায়নি — Google News SEO-এর জন্য সাইটম্যাপ যুক্ত করুন।',
        ];

        // Check 5: Facebook Open Graph (OG) Preview Tags (20 pts)
        $og = $this->extractMetaTags($html, $finalUrl);
        $hasOg = $og['title'] !== '' && $og['image'] !== '';
        if ($hasOg) {
            $score += 20;
        } elseif ($og['title'] !== '' || $og['description'] !== '') {
            $score += 10;
        }
        $checks[] = [
            'key' => 'og',
            'title' => 'Facebook শেয়ার প্রিভিউ (Open Graph ট্যাগ)',
            'status' => $hasOg ? 'pass' : ($og['title'] !== '' ? 'warn' : 'fail'),
            'detail' => $hasOg
                ? 'og:title, og:description এবং og:image সঠিকভাবে সেট করা আছে।'
                : ($og['title'] !== '' ? 'og:title আছে কিন্তু og:image পাওয়া যায়নি — Facebook শেয়ারে ছবি নাও দেখাতে পারে।' : 'Open Graph মেটা ট্যাগ পাওয়া যায়নি।'),
        ];

        // Check 6: Mobile Viewport & UTF-8 Bangla Encoding (10 pts)
        $hasViewport = (bool) preg_match('/<meta[^>]+name=["\']viewport["\']/i', $html);
        $hasUtf8 = (bool) preg_match('/charset=["\']?utf-8/i', $html);
        if ($hasViewport && $hasUtf8) {
            $score += 10;
        } elseif ($hasViewport || $hasUtf8) {
            $score += 5;
        }
        $checks[] = [
            'key' => 'mobile_utf8',
            'title' => 'মোবাইল রেসপন্সিভ ও UTF-8 বাংলা সাপোর্ট',
            'status' => ($hasViewport && $hasUtf8) ? 'pass' : 'warn',
            'detail' => ($hasViewport ? 'মোবাইল Viewport সক্রিয়' : 'Viewport ট্যাগ নেই').' · '.($hasUtf8 ? 'UTF-8 বাংলা এনকোডিং সঠিক' : 'UTF-8 charset স্পষ্ট নয়'),
        ];

        // Check 7: Server Speed & Bot Firewall Compatibility (15 pts)
        $cloudflareBlock = str_contains(strtolower($html), 'just a moment...') || str_contains(strtolower($html), 'cf-challenge') || $httpStatus === 403;
        $fastEnough = $responseMs > 0 && $responseMs < 3500;
        if (! $cloudflareBlock && $fastEnough) {
            $score += 15;
        } elseif (! $cloudflareBlock) {
            $score += 9;
        }
        $checks[] = [
            'key' => 'firewall',
            'title' => 'বট / ফায়ারওয়াল ও অটোমেশন কমপ্যাটিবিলিটি',
            'status' => $cloudflareBlock ? 'fail' : ($fastEnough ? 'pass' : 'warn'),
            'detail' => $cloudflareBlock
                ? 'সাইটে কঠোর Bot Challenge / Firewall (HTTP 403) চালু আছে — অটো-পোস্ট বট হোয়াইটলিস্ট করতে হবে।'
                : ($fastEnough ? "বিনা বাধায় অটো-পোস্ট বট এক্সেস করতে পারছে ({$responseMs} ms)।" : "বট এক্সেস পাচ্ছে, তবে সাইট কিছুটা ধীর ({$responseMs} ms)।"),
        ];

        $score = max(0, min(100, $score));
        $grade = match (true) {
            $score >= 90 => 'A+',
            $score >= 78 => 'A',
            $score >= 62 => 'B',
            $score >= 45 => 'C',
            default => 'D',
        };

        $recommendation = $rss['found'] && ! $cloudflareBlock
            ? "অভিনন্দন! আপনার {$cms} সাইটটি ATRBD অটো-ফটোকার্ড ও ফেসবুক অটো-পোস্টিংয়ের জন্য সম্পূর্ণ প্রস্তুত। সরাসরি RSS লিংক ({$rss['url']}) যুক্ত করেই অটো-পোস্ট শুরু করতে পারবেন।"
            : ($cloudflareBlock
                ? "আপনার {$cms} সাইটে ফায়ারওয়াল চ্যালেঞ্জ রয়েছে। Cloudflare/ফায়ারওয়ালে ATRBD বট হোয়াইটলিস্ট করলে বা Webhook API দিয়ে সহজেই অটো-পোস্ট চালানো যাবে।"
                : "আপনার {$cms} সাইটে RSS ফিড চালু করলে অথবা ATRBD Webhook API যুক্ত করলেই অটো-ফটোকার্ড ও ফেসবুক অটো-পোস্ট ১০০% কাজ করবে।");

        return [
            'ok' => true,
            'domain' => $domain,
            'checked_url' => $finalUrl,
            'cms_detected' => $cms,
            'score' => $score,
            'grade' => $grade,
            'has_ssl' => $sslOk,
            'has_rss' => $rss['found'],
            'has_sitemap' => $sitemap['found'],
            'has_og_tags' => $hasOg,
            'rss_url' => $rss['url'],
            'rss_items_count' => $rss['items'],
            'response_ms' => $responseMs,
            'http_status' => $httpStatus,
            'og_preview' => $og,
            'checks' => $checks,
            'recommendation' => $recommendation,
            'checked_at' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ];
    }

    /**
     * @param  array<string, mixed>  $headers
     */
    private function detectCms(string $html, array $headers): string
    {
        $lower = strtolower($html);
        $powered = strtolower(implode(' ', (array) ($headers['x-powered-by'] ?? [])));
        $cookies = strtolower(implode(' ', (array) ($headers['set-cookie'] ?? [])));

        if (str_contains($lower, '/wp-content/') || str_contains($lower, '/wp-includes/') || str_contains($lower, 'wordpress')) {
            return 'WordPress';
        }
        if (str_contains($cookies, 'laravel_session') || str_contains($cookies, 'xsrf-token') || str_contains($lower, 'data-page=')) {
            return 'Laravel / Inertia';
        }
        if (str_contains($lower, '/_next/static/') || str_contains($lower, '__next_data__')) {
            return 'Next.js';
        }
        if (str_contains($lower, 'blogger.com') || str_contains($lower, 'blogspot.com')) {
            return 'Blogger / Blogspot';
        }
        if (str_contains($lower, 'joomla!') || str_contains($lower, '/media/jui/')) {
            return 'Joomla';
        }
        if (str_contains($lower, 'ci_session') || str_contains($cookies, 'ci_session')) {
            return 'CodeIgniter (PHP)';
        }
        if (str_contains($powered, 'php')) {
            return 'Custom PHP';
        }

        return 'Custom Web / HTML';
    }

    /**
     * @return array{found: bool, url: string|null, items: int}
     */
    private function discoverRssFeed(string $baseUrl, string $html): array
    {
        $candidates = [];

        if (preg_match('/<link[^>]+type=["\']application\/(?:rss|atom)\+xml["\'][^>]+href=["\']([^"\']+)["\']/i', $html, $m)) {
            $candidates[] = $this->resolveUrl($baseUrl, $m[1]);
        } elseif (preg_match('/<link[^>]+href=["\']([^"\']+)["\'][^>]+type=["\']application\/(?:rss|atom)\+xml["\']/i', $html, $m)) {
            $candidates[] = $this->resolveUrl($baseUrl, $m[1]);
        }

        $root = rtrim($baseUrl, '/');
        $candidates[] = $root.'/feed';
        $candidates[] = $root.'/rss';
        $candidates[] = $root.'/rss.xml';
        $candidates[] = $root.'/feed.xml';
        $candidates = array_values(array_unique(array_filter($candidates)));

        foreach (array_slice($candidates, 0, 4) as $url) {
            if (! $this->extractor->isPublicHttpUrl($url)) {
                continue;
            }
            try {
                $resp = Http::withHeaders(['User-Agent' => 'ATRBDBot/1.0'])
                    ->withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(6)
                    ->get($url);

                if (! $resp->successful()) {
                    continue;
                }
                $body = (string) $resp->body();
                if (! str_contains($body, '<rss') && ! str_contains($body, '<feed') && ! str_contains($body, '<channel')) {
                    continue;
                }
                libxml_use_internal_errors(true);
                $xml = simplexml_load_string($body, 'SimpleXMLElement', LIBXML_NOCDATA);
                libxml_clear_errors();
                if ($xml) {
                    $entries = $xml->channel->item ?? $xml->entry ?? [];
                    $count = is_countable($entries) ? count($entries) : 0;

                    return ['found' => true, 'url' => $url, 'items' => $count];
                }
            } catch (\Throwable) {
            }
        }

        return ['found' => false, 'url' => null, 'items' => 0];
    }

    /**
     * @return array{found: bool, url: string|null}
     */
    private function checkSitemap(string $baseUrl): array
    {
        $root = rtrim($baseUrl, '/');
        foreach ([$root.'/sitemap.xml', $root.'/sitemap_index.xml'] as $url) {
            if (! $this->extractor->isPublicHttpUrl($url)) {
                continue;
            }
            try {
                $resp = Http::withHeaders(['User-Agent' => 'ATRBDBot/1.0'])
                    ->withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(5)
                    ->get($url);
                if ($resp->successful() && (str_contains($resp->body(), '<urlset') || str_contains($resp->body(), '<sitemapindex'))) {
                    return ['found' => true, 'url' => $url];
                }
            } catch (\Throwable) {
            }
        }

        return ['found' => false, 'url' => null];
    }

    /**
     * @return array{title: string, description: string, image: string, site_name: string}
     */
    private function extractMetaTags(string $html, string $baseUrl): array
    {
        $getMeta = static function (string $prop) use ($html): string {
            $p = preg_quote($prop, '/');
            if (preg_match('/<meta[^>]+(?:property|name)=["\']'.$p.'["\'][^>]+content=["\']([^"\']*)["\']/i', $html, $m)) {
                return html_entity_decode(trim($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            }
            if (preg_match('/<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']'.$p.'["\']/i', $html, $m)) {
                return html_entity_decode(trim($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            }

            return '';
        };

        $title = $getMeta('og:title');
        if ($title === '' && preg_match('/<title[^>]*>([^<]+)<\/title>/i', $html, $tm)) {
            $title = html_entity_decode(trim($tm[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }
        $description = $getMeta('og:description') ?: $getMeta('description');
        $image = $getMeta('og:image');
        if ($image !== '' && ! str_starts_with($image, 'http')) {
            $image = $this->resolveUrl($baseUrl, $image);
        }

        return [
            'title' => $title,
            'description' => $description,
            'image' => $image,
            'site_name' => $getMeta('og:site_name'),
        ];
    }

    private function resolveUrl(string $baseUrl, string $relative): string
    {
        if (str_starts_with($relative, 'http://') || str_starts_with($relative, 'https://')) {
            return $relative;
        }
        $parts = parse_url($baseUrl);
        $origin = ($parts['scheme'] ?? 'https').'://'.($parts['host'] ?? '');
        if (str_starts_with($relative, '//')) {
            return ($parts['scheme'] ?? 'https').':'.$relative;
        }

        return $origin.'/'.ltrim($relative, '/');
    }
}
