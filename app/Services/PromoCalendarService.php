<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\SocialScheduledPost;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;

class PromoCalendarService
{
    public function __construct(
        private readonly PromoContentService $contentService,
        private readonly PromoCardRenderService $cardRenderer
    ) {}

    /**
     * Retrieve normalized weekly calendar settings.
     *
     * @return array<string, mixed>
     */
    public function getSettings(): array
    {
        $rawPlan = PlatformSetting::get('promo_calendar_plan', []);
        $defaults = PlatformSetting::defaultPromoWeeklyPlan();
        $allowedKeys = array_column(PromoContentService::presets(), 'key');
        $allowedThemes = array_keys(PromoCardRenderService::themes());

        $byDay = [];
        if (is_array($rawPlan)) {
            foreach ($rawPlan as $row) {
                if (is_array($row) && isset($row['day'])) {
                    $byDay[(string) $row['day']] = $row;
                }
            }
        }

        $plan = [];
        foreach ($defaults as $def) {
            $saved = $byDay[$def['day']] ?? [];
            $fKey = (string) ($saved['feature_key'] ?? $def['feature_key']);
            $theme = (string) ($saved['theme'] ?? $def['theme']);
            $plan[] = [
                'day' => $def['day'],
                'label_bn' => $def['label_bn'],
                'enabled' => filter_var($saved['enabled'] ?? $def['enabled'], FILTER_VALIDATE_BOOLEAN),
                'feature_key' => in_array($fKey, $allowedKeys, true) ? $fKey : $def['feature_key'],
                'theme' => in_array($theme, $allowedThemes, true) ? $theme : $def['theme'],
            ];
        }

        $mode = (string) PlatformSetting::get('promo_calendar_mode', 'approval');
        $lang = (string) PlatformSetting::get('promo_calendar_language', 'bn');
        $time = (string) PlatformSetting::get('promo_calendar_time', '10:00');
        if (! preg_match('/^\d{2}:\d{2}$/', $time)) {
            $time = '10:00';
        }

        return [
            'enabled' => (bool) PlatformSetting::get('promo_calendar_enabled', false),
            'mode' => in_array($mode, ['approval', 'auto'], true) ? $mode : 'approval',
            'time' => $time,
            'language' => in_array($lang, ['bn', 'en'], true) ? $lang : 'bn',
            'plan' => $plan,
        ];
    }

    /**
     * Save validated calendar settings and 7-day plan.
     *
     * @param  array<string, mixed>  $data
     */
    public function saveSettings(array $data): void
    {
        $defaults = PlatformSetting::defaultPromoWeeklyPlan();
        $allowedKeys = array_column(PromoContentService::presets(), 'key');
        $allowedThemes = array_keys(PromoCardRenderService::themes());

        $byDay = [];
        foreach (($data['plan'] ?? []) as $row) {
            if (is_array($row) && isset($row['day'])) {
                $byDay[(string) $row['day']] = $row;
            }
        }

        $normalizedPlan = [];
        foreach ($defaults as $def) {
            $row = $byDay[$def['day']] ?? [];
            $fKey = (string) ($row['feature_key'] ?? $def['feature_key']);
            $theme = (string) ($row['theme'] ?? $def['theme']);
            $normalizedPlan[] = [
                'day' => $def['day'],
                'label_bn' => $def['label_bn'],
                'enabled' => filter_var($row['enabled'] ?? $def['enabled'], FILTER_VALIDATE_BOOLEAN),
                'feature_key' => in_array($fKey, $allowedKeys, true) ? $fKey : $def['feature_key'],
                'theme' => in_array($theme, $allowedThemes, true) ? $theme : $def['theme'],
            ];
        }

        PlatformSetting::set('promo_calendar_enabled', (bool) ($data['enabled'] ?? false), 'boolean');
        PlatformSetting::set('promo_calendar_mode', ($data['mode'] ?? 'approval') === 'auto' ? 'auto' : 'approval', 'string');
        PlatformSetting::set('promo_calendar_time', preg_match('/^\d{2}:\d{2}$/', (string) ($data['time'] ?? '')) ? (string) $data['time'] : '10:00', 'string');
        PlatformSetting::set('promo_calendar_language', ($data['language'] ?? 'bn') === 'en' ? 'en' : 'bn', 'string');
        PlatformSetting::set('promo_calendar_plan', $normalizedPlan, 'json');
        PlatformSetting::clearCache();
    }

