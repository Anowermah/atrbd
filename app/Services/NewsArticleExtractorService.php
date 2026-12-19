<?php

namespace App\Services;

use DOMDocument;
use DOMXPath;
use Illuminate\Support\Facades\Http;

class NewsArticleExtractorService
{
    /**
     * Extract headline, subtitle, site name, and images from a public news article URL.
     *
     * @return array{success: bool, title: string, subtitle: string, site_name: string, images: array<int, string>, error?: string}
     */
    public function extract(string $url): array
    {
        if (! $this->isPublicHttpUrl($url)) {
            return [
                'success' => false,
                'title' => '',
                'subtitle' => '',
                'site_name' => '',
                'images' => [],
                'error' => 'Only public HTTP/HTTPS URLs are allowed.',
            ];
        }

        try {
            $response = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (compatible; FrameFusionBot/1.0)',
                'Accept' => 'text/html,application/xhtml+xml',
            ])->timeout(10)->get($url);

            if (! $response->successful()) {
                return [
                    'success' => false,
                    'title' => '',
                    'subtitle' => '',
                    'site_name' => '',
                    'images' => [],
                    'error' => 'Unable to fetch article (HTTP '.$response->status().').',
                ];
            }

            return $this->parseHtml($response->body(), $url);
        } catch (\Throwable $e) {
            return [
                'success' => false,
                'title' => '',
                'subtitle' => '',
                'site_name' => '',
                'images' => [],
                'error' => 'Failed to reach article URL.',
            ];
        }
    }

    /**
     * Parse raw HTML to extract metadata and candidate images.
     *
     * @return array{success: bool, title: string, subtitle: string, site_name: string, images: array<int, string>}
     */
    public function parseHtml(string $html, string $baseUrl): array
    {
        libxml_use_internal_errors(true);
        $dom = new DOMDocument;
        $dom->loadHTML('<?xml encoding="utf-8" ?>'.$html);
        libxml_clear_errors();

        $xpath = new DOMXPath($dom);

        $title = $this->firstMeta($xpath, [
            '//meta[@property="og:title"]/@content',
            '//meta[@name="twitter:title"]/@content',
            '//h1',
            '//title',
        ]);

        $subtitle = $this->firstMeta($xpath, [
            '//meta[@property="og:description"]/@content',
            '//meta[@name="description"]/@content',
            '//meta[@name="twitter:description"]/@content',
        ]);

        $siteName = $this->firstMeta($xpath, [
            '//meta[@property="og:site_name"]/@content',
        ]);

        if ($siteName === '') {
            $parsedHost = parse_url($baseUrl, PHP_URL_HOST) ?: '';
            $siteName = preg_replace('/^www\./i', '', $parsedHost) ?? $parsedHost;
        }

        $images = [];
        foreach (['//meta[@property="og:image"]/@content', '//meta[@name="twitter:image"]/@content'] as $query) {
            $nodes = $xpath->query($query);
            if ($nodes) {
                foreach ($nodes as $node) {
                    $resolved = $this->resolveUrl(trim($node->nodeValue), $baseUrl);
                    if ($resolved !== '' && ! in_array($resolved, $images, true)) {
                        $images[] = $resolved;
                    }
                }
            }
        }

        $imgNodes = $xpath->query('//article//img/@src | //main//img/@src | //img/@src');
        if ($imgNodes) {
            foreach ($imgNodes as $img) {
                if (count($images) >= 6) {
                    break;
                }
                $src = trim($img->nodeValue);
                if ($src === '' || str_starts_with($src, 'data:') || str_contains(strtolower($src), 'logo') || str_contains(strtolower($src), 'icon')) {
                    continue;
                }
                $resolved = $this->resolveUrl($src, $baseUrl);
                if ($resolved !== '' && ! in_array($resolved, $images, true)) {
                    $images[] = $resolved;
                }
            }
        }

        return [
            'success' => true,
            'title' => html_entity_decode(trim($title), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'subtitle' => html_entity_decode(trim($subtitle), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'site_name' => html_entity_decode(trim($siteName), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'images' => array_slice($images, 0, 4),
        ];
    }

    /**
     * Validate that URL is public HTTP/HTTPS and does not point to localhost or private IP ranges.
     */
    public function isPublicHttpUrl(string $url): bool
    {
        $parts = parse_url($url);
        if (! is_array($parts)) {
            return false;
        }
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));

        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            return false;
        }
        if (in_array($host, ['localhost', '127.0.0.1', '::1', '0.0.0.0'], true)) {
            return false;
        }

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            return (bool) filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
        }

        $resolved = @gethostbyname($host);
        if ($resolved !== $host && filter_var($resolved, FILTER_VALIDATE_IP)) {
            return (bool) filter_var($resolved, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
        }

        return true;
    }

    /**
     * @param  array<int, string>  $queries
     */
    private function firstMeta(DOMXPath $xpath, array $queries): string
    {
        foreach ($queries as $query) {
            $nodes = $xpath->query($query);
            if ($nodes && $nodes->length > 0) {
                $val = trim((string) $nodes->item(0)?->nodeValue);
                if ($val !== '') {
                    return $val;
                }
            }
        }

        return '';
    }

    private function resolveUrl(string $candidate, string $baseUrl): string
    {
        if ($candidate === '' || str_starts_with($candidate, 'data:')) {
            return '';
        }
        if (str_starts_with($candidate, 'http://') || str_starts_with($candidate, 'https://')) {
            return $candidate;
        }
        $base = parse_url($baseUrl);
        if (! is_array($base) || empty($base['scheme']) || empty($base['host'])) {
            return '';
        }
        if (str_starts_with($candidate, '//')) {
            return $base['scheme'].':'.$candidate;
        }
        $origin = $base['scheme'].'://'.$base['host'].(isset($base['port']) ? ':'.$base['port'] : '');
        if (str_starts_with($candidate, '/')) {
            return $origin.$candidate;
        }

        return $origin.'/'.ltrim($candidate, './');
    }
}
