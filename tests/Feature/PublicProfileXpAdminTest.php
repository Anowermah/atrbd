<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\CreatorFollow;
use App\Models\GamificationBadge;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\XpTransaction;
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

    public function test_creators_leaderboard_counts_only_published_public_campaigns_preserves_rank_and_excludes_empty_admins(): void
    {
        $category = Category::create([
            'name' => 'Events',
            'slug' => 'events',
            'order' => 1,
        ]);

        $topCreator = User::factory()->create([
            'name' => 'Top Designer',
            'username' => 'top_designer',
            'role' => 'creator',
            'status' => 'active',
        ]);
        $secondCreator = User::factory()->create([
            'name' => 'Second Designer',
            'username' => 'second_designer',
            'role' => 'creator',
            'status' => 'active',
        ]);
        $emptyAdmin = User::factory()->create([
            'name' => 'Empty Admin',
            'username' => 'empty_admin',
            'role' => 'admin',
            'status' => 'active',
        ]);
        $newCreator = User::factory()->create([
            'name' => 'Fresh Creator',
            'username' => 'fresh_creator',
            'role' => 'creator',
            'status' => 'active',
        ]);

        Campaign::create([
            'creator_id' => $topCreator->id,
            'category_id' => $category->id,
            'title' => 'Public Frame',
            'slug' => 'public-frame',
            'frame_url' => '/images/f1.png',
            'status' => 'published',
            'visibility' => 'public',
            'supporters_count' => 120,
        ]);
        Campaign::create([
            'creator_id' => $topCreator->id,
            'category_id' => $category->id,
            'title' => 'Draft Frame',
            'slug' => 'draft-frame',
            'frame_url' => '/images/f2.png',
            'status' => 'draft',
            'visibility' => 'public',
            'supporters_count' => 999,
        ]);
        Campaign::create([
            'creator_id' => $secondCreator->id,
            'category_id' => $category->id,
            'title' => 'Second Public',
            'slug' => 'second-public',
            'frame_url' => '/images/f3.png',
            'status' => 'published',
            'visibility' => 'public',
            'supporters_count' => 50,
        ]);
        Campaign::create([
            'creator_id' => $secondCreator->id,
            'category_id' => $category->id,
            'title' => 'Private Frame',
            'slug' => 'private-frame',
            'frame_url' => '/images/f4.png',
            'status' => 'published',
            'visibility' => 'private',
            'supporters_count' => 500,
        ]);

        // Unfiltered leaderboard
        $this->get('/creators')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Index')
                ->has('creators', 3)
                ->where('creators.0.id', $topCreator->id)
                ->where('creators.0.rank', 1)
                ->where('creators.0.campaigns_count', 1)
                ->where('creators.0.supporters_sum', 120)
                ->where('creators.1.id', $secondCreator->id)
                ->where('creators.1.rank', 2)
                ->where('creators.1.campaigns_count', 1)
                ->where('creators.1.supporters_sum', 50)
                ->where('creators.2.id', $newCreator->id)
                ->where('creators.2.rank', 3)
            );

        // Ensure public profile supporters_sum matches /creators exactly
        $this->get('/@second_designer')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Show')
                ->where('stats.supporters_sum', 50)
                ->where('stats.campaigns_count', 1)
            );

        // Searching preserves true rank (#2, not #1) and still omits empty admin
        $this->get('/creators?search=Second')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Index')
                ->has('creators', 1)
                ->where('creators.0.id', $secondCreator->id)
                ->where('creators.0.rank', 2)
            );
        $this->assertNotNull($emptyAdmin->id);
    }

    public function test_xp_leaderboard_ranks_by_lifetime_xp_filters_search_and_omits_fake_usernames(): void
    {
        $redeemedLeader = User::factory()->create([
            'name' => 'Redeemed Hero',
            'username' => null,
            'role' => 'user',
            'status' => 'active',
            'xp_points' => 0,
            'user_level' => 4,
        ]);
        XpTransaction::create([
            'user_id' => $redeemedLeader->id,
            'event_key' => 'profile_100',
            'points' => 450,
            'description_bn' => 'Earned XP',
            'reference_id' => 'p1',
            'created_at' => now(),
        ]);
        XpTransaction::create([
            'user_id' => $redeemedLeader->id,
            'event_key' => 'redeem_ai_5',
            'points' => -450,
            'description_bn' => 'Redeemed reward',
            'reference_id' => 'r1',
            'created_at' => now(),
        ]);

        $activeRunner = User::factory()->create([
            'name' => 'Active Runner',
            'username' => 'active_runner',
            'role' => 'user',
            'status' => 'active',
            'xp_points' => 250,
            'user_level' => 3,
        ]);

        app(GamificationService::class)->clearLeaderboardCache();

        $this->actingAs($activeRunner)
            ->get('/creators?tab=xp&search=Active')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Index')
                ->where('activeTab', 'xp')
                ->has('xpLeaderboard', 1)
                ->where('xpLeaderboard.0.id', $activeRunner->id)
                ->where('xpLeaderboard.0.rank', 2)
                ->where('myXpRank.id', $activeRunner->id)
                ->where('myXpRank.rank', 2)
            );

        $this->get('/creators?tab=xp')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Index')
                ->has('xpLeaderboard', 2)
                ->where('xpLeaderboard.0.id', $redeemedLeader->id)
                ->where('xpLeaderboard.0.rank', 1)
                ->where('xpLeaderboard.0.lifetime_xp', 450)
                ->where('xpLeaderboard.0.xp_points', 0)
                ->where('xpLeaderboard.0.username', null)
                ->where('xpLeaderboard.1.id', $activeRunner->id)
                ->where('xpLeaderboard.1.rank', 2)
            );
    }

    public function test_toggle_follow_blocks_self_follow_and_invalid_targets_and_invalidates_cache(): void
    {
        $creator = User::factory()->create(['role' => 'creator', 'status' => 'active', 'username' => 'follow_target']);
        $fan = User::factory()->create(['role' => 'user', 'status' => 'active']);
        $suspended = User::factory()->create(['role' => 'creator', 'status' => 'suspended']);

        // Self-follow blocked
        $this->actingAs($creator)
            ->postJson("/creators/{$creator->id}/follow")
            ->assertStatus(422)
            ->assertJson(['success' => false]);
        $this->assertSame(0, CreatorFollow::where('creator_id', $creator->id)->count());

        // Non-existent and suspended targets rejected with 404
        $this->actingAs($fan)->postJson('/creators/999999/follow')->assertNotFound();
        $this->actingAs($fan)->postJson("/creators/{$suspended->id}/follow")->assertNotFound();

        // Warm creators cache, then follow -> follower count immediately updates on /creators
        $this->get('/creators')->assertOk();
        $this->actingAs($fan)
            ->postJson("/creators/{$creator->id}/follow")
            ->assertOk()
            ->assertJson(['success' => true, 'following' => true, 'followers_count' => 1]);

        $this->get('/creators?sort=followers')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('creators.0.id', $creator->id)
                ->where('creators.0.followers_count', 1)
            );
    }

    public function test_profiles_open_via_id_fallback_case_insensitive_unicode_and_register_auto_generates_username(): void
    {
        $noUsername = User::factory()->create([
            'name' => 'No Handle User',
            'username' => null,
            'status' => 'active',
            'email' => 'hidden-email@example.com',
        ]);
        $asciiUser = User::factory()->create([
            'name' => 'Ascii Designer',
            'username' => 'ascii_designer',
            'status' => 'active',
        ]);
        $unicodeUser = User::factory()->create([
            'name' => 'Bangla Creator',
            'username' => 'বাংলা_ডিজাইনার',
            'status' => 'active',
        ]);
        $suspendedUser = User::factory()->create([
            'name' => 'Suspended',
            'username' => null,
            'status' => 'suspended',
        ]);

        // User without username opens cleanly via /u/{id} with zero PII leaked
        $resp = $this->get("/u/{$noUsername->id}")->assertOk();
        $resp->assertInertia(fn ($page) => $page
            ->component('Creators/Show')
            ->where('profile.id', $noUsername->id)
            ->where('profile.username', null)
            ->missing('profile.email')
        );
        $this->assertStringNotContainsString('hidden-email@example.com', $resp->getContent());

        // User with ASCII username redirects canonically 301 from /u/{id} to /@{username}
        $this->get("/u/{$asciiUser->id}")
            ->assertStatus(301)
            ->assertRedirect(route('profile.public', ['username' => 'ascii_designer']));

        // Case-insensitive lookup works on /@{username}
        $this->get('/@ASCII_Designer')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Show')
                ->where('profile.id', $asciiUser->id)
            );

        // Unicode/Bangla username works on /@{username}
        $this->get('/@'.rawurlencode('বাংলা_ডিজাইনার'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creators/Show')
                ->where('profile.id', $unicodeUser->id)
            );

        // Suspended user stays blocked
        $this->get("/u/{$suspendedUser->id}")->assertNotFound();

        // New email registration auto-generates a clean username
        $this->post('/register', [
            'name' => 'Karim Uddin',
            'email' => 'karim.auto@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ]);
        $registered = User::where('email', 'karim.auto@example.com')->firstOrFail();
        $this->assertNotEmpty($registered->username);
        $this->get('/@'.$registered->username)->assertOk();
    }
}
