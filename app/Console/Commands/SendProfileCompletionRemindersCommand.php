<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Models\UserNotification;
use App\Services\ProfileCompletionService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class SendProfileCompletionRemindersCommand extends Command
{
    protected $signature = 'profile:remind-incomplete {--min-hours=24 : Minimum account age in hours} {--limit=100 : Max users per run}';

    protected $description = 'Send one-time in-app reminders to active users whose profile is below 60% complete.';

    public function handle(ProfileCompletionService $completionService): int
    {
        if (! Schema::hasColumn('users', 'profile_reminder_sent_at')) {
            $this->warn('profile_reminder_sent_at column missing. Run php artisan migrate first.');

            return self::FAILURE;
        }

        $minHours = max(1, (int) $this->option('min-hours'));
        $limit = max(1, min(500, (int) $this->option('limit')));

        $candidates = User::query()
            ->where('status', 'active')
            ->whereNull('profile_reminder_sent_at')
            ->whereNull('profile_completed_at')
            ->where('created_at', '<=', now()->subHours($minHours))
            ->limit($limit)
            ->get();

        $sent = 0;
        foreach ($candidates as $user) {
            $eval = $completionService->evaluate($user);
            if ($eval['percent'] < 60) {
                UserNotification::notifyUser(
                    $user->id,
                    "আপনার প্রোফাইল {$eval['percent']}% সম্পন্ন — ১০০% করে বোনাস নিন!",
                    'প্রোফাইল ১০০% সম্পন্ন করলেই ফ্রি AI ক্রেডিট, নিউজ কার্ড ও ৫০ XP ব্যাজ আনলক হবে।',
                    'profile',
                    '/profile'
                );
                $sent++;
            }

            $user->forceFill(['profile_reminder_sent_at' => now()])->save();
        }

        $this->info("Processed {$candidates->count()} users, sent {$sent} profile reminders.");

        return self::SUCCESS;
    }
}
