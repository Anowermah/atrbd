<?php

namespace Tests\Feature;

use App\Models\HeroSlide;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class HeroSlideHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_slides_auto_increment_order_reject_unsafe_urls_and_clear_nullable_fields(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);

        // Reject javascript: CTA URLs
        $bad = $this->actingAs($admin)->post('/admin/hero-slides', [
            'title' => 'Unsafe Slide',
            'cta_link' => 'javascript:alert(1)',
        ]);
        $bad->assertSessionHasErrors('cta_link');

        // First slide gets order 1, second slide automatically gets order 2
        $this->actingAs($admin)->post('/admin/hero-slides', [
            'title' => 'Slide One',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'secondary_image_url' => '/storage/frames/graduation-2026.png',
            'cta_link' => '/explore',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-31',
            'is_active' => '1',
        ])->assertRedirect();

        $this->actingAs($admin)->post('/admin/hero-slides', [
            'title' => 'Slide Two',
            'image_url' => '/storage/frames/graduation-2026.png',
            'cta_link' => 'https://atrbd.com/explore',
            'is_active' => '1',
        ])->assertRedirect();

        $s1 = HeroSlide::where('title', 'Slide One')->firstOrFail();
        $s2 = HeroSlide::where('title', 'Slide Two')->firstOrFail();
        $this->assertSame(1, $s1->order);
        $this->assertSame(2, $s2->order);

        // Updating with empty strings clears start_date, end_date, and secondary_image_url
        $this->actingAs($admin)->post("/admin/hero-slides/{$s1->id}", [
            'title' => 'Slide One Updated',
            'image_url' => '/storage/frames/bangladesh-independence.png',
            'secondary_image_url' => '',
            'start_date' => '',
            'end_date' => '',
            'cta_link' => '/explore',
            'is_active' => '1',
        ])->assertRedirect();

        $s1->refresh();
        $this->assertNull($s1->secondary_image_url);
        $this->assertNull($s1->start_date);
        $this->assertNull($s1->end_date);

        // Reorder validates input & updates order + clears homepage cache
        Cache::put('home:payload:v1', ['stale' => true], 60);
        $this->actingAs($admin)->post('/admin/hero-slides/reorder', [
            'orders' => [
                $s1->id => 2,
                $s2->id => 1,
            ],
        ])->assertRedirect();
        $this->assertFalse(Cache::has('home:payload:v1'));
        $this->assertSame(1, $s2->fresh()->order);
        $this->assertSame(2, $s1->fresh()->order);

        // Homepage includes thumb_url & secondary_thumb_url keys on heroSlides
        $this->get('/')->assertStatus(200)->assertInertia(fn ($page) => $page
            ->has('heroSlides', 2)
            ->has('heroSlides.0.thumb_url')
            ->has('heroSlides.0.secondary_thumb_url')
        );
    }

    public function test_destroy_hero_slide_cleans_only_hero_slides_uploaded_files(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $dir = storage_path('app/public/hero_slides');
        @mkdir($dir, 0755, true);
        $tempFile = $dir.'/test_cleanup_'.uniqid().'.png';
        file_put_contents($tempFile, 'dummy');

        $slide = HeroSlide::create([
            'title' => 'Temp Slide',
            'image_url' => '/storage/hero_slides/'.basename($tempFile),
            'is_active' => true,
            'order' => 1,
        ]);

        $this->actingAs($admin)->delete("/admin/hero-slides/{$slide->id}")->assertRedirect();
        $this->assertDatabaseMissing('hero_slides', ['id' => $slide->id]);
        $this->assertFileDoesNotExist($tempFile);
    }
}
