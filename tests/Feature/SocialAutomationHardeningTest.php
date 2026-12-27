<?php

namespace Tests\Feature;

use App\Jobs\PublishSocialPostJob;
use App\Jobs\RunSocialRuleJob;
use App\Models\CronJobLog;
use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\SocialAutoRule;
use App\Models\SocialScheduledPost;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\CronRunnerService;
use App\Services\MetaGraphService;
use App\Services\SocialAutomationEngine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class SocialAutomationHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_social_account_token_is_encrypted_at_rest_and_reads_legacy_plaintext(): void
    {
        $user = User::factory()->create();

        $account = SocialAccount::create([
            'user_id' => $user->id,
            'platform' => 'facebook_page',
            'account_id' => '123456',
            'account_name' => 'Encrypted Page',
            'access_token' => 'EAAG_SECRET_TOKEN_ABC',
            'is_active' => true,
        ]);

        $raw = (string) DB::table('social_accounts')->where('id', $account->id)->value('access_token');
        $this->assertStringStartsWith('enc:', $raw);
        $this->assertStringNotContainsString('EAAG_SECRET_TOKEN_ABC', $raw);
        $this->assertSame('EAAG_SECRET_TOKEN_ABC', $account->fresh()->access_token);

        // Legacy plaintext token row remains readable without throwing
        DB::table('social_accounts')->where('id', $account->id)->update(['access_token' => 'LEGACY_PLAIN_TOKEN']);
        $this->assertSame('LEGACY_PLAIN_TOKEN', $account->fresh()->access_token);
    }

    public function test_meta_credentials_fallback_appsecret_proof_debug_token_and_signed_request(): void
    {
        PlatformSetting::set('meta_app_id', '');
        PlatformSetting::set('meta_app_secret', '');
        PlatformSetting::set('facebook_app_id', '999888777');
        PlatformSetting::set('facebook_app_secret', 'fb_secret_xyz');
        PlatformSetting::clearCache();

        $meta = app(MetaGraphService::class);
        $this->assertSame('999888777', $meta->appId());
        $this->assertSame('facebook_login', $meta->credentialsSource());

        $proofed = $meta->withProof(['message' => 'hi'], 'tok123');
        $this->assertSame(hash_hmac('sha256', 'tok123', 'fb_secret_xyz'), $proofed['appsecret_proof']);

        // Signed request verification for Deauthorize / Data Deletion
        $user = User::factory()->create();
        $account = SocialAccount::create([
            'user_id' => $user->id,
            'platform' => 'facebook_page',
            'account_id' => '555666',
            'account_name' => 'Compliance Page',
            'access_token' => 'tok_comp',
            'meta' => ['fb_user_id' => 'fb_u_42'],
            'is_active' => true,
        ]);

        $payload = rtrim(strtr(base64_encode(json_encode(['user_id' => 'fb_u_42'])), '+/', '-_'), '=');
        $sig = rtrim(strtr(base64_encode(hash_hmac('sha256', $payload, 'fb_secret_xyz', true)), '+/', '-_'), '=');
        $signedRequest = "{$sig}.{$payload}";

        $this->postJson('/social-automation/meta/deauthorize', ['signed_request' => $signedRequest])
            ->assertStatus(200)
            ->assertJson(['ok' => true]);

        $this->assertFalse($account->fresh()->is_active);
        $this->assertSame('deauthorized', $account->fresh()->token_status);

        $this->postJson('/social-automation/meta/data-deletion', ['signed_request' => $signedRequest])
            ->assertStatus(200)
            ->assertJsonStructure(['url', 'confirmation_code']);

        $this->assertDatabaseMissing('social_accounts', ['id' => $account->id]);
    }

    public function test_stuck_processing_recovery_retry_backoff_and_cron_mutex_logging(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('cron_secret_token', 'cron_tok_123456');
        PlatformSetting::clearCache();

        $account = SocialAccount::create([
            'user_id' => $admin->id,
            'platform' => 'facebook_page',
            'account_id' => '777888',
            'account_name' => 'Retry Test Page',
            'access_token' => 'tok_retry',
            'is_active' => true,
        ]);

        $stuck = SocialScheduledPost::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'platform' => 'facebook_page',
            'media_type' => 'text',
            'title' => 'Stuck Post',
            'caption' => 'Hello world',
            'scheduled_at' => now()->subMinutes(30),
            'processing_started_at' => now()->subMinutes(20),
            'status' => 'processing',
            'retry_count' => 0,
        ]);

        $due = SocialScheduledPost::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'platform' => 'facebook_page',
            'media_type' => 'text',
            'title' => 'Due Failing Post',
            'caption' => 'Hello world retry',
            'scheduled_at' => now()->subMinutes(5),
            'status' => 'scheduled',
            'retry_count' => 0,
        ]);

        Http::fake([
            'graph.facebook.com/*' => Http::response(['error' => ['message' => 'Temporary limit']], 500),
        ]);

        $engine = app(SocialAutomationEngine::class);
        $res = $engine->runDueJobs(false);
        $this->assertSame(1, $res['posts_failed']);

        $freshStuck = $stuck->fresh();
        $this->assertSame('scheduled', $freshStuck->status);
        $this->assertSame(1, $freshStuck->retry_count);
        $this->assertNotNull($freshStuck->next_retry_at);

        $freshDue = $due->fresh();
        $this->assertSame('scheduled', $freshDue->status);
        $this->assertSame(1, $freshDue->retry_count);
        $this->assertNotNull($freshDue->next_retry_at);

        // Cron endpoint creates persistent CronJobLog and respects overlap lock
        $this->getJson('/cron/social-autopost?token=wrong')->assertStatus(403);
        $this->getJson('/cron/social-autopost?token=cron_tok_123456')
            ->assertStatus(200)
            ->assertJson(['ok' => true, 'job' => 'all']);

        $this->assertTrue(CronJobLog::where('job_key', 'all')->where('trigger_source', 'web_cron')->exists());

        $lock = Cache::lock('atrbd:cron:all', 300);
        $this->assertTrue($lock->get());
        try {
            $lockedRes = app(CronRunnerService::class)->runJob('all', 'web_cron');
            $this->assertSame('skipped_locked', $lockedRes['status']);
        } finally {
            $lock->release();
        }
    }

    public function test_admin_social_automation_controls_and_ui_props_work(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $account = SocialAccount::create([
            'user_id' => $admin->id,
            'platform' => 'facebook_page',
            'account_id' => '111222',
            'account_name' => 'Admin Managed Page',
            'access_token' => 'tok_admin',
            'is_active' => true,
        ]);
        $rule = SocialAutoRule::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'name' => 'Morning Daily Card',
            'rule_type' => 'daily_card',
            'media_format' => 'photo_card',
            'schedule_time' => '08:00',
            'is_active' => true,
        ]);
        $post = SocialScheduledPost::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'platform' => 'facebook_page',
            'media_type' => 'text',
            'title' => 'Failed Post Item',
            'caption' => 'Retry me',
            'status' => 'failed',
        ]);

        Http::fake([
            'graph.facebook.com/*/debug_token*' => Http::response([
                'data' => ['is_valid' => true, 'expires_at' => 0, 'scopes' => ['pages_manage_posts', 'instagram_content_publish']],
            ]),
        ]);

        $this->actingAs($admin)->get('/admin/social-automation')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page
                ->has('rules', 1)
                ->has('accounts', 1)
                ->has('recentPosts', 1)
                ->has('cronHealth')
                ->has('mediaStats'));

        $this->actingAs($admin)->postJson("/admin/social-automation/accounts/{$account->id}/check-token")
            ->assertStatus(200)
            ->assertJson(['ok' => true, 'token_status' => 'active']);

        $this->actingAs($admin)->post("/admin/social-automation/accounts/{$account->id}/toggle")->assertRedirect();
        $this->assertFalse($account->fresh()->is_active);

        $this->actingAs($admin)->post("/admin/social-automation/rules/{$rule->id}/toggle")->assertRedirect();
        $this->assertFalse($rule->fresh()->is_active);

        $this->actingAs($admin)->delete("/admin/social-automation/posts/{$post->id}")->assertRedirect();
        $this->assertDatabaseMissing('social_scheduled_posts', ['id' => $post->id]);

        $this->actingAs($admin)->postJson('/admin/social-automation/cleanup-media', ['days' => 30])
            ->assertStatus(200)
            ->assertJson(['success' => true]);
    }

    public function test_phase3_cleanup_alerts_and_async_queue_dispatch(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $account = SocialAccount::create([
            'user_id' => $admin->id,
            'platform' => 'facebook_page',
            'account_id' => '333444',
            'account_name' => 'Phase 3 Page',
            'access_token' => 'tok_p3',
            'is_active' => true,
        ]);

        // 1. Old cron logs pruned by social:cleanup command + cleanup cron runner key
        CronJobLog::create([
            'job_key' => 'social',
            'trigger_source' => 'scheduler',
            'status' => 'success',
            'ran_at' => now()->subDays(120),
        ]);
        Artisan::call('social:cleanup', ['--days' => 30]);
        $this->assertSame(0, CronJobLog::where('ran_at', '<', now()->subDays(90))->count());

        $cleanupRun = app(CronRunnerService::class)->runJob('cleanup', 'admin');
        $this->assertTrue($cleanupRun['ok']);
        $this->assertTrue(CronJobLog::where('job_key', 'cleanup')->exists());

        // 2. Expired token triggers notification alert
        Http::fake([
            'graph.facebook.com/*/debug_token*' => Http::response([
                'data' => ['is_valid' => false, 'expires_at' => now()->subDay()->timestamp, 'scopes' => []],
            ]),
            'graph.facebook.com/*' => Http::response(['error' => ['message' => 'Permanent error']], 400),
        ]);

        $dbg = app(MetaGraphService::class)->debugToken($account);
        $this->assertSame('expired', $dbg['token_status']);
        $this->assertTrue(UserNotification::where('title', 'Facebook পেজ টোকেন মেয়াদোত্তীর্ণ')->exists());

        // 3. Permanent post failure sends alert notification
        $failingPost = SocialScheduledPost::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'platform' => 'facebook_page',
            'media_type' => 'text',
            'title' => 'Final Fail Post',
            'caption' => 'Oops',
            'scheduled_at' => now()->subMinute(),
            'status' => 'scheduled',
            'retry_count' => 2,
        ]);
        app(SocialAutomationEngine::class)->publishScheduledPost($failingPost);
        $this->assertSame('failed', $failingPost->fresh()->status);
        $this->assertTrue(UserNotification::where('title', 'সোশ্যাল পোস্ট ব্যর্থ হয়েছে')->exists());

        // 4. Async Queue Mode dispatches PublishSocialPostJob & RunSocialRuleJob on non-sync driver
        PlatformSetting::set('social_queue_async_enabled', true, 'boolean');
        PlatformSetting::set('social_automation_require_pro', false, 'boolean');
        PlatformSetting::clearCache();
        config(['queue.default' => 'database']);
        Queue::fake();

        $queuedPost = SocialScheduledPost::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'platform' => 'facebook_page',
            'media_type' => 'text',
            'title' => 'Queued Post',
            'caption' => 'Async!',
            'scheduled_at' => now()->subMinute(),
            'status' => 'scheduled',
        ]);
        $queuedRule = SocialAutoRule::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'name' => 'Queued Rule',
            'rule_type' => 'daily_card',
            'media_format' => 'photo_card',
            'schedule_time' => now('Asia/Dhaka')->format('H:i'),
            'is_active' => true,
        ]);

        app(SocialAutomationEngine::class)->runDueJobs(true);
        Queue::assertPushed(PublishSocialPostJob::class, fn (PublishSocialPostJob $j) => $j->postId === $queuedPost->id);
        Queue::assertPushed(RunSocialRuleJob::class, fn (RunSocialRuleJob $j) => $j->ruleId === $queuedRule->id);

        // Save Phase 3 toggles via Admin settings endpoint
        $this->actingAs($admin)->post('/admin/social-automation/settings', [
            'social_automation_enabled' => true,
            'social_automation_require_pro' => true,
            'social_reels_ai_voice_enabled' => true,
            'social_queue_async_enabled' => false,
            'meta_graph_version' => 'v22.0',
        ])->assertRedirect();

        $this->assertTrue((bool) PlatformSetting::get('social_reels_ai_voice_enabled'));
        $this->assertFalse((bool) PlatformSetting::get('social_queue_async_enabled'));
    }
}
