<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AiProviderService
{
    public const PROVIDERS = [
        'gemini' => [
            'name' => 'Google Gemini',
            'label_bn' => 'Google Gemini (ফ্রি টিয়ার)',
            'default_model' => 'gemini-3.5-flash-lite',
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
     * Resolve effective provider configuration (optionally overriding values for live testing).
     *
     * @param  array<string, mixed>|null  $override
     * @return array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}
     */
    public function activeConfig(?array $override = null): array
    {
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
     * Execute a multi-turn AI chat completion across any configured provider.
     *
     * @param  array<int, array{role: string, text: string}>  $messages
     * @param  array<string, mixed>|null  $override
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
     */
    public function chat(
        string $systemPrompt,
        array $messages,
        ?float $temperature = null,
        ?int $maxTokens = null,
        ?array $override = null,
    ): array {
        $cfg = $this->activeConfig($override);
        $temp = $temperature ?? max(0.0, min(1.5, (float) PlatformSetting::get('ai_temperature', '0.7')));
        $tokens = $maxTokens ?? max(120, min(2048, (int) PlatformSetting::get('ai_max_tokens', 512)));

        $primaryResult = $this->executeForConfig($cfg, $systemPrompt, $messages, $temp, $tokens);
        if ($primaryResult['ok'] || $override !== null) {
            return $primaryResult;
        }

        // Auto-Failover to Backup AI Provider if configured & distinct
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
                    return $backupResult;
                }
            }
        }

        return $primaryResult;
    }

    /**
     * Execute chat request for a single resolved provider configuration.
     *
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
     */
    private function executeForConfig(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
    {
        if (! $cfg['configured']) {
            return [
                'ok' => false,
                'text' => null,
                'provider' => $cfg['provider'],
                'model' => $cfg['model'],
                'error' => 'কোনো AI API Key কনফিগার করা নেই।',
            ];
        }

        try {
            return match ($cfg['provider']) {
                'gemini' => $this->callGemini($cfg, $systemPrompt, $messages, $temp, $tokens),
                'claude' => $this->callClaude($cfg, $systemPrompt, $messages, $temp, $tokens),
                default => $this->callOpenAiCompatible($cfg, $systemPrompt, $messages, $temp, $tokens),
            };
        } catch (\Throwable $e) {
            Log::warning("AI provider ({$cfg['provider']}) exception: ".$e->getMessage());

            return [
                'ok' => false,
                'text' => null,
                'provider' => $cfg['provider'],
                'model' => $cfg['model'],
                'error' => 'সার্ভার সংযোগ ব্যর্থ: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Convenience wrapper for single-turn text generation (caption, headline, summary).
     *
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
     */
    public function generateText(string $prompt, ?int $maxTokens = 600, string $systemPrompt = ''): array
    {
        return $this->chat(
            systemPrompt: $systemPrompt,
            messages: [['role' => 'user', 'text' => $prompt]],
            temperature: 0.75,
            maxTokens: $maxTokens,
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
                'message' => "{$cfg['name']} ({$cfg['model']}) সক্রিয় আছে! রেসপন্স: {$res['text']}",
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
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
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

        // If Google deprecated the selected model (HTTP 404), auto-retry with Google's suggested model or gemini-3.5-flash-lite
        if ($response->status() === 404) {
            $errBody = (string) ($response->json('error.message') ?? '');
            $fallbackModel = 'gemini-3.5-flash-lite';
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

                        return ['ok' => true, 'text' => $retryText, 'provider' => 'gemini', 'model' => $fallbackModel, 'error' => null];
                    }
                }
                $response = $retryResp;
                $cfg['model'] = $fallbackModel;
            }
        }

        if ($response->successful()) {
            $text = trim((string) ($response->json('candidates.0.content.parts.0.text') ?? ''));
            if ($text !== '') {
                return ['ok' => true, 'text' => $text, 'provider' => 'gemini', 'model' => $cfg['model'], 'error' => null];
            }
        }

        $err = (string) ($response->json('error.message') ?? 'HTTP '.$response->status());

        return ['ok' => false, 'text' => null, 'provider' => 'gemini', 'model' => $cfg['model'], 'error' => "[HTTP {$response->status()}] {$err}"];
    }

    /**
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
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
                return ['ok' => true, 'text' => $text, 'provider' => 'claude', 'model' => $cfg['model'], 'error' => null];
            }
        }

        $err = (string) ($response->json('error.message') ?? 'HTTP '.$response->status());

        return ['ok' => false, 'text' => null, 'provider' => 'claude', 'model' => $cfg['model'], 'error' => "[HTTP {$response->status()}] {$err}"];
    }

    /**
     * OpenAI, Groq, OpenRouter, DeepSeek & Custom OpenAI-Compatible endpoints.
     *
     * @param  array{provider: string, name: string, api_key: string, model: string, base_url: string, configured: bool}  $cfg
     * @param  array<int, array{role: string, text: string}>  $messages
     * @return array{ok: bool, text: ?string, provider: string, model: string, error: ?string}
     */
    private function callOpenAiCompatible(array $cfg, string $systemPrompt, array $messages, float $temp, int $tokens): array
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

        $endpoint = rtrim($cfg['base_url'], '/');
        if ($cfg['provider'] === 'custom') {
            if (! app(NewsArticleExtractorService::class)->isPublicHttpUrl($endpoint)) {
                return ['ok' => false, 'text' => null, 'provider' => 'custom', 'model' => $cfg['model'], 'error' => 'Invalid non-public custom AI endpoint URL.'];
            }
            if (! str_ends_with($endpoint, '/chat/completions')) {
                $endpoint .= '/chat/completions';
            }
        }

        $headers = [
            'Authorization' => 'Bearer '.$cfg['api_key'],
            'Content-Type' => 'application/json',
        ];
        if ($cfg['provider'] === 'openrouter') {
            $headers['HTTP-Referer'] = url('/');
            $headers['X-Title'] = (string) PlatformSetting::get('site_name', 'ATRBD');
        }

        $response = Http::withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => false])
            ->timeout(14)
            ->withHeaders($headers)
            ->post($endpoint, [
                'model' => $cfg['model'],
                'messages' => $formatted,
                'temperature' => $temp,
                'max_tokens' => $tokens,
            ]);

        if ($response->successful()) {
            $text = trim((string) ($response->json('choices.0.message.content') ?? ''));
            if ($text !== '') {
                return ['ok' => true, 'text' => $text, 'provider' => $cfg['provider'], 'model' => $cfg['model'], 'error' => null];
            }
        }

        $err = (string) ($response->json('error.message') ?? $response->json('message') ?? 'HTTP '.$response->status());

        return ['ok' => false, 'text' => null, 'provider' => $cfg['provider'], 'model' => $cfg['model'], 'error' => "[HTTP {$response->status()}] {$err}"];
    }
}
