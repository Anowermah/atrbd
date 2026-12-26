<?php

namespace App\Services;

use App\Models\UserNewsBrand;
use Illuminate\Support\Facades\Http;

class DailyAutoPostService
{
    public function __construct(
        private readonly BangladeshDailyDataService $dailyData
    ) {}

    /**
     * Build formatted Bengali daily post text for a district & selected card modules.
     *
     * @param  list<string>  $cards
     * @return array{message: string, district_bn: string, card_url: string, bundle: array<string, mixed>}
     */
    public function buildDailyPostPayload(string $districtSlug, array $cards = ['prayer', 'weather', 'date', 'history'], ?string $orgName = null): array
    {
        $bundle = $this->dailyData->getDailyBundle($districtSlug ?: 'dhaka', 'today');
        $districtBn = (string) ($bundle['district']['name_bn'] ?? 'ঢাকা');
        $cardUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/daily-card?district='.urlencode($districtSlug ?: 'dhaka');

        $selected = ! empty($cards) ? $cards : ['prayer', 'weather', 'date', 'history'];
        $lines = [];
        $header = $orgName ? "📰 {$orgName} — আজকের ডেইলি আপডেট ({$districtBn})" : "✨ আজকের ডেইলি আপডেট ({$districtBn})";
        $lines[] = $header;

        if (in_array('date', $selected, true) && ! empty($bundle['dates'])) {
            $d = $bundle['dates'];
            $lines[] = '';
            $lines[] = '📅 আজকের তারিখ:';
            if (! empty($d['english_bn'])) {
                $lines[] = "• ইংরেজি: {$d['english_bn']}";
            }
            if (! empty($d['bangla'])) {
                $lines[] = "• বাংলা: {$d['bangla']}";
            }
            if (! empty($d['hijri'])) {
                $lines[] = "• হিজরি: {$d['hijri']}";
            }
        }

        if (in_array('prayer', $selected, true) && ! empty($bundle['prayerTimes'])) {
            $p = $bundle['prayerTimes'];
            $lines[] = '';
            $lines[] = "🕌 নামাজের সময়সূচি ({$districtBn}):";
            $lines[] = '• ফজর: '.($p['fajr'] ?? '—').' | যোহর: '.($p['dhuhr'] ?? '—');
            $lines[] = '• আসর: '.($p['asr'] ?? '—').' | মাগরিব: '.($p['maghrib'] ?? '—').' | ইশা: '.($p['isha'] ?? '—');
            $sehri = $p['sehri_end'] ?? $p['sehri'] ?? null;
            if (! empty($sehri) && ! empty($p['iftar'])) {
                $lines[] = "• সাহরি শেষ: {$sehri} | ইফতার: {$p['iftar']}";
            }
        }

        if (in_array('weather', $selected, true) && ! empty($bundle['weather'])) {
            $w = $bundle['weather'];
            $tempVal = $w['temp_bn'] ?? (isset($w['temp_c']) ? $this->dailyData->toBanglaDigits((string) $w['temp_c']).'°সে' : '—');
            $humidityVal = $w['humidity_bn'] ?? (isset($w['humidity']) ? $this->dailyData->toBanglaDigits((string) $w['humidity']).'%' : '—');
            $lines[] = '';
            $lines[] = "🌤️ আবহাওয়া ({$districtBn}): {$tempVal} — ".($w['condition_bn'] ?? 'স্বাভাবিক');
            $lines[] = "• আর্দ্রতা: {$humidityVal}".(! empty($w['wind_bn']) ? " | বাতাস: {$w['wind_bn']}" : '');
        }

        if (in_array('history', $selected, true) && ! empty($bundle['history'])) {
            $hist = is_array($bundle['history']) ? $bundle['history'] : [];
            $firstEvent = isset($hist['text']) || isset($hist['year']) ? $hist : ($hist[0] ?? null);
            if ($firstEvent) {
                $lines[] = '';
                $text = is_array($firstEvent)
                    ? trim((string) (($firstEvent['year'] ?? '').' — '.($firstEvent['text'] ?? $firstEvent['event_bn'] ?? $firstEvent['event'] ?? '')))
                    : (string) $firstEvent;
                if ($text !== '' && $text !== '—') {
                    $lines[] = "📜 ইতিহাসের আজকের দিনে: {$text}";
                }
            }
        }

        $lines[] = '';
        $lines[] = "🖼️ ডেইলি ফটোকার্ড তৈরি করুন: {$cardUrl}";

        return [
            'message' => implode("\n", $lines),
            'district_bn' => $districtBn,
            'card_url' => $cardUrl,
            'bundle' => $bundle,
        ];
    }

