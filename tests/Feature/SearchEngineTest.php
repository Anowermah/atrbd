<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\NewsCardTemplate;
use App\Models\Poll;
use App\Models\TutorialVideo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SearchEngineTest extends TestCase
{
    use RefreshDatabase;

    public function test_global_search_matches_bilingual_digits_synonyms_and_all_public_modules(): void
    {
        $creator = User::factory()->create([
            'name' => 'Rahim Designer',
            'username' => 'rahimdesign',
            'role' => 'creator',
            'status' => 'active',
        ]);

        $category = Category::create([
            'name' => 'Islamic Festival',
            'name_bn' => 'ইসলামিক উৎসব',
            'slug' => 'islamic-festival',
        ]);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Eid Special Frame',
            'title_bn' => 'ঈদ শুভেচ্ছা ২০২৬ ফ্রেম',
            'slug' => 'eid-2026-frame',
            'description_bn' => 'পবিত্র ঈদুল ফিতরের বিশেষ প্রোফাইল ফ্রেম',
            'frame_url' => '/storage/frames/eid.png',
            'status' => 'published',
            'visibility' => 'public',
            'tags' => 'eid,ঈদ,২০২৬',
        ]);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Private Eid Frame Secret',
            'slug' => 'private-eid-secret',
            'frame_url' => '/storage/frames/private.png',
            'status' => 'published',
            'visibility' => 'private',
        ]);

        DesignResource::create([
            'user_id' => $creator->id,
            'title' => 'Royal Calligraphy PSD Pack',
            'title_bn' => 'বাংলা ক্যালিগ্রাফি প্যাক',
            'slug' => 'royal-calligraphy-psd',
            'category' => 'calligraphy',
            'file_url' => '/storage/resources/test.psd',
            'file_format' => 'PSD',
            'file_size_kb' => 1024,
            'status' => 'published',
        ]);

        NewsCardTemplate::create([
            'name' => 'Breaking TV Card',
            'name_bn' => 'ব্রেকিং নিউজ কার্ড',
            'slug' => 'breaking-tv-card',
            'category' => 'tv',
            'style_key' => 'tv_breaking',
            'is_active' => true,
        ]);

        TutorialVideo::create([
            'title' => 'How to Make Eid Frame',
            'title_bn' => 'কীভাবে ফ্রেম বানাবেন',
            'video_url' => 'https://www.youtube.com/embed/dQw4w9WgXcQ',
            'category' => 'frame',
            'is_active' => true,
        ]);

        Poll::create([
            'user_id' => $creator->id,
            'question' => 'Favorite Eid Design Style?',
            'question_bn' => 'কোন ডিজাইন আপনার বেশি পছন্দ?',
            'slug' => 'fav-eid-style',
            'category' => 'general',
            'options' => [['label' => 'Classic', 'votes' => 1]],
            'is_active' => true,
        ]);

        // Banglish + ASCII digits ("eid 2026") matches Bangla "ঈদ শুভেচ্ছা ২০২৬ ফ্রেম", excludes private campaign
        $resp = $this->getJson('/api/search/global?q='.urlencode('eid 2026'))
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('groups.campaigns.0.slug', 'eid-2026-frame');

        $slugs = array_column($resp->json('groups.campaigns'), 'slug');
        $this->assertNotContains('private-eid-secret', $slugs);

        // Tools lookup finds namaz tool by English/Banglish keyword
        $toolResp = $this->getJson('/api/search/global?q=namaz')
            ->assertStatus(200);
        $toolUrls = array_column($toolResp->json('groups.tools'), 'url');
        $this->assertContains('/namaz-time', $toolUrls);

        // Resource lookup finds PSD by format/keyword
        $resResp = $this->getJson('/api/search/global?q=PSD')
            ->assertStatus(200);
        $resTitles = array_column($resResp->json('groups.resources'), 'title');
        $this->assertNotEmpty($resTitles);

        // Creator lookup finds creator by username
        $creatorResp = $this->getJson('/api/search/global?q=rahimdesign')
            ->assertStatus(200);
        $this->assertNotEmpty($creatorResp->json('groups.creators'));
    }

    public function test_explore_search_handles_tokens_tier_filters_and_search_route_redirect(): void
    {
        $creator = User::factory()->create(['role' => 'creator']);
        $category = Category::create([
            'name' => 'Victory Day',
            'name_bn' => 'বিজয় দিবস',
            'slug' => 'victory-day',
        ]);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Bijoy Dibosh Free',
            'title_bn' => 'বিজয় দিবস ফ্রি ফ্রেম',
            'slug' => 'bijoy-free',
            'description_bn' => '১৬ই ডিসেম্বর ফটো ফ্রেম',
            'frame_url' => '/storage/frames/free.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => false,
            'price' => 0,
        ]);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Victory Special PRO',
            'slug' => 'victory-pro',
            'frame_url' => '/storage/frames/pro.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 30,
        ]);

        // /search?q=victory forwards to /explore?search=victory
        $this->get('/search?q=victory')
            ->assertRedirect('/explore?search=victory');

        // Explore synonym + tier=pro returns only paid campaign
        $this->get('/explore?search=bijoy&tier=pro')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page
                ->has('campaigns.data', 1)
                ->where('campaigns.data.0.slug', 'victory-pro')
            );

        // Explore searches description_bn ("১৬ই ডিসেম্বর") cleanly
        $this->get('/explore?search='.urlencode('ডিসেম্বর'))
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page
                ->has('campaigns.data', 1)
                ->where('campaigns.data.0.slug', 'bijoy-free')
            );
    }

    public function test_ai_studio_search_excludes_private_campaigns_and_honestly_returns_empty_on_miss(): void
    {
        $creator = User::factory()->create(['role' => 'creator']);
        $category = Category::create(['name' => 'General', 'slug' => 'general-ai']);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Public Ramadan Frame',
            'slug' => 'public-ramadan',
            'frame_url' => '/storage/frames/pub.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Private Ramadan Hidden Frame',
            'slug' => 'private-ramadan',
            'frame_url' => '/storage/frames/priv.png',
            'status' => 'published',
            'visibility' => 'private',
        ]);

        $matched = $this->postJson('/api/ai/search', ['query' => 'রমজান'])
            ->assertStatus(200);
        $slugs = array_column($matched->json('campaigns'), 'slug');
        $this->assertSame(['public-ramadan'], $slugs);

        $miss = $this->postJson('/api/ai/search', ['query' => 'zzznonexistentquery98765'])
            ->assertStatus(200);
        $this->assertSame([], $miss->json('campaigns'));
    }

    public function test_module_searches_and_sitemap_resource_query_param_work(): void
    {
        $creator = User::factory()->create([
            'name' => 'Unique Creator Alpha',
            'username' => 'uniquealpha',
            'role' => 'creator',
            'status' => 'active',
        ]);

        DesignResource::create([
            'user_id' => $creator->id,
            'title' => 'Unique Vector Ornament',
            'slug' => 'unique-vector-ornament',
            'category' => 'vector',
            'file_url' => '/storage/resources/vec.svg',
            'file_format' => 'SVG',
            'file_size_kb' => 100,
            'status' => 'published',
        ]);

        $this->get('/news-card?search=tv')->assertStatus(200);
        $this->get('/design-resources?q=unique-vector-ornament')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page->has('resources.data', 1));
        $this->get('/creators?search=uniquealpha')
            ->assertStatus(200)
            ->assertInertia(fn ($page) => $page->has('creators', 1));
        $this->get('/polls?search=nonexistentxyz')->assertStatus(200);
        $this->get('/tutorials?search=nonexistentxyz')->assertStatus(200);

        $sitemap = $this->get('/sitemap.xml')->assertStatus(200);
        $content = (string) $sitemap->getContent();
        $this->assertStringContainsString('/design-resources/unique-vector-ornament', $content);
        $this->assertStringNotContainsString('/design-resources?search=', $content);
        $this->assertStringNotContainsString('/design-resources?q=unique-vector-ornament', $content);
    }
}
