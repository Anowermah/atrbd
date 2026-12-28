<?php

namespace Tests\Feature;

use App\Models\AdminCopilotLog;
use App\Models\AiChatLog;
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
}
