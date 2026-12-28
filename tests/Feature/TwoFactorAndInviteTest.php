<?php

namespace Tests\Feature;

use App\Models\AdminInvite;
use App\Models\RoleChangeLog;
use App\Models\User;
use App\Services\TwoFactorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TwoFactorAndInviteTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_user_without_2fa_logs_in_normally(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret123'), 'two_factor_enabled' => false]);

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'secret123',
        ])->assertRedirect('/dashboard');

        $this->assertAuthenticatedAs($user);
    }

    public function test_opt_in_2fa_enable_challenge_recovery_code_single_use_and_disable(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret123'), 'two_factor_enabled' => false]);

        // Enable 2FA and capture 8 recovery codes flashed once
        $enableResp = $this->actingAs($user)
            ->post('/two-factor/enable', ['password' => 'secret123'])
            ->assertSessionHas('two_factor_recovery_codes');

        $codes = session('two_factor_recovery_codes');
        $this->assertCount(8, $codes);
        $this->assertTrue((bool) $user->refresh()->two_factor_enabled);
        $this->assertNotSame($codes[0], $user->two_factor_recovery_codes[0]); // stored hashed

        // Logout & login again -> redirected to 2FA challenge (not authenticated yet!)
        $this->post('/logout');
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'secret123',
        ])->assertRedirect('/two-factor-challenge');
        $this->assertGuest();

        // Challenge screen renders cleanly
        $this->get('/two-factor-challenge')->assertOk();

        // Wrong code rejected
        $this->post('/two-factor-challenge', ['code' => '000000'])
            ->assertSessionHasErrors('code');
        $this->assertGuest();

        // Valid recovery code logs in once
        $this->post('/two-factor-challenge', ['code' => $codes[0]])
            ->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);

        // Same recovery code cannot be reused
        $reused = app(TwoFactorService::class)->verifyCodeOrRecovery($user->refresh(), $codes[0]);
        $this->assertFalse($reused['ok']);

        // Disable requires correct password
        $this->actingAs($user)
            ->post('/two-factor/disable', ['password' => 'wrongpass'])
            ->assertSessionHasErrors('password');
        $this->assertTrue((bool) $user->refresh()->two_factor_enabled);

        $this->actingAs($user)
            ->post('/two-factor/disable', ['password' => 'secret123'])
            ->assertSessionHas('success');
        $this->assertFalse((bool) $user->refresh()->two_factor_enabled);
    }

    public function test_signed_admin_invite_link_creation_email_check_accept_and_replay_guard(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $wrongUser = User::factory()->create(['role' => 'user', 'email' => 'wrong@example.com']);
        $targetUser = User::factory()->create(['role' => 'user', 'email' => 'invited@example.com']);

        // Normal user cannot create invite
        $this->actingAs($wrongUser)
            ->post('/admin/access-control/invites', [
                'role' => 'admin',
                'expires_hours' => 24,
            ])
            ->assertForbidden();

        // Super Admin creates email-locked admin invite
        $this->actingAs($superAdmin)
            ->post('/admin/access-control/invites', [
                'role' => 'admin',
                'email' => 'invited@example.com',
                'expires_hours' => 72,
                'note' => 'Moderation Lead',
                'permissions' => ['manage_campaigns' => true, 'manage_reports' => true, 'manage_settings' => false],
            ])
            ->assertSessionHas('generated_invite_url');

        $inviteUrl = (string) session('generated_invite_url');
        $token = basename(parse_url($inviteUrl, PHP_URL_PATH));
        $invite = AdminInvite::firstOrFail();

        // Raw token never stored in DB
        $this->assertNotSame($token, $invite->token_hash);
        $this->assertSame(hash('sha256', $token), $invite->token_hash);

        // Wrong email rejected
        $this->actingAs($wrongUser)
            ->post("/admin/invite/{$token}/accept")
            ->assertSessionHas('error');
        $this->assertSame('user', $wrongUser->refresh()->role);

        // Matching user views & accepts
        $this->actingAs($targetUser)->get("/admin/invite/{$token}")->assertOk();
        $this->actingAs($targetUser)
            ->post("/admin/invite/{$token}/accept")
            ->assertRedirect('/admin');

        $targetUser->refresh();
        $this->assertSame('admin', $targetUser->role);
        $this->assertTrue((bool) $targetUser->permissions['manage_campaigns']);
        $this->assertFalse((bool) $targetUser->permissions['manage_settings']);
        $this->assertDatabaseHas('role_change_logs', [
            'actor_id' => $superAdmin->id,
            'target_user_id' => $targetUser->id,
            'old_role' => 'user',
            'new_role' => 'admin',
            'source' => 'invite_link',
        ]);

        // Replay attempt blocked
        $this->actingAs($targetUser)
            ->post("/admin/invite/{$token}/accept")
            ->assertSessionHas('error');
        $this->assertSame(1, RoleChangeLog::where('source', 'invite_link')->count());
    }

    public function test_revoked_invite_cannot_be_accepted(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $user = User::factory()->create(['role' => 'user']);

        $this->actingAs($superAdmin)->post('/admin/access-control/invites', [
            'role' => 'creator',
            'expires_hours' => 24,
        ]);
        $token = basename(parse_url((string) session('generated_invite_url'), PHP_URL_PATH));
        $invite = AdminInvite::firstOrFail();

        $this->actingAs($superAdmin)->post("/admin/access-control/invites/{$invite->id}/revoke")
            ->assertSessionHas('success');

        $this->actingAs($user)->post("/admin/invite/{$token}/accept")
            ->assertSessionHas('error');
        $this->assertSame('user', $user->refresh()->role);
    }
}
