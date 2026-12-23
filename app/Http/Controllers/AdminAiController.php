<?php

namespace App\Http\Controllers;

use App\Models\AiChatLog;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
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

    /**
     * Unified Super Admin AI Control Center (/admin/ai)
     */
    public function index(): Response
    {
        $savedKey = trim((string) (PlatformSetting::get('gemini_api_key') ?: config('services.gemini.key', '')));
        $maskedKey = $savedKey !== ''
            ? substr($savedKey, 0, 6).'••••••••'.substr($savedKey, -4)
            : '';

        $hasLogs = Schema::hasTable('ai_chat_logs');
        $today = now('Asia/Dhaka')->startOfDay()->utc();

        $stats = [
            'totalRequests' => $hasLogs ? AiChatLog::count() : 0,
            'todayRequests' => $hasLogs ? AiChatLog::where('created_at', '>=', $today)->count() : 0,
            'geminiRequests' => $hasLogs ? AiChatLog::where('engine', 'gemini')->count() : 0,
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
            'aiConfig' => [
                'ai_assistant_enabled' => (bool) PlatformSetting::get('ai_assistant_enabled', true),
                'ai_chat_widget_enabled' => (bool) PlatformSetting::get('ai_chat_widget_enabled', true),
                'ai_studio_page_enabled' => (bool) PlatformSetting::get('ai_studio_page_enabled', true),
                'ai_caption_generator_enabled' => (bool) PlatformSetting::get('ai_caption_generator_enabled', true),
                'ai_news_headline_enabled' => (bool) PlatformSetting::get('ai_news_headline_enabled', true),
                'enable_ai_bg_removal' => (bool) PlatformSetting::get('enable_ai_bg_removal', true),
                'ai_auto_center_enabled' => (bool) PlatformSetting::get('ai_auto_center_enabled', true),
                'has_gemini_key' => $savedKey !== '',
                'masked_gemini_key' => $maskedKey,
                'gemini_model' => (string) PlatformSetting::get('gemini_model', config('services.gemini.model', 'gemini-2.5-flash')),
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
     * Save all unified AI Control Center settings
     */
    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ai_assistant_enabled' => ['required', 'boolean'],
            'ai_chat_widget_enabled' => ['required', 'boolean'],
            'ai_studio_page_enabled' => ['required', 'boolean'],
            'ai_caption_generator_enabled' => ['required', 'boolean'],
            'ai_news_headline_enabled' => ['required', 'boolean'],
            'enable_ai_bg_removal' => ['required', 'boolean'],
            'ai_auto_center_enabled' => ['required', 'boolean'],
            'gemini_api_key' => ['nullable', 'string', 'max:255'],
            'clear_gemini_key' => ['nullable', 'boolean'],
            'gemini_model' => ['required', 'string', 'in:gemini-2.5-flash,gemini-2.5-pro,gemini-2.0-flash,gemini-2.0-flash-lite'],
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

        if ($request->boolean('clear_gemini_key')) {
            PlatformSetting::set('gemini_api_key', '', 'string');
        } elseif (! empty($validated['gemini_api_key'])) {
            PlatformSetting::set('gemini_api_key', trim((string) $validated['gemini_api_key']), 'string');
        }

        PlatformSetting::set('gemini_model', (string) $validated['gemini_model'], 'string');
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

        return back()->with('success', 'ATRBD AI কন্ট্রোল সেন্টারের সব সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * 1-Click Live Gemini API Connection Test
     */
    public function testConnection(Request $request): RedirectResponse
    {
        $inputKey = trim((string) $request->input('gemini_api_key', ''));
        $apiKey = $inputKey !== ''
            ? $inputKey
            : trim((string) (PlatformSetting::get('gemini_api_key') ?: config('services.gemini.key', '')));

        $model = trim((string) ($request->input('gemini_model') ?: PlatformSetting::get('gemini_model', 'gemini-2.5-flash')));

        if ($apiKey === '') {
            PlatformSetting::set('ai_last_test_status', 'failed', 'string');
            PlatformSetting::set('ai_last_test_message', 'কোনো Gemini API Key সেট করা নেই (লোকাল স্মার্ট ইঞ্জিন চালু আছে)।', 'string');
            PlatformSetting::set('ai_last_test_at', now('Asia/Dhaka')->format('d M Y, h:i A'), 'string');

            return back()->with('error', 'Gemini API Key ফাঁকা আছে! আগে API Key দিয়ে সেভ বা টেস্ট করুন।');
        }

        try {
            $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
            $response = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->post($url, [
                    'contents' => [
                        [
                            'role' => 'user',
                            'parts' => [['text' => 'Say "ATRBD AI কানেক্টেড!" in 4 words only.']],
                        ],
                    ],
                    'generationConfig' => [
                        'maxOutputTokens' => 40,
                    ],
                ]);

            $nowStr = now('Asia/Dhaka')->format('d M Y, h:i A');

            if ($response->successful()) {
                $reply = trim((string) ($response->json('candidates.0.content.parts.0.text') ?? 'OK'));
                $msg = "Gemini ({$model}) সক্রিয় আছে! রেসপন্স: {$reply}";
                PlatformSetting::set('ai_last_test_status', 'connected', 'string');
                PlatformSetting::set('ai_last_test_message', $msg, 'string');
                PlatformSetting::set('ai_last_test_at', $nowStr, 'string');

                return back()->with('success', '✅ '.$msg);
            }

            $errMsg = (string) ($response->json('error.message') ?? 'HTTP '.$response->status());
            $msg = "Gemini API ব্যর্থ [HTTP {$response->status()}]: {$errMsg}";
            PlatformSetting::set('ai_last_test_status', 'failed', 'string');
            PlatformSetting::set('ai_last_test_message', $msg, 'string');
            PlatformSetting::set('ai_last_test_at', $nowStr, 'string');

            return back()->with('error', '❌ '.$msg);
        } catch (\Throwable $e) {
            $msg = 'সার্ভার সংযোগ ব্যর্থ: '.$e->getMessage();
            PlatformSetting::set('ai_last_test_status', 'failed', 'string');
            PlatformSetting::set('ai_last_test_message', $msg, 'string');
            PlatformSetting::set('ai_last_test_at', now('Asia/Dhaka')->format('d M Y, h:i A'), 'string');

            return back()->with('error', '❌ '.$msg);
        }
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
