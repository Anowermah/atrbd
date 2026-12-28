<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\PromoCalendarService;
use Illuminate\Console\Command;

class GeneratePromoCalendarCommand extends Command
{
    protected $signature = 'promo:generate-calendar {--days=1 : Number of days ahead to generate}';

    protected $description = 'Generate daily ATRBD promo drafts or auto-scheduled posts for Facebook, YouTube & LinkedIn.';

    public function handle(PromoCalendarService $calendar): int
    {
        $cfg = $calendar->getSettings();
        if (! $cfg['enabled']) {
            $this->info('Promo calendar auto-generation is disabled.');

            return self::SUCCESS;
        }

        $admin = User::where('role', 'super_admin')->first()
            ?: User::where('role', 'admin')->first();

        if (! $admin) {
            $this->warn('No admin user found to own generated promo drafts.');

            return self::SUCCESS;
        }

        $days = max(1, min(30, (int) $this->option('days')));
        $res = $calendar->generateDays($days, (int) $admin->id);
        $this->info($res['message']);

        return $res['ok'] ? self::SUCCESS : self::FAILURE;
    }
}
