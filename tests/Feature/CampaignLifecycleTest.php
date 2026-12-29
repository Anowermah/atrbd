<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\CampaignFrame;
use App\Models\CampaignSupporter;
use App\Models\CampaignType;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\SeoMetaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CampaignLifecycleTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<int, string> */
    private array $createdPublicFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->createdPublicFiles as $path) {
            if (is_file($path)) {
                @unlink($path);
            }
        }
        parent::tearDown();
    }

    public function test_store_saves_canvas_dimensions_bangla_slug_and_variation_labels(): void
    {
        Storage::fake('public');

        $user = User::factory()->create(['role' => 'user']);
        $category = Category::create([
            'name' => 'Festival',
            'slug' => 'festival',
            'order' => 1,
        ]);

        PlatformSetting::set('allow_multi_frame_campaigns', '1', 'boolean');
        PlatformSetting::set('max_frames_per_campaign', '5', 'integer');
        PlatformSetting::set('require_campaign_approval', '0', 'boolean');

        $primary = UploadedFile::fake()->image('primary.png', 1080, 1350);
        $extra = UploadedFile::fake()->image('extra.png', 1080, 1350);

        $response = $this->actingAs($user)->post(route('campaigns.store'), [
            'title' => 'ঈদ মোবারক ২০২৬',
            'title_bn' => 'ঈদ মোবারক ২০২৬',
            'slug' => 'ঈদ মোবারক ২০২৬',
            'category_id' => $category->id,
            'campaign_type' => 'frame',
            'frame_file' => $primary,
            'primary_frame_label' => 'পুরুষ',
            'extra_frames' => [$extra],
            'extra_frame_labels' => ['মহিলা'],
            'visibility' => 'public',
            'status' => 'published',
            'aspect_ratio' => '4:5',
            'default_zoom' => 1.1,
        ]);

        $campaign = Campaign::with('frames')->firstOrFail();
        $response->assertRedirect(route('campaigns.show', $campaign->slug));

        foreach ($campaign->frames as $frame) {
            $this->createdPublicFiles[] = public_path(ltrim($frame->frame_url, '/'));
        }

        $this->assertNotEmpty($campaign->slug);
        $this->assertCount(2, $campaign->frames);
        $this->assertSame(1080, $campaign->frames[0]->canvas_width);
        $this->assertSame(1350, $campaign->frames[0]->canvas_height);
        $this->assertSame('পুরুষ', $campaign->frames[0]->label);
        $this->assertSame('মহিলা', $campaign->frames[1]->label);
    }

    public function test_update_cannot_bypass_campaign_approval_for_non_admin(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $category = Category::create([
            'name' => 'General',
            'slug' => 'general',
            'order' => 1,
        ]);

        PlatformSetting::set('require_campaign_approval', '1', 'boolean');

        $campaign = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Draft Frame',
            'slug' => 'draft-frame-test',
            'campaign_type' => 'frame',
            'frame_url' => '/storage/frames/sample.png',
            'thumbnail_url' => '/storage/frames/sample.png',
            'status' => 'draft',
            'visibility' => 'public',
        ]);

        CampaignFrame::create([
            'campaign_id' => $campaign->id,
            'frame_url' => '/storage/frames/sample.png',
            'canvas_width' => 1080,
            'canvas_height' => 1080,
            'aspect_ratio' => '1:1',
        ]);

        $response = $this->actingAs($user)->post(route('campaigns.update', $campaign->id), [
            'title' => 'Draft Frame Updated',
            'slug' => 'draft-frame-test',
            'category_id' => $category->id,
            'campaign_type' => 'frame',
            'visibility' => 'public',
            'status' => 'published',
            'aspect_ratio' => '9:16',
            'default_zoom' => 1,
        ]);

        $campaign->refresh()->load('primaryFrame');
        $response->assertRedirect(route('campaigns.show', $campaign->slug));
        $this->assertSame('pending', $campaign->status);
        $this->assertSame(1080, $campaign->primaryFrame->canvas_width);
        $this->assertSame(1920, $campaign->primaryFrame->canvas_height);
    }

    public function test_duplicate_clones_campaign_and_frames_into_draft(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $category = Category::create([
            'name' => 'Events',
            'slug' => 'events',
            'order' => 1,
        ]);

        $source = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Annual Conference',
            'slug' => 'annual-conference',
            'campaign_type' => 'event_notice',
            'frame_url' => '/storage/frames/conf.png',
            'thumbnail_url' => '/storage/frames/conf.png',
            'status' => 'published',
            'visibility' => 'public',
            'supporters_count' => 25,
            'views_count' => 120,
        ]);

        CampaignFrame::create([
            'campaign_id' => $source->id,
            'label' => 'অতিথি',
            'frame_url' => '/storage/frames/conf.png',
            'canvas_width' => 1080,
            'canvas_height' => 1350,
            'aspect_ratio' => '4:5',
        ]);

        $response = $this->actingAs($user)->post(route('campaigns.duplicate', $source->id));

        $clone = Campaign::with('frames')->where('id', '!=', $source->id)->firstOrFail();
        $response->assertRedirect(route('campaigns.edit', $clone->id));

        $this->assertSame('draft', $clone->status);
        $this->assertNotSame($source->slug, $clone->slug);
        $this->assertSame(0, $clone->supporters_count);
        $this->assertCount(1, $clone->frames);
        $this->assertSame('অতিথি', $clone->frames[0]->label);
    }

    public function test_like_supporter_prevents_duplicate_likes_from_same_actor(): void
    {
        Cache::flush();

        $user = User::factory()->create(['role' => 'user']);
        $category = Category::create([
            'name' => 'Community',
            'slug' => 'community',
            'order' => 1,
        ]);

        $campaign = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Like Test',
            'slug' => 'like-test',
            'campaign_type' => 'frame',
            'frame_url' => '/storage/frames/like.png',
            'thumbnail_url' => '/storage/frames/like.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $supporter = CampaignSupporter::create([
            'campaign_id' => $campaign->id,
            'supporter_name' => 'Test Supporter',
            'photo_url' => '/storage/supporters/test.jpg',
            'status' => 'published',
            'likes_count' => 0,
        ]);

        $first = $this->actingAs($user)->postJson(route('campaigns.supporters.like', [$campaign->id, $supporter->id]));
        $first->assertOk()->assertJson(['success' => true, 'already_liked' => false, 'likes_count' => 1]);

        $second = $this->actingAs($user)->postJson(route('campaigns.supporters.like', [$campaign->id, $supporter->id]));
        $second->assertOk()->assertJson(['success' => true, 'already_liked' => true, 'likes_count' => 1]);
    }

    public function test_admin_campaign_type_supports_bangla_slug_and_nullifies_campaigns_on_delete(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $category = Category::create([
            'name' => 'Posters',
            'slug' => 'posters',
            'order' => 1,
        ]);

        $this->actingAs($admin)->post(route('admin.campaign-types.store'), [
            'name' => 'নির্বাচনী পোস্টার',
            'name_bn' => 'নির্বাচনী পোস্টার',
            'icon' => 'Megaphone',
            'aspect_ratio' => '3:4',
            'default_fields' => ['photo', 'name', 'designation'],
            'field_presets' => ['name' => ['fontFamily' => 'Bornomala', 'maxLines' => 2]],
            'is_active' => true,
        ])->assertRedirect();

        $ct = CampaignType::firstOrFail();
        $this->assertNotEmpty($ct->slug);
        $this->assertSame('3:4', $ct->aspect_ratio);

        $campaign = Campaign::create([
            'creator_id' => $admin->id,
            'category_id' => $category->id,
            'campaign_type_id' => $ct->id,
            'title' => 'Linked Poster',
            'slug' => 'linked-poster',
            'campaign_type' => 'frame',
            'frame_url' => '/storage/frames/poster.png',
            'thumbnail_url' => '/storage/frames/poster.png',
            'status' => 'draft',
            'visibility' => 'public',
        ]);

        $this->actingAs($admin)->delete(route('admin.campaign-types.destroy', $ct->id))
            ->assertRedirect();

        $this->assertDatabaseMissing('campaign_types', ['id' => $ct->id]);
        $this->assertNull($campaign->fresh()->campaign_type_id);
    }

    public function test_primary_frame_remains_original_after_adding_variations(): void
    {
        $user = User::factory()->create(['role' => 'creator']);
        $category = Category::create([
            'name' => 'Events',
            'slug' => 'events',
            'order' => 1,
        ]);

        $campaign = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Multi Frame Campaign',
            'slug' => 'multi-frame-campaign',
            'campaign_type' => 'frame',
            'frame_url' => '/storage/frames/original.png',
            'thumbnail_url' => '/storage/frames/original.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $first = CampaignFrame::create([
            'campaign_id' => $campaign->id,
            'label' => 'Original',
            'frame_url' => '/storage/frames/original.png',
            'canvas_width' => 1080,
            'canvas_height' => 1080,
            'aspect_ratio' => '1:1',
        ]);

        CampaignFrame::create([
            'campaign_id' => $campaign->id,
            'label' => 'Variation 2',
            'frame_url' => '/storage/frames/var2.png',
            'canvas_width' => 1080,
            'canvas_height' => 1350,
            'aspect_ratio' => '4:5',
        ]);

        $this->assertSame($first->id, $campaign->fresh()->primaryFrame->id);
        $this->assertSame('Original', $campaign->fresh()->primaryFrame->label);
    }

    public function test_category_fields_og_image_endpoint_and_cache_buster(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $this->actingAs($admin)->post(route('admin.categories.store'), [
            'name' => 'উৎসব',
            'name_bn' => 'উৎসব ও আনন্দ',
            'description_bn' => 'সব উৎসবের বাংলা ফটো ফ্রেম',
            'icon' => 'Gift',
            'order' => 2,
            'is_featured' => true,
        ])->assertRedirect();

        $cat = Category::firstOrFail();
        $this->assertNotEmpty($cat->slug);
        $this->assertSame('সব উৎসবের বাংলা ফটো ফ্রেম', $cat->description_bn);
        $this->assertTrue($cat->is_featured);

        $catOgResponse = $this->get(route('categories.og-image', $cat->slug));
        $catOgResponse->assertOk();
        $this->assertStringContainsString('image/png', (string) $catOgResponse->headers->get('Content-Type'));

        $campaign = Campaign::create([
            'creator_id' => $admin->id,
            'category_id' => $cat->id,
            'title' => 'Eid Frame',
            'title_bn' => 'ঈদ ফ্রেম',
            'slug' => 'eid-frame',
            'campaign_type' => 'frame',
            'frame_url' => '/storage/frames/eid.png',
            'thumbnail_url' => '/storage/frames/eid.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $seo = app(SeoMetaService::class)->resolve(
            Request::create('/campaigns/'.$campaign->slug),
            [
                'component' => 'Campaigns/Show',
                'props' => ['campaign' => $campaign->fresh('category')->toArray()],
            ]
        );
        $this->assertStringContainsString('?v=', $seo['og_image']);

        $catSeo = app(SeoMetaService::class)->resolve(
            Request::create('/categories/'.$cat->slug),
            [
                'component' => 'Campaigns/Explore',
                'props' => ['activeCategory' => $cat->fresh()->toArray()],
            ]
        );
        $this->assertStringContainsString('/categories/'.$cat->slug.'/og-image', rawurldecode($catSeo['og_image']));
    }
}
