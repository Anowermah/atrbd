<?php

namespace App\Services;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\NewsCardTemplate;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\TutorialVideo;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;

class SmartSearchService
{
    /** @var list<list<string>> */
    private const SYNONYM_GROUPS = [
        ['eid', 'ঈদ', 'eidul', 'fitr', 'azha', 'ফিতর', 'আযহা', 'মোবারক', 'mubarak'],
        ['ramadan', 'ramzan', 'রমজান', 'রোজা', 'sehri', 'iftar', 'সেহরি', 'ইফতার'],
        ['jummah', 'jumma', 'জুম্মা', 'জুমা', 'শুক্রবার'],
        ['islamic', 'ইসলামিক', 'ইসলামি', 'mahfil', 'মাহফিল', 'waz', 'ওয়াজ', 'দোয়া', 'dua', 'মিলাদ'],
        ['victory', 'bijoy', 'বিজয়', '১৬ই', '16', '১৬'],
        ['independence', 'shadhinota', 'স্বাধীনতা', '২৬শে', '26', '২৬'],
        ['ekushey', 'february', 'একুশে', 'ফেব্রুয়ারি', 'ভাষা', 'language', '২১শে', '21', '২১'],
        ['boishakh', 'noboborsho', 'বৈশাখ', 'নববর্ষ', 'পহেলা'],
        ['birthday', 'jonmodin', 'জন্মদিন'],
        ['wedding', 'biye', 'বিবাহ', 'বিয়ে', 'বউভাত'],
        ['election', 'nirbachon', 'নির্বাচন', 'ভোট', 'vote', 'politics', 'রাজনীতি'],
        ['cricket', 'ক্রিকেট', 'football', 'ফুটবল', 'sports', 'খেলাধুলা', 'খেলা'],
        ['news', 'নিউজ', 'কার্ড', 'সংবাদ', 'breaking', 'ব্রেকিং', 'journalism', 'tv', 'টিভি'],
        ['poster', 'পোস্টার', 'banner', 'ব্যানার', 'ফ্লায়ার', 'offer', 'অফার'],
        ['calligraphy', 'ক্যালিগ্রাফি', 'typography', 'টাইপোগ্রাফি', 'logo', 'লোগো', 'vector', 'ভেক্টর', 'psd', 'icon', 'আইকন'],
        ['puja', 'পূজা', 'durga', 'দুর্গা', 'শারদীয়'],
        ['love', 'valobasha', 'ভালোবাসা'],
        ['condolence', 'obituary', 'শোক', 'ইন্নালিল্লাহ'],
        ['namaz', 'prayer', 'নামাজ', 'সালাত', 'ওয়াক্ত'],
        ['gpa', 'cgpa', 'exam', 'পরীক্ষা', 'রেজাল্ট', 'রুটিন', 'routine'],
        ['zakat', 'যাকাত', 'জমি', 'land', 'বয়স', 'age', 'টাকা', 'taka', 'ক্যালেন্ডার', 'calendar', 'ছুটি', 'holiday', 'ভ্রমণ', 'tour'],
    ];

    /** @var list<string> */
    private const STOP_WORDS = [
        'আমার', 'জন্য', 'একটা', 'একটি', 'সুন্দর', 'ভালো', 'ভাল', 'দাও', 'দেখাও', 'দিন', 'চাই', 'খুঁজছি', 'খুঁজুন', 'হবে', 'কী', 'কি',
        'for', 'the', 'and', 'with', 'best', 'good', 'need', 'want', 'show', 'give', 'find', 'frame', 'frames', 'ফ্রেম', 'ছবি',
    ];

    /** @var array<string, string> */
    private const EN_TO_BN_DIGITS = [
        '0' => '০', '1' => '১', '2' => '২', '3' => '৩', '4' => '৪',
        '5' => '৫', '6' => '৬', '7' => '৭', '8' => '৮', '9' => '৯',
    ];

    /** @var array<string, string> */
    private const BN_TO_EN_DIGITS = [
        '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4',
        '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9',
    ];

    /**
     * Normalize digits between English (0-9) and Bangla (০-৯).
     */
    public function toAsciiDigits(string $text): string
    {
        return strtr($text, self::BN_TO_EN_DIGITS);
    }

