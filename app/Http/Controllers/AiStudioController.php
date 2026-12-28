<?php

namespace App\Http\Controllers;

use App\Models\AiChatLog;
use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\PlatformSetting;
use App\Services\AiProviderService;
use App\Services\AiUsageService;
use App\Services\SmartSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AiStudioController extends Controller
{
    private const MAX_CHAT_MESSAGE_LENGTH = 1000;

    public function __construct(
        private readonly AiUsageService $usageService,
    ) {}

    /**
     * Display the Dedicated AI Studio Page.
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
            ->where('visibility', 'public')
            ->where('is_featured', true)
            ->with(['category:id,name,name_bn,slug', 'frames'])
            ->latest()
            ->take(6)
            ->get();

        $limitInfo = $this->usageService->resolveQuota(request());
        $activeAi = app(AiProviderService::class)->activeConfig(null, 'chat');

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
                'image_gen_enabled' => (bool) PlatformSetting::get('ai_image_generation_enabled', false),
                'gemini_configured' => $activeAi['configured'],
                'provider_name' => $activeAi['configured'] ? $activeAi['name'] : 'স্মার্ট বাংলা AI',
                'daily_limit' => $limitInfo['limit'],
                'remaining_today' => $limitInfo['total_remaining'],
                'bonus_credits' => $limitInfo['bonus_credits'],
            ],
        ]);
    }

    /**
     * AI Search for campaigns based on query.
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
     * Safe matching campaigns helper using bilingual SmartSearchService.
     *
     * @return array<int, array<string, mixed>>
     */
    public function findMatchingCampaigns(string $query): array
    {
        try {
            return app(SmartSearchService::class)
                ->findMatchingCampaigns($query, 6)
                ->toArray();
        } catch (\Throwable $e) {
            Log::warning('AI campaign search query warning: '.$e->getMessage());

            return [];
        }
    }

    /**
     * Find matching published Design Resources (PSD/AI/PNG/ZIP).
     *
     * @return array<int, array<string, mixed>>
     */
    protected function findMatchingResources(string $query): array
    {
        try {
            if (! Schema::hasTable('design_resources') || trim($query) === '') {
                return [];
            }

            $terms = app(SmartSearchService::class)->expandQuery($query)['allTerms'];

            return DesignResource::where('status', 'published')
                ->where(function ($q) use ($terms): void {
                    foreach ($terms as $word) {
                        $q->orWhere('title', 'like', "%{$word}%")
                            ->orWhere('title_bn', 'like', "%{$word}%")
                            ->orWhere('slug', 'like', "%{$word}%")
                            ->orWhere('category', 'like', "%{$word}%")
                            ->orWhere('description', 'like', "%{$word}%")
                            ->orWhere('file_format', 'like', "%{$word}%");
                    }
                })
                ->orderByDesc('downloads_count')
                ->take(3)
                ->get(['id', 'title', 'title_bn', 'slug', 'category', 'preview_url', 'file_format', 'is_premium', 'price'])
                ->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Detect smart 1-click platform action cards based on user intent.
     *
     * @return list<array{label: string, desc: string, href: string}>
     */
    protected function detectSmartActions(string $message): array
    {
        $lower = mb_strtolower($message);
        $actions = [];

        if (preg_match('/(ভয়েস|ভয়েস|voice|অডিও|audio|tts|নারেশন|রেকর্ড|কণ্ঠ)/u', $lower)) {
            $actions[] = ['label' => 'বাংলা AI ভয়েস স্টুডিও', 'desc' => 'যেকোনো বাংলা লেখা থেকে MP3 ভয়েস বানান', 'href' => '/ai-voice'];
        }
        if (preg_match('/(ভিডিও|video|রিল|reel|shorts|শর্টস)/u', $lower)) {
            $actions[] = ['label' => 'নিউজ ভিডিও রিল মেকার', 'desc' => 'নিউজ ও পোস্ট থেকে ভিডিও রিল তৈরি করুন', 'href' => '/news-card/video'];
        }
        if (preg_match('/(নিউজ|কার্ড|news|card|হেডলাইন|headline|অটো পোস্ট|autopost)/u', $lower)) {
            $actions[] = ['label' => 'নিউজ কার্ড মেকার', 'desc' => '১ ক্লিকে প্রফেশনাল নিউজ ফটো কার্ড বানান', 'href' => '/news-card/maker'];
        }
        if (preg_match('/(ব্যাকগ্রাউন্ড|background|bg|রিমুভ|remove|কাট)/u', $lower)) {
            $actions[] = ['label' => 'AI ব্যাকগ্রাউন্ড রিমুভার', 'desc' => 'যেকোনো ছবির ব্যাকগ্রাউন্ড ১ ক্লিকে মুছুন', 'href' => '/remove-bg'];
        }
        if (preg_match('/(চেকার|checker|অডিট|audit|ওয়েবসাইট|ওয়েবসাইট|এসইও|seo|স্ক্যান|scan|স্পিড|speed)/u', $lower)) {
            $actions[] = ['label' => 'নিউজ সাইট চেকার', 'desc' => 'ফ্রি ওয়েবসাইট SEO ও স্পিড অডিট রিপোর্ট', 'href' => '/checker'];
        }
        if (preg_match('/(ডেইলি|daily|নামাজ|namaz|রামাদান|ramadan|রমজান|ক্যালেন্ডার|calendar|ছুটি|holiday|জেলা|district|আবহাওয়া|weather)/u', $lower)) {
            $actions[] = ['label' => '৬৪ জেলার ডেইলি কার্ড', 'desc' => 'প্রতিদিনের নামাজ, তারিখ ও আবহাওয়া কার্ড', 'href' => '/daily-card'];
            $actions[] = ['label' => '১৪+ ইউটিলিটি টুলস', 'desc' => 'নামাজ, ক্যালেন্ডার, ছুটির তালিকা ও আরও টুলস', 'href' => '/tools'];
        }
        if (preg_match('/(বট|bot|টেলিগ্রাম|telegram|হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|whatsapp)/u', $lower)) {
            $actions[] = ['label' => 'ফটোকার্ড বট স্টুডিও', 'desc' => 'টেলিগ্রাম ও হোয়াটসঅ্যাপ থেকে সরাসরি কার্ড বানান', 'href' => '/bots'];
        }
        if (preg_match('/(প্যাকেজ|দাম|প্রাইসিং|price|pricing|pro|প্রো|বিকাশ|bkash|সাবস্ক্রিপশন|পেমেন্ট|payment|ক্রেডিট|credit)/u', $lower)) {
            $actions[] = ['label' => 'প্রাইসিং ও বিকাশ পেমেন্ট', 'desc' => 'সাশ্রয়ী প্রো প্ল্যান ও বিকাশ পেমেন্ট দেখুন', 'href' => '/pricing'];
        }
        if (preg_match('/(রিসোর্স|psd|vector|ai|svg|ফাইল|ডিজাইন ফাইল|resource)/u', $lower)) {
            $actions[] = ['label' => 'ডিজাইন রিসোর্স স্টোর', 'desc' => 'PSD, AI, PNG ও রেডি ডিজাইন ফাইল ডাউনলোড', 'href' => '/design-resources'];
        }
        if (preg_match('/(ইনকাম|বিক্রি|ক্রিয়েটর|ক্রিয়েটর|creator|টাকা|উইথড্র|kyc|আপলোড)/u', $lower)) {
            $actions[] = ['label' => 'ক্রিয়েটর স্টুডিও', 'desc' => 'ডিজাইন আপলোড করে আয় ও উত্তোলন করুন', 'href' => '/creator/studio'];
        }

        return array_slice($actions, 0, 4);
    }

    /**
     * Suggest contextual next-step chips for the chat UI.
     *
     * @param  array<int, array<string, mixed>>  $campaigns
     * @param  list<array{label: string, desc: string, href: string}>  $actions
     * @return list<string>
     */
    protected function buildFollowUps(string $message, array $campaigns, array $actions, bool $isBengali): array
    {
        $lower = mb_strtolower($message);
        $chips = [];

        if (! empty($campaigns)) {
            $chips[] = $isBengali ? 'এই ফ্রেমের ক্যাপশন লেখো' : 'Write a caption for this frame';
            $chips[] = $isBengali ? 'পোস্টার ডিজাইন আইডিয়া দাও' : 'Suggest a poster idea';
        } elseif (! empty($actions)) {
            if (preg_match('/(নিউজ|news|হেডলাইন|headline)/u', $lower)) {
                $chips[] = $isBengali ? 'ব্রেকিং নিউজ হেডলাইন' : 'Breaking news headline';
            } elseif (preg_match('/(পেমেন্ট|বিকাশ|bkash|pricing|pro)/u', $lower)) {
                $chips[] = $isBengali ? 'প্রো প্ল্যানে কী কী সুবিধা?' : 'What is included in PRO?';
            }
            $chips[] = $isBengali ? 'জনপ্রিয় ফ্রেম দেখাও' : 'Show popular frames';
        } else {
            $chips[] = $isBengali ? 'ঈদ মোবারক ফ্রেম' : 'Eid Mubarak frame';
            $chips[] = $isBengali ? 'বাংলা AI ভয়েস' : 'Bangla AI Voice';
        }

        return array_values(array_unique(array_slice($chips, 0, 3)));
    }

    /**
     * Validate chat message length to guard against token-burn abuse.
     */
    protected function validateChatMessage(string $message, bool $isBengali): ?JsonResponse
    {
        if ($message === '') {
            return response()->json([
                'success' => false,
                'reply' => $isBengali ? 'অনুগ্রহ করে কিছু লিখুন।' : 'Please type the kind of frame you need.',
            ], 422);
        }

        if (mb_strlen($message) > self::MAX_CHAT_MESSAGE_LENGTH) {
            return response()->json([
                'success' => false,
                'reply' => $isBengali
                    ? 'বার্তাটি অনেক বড়! অনুগ্রহ করে সর্বোচ্চ ১০০০ অক্ষরের মধ্যে লিখুন।'
                    : 'Your message is too long. Please keep it within 1,000 characters.',
            ], 422);
        }

        return null;
    }

    /**
     * Process conversational chat with multi-turn AI, response caching, dynamic RAG, & local fallback.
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
            $isBengali = $this->detectBengali($message);

            if ($invalid = $this->validateChatMessage($message, $isBengali)) {
                return $invalid;
            }

            $quota = $this->usageService->resolveQuota($request);
            if ($quota['total_remaining'] <= 0) {
                return response()->json([
                    'success' => false,
                    'limit_reached' => true,
                    'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                    'reply' => "আজকের AI ব্যবহার লিমিট ({$quota['limit']}টি) শেষ হয়েছে। অতিরিক্ত ক্রেডিট কিনুন অথবা প্রো প্যাকেজ নিন।",
                ], 429);
            }

            $campaigns = $this->findMatchingCampaigns($message);
            $resources = $this->findMatchingResources($message);
            $actions = $this->detectSmartActions($message);
            $followUps = $this->buildFollowUps($message, $campaigns, $actions, $isBengali);

            $aiService = app(AiProviderService::class);
            $activeCfg = $aiService->activeConfig(null, 'chat');

            if ($activeCfg['configured']) {
                $exec = fn (): array => $this->callActiveAiChat($aiService, $message, $history, $campaigns, $resources, $isBengali);
                $aiResult = empty($history)
                    ? $this->usageService->rememberResponse('chat', $activeCfg['provider'].'|'.$activeCfg['model'].'|'.mb_strtolower($message), $exec, 10)
                    : $exec();

                if (! empty($aiResult['ok']) && ! empty($aiResult['text'])) {
                    $updatedQuota = $this->usageService->consumeQuota($request);
                    $logId = $this->usageService->logUsage('chat', $message, (string) $aiResult['text'], $aiResult, $request, 'chat', count($campaigns));

                    return response()->json([
                        'success' => true,
                        'reply' => $aiResult['text'],
                        'engine' => $aiResult['provider'],
                        'cached' => (bool) ($aiResult['cached'] ?? false),
                        'log_id' => $logId,
                        'campaigns' => $campaigns,
                        'resources' => $resources,
                        'actions' => $actions,
                        'follow_ups' => $followUps,
                        'remaining_today' => $updatedQuota['total_remaining'],
                    ]);
                }

                if (! empty($aiResult['error'])) {
                    $this->usageService->logUsage('chat', $message, '', $aiResult, $request, 'chat', count($campaigns));
                }
            }

            $localReply = $this->generateLocalResponse($message, $campaigns, $resources, $actions, $isBengali);
            $updatedQuota = $this->usageService->consumeQuota($request);
            $logId = $this->usageService->logUsage(
                mode: 'chat',
                prompt: $message,
                reply: $localReply,
                result: ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'],
                request: $request,
                task: 'chat',
                matchedCount: count($campaigns),
            );

            return response()->json([
                'success' => true,
                'reply' => $localReply,
                'engine' => 'local',
                'log_id' => $logId,
                'campaigns' => $campaigns,
                'resources' => $resources,
                'actions' => $actions,
                'follow_ups' => $followUps,
                'remaining_today' => $updatedQuota['total_remaining'],
            ]);
        } catch (\Throwable $e) {
            Log::error('AI chat endpoint safe catch: '.$e->getMessage());

            $isBengali = $this->detectBengali((string) $request->input('message', ''));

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
     * Real-time SSE Streaming AI Chat endpoint (/api/ai/chat/stream).
     */
    public function chatStream(Request $request): StreamedResponse|JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true)) {
            return response()->json([
                'success' => false,
                'reply' => 'এটিআর বিডি এআই বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।',
            ], 403);
        }

        $message = trim((string) $request->input('message', ''));
        $history = is_array($request->input('history')) ? $request->input('history') : [];
        $isBengali = $this->detectBengali($message);

        if ($invalid = $this->validateChatMessage($message, $isBengali)) {
            return $invalid;
        }

        $quota = $this->usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'reply' => "আজকের AI ব্যবহার লিমিট ({$quota['limit']}টি) শেষ হয়েছে। অতিরিক্ত ক্রেডিট কিনুন অথবা প্রো প্যাকেজ নিন।",
            ], 429);
        }

        $campaigns = $this->findMatchingCampaigns($message);
        $resources = $this->findMatchingResources($message);
        $actions = $this->detectSmartActions($message);
        $followUps = $this->buildFollowUps($message, $campaigns, $actions, $isBengali);

        return response()->stream(function () use ($request, $message, $history, $campaigns, $resources, $actions, $followUps, $isBengali): void {
            $emit = static function (string $event, array $payload): void {
                echo "event: {$event}\n";
                echo 'data: '.json_encode($payload, JSON_UNESCAPED_UNICODE)."\n\n";
                if (ob_get_level() > 0) {
                    @ob_flush();
                }
                @flush();
            };

            $emit('meta', [
                'campaigns' => $campaigns,
                'resources' => $resources,
                'actions' => $actions,
                'follow_ups' => $followUps,
            ]);

            $aiService = app(AiProviderService::class);
            $activeCfg = $aiService->activeConfig(null, 'chat');
            $finalResult = ['ok' => true, 'provider' => 'local', 'model' => 'smart-local', 'text' => ''];

            if ($activeCfg['configured']) {
                [$systemText, $turns] = $this->prepareChatPrompt($message, $history, $campaigns, $resources, $isBengali);
                $streamRes = $aiService->streamChat(
                    systemPrompt: $systemText,
                    messages: $turns,
                    onDelta: static function (string $delta) use ($emit): void {
                        $emit('delta', ['text' => $delta]);
                    },
                    task: 'chat',
                );

                if (! empty($streamRes['ok']) && ! empty($streamRes['text'])) {
                    $finalResult = $streamRes;
                } else {
                    if (! empty($streamRes['error'])) {
                        $this->usageService->logUsage('chat', $message, '', $streamRes, $request, 'chat', count($campaigns));
                    }
                    $localReply = $this->generateLocalResponse($message, $campaigns, $resources, $actions, $isBengali);
                    $finalResult['text'] = $localReply;
                    $emit('delta', ['text' => $localReply]);
                }
            } else {
                $localReply = $this->generateLocalResponse($message, $campaigns, $resources, $actions, $isBengali);
                $finalResult['text'] = $localReply;
                $emit('delta', ['text' => $localReply]);
            }

            $updatedQuota = $this->usageService->consumeQuota($request);
            $logId = $this->usageService->logUsage('chat', $message, (string) ($finalResult['text'] ?? ''), $finalResult, $request, 'chat', count($campaigns));

            $emit('done', [
                'engine' => $finalResult['provider'],
                'model' => $finalResult['model'],
                'log_id' => $logId,
                'remaining_today' => $updatedQuota['total_remaining'],
            ]);
        }, 200, [
            'Content-Type' => 'text/event-stream; charset=UTF-8',
            'Cache-Control' => 'no-cache, no-store',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * AI Bengali/English Caption & Poster Copy Generator (/api/ai/caption).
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

        $quota = $this->usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
        }

        $occasion = trim($validated['occasion']);
        $topic = trim((string) ($validated['topic'] ?? ''));
        $tone = (string) ($validated['tone'] ?? 'warm');
        $lang = (string) ($validated['language'] ?? 'bn');

        $aiService = app(AiProviderService::class);
        $promptSummary = "{$occasion}".($topic !== '' ? " — {$topic}" : '');
        $cfg = $aiService->activeConfig(null, 'copy');

        if ($cfg['configured']) {
            $aiPrompt = $lang === 'bn'
                ? "তুমি একজন প্রফেশনাল বাংলা সোশ্যাল মিডিয়া কপিরাইটার। নিচের বিষয়ের জন্য ৩টি আলাদা, হৃদয়গ্রাহী ও আকর্ষণীয় বাংলা ক্যাপশন (প্রতিটির শেষে ৩-৪টি হ্যাশট্যাগসহ) লিখে দাও। শুধু JSON অ্যারে রিটার্ন করো: [\"ক্যাপশন ১\", \"ক্যাপশন ২\", \"ক্যাপশন ৩\"]।\nউপলক্ষ: {$occasion}\nটোন: {$tone}\nবিস্তারিত: ".($topic !== '' ? $topic : 'সাধারণ শুভেচ্ছা ও পোস্টার')
                : "You are a social media copywriter. Write 3 distinct, engaging English captions with 3-4 hashtags each. Return ONLY a valid JSON array of 3 strings.\nOccasion: {$occasion}\nTone: {$tone}\nDetails: ".($topic !== '' ? $topic : 'General greeting');

            $gen = $this->usageService->rememberResponse(
                'caption',
                $cfg['provider'].'|'.$cfg['model']."|{$occasion}|{$topic}|{$tone}|{$lang}",
                fn (): array => $aiService->generateText($aiPrompt, 600, '', 'copy'),
                15
            );
            $parsed = $this->extractJsonStringList($gen['text'] ?? null);
            if (! empty($gen['ok']) && ! empty($parsed)) {
                $updatedQuota = $this->usageService->consumeQuota($request);
                $this->usageService->logUsage('caption', $promptSummary, $parsed[0], $gen, $request, 'copy', count($parsed));

                return response()->json([
                    'success' => true,
                    'engine' => $gen['provider'],
                    'cached' => (bool) ($gen['cached'] ?? false),
                    'captions' => array_slice($parsed, 0, 3),
                    'remaining_today' => $updatedQuota['total_remaining'],
                ]);
            }
        }

        $captions = $this->localCaptions($occasion, $topic, $lang);
        $updatedQuota = $this->usageService->consumeQuota($request);
        $this->usageService->logUsage('caption', $promptSummary, $captions[0] ?? '', ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'], $request, 'copy', count($captions));

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'captions' => $captions,
            'remaining_today' => $updatedQuota['total_remaining'],
        ]);
    }

    /**
     * AI News Card Headline & Subtitle Generator (/api/ai/headline).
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

        $quota = $this->usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
        }

        $newsText = trim($validated['news_text']);
        $style = (string) ($validated['style'] ?? 'breaking');

        $aiService = app(AiProviderService::class);
        $cfg = $aiService->activeConfig(null, 'news');

        if ($cfg['configured']) {
            $aiPrompt = "তুমি একজন অভিজ্ঞ বাংলাদেশি নিউজ এডিটর। নিচের খবরের জন্য সোশ্যাল মিডিয়া ফটো কার্ডের উপযোগী ৩টি সংক্ষিপ্ত ও আকর্ষণীয় বাংলা শিরোনাম (প্রতিটি সর্বোচ্চ ১২ শব্দের), এবং প্রতিটি শিরোনামের জন্য ১টি সংক্ষিপ্ত সাবটাইটেল (সর্বোচ্চ ১৫ শব্দের) তৈরি করো। স্টাইল: {$style}। শুধু JSON অ্যারে রিটার্ন করো: [{\"headline\":\"...\",\"subtitle\":\"...\"}]।\n\nখবর:\n{$newsText}";
            $gen = $this->usageService->rememberResponse(
                'headline',
                $cfg['provider'].'|'.$cfg['model']."|{$style}|{$newsText}",
                fn (): array => $aiService->generateText($aiPrompt, 600, '', 'news'),
                15
            );
            $items = $this->extractJsonHeadlineList($gen['text'] ?? null);
            if (! empty($gen['ok']) && ! empty($items)) {
                $updatedQuota = $this->usageService->consumeQuota($request);
                $this->usageService->logUsage('headline', mb_strimwidth($newsText, 0, 180, '...'), $items[0]['headline'], $gen, $request, 'news', count($items));

                return response()->json([
                    'success' => true,
                    'engine' => $gen['provider'],
                    'cached' => (bool) ($gen['cached'] ?? false),
                    'items' => array_slice($items, 0, 3),
                    'remaining_today' => $updatedQuota['total_remaining'],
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

        $updatedQuota = $this->usageService->consumeQuota($request);
        $this->usageService->logUsage('headline', mb_strimwidth($newsText, 0, 180, '...'), $items[0]['headline'], ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'], $request, 'news', count($items));

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'items' => $items,
            'remaining_today' => $updatedQuota['total_remaining'],
        ]);
    }

    /**
     * AI Bangla Quote / Poster Card Copy & Theme Generator (/api/ai/poster).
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

        $quota = $this->usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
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
        $cfg = $aiService->activeConfig(null, 'copy');

        if ($cfg['configured']) {
            $prompt = "তুমি একজন প্রফেশনাল বাংলা গ্রাফিক ও পোস্টার কপিরাইটার। নিচের বিষয়ের জন্য একটি সোশ্যাল মিডিয়া পোস্টার/কোট কার্ডের কনটেন্ট তৈরি করো।\n"
                ."বিষয়: {$topic}\n"
                ."ক্যাটাগরি: {$styleLabel}\n"
                ."শুধু একটি বৈধ JSON অবজেক্ট রিটার্ন করো এই ফরম্যাটে:\n"
                .'{"badge":"২-৩ শব্দের ব্যাজ","headline":"সর্বোচ্চ ৬ শব্দের আকর্ষণীয় শিরোনাম","body":"২-৩ বাক্যের হৃদয়গ্রাহী ও সুন্দর বাংলা বার্তা (সর্বোচ্চ ১৮০ অক্ষর)","footer":"সংক্ষিপ্ত শুভেচ্ছা বা কল-টু-অ্যাকশন (সর্বোচ্চ ৬ শব্দ)"}';

            $gen = $this->usageService->rememberResponse(
                'poster',
                $cfg['provider'].'|'.$cfg['model']."|{$style}|{$topic}",
                fn (): array => $aiService->generateText($prompt, 450, '', 'copy'),
                15
            );
            $decoded = $this->extractJsonObject($gen['text'] ?? null);
            if (! empty($gen['ok']) && is_array($decoded) && ! empty($decoded['headline']) && ! empty($decoded['body'])) {
                $card = [
                    'badge' => trim((string) ($decoded['badge'] ?? $styleLabel)),
                    'headline' => trim((string) $decoded['headline']),
                    'body' => trim((string) $decoded['body']),
                    'footer' => $brandName !== '' ? $brandName : trim((string) ($decoded['footer'] ?? 'ATRBD ডিজাইন স্টুডিও')),
                ];
                $updatedQuota = $this->usageService->consumeQuota($request);
                $this->usageService->logUsage('poster', $topic, $card['headline'], $gen, $request, 'copy', 1);

                return response()->json([
                    'success' => true,
                    'engine' => $gen['provider'],
                    'cached' => (bool) ($gen['cached'] ?? false),
                    'card' => $card,
                    'remaining_today' => $updatedQuota['total_remaining'],
                ]);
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

        $updatedQuota = $this->usageService->consumeQuota($request);
        $this->usageService->logUsage('poster', $topic, $fallbackCard['headline'], ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'], $request, 'copy', 1);

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'card' => $fallbackCard,
            'remaining_today' => $updatedQuota['total_remaining'],
        ]);
    }

    /**
     * AI Campaign Co-Pilot for CampaignWizard: generates bilingual title, slug, descriptions, tags & share caption.
     */
    public function campaignCopilot(Request $request): JsonResponse
    {
        if (! Auth::check()) {
            return response()->json(['success' => false, 'message' => 'লগইন প্রয়োজন।'], 401);
        }

        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true)) {
            return response()->json(['success' => false, 'message' => 'AI অ্যাসিস্ট্যান্ট বর্তমানে বন্ধ রয়েছে।'], 403);
        }

        $validated = $request->validate([
            'topic' => ['required', 'string', 'min:2', 'max:250'],
            'category_name' => ['nullable', 'string', 'max:100'],
        ]);

        $quota = $this->usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
        }

        $topic = trim($validated['topic']);
        $categoryName = trim((string) ($validated['category_name'] ?? 'Campaign'));

        $aiService = app(AiProviderService::class);
        $cfg = $aiService->activeConfig(null, 'copy');

        if ($cfg['configured']) {
            $prompt = "You are a bilingual Bangladeshi Photo Frame / Twibbon campaign SEO copywriter.\n"
                ."Topic: {$topic}\nCategory: {$categoryName}\n"
                ."Return ONLY a single valid JSON object with exact keys:\n"
                .'{"title":"Catchy English title (max 7 words)","title_bn":"আকর্ষণীয় বাংলা শিরোনাম (সর্বোচ্চ ৭ শব্দ)","slug":"clean-english-url-slug","description":"2 engaging English sentences","description_bn":"২টি সুন্দর বাংলা বাক্য","tags":"comma,separated,5,bilingual,or,english,keywords","caption_template":"Bangla social share caption with 3 hashtags"}';

            $gen = $this->usageService->rememberResponse(
                'copilot',
                $cfg['provider'].'|'.$cfg['model']."|{$categoryName}|{$topic}",
                fn (): array => $aiService->generateText($prompt, 550, '', 'copy'),
                15
            );
            $decoded = $this->extractJsonObject($gen['text'] ?? null);
            if (! empty($gen['ok']) && is_array($decoded) && ! empty($decoded['title'])) {
                $suggestion = [
                    'title' => trim((string) $decoded['title']),
                    'title_bn' => trim((string) ($decoded['title_bn'] ?? $topic)),
                    'slug' => Str::slug((string) ($decoded['slug'] ?? $decoded['title'])) ?: 'campaign-'.time(),
                    'description' => trim((string) ($decoded['description'] ?? '')),
                    'description_bn' => trim((string) ($decoded['description_bn'] ?? '')),
                    'tags' => trim((string) ($decoded['tags'] ?? '')),
                    'caption_template' => trim((string) ($decoded['caption_template'] ?? '')),
                ];

                $updatedQuota = $this->usageService->consumeQuota($request);
                $this->usageService->logUsage('copilot', $topic, $suggestion['title'], $gen, $request, 'copy', 1);

                return response()->json([
                    'success' => true,
                    'engine' => $gen['provider'],
                    'suggestion' => $suggestion,
                    'remaining_today' => $updatedQuota['total_remaining'],
                ]);
            }
        }

        $isBn = $this->detectBengali($topic);
        $cleanSlug = Str::slug($isBn ? $categoryName.'-'.$topic : $topic);
        if ($cleanSlug === '') {
            $cleanSlug = 'atrbd-frame-'.now()->format('Ymd');
        }

        $suggestion = [
            'title' => $isBn ? "{$categoryName}: {$topic} Special Frame" : Str::title($topic),
            'title_bn' => $isBn ? "{$topic} — বিশেষ ফটো ফ্রেম" : "{$topic} ক্যাম্পেইন ফ্রেম",
            'slug' => $cleanSlug,
            'description' => "Create and personalize your custom photo frame for {$topic}. Upload your photo, adjust placement in seconds, and download in crisp HD.",
            'description_bn' => "{$topic} উপলক্ষে আপনার ছবি দিয়ে সুন্দর ফটো ফ্রেম তৈরি করুন। মাত্র ১ ক্লিকে ছবি বসিয়ে HD কোয়ালিটিতে ডাউনলোড ও শেয়ার করুন।",
            'tags' => strtolower(str_replace(' ', ', ', $isBn ? "{$categoryName},bangladesh,frame,poster,atrbd" : "{$topic},frame,poster,atrbd")),
            'caption_template' => "আমি \"{$topic}\" ফ্রেম দিয়ে নিজের ছবি সাজিয়েছি! আপনিও ১ ক্লিকে তৈরি করুন: #ATRBD #PhotoFrame #Bangladesh",
        ];

        $updatedQuota = $this->usageService->consumeQuota($request);
        $this->usageService->logUsage('copilot', $topic, $suggestion['title'], ['ok' => true, 'provider' => 'local', 'model' => 'smart-local'], $request, 'copy', 1);

        return response()->json([
            'success' => true,
            'engine' => 'local',
            'suggestion' => $suggestion,
            'remaining_today' => $updatedQuota['total_remaining'],
        ]);
    }

    /**
     * Generate a Cloud AI studio backdrop image from prompt (gated by ai_image_generation_enabled).
     */
    public function generateBackdrop(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('ai_assistant_enabled', true) || ! (bool) PlatformSetting::get('enable_ai_bg_removal', true)) {
            return response()->json(['success' => false, 'message' => 'AI ব্যাকগ্রাউন্ড স্টুডিও বর্তমানে বন্ধ রয়েছে।'], 403);
        }

        $validated = $request->validate([
            'prompt' => ['required', 'string', 'min:3', 'max:350'],
            'style' => ['nullable', 'string', 'max:60'],
        ]);

        $quota = $this->usageService->resolveQuota($request);
        if ($quota['total_remaining'] <= 0) {
            return response()->json([
                'success' => false,
                'limit_reached' => true,
                'buy_pack_url' => '/news-card/buy-pack?kind=ai',
                'message' => "আজকের AI লিমিট ({$quota['limit']}টি) শেষ হয়েছে।",
            ], 429);
        }

        $res = app(AiProviderService::class)->generateBackdropImage(
            trim($validated['prompt']),
            isset($validated['style']) ? trim((string) $validated['style']) : null
        );

        $this->usageService->logUsage(
            mode: 'bg_backdrop',
            prompt: trim($validated['prompt']),
            reply: (string) ($res['url'] ?? $res['message']),
            result: $res,
            request: $request,
            task: 'copy',
            matchedCount: $res['ok'] ? 1 : 0,
        );

        if (! $res['ok']) {
            return response()->json([
                'success' => false,
                'message' => $res['message'],
            ], 422);
        }

        $updatedQuota = $this->usageService->consumeQuota($request);

        return response()->json([
            'success' => true,
            'url' => $res['url'],
            'engine' => $res['provider'],
            'message' => $res['message'],
            'remaining_today' => $updatedQuota['total_remaining'],
        ]);
    }

    /**
     * Save user thumbs up/down feedback on an AI chat response (/api/ai/feedback).
     */
    public function submitFeedback(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'log_id' => ['required', 'integer', 'min:1'],
            'feedback' => ['required', 'in:up,down'],
        ]);

        if (! Schema::hasTable('ai_chat_logs') || ! Schema::hasColumn('ai_chat_logs', 'feedback')) {
            return response()->json(['success' => true, 'saved' => false]);
        }

        $query = AiChatLog::whereKey((int) $validated['log_id']);
        if (Auth::check()) {
            $query->where(function ($q): void {
                $q->where('user_id', Auth::id())->orWhereNull('user_id');
            });
        } else {
            $query->whereNull('user_id')->where('ip_address', $request->ip());
        }

        $updated = $query->update(['feedback' => $validated['feedback']]);

        return response()->json([
            'success' => $updated > 0,
            'saved' => $updated > 0,
            'feedback' => $validated['feedback'],
        ]);
    }

    /**
     * Prepare system prompt (with dynamic DB RAG context) & conversation turns.
     *
     * @param  array<int, array<string, mixed>>  $history
     * @param  array<int, array<string, mixed>>  $campaigns
     * @param  array<int, array<string, mixed>>  $resources
     * @return array{0: string, 1: array<int, array{role: string, text: string}>}
     */
    protected function prepareChatPrompt(
        string $message,
        array $history,
        array $campaigns,
        array $resources,
        bool $isBengali,
    ): array {
        $campaignTitles = array_map(
            fn ($c): string => ($c['title_bn'] ?? '') !== '' ? "{$c['title_bn']} ({$c['title']})" : ($c['title'] ?? ''),
            array_slice($campaigns, 0, 4)
        );
        $resourceTitles = array_map(
            fn ($r): string => ($r['title_bn'] ?? '') !== '' ? $r['title_bn'] : ($r['title'] ?? ''),
            array_slice($resources, 0, 3)
        );

        $customPrompt = trim((string) PlatformSetting::get('ai_system_prompt', ''));
        $knowledgeBase = trim((string) PlatformSetting::get('ai_knowledge_base', ''));
        $dynamicContext = $this->usageService->buildDynamicKnowledgeContext();

        $langInstruction = $isBengali
            ? 'সর্বদা ভদ্র, স্বাভাবিক ও সংক্ষিপ্ত বাংলায় উত্তর দাও (সর্বোচ্চ ৩টি সংক্ষিপ্ত বাক্য)।'
            : 'Always reply in friendly, concise English (max 3 short sentences).';

        $systemText = ($customPrompt !== '' ? $customPrompt : 'You are ATRBD AI Assistant for atrbd.com.')
            ."\n{$langInstruction}"
            .($knowledgeBase !== '' ? "\n\nPlatform Knowledge Base:\n{$knowledgeBase}" : '')
            .($dynamicContext !== '' ? "\n\nLive Platform Data:\n{$dynamicContext}" : '')
            .(! empty($campaignTitles) ? "\n\nMatched Frames: ".implode(', ', $campaignTitles) : '')
            .(! empty($resourceTitles) ? "\nMatched Design Resources: ".implode(', ', $resourceTitles) : '');

        $turns = [];
        foreach (array_slice($history, -6) as $turn) {
            if (! is_array($turn)) {
                continue;
            }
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

        return [$systemText, $turns];
    }

    /**
     * Call active AI provider with multi-turn history, custom system prompt & dynamic knowledge base.
     *
     * @param  array<int, array<string, mixed>>  $history
     * @param  array<int, array<string, mixed>>  $campaigns
     * @param  array<int, array<string, mixed>>  $resources
     * @return array<string, mixed>
     */
    protected function callActiveAiChat(
        AiProviderService $aiService,
        string $message,
        array $history,
        array $campaigns,
        array $resources,
        bool $isBengali,
    ): array {
        [$systemText, $turns] = $this->prepareChatPrompt($message, $history, $campaigns, $resources, $isBengali);

        return $aiService->chat($systemText, $turns, null, null, null, 'chat');
    }

    /**
     * @return list<string>
     */
    protected function extractJsonStringList(?string $raw): array
    {
        if (! $raw) {
            return [];
        }
        $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($raw)) ?? trim($raw);
        if (preg_match('/\[[\s\S]*\]/', $cleaned, $m)) {
            $decoded = json_decode($m[0], true);
            if (is_array($decoded)) {
                return array_values(array_filter(array_map(fn ($x): string => is_string($x) ? trim($x) : '', $decoded)));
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
        $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($raw)) ?? trim($raw);
        if (preg_match('/\[[\s\S]*\]/', $cleaned, $m)) {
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
     * @return array<string, mixed>|null
     */
    protected function extractJsonObject(?string $raw): ?array
    {
        if (! $raw) {
            return null;
        }
        $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($raw)) ?? trim($raw);
        $decoded = json_decode($cleaned, true);
        if (! is_array($decoded) && preg_match('/\{[\s\S]*\}/', $cleaned, $m)) {
            $decoded = json_decode($m[0], true);
        }

        return is_array($decoded) ? $decoded : null;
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
     * Generate responsive Bengali & English smart replies locally.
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
            if (preg_match('/(পেমেন্ট|বিকাশ|bkash|payment|প্রাইসিং|দাম|pro|প্রো)/u', $lower)) {
                return $isBengali
                    ? 'আপনি বিকাশ (bKash) দিয়ে সহজেই প্রো প্যাকেজ বা AI ক্রেডিট প্যাক কিনতে পারবেন! নিচের লিংকে ক্লিক করে প্ল্যানগুলো দেখুন:'
                    : 'You can easily subscribe to a PRO plan or buy AI credits using bKash! Check out the plans below:';
            }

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
            ? 'দুঃখিত, এই বিষয়টির সাথে সরাসরি মিল রেখে কোনো ফ্রেম বা রিসোর্স পাওয়া যায়নি। অন্য কীওয়ার্ড লিখে দেখুন অথবা /explore পেজ থেকে সব ফ্রেম ব্রাউজ করুন।'
            : 'Sorry, no frames or resources directly matched that query. Try different keywords or browse /explore.';
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function getFallbackCampaigns(): array
    {
        try {
            return Campaign::where('status', 'published')
                ->where('visibility', 'public')
                ->with(['category:id,name,name_bn,slug', 'frames'])
                ->orderByDesc('supporters_count')
                ->take(4)
                ->get()
                ->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    private function detectBengali(string $text): bool
    {
        return (bool) preg_match('/[\x{0980}-\x{09FF}]/u', $text)
            || (bool) preg_match('/(ক্যাম্পেইন|ফ্রেম|পোস্টার|ছবি|ডাউনলোড|ঈদ|বিজয়|মাহফিল|জন্মদিন)/u', $text);
    }
}
