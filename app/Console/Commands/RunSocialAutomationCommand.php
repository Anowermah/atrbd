<?php

namespace App\Console\Commands;

use App\Services\DatabaseAutoHealService;
use App\Services\SocialAutomationEngine;
use Illuminate\Console\Command;

class RunSocialAutomationCommand extends Command
{
    protected $signature = 'social:autopost {--force : Ignore time window and run all enabled scheduled posts and rules}';

    protected $description = 'Publish due scheduled Facebook/Instagram posts & Reels and execute recurring auto-card rules';

    public function handle(SocialAutomationEngine $engine): int
    {
        DatabaseAutoHealService::ensureExtendedSchema();
        $result = $engine->runDueJobs((bool) $this->option('force'));
        $this->info('Social Automation Completed: '.$result['summary']);

        return self::SUCCESS;
    }
}
