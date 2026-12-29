<?php

use App\Services\BkashPaymentService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Automated Social Media, Daily Cards, News Pilot & Media Cleanup Schedulers
Schedule::command('social:autopost')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('daily-card:autopost')->everyFifteenMinutes()->withoutOverlapping();
Schedule::command('news-pilot:sync')->everyThirtyMinutes()->withoutOverlapping();
Schedule::command('social:cleanup --days=30')->dailyAt('03:30')->withoutOverlapping();
Schedule::command('promo:generate-calendar --days=1')->dailyAt('07:00')->withoutOverlapping();
Schedule::command('media:warm-thumbs --width=480')->hourly()->withoutOverlapping();
Schedule::command('profile:remind-incomplete --min-hours=24 --limit=100')->dailyAt('10:00')->withoutOverlapping();
Schedule::command('notifications:cleanup --days=60')->dailyAt('04:00')->withoutOverlapping();

// Keep bKash checkout token warm (reuses 55-min cached token when valid to avoid rate limits)
Schedule::call(function () {
    try {
        $bkash = app(BkashPaymentService::class);
        if ($bkash->isEnabled() && $bkash->isConfigured()) {
            $bkash->grantToken(false);
        }
    } catch (Throwable) {
    }
})->name('bkash:warm-token')->hourly()->withoutOverlapping();
