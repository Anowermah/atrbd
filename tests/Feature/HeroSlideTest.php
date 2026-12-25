<?php

namespace Tests\Feature;

use App\Models\HeroSlide;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HeroSlideTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_page_receives_active_hero_slides(): void
    {
        HeroSlide::create([
            'title' => 'Independence Day 2026',
            'title_bn' => 'স্বাধীনতা দিবস ২০২৬',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'is_active' => true,
        ]);

        HeroSlide::create([
            'title' => 'Expired Slide',
            'image_url' => '/storage/frames/test.png',
            'is_active' => false,
        ]);

        $response = $this->get('/');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page->component('Home')
            ->has('heroSlides', 1)
        );
    }

    public function test_admin_can_view_settings_with_hero_slides(): void
    {
        $admin = User::factory()->create([
            'role' => 'super_admin',
        ]);

        HeroSlide::create([
            'title' => 'Victory Day Slide',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin)->get('/admin/settings');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page->component('Admin/Settings')
            ->has('heroSlides')
        );
    }

    public function test_admin_can_store_hero_slide(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $response = $this->actingAs($admin)->post('/admin/hero-slides', [
            'title' => 'New Year Celebration',
            'title_bn' => 'নতুন বছরের উৎসব',
            'subtitle' => 'Ring in the new year with custom frames.',
            'subtitle_bn' => 'নতুন বছরের শুভেচ্ছা ফ্রেম তৈরি করুন।',
            'badge_text' => 'New Year 2027',
            'badge_text_bn' => 'নতুন বছর ২০২৭',
            'image_url' => '/storage/frames/eid-mubarak.png',
            'cta_text' => 'Get Frame',
            'cta_link' => '/explore',
            'theme_gradient' => 'amber',
            'is_active' => true,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('hero_slides', [
            'title' => 'New Year Celebration',
            'theme_gradient' => 'amber',
            'is_active' => 1,
        ]);
    }

    public function test_admin_can_store_hero_slide_with_formdata_string_boolean_and_empty_dates(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $response = $this->actingAs($admin)->post('/admin/hero-slides', [
            'title' => 'FormData Spring Fest',
            'title_bn' => 'বসন্ত উৎসব ২০২৬',
            'image_url' => '/storage/frames/test.png',
            'is_active' => 'true', // string from FormData
            'start_date' => '',
            'end_date' => '',
            'order' => '1',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('hero_slides', [
            'title' => 'FormData Spring Fest',
            'is_active' => 1,
            'start_date' => null,
            'end_date' => null,
        ]);

        // Verify it is returned by HeroSlide::active()
        $activeSlides = HeroSlide::active()->get();
        $this->assertTrue($activeSlides->contains('title', 'FormData Spring Fest'));
    }

    public function test_admin_can_update_hero_slide(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $slide = HeroSlide::create([
            'title' => 'Old Title',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin)->post("/admin/hero-slides/{$slide->id}", [
            'title' => 'Updated Super Event',
            'title_bn' => 'আপডেটেড মেগা ইভেন্ট',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'is_active' => false,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('hero_slides', [
            'id' => $slide->id,
            'title' => 'Updated Super Event',
            'is_active' => 0,
        ]);
    }

    public function test_admin_can_toggle_hero_slide(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $slide = HeroSlide::create([
            'title' => 'Toggle Slide',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin)->post("/admin/hero-slides/{$slide->id}/toggle");
        $response->assertRedirect();

        $slide->refresh();
        $this->assertFalse($slide->is_active);
    }

    public function test_admin_can_delete_hero_slide(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        $slide = HeroSlide::create([
            'title' => 'Slide to delete',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin)->delete("/admin/hero-slides/{$slide->id}");
        $response->assertRedirect();

        $this->assertDatabaseMissing('hero_slides', ['id' => $slide->id]);
    }

    public function test_non_admin_cannot_manage_hero_slides(): void
    {
        $user = User::factory()->create(['role' => 'user']);

        $response = $this->actingAs($user)->post('/admin/hero-slides', [
            'title' => 'Unauthorized Slide',
            'image_url' => '/test.png',
        ]);

        $response->assertStatus(403);
    }
}
