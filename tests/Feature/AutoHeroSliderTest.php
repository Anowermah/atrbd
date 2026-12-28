<?php

namespace Tests\Feature;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\HeroSlide;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AutoHeroSliderTest extends TestCase
{
    use RefreshDatabase;

    public function test_hybrid_auto_and_manual_hero_slider_modes(): void
    {
        $user = User::factory()->create();
        $cat = Category::create(['name' => 'Events', 'slug' => 'events', 'icon' => 'Flag']);

        $manual = HeroSlide::create([
            'title' => 'Manual Victory Slide',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'cta_link' => '/campaigns/victory-frame',
            'is_active' => true,
            'order' => 1,
        ]);

        // Duplicate slug matching manual slide CTA (should be deduplicated in hybrid mode)
        Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $cat->id,
            'title' => 'Victory Frame',
            'slug' => 'victory-frame',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_pinned' => false,
        ]);

        // Draft/private campaigns must NEVER appear
        Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $cat->id,
            'title' => 'Hidden Draft Frame',
            'slug' => 'hidden-draft',
            'frame_url' => '/storage/frames/graduation-2026.png',
            'status' => 'draft',
            'visibility' => 'public',
        ]);

        $pro = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $cat->id,
            'title' => 'PRO Frame',
            'slug' => 'pro-frame',
            'frame_url' => '/storage/frames/graduation-2026.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_premium' => true,
            'price' => 50,
        ]);

        $pinned = Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $cat->id,
            'title' => 'Pinned Frame',
            'slug' => 'pinned-frame',
            'frame_url' => '/storage/frames/graduation-2026.png',
            'status' => 'published',
            'visibility' => 'public',
            'is_pinned' => true,
        ]);

        // 1. Hybrid mode (default): manual first, then auto pinned/PRO without duplicating victory-frame
        PlatformSetting::set('hero_slider_mode', 'hybrid', 'string');
        PlatformSetting::set('hero_slider_auto_source', 'pinned_latest', 'string');
        PlatformSetting::set('hero_slider_auto_limit', 3, 'integer');
        PlatformSetting::set('hero_slider_auto_include_pro', true, 'boolean');

        $this->get('/')->assertStatus(200)->assertInertia(fn ($page) => $page
            ->has('heroSlides', 3)
            ->where('heroSlides.0.id', $manual->id)
            ->where('heroSlides.0.is_auto', false)
            ->where('heroSlides.1.cta_link', '/campaigns/'.$pinned->slug)
            ->where('heroSlides.1.is_auto', true)
            ->where('heroSlides.2.cta_link', '/campaigns/'.$pro->slug)
        );

        // 2. Auto mode excluding PRO frames -> only published free frames appear
        PlatformSetting::set('hero_slider_mode', 'auto', 'string');
        PlatformSetting::set('hero_slider_auto_include_pro', false, 'boolean');

        $this->get('/')->assertStatus(200)->assertInertia(fn ($page) => $page
            ->has('heroSlides', 2)
            ->where('heroSlides.0.cta_link', '/campaigns/'.$pinned->slug)
            ->where('heroSlides.0.id', -1000 - $pinned->id)
        );

        // 3. Manual mode -> only manual slide
        PlatformSetting::set('hero_slider_mode', 'manual', 'string');
        $this->get('/')->assertStatus(200)->assertInertia(fn ($page) => $page
            ->has('heroSlides', 1)
            ->where('heroSlides.0.id', $manual->id)
        );
    }
}
