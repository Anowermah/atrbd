<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AiProviderService
{
    public const PROVIDERS = [
        'gemini' => [
            'name' => 'Google Gemini',
            'label_bn' => 'Google Gemini (ফ্রি টিয়ার)',
            'default_model' => 'gemini-2.5-flash-lite',
        ],
        'openai' => [
            'name' => 'OpenAI (ChatGPT)',
            'label_bn' => 'OpenAI ChatGPT',
            'default_model' => 'gpt-4o-mini',
            'endpoint' => 'https://api.openai.com/v1/chat/completions',
        ],
        'groq' => [
            'name' => 'Groq AI',
            'label_bn' => 'Groq (ফ্রি ও আল্ট্রা-ফাস্ট)',
            'default_model' => 'llama-3.3-70b-versatile',
            'endpoint' => 'https://api.groq.com/openai/v1/chat/completions',
        ],
        'openrouter' => [
            'name' => 'OpenRouter',
            'label_bn' => 'OpenRouter (১০০+ ফ্রি ও পেইড মডেল)',
            'default_model' => 'meta-llama/llama-3.3-70b-instruct:free',
            'endpoint' => 'https://openrouter.ai/api/v1/chat/completions',
        ],
        'deepseek' => [
            'name' => 'DeepSeek',
            'label_bn' => 'DeepSeek AI',
            'default_model' => 'deepseek-chat',
            'endpoint' => 'https://api.deepseek.com/chat/completions',
        ],
        'claude' => [
            'name' => 'Anthropic Claude',
            'label_bn' => 'Anthropic Claude',
            'default_model' => 'claude-3-5-haiku-latest',
            'endpoint' => 'https://api.anthropic.com/v1/messages',
        ],
        'custom' => [
            'name' => 'Custom OpenAI API',
            'label_bn' => 'কাস্টম API (যেকোনো OpenAI-Compatible)',
            'default_model' => 'gpt-4o-mini',
        ],
        'local' => [
            'name' => 'Local Smart Engine',
            'label_bn' => 'ফ্রি লোকাল স্মার্ট বাংলা ইঞ্জিন',
            'default_model' => 'smart-local',
        ],
    ];

    /**
     * Resolve effective provider configuration (supports optional task-based routing).
     *
     * @param  array<string, mixed>|null  $override
     * @return array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}
     */
    public function activeConfig(?array $override = null, string $task = 'default'): array
    {
        if ($override === null && $task !== 'default') {
            $routing = PlatformSetting::get('ai_task_routing');
            if (is_array($routing)) {
                $routedProvider = strtolower(trim((string) ($routing[$task] ?? 'default')));
                if (
                    $routedProvider !== '' &&
                    $routedProvider !== 'default' &&
                    array_key_exists($routedProvider, self::PROVIDERS)
                ) {
                    $routedCfg = $this->configForProvider($routedProvider);
                    if ($routedProvider === 'local' || $routedCfg['configured']) {
                        return $routedCfg;
                    }
                }
            }
        }

        $provider = strtolower(trim((string) ($override['ai_provider'] ?? PlatformSetting::get('ai_provider', 'gemini'))));

        return $this->configForProvider($provider, $override);
    }

    /**
     * Resolve configuration for a specific provider ID.
     *
     * @param  array<string, mixed>|null  $override
     * @return array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}
     */
    public function configForProvider(string $provider, ?array $override = null): array
    {
        $provider = strtolower(trim($provider));
        if (! array_key_exists($provider, self::PROVIDERS)) {
            $provider = 'gemini';
        }

        if ($provider === 'local') {
            return [
                'provider' => 'local',
                'name' => self::PROVIDERS['local']['name'],
                'api_key' => '',
                'model' => 'smart-local',
                'base_url' => '',
                'configured' => false,
            ];
        }

        $keySetting = match ($provider) {
            'gemini' => 'gemini_api_key',
            'openai' => 'openai_api_key',
            'groq' => 'groq_api_key',
            'openrouter' => 'openrouter_api_key',
            'deepseek' => 'deepseek_api_key',
            'claude' => 'claude_api_key',
            'custom' => 'ai_custom_api_key',
            default => 'gemini_api_key',
        };

        $modelSetting = match ($provider) {
            'gemini' => 'gemini_model',
            'openai' => 'openai_model',
            'groq' => 'groq_model',
            'openrouter' => 'openrouter_model',
            'deepseek' => 'deepseek_model',
            'claude' => 'claude_model',
            'custom' => 'ai_custom_model',
            default => 'gemini_model',
        };

        $overrideKey = trim((string) ($override[$keySetting] ?? $override['api_key'] ?? ''));
        $savedKey = trim((string) PlatformSetting::get($keySetting, ''));
        if ($savedKey === '' && $provider === 'gemini') {
            $savedKey = trim((string) config('services.gemini.key', ''));
        }
        $apiKey = $overrideKey !== '' ? $overrideKey : $savedKey;

        $overrideModel = trim((string) ($override[$modelSetting] ?? $override['model'] ?? ''));
        $savedModel = trim((string) PlatformSetting::get($modelSetting, self::PROVIDERS[$provider]['default_model']));
        $model = $overrideModel !== '' ? $overrideModel : ($savedModel !== '' ? $savedModel : self::PROVIDERS[$provider]['default_model']);

        $baseUrl = (string) (self::PROVIDERS[$provider]['endpoint'] ?? '');
        if ($provider === 'custom') {
            $overrideUrl = trim((string) ($override['ai_custom_base_url'] ?? ''));
            $savedUrl = trim((string) PlatformSetting::get('ai_custom_base_url', ''));
            $baseUrl = $overrideUrl !== '' ? $overrideUrl : $savedUrl;
        }

        $configured = $provider === 'custom'
            ? ($apiKey !== '' && $baseUrl !== '' && $model !== '')
            : ($apiKey !== '' && $model !== '');

        return [
            'provider' => $provider,
            'name' => self::PROVIDERS[$provider]['name'],
            'api_key' => $apiKey,
            'model' => $model,
            'base_url' => $baseUrl,
            'configured' => $configured,
        ];
    }

    /**
     * Execute a multi-turn AI chat completion across any configured provider with retries & failover.
     *
     * @param  array<int, array{role: string, text: string}>  $messages
     * @param  array<string, mixed>|null  $override
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    public function chat(
        string $systemPrompt,
        array $messages,
        ?float $temperature = null,
        ?int $maxTokens = null,
        ?array $override = null,
        string $task = 'default',
    ): array {
        $cfg = $this->activeConfig($override, $task);
        $temp = $temperature ?? max(0.0, min(1.5, (float) PlatformSetting::get('ai_temperature', '0.7')));
        $tokens = $maxTokens ?? max(120, min(2048, (int) PlatformSetting::get('ai_max_tokens', 512)));

        $primaryResult = $this->executeForConfig($cfg, $systemPrompt, $messages, $temp, $tokens);
        if ($primaryResult['ok'] || $override !== null) {
            return $primaryResult;
        }

        $fallbackProvider = strtolower(trim((string) PlatformSetting::get('ai_fallback_provider', 'none')));
        if (
            $fallbackProvider !== '' &&
            $fallbackProvider !== 'none' &&
            $fallbackProvider !== 'local' &&
            $fallbackProvider !== $cfg['provider'] &&
            array_key_exists($fallbackProvider, self::PROVIDERS)
        ) {
            $backupCfg = $this->configForProvider($fallbackProvider);
            if ($backupCfg['configured']) {
                Log::info("AI failover triggered: {$cfg['provider']} -> {$backupCfg['provider']} ({$primaryResult['error']})");
                $backupResult = $this->executeForConfig($backupCfg, $systemPrompt, $messages, $temp, $tokens);
                if ($backupResult['ok']) {
                    $backupResult['fallback_used'] = true;

                    return $backupResult;
                }
            }
        }

        return $primaryResult;
    }

    /**
     * Stream an AI chat response incrementally via callback (SSE), falling back safely to buffered chat.
     *
     * @param  array<int, array{role: string, text: string}>  $messages
     * @param  callable(string): void  $onDelta
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    public function streamChat(
        string $systemPrompt,
        array $messages,
        callable $onDelta,
        ?float $temperature = null,
        ?int $maxTokens = null,
        string $task = 'chat',
    ): array {
        $cfg = $this->activeConfig(null, $task);
        $temp = $temperature ?? max(0.0, min(1.5, (float) PlatformSetting::get('ai_temperature', '0.7')));
        $tokens = $maxTokens ?? max(120, min(2048, (int) PlatformSetting::get('ai_max_tokens', 512)));

        if (! $cfg['configured']) {
            return $this->emptyMetricResult($cfg['provider'], $cfg['model'], 'কোনো AI API Key কনফিগার করা নেই।');
        }

        $started = microtime(true);
        try {
            $streamResult = match ($cfg['provider']) {
                'gemini' => $this->streamGemini($cfg, $systemPrompt, $messages, $temp, $tokens, $onDelta),
                'claude' => $this->streamClaude($cfg, $systemPrompt, $messages, $temp, $tokens, $onDelta),
                default => $this->streamOpenAiCompatible($cfg, $systemPrompt, $messages, $temp, $tokens, $onDelta),
            };

            if ($streamResult['ok'] && trim((string) $streamResult['text']) !== '') {
                $streamResult['latency_ms'] = (int) round((microtime(true) - $started) * 1000);

                return $streamResult;
            }
        } catch (\Throwable $e) {
            Log::warning("AI stream fallback ({$cfg['provider']}): ".$e->getMessage());
        }

        // Graceful fallback to standard chat (+ backup failover) and emit text
        $fallback = $this->chat($systemPrompt, $messages, $temp, $tokens, null, $task);
        if ($fallback['ok'] && ! empty($fallback['text'])) {
            $onDelta($fallback['text']);
        }

        return $fallback;
    }

    /**
     * Convenience wrapper for single-turn text generation.
     *
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    public function generateText(string $prompt, ?int $maxTokens = 600, string $systemPrompt = '', string $task = 'default'): array
    {
        return $this->chat(
            systemPrompt: $systemPrompt,
            messages: [['role' => 'user', 'text' => $prompt]],
            temperature: 0.75,
            maxTokens: $maxTokens,
            override: null,
            task: $task,
        );
    }

    /**
     * 1-Click Live Connection Test for ANY AI provider.
     *
     * @param  array<string, mixed>|null  $override
     * @return array{ok: bool, message: string, provider: string, model: string}
     */
    public function testConnection(?array $override = null): array
    {
        $cfg = $this->activeConfig($override);

        if ($cfg['provider'] === 'local') {
            return [
                'ok' => true,
                'message' => 'ফ্রি লোকাল স্মার্ট বাংলা ইঞ্জিন সক্রিয় আছে (কোনো API Key প্রয়োজন নেই)।',
                'provider' => 'local',
                'model' => 'smart-local',
            ];
        }

        if (! $cfg['configured']) {
            return [
                'ok' => false,
                'message' => "{$cfg['name']}-এর API Key".($cfg['provider'] === 'custom' ? ', Base URL এবং Model' : '').' পূরণ করুন।',
                'provider' => $cfg['provider'],
                'model' => $cfg['model'],
            ];
        }

        $res = $this->chat(
            systemPrompt: 'Reply concisely.',
            messages: [['role' => 'user', 'text' => 'Say "ATRBD AI কানেক্টেড!" in 4 words only.']],
            temperature: 0.2,
            maxTokens: 40,
            override: $override,
        );

        if ($res['ok'] && ! empty($res['text'])) {
            return [
                'ok' => true,
                'message' => "{$cfg['name']} ({$cfg['model']}) সক্রিয় আছে! ({$res['latency_ms']} ms) রেসপন্স: {$res['text']}",
                'provider' => $cfg['provider'],
                'model' => $cfg['model'],
            ];
        }

        return [
            'ok' => false,
            'message' => "{$cfg['name']} কানেকশন ব্যর্থ: ".($res['error'] ?? 'Unknown error'),
            'provider' => $cfg['provider'],
            'model' => $cfg['model'],
        ];
    }

    /**
     * Fetch live available model IDs from provider API for /admin/ai model discovery.
     *
     * @param  array<string, mixed>|null  $override
     * @return array{ok: bool, models: list<string>, message: string}
     */
    public function listModels(string $provider, ?array $override = null): array
    {
        $cfg = $this->configForProvider($provider, $override);
        if ($cfg['provider'] === 'local') {
            return ['ok' => true, 'models' => ['smart-local'], 'message' => 'লোকাল স্মার্ট বাংলা ইঞ্জিন'];
        }

        if ($cfg['api_key'] === '') {
            return ['ok' => false, 'models' => [], 'message' => "{$cfg['name']}-এর API Key দিন।"];
        }

        try {
            if ($cfg['provider'] === 'gemini') {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(10)
                    ->withHeaders(['x-goog-api-key' => $cfg['api_key']])
                    ->get('https://generativelanguage.googleapis.com/v1beta/models');

                if (! $resp->successful()) {
                    return ['ok' => false, 'models' => [], 'message' => 'Gemini মডেল তালিকা লোড হয়নি (HTTP '.$resp->status().')'];
                }

                $models = [];
                foreach ((array) $resp->json('models', []) as $m) {
                    $methods = (array) ($m['supportedGenerationMethods'] ?? []);
                    if (in_array('generateContent', $methods, true) && ! empty($m['name'])) {
                        $models[] = preg_replace('/^models\//', '', (string) $m['name']);
                    }
                }
                $models = array_values(array_slice(array_unique(array_filter($models)), 0, 30));

                return ['ok' => $models !== [], 'models' => $models, 'message' => count($models).'টি Gemini মডেল পাওয়া গেছে।'];
            }

            if ($cfg['provider'] === 'claude') {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(10)
                    ->withHeaders([
                        'x-api-key' => $cfg['api_key'],
                        'anthropic-version' => '2023-06-01',
                    ])
                    ->get('https://api.anthropic.com/v1/models');

                if (! $resp->successful()) {
                    return ['ok' => false, 'models' => [], 'message' => 'Claude মডেল তালিকা লোড হয়নি (HTTP '.$resp->status().')'];
                }

                $models = collect((array) $resp->json('data', []))
                    ->pluck('id')
                    ->filter(fn ($id): bool => is_string($id) && $id !== '')
                    ->unique()
                    ->take(25)
                    ->values()
                    ->all();

                return ['ok' => $models !== [], 'models' => $models, 'message' => count($models).'টি Claude মডেল পাওয়া গেছে।'];
            }

            $base = rtrim($cfg['base_url'], '/');
            if ($cfg['provider'] === 'custom' && ! app(NewsArticleExtractorService::class)->isPublicHttpUrl($base)) {
                return ['ok' => false, 'models' => [], 'message' => 'কাস্টম API URL পাবলিক HTTP/HTTPS হতে হবে।'];
            }

            $modelsUrl = preg_replace('#/chat/completions$#', '/models', $base) ?? ($base.'/models');
            if ($modelsUrl === $base) {
                $modelsUrl = $base.'/models';
            }

            $resp = Http::withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => false])
                ->timeout(10)
                ->withHeaders(['Authorization' => 'Bearer '.$cfg['api_key']])
                ->get($modelsUrl);

            if (! $resp->successful()) {
                return ['ok' => false, 'models' => [], 'message' => "{$cfg['name']} মডেল তালিকা লোড হয়নি (HTTP {$resp->status()})"];
            }

            $list = collect((array) $resp->json('data', []))
                ->pluck('id')
                ->filter(fn ($id): bool => is_string($id) && $id !== '')
                ->unique();

            if ($cfg['provider'] === 'openrouter') {
                $free = $list->filter(fn (string $id): bool => str_ends_with($id, ':free'));
                $paid = $list->reject(fn (string $id): bool => str_ends_with($id, ':free'));
                $list = $free->merge($paid);
            }

            $models = $list->take(40)->values()->all();

            return ['ok' => $models !== [], 'models' => $models, 'message' => count($models)."টি {$cfg['name']} মডেল পাওয়া গেছে।"];
        } catch (\Throwable $e) {
            return ['ok' => false, 'models' => [], 'message' => 'মডেল তালিকা ফেচ ব্যর্থ: '.$e->getMessage()];
        }
    }

    /**
     * Synthesize downloadable MP3 narration audio using OpenAI, ElevenLabs, or Custom TTS API.
     *
     * @return array{ok: bool, mode: string, url: ?string, provider: string, model: string, message: string, error?: ?string, latency_ms: int}
     */
    public function synthesizeSpeech(string $text, string $voicePreset = ''): array
    {
        $ttsProvider = strtolower(trim((string) PlatformSetting::get('ai_tts_provider', 'auto')));
        if ($ttsProvider === 'browser') {
            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => 'browser',
                'model' => 'speechSynthesis',
                'message' => 'ব্রাউজার ভয়েস প্রিভিউ মোড চালু আছে। ক্লাউড MP3 অডিওর জন্য OpenAI/ElevenLabs TTS সেট করুন।',
                'latency_ms' => 0,
            ];
        }

        $ttsKey = trim((string) PlatformSetting::get('ai_tts_api_key', ''));
        $openAiKey = trim((string) PlatformSetting::get('openai_api_key', ''));
        $ttsModel = trim((string) PlatformSetting::get('ai_tts_model', 'tts-1')) ?: 'tts-1';
        $defaultVoice = trim((string) PlatformSetting::get('ai_tts_voice', 'nova')) ?: 'nova';
        $customUrl = trim((string) PlatformSetting::get('ai_tts_custom_url', ''));

        $effectiveProvider = $ttsProvider === 'auto'
            ? ($customUrl !== '' && $ttsKey !== '' ? 'custom' : (($ttsKey !== '' || $openAiKey !== '') ? 'openai' : ((bool) PlatformSetting::get('ai_voice_free_engine_enabled', true) ? 'free_bangla' : 'browser')))
            : $ttsProvider;

        if ($effectiveProvider === 'free_bangla') {
            return $this->synthesizeFreeBanglaMp3($text);
        }

        $effectiveKey = $ttsKey !== '' ? $ttsKey : ($effectiveProvider === 'openai' ? $openAiKey : '');
        if ($effectiveProvider === 'browser' || $effectiveKey === '') {
            if ((bool) PlatformSetting::get('ai_voice_free_engine_enabled', true)) {
                return $this->synthesizeFreeBanglaMp3($text);
            }

            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => 'browser',
                'model' => 'speechSynthesis',
                'message' => 'ক্লাউড AI ভয়েস API কী (/admin/ai-voice অথবা /admin/ai) সেট করা নেই। ব্রাউজার প্রিভিউ ব্যবহার করুন।',
                'latency_ms' => 0,
            ];
        }

        $voice = str_contains($voicePreset, 'পুরুষ') ? 'onyx' : (str_contains($voicePreset, 'নারী') ? 'nova' : $defaultVoice);
        $started = microtime(true);

        try {
            $resp = null;
            if ($effectiveProvider === 'elevenlabs') {
                $voiceId = $defaultVoice !== '' && strlen($defaultVoice) > 10 ? $defaultVoice : '21m00Tcm4TlvDq8ikWAM';
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(25)
                    ->withHeaders([
                        'xi-api-key' => $effectiveKey,
                        'Accept' => 'audio/mpeg',
                        'Content-Type' => 'application/json',
                    ])
                    ->post("https://api.elevenlabs.io/v1/text-to-speech/{$voiceId}", [
                        'text' => mb_strimwidth($text, 0, 1200, ''),
                        'model_id' => $ttsModel === 'tts-1' ? 'eleven_multilingual_v2' : $ttsModel,
                    ]);
            } elseif ($effectiveProvider === 'custom') {
                if (! app(NewsArticleExtractorService::class)->isPublicHttpUrl($customUrl)) {
                    return [
                        'ok' => false,
                        'mode' => 'browser',
                        'url' => null,
                        'provider' => 'custom',
                        'model' => $ttsModel,
                        'message' => 'কাস্টম TTS URL অবশ্যই পাবলিক HTTP/HTTPS হতে হবে।',
                        'latency_ms' => 0,
                    ];
                }

                $resp = Http::withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => false])
                    ->timeout(25)
                    ->withHeaders(['Authorization' => 'Bearer '.$effectiveKey, 'Content-Type' => 'application/json'])
                    ->post($customUrl, [
                        'model' => $ttsModel,
                        'voice' => $voice,
                        'input' => mb_strimwidth($text, 0, 1500, ''),
                        'response_format' => 'mp3',
                    ]);
            } else {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(25)
                    ->withHeaders(['Authorization' => 'Bearer '.$effectiveKey, 'Content-Type' => 'application/json'])
                    ->post('https://api.openai.com/v1/audio/speech', [
                        'model' => $ttsModel,
                        'voice' => $voice,
                        'input' => mb_strimwidth($text, 0, 1500, ''),
                        'response_format' => 'mp3',
                    ]);
            }

            $latency = (int) round((microtime(true) - $started) * 1000);
            if ($resp->successful() && strlen($resp->body()) > 512) {
                $fileName = now()->format('YmdHis').'_'.Str::random(10).'.mp3';
                $relPath = 'ai-voices/'.$fileName;
                Storage::disk('public')->put($relPath, $resp->body());
                $this->mirrorPublicStorage($relPath);

                return [
                    'ok' => true,
                    'mode' => 'cloud',
                    'url' => '/storage/'.$relPath,
                    'provider' => $effectiveProvider,
                    'model' => $ttsModel,
                    'message' => 'AI বাংলা ভয়েস MP3 সফলভাবে তৈরি হয়েছে!',
                    'latency_ms' => $latency,
                ];
            }

            $err = (string) ($resp->json('error.message') ?? 'HTTP '.$resp->status());

            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => $effectiveProvider,
                'model' => $ttsModel,
                'message' => 'ক্লাউড TTS ব্যর্থ: '.$err,
                'error' => $err,
                'latency_ms' => $latency,
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => $effectiveProvider,
                'model' => $ttsModel,
                'message' => 'TTS সংযোগ ত্রুটি: '.$e->getMessage(),
                'error' => $e->getMessage(),
                'latency_ms' => (int) round((microtime(true) - $started) * 1000),
            ];
        }
    }

    /**
     * Built-in zero-cost Bangla MP3 TTS engine (chunks long Bangla scripts cleanly & merges MP3 audio).
     *
     * @return array{ok: bool, mode: string, url: ?string, provider: string, model: string, message: string, error?: ?string, latency_ms: int}
     */
    public function synthesizeFreeBanglaMp3(string $text): array
    {
        $started = microtime(true);
        $clean = trim((string) preg_replace('/\s+/u', ' ', strip_tags($text)));
        if ($clean === '') {
            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => 'free_bangla',
                'model' => 'bn-neural-free',
                'message' => 'ভয়েস তৈরির জন্য বাংলা বা ইংরেজি লেখা দিন।',
                'latency_ms' => 0,
            ];
        }

        // Split cleanly at Bangla dari / punctuation / spaces into <=160 char chunks
        $sentences = preg_split('/(?<=[।.!?])\s+/u', $clean) ?: [$clean];
        $chunks = [];
        $buf = '';
        foreach ($sentences as $sent) {
            $sent = trim($sent);
            if ($sent === '') {
                continue;
            }
            if (mb_strlen($sent) > 165) {
                $words = preg_split('/\s+/u', $sent) ?: [$sent];
                foreach ($words as $w) {
                    if (mb_strlen($buf.' '.$w) > 160 && $buf !== '') {
                        $chunks[] = trim($buf);
                        $buf = $w;
                    } else {
                        $buf = trim($buf.' '.$w);
                    }
                }
            } elseif (mb_strlen($buf.' '.$sent) > 165 && $buf !== '') {
                $chunks[] = trim($buf);
                $buf = $sent;
            } else {
                $buf = trim($buf.' '.$sent);
            }
        }
        if ($buf !== '') {
            $chunks[] = $buf;
        }
        $chunks = array_slice($chunks, 0, 20);

        $mp3Binary = '';
        $hasBengali = (bool) preg_match('/[\x{0980}-\x{09FF}]/u', $clean);
        $lang = $hasBengali ? 'bn' : 'en';

        try {
            foreach ($chunks as $chunk) {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->withHeaders([
                        'User-Agent' => 'Mozilla/5.0 (compatible; ATRBDVoice/1.0)',
                        'Referer' => 'https://translate.google.com/',
                    ])
                    ->timeout(15)
                    ->get('https://translate.google.com/translate_tts', [
                        'ie' => 'UTF-8',
                        'client' => 'tw-ob',
                        'tl' => $lang,
                        'q' => $chunk,
                    ]);

                if ($resp->successful() && strlen($resp->body()) > 256) {
                    $mp3Binary .= $resp->body();
                }
            }
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => 'free_bangla',
                'model' => 'bn-neural-free',
                'message' => 'ফ্রি বাংলা TTS সংযোগ ব্যর্থ: '.$e->getMessage(),
                'error' => $e->getMessage(),
                'latency_ms' => (int) round((microtime(true) - $started) * 1000),
            ];
        }

        $latency = (int) round((microtime(true) - $started) * 1000);
        if (strlen($mp3Binary) < 512) {
            return [
                'ok' => false,
                'mode' => 'browser',
                'url' => null,
                'provider' => 'free_bangla',
                'model' => 'bn-neural-free',
                'message' => 'অডিও তৈরি করা যায়নি। ক্লাউড TTS কী (/admin/ai-voice) অথবা ব্রাউজার ভয়েস ব্যবহার করুন।',
                'latency_ms' => $latency,
            ];
        }

        $fileName = now()->format('YmdHis').'_bn_'.Str::random(8).'.mp3';
        $relPath = 'ai-voices/'.$fileName;
        Storage::disk('public')->put($relPath, $mp3Binary);
        $this->mirrorPublicStorage($relPath);

        return [
            'ok' => true,
            'mode' => 'cloud',
            'url' => '/storage/'.$relPath,
            'provider' => 'free_bangla',
            'model' => 'bn-neural-free',
            'message' => 'বাংলা AI ভয়েস MP3 সফলভাবে তৈরি হয়েছে!',
            'latency_ms' => $latency,
        ];
    }

    /**
     * Generate a background backdrop image via OpenAI Images or Gemini when enabled by Super Admin.
     *
     * @return array{ok: bool, url: ?string, provider: string, model: string, message: string, error?: ?string, latency_ms: int}
     */
    public function generateBackdropImage(string $prompt, ?string $styleHint = null): array
    {
        if (! (bool) PlatformSetting::get('ai_image_generation_enabled', false)) {
            return [
                'ok' => false,
                'url' => null,
                'provider' => 'none',
                'model' => 'none',
                'message' => 'ক্লাউড AI ইমেজ ব্যাকড্রপ জেনারেটর বর্তমানে সুপার অ্যাডমিন থেকে বন্ধ রাখা আছে (/admin/ai থেকে চালু করুন)।',
                'latency_ms' => 0,
            ];
        }

        $openAiKey = trim((string) PlatformSetting::get('openai_api_key', ''));
        $geminiKey = trim((string) (PlatformSetting::get('gemini_api_key') ?: config('services.gemini.key', '')));
        $fullPrompt = 'High resolution photography studio background backdrop (no people, no text, clean center depth-of-field bokeh): '.$prompt
            .($styleHint ? ", style: {$styleHint}" : '');

        $started = microtime(true);

        try {
            if ($openAiKey !== '') {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(40)
                    ->withHeaders(['Authorization' => 'Bearer '.$openAiKey, 'Content-Type' => 'application/json'])
                    ->post('https://api.openai.com/v1/images/generations', [
                        'model' => 'gpt-image-1',
                        'prompt' => mb_strimwidth($fullPrompt, 0, 900, ''),
                        'size' => '1024x1024',
                    ]);

                $b64 = (string) ($resp->json('data.0.b64_json') ?? '');
                if (! $resp->successful() || $b64 === '') {
                    $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                        ->timeout(40)
                        ->withHeaders(['Authorization' => 'Bearer '.$openAiKey, 'Content-Type' => 'application/json'])
                        ->post('https://api.openai.com/v1/images/generations', [
                            'model' => 'dall-e-3',
                            'prompt' => mb_strimwidth($fullPrompt, 0, 900, ''),
                            'size' => '1024x1024',
                            'response_format' => 'b64_json',
                        ]);
                    $b64 = (string) ($resp->json('data.0.b64_json') ?? '');
                }

                $latency = (int) round((microtime(true) - $started) * 1000);
                if ($resp->successful() && $b64 !== '') {
                    $bytes = base64_decode($b64, true);
                    if ($bytes !== false) {
                        $relPath = 'ai-backdrops/'.now()->format('YmdHis').'_'.Str::random(10).'.png';
                        Storage::disk('public')->put($relPath, $bytes);
                        $this->mirrorPublicStorage($relPath);

                        return [
                            'ok' => true,
                            'url' => '/storage/'.$relPath,
                            'provider' => 'openai',
                            'model' => 'image-gen',
                            'message' => 'AI স্টুডিও ব্যাকড্রপ সফলভাবে তৈরি হয়েছে!',
                            'latency_ms' => $latency,
                        ];
                    }
                }
            }

            if ($geminiKey !== '') {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(35)
                    ->withHeaders(['x-goog-api-key' => $geminiKey])
                    ->post('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent', [
                        'contents' => [['parts' => [['text' => mb_strimwidth($fullPrompt, 0, 900, '')]]]],
                        'generationConfig' => ['responseModalities' => ['IMAGE', 'TEXT']],
                    ]);

                $latency = (int) round((microtime(true) - $started) * 1000);
                foreach ((array) $resp->json('candidates.0.content.parts', []) as $part) {
                    $b64 = (string) ($part['inlineData']['data'] ?? '');
                    if ($b64 !== '') {
                        $bytes = base64_decode($b64, true);
                        if ($bytes !== false) {
                            $relPath = 'ai-backdrops/'.now()->format('YmdHis').'_'.Str::random(10).'.png';
                            Storage::disk('public')->put($relPath, $bytes);
                            $this->mirrorPublicStorage($relPath);

                            return [
                                'ok' => true,
                                'url' => '/storage/'.$relPath,
                                'provider' => 'gemini',
                                'model' => 'gemini-2.0-flash-preview-image-generation',
                                'message' => 'Gemini AI স্টুডিও ব্যাকড্রপ তৈরি হয়েছে!',
                                'latency_ms' => $latency,
                            ];
                        }
                    }
                }

                $err = (string) ($resp->json('error.message') ?? 'HTTP '.$resp->status());

                return [
                    'ok' => false,
                    'url' => null,
                    'provider' => 'gemini',
                    'model' => 'gemini-2.0-flash-preview-image-generation',
                    'message' => 'AI ব্যাকড্রপ তৈরি করা যায়নি: '.$err,
                    'error' => $err,
                    'latency_ms' => $latency,
                ];
            }

            return [
                'ok' => false,
                'url' => null,
                'provider' => 'none',
                'model' => 'none',
                'message' => 'AI ব্যাকড্রপ জেনারেট করতে OpenAI বা Gemini API Key কনফিগার করা প্রয়োজন।',
                'latency_ms' => 0,
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'url' => null,
                'provider' => 'cloud',
                'model' => 'image',
                'message' => 'AI ব্যাকড্রপ সংযোগ ব্যর্থ: '.$e->getMessage(),
                'error' => $e->getMessage(),
                'latency_ms' => (int) round((microtime(true) - $started) * 1000),
            ];
        }
    }

    /**
     * Approximate USD cost from model ID and input/output token counts.
     */
    public function estimateCostUsd(string $model, int $inputTokens, int $outputTokens): float
    {
        if ($inputTokens <= 0 && $outputTokens <= 0) {
            return 0.0;
        }

        $m = strtolower($model);
        if (str_ends_with($m, ':free') || $m === 'smart-local') {
            return 0.0;
        }

        [$inRatePer1M, $outRatePer1M] = match (true) {
            str_contains($m, 'gemini-2.5-pro') => [1.25, 10.00],
            str_contains($m, 'gemini-2.5-flash-lite'), str_contains($m, 'gemini-2.0-flash') => [0.10, 0.40],
            str_contains($m, 'gemini') => [0.15, 0.60],
            str_contains($m, 'gpt-4o-mini'), str_contains($m, 'gpt-4.1-mini') => [0.15, 0.60],
            str_contains($m, 'gpt-4o'), str_contains($m, 'gpt-4.1') => [2.50, 10.00],
            str_contains($m, 'deepseek') => [0.27, 1.10],
            str_contains($m, 'claude') && str_contains($m, 'haiku') => [0.80, 4.00],
            str_contains($m, 'claude') => [3.00, 15.00],
            str_contains($m, 'llama'), str_contains($m, 'qwen') => [0.05, 0.08],
            default => [0.20, 0.60],
        };

        return round((($inputTokens / 1_000_000) * $inRatePer1M) + (($outputTokens / 1_000_000) * $outRatePer1M), 6);
    }

    /**
     * Execute chat request for a single resolved provider with 1 automatic transient retry.
     *
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function executeForConfig(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
    {
        if (! $cfg['configured']) {
            return $this->emptyMetricResult($cfg['provider'], $cfg['model'], 'কোনো AI API Key কনফিগার করা নেই।');
        }

        $started = microtime(true);

        try {
            $res = $this->dispatchProviderCall($cfg, $systemPrompt, $messages, $temp, $tokens);

            // One quick retry on transient rate-limit / server hiccup
            if (! $res['ok'] && preg_match('/^\[HTTP (429|500|502|503)\]/', (string) ($res['error'] ?? ''))) {
                usleep(250_000);
                $res = $this->dispatchProviderCall($cfg, $systemPrompt, $messages, $temp, $tokens);
            }

            $res['latency_ms'] = (int) round((microtime(true) - $started) * 1000);

            return $res;
        } catch (\Throwable $e) {
            Log::warning("AI provider ({$cfg['provider']}) exception: ".$e->getMessage());

            $res = $this->emptyMetricResult($cfg['provider'], $cfg['model'], 'সার্ভার সংযোগ ব্যর্থ: '.$e->getMessage());
            $res['latency_ms'] = (int) round((microtime(true) - $started) * 1000);

            return $res;
        }
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function dispatchProviderCall(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
    {
        return match ($cfg['provider']) {
            'gemini' => $this->callGemini($cfg, $systemPrompt, $messages, $temp, $tokens),
            'claude' => $this->callClaude($cfg, $systemPrompt, $messages, $temp, $tokens),
            default => $this->callOpenAiCompatible($cfg, $systemPrompt, $messages, $temp, $tokens),
        };
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function callGemini(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
    {
        $contents = [];
        foreach ($messages as $m) {
            $contents[] = [
                'role' => $m['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $m['text']]],
            ];
        }

        $payload = [
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => $temp,
                'maxOutputTokens' => $tokens,
            ],
        ];
        if (trim($systemPrompt) !== '') {
            $payload['system_instruction'] = ['parts' => [['text' => $systemPrompt]]];
        }

        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$cfg['model']}:generateContent";
        $response = Http::withOptions(['force_ip_resolve' => 'v4'])
            ->timeout(14)
            ->withHeaders(['x-goog-api-key' => $cfg['api_key']])
            ->post($url, $payload);

        if ($response->status() === 404) {
            $errBody = (string) ($response->json('error.message') ?? '');
            $fallbackModel = 'gemini-2.5-flash-lite';
            if (preg_match_all('/models\/([a-zA-Z0-9._-]+)/', $errBody, $matches)) {
                foreach ($matches[1] as $candidate) {
                    if ($candidate !== $cfg['model']) {
                        $fallbackModel = $candidate;
                        break;
                    }
                }
            }
            if ($fallbackModel !== $cfg['model']) {
                $retryUrl = "https://generativelanguage.googleapis.com/v1beta/models/{$fallbackModel}:generateContent";
                $retryResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(14)
                    ->withHeaders(['x-goog-api-key' => $cfg['api_key']])
                    ->post($retryUrl, $payload);

                if ($retryResp->successful()) {
                    $retryText = trim((string) ($retryResp->json('candidates.0.content.parts.0.text') ?? ''));
                    if ($retryText !== '') {
                        PlatformSetting::set('gemini_model', $fallbackModel, 'string');

                        return $this->geminiMetricResult($retryResp, $fallbackModel, $retryText);
                    }
                }
                $response = $retryResp;
                $cfg['model'] = $fallbackModel;
            }
        }

        if ($response->successful()) {
            $text = trim((string) ($response->json('candidates.0.content.parts.0.text') ?? ''));
            if ($text !== '') {
                return $this->geminiMetricResult($response, $cfg['model'], $text);
            }
        }

        $err = (string) ($response->json('error.message') ?? 'HTTP '.$response->status());

        return $this->emptyMetricResult('gemini', $cfg['model'], "[HTTP {$response->status()}] {$err}");
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function callClaude(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
    {
        $formatted = [];
        foreach ($messages as $m) {
            $formatted[] = [
                'role' => $m['role'] === 'assistant' ? 'assistant' : 'user',
                'content' => $m['text'],
            ];
        }

        $payload = [
            'model' => $cfg['model'],
            'max_tokens' => $tokens,
            'temperature' => min(1.0, $temp),
            'messages' => $formatted,
        ];
        if (trim($systemPrompt) !== '') {
            $payload['system'] = $systemPrompt;
        }

        $response = Http::withOptions(['force_ip_resolve' => 'v4'])
            ->timeout(14)
            ->withHeaders([
                'x-api-key' => $cfg['api_key'],
                'anthropic-version' => '2023-06-01',
                'content-type' => 'application/json',
            ])
            ->post($cfg['base_url'], $payload);

        if ($response->successful()) {
            $text = trim((string) ($response->json('content.0.text') ?? ''));
            if ($text !== '') {
                $inTok = (int) ($response->json('usage.input_tokens') ?? 0);
                $outTok = (int) ($response->json('usage.output_tokens') ?? 0);
                $totTok = $inTok + $outTok;

                return [
                    'ok' => true,
                    'text' => $text,
                    'provider' => 'claude',
                    'model' => $cfg['model'],
                    'error' => null,
                    'fallback_used' => false,
                    'input_tokens' => $inTok,
                    'output_tokens' => $outTok,
                    'total_tokens' => $totTok,
                    'estimated_cost_usd' => $this->estimateCostUsd($cfg['model'], $inTok, $outTok),
                    'latency_ms' => 0,
                ];
            }
        }

        $err = (string) ($response->json('error.message') ?? 'HTTP '.$response->status());

        return $this->emptyMetricResult('claude', $cfg['model'], "[HTTP {$response->status()}] {$err}");
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function callOpenAiCompatible(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
    {
        $formatted = $this->formatOpenAiMessages($systemPrompt, $messages);
        $endpoint = rtrim($cfg['base_url'], '/');
        if ($cfg['provider'] === 'custom') {
            if (! app(NewsArticleExtractorService::class)->isPublicHttpUrl($endpoint)) {
                return $this->emptyMetricResult('custom', $cfg['model'], 'Invalid non-public custom AI endpoint URL.');
            }
            if (! str_ends_with($endpoint, '/chat/completions')) {
                $endpoint .= '/chat/completions';
            }
        }

        $response = Http::withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => false])
            ->timeout(14)
            ->withHeaders($this->openAiHeaders($cfg))
            ->post($endpoint, [
                'model' => $cfg['model'],
                'messages' => $formatted,
                'temperature' => $temp,
                'max_tokens' => $tokens,
            ]);

        if ($response->successful()) {
            $text = trim((string) ($response->json('choices.0.message.content') ?? ''));
            if ($text !== '') {
                $inTok = (int) ($response->json('usage.prompt_tokens') ?? 0);
                $outTok = (int) ($response->json('usage.completion_tokens') ?? 0);
                $totTok = (int) ($response->json('usage.total_tokens') ?? ($inTok + $outTok));

                return [
                    'ok' => true,
                    'text' => $text,
                    'provider' => $cfg['provider'],
                    'model' => $cfg['model'],
                    'error' => null,
                    'fallback_used' => false,
                    'input_tokens' => $inTok,
                    'output_tokens' => $outTok,
                    'total_tokens' => $totTok,
                    'estimated_cost_usd' => $this->estimateCostUsd($cfg['model'], $inTok, $outTok),
                    'latency_ms' => 0,
                ];
            }
        }

        $err = (string) ($response->json('error.message') ?? $response->json('message') ?? 'HTTP '.$response->status());

        return $this->emptyMetricResult($cfg['provider'], $cfg['model'], "[HTTP {$response->status()}] {$err}");
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @param  callable(string): void  $onDelta
     * @return array<string, mixed>
     */
    private function streamGemini(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens, callable $onDelta): array
    {
        $contents = [];
        foreach ($messages as $m) {
            $contents[] = [
                'role' => $m['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $m['text']]],
            ];
        }

        $payload = [
            'contents' => $contents,
            'generationConfig' => ['temperature' => $temp, 'maxOutputTokens' => $tokens],
        ];
        if (trim($systemPrompt) !== '') {
            $payload['system_instruction'] = ['parts' => [['text' => $systemPrompt]]];
        }

        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$cfg['model']}:streamGenerateContent?alt=sse";
        $response = Http::withOptions(['force_ip_resolve' => 'v4', 'stream' => true])
            ->timeout(20)
            ->withHeaders(['x-goog-api-key' => $cfg['api_key']])
            ->post($url, $payload);

        if (! $response->successful()) {
            return $this->emptyMetricResult('gemini', $cfg['model'], '[HTTP '.$response->status().']');
        }

        $fullText = '';
        $inTok = 0;
        $outTok = 0;
        $this->consumeSseLines($response, function (string $jsonPayload) use (&$fullText, &$inTok, &$outTok, $onDelta): void {
            $decoded = json_decode($jsonPayload, true);
            if (! is_array($decoded)) {
                return;
            }
            $delta = (string) ($decoded['candidates'][0]['content']['parts'][0]['text'] ?? '');
            if ($delta !== '') {
                $fullText .= $delta;
                $onDelta($delta);
            }
            if (isset($decoded['usageMetadata']['promptTokenCount'])) {
                $inTok = (int) $decoded['usageMetadata']['promptTokenCount'];
                $outTok = (int) ($decoded['usageMetadata']['candidatesTokenCount'] ?? $outTok);
            }
        });

        $totTok = $inTok + $outTok;

        return [
            'ok' => trim($fullText) !== '',
            'text' => trim($fullText) ?: null,
            'provider' => 'gemini',
            'model' => $cfg['model'],
            'error' => null,
            'fallback_used' => false,
            'input_tokens' => $inTok,
            'output_tokens' => $outTok,
            'total_tokens' => $totTok,
            'estimated_cost_usd' => $this->estimateCostUsd($cfg['model'], $inTok, $outTok),
            'latency_ms' => 0,
        ];
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @param  callable(string): void  $onDelta
     * @return array<string, mixed>
     */
    private function streamClaude(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens, callable $onDelta): array
    {
        $formatted = array_map(fn (array $m): array => [
            'role' => $m['role'] === 'assistant' ? 'assistant' : 'user',
            'content' => $m['text'],
        ], $messages);

        $payload = [
            'model' => $cfg['model'],
            'max_tokens' => $tokens,
            'temperature' => min(1.0, $temp),
            'messages' => $formatted,
            'stream' => true,
        ];
        if (trim($systemPrompt) !== '') {
            $payload['system'] = $systemPrompt;
        }

        $response = Http::withOptions(['force_ip_resolve' => 'v4', 'stream' => true])
            ->timeout(20)
            ->withHeaders([
                'x-api-key' => $cfg['api_key'],
                'anthropic-version' => '2023-06-01',
                'content-type' => 'application/json',
            ])
            ->post($cfg['base_url'], $payload);

        if (! $response->successful()) {
            return $this->emptyMetricResult('claude', $cfg['model'], '[HTTP '.$response->status().']');
        }

        $fullText = '';
        $inTok = 0;
        $outTok = 0;
        $this->consumeSseLines($response, function (string $jsonPayload) use (&$fullText, &$inTok, &$outTok, $onDelta): void {
            $decoded = json_decode($jsonPayload, true);
            if (! is_array($decoded)) {
                return;
            }
            if (($decoded['type'] ?? '') === 'content_block_delta') {
                $delta = (string) ($decoded['delta']['text'] ?? '');
                if ($delta !== '') {
                    $fullText .= $delta;
                    $onDelta($delta);
                }
            } elseif (($decoded['type'] ?? '') === 'message_start') {
                $inTok = (int) ($decoded['message']['usage']['input_tokens'] ?? $inTok);
            } elseif (($decoded['type'] ?? '') === 'message_delta') {
                $outTok = (int) ($decoded['usage']['output_tokens'] ?? $outTok);
            }
        });

        return [
            'ok' => trim($fullText) !== '',
            'text' => trim($fullText) ?: null,
            'provider' => 'claude',
            'model' => $cfg['model'],
            'error' => null,
            'fallback_used' => false,
            'input_tokens' => $inTok,
            'output_tokens' => $outTok,
            'total_tokens' => $inTok + $outTok,
            'estimated_cost_usd' => $this->estimateCostUsd($cfg['model'], $inTok, $outTok),
            'latency_ms' => 0,
        ];
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @param  callable(string): void  $onDelta
     * @return array<string, mixed>
     */
    private function streamOpenAiCompatible(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens, callable $onDelta): array
    {
        $endpoint = rtrim($cfg['base_url'], '/');
        if ($cfg['provider'] === 'custom') {
            if (! app(NewsArticleExtractorService::class)->isPublicHttpUrl($endpoint)) {
                return $this->emptyMetricResult('custom', $cfg['model'], 'Invalid non-public custom AI endpoint URL.');
            }
            if (! str_ends_with($endpoint, '/chat/completions')) {
                $endpoint .= '/chat/completions';
            }
        }

        $response = Http::withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => false, 'stream' => true])
            ->timeout(20)
            ->withHeaders($this->openAiHeaders($cfg))
            ->post($endpoint, [
                'model' => $cfg['model'],
                'messages' => $this->formatOpenAiMessages($systemPrompt, $messages),
                'temperature' => $temp,
                'max_tokens' => $tokens,
                'stream' => true,
            ]);

        if (! $response->successful()) {
            return $this->emptyMetricResult($cfg['provider'], $cfg['model'], '[HTTP '.$response->status().']');
        }

        $fullText = '';
        $inTok = 0;
        $outTok = 0;
        $this->consumeSseLines($response, function (string $jsonPayload) use (&$fullText, &$inTok, &$outTok, $onDelta): void {
            $decoded = json_decode($jsonPayload, true);
            if (! is_array($decoded)) {
                return;
            }
            $delta = (string) ($decoded['choices'][0]['delta']['content'] ?? '');
            if ($delta !== '') {
                $fullText .= $delta;
                $onDelta($delta);
            }
            if (isset($decoded['usage']['prompt_tokens'])) {
                $inTok = (int) $decoded['usage']['prompt_tokens'];
                $outTok = (int) ($decoded['usage']['completion_tokens'] ?? $outTok);
            }
        });

        return [
            'ok' => trim($fullText) !== '',
            'text' => trim($fullText) ?: null,
            'provider' => $cfg['provider'],
            'model' => $cfg['model'],
            'error' => null,
            'fallback_used' => false,
            'input_tokens' => $inTok,
            'output_tokens' => $outTok,
            'total_tokens' => $inTok + $outTok,
            'estimated_cost_usd' => $this->estimateCostUsd($cfg['model'], $inTok, $outTok),
            'latency_ms' => 0,
        ];
    }

    /**
     * Incrementally parse SSE `data:` payloads from a PSR-7 streamed HTTP response.
     *
     * @param  callable(string): void  $onPayload
     */
    private function consumeSseLines(Response $response, callable $onPayload): void
    {
        $body = $response->toPsrResponse()->getBody();
        $buffer = '';

        while (! $body->eof()) {
            $buffer .= $body->read(1024);
            while (($nlPos = strpos($buffer, "\n")) !== false) {
                $line = trim(substr($buffer, 0, $nlPos));
                $buffer = substr($buffer, $nlPos + 1);
                if (! str_starts_with($line, 'data:')) {
                    continue;
                }
                $data = trim(substr($line, 5));
                if ($data === '' || $data === '[DONE]') {
                    continue;
                }
                $onPayload($data);
            }
        }
    }

    /**
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return list<array{role: string, content: string}>
     */
    private function formatOpenAiMessages(string $systemPrompt, array $messages): array
    {
        $formatted = [];
        if (trim($systemPrompt) !== '') {
            $formatted[] = ['role' => 'system', 'content' => $systemPrompt];
        }
        foreach ($messages as $m) {
            $formatted[] = [
                'role' => $m['role'] === 'assistant' ? 'assistant' : 'user',
                'content' => $m['text'],
            ];
        }

        return $formatted;
    }

    /**
     * @param  array{provider: string, api_key: string}  $cfg
     * @return array<string, string>
     */
    private function openAiHeaders(array $cfg): array
    {
        $headers = [
            'Authorization' => 'Bearer '.$cfg['api_key'],
            'Content-Type' => 'application/json',
        ];
        if ($cfg['provider'] === 'openrouter') {
            $headers['HTTP-Referer'] = url('/');
            $headers['X-Title'] = (string) PlatformSetting::get('site_name', 'ATRBD');
        }

        return $headers;
    }

    /**
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function geminiMetricResult(Response $response, string $model, string $text): array
    {
        $inTok = (int) ($response->json('usageMetadata.promptTokenCount') ?? 0);
        $outTok = (int) ($response->json('usageMetadata.candidatesTokenCount') ?? 0);
        $totTok = (int) ($response->json('usageMetadata.totalTokenCount') ?? ($inTok + $outTok));

        return [
            'ok' => true,
            'text' => $text,
            'provider' => 'gemini',
            'model' => $model,
            'error' => null,
            'fallback_used' => false,
            'input_tokens' => $inTok,
            'output_tokens' => $outTok,
            'total_tokens' => $totTok,
            'estimated_cost_usd' => $this->estimateCostUsd($model, $inTok, $outTok),
            'latency_ms' => 0,
        ];
    }

    /**
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string, fallback_used: bool, input_tokens: int, output_tokens: int, total_tokens: int, estimated_cost_usd: float, latency_ms: int}
     */
    private function emptyMetricResult(string $provider, string $model, string $error): array
    {
        return [
            'ok' => false,
            'text' => null,
            'provider' => $provider,
            'model' => $model,
            'error' => $error,
            'fallback_used' => false,
            'input_tokens' => 0,
            'output_tokens' => 0,
            'total_tokens' => 0,
            'estimated_cost_usd' => 0.0,
            'latency_ms' => 0,
        ];
    }

    /**
     * Mirror generated public disk file to public/storage for hosts without symlink support.
     */
    private function mirrorPublicStorage(string $relativePath): void
    {
        $src = storage_path('app/public/'.$relativePath);
        $dst = public_path('storage/'.$relativePath);
        $dstDir = dirname($dst);
        if (! is_dir($dstDir)) {
            @mkdir($dstDir, 0755, true);
        }
        if (is_file($src)) {
            @copy($src, $dst);
        }
    }
}
