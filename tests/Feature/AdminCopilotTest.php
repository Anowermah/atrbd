<?php

namespace Tests\Feature;

use App\Models\AdminCopilotLog;
use App\Models\AiChatLog;
use App\Models\Campaign;
use App\Models\Category;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdminCopilotTest extends TestCase
{
    use RefreshDatabase;

    public function test_copilot_is_restricted_strictly_to_super_admin(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->get('/admin/copilot')->assertRedirect('/login');
        $this->actingAs($user)->get('/admin/copilot')->assertStatus(403);
        $this->actingAs($admin)->get('/admin/copilot')->assertStatus(403);
        $this->actingAs($admin)->postJson('/admin/copilot/ask', ['message' => 'আজকের আয়'])->assertStatus(403);
    }

    public function test_super_admin_read_commands_return_live_metrics_and_redact_secrets(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('gemini_api_key', 'AIzaSySUPERSECRETKEY123456789', 'string');

        PaymentTransaction::create([
            'user_id' => $superAdmin->id,
            'payable_type' => 'plan',
            'payable_id' => 1,
            'gateway' => 'bkash',
            'transaction_id' => 'COPTEST1',
            'amount' => 299,
            'currency' => 'BDT',
            'status' => 'paid',
        ]);

        AiChatLog::create([
            'user_id' => $superAdmin->id,
            'mode' => 'chat',
            'prompt' => 'বিশ্বকাপ ফ্রেম চাই',
            'reply_preview' => 'পাওয়া যায়নি',
            'engine' => 'local',
            'model' => 'smart-local',
            'matched_count' => 0,
        ]);

        $this->actingAs($superAdmin)->get('/admin/copilot')->assertStatus(200);

        $overview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'আজকের আয় কত?'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'daily_overview')
            ->assertJsonPath('status', 'executed');
        $this->assertStringContainsString('299', (string) $overview->json('reply'));
        $this->assertStringNotContainsString('AIzaSySUPERSECRETKEY', json_encode($overview->json()));

        $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'পেন্ডিং কাজ দেখাও'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'pending_queue');

        $demand = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'মিসিং ডিমান্ড দেখাও'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'missing_demand');
        $this->assertSame('বিশ্বকাপ ফ্রেম চাই', $demand->json('items.0.title'));

        $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'সাইট হেলথ চেক করো'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'site_health');

        $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'ফাইন্যান্স পেজে যাও'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'navigate')
            ->assertJsonPath('links.0.href', '/admin/finance');
    }

    public function test_write_actions_require_explicit_confirmation_and_cancel_leaves_state_unchanged(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('maintenance_mode', false, 'boolean');
        Cache::put('active_campaigns_pool_v2', ['cached'], 300);

        // Request maintenance enable -> returns pending_confirm, does NOT enable yet
        $preview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'মেইনটেন্যান্স মোড চালু করো'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'toggle_maintenance')
            ->assertJsonPath('status', 'pending_confirm');

        $logId = (int) $preview->json('pending_action.log_id');
        $this->assertFalse((bool) PlatformSetting::get('maintenance_mode', false));

        // Cancel leaves state unchanged
        $this->actingAs($superAdmin)
            ->postJson("/admin/copilot/cancel/{$logId}")
            ->assertStatus(200)
            ->assertJsonPath('status', 'cancelled');
        $this->assertFalse((bool) PlatformSetting::get('maintenance_mode', false));

        // Clear cache requires confirm first
        $cachePreview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'ক্যাশ ক্লিয়ার করো'])
            ->assertStatus(200)
            ->assertJsonPath('status', 'pending_confirm');

        $cacheLogId = (int) $cachePreview->json('pending_action.log_id');
        $this->assertTrue(Cache::has('active_campaigns_pool_v2'));

        // Confirm actually clears cache
        $this->actingAs($superAdmin)
            ->postJson("/admin/copilot/confirm/{$cacheLogId}")
            ->assertStatus(200)
            ->assertJsonPath('status', 'confirmed');
        $this->assertFalse(Cache::has('active_campaigns_pool_v2'));

        // Re-confirming returns 409 conflict
        $this->actingAs($superAdmin)
            ->postJson("/admin/copilot/confirm/{$cacheLogId}")
            ->assertStatus(409);

        $this->assertSame('confirmed', AdminCopilotLog::find($cacheLogId)?->status);
    }

    public function test_llm_returning_unlisted_action_key_is_safely_rejected(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('ai_provider', 'gemini', 'string');
        PlatformSetting::set('gemini_api_key', 'test-key-123', 'string');

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [['text' => '{"action":"drop_all_tables","params":{}}']]],
                ]],
            ], 200),
        ]);

        $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'অজানা জটিল অনুরোধ'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'help')
            ->assertJsonPath('status', 'executed');
    }

    public function test_step_two_campaign_user_settings_actions_and_undo(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        $targetUser = User::factory()->create(['ai_bonus_credits' => 10, 'status' => 'active', 'is_verified' => false]);
        $cat = Category::create(['name' => 'Festival', 'slug' => 'festival-cop-test']);
        $campaign = Campaign::create([
            'creator_id' => $targetUser->id,
            'category_id' => $cat->id,
            'title' => 'Eid Frame Test',
            'slug' => 'eid-frame-cop-test',
            'frame_url' => '/storage/frames/test.png',
            'status' => 'pending',
            'visibility' => 'public',
            'is_premium' => false,
            'price' => 0,
        ]);

        // 1. Campaign approve (Bengali numeral) + Undo
        $approvePreview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => "ক্যাম্পেইন #{$campaign->id} অ্যাপ্রুভ করো"])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'campaign_action')
            ->assertJsonPath('status', 'pending_confirm');
        $approveLogId = (int) $approvePreview->json('pending_action.log_id');
        $this->assertSame('pending', $campaign->fresh()->status);

        $this->actingAs($superAdmin)
            ->postJson("/admin/copilot/confirm/{$approveLogId}")
            ->assertStatus(200)
            ->assertJsonPath('status', 'confirmed')
            ->assertJsonPath('can_undo', true);
        $this->assertSame('published', $campaign->fresh()->status);

        $this->actingAs($superAdmin)
            ->postJson("/admin/copilot/undo/{$approveLogId}")
            ->assertStatus(200)
            ->assertJsonPath('status', 'reverted');
        $this->assertSame('pending', $campaign->fresh()->status);

        // Double undo returns 409
        $this->actingAs($superAdmin)
            ->postJson("/admin/copilot/undo/{$approveLogId}")
            ->assertStatus(409);

        // 2. User AI credits + Undo & self-suspend block
        $creditPreview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => "ইউজার #{$targetUser->id} কে ৫০ ক্রেডিট দাও"])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'user_action')
            ->assertJsonPath('status', 'pending_confirm');
        $creditLogId = (int) $creditPreview->json('pending_action.log_id');
        $this->actingAs($superAdmin)->postJson("/admin/copilot/confirm/{$creditLogId}")->assertStatus(200);
        $this->assertSame(60, (int) $targetUser->fresh()->ai_bonus_credits);
        $this->actingAs($superAdmin)->postJson("/admin/copilot/undo/{$creditLogId}")->assertStatus(200);
        $this->assertSame(10, (int) $targetUser->fresh()->ai_bonus_credits);

        $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => "ইউজার #{$superAdmin->id} সাসপেন্ড করো"])
            ->assertStatus(200)
            ->assertJsonPath('status', 'failed');

        // 3. Homepage template & Hero mode + Undo
        PlatformSetting::set('home_layout_template', 'minimal_mobile', 'string');
        $tplPreview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'হোমপেজ টেম্পলেট feature_hub করো'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'set_home_template');
        $tplLogId = (int) $tplPreview->json('pending_action.log_id');
        $this->actingAs($superAdmin)->postJson("/admin/copilot/confirm/{$tplLogId}")->assertStatus(200);
        $this->assertSame('feature_hub', PlatformSetting::get('home_layout_template'));
        $this->actingAs($superAdmin)->postJson("/admin/copilot/undo/{$tplLogId}")->assertStatus(200);
        $this->assertSame('minimal_mobile', PlatformSetting::get('home_layout_template'));

        PlatformSetting::set('hero_slider_mode', 'hybrid', 'string');
        $heroPreview = $this->actingAs($superAdmin)
            ->postJson('/admin/copilot/ask', ['message' => 'হিরো মোড auto দাও'])
            ->assertStatus(200)
            ->assertJsonPath('action_key', 'set_hero_mode');
        $this->actingAs($superAdmin)->postJson('/admin/copilot/confirm/'.$heroPreview->json('pending_action.log_id'))->assertStatus(200);
        $this->assertSame('auto', PlatformSetting::get('hero_slider_mode'));

        // 4. Read helpers: find_campaigns, find_users, audit_campaign, media_storage, generate_seo
        $this->actingAs($superAdmin)->postJson('/admin/copilot/ask', ['message' => 'পেন্ডিং ফ্রেম দেখাও'])->assertStatus(200)->assertJsonPath('action_key', 'find_campaigns');
        $this->actingAs($superAdmin)->postJson('/admin/copilot/ask', ['message' => "ইউজার খোঁজ {$targetUser->email}"])->assertStatus(200)->assertJsonPath('action_key', 'find_users');
        $this->actingAs($superAdmin)->postJson('/admin/copilot/ask', ['message' => "ফ্রেম #{$campaign->id} অডিট করো"])->assertStatus(200)->assertJsonPath('action_key', 'audit_campaign');
        $this->actingAs($superAdmin)->postJson('/admin/copilot/ask', ['message' => 'মিডিয়া স্টোরেজ দেখাও'])->assertStatus(200)->assertJsonPath('action_key', 'media_storage');
        $this->actingAs($superAdmin)->postJson('/admin/copilot/ask', ['message' => 'SEO জেনারেট ঈদ ফ্রেম'])->assertStatus(200)->assertJsonPath('action_key', 'generate_seo');
    }
}
