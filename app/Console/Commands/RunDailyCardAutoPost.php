<?php

namespace App\Console\Commands;

use App\Models\PlatformSetting;
use App\Models\UserNewsBrand;
use App\Models\UserSubscription;
use App\Services\DailyAutoPostService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class RunDailyCardAutoPost extends Command
{
    protected $signature = 'daily-card:autopost {--force : Ignore time window and run all enabled schedules}';

    protected $description = 'Dispatch scheduled Daily Card Auto Post Pro updates to Telegram, Facebook Page, and Webhooks';

    public function handle(DailyAutoPostService $autoPost): int
    {
        if (! (bool) PlatformSetting::get('daily_card_enabled', true) || ! (bool) PlatformSetting::get('daily_autopost_enabled', true)) {
            $this->info('Daily Card Auto-Post is globally disabled.');

            return self::SUCCESS;
        }

        if (! Schema::hasTable('user_news_brands')) {
            $this->warn('user_news_brands table does not exist.');

            return self::SUCCESS;
        }

        $requirePro = (bool) PlatformSetting::get('daily_autopost_require_pro', true);
        $nowDhaka = now('Asia/Dhaka');
        $force = (bool) $this->option('force');

        $brands = UserNewsBrand::with('user')
            ->where('daily_autopost_enabled', true)
            ->get();

        $sent = 0;
        $skipped = 0;

        foreach ($brands as $brand) {
            $user = $brand->user;
            if (! $user) {
                $skipped++;

                continue;
            }

            // Skip if already successfully posted today (Bangladesh date) unless forced
            if (! $force && $brand->daily_autopost_last_run_at && $brand->daily_autopost_last_status === 'sent') {
                $lastDate = Carbon::parse($brand->daily_autopost_last_run_at)->setTimezone('Asia/Dhaka')->toDateString();
                if ($lastDate === $nowDhaka->toDateString()) {
                    $skipped++;

                    continue;
                }
            }

            // Check scheduled HH:MM window (within 0..20 mins after target time)
            if (! $force) {
                $targetTime = trim((string) ($brand->daily_autopost_time ?: '08:00'));
                try {
                    $scheduledAt = Carbon::createFromFormat('Y-m-d H:i', $nowDhaka->toDateString().' '.$targetTime, 'Asia/Dhaka');
                    $diffMins = $scheduledAt->diffInMinutes($nowDhaka, false);
                    if ($diffMins < 0 || $diffMins > 25) {
                        $skipped++;

                        continue;
                    }
                } catch (\Throwable) {
                    $skipped++;

                    continue;
                }
            }

            // Check PRO subscription requirement (Admins exempt)
            if ($requirePro && ! $user->isAdmin()) {
                $hasPro = Schema::hasTable('user_subscriptions') && UserSubscription::where('user_id', $user->id)
                    ->where('status', 'active')
                    ->where(function ($q) {
                        $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
                    })
                    ->exists();

                if (! $hasPro) {
                    $brand->update([
                        'daily_autopost_last_status' => 'skipped_no_pro',
                        'daily_autopost_last_message' => 'সক্রিয় PRO সাবস্ক্রিপশন না থাকায় স্কিপ করা হয়েছে।',
                    ]);
                    $skipped++;

                    continue;
                }
            }

            $result = $autoPost->dispatchForBrand($brand);
            if ($result['success']) {
                $sent++;
                $this->info("Sent for {$user->email}: {$result['summary']}");
            } else {
                $this->warn("Failed for {$user->email}: {$result['summary']}");
            }
        }

        $this->info("Completed Daily Card Auto-Post: {$sent} sent, {$skipped} skipped.");

        return self::SUCCESS;
    }
}