    /**
     * Generate idempotent daily promo drafts (or auto-scheduled posts) for the next $days days.
     *
     * @param  list<string>  $channels
     * @return array{ok: bool, created: int, skipped: int, message: string}
     */
    public function generateDays(
        int $days,
        int $userId,
        array $channels = ['facebook', 'youtube', 'linkedin'],
        ?string $modeOverride = null
    ): array {
        if (! Schema::hasTable('social_scheduled_posts')) {
            return ['ok' => false, 'created' => 0, 'skipped' => 0, 'message' => 'social_scheduled_posts টেবিলটি পাওয়া যায়নি।'];
        }

        $days = max(1, min(30, $days));
        $cfg = $this->getSettings();
        $mode = $modeOverride && in_array($modeOverride, ['approval', 'auto'], true) ? $modeOverride : $cfg['mode'];
        [$hour, $minute] = array_map('intval', explode(':', $cfg['time']));

        $planByDay = [];
        foreach ($cfg['plan'] as $row) {
            $planByDay[$row['day']] = $row;
        }

        $accountsByChannel = [
            'facebook' => Schema::hasTable('social_accounts')
                ? SocialAccount::where('platform', 'facebook_page')->where('is_active', true)->orderByDesc('is_default')->first()
                : null,
            'youtube' => Schema::hasTable('social_accounts')
                ? SocialAccount::where('platform', 'youtube_channel')->where('is_active', true)->orderByDesc('is_default')->first()
                : null,
            'linkedin' => Schema::hasTable('social_accounts')
                ? SocialAccount::where('platform', 'linkedin')->where('is_active', true)->orderByDesc('is_default')->first()
                : null,
        ];

        $validChannels = array_values(array_intersect($channels, ['facebook', 'youtube', 'linkedin']));
        if ($validChannels === []) {
            $validChannels = ['facebook', 'youtube', 'linkedin'];
        }

        $created = 0;
        $skipped = 0;
        $start = Carbon::now('Asia/Dhaka')->startOfDay();
        if (Carbon::now('Asia/Dhaka')->hour >= $hour) {
            $start->addDay();
        }

        $hasHashCol = Schema::hasColumn('social_scheduled_posts', 'source_hash');

        for ($i = 0; $i < $days; $i++) {
            $targetDate = $start->copy()->addDays($i)->setTime($hour, $minute, 0);
            $dayCode = strtolower($targetDate->format('D'));
            $slot = $planByDay[$dayCode] ?? null;
            if (! $slot || ! $slot['enabled']) {
                continue;
            }

            $dateStr = $targetDate->format('Y-m-d');
            $featureKey = (string) $slot['feature_key'];
            $theme = (string) $slot['theme'];

            // Generate copy pack once per day (fast template mode for bulk calendar runs)
            $pack = $this->generateDayPackFast($featureKey, $cfg['language']);

            $cardCache = [];
            foreach ($validChannels as $ch) {
                $account = $accountsByChannel[$ch] ?? null;
                $hash = hash('sha256', "promo_cal|{$dateStr}|{$ch}");

                if ($hasHashCol && SocialScheduledPost::where('source_hash', $hash)->exists()) {
                    $skipped++;

                    continue;
                }

                $format = match ($ch) {
                    'linkedin' => 'linkedin',
                    'youtube' => 'youtube_shorts',
                    default => 'facebook',
                };

                if (! isset($cardCache[$format])) {
                    $cardCache[$format] = $this->cardRenderer->renderPromoCard([
                        'badge' => $pack['badge'],
                        'headline' => $pack['headline'],
                        'subtitle' => $pack['subtitle'],
                        'bullets' => $pack['bullets'],
                        'cta_text' => $pack['cta_text'],
                        'display_url' => $pack['display_url'],
                        'theme' => $theme,
                        'format' => $format,
                    ]);
                }

                $mediaUrl = ($cardCache[$format]['ok'] ?? false) ? ($cardCache[$format]['url'] ?? null) : null;

                $caption = match ($ch) {
                    'youtube' => trim($pack['copy']['youtube']['description']."\n\nTags: ".$pack['copy']['youtube']['tags']),
                    'linkedin' => $pack['copy']['linkedin']['post_text'],
                    default => $pack['copy']['facebook']['caption'],
                };

                $firstComment = $ch === 'facebook' ? ($pack['copy']['facebook']['first_comment'] ?? null) : null;
                $title = $ch === 'youtube' ? $pack['copy']['youtube']['title'] : $pack['headline'];

                $platformValue = match ($ch) {
                    'linkedin' => 'linkedin',
                    'youtube' => 'youtube_channel',
                    default => 'facebook_page',
                };

                $mediaType = $ch === 'youtube' ? 'reel' : ($mediaUrl ? 'photo' : 'text');
                $status = ($mode === 'auto' && $account !== null) ? 'scheduled' : 'draft';

                $payload = [
                    'user_id' => $userId,
                    'social_account_id' => $account?->id,
                    'platform' => $platformValue,
                    'media_type' => $mediaType,
                    'source_type' => 'promo_calendar',
                    'title' => mb_substr($title, 0, 220),
                    'caption' => $caption,
                    'first_comment' => $firstComment,
                    'media_url' => $mediaUrl,
                    'scheduled_at' => $targetDate->copy()->utc(),
                    'status' => $status,
                ];
                if ($hasHashCol) {
                    $payload['source_hash'] = $hash;
                }

                SocialScheduledPost::create($payload);
                $created++;
            }
        }

        $modeLabel = $mode === 'auto' ? 'শিডিউল' : 'ড্রাফট (অনুমোদনের অপেক্ষায়)';

        return [
            'ok' => true,
            'created' => $created,
            'skipped' => $skipped,
            'message' => "{$days} দিনের প্ল্যান থেকে {$created}টি পোস্ট {$modeLabel} হিসেবে তৈরি হয়েছে"
                .($skipped > 0 ? " ({$skipped}টি আগে থেকেই ছিল, স্কিপ করা হয়েছে)।" : '।'),
        ];
    }

