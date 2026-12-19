<?php

namespace App\Console\Commands;

use App\Models\PortalAutomation;
use App\Services\NewsAutomationService;
use Illuminate\Console\Command;

class SyncNewsPilotCommand extends Command
{
    protected $signature = 'news-pilot:sync';

    protected $description = 'Sync active News Pilot RSS/portal feeds and publish queued cards';

    public function handle(NewsAutomationService $automationService): int
    {
        $portals = PortalAutomation::where('is_active', true)->get();
        $total = 0;

        foreach ($portals as $portal) {
            $total += $automationService->syncPortal($portal);
        }

        $this->info("Synced {$total} articles across {$portals->count()} active portals.");

        return Command::SUCCESS;
    }
}
