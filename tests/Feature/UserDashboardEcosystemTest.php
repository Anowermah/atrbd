<?php

namespace Tests\Feature;

use App\Models\KycVerification;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\PaymentGatewayManager;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class UserDashboardEcosystemTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_and_new_subpages_render_for_authenticated_user(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/dashboard')->assertStatus(200);
        $this->actingAs($user)->get('/dashboard/transactions')->assertStatus(200);
        $this->actingAs($user)->get('/dashboard/purchased')->assertStatus(200);
        $this->actingAs($user)->get('/refer')->assertStatus(200);
        $this->actingAs($user)->get('/notifications')->assertStatus(200);
        $this->actingAs($user)->get('/daily-card/auto-post')->assertStatus(200);
        $this->actingAs($user)->get('/news-card/buy-pack?kind=voice')->assertStatus(200);
        $this->actingAs($user)->get('/news-card/setup')->assertStatus(200);
    }

    public function test_wallet_deposit_kyc_verification_and_withdrawal_flow(): void
    {
        PlatformSetting::set('payment_sandbox_mode', true, 'boolean');

        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->create(['wallet_balance' => 0, 'kyc_status' => 'unverified']);

        // 1. Deposit ৳1000 via sandbox (since minimum withdrawal is ৳500)
        $this->actingAs($user)->post('/dashboard/wallet/deposit', [
            'amount' => 1000,
            'gateway' => 'bkash',
        ])->assertRedirect();

        $tx = PaymentTransaction::where('user_id', $user->id)->where('payable_type', 'wallet_deposit')->firstOrFail();
        $sandboxToken = app(PaymentGatewayManager::class)->makeSandboxToken($tx);

        // Callback without valid sandbox token must NOT credit wallet
        $this->actingAs($user)->post('/payments/callback/bkash', [
            'tx' => $tx->transaction_id,
            'result' => 'success',
        ])->assertRedirect(route('dashboard'));
        $this->assertEquals(0.0, (float) $user->fresh()->wallet_balance);

        // Callback with valid sandbox token succeeds in sandbox mode
        $this->actingAs($user)->post('/payments/callback/bkash', [
            'tx' => $tx->transaction_id,
            'result' => 'success',
            'sandbox_token' => $sandboxToken,
        ])->assertRedirect(route('dashboard'));

        $user->refresh();
        $this->assertEquals(1000.0, (float) $user->wallet_balance);

        // 2. Withdraw blocked before KYC verification
        $this->actingAs($user)->post('/dashboard/wallet/withdraw', [
            'amount' => 500,
            'gateway' => 'bkash',
            'account_number' => '01712345678',
        ])->assertSessionHas('error');

        // 3. Submit KYC documents
        $this->actingAs($user)->post('/dashboard/kyc', [
            'document_type' => 'nid',
            'document_number' => '1998123456789',
            'selfie_file' => UploadedFile::fake()->image('selfie.jpg', 200, 200),
            'front_file' => UploadedFile::fake()->image('front.jpg', 300, 200),
        ])->assertSessionHas('success');

        $kyc = KycVerification::where('user_id', $user->id)->firstOrFail();
        $this->assertSame('pending', $user->fresh()->kyc_status);
        $this->assertStringStartsWith('kyc/', $kyc->selfie_url);

        // Public /storage/kyc access is forbidden and non-admin cannot view KYC docs
        $this->get('/storage/kyc/test.jpg')->assertStatus(403);
        $this->actingAs($user)->get("/admin/photocard-hub/kyc/{$kyc->id}/document/selfie")->assertStatus(403);
        $this->actingAs($admin)->get("/admin/photocard-hub/kyc/{$kyc->id}/document/selfie")->assertStatus(200);

        // 4. Admin approves KYC
        $this->actingAs($admin)->post("/admin/photocard-hub/kyc/{$kyc->id}", [
            'status' => 'approved',
        ])->assertSessionHas('success');

        $this->assertSame('verified', $user->fresh()->kyc_status);

        // 5. Withdraw succeeds after KYC verified
        $this->actingAs($user)->post('/dashboard/wallet/withdraw', [
            'amount' => 500,
            'gateway' => 'nagad',
            'account_number' => '01712345678',
        ])->assertSessionHas('success');

        $this->assertEquals(500.0, (float) $user->fresh()->wallet_balance);
        $this->assertDatabaseHas('wallet_transactions', [
            'user_id' => $user->id,
            'type' => 'withdraw',
            'status' => 'pending',
        ]);
    }

    public function test_referral_registration_and_twenty_percent_commission_on_purchase(): void
    {
        PlatformSetting::set('payment_sandbox_mode', true, 'boolean');

        $referrer = User::factory()->create(['wallet_balance' => 0]);
        $code = $referrer->ensureReferralCode();

        // Register a referred user
        $this->post('/register', [
            'name' => 'Referred Friend',
            'email' => 'friend@example.com',
            'phone' => '01799998888',
            'ref' => $code,
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertRedirect(route('dashboard', absolute: false));

        $friend = User::where('email', 'friend@example.com')->firstOrFail();
        $this->assertSame($referrer->id, $friend->referred_by_id);

        // Friend activates 7-day referred trial
        $this->actingAs($friend)->post('/dashboard/trial/start')->assertSessionHas('success');
        $this->assertNotNull($friend->fresh()->trial_started_at);

        // Friend purchases a plan (৳1000 equivalent or Pro ৳699 -> 20% = ৳139.80)
        $this->actingAs($friend)->get('/pricing')->assertStatus(200);
        $plan = SubscriptionPlan::where('slug', 'pro-monthly')->firstOrFail();

        $this->actingAs($friend)->post('/checkout', [
            'item_type' => 'plan',
            'item_id' => $plan->id,
            'gateway' => 'bkash',
        ])->assertRedirect();

        $tx = PaymentTransaction::where('user_id', $friend->id)->firstOrFail();
        $sandboxToken = app(PaymentGatewayManager::class)->makeSandboxToken($tx);
        $this->actingAs($friend)->post('/payments/callback/bkash', [
            'tx' => $tx->transaction_id,
            'result' => 'success',
            'sandbox_token' => $sandboxToken,
        ])->assertRedirect(route('pricing'));

        $expectedBonus = round((float) $plan->price * 0.20, 2);
        $this->assertEquals($expectedBonus, (float) $referrer->fresh()->wallet_balance);
        $this->assertDatabaseHas('purchased_items', [
            'user_id' => $friend->id,
            'payment_transaction_id' => $tx->id,
        ]);
    }

    public function test_support_chat_notifications_and_brand_sponsor_banner_save(): void
    {
        $user = User::factory()->create();

        // Support chat
        $this->actingAs($user)->postJson('/dashboard/support/send', [
            'message' => 'প্যাকেজের দাম কত?',
        ])->assertStatus(200)->assertJsonPath('success', true);

        $this->assertDatabaseCount('support_messages', 2);

        // Notifications mark all read
        UserNotification::notifyUser($user->id, 'Test Alert', 'Body text');
        $this->actingAs($user)->post('/notifications/read-all')->assertSessionHas('success');
        $this->assertSame(0, UserNotification::where('user_id', $user->id)->whereNull('read_at')->count());

        // Brand setup with sponsor banner & Telegram settings
        $this->actingAs($user)->post('/news-card/brand', [
            'org_name' => 'Test Media BD',
            'website_url' => 'https://example.com',
            'card_language' => 'bn',
            'sponsor_ad_name' => 'Sponsor Banner 1',
            'ad_image_file' => UploadedFile::fake()->image('banner.png', 1080, 140),
            'telegram_channel_id' => '@testchannel',
            'daily_autopost_enabled' => true,
            'daily_autopost_time' => '07:30',
            'daily_autopost_district' => 'dhaka',
        ])->assertSessionHas('success');

        $this->assertDatabaseHas('user_news_brands', [
            'user_id' => $user->id,
            'org_name' => 'Test Media BD',
            'sponsor_ad_name' => 'Sponsor Banner 1',
            'telegram_channel_id' => '@testchannel',
            'daily_autopost_time' => '07:30',
        ]);

        // Video AI script fallback
        $this->postJson('/api/news-card/ai-script', [
            'headline' => 'ঢাকায় মেট্রোরেল সম্প্রসারণ',
            'mode' => 'expand',
        ])->assertStatus(200)->assertJsonPath('success', true);
    }
}
