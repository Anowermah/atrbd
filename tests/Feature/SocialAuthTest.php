<?php

namespace Tests\Feature;

use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SocialAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_one_tap_verifies_token_registers_referred_user_and_redirects(): void
    {
        $referrer = User::factory()->create();
        $refCode = $referrer->ensureReferralCode();

        PlatformSetting::set('google_login_enabled', true, 'boolean');
        PlatformSetting::set('google_one_tap_enabled', true, 'boolean');
        PlatformSetting::set('google_client_id', 'google-client-id-123.apps.googleusercontent.com', 'string');
        PlatformSetting::set('google_client_secret', 'google-client-secret-xyz', 'string');

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'aud' => 'google-client-id-123.apps.googleusercontent.com',
                'iss' => 'https://accounts.google.com',
                'exp' => (string) (time() + 3600),
                'email_verified' => 'true',
                'email' => 'onetap.user@example.com',
                'sub' => 'goog-sub-998877',
                'name' => 'One Tap Tester',
                'picture' => 'https://lh3.googleusercontent.com/avatar.png',
            ], 200),
        ]);

        $resp = $this->postJson('/auth/google/one-tap', [
            'credential' => str_repeat('a', 40),
            'redirect' => '/pricing',
            'ref' => $refCode,
        ]);

        $resp->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('redirect_url', url('/pricing'));

        $created = User::where('email', 'onetap.user@example.com')->firstOrFail();
        $this->assertSame('goog-sub-998877', $created->google_id);
        $this->assertSame($referrer->id, $created->referred_by_id);
        $this->assertNotNull($created->email_verified_at);
        $this->assertNotEmpty($created->referral_code);
        $this->assertAuthenticatedAs($created);
        $this->assertDatabaseHas('login_histories', ['user_id' => $created->id]);
    }

    public function test_google_one_tap_rejects_wrong_audience_suspended_user_and_disabled_flag(): void
    {
        PlatformSetting::set('google_login_enabled', true, 'boolean');
        PlatformSetting::set('google_one_tap_enabled', true, 'boolean');
        PlatformSetting::set('google_client_id', 'expected-client-id', 'string');

        $suspended = User::factory()->create([
            'email' => 'suspended.social@example.com',
            'status' => 'suspended',
        ]);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => function (HttpClientRequest $req) use ($suspended) {
                $token = (string) ($req->data()['id_token'] ?? '');
                if (str_starts_with($token, 'wrong')) {
                    return Http::response([
                        'aud' => 'attacker-other-app-client-id',
                        'iss' => 'https://accounts.google.com',
                        'exp' => (string) (time() + 3600),
                        'email_verified' => 'true',
                        'email' => 'victim@example.com',
                        'sub' => 'sub-1',
                    ], 200);
                }

                return Http::response([
                    'aud' => 'expected-client-id',
                    'iss' => 'https://accounts.google.com',
                    'exp' => (string) (time() + 3600),
                    'email_verified' => 'true',
                    'email' => $suspended->email,
                    'sub' => 'sub-suspended',
                ], 200);
            },
        ]);

        $this->postJson('/auth/google/one-tap', [
            'credential' => 'wrong-'.str_repeat('x', 35),
        ])->assertStatus(422);
        $this->assertGuest();

        $this->postJson('/auth/google/one-tap', [
            'credential' => 'suspended-'.str_repeat('y', 35),
        ])->assertStatus(403);
        $this->assertGuest();

        PlatformSetting::set('google_one_tap_enabled', false, 'boolean');
        $this->postJson('/auth/google/one-tap', [
            'credential' => 'disabled-'.str_repeat('z', 35),
        ])->assertStatus(403);
    }

    public function test_facebook_and_google_oauth_use_db_settings_preserve_redirect_and_block_missing_email(): void
    {
        PlatformSetting::set('meta_app_id', 'meta-fb-app-id-555', 'string');
        PlatformSetting::set('meta_app_secret', 'meta-fb-secret-999', 'string');
        PlatformSetting::set('facebook_login_enabled', true, 'boolean');
        PlatformSetting::set('google_login_enabled', true, 'boolean');
        PlatformSetting::set('google_client_id', 'db-google-client-id', 'string');
        PlatformSetting::set('google_client_secret', 'db-google-secret', 'string');

        // 1. Google redirect via DB settings preserves intended URL and referral code
        $googleRedir = $this->get('/auth/google?redirect=/pricing&ref=REF123');
        $googleRedir->assertRedirectContains('accounts.google.com');
        $this->assertSame('/pricing', session('url.intended'));
        $this->assertSame('REF123', session('ff_ref'));

        // 2. Facebook redirect falls back to Meta App ID/Secret & stores CSRF state
        $fbRedir = $this->get('/auth/facebook?redirect=/explore');
        $fbRedir->assertRedirectContains('facebook.com/v21.0/dialog/oauth');
        $this->assertSame('/explore', session('url.intended'));
        $fbState = (string) session('facebook_oauth_state');
        $this->assertNotEmpty($fbState);

        // 3. Invalid state fails safely
        $this->get('/auth/facebook/callback?state=invalid-state&code=abc')
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        // 4. Native Facebook callback exchanges code, links existing user by email, sets verified & logs in
        $existing = User::factory()->create([
            'email' => 'fbuser@example.com',
            'facebook_id' => null,
            'email_verified_at' => null,
        ]);

        Http::fake([
            'https://graph.facebook.com/v21.0/oauth/access_token*' => function (HttpClientRequest $req) {
                $code = (string) ($req->data()['code'] ?? '');

                return Http::response([
                    'access_token' => $code === 'no_email_code' ? 'fb_no_email_token' : 'fb_access_token_live_mock',
                ], 200);
            },
            'https://graph.facebook.com/v21.0/me*' => function (HttpClientRequest $req) {
                $token = (string) ($req->data()['access_token'] ?? '');
                if ($token === 'fb_no_email_token') {
                    return Http::response([
                        'id' => 'fb-no-email-111',
                        'name' => 'Phone Only User',
                    ], 200);
                }

                return Http::response([
                    'id' => 'fb-id-777888',
                    'name' => 'Facebook User',
                    'email' => 'fbuser@example.com',
                    'picture' => ['data' => ['url' => 'https://graph.facebook.com/fb-id-777888/picture']],
                ], 200);
            },
        ]);

        $this->withSession(['facebook_oauth_state' => $fbState, 'url.intended' => '/explore'])
            ->get('/auth/facebook/callback?state='.$fbState.'&code=valid_fb_code')
            ->assertRedirect('/explore');

        $this->assertSame('fb-id-777888', $existing->fresh()->facebook_id);
        $this->assertNotNull($existing->fresh()->email_verified_at);
        $this->assertAuthenticatedAs($existing);

        // Logout attaches cooldown cookie so One Tap doesn't loop immediately
        $this->post('/logout')->assertCookie('atrbd_onetap_cooldown', '1');
        $this->assertGuest();

        // 5. Facebook account without email permission redirects cleanly to register with guidance error
        $this->withSession(['facebook_oauth_state' => 'state-no-email'])
            ->get('/auth/facebook/callback?state=state-no-email&code=no_email_code')
            ->assertRedirect(route('register'))
            ->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_super_admin_social_secrets_are_not_wiped_by_empty_settings_submit_and_hidden_in_public_props(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);

        PlatformSetting::set('google_client_id', 'pub-google-id', 'string');
        PlatformSetting::set('google_client_secret', 'top-secret-google', 'string');
        PlatformSetting::set('facebook_app_id', 'pub-fb-id', 'string');
        PlatformSetting::set('facebook_app_secret', 'top-secret-fb', 'string');

        $public = PlatformSetting::publicKeyMap();
        $this->assertSame('pub-google-id', $public['google_client_id']);
        $this->assertSame('pub-fb-id', $public['facebook_app_id']);
        $this->assertArrayNotHasKey('google_client_secret', $public);
        $this->assertArrayNotHasKey('facebook_app_secret', $public);

        $this->actingAs($superAdmin)->post('/admin/settings', [
            'google_login_enabled' => true,
            'google_one_tap_enabled' => false,
            'google_client_id' => 'pub-google-id-updated',
            'google_client_secret' => '',
            'facebook_login_enabled' => false,
            'facebook_app_id' => 'pub-fb-id',
            'facebook_app_secret' => '',
        ])->assertSessionHas('success');

        $this->assertSame('top-secret-google', PlatformSetting::get('google_client_secret'));
        $this->assertSame('top-secret-fb', PlatformSetting::get('facebook_app_secret'));
        $this->assertFalse((bool) PlatformSetting::get('google_one_tap_enabled'));
        $this->assertFalse((bool) PlatformSetting::get('facebook_login_enabled'));

        // Settings page reports source telemetry and site origin cleanly for Super Admin
        $this->actingAs($superAdmin)
            ->get('/admin/settings?tab=social')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page
                ->where('socialAuthStatus.google_source', 'database')
                ->where('socialAuthStatus.facebook_source', 'database')
                ->where('socialAuthStatus.google_configured', true)
                ->where('socialAuthStatus.facebook_configured', true)
                ->has('socialAuthStatus.site_origin')
                ->has('socialAuthStatus.google_callback_url')
                ->has('socialAuthStatus.facebook_callback_url')
            );
    }
}
