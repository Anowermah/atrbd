<?php

namespace App\Http\Controllers;

use App\Models\AiChatLog;
use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\PlatformSetting;
use App\Models\UserSubscription;
use App\Services\AiProviderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class AiStudioController extends Controller
{
    /**
     * Display the Dedicated AI Studio Page
     */
    public function index()
    {
        $enabled = (bool) PlatformSetting::get('ai_assistant_enabled', true)
            && (bool) PlatformSetting::get('ai_studio_page_enabled', true);

        if (! $enabled) {
            return redirect()->route('campaigns.explore');
        }

        $categories = Category::select('id', 'name', 'name_bn', 'slug', 'icon')->get();
        $featuredCampaigns = Campaign::where('status', 'published')
            ->where('is_featured', true)
            ->with(['category:id,name,name_bn,slug', 'frames'])
            ->latest()
            ->take(6)
            ->get();

        $limitInfo = $this->resolveDailyQuota(request());
        $activeAi = app(AiProviderService::class)->activeConfig();

        return Inertia::render('AiStudio/Index', [
            'categories' => $categories,
            'featuredCampaigns' => $featuredCampaigns,
            'aiSettings' => [
                'bot_name' => (string) PlatformSetting::get('ai_bot_name', 'ATRBD AI'),
                'bot_name_bn' => (string) PlatformSetting::get('ai_bot_name_bn', 'এটিআর বিডি এআই'),
                'welcome_bn' => (string) PlatformSetting::get('ai_welcome_message_bn', ''),
                'welcome_en' => (string) PlatformSetting::get('ai_welcome_message_en', ''),
                'suggestions' => array_values(array_filter(array_map('trim', explode("\n", (string) PlatformSetting::get('ai_suggestions', ''))))),
                'auto_center' => (bool) PlatformSetting::get('ai_auto_center_enabled', true),
                'caption_enabled' => (bool) PlatformSetting::get('ai_caption_generator_enabled', true),
                'headline_enabled' => (bool) PlatformSetting::get('ai_news_headline_enabled', true),
                'bg_removal_enabled' => (bool) PlatformSetting::get('enable_ai_bg_removal', true),
                'gemini_configured' => $activeAi['configured'],
                'provider_name' => $activeAi['configured'] ? $activeAi['name'] : 'স্মার্ট বাংলা AI',
                'daily_limit' => $limitInfo['limit'],
                'remaining_today' => $limitInfo['remaining'],
            ],
        ]);
    }

    /**
     * AI Search for campaigns based on query
     */
    public function search(Request $request): JsonResponse
    {
        $query = trim((string) $request->input('query', ''));
        $campaigns = $this->findMatchingCampaigns($query);

        return response()->json([
            'success' => true,
            'query' => $query,
            'campaigns' => $campaigns,
        ]);
    }

    /**
     * Safe matching campaigns helper with database resilience
     *
     * @return array<int, array<string, mixed>>
     */
    public function findMatchingCampaigns(string $query): array
    {
        try {
            $query = trim($query);

            if ($query === '') {
                return Campaign::where('status', 'published')
                    ->with(['category:id,name,name_bn,slug', 'frames'])
                    ->orderByDesc('supporters_count')
                    ->take(6)
                    ->get()
                    ->toArray();
            }

            $words = array_filter(explode(' ', $query), fn ($w) => mb_strlen(trim($w)) > 1);

            $campaignQuery = Campaign::where('status', 'published')
                ->with(['category:id,name,name_bn,slug', 'frames']);

            $campaignQuery->where(function ($q) use ($query, $words) {
                $q->where('title', 'like', "%{$query}%")
                    ->orWhere('title_bn', 'like', "%{$query}%")
                    ->orWhere('description', 'like', "%{$query}%")
                    ->orWhere('description_bn', 'like', "%{$query}%")
                    ->orWhere('tags', 'like', "%{$query}%")
                    ->orWhereHas('category', function ($catQ) use ($query) {
                        $catQ->where('name', 'like', "%{$query}%")
                            ->orWhere('name_bn', 'like', "%{$query}%");
                    });

                foreach ($words as $word) {
                    $q->orWhere('title', 'like', "%{$word}%")
                        ->orWhere('title_bn', 'like', "%{$word}%")
                        ->orWhere('tags', 'like', "%{$word}%");
                }
            });

            $results = $campaignQuery->orderByDesc('supporters_count')
                ->orderByDesc('views_count')
                ->take(6)
                ->get()
                ->toArray();

            if (empty($results)) {
                $results = Campaign::where('status', 'published')
                    ->with(['category:id,name,name_bn,slug', 'frames'])
                    ->orderByDesc('supporters_count')
                    ->take(4)
                    ->get()
                    ->toArray();
            }

            return $results;
        } catch (\Throwable $e) {
            Log::warning('AI campaign search query warning: '.$e->getMessage());

            return $this->getFallbackCampaigns();
        }
    }

    /**
     * Find matching published Design Resources (PSD/AI/PNG/ZIP)
     *
     * @return array<int, array<string, mixed>>
     */
    protected function findMatchingResources(string $query): array
    {
        try {
            if (! Schema::hasTable('design_resources') || trim($query) === '') {
                return [];
            }

            $words = array_filter(explode(' ', trim($query)), fn ($w) => mb_strlen(trim($w)) > 1);

            return DesignResource::where('status', 'published')
                ->where(function ($q) use ($query, $words) {
                    $q->where('title', 'like', "%{$query}%")
                        ->orWhere('title_bn', 'like', "%{$query}%")
                        ->orWhere('category', 'like', "%{$query}%");
                    foreach ($words as $word) {
                        $q->orWhere('title', 'like', "%{$word}%")
                            ->orWhere('title_bn', 'like', "%{$word}%");
                    }
                })
                ->latest()
                ->take(3)
                ->get(['id', 'title', 'title_bn', 'category', 'preview_url', 'file_format', 'is_premium', 'price'])
                ->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Detect smart 1-click platform action cards based on user intent
     *
     * @return list<array{label: string, desc: string, href: string}>
     */
    protected function detectSmartActions(string $message): array
    {
        $lower = mb_strtolower($message);
        $actions = [];

        if (preg_match('/(নিউজ|কার্ড|news|card|হেডলাইন|headline|অটো পোস্ট|autopost)/u', $lower)) {
            $actions[] = ['label' => 'নিউজ কার্ড মেকার', 'desc' => '১ ক্লিকে প্রফেশনাল নিউজ ফটো কার্ড বানান', 'href' => '/news-card/maker'];
        }
        if (preg_match('/(ব্যাকগ্রাউন্ড|background|bg|রিমুভ|remove|কাট)/u', $lower)) {
            $actions[] = ['label' => 'AI ব্যাকগ্রাউন্ড রিমুভার', 'desc' => 'যেকোনো ছবির ব্যাকগ্রাউন্ড ১ ক্লিকে মুছুন', 'href' => '/tools/bg-remover'];
        }
        if (preg_match('/(প্যাকেজ|দাম|প্রাইসিং|price|pricing|pro|প্রো|বিকাশ|bkash|সাবস্ক্রিপশন|পেমেন্ট)/u', $lower)) {
            $actions[] = ['label' => 'প্রাইসিং ও প্যাকেজ', 'desc' => 'সাশ্রয়ী প্রো প্ল্যান ও বিকাশ পেমেন্ট দেখুন', 'href' => '/pricing'];
        }
        if (preg_match('/(রিসোর্স|psd|vector|ai|svg|ফাইল|ডিজাইন ফাইল|resource)/u', $lower)) {
            $actions[] = ['label' => 'ডিজাইন রিসোর্স স্টোর', 'desc' => 'PSD, AI, PNG ও রেডি ডিজাইন ফাইল ডাউনলোড', 'href' => '/design-resources'];
        }
        if (preg_match('/(ইনকাম|বিক্রি|ক্রিয়েটর|creator|টাকা|উইথড্র|kyc|আপলোড)/u', $lower)) {
            $actions[] = ['label' => 'ক্রিয়েটর স্টুডিও', 'desc' => 'ডিজাইন আপলোড করে আয় ও উত্তোলন করুন', 'href' => '/creator/studio'];
        }

        return array_slice($actions, 0, 3);
    }

    /**
     * Process conversational chat with smart multi-turn Gemini + Knowledge Base + Local Fallback
     */
    public function chat(Request $request): JsonResponse
    {
        try {
            if (! (bool) PlatformSetting::get('ai_assistant_enabled', true)) {
                return response()->json([
                    'success' => false,
                    'reply' => 'এটিআর বিডি এআই বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।',
                ], 403);
            }

            $message = trim((string) $request->input('message', ''));
            $history = is_array($request->input('history')) ? $request->input('history') : [];

            $isBengali = (bool) preg_match('/[\x{0980}-\x{09FF}]/u', $message)
                || (bool) preg_match('/(ক্যাম্পেইন|ফ্রেম|পোস্টার|ছবি|ডাউনলোড|ঈদ|বিজয়|মাহফিল|জন্মদিন)/u', $message);

            if ($message === '') {
                return response()->json([
                    'success' => false,
                    'reply' => $isBengali ? 'অনুগ্রহ করে কিছু লিখুন।' : 'Please type the kind of frame you need.',
                ], 422);
            }

            $quota = $this->resolveDailyQuota($request);
            if ($quota['remaining'] <= 0) {
                return response()->json([
                    'success' => false,
                    'reply' => "আজকের AI ব্যবহার লিমিট ({$quota['limit']}টি) শেষ হয়েছে। আরও বেশি ব্যবহারের জন্য প্রো প্যাকেজ নিন অথবা আগামীকাল আবার চেষ্টা করুন।",
                ], 429);
            }

            $campaigns = $this->findMatchingCampaigns($message);
            $resources = $this->findMatchingResources($message);
            $actions = $this->detectSmartActions($message);

            $aiService = app(AiProviderService::class);
            $activeCfg = $aiService->activeConfig();

            if ($activeCfg['configured']) {
                $aiResult = $this->callActiveAiChat($aiService, $message, $history, $campaigns, $resources, $isBengali);
                if ($aiResult['ok'] && ! empty($aiResult['text'])) {
                    $this->logAiUsage($request, 'chat', $message, $aiResult['text'], $aiResult['provider'], $aiResult['model'], count($campaigns));

                    return response()->json([
                        'success' => true,
                        'reply' => $aiResult['text'],
                        'engine' => $aiResult['provider'],
                        'campaigns' => $campaigns,
                        'resources' => $resources,
                        'actions' => $actions,
                        'remaining_today' => max(0, $quota['remaining'] - 1),
                    ]);
                }
            }

            $localReply = $this->generateLocalResponse($message, $campaigns, $resources, $actions, $isBengali);
            $this->logAiUsage($request, 'chat', $message, $localReply, 'local', 'smart-local', count($campaigns));

            return response()->json([
                'success' => true,
                'reply' => $localReply,
                'engine' => 'local',
                'campaigns' => $campaigns,
                'resources' => $resources,
                'actions' => $actions,
                'remaining_today' => max(0, $quota['remaining'] - 1),
            ]);
        } catch (\Throwable $e) {
            Log::error('AI chat endpoint safe catch: '.$e->getMessage());

            $isBengali = (bool) preg_match('/[\x{0980}-\x{09FF}]/u', (string) $request->input('message', ''));

            return response()->json([
                'success' => true,
                'reply' => $isBengali
                    ? 'আমি এটিআর বিডি এআই সহকারী। নিচে দেওয়া চমৎকার ফ্রেমগুলো থেকে আপনার পছন্দেরটি বেছে নিয়ে সরাসরি ছবি আপলোড করে নিন:'
                    : 'I am ATRBD AI Assistant. Pick from our popular frames below to upload your photo and create your frame:',
                'campaigns' => $this->getFallbackCampaigns(),
                'resources' => [],
                'actions' => [],
            ]);
        }
    }

    /**
     * AI Bengali/English Caption & Poster Copy Generator (/api/ai/caption)
     */
    public function generateCaption(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true) || ! (bool) PlatformSetting::get('ai_caption_generator_enabled', true)) {
            return response()->json(['success' => false, 'message' => 'AI ক্যাপশন জেনারেটর বর্তমানে বন্ধ রাখা হয়েছে।'], 403);
        }

        $validated = $request->validate([
            'occasion' => ['required', 'string', 'max:80'],
            'topic' => ['nullable', 'string', 'max:500'],
            'tone' => ['nullable', 'string', 'in:warm,formal,promotional,islamic,patriotic'],
            'language' => ['nullable', 'string', 'in:bn,en'],
        ]);

        $quota = $this->resolveDailyQuota($request);
        if ($quota['remaining'] <= 0) {
            return response()->json(['success' => false, 'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।"], 429);
        }

        $occasion = trim($validated['occasion']);
        $topic = trim((string) ($validated['topic'] ?? ''));
        $tone = (string) ($validated['tone'] ?? 'warm');
        $lang = (string) ($validated['language'] ?? 'bn');

        $aiService = app(AiProviderService::class);
        $promptSummary = "{$occasion}".($topic !== '' ? " — {$topic}" : '');

        if ($aiService->activeConfig()['configured']) {
            $aiPrompt = $lang === 'bn'
                ? "তুমি একজন প্রফেশনাল বাংলা সোশ্যাল মিডিয়া কপিরাইটার। নিচের বিষয়ের জন্য ৩টি আলাদা, হৃদয়গ্রাহী ও আকর্ষণীয় বাংলা ক্যাপশন (প্রতিটির শেষে ৩-৪টি হ্যাশট্যাগসহ) লিখে দাও। শুধু JSON অ্যারে রিটার্ন করো: [\"ক্যাপশন ১\", \"ক্যাপশন ২\", \"ক্যাপশন ৩\"]।\nউপলক্ষ: {$occasion}\nটোন: {$tone}\nবিস্তারিত: ".($topic !== '' ? $topic : 'সাধারণ শুভেচ্ছা ও পোস্টার')
                : "You are a social media copywriter. Write 3 distinct, engaging English captions with 3-4 hashtags each. Return ONLY a valid JSON array of 3 strings.\nOccasion: {$occasion}\nTone: {$tone}\nDetails: ".($topic !== '' ? $topic : 'General greeting');

            $gen = $aiService->generateText($aiPrompt, 600);
            $parsed = $this->extractJsonStringList($gen['text']);
            if ($gen['ok'] && ! empty($parsed)) {
                $this->logAiUsage($request, 'caption', $promptSummary, $parsed[0], $gen['provider'], $gen['model'], count($parsed));

                return response()->json([
                    'success' => true,
                    'engine' => $gen['provider'],
                    'captions' => array_slice($parsed, 0, 3),
                    'remaining_today' => max(0, $quota['remaining'] - 1),
                ]);
            }
        }

        $captions = $this->localCaptions($occasion, $topic, $lang);
        $this->logAiUsage($request, 'caption', $promptSummary, $captions[0] ?? '', 'local', 'smart-local', count($captions));

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'captions' => $captions,
            'remaining_today' => max(0, $quota['remaining'] - 1),
        ]);
    }

    /**
     * AI News Card Headline & Subtitle Generator (/api/ai/headline)
     */
    public function generateHeadline(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true) || ! (bool) PlatformSetting::get('ai_news_headline_enabled', true)) {
            return response()->json(['success' => false, 'message' => 'AI নিউজ হেডলাইন জেনারেটর বর্তমানে বন্ধ রাখা হয়েছে।'], 403);
        }

        $validated = $request->validate([
            'news_text' => ['required', 'string', 'min:6', 'max:2500'],
            'style' => ['nullable', 'string', 'in:breaking,formal,viral'],
        ]);

        $quota = $this->resolveDailyQuota($request);
        if ($quota['remaining'] <= 0) {
            return response()->json(['success' => false, 'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।"], 429);
        }

        $newsText = trim($validated['news_text']);
        $style = (string) ($validated['style'] ?? 'breaking');

        $aiService = app(AiProviderService::class);

        if ($aiService->activeConfig()['configured']) {
            $aiPrompt = "তুমি একজন অভিজ্ঞ বাংলাদেশি নিউজ এডিটর। নিচের খবরের জন্য সোশ্যাল মিডিয়া ফটো কার্ডের উপযোগী ৩টি সংক্ষিপ্ত ও আকর্ষণীয় বাংলা শিরোনাম (প্রতিটি সর্বোচ্চ ১২ শব্দের), এবং প্রতিটি শিরোনামের জন্য ১টি সংক্ষিপ্ত সাবটাইটেল (সর্বোচ্চ ১৫ শব্দের) তৈরি করো। স্টাইল: {$style}। শুধু JSON অ্যারে রিটার্ন করো: [{\"headline\":\"...\",\"subtitle\":\"...\"}]।\n\nখবর:\n{$newsText}";
            $gen = $aiService->generateText($aiPrompt, 600);
            $items = $this->extractJsonHeadlineList($gen['text']);
            if ($gen['ok'] && ! empty($items)) {
                $this->logAiUsage($request, 'headline', mb_strimwidth($newsText, 0, 180, '...'), $items[0]['headline'], $gen['provider'], $gen['model'], count($items));

                return response()->json([
                    'success' => true,
                    'engine' => $gen['provider'],
                    'items' => array_slice($items, 0, 3),
                    'remaining_today' => max(0, $quota['remaining'] - 1),
                ]);
            }
        }

        $clean = trim(preg_replace('/\s+/', ' ', strip_tags($newsText)) ?? $newsText);
        $short = mb_strimwidth($clean, 0, 72, '');
        $prefix = match ($style) {
            'viral' => 'বড় খবর: ',
            'formal' => 'বিশেষ প্রতিবেদন: ',
            default => 'ব্রেকিং: ',
        };
        $items = [
            ['headline' => $prefix.$short, 'subtitle' => mb_strimwidth($clean, 0, 110, '...')],
            ['headline' => $short, 'subtitle' => 'বিস্তারিত জানতে কমেন্টে দেওয়া লিংকে ক্লিক করুন।'],
            ['headline' => 'সর্বশেষ আপডেট — '.$short, 'subtitle' => 'এখনই শেয়ার করে সবাইকে জানিয়ে দিন।'],
        ];

        $this->logAiUsage($request, 'headline', mb_strimwidth($newsText, 0, 180, '...'), $items[0]['headline'], 'local', 'smart-local', count($items));

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'items' => $items,
            'remaining_today' => max(0, $quota['remaining'] - 1),
        ]);
    }

    /**
     * AI Bangla Quote / Poster Card Copy & Theme Generator (/api/ai/poster)
     */
    public function generatePoster(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true)) {
            return response()->json(['success' => false, 'message' => 'AI অ্যাসিস্ট্যান্ট বর্তমানে বন্ধ রাখা হয়েছে।'], 403);
        }

        $validated = $request->validate([
            'topic' => ['required', 'string', 'min:2', 'max:300'],
            'style' => ['nullable', 'string', 'in:islamic,greeting,offer,motivation,notice'],
            'brand_name' => ['nullable', 'string', 'max:80'],
        ]);

        $quota = $this->resolveDailyQuota($request);
        if ($quota['remaining'] <= 0) {
            return response()->json(['success' => false, 'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।"], 429);
        }

        $topic = trim($validated['topic']);
        $style = (string) ($validated['style'] ?? 'greeting');
        $brandName = trim((string) ($validated['brand_name'] ?? ''));

        $styleLabel = match ($style) {
            'islamic' => 'ইসলামিক ও জুম্মা/হাদিস কার্ড',
            'offer' => 'ব্যবসা ও স্পেশাল ডিসকাউন্ট অফার পোস্টার',
            'motivation' => 'অনুপ্রেরণামূলক বাংলা উক্তি কার্ড',
            'notice' => 'অফিশিয়াল নোটিশ ও ইভেন্ট ব্যানার',
            default => 'উৎসব ও শুভেচ্ছা পোস্টার কার্ড',
        };

        $aiService = app(AiProviderService::class);
        if ($aiService->activeConfig()['configured']) {
            $prompt = "তুমি একজন প্রফেশনাল বাংলা গ্রাফিক ও পোস্টার কপিরাইটার। নিচের বিষয়ের জন্য একটি সোশ্যাল মিডিয়া পোস্টার/কোট কার্ডের কনটেন্ট তৈরি করো।\n"
                ."বিষয়: {$topic}\n"
                ."ক্যাটাগরি: {$styleLabel}\n"
                ."শুধু একটি বৈধ JSON অবজেক্ট রিটার্ন করো এই ফরম্যাটে:\n"
                ."{\"badge\":\"২-৩ শব্দের ব্যাজ\",\"headline\":\"সর্বোচ্চ ৬ শব্দের আকর্ষণীয় শিরোনাম\",\"body\":\"২-৩ বাক্যের হৃদয়গ্রাহী ও সুন্দর বাংলা বার্তা (সর্বোচ্চ ১৮০ অক্ষর)\",\"footer\":\"সংক্ষিপ্ত শুভেচ্ছা বা কল-টু-অ্যাকশন (সর্বোচ্চ ৬ শব্দ)\"}";

            $gen = $aiService->generateText($prompt, 450);
            if ($gen['ok'] && ! empty($gen['text'])) {
                $raw = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($gen['text'])) ?? trim($gen['text']);
                $decoded = json_decode($raw, true);
                if (! is_array($decoded) && preg_match('/\{[\s\S]*\}/', $raw, $m)) {
                    $decoded = json_decode($m[0], true);
                }
                if (is_array($decoded) && ! empty($decoded['headline']) && ! empty($decoded['body'])) {
                    $card = [
                        'badge' => trim((string) ($decoded['badge'] ?? $styleLabel)),
                        'headline' => trim((string) $decoded['headline']),
                        'body' => trim((string) $decoded['body']),
                        'footer' => $brandName !== '' ? $brandName : trim((string) ($decoded['footer'] ?? 'ATRBD ডিজাইন স্টুডিও')),
                    ];
                    $this->logAiUsage($request, 'poster', $topic, $card['headline'], $gen['provider'], $gen['model'], 1);

                    return response()->json([
                        'success' => true,
                        'engine' => $gen['provider'],
                        'card' => $card,
                        'remaining_today' => max(0, $quota['remaining'] - 1),
                    ]);
                }
            }
        }

        $fallbackCard = match ($style) {
            'islamic' => [
                'badge' => 'ইসলামিক বার্তা',
                'headline' => $topic,
                'body' => 'আল্লাহ তাআলা আমাদের সকলকে সঠিক পথে চলার তাওফিক দান করুন এবং জীবনকে বরকতময় ও শান্তিময় করে তুলুন। আমিন।',
                'footer' => $brandName !== '' ? $brandName : 'শেয়ার করে সওয়াবের অংশীদার হোন',
            ],
            'offer' => [
                'badge' => 'স্পেশাল অফার',
                'headline' => $topic,
                'body' => 'সীমিত সময়ের জন্য সেরা মানের পণ্য ও সেবায় থাকছে আকর্ষণীয় ছাড়! আজই অর্ডার করে আপনার পছন্দের অফারটি বুঝে নিন।',
                'footer' => $brandName !== '' ? $brandName : 'বিস্তারিত জানতে ইনবক্স করুন',
            ],
            'motivation' => [
                'badge' => 'আজকের ভাবনা',
                'headline' => $topic,
                'body' => 'প্রতিদিনের ছোট ছোট ইতিবাচক প্রচেষ্টাই একদিন আপনাকে বড় সাফল্যের শিখরে পৌঁছে দেবে। থেমে না গিয়ে সামনে এগিয়ে চলুন।',
                'footer' => $brandName !== '' ? $brandName : 'এগিয়ে চলো প্রতিদিন',
            ],
            'notice' => [
                'badge' => 'জরুরি নোটিশ',
                'headline' => $topic,
                'body' => 'সংশ্লিষ্ট সকলের অবগতির জন্য জানানো যাচ্ছে যে নির্ধারিত সময় অনুযায়ী আমাদের কার্যক্রম পরিচালিত হবে। সকলের উপস্থিতি কাম্য।',
                'footer' => $brandName !== '' ? $brandName : 'কর্তৃপক্ষ',
            ],
            default => [
                'badge' => 'আন্তরিক শুভেচ্ছা',
                'headline' => $topic,
                'body' => 'আনন্দ, ভালোবাসা ও সুখ-সমৃদ্ধিতে ভরে উঠুক আপনার প্রতিটি দিন। আপনার ও আপনার পরিবারের প্রতি রইল আন্তরিক শুভেচ্ছা।',
                'footer' => $brandName !== '' ? $brandName : 'শুভেচ্ছান্তে',
            ],
        };

        $this->logAiUsage($request, 'poster', $topic, $fallbackCard['headline'], 'local', 'smart-local', 1);

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'card' => $fallbackCard,
            'remaining_today' => max(0, $quota['remaining'] - 1),
        ]);
    }

    /**
     * Call active AI provider with multi-turn history, custom system prompt & site knowledge base
     *
     * @param  array<int, array<string, mixed>>  $history
     * @param  array<int, array<string, mixed>>  $campaigns
     * @param  array<int, array<string, mixed>>  $resources
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
     */
    protected function callActiveAiChat(
        AiProviderService $aiService,
        string $message,
        array $history,
        array $campaigns,
        array $resources,
        bool $isBengali,
    ): array {
        $campaignTitles = array_map(
            fn ($c) => ($c['title_bn'] ?? '') !== '' ? "{$c['title_bn']} ({$c['title']})" : ($c['title'] ?? ''),
            array_slice($campaigns, 0, 4)
        );
        $resourceTitles = array_map(
            fn ($r) => ($r['title_bn'] ?? '') !== '' ? $r['title_bn'] : ($r['title'] ?? ''),
            array_slice($resources, 0, 3)
        );

        $customPrompt = trim((string) PlatformSetting::get('ai_system_prompt', ''));
        $knowledgeBase = trim((string) PlatformSetting::get('ai_knowledge_base', ''));

        $langInstruction = $isBengali
            ? 'সর্বদা ভদ্র, স্বাভাবিক ও সংক্ষিপ্ত বাংলায় উত্তর দাও (সর্বোচ্চ ৩টি সংক্ষিপ্ত বাক্য)।'
            : 'Always reply in friendly, concise English (max 3 short sentences).';

        $systemText = ($customPrompt !== '' ? $customPrompt : 'You are ATRBD AI Assistant for atrbd.com.')
            ."\n{$langInstruction}"
            .($knowledgeBase !== '' ? "\n\nPlatform Knowledge Base:\n{$knowledgeBase}" : '')
            .(! empty($campaignTitles) ? "\n\nMatched Frames: ".implode(', ', $campaignTitles) : '')
            .(! empty($resourceTitles) ? "\nMatched Design Resources: ".implode(', ', $resourceTitles) : '');

        $turns = [];
        foreach (array_slice($history, -6) as $turn) {
            $turnText = trim((string) ($turn['text'] ?? ''));
            if ($turnText === '') {
                continue;
            }
            $turns[] = [
                'role' => (($turn['sender'] ?? 'user') === 'bot') ? 'assistant' : 'user',
                'text' => mb_strimwidth($turnText, 0, 500, ''),
            ];
        }
        $turns[] = ['role' => 'user', 'text' => $message];

        return $aiService->chat($systemText, $turns);
    }

    /**
     * @return list<string>
     */
    protected function extractJsonStringList(?string $raw): array
    {
        if (! $raw) {
            return [];
        }
        if (preg_match('/\[[\s\S]*\]/', $raw, $m)) {
            $decoded = json_decode($m[0], true);
            if (is_array($decoded)) {
                return array_values(array_filter(array_map(fn ($x) => is_string($x) ? trim($x) : '', $decoded)));
            }
        }

        return [];
    }

    /**
     * @return list<array{headline: string, subtitle: string}>
     */
    protected function extractJsonHeadlineList(?string $raw): array
    {
        if (! $raw) {
            return [];
        }
        if (preg_match('/\[[\s\S]*\]/', $raw, $m)) {
            $decoded = json_decode($m[0], true);
            if (is_array($decoded)) {
                $out = [];
                foreach ($decoded as $item) {
                    if (is_array($item) && ! empty($item['headline'])) {
                        $out[] = [
                            'headline' => trim((string) $item['headline']),
                            'subtitle' => trim((string) ($item['subtitle'] ?? '')),
                        ];
                    }
                }

                return $out;
            }
        }

        return [];
    }

    /**
     * @return list<string>
     */
    protected function localCaptions(string $occasion, string $topic, string $lang): array
    {
        $extra = $topic !== '' ? " {$topic}" : '';
        if ($lang === 'en') {
            return [
                "Celebrating {$occasion}!{$extra} Create your custom photo frame today on ATRBD. #ATRBD #Celebration #PhotoFrame",
                "Warmest wishes on {$occasion}!{$extra} Wishing joy, peace, and memorable moments to everyone. #Greetings #Bangladesh",
                "Making {$occasion} even more special!{$extra} Share the joy with friends and family. #ATRBD #SpecialDay",
            ];
        }

        return [
            "{$occasion}-এর আন্তরিক শুভেচ্ছা ও ভালোবাসা!{$extra} সবার জীবন হোক আনন্দময় ও কল্যাণময়। #ATRBD #শুভেচ্ছা #বাংলাদেশ",
            "শুভ {$occasion}!{$extra} আনন্দঘন এই মুহূর্তটি প্রিয়জনদের সাথে ভাগ করে নিতে ATRBD-তে নিজের ফটো ফ্রেম তৈরি করুন। #PhotoFrame #ATRBD",
            "{$occasion} উপলক্ষে রইল অশেষ শুভকামনা ও দোয়া।{$extra} সুন্দর ও স্মরণীয় হোক প্রতিটি ক্ষণ! #বর্ণিলমুহূর্ত #Bangladesh",
        ];
    }

    /**
     * Generate responsive Bengali & English smart replies locally
     *
     * @param  array<int, array<string, mixed>>  $campaigns
     * @param  array<int, array<string, mixed>>  $resources
     * @param  list<array{label: string, desc: string, href: string}>  $actions
     */
    protected function generateLocalResponse(string $message, array $campaigns, array $resources, array $actions, bool $isBengali): string
    {
        $lower = mb_strtolower($message);

        if (preg_match('/(hi|hello|hey|হাই|হ্যালো|সালাম|আসসালামু|নমস্কার)/u', $lower)) {
            return $isBengali
                ? 'আসসালামু আলাইকুম! আমি এটিআর বিডি এআই সহকারী। আপনি ফ্রেম, নিউজ কার্ড, বাংলা ক্যাপশন বা ডিজাইন রিসোর্স—কী তৈরি করতে চান বলুন!'
                : 'Hello! I am ATRBD AI Assistant. Tell me what photo frame, news card, or design resource you need!';
        }

        if (preg_match('/(ধন্যবাদ|thanks|thank you|শুকরিয়া)/u', $lower)) {
            return $isBengali
                ? 'আপনাকেও আন্তরিক ধন্যবাদ! যেকোনো ফ্রেম, পোস্টার বা ক্যাপশন তৈরিতে আমি সর্বদা পাশে আছি।'
                : 'You are most welcome! Let me know anytime you need help with frames or captions.';
        }

        if (! empty($actions)) {
            return $isBengali
                ? 'আপনার প্রয়োজন অনুযায়ী সেরা টুল ও অপশনগুলো নিচে দিয়ে দিলাম—সরাসরি ক্লিক করে শুরু করুন:'
                : 'Here are the best tools and pages matching your request — click below to get started:';
        }

        if (preg_match('/(কীভাবে|help|সাহায্য|নিয়ম|how|পদ্ধতি)/u', $lower)) {
            return $isBengali
                ? 'খুব সহজ! নিচের যেকোনো ফ্রেমে ট্যাপ করুন, আপনার ছবি আপলোড করে জুম/পজিশন ঠিক করুন এবং ১ ক্লিকে HD ডাউনলোড করে নিন!'
                : 'Super easy! Tap any frame below, upload your photo to adjust position/zoom, and download in HD with 1 click.';
        }

        if (! empty($resources) || ! empty($campaigns)) {
            $count = count($campaigns);

            return $isBengali
                ? "আপনার অনুরোধের সাথে মিল রেখে {$count}টি ফ্রেম".(! empty($resources) ? ' ও '.count($resources).'টি ডিজাইন রিসোর্স' : '').' খুঁজে পেয়েছি! নিচ থেকে পছন্দেরটি বেছে নিন:'
                : "Found {$count} matching frames for you! Tap any card below to customize:";
        }

        return $isBengali
            ? 'আপনার জন্য জনপ্রিয় ফ্রেমগুলো নিচে সাজিয়ে দিলাম। যেকোনোটিতে ট্যাপ করে ছবি বসিয়ে ডাউনলোড করতে পারেন:'
            : 'Here are popular recommended frames for you. Tap any template below to add your photo:';
    }

    /**
     * Resolve daily AI quota for current user/IP
     *
     * @return array{limit: int, used: int, remaining: int}
     */
    protected function resolveDailyQuota(Request $request): array
    {
        $user = Auth::user();
        $isPro = false;

        if ($user) {
            if ($user->isAdmin()) {
                return ['limit' => 9999, 'used' => 0, 'remaining' => 9999];
            }
            try {
                if (Schema::hasTable('user_subscriptions')) {
                    $isPro = UserSubscription::where('user_id', $user->id)
                        ->where('status', 'active')
                        ->where(function ($q) {
                            $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
                        })
                        ->exists();
                }
            } catch (\Throwable) {
            }
        }

        $limit = $isPro
            ? max(10, (int) PlatformSetting::get('ai_daily_limit_pro', 200))
            : max(5, (int) PlatformSetting::get('ai_daily_limit_free', 30));

        $used = 0;
        try {
            if (Schema::hasTable('ai_chat_logs')) {
                $today = now('Asia/Dhaka')->startOfDay()->utc();
                $q = AiChatLog::where('created_at', '>=', $today);
                if ($user) {
                    $q->where('user_id', $user->id);
                } else {
                    $q->whereNull('user_id')->where('ip_address', $request->ip());
                }
                $used = (int) $q->count();
            }
        } catch (\Throwable) {
        }

        return [
            'limit' => $limit,
            'used' => $used,
            'remaining' => max(0, $limit - $used),
        ];
    }

    protected function logAiUsage(
        Request $request,
        string $mode,
        string $prompt,
        string $reply,
        string $engine,
        string $model,
        int $matchedCount,
    ): void {
        try {
            if (! Schema::hasTable('ai_chat_logs')) {
                return;
            }
            AiChatLog::create([
                'user_id' => Auth::id(),
                'ip_address' => $request->ip(),
                'mode' => $mode,
                'prompt' => mb_strimwidth($prompt, 0, 500, '...'),
                'reply_preview' => mb_strimwidth($reply, 0, 300, '...'),
                'engine' => $engine,
                'model' => $model,
                'matched_count' => $matchedCount,
            ]);
        } catch (\Throwable) {
        }
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function getFallbackCampaigns(): array
    {
        try {
            return Campaign::where('status', 'published')
                ->with(['category:id,name,name_bn,slug', 'frames'])
                ->orderByDesc('supporters_count')
                ->take(4)
                ->get()
                ->toArray();
        } catch (\Throwable) {
            return [];
        }
    }
}
