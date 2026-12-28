<?php

namespace App\Http\Controllers;

use App\Models\AiChatLog;
use App\Models\PlatformSetting;
use App\Services\AiProviderService;
use App\Services\NewsArticleExtractorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminAiController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }
                if (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_settings')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে AI কন্ট্রোল সেন্টারের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    private function maskKey(string $key): string
    {
        $clean = trim($key);
        if ($clean === '') {
            return '';
        }
        if (strlen($clean) <= 10) {
            return str_repeat('•', strlen($clean));
        }

        return substr($clean, 0, 6).'••••••••'.substr($clean, -4);
    }

    /**
     * Unified Super Admin AI Control Center (/admin/ai).
     */
    public function index(Request $request, AiProviderService $aiService): Response
    {
        $activeCfg = $aiService->activeConfig();

        $keyMap = [
            'gemini' => trim((string) (PlatformSetting::get('gemini_api_key') ?: config('services.gemini.key', ''))),
            'openai' => trim((string) PlatformSetting::get('openai_api_key', '')),
            'groq' => trim((string) PlatformSetting::get('groq_api_key', '')),
            'openrouter' => trim((string) PlatformSetting::get('openrouter_api_key', '')),
            'deepseek' => trim((string) PlatformSetting::get('deepseek_api_key', '')),
            'claude' => trim((string) PlatformSetting::get('claude_api_key', '')),
            'custom' => trim((string) PlatformSetting::get('ai_custom_api_key', '')),
            'tts' => trim((string) PlatformSetting::get('ai_tts_api_key', '')),
            'removebg' => trim((string) PlatformSetting::get('removebg_api_key', '')),
        ];

        $providerStatus = [];
        foreach ($keyMap as $prov => $k) {
            $providerStatus[$prov] = [
                'has_key' => $k !== '',
                'masked_key' => $this->maskKey($k),
            ];
        }

        $hasLogs = Schema::hasTable('ai_chat_logs');
        $hasMetrics = $hasLogs && Schema::hasColumn('ai_chat_logs', 'latency_ms');
        $hasFeedback = $hasLogs && Schema::hasColumn('ai_chat_logs', 'feedback');
        $today = now('Asia/Dhaka')->startOfDay()->utc();

        $stats = [
            'totalRequests' => $hasLogs ? AiChatLog::count() : 0,
            'todayRequests' => $hasLogs ? AiChatLog::where('created_at', '>=', $today)->count() : 0,
            'apiRequests' => $hasLogs ? AiChatLog::where('engine', '!=', 'local')->count() : 0,
            'localRequests' => $hasLogs ? AiChatLog::where('engine', 'local')->count() : 0,
            'captionRequests' => $hasLogs ? AiChatLog::whereIn('mode', ['caption', 'social_caption'])->count() : 0,
            'headlineRequests' => $hasLogs ? AiChatLog::whereIn('mode', ['headline', 'script', 'news_rewrite'])->count() : 0,
            'totalTokens' => $hasMetrics ? (int) AiChatLog::sum('total_tokens') : 0,
            'todayTokens' => $hasMetrics ? (int) AiChatLog::where('created_at', '>=', $today)->sum('total_tokens') : 0,
            'totalCostUsd' => $hasMetrics ? round((float) AiChatLog::sum('estimated_cost_usd'), 4) : 0.0,
            'avgLatencyMs' => $hasMetrics ? (int) round((float) AiChatLog::where('latency_ms', '>', 0)->avg('latency_ms')) : 0,
            'fallbackCount' => $hasMetrics ? AiChatLog::where('fallback_used', true)->count() : 0,
            'failedCount' => $hasMetrics ? AiChatLog::where('status', 'failed')->count() : 0,
            'positiveFeedback' => $hasFeedback ? AiChatLog::where('feedback', 'up')->count() : 0,
            'negativeFeedback' => $hasFeedback ? AiChatLog::where('feedback', 'down')->count() : 0,
        ];

        $missingDemand = [];
        if ($hasLogs) {
            $noisePattern = '/^(hi|hello|hey|ok|thanks|thank you|help|হাই|হ্যালো|সালাম|আসসালামু.*|নমস্কার|ধন্যবাদ|শুকরিয়া|শুকরিয়া)$/iu';
            $toolOnlyPattern = '/(ভয়েস|ভয়েস|voice|অডিও|tts|বট|bot|টেলিগ্রাম|telegram|হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|whatsapp|পেমেন্ট|বিকাশ|bkash|payment|প্রাইসিং|pricing|চেকার|checker|অডিট|audit|কীভাবে|help|সাহায্য|নিয়ম|পদ্ধতি)/iu';

            $missingDemand = AiChatLog::query()
                ->where('mode', 'chat')
                ->where('matched_count', 0)
                ->where('prompt', '!=', '')
                ->selectRaw('prompt, COUNT(*) as hits, MAX(created_at) as last_seen')
                ->groupBy('prompt')
                ->orderByDesc('hits')
                ->orderByDesc('last_seen')
                ->limit(40)
                ->get()
                ->reject(function ($row) use ($noisePattern, $toolOnlyPattern): bool {
                    $p = trim((string) $row->prompt);

                    return mb_strlen($p) < 3
                        || (bool) preg_match($noisePattern, $p)
                        || (bool) preg_match($toolOnlyPattern, $p);
                })
                ->take(15)
                ->values()
                ->map(fn ($row): array => [
                    'prompt' => (string) $row->prompt,
                    'hits' => (int) $row->hits,
                    'last_seen' => $row->last_seen ? Carbon::parse($row->last_seen)->setTimezone('Asia/Dhaka')->format('d M, h:i A') : '',
                ])
                ->all();
        }

        $providerBreakdown = [];
        if ($hasLogs) {
            $providerBreakdown = AiChatLog::query()
                ->selectRaw('engine, COUNT(*) as count'.($hasMetrics ? ', SUM(total_tokens) as tokens, SUM(estimated_cost_usd) as cost' : ''))
                ->groupBy('engine')
                ->orderByDesc('count')
                ->get()
                ->map(fn ($row): array => [
                    'engine' => (string) $row->engine,
                    'count' => (int) $row->count,
                    'tokens' => $hasMetrics ? (int) ($row->tokens ?? 0) : 0,
                    'cost' => $hasMetrics ? round((float) ($row->cost ?? 0), 4) : 0.0,
                ])
                ->all();
        }

        $filterMode = trim((string) $request->query('mode', ''));
        $filterEngine = trim((string) $request->query('engine', ''));
        $filterStatus = trim((string) $request->query('status', ''));
        $searchQ = trim((string) $request->query('q', ''));

        $logsPaginator = null;
        $logs = [];
        if ($hasLogs) {
            $logQuery = AiChatLog::with('user:id,name,email')->latest();
            if ($filterMode !== '') {
                $logQuery->where('mode', $filterMode);
            }
            if ($filterEngine !== '') {
                $logQuery->where('engine', $filterEngine);
            }
            if ($filterStatus !== '' && $hasMetrics) {
                $logQuery->where('status', $filterStatus);
            }
            if ($searchQ !== '') {
                $logQuery->where(function ($sub) use ($searchQ): void {
                    $sub->where('prompt', 'like', "%{$searchQ}%")
                        ->orWhere('reply_preview', 'like', "%{$searchQ}%")
                        ->orWhere('model', 'like', "%{$searchQ}%");
                });
            }

            $logsPaginator = $logQuery->paginate(30)->withQueryString();
            $logs = $logsPaginator->getCollection()->map(fn (AiChatLog $l): array => [
                'id' => $l->id,
                'mode' => $l->mode,
                'task' => $l->task,
                'prompt' => $l->prompt,
                'reply_preview' => $l->reply_preview,
                'engine' => $l->engine,
                'model' => $l->model,
                'status' => $l->status ?? 'success',
                'fallback_used' => (bool) ($l->fallback_used ?? false),
                'total_tokens' => (int) ($l->total_tokens ?? 0),
                'estimated_cost_usd' => (float) ($l->estimated_cost_usd ?? 0),
                'latency_ms' => (int) ($l->latency_ms ?? 0),
                'error_message' => $l->error_message,
                'feedback' => $hasFeedback ? $l->feedback : null,
                'matched_count' => $l->matched_count,
                'ip_address' => $l->ip_address,
                'user' => $l->user ? ['name' => $l->user->name, 'email' => $l->user->email] : null,
                'created_at' => $l->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ])->all();
        }

        $savedRouting = PlatformSetting::get('ai_task_routing');
        $taskRouting = is_array($savedRouting) ? array_merge(['chat' => 'default', 'copy' => 'default', 'news' => 'default'], $savedRouting) : ['chat' => 'default', 'copy' => 'default', 'news' => 'default'];

        return Inertia::render('Admin/AiCenter', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'stats' => $stats,
            'missingDemand' => $missingDemand,
            'providerBreakdown' => $providerBreakdown,
            'logs' => $logs,
            'logPagination' => $logsPaginator ? [
                'current_page' => $logsPaginator->currentPage(),
                'last_page' => $logsPaginator->lastPage(),
                'total' => $logsPaginator->total(),
                'links' => $logsPaginator->linkCollection()->toArray(),
            ] : null,
            'logFilters' => [
                'mode' => $filterMode,
                'engine' => $filterEngine,
                'status' => $filterStatus,
                'q' => $searchQ,
            ],
            'providerStatus' => $providerStatus,
            'activeEngine' => [
                'provider' => $activeCfg['provider'],
                'name' => $activeCfg['name'],
                'model' => $activeCfg['model'],
                'configured' => $activeCfg['configured'],
            ],
            'aiConfig' => [
                'ai_provider' => (string) PlatformSetting::get('ai_provider', 'gemini'),
                'ai_fallback_provider' => (string) PlatformSetting::get('ai_fallback_provider', 'none'),
                'ai_task_routing' => $taskRouting,
                'ai_response_cache_enabled' => (bool) PlatformSetting::get('ai_response_cache_enabled', true),
                'ai_log_retention_days' => (int) PlatformSetting::get('ai_log_retention_days', 60),
                'ai_assistant_enabled' => (bool) PlatformSetting::get('ai_assistant_enabled', true),
                'ai_chat_widget_enabled' => (bool) PlatformSetting::get('ai_chat_widget_enabled', true),
                'ai_studio_page_enabled' => (bool) PlatformSetting::get('ai_studio_page_enabled', true),
                'ai_caption_generator_enabled' => (bool) PlatformSetting::get('ai_caption_generator_enabled', true),
                'ai_news_headline_enabled' => (bool) PlatformSetting::get('ai_news_headline_enabled', true),
                'enable_ai_bg_removal' => (bool) PlatformSetting::get('enable_ai_bg_removal', true),
                'bg_remover_provider' => (string) PlatformSetting::get('bg_remover_provider', 'browser'),
                'ai_auto_center_enabled' => (bool) PlatformSetting::get('ai_auto_center_enabled', true),
                'ai_image_generation_enabled' => (bool) PlatformSetting::get('ai_image_generation_enabled', false),
                'ai_tts_provider' => (string) PlatformSetting::get('ai_tts_provider', 'auto'),
                'ai_tts_model' => (string) PlatformSetting::get('ai_tts_model', 'tts-1'),
                'ai_tts_voice' => (string) PlatformSetting::get('ai_tts_voice', 'nova'),
                'ai_tts_custom_url' => (string) PlatformSetting::get('ai_tts_custom_url', ''),
                'gemini_model' => (string) PlatformSetting::get('gemini_model', 'gemini-2.5-flash-lite'),
                'openai_model' => (string) PlatformSetting::get('openai_model', 'gpt-4o-mini'),
                'groq_model' => (string) PlatformSetting::get('groq_model', 'llama-3.3-70b-versatile'),
                'openrouter_model' => (string) PlatformSetting::get('openrouter_model', 'meta-llama/llama-3.3-70b-instruct:free'),
                'deepseek_model' => (string) PlatformSetting::get('deepseek_model', 'deepseek-chat'),
                'claude_model' => (string) PlatformSetting::get('claude_model', 'claude-3-5-haiku-latest'),
                'ai_custom_base_url' => (string) PlatformSetting::get('ai_custom_base_url', ''),
                'ai_custom_model' => (string) PlatformSetting::get('ai_custom_model', ''),
                'ai_temperature' => (float) PlatformSetting::get('ai_temperature', '0.7'),
                'ai_max_tokens' => (int) PlatformSetting::get('ai_max_tokens', 512),
                'ai_daily_limit_free' => (int) PlatformSetting::get('ai_daily_limit_free', 30),
                'ai_daily_limit_pro' => (int) PlatformSetting::get('ai_daily_limit_pro', 200),
                'ai_bot_name' => (string) PlatformSetting::get('ai_bot_name', 'ATRBD AI'),
                'ai_bot_name_bn' => (string) PlatformSetting::get('ai_bot_name_bn', 'এটিআর বিডি এআই'),
                'ai_welcome_message_bn' => (string) PlatformSetting::get('ai_welcome_message_bn', ''),
                'ai_welcome_message_en' => (string) PlatformSetting::get('ai_welcome_message_en', ''),
                'ai_suggestions' => (string) PlatformSetting::get('ai_suggestions', ''),
                'ai_system_prompt' => (string) PlatformSetting::get('ai_system_prompt', ''),
                'ai_knowledge_base' => (string) PlatformSetting::get('ai_knowledge_base', ''),
                'ai_last_test_status' => (string) PlatformSetting::get('ai_last_test_status', 'untested'),
                'ai_last_test_message' => (string) PlatformSetting::get('ai_last_test_message', ''),
                'ai_last_test_at' => (string) PlatformSetting::get('ai_last_test_at', ''),
            ],
        ]);
    }

    /**
     * Save all unified AI Control Center settings.
     */
    public function saveSettings(Request $request): RedirectResponse
    {
        $routingChoices = 'default,gemini,openai,groq,openrouter,deepseek,claude,custom,local';
        $validated = $request->validate([
            'ai_provider' => ['required', 'in:gemini,openai,groq,openrouter,deepseek,claude,custom,local'],
            'ai_fallback_provider' => ['nullable', 'in:none,gemini,openai,groq,openrouter,deepseek,claude,custom'],
            'ai_task_routing' => ['nullable', 'array'],
            'ai_task_routing.chat' => ['nullable', "in:{$routingChoices}"],
            'ai_task_routing.copy' => ['nullable', "in:{$routingChoices}"],
            'ai_task_routing.news' => ['nullable', "in:{$routingChoices}"],
            'ai_response_cache_enabled' => ['nullable', 'boolean'],
            'ai_log_retention_days' => ['nullable', 'integer', 'min:7', 'max:365'],
            'ai_assistant_enabled' => ['required', 'boolean'],
            'ai_chat_widget_enabled' => ['required', 'boolean'],
            'ai_studio_page_enabled' => ['required', 'boolean'],
            'ai_caption_generator_enabled' => ['required', 'boolean'],
            'ai_news_headline_enabled' => ['required', 'boolean'],
            'enable_ai_bg_removal' => ['required', 'boolean'],
            'bg_remover_provider' => ['nullable', 'in:browser,removebg'],
            'removebg_api_key' => ['nullable', 'string', 'max:255'],
            'ai_auto_center_enabled' => ['required', 'boolean'],
            'ai_image_generation_enabled' => ['nullable', 'boolean'],
            'ai_tts_provider' => ['nullable', 'in:auto,openai,elevenlabs,custom,browser'],
            'ai_tts_api_key' => ['nullable', 'string', 'max:255'],
            'ai_tts_model' => ['nullable', 'string', 'max:120'],
            'ai_tts_voice' => ['nullable', 'string', 'max:120'],
            'ai_tts_custom_url' => ['nullable', 'url', 'max:400'],
            'gemini_api_key' => ['nullable', 'string', 'max:255'],
            'openai_api_key' => ['nullable', 'string', 'max:255'],
            'groq_api_key' => ['nullable', 'string', 'max:255'],
            'openrouter_api_key' => ['nullable', 'string', 'max:255'],
            'deepseek_api_key' => ['nullable', 'string', 'max:255'],
            'claude_api_key' => ['nullable', 'string', 'max:255'],
            'ai_custom_api_key' => ['nullable', 'string', 'max:255'],
            'clear_active_key' => ['nullable', 'boolean'],
            'gemini_model' => ['nullable', 'string', 'max:120'],
            'openai_model' => ['nullable', 'string', 'max:120'],
            'groq_model' => ['nullable', 'string', 'max:120'],
            'openrouter_model' => ['nullable', 'string', 'max:150'],
            'deepseek_model' => ['nullable', 'string', 'max:120'],
            'claude_model' => ['nullable', 'string', 'max:120'],
            'ai_custom_base_url' => ['nullable', 'url', 'max:400'],
            'ai_custom_model' => ['nullable', 'string', 'max:150'],
            'ai_temperature' => ['required', 'numeric', 'min:0', 'max:1.5'],
            'ai_max_tokens' => ['required', 'integer', 'min:100', 'max:2048'],
            'ai_daily_limit_free' => ['required', 'integer', 'min:5', 'max:5000'],
            'ai_daily_limit_pro' => ['required', 'integer', 'min:10', 'max:10000'],
            'ai_bot_name' => ['required', 'string', 'max:80'],
            'ai_bot_name_bn' => ['required', 'string', 'max:80'],
            'ai_welcome_message_bn' => ['nullable', 'string', 'max:1000'],
            'ai_welcome_message_en' => ['nullable', 'string', 'max:1000'],
            'ai_suggestions' => ['nullable', 'string', 'max:1500'],
            'ai_system_prompt' => ['nullable', 'string', 'max:3000'],
            'ai_knowledge_base' => ['nullable', 'string', 'max:5000'],
        ]);

        $extractor = app(NewsArticleExtractorService::class);
        $customUrl = trim((string) ($validated['ai_custom_base_url'] ?? ''));
        if ($customUrl !== '' && ! $extractor->isPublicHttpUrl($customUrl)) {
            return back()->withErrors(['ai_custom_base_url' => 'কাস্টম AI বেস URL অবশ্যই পাবলিক HTTP/HTTPS হতে হবে।']);
        }
        $customTtsUrl = trim((string) ($validated['ai_tts_custom_url'] ?? ''));
        if ($customTtsUrl !== '' && ! $extractor->isPublicHttpUrl($customTtsUrl)) {
            return back()->withErrors(['ai_tts_custom_url' => 'কাস্টম TTS URL অবশ্যই পাবলিক HTTP/HTTPS হতে হবে।']);
        }

        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();

        PlatformSetting::set('ai_provider', (string) $validated['ai_provider'], 'string');
        PlatformSetting::set('ai_fallback_provider', (string) ($validated['ai_fallback_provider'] ?? 'none'), 'string');

        if (isset($validated['ai_task_routing']) && is_array($validated['ai_task_routing'])) {
            PlatformSetting::set('ai_task_routing', [
                'chat' => (string) ($validated['ai_task_routing']['chat'] ?? 'default'),
                'copy' => (string) ($validated['ai_task_routing']['copy'] ?? 'default'),
                'news' => (string) ($validated['ai_task_routing']['news'] ?? 'default'),
            ], 'json');
        }

        $booleans = [
            'ai_assistant_enabled',
            'ai_chat_widget_enabled',
            'ai_studio_page_enabled',
            'ai_caption_generator_enabled',
            'ai_news_headline_enabled',
            'enable_ai_bg_removal',
            'ai_auto_center_enabled',
            'ai_response_cache_enabled',
            'ai_image_generation_enabled',
        ];
        foreach ($booleans as $key) {
            if (array_key_exists($key, $validated)) {
                PlatformSetting::set($key, (bool) $validated[$key], 'boolean');
            }
        }

        $apiKeys = [
            'gemini' => 'gemini_api_key',
            'openai' => 'openai_api_key',
            'groq' => 'groq_api_key',
            'openrouter' => 'openrouter_api_key',
            'deepseek' => 'deepseek_api_key',
            'claude' => 'claude_api_key',
            'custom' => 'ai_custom_api_key',
            'tts' => 'ai_tts_api_key',
            'removebg' => 'removebg_api_key',
        ];
        $activeProvider = (string) $validated['ai_provider'];

        if ($isSuperAdmin) {
            if ($request->boolean('clear_active_key') && isset($apiKeys[$activeProvider])) {
                PlatformSetting::set($apiKeys[$activeProvider], '', 'string');
            } else {
                foreach ($apiKeys as $settingKey) {
                    if (! empty($validated[$settingKey])) {
                        PlatformSetting::set($settingKey, trim((string) $validated[$settingKey]), 'string');
                    }
                }
            }
        }

        $modelFields = [
            'gemini_model',
            'openai_model',
            'groq_model',
            'openrouter_model',
            'deepseek_model',
            'claude_model',
            'ai_custom_model',
            'ai_tts_provider',
            'ai_tts_model',
            'ai_tts_voice',
            'bg_remover_provider',
        ];
        if ($isSuperAdmin) {
            $modelFields[] = 'ai_custom_base_url';
            $modelFields[] = 'ai_tts_custom_url';
        }
        foreach ($modelFields as $mf) {
            if (array_key_exists($mf, $validated)) {
                PlatformSetting::set($mf, trim((string) ($validated[$mf] ?? '')), 'string');
            }
        }

        PlatformSetting::set('ai_temperature', (string) $validated['ai_temperature'], 'string');
        PlatformSetting::set('ai_max_tokens', (int) $validated['ai_max_tokens'], 'integer');
        PlatformSetting::set('ai_daily_limit_free', (int) $validated['ai_daily_limit_free'], 'integer');
        PlatformSetting::set('ai_daily_limit_pro', (int) $validated['ai_daily_limit_pro'], 'integer');
        if (isset($validated['ai_log_retention_days'])) {
            PlatformSetting::set('ai_log_retention_days', (int) $validated['ai_log_retention_days'], 'integer');
        }
        PlatformSetting::set('ai_bot_name', trim((string) $validated['ai_bot_name']), 'string');
        PlatformSetting::set('ai_bot_name_bn', trim((string) $validated['ai_bot_name_bn']), 'string');
        PlatformSetting::set('ai_welcome_message_bn', (string) ($validated['ai_welcome_message_bn'] ?? ''), 'string');
        PlatformSetting::set('ai_welcome_message_en', (string) ($validated['ai_welcome_message_en'] ?? ''), 'string');
        PlatformSetting::set('ai_suggestions', (string) ($validated['ai_suggestions'] ?? ''), 'string');
        PlatformSetting::set('ai_system_prompt', (string) ($validated['ai_system_prompt'] ?? ''), 'string');
        PlatformSetting::set('ai_knowledge_base', (string) ($validated['ai_knowledge_base'] ?? ''), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'ATRBD AI কন্ট্রোল সেন্টারের সব প্রোভাইডার ও সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * 1-Click Live Connection Test for ANY AI Provider.
     */
    public function testConnection(Request $request, AiProviderService $aiService): RedirectResponse
    {
        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();
        $override = $isSuperAdmin
            ? $request->only([
                'ai_provider',
                'gemini_api_key',
                'openai_api_key',
                'groq_api_key',
                'openrouter_api_key',
                'deepseek_api_key',
                'claude_api_key',
                'ai_custom_api_key',
                'gemini_model',
                'openai_model',
                'groq_model',
                'openrouter_model',
                'deepseek_model',
                'claude_model',
                'ai_custom_base_url',
                'ai_custom_model',
            ])
            : $request->only(['ai_provider']);

        $overrideCustomUrl = trim((string) ($override['ai_custom_base_url'] ?? ''));
        if ($overrideCustomUrl !== '' && ! app(NewsArticleExtractorService::class)->isPublicHttpUrl($overrideCustomUrl)) {
            return back()->with('error', '❌ কাস্টম AI বেস URL অবশ্যই পাবলিক HTTP/HTTPS হতে হবে।');
        }

        $res = $aiService->testConnection($override);
        $nowStr = now('Asia/Dhaka')->format('d M Y, h:i A');

        PlatformSetting::set('ai_last_test_status', $res['ok'] ? 'connected' : 'failed', 'string');
        PlatformSetting::set('ai_last_test_message', $res['message'], 'string');
        PlatformSetting::set('ai_last_test_at', $nowStr, 'string');

        return $res['ok']
            ? back()->with('success', '✅ '.$res['message'])
            : back()->with('error', '❌ '.$res['message']);
    }

    /**
     * Live model list discovery for the selected provider (/admin/ai/models).
     */
    public function fetchModels(Request $request, AiProviderService $aiService): JsonResponse
    {
        $validated = $request->validate([
            'ai_provider' => ['required', 'in:gemini,openai,groq,openrouter,deepseek,claude,custom,local'],
        ]);

        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();
        $override = $isSuperAdmin
            ? $request->only([
                'gemini_api_key',
                'openai_api_key',
                'groq_api_key',
                'openrouter_api_key',
                'deepseek_api_key',
                'claude_api_key',
                'ai_custom_api_key',
                'ai_custom_base_url',
            ])
            : [];

        return response()->json($aiService->listModels($validated['ai_provider'], $override));
    }

    /**
     * Export AI usage logs as UTF-8 CSV (/admin/ai/logs/export).
     */
    public function exportLogs(Request $request): StreamedResponse
    {
        $filename = 'atrbd-ai-logs-'.now('Asia/Dhaka')->format('Y-m-d-Hi').'.csv';

        return response()->streamDownload(function (): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            // UTF-8 BOM for clean Bengali display in Excel
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['ID', 'Mode', 'Task', 'Engine', 'Model', 'Status', 'Fallback', 'Tokens', 'Cost USD', 'Latency ms', 'User', 'Prompt', 'Reply Preview', 'Created At']);

            if (Schema::hasTable('ai_chat_logs')) {
                AiChatLog::with('user:id,name,email')
                    ->latest()
                    ->chunk(200, function ($rows) use ($out): void {
                        foreach ($rows as $l) {
                            fputcsv($out, [
                                $l->id,
                                $l->mode,
                                $l->task ?? '-',
                                $l->engine,
                                $l->model ?? '-',
                                $l->status ?? 'success',
                                $l->fallback_used ? 'yes' : 'no',
                                $l->total_tokens ?? 0,
                                $l->estimated_cost_usd ?? 0,
                                $l->latency_ms ?? 0,
                                $l->user ? $l->user->name : ('Guest ('.$l->ip_address.')'),
                                $l->prompt,
                                $l->reply_preview,
                                $l->created_at?->setTimezone('Asia/Dhaka')->toDateTimeString(),
                            ]);
                        }
                    });
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * Prune AI usage logs older than configured retention window (/admin/ai/logs/prune).
     */
    public function pruneLogs(Request $request): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন AI লগ প্রুন করতে পারবেন।');
        }

        $validated = $request->validate([
            'days' => ['nullable', 'integer', 'min:7', 'max:365'],
        ]);
        $days = (int) ($validated['days'] ?? PlatformSetting::get('ai_log_retention_days', 60));
        $deleted = 0;

        if (Schema::hasTable('ai_chat_logs')) {
            $deleted = AiChatLog::where('created_at', '<', now()->subDays($days))->delete();
        }

        return back()->with('success', "{$days} দিনের পুরোনো {$deleted}টি AI লগ সফলভাবে ক্লিন করা হয়েছে।");
    }

    /**
     * Clear AI Chat Logs (Super Admin only).
     */
    public function clearLogs(): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন AI লগ ক্লিয়ার করতে পারবেন।');
        }

        if (Schema::hasTable('ai_chat_logs')) {
            AiChatLog::query()->delete();
        }

        return back()->with('success', 'AI চ্যাট লগ সফলভাবে ক্লিয়ার করা হয়েছে।');
    }
}
