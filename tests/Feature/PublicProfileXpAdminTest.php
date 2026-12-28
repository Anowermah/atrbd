<?php

namespace Tests\Feature;

use App\Models\CreatorFollow;
use App\Models\GamificationBadge;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\GamificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class PublicProfileXpAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_profile_page_renders_non_pii_data_and_sitemap_includes_creator(): void
    {
        $creator = User::factory()->create([
            'name' => 'Rahim Designer',
            'username' => 'rahim_design',
            'email' => 'secret-rahim@example.com',
            'phone' => '01799998888',
            'bio' => 'Crafting crisp Bengali event frames.',
            'district' => 'ঢাকা',
            'role' => 'creator',
            'status' => 'active',
            'is_verified' => true,
            'xp_points' => 250,
            'user_level' => 3,
            'social_links' => [
                'facebook' => 'https://facebook.com/rahimdesign',
                'whatsapp' => '01711223344',
                'website' => 'javascript:alert(1)',
            ],
        ]);

        $response = $this->get('/@rahim_design');
        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Creators/Show')
            ->where('profile.username', 'rahim_design')
            ->where('profile.is_verified', true)
            ->missing('profile.email')
            ->missing('profile.phone')
            ->missing('profile.wallet_balance')
            ->missing('profile.social_links.website')
        );
        $this->assertStringNotContainsString('secret-rahim@example.com', $response->getContent());
        $this->assertStringNotContainsString('01799998888', $response->getContent());
        $this->assertStringContainsString('ProfilePage', $response->getContent());

        // Sitemap includes /@rahim_design
        $sitemap = $this->get('/sitemap.xml');
        $sitemap->assertOk();
        $this->assertStringContainsString('/@rahim_design', $sitemap->getContent());
    }

    public function test_xp_reward_redemption_and_insufficient_balance_guard(): void
    {
        $user = User::factory()->create(['xp_points' => 100, 'ai_bonus_credits' => 0]);

        $this->actingAs($user)
            ->post('/dashboard/xp/redeem', ['reward_key' => 'ai_5'])
            ->assertSessionHas('error');
        $this->assertSame(100, $user->refresh()->xp_points);

        $user->update(['xp_points' => 260]);
        $this->actingAs($user)
            ->post('/dashboard/xp/redeem', ['reward_key' => 'ai_5'])
            ->assertSessionHas('success');

        $user->refresh();
        $this->assertSame(60, $user->xp_points);
        $this->assertSame(5, $user->ai_bonus_credits);
        $this->assertDatabaseHas('xp_transactions', [
            'user_id' => $user->id,
            'event_key' => 'redeem_ai_5',
            'points' => -200,
        ]);
    }

    public function test_daily_streak_awards_bonus_on_day_seven(): void
    {
        $user = User::factory()->create([
            'xp_points' => 100,
            'user_level' => 2,
            'last_daily_xp_at' => now('Asia/Dhaka')->subDay()->toDateString(),
            'login_streak' => 6,
            'longest_streak' => 6,
        ]);

        app(GamificationService::class)->recordDailyLoginXp($user);
        $user->refresh();

        $this->assertSame(7, $user->login_streak);
        $this->assertSame(7, $user->longest_streak);
        $this->assertTrue($user->badges()->where('key', 'streak_7')->exists());
        $this->assertGreaterThanOrEqual(155, $user->xp_points);
    }

    public function test_follow_triggers_notification_and_10_follower_milestone(): void
    {
        $creator = User::factory()->create(['role' => 'creator', 'username' => 'star_creator', 'xp_points' => 0]);
        $others = User::factory()->count(9)->create();
        foreach ($others as $o) {
            CreatorFollow::create(['follower_id' => $o->id, 'creator_id' => $creator->id]);
        }

        $tenth = User::factory()->create();
        $this->actingAs($tenth)
            ->postJson("/creators/{$creator->id}/follow")
            ->assertOk()
            ->assertJson(['success' => true, 'following' => true, 'followers_count' => 10]);

        $creator->refresh();
        $this->assertTrue($creator->badges()->where('key', 'follower_10')->exists());
        $this->assertSame(40, $creator->xp_points);
        $this->assertSame(1, UserNotification::where('user_id', $creator->id)->where('title', 'নতুন ফলোয়ার!')->count());
    }

    public function test_super_admin_badge_crud_and_xp_gift_are_strictly_gated(): void
    {
        $normalUser = User::factory()->create(['role' => 'user']);
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);

        $this->actingAs($normalUser)
            ->post('/admin/access-control/badges', [
                'name' => 'Hack Badge',
                'name_bn' => 'হ্যাক ব্যাজ',
                'category' => 'Beginner',
                'icon' => 'award',
                'points' => 10,
            ])
            ->assertForbidden();

        $this->actingAs($superAdmin)
            ->post('/admin/access-control/badges', [
                'name' => 'Contest Winner',
                'name_bn' => 'কনটেস্ট বিজয়ী',
                'category' => 'Master',
                'icon' => 'trophy',
                'points' => 150,
                'is_active' => true,
            ])
            ->assertSessionHas('success');

        $badge = GamificationBadge::where('name', 'Contest Winner')->firstOrFail();

        $this->actingAs($superAdmin)
            ->post('/admin/access-control/xp-gift', [
                'user_id' => $normalUser->id,
                'points' => 200,
                'reason' => 'Won Eid frame contest',
                'badge_id' => $badge->id,
            ])
            ->assertSessionHas('success');

        $normalUser->refresh();
        $this->assertSame(200, $normalUser->xp_points);
        $this->assertTrue($normalUser->badges()->where('badge_id', $badge->id)->exists());
    }

    public function test_profile_reminder_command_notifies_only_eligible_incomplete_users(): void
    {
        $oldIncomplete = User::factory()->create(['status' => 'active', 'created_at' => now()->subDays(3)]);
        $freshIncomplete = User::factory()->create(['status' => 'active', 'created_at' => now()->subHours(2)]);
        $alreadyComplete = User::factory()->create([
            'status' => 'active',
            'created_at' => now()->subDays(5),
            'profile_completed_at' => now()->subDays(2),
        ]);

        Artisan::call('profile:remind-incomplete', ['--min-hours' => 24, '--limit' => 50]);

        $this->assertNotNull($oldIncomplete->refresh()->profile_reminder_sent_at);
        $this->assertNull($freshIncomplete->refresh()->profile_reminder_sent_at);
        $this->assertNull($alreadyComplete->refresh()->profile_reminder_sent_at);
        $this->assertSame(1, UserNotification::where('user_id', $oldIncomplete->id)->count());
    }
}
