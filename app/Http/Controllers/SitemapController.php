<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\User;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SitemapController extends Controller
{
    private const CACHE_TTL_SECONDS = 3600;

    private const CHUNK_SIZE = 500;

    private const VERSION_KEY = 'seo:sitemap:version';

    /**
     * Invalidate all cached sitemap responses cleanly across any cache driver.
     */
    public static function clearCache(): void
    {
        $current = (int) Cache::get(self::VERSION_KEY, 1);
        Cache::forever(self::VERSION_KEY, $current + 1);
    }

    /**
     * Serve /sitemap.xml — unified urlset for <= 500 campaigns, automatic sitemapindex when larger.
     */
    public function index(): Response
    {
        $ver = $this->cacheVersion();

        $xml = Cache::remember("seo:sitemap:v{$ver}:main", self::CACHE_TTL_SECONDS, function (): string {
            $campaignCount = Schema::hasTable('campaigns')
                ? Campaign::where('status', 'published')->where('visibility', 'public')->count()
                : 0;

            if ($campaignCount > self::CHUNK_SIZE) {
                return $this->buildSitemapIndexXml($campaignCount);
            }

            return $this->buildUnifiedUrlsetXml();
        });

        return $this->xmlResponse($xml);
    }

    /**
     * Serve /sitemaps/pages.xml
     */
    public function pages(): Response
    {
        $ver = $this->cacheVersion();
        $xml = Cache::remember("seo:sitemap:v{$ver}:pages", self::CACHE_TTL_SECONDS, function (): string {
            return $this->wrapUrlset($this->renderStaticPagesXml());
        });

        return $this->xmlResponse($xml);
    }

    /**
     * Serve /sitemaps/categories.xml
     */
    public function categories(): Response
    {
        $ver = $this->cacheVersion();
        $xml = Cache::remember("seo:sitemap:v{$ver}:categories", self::CACHE_TTL_SECONDS, function (): string {
            return $this->wrapUrlset($this->renderCategoriesXml());
        });

        return $this->xmlResponse($xml);
    }

    /**
     * Serve /sitemaps/campaigns-{page}.xml
     */
    public function campaigns(int $page = 1): Response
    {
        $page = max(1, $page);
        $ver = $this->cacheVersion();
        $xml = Cache::remember("seo:sitemap:v{$ver}:campaigns:{$page}", self::CACHE_TTL_SECONDS, function () use ($page): string {
            return $this->wrapUrlset($this->renderCampaignsXml($page, self::CHUNK_SIZE), true);
        });

        return $this->xmlResponse($xml);
    }

    /**
     * Serve /sitemaps/resources.xml
     */
    public function resources(): Response
    {
        $ver = $this->cacheVersion();
        $xml = Cache::remember("seo:sitemap:v{$ver}:resources", self::CACHE_TTL_SECONDS, function (): string {
            return $this->wrapUrlset($this->renderResourcesXml());
        });

        return $this->xmlResponse($xml);
    }

    /**
     * Serve dynamic /robots.txt with clean sitemap reference and full private path blocks.
     */
    public function robots(): Response
    {
        $sitemapUrl = url('/sitemap.xml');
        $disallow = [
            '/admin/',
            '/dashboard/',
            '/profile/',
            '/creator/',
            '/api/',
            '/auth/',
            '/phone/',
            '/login',
            '/register',
            '/forgot-password',
            '/reset-password',
            '/verify-email',
            '/confirm-password',
            '/checkout',
            '/payment',
            '/payments/',
            '/bkash',
            '/invoices/',
            '/support/',
            '/notifications',
            '/campaigns/create',
            '/campaigns/*/edit',
            '/campaigns/*/editor',
            '/news-card/setup',
            '/news-card/my-cards',
            '/news-card/automation',
            '/news-card/auto-news',
            '/news-card/buy-pack',
            '/daily-card/auto-post',
            '/social-automation/',
            '/cron/',
            '/search',
        ];

        $lines = [
            'User-agent: *',
            'Allow: /',
        ];
        foreach ($disallow as $rule) {
            $lines[] = "Disallow: {$rule}";
        }
        $lines[] = '';
        $lines[] = "Sitemap: {$sitemapUrl}";
        $lines[] = '';

        return response(implode("\n", $lines), 200, [
            'Content-Type' => 'text/plain; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    private function buildSitemapIndexXml(int $campaignCount): string
    {
        $pages = max(1, (int) ceil($campaignCount / self::CHUNK_SIZE));
        $now = now()->toAtomString();

        $xml = '<?xml version="1.0" encoding="UTF-8"?>';
        $xml .= '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        $entries = [
            route('sitemaps.pages'),
            route('sitemaps.categories'),
            route('sitemaps.resources'),
        ];
        for ($p = 1; $p <= $pages; $p++) {
            $entries[] = route('sitemaps.campaigns', ['page' => $p]);
        }
        foreach ($entries as $loc) {
            $xml .= '<sitemap><loc>'.$this->esc($loc).'</loc><lastmod>'.$now.'</lastmod></sitemap>';
        }
        $xml .= '</sitemapindex>';

        return $xml;
    }

    private function buildUnifiedUrlsetXml(): string
    {
        $body = $this->renderStaticPagesXml()
            .$this->renderCategoriesXml()
            .$this->renderCampaignsXml(1, self::CHUNK_SIZE)
            .$this->renderResourcesXml();

        return $this->wrapUrlset($body, true);
    }

    private function wrapUrlset(string $body, bool $withImages = false): string
    {
        $imageNs = $withImages ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : '';

        return '<?xml version="1.0" encoding="UTF-8"?>'
            .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'.$imageNs.'>'
            .$body
            .'</urlset>';
    }

    private function renderStaticPagesXml(): string
    {
        $staticRoutes = [
            ['url' => url('/'), 'priority' => '1.0', 'changefreq' => 'daily'],
            ['url' => route('campaigns.explore'), 'priority' => '0.9', 'changefreq' => 'daily'],
            ['url' => route('campaigns.trending'), 'priority' => '0.9', 'changefreq' => 'daily'],
            ['url' => route('campaigns.categories'), 'priority' => '0.8', 'changefreq' => 'weekly'],
            ['url' => route('news-card.index'), 'priority' => '0.9', 'changefreq' => 'daily'],
            ['url' => route('news-card.maker'), 'priority' => '0.9', 'changefreq' => 'daily'],
            ['url' => route('news-card.video'), 'priority' => '0.8', 'changefreq' => 'weekly'],
            ['url' => route('news-card.api-docs'), 'priority' => '0.6', 'changefreq' => 'monthly'],
            ['url' => route('daily-card.index'), 'priority' => '0.9', 'changefreq' => 'daily'],
            ['url' => route('ai.studio'), 'priority' => '0.9', 'changefreq' => 'weekly'],
            ['url' => route('ai.voice'), 'priority' => '0.85', 'changefreq' => 'weekly'],
            ['url' => route('tools.bg-remover'), 'priority' => '0.9', 'changefreq' => 'weekly'],
            ['url' => route('site-checker.index'), 'priority' => '0.85', 'changefreq' => 'weekly'],
            ['url' => route('bots.studio'), 'priority' => '0.75', 'changefreq' => 'monthly'],
            ['url' => route('resources.index'), 'priority' => '0.85', 'changefreq' => 'daily'],
            ['url' => route('creators.index'), 'priority' => '0.8', 'changefreq' => 'daily'],
            ['url' => route('polls.index'), 'priority' => '0.75', 'changefreq' => 'daily'],
            ['url' => route('tutorials.index'), 'priority' => '0.75', 'changefreq' => 'weekly'],
            ['url' => route('pricing'), 'priority' => '0.85', 'changefreq' => 'weekly'],
            ['url' => route('tools.index'), 'priority' => '0.85', 'changefreq' => 'weekly'],
            ['url' => route('tools.show', 'age-calculator'), 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['url' => route('tools.show', 'taka-in-words'), 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['url' => route('tools.show', 'land-calculator'), 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['url' => route('tools.show', 'gpa-calculator'), 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['url' => route('tools.show', 'zakat-calculator'), 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['url' => route('tools.namaz-time'), 'priority' => '0.85', 'changefreq' => 'daily'],
            ['url' => route('tools.ramadan'), 'priority' => '0.8', 'changefreq' => 'weekly'],
            ['url' => route('tools.calendar'), 'priority' => '0.8', 'changefreq' => 'weekly'],
            ['url' => route('tools.holidays'), 'priority' => '0.8', 'changefreq' => 'monthly'],
            ['url' => route('tools.kobe'), 'priority' => '0.75', 'changefreq' => 'monthly'],
            ['url' => route('tools.tour'), 'priority' => '0.75', 'changefreq' => 'monthly'],
            ['url' => route('tools.exam-routine'), 'priority' => '0.8', 'changefreq' => 'weekly'],
            ['url' => route('how-it-works'), 'priority' => '0.7', 'changefreq' => 'monthly'],
            ['url' => route('about'), 'priority' => '0.6', 'changefreq' => 'monthly'],
            ['url' => route('contact'), 'priority' => '0.6', 'changefreq' => 'monthly'],
            ['url' => route('privacy'), 'priority' => '0.3', 'changefreq' => 'yearly'],
            ['url' => route('terms'), 'priority' => '0.3', 'changefreq' => 'yearly'],
        ];

        $out = '';
        foreach ($staticRoutes as $r) {
            $out .= '<url>';
            $out .= '<loc>'.$this->esc($r['url']).'</loc>';
            $out .= '<changefreq>'.$r['changefreq'].'</changefreq>';
            $out .= '<priority>'.$r['priority'].'</priority>';
            $out .= '</url>';
        }

        if (Schema::hasTable('users')) {
            $publicCreators = User::query()
                ->where('status', 'active')
                ->whereNotNull('username')
                ->where('username', '!=', '')
                ->where(function ($q): void {
                    $q->whereIn('role', ['creator', 'admin', 'super_admin'])
                        ->orWhereHas('campaigns', fn ($cq) => $cq->where('status', 'published'));
                })
                ->limit(200)
                ->get(['username', 'updated_at']);

            foreach ($publicCreators as $pc) {
                $out .= '<url>';
                $out .= '<loc>'.$this->esc(url('/@'.$pc->username)).'</loc>';
                if ($pc->updated_at) {
                    $out .= '<lastmod>'.$pc->updated_at->toAtomString().'</lastmod>';
                }
                $out .= '<changefreq>weekly</changefreq>';
                $out .= '<priority>0.7</priority>';
                $out .= '</url>';
            }
        }

        return $out;
    }

    private function renderCategoriesXml(): string
    {
        if (! Schema::hasTable('categories')) {
            return '';
        }

        $out = '';
        foreach (Category::orderBy('order')->get(['slug', 'updated_at']) as $cat) {
            $lastmod = $cat->updated_at ? $cat->updated_at->toAtomString() : now()->toAtomString();
            $out .= '<url>';
            $out .= '<loc>'.$this->esc(route('categories.show', $cat->slug)).'</loc>';
            $out .= '<lastmod>'.$lastmod.'</lastmod>';
            $out .= '<changefreq>weekly</changefreq>';
            $out .= '<priority>0.8</priority>';
            $out .= '</url>';
        }

        return $out;
    }

    private function renderCampaignsXml(int $page, int $perPage): string
    {
        if (! Schema::hasTable('campaigns')) {
            return '';
        }

        $campaigns = Campaign::where('status', 'published')
            ->where('visibility', 'public')
            ->latest('updated_at')
            ->forPage($page, $perPage)
            ->get(['slug', 'title', 'title_bn', 'description', 'updated_at']);

        $out = '';
        foreach ($campaigns as $camp) {
            $campUrl = route('campaigns.show', $camp->slug);
            $ogUrl = route('campaigns.og-image', $camp->slug);
            $lastmod = $camp->updated_at ? $camp->updated_at->toAtomString() : now()->toAtomString();
            $title = $camp->title_bn ?: $camp->title;
            $caption = $camp->description ? Str::limit(strip_tags($camp->description), 100) : $title;

            $out .= '<url>';
            $out .= '<loc>'.$this->esc($campUrl).'</loc>';
            $out .= '<lastmod>'.$lastmod.'</lastmod>';
            $out .= '<changefreq>weekly</changefreq>';
            $out .= '<priority>0.85</priority>';
            $out .= '<image:image>';
            $out .= '<image:loc>'.$this->esc($ogUrl).'</image:loc>';
            $out .= '<image:title>'.$this->esc($title).'</image:title>';
            $out .= '<image:caption>'.$this->esc($caption).'</image:caption>';
            $out .= '</image:image>';
            $out .= '</url>';
        }

        return $out;
    }

    private function renderResourcesXml(): string
    {
        if (! Schema::hasTable('design_resources')) {
            return '';
        }

        $out = '';
        $resources = DesignResource::where('status', 'published')
            ->latest('updated_at')
            ->take(1000)
            ->get(['slug', 'updated_at']);

        foreach ($resources as $res) {
            if (empty($res->slug)) {
                continue;
            }
            $lastmod = $res->updated_at ? $res->updated_at->toAtomString() : now()->toAtomString();
            $out .= '<url>';
            $out .= '<loc>'.$this->esc(route('resources.show', $res->slug)).'</loc>';
            $out .= '<lastmod>'.$lastmod.'</lastmod>';
            $out .= '<changefreq>weekly</changefreq>';
            $out .= '<priority>0.7</priority>';
            $out .= '</url>';
        }

        return $out;
    }

    private function cacheVersion(): int
    {
        return (int) Cache::get(self::VERSION_KEY, 1);
    }

    private function esc(string $value): string
    {
        return htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private function xmlResponse(string $xml): Response
    {
        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }
}
