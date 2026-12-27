<?php

namespace App\Services;

use App\Models\CronJobLog;
use App\Models\PlatformSetting;
use App\Models\SocialScheduledPost;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class CronRunnerService
{
    public function __construct(
        private readonly SocialAutomationEngine $socialEngine
    ) {}

    /**
     * Execute one specific cron job or all jobs with an overlap mutex and persistent log history.
     *
     * @return array{ok: bool, job: string, status: string, summary: string, duration_ms: int, error: string|null}
     */
    public function runJob(string $jobKey, string $triggerSource = 'scheduler', bool $force = false): array
    {
        DatabaseAutoHealService::ensureExtendedSchema();

        $allowed = ['social', 'daily', 'news_pilot', 'cleanup', 'all'];
        $job = in_array($jobKey, $allowed, true) ? $jobKey : 'all';

        if ($job === 'all') {
            $lock = Cache::lock('atrbd:cron:all', 300);
            if (! $lock->get()) {
                $this->recordLog('all', $triggerSource, 'skipped_locked', 0, 0, 0, 'আগের ক্রন রান এখনো চলছে — ডুপ্লিকেট এড়াতে স্কিপ করা হয়েছে।', null);

                return [
                    'ok' => true,
                    'job' => 'all',
                    'status' => 'skipped_locked',
                    'summary' => 'আগের ক্রন রান এখনো চলছে — স্কিপ করা হয়েছে।',
                    'duration_ms' => 0,
                    'error' => null,
                ];
            }

            try {
                $t0 = microtime(true);
                $parts = [];
                $errors = [];
                $processed = 0;
                $failed = 0;

                if ((bool) PlatformSetting::get('cron_social_enabled', true) || $force) {
                    $s = $this->runSocial($triggerSource, $force);
                    $parts[] = $s['summary'];
                    $processed += $s['processed'];
                    $failed += $s['failed'];
                    if ($s['error']) {
                        $errors[] = 'social: '.$s['error'];
                    }
                }

                if ((bool) PlatformSetting::get('cron_daily_enabled', true) || $force) {
                    $d = $this->runDailyCard($triggerSource, $force);
                    $parts[] = $d['summary'];
                    $processed += $d['processed'];
                    $failed += $d['failed'];
                    if ($d['error']) {
                        $errors[] = 'daily: '.$d['error'];
                    }
                }

                if ((bool) PlatformSetting::get('cron_news_pilot_enabled', true) || $force) {
                    $n = $this->runNewsPilot($triggerSource);
                    $parts[] = $n['summary'];
                    $processed += $n['processed'];
                    $failed += $n['failed'];
                    if ($n['error']) {
                        $errors[] = 'news_pilot: '.$n['error'];
                    }
                }

                $duration = (int) round((microtime(true) - $t0) * 1000);
                $summary = implode(' | ', array_filter($parts)) ?: 'কোনো সক্রিয় ক্রন জব চালু নেই।';
                $status = $errors !== [] ? ($processed > 0 ? 'warning' : 'failed') : 'success';
                $errorMsg = $errors !== [] ? implode(' ; ', $errors) : null;

                PlatformSetting::set('cron_last_run_at', now('Asia/Dhaka')->format('d M Y, h:i A'), 'string');
                PlatformSetting::set('cron_last_summary', mb_substr($summary, 0, 500), 'string');
                $this->recordLog('all', $triggerSource, $status, $duration, $processed, $failed, $summary, $errorMsg);

                return [
                    'ok' => $status !== 'failed',
                    'job' => 'all',
                    'status' => $status,
                    'summary' => $summary,
                    'duration_ms' => $duration,
                    'error' => $errorMsg,
                ];
            } finally {
                optional($lock)->release();
            }
        }

        $res = match ($job) {
            'social' => $this->runSocial($triggerSource, $force),
            'daily' => $this->runDailyCard($triggerSource, $force),
            'news_pilot' => $this->runNewsPilot($triggerSource),
            'cleanup' => $this->runCleanup($triggerSource),
        };

        PlatformSetting::set('cron_last_run_at', now('Asia/Dhaka')->format('d M Y, h:i A'), 'string');
        PlatformSetting::set('cron_last_summary', mb_substr($res['summary'], 0, 500), 'string');

        return [
            'ok' => $res['status'] !== 'failed',
            'job' => $job,
            'status' => $res['status'],
            'summary' => $res['summary'],
            'duration_ms' => $res['duration_ms'],
            'error' => $res['error'],
        ];
    }

    /**
     * Compute real-time cron heartbeat status for the Admin Monitor.
     *
     * @return array{state: string, label: string, minutes_ago: int|null, last_ran_at: string|null, last_status: string|null, last_summary: string}
     */
    public function healthStatus(): array
    {
        if (! Schema::hasTable('cron_job_logs')) {
            return [
                'state' => 'stale',
                'label' => 'লগ টেবিল পাওয়া যায়নি',
                'minutes_ago' => null,
                'last_ran_at' => null,
                'last_status' => null,
                'last_summary' => (string) PlatformSetting::get('cron_last_summary', ''),
            ];
        }

        $last = CronJobLog::whereIn('job_key', ['all', 'social', 'daily', 'news_pilot'])
            ->latest('ran_at')
            ->first();

        if (! $last || ! $last->ran_at) {
            return [
                'state' => 'stale',
                'label' => 'এখনো ক্রন চলেনি',
                'minutes_ago' => null,
                'last_ran_at' => null,
                'last_status' => null,
                'last_summary' => (string) PlatformSetting::get('cron_last_summary', ''),
            ];
        }

        $mins = (int) max(0, $last->ran_at->diffInMinutes(now()));
        if ($mins <= 15) {
            $state = 'healthy';
            $label = 'স্বাভাবিকভাবে সক্রিয় (Healthy)';
        } elseif ($mins <= 45) {
            $state = 'delayed';
            $label = 'বিলম্বিত (Delayed)';
        } else {
            $state = 'stale';
            $label = 'সতর্কতা: দীর্ঘ সময় চলেনি';
        }

        return [
            'state' => $state,
            'label' => $label,
            'minutes_ago' => $mins,
            'last_ran_at' => $last->ran_at->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'last_status' => $last->status,
            'last_summary' => (string) ($last->summary ?: ''),
        ];
    }

    /**
     * Inspect generated card/reel disk usage cleanly.
     *
     * @return array{cards_count: int, cards_mb: float, reels_count: int, reels_mb: float, total_mb: float}
     */
    public function mediaStorageStats(): array
    {
        $cards = $this->dirStats(storage_path('app/public/social-cards'));
        $reels = $this->dirStats(storage_path('app/public/social-reels'));

        return [
            'cards_count' => $cards['count'],
            'cards_mb' => round($cards['bytes'] / 1048576, 2),
            'reels_count' => $reels['count'],
            'reels_mb' => round($reels['bytes'] / 1048576, 2),
            'total_mb' => round(($cards['bytes'] + $reels['bytes']) / 1048576, 2),
        ];
    }

    /**
     * Remove old generated social card/reel files not referenced by any queued/processing post.
     *
     * @return array{deleted_files: int, freed_mb: float}
     */
    public function cleanupOldMedia(int $days = 30): array
    {
        $days = max(1, min(365, $days));
        $cutoff = time() - ($days * 86400);

        $protected = [];
        if (Schema::hasTable('social_scheduled_posts')) {
            $urls = SocialScheduledPost::whereIn('status', ['scheduled', 'processing'])
                ->whereNotNull('media_url')
                ->pluck('media_url');
            foreach ($urls as $u) {
                $protected[basename((string) $u)] = true;
            }
        }

        $deleted = 0;
        $freed = 0;
        foreach (['social-cards', 'social-reels'] as $folder) {
            $dir = storage_path('app/public/'.$folder);
            if (! is_dir($dir)) {
                continue;
            }
            foreach (scandir($dir) ?: [] as $name) {
                if ($name === '.' || $name === '..' || isset($protected[$name])) {
                    continue;
                }
                $full = $dir.DIRECTORY_SEPARATOR.$name;
                if (! is_file($full)) {
                    continue;
                }
                $mtime = @filemtime($full);
                if ($mtime !== false && $mtime < $cutoff) {
                    $size = (int) (@filesize($full) ?: 0);
                    if (@unlink($full)) {
                        $deleted++;
                        $freed += $size;
                        $pubMirror = public_path('storage/'.$folder.'/'.$name);
                        if (is_file($pubMirror)) {
                            @unlink($pubMirror);
                        }
                    }
                }
            }
        }

        return [
            'deleted_files' => $deleted,
            'freed_mb' => round($freed / 1048576, 2),
        ];
    }

    /**
     * @return array{status: string, duration_ms: int, processed: int, failed: int, summary: string, error: string|null}
     */
    private function runSocial(string $triggerSource, bool $force): array
    {
        $lock = Cache::lock('atrbd:cron:social', 240);
        if (! $lock->get()) {
            return ['status' => 'skipped_locked', 'duration_ms' => 0, 'processed' => 0, 'failed' => 0, 'summary' => 'social:autopost লকড (চলমান)', 'error' => null];
        }

        $t0 = microtime(true);
        try {
            $res = $this->socialEngine->runDueJobs($force);
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $processed = (int) ($res['posts_sent'] + $res['rules_sent']);
            $failed = (int) $res['posts_failed'];
            $status = $failed > 0 ? 'warning' : 'success';

            $this->recordLog('social', $triggerSource, $status, $duration, $processed, $failed, $res['summary'], null);

            return ['status' => $status, 'duration_ms' => $duration, 'processed' => $processed, 'failed' => $failed, 'summary' => $res['summary'], 'error' => null];
        } catch (\Throwable $e) {
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $this->recordLog('social', $triggerSource, 'failed', $duration, 0, 1, 'social:autopost ব্যর্থ হয়েছে।', $e->getMessage());

            return ['status' => 'failed', 'duration_ms' => $duration, 'processed' => 0, 'failed' => 1, 'summary' => 'social:autopost ব্যর্থ', 'error' => $e->getMessage()];
        } finally {
            optional($lock)->release();
        }
    }

    /**
     * @return array{status: string, duration_ms: int, processed: int, failed: int, summary: string, error: string|null}
     */
    private function runDailyCard(string $triggerSource, bool $force): array
    {
        $lock = Cache::lock('atrbd:cron:daily', 180);
        if (! $lock->get()) {
            return ['status' => 'skipped_locked', 'duration_ms' => 0, 'processed' => 0, 'failed' => 0, 'summary' => 'daily-card লকড (চলমান)', 'error' => null];
        }

        $t0 = microtime(true);
        try {
            Artisan::call('daily-card:autopost', $force ? ['--force' => true] : []);
            $out = trim(Artisan::output());
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $summary = $out !== '' ? mb_substr(preg_replace('/\s+/', ' ', $out) ?? $out, 0, 220) : 'ডেইলি কার্ড চেক সম্পন্ন।';
            $processed = 0;
            if (preg_match('/(\d+)\s+sent/i', $summary, $m)) {
                $processed = (int) $m[1];
            }

            $this->recordLog('daily', $triggerSource, 'success', $duration, $processed, 0, $summary, null);

            return ['status' => 'success', 'duration_ms' => $duration, 'processed' => $processed, 'failed' => 0, 'summary' => $summary, 'error' => null];
        } catch (\Throwable $e) {
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $this->recordLog('daily', $triggerSource, 'failed', $duration, 0, 1, 'daily-card:autopost ব্যর্থ হয়েছে।', $e->getMessage());

            return ['status' => 'failed', 'duration_ms' => $duration, 'processed' => 0, 'failed' => 1, 'summary' => 'daily-card ব্যর্থ', 'error' => $e->getMessage()];
        } finally {
            optional($lock)->release();
        }
    }

    /**
     * @return array{status: string, duration_ms: int, processed: int, failed: int, summary: string, error: string|null}
     */
    private function runNewsPilot(string $triggerSource): array
    {
        $lock = Cache::lock('atrbd:cron:news_pilot', 180);
        if (! $lock->get()) {
            return ['status' => 'skipped_locked', 'duration_ms' => 0, 'processed' => 0, 'failed' => 0, 'summary' => 'news-pilot লকড (চলমান)', 'error' => null];
        }

        $t0 = microtime(true);
        try {
            Artisan::call('news-pilot:sync');
            $out = trim(Artisan::output());
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $summary = $out !== '' ? mb_substr(preg_replace('/\s+/', ' ', $out) ?? $out, 0, 220) : 'নিউজ পাইলট সিঙ্ক সম্পন্ন।';
            $processed = 0;
            if (preg_match('/Synced\s+(\d+)/i', $summary, $m)) {
                $processed = (int) $m[1];
            }

            $this->recordLog('news_pilot', $triggerSource, 'success', $duration, $processed, 0, $summary, null);

            return ['status' => 'success', 'duration_ms' => $duration, 'processed' => $processed, 'failed' => 0, 'summary' => $summary, 'error' => null];
        } catch (\Throwable $e) {
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $this->recordLog('news_pilot', $triggerSource, 'failed', $duration, 0, 1, 'news-pilot:sync ব্যর্থ হয়েছে।', $e->getMessage());

            return ['status' => 'failed', 'duration_ms' => $duration, 'processed' => 0, 'failed' => 1, 'summary' => 'news-pilot ব্যর্থ', 'error' => $e->getMessage()];
        } finally {
            optional($lock)->release();
        }
    }

    /**
     * @return array{status: string, duration_ms: int, processed: int, failed: int, summary: string, error: string|null}
     */
    private function runCleanup(string $triggerSource): array
    {
        $t0 = microtime(true);
        try {
            Artisan::call('social:cleanup', ['--days' => 30]);
            $out = trim(Artisan::output());
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $summary = $out !== '' ? mb_substr(preg_replace('/\s+/', ' ', $out) ?? $out, 0, 220) : 'ক্লিনআপ সম্পন্ন।';
            $processed = 0;
            if (preg_match('/(\d+)টি মিডিয়া/u', $summary, $m)) {
                $processed = (int) $m[1];
            }

            $this->recordLog('cleanup', $triggerSource, 'success', $duration, $processed, 0, $summary, null);

            return ['status' => 'success', 'duration_ms' => $duration, 'processed' => $processed, 'failed' => 0, 'summary' => $summary, 'error' => null];
        } catch (\Throwable $e) {
            $duration = (int) round((microtime(true) - $t0) * 1000);
            $this->recordLog('cleanup', $triggerSource, 'failed', $duration, 0, 1, 'social:cleanup ব্যর্থ হয়েছে।', $e->getMessage());

            return ['status' => 'failed', 'duration_ms' => $duration, 'processed' => 0, 'failed' => 1, 'summary' => 'social:cleanup ব্যর্থ', 'error' => $e->getMessage()];
        }
    }

    private function recordLog(
        string $jobKey,
        string $triggerSource,
        string $status,
        int $durationMs,
        int $processed,
        int $failed,
        ?string $summary,
        ?string $error
    ): void {
        if (! Schema::hasTable('cron_job_logs')) {
            return;
        }

        CronJobLog::create([
            'job_key' => $jobKey,
            'trigger_source' => $triggerSource,
            'status' => $status,
            'duration_ms' => $durationMs,
            'processed_count' => $processed,
            'failed_count' => $failed,
            'summary' => $summary ? mb_substr($summary, 0, 800) : null,
            'error_message' => $error ? mb_substr($error, 0, 800) : null,
            'ran_at' => now(),
        ]);

        // Keep log table lean (latest 500 entries)
        $cutoffId = CronJobLog::orderByDesc('id')->skip(500)->value('id');
        if ($cutoffId) {
            CronJobLog::where('id', '<=', $cutoffId)->delete();
        }
    }

    /**
     * @return array{count: int, bytes: int}
     */
    private function dirStats(string $dir): array
    {
        if (! is_dir($dir)) {
            return ['count' => 0, 'bytes' => 0];
        }

        $count = 0;
        $bytes = 0;
        foreach (scandir($dir) ?: [] as $name) {
            if ($name === '.' || $name === '..') {
                continue;
            }
            $full = $dir.DIRECTORY_SEPARATOR.$name;
            if (is_file($full)) {
                $count++;
                $bytes += (int) (@filesize($full) ?: 0);
            }
        }

        return ['count' => $count, 'bytes' => $bytes];
    }
}
