<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\NewsCardTemplate;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserSubscription;
use App\Services\PaymentGatewayManager;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class PaymentFlowHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_gateway_settings_keep_bkash_and_wallet_running_while_others_are_off(): void
    {
        $manager = app(PaymentGatewayManager::class);

        $this->assertTrue($manager->isGatewayEnabled('bkash'));
        $this->assertTrue($manager->isGatewayEnabled('wallet'));
        $this->assertFalse($manager->isGatewayEnabled('nagad'));
        $this->assertFalse($manager->isGatewayEnabled('rocket'));
        $this->assertFalse($manager->isGatewayEnabled('sslcommerz'));
        $this->assertFalse($manager->isGatewayEnabled('sandbox'));
        $this->assertFalse((bool) PlatformSetting::get('payment_sandbox_mode', false));

        $user = User::factory()->create(['wallet_balance' => 0]);
        $plan = SubscriptionPlan::where('slug', 'pro-monthly')->first() ?? SubscriptionPlan::create([
            'name' => 'Pro Monthly',
            'name_bn' => 'প্রো মাসিক',
            'slug' => 'pro-monthly',
            'billing_cycle' => 'monthly',
            'duration_days' => 30,
            'price' => 699,
            'reel_limit' => 30,
            'ai_voice_limit' => 50,
            'features' => ['Unlimited Cards'],
            'is_popular' => true,
            'is_active' => true,
        ]);

        // Disabled gateway (Nagad) is rejected cleanly without sandbox fallback
        $this->actingAs($user)->post('/checkout', [
            'item_type' => 'plan',
            'item_id' => $plan->id,
            'gateway' => 'nagad',
        ])->assertSessionHas('error');

        $this->assertDatabaseHas('payment_transactions', [
            'user_id' => $user->id,
            'gateway' => 'nagad',
            'status' => 'failed',
        ]);

        // Unconfigured bKash with sandbox OFF fails cleanly instead of granting free access
        $this->actingAs($user)->post('/checkout', [
            'item_type' => 'plan',
            'item_id' => $plan->id,
            'gateway' => 'bkash',
        ])->assertSessionHas('error');

        $this->assertFalse($user->fresh()->hasActiveProSubscription());
    }

    public function test_bkash_live_checkout_redirects_to_bkash_and_unlocks_campaign_on_callback(): void
    {
        PlatformSetting::set('bkash_enabled', true, 'boolean');
        PlatformSetting::set('bkash_sandbox_mode', false, 'boolean');
        PlatformSetting::set('bkash_username', 'merchant_user', 'string');
        PlatformSetting::set('bkash_password', 'merchant_pass', 'string');
        PlatformSetting::set('bkash_app_key', 'app_key_123', 'string');
        PlatformSetting::set('bkash_app_secret', 'app_secret_123', 'string');

        $creator = User::factory()->create(['role' => 'creator']);
        $buyer = User::factory()->create(['role' => 'user', 'wallet_balance' => 0]);
        $category = Category::create(['name' => 'Premium Frames', 'slug' => 'premium-frames']);
        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Eid Special PRO',
            'slug' => 'eid-special-pro',
            'frame_url' => '/storage/frames/eid.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 50,
        ]);

        Http::fake([
            'https://tokenized.pay.bka.sh/*/tokenized/checkout/token/grant' => Http::response([
                'statusCode' => '0000',
                'id_token' => 'bkash_live_token_abc',
            ], 200),
            'https://tokenized.pay.bka.sh/*/tokenized/checkout/create' => Http::response([
                'statusCode' => '0000',
                'paymentID' => 'TR0011LIVE123',
                'bkashURL' => 'https://shop.bkash.com/pay/TR0011LIVE123',
            ], 200),
            'https://tokenized.pay.bka.sh/*/tokenized/checkout/execute' => function ($request) {
                $tx = PaymentTransaction::where('gateway_ref', 'TR0011LIVE123')->firstOrFail();

                return Http::response([
                    'statusCode' => '0000',
                    'transactionStatus' => 'Completed',
                    'trxID' => 'BKA99887766',
                    'merchantInvoiceNumber' => $tx->transaction_id,
                    'amount' => '50.00',
                ], 200);
            },
        ]);

        $checkoutResp = $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'campaign',
            'item_id' => $campaign->id,
            'gateway' => 'bkash',
        ]);

        // Inertia::location returns 409 for external redirect with X-Inertia-Location or 302 in non-Inertia tests
        $this->assertTrue(
            $checkoutResp->isRedirect('https://shop.bkash.com/pay/TR0011LIVE123')
            || $checkoutResp->headers->get('X-Inertia-Location') === 'https://shop.bkash.com/pay/TR0011LIVE123'
        );

        // Execute bKash callback
        $this->actingAs($buyer)
            ->get('/payments/callback/bkash?paymentID=TR0011LIVE123&status=success')
            ->assertRedirect(route('campaigns.editor', $campaign->slug));

        $this->assertDatabaseHas('payment_transactions', [
            'gateway_ref' => 'BKA99887766',
            'status' => 'paid',
        ]);

        $this->assertTrue(PurchasedItem::where('user_id', $buyer->id)
            ->where('purchasable_type', Campaign::class)
            ->where('purchasable_id', $campaign->id)
            ->exists());

        $this->actingAs($buyer)->get("/campaigns/{$campaign->slug}/editor")->assertStatus(200);
    }

    public function test_wallet_checkout_deducts_balance_and_unlocks_campaign(): void
    {
        $creator = User::factory()->create(['role' => 'creator']);
        $buyer = User::factory()->create(['role' => 'user', 'wallet_balance' => 120]);
        $category = Category::create(['name' => 'Frames', 'slug' => 'frames-wallet']);
        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Wallet Frame',
            'slug' => 'wallet-frame',
            'frame_url' => '/storage/frames/wallet.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 45,
        ]);

        $this->actingAs($buyer)
            ->post('/checkout', [
                'item_type' => 'campaign',
                'item_id' => $campaign->id,
                'gateway' => 'wallet',
            ])
            ->assertRedirect(route('campaigns.editor', $campaign->slug));

        $this->assertEquals(75.0, (float) $buyer->fresh()->wallet_balance);
        $this->assertTrue(PurchasedItem::where('user_id', $buyer->id)
            ->where('purchasable_type', Campaign::class)
            ->where('purchasable_id', $campaign->id)
            ->exists());
    }

    public function test_premium_campaign_with_zero_price_still_blocks_unpurchased_and_admin_toggle_sets_min_price(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        $creator = User::factory()->create(['role' => 'creator']);
        $visitor = User::factory()->create(['role' => 'user']);
        $category = Category::create(['name' => 'Pro Edge', 'slug' => 'pro-edge']);

        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Zero Price Pro Bug Check',
            'slug' => 'zero-price-pro-bug-check',
            'frame_url' => '/storage/frames/pro-edge.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 0,
        ]);

        // Unpurchased visitor must still be blocked even if price is 0
        $this->actingAs($visitor)
            ->get("/campaigns/{$campaign->slug}/editor")
            ->assertRedirect(route('campaigns.show', $campaign->slug));

        $this->actingAs($visitor)
            ->postJson("/campaigns/{$campaign->id}/generate")
            ->assertStatus(403)
            ->assertJsonPath('requires_purchase', true);

        // Super admin toggling Hub PRO flag with price=0 auto-assigns default 30
        $campaign->update(['is_premium' => false, 'price' => 0]);
        $this->actingAs($superAdmin)
            ->post("/admin/photocard-hub/campaigns/{$campaign->id}/flags", [
                'is_premium' => true,
                'price' => 0,
            ])
            ->assertSessionHas('success');

        $this->assertTrue((bool) $campaign->fresh()->is_premium);
        $this->assertEquals(30.0, (float) $campaign->fresh()->price);

        // Admin campaign pricing with price=0 when switching to PRO also auto-assigns default 30
        $campaign->update(['is_premium' => false, 'price' => 0]);
        $this->actingAs($superAdmin)
            ->post("/admin/campaigns/{$campaign->id}/pricing", [
                'is_premium' => true,
                'price' => 0,
            ])
            ->assertSessionHas('success');

        $this->assertTrue((bool) $campaign->fresh()->is_premium);
        $this->assertEquals(30.0, (float) $campaign->fresh()->price);
    }

    public function test_news_card_pro_templates_free_quota_and_reel_quota_are_enforced(): void
    {
        $user = User::factory()->create(['free_news_cards_remaining' => 1]);

        $freeTpl = NewsCardTemplate::where('is_premium', false)->first() ?? NewsCardTemplate::create([
            'name' => 'Free Card',
            'slug' => 'free-card-test',
            'category' => 'general',
            'style_key' => 'clean',
            'is_premium' => false,
            'is_active' => true,
        ]);

        $proTpl = NewsCardTemplate::where('is_premium', true)->first() ?? NewsCardTemplate::create([
            'name' => 'Pro Card',
            'slug' => 'pro-card-test',
            'category' => 'tv',
            'style_key' => 'tv_breaking',
            'is_premium' => true,
            'is_active' => true,
        ]);

        // 1. Non-PRO user cannot save a PRO template card
        $this->actingAs($user)
            ->postJson('/api/news-card/save', [
                'template_id' => $proTpl->id,
                'headline' => 'PRO Template Attempt',
            ])
            ->assertStatus(403)
            ->assertJsonPath('requires_pro', true);

        // 2. Non-PRO user consumes 1 remaining free card, then second save is blocked
        $this->actingAs($user)
            ->postJson('/api/news-card/save', [
                'template_id' => $freeTpl->id,
                'headline' => 'Free Quota 1',
            ])
            ->assertStatus(200)
            ->assertJsonPath('free_cards_remaining', 0);

        $this->actingAs($user)
            ->postJson('/api/news-card/save', [
                'template_id' => $freeTpl->id,
                'headline' => 'Free Quota Exceeded',
            ])
            ->assertStatus(403)
            ->assertJsonPath('quota_exceeded', true);

        // 3. Bulk ZIP containing a PRO template ID is blocked for non-PRO users
        $this->actingAs($user)
            ->postJson('/api/news-card/download-zip', [
                'template_ids' => [$proTpl->id],
                'cards' => [
                    ['filename' => 'card.png', 'data_url' => 'data:image/png;base64,'.base64_encode('img')],
                ],
            ])
            ->assertStatus(403)
            ->assertJsonPath('requires_pro', true);

        // 4. Reel video quota is blocked at 0 and decremented when active
        $this->actingAs($user)
            ->postJson('/api/news-card/consume-reel')
            ->assertStatus(403)
            ->assertJsonPath('requires_pack', true);

        $plan = SubscriptionPlan::where('slug', 'pro-monthly')->first() ?? SubscriptionPlan::create([
            'name' => 'Pro Monthly',
            'name_bn' => 'প্রো মাসিক',
            'slug' => 'pro-monthly',
            'billing_cycle' => 'monthly',
            'duration_days' => 30,
            'price' => 699,
            'reel_limit' => 30,
            'ai_voice_limit' => 50,
            'features' => ['Unlimited Cards'],
            'is_popular' => true,
            'is_active' => true,
        ]);
        UserSubscription::create([
            'user_id' => $user->id,
            'subscription_plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subMinute(),
            'ends_at' => now()->addMonth(),
            'remaining_reels' => 1,
            'remaining_voices' => 1,
        ]);

        // Now active PRO subscriber can use PRO news templates and 1 reel
        $this->actingAs($user)
            ->postJson('/api/news-card/save', [
                'template_id' => $proTpl->id,
                'headline' => 'PRO Active Success',
            ])
            ->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->actingAs($user)
            ->postJson('/api/news-card/consume-reel')
            ->assertStatus(200)
            ->assertJsonPath('remaining_reels', 0);

        $this->actingAs($user)
            ->postJson('/api/news-card/consume-reel')
            ->assertStatus(403);
    }

    public function test_login_redirect_and_checkout_get_fallback(): void
    {
        $this->get('/login?redirect=/pricing')->assertStatus(200);
        $this->assertSame('/pricing', session('url.intended'));

        // Protocol-relative external redirect is ignored
        session()->forget('url.intended');
        $this->get('/login?redirect=//evil.example.com/phish')->assertStatus(200);
        $this->assertNull(session('url.intended'));

        $user = User::factory()->create();
        $this->actingAs($user)
            ->get('/checkout')
            ->assertRedirect(route('pricing'));
    }

    public function test_bkash_callback_fallbacks_maintenance_bypass_validation_and_safe_redirects(): void
    {
        PlatformSetting::set('bkash_enabled', true, 'boolean');
        PlatformSetting::set('bkash_sandbox_mode', false, 'boolean');
        PlatformSetting::set('bkash_username', 'merchant_user', 'string');
        PlatformSetting::set('bkash_password', 'merchant_pass', 'string');
        PlatformSetting::set('bkash_app_key', 'app_key_123', 'string');
        PlatformSetting::set('bkash_app_secret', 'app_secret_123', 'string');

        $buyer = User::factory()->create(['role' => 'user', 'wallet_balance' => 0]);

        // 1. Missing item_id on plan checkout returns validation error (never 404)
        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'plan',
            'gateway' => 'bkash',
        ])->assertSessionHasErrors('item_id');

        // Enable Maintenance Mode before callback tests
        PlatformSetting::set('maintenance_mode', true, 'boolean');

        // 2. Unknown bKash callback never throws raw 404 — redirects authenticated user cleanly to transactions even during maintenance
        $this->get('/payments/callback/bkash?paymentID=MISSING999&status=success')
            ->assertRedirect(route('dashboard.transactions'))
            ->assertSessionHas('error');

        // 3. New transaction uses ATR prefix and callback succeeds via metadata fallback & alternate casing during maintenance
        $creator = User::factory()->create(['role' => 'creator']);
        $category = Category::create(['name' => 'Private Pro', 'slug' => 'private-pro']);
        $privateCampaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Private Paid Frame',
            'slug' => 'private-paid-frame',
            'frame_url' => '/storage/frames/private.png',
            'status' => 'draft',
            'visibility' => 'private',
            'is_premium' => true,
            'price' => 40,
        ]);

        $tx = PaymentTransaction::create([
            'user_id' => $buyer->id,
            'payable_type' => Campaign::class,
            'payable_id' => $privateCampaign->id,
            'gateway' => 'bkash',
            'transaction_id' => 'ATRTEST12345',
            'gateway_ref' => null,
            'amount' => 40,
            'currency' => 'BDT',
            'status' => 'pending',
            'metadata' => ['bkash_payment_id' => 'TR0011META777'],
        ]);

        Http::fake([
            'https://tokenized.pay.bka.sh/*/tokenized/checkout/token/grant' => Http::response([
                'statusCode' => '0000',
                'id_token' => 'bkash_live_token_meta',
            ], 200),
            'https://tokenized.pay.bka.sh/*/tokenized/checkout/execute' => Http::response([
                'statusCode' => '0000',
                'transactionStatus' => 'Completed',
                'trxID' => 'BKA777888',
                'merchantInvoiceNumber' => $tx->transaction_id,
                'amount' => '40.00',
            ], 200),
        ]);

        // Maintenance ON, alternate casing paymentId, gateway_ref null, draft/private campaign -> redirects to dashboard.purchased (no 404, no 503)
        $this->actingAs($buyer)
            ->get('/payments/callback/bkash?paymentId=TR0011META777&status=success')
            ->assertRedirect(route('dashboard.purchased'))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('payment_transactions', [
            'id' => $tx->id,
            'gateway_ref' => 'BKA777888',
            'status' => 'paid',
        ]);

        // 4. Sandbox checkout for missing transaction redirects gracefully instead of 404
        PlatformSetting::set('maintenance_mode', false, 'boolean');
        PlatformSetting::set('payment_sandbox_mode', true, 'boolean');
        $this->actingAs($buyer)
            ->get('/payments/sandbox/DOESNOTEXIST')
            ->assertRedirect(route('pricing'))
            ->assertSessionHas('error');

        // 5. Gateway manager generates ATR prefix for new transactions
        $init = app(PaymentGatewayManager::class)->initiate($buyer->id, 'wallet_deposit', $buyer->id, 100, 'sandbox');
        $this->assertStringStartsWith('ATR', $init['transaction']->transaction_id);
    }

    public function test_duplicate_purchase_self_buy_pack_pro_leak_carry_over_trx_id_and_coupon_reuse_guards(): void
    {
        $creator = User::factory()->create(['role' => 'creator', 'wallet_balance' => 500]);
        $buyer = User::factory()->create(['role' => 'user', 'wallet_balance' => 500]);
        $category = Category::create(['name' => 'Frames', 'slug' => 'frames-dup']);

        $paidCampaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Paid Frame',
            'slug' => 'paid-frame',
            'frame_url' => '/storage/frames/paid.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 40,
        ]);

        // 1. Self-purchase by creator is blocked (no balance deducted)
        $this->actingAs($creator)->post('/checkout', [
            'item_type' => 'campaign',
            'item_id' => $paidCampaign->id,
            'gateway' => 'wallet',
        ])->assertRedirect(route('campaigns.editor', $paidCampaign->slug));
        $this->assertEquals(500.0, (float) $creator->fresh()->wallet_balance);

        // 2. First purchase by buyer succeeds; second purchase is blocked with zero extra charge
        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'campaign',
            'item_id' => $paidCampaign->id,
            'gateway' => 'wallet',
        ])->assertRedirect(route('campaigns.editor', $paidCampaign->slug));
        $this->assertEquals(460.0, (float) $buyer->fresh()->wallet_balance);

        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'campaign',
            'item_id' => $paidCampaign->id,
            'gateway' => 'wallet',
        ])->assertRedirect(route('campaigns.editor', $paidCampaign->slug));
        $this->assertEquals(460.0, (float) $buyer->fresh()->wallet_balance);

        // 3. Buying a reel_pack with NO subscription grants bonus_reels and does NOT grant fake PRO
        $packUser = User::factory()->create(['role' => 'user', 'wallet_balance' => 500]);
        $this->actingAs($packUser)->post('/checkout', [
            'item_type' => 'reel_pack',
            'quantity' => 10,
            'gateway' => 'wallet',
        ])->assertRedirect(route('news-card.video'));

        $this->assertFalse($packUser->fresh()->hasActiveProSubscription());
        $this->assertSame(10, (int) $packUser->fresh()->bonus_reels);

        // Consuming 1 reel deducts bonus_reels even without a subscription
        $this->actingAs($packUser)->postJson('/api/news-card/consume-reel')
            ->assertOk()
            ->assertJsonPath('remaining_reels', 9);
        $this->assertSame(9, (int) $packUser->fresh()->bonus_reels);

        // 4. Same active plan (>3 days left) blocked; upgrading carries over remaining reels/voices
        $basicPlan = SubscriptionPlan::create([
            'name' => 'Basic Plan',
            'name_bn' => 'বেসিক',
            'slug' => 'basic-test-plan',
            'billing_cycle' => 'monthly',
            'duration_days' => 30,
            'price' => 100,
            'reel_limit' => 5,
            'ai_voice_limit' => 4,
            'features' => ['Basic'],
            'is_active' => true,
        ]);
        $proPlan = SubscriptionPlan::create([
            'name' => 'Pro Plan',
            'name_bn' => 'প্রো',
            'slug' => 'pro-test-plan',
            'billing_cycle' => 'monthly',
            'duration_days' => 30,
            'price' => 200,
            'reel_limit' => 20,
            'ai_voice_limit' => 15,
            'features' => ['Pro'],
            'is_active' => true,
        ]);

        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'plan',
            'item_id' => $basicPlan->id,
            'gateway' => 'wallet',
        ])->assertRedirect(route('pricing'));
        $this->assertEquals(360.0, (float) $buyer->fresh()->wallet_balance);

        // Same active plan with >3 days remaining is blocked
        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'plan',
            'item_id' => $basicPlan->id,
            'gateway' => 'wallet',
        ])->assertSessionHas('error');
        $this->assertEquals(360.0, (float) $buyer->fresh()->wallet_balance);

        // Upgrade to Pro Plan carries over remaining 5 reels + 4 voices
        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'plan',
            'item_id' => $proPlan->id,
            'gateway' => 'wallet',
        ])->assertRedirect(route('pricing'));
        $newSub = $buyer->fresh()->activeSubscription();
        $this->assertSame($proPlan->id, $newSub->subscription_plan_id);
        $this->assertSame(25, (int) $newSub->remaining_reels);
        $this->assertSame(19, (int) $newSub->remaining_voices);

        // 5. Duplicate manual Send Money TrxID is rejected
        $tx1 = PaymentTransaction::create([
            'user_id' => $buyer->id,
            'payable_type' => 'wallet_deposit',
            'payable_id' => $buyer->id,
            'gateway' => 'manual_mfs',
            'transaction_id' => 'ATRM1',
            'gateway_ref' => 'TRXUNIQUE99',
            'amount' => 100,
            'currency' => 'BDT',
            'status' => 'pending_review',
        ]);
        $tx2 = PaymentTransaction::create([
            'user_id' => $packUser->id,
            'payable_type' => 'wallet_deposit',
            'payable_id' => $packUser->id,
            'gateway' => 'manual_mfs',
            'transaction_id' => 'ATRM2',
            'amount' => 100,
            'currency' => 'BDT',
            'status' => 'pending',
        ]);
        $this->actingAs($packUser)->post('/payments/manual/'.$tx2->transaction_id, [
            'mfs_provider' => 'bkash',
            'sender_phone' => '01711111111',
            'trx_id' => 'trxunique99',
        ])->assertSessionHas('error');
        $this->assertSame('pending', $tx2->fresh()->status);

        // 6. Per-user coupon reuse is blocked
        if (! Schema::hasTable('coupons')) {
            Schema::create('coupons', function (Blueprint $table) {
                $table->id();
                $table->string('code', 40)->unique();
                $table->string('description', 200)->nullable();
                $table->string('discount_type', 20)->default('percent');
                $table->decimal('discount_value', 10, 2)->default(10);
                $table->decimal('min_amount', 10, 2)->default(0);
                $table->decimal('max_discount', 10, 2)->nullable();
                $table->string('applies_to', 30)->default('all');
                $table->unsignedInteger('usage_limit')->nullable();
                $table->unsignedInteger('used_count')->default(0);
                $table->timestamp('expires_at')->nullable();
                $table->boolean('is_active')->default(true)->index();
                $table->timestamps();
            });
        }
        $coupon = Coupon::create([
            'code' => 'ONCEONLY',
            'discount_type' => 'fixed',
            'discount_value' => 20,
            'min_amount' => 50,
            'applies_to' => 'all',
            'usage_limit' => 100,
            'used_count' => 1,
            'is_active' => true,
        ]);
        PaymentTransaction::create([
            'user_id' => $packUser->id,
            'payable_type' => 'wallet_deposit',
            'payable_id' => $packUser->id,
            'gateway' => 'wallet',
            'transaction_id' => 'ATRCOUP1',
            'amount' => 80,
            'currency' => 'BDT',
            'status' => 'paid',
            'metadata' => ['coupon_code' => $coupon->code],
        ]);
        $this->actingAs($packUser)->postJson('/api/coupons/validate', [
            'code' => 'ONCEONLY',
            'amount' => 100,
            'item_type' => 'plan',
        ])->assertStatus(422);
    }
}
