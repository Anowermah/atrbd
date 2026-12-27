<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Services\NewsArticleExtractorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_subordinate_admin_cannot_modify_scripts_api_keys_admins_wallets_or_sandbox(): void
    {
        $regularAdmin = User::factory()->create([
            'role' => 'admin',
            'permissions' => [
                'manage_settings' => true,
                'manage_users' => true,
                'manage_ads' => true,
                'manage_hub_content' => true,
            ],
        ]);
        $otherAdmin = User::factory()->create(['role' => 'admin']);
        $normalUser = User::factory()->create(['role' => 'user', 'wallet_balance' => 0]);

        PlatformSetting::set('custom_header_scripts', '<script>/* super-only */</script>', 'string');
        PlatformSetting::set('openai_api_key', 'sk-secret-openai-key', 'string');

        // 1. Settings page hides custom scripts & AI keys from non-super-admin
        $this->actingAs($regularAdmin)
            ->get('/admin/settings')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page
                ->where('settings.custom_header_scripts', '')
                ->where('settings.openai_api_key', '')
            );

        // 2. Non-super-admin cannot overwrite custom scripts or AI keys via settings
        $this->actingAs($regularAdmin)->post('/admin/settings', [
            'custom_header_scripts' => '<script>alert(1)</script>',
            'custom_footer_scripts' => '<script>alert(2)</script>',
            'openai_api_key' => 'sk-tampered',
        ])->assertSessionHas('success');

        $this->assertSame('<script>/* super-only */</script>', PlatformSetting::get('custom_header_scripts'));
        $this->assertSame('sk-secret-openai-key', PlatformSetting::get('openai_api_key'));

        // 3. Non-super-admin cannot promote to admin or delete/reset another admin
        $this->actingAs($regularAdmin)->post("/admin/users/{$normalUser->id}/role", ['role' => 'admin']);
        $this->assertSame('user', $normalUser->fresh()->role);

        $this->actingAs($regularAdmin)->delete("/admin/users/{$otherAdmin->id}");
        $this->assertDatabaseHas('users', ['id' => $otherAdmin->id]);

        // 4. Non-super-admin cannot adjust wallets or assign free subscriptions
        $this->actingAs($regularAdmin)->post("/admin/users/{$normalUser->id}/wallet-adjust", [
            'direction' => 'credit',
            'amount' => 1000,
        ])->assertStatus(403);
        $this->assertEquals(0.0, (float) $normalUser->fresh()->wallet_balance);

        $plan = SubscriptionPlan::create([
            'name' => 'Test Pro',
            'slug' => 'test-pro',
            'billing_cycle' => 'monthly',
            'price' => 500,
            'duration_days' => 30,
        ]);
        $this->actingAs($regularAdmin)->post("/admin/users/{$normalUser->id}/subscription", [
            'plan_id' => $plan->id,
        ])->assertStatus(403);

        // 5. Non-super-admin cannot toggle payment_sandbox_mode via Hub gateway settings
        $this->actingAs($regularAdmin)->post('/admin/photocard-hub/gateway-settings', [
            'payment_sandbox_mode' => false,
        ])->assertStatus(403);

        // 6. Non-super-admin cannot create code-snippet ads or javascript: links
        $this->actingAs($regularAdmin)->post('/admin/advertisements', [
            'title' => 'XSS Code Ad',
            'slot' => 'popup_modal',
            'size_variant' => 'popup_square',
            'type' => 'code',
            'code_snippet' => '<script>alert(1)</script>',
            'device_target' => 'all',
        ])->assertStatus(403);

        $this->actingAs($regularAdmin)->post('/admin/advertisements', [
            'title' => 'JS Link Ad',
            'slot' => 'popup_modal',
            'size_variant' => 'popup_square',
            'type' => 'image',
            'image_url' => '/storage/advertisements/test.png',
            'target_url' => 'javascript:alert(1)',
            'device_target' => 'all',
        ])->assertSessionHasErrors('target_url');

        $this->assertDatabaseMissing('advertisements', ['title' => 'XSS Code Ad']);
    }

    public function test_ssrf_protection_blocks_ipv6_numeric_ips_and_redirects(): void
    {
        $extractor = app(NewsArticleExtractorService::class);

        $this->assertFalse($extractor->isPublicHttpUrl('http://[::1]/secret'));
        $this->assertFalse($extractor->isPublicHttpUrl('http://[::ffff:127.0.0.1]/admin'));
        $this->assertFalse($extractor->isPublicHttpUrl('http://2130706433/admin'));
        $this->assertFalse($extractor->isPublicHttpUrl('http://0x7f000001/admin'));
        $this->assertFalse($extractor->isPublicHttpUrl('http://169.254.169.254/latest/meta-data/'));

        Http::fake([
            'https://redirect.example.test/*' => Http::response('', 302, [
                'Location' => 'http://127.0.0.1/internal',
            ]),
            'http://127.0.0.1/*' => Http::response('SECRET', 200),
        ]);

        $resp = $extractor->fetchPublicUrl('https://redirect.example.test/start');
        $this->assertNull($resp);
    }

    public function test_paid_campaign_and_private_campaign_access_are_enforced(): void
    {
        $creator = User::factory()->create(['role' => 'creator']);
        $buyer = User::factory()->create(['role' => 'user', 'wallet_balance' => 10]);
        $category = Category::create(['name' => 'Pro Frames', 'slug' => 'pro-frames']);

        $paidCampaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Paid Frame',
            'slug' => 'paid-frame-test',
            'frame_url' => '/storage/frames/paid.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 100,
        ]);

        $privateCampaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Private Draft Frame',
            'slug' => 'private-draft-frame',
            'frame_url' => '/storage/frames/private.png',
            'status' => 'draft',
            'visibility' => 'private',
        ]);

        // Unpurchased user cannot open editor or generate paid frame
        $this->actingAs($buyer)->get("/campaigns/{$paidCampaign->slug}/editor")->assertRedirect(route('campaigns.show', $paidCampaign->slug));
        $this->actingAs($buyer)->postJson("/campaigns/{$paidCampaign->id}/generate")->assertStatus(403)->assertJsonPath('requires_purchase', true);

        // Insufficient wallet checkout must NOT fall through to sandbox checkout
        $this->actingAs($buyer)->post('/checkout', [
            'item_type' => 'campaign',
            'item_id' => $paidCampaign->id,
            'gateway' => 'wallet',
        ])->assertSessionHas('error');

        // After purchase record exists, buyer can access editor & generate
        PurchasedItem::create([
            'user_id' => $buyer->id,
            'purchasable_type' => Campaign::class,
            'purchasable_id' => $paidCampaign->id,
            'title' => 'Paid Frame',
            'amount' => 100,
        ]);

        $this->actingAs($buyer)->get("/campaigns/{$paidCampaign->slug}/editor")->assertStatus(200);
        $this->actingAs($buyer)->postJson("/campaigns/{$paidCampaign->id}/generate")->assertStatus(200);

        // Private/draft campaign endpoints reject non-owners
        $this->actingAs($buyer)->get("/campaigns/{$privateCampaign->id}/supporters")->assertStatus(404);
        $this->actingAs($buyer)->postJson("/campaigns/{$privateCampaign->id}/generate")->assertStatus(404);
        $this->actingAs($buyer)->get("/campaigns/{$privateCampaign->slug}/og-image")->assertRedirect(asset('/images/og-default.png'));
    }

    public function test_svg_upload_is_sanitized_and_storage_serves_sandboxed_headers(): void
    {
        $creator = User::factory()->create([
            'role' => 'creator',
            'permissions' => ['upload_resources' => true],
        ]);

        $maliciousSvg = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><circle cx="10" cy="10" r="5"/></svg>';
        $file = UploadedFile::fake()->createWithContent('icon.svg', $maliciousSvg);

        $this->actingAs($creator)->post('/design-resources', [
            'title' => 'Sanitized SVG Test',
            'category' => 'icon',
            'resource_file' => $file,
        ])->assertSessionHas('success');

        $resource = DesignResource::where('title', 'Sanitized SVG Test')->firstOrFail();
        $rel = ltrim(str_replace('/storage/', '', $resource->file_url), '/');
        $storedPath = storage_path('app/public/'.$rel);
        $pubPath = public_path('storage/'.$rel);

        try {
            $savedContent = (string) file_get_contents($storedPath);
            $this->assertStringNotContainsString('<script', strtolower($savedContent));
            $this->assertStringNotContainsString('onload=', strtolower($savedContent));
            $this->assertStringContainsString('<circle', $savedContent);

            $resp = $this->get($resource->file_url);
            $resp->assertStatus(200);
            $resp->assertHeader('X-Content-Type-Options', 'nosniff');
            $resp->assertHeader('Content-Security-Policy', "default-src 'none'; sandbox");
            $this->assertStringContainsString('attachment', (string) $resp->headers->get('Content-Disposition'));

            $this->get('/storage/resources/evil.html')->assertStatus(403);
        } finally {
            @unlink($storedPath);
            @unlink($pubPath);
        }
    }
}
