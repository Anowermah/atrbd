<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Http\Client\Pool;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class NewsMonitorService
{
    public const CACHE_KEY = 'atrbd_newsroom_live_monitor_feed_v1';

    /**
     * Default curated top Bangladeshi news RSS sources.
     *
     * @return array<int, array{id: string, name: string, url: string, category: string, enabled: bool}>
     */
    public static function defaultSources(): array
    {
        return [
            ['id' => 'prothomalo', 'name' => 'প্রথম আলো', 'url' => 'https://www.prothomalo.com/feed/', 'category' => 'জাতীয়', 'enabled' => true],
            ['id' => 'dhakapost', 'name' => 'ঢাকা পোস্ট', 'url' => 'https://www.dhakapost.com/rss/rss.xml', 'category' => 'জাতীয়', 'enabled' => true],
            ['id' => 'jugantor', 'name' => 'যুগান্তর', 'url' => 'https://www.jugantor.com/feed/rss.xml', 'category' => 'জাতীয়', 'enabled' => true],
            ['id' => 'ittefaq', 'name' => 'ইত্তেফাক', 'url' => 'https://www.ittefaq.com.bd/feed', 'category' => 'জাতীয়', 'enabled' => true],
            ['id' => 'kalerkantho', 'name' => 'কালের কণ্ঠ', 'url' => 'https://www.kalerkantho.com/rss.xml', 'category' => 'জাতীয়', 'enabled' => true],
            ['id' => 'samakal', 'name' => 'সমকাল', 'url' => 'https://samakal.com/feed', 'category' => 'জাতীয়', 'enabled' => true],
            ['id' => 'banglatribune', 'name' => 'বাংলা ট্রিবিউন', 'url' => 'https://www.banglatribune.com/feed/', 'category' => 'অনলাইন', 'enabled' => true],
            ['id' => 'bdnews24', 'name' => 'বিডিনিউজ২৪', 'url' => 'https://bangla.bdnews24.com/feed/', 'category' => 'অনলাইন', 'enabled' => true],
            ['id' => 'somoynews', 'name' => 'সময় নিউজ', 'url' => 'https://www.somoynews.tv/rss.xml', 'category' => 'টিভি', 'enabled' => true],
            ['id' => 'jamunatv', 'name' => 'যমুনা টিভি', 'url' => 'https://jamuna.tv/feed', 'category' => 'টিভি', 'enabled' => true],
            ['id' => 'channeli', 'name' => 'চ্যানেল আই', 'url' => 'https://www.channelionline.com/feed/', 'category' => 'টিভি', 'enabled' => true],
            ['id' => 'risingbd', 'name' => 'রাইজিংবিডি', 'url' => 'https://www.risingbd.com/rss/rss.xml', 'category' => 'অনলাইন', 'enabled' => true],
            ['id' => 'dailystar', 'name' => 'The Daily Star', 'url' => 'https://www.thedailystar.net/frontpage/rss.xml', 'category' => 'English', 'enabled' => true],
            ['id' => 'tbsnews', 'name' => 'TBS News', 'url' => 'https://www.tbsnews.net/top-news/rss.xml', 'category' => 'English', 'enabled' => true],
            ['id' => 'ntvbd', 'name' => 'এনটিভি অনলাইন', 'url' => 'https://www.ntvbd.com/rss.xml', 'category' => 'টিভি', 'enabled' => true],
        ];
    }

    /**
     * Load configured sources from PlatformSetting with safe fallback.
     *
     * @return array<int, array{id: string, name: string, url: string, category: string, enabled: bool}>
     */
    public function getSources(): array
    {
        $saved = PlatformSetting::get('news_monitor_sources');
        if (is_array($saved) && count($saved) > 0) {
            return array_values(array_map(function ($row): array {
                return [
                    'id' => (string) ($row['id'] ?? substr(md5((string) ($row['url'] ?? '')), 0, 10)),
                    'name' => trim((string) ($row['name'] ?? 'News Source')),
                    'url' => trim((string) ($row['url'] ?? '')),
                    'category' => trim((string) ($row['category'] ?? 'জাতীয়')),
                    'enabled' => (bool) ($row['enabled'] ?? true),
                ];
            }, $saved));
        }

        return self::defaultSources();
    }

    /**
     * Fetch aggregated headlines across enabled RSS/Atom sources in parallel.
     *
     * @return array{items: array<int, array<string, mixed>>, fetched_at: string, active_sources: int, failed_sources: int}
     */
    public function getFeed(bool $forceRefresh = false): array
    {
        $cacheMinutes = max(1, min(60, (int) PlatformSetting::get('news_monitor_cache_minutes', 5)));

        if ($forceRefresh) {
            Cache::forget(self::CACHE_KEY);
        }

        return Cache::remember(self::CACHE_KEY, now()->addMinutes($cacheMinutes), function (): array {
            return $this->fetchLiveFromSources();
        });
    }

    /**
     * Clear cached feed immediately.
     */
    public function clearCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * Perform parallel HTTP pool fetch of all enabled public RSS/Atom feeds.
     *
     * @return array{items: array<int, array<string, mixed>>, fetched_at: string, active_sources: int, failed_sources: int}
     */
    private function fetchLiveFromSources(): array
    {
        $extractor = app(NewsArticleExtractorService::class);
        $sources = array_values(array_filter(
            $this->getSources(),
            fn (array $s): bool => $s['enabled'] && $s['url'] !== '' && $extractor->isPublicHttpUrl($s['url'])
        ));

        if (empty($sources)) {
            return [
                'items' => [],
                'fetched_at' => now('Asia/Dhaka')->format('h:i A, d M'),
                'active_sources' => 0,
                'failed_sources' => 0,
            ];
        }

        $responses = Http::pool(function (Pool $pool) use ($sources): array {
            $reqs = [];
            foreach ($sources as $src) {
                $reqs[] = $pool->as($src['id'])
                    ->withOptions(['force_ip_resolve' => 'v4', 'verify' => false])
                    ->withHeaders([
                        'User-Agent' => 'ATRBD-NewsMonitor/1.0 (+https://atrbd.com)',
                        'Accept' => 'application/rss+xml, application/xml, text/xml, */*',
                    ])
                    ->timeout(6)
                    ->connectTimeout(4)
                    ->get($src['url']);
            }

            return $reqs;
        });

        $items = [];
        $activeSources = 0;
        $failedSources = 0;
        $seenUrls = [];

        foreach ($sources as $src) {
            $resp = $responses[$src['id']] ?? null;
            if (! $resp || $resp instanceof \Throwable || ! method_exists($resp, 'successful') || ! $resp->successful()) {
                $failedSources++;

                continue;
            }

            $parsed = $this->parseRssXml((string) $resp->body(), $src);
            if (empty($parsed)) {
                $failedSources++;

                continue;
            }

            $activeSources++;
            foreach ($parsed as $item) {
                $key = md5($item['url']);
                if (isset($seenUrls[$key])) {
                    continue;
                }
                $seenUrls[$key] = true;
                $items[] = $item;
            }
        }

        usort($items, fn (array $a, array $b): int => ($b['timestamp'] ?? 0) <=> ($a['timestamp'] ?? 0));

        $maxItems = max(20, min(200, (int) PlatformSetting::get('news_monitor_max_items', 80)));

        return [
            'items' => array_slice($items, 0, $maxItems),
            'fetched_at' => now('Asia/Dhaka')->format('h:i A, d M'),
            'active_sources' => $activeSources,
            'failed_sources' => $failedSources,
        ];
    }

    /**
     * Parse RSS 2.0 or Atom XML safely into normalized news items.
     *
     * @param  array{id: string, name: string, url: string, category: string, enabled: bool}  $src
     * @return array<int, array<string, mixed>>
     */
    private function parseRssXml(string $xmlBody, array $src): array
    {
        $xmlBody = trim($xmlBody);
        if ($xmlBody === '' || stripos($xmlBody, '<') === false) {
            return [];
        }

        $prev = libxml_use_internal_errors(true);
        $xml = @simplexml_load_string($xmlBody, 'SimpleXMLElement', LIBXML_NOCDATA | LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($prev);

        if (! $xml) {
            return [];
        }

        $results = [];

        // RSS 2.0 (<rss><channel><item>)
        if (isset($xml->channel->item)) {
            $count = 0;
            foreach ($xml->channel->item as $node) {
                if ($count >= 12) {
                    break;
                }
                $title = trim(html_entity_decode(strip_tags((string) $node->title), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                $link = trim((string) $node->link);
                if ($title === '' || $link === '' || ! str_starts_with($link, 'http')) {
                    continue;
                }

                $descRaw = (string) ($node->description ?? '');
                $summary = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($descRaw), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
                if (mb_strlen($summary) > 180) {
                    $summary = mb_substr($summary, 0, 177).'...';
                }

                $image = $this->extractImageFromNode($node, $descRaw);
                $pubRaw = trim((string) ($node->pubDate ?? ''));
                $ts = $this->parseTimestamp($pubRaw);

                $results[] = [
                    'id' => substr(md5($link), 0, 12),
                    'title' => $title,
                    'summary' => $summary,
                    'url' => $link,
                    'image' => $image,
                    'source_id' => $src['id'],
                    'source_name' => $src['name'],
                    'category' => $src['category'],
                    'timestamp' => $ts,
                    'time_human' => $ts > 0 ? Carbon::createFromTimestamp($ts, 'Asia/Dhaka')->diffForHumans() : 'সাম্প্রতিক',
                    'time_formatted' => $ts > 0 ? Carbon::createFromTimestamp($ts, 'Asia/Dhaka')->format('h:i A, d M') : '',
                ];
                $count++;
            }

            return $results;
        }

        // Atom (<feed><entry>)
        if (isset($xml->entry)) {
            $count = 0;
            foreach ($xml->entry as $entry) {
                if ($count >= 12) {
                    break;
                }
                $title = trim(html_entity_decode(strip_tags((string) $entry->title), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                $link = '';
                foreach ($entry->link as $lnk) {
                    $href = trim((string) ($lnk['href'] ?? ''));
                    if ($href !== '' && str_starts_with($href, 'http')) {
                        $link = $href;
                        break;
                    }
                }
                if ($title === '' || $link === '') {
                    continue;
                }

                $summaryRaw = (string) ($entry->summary ?? $entry->content ?? '');
                $summary = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($summaryRaw), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
                if (mb_strlen($summary) > 180) {
                    $summary = mb_substr($summary, 0, 177).'...';
                }

                $image = $this->extractImageFromNode($entry, $summaryRaw);
                $pubRaw = trim((string) ($entry->published ?? $entry->updated ?? ''));
                $ts = $this->parseTimestamp($pubRaw);

                $results[] = [
                    'id' => substr(md5($link), 0, 12),
                    'title' => $title,
                    'summary' => $summary,
                    'url' => $link,
                    'image' => $image,
                    'source_id' => $src['id'],
                    'source_name' => $src['name'],
                    'category' => $src['category'],
                    'timestamp' => $ts,
                    'time_human' => $ts > 0 ? Carbon::createFromTimestamp($ts, 'Asia/Dhaka')->diffForHumans() : 'সাম্প্রতিক',
                    'time_formatted' => $ts > 0 ? Carbon::createFromTimestamp($ts, 'Asia/Dhaka')->format('h:i A, d M') : '',
                ];
                $count++;
            }
        }

        return $results;
    }

    private function extractImageFromNode(\SimpleXMLElement $node, string $htmlFallback): ?string
    {
        if (isset($node->enclosure['url'])) {
            $u = trim((string) $node->enclosure['url']);
            if (str_starts_with($u, 'http')) {
                return $u;
            }
        }

        $media = $node->children('http://search.yahoo.com/mrss/');
        if (isset($media->content) && isset($media->content->attributes()->url)) {
            $u = trim((string) $media->content->attributes()->url);
            if (str_starts_with($u, 'http')) {
                return $u;
            }
        }
        if (isset($media->thumbnail) && isset($media->thumbnail->attributes()->url)) {
            $u = trim((string) $media->thumbnail->attributes()->url);
            if (str_starts_with($u, 'http')) {
                return $u;
            }
        }

        if ($htmlFallback !== '' && preg_match('/<img[^>]+src=["\'](https?:\/\/[^"\']+)["\']/i', $htmlFallback, $m)) {
            return html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }

        return null;
    }

    private function parseTimestamp(string $raw): int
    {
        if ($raw === '') {
            return time();
        }
        $ts = strtotime($raw);

        return $ts !== false && $ts > 0 ? $ts : time();
    }
}
