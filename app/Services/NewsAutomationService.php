<?php

namespace App\Services;

use App\Models\AutomationLog;
use App\Models\AutoNewsDraft;
use App\Models\AutoNewsSource;
use App\Models\PlatformSetting;
use App\Models\PortalAutomation;
use Illuminate\Support\Facades\Http;

class NewsAutomationService
{
    public function __construct(
        private readonly NewsArticleExtractorService $extractor
    ) {}

    /**
     * Fetch latest items from an RSS or Atom feed.
     *
     * @return array<int, array{title: string, link: string, summary: string, image: string|null}>
     */
    public function fetchRssItems(string $feedUrl, int $limit = 5): array
    {
        if (! $this->extractor->isPublicHttpUrl($feedUrl)) {
            return [];
        }

        try {
            $resp = $this->extractor->fetchPublicUrl(
                $feedUrl,
                ['User-Agent' => 'ATRBDBot/1.0'],
                timeoutSeconds: 8,
                maxBytes: 2 * 1024 * 1024,
            );
            if (! $resp || ! $resp->successful()) {
                return [];
            }

            libxml_use_internal_errors(true);
            $xml = simplexml_load_string($resp->body(), 'SimpleXMLElement', LIBXML_NOCDATA);
            libxml_clear_errors();
            if (! $xml) {
                return [];
            }

            $items = [];
            $entries = $xml->channel->item ?? $xml->entry ?? [];
            foreach ($entries as $entry) {
                if (count($items) >= $limit) {
                    break;
                }
                $title = trim((string) ($entry->title ?? ''));
                $link = trim((string) ($entry->link['href'] ?? $entry->link ?? ''));
                $desc = strip_tags((string) ($entry->description ?? $entry->summary ?? ''));

                if ($title !== '' && $link !== '') {
                    $items[] = [
                        'title' => html_entity_decode($title, ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                        'link' => $link,
                        'summary' => html_entity_decode(trim($desc), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                        'image' => null,
                    ];
                }
            }

            return $items;
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Sync a connected portal feed and optionally auto-post to Facebook Page.
     */
    public function syncPortal(PortalAutomation $portal): int
    {
        $sourceUrl = $portal->feed_url ?: rtrim($portal->site_url, '/').'/feed';
        $items = $this->fetchRssItems($sourceUrl, 5);
        $count = 0;

        foreach ($items as $item) {
            $exists = AutomationLog::where('portal_automation_id', $portal->id)
                ->where('article_url', $item['link'])
                ->exists();
            if ($exists) {
                continue;
            }

            $extracted = $this->extractor->extract($item['link']);
            $rawImage = $extracted['images'][0] ?? null;

            // Render branded HD News Photo Card PNG on server before posting!
            $cardRender = app(SocialCardRenderService::class)->renderNewsCard(
                $item['title'],
                $rawImage,
                $portal->name ?: 'ATRBD News',
                (string) PlatformSetting::get('primary_color', '#b91c1c'),
                now('Asia/Dhaka')->format('d M Y')
            );
            $image = $cardRender['ok'] && ! empty($cardRender['url']) ? $cardRender['url'] : $rawImage;
            $fbPostId = null;
            $status = 'pending';
            $message = 'Queued for card publishing.';

            if ($portal->auto_post_fb && ! empty($portal->fb_page_id) && ! empty($portal->fb_access_token)) {
                $fbResult = $this->postToFacebookPage(
                    $portal->fb_page_id,
                    $portal->fb_access_token,
                    $item['title'],
                    $image,
                    $portal->first_comment_link ? $item['link'] : null
                );
                $fbPostId = $fbResult['post_id'] ?? null;
                $status = $fbResult['success'] ? 'posted' : 'failed';
                $message = $fbResult['message'];
            } else {
                $status = 'posted';
                $message = 'Synced locally (add Facebook Page token to auto-post live).';
            }

            AutomationLog::create([
                'portal_automation_id' => $portal->id,
                'article_url' => $item['link'],
                'article_title' => $item['title'],
                'card_image_url' => $image,
                'fb_post_id' => $fbPostId,
                'status' => $status,
                'message' => $message,
            ]);
            $count++;
        }

        $portal->update(['last_synced_at' => now()]);

        return $count;
    }

    /**
     * Publish card/photo to Facebook Page and add article link in first comment.
     *
     * @return array{success: bool, post_id: string|null, message: string}
     */
    public function postToFacebookPage(
        string $pageId,
        string $accessToken,
        string $caption,
        ?string $imageUrl,
        ?string $firstCommentUrl = null
    ): array {
        try {
            $localFile = $imageUrl ? app(MetaGraphService::class)->resolveLocalStoragePath($imageUrl) : null;
            $graphVersion = app(MetaGraphService::class)->graphVersion();

            if ($localFile && is_file($localFile) && is_readable($localFile)) {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(35)
                    ->attach('source', file_get_contents($localFile), basename($localFile))
                    ->post("https://graph.facebook.com/{$graphVersion}/{$pageId}/photos", [
                        'access_token' => $accessToken,
                        'caption' => $caption,
                        'published' => 'true',
                    ]);
            } else {
                $endpoint = $imageUrl
                    ? "https://graph.facebook.com/{$graphVersion}/{$pageId}/photos"
                    : "https://graph.facebook.com/{$graphVersion}/{$pageId}/feed";

                $payload = [
                    'access_token' => $accessToken,
                    $imageUrl ? 'caption' : 'message' => $caption,
                ];
                if ($imageUrl) {
                    $payload['url'] = str_starts_with($imageUrl, 'http')
                        ? $imageUrl
                        : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($imageUrl, '/');
                }

                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])->timeout(15)->post($endpoint, $payload);
            }
            if (! $resp->successful()) {
                return [
                    'success' => false,
                    'post_id' => null,
                    'message' => 'Facebook Graph API returned HTTP '.$resp->status(),
                ];
            }

            $postId = (string) ($resp->json('post_id') ?? $resp->json('id') ?? '');
            if ($postId !== '' && $firstCommentUrl) {
                Http::timeout(8)->post("https://graph.facebook.com/v19.0/{$postId}/comments", [
                    'access_token' => $accessToken,
                    'message' => 'বিস্তারিত পড়ুন: '.$firstCommentUrl,
                ]);
            }

            return [
                'success' => true,
                'post_id' => $postId !== '' ? $postId : null,
                'message' => 'Published to Facebook Page successfully.',
            ];
        } catch (\Throwable $e) {
            return [
                'success' => false,
                'post_id' => null,
                'message' => 'Facebook API error: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Run Auto News aggregation & Gemini AI rewriting across user sources.
     */
    public function runAutoNewsForUser(int $userId): int
    {
        $sources = AutoNewsSource::where('user_id', $userId)->where('is_active', true)->get();
        $created = 0;

        foreach ($sources as $source) {
            $items = $this->fetchRssItems($source->rss_url, 3);
            foreach ($items as $item) {
                $already = AutoNewsDraft::where('user_id', $userId)
                    ->where('title', $item['title'])
                    ->exists();
                if ($already) {
                    continue;
                }

                $rewritten = $this->rewriteWithGemini($item['title'], $item['summary']);
                $sensitiveReason = $this->detectSensitiveTopic($rewritten['title'], $rewritten['body']);

                AutoNewsDraft::create([
                    'user_id' => $userId,
                    'title' => $rewritten['title'],
                    'body' => $rewritten['body'],
                    'source_urls' => [$item['link']],
                    'category' => $source->category,
                    'is_sensitive' => $sensitiveReason !== null,
                    'sensitive_reason' => $sensitiveReason,
                    'status' => 'draft',
                ]);
                $created++;
            }
        }

        return $created;
    }

    /**
     * Detect sensitive topics (religion, courts, casualties, election results) to hold as drafts.
     */
    public function detectSensitiveTopic(string $title, string $body): ?string
    {
        $haystack = mb_strtolower($title.' '.$body);
        $rules = [
            'ধর্মীয় সংবেদনশীল বিষয়' => ['ধর্ম', 'মসজিদ', 'মন্দির', 'গির্জা', 'ইসলাম', 'হিন্দু', 'religion'],
            'আদালত ও আইনি বিষয়' => ['আদালত', 'হাইকোর্ট', 'মামলা', 'রায়', 'বিচার', 'court', 'verdict'],
            'হতাহত বা দুর্ঘটনা' => ['নিহত', 'মৃত্যু', 'আহত', 'সংঘর্ষ', 'হতাহত', 'killed', 'casualt'],
            'নির্বাচন ফলাফল' => ['নির্বাচন', 'ভোট', 'ফলাফল', 'ব্যালট', 'election', 'vote'],
        ];

        foreach ($rules as $reason => $keywords) {
            foreach ($keywords as $kw) {
                if (mb_strpos($haystack, $kw) !== false) {
                    return $reason;
                }
            }
        }

        return null;
    }

    /**
     * Rewrite article in fresh Bangla copy using the active AI provider (Gemini/OpenAI/Groq/OpenRouter/DeepSeek/Claude/Custom) or structured fallback.
     *
     * @return array{title: string, body: string}
     */
    public function rewriteWithGemini(string $headline, string $summary): array
    {
        $aiService = app(AiProviderService::class);
        if ($aiService->activeConfig(null, 'news')['configured']) {
            $prompt = "You are a Bangladeshi news editor. Rewrite this news headline and short summary into clean, neutral, original Bangla news copy (headline on line 1 starting with HEADLINE:, then body paragraph).\nTitle: {$headline}\nSummary: {$summary}";
            $res = $aiService->generateText($prompt, 500, '', 'news');
            app(AiUsageService::class)->logUsage(
                mode: 'news_rewrite',
                prompt: $headline,
                reply: (string) ($res['text'] ?? ''),
                result: $res,
                task: 'news',
                matchedCount: 1
            );

            if ($res['ok'] && ! empty($res['text'])) {
                $cleanText = preg_replace('/^```(?:[a-z]+)?\s*|\s*```$/m', '', trim($res['text'])) ?? trim($res['text']);
                $cleanText = preg_replace('/\*{1,2}(HEADLINE|BODY)\s*:\*{0,2}/i', '$1:', $cleanText) ?? $cleanText;
                $lines = array_values(array_filter(array_map('trim', preg_split('/\r?\n/', $cleanText) ?: [])));

                $newTitle = $headline;
                $bodyLines = $lines;
                if (! empty($lines) && stripos($lines[0], 'HEADLINE:') === 0) {
                    $newTitle = trim(substr($lines[0], 9));
                    $bodyLines = array_slice($lines, 1);
                } elseif (! empty($lines)) {
                    $newTitle = $lines[0];
                    $bodyLines = array_slice($lines, 1);
                }

                $newBody = trim(preg_replace('/^BODY:\s*/i', '', implode("\n", $bodyLines)) ?? '');

                return ['title' => $newTitle !== '' ? $newTitle : $headline, 'body' => $newBody !== '' ? $newBody : $headline];
            }
        }

        return [
            'title' => $headline,
            'body' => ($summary !== '' ? $summary : $headline)."\n\n[খসড়া তৈরি হয়েছে — প্রকাশের আগে তথ্য যাচাই করে নিন।]",
        ];
    }
}