    public function toBanglaDigits(string $text): string
    {
        return strtr($text, self::EN_TO_BN_DIGITS);
    }

    /**
     * Extract searchable tokens, expanded with digit variants and Bangla/English synonyms.
     *
     * @return array{clean: string, phraseVariants: list<string>, groups: list<list<string>>, allTerms: list<string>}
     */
    public function expandQuery(string $query): array
    {
        $clean = trim(preg_replace('/\s+/u', ' ', $query) ?? '');
        if ($clean === '') {
            return [
                'clean' => '',
                'phraseVariants' => [],
                'groups' => [],
                'allTerms' => [],
            ];
        }

        $phraseVariants = array_values(array_unique(array_filter([
            $clean,
            $this->toAsciiDigits($clean),
            $this->toBanglaDigits($clean),
        ], fn (string $v) => $v !== '')));

        $rawWords = preg_split('/[\s,;|\/]+/u', $clean) ?: [];
        $meaningfulWords = [];

        foreach ($rawWords as $word) {
            $trimmed = trim($word);
            if ($trimmed === '') {
                continue;
            }
            $lower = mb_strtolower($trimmed);
            if (in_array($lower, self::STOP_WORDS, true)) {
                continue;
            }
            if (mb_strlen($trimmed) >= 2) {
                $meaningfulWords[] = $trimmed;
            }
        }

        if (empty($meaningfulWords)) {
            $meaningfulWords = array_values(array_filter(
                array_map('trim', $rawWords),
                fn (string $w) => $w !== ''
            ));
        }

        $meaningfulWords = array_slice(array_values(array_unique($meaningfulWords)), 0, 5);
        $groups = [];
        $allTerms = $phraseVariants;

        foreach ($meaningfulWords as $word) {
            $variants = $this->expandSingleTerm($word);
            $groups[] = $variants;
            foreach ($variants as $v) {
                $allTerms[] = $v;
            }
        }

        return [
            'clean' => $clean,
            'phraseVariants' => $phraseVariants,
            'groups' => $groups,
            'allTerms' => array_slice(array_values(array_unique($allTerms)), 0, 24),
        ];
    }

    /**
     * Expand a single token into digit & synonym variants.
     *
     * @return list<string>
     */
    public function expandSingleTerm(string $token): array
    {
        $clean = trim($token);
        if ($clean === '') {
            return [];
        }

        $lower = mb_strtolower($clean);
        $variants = [
            $clean,
            $this->toAsciiDigits($clean),
            $this->toBanglaDigits($clean),
        ];

        foreach (self::SYNONYM_GROUPS as $group) {
            $matched = false;
            foreach ($group as $item) {
                $itemLower = mb_strtolower($item);
                if ($lower === $itemLower || (mb_strlen($lower) >= 3 && str_contains($itemLower, $lower))) {
                    $matched = true;
                    break;
                }
            }
            if ($matched) {
                foreach ($group as $syn) {
                    $variants[] = $syn;
                }
            }
        }

        return array_slice(array_values(array_unique(array_filter($variants, fn (string $v) => $v !== ''))), 0, 10);
    }

