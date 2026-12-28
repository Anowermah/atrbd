<?php

namespace Tests\Feature;

use App\Models\AiChatLog;
use App\Models\Campaign;
use App\Models\Category;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\PortalAutomation;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserSubscription;
use App\Services\AiProviderService;
use App\Services\NewsAutomationService;
use App\Services\PaymentGatewayManager;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        PlatformSetting::clearCache();
        PlatformSetting::set('ai_assistant_enabled', true, 'boolean');
        PlatformSetting::set('ai_studio_page_enabled', true, 'boolean');
        PlatformSetting::set('ai_caption_generator_enabled', true, 'boolean');
        PlatformSetting::set('ai_news_headline_enabled', true, 'boolean');
        PlatformSetting::set('enable_ai_bg_removal', true, 'boolean');
    }

    public function test_ai_provider_failover_task_routing_and_cost_metrics(): void
    {
        PlatformSetting::set('ai_provider', 'gemini', 'string');
        PlatformSetting::set('gemini_api_key', 'test-gemini-key', 'string');
        PlatformSetting::set('gemini_model', 'gemini-2.5-flash-lite', 'string');
        PlatformSetting::set('ai_fallback_provider', 'openai', 'string');
        PlatformSetting::set('openai_api_key', 'test-openai-key', 'string');
        PlatformSetting::set('openai_model', 'gpt-4o-mini', 'string');
        PlatformSetting::set('groq_api_key', 'test-groq-key', 'string');
        PlatformSetting::set('groq_model', 'llama-3.3-70b-versatile', 'string');
        PlatformSetting::set('ai_task_routing', [
            'chat' => 'default',
            'copy' => 'groq',
            'news' => 'default',
        ], 'json');

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response(['error' => ['message' => 'Quota exceeded']], 429),
            'api.openai.com/v1/chat/completions' => Http::response([
                'choices' => [['message' => ['content' => 'ব্যাকআপ উত্তর']]],
                'usage' => ['prompt_tokens' => 100, 'completion_tokens' => 50, 'total_tokens' => 150],
            ], 200),
            'api.groq.com/openai/v1/chat/completions' => Http::response([
                'choices' => [['message' => ['content' => 'Groq routed copy']]],
                'usage' => ['prompt_tokens' => 40, 'completion_tokens' => 20, 'total_tokens' => 60],
            ], 200),
        ]);

        $service = app(AiProviderService::class);

        $chatRes = $service->chat('Sys', [['role' => 'user', 'text' => 'হ্যালো']], task: 'chat');
        $this->assertTrue($chatRes['ok']);
        $this->assertTrue($chatRes['fallback_used']);
        $this->assertSame('openai', $chatRes['provider']);
        $this->assertSame(150, $chatRes['total_tokens']);
        $this->assertGreaterThan(0.0, $chatRes['estimated_cost_usd']);

        $copyRes = $service->generateText('Write copy', 200, '', 'copy');
        $this->assertTrue($copyRes['ok']);
        $this->assertFalse($copyRes['fallback_used']);
        $this->assertSame('groq', $copyRes['provider']);
        $this->assertSame(60, $copyRes['total_tokens']);
    }

    public function test_cache_backed_quota_persists_when_logs_cleared_and_bonus_credits_apply(): void
    {
        $user = User::factory()->create(['ai_bonus_credits' => 2]);
        PlatformSetting::set('ai_daily_limit_free', 5, 'integer');
        PlatformSetting::set('ai_provider', 'local', 'string');

        // Use all 5 daily requests
        for ($i = 1; $i <= 5; $i++) {
            $expectedRemaining = (5 - $i) + 2;
            $this->actingAs($user)
                ->postJson('/api/ai/caption', ['occasion' => "ঈদ মোবারক {$i}"])
                ->assertStatus(200)
                ->assertJsonPath('remaining_today', $expectedRemaining);
        }

        // Clear all logs: daily quota must NOT reset!
        AiChatLog::query()->delete();

        // Next 2 requests draw down the 2 bonus credits
        $this->actingAs($user)
            ->postJson('/api/news-card/ai-script', ['headline' => 'আজকের বড় খবর'])
            ->assertStatus(200)
            ->assertJsonPath('remaining_today', 1);

        $this->actingAs($user)
            ->postJson('/social-automation/ai-caption', ['topic' => 'বিজয় দিবস'])
            ->assertStatus(200)
            ->assertJsonPath('ok', true);

        // Next request hits 429 limit because daily limit was cached and bonus credits are exhausted
        $this->actingAs($user)
            ->postJson('/api/ai/poster', ['topic' => 'শুভ সকাল'])
            ->assertStatus(429)
            ->assertJsonPath('limit_reached', true);

        $this->assertSame(0, (int) $user->fresh()->ai_bonus_credits);
    }

    public function test_ai_endpoints_respect_admin_master_switches(): void
    {
        $user = User::factory()->create();
        PlatformSetting::set('ai_assistant_enabled', false, 'boolean');

        $this->actingAs($user)
            ->postJson('/api/news-card/ai-script', ['headline' => 'ব্রেকিং নিউজ'])
            ->assertStatus(403);

        $this->actingAs($user)
            ->postJson('/social-automation/ai-caption', ['topic' => 'ব্রেকিং নিউজ'])
            ->assertStatus(403);

        PlatformSetting::set('ai_assistant_enabled', true, 'boolean');
        PlatformSetting::set('ai_caption_generator_enabled', false, 'boolean');

        $this->actingAs($user)
            ->postJson('/api/ai/caption', ['occasion' => 'জন্মদিন'])
            ->assertStatus(403);
    }

    public function test_news_automation_sync_portal_does_not_fail_on_platform_setting(): void
    {
        $user = User::factory()->create();
        $portal = PortalAutomation::create([
            'user_id' => $user->id,
            'name' => 'Demo Portal',
            'site_url' => 'https://example.com',
            'feed_type' => 'rss',
            'feed_url' => 'https://example.com/rss.xml',
            'api_key' => 'ff_test_key_'.uniqid(),
            'auto_post_fb' => false,
            'first_comment_link' => true,
        ]);

        $rssXml = '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Test Bangla News Item</title><link>https://example.com/news/1</link><description>Sample summary</description></item></channel></rss>';

        Http::fake([
            'example.com/rss.xml' => Http::response($rssXml, 200),
            'example.com/news/1' => Http::response('<html><head><title>Test Bangla News Item</title></head><body><p>Content</p></body></html>', 200),
        ]);

        $synced = app(NewsAutomationService::class)->syncPortal($portal);
        $this->assertSame(1, $synced);
    }

    public function test_admin_ai_control_center_models_export_and_prune(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('gemini_api_key', 'test-gemini-secret', 'string');
        PlatformSetting::set('openai_api_key', 'test-openai-secret', 'string');

        $oldLog = AiChatLog::create([
            'user_id' => $superAdmin->id,
            'mode' => 'chat',
            'task' => 'chat',
            'prompt' => 'Old prompt',
            'reply_preview' => 'Old reply',
            'engine' => 'gemini',
            'model' => 'gemini-2.5-flash-lite',
            'status' => 'success',
            'total_tokens' => 42,
            'estimated_cost_usd' => 0.0001,
            'latency_ms' => 310,
            'matched_count' => 2,
        ]);
        $oldLog->created_at = now()->subDays(90);
        $oldLog->save();

        AiChatLog::create([
            'user_id' => $superAdmin->id,
            'mode' => 'chat',
            'task' => 'chat',
            'prompt' => 'Fresh prompt',
            'reply_preview' => 'Fresh reply',
            'engine' => 'gemini',
            'model' => 'gemini-2.5-flash-lite',
            'status' => 'success',
            'matched_count' => 1,
        ]);

        Http::fake([
            'generativelanguage.googleapis.com/v1beta/models' => Http::response([
                'models' => [
                    ['name' => 'models/gemini-2.5-flash-lite', 'supportedGenerationMethods' => ['generateContent']],
                    ['name' => 'models/gemini-2.5-pro', 'supportedGenerationMethods' => ['generateContent']],
                ],
            ], 200),
        ]);

        $this->actingAs($superAdmin)->get('/admin/ai')->assertStatus(200);

        $this->actingAs($superAdmin)
            ->postJson('/admin/ai/models', ['ai_provider' => 'gemini'])
            ->assertStatus(200)
            ->assertJsonPath('ok', true)
            ->assertJsonPath('models.0', 'gemini-2.5-flash-lite');

        $csvResponse = $this->actingAs($superAdmin)->get('/admin/ai/logs/export');
        $csvResponse->assertStatus(200);
        $this->assertStringContainsString('gemini-2.5-flash-lite', $csvResponse->streamedContent());

        // Saving general /admin/settings with blank AI/SMS secrets preserves existing keys
        $this->actingAs($superAdmin)
            ->post('/admin/settings', [
                'site_name' => 'ATRBD',
                'gemini_api_key' => '',
                'openai_api_key' => '',
            ])
            ->assertSessionHas('success');
        $this->assertSame('test-gemini-secret', PlatformSetting::get('gemini_api_key'));
        $this->assertSame('test-openai-secret', PlatformSetting::get('openai_api_key'));

        $this->actingAs($superAdmin)
            ->post('/admin/ai/logs/prune', ['days' => 30])
            ->assertSessionHas('success');
        $this->assertSame(1, AiChatLog::count());
        $this->assertSame('Fresh prompt', AiChatLog::first()?->prompt);
    }

    public function test_ai_credit_pack_checkout_fulfillment(): void
    {
        $user = User::factory()->create(['ai_bonus_credits' => 5]);
        $tx = PaymentTransaction::create([
            'user_id' => $user->id,
            'payable_type' => 'ai_pack',
            'payable_id' => 200,
            'gateway' => 'bkash',
            'transaction_id' => 'FFAI'.uniqid(),
            'amount' => 99,
            'currency' => 'BDT',
            'status' => 'pending',
            'metadata' => ['quantity' => 200, 'item_name' => 'AI ক্রেডিট প্যাক (200টি)'],
        ]);

        app(PaymentGatewayManager::class)->markPaid($tx, 'BKASH-AI-200');
        $this->assertSame(205, (int) $user->fresh()->ai_bonus_credits);
    }

    public function test_campaign_copilot_cloud_voice_backdrop_and_admin_audit(): void
    {
        $user = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::create(['name' => 'Festival', 'name_bn' => 'উৎসব', 'slug' => 'festival']);
        $plan = SubscriptionPlan::create([
            'name' => 'Pro',
            'slug' => 'pro-test',
            'price' => 299,
            'duration_days' => 30,
            'reel_limit' => 20,
            'ai_voice_limit' => 5,
            'is_active' => true,
        ]);
        UserSubscription::create([
            'user_id' => $user->id,
            'subscription_plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => now()->addDays(15),
            'remaining_reels' => 10,
            'remaining_voices' => 2,
        ]);

        // Campaign Co-Pilot (guest blocked, user succeeds)
        $this->postJson('/api/ai/campaign-copilot', ['topic' => 'ঈদ মোবারক ২০২৬'])->assertStatus(401);
        $this->actingAs($user)
            ->postJson('/api/ai/campaign-copilot', ['topic' => 'ঈদ মোবারক ২০২৬'])
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['suggestion' => ['title', 'title_bn', 'slug', 'description', 'description_bn', 'tags', 'caption_template']]);

        // Cloud TTS without OpenAI key (and free Bangla TTS engine disabled) returns browser mode & does NOT decrement remaining_voices
        PlatformSetting::set('ai_voice_free_engine_enabled', false, 'boolean');
        $this->actingAs($user)
            ->postJson('/api/news-card/ai-voice', ['text' => 'আজকের বিশেষ সংবাদ শিরোনাম।'])
            ->assertStatus(200)
            ->assertJsonPath('success', false)
            ->assertJsonPath('mode', 'browser');
        $this->assertSame(2, (int) $user->activeSubscription()->remaining_voices);

        // Cloud TTS with OpenAI key saves MP3 & decrements remaining_voices
        PlatformSetting::set('openai_api_key', 'test-openai-tts', 'string');
        Http::fake([
            'api.openai.com/v1/audio/speech' => Http::response(str_repeat('ID3MP3AUDIOBYTES', 60), 200, ['Content-Type' => 'audio/mpeg']),
            'api.openai.com/v1/images/generations' => Http::response([
                'data' => [['b64_json' => base64_encode('PNGFAKEIMAGEBYTES')]],
            ], 200),
        ]);

        $voiceResp = $this->actingAs($user)
            ->postJson('/api/news-card/ai-voice', ['text' => 'আজকের বিশেষ সংবাদ শিরোনাম।'])
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('mode', 'cloud')
            ->assertJsonPath('remaining_voices', 1);
        $this->assertStringStartsWith('/storage/ai-voices/', (string) $voiceResp->json('audio_url'));

        // AI Backdrop disabled by default -> 422; enabled -> 200
        $this->actingAs($user)
            ->postJson('/api/ai/backdrop', ['prompt' => 'Islamic mosque golden sunset'])
            ->assertStatus(422);

        PlatformSetting::set('ai_image_generation_enabled', true, 'boolean');
        $bgResp = $this->actingAs($user)
            ->postJson('/api/ai/backdrop', ['prompt' => 'Islamic mosque golden sunset'])
            ->assertStatus(200)
            ->assertJsonPath('success', true);
        $this->assertStringStartsWith('/storage/ai-backdrops/', (string) $bgResp->json('url'));

        // Clean up generated dummy media artifacts created during tests
        foreach ([
            (string) $voiceResp->json('audio_url'),
            (string) $bgResp->json('url'),
        ] as $relUrl) {
            $rel = ltrim(str_replace('/storage/', '', $relUrl), '/');
            if ($rel !== '') {
                @unlink(storage_path('app/public/'.$rel));
                @unlink(public_path('storage/'.$rel));
            }
        }

        // Admin AI Audit on Campaign
        $campaign = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Eid Mubarak Special Frame',
            'slug' => 'eid-audit-frame',
            'frame_url' => '/storage/frames/test.png',
            'status' => 'pending',
            'visibility' => 'public',
        ]);

        $this->actingAs($user)->postJson("/admin/campaigns/{$campaign->id}/ai-audit")->assertStatus(403);
        PlatformSetting::set('openai_api_key', '', 'string'); // exercise clean local audit
        $this->actingAs($admin)
            ->postJson("/admin/campaigns/{$campaign->id}/ai-audit")
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('audit.risk_level', 'low');
    }

    public function test_ai_chat_stream_returns_sse_events(): void
    {
        $response = $this->post('/api/ai/chat/stream', ['message' => 'হ্যালো']);
        $response->assertStatus(200);
        $content = $response->streamedContent();
        $this->assertStringContainsString('event: meta', $content);
        $this->assertStringContainsString('event: delta', $content);
        $this->assertStringContainsString('event: done', $content);
    }
}
