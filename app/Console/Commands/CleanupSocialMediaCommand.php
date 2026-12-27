<?php

namespace App\Console\Commands;

use App\Models\CronJobLog;
use App\Services\CronRunnerService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class CleanupSocialMediaCommand extends Command
{
    protected $signature = 'social:cleanup {--days=30 : Delete generated cards/reels older than N days}';

    protected $description = 'Clean up old generated social cards, reels, and aged cron job logs safely';

    public function handle(CronRunnerService $cronRunner): int
    {
        $days = max(1, (int) $this->option('days'));
        $res = $cronRunner->cleanupOldMedia($days);

        $deletedLogs = 0;
        if (Schema::hasTable('cron_job_logs')) {
            $deletedLogs = CronJobLog::where('ran_at', '<', now()->subDays(90))->delete();
        }

        $summary = "ক্লিনআপ সম্পন্ন: {$res['deleted_files']}টি মিডিয়া ফাইল ({$res['freed_mb']} MB), {$deletedLogs}টি পুরোনো ক্রন লগ মুছে ফেলা হয়েছে।";
        $this->info($summary);

        return self::SUCCESS;
    }
}
