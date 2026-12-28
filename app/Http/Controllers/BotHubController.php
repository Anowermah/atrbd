<?php

namespace App\Http\Controllers;

use App\Models\BotCardLog;
use App\Models\BotConnection;
use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Services\DatabaseAutoHealService;
use App\Services\MetaGraphService;
use App\Services\WhatsAppBotService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class BotHubController extends Controller
{
    public function index(): Response
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $user = Auth::user();
        $connection = null;
        $fbPages = collect();
        $logs = collect();

        if ($user) {
            $connection = BotConnection::firstOrCreate(
                ['user_id' => $user->id],
                [
                    'whatsapp_phone' => $user->phone ? WhatsAppBotService::normalizeWaPhone($user->phone) : null,
                    'brand_name' => $user->name,
                    'default_style' => 'breaking',
                    'theme_color' => '#b91c1c',
                ]
            );

            $fbPages = SocialAccount::where('user_id', $user->id)
                ->where('platform', 'facebook_page')
                ->where('is_active', true)
                ->get(['id', 'account_name', 'avatar_url']);

            $logs = BotCardLog::where('user_id', $user->id)
                ->latest()
                ->take(24)
                ->get()
                ->map(fn (BotCardLog $l) => [
                    'id' => $l->id,
                    'platform' => $l->platform,
                    'input_type' => $l->input_type,
                    'headline' => $l->headline,
                    'source_url' => $l->source_url,
                    'style' => $l->style,
                    'card_url' => $l->card_url,
                    'posted_to_facebook' => (bool) $l->posted_to_facebook,
                    'status' => $l->status,
                    'created_at' => $l->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ]);
        }

        $tgUsername = ltrim(trim((string) PlatformSetting::get('telegram_bot_username', '')), '@');
        $waDisplay = trim((string) PlatformSetting::get('whatsapp_display_number', ''));
        $waClean = WhatsAppBotService::normalizeWaPhone($waDisplay);

        return Inertia::render('Tools/BotStudio', [
            'botConfig' => [
                'telegram_enabled' => (bool) PlatformSetting::get('telegram_bot_enabled', true),
                'telegram_configured' => trim((string) PlatformSetting::get('telegram_bot_token', '')) !== '',
                'telegram_username' => $tgUsername,
                'telegram_require_pro' => (bool) PlatformSetting::get('telegram_bot_require_pro', false),
                'telegram_daily_limit_free' => (int) PlatformSetting::get('telegram_bot_daily_limit_free', 15),
                'telegram_daily_limit_pro' => (int) PlatformSetting::get('telegram_bot_daily_limit_pro', 200),
                'whatsapp_enabled' => (bool) PlatformSetting::get('whatsapp_bot_enabled', true),
                'whatsapp_configured' => app(WhatsAppBotService::class)->isConfigured(),
                'whatsapp_display_number' => $waDisplay,
                'whatsapp_wa_me' => $waClean !== '' ? "https://wa.me/{$waClean}?text=".rawurlencode('হ্যালো') : '',
                'whatsapp_require_pro' => (bool) PlatformSetting::get('whatsapp_bot_require_pro', false),
                'whatsapp_daily_limit_free' => (int) PlatformSetting::get('whatsapp_bot_daily_limit_free', 15),
                'whatsapp_daily_limit_pro' => (int) PlatformSetting::get('whatsapp_bot_daily_limit_pro', 200),
            ],
            'connection' => $connection ? [
                'telegram_connected' => ! empty($connection->telegram_chat_id),
                'telegram_username' => $connection->telegram_username,
                'telegram_first_name' => $connection->telegram_first_name,
                'whatsapp_phone' => $connection->whatsapp_phone ?: '',
                'link_token' => $connection->link_token_expires_at && $connection->link_token_expires_at->isFuture() ? $connection->link_token : null,
                'default_style' => $connection->default_style ?: 'breaking',
                'brand_name' => $connection->brand_name ?: ($user?->name ?: 'ATRBD News'),
                'theme_color' => $connection->theme_color ?: '#b91c1c',
                'auto_post_account_id' => $connection->auto_post_account_id,
                'cards_generated_count' => (int) $connection->cards_generated_count,
                'is_blocked' => (bool) $connection->is_blocked,
            ] : null,
            'fbPages' => $fbPages,
            'logs' => $logs,
        ]);
    }

    public function generateTelegramLink(): RedirectResponse
    {
        $user = Auth::user();
        $conn = BotConnection::firstOrCreate(
            ['user_id' => $user->id],
            ['brand_name' => $user->name, 'default_style' => 'breaking', 'theme_color' => '#b91c1c']
        );

        $conn->update([
            'link_token' => 'lnk_'.Str::random(24),
            'link_token_expires_at' => now()->addMinutes(30),
        ]);

        return back()->with('success', 'টেলিগ্রাম কানেক্ট লিংক তৈরি হয়েছে (৩০ মিনিট মেয়াদ)। নিচের বাটনে ক্লিক করে বটে Start চাপুন!');
    }

    public function disconnectTelegram(): RedirectResponse
    {
        BotConnection::where('user_id', Auth::id())->update([
            'telegram_chat_id' => null,
            'telegram_username' => null,
            'telegram_first_name' => null,
        ]);

        return back()->with('success', 'Telegram বট সংযোগ বিচ্ছিন্ন করা হয়েছে।');
    }

    public function savePreferences(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'whatsapp_phone' => ['nullable', 'string', 'max:30'],
            'brand_name' => ['required', 'string', 'max:100'],
            'default_style' => ['required', 'in:breaking,classic,dark,quote'],
            'theme_color' => ['required', 'string', 'max:20'],
            'auto_post_account_id' => ['nullable', 'integer'],
        ]);

        $autoAccountId = null;
        if (! empty($validated['auto_post_account_id'])) {
            $owned = SocialAccount::where('user_id', Auth::id())
                ->where('id', (int) $validated['auto_post_account_id'])
                ->first();
            $autoAccountId = $owned?->id;
        }

        $waPhone = trim((string) ($validated['whatsapp_phone'] ?? ''));

        BotConnection::updateOrCreate(
            ['user_id' => Auth::id()],
            [
                'whatsapp_phone' => $waPhone !== '' ? WhatsAppBotService::normalizeWaPhone($waPhone) : null,
                'brand_name' => trim($validated['brand_name']),
                'default_style' => $validated['default_style'],
                'theme_color' => $validated['theme_color'],
                'auto_post_account_id' => $autoAccountId,
            ]
        );

        return back()->with('success', 'বট ফটোকার্ড সেটিংস ও ব্র্যান্ডিং সংরক্ষিত হয়েছে!');
    }

    public function postLogToFacebook(int $id, MetaGraphService $meta): RedirectResponse
    {
        $log = BotCardLog::where('user_id', Auth::id())->findOrFail($id);
        if (empty($log->card_url)) {
            return back()->with('error', 'এই কার্ডের ছবি পাওয়া যায়নি।');
        }

        $conn = BotConnection::where('user_id', Auth::id())->first();
        $account = $conn?->auto_post_account_id
            ? SocialAccount::where('user_id', Auth::id())->where('id', $conn->auto_post_account_id)->where('is_active', true)->first()
            : SocialAccount::where('user_id', Auth::id())->where('platform', 'facebook_page')->where('is_active', true)->first();

        if (! $account) {
            return back()->with('error', 'আগে সোশ্যাল অটোমেশন থেকে একটি Facebook পেজ যুক্ত করুন।');
        }

        $firstComment = null;
        if ((bool) PlatformSetting::get('fb_auto_first_comment_enabled', true) && ! empty($log->source_url)) {
            $tpl = (string) PlatformSetting::get('fb_default_first_comment_template', 'বিস্তারিত পড়ুন লিংকে: {link}');
            $firstComment = str_replace('{link}', (string) $log->source_url, $tpl);
        }

        $res = $meta->publishPhoto($account, $log->card_url, "📰 {$log->headline}\n\n#ATRBD", $firstComment);
        if (! $res['ok']) {
            return back()->with('error', $res['message']);
        }

        $log->update(['posted_to_facebook' => true, 'fb_post_id' => $res['post_id']]);

        return back()->with('success', "{$account->account_name} পেজে ফটোকার্ড প্রকাশিত হয়েছে!");
    }
}
