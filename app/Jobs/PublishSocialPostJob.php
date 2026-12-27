<?php

namespace App\Jobs;

use App\Models\SocialScheduledPost;
use App\Services\SocialAutomationEngine;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class PublishSocialPostJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 180;

    public function __construct(
        public readonly int $postId,
        public readonly bool $isManualAttempt = false
    ) {}

    public function handle(SocialAutomationEngine $engine): void
    {
        $post = SocialScheduledPost::with('account')->find($this->postId);
        if (! $post || $post->status === 'published') {
            return;
        }

        $engine->publishScheduledPost($post, $this->isManualAttempt);
    }
}
