<?php

namespace Tests\Feature;

use App\Models\CreatorApplication;
use App\Models\GamificationBadge;
use App\Models\KycVerification;
use App\Models\PlatformSetting;
use App\Models\RoleChangeLog;
use App\Models\User;
use App\Services\GamificationService;
use App\Services\ProfileCompletionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileGamificationRolesTest extends TestCase
{
    use RefreshDatabase;

    private function makeCompleteUser(array $overrides = []): User
    {
        return User::factory()->create(array_merge([
            'name' => 'Test Designer',
            'avatar_url' => '/storage/avatars/test.jpg',
            'email_verified_at' => now(),
            'phone' => '01712345678',
            'phone_verified_at' => now(),
            'username' => 'designer_'.uniqid(),
            'bio' => 'Professional graphic designer and frame creator.',
            'district' => 'ঢাকা',
            'designation' => 'Graphic Designer',
            'organization' => 'ATRBD Studio',
            'social_links' => ['facebook' => 'https://facebook.com/testdesigner'],
            'role' => 'user',
            'status' => 'active',
            'ai_bonus_credits' => 0,
            'free_news_cards_remaining' => 5,
        ], $overrides));
    }

    public function test_profile_completion_reaches_100_and_grants_one_time_reward(): void
    {
        PlatformSetting::set('profile_100_reward_ai_credits', 7, 'integer');
        PlatformSetting::set('profile_100_reward_free_cards', 4, 'integer');

        $user = $this->makeCompleteUser([
            'district' => null,
            'designation' => null,
            'organization' => null,
        ]);

        $before = app(ProfileCompletionService::class)->evaluate($user);
        $this->assertSame(80, $before['percent']);
        $this->assertFalse($before['is_complete']);

        $this->actingAs($user)
            ->patch('/profile', [
                'district' => 'ঢাকা',
                'designation' => 'Senior Designer',
                'organization' => 'ATRBD',
                'gender' => 'male',
                'date_of_birth' => '1995-05-10',
            ])
            ->assertRedirect('/profile')
            ->assertSessionHasNoErrors();

        $user->refresh();
        $this->assertSame(100, app(ProfileCompletionService::class)->evaluate($user)['percent']);
        $this->assertNotNull($user->profile_completed_at);
        $this->assertNotNull($user->profile_reward_claimed_at);
        $this->assertSame(7, $user->ai_bonus_credits);
        $this->assertSame(9, $user->free_news_cards_remaining);
        $this->assertSame(50, $user->xp_points);
        $this->assertTrue($user->badges()->where('key', 'profile_100')->exists());

        // Saving again must NOT double-grant the reward or XP
        $this->actingAs($user)
            ->patch('/profile', [
                'district' => 'চট্টগ্রাম',
                'social_links' => ['youtube' => 'https://youtube.com/@testdesigner'],
            ])
            ->assertRedirect('/profile');

        $user->refresh();
        $this->assertSame(7, $user->ai_bonus_credits);
        $this->assertSame(9, $user->free_news_cards_remaining);
        $this->assertSame(50, $user->xp_points);
        $this->assertSame('চট্টগ্রাম', $user->district);
        $this->assertSame('https://facebook.com/testdesigner', $user->social_links['facebook']);
        $this->assertSame('https://youtube.com/@testdesigner', $user->social_links['youtube']);
    }

    public function test_gamification_daily_xp_is_idempotent_and_respects_disabled_setting(): void
    {
        $user = User::factory()->create(['xp_points' => 0, 'user_level' => 1]);
        $gamification = app(GamificationService::class);

        $gamification->recordDailyLoginXp($user);
        $user->refresh();
        $this->assertSame(15, $user->xp_points); // welcome (10) + daily_checkin (5)

        $gamification->recordDailyLoginXp($user);
        $user->refresh();
        $this->assertSame(15, $user->xp_points);

        PlatformSetting::set('points_system_enabled', false, 'boolean');
        $gamification->awardEvent($user, 'first_campaign', 40, 'Test frame', 'first_campaign', 'first_campaign');
        $user->refresh();
        $this->assertSame(15, $user->xp_points);
    }

    public function test_creator_application_eligibility_submission_and_super_admin_approval(): void
    {
        $incomplete = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);

        $this->actingAs($incomplete)
            ->get('/creator/studio')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Creator/Studio')
                ->where('isCreator', false)
                ->where('eligibility.eligible', false)
            );

        $this->actingAs($incomplete)
            ->post('/creator/apply', [
                'category_focus' => 'ফটো ফ্রেম ও ক্যাম্পেইন',
                'pitch' => 'I want to design high quality Bangladeshi event photo frames.',
            ])
            ->assertSessionHas('error');

        $eligible = $this->makeCompleteUser(['role' => 'user']);
        $this->actingAs($eligible)
            ->post('/creator/apply', [
                'category_focus' => 'ফটো ফ্রেম ও ক্যাম্পেইন',
                'portfolio_url' => 'https://behance.net/testdesigner',
                'pitch' => 'I design clean political, Eid, and campus event photo frames regularly.',
            ])
            ->assertSessionHas('success');

        $app = CreatorApplication::where('user_id', $eligible->id)->firstOrFail();
        $this->assertSame('pending', $app->status);

        // Duplicate pending blocked
        $this->actingAs($eligible)
            ->post('/creator/apply', [
                'category_focus' => 'ফটো ফ্রেম ও ক্যাম্পেইন',
                'pitch' => 'Trying to submit a second pending application right away.',
            ])
            ->assertSessionHas('error');

        // Normal user cannot review applications
        $this->actingAs($eligible)
            ->post("/admin/access-control/creator-applications/{$app->id}/review", ['status' => 'approved'])
            ->assertForbidden();

        // Super Admin approves
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $this->actingAs($superAdmin)
            ->post("/admin/access-control/creator-applications/{$app->id}/review", [
                'status' => 'approved',
                'admin_note' => 'Great portfolio!',
            ])
            ->assertSessionHas('success');

        $eligible->refresh();
        $this->assertSame('creator', $eligible->role);
        $this->assertTrue((bool) $eligible->is_verified);
        $this->assertTrue($eligible->badges()->where('key', 'creator_star')->exists());
        $this->assertDatabaseHas('role_change_logs', [
            'actor_id' => $superAdmin->id,
            'target_user_id' => $eligible->id,
            'old_role' => 'user',
            'new_role' => 'creator',
            'source' => 'creator_application',
        ]);
    }

    public function test_kyc_approval_auto_verifies_and_optionally_promotes_creator(): void
    {
        PlatformSetting::set('kyc_auto_verify_badge', true, 'boolean');
        PlatformSetting::set('kyc_auto_promote_creator', true, 'boolean');

        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $user = User::factory()->create(['role' => 'user', 'kyc_status' => 'pending', 'is_verified' => false]);

        $kyc = KycVerification::create([
            'user_id' => $user->id,
            'document_type' => 'nid',
            'document_number' => '1234567890',
            'selfie_url' => 'kyc/selfie.jpg',
            'front_image_url' => 'kyc/front.jpg',
            'status' => 'pending',
        ]);

        $this->actingAs($superAdmin)
            ->post("/admin/photocard-hub/kyc/{$kyc->id}", [
                'status' => 'approved',
                'admin_note' => 'Verified cleanly.',
            ])
            ->assertSessionHasNoErrors();

        $user->refresh();
        $this->assertSame('verified', $user->kyc_status);
        $this->assertTrue((bool) $user->is_verified);
        $this->assertSame('creator', $user->role);
        $this->assertTrue($user->badges()->where('key', 'kyc_verified')->exists());
        $this->assertTrue($user->badges()->where('key', 'creator_star')->exists());
        $this->assertSame(180, $user->xp_points);
        $this->assertSame(1, RoleChangeLog::where('target_user_id', $user->id)->where('source', 'kyc_auto')->count());
    }

    public function test_admin_promotion_enforces_100_percent_profile_and_writes_audit_log(): void
    {
        PlatformSetting::set('admin_require_100_profile', true, 'boolean');
        PlatformSetting::set('admin_require_verified_email', true, 'boolean');

        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $incomplete = User::factory()->create(['role' => 'user', 'email_verified_at' => now()]);

        $this->actingAs($superAdmin)
            ->post("/admin/access-control/users/{$incomplete->id}", [
                'role' => 'admin',
            ])
            ->assertSessionHas('error');

        $this->assertSame('user', $incomplete->refresh()->role);

        $complete = $this->makeCompleteUser(['role' => 'creator']);
        $this->actingAs($superAdmin)
            ->post("/admin/access-control/users/{$complete->id}", [
                'role' => 'admin',
                'reason' => 'Trusted moderation lead',
            ])
            ->assertSessionHas('success');

        $this->assertSame('admin', $complete->refresh()->role);
        $this->assertDatabaseHas('role_change_logs', [
            'actor_id' => $superAdmin->id,
            'target_user_id' => $complete->id,
            'old_role' => 'creator',
            'new_role' => 'admin',
            'source' => 'access_control',
        ]);

        // Badges seeded cleanly
        $this->assertGreaterThanOrEqual(10, GamificationBadge::count());
    }
}
