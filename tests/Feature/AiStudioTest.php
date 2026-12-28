<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class AiStudioTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        PlatformSetting::set('ai_assistant_enabled', true, 'boolean');
        PlatformSetting::set('ai_studio_page_enabled', true, 'boolean');
    }

    public function test_ai_studio_page_can_be_rendered(): void
    {
        $response = $this->get('/ai-studio');
        $response->assertStatus(200);
    }

    public function test_ai_search_returns_json_results(): void
    {
        $category = Category::create(['name' => 'Celebration', 'slug' => 'celebration']);
        $user = User::factory()->create();

        Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Birthday Celebration Frame',
            'title_bn' => 'জন্মদিনের শুভেচ্ছা ফ্রেম',
            'slug' => 'birthday-celebration-frame',
            'frame_url' => '/storage/frames/test.png',
            'status' => 'published',
            'visibility' => 'public',
            'tags' => 'birthday,celebration',
        ]);

        $response = $this->postJson('/api/ai/search', ['query' => 'জন্মদিন']);
        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['success', 'campaigns']);
    }

    public function test_ai_chat_returns_conversational_reply_and_campaigns(): void
    {
        $category = Category::create(['name' => 'Celebration', 'slug' => 'celebration']);
        $user = User::factory()->create();

        Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Birthday Greeting',
            'title_bn' => 'জন্মদিনের শুভেচ্ছা ফ্রেম',
            'slug' => 'birthday-greeting-unique',
            'frame_url' => '/storage/frames/test.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $response = $this->postJson('/api/ai/chat', [
            'message' => 'জন্মদিনের শুভেচ্ছা ফ্রেম',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['success', 'reply', 'campaigns']);

        $this->assertNotEmpty($response->json('reply'));
        $this->assertNotEmpty($response->json('campaigns'));
    }

    public function test_ai_chat_resilience_when_query_has_no_exact_match(): void
    {
        $response = $this->postJson('/api/ai/chat', [
            'message' => 'অজানা কোনো ফ্রেমের অনুরোধ',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['success', 'reply', 'campaigns']);
    }

    public function test_ai_chat_validates_empty_message(): void
    {
        $response = $this->postJson('/api/ai/chat', [
            'message' => '',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_public_key_map_hides_internal_ai_prompts_and_test_messages(): void
    {
        PlatformSetting::set('ai_system_prompt', 'SECRET SYSTEM PROMPT', 'string');
        PlatformSetting::set('ai_knowledge_base', 'INTERNAL KNOWLEDGE', 'string');
        PlatformSetting::set('ai_last_test_message', 'INTERNAL DIAGNOSTIC', 'string');

        $public = PlatformSetting::publicKeyMap();

        $this->assertArrayNotHasKey('ai_system_prompt', $public);
        $this->assertArrayNotHasKey('ai_knowledge_base', $public);
        $this->assertArrayNotHasKey('ai_last_test_message', $public);
    }

    public function test_ai_endpoints_enforce_require_login_ai_studio_guard(): void
    {
        PlatformSetting::set('require_login_ai_studio', true, 'boolean');

        $this->postJson('/api/ai/chat', ['message' => 'ঈদ ফ্রেম'])
            ->assertStatus(401)
            ->assertJsonPath('requires_login', true);

        $this->postJson('/api/ai/chat/stream', ['message' => 'ঈদ ফ্রেম'])
            ->assertStatus(401)
            ->assertJsonPath('requires_login', true);

        $this->postJson('/api/ai/caption', ['occasion' => 'ঈদ'])
            ->assertStatus(401)
            ->assertJsonPath('requires_login', true);
    }

    public function test_ai_chat_feedback_smart_actions_and_missing_demand_report(): void
    {
        $user = User::factory()->create();
        $superAdmin = User::factory()->create(['role' => 'super_admin']);

        $voiceRes = $this->actingAs($user)
            ->postJson('/api/ai/chat', ['message' => 'বাংলা AI ভয়েস এবং সাইট চেকার ও বট'])
            ->assertStatus(200)
            ->assertJsonPath('success', true);

        $logId = $voiceRes->json('log_id');
        $this->assertNotNull($logId);

        $actionHrefs = collect($voiceRes->json('actions'))->pluck('href')->all();
        $this->assertContains('/ai-voice', $actionHrefs);
        $this->assertContains('/checker', $actionHrefs);
        $this->assertContains('/bots', $actionHrefs);

        $this->actingAs($user)
            ->postJson('/api/ai/feedback', ['log_id' => $logId, 'feedback' => 'up'])
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('feedback', 'up');

        $adminResp = $this->actingAs($superAdmin)->get('/admin/ai');
        $adminResp->assertStatus(200);
        $props = $adminResp->viewData('page')['props'] ?? [];
        $this->assertSame(1, $props['stats']['positiveFeedback'] ?? 0);
        // Tool-only query is filtered out of missingDemand, while real frame queries appear
        $prompts = collect($props['missingDemand'] ?? [])->pluck('prompt')->all();
        $this->assertNotContains('বাংলা AI ভয়েস এবং সাইট চেকার ও বট', $prompts);

        $this->actingAs($user)
            ->postJson('/api/ai/chat', ['message' => 'হাই'])
            ->assertStatus(200);
        $this->actingAs($user)
            ->postJson('/api/ai/chat', ['message' => 'পহেলা বৈশাখ পোস্টার'])
            ->assertStatus(200)
            ->assertJsonStructure(['follow_ups']);

        $adminResp2 = $this->actingAs($superAdmin)->get('/admin/ai');
        $prompts2 = collect($adminResp2->viewData('page')['props']['missingDemand'] ?? [])->pluck('prompt')->all();
        $this->assertNotContains('হাই', $prompts2);
        $this->assertContains('পহেলা বৈশাখ পোস্টার', $prompts2);
    }

    public function test_ai_chat_rejects_oversized_messages_and_campaign_save_clears_pool_cache(): void
    {
        $tooLong = str_repeat('ক', 1005);

        $this->postJson('/api/ai/chat', ['message' => $tooLong])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->postJson('/api/ai/chat/stream', ['message' => $tooLong])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        Cache::put('active_campaigns_pool_v2', ['stale'], 300);
        $category = Category::create(['name' => 'News', 'slug' => 'news-cache-test']);
        $user = User::factory()->create();

        Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Cache Reset Frame',
            'slug' => 'cache-reset-frame',
            'frame_url' => '/storage/frames/test.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $this->assertFalse(Cache::has('active_campaigns_pool_v2'));
    }
}
