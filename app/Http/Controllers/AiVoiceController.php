<?php

namespace App\Http\Controllers;

use App\Models\AiVoiceGeneration;
use App\Models\PlatformSetting;
use App\Services\AiProviderService;
use App\Services\DatabaseAutoHealService;
use App\Services\NewsArticleExtractorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AiVoiceController extends Controller
{
    public function index(): Response|RedirectResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $user = Auth::user();
        $isAdmin = (bool) $user?->isAdmin();

        if (! (bool) PlatformSetting::get('ai_voice_studio_enabled', true) && ! $isAdmin) {
            return redirect()->route('home')->with('error', 'বাংলা AI ভয়েস স্টুডিও বর্তমানে বন্ধ রয়েছে।');
        }

        if ((bool) PlatformSetting::get('ai_voice_require_login', false) && ! $user) {
            return redirect()->route('login')->with('login_required_notice', 'বাংলা AI ভয়েস স্টুডিও ব্যবহার করতে অনুগ্রহ করে ফ্রি লগইন করুন।');
        }

        $isPro = $user ? ($user->isAdmin() || $user->hasActiveProSubscription()) : false;
        $maxChars = $isPro
            ? (int) PlatformSetting::get('ai_voice_max_chars_pro', 3000)
            : (int) PlatformSetting::get('ai_voice_max_chars_free', 600);
        $dailyLimit = $isPro
            ? (int) PlatformSetting::get('ai_voice_daily_limit_pro', 100)
            : (int) PlatformSetting::get('ai_voice_daily_limit_free', 10);

        $todayUsed = ($user && Schema::hasTable('ai_voice_generations'))
            ? AiVoiceGeneration::where('user_id', $user->id)->whereDate('created_at', today())->where('status', 'success')->count()
            : 0;

        $history = ($user && Schema::hasTable('ai_voice_generations'))
            ? AiVoiceGeneration::where('user_id', $user->id)
                ->latest()
                ->take(20)
                ->get()
                ->map(fn (AiVoiceGeneration $v) => [
                    'id' => $v->id,
                    'title' => $v->title,
                    'script_text' => $v->script_text,
                    'char_count' => $v->char_count,
                    'voice_preset' => $v->voice_preset,
                    'provider' => $v->provider,
                    'audio_url' => $v->audio_url,
                    'duration_sec' => $v->duration_sec,
                    'status' => $v->status,
                    'created_at' => $v->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
            : collect();

        return Inertia::render('Tools/AiVoiceStudio', [
            'voiceConfig' => [
                'enabled' => (bool) PlatformSetting::get('ai_voice_studio_enabled', true),
                'require_pro' => (bool) PlatformSetting::get('ai_voice_require_pro', false),
                'has_pro' => $isPro,
                'max_chars' => $maxChars,
                'daily_limit' => $dailyLimit,
                'today_used' => $todayUsed,
                'free_engine_enabled' => (bool) PlatformSetting::get('ai_voice_free_engine_enabled', true),
                'tts_provider' => (string) PlatformSetting::get('ai_tts_provider', 'auto'),
            ],
            'history' => $history,
        ]);
    }

    public function generate(Request $request, AiProviderService $ai): JsonResponse
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $user = Auth::user();
        $isAdmin = (bool) $user?->isAdmin();

        if (! (bool) PlatformSetting::get('ai_voice_studio_enabled', true) && ! $isAdmin) {
            return response()->json(['ok' => false, 'message' => 'AI ভয়েস স্টুডিও বর্তমানে বন্ধ রয়েছে।'], 403);
        }

        $isPro = $user ? ($user->isAdmin() || $user->hasActiveProSubscription()) : false;
        if ((bool) PlatformSetting::get('ai_voice_require_pro', false) && ! $isPro) {
            return response()->json(['ok' => false, 'message' => 'বাংলা AI ভয়েস স্টুডিও শুধুমাত্র PRO সাবস্ক্রাইবারদের জন্য।'], 403);
        }

        $maxChars = $isPro
            ? (int) PlatformSetting::get('ai_voice_max_chars_pro', 3000)
            : (int) PlatformSetting::get('ai_voice_max_chars_free', 600);

        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:180'],
            'script_text' => ['required', 'string', 'min:6', 'max:'.max(200, $maxChars)],
            'voice_preset' => ['nullable', 'string', 'max:80'],
        ]);

        $dailyLimit = $isPro
            ? (int) PlatformSetting::get('ai_voice_daily_limit_pro', 100)
            : (int) PlatformSetting::get('ai_voice_daily_limit_free', 10);

        if ($user && $dailyLimit > 0 && ! $isAdmin) {
            $used = AiVoiceGeneration::where('user_id', $user->id)
                ->whereDate('created_at', today())
                ->where('status', 'success')
                ->count();
            if ($used >= $dailyLimit) {
                return response()->json(['ok' => false, 'message' => "আজকের দৈনিক লিমিট ({$dailyLimit}টি ভয়েস) পূর্ণ হয়েছে।"], 429);
            }
        }

        $script = trim($validated['script_text']);
        $preset = trim((string) ($validated['voice_preset'] ?? 'সংবাদ পাঠক (পুরুষ)'));
        $title = trim((string) ($validated['title'] ?? '')) ?: mb_substr($script, 0, 70);

        $res = $ai->synthesizeSpeech($script, $preset);

        $wordCount = max(1, count(preg_split('/\s+/u', $script) ?: []));
        $estDuration = max(3, (int) round($wordCount / 2.4));

        $record = AiVoiceGeneration::create([
            'user_id' => $user?->id,
            'title' => mb_substr($title, 0, 180),
            'script_text' => $script,
            'char_count' => mb_strlen($script),
            'voice_preset' => $preset,
            'provider' => (string) ($res['provider'] ?? 'free_bangla'),
            'model' => (string) ($res['model'] ?? ''),
            'audio_url' => $res['url'] ?? null,
            'duration_sec' => $estDuration,
            'status' => $res['ok'] ? 'success' : 'failed',
            'error_message' => $res['ok'] ? null : mb_substr((string) ($res['message'] ?? ''), 0, 480),
        ]);

        if (! $res['ok']) {
            return response()->json([
                'ok' => false,
                'mode' => $res['mode'] ?? 'browser',
                'message' => $res['message'] ?? 'অডিও তৈরি করা যায়নি।',
            ], 422);
        }

        return response()->json([
            'ok' => true,
            'message' => $res['message'],
            'item' => [
                'id' => $record->id,
                'title' => $record->title,
                'script_text' => $record->script_text,
                'char_count' => $record->char_count,
                'voice_preset' => $record->voice_preset,
                'provider' => $record->provider,
                'audio_url' => $record->audio_url,
                'duration_sec' => $record->duration_sec,
                'status' => $record->status,
                'created_at' => $record->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ],
        ]);
    }

    public function extractFromUrl(Request $request, NewsArticleExtractorService $extractor): JsonResponse
    {
        $validated = $request->validate([
            'url' => ['required', 'url', 'max:600'],
        ]);

        $data = $extractor->extract($validated['url']);
        $title = trim((string) ($data['title'] ?? ''));
        $summary = trim((string) ($data['summary'] ?? ''));

        if ($title === '' && $summary === '') {
            return response()->json(['ok' => false, 'message' => 'এই লিংক থেকে নিউজ টেক্সট পাওয়া যায়নি।'], 422);
        }

        $script = trim($title.($summary !== '' ? "।\n".$summary : ''));

        return response()->json([
            'ok' => true,
            'title' => $title,
            'script' => mb_substr($script, 0, 1200),
        ]);
    }

    public function generateReelScript(Request $request, AiProviderService $ai): JsonResponse
    {
        $validated = $request->validate([
            'topic' => ['required', 'string', 'min:4', 'max:500'],
            'tone' => ['nullable', 'string', 'max:60'],
        ]);

        $tone = trim((string) ($validated['tone'] ?? 'সংবাদ পাঠ'));
        $prompt = "নিচের বিষয়টি নিয়ে ৩০–৪৫ সেকেন্ডের একটি আকর্ষণীয় বাংলা নিউজ রিলস/শর্টস ভয়েসওভার স্ক্রিপ্ট লেখো (টোন: {$tone})। "
            ."কোনো হেডিং, ব্র্যাকেট বা নির্দেশনা দিও না—শুধু সরাসরি পড়ার মতো প্রাকৃতিক বাংলা বাক্যে ১০০–১৪০ শব্দের স্ক্রিপ্ট দাও।\n\nবিষয়: {$validated['topic']}";

        $reply = $ai->chat(
            [
                ['role' => 'system', 'content' => 'তুমি বাংলাদেশের একজন দক্ষ টিভি নিউজ স্ক্রিপ্ট রাইটার।'],
                ['role' => 'user', 'content' => $prompt],
            ],
            'copy'
        );

        if (! $reply['ok'] || trim((string) $reply['reply']) === '') {
            return response()->json([
                'ok' => false,
                'message' => $reply['error'] ?: 'AI স্ক্রিপ্ট তৈরি করা যায়নি।',
            ], 422);
        }

        return response()->json([
            'ok' => true,
            'script' => trim((string) $reply['reply']),
        ]);
    }

    public function destroy(int $id): RedirectResponse
    {
        $row = AiVoiceGeneration::where('user_id', Auth::id())->findOrFail($id);
        $row->delete();

        return back()->with('success', 'অডিও রেকর্ডটি মুছে ফেলা হয়েছে।');
    }
}