    /**
     * Build a Campaign query scoped to published & public campaigns, with smart token/synonym matching.
     *
     * @param  array{search?: string, category?: string, tier?: string, sort?: string}  $filters
     */
    public function queryCampaigns(array $filters, int $perPage = 12)
    {
        $baseQuery = fn () => Campaign::with(['creator:id,name,username,avatar_url,is_verified', 'category:id,name,name_bn,slug,icon'])
            ->where('status', 'published')
            ->where('visibility', 'public');

        $search = trim((string) ($filters['search'] ?? ''));
        $catSlug = trim((string) ($filters['category'] ?? ''));
        $tier = trim((string) ($filters['tier'] ?? 'all'));
        $sort = trim((string) ($filters['sort'] ?? ($search !== '' ? 'relevance' : 'trending')));

        $applyCommonFilters = function (Builder $q) use ($catSlug, $tier): void {
            if ($catSlug !== '') {
                $q->whereHas('category', function (Builder $cq) use ($catSlug): void {
                    $cq->where('slug', $catSlug);
                });
            }
            if ($tier === 'free') {
                $q->where('is_premium', false)->where(function (Builder $pq): void {
                    $pq->whereNull('price')->orWhere('price', '<=', 0);
                });
            } elseif ($tier === 'pro') {
                $q->where(function (Builder $pq): void {
                    $pq->where('is_premium', true)->orWhere('price', '>', 0);
                });
            }
        };

        $query = $baseQuery();
        $applyCommonFilters($query);

        if ($search !== '') {
            $expanded = $this->expandQuery($search);
            $this->applyTokenAndFilter($query, $expanded['groups'], fn (Builder $sub, array $terms) => $this->applyCampaignTermOr($sub, $terms));

            if ($query->count() === 0 && count($expanded['groups']) > 1) {
                $query = $baseQuery();
                $applyCommonFilters($query);
                $query->where(function (Builder $q) use ($expanded): void {
                    $this->applyCampaignTermOr($q, $expanded['allTerms']);
                });
            }
        }

        match ($sort) {
            'supported' => $query->orderByDesc('supporters_count'),
            'newest' => $query->latest(),
            'oldest' => $query->oldest(),
            'featured' => $query->where('is_featured', true)->orderByDesc('supporters_count'),
            'trending' => $query->orderByDesc('is_trending')->orderByDesc('supporters_count'),
            default => $query->orderByDesc('is_pinned')->orderByDesc('is_trending')->orderByDesc('supporters_count'),
        };

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * Find matching published & public campaigns for AI Studio, BG Remover, or Quick Search.
     *
     * @return Collection<int, Campaign>
     */
    public function findMatchingCampaigns(string $search, int $limit = 6, ?int $categoryId = null): Collection
    {
        $search = trim($search);
        $base = function () use ($categoryId): Builder {
            $q = Campaign::where('status', 'published')
                ->where('visibility', 'public')
                ->with(['category:id,name,name_bn,slug', 'creator:id,name,username', 'frames']);

            if ($categoryId) {
                $q->where('category_id', $categoryId);
            }

            return $q;
        };

        if ($search === '') {
            return $base()
                ->orderByDesc('supporters_count')
                ->orderByDesc('views_count')
                ->take($limit)
                ->get();
        }

        $expanded = $this->expandQuery($search);

        // 1. High-precision AND match across expanded synonym/digit groups
        $andQuery = $base();
        $this->applyTokenAndFilter($andQuery, $expanded['groups'], fn (Builder $sub, array $terms) => $this->applyCampaignTermOr($sub, $terms));
        $candidates = $andQuery->orderByDesc('supporters_count')->take(max(24, $limit * 3))->get();

        // 2. Broad OR fallback if multi-word AND matched nothing
        if ($candidates->isEmpty() && count($expanded['allTerms']) > 0) {
            $orQuery = $base();
            $orQuery->where(function (Builder $q) use ($expanded): void {
                $this->applyCampaignTermOr($q, $expanded['allTerms']);
            });
            $candidates = $orQuery->orderByDesc('supporters_count')->take(max(24, $limit * 3))->get();
        }

        // Rank candidates by title > tags > category > description relevance
        return $candidates
            ->sortByDesc(fn (Campaign $c) => $this->scoreCampaign($c, $expanded))
            ->take($limit)
            ->values();
    }

    /**
     * Search across every public module on ATRBD in one unified query.
     *
     * @return array{
     *     query: string,
     *     total: int,
     *     groups: array{
     *         campaigns: list<array<string, mixed>>,
     *         categories: list<array<string, mixed>>,
     *         templates: list<array<string, mixed>>,
     *         resources: list<array<string, mixed>>,
     *         creators: list<array<string, mixed>>,
     *         tools: list<array<string, mixed>>,
     *         tutorials: list<array<string, mixed>>,
     *         polls: list<array<string, mixed>>,
     *     }
     * }
     */
    public function globalSearch(string $query): array
    {
        $clean = trim($query);
        $expanded = $this->expandQuery($clean);
        $terms = $expanded['allTerms'];

        $campaigns = [];
        $categories = [];
        $templates = [];
        $resources = [];
        $creators = [];
        $tutorials = [];
        $polls = [];
        $tools = $this->searchUtilityTools($clean, $expanded['allTerms']);

        if ($clean === '') {
            return [
                'query' => '',
                'total' => count($tools),
                'groups' => compact('campaigns', 'categories', 'templates', 'resources', 'creators', 'tools', 'tutorials', 'polls'),
            ];
        }

        if (Schema::hasTable('campaigns')) {
            $campaigns = $this->findMatchingCampaigns($clean, 6)
                ->map(fn (Campaign $c) => [
                    'id' => $c->id,
                    'title' => $c->title_bn ?: $c->title,
                    'subtitle' => $c->category?->name_bn ?: ($c->category?->name ?: 'ফটো ফ্রেম'),
                    'slug' => $c->slug,
                    'thumbnail_url' => $c->thumbnail_url ?: $c->frame_url,
                    'is_premium' => (bool) $c->is_premium || (float) $c->price > 0,
                    'price' => (float) ($c->price ?: 0),
                    'url' => "/campaigns/{$c->slug}",
                ])
                ->all();
        }

        if (Schema::hasTable('categories')) {
            $categories = Category::query()
                ->where(function (Builder $q) use ($terms): void {
                    foreach ($terms as $t) {
                        $q->orWhere('name', 'like', "%{$t}%")
                            ->orWhere('name_bn', 'like', "%{$t}%")
                            ->orWhere('slug', 'like', "%{$t}%");
                    }
                })
                ->take(4)
                ->get()
                ->map(fn (Category $cat) => [
                    'id' => $cat->id,
                    'title' => $cat->name_bn ?: $cat->name,
                    'slug' => $cat->slug,
                    'url' => "/explore?category={$cat->slug}",
                ])
                ->all();
        }

        if (Schema::hasTable('news_card_templates') && (bool) PlatformSetting::get('news_card_enabled', true)) {
            $templates = NewsCardTemplate::where('is_active', true)
                ->where(function (Builder $q) use ($terms): void {
                    foreach ($terms as $t) {
                        $q->orWhere('name', 'like', "%{$t}%")
                            ->orWhere('name_bn', 'like', "%{$t}%")
                            ->orWhere('category', 'like', "%{$t}%")
                            ->orWhere('style_key', 'like', "%{$t}%");
                    }
                })
                ->orderByDesc('uses_count')
                ->take(5)
                ->get()
                ->map(fn (NewsCardTemplate $tpl) => [
                    'id' => $tpl->id,
                    'title' => $tpl->name_bn ?: $tpl->name,
                    'subtitle' => strtoupper($tpl->category),
                    'is_premium' => (bool) $tpl->is_premium,
                    'url' => "/news-card/maker?tpl={$tpl->id}",
                ])
                ->all();
        }

        if (Schema::hasTable('design_resources') && (bool) PlatformSetting::get('design_resources_enabled', true)) {
            $resources = DesignResource::where('status', 'published')
                ->where(function (Builder $q) use ($terms): void {
                    foreach ($terms as $t) {
                        $q->orWhere('title', 'like', "%{$t}%")
                            ->orWhere('title_bn', 'like', "%{$t}%")
                            ->orWhere('slug', 'like', "%{$t}%")
                            ->orWhere('category', 'like', "%{$t}%")
                            ->orWhere('file_format', 'like', "%{$t}%");
                    }
                })
                ->orderByDesc('downloads_count')
                ->take(5)
                ->get()
                ->map(fn (DesignResource $res) => [
                    'id' => $res->id,
                    'title' => $res->title_bn ?: $res->title,
                    'subtitle' => strtoupper($res->file_format).' · '.$res->category,
                    'preview_url' => $res->preview_url,
                    'is_premium' => (bool) $res->is_premium,
                    'price' => (float) ($res->price ?: 0),
                    'url' => '/design-resources?search='.urlencode($res->slug ?: $res->title),
                ])
                ->all();
        }

        if (Schema::hasTable('users')) {
            $creators = User::whereIn('role', ['creator', 'admin', 'super_admin'])
                ->where('status', 'active')
                ->where(function (Builder $q) use ($terms): void {
                    foreach ($terms as $t) {
                        $q->orWhere('name', 'like', "%{$t}%")
                            ->orWhere('username', 'like', "%{$t}%")
                            ->orWhere('bio', 'like', "%{$t}%");
                    }
                })
                ->take(4)
                ->get(['id', 'name', 'username', 'avatar_url', 'is_verified'])
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'title' => $u->name,
                    'subtitle' => $u->username ? '@'.$u->username : 'Creator',
                    'avatar_url' => $u->avatar_url,
                    'is_verified' => (bool) $u->is_verified,
                    'url' => '/explore?search='.urlencode($u->username ?: $u->name),
                ])
                ->all();
        }

