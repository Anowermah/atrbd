<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\SeoMetaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use RefreshDatabase;

    public function test_sitemap_xml_contains_clean_urls_all_tools_and_images(): void
    {
        $creator = User::factory()->create();
        $category = Category::create([
            'name' => 'National',
            'name_bn' => 'জাতীয় দিবস',
            'slug' => 'national',
            'icon' => 'Flag',
        ]);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Victory Day Special Frame',
            'slug' => 'victory-day-special',
            'description' => 'Celebrate victory with this official photo frame.',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        DesignResource::create([
            'user_id' => $creator->id,
            'title' => 'Eid Calligraphy Pack',
            'slug' => 'eid-calligraphy-pack',
            'category' => 'calligraphy',
            'file_url' => '/storage/resources/eid.svg',
            'file_format' => 'SVG',
            'file_size_kb' => 80,
            'status' => 'published',
        ]);

        $response = $this->get('/sitemap.xml');

        $response->assertStatus(200);
        $this->assertStringContainsString('application/xml', (string) $response->headers->get('Content-Type'));
        $content = (string) $response->getContent();
        $this->assertStringContainsString('<urlset', $content);
        $this->assertStringContainsString('victory-day-special', $content);
        $this->assertStringContainsString('<image:image>', $content);
        $this->assertStringContainsString('/categories/national', $content);
        $this->assertStringNotContainsString('/explore?category=national', $content);
        $this->assertStringContainsString('/design-resources/eid-calligraphy-pack', $content);
        $this->assertStringNotContainsString('/design-resources?search=', $content);
        $this->assertStringContainsString('/tools/age-calculator', $content);
        $this->assertStringContainsString('/tools/taka-in-words', $content);
        $this->assertStringContainsString('/tools/land-calculator', $content);
        $this->assertStringContainsString('/tools/gpa-calculator', $content);
        $this->assertStringContainsString('/tools/zakat-calculator', $content);
        $this->assertStringContainsString('/news-card/video', $content);
        $this->assertStringContainsString('/news-card/api-docs', $content);

        // Sub-sitemap endpoints remain directly accessible
        $this->get('/sitemaps/pages.xml')->assertStatus(200);
        $this->get('/sitemaps/categories.xml')->assertStatus(200);
        $this->get('/sitemaps/campaigns-1.xml')->assertStatus(200);
        $this->get('/sitemaps/resources.xml')->assertStatus(200);
    }

    public function test_robots_txt_contains_sitemap_reference_and_blocks_private_paths(): void
    {
        $response = $this->get('/robots.txt');

        $response->assertStatus(200);
        $content = (string) $response->getContent();
        $this->assertStringContainsString('User-agent: *', $content);
        $this->assertStringContainsString('Sitemap:', $content);
        $this->assertStringContainsString('Disallow: /admin/', $content);
        $this->assertStringContainsString('Disallow: /api/', $content);
        $this->assertStringContainsString('Disallow: /checkout', $content);
        $this->assertStringContainsString('Disallow: /payments/', $content);
        $this->assertStringContainsString('Disallow: /campaigns/create', $content);
        $this->assertStringContainsString('Disallow: /cron/', $content);
    }

    public function test_homepage_uses_meta_title_setting_bn_locale_same_as_and_faq_schema(): void
    {
        PlatformSetting::set('meta_title', 'ATRBD Custom SEO Title 2026');
        PlatformSetting::set('social_facebook', 'https://facebook.com/atrbd');
        PlatformSetting::set('social_youtube', 'https://youtube.com/@atrbd');

        $response = $this->get('/');
        $response->assertStatus(200);
        $content = (string) $response->getContent();

        $this->assertStringContainsString('<html lang="bn">', $content);
        $this->assertStringContainsString('ATRBD Custom SEO Title 2026', $content);
        $this->assertStringContainsString('property="og:locale" content="bn_BD"', $content);
        $this->assertStringContainsString('/images/og-default.png', $content);
        $this->assertStringContainsString('"@type":"FAQPage"', $content);
        $this->assertStringContainsString('"sameAs":["https://facebook.com/atrbd","https://youtube.com/@atrbd"]', $content);
    }

    public function test_campaign_page_renders_complete_single_og_image_and_rich_schema(): void
    {
        $creator = User::factory()->create(['name' => 'Rahim Designer']);
        $category = Category::create([
            'name' => 'Celebration',
            'name_bn' => 'উৎসব',
            'slug' => 'celebration',
            'icon' => 'Sparkles',
        ]);

        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Celebration Festival Frame 2026',
            'slug' => 'celebration-festival-2026',
            'description' => 'A wonderful festive frame for social media celebrations.',
            'tags' => 'festival,celebration,party',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 50,
        ]);

        $privateSibling = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Secret Unlisted Frame',
            'slug' => 'secret-unlisted-frame',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'unlisted',
        ]);

        $response = $this->get("/campaigns/{$campaign->slug}");
        $response->assertStatus(200);
        $content = (string) $response->getContent();

        $this->assertStringContainsString('Celebration Festival Frame 2026', $content);
        $this->assertStringContainsString('name="description"', $content);
        $this->assertStringContainsString('name="keywords"', $content);
        $this->assertStringContainsString('rel="canonical"', $content);
        $this->assertStringContainsString('property="og:type" content="article"', $content);
        $this->assertStringContainsString("/campaigns/{$campaign->slug}/og-image", $content);
        $this->assertSame(1, substr_count($content, 'property="og:image" content='));
        $this->assertStringContainsString('"@type":"CreativeWork"', $content);
        $this->assertStringContainsString('"@type":"BreadcrumbList"', $content);
        $this->assertStringContainsString('"@type":"Offer"', $content);
        $this->assertStringContainsString('"name":"Rahim Designer"', $content);

        // Related campaigns must exclude unlisted/private frames
        $response->assertInertia(fn ($page) => $page->has('relatedCampaigns', 0));
        $this->assertNotEquals($campaign->id, $privateSibling->id);

        // Editor page must be noindex, follow with canonical pointing to campaign show page
        $editorResponse = $this->actingAs($creator)->get("/campaigns/{$campaign->slug}/editor");
        $editorResponse->assertStatus(200);
        $editorHtml = (string) $editorResponse->getContent();
        $this->assertStringContainsString('content="noindex, follow"', $editorHtml);
        $this->assertStringContainsString(route('campaigns.show', $campaign->slug), $editorHtml);
    }

    public function test_category_resource_tools_and_private_pages_have_unique_server_seo(): void
    {
        $creator = User::factory()->create();
        Category::create([
            'name' => 'Islamic',
            'name_bn' => 'ইসলামিক',
            'slug' => 'islamic',
            'icon' => 'HeartHandshake',
        ]);
        DesignResource::create([
            'user_id' => $creator->id,
            'title' => 'Arabic Banner Vector',
            'title_bn' => 'আরবি ব্যানার ভেক্টর',
            'slug' => 'arabic-banner-vector',
            'category' => 'vector',
            'description' => 'High resolution vector banner for Islamic designs.',
            'file_url' => '/storage/resources/banner.svg',
            'file_format' => 'SVG',
            'file_size_kb' => 120,
            'is_premium' => true,
            'price' => 40,
            'status' => 'published',
        ]);

        // Clean category page
        $catHtml = (string) $this->get('/categories/islamic')->assertStatus(200)->getContent();
        $this->assertStringContainsString('/categories/islamic', $catHtml);
        $this->assertStringContainsString('"@type":"BreadcrumbList"', $catHtml);
        $this->assertStringContainsString('content="index, follow', $catHtml);

        // Clean resource detail page
        $resHtml = (string) $this->get('/design-resources/arabic-banner-vector')->assertStatus(200)->getContent();
        $this->assertStringContainsString('আরবি ব্যানার ভেক্টর', $resHtml);
        $this->assertStringContainsString('/design-resources/arabic-banner-vector', $resHtml);
        $this->assertStringContainsString('"@type":"Product"', $resHtml);
        $this->assertStringContainsString('"@type":"BreadcrumbList"', $resHtml);

        // Tool page has SoftwareApplication + BreadcrumbList
        $toolHtml = (string) $this->get('/tools/zakat-calculator')->assertStatus(200)->getContent();
        $this->assertStringContainsString('যাকাত ক্যালকুলেটর', $toolHtml);
        $this->assertStringContainsString('"@type":"SoftwareApplication"', $toolHtml);

        // BgRemover has FAQPage + SoftwareApplication
        $bgHtml = (string) $this->get('/remove-bg')->assertStatus(200)->getContent();
        $this->assertStringContainsString('"@type":"SoftwareApplication"', $bgHtml);
        $this->assertStringContainsString('"@type":"FAQPage"', $bgHtml);

        // Search filter query & auth page are noindex
        $exploreSearchHtml = (string) $this->get('/explore?search=eid')->assertStatus(200)->getContent();
        $this->assertStringContainsString('content="noindex, follow"', $exploreSearchHtml);

        $loginHtml = (string) $this->get('/login')->assertStatus(200)->getContent();
        $this->assertStringContainsString('content="noindex, nofollow"', $loginHtml);
    }

    public function test_alias_redirects_are_permanent_301_and_edit_slug_resolves_to_id(): void
    {
        $creator = User::factory()->create();
        $category = Category::create([
            'name' => 'Events',
            'slug' => 'events',
            'icon' => 'Flag',
        ]);
        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Permanent Redirect Test',
            'slug' => 'permanent-redirect-test',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $this->get('/campaign/permanent-redirect-test')->assertStatus(301)->assertRedirect(route('campaigns.show', 'permanent-redirect-test'));
        $this->get('/campaign/permanent-redirect-test/edit')->assertStatus(301)->assertRedirect(route('campaigns.edit', $campaign->id));
        $this->get('/category/events')->assertStatus(301)->assertRedirect(route('categories.show', 'events'));
        $this->get('/tools/bg-remover')->assertStatus(301)->assertRedirect(route('tools.bg-remover'));
        $this->get('/news-card/templates')->assertStatus(301)->assertRedirect(route('news-card.index'));
        $this->get('/news-card/pricing')->assertStatus(301)->assertRedirect(route('pricing'));
        $this->get('/search?q=eid')->assertStatus(301);
    }

    public function test_unicode_bangla_slugify_never_returns_empty(): void
    {
        $slug = SeoMetaService::slugify('বিজয় দিবস ২০২৬', 'fallback');
        $this->assertNotSame('', $slug);
        $this->assertNotSame('fallback', $slug);
        $this->assertMatchesRegularExpression('/^[a-z0-9-]+$/', $slug);
        $this->assertSame('fallback', SeoMetaService::slugify('!!!', 'fallback'));
    }

    public function test_campaign_og_image_route_serves_or_generates_image(): void
    {
        $creator = User::factory()->create();
        $category = Category::create([
            'name' => 'National',
            'slug' => 'national',
            'icon' => 'Flag',
        ]);

        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Independence Hero Frame',
            'slug' => 'independence-hero-frame',
            'description' => 'Support heroes.',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $response = $this->get("/campaigns/{$campaign->slug}/og-image");
        $this->assertTrue(in_array($response->getStatusCode(), [200, 302], true));
        if ($response->getStatusCode() === 200) {
            $this->assertStringContainsString('image/', (string) $response->headers->get('Content-Type'));
        }
    }

    public function test_phase3_cwv_markup_and_admin_seo_studio_endpoints_work(): void
    {
        $homeHtml = (string) $this->get('/')->assertStatus(200)->getContent();
        $this->assertStringNotContainsString('inset:0;z-index:99999', $homeHtml);
        $this->assertStringContainsString('atrbd-extra-fonts', $homeHtml);

        $user = User::factory()->create(['role' => 'user']);
        $this->actingAs($user)->postJson('/admin/seo/rebuild-sitemap')->assertStatus(403);

        $admin = User::factory()->create(['role' => 'super_admin']);
        $category = Category::create(['name' => 'Test Cat', 'slug' => 'test-cat', 'icon' => 'Flag']);
        Campaign::create([
            'creator_id' => $admin->id,
            'category_id' => $category->id,
            'title' => 'Needs SEO Frame',
            'slug' => 'needs-seo-frame',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        // Admin settings passes seoAudit KPI summary
        $this->actingAs($admin)->get('/admin/settings')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page
                ->where('seoAudit.campaigns_missing_description', 1)
                ->where('seoAudit.campaigns_missing_tags', 1));

        // Rebuild sitemap
        $this->actingAs($admin)->postJson('/admin/seo/rebuild-sitemap')
            ->assertStatus(200)
            ->assertJson(['success' => true, 'mode' => 'urlset']);

        // 1-click AI SEO generator (uses local fallback cleanly without API key)
        $this->actingAs($admin)->postJson('/admin/seo/ai-generate', [
            'topic' => 'ঈদ ফটো ফ্রেম',
            'language' => 'bn',
        ])
            ->assertStatus(200)
            ->assertJson(['success' => true])
            ->assertJsonStructure(['engine', 'meta' => ['meta_title', 'meta_description', 'meta_keywords']]);

        // Upload OG banner
        $file = UploadedFile::fake()->image('og-test.png', 1200, 630);
        $uploadRes = $this->actingAs($admin)->postJson('/admin/seo/upload-og', [
            'og_image' => $file,
        ])->assertStatus(200)->assertJson(['success' => true]);

        $savedUrl = (string) $uploadRes->json('url');
        $this->assertStringStartsWith('/storage/seo/og_default_', $savedUrl);
        $this->assertSame($savedUrl, PlatformSetting::get('og_default_image'));

        // Clean up uploaded test file
        $rel = ltrim(str_replace('/storage/', '', $savedUrl), '/');
        @unlink(storage_path('app/public/'.$rel));
        @unlink(public_path('storage/'.$rel));
    }
}