    /**
     * Dispatch the daily card post across configured Telegram, Facebook Page, and/or Webhook destinations.
     *
     * @return array{success: bool, channels: list<string>, errors: list<string>, summary: string}
     */
    public function dispatchForBrand(UserNewsBrand $brand): array
    {
        $cards = is_array($brand->daily_autopost_cards) && ! empty($brand->daily_autopost_cards)
            ? $brand->daily_autopost_cards
            : ['prayer', 'weather', 'date', 'history'];

        $payload = $this->buildDailyPostPayload(
            (string) ($brand->daily_autopost_district ?: 'dhaka'),
            $cards,
            $brand->org_name ?: null
        );

        $sentChannels = [];
        $errors = [];

        // Generate an actual HD Daily Photo Card PNG so Telegram & Facebook receive a real graphic card!
        $cardRender = app(SocialCardRenderService::class)->renderDailyCard(
            $payload['bundle'],
            $brand->org_name ?: 'ATRBD',
            (string) \App\Models\PlatformSetting::get('primary_color', '#0a6b0a'),
            $cards
        );
        $cardFilePath = $cardRender['ok'] ? $cardRender['path'] : null;

        // 1. Telegram Bot API (sendPhoto with card when available, fallback to sendMessage)
        $tgToken = trim((string) ($brand->telegram_bot_token ?? ''));
        $tgChat = trim((string) ($brand->telegram_channel_id ?? ''));
        if ($tgToken !== '' && $tgChat !== '') {
            try {
                if ($cardFilePath && is_file($cardFilePath)) {
                    $res = Http::withOptions(['force_ip_resolve' => 'v4'])
                        ->timeout(25)
                        ->attach('photo', file_get_contents($cardFilePath), basename($cardFilePath))
                        ->post("https://api.telegram.org/bot{$tgToken}/sendPhoto", [
                            'chat_id' => $tgChat,
                            'caption' => mb_substr($payload['message'], 0, 1000),
                        ]);
                } else {
                    $res = Http::withOptions(['force_ip_resolve' => 'v4'])
                        ->timeout(15)
                        ->post("https://api.telegram.org/bot{$tgToken}/sendMessage", [
                            'chat_id' => $tgChat,
                            'text' => $payload['message'],
                            'disable_web_page_preview' => false,
                        ]);
                }

                if ($res->successful() && (bool) $res->json('ok')) {
                    $sentChannels[] = 'Telegram';
                } else {
                    $errors[] = 'Telegram: '.(string) ($res->json('description') ?: 'HTTP '.$res->status());
                }
            } catch (\Throwable $e) {
                $errors[] = 'Telegram: '.$e->getMessage();
            }
        }

        // 2. Facebook Page Graph API (upload HD PNG card to /photos when available, else /feed)
        $fbPageId = trim((string) ($brand->fb_page_id ?? ''));
        $fbToken = trim((string) ($brand->fb_page_access_token ?? ''));
        if ($fbPageId !== '' && $fbToken !== '') {
            try {
                $graphVersion = app(MetaGraphService::class)->graphVersion();
                if ($cardFilePath && is_file($cardFilePath)) {
                    $res = Http::withOptions(['force_ip_resolve' => 'v4'])
                        ->timeout(35)
                        ->attach('source', file_get_contents($cardFilePath), basename($cardFilePath))
                        ->post("https://graph.facebook.com/{$graphVersion}/{$fbPageId}/photos", [
                            'caption' => $payload['message'],
                            'published' => 'true',
                            'access_token' => $fbToken,
                        ]);
                } else {
                    $res = Http::withOptions(['force_ip_resolve' => 'v4'])
                        ->timeout(15)
                        ->asForm()
                        ->post("https://graph.facebook.com/{$graphVersion}/{$fbPageId}/feed", [
                            'message' => $payload['message'],
                            'link' => $payload['card_url'],
                            'access_token' => $fbToken,
                        ]);
                }

                if ($res->successful() && ($res->json('id') || $res->json('post_id'))) {
                    $sentChannels[] = 'Facebook Page';
                } else {
                    $errors[] = 'Facebook: '.(string) ($res->json('error.message') ?: 'HTTP '.$res->status());
                }
            } catch (\Throwable $e) {
                $errors[] = 'Facebook: '.$e->getMessage();
            }
        }

        // 3. Custom Webhook (Zapier / Make / n8n / News Portal)
        $webhookUrl = trim((string) ($brand->autopost_webhook_url ?? ''));
        if ($webhookUrl !== '' && app(NewsArticleExtractorService::class)->isPublicHttpUrl($webhookUrl)) {
            try {
                $res = Http::withOptions(['force_ip_resolve' => 'v4', 'allow_redirects' => false])
                    ->timeout(15)
                    ->post($webhookUrl, [
                        'source' => 'atrbd_daily_card',
                        'org_name' => $brand->org_name,
                        'district' => $brand->daily_autopost_district ?: 'dhaka',
                        'district_bn' => $payload['district_bn'],
                        'message' => $payload['message'],
                        'card_url' => $payload['card_url'],
                        'sent_at' => now('Asia/Dhaka')->toIso8601String(),
                    ]);

                if ($res->successful()) {
                    $sentChannels[] = 'Webhook';
                } else {
                    $errors[] = 'Webhook: HTTP '.$res->status();
                }
            } catch (\Throwable $e) {
                $errors[] = 'Webhook: '.$e->getMessage();
            }
        }

        if (empty($sentChannels) && empty($errors)) {
            $errors[] = 'কোনো অটো-পোস্ট চ্যানেল (Telegram Bot, Facebook Page Token বা Webhook URL) কনফিগার করা নেই।';
        }

        $success = ! empty($sentChannels);
        $summary = $success
            ? 'সফলভাবে পোস্ট হয়েছে: '.implode(', ', $sentChannels).(! empty($errors) ? ' (ত্রুটি: '.implode(' | ', $errors).')' : '')
            : 'ব্যর্থ: '.implode(' | ', $errors);

        $brand->update([
            'daily_autopost_last_run_at' => now(),
            'daily_autopost_last_status' => $success ? 'sent' : 'failed',
            'daily_autopost_last_message' => mb_substr($summary, 0, 500),
        ]);

        return [
            'success' => $success,
            'channels' => $sentChannels,
            'errors' => $errors,
            'summary' => $summary,
        ];
    }
}
