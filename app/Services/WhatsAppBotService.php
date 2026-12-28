<?php

namespace App\Services;

use App\Models\BotCardLog;
use App\Models\BotConnection;
use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class WhatsAppBotService
{
    public function __construct(
        private readonly SocialCardRenderService $renderer,
        private readonly NewsArticleExtractorService $extractor,
        private readonly MetaGraphService $meta
    ) {}

    public function provider(): string
    {
        $p = (string) PlatformSetting::get('whatsapp_bot_provider', 'meta_cloud');

        return in_array($p, ['meta_cloud', 'custom_gateway'], true) ? $p : 'meta_cloud';
    }

    public function verifyToken(): string
    {
        $tok = trim((string) PlatformSetting::get('whatsapp_verify_token', ''));
        if ($tok === '') {
            $tok = 'atrbd_wa_'.Str::random(24);
            PlatformSetting::set('whatsapp_verify_token', $tok, 'string');
        }

        return $tok;
    }

    public function webhookUrl(): string
    {
        return rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/webhooks/whatsapp';
    }

    public function isConfigured(): bool
    {
        if ($this->provider() === 'custom_gateway') {
            return trim((string) PlatformSetting::get('whatsapp_custom_api_url', '')) !== '';
        }

        return trim((string) PlatformSetting::get('whatsapp_phone_number_id', '')) !== ''
            && trim((string) PlatformSetting::get('whatsapp_access_token', '')) !== '';
    }

    /**
     * Normalize Bangladeshi WhatsApp phone (e.g. 01712345678 <-> 8801712345678).
     */
    public static function normalizeWaPhone(?string $raw): string
    {
        $digits = preg_replace('/\D+/', '', (string) $raw) ?? '';
        if (str_starts_with($digits, '01') && strlen($digits) === 11) {
            return '88'.$digits;
        }

        return $digits;
    }

    /**
     * Send a text message via Meta WhatsApp Cloud API (or custom gateway).
     *
     * @return array{ok: bool, message: string}
     */
    public function sendText(string $toPhone, string $body): array
    {
        $to = self::normalizeWaPhone($toPhone);
        if ($to === '') {
            return ['ok' => false, 'message' => 'সঠিক WhatsApp নম্বর দিন।'];
        }

        if ($this->provider() === 'custom_gateway') {
            return $this->sendViaCustomGateway($to, $body, null);
        }

        $phoneId = trim((string) PlatformSetting::get('whatsapp_phone_number_id', ''));
        $token = trim((string) PlatformSetting::get('whatsapp_access_token', ''));
        $v = $this->meta->graphVersion();

        if ($phoneId === '' || $token === '') {
            return ['ok' => false, 'message' => 'WhatsApp Phone Number ID ও Access Token কনফিগার করা নেই।'];
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->timeout(15)
                ->post("https://graph.facebook.com/{$v}/{$phoneId}/messages", [
                    'messaging_product' => 'whatsapp',
                    'to' => $to,
                    'type' => 'text',
                    'text' => ['preview_url' => true, 'body' => mb_substr($body, 0, 4000)],
                ]);

            if ($resp->successful()) {
                return ['ok' => true, 'message' => 'WhatsApp মেসেজ পাঠানো হয়েছে।'];
            }

            return ['ok' => false, 'message' => 'WhatsApp API ত্রুটি: '.(string) ($resp->json('error.message') ?: 'HTTP '.$resp->status())];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message' => 'WhatsApp সংযোগ ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Send an HD photocard image + caption via WhatsApp Cloud API (or custom gateway).
     *
     * @return array{ok: bool, message: string}
     */
    public function sendImage(string $toPhone, string $imageUrl, string $caption = ''): array
    {
        $to = self::normalizeWaPhone($toPhone);
        $publicUrl = str_starts_with($imageUrl, 'http')
            ? $imageUrl
            : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($imageUrl, '/');

        if ($this->provider() === 'custom_gateway') {
            return $this->sendViaCustomGateway($to, $caption, $publicUrl);
        }

        $phoneId = trim((string) PlatformSetting::get('whatsapp_phone_number_id', ''));
        $token = trim((string) PlatformSetting::get('whatsapp_access_token', ''));
        $v = $this->meta->graphVersion();

        if ($phoneId === '' || $token === '') {
            return ['ok' => false, 'message' => 'WhatsApp Cloud API সেট করা নেই।'];
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->timeout(20)
                ->post("https://graph.facebook.com/{$v}/{$phoneId}/messages", [
                    'messaging_product' => 'whatsapp',
                    'to' => $to,
                    'type' => 'image',
                    'image' => [
                        'link' => $publicUrl,
                        'caption' => mb_substr($caption, 0, 1000),
                    ],
                ]);

            if ($resp->successful()) {
                return ['ok' => true, 'message' => 'WhatsApp ফটোকার্ড পাঠানো হয়েছে।'];
            }

            return ['ok' => false, 'message' => 'WhatsApp Image API ত্রুটি: '.(string) ($resp->json('error.message') ?: 'HTTP '.$resp->status())];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message' => $e->getMessage()];
        }
    }

    /**
     * Send WhatsApp Interactive Reply Buttons (up to 3 quick actions after photocard delivery).
     *
     * @param  list<array{id: string, title: string}>  $buttons
     */
    public function sendButtons(string $toPhone, string $bodyText, array $buttons): void
    {
        if ($this->provider() !== 'meta_cloud' || empty($buttons)) {
            return;
        }

        $phoneId = trim((string) PlatformSetting::get('whatsapp_phone_number_id', ''));
        $token = trim((string) PlatformSetting::get('whatsapp_access_token', ''));
        $v = $this->meta->graphVersion();
        if ($phoneId === '' || $token === '') {
            return;
        }

        $actionButtons = [];
        foreach (array_slice($buttons, 0, 3) as $btn) {
            $actionButtons[] = [
                'type' => 'reply',
                'reply' => [
                    'id' => $btn['id'],
                    'title' => mb_substr($btn['title'], 0, 20),
                ],
            ];
        }

        try {
            Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->timeout(15)
                ->post("https://graph.facebook.com/{$v}/{$phoneId}/messages", [
                    'messaging_product' => 'whatsapp',
                    'to' => self::normalizeWaPhone($toPhone),
                    'type' => 'interactive',
                    'interactive' => [
                        'type' => 'button',
                        'body' => ['text' => mb_substr($bodyText, 0, 1000)],
                        'action' => ['buttons' => $actionButtons],
                    ],
                ]);
        } catch (\Throwable) {
        }
    }

    /**
     * Download inbound WhatsApp Cloud media ID to local storage for GD rendering.
     */
    public function downloadCloudMedia(string $mediaId): ?string
    {
        $token = trim((string) PlatformSetting::get('whatsapp_access_token', ''));
        $v = $this->meta->graphVersion();
        if ($token === '' || $mediaId === '') {
            return null;
        }

        try {
            $info = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->timeout(12)
                ->get("https://graph.facebook.com/{$v}/{$mediaId}");
            $mediaUrl = (string) $info->json('url', '');
            if (! $info->successful() || $mediaUrl === '') {
                return null;
            }

            $dl = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->timeout(20)
                ->get($mediaUrl);
            if (! $dl->successful() || strlen($dl->body()) < 256) {
                return null;
            }

            $dir = storage_path('app/public/bot-uploads');
            if (! is_dir($dir)) {
                @mkdir($dir, 0755, true);
            }
            $localPath = $dir.'/wa_'.time().'_'.Str::random(6).'.jpg';
            file_put_contents($localPath, $dl->body());

            return $localPath;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Handle incoming WhatsApp Cloud API webhook payload (text, URL, image+caption, interactive button replies).
     *
     * @param  array<string, mixed>  $payload
     */
    public function handleCloudWebhook(array $payload): void
    {
        if (! (bool) PlatformSetting::get('whatsapp_bot_enabled', true)) {
            return;
        }

        DatabaseAutoHealService::ensureExtendedSchema();

        $entries = $payload['entry'] ?? [];
        if (! is_array($entries)) {
            return;
        }

        foreach ($entries as $entry) {
            foreach ((array) ($entry['changes'] ?? []) as $change) {
                $value = $change['value'] ?? [];
                $contacts = $value['contacts'] ?? [];
                $senderName = (string) ($contacts[0]['profile']['name'] ?? '');
                foreach ((array) ($value['messages'] ?? []) as $msg) {
                    $this->processInboundMessage((array) $msg, $senderName);
                }
            }
        }
    }

    /**
     * @param  array<string, mixed>  $msg
     */
    private function processInboundMessage(array $msg, string $senderName): void
    {
        $from = self::normalizeWaPhone((string) ($msg['from'] ?? ''));
        if ($from === '') {
            return;
        }

        $localBdPhone = str_starts_with($from, '8801') ? substr($from, 2) : $from;

        // Match user via BotConnection whatsapp_phone OR User phone
        $connection = BotConnection::with(['user', 'autoPostAccount'])
            ->whereIn('whatsapp_phone', [$from, $localBdPhone])
            ->first();

        $user = $connection?->user;
        if (! $user) {
            $user = User::whereIn('phone', [$localBdPhone, $from])->first();
            if ($user) {
                $connection = BotConnection::firstOrCreate(
                    ['user_id' => $user->id],
                    [
                        'whatsapp_phone' => $from,
                        'brand_name' => $user->name,
                        'default_style' => 'breaking',
                        'theme_color' => '#b91c1c',
                    ]
                );
                if (empty($connection->whatsapp_phone)) {
                    $connection->update(['whatsapp_phone' => $from]);
                }
            }
        }

        if ($connection && $connection->is_blocked) {
            $this->sendText($from, '⛔ অ্যাডমিন আপনার WhatsApp বট অ্যাক্সেস সাময়িকভাবে বন্ধ রেখেছেন।');

            return;
        }

        // Interactive Button Click Handler
        if (($msg['type'] ?? '') === 'interactive') {
            $btnId = (string) ($msg['interactive']['button_reply']['id'] ?? '');
            if ($btnId !== '') {
                $this->handleButtonReply($from, $btnId, $connection);
            }

            return;
        }

        $text = '';
        $inputType = 'text';
        $sourceImage = null;

        if (($msg['type'] ?? '') === 'text') {
            $text = trim((string) ($msg['text']['body'] ?? ''));
        } elseif (($msg['type'] ?? '') === 'image') {
            $inputType = 'photo';
            $text = trim((string) ($msg['image']['caption'] ?? ''));
            $mediaId = (string) ($msg['image']['id'] ?? '');
            if ($mediaId !== '') {
                $sourceImage = $this->downloadCloudMedia($mediaId);
            }
        } else {
            return;
        }

        if (in_array(strtolower($text), ['hi', 'hello', 'start', 'help', 'হাই', 'হ্যালো', 'মেনু'], true)) {
            $welcome = (string) PlatformSetting::get(
                'whatsapp_bot_welcome_message',
                "স্বাগতম ATRBD WhatsApp ফটোকার্ড বটে! 📰\nযেকোনো নিউজ লিংক বা ছবি+শিরোনাম পাঠালেই ২ সেকেন্ডে HD ফটোকার্ড পেয়ে যাবেন।"
            );
            $this->sendText($from, $welcome);

            return;
        }

        if (! $user && ! (bool) PlatformSetting::get('whatsapp_bot_allow_guests', true)) {
            $hubUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/bots';
            $this->sendText($from, "🔐 WhatsApp ফটোকার্ড বট ব্যবহার করতে আপনার ATRBD অ্যাকাউন্টে মোবাইল নম্বর যুক্ত করুন:\n{$hubUrl}");

            return;
        }

        $isPro = $user ? ($user->isAdmin() || $user->hasActiveProSubscription()) : false;
        if ((bool) PlatformSetting::get('whatsapp_bot_require_pro', false) && ! $isPro) {
            $pricingUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/pricing';
            $this->sendText($from, "👑 WhatsApp ফটোকার্ড বট শুধুমাত্র PRO সাবস্ক্রাইবারদের জন্য।\nপ্যাকেজ দেখুন: {$pricingUrl}");

            return;
        }

        $dailyLimit = $isPro
            ? (int) PlatformSetting::get('whatsapp_bot_daily_limit_pro', 200)
            : (int) PlatformSetting::get('whatsapp_bot_daily_limit_free', 15);

        $todayUsed = BotCardLog::where('platform', 'whatsapp')
            ->where('sender_id', $from)
            ->whereDate('created_at', today())
            ->where('status', 'success')
            ->count();

        if ($dailyLimit > 0 && $todayUsed >= $dailyLimit) {
            $this->sendText($from, "⚠️ আজকের দৈনিক লিমিট ({$dailyLimit}টি ফটোকার্ড) পূর্ণ হয়েছে। আগামীকাল আবার চেষ্টা করুন।");

            return;
        }

        $headline = $text;
        $sourceUrl = null;
        $subtext = '';

        if ($inputType === 'text' && preg_match('~(https?://[^\s]+)~i', $text, $m)) {
            $inputType = 'url';
            $sourceUrl = $m[1];
            $extracted = $this->extractor->extract($sourceUrl);
            $headline = trim((string) ($extracted['title'] ?? ''));
            if ($headline === '') {
                $headline = trim(str_replace($sourceUrl, '', $text)) ?: 'ব্রেকিং নিউজ আপডেট';
            }
            $sourceImage = $extracted['images'][0] ?? null;
            $subtext = mb_substr(trim((string) ($extracted['summary'] ?? '')), 0, 180);
        } elseif ($inputType === 'photo' && $headline === '') {
            $headline = 'সর্বশেষ আপডেট — '.($connection?->brand_name ?: 'ATRBD News');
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
            'platform' => 'whatsapp',
            'sender_id' => $from,
            'sender_name' => $senderName ?: $from,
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

        if (! $render['ok'] || empty($render['url'])) {
            $this->sendText($from, '❌ ফটোকার্ড তৈরি করা যায়নি: '.($render['error'] ?: 'সার্ভার ত্রুটি'));

            return;
        }

        if ($connection) {
            $connection->increment('cards_generated_count');
            $connection->update(['last_interaction_at' => now()]);
        }

        $caption = "📰 {$headline}".($sourceUrl ? "\n🔗 {$sourceUrl}" : '')."\n\n✨ ATRBD WhatsApp Bot";
        $this->sendImage($from, $render['url'], $caption);

        $buttons = [
            ['id' => "wa_style:{$log->id}:classic", 'title' => '📰 ক্ল্যাসিক স্টাইল'],
            ['id' => "wa_style:{$log->id}:dark", 'title' => '🌙 ডার্ক গোল্ড'],
        ];
        if ($connection?->auto_post_account_id) {
            $buttons[] = ['id' => "wa_fb:{$log->id}", 'title' => '📢 FB-এ পোস্ট করুন'];
        } else {
            $buttons[] = ['id' => "wa_style:{$log->id}:quote", 'title' => '✨ কোট স্টাইল'];
        }
        $this->sendButtons($from, 'অন্য স্টাইলে বদলাতে বা সরাসরি ফেসবুকে পোস্ট করতে নিচের বাটনে ট্যাপ করুন:', $buttons);
    }

    private function handleButtonReply(string $from, string $btnId, ?BotConnection $connection): void
    {
        if (str_starts_with($btnId, 'wa_style:')) {
            [, $logId, $newStyle] = array_pad(explode(':', $btnId, 3), 3, '');
            $log = BotCardLog::find((int) $logId);
            if (! $log) {
                return;
            }
            $render = $this->renderer->renderBotPhotocard(
                headline: (string) ($log->headline ?: 'ব্রেকিং নিউজ'),
                imageUrlOrLocalPath: $log->source_image_path,
                style: $newStyle,
                brandName: trim((string) ($connection?->brand_name ?: 'ATRBD News')),
                themeHex: (string) ($connection?->theme_color ?: '#b91c1c')
            );
            if ($render['ok'] && ! empty($render['url'])) {
                $log->update(['style' => $newStyle, 'card_url' => $render['url']]);
                $this->sendImage($from, $render['url'], "🎨 নতুন স্টাইল ({$newStyle}): {$log->headline}");
            }

            return;
        }

        if (str_starts_with($btnId, 'wa_fb:')) {
            $log = BotCardLog::find((int) substr($btnId, 6));
            if (! $log || empty($log->card_url)) {
                return;
            }
            $account = $connection?->autoPostAccount;
            if (! $account && $connection?->user_id) {
                $account = SocialAccount::where('user_id', $connection->user_id)
                    ->where('platform', 'facebook_page')
                    ->where('is_active', true)
                    ->first();
            }
            if (! $account) {
                $this->sendText($from, '⚠️ কোনো Facebook পেজ যুক্ত নেই। পেজ যুক্ত করুন: '.rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/social-automation');

                return;
            }

            $firstComment = null;
            if ((bool) PlatformSetting::get('fb_auto_first_comment_enabled', true) && ! empty($log->source_url)) {
                $tpl = (string) PlatformSetting::get('fb_default_first_comment_template', 'বিস্তারিত পড়ুন লিংকে: {link}');
                $firstComment = str_replace('{link}', (string) $log->source_url, $tpl);
            }

            $res = $this->meta->publishPhoto($account, $log->card_url, "📰 {$log->headline}\n\n#ATRBD", $firstComment);
            if ($res['ok']) {
                $log->update(['posted_to_facebook' => true, 'fb_post_id' => $res['post_id']]);
                $this->sendText($from, "✅ {$account->account_name} পেজে সফলভাবে পোস্ট হয়েছে!\n🔗 ".($res['permalink'] ?: ''));
            } else {
                $this->sendText($from, '❌ Facebook পোস্ট ব্যর্থ: '.$res['message']);
            }
        }
    }

    /**
     * Optional custom gateway adapter (UltraMsg / Evolution API / custom webhook endpoint).
     *
     * @return array{ok: bool, message: string}
     */
    private function sendViaCustomGateway(string $to, string $body, ?string $imageUrl): array
    {
        $url = trim((string) PlatformSetting::get('whatsapp_custom_api_url', ''));
        $token = trim((string) PlatformSetting::get('whatsapp_custom_api_token', ''));

        if ($url === '' || ! app(NewsArticleExtractorService::class)->isPublicHttpUrl($url)) {
            return ['ok' => false, 'message' => 'সঠিক Custom WhatsApp Gateway URL সেট করা নেই।'];
        }

        try {
            $req = Http::withOptions(['force_ip_resolve' => 'v4'])->timeout(15);
            if ($token !== '') {
                $req = $req->withToken($token);
            }
            $resp = $req->post($url, [
                'token' => $token,
                'to' => $to,
                'body' => $body,
                'caption' => $body,
                'image' => $imageUrl,
            ]);

            if ($resp->successful()) {
                return ['ok' => true, 'message' => 'Custom Gateway দিয়ে WhatsApp মেসেজ পাঠানো হয়েছে।'];
            }

            return ['ok' => false, 'message' => 'Custom Gateway ত্রুটি: HTTP '.$resp->status()];
        } catch (\Throwable $e) {
            return ['ok' => false, 'message' => $e->getMessage()];
        }
    }
}
