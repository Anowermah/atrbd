<?php

namespace App\Http\Controllers;

use App\Models\BotCardLog;
use App\Models\BotConnection;
use App\Models\PlatformSetting;
use App\Services\DatabaseAutoHealService;
use App\Services\TelegramBotService;
use App\Services\WhatsAppBotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminBotController extends Controller implements HasMiddleware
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
                    abort(403, 'সুপার অ্যাডমিন আপনাকে বট কন্ট্রোল সেন্টারের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(Request $request, TelegramBotService $telegram, WhatsAppBotService $whatsapp): Response
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $platformFilter = (string) $request->query('platform', 'all');
        $logsQuery = Schema::hasTable('bot_card_logs')
            ? BotCardLog::with('user:id,name,email')->latest()
            : null;
        if ($logsQuery && in_array($platformFilter, ['telegram', 'whatsapp'], true)) {
            $logsQuery->where('platform', $platformFilter);
        }

        $logs = $logsQuery
            ? $logsQuery->take(60)->get()->map(fn (BotCardLog $l) => [
                'id' => $l->id,
                'platform' => $l->platform,
                'sender_id' => $l->sender_id,
                'sender_name' => $l->sender_name,
                'user_name' => $l->user?->name ?: 'গেস্ট ইউজার',
                'input_type' => $l->input_type,
                'headline' => $l->headline,
                'style' => $l->style,
                'card_url' => $l->card_url,
                'posted_to_facebook' => (bool) $l->posted_to_facebook,
                'status' => $l->status,
                'error_message' => $l->error_message,
                'created_at' => $l->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ])
            : collect();

        $connections = Schema::hasTable('bot_connections')
            ? BotConnection::with('user:id,name,email')->latest('last_interaction_at')->take(80)->get()->map(fn (BotConnection $c) => [
                'id' => $c->id,
                'user_name' => $c->user?->name ?: 'User #'.$c->user_id,
                'user_email' => $c->user?->email ?: '',
                'telegram_chat_id' => $c->telegram_chat_id,
                'telegram_username' => $c->telegram_username,
                'whatsapp_phone' => $c->whatsapp_phone,
                'brand_name' => $c->brand_name,
                'default_style' => $c->default_style,
                'cards_generated_count' => (int) $c->cards_generated_count,
                'is_blocked' => (bool) $c->is_blocked,
                'last_interaction_at' => $c->last_interaction_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ])
            : collect();

        $stats = [
            'totalCards' => Schema::hasTable('bot_card_logs') ? BotCardLog::where('status', 'success')->count() : 0,
            'todayCards' => Schema::hasTable('bot_card_logs') ? BotCardLog::where('status', 'success')->whereDate('created_at', today())->count() : 0,
            'telegramCards' => Schema::hasTable('bot_card_logs') ? BotCardLog::where('platform', 'telegram')->where('status', 'success')->count() : 0,
            'whatsappCards' => Schema::hasTable('bot_card_logs') ? BotCardLog::where('platform', 'whatsapp')->where('status', 'success')->count() : 0,
            'connectedUsers' => Schema::hasTable('bot_connections') ? BotConnection::count() : 0,
            'fbPosted' => Schema::hasTable('bot_card_logs') ? BotCardLog::where('posted_to_facebook', true)->count() : 0,
        ];

        return Inertia::render('Admin/BotsControl', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'platformFilter' => $platformFilter,
            'settings' => [
                'telegram_bot_enabled' => (bool) PlatformSetting::get('telegram_bot_enabled', true),
                'telegram_bot_configured' => $telegram->isConfigured(),
                'telegram_bot_username' => (string) PlatformSetting::get('telegram_bot_username', ''),
                'telegram_webhook_url' => $telegram->webhookUrl(),
                'telegram_bot_require_pro' => (bool) PlatformSetting::get('telegram_bot_require_pro', false),
                'telegram_bot_allow_guests' => (bool) PlatformSetting::get('telegram_bot_allow_guests', true),
                'telegram_bot_daily_limit_free' => (int) PlatformSetting::get('telegram_bot_daily_limit_free', 15),
                'telegram_bot_daily_limit_pro' => (int) PlatformSetting::get('telegram_bot_daily_limit_pro', 200),
                'telegram_bot_welcome_message' => (string) PlatformSetting::get('telegram_bot_welcome_message', ''),
                'telegram_autopost_enabled' => (bool) PlatformSetting::get('telegram_autopost_enabled', true),

                'whatsapp_bot_enabled' => (bool) PlatformSetting::get('whatsapp_bot_enabled', true),
                'whatsapp_bot_configured' => $whatsapp->isConfigured(),
                'whatsapp_bot_provider' => $whatsapp->provider(),
                'whatsapp_phone_number_id' => (string) PlatformSetting::get('whatsapp_phone_number_id', ''),
                'whatsapp_business_account_id' => (string) PlatformSetting::get('whatsapp_business_account_id', ''),
                'whatsapp_display_number' => (string) PlatformSetting::get('whatsapp_display_number', ''),
                'has_whatsapp_access_token' => trim((string) PlatformSetting::get('whatsapp_access_token', '')) !== '',
                'whatsapp_verify_token' => $whatsapp->verifyToken(),
                'whatsapp_webhook_url' => $whatsapp->webhookUrl(),
                'whatsapp_custom_api_url' => (string) PlatformSetting::get('whatsapp_custom_api_url', ''),
                'has_whatsapp_custom_api_token' => trim((string) PlatformSetting::get('whatsapp_custom_api_token', '')) !== '',
                'whatsapp_bot_require_pro' => (bool) PlatformSetting::get('whatsapp_bot_require_pro', false),
                'whatsapp_bot_allow_guests' => (bool) PlatformSetting::get('whatsapp_bot_allow_guests', true),
                'whatsapp_bot_daily_limit_free' => (int) PlatformSetting::get('whatsapp_bot_daily_limit_free', 15),
                'whatsapp_bot_daily_limit_pro' => (int) PlatformSetting::get('whatsapp_bot_daily_limit_pro', 200),
                'whatsapp_bot_welcome_message' => (string) PlatformSetting::get('whatsapp_bot_welcome_message', ''),
            ],
            'stats' => $stats,
            'connections' => $connections,
            'logs' => $logs,
        ]);
    }

    public function saveTelegram(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'telegram_bot_enabled' => ['required', 'boolean'],
            'telegram_autopost_enabled' => ['nullable', 'boolean'],
            'telegram_bot_token' => ['nullable', 'string', 'max:255'],
            'telegram_bot_username' => ['nullable', 'string', 'max:100'],
            'telegram_bot_require_pro' => ['required', 'boolean'],
            'telegram_bot_allow_guests' => ['required', 'boolean'],
            'telegram_bot_daily_limit_free' => ['required', 'integer', 'min:0', 'max:1000'],
            'telegram_bot_daily_limit_pro' => ['required', 'integer', 'min:0', 'max:5000'],
            'telegram_bot_welcome_message' => ['nullable', 'string', 'max:1000'],
        ]);

        PlatformSetting::set('telegram_bot_enabled', (bool) $validated['telegram_bot_enabled'], 'boolean');
        if (array_key_exists('telegram_autopost_enabled', $validated)) {
            PlatformSetting::set('telegram_autopost_enabled', (bool) $validated['telegram_autopost_enabled'], 'boolean');
        }
        if ($request->filled('telegram_bot_token')) {
            PlatformSetting::set('telegram_bot_token', trim((string) $validated['telegram_bot_token']), 'string');
        }
        if (array_key_exists('telegram_bot_username', $validated)) {
            PlatformSetting::set('telegram_bot_username', ltrim(trim((string) ($validated['telegram_bot_username'] ?? '')), '@'), 'string');
        }
        PlatformSetting::set('telegram_bot_require_pro', (bool) $validated['telegram_bot_require_pro'], 'boolean');
        PlatformSetting::set('telegram_bot_allow_guests', (bool) $validated['telegram_bot_allow_guests'], 'boolean');
        PlatformSetting::set('telegram_bot_daily_limit_free', (int) $validated['telegram_bot_daily_limit_free'], 'integer');
        PlatformSetting::set('telegram_bot_daily_limit_pro', (int) $validated['telegram_bot_daily_limit_pro'], 'integer');
        PlatformSetting::set('telegram_bot_welcome_message', trim((string) ($validated['telegram_bot_welcome_message'] ?? '')), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'Telegram বট সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    public function testTelegram(TelegramBotService $telegram): JsonResponse
    {
        return response()->json($telegram->testBot());
    }

    public function registerTelegramWebhook(TelegramBotService $telegram): JsonResponse
    {
        return response()->json($telegram->registerWebhook());
    }

    public function inspectTelegramWebhook(TelegramBotService $telegram): JsonResponse
    {
        return response()->json($telegram->getWebhookInfo());
    }

    public function saveWhatsApp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'whatsapp_bot_enabled' => ['required', 'boolean'],
            'whatsapp_bot_provider' => ['required', 'in:meta_cloud,custom_gateway'],
            'whatsapp_phone_number_id' => ['nullable', 'string', 'max:120'],
            'whatsapp_business_account_id' => ['nullable', 'string', 'max:120'],
            'whatsapp_display_number' => ['nullable', 'string', 'max:40'],
            'whatsapp_access_token' => ['nullable', 'string', 'max:1500'],
            'whatsapp_custom_api_url' => ['nullable', 'string', 'max:400'],
            'whatsapp_custom_api_token' => ['nullable', 'string', 'max:500'],
            'whatsapp_bot_require_pro' => ['required', 'boolean'],
            'whatsapp_bot_allow_guests' => ['required', 'boolean'],
            'whatsapp_bot_daily_limit_free' => ['required', 'integer', 'min:0', 'max:1000'],
            'whatsapp_bot_daily_limit_pro' => ['required', 'integer', 'min:0', 'max:5000'],
            'whatsapp_bot_welcome_message' => ['nullable', 'string', 'max:1000'],
        ]);

        PlatformSetting::set('whatsapp_bot_enabled', (bool) $validated['whatsapp_bot_enabled'], 'boolean');
        PlatformSetting::set('whatsapp_bot_provider', $validated['whatsapp_bot_provider'], 'string');
        PlatformSetting::set('whatsapp_phone_number_id', trim((string) ($validated['whatsapp_phone_number_id'] ?? '')), 'string');
        PlatformSetting::set('whatsapp_business_account_id', trim((string) ($validated['whatsapp_business_account_id'] ?? '')), 'string');
        PlatformSetting::set('whatsapp_display_number', trim((string) ($validated['whatsapp_display_number'] ?? '')), 'string');
        if ($request->filled('whatsapp_access_token')) {
            PlatformSetting::set('whatsapp_access_token', trim((string) $validated['whatsapp_access_token']), 'string');
        }
        PlatformSetting::set('whatsapp_custom_api_url', trim((string) ($validated['whatsapp_custom_api_url'] ?? '')), 'string');
        if ($request->filled('whatsapp_custom_api_token')) {
            PlatformSetting::set('whatsapp_custom_api_token', trim((string) $validated['whatsapp_custom_api_token']), 'string');
        }
        PlatformSetting::set('whatsapp_bot_require_pro', (bool) $validated['whatsapp_bot_require_pro'], 'boolean');
        PlatformSetting::set('whatsapp_bot_allow_guests', (bool) $validated['whatsapp_bot_allow_guests'], 'boolean');
        PlatformSetting::set('whatsapp_bot_daily_limit_free', (int) $validated['whatsapp_bot_daily_limit_free'], 'integer');
        PlatformSetting::set('whatsapp_bot_daily_limit_pro', (int) $validated['whatsapp_bot_daily_limit_pro'], 'integer');
        PlatformSetting::set('whatsapp_bot_welcome_message', trim((string) ($validated['whatsapp_bot_welcome_message'] ?? '')), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'WhatsApp ফটোকার্ড বট সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    public function testWhatsApp(Request $request, WhatsAppBotService $whatsapp): JsonResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
        ]);

        return response()->json(
            $whatsapp->sendText($validated['phone'], '✅ ATRBD WhatsApp ফটোকার্ড বট টেস্ট সফল হয়েছে! এখন নিউজ লিংক বা ছবি+শিরোনাম পাঠিয়ে ফটোকার্ড বানান।')
        );
    }

    public function toggleBlockConnection(int $id): RedirectResponse
    {
        $conn = BotConnection::findOrFail($id);
        $conn->update(['is_blocked' => ! $conn->is_blocked]);

        return back()->with('success', $conn->is_blocked ? 'ইউজারটির বট অ্যাক্সেস ব্লক করা হয়েছে।' : 'ইউজারটির বট অ্যাক্সেস আনব্লক করা হয়েছে।');
    }

    public function destroyLog(int $id): RedirectResponse
    {
        BotCardLog::where('id', $id)->delete();

        return back()->with('success', 'বট লগটি মুছে ফেলা হয়েছে।');
    }
}
