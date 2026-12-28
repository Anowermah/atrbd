<?php

namespace Tests\Feature;

use App\Models\SocialAccount;
use App\Models\SocialScheduledPost;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PromoCalendarTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_save_plan_generate_idempotently_approve_and_delete_drafts(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $fbAccount = SocialAccount::create([
            'user_id' => $admin->id,
            'platform' => 'facebook_page',
            'account_id' => 'fb-101',
            'account_name' => 'ATRBD Page',
            'access_token' => 'tok-fb',
            'is_active' => true,
        ]);

        // Save 7-day plan in approval mode
        $saveRes = $this->actingAs($admin)->postJson('/admin/social-automation/promo-calendar/settings', [
            'enabled' => true,
            'mode' => 'approval',
            'time' => '10:30',
            'language' => 'bn',
            'plan' => [
                ['day' => 'sun', 'enabled' => true, 'feature_key' => 'photo_frames', 'theme' => 'emerald_pro'],
                ['day' => 'mon', 'enabled' => true, 'feature_key' => 'news_card', 'theme' => 'sunset_bold'],
                ['day' => 'tue', 'enabled' => true, 'feature_key' => 'site_checker', 'theme' => 'midnight_gold'],
                ['day' => 'wed', 'enabled' => true, 'feature_key' => 'ai_studio', 'theme' => 'ocean_modern'],
                ['day' => 'thu', 'enabled' => true, 'feature_key' => 'daily_card', 'theme' => 'emerald_pro'],
                ['day' => 'fri', 'enabled' => true, 'feature_key' => 'utility_tools', 'theme' => 'emerald_pro'],
                ['day' => 'sat', 'enabled' => true, 'feature_key' => 'pro_bkash', 'theme' => 'midnight_gold'],
            ],
        ]);
        $saveRes->assertStatus(200)->assertJsonPath('ok', true);

        // Generate 2 days for Facebook + LinkedIn = 4 draft posts
        $gen1 = $this->actingAs($admin)->postJson('/admin/social-automation/promo-calendar/generate', [
            'days' => 2,
            'channels' => ['facebook', 'linkedin'],
            'mode' => 'approval',
        ]);
        $gen1->assertStatus(200)
            ->assertJsonPath('ok', true)
            ->assertJsonPath('created', 4)
            ->assertJsonPath('skipped', 0)
            ->assertJsonPath('counts.draft', 4);

        // Idempotent second run creates 0 duplicates and skips all 4
        $gen2 = $this->actingAs($admin)->postJson('/admin/social-automation/promo-calendar/generate', [
            'days' => 2,
            'channels' => ['facebook', 'linkedin'],
            'mode' => 'approval',
        ]);
        $gen2->assertStatus(200)
            ->assertJsonPath('created', 0)
            ->assertJsonPath('skipped', 4);

        $fbDraft = SocialScheduledPost::where('platform', 'facebook_page')->where('status', 'draft')->firstOrFail();
        $liDraft = SocialScheduledPost::where('platform', 'linkedin')->where('status', 'draft')->firstOrFail();

        // Approve LinkedIn draft without an active account -> 422
        $this->actingAs($admin)
            ->postJson("/admin/social-automation/promo-calendar/{$liDraft->id}/approve", [])
            ->assertStatus(422);

        // Approve Facebook draft -> moves to scheduled
        $approve = $this->actingAs($admin)->postJson("/admin/social-automation/promo-calendar/{$fbDraft->id}/approve", [
            'social_account_id' => $fbAccount->id,
            'caption' => 'Approved custom caption!',
        ]);
        $approve->assertStatus(200)->assertJsonPath('ok', true);
        $fbDraft->refresh();
        $this->assertSame('scheduled', $fbDraft->status);
        $this->assertSame('Approved custom caption!', $fbDraft->caption);

        // Bulk approve remaining drafts (approves 1 FB draft, skips 2 unassigned LI drafts)
        $bulk = $this->actingAs($admin)->postJson('/admin/social-automation/promo-calendar/approve-all');
        $bulk->assertStatus(200)
            ->assertJsonPath('approved', 1)
            ->assertJsonPath('skipped_no_account', 2);

        $mediaUrls = SocialScheduledPost::pluck('media_url')->filter()->all();

        // Delete draft
        $del = $this->actingAs($admin)->deleteJson("/admin/social-automation/promo-calendar/{$liDraft->id}");
        $del->assertStatus(200)->assertJsonPath('ok', true);
        $this->assertDatabaseMissing('social_scheduled_posts', ['id' => $liDraft->id]);

        // Clean up generated PNG files
        foreach ($mediaUrls as $url) {
            $rel = ltrim(str_replace('/storage/', '', (string) $url), '/');
            if (str_starts_with($rel, 'social-cards/promo-')) {
                @unlink(storage_path('app/public/'.$rel));
            }
        }
    }

    public function test_non_admin_cannot_access_promo_calendar_endpoints(): void
    {
        $user = User::factory()->create(['role' => 'user']);

        $this->actingAs($user)->postJson('/admin/social-automation/promo-calendar/generate', ['days' => 7])->assertForbidden();
        $this->actingAs($user)->postJson('/admin/social-automation/promo-calendar/approve-all')->assertForbidden();
    }
}
