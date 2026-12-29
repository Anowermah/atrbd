<?php

namespace Tests\Feature;

use App\Models\DesignResource;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class HomepageBuilderTest extends TestCase
{
    use RefreshDatabase;

    public function test_homepage_exposes_default_template_sections_and_ecosystem_props(): void
    {
        $user = User::factory()->create();
        Poll::create([
            'user_id' => $user->id,
            'question' => 'Favorite feature?',
            'question_bn' => 'আপনার প্রিয় ফিচার কোনটি?',
            'slug' => 'favorite-feature',
            'category' => 'general',
            'options' => [
                ['id' => 1, 'label' => 'Photo Frame', 'votes' => 5],
                ['id' => 2, 'label' => 'News Card', 'votes' => 8],
            ],
            'total_votes' => 13,
            'is_active' => true,
        ]);

        $creator = User::factory()->create(['role' => 'creator', 'status' => 'active', 'username' => 'home_creator', 'xp_points' => 300, 'user_level' => 3]);
        DesignResource::create([
            'user_id' => $creator->id,
            'title' => 'Eid Vector Pack',
            'title_bn' => 'ঈদ ভেক্টর প্যাক',
            'slug' => 'eid-vector-pack',
            'category' => 'vector',
            'file_url' => '/images/v.svg',
            'preview_url' => '/images/v.png',
            'file_format' => 'SVG',
            'status' => 'published',
        ]);

        $response = $this->get('/');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Home')
            ->where('homeLayoutTemplate', 'minimal_mobile')
            ->has('homeSections', 12)
            ->where('homeSections.0.key', 'hero_search')
            ->where('homeSections.1.key', 'quick_launcher')
            ->where('homeSections.4.key', 'pricing_plans')
            ->where('homeSections.5.key', 'automation_ai_suite')
            ->where('homeSections.7.key', 'creators_resources_preview')
            ->has('activePolls', 1)
            ->has('subscriptionPlans', 4)
            ->has('topCreators', 1)
            ->has('topXpMembers', 1)
            ->has('recentResources', 1)
            ->where('ecosystemStats.toolsCount', 14)
            ->where('ecosystemStats.pollsCount', 1)
            ->where('ecosystemStats.plansCount', 4)
        );

        // Updating a subscription plan invalidates home cache automatically
        Cache::put('home:payload:v1', ['stale' => true], 60);
        SubscriptionPlan::firstOrFail()->update(['price' => 349]);
        $this->assertFalse(Cache::has('home:payload:v1'));
    }

    public function test_super_admin_can_save_reorder_toggle_and_reset_homepage_layout(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);

        Cache::put('home:payload:v1', ['stale' => true], 60);

        $customSections = [
            ['key' => 'hero_search', 'enabled' => true, 'label_bn' => 'হিরো', 'label_en' => 'Hero', 'mobile_compact' => false, 'item_limit' => 4],
            ['key' => 'utility_tools', 'enabled' => true, 'label_bn' => 'জনপ্রিয় টুলস', 'label_en' => 'Popular Tools', 'mobile_compact' => false, 'item_limit' => 10],
            ['key' => 'community_hub', 'enabled' => false, 'label_bn' => 'কমিউনিটি', 'label_en' => 'Community', 'mobile_compact' => true, 'item_limit' => 6],
        ];

        $saveResponse = $this->actingAs($superAdmin)->postJson('/admin/homepage-layout', [
            'template' => 'feature_hub',
            'primary_section' => 'trending',
            'sections' => $customSections,
        ]);

        $saveResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'template' => 'feature_hub',
                'primary_section' => 'trending',
            ]);

        $this->assertFalse(Cache::has('home:payload:v1'));

        // Verify normalized sections retain all 12 factory sections with custom order & disabled flag preserved
        $resolved = PlatformSetting::resolvedHomeSections();
        $this->assertCount(12, $resolved);
        $this->assertSame('hero_search', $resolved[0]['key']);
        $this->assertSame('utility_tools', $resolved[1]['key']);
        $this->assertSame('জনপ্রিয় টুলস', $resolved[1]['label_bn']);
        $this->assertSame(10, $resolved[1]['item_limit']);
        $this->assertSame('community_hub', $resolved[2]['key']);
        $this->assertFalse($resolved[2]['enabled']);

        $homeResponse = $this->get('/');
        $homeResponse->assertStatus(200);
        $homeResponse->assertInertia(fn ($page) => $page
            ->where('homeLayoutTemplate', 'feature_hub')
            ->where('homeSections.1.key', 'utility_tools')
            ->where('homeSections.2.enabled', false)
            ->where('homeConfig.primary_section', 'trending')
        );

        // Reset back to factory defaults
        Cache::put('home:payload:v1', ['stale' => true], 60);

        $resetResponse = $this->actingAs($superAdmin)->postJson('/admin/homepage-layout/reset');
        $resetResponse->assertStatus(200)
            ->assertJson([
                'success' => true,
                'template' => 'minimal_mobile',
                'primary_section' => 'latest',
            ]);

        $this->assertFalse(Cache::has('home:payload:v1'));
        $this->assertSame('minimal_mobile', PlatformSetting::resolvedHomeLayoutTemplate());
        $this->assertSame('quick_launcher', PlatformSetting::resolvedHomeSections()[1]['key']);
        $this->assertTrue(PlatformSetting::resolvedHomeSections()[10]['enabled']);
    }

    public function test_non_super_admin_cannot_modify_or_reset_homepage_layout(): void
    {
        $regularUser = User::factory()->create(['role' => 'user']);
        $regularAdmin = User::factory()->create([
            'role' => 'admin',
            'permissions' => ['manage_settings' => true],
        ]);

        $payload = [
            'template' => 'classic_showcase',
            'sections' => [
                ['key' => 'hero_search', 'enabled' => true],
            ],
        ];

        $this->actingAs($regularUser)->postJson('/admin/homepage-layout', $payload)->assertForbidden();
        $this->actingAs($regularUser)->postJson('/admin/homepage-layout/reset')->assertForbidden();

        $this->actingAs($regularAdmin)->postJson('/admin/homepage-layout', $payload)->assertForbidden();
        $this->actingAs($regularAdmin)->postJson('/admin/homepage-layout/reset')->assertForbidden();
    }

    public function test_admin_settings_passes_home_builder_config_and_rejects_invalid_template(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);

        $settingsPage = $this->actingAs($superAdmin)->get('/admin/settings?tab=homepage');
        $settingsPage->assertStatus(200);
        $settingsPage->assertInertia(fn ($page) => $page
            ->where('homeBuilderConfig.is_super_admin', true)
            ->where('homeBuilderConfig.template', 'minimal_mobile')
            ->has('homeBuilderConfig.templates', 3)
            ->has('homeBuilderConfig.sections', 12)
        );

        $bad = $this->actingAs($superAdmin)->postJson('/admin/homepage-layout', [
            'template' => 'invalid_template',
            'sections' => [['key' => 'hero_search', 'enabled' => true]],
        ]);
        $bad->assertStatus(422);
    }
}
