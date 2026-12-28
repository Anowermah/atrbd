<?php

namespace Tests\Feature;

use App\Http\Controllers\MediaThumbnailController;
use App\Models\Campaign;
use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PerformanceOptimizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_media_thumb_blocks_traversal_and_kyc_and_generates_webp(): void
    {
        $this->get('/media/thumb?src=/storage/frames/../../.env&w=480')->assertStatus(404);
        $this->get('/media/thumb?src=/storage/kyc/secret.png&w=480')->assertStatus(404);
        $this->get('/media/thumb?src=https://evil.example/a.png&w=480')->assertStatus(404);

        // Create a temporary >60KB PNG inside storage/app/public/frames
        $rel = 'frames/perf_test_'.uniqid().'.png';
        $full = storage_path('app/public/'.$rel);
        $pub = public_path('storage/'.$rel);
        @mkdir(dirname($full), 0755, true);

        $img = imagecreatetruecolor(1200, 1200);
        for ($y = 0; $y < 1200; $y += 4) {
            $col = imagecolorallocate($img, ($y * 3) % 255, ($y * 5) % 255, ($y * 7) % 255);
            imagefilledrectangle($img, 0, $y, 1200, $y + 3, $col);
        }
        imagepng($img, $full, 0);
        imagedestroy($img);

        $thumbUrl = null;
        try {
            $rawUrl = '/storage/'.$rel;
            $resolved = MediaThumbnailController::url($rawUrl, 480);
            $this->assertNotNull($resolved);
            $this->assertStringStartsWith('/media/thumb?', $resolved);

            $resp = $this->get($resolved);
            $resp->assertStatus(200);
            $this->assertStringContainsString('image/webp', (string) $resp->headers->get('Content-Type'));

            // Second lookup returns direct static /storage/thumbs/*.webp URL (zero PHP overhead!)
            $thumbUrl = MediaThumbnailController::url($rawUrl, 480);
            $this->assertStringStartsWith('/storage/thumbs/', (string) $thumbUrl);
            $this->assertStringEndsWith('.webp', (string) $thumbUrl);
        } finally {
            @unlink($full);
            @unlink($pub);
            if ($thumbUrl && str_starts_with($thumbUrl, '/storage/thumbs/')) {
                $tFile = basename($thumbUrl);
                @unlink(storage_path('app/public/thumbs/'.$tFile));
                @unlink(public_path('storage/thumbs/'.$tFile));
            }
        }
    }

    public function test_homepage_attaches_thumb_url_and_renders_attractive_nonblocking_loader(): void
    {
        $user = User::factory()->create();
        $cat = Category::create(['name' => 'Events', 'slug' => 'events', 'icon' => 'Flag']);
        Campaign::create([
            'creator_id' => $user->id,
            'category_id' => $cat->id,
            'title' => 'Fast Frame',
            'slug' => 'fast-frame',
            'frame_url' => '/storage/frames/bangladesh-independence.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $res = $this->get('/');
        $res->assertStatus(200);
        $html = (string) $res->getContent();

        $this->assertStringContainsString('id="initial-page-loader"', $html);
        $this->assertStringContainsString('atrbdSpin', $html);
        $this->assertStringContainsString('atrbdBar', $html);
        $this->assertStringContainsString('pointer-events:none', $html);
        $this->assertStringContainsString('লোড হচ্ছে', $html);

        $res->assertInertia(fn ($page) => $page->has('recentCampaigns.0.thumb_url'));
    }
}