    /**
     * Load promo calendar & studio queue items for Super Admin Approval Queue.
     *
     * @return array<string, mixed>
     */
    public function queuePayload(): array
    {
        if (! Schema::hasTable('social_scheduled_posts')) {
            return [
                'items' => [],
                'counts' => ['draft' => 0, 'scheduled' => 0, 'published' => 0, 'failed' => 0],
            ];
        }

        $baseQuery = SocialScheduledPost::whereIn('source_type', ['promo_calendar', 'promo_studio']);

        $counts = [
            'draft' => (clone $baseQuery)->where('status', 'draft')->count(),
            'scheduled' => (clone $baseQuery)->where('status', 'scheduled')->count(),
            'published' => (clone $baseQuery)->where('status', 'published')->count(),
            'failed' => (clone $baseQuery)->where('status', 'failed')->count(),
        ];

        $items = (clone $baseQuery)
            ->with('account:id,account_name,platform')
            ->orderByRaw("CASE WHEN status = 'draft' THEN 0 WHEN status = 'scheduled' THEN 1 WHEN status = 'failed' THEN 2 ELSE 3 END")
            ->orderBy('scheduled_at')
            ->take(90)
            ->get()
            ->map(fn (SocialScheduledPost $p) => [
                'id' => $p->id,
                'platform' => $p->platform,
                'media_type' => $p->media_type,
                'source_type' => $p->source_type,
                'social_account_id' => $p->social_account_id,
                'account_name' => $p->account?->account_name,
                'title' => $p->title,
                'caption' => $p->caption,
                'first_comment' => $p->first_comment,
                'media_url' => $p->media_url,
                'status' => $p->status,
                'scheduled_at' => $p->scheduled_at?->setTimezone('Asia/Dhaka')->format('Y-m-d\TH:i'),
                'scheduled_label' => $p->scheduled_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'published_label' => $p->published_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'remote_permalink' => $p->remote_permalink,
                'error_message' => $p->error_message,
            ])
            ->values()
            ->all();

        return [
            'items' => $items,
            'counts' => $counts,
        ];
    }