        if (Schema::hasTable('tutorial_videos') && (bool) PlatformSetting::get('tutorials_enabled', true)) {
            $tutorials = TutorialVideo::where('is_active', true)
                ->where(function (Builder $q) use ($terms): void {
                    foreach ($terms as $t) {
                        $q->orWhere('title', 'like', "%{$t}%")
                            ->orWhere('title_bn', 'like', "%{$t}%")
                            ->orWhere('category', 'like', "%{$t}%");
                    }
                })
                ->orderBy('sort_order')
                ->take(4)
                ->get()
                ->map(fn (TutorialVideo $v) => [
                    'id' => $v->id,
                    'title' => $v->title_bn ?: $v->title,
                    'subtitle' => $v->duration ?: $v->category,
                    'url' => '/tutorials?search='.urlencode($v->title_bn ?: $v->title),
                ])
                ->all();
        }

        if (Schema::hasTable('polls') && (bool) PlatformSetting::get('polls_enabled', true)) {
            $polls = Poll::where('is_active', true)
                ->where(function (Builder $q) use ($terms): void {
                    foreach ($terms as $t) {
                        $q->orWhere('question', 'like', "%{$t}%")
                            ->orWhere('question_bn', 'like', "%{$t}%")
                            ->orWhere('category', 'like', "%{$t}%");
                    }
                })
                ->latest()
                ->take(3)
                ->get()
                ->map(fn (Poll $p) => [
                    'id' => $p->id,
                    'title' => $p->question_bn ?: $p->question,
                    'subtitle' => "{$p->total_votes} ভোট",
                    'url' => '/polls?search='.urlencode($p->question_bn ?: $p->question),
                ])
                ->all();
        }

