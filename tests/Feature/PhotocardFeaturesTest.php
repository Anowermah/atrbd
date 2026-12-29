<?php

namespace Tests\Feature;

use App\Models\AutomationLog;
use App\Models\Campaign;
use App\Models\CampaignFrame;
use App\Models\Category;
use App\Models\NewsCardTemplate;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\PortalAutomation;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Services\NewsArticleExtractorService;
use App\Services\NewsAutomationService;
use App\Services\PaymentGatewayManager;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PhotocardFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_news_card_directory_and_maker_render_successfully(): void
    {
        $this->get('/news-card')->assertStatus(200);
        $this->get('/news-card/maker')->assertStatus(200);
        $this->get('/news-card/video')->assertStatus(200);
        $this->get('/news-card/api-docs')->assertStatus(200);

        $this->assertGreaterThan(0, NewsCardTemplate::count());
    }

    public function test_news_article_extractor_parses_html_and_blocks_private_urls(): void
    {
        $extractor = app(NewsArticleExtractorService::class);

        $this->assertFalse($extractor->isPublicHttpUrl('http://127.0.0.1/secret'));
        $this->assertFalse($extractor->isPublicHttpUrl('http://192.168.1.1/admin'));
        $this->assertFalse($extractor->isPublicHttpUrl('file:///etc/passwd'));

        $parsed = $extractor->parseHtml(
            '<html><head><meta property="og:title" content="সংবাদ শিরোনাম"><meta property="og:description" content="বিস্তারিত বিবরণ"><meta property="og:site_name" content="Daily Test"><meta property="og:image" content="/uploads/hero.jpg"></head><body></body></html>',
            'https://example.com/news/1'
        );

        $this->assertTrue($parsed['success']);
        $this->assertSame('সংবাদ শিরোনাম', $parsed['title']);
        $this->assertSame('Daily Test', $parsed['site_name']);
        $this->assertSame(['https://example.com/uploads/hero.jpg'], $parsed['images']);
    }

    public function test_guest_news_card_quota_allows_two_and_blocks_third(): void
    {
        $tpl = NewsCardTemplate::create([
            'name' => 'Classic',
            'slug' => 'classic-test',
            'category' => 'general',
            'style_key' => 'classic_paper',
        ]);

        $payload = [
            'template_id' => $tpl->id,
            'headline' => 'টেস্ট শিরোনাম',
        ];

        $this->postJson('/api/news-card/save', $payload)->assertStatus(200)->assertJsonPath('guest_used', 1);
        $this->postJson('/api/news-card/save', $payload)->assertStatus(200)->assertJsonPath('guest_used', 2);
        $this->postJson('/api/news-card/save', $payload)->assertStatus(403)->assertJsonPath('quota_exceeded', true);
    }

    public function test_news_card_zip_download_returns_zip_archive(): void
    {
        $tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

        $response = $this->post('/api/news-card/download-zip', [
            'cards' => [
                ['filename' => 'card1.png', 'data_url' => $tinyPng],
                ['filename' => 'card2.png', 'data_url' => $tinyPng],
            ],
        ]);

        $response->assertStatus(200);
        $this->assertStringContainsString('atrbd-news-cards.zip', (string) $response->headers->get('content-disposition'));
    }

    public function test_daily_card_page_and_64_district_api_work(): void
    {
        $this->get('/daily-card')->assertStatus(200);

        $resp = $this->getJson('/api/daily-card/data?district=chattogram&day=tomorrow');
        $resp->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('bundle.district.slug', 'chattogram')
            ->assertJsonStructure([
                'bundle' => [
                    'dates' => ['english_bn', 'bangla', 'hijri', 'weekday_bn'],
                    'prayerTimes' => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'],
                    'weather' => ['temp_c', 'condition_bn'],
                    'divisionWeather',
                    'history' => ['year', 'text'],
                ],
            ]);
    }

    public function test_pricing_sandbox_payment_activates_subscription(): void
    {
        PlatformSetting::set('payment_sandbox_mode', true, 'boolean');

        $user = User::factory()->create();
        $this->get('/pricing')->assertStatus(200);

        $plan = SubscriptionPlan::where('slug', 'pro-monthly')->firstOrFail();

        $this->actingAs($user)
            ->post('/checkout', [
                'item_type' => 'plan',
                'item_id' => $plan->id,
                'gateway' => 'bkash',
            ])
            ->assertRedirect();

        $tx = PaymentTransaction::where('user_id', $user->id)->firstOrFail();
        $this->assertSame('pending', $tx->status);
        $sandboxToken = app(PaymentGatewayManager::class)->makeSandboxToken($tx);

        $this->actingAs($user)
            ->post('/payments/callback/bkash', [
                'tx' => $tx->transaction_id,
                'result' => 'success',
                'sandbox_token' => $sandboxToken,
            ])
            ->assertRedirect(route('pricing'));

        $this->assertDatabaseHas('payment_transactions', [
            'id' => $tx->id,
            'status' => 'paid',
        ]);
        $this->assertDatabaseHas('user_subscriptions', [
            'user_id' => $user->id,
            'subscription_plan_id' => $plan->id,
            'status' => 'active',
        ]);
    }

    public function test_resources_creators_polls_and_tutorials_pages_work(): void
    {
        $this->get('/design-resources')->assertStatus(200);
        $this->get('/creators')->assertStatus(200);
        $this->get('/polls')->assertStatus(200);
        $this->get('/tutorials')->assertStatus(200);

        $poll = Poll::firstOrFail();
        $before = $poll->total_votes;

        $this->postJson("/polls/{$poll->id}/vote", ['option_index' => 0])
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('poll.total_votes', $before + 1);

        // Duplicate vote from same user/IP is blocked
        $this->postJson("/polls/{$poll->id}/vote", ['option_index' => 1])
            ->assertStatus(409);
    }

    public function test_bangladesh_utility_tools_routes_render_successfully(): void
    {
        $routes = [
            '/tools',
            '/tools/age-calculator',
            '/tools/taka-in-words',
            '/tools/land-calculator',
            '/tools/gpa-calculator',
            '/tools/zakat-calculator',
            '/namaz-time',
            '/ramadan',
            '/calendar',
            '/holidays',
            '/kobe',
            '/tour',
            '/exam-routine',
        ];

        foreach ($routes as $url) {
            $this->get($url)->assertStatus(200);
        }
    }

    public function test_news_pilot_webhook_and_sensitive_topic_detector(): void
    {
        $user = User::factory()->create();
        $portal = PortalAutomation::create([
            'user_id' => $user->id,
            'name' => 'Demo Portal',
            'site_url' => 'https://example.com',
            'feed_type' => 'webhook',
            'api_key' => 'ff_test_secret_key_123',
            'is_active' => true,
        ]);

        $this->postJson('/api/v1/news-card/webhook', [
            'title' => 'ব্রেকিং নিউজ ওয়েবহুক টেস্ট',
            'url' => 'https://example.com/post/1',
        ], ['X-API-Key' => 'ff_test_secret_key_123'])
            ->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('automation_logs', [
            'portal_automation_id' => $portal->id,
            'article_url' => 'https://example.com/post/1',
        ]);

        $automation = app(NewsAutomationService::class);
        $this->assertNotNull($automation->detectSensitiveTopic('নির্বাচন ফলাফল ঘোষণা', 'ভোট গণনা চলছে'));
        $this->assertNull($automation->detectSensitiveTopic('প্রযুক্তি মেলা শুরু', 'ঢাকায় নতুন সফটওয়্যার প্রদর্শনী'));
    }

    public function test_admin_photocard_hub_is_protected_and_accessible_to_admin(): void
    {
        $user = User::factory()->create(['role' => 'user']);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($user)->get('/admin/photocard-hub')->assertStatus(403);
        $this->actingAs($admin)->get('/admin/photocard-hub')->assertStatus(200);
    }

    public function test_bulk_studio_renders_with_published_campaign_and_frames(): void
    {
        $creator = User::factory()->create(['role' => 'creator']);
        $category = Category::create(['name' => 'General', 'slug' => 'general', 'order' => 1]);
        $campaign = Campaign::create([
            'creator_id' => $creator->id,
            'category_id' => $category->id,
            'title' => 'Certificate Template',
            'slug' => 'certificate-template',
            'frame_url' => '/images/cert.png',
            'status' => 'published',
            'visibility' => 'public',
        ]);
        CampaignFrame::create([
            'campaign_id' => $campaign->id,
            'label' => 'Primary',
            'frame_url' => '/images/cert-primary.png',
        ]);

        $this->get('/bulk-studio')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Tools/BulkStudio')
                ->has('frames', 1)
                ->where('frames.0.frame_url', '/images/cert-primary.png')
            );
    }

    public function test_webhook_guards_empty_key_supports_test_ping_and_portal_uses_atr_prefix(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post('/news-card/automation/portals', [
            'name' => 'My News',
            'site_url' => 'https://mynews.example.com',
            'feed_type' => 'wordpress',
            'auto_post_fb' => false,
            'first_comment_link' => true,
        ])->assertRedirect();

        $portal = PortalAutomation::where('user_id', $user->id)->firstOrFail();
        $this->assertStringStartsWith('atr_', $portal->api_key);

        // Missing/empty API key immediately returns 401
        $this->postJson('/api/v1/news-card/webhook', [
            'title' => 'No Key',
            'url' => 'https://example.com/1',
        ])->assertStatus(401)->assertJsonPath('success', false);

        // Connection test ping succeeds with zero log side effects
        $logCountBefore = AutomationLog::count();
        $this->postJson('/api/v1/news-card/webhook', [
            'test' => true,
        ], ['X-API-Key' => $portal->api_key])
            ->assertOk()
            ->assertJson([
                'success' => true,
                'test' => true,
                'portal_name' => 'My News',
            ]);
        $this->assertSame($logCountBefore, AutomationLog::count());

        // API docs expose live webhook URL & WP plugin flag
        $this->actingAs($user)
            ->get('/news-card/api-docs')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('NewsCard/ApiDocs')
                ->where('hasPortalKey', true)
                ->where('wpPluginEnabled', true)
            );
    }

    public function test_wordpress_plugin_zip_contains_valid_v11_gutenberg_safe_php(): void
    {
        $user = User::factory()->create();
        PortalAutomation::create([
            'user_id' => $user->id,
            'name' => 'WP News',
            'site_url' => 'https://wp.example.com',
            'feed_type' => 'wordpress',
            'api_key' => 'atr_wp_key_test_999',
            'is_active' => true,
        ]);

        $response = $this->actingAs($user)->get('/news-card/wordpress-plugin/download');
        $response->assertOk();

        $file = $response->getFile();
        $zip = new \ZipArchive;
        $this->assertTrue($zip->open($file->getPathname()) === true);
        $php = $zip->getFromName('atrbd-auto-photocard/atrbd-auto-photocard.php');
        $zip->close();

        $this->assertIsString($php);
        $this->assertStringContainsString('Version: 1.1.0', $php);
        $this->assertStringContainsString('wp_after_insert_post', $php);
        $this->assertStringContainsString('sanitize_callback', $php);
        $this->assertStringContainsString('atrbd_test_nonce', $php);
        $this->assertStringContainsString('atr_wp_key_test_999', $php);

        $tmpPhp = sys_get_temp_dir().DIRECTORY_SEPARATOR.'atrbd_wp_lint_'.uniqid().'.php';
        file_put_contents($tmpPhp, $php);
        exec(escapeshellarg(PHP_BINARY).' -d auto_prepend_file= -l '.escapeshellarg($tmpPhp), $out, $exitCode);
        @unlink($tmpPhp);
        $this->assertSame(0, $exitCode, implode("\n", $out));
    }
}
