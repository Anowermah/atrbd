<?php

namespace App\Jobs;

use App\Models\SocialAutoRule;
use App\Services\SocialAutomationEngine;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RunSocialRuleJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 180;

    public function __construct(
        public readonly int $ruleId
    ) {}

    public function handle(SocialAutomationEngine $engine): void
    {
        $rule = SocialAutoRule::with('account')->find($this->ruleId);
        if (! $rule || ! $rule->is_active) {
            return;
        }

        $engine->executeRule($rule);
    }
}
