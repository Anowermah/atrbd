<?php

namespace App\Services;

use App\Jobs\PublishSocialPostJob;
use App\Jobs\RunSocialRuleJob;
use App\Models\PlatformSetting;
use App\Models\SocialAutoRule;
use App\Models\SocialScheduledPost;
use App\Models\UserNotification;
use App\Models\UserSubscription;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;

class SocialAutomationEngine
{
    public function __construct(
        private readonly MetaGraphService $meta,
        private readonly SocialCardRenderService $renderer,
        private readonly BangladeshDailyDataService $dailyData,
        private readonly DailyAutoPostService $dailyAutoPost,
        private readonly NewsAutomationService $newsAutomation,
        private readonly NewsArticleExtractorService $extractor
    ) {}

    /**
     * Publish a single SocialScheduledPost right now across its target Facebook Page (+ optional Instagram).
     *
     * @return array{ok: bool, message: string}
     */
    public function publishScheduledPost(SocialScheduledPost $post, bool $isManualAttempt = false): array
    {
        $account = $post->account;
        if (! $account || ! $account->is_active) {
            $post->update([
                'status' => 'failed',
                'processing_started_at' => null,
                'error_message' => 'যুক্ত সোশ্যাল অ্যাকাউন্ট/চ্যানেলটি নিষ্ক্রিয় বা পাওয়া যায়নি।',
            ]);

            return ['ok' => false, 'message' => 'যুক্ত সোশ্যাল অ্যাকাউন্ট/চ্যানেলটি নিষ্ক্রিয় বা পাওয়া যায়নি।'];
        }

        if ($isManualAttempt) {
            $post->retry_count = 0;
            $post->next_retry_at = null;
        }

        $post->update([
            'status' => 'processing',
            'processing_started_at' => now(),
            'error_message' => null,
        ]);

        $extraMsg = '';

        if ($account->platform === 'telegram_channel') {
            if (! (bool) PlatformSetting::get('telegram_autopost_enabled', true)) {
                $res = ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'সুপার অ্যাডমিন Telegram অটো-পোস্ট সাময়িকভাবে বন্ধ রেখেছেন।'];
            } else {
                $tg = app(TelegramBotService::class);
                $tgToken = trim((string) $account->access_token) ?: null;
                $tgCaption = trim($post->caption.(! empty($post->first_comment) ? "\n\n".$post->first_comment : ''));
                if ($post->media_type === 'reel' && ! empty($post->media_url)) {
                    $tgRes = $tg->sendVideo($account->account_id, $post->media_url, $tgCaption, $tgToken);
                } elseif ($post->media_type === 'photo' && ! empty($post->media_url)) {
                    $tgRes = $tg->sendPhoto($account->account_id, $post->media_url, $tgCaption, null, $tgToken);
                } else {
                    $tgRes = $tg->sendMessage($account->account_id, $tgCaption, null, $tgToken);
                }
                $cleanHandle = ltrim($account->account_id, '@');
                $permalink = (! str_starts_with($account->account_id, '-') && ! empty($tgRes['message_id']))
                    ? "https://t.me/{$cleanHandle}/{$tgRes['message_id']}"
                    : null;
                $res = [
                    'ok' => $tgRes['ok'],
                    'post_id' => $tgRes['message_id'],
                    'permalink' => $permalink,
                    'message' => $tgRes['ok'] ? 'Telegram চ্যানেলে সফলভাবে প্রকাশিত হয়েছে!' : ('Telegram ত্রুটি: '.($tgRes['error'] ?: 'Unknown error')),
                ];
            }
        } elseif ($account->platform === 'linkedin') {
            if (! (bool) PlatformSetting::get('linkedin_autopost_enabled', true)) {
                $res = ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'সুপার অ্যাডমিন LinkedIn অটো-পোস্ট সাময়িকভাবে বন্ধ রেখেছেন।'];
            } else {
                $localMedia = ! empty($post->media_url) ? $this->meta->resolveLocalStoragePath($post->media_url) : null;
                $res = app(LinkedInService::class)->publishPost($account, $post->caption, $localMedia);
            }
        } elseif ($account->platform === 'youtube_channel') {
            if (! (bool) PlatformSetting::get('youtube_autopost_enabled', true)) {
                $res = ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'সুপার অ্যাডমিন YouTube Shorts অটো-পোস্ট সাময়িকভাবে বন্ধ রেখেছেন।'];
            } else {
                $videoPath = null;
                if (! empty($post->media_url)) {
                    $localMedia = $this->meta->resolveLocalStoragePath($post->media_url);
                    if ($localMedia && is_file($localMedia)) {
                        if (str_ends_with(strtolower($localMedia), '.mp4')) {
                            $videoPath = $localMedia;
                        } else {
                            // Auto-convert HD PNG card (+ optional AI TTS voice) to 9:16 MP4 Short via FFmpeg
                            $voicePath = (bool) PlatformSetting::get('social_reels_ai_voice_enabled', true)
                                ? $this->trySynthesizeVoiceForReel(trim(($post->title ?: '').'. '.mb_substr(strip_tags($post->caption), 0, 220)))
                                : null;
                            $reelGen = $this->renderer->renderReelFromCard($localMedia, 10, $voicePath, true);
                            if ($reelGen['ok'] && ! empty($reelGen['path'])) {
                                $videoPath = $reelGen['path'];
                            }
                        }
                    }
                }

                if (! $videoPath) {
                    $res = [
                        'ok' => false,
                        'post_id' => null,
                        'permalink' => null,
                        'message' => 'YouTube Shorts আপলোডের জন্য MP4 ভিডিও অথবা সার্ভারে FFmpeg থাকা প্রয়োজন।',
                    ];
                } else {
                    $ytDesc = trim($post->caption.(! empty($post->first_comment) ? "\n\n".$post->first_comment : ''));
                    $res = app(YouTubeService::class)->uploadShort(
                        $account,
                        $videoPath,
                        $post->title ?: mb_substr($post->caption, 0, 80) ?: 'ATRBD News Short',
                        $ytDesc
                    );
                }
            }
        } else {
            $effectiveFirstComment = (bool) PlatformSetting::get('fb_auto_first_comment_enabled', true)
                ? $post->first_comment
                : null;

            if ($post->media_type === 'reel' && ! empty($post->media_url)) {
                $res = $this->meta->publishReel($account, $post->media_url, $post->caption, $effectiveFirstComment);
            } elseif ($post->media_type === 'photo' && ! empty($post->media_url)) {
                $res = $this->meta->publishPhoto($account, $post->media_url, $post->caption, $effectiveFirstComment);
            } else {
                $res = $this->meta->publishText($account, $post->caption, null, $effectiveFirstComment);
            }

            if ($res['ok'] && in_array($post->platform, ['instagram_business', 'both'], true) && ! empty($account->ig_account_id) && ! empty($post->media_url)) {
                $igRes = $this->meta->publishInstagram($account, $post->media_type === 'reel' ? 'reel' : 'photo', $post->media_url, $post->caption);
                $extraMsg = $igRes['ok'] ? ' + Instagram-এও পোস্ট হয়েছে।' : ' (Instagram ত্রুটি: '.$igRes['message'].')';
            }
        }

        if ($res['ok']) {
            $post->update([
                'status' => 'published',
                'remote_post_id' => $res['post_id'],
                'remote_permalink' => $res['permalink'],
                'published_at' => now(),
                'processing_started_at' => null,
                'next_retry_at' => null,
                'error_message' => null,
            ]);
            $account->update([
                'last_posted_at' => now(),
                'last_error' => null,
                'token_status' => 'active',
            ]);

            return ['ok' => true, 'message' => $res['message'].$extraMsg];
        }

        $attempts = ((int) $post->retry_count) + 1;
        $maxRetries = 3;
        $backoffMinutes = match ($attempts) {
            1 => 5,
            2 => 15,
            default => 60,
        };
        $shouldRetry = ! $isManualAttempt && $attempts < $maxRetries;

        $post->update([
            'status' => $shouldRetry ? 'scheduled' : 'failed',
            'retry_count' => $attempts,
            'next_retry_at' => $shouldRetry ? now()->addMinutes($backoffMinutes) : null,
            'processing_started_at' => null,
            'error_message' => mb_substr($res['message'], 0, 500),
        ]);
        $account->update([
            'last_error' => mb_substr($res['message'], 0, 500),
        ]);

        $retryNote = $shouldRetry ? " ({$backoffMinutes} মিনিট পর অটো রিট্রাই {$attempts}/{$maxRetries})" : '';

        if (! $shouldRetry) {
            $postLabel = $post->title ?: $post->source_type ?: 'Auto Post';
            $alertMsg = "“{$postLabel}” পোস্টটি ফেসবুকে প্রকাশ করা যায়নি: ".mb_substr($res['message'], 0, 180);
            if ($post->user_id) {
                UserNotification::notifyUser((int) $post->user_id, 'সোশ্যাল পোস্ট ব্যর্থ হয়েছে', $alertMsg, 'warning', '/social-automation');
            }
            UserNotification::notifyAdmins('সোশ্যাল অটো-পোস্ট ব্যর্থ', $alertMsg, 'warning', '/admin/social-automation');
        }

        return ['ok' => false, 'message' => $res['message'].$retryNote];
    }

    /**
     * Execute a recurring SocialAutoRule (generate fresh HD Card / Reel + Caption + Publish + Log).
     *
     * @return array{ok: bool, message: string, post_id?: int}
     */
    public function executeRule(SocialAutoRule $rule): array
    {
        $account = $rule->account;
        if (! $account || ! $account->is_active) {
            $rule->update([
                'last_run_at' => now(),
                'last_status' => 'failed',
                'last_message' => 'কোনো সক্রিয় ফেসবুক পেজ যুক্ত নেই।',
            ]);

            return ['ok' => false, 'message' => 'কোনো সক্রিয় ফেসবুক পেজ যুক্ত নেই।'];
        }

        $brandName = trim((string) ($rule->brand_name ?: $account->account_name ?: 'ATRBD'));
        $themeHex = (string) ($rule->theme_color ?: '#0a6b0a');
        $title = $rule->name;
        $caption = '';
        $firstComment = null;
        $cardRender = ['ok' => false, 'url' => null, 'path' => null, 'error' => null];

        $sourceHash = null;
        if ($rule->rule_type === 'daily_card') {
            $modules = is_array($rule->card_modules) && ! empty($rule->card_modules)
                ? $rule->card_modules
                : ['prayer', 'weather', 'date', 'history'];
            $district = (string) ($rule->district ?: 'dhaka');
            $payload = $this->dailyAutoPost->buildDailyPostPayload($district, $modules, $brandName);
            $caption = $payload['message'];
            $firstComment = $rule->add_first_comment_link ? 'আপনার জেলার ডেইলি ফটোকার্ড তৈরি করুন: '.$payload['card_url'] : null;
            $cardRender = $this->renderer->renderDailyCard($payload['bundle'], $brandName, $themeHex, $modules);
            $title = "ডেইলি কার্ড ({$payload['district_bn']})";
        } elseif ($rule->rule_type === 'ai_quote') {
            $generated = $this->generateAiQuoteContent((string) ($rule->ai_topic ?: 'islamic'), $rule->custom_prompt);
            $title = $generated['headline'];
            $caption = $generated['caption'];
            $firstComment = $rule->add_first_comment_link
                ? 'আরও সুন্দর ইসলামিক ও বাংলা ফটোকার্ড তৈরি করুন: '.rtrim((string) config('app.url', 'https://atrbd.com'), '/')
                : null;
            $cardRender = $this->renderer->renderQuoteCard(
                $generated['headline'],
                $generated['body'],
                $generated['category_label'],
                $brandName,
                $themeHex
            );
        } elseif ($rule->rule_type === 'rss_news') {
            $rssUrl = trim((string) ($rule->rss_url ?? ''));
            if ($rssUrl === '') {
                $rule->update([
                    'last_run_at' => now(),
                    'last_status' => 'failed',
                    'last_message' => 'RSS ফিড URL দেওয়া হয়নি।',
                ]);

                return ['ok' => false, 'message' => 'RSS ফিড URL দেওয়া হয়নি।'];
            }

            $items = $this->newsAutomation->fetchRssItems($rssUrl, 6);
            $picked = null;
            $pickedHash = null;
            foreach ($items as $item) {
                $hashKey = strtolower(trim((string) ($item['link'] ?? $item['guid'] ?? $item['title'] ?? '')));
                $itemHash = $hashKey !== '' ? hash('sha256', $hashKey) : null;

                $alreadyPosted = SocialScheduledPost::where('user_id', $rule->user_id)
                    ->where('source_type', 'rss_news')
                    ->where(function ($q) use ($item, $itemHash): void {
                        if ($itemHash && Schema::hasColumn('social_scheduled_posts', 'source_hash')) {
                            $q->where('source_hash', $itemHash)->orWhere('title', $item['title']);
                        } else {
                            $q->where('title', $item['title']);
                        }
                    })
                    ->exists();
                if (! $alreadyPosted) {
                    $picked = $item;
                    $pickedHash = $itemHash;
                    break;
                }
            }

            if (! $picked) {
                $rule->update([
                    'last_run_at' => now(),
                    'last_status' => 'skipped',
                    'last_message' => 'RSS ফিডে কোনো নতুন অপ্রকাশিত সংবাদ পাওয়া যায়নি।',
                ]);

                return ['ok' => true, 'message' => 'নতুন কোনো অপ্রকাশিত সংবাদ পাওয়া যায়নি।'];
            }

            $sourceHash = $pickedHash;

            $extracted = $this->extractor->extract($picked['link']);
            $photoUrl = $extracted['images'][0] ?? null;
            $dateBn = now('Asia/Dhaka')->format('d M Y');
            $title = $picked['title'];
            $caption = "📰 {$picked['title']}\n\n".($picked['summary'] ? mb_substr($picked['summary'], 0, 260)."\n\n" : '').'#BangladeshNews #BreakingNews #ATRBD';
            $fbFirstTpl = (string) PlatformSetting::get('fb_default_first_comment_template', 'বিস্তারিত পড়ুন লিংকে: {link}');
            $firstComment = $rule->add_first_comment_link ? str_replace('{link}', (string) $picked['link'], $fbFirstTpl) : null;
            $cardRender = $this->renderer->renderNewsCard($picked['title'], $photoUrl, $brandName, $themeHex, $dateBn);
        }

        $mediaType = $cardRender['ok'] ? 'photo' : 'text';
        $mediaUrl = $cardRender['ok'] ? $cardRender['url'] : null;
        $reelNote = '';

        // If user asked for Reel Video and FFmpeg is available, convert generated HD card (+ optional AI TTS voiceover) to 9:16 MP4 Reel
        if ($rule->media_format === 'reel_video' && $cardRender['ok'] && ! empty($cardRender['path'])) {
            $voicePath = null;
            if ((bool) PlatformSetting::get('social_reels_ai_voice_enabled', true)) {
                $voicePath = $this->trySynthesizeVoiceForReel(trim($title.'. '.mb_substr(strip_tags($caption), 0, 220)));
            }
            $reelRes = $this->renderer->renderReelFromCard($cardRender['path'], 10, $voicePath, true);
            if ($reelRes['ok'] && ! empty($reelRes['url'])) {
                $mediaType = 'reel';
                $mediaUrl = $reelRes['url'];
                if ($reelRes['has_audio']) {
                    $reelNote = ' (AI বাংলা ভয়েসওভারসহ রিলস)';
                }
            } else {
                $reelNote = ' (সার্ভারে FFmpeg না থাকায় ফটোকার্ড হিসেবে পোস্ট হয়েছে)';
            }
        }

        $post = SocialScheduledPost::create([
            'user_id' => $rule->user_id,
            'social_account_id' => $account->id,
            'platform' => $rule->cross_post_instagram && ! empty($account->ig_account_id) ? 'both' : 'facebook_page',
            'media_type' => $mediaType,
            'source_type' => $rule->rule_type,
            'source_hash' => $sourceHash,
            'title' => mb_substr($title, 0, 230),
            'caption' => $caption,
            'first_comment' => $firstComment,
            'media_url' => $mediaUrl,
            'scheduled_at' => now(),
            'status' => 'scheduled',
        ]);

        $pub = $this->publishScheduledPost($post);

        $rule->update([
            'last_run_at' => now(),
            'last_status' => $pub['ok'] ? 'sent' : 'failed',
            'last_message' => mb_substr($pub['message'].$reelNote, 0, 500),
            'total_posts' => $pub['ok'] ? ((int) $rule->total_posts + 1) : (int) $rule->total_posts,
        ]);

        return [
            'ok' => $pub['ok'],
            'message' => $pub['message'].$reelNote,
            'post_id' => $post->id,
        ];
    }

    /**
     * Run all due scheduled posts & due recurring auto-rules (called by Artisan scheduler & secure Web-Cron).
     *
     * @return array{posts_sent: int, posts_failed: int, rules_sent: int, rules_skipped: int, summary: string}
     */
    public function runDueJobs(bool $force = false): array
    {
        if (! (bool) PlatformSetting::get('social_automation_enabled', true)) {
            return ['posts_sent' => 0, 'posts_failed' => 0, 'rules_sent' => 0, 'rules_skipped' => 0, 'summary' => 'সোশ্যাল অটোমেশন বন্ধ আছে।'];
        }

        $postsSent = 0;
        $postsFailed = 0;
        $rulesSent = 0;
        $rulesSkipped = 0;

        // 1. Recover stuck 'processing' posts (>10 mins old) & run due scheduled posts
        if (Schema::hasTable('social_scheduled_posts')) {
            if (Schema::hasColumn('social_scheduled_posts', 'processing_started_at')) {
                $stuck = SocialScheduledPost::where('status', 'processing')
                    ->where(function ($q): void {
                        $q->where('processing_started_at', '<=', now()->subMinutes(10))
                            ->orWhere(function ($q2): void {
                                $q2->whereNull('processing_started_at')->where('updated_at', '<=', now()->subMinutes(10));
                            });
                    })
                    ->get();

                foreach ($stuck as $stuckPost) {
                    $attempts = ((int) $stuckPost->retry_count) + 1;
                    $stuckPost->update([
                        'status' => $attempts >= 3 ? 'failed' : 'scheduled',
                        'retry_count' => $attempts,
                        'next_retry_at' => $attempts >= 3 ? null : now()->addMinutes(5),
                        'processing_started_at' => null,
                        'error_message' => 'প্রসেসিং টাইমআউট — স্বয়ংক্রিয়ভাবে রিকভার করা হয়েছে।',
                    ]);
                }
            }

            $duePosts = SocialScheduledPost::with(['account', 'user'])
                ->where('status', 'scheduled')
                ->where(function ($q) use ($force) {
                    if (! $force) {
                        $q->whereNull('scheduled_at')->orWhere('scheduled_at', '<=', now());
                    }
                })
                ->where(function ($q) use ($force) {
                    if (! $force && Schema::hasColumn('social_scheduled_posts', 'next_retry_at')) {
                        $q->whereNull('next_retry_at')->orWhere('next_retry_at', '<=', now());
                    }
                })
                ->orderBy('scheduled_at')
                ->take(20)
                ->get();

            $useQueue = (bool) PlatformSetting::get('social_queue_async_enabled', false) && config('queue.default') !== 'sync';

            foreach ($duePosts as $post) {
                if ($useQueue) {
                    $post->update(['status' => 'processing', 'processing_started_at' => now()]);
                    PublishSocialPostJob::dispatch((int) $post->id);
                    $postsSent++;

                    continue;
                }

                $res = $this->publishScheduledPost($post);
                if ($res['ok']) {
                    $postsSent++;
                } else {
                    $postsFailed++;
                }
            }
        }

        // 2. Due Recurring Auto Rules
        if (Schema::hasTable('social_auto_rules')) {
            $nowDhaka = now('Asia/Dhaka');
            $todayDay = strtolower($nowDhaka->format('D')); // sat, sun, mon, tue, wed, thu, fri
            $requirePro = (bool) PlatformSetting::get('social_automation_require_pro', true);

            $rules = SocialAutoRule::with(['account', 'user'])
                ->where('is_active', true)
                ->get();

            foreach ($rules as $rule) {
                $user = $rule->user;
                if (! $user || ! $rule->account || ! $rule->account->is_active) {
                    $rulesSkipped++;

                    continue;
                }

                // Skip if already ran today (Bangladesh time) unless forced
                if (! $force && $rule->last_run_at && $rule->last_status === 'sent') {
                    $lastDate = Carbon::parse($rule->last_run_at)->setTimezone('Asia/Dhaka')->toDateString();
                    if ($lastDate === $nowDhaka->toDateString()) {
                        $rulesSkipped++;

                        continue;
                    }
                }

                // Check day of week filter
                if (! $force && is_array($rule->days_of_week) && ! empty($rule->days_of_week)) {
                    $allowedDays = array_map('strtolower', $rule->days_of_week);
                    if (! in_array($todayDay, $allowedDays, true)) {
                        $rulesSkipped++;

                        continue;
                    }
                }

                // Check schedule time window (within 0..25 minutes after target HH:MM)
                if (! $force) {
                    $target = trim((string) ($rule->schedule_time ?: '08:00'));
                    try {
                        $scheduledAt = Carbon::createFromFormat('Y-m-d H:i', $nowDhaka->toDateString().' '.$target, 'Asia/Dhaka');
                        $diff = $scheduledAt->diffInMinutes($nowDhaka, false);
                        if ($diff < 0 || $diff > 25) {
                            $rulesSkipped++;

                            continue;
                        }
                    } catch (\Throwable) {
                        $rulesSkipped++;

                        continue;
                    }
                }

                // Enforce PRO requirement (Admins exempt)
                if ($requirePro && ! $user->isAdmin()) {
                    $hasPro = Schema::hasTable('user_subscriptions') && UserSubscription::where('user_id', $user->id)
                        ->where('status', 'active')
                        ->where(function ($q) {
                            $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
                        })
                        ->exists();

                    if (! $hasPro) {
                        $rule->update([
                            'last_status' => 'skipped_no_pro',
                            'last_message' => 'সক্রিয় PRO সাবস্ক্রিপশন না থাকায় স্কিপ করা হয়েছে।',
                        ]);
                        $rulesSkipped++;

                        continue;
                    }
                }

                if ((bool) PlatformSetting::get('social_queue_async_enabled', false) && config('queue.default') !== 'sync') {
                    RunSocialRuleJob::dispatch((int) $rule->id);
                    $rulesSent++;

                    continue;
                }

                $res = $this->executeRule($rule);
                if ($res['ok']) {
                    $rulesSent++;
                } else {
                    $rulesSkipped++;
                }
            }
        }

        $summary = "শিডিউল পোস্ট: {$postsSent} সফল, {$postsFailed} ব্যর্থ · অটো-রুল: {$rulesSent} পোস্ট, {$rulesSkipped} স্কিপ।";
        PlatformSetting::set('cron_last_run_at', now('Asia/Dhaka')->format('d M Y, h:i A'), 'string');
        PlatformSetting::set('cron_last_summary', $summary, 'string');

        return [
            'posts_sent' => $postsSent,
            'posts_failed' => $postsFailed,
            'rules_sent' => $rulesSent,
            'rules_skipped' => $rulesSkipped,
            'summary' => $summary,
        ];
    }

    /**
     * Best-effort AI TTS MP3 voiceover generation for automated Reels when Cloud TTS is configured.
     */
    private function trySynthesizeVoiceForReel(string $narration): ?string
    {
        if (trim($narration) === '') {
            return null;
        }

        try {
            $tts = app(AiProviderService::class)->synthesizeSpeech(mb_substr($narration, 0, 320));
            if (! empty($tts['ok']) && ! empty($tts['url'])) {
                return $this->meta->resolveLocalStoragePath((string) $tts['url']);
            }
        } catch (\Throwable) {
            // Silently fall back to silent AAC reel audio when Cloud TTS isn't configured
        }

        return null;
    }

    /**
     * Generate fresh Bengali Quote / Islamic / Motivational card copy via active AI Provider (or curated fallback).
     *
     * @return array{headline: string, body: string, category_label: string, caption: string}
     */
    public function generateAiQuoteContent(string $topic = 'islamic', ?string $customPrompt = null): array
    {
        $topicMap = [
            'islamic' => ['label' => 'ইসলামিক বাণী ও আমল', 'hint' => 'একটি সুন্দর অনুপ্রেরণাদায়ক ইসলামিক উপদেশ বা দোয়ার অর্থ বাংলায় লিখুন।'],
            'motivational' => ['label' => 'আজকের অনুপ্রেরণা', 'hint' => 'সফলতা, পরিশ্রম ও আত্মবিশ্বাস নিয়ে একটি চমৎকার বাংলা মোটিভেশনাল উক্তি লিখুন।'],
            'tech' => ['label' => 'টেক ও ডিজিটাল টিপস', 'hint' => 'স্মার্টফোন, AI বা অনলাইন নিরাপত্তার একটি দরকারি বাংলা টিপস লিখুন।'],
            'health' => ['label' => 'সুস্থ থাকার টিপস', 'hint' => 'দৈনন্দিন সুস্থ জীবনযাপন নিয়ে একটি সহজ ও কার্যকর বাংলা টিপস লিখুন।'],
            'bangladesh' => ['label' => 'বাংলাদেশ ও সংস্কৃতি', 'hint' => 'বাংলাদেশের ইতিহাস, প্রকৃতি বা সংস্কৃতির একটি সুন্দর তথ্য বাংলায় লিখুন।'],
            'custom' => ['label' => 'বিশেষ পোস্ট', 'hint' => trim((string) ($customPrompt ?: 'একটি সুন্দর বাংলা শুভেচ্ছা ও অনুপ্রেরণামূলক পোস্ট লিখুন।'))],
        ];

        $meta = $topicMap[$topic] ?? $topicMap['islamic'];
        $ai = app(AiProviderService::class);

        if ($ai->activeConfig()['configured']) {
            $prompt = "You are a Bangladeshi social media graphic designer and copywriter.\n"
                ."Task: {$meta['hint']}\n"
                ."Output strictly in 3 labeled lines in pure Bengali:\n"
                ."HEADLINE: (short punchy title, max 8 words)\n"
                ."BODY: (2 short meaningful sentences for the poster card, max 28 words)\n"
                .'HASHTAGS: (4 relevant hashtags like #ATRBD #BanglaQuote)';

            $res = $ai->generateText($prompt, 320);
            if ($res['ok'] && ! empty($res['text'])) {
                $headline = '';
                $body = '';
                $hashtags = '#ATRBD #BanglaPost #DailyInspiration';
                foreach (preg_split('/\r?\n/', $res['text']) ?: [] as $line) {
                    $line = trim($line);
                    if (stripos($line, 'HEADLINE:') === 0) {
                        $headline = trim(substr($line, 9));
                    } elseif (stripos($line, 'BODY:') === 0) {
                        $body = trim(substr($line, 5));
                    } elseif (stripos($line, 'HASHTAGS:') === 0) {
                        $hashtags = trim(substr($line, 9));
                    }
                }
                if ($headline !== '') {
                    return [
                        'headline' => $headline,
                        'body' => $body ?: $headline,
                        'category_label' => $meta['label'],
                        'caption' => "✨ {$headline}\n\n".($body ? "{$body}\n\n" : '').$hashtags,
                    ];
                }
            }
        }

        // Curated rotating Bengali fallback if AI key isn't active
        $fallbacks = [
            'islamic' => [
                ['ধৈর্য ও কৃতজ্ঞতা মুমিনের শক্তি', 'কঠিন সময়ে ধৈর্য ধরুন এবং প্রতিটি নেয়ামতের জন্য আল্লাহর শুকরিয়া আদায় করুন। শান্তি অন্তরে নেমে আসবে।'],
                ['সত্য ও ন্যায়ের পথে অবিচল থাকুন', 'ছোট্ট একটি ভালো কাজও কখনো বৃথা যায় না। প্রতিদিন অন্তত একটি ভালো কাজের অভ্যাস গড়ুন।'],
            ],
            'motivational' => [
                ['প্রতিদিনের ছোট চেষ্টা বড় সাফল্য আনে', 'বড় লক্ষ্যে পৌঁছাতে হলে আজই প্রথম পদক্ষেপ নিন। ধারাবাহিক পরিশ্রমই আপনাকে সবার থেকে আলাদা করবে।'],
                ['নিজের ওপর বিশ্বাস রাখুন', 'যে কাজটি আজ কঠিন মনে হচ্ছে, নিয়মিত অনুশীলনে আগামীকাল সেটিই আপনার সবচেয়ে বড় শক্তি হয়ে উঠবে।'],
            ],
        ];
        $pool = $fallbacks[$topic] ?? $fallbacks['motivational'];
        $pick = $pool[now('Asia/Dhaka')->dayOfYear % count($pool)];

        return [
            'headline' => $pick[0],
            'body' => $pick[1],
            'category_label' => $meta['label'],
            'caption' => "✨ {$pick[0]}\n\n{$pick[1]}\n\n#ATRBD #BanglaQuote #DailyCard",
        ];
    }
}