    /**
     * Fast template-backed daily promo pack (avoids slow 30-day LLM HTTP fanouts).
     *
     * @return array<string, mixed>
     */
    private function generateDayPackFast(string $featureKey, string $language): array
    {
        $preset = $this->contentService->findPreset($featureKey);
        $baseUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/');
        if (! str_starts_with($baseUrl, 'http')) {
            $baseUrl = 'https://atrbd.com';
        }
        $path = (string) ($preset['path'] ?? '/');
        $cleanUrl = $baseUrl.$path;
        $slug = 'cal_'.preg_replace('/[^a-z0-9_]+/', '_', strtolower($featureKey));

        $fbUrl = $cleanUrl.(str_contains($cleanUrl, '?') ? '&' : '?')."utm_source=facebook&utm_medium=social&utm_campaign={$slug}";
        $ytUrl = $cleanUrl.(str_contains($cleanUrl, '?') ? '&' : '?')."utm_source=youtube&utm_medium=social&utm_campaign={$slug}";
        $liUrl = $cleanUrl.(str_contains($cleanUrl, '?') ? '&' : '?')."utm_source=linkedin&utm_medium=social&utm_campaign={$slug}";

        $headline = (string) $preset['headline'];
        $subtitle = (string) $preset['subtitle'];
        $bullets = array_values($preset['bullets']);
        $bulletLines = implode("\n", array_map(fn ($b) => '✅ '.$b, $bullets));

        $copy = $language === 'en'
            ? [
                'facebook' => [
                    'caption' => "🚀 {$headline}\n\n{$subtitle}\n\n{$bulletLines}\n\n👉 Try it free — link in the first comment!\n\n#ATRBD #Bangladesh #FreeTools #DesignTools",
                    'first_comment' => "Try it here: {$fbUrl}",
                ],
                'youtube' => [
                    'title' => mb_strimwidth($headline.' | ATRBD', 0, 95, ''),
                    'description' => "{$headline}\n{$subtitle}\n\n{$bulletLines}\n\n{$ytUrl}\n\n#ATRBD #Shorts #Bangladesh",
                    'tags' => 'ATRBD, Bangladesh, Photo Frame, News Card, Free Tools',
                ],
                'linkedin' => [
                    'post_text' => "{$headline}\n\n{$subtitle}\n\n{$bulletLines}\n\nExplore ATRBD: {$liUrl}\n\n#ATRBD #Bangladesh #MediaTech #DigitalTools",
                ],
            ]
            : [
                'facebook' => [
                    'caption' => "✨ {$headline}\n\n{$subtitle}\n\n{$bulletLines}\n\n👉 এখনই ফ্রিতে ব্যবহার করতে প্রথম কমেন্টের লিংকে ক্লিক করুন!\n\n#ATRBD #PhotoFrame #NewsCard #Bangladesh #FreeTools",
                    'first_comment' => "সরাসরি ব্যবহার করুন: {$fbUrl}",
                ],
                'youtube' => [
                    'title' => mb_strimwidth($headline.' | ATRBD', 0, 95, ''),
                    'description' => "{$headline}\n{$subtitle}\n\n{$bulletLines}\n\nলিংক: {$ytUrl}\n\n#ATRBD #Shorts #BanglaTech #Bangladesh",
                    'tags' => 'ATRBD, ফটো ফ্রেম, নিউজ কার্ড মেকার, বাংলা টুলস, Bangladesh',
                ],
                'linkedin' => [
                    'post_text' => "{$headline}\n\n{$subtitle}\n\nবাংলাদেশের ক্রিয়েটর, সংবাদমাধ্যম ও প্রতিষ্ঠানের জন্য ATRBD:\n{$bulletLines}\n\nবিস্তারিত দেখুন: {$liUrl}\n\n#ATRBD #Bangladesh #MediaTech #DigitalProductivity",
                ],
            ];

        return [
            'badge' => (string) $preset['badge'],
            'headline' => $headline,
            'subtitle' => $subtitle,
            'bullets' => $bullets,
            'cta_text' => (string) $preset['cta_text'],
            'display_url' => 'atrbd.com'.($path === '/' ? '' : $path),
            'copy' => $copy,
        ];
    }
}
