<?php

namespace App\Http\Controllers;

use App\Models\AiVoiceGeneration;
use App\Models\PlatformSetting;
use App\Services\AiProviderService;
use App\Services\DatabaseAutoHealService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminAiVoiceController extends Controller implements HasMiddleware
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
                    abort(403, 'সুপার অ্যাডমিন আপনাকে বাংলা AI ভয়েস কন্ট্রোল সেন্টারের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(): Response
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $logs = Schema::hasTable('ai_voice_generations')
            ? AiVoiceGeneration::with('user:id,name,email')->latest()->take(60)->get()->map(fn (AiVoiceGeneration $v) => [
                'id' => $v->id,
                'user_name' => $v->user?->name ?: 'গেস্ট ভিজিটর',
                'title' => $v->title,
                'char_count' => $v->char_count,
                'voice_preset' => $v->voice_preset,
                'provider' => $v->provider,
                'audio_url' => $v->audio_url,
                'duration_sec' => $v->duration_sec,
                'status' => $v->status,
                'error_message' => $v->error_message,
                'created_at' => $v->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ])
            : collect();

        $stats = [
            'total' => Schema::hasTable('ai_voice_generations') ? AiVoiceGeneration::where('status', 'success')->count() : 0,
            'today' => Schema::hasTable('ai_voice_generations') ? AiVoiceGeneration::where('status', 'success')->whereDate('created_at', today())->count() : 0,
            'totalChars' => Schema::hasTable('ai_voice_generations') ? (int) AiVoiceGeneration::where('status', 'success')->sum('char_count') : 0,
            'failed' => Schema::hasTable('ai_voice_generations') ? AiVoiceGeneration::where('status', 'failed')->count() : 0,
        ];

        return Inertia::render('Admin/AiVoiceControl', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'settings' => [
                'ai_voice_studio_enabled' => (bool) PlatformSetting::get('ai_voice_studio_enabled', true),
                'ai_voice_require_login' => (bool) PlatformSetting::get('ai_voice_require_login', false),
                'ai_voice_require_pro' => (bool) PlatformSetting::get('ai_voice_require_pro', false),
                'ai_voice_free_engine_enabled' => (bool) PlatformSetting::get('ai_voice_free_engine_enabled', true),
                'social_reels_ai_voice_enabled' => (bool) PlatformSetting::get('social_reels_ai_voice_enabled', true),
                'ai_tts_provider' => (string) PlatformSetting::get('ai_tts_provider', 'auto'),
                'ai_tts_model' => (string) PlatformSetting::get('ai_tts_model', 'tts-1'),
                'ai_tts_voice' => (string) PlatformSetting::get('ai_tts_voice', 'nova'),
                'ai_tts_custom_url' => (string) PlatformSetting::get('ai_tts_custom_url', ''),
                'has_tts_api_key' => trim((string) PlatformSetting::get('ai_tts_api_key', '')) !== '',
                'has_openai_key' => trim((string) PlatformSetting::get('openai_api_key', '')) !== '',
                'ai_voice_max_chars_free' => (int) PlatformSetting::get('ai_voice_max_chars_free', 600),
                'ai_voice_max_chars_pro' => (int) PlatformSetting::get('ai_voice_max_chars_pro', 3000),
                'ai_voice_daily_limit_free' => (int) PlatformSetting::get('ai_voice_daily_limit_free', 10),
                'ai_voice_daily_limit_pro' => (int) PlatformSetting::get('ai_voice_daily_limit_pro', 100),
            ],
            'stats' => $stats,
            'logs' => $logs,
        ]);
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ai_voice_studio_enabled' => ['required', 'boolean'],
            'ai_voice_require_login' => ['required', 'boolean'],
            'ai_voice_require_pro' => ['required', 'boolean'],
            'ai_voice_free_engine_enabled' => ['required', 'boolean'],
            'social_reels_ai_voice_enabled' => ['required', 'boolean'],
            'ai_tts_provider' => ['required', 'in:auto,free_bangla,openai,elevenlabs,custom,browser'],
            'ai_tts_api_key' => ['nullable', 'string', 'max:255'],
            'ai_tts_model' => ['nullable', 'string', 'max:100'],
            'ai_tts_voice' => ['nullable', 'string', 'max:100'],
            'ai_tts_custom_url' => ['nullable', 'string', 'max:400'],
            'ai_voice_max_chars_free' => ['required', 'integer', 'min:100', 'max:5000'],
            'ai_voice_max_chars_pro' => ['required', 'integer', 'min:200', 'max:10000'],
            'ai_voice_daily_limit_free' => ['required', 'integer', 'min:0', 'max:500'],
            'ai_voice_daily_limit_pro' => ['required', 'integer', 'min:0', 'max:5000'],
        ]);

        PlatformSetting::set('ai_voice_studio_enabled', (bool) $validated['ai_voice_studio_enabled'], 'boolean');
        PlatformSetting::set('ai_voice_require_login', (bool) $validated['ai_voice_require_login'], 'boolean');
        PlatformSetting::set('ai_voice_require_pro', (bool) $validated['ai_voice_require_pro'], 'boolean');
        PlatformSetting::set('ai_voice_free_engine_enabled', (bool) $validated['ai_voice_free_engine_enabled'], 'boolean');
        PlatformSetting::set('social_reels_ai_voice_enabled', (bool) $validated['social_reels_ai_voice_enabled'], 'boolean');
        PlatformSetting::set('ai_tts_provider', $validated['ai_tts_provider'], 'string');
        if ($request->filled('ai_tts_api_key')) {
            PlatformSetting::set('ai_tts_api_key', trim((string) $validated['ai_tts_api_key']), 'string');
        }
        PlatformSetting::set('ai_tts_model', trim((string) ($validated['ai_tts_model'] ?? 'tts-1')) ?: 'tts-1', 'string');
        PlatformSetting::set('ai_tts_voice', trim((string) ($validated['ai_tts_voice'] ?? 'nova')) ?: 'nova', 'string');
        PlatformSetting::set('ai_tts_custom_url', trim((string) ($validated['ai_tts_custom_url'] ?? '')), 'string');
        PlatformSetting::set('ai_voice_max_chars_free', (int) $validated['ai_voice_max_chars_free'], 'integer');
        PlatformSetting::set('ai_voice_max_chars_pro', (int) $validated['ai_voice_max_chars_pro'], 'integer');
        PlatformSetting::set('ai_voice_daily_limit_free', (int) $validated['ai_voice_daily_limit_free'], 'integer');
        PlatformSetting::set('ai_voice_daily_limit_pro', (int) $validated['ai_voice_daily_limit_pro'], 'integer');
        PlatformSetting::clearCache();

        return back()->with('success', 'বাংলা AI ভয়েস স্টুডিও সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    public function testVoice(AiProviderService $ai): JsonResponse
    {
        $sample = 'আসসালামু আলাইকুম। এটি ATRBD বাংলা AI ভয়েস স্টুডিওর লাইভ অডিও টেস্ট।';

        return response()->json($ai->synthesizeSpeech($sample, 'সংবাদ পাঠক (পুরুষ)'));
    }

    public function destroyLog(int $id): RedirectResponse
    {
        AiVoiceGeneration::where('id', $id)->delete();

        return back()->with('success', 'ভয়েস লগটি মুছে ফেলা হয়েছে।');
    }
}
