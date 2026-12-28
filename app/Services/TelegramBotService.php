<?php

namespace App\Services;

use App\Models\BotCardLog;
use App\Models\BotConnection;
use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class TelegramBotService
{
    public function __construct(
        private readonly SocialCardRenderService $renderer,
        private readonly NewsArticleExtractorService $extractor,
        private readonly MetaGraphService $meta
    ) {}

    public function botToken(?string $overrideToken = null): string
    {
        $t = trim((string) ($overrideToken ?: PlatformSetting::get('telegram_bot_token', '')));

        return $t;
    }

    public function isConfigured(): bool
    {
        return $this->botToken() !== '';
    }

    public function webhookSecret(): string
    {
        $secret = trim((string) PlatformSetting::get('telegram_webhook_secret', ''));
        if ($secret === '') {
            $secret = Str::random(32);
            PlatformSetting::set('telegram_webhook_secret', $secret, 'string');
        }

        return $secret;
    }

    public function webhookUrl(): string
    {
        return rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/webhooks/telegram/'.$this->webhookSecret();
    }

    /**
     * Test Telegram Bot token via /getMe and auto-store bot username.
     *
     * @return array{ok: bool, username: string|null, first_name: string|null, message: string}
     */
    public function testBot(): array
    {
        $token = $this->botToken();
        if ($token === '') {
            return ['ok' => false, 'username' => null, 'first_name' => null, 'message' => 'Telegram Bot Token সেট করা নেই।'];
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get("https://api.telegram.org/bot{$token}/getMe");

            if ($resp->successful() && (bool) $resp->json('ok')) {
                $username = (string) $resp->json('result.username', '');
                $firstName = (string) $resp->json('result.first_name', '');
                if ($username !== '') {
                    PlatformSetting::set('telegram_bot_username', $username, 'string');
                }

                return [
                    'ok' => true,
                    'username' => $username,
                    'first_name' => $firstName,
                    'message' => "✅ Telegram বট সক্রিয় আছে: @{$username} ({$firstName})",
                ];
            }

            return [
                'ok' => false,
                'username' => null,
                'first_name' => null,
                'message' => 'Telegram যাচাই ব্যর্থ: '.(string) ($resp->json('description') ?: 'HTTP '.$resp->status()),
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'username' => null, 'first_name' => null, 'message' => 'সংযোগ ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Register Laravel webhook URL with Telegram Bot API.
     *
     * @return array{ok: bool, message: string}
     */
    public function registerWebhook(): array
    {
        $token = $this->botToken();
        if ($token === '') {
            return ['ok' => false, 'message' => 'আগে Telegram Bot Token সেভ করুন।'];
        }

        $url = $this->webhookUrl();

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->post("https://api.telegram.org/bot{$token}/setWebhook", [
                    'url' => $url,
                    'secret_token' => $this->webhookSecret(),
                    'allowed_updates' => ['message', 'callback_query'],
                ]);

            if ($resp->successful() && (bool) $resp->json('ok')) {
                return ['ok' => true, 'message' => '✅ Telegram Webhook সফলভাবে সেট হয়েছে: '.$url];
            }

            return ['ok' => false, 'message' => 'Webhook সেট ব্যর্থ: '.(string) ($resp->json('description') ?: 'HTTP '.$resp->status())];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message' => 'সংযোগ ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Inspect current Telegram Webhook info.
     *
     * @return array{ok: bool, url: string, pending_update_count: int, last_error_message: string|null, message: string}
     */
    public function getWebhookInfo(): array
    {
        $token = $this->botToken();
        if ($token === '') {
            return ['ok' => false, 'url' => '', 'pending_update_count' => 0, 'last_error_message' => null, 'message' => 'Bot Token নেই।'];
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get("https://api.telegram.org/bot{$token}/getWebhookInfo");
            $res = $resp->json('result', []);
            if ($resp->successful() && (bool) $resp->json('ok')) {
                return [
                    'ok' => true,
                    'url' => (string) ($res['url'] ?? ''),
                    'pending_update_count' => (int) ($res['pending_update_count'] ?? 0),
                    'last_error_message' => $res['last_error_message'] ?? null,
                    'message' => ! empty($res['url']) ? 'Webhook সংযুক্ত আছে।' : 'কোনো Webhook সেট করা নেই।',
                ];
            }

            return ['ok' => false, 'url' => '', 'pending_update_count' => 0, 'last_error_message' => null, 'message' => (string) $resp->json('description', 'Error')];
        } catch (\Throwable $e) {
            return ['ok' => false, 'url' => '', 'pending_update_count' => 0, 'last_error_message' => null, 'message' => $e->getMessage()];
        }
    }

    /**
     * Send a plain/HTML message via Telegram Bot API.
     *
     * @param  array<string, mixed>|null  $replyMarkup
     * @return array{ok: bool, message_id: string|null, error: string|null}
     */
    public function sendMessage(string $chatId, string $text, ?array $replyMarkup = null, ?string $overrideToken = null): array
    {
        $token = $this->botToken($overrideToken);
        if ($token === '') {
            return ['ok' => false, 'message_id' => null, 'error' => 'Telegram Bot Token নেই।'];
        }

        $payload = [
            'chat_id' => $chatId,
            'text' => $text,
            'parse_mode' => 'HTML',
            'disable_web_page_preview' => false,
        ];
        if ($replyMarkup !== null) {
            $payload['reply_markup'] = json_encode($replyMarkup);
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->post("https://api.telegram.org/bot{$token}/sendMessage", $payload);

            if ($resp->successful() && (bool) $resp->json('ok')) {
                return ['ok' => true, 'message_id' => (string) $resp->json('result.message_id'), 'error' => null];
            }

            return ['ok' => false, 'message_id' => null, 'error' => (string) ($resp->json('description') ?: 'HTTP '.$resp->status())];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message_id' => null, 'error' => $e->getMessage()];
        }
    }

    /**
     * Send a local or public photo to a Telegram chat or channel (with optional inline buttons).
     *
     * @param  array<string, mixed>|null  $replyMarkup
     * @return array{ok: bool, message_id: string|null, error: string|null}
     */
    public function sendPhoto(string $chatId, string $photoPathOrUrl, string $caption = '', ?array $replyMarkup = null, ?string $overrideToken = null): array
    {
        $token = $this->botToken($overrideToken);
        if ($token === '') {
            return ['ok' => false, 'message_id' => null, 'error' => 'Telegram Bot Token নেই।'];
        }

        $localFile = is_file($photoPathOrUrl) ? $photoPathOrUrl : $this->meta->resolveLocalStoragePath($photoPathOrUrl);
        $fields = [
            'chat_id' => $chatId,
            'caption' => mb_substr($caption, 0, 1020),
            'parse_mode' => 'HTML',
        ];
        if ($replyMarkup !== null) {
            $fields['reply_markup'] = json_encode($replyMarkup);
        }

        try {
            if ($localFile && is_file($localFile) && is_readable($localFile)) {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(30)
                    ->attach('photo', file_get_contents($localFile), basename($localFile))
                    ->post("https://api.telegram.org/bot{$token}/sendPhoto", $fields);
            } else {
                $fields['photo'] = str_starts_with($photoPathOrUrl, 'http')
                    ? $photoPathOrUrl
                    : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($photoPathOrUrl, '/');
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(25)
                    ->post("https://api.telegram.org/bot{$token}/sendPhoto", $fields);
            }

            if ($resp->successful() && (bool) $resp->json('ok')) {
                return ['ok' => true, 'message_id' => (string) $resp->json('result.message_id'), 'error' => null];
            }

            return ['ok' => false, 'message_id' => null, 'error' => (string) ($resp->json('description') ?: 'HTTP '.$resp->status())];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message_id' => null, 'error' => $e->getMessage()];
        }
    }

    /**
     * Send a video (Reel / Short) to a Telegram chat or channel.
     *
     * @return array{ok: bool, message_id: string|null, error: string|null}
     */
    public function sendVideo(string $chatId, string $videoPathOrUrl, string $caption = '', ?string $overrideToken = null): array
    {
        $token = $this->botToken($overrideToken);
        if ($token === '') {
            return ['ok' => false, 'message_id' => null, 'error' => 'Telegram Bot Token নেই।'];
        }

        $localFile = is_file($videoPathOrUrl) ? $videoPathOrUrl : $this->meta->resolveLocalStoragePath($videoPathOrUrl);
        $fields = [
            'chat_id' => $chatId,
            'caption' => mb_substr($caption, 0, 1020),
            'parse_mode' => 'HTML',
        ];

        try {
            if ($localFile && is_file($localFile) && is_readable($localFile)) {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(60)
                    ->attach('video', file_get_contents($localFile), basename($localFile))
                    ->post("https://api.telegram.org/bot{$token}/sendVideo", $fields);
            } else {
                $fields['video'] = str_starts_with($videoPathOrUrl, 'http')
                    ? $videoPathOrUrl
                    : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($videoPathOrUrl, '/');
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(45)
                    ->post("https://api.telegram.org/bot{$token}/sendVideo", $fields);
            }

            if ($resp->successful() && (bool) $resp->json('ok')) {
                return ['ok' => true, 'message_id' => (string) $resp->json('result.message_id'), 'error' => null];
            }

            return ['ok' => false, 'message_id' => null, 'error' => (string) ($resp->json('description') ?: 'HTTP '.$resp->status())];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message_id' => null, 'error' => $e->getMessage()];
        }
    }

    /**
     * Download a Telegram user-uploaded photo to local storage so GD can render it into a photocard.
     */
    public function downloadTelegramFile(string $fileId): ?string
    {
        $token = $this->botToken();
        if ($token === '') {
            return null;
        }

        try {
            $meta = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get("https://api.telegram.org/bot{$token}/getFile", ['file_id' => $fileId]);
            $filePath = (string) $meta->json('result.file_path', '');
            if (! $meta->successful() || $filePath === '') {
                return null;
            }

            $dl = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(20)
                ->get("https://api.telegram.org/file/bot{$token}/{$filePath}");
            if (! $dl->successful() || strlen($dl->body()) < 256) {
                return null;
            }

            $dir = storage_path('app/public/bot-uploads');
            if (! is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            $ext = pathinfo($filePath, PATHINFO_EXTENSION) ?: 'jpg';
            $localPath = $dir.'/tg_'.time().'_'.Str::random(6).'.'.$ext;
            file_put_contents($localPath, $dl->body());

            return $localPath;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Handle incoming Telegram Webhook update (commands, URLs, photos, plain text, inline buttons).
     *
     * @param  array<string, mixed>  $update
     */
    public function handleUpdate(array $update): void
    {
        if (! (bool) PlatformSetting::get('telegram_bot_enabled', true)) {
            return;
        }

        DatabaseAutoHealService::ensureExtendedSchema();

        if (! empty($update['callback_query'])) {
            $this->handleCallbackQuery((array) $update['callback_query']);

            return;
        }

        $message = $update['message'] ?? null;
        if (! is_array($message)) {
            return;
        }

        $chatId = (string) ($message['chat']['id'] ?? '');
        if ($chatId === '') {
            return;
        }

        $senderName = trim(((string) ($message['from']['first_name'] ?? '')).' '.((string) ($message['from']['last_name'] ?? '')));
        $username = (string) ($message['from']['username'] ?? '');
        $text = trim((string) ($message['text'] ?? $message['caption'] ?? ''));

        // Handle /start [token] command
        if (str_starts_with($text, '/start')) {
            $parts = preg_split('/\s+/', $text, 2);
            $token = trim((string) ($parts[1] ?? ''));
            if ($token !== '') {
                $this->handleAccountLink($chatId, $username, $senderName, $token);

                return;
            }

            $welcome = (string) PlatformSetting::get(
                'telegram_bot_welcome_message',
                "স্বাগতম ATRBD ফটোকার্ড বটে! 🎉\nযেকোনো নিউজ লিংক, ছবি + শিরোনাম, অথবা শুধু লেখা পাঠান—২ সেকেন্ডেই আপনার ব্র্যান্ডেড HD ফটোকার্ড তৈরি হয়ে যাবে।"
            );
            $hubUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/bots';
            $this->sendMessage($chatId, $welcome."\n\n🔗 আপনার নিজের লোগো ও ফেসবুক পেজ যুক্ত করতে: {$hubUrl}");

            return;
        }

        if (str_starts_with($text, '/help')) {
            $this->sendMessage(
                $chatId,
                "<b>📌 ATRBD ফটোকার্ড বট ব্যবহারের নিয়ম:</b>\n\n"
                ."1️⃣ যেকোনো <b>নিউজ লিংক</b> পাঠান → অটো ছবি ও শিরোনামসহ ফটোকার্ড তৈরি হবে।\n"
                ."2️⃣ যেকোনো <b>ছবি + ক্যাপশনে শিরোনাম</b> পাঠান → ব্র্যান্ডেড নিউজ কার্ড তৈরি হবে।\n"
                ."3️⃣ শুধু <b>বাংলা লেখা/উক্তি</b> পাঠান → সুন্দর কোট/ব্রেকিং কার্ড তৈরি হবে।\n"
                ."4️⃣ <b>/style</b> লিখে ডিফল্ট স্টাইল পরিবর্তন করুন।\n\n"
                .'কার্ডের নিচের বাটন থেকে ১ ক্লিকে স্টাইল বদলাতে ও Facebook পেজে পোস্ট করতে পারবেন!'
            );

            return;
        }

        if (str_starts_with($text, '/style')) {
            $this->sendMessage($chatId, '🎨 আপনার পছন্দের ডিফল্ট ফটোকার্ড স্টাইল বেছে নিন:', [
                'inline_keyboard' => [
                    [
                        ['text' => '🔴 ব্রেকিং নিউজ', 'callback_data' => 'defstyle:breaking'],
                        ['text' => '📰 ক্ল্যাসিক পত্রিকা', 'callback_data' => 'defstyle:classic'],
                    ],
                    [
                        ['text' => '🌙 ডার্ক গোল্ড', 'callback_data' => 'defstyle:dark'],
                        ['text' => '✨ উক্তি / কোট', 'callback_data' => 'defstyle:quote'],
                    ],
                ],
            ]);

            return;
        }

        // Strip /card prefix if used in Telegram groups
        if (str_starts_with($text, '/card')) {
            $text = trim(preg_replace('/^\/card(@\w+)?\s*/i', '', $text) ?? '');
        }

        $connection = BotConnection::with(['user', 'autoPostAccount'])
            ->where('telegram_chat_id', $chatId)
            ->first();

        if ($connection && $connection->is_blocked) {
            $this->sendMessage($chatId, '⛔ অ্যাডমিন আপনার বট অ্যাক্সেস সাময়িকভাবে স্থগিত করেছেন।');

            return;
        }

        $user = $connection?->user;
        if (! $user && ! (bool) PlatformSetting::get('telegram_bot_allow_guests', true)) {
            $hubUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/bots';
            $this->sendMessage($chatId, "🔐 ফটোকার্ড বট ব্যবহার করতে আগে আপনার ATRBD অ্যাকাউন্ট লিংক করুন:\n{$hubUrl}");

            return;
        }

        $isPro = $user ? ($user->isAdmin() || $user->hasActiveProSubscription()) : false;
        if ((bool) PlatformSetting::get('telegram_bot_require_pro', false) && ! $isPro) {
            $pricingUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/pricing';
            $this->sendMessage($chatId, "👑 Telegram ফটোকার্ড বট শুধুমাত্র PRO সাবস্ক্রাইবারদের জন্য।\nপ্যাকেজ দেখুন: {$pricingUrl}");

            return;
        }

        // Enforce daily card limit
        $dailyLimit = $isPro
            ? (int) PlatformSetting::get('telegram_bot_daily_limit_pro', 200)
            : (int) PlatformSetting::get('telegram_bot_daily_limit_free', 15);

        $todayUsed = BotCardLog::where('platform', 'telegram')
            ->where('sender_id', $chatId)
            ->whereDate('created_at', today())
            ->where('status', 'success')
            ->count();

        if ($dailyLimit > 0 && $todayUsed >= $dailyLimit) {
            $this->sendMessage($chatId, "⚠️ আজকের দৈনিক লিমিট ({$dailyLimit}টি ফটোকার্ড) শেষ হয়ে গেছে। আগামীকাল আবার চেষ্টা করুন অথবা PRO প্ল্যানে আপগ্রেড করুন।");

            return;
        }

        // Determine input type: Photo / URL / Plain Text
        $inputType = 'text';
        $headline = $text;
        $sourceUrl = null;
        $sourceImage = null;
        $subtext = '';

        if (! empty($message['photo']) && is_array($message['photo'])) {
            $inputType = 'photo';
            $largest = end($message['photo']);
            $fileId = (string) ($largest['file_id'] ?? '');
            if ($fileId !== '') {
                $sourceImage = $this->downloadTelegramFile($fileId);
            }
            if ($headline === '') {
                $headline = 'সর্বশেষ আপডেট — '.($connection?->brand_name ?: 'ATRBD News');
            }
        } elseif (preg_match('~(https?://[^\s]+)~i', $text, $m)) {
            $inputType = 'url';
            $sourceUrl = $m[1];
            $extracted = $this->extractor->extract($sourceUrl);
            $headline = trim((string) ($extracted['title'] ?? ''));
            if ($headline === '') {
                $headline = trim(str_replace($sourceUrl, '', $text)) ?: 'ব্রেকিং নিউজ আপডেট';
            }
            $sourceImage = $extracted['images'][0] ?? null;
            $subtext = mb_substr(trim((string) ($extracted['summary'] ?? '')), 0, 180);
        }

        if ($headline === '' && ! $sourceImage) {
            return;
        }

        $brandName = trim((string) ($connection?->brand_name ?: $user?->name ?: 'ATRBD News'));
        $themeHex = (string) ($connection?->theme_color ?: '#b91c1c');
        $style = (string) ($connection?->default_style ?: ($inputType === 'text' ? 'quote' : 'breaking'));

        $render = $this->renderer->renderBotPhotocard(
            headline: $headline,
            imageUrlOrLocalPath: $sourceImage,
            style: $style,
            brandName: $brandName,
            themeHex: $themeHex,
            subtext: $subtext
        );

        $log = BotCardLog::create([
            'user_id' => $user?->id,
            'platform' => 'telegram',
            'sender_id' => $chatId,
            'sender_name' => $senderName ?: $username ?: $chatId,
            'input_type' => $inputType,
            'input_preview' => mb_substr($text ?: '[Photo]', 0, 400),
            'headline' => mb_substr($headline, 0, 290),
            'source_url' => $sourceUrl ? mb_substr($sourceUrl, 0, 580) : null,
            'source_image_path' => $sourceImage ? mb_substr($sourceImage, 0, 580) : null,
            'style' => $style,
            'card_url' => $render['url'] ?? null,
            'status' => $render['ok'] ? 'success' : 'failed',
            'error_message' => $render['error'] ?? null,
        ]);

        if (! $render['ok'] || empty($render['path'])) {
            $this->sendMessage($chatId, '❌ ফটোকার্ড তৈরি করা যায়নি: '.($render['error'] ?: 'সার্ভার ত্রুটি'));

            return;
        }

        if ($connection) {
            $connection->increment('cards_generated_count');
            $connection->update(['last_interaction_at' => now()]);
        }

        $caption = "📰 <b>".htmlspecialchars(mb_substr($headline, 0, 240), ENT_QUOTES, 'UTF-8')."</b>\n"
            .($sourceUrl ? "\n🔗 {$sourceUrl}" : '')
            ."\n\n✨ তৈরি হয়েছে ATRBD Bot দিয়ে";

        $this->sendPhoto($chatId, $render['path'], $caption, $this->cardActionKeyboard($log->id, (bool) $connection?->auto_post_account_id));
    }

    /**
     * Handle Telegram inline button clicks (change style, set default style, 1-click publish to Facebook).
     *
     * @param  array<string, mixed>  $cq
     */
    private function handleCallbackQuery(array $cq): void
    {
        $callbackId = (string) ($cq['id'] ?? '');
        $data = (string) ($cq['data'] ?? '');
        $chatId = (string) ($cq['message']['chat']['id'] ?? '');
        $token = $this->botToken();

        $answer = function (string $text) use ($token, $callbackId): void {
            if ($token === '' || $callbackId === '') {
                return;
            }
            try {
                Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(10)
                    ->post("https://api.telegram.org/bot{$token}/answerCallbackQuery", [
                        'callback_query_id' => $callbackId,
                        'text' => mb_substr($text, 0, 180),
                    ]);
            } catch (\Throwable) {
            }
        };

        if (str_starts_with($data, 'defstyle:')) {
            $style = substr($data, 9);
            if (in_array($style, ['breaking', 'classic', 'dark', 'quote'], true)) {
                BotConnection::where('telegram_chat_id', $chatId)->update(['default_style' => $style]);
                $answer("✅ ডিফল্ট স্টাইল সেট হয়েছে: {$style}");
                $this->sendMessage($chatId, "✅ এখন থেকে নতুন ফটোকার্ড <b>{$style}</b> স্টাইলে তৈরি হবে।");
            }

            return;
        }

        if (str_starts_with($data, 'style:')) {
            [, $logId, $newStyle] = array_pad(explode(':', $data, 3), 3, '');
            $log = BotCardLog::find((int) $logId);
            if (! $log || $chatId === '') {
                $answer('কার্ড তথ্য পাওয়া যায়নি।');

                return;
            }

            $connection = BotConnection::where('telegram_chat_id', $chatId)->first();
            $brandName = trim((string) ($connection?->brand_name ?: 'ATRBD News'));
            $themeHex = (string) ($connection?->theme_color ?: '#b91c1c');

            $answer("🎨 {$newStyle} স্টাইলে নতুন কার্ড তৈরি হচ্ছে...");
            $render = $this->renderer->renderBotPhotocard(
                headline: (string) ($log->headline ?: 'ব্রেকিং নিউজ'),
                imageUrlOrLocalPath: $log->source_image_path,
                style: $newStyle,
                brandName: $brandName,
                themeHex: $themeHex
            );

            if ($render['ok'] && ! empty($render['path'])) {
                $log->update(['style' => $newStyle, 'card_url' => $render['url']]);
                $this->sendPhoto(
                    $chatId,
                    $render['path'],
                    "🎨 নতুন স্টাইল (<b>{$newStyle}</b>): ".htmlspecialchars((string) $log->headline, ENT_QUOTES, 'UTF-8'),
                    $this->cardActionKeyboard($log->id, (bool) $connection?->auto_post_account_id)
                );
            }

            return;
        }

        if (str_starts_with($data, 'post_fb:')) {
            $logId = (int) substr($data, 8);
            $log = BotCardLog::find($logId);
            $connection = BotConnection::with('autoPostAccount')->where('telegram_chat_id', $chatId)->first();

            if (! $log || empty($log->card_url)) {
                $answer('ফটোকার্ড পাওয়া যায়নি।');

                return;
            }

            $account = $connection?->autoPostAccount;
            if (! $account && $connection?->user_id) {
                $account = SocialAccount::where('user_id', $connection->user_id)
                    ->where('platform', 'facebook_page')
                    ->where('is_active', true)
                    ->first();
            }

            if (! $account || ! $account->is_active) {
                $answer('আগে ATRBD ড্যাশবোর্ডে Facebook পেজ যুক্ত করুন।');
                $this->sendMessage($chatId, '⚠️ কোনো সক্রিয় Facebook পেজ যুক্ত নেই। পেজ যুক্ত করুন: '.rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/social-automation');

                return;
            }

            $answer('📢 Facebook পেজে পোস্ট করা হচ্ছে...');
            $caption = "📰 {$log->headline}\n\n#ATRBD #BangladeshNews";
            $firstComment = null;
            if ((bool) PlatformSetting::get('fb_auto_first_comment_enabled', true) && ! empty($log->source_url)) {
                $tpl = (string) PlatformSetting::get('fb_default_first_comment_template', 'বিস্তারিত পড়ুন লিংকে: {link}');
                $firstComment = str_replace('{link}', (string) $log->source_url, $tpl);
            }

            $res = $this->meta->publishPhoto($account, $log->card_url, $caption, $firstComment);
            if ($res['ok']) {
                $log->update(['posted_to_facebook' => true, 'fb_post_id' => $res['post_id']]);
                $this->sendMessage($chatId, "✅ <b>{$account->account_name}</b> পেজে ফটোকার্ড সফলভাবে পোস্ট হয়েছে!\n🔗 ".($res['permalink'] ?: ''));
            } else {
                $this->sendMessage($chatId, '❌ Facebook পোস্ট ব্যর্থ: '.$res['message']);
            }
        }
    }

    private function handleAccountLink(string $chatId, string $username, string $senderName, string $token): void
    {
        $conn = BotConnection::where('link_token', $token)
            ->where(function ($q): void {
                $q->whereNull('link_token_expires_at')->orWhere('link_token_expires_at', '>', now());
            })
            ->first();

        if (! $conn) {
            $this->sendMessage($chatId, '❌ লিংক কোডটি অবৈধ বা মেয়াদোত্তীর্ণ। ATRBD বট স্টুডিও থেকে নতুন লিংক তৈরি করুন।');

            return;
        }

        // Clear any previous connection holding this telegram_chat_id
        BotConnection::where('telegram_chat_id', $chatId)->where('id', '!=', $conn->id)->update(['telegram_chat_id' => null]);

        $conn->update([
            'telegram_chat_id' => $chatId,
            'telegram_username' => $username ?: null,
            'telegram_first_name' => $senderName ?: null,
            'link_token' => null,
            'link_token_expires_at' => null,
            'last_interaction_at' => now(),
        ]);

        $this->sendMessage(
            $chatId,
            "✅ <b>অভিনন্দন! আপনার ATRBD অ্যাকাউন্ট সফলভাবে যুক্ত হয়েছে।</b>\n\n"
            ."এখন যেকোনো <b>নিউজ লিংক</b> বা <b>ছবি + শিরোনাম</b> পাঠালেই আপনার ব্র্যান্ড (<b>{$conn->brand_name}</b>) দিয়ে HD ফটোকার্ড তৈরি হয়ে যাবে!"
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function cardActionKeyboard(int $logId, bool $hasFb): array
    {
        $rows = [
            [
                ['text' => '🔴 ব্রেকিং', 'callback_data' => "style:{$logId}:breaking"],
                ['text' => '📰 ক্ল্যাসিক', 'callback_data' => "style:{$logId}:classic"],
                ['text' => '🌙 ডার্ক', 'callback_data' => "style:{$logId}:dark"],
                ['text' => '✨ কোট', 'callback_data' => "style:{$logId}:quote"],
            ],
        ];
        if ($hasFb) {
            $rows[] = [
                ['text' => '📢 ১ ক্লিকে Facebook পেজে পোস্ট করুন', 'callback_data' => "post_fb:{$logId}"],
            ];
        }

        return ['inline_keyboard' => $rows];
    }
}
