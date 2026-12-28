<?php

namespace Tests\Feature;

use App\Http\Controllers\SitemapController;
use App\Models\Campaign;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\SeoMetaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class SecuritySeoAuditTest extends TestCase
{
    use RefreshDatabase;

    public function test_security_headers_allow_same_origin_mic_and_harden_coop(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
        $this->assertSame('SAMEORIGIN', $response->headers->get('X-Frame-Options'));
        $this->assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        $this->assertSame('none', $response->headers->get('X-Permitted-Cross-Domain-Policies'));
        $this->assertSame('same-origin-allow-popups', $response->headers->get('Cross-Origin-Opener-Policy'));
        $this->assertStringContainsString('microphone=(self)', (string) $response->headers->get('Permissions-Policy'));
    }

    public function test_seo_sitemap_and_meta_cover_new_tools_and_block_phone_and_auth_paths(): void
    {
        Cache::flush();
        SitemapController::clearCache();

        $xml = $this->get('/sitemap.xml')->assertStatus(200)->getContent();
        $this->assertStringContainsString('/ai-voice', (string) $xml);
        $this->assertStringContainsString('/checker', (string) $xml);
        $this->assertStringContainsString('/bots', (string) $xml);

        $seo = app(SeoMetaService::class);
        $voiceMeta = $seo->resolve(Request::create('/ai-voice'), ['component' => 'Tools/AiVoiceStudio', 'props' => []]);
        $this->assertStringContainsString('AI ভয়েস স্টুডিও', $voiceMeta['title']);
        $this->assertStringStartsWith('index, follow', $voiceMeta['robots']);

        $checkerMeta = $seo->resolve(Request::create('/checker'), ['component' => 'Tools/SiteChecker', 'props' => []]);
        $this->assertStringContainsString('নিউজ সাইট চেকার', $checkerMeta['title']);

        $botsMeta = $seo->resolve(Request::create('/bots'), ['component' => 'Tools/BotStudio', 'props' => []]);
        $this->assertStringContainsString('বট স্টুডিও', $botsMeta['title']);

        $phoneMeta = $seo->resolve(Request::create('/phone/verify'), ['component' => 'Auth/PhoneVerify', 'props' => []]);
        $this->assertSame('noindex, nofollow', $phoneMeta['robots']);

        $authMeta = $seo->resolve(Request::create('/auth/google/callback'), ['component' => 'Auth/Login', 'props' => []]);
        $this->assertSame('noindex, nofollow', $authMeta['robots']);
    }

    public function test_updating_general_settings_preserves_all_blank_sensitive_secrets(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        PlatformSetting::set('meta_app_secret', 'meta-secret-live', 'string');
        PlatformSetting::set('linkedin_client_secret', 'li-secret-live', 'string');
        PlatformSetting::set('cron_secret_token', 'cron-token-live', 'string');
        PlatformSetting::set('bkash_app_secret', 'bkash-secret-live', 'string');

        $this->actingAs($superAdmin)
            ->post('/admin/settings', [
                'site_name' => 'ATRBD',
                'meta_app_secret' => '',
                'linkedin_client_secret' => '',
                'cron_secret_token' => '',
                'bkash_app_secret' => '',
            ])
            ->assertSessionHas('success');

        $this->assertSame('meta-secret-live', PlatformSetting::get('meta_app_secret'));
        $this->assertSame('li-secret-live', PlatformSetting::get('linkedin_client_secret'));
        $this->assertSame('cron-token-live', PlatformSetting::get('cron_secret_token'));
        $this->assertSame('bkash-secret-live', PlatformSetting::get('bkash_app_secret'));
    }

    public function test_homepage_payload_hides_creator_pii_and_admin_ziggy_routes(): void
    {
        $creator = User::factory()->create([
            'email' => 'secret-creator@example.com',
            'phone' => '01712345678',
            'wallet_balance' => 9999.50,
            'role' => 'super_admin',
        ]);
        $cat = Category::create(['name' => 'Privacy Test', 'slug' => 'privacy-test-cat']);
        Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $cat->id,
            'title' => 'Public Frame Safe',
            'slug' => 'public-frame-safe',
            'frame_url' => '/storage/frames/test.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);

        $resp = $this->get('/')->assertStatus(200);
        $html = (string) $resp->getContent();

        $this->assertStringNotContainsString('secret-creator@example.com', $html);
        $this->assertStringNotContainsString('01712345678', $html);
        $this->assertStringNotContainsString('9999.5', $html);
        $this->assertStringNotContainsString('admin.copilot.ask', $html);
        $this->assertStringNotContainsString('admin.finance.settings', $html);
        $this->assertStringContainsString('password.request', $html);
        $this->assertStringContainsString('password.email', $html);
        $this->assertStringContainsString('password.store', $html);
        $this->assertStringContainsString('password.confirm', $html);
        $this->assertStringContainsString('verification.send', $html);
        $this->assertStringContainsString('profile.update', $html);
        $this->assertArrayNotHasKey('promo_calendar_plan', PlatformSetting::publicKeyMap());
        $this->assertArrayNotHasKey('home_sections_config', PlatformSetting::publicKeyMap());
    }
}
