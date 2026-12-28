<?php

namespace App\Console\Commands;

use App\Models\UserNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class CleanupNotificationsCommand extends Command
{
    protected $signature = 'notifications:cleanup {--days=60 : Delete read notifications older than this many days}';

    protected $description = 'Prune old read user notifications to keep polling and queries fast.';

    public function handle(): int
    {
        if (! Schema::hasTable('user_notifications')) {
            $this->warn('user_notifications table does not exist.');

            return self::FAILURE;
        }

        $days = max(7, (int) $this->option('days'));
        $cutoff = now()->subDays($days);

        $deleted = UserNotification::query()
            ->whereNotNull('read_at')
            ->where('read_at', '<', $cutoff)
            ->delete();

        $this->info("Deleted {$deleted} read notifications older than {$days} days.");

        return self::SUCCESS;
    }
}
