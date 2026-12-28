<?php

namespace Tests\Feature;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\SocialScheduledPost;
use App\Models\User;
use App\Services\LinkedInService;
use App\Services\SocialAutomationEngine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PromoStudioLinkedInTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_generate_rerender_and_schedule_promo_pack(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $gen = $this->actingAs($admin)->postJson('/admin/social-automation/promo/generate', [
            'feature_key' => 'site_checker',
            'tone' => 'professional',
            'language' => 'bn',
            'theme' => 'midnight_gold',
        ]);

        $gen->assertStatus(200)
            ->assertJsonPath('ok', true)
            ->assertJsonStructure([
                'pack' => [
                    'headline',
                    'subtitle',
                    'bullets',
                    'utm_urls' => ['facebook', 'youtube', 'linkedin'],
                    'copy' => ['facebook', 'youtube', 'linkedin'],
                ],
                'cards' => ['facebook', 'linkedin', 'youtube', 'youtube_shorts'],
            ]);

        $this->assertStringContainsString('utm_source=linkedin', (string) $gen->json('pack.utm_urls.linkedin'));

        $generatedUrls = array_filter([
            (string) $gen->json('cards.facebook.url'),
            (string) $gen->json('cards.linkedin.url'),
            (string) $gen->json('cards.youtube.url'),
            (string) $gen->json('cards.youtube_shorts.url'),
        ]);

        $rerender = $this->actingAs($admin)->postJson('/admin/social-automation/promo/rerender', [
            'badge' => 'নতুন আপডেট',
            'headline' => 'ATRBD ফ্রি সাইট চেকার',
            'subtitle' => '১ ক্লিকে SEO ও স্পিড অডিট',
            'bullets' => ['দ্রুত অডিট', 'SSL চেক', 'PDF রিপোর্ট'],
            'cta_text' => 'চেক করুন',
            'display_url' => 'atrbd.com/checker',
            'theme' => 'emerald_pro',
        ]);

        $rerender->assertStatus(200)->assertJsonPath('ok', true);
        $rerenderUrls = array_filter([
            (string) $rerender->json('cards.facebook.url'),
            (string) $rerender->json('cards.linkedin.url'),
            (string) $rerender->json('cards.youtube.url'),
            (string) $rerender->json('cards.youtube_shorts.url'),
        ]);

        $liAccount = SocialAccount::create([
            'user_id' => $admin->id,
            'platform' => 'linkedin',
            'account_id' => 'li-sub-123',
            'account_name' => 'ATRBD Official',
            'access_token' => 'fake-li-token',
            'is_active' => true,
            'meta' => ['author_urn' => 'urn:li:person:li-sub-123'],
        ]);

        $sched = $this->actingAs($admin)->postJson('/admin/social-automation/promo/schedule', [
            'publish_mode' => 'schedule',
            'scheduled_at' => now()->addDay()->format('Y-m-d\TH:i'),
            'targets' => [
                [
                    'account_id' => $liAccount->id,
                    'channel' => 'linkedin',
                    'title' => 'ATRBD Promo',
                    'caption' => 'Check out ATRBD free tools!',
                    'media_url' => $gen->json('cards.linkedin.url') ?: '',
                ],
            ],
        ]);

        $sched->assertStatus(200)->assertJsonPath('ok', true);
        $this->assertDatabaseHas('social_scheduled_posts', [
            'social_account_id' => $liAccount->id,
            'platform' => 'linkedin',
            'source_type' => 'promo_studio',
            'status' => 'scheduled',
        ]);

        // Reject arbitrary local media paths
        $badMedia = $this->actingAs($admin)->postJson('/admin/social-automation/promo/schedule', [
            'publish_mode' => 'schedule',
            'targets' => [
                [
                    'account_id' => $liAccount->id,
                    'channel' => 'linkedin',
                    'caption' => 'Test',
                    'media_url' => '/storage/kyc/secret.png',
                ],
            ],
        ]);
        $badMedia->assertStatus(200)->assertJsonPath('ok', false);

        // Clean up generated promo PNG artifacts from storage/app/public/social-cards
        foreach (array_merge($generatedUrls, $rerenderUrls) as $url) {
            $rel = ltrim(str_replace('/storage/', '', $url), '/');
            if ($rel !== '' && str_starts_with($rel, 'social-cards/promo-')) {
                @unlink(storage_path('app/public/'.$rel));
            }
        }
    }

    public function test_linkedin_oauth_state_check_and_engine_publish(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('linkedin_client_id', 'li-client-1', 'string');
        PlatformSetting::set('linkedin_client_secret', 'li-secret-1', 'string');
        PlatformSetting::set('linkedin_autopost_enabled', true, 'boolean');

        // Redirect stores CSRF state & targets LinkedIn authorization URL
        $redir = $this->actingAs($admin)->get('/admin/social-automation/linkedin/connect');
        $redir->assertStatus(302);
        $this->assertStringStartsWith('https://www.linkedin.com/oauth/v2/authorization?', (string) $redir->headers->get('Location'));

        // Bad state rejected cleanly
        $badCb = $this->actingAs($admin)->get('/admin/social-automation/linkedin/callback?state=wrong&code=abc');
        $badCb->assertRedirect(route('admin.social-automation'));
        $badCb->assertSessionHas('error');

        // Valid OAuth callback persists encrypted token
        Http::fake([
            'https://www.linkedin.com/oauth/v2/accessToken' => Http::response([
                'access_token' => 'live-li-token-xyz',
                'expires_in' => 5184000,
            ], 200),
            'https://api.linkedin.com/v2/userinfo' => Http::response([
                'sub' => 'abc987',
                'name' => 'Anower Hossain',
                'email' => 'anower@atrbd.com',
            ], 200),
            'https://api.linkedin.com/rest/posts' => Http::response(['id' => 'urn:li:share:999888'], 201, ['x-restli-id' => 'urn:li:share:999888']),
        ]);

        $cb = $this->actingAs($admin)
            ->withSession(['linkedin_oauth_state' => 'good-state-123'])
            ->get('/admin/social-automation/linkedin/callback?state=good-state-123&code=valid-code');
        $cb->assertRedirect(route('admin.social-automation'));
        $cb->assertSessionHas('success');

        $account = SocialAccount::where('platform', 'linkedin')->where('account_id', 'abc987')->firstOrFail();
        $this->assertSame('live-li-token-xyz', $account->access_token);
        $this->assertSame('urn:li:person:abc987', $account->meta['author_urn'] ?? null);

        // SocialAutomationEngine publishes cleanly via LinkedInService
        $post = SocialScheduledPost::create([
            'user_id' => $admin->id,
            'social_account_id' => $account->id,
            'platform' => 'linkedin',
            'media_type' => 'text',
            'source_type' => 'promo_studio',
            'title' => 'ATRBD Launch',
            'caption' => 'Promoting ATRBD on LinkedIn!',
            'scheduled_at' => now(),
            'status' => 'scheduled',
        ]);

        $pubRes = app(SocialAutomationEngine::class)->publishScheduledPost($post, true);
        $this->assertTrue($pubRes['ok']);
        $post->refresh();
        $this->assertSame('published', $post->status);
        $this->assertSame('urn:li:share:999888', $post->remote_post_id);
        $this->assertTrue(app(LinkedInService::class)->isOAuthConfigured());
    }

    public function test_non_admin_cannot_access_promo_studio_or_linkedin_connect(): void
    {
        $user = User::factory()->create(['role' => 'user']);

        $this->actingAs($user)->postJson('/admin/social-automation/promo/generate', ['feature_key' => 'photo_frames'])->assertForbidden();
        $this->actingAs($user)->get('/admin/social-automation/linkedin/connect')->assertForbidden();
    }
}