        $total = count($campaigns)
            + count($categories)
            + count($templates)
            + count($resources)
            + count($creators)
            + count($tools)
            + count($tutorials)
            + count($polls);

        return [
            'query' => $clean,
            'total' => $total,
            'groups' => compact('campaigns', 'categories', 'templates', 'resources', 'creators', 'tools', 'tutorials', 'polls'),
        ];
    }

    /**
     * Match built-in studios and Bangladesh utility tools against search terms.
     *
     * @param  list<string>  $expandedTerms
     * @return list<array{id: string, title: string, subtitle: string, url: string}>
     */
    public function searchUtilityTools(string $query, array $expandedTerms = []): array
    {
        $catalog = [
            ['id' => 'news-card', 'title' => 'নিউজ ফটো কার্ড মেকার', 'subtitle' => '১ ক্লিকে নিউজ কার্ড ডিজাইন', 'url' => '/news-card/maker', 'keywords' => 'news card maker নিউজ ফটো কার্ড সংবাদ'],
            ['id' => 'reel-maker', 'title' => 'ভিডিও নিউজ ও রিল স্টুডিও', 'subtitle' => 'AI ভয়েসসহ ৯:১৬ রিল ভিডিও', 'url' => '/news-card/video', 'keywords' => 'reel video news voice রিল ভিডিও ভয়েস'],
            ['id' => 'daily-card', 'title' => 'ডেইলি রেডি কার্ড (৬৪ জেলা)', 'subtitle' => 'নামাজ, আবহাওয়া, তারিখ ও ইতিহাস কার্ড', 'url' => '/daily-card', 'keywords' => 'daily card district 64 জেলা ডেইলি কার্ড নামাজ আবহাওয়া'],
            ['id' => 'ai-studio', 'title' => 'AI ডিজাইন ও ফ্রেম স্টুডিও', 'subtitle' => 'পোস্টার, ক্যাপশন ও ফ্রেম জেনারেটর', 'url' => '/ai-studio', 'keywords' => 'ai studio caption poster ক্যাপশন পোস্টার এআই'],
            ['id' => 'bg-remover', 'title' => 'AI ব্যাকগ্রাউন্ড রিমুভার', 'subtitle' => '১ ক্লিকে ছবির ব্যাকগ্রাউন্ড মুছুন', 'url' => '/remove-bg', 'keywords' => 'bg background remover cutout ব্যাকগ্রাউন্ড রিমুভ'],
            ['id' => 'age', 'title' => 'বয়স ক্যালকুলেটর', 'subtitle' => 'সঠিক বছর, মাস, দিন ও জন্মদিন', 'url' => '/tools/age-calculator', 'keywords' => 'age calculator বয়স ক্যালকুলেটর জন্মদিন'],
            ['id' => 'taka', 'title' => 'টাকা কথায় রূপান্তর', 'subtitle' => 'বাংলা ও ইংরেজি অঙ্ক কথায়', 'url' => '/tools/taka-in-words', 'keywords' => 'taka in words টাকা কথায়'],
            ['id' => 'land', 'title' => 'জমি মাপার ক্যালকুলেটর', 'subtitle' => 'শতাংশ, কাঠা, বিঘা ও একর হিসাব', 'url' => '/tools/land-calculator', 'keywords' => 'land calculator জমি কাঠা বিঘা শতাংশ'],
            ['id' => 'gpa', 'title' => 'GPA ও CGPA ক্যালকুলেটর', 'subtitle' => 'SSC, HSC ও বিশ্ববিদ্যালয় রেজাল্ট', 'url' => '/tools/gpa-calculator', 'keywords' => 'gpa cgpa ssc hsc result পরীক্ষা রেজাল্ট'],
            ['id' => 'zakat', 'title' => 'যাকাত ক্যালকুলেটর', 'subtitle' => 'নিসাবসহ ২.৫% যাকাত হিসাব', 'url' => '/tools/zakat-calculator', 'keywords' => 'zakat calculator যাকাত হিসাব'],
            ['id' => 'namaz', 'title' => '৬৪ জেলার নামাজের সময়সূচি', 'subtitle' => 'প্রতিদিনের ওয়াক্ত ও সেহরি/ইফতার', 'url' => '/namaz-time', 'keywords' => 'namaz prayer fajr আসর মাগরিব এশা নামাজ ওয়াক্ত'],
            ['id' => 'ramadan', 'title' => 'রমজান সেহরি ও ইফতার সূচি', 'subtitle' => 'জেলাভিত্তিক সেহরি ও ইফতার সময়', 'url' => '/ramadan', 'keywords' => 'ramadan sehri iftar রমজান সেহরি ইফতার রোজা'],
            ['id' => 'calendar', 'title' => 'বাংলা, ইংরেজি ও হিজরি ক্যালেন্ডার', 'subtitle' => 'আজকের পঞ্জিকা ও মাসিক ক্যালেন্ডার', 'url' => '/calendar', 'keywords' => 'calendar bangla hijri ক্যালেন্ডার পঞ্জিকা তারিখ'],
            ['id' => 'holidays', 'title' => 'সরকারি ছুটির তালিকা', 'subtitle' => 'বাংলাদেশের সাধারণ ও নির্বাহী ছুটি', 'url' => '/holidays', 'keywords' => 'holiday govt ছুটি সরকারি'],
            ['id' => 'kobe', 'title' => 'উৎসব ও দিবস কাউন্টডাউন', 'subtitle' => 'ঈদ, বৈশাখ ও জাতীয় দিবস কত দিন বাকি', 'url' => '/kobe', 'keywords' => 'kobe countdown দিবস উৎসব কাউন্টডাউন কবে'],
            ['id' => 'tour', 'title' => '৬৪ জেলার ভ্রমণ গাইড', 'subtitle' => 'দর্শনীয় স্থান ও জেলা তথ্য', 'url' => '/tour', 'keywords' => 'tour travel district ভ্রমণ জেলা গাইড'],
            ['id' => 'exam', 'title' => 'বোর্ড পরীক্ষার রুটিন', 'subtitle' => 'SSC, HSC ও বোর্ড পরীক্ষার সময়সূচি', 'url' => '/exam-routine', 'keywords' => 'exam routine board পরীক্ষা রুটিন'],
        ];

        $terms = ! empty($expandedTerms) ? $expandedTerms : $this->expandQuery($query)['allTerms'];
        $cleanLower = mb_strtolower(trim($query));
        if ($cleanLower === '' || empty($terms)) {
            return [];
        }

        $matched = [];
        foreach ($catalog as $tool) {
            $haystack = mb_strtolower($tool['title'].' '.$tool['subtitle'].' '.$tool['keywords']);
            $score = 0;
            if (str_contains($haystack, $cleanLower)) {
                $score += 50;
            }
            foreach ($terms as $t) {
                $tLower = mb_strtolower($t);
                if ($tLower !== '' && str_contains($haystack, $tLower)) {
                    $score += 10;
                }
            }
            if ($score > 0) {
                $matched[] = [
                    'score' => $score,
                    'item' => [
                        'id' => $tool['id'],
                        'title' => $tool['title'],
                        'subtitle' => $tool['subtitle'],
                        'url' => $tool['url'],
                    ],
                ];
            }
        }

        usort($matched, fn (array $a, array $b) => $b['score'] <=> $a['score']);

        return array_slice(array_column($matched, 'item'), 0, 5);
    }

    /**
     * Require AND across distinct token groups while allowing OR across synonym/digit variants within a token.
     *
     * @param  list<list<string>>  $groups
     */
    private function applyTokenAndFilter(Builder $query, array $groups, callable $applyTerms): void
    {
        foreach ($groups as $termGroup) {
            if (empty($termGroup)) {
                continue;
            }
            $query->where(function (Builder $sub) use ($applyTerms, $termGroup): void {
                $applyTerms($sub, $termGroup);
            });
        }
    }

    /**
     * @param  list<string>  $terms
     */
    private function applyCampaignTermOr(Builder $q, array $terms): void
    {
        foreach ($terms as $term) {
            $q->orWhere('title', 'like', "%{$term}%")
                ->orWhere('title_bn', 'like', "%{$term}%")
                ->orWhere('description', 'like', "%{$term}%")
                ->orWhere('description_bn', 'like', "%{$term}%")
                ->orWhere('tags', 'like', "%{$term}%")
                ->orWhere('slug', 'like', "%{$term}%")
                ->orWhereHas('category', function (Builder $catQ) use ($term): void {
                    $catQ->where('name', 'like', "%{$term}%")
                        ->orWhere('name_bn', 'like', "%{$term}%");
                })
                ->orWhereHas('creator', function (Builder $creatorQ) use ($term): void {
                    $creatorQ->where('name', 'like', "%{$term}%")
                        ->orWhere('username', 'like', "%{$term}%");
                });
        }
    }

    /**
     * @param  array{clean: string, phraseVariants: list<string>, groups: list<list<string>>, allTerms: list<string>}  $expanded
     */
    private function scoreCampaign(Campaign $campaign, array $expanded): int
    {
        $title = mb_strtolower((string) $campaign->title.' '.(string) $campaign->title_bn);
        $tags = mb_strtolower((string) $campaign->tags);
        $cat = mb_strtolower((string) ($campaign->category?->name ?? '').' '.(string) ($campaign->category?->name_bn ?? ''));
        $desc = mb_strtolower((string) $campaign->description.' '.(string) $campaign->description_bn);

        $score = 0;
        foreach ($expanded['phraseVariants'] as $phrase) {
            $p = mb_strtolower($phrase);
            if ($p !== '' && str_contains($title, $p)) {
                $score += 120;
            }
        }

        foreach ($expanded['allTerms'] as $term) {
            $t = mb_strtolower($term);
            if ($t === '') {
                continue;
            }
            if (str_contains($title, $t)) {
                $score += 30;
            }
            if (str_contains($tags, $t)) {
                $score += 18;
            }
            if (str_contains($cat, $t)) {
                $score += 15;
            }
            if (str_contains($desc, $t)) {
                $score += 8;
            }
        }

        $score += min(25, (int) floor(((int) $campaign->supporters_count) / 10));
        if ($campaign->is_featured) {
            $score += 6;
        }
        if ($campaign->is_trending) {
            $score += 6;
        }

        return $score;
    }
}
