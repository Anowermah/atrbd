<?php

namespace App\Http\Controllers;

use App\Models\AiChatLog;
use App\Models\PlatformSetting;
use App\Services\AiProviderService;
use App\Services\NewsArticleExtractorService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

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
     * Unified Super Admin AI Control Center (/admin/ai)
     */
    public function index(AiProviderService $aiService): Response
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
        ];

        $providerStatus = [];
        foreach ($keyMap as $prov => $k) {
            $providerStatus[$prov] = [
                'has_key' => $k !== '',
                'masked_key' => $this->maskKey($k),
            ];
        }

        $hasLogs = Schema::hasTable('ai_chat_logs');
        $today = now('Asia/Dhaka')->startOfDay()->utc();

        $stats = [
            'totalRequests' => $hasLogs ? AiChatLog::count() : 0,
            'todayRequests' => $hasLogs ? AiChatLog::where('created_at', '>=', $today)->count() : 0,
            'apiRequests' => $hasLogs ? AiChatLog::where('engine', '!=', 'local')->count() : 0,
            'localRequests' => $hasLogs ? AiChatLog::where('engine', 'local')->count() : 0,
            'captionRequests' => $hasLogs ? AiChatLog::where('mode', 'caption')->count() : 0,
            'headlineRequests' => $hasLogs ? AiChatLog::where('mode', 'headline')->count() : 0,
        ];

        $logs = $hasLogs
            ? AiChatLog::with('user:id,name,email')
                ->latest()
                ->limit(40)
                ->get()
                ->map(fn (AiChatLog $l) => [
                    'id' => $l->id,
                    'mode' => $l->mode,
                    'prompt' => $l->prompt,
                    'reply_preview' => $l->reply_preview,
                    'engine' => $l->engine,
                    'model' => $l->model,
                    'matched_count' => $l->matched_count,
                    'ip_address' => $l->ip_address,
                    'user' => $l->user ? ['name' => $l->user->name, 'email' => $l->user->email] : null,
                    'created_at' => $l->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
            : [];

        return Inertia::render('Admin/AiCenter', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'stats' => $stats,
            'logs' => $logs,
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
                'ai_assistant_enabled' => (bool) PlatformSetting::get('ai_assistant_enabled', true),
                'ai_chat_widget_enabled' => (bool) PlatformSetting::get('ai_chat_widget_enabled', true),
                'ai_studio_page_enabled' => (bool) PlatformSetting::get('ai_studio_page_enabled', true),
                'ai_caption_generator_enabled' => (bool) PlatformSetting::get('ai_caption_generator_enabled', true),
                'ai_news_headline_enabled' => (bool) PlatformSetting::get('ai_news_headline_enabled', true),
                'enable_ai_bg_removal' => (bool) PlatformSetting::get('enable_ai_bg_removal', true),
                'ai_auto_center_enabled' => (bool) PlatformSetting::get('ai_auto_center_enabled', true),
                'gemini_model' => (string) PlatformSetting::get('gemini_model', 'gemini-3.5-flash-lite'),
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
     * Save all unified AI Control Center settings (Multi-Provider + Switches + Knowledge Base)
     */
    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ai_provider' => ['required', 'in:gemini,openai,groq,openrouter,deepseek,claude,custom,local'],
            'ai_fallback_provider' => ['nullable', 'in:none,gemini,openai,groq,openrouter,deepseek,claude,custom'],
            'ai_assistant_enabled' => ['required', 'boolean'],
            'ai_chat_widget_enabled' => ['required', 'boolean'],
            'ai_studio_page_enabled' => ['required', 'boolean'],
            'ai_caption_generator_enabled' => ['required', 'boolean'],
            'ai_news_headline_enabled' => ['required', 'boolean'],
            'enable_ai_bg_removal' => ['required', 'boolean'],
            'ai_auto_center_enabled' => ['required', 'boolean'],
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

        $customUrl = trim((string) ($validated['ai_custom_base_url'] ?? ''));
        if ($customUrl !== '' && ! app(NewsArticleExtractorService::class)->isPublicHttpUrl($customUrl)) {
            return back()->withErrors(['ai_custom_base_url' => 'কাস্টম AI বেস URL অবশ্যই পাবলিক HTTP/HTTPS হতে হবে।']);
        }

        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();

        PlatformSetting::set('ai_provider', (string) $validated['ai_provider'], 'string');
        PlatformSetting::set('ai_fallback_provider', (string) ($validated['ai_fallback_provider'] ?? 'none'), 'string');

        $booleans = [
            'ai_assistant_enabled',
            'ai_chat_widget_enabled',
            'ai_studio_page_enabled',
            'ai_caption_generator_enabled',
            'ai_news_headline_enabled',
            'enable_ai_bg_removal',
            'ai_auto_center_enabled',
        ];
        foreach ($booleans as $key) {
            PlatformSetting::set($key, (bool) $validated[$key], 'boolean');
        }

        $apiKeys = [
            'gemini' => 'gemini_api_key',
            'openai' => 'openai_api_key',
            'groq' => 'groq_api_key',
            'openrouter' => 'openrouter_api_key',
            'deepseek' => 'deepseek_api_key',
            'claude' => 'claude_api_key',
            'custom' => 'ai_custom_api_key',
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
        ];
        if ($isSuperAdmin) {
            $modelFields[] = 'ai_custom_base_url';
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
     * 1-Click Live Connection Test for ANY AI Provider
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
     * Clear AI Chat Logs (Super Admin only)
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
