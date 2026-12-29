<?php

use App\Http\Controllers\AdminAccessController;
use App\Http\Controllers\AdminAiController;
use App\Http\Controllers\AdminAiVoiceController;
use App\Http\Controllers\AdminBotController;
use App\Http\Controllers\AdminBulkStudioController;
use App\Http\Controllers\AdminCommunityFeedController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AdminCopilotController;
use App\Http\Controllers\AdminFinanceController;
use App\Http\Controllers\AdminGrowthController;
use App\Http\Controllers\AdminInviteController;
use App\Http\Controllers\AdminMailController;
use App\Http\Controllers\AdminNewsMonitorController;
use App\Http\Controllers\AdminNotificationController;
use App\Http\Controllers\AdminPhotocardHubController;
use App\Http\Controllers\AdminSiteCheckerController;
use App\Http\Controllers\AdminSmsController;
use App\Http\Controllers\AdminSocialAutomationController;
use App\Http\Controllers\AdminSupportController;
use App\Http\Controllers\AdminSystemLogController;
use App\Http\Controllers\AdvertisementController;
use App\Http\Controllers\AiStudioController;
use App\Http\Controllers\AiVoiceController;
use App\Http\Controllers\Auth\TwoFactorController;
use App\Http\Controllers\BackgroundRemoverController;
use App\Http\Controllers\BotHubController;
use App\Http\Controllers\BotWebhookController;
use App\Http\Controllers\BulkStudioController;
use App\Http\Controllers\CampaignController;
use App\Http\Controllers\CommunityHubController;
use App\Http\Controllers\CreatorApplicationController;
use App\Http\Controllers\CreatorStudioController;
use App\Http\Controllers\DailyCardController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GamificationController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MediaThumbnailController;
use App\Http\Controllers\NewsAutomationController;
use App\Http\Controllers\NewsCardController;
use App\Http\Controllers\NewsMonitorController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PhoneVerificationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicProfileController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\SiteCheckerController;
use App\Http\Controllers\SitemapController;
use App\Http\Controllers\SocialAutomationController;
use App\Http\Controllers\StaticPageController;
use App\Http\Controllers\SupportTicketController;
use App\Http\Controllers\UtilityToolsController;
use App\Models\Campaign;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Public Pages
Route::get('/', [HomeController::class, 'index'])->name('home');

// Newsroom Live Monitor & Bulk Certificate/ID/Frame Studio
Route::get('/monitor', [NewsMonitorController::class, 'index'])->name('news-monitor.index');
Route::get('/monitor/feed', [NewsMonitorController::class, 'feed'])->middleware('throttle:30,1')->name('news-monitor.feed');
Route::get('/bulk-studio', [BulkStudioController::class, 'index'])->name('bulk-studio.index');
Route::get('/explore', [CampaignController::class, 'index'])->name('campaigns.explore');
Route::get('/trending', [CampaignController::class, 'trending'])->name('campaigns.trending');
Route::get('/categories', [CampaignController::class, 'categories'])->name('campaigns.categories');
Route::get('/how-it-works', [StaticPageController::class, 'howItWorks'])->name('how-it-works');
Route::get('/ai-studio', [AiStudioController::class, 'index'])->name('ai.studio');
Route::get('/api/search/global', [SearchController::class, 'global'])->name('api.search.global')->middleware('throttle:60,1');
Route::get('/media/thumb', [MediaThumbnailController::class, 'show'])->name('media.thumb');
Route::post('/api/ai/search', [AiStudioController::class, 'search'])->name('api.ai.search')->middleware('throttle:60,1');
Route::post('/api/ai/chat', [AiStudioController::class, 'chat'])->name('api.ai.chat')->middleware('throttle:60,1');
Route::post('/api/ai/chat/stream', [AiStudioController::class, 'chatStream'])->name('api.ai.chat.stream')->middleware('throttle:60,1');
Route::post('/api/ai/caption', [AiStudioController::class, 'generateCaption'])->name('api.ai.caption')->middleware('throttle:30,1');
Route::post('/api/ai/headline', [AiStudioController::class, 'generateHeadline'])->name('api.ai.headline')->middleware('throttle:30,1');
Route::post('/api/ai/poster', [AiStudioController::class, 'generatePoster'])->name('api.ai.poster')->middleware('throttle:30,1');
Route::post('/api/ai/backdrop', [AiStudioController::class, 'generateBackdrop'])->name('api.ai.backdrop')->middleware('throttle:20,1');
Route::post('/api/ai/feedback', [AiStudioController::class, 'submitFeedback'])->name('api.ai.feedback')->middleware('throttle:60,1');
Route::post('/api/ai/campaign-copilot', [AiStudioController::class, 'campaignCopilot'])->name('api.ai.campaign-copilot')->middleware(['auth', 'throttle:25,1']);

// Standalone AI Background Remover Tool & Studio
Route::get('/remove-bg', [BackgroundRemoverController::class, 'index'])->name('tools.bg-remover');
Route::get('/tools/bg-remover', fn () => redirect()->route('tools.bg-remover', [], 301));
Route::get('/api/tools/frames-search', [BackgroundRemoverController::class, 'searchFrames'])->name('api.tools.frames-search')->middleware('throttle:60,1');
Route::post('/background-remover/cloud', [BackgroundRemoverController::class, 'cloudRemove'])->name('bg-remover.cloud')->middleware('throttle:20,1');

// News Photo Card Maker Suite
Route::get('/news-card', [NewsCardController::class, 'index'])->name('news-card.index');
Route::get('/news-card/maker', [NewsCardController::class, 'maker'])->name('news-card.maker');
Route::get('/news-card/templates', fn () => redirect()->route('news-card.index', [], 301));
Route::get('/news-card/video', [NewsAutomationController::class, 'videoMaker'])->name('news-card.video');
Route::post('/news-card/video/render-mp4', [NewsCardController::class, 'renderMp4Reel'])->name('news-card.video.render-mp4')->middleware('throttle:15,1');
Route::get('/news-card/wordpress-plugin/download', [NewsAutomationController::class, 'downloadWordPressPlugin'])->name('news-card.wp-plugin.download');
Route::get('/news-card/api-docs', [NewsAutomationController::class, 'apiDocs'])->name('news-card.api-docs');
Route::post('/api/news-card/fetch-url', [NewsCardController::class, 'fetchUrl'])->name('api.news-card.fetch-url')->middleware('throttle:30,1');
Route::get('/api/news-card/image-proxy', [NewsCardController::class, 'imageProxy'])->name('api.news-card.image-proxy')->middleware('throttle:60,1');
Route::post('/api/news-card/favorite', [NewsCardController::class, 'toggleFavorite'])->name('api.news-card.favorite');
Route::post('/api/news-card/save', [NewsCardController::class, 'storeCard'])->name('api.news-card.save')->middleware('throttle:40,1');
Route::post('/api/news-card/download-zip', [NewsCardController::class, 'downloadZip'])->name('api.news-card.download-zip')->middleware('throttle:20,1');
Route::post('/api/news-card/ai-script', [NewsAutomationController::class, 'generateAiScript'])->name('api.news-card.ai-script')->middleware('throttle:30,1');
Route::post('/api/news-card/ai-voice', [NewsAutomationController::class, 'generateAiVoice'])->middleware(['auth', 'throttle:25,1'])->name('api.news-card.ai-voice');
Route::post('/api/news-card/consume-reel', [NewsAutomationController::class, 'consumeReelQuota'])->middleware(['auth', 'throttle:30,1'])->name('api.news-card.consume-reel');
Route::post('/api/v1/news-card/webhook', [NewsAutomationController::class, 'webhookGenerate'])->name('api.news-card.webhook')->middleware('throttle:60,1');

Route::middleware(['auth'])->group(function () {
    Route::get('/news-card/setup', [NewsCardController::class, 'brandSetup'])->name('news-card.setup');
    Route::post('/news-card/brand', [NewsCardController::class, 'saveBrand'])->name('news-card.brand.save');
    Route::get('/news-card/my-cards', [NewsCardController::class, 'myCards'])->name('news-card.my-cards');
    Route::get('/news-card/automation', [NewsAutomationController::class, 'automation'])->name('news-card.automation');
    Route::post('/news-card/automation/portals', [NewsAutomationController::class, 'storePortal'])->name('news-card.automation.store');
    Route::post('/news-card/automation/portals/{id}/sync', [NewsAutomationController::class, 'syncPortal'])->whereNumber('id')->name('news-card.automation.sync');
    Route::get('/news-card/auto-news', [NewsAutomationController::class, 'autoNews'])->name('news-card.auto-news');
    Route::post('/news-card/auto-news/sources', [NewsAutomationController::class, 'storeSource'])->name('news-card.auto-news.source');
    Route::post('/news-card/auto-news/run', [NewsAutomationController::class, 'fetchAutoNews'])->name('news-card.auto-news.run');
    Route::post('/news-card/auto-news/drafts/{id}/status', [NewsAutomationController::class, 'updateDraftStatus'])->whereNumber('id')->name('news-card.auto-news.draft');
});

// 64-District Daily Ready Cards
Route::get('/daily-card', [DailyCardController::class, 'index'])->name('daily-card.index');
Route::get('/daily-card/auto-post', [DailyCardController::class, 'autoPost'])->name('daily-card.auto-post');
Route::post('/daily-card/auto-post', [DailyCardController::class, 'saveAutoPost'])->middleware('auth')->name('daily-card.auto-post.save');
Route::post('/daily-card/auto-post/test', [DailyCardController::class, 'testAutoPost'])->middleware('auth')->name('daily-card.auto-post.test');
Route::get('/api/daily-card/data', [DailyCardController::class, 'data'])->name('api.daily-card.data')->middleware('throttle:60,1');

// Pricing, Add-on Packs & Bangladeshi Payment Gateways
Route::get('/pricing', [PaymentController::class, 'pricing'])->name('pricing');
Route::post('/api/coupons/validate', [PaymentController::class, 'validateCoupon'])->name('api.coupons.validate')->middleware('throttle:30,1');
Route::get('/news-card/pricing', fn () => redirect()->route('pricing', [], 301));
Route::get('/news-card/buy-pack', [PaymentController::class, 'buyPack'])->name('news-card.buy-pack');
Route::middleware(['auth'])->group(function () {
    Route::get('/checkout', fn () => redirect()->route('pricing'));
    Route::post('/checkout', [PaymentController::class, 'checkout'])->name('checkout');
    Route::get('/payments/sandbox/{tx}', [PaymentController::class, 'sandboxCheckout'])->name('payments.sandbox');
    Route::get('/payments/manual/{tx}', [PaymentController::class, 'manualCheckout'])->name('payments.manual');
    Route::post('/payments/manual/{tx}', [PaymentController::class, 'submitManualTrx'])->name('payments.manual.submit');
    Route::get('/payments/invoice/{tx}', [PaymentController::class, 'invoice'])->name('payments.invoice');
});
Route::match(['get', 'post'], '/payments/callback/{gateway}', [PaymentController::class, 'callback'])->name('payments.callback');

// Design Resources Hub, Creators Leaderboard, Public Polls & Tutorial Videos
Route::get('/design-resources', [CommunityHubController::class, 'resources'])->name('resources.index');
Route::post('/design-resources', [CommunityHubController::class, 'storeResource'])->middleware('auth')->name('resources.store');
Route::get('/design-resources/{id}/download', [CommunityHubController::class, 'downloadResource'])->whereNumber('id')->name('resources.download');
Route::get('/design-resources/{slug}', [CommunityHubController::class, 'showResource'])->name('resources.show');
Route::get('/creators', [CommunityHubController::class, 'creators'])->name('creators.index');
Route::get('/@{username}', [PublicProfileController::class, 'show'])->where('username', '[^/]+')->name('profile.public');
Route::get('/u/{userId}', [PublicProfileController::class, 'showById'])->whereNumber('userId')->name('profile.public.id');
Route::get('/admin/invite/{token}', [AdminInviteController::class, 'show'])->where('token', '[A-Za-z0-9]{20,80}')->name('admin.invites.show');
Route::post('/admin/invite/{token}/accept', [AdminInviteController::class, 'accept'])->where('token', '[A-Za-z0-9]{20,80}')->middleware('auth')->name('admin.invites.accept');
Route::get('/two-factor-challenge', [TwoFactorController::class, 'showChallenge'])->name('two-factor.challenge');
Route::post('/two-factor-challenge', [TwoFactorController::class, 'verifyChallenge'])->middleware('throttle:10,1')->name('two-factor.verify');
Route::post('/two-factor-challenge/resend', [TwoFactorController::class, 'resend'])->middleware('throttle:3,1')->name('two-factor.resend');
Route::post('/creators/{creatorId}/follow', [CommunityHubController::class, 'toggleFollow'])->whereNumber('creatorId')->middleware('auth')->name('creators.follow');
Route::get('/polls', [CommunityHubController::class, 'polls'])->name('polls.index');
Route::post('/polls/{id}/vote', [CommunityHubController::class, 'votePoll'])->whereNumber('id')->name('polls.vote')->middleware('throttle:30,1');
Route::get('/tutorials', [CommunityHubController::class, 'tutorials'])->name('tutorials.index');

// 12 Bangladesh Utility Tools
Route::get('/tools', [UtilityToolsController::class, 'index'])->name('tools.index');
Route::get('/tools/{slug}', [UtilityToolsController::class, 'show'])->name('tools.show');
Route::get('/namaz-time', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'namaz-time'))->name('tools.namaz-time');
Route::get('/ramadan', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'ramadan'))->name('tools.ramadan');
Route::get('/calendar', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'calendar'))->name('tools.calendar');
Route::get('/holidays', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'holidays'))->name('tools.holidays');
Route::get('/kobe', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'kobe'))->name('tools.kobe');
Route::get('/tour', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'tour'))->name('tools.tour');
Route::get('/exam-routine', fn (Request $r) => app(UtilityToolsController::class)->show($r, 'exam-routine'))->name('tools.exam-routine');

// Campaign Create, Edit & Update (Requires Auth — static /create MUST come before /{slug})
Route::middleware(['auth'])->group(function () {
    Route::get('/campaigns/create', [CampaignController::class, 'create'])->name('campaigns.create');
    Route::post('/campaigns', [CampaignController::class, 'store'])->name('campaigns.store');
    Route::get('/campaigns/{id}/edit', [CampaignController::class, 'edit'])->name('campaigns.edit');
    Route::post('/campaigns/{id}', [CampaignController::class, 'update'])->name('campaigns.update');
    Route::post('/campaigns/{id}/duplicate', [CampaignController::class, 'duplicate'])->name('campaigns.duplicate');
});

// Campaign Details & Interactive Photo Editor
Route::get('/campaigns/{slug}', [CampaignController::class, 'show'])->name('campaigns.show');
Route::get('/campaigns/{slug}/editor', [CampaignController::class, 'editor'])->name('campaigns.editor');
Route::get('/campaigns/{slug}/og-image', [CampaignController::class, 'ogImage'])->name('campaigns.og-image');

// Clean SEO Category Landing Pages
Route::get('/categories/{slug}', [CampaignController::class, 'category'])->name('categories.show');
Route::get('/categories/{slug}/og-image', [CampaignController::class, 'categoryOgImage'])->name('categories.og-image');

// Aliases & permanent 301 redirects
Route::get('/campaign/{slug}', fn ($slug) => redirect()->route('campaigns.show', ['slug' => $slug], 301));
Route::get('/campaign/{slug}/editor', fn ($slug) => redirect()->route('campaigns.editor', ['slug' => $slug], 301));
Route::get('/campaign/{slug}/edit', function ($slug) {
    $campaign = Campaign::where('slug', $slug)->first();
    if ($campaign) {
        return redirect()->route('campaigns.edit', ['id' => $campaign->id], 301);
    }

    return redirect()->route('campaigns.edit', ['id' => $slug], 301);
});
Route::get('/campaign/{slug}/og-image', fn ($slug) => redirect()->route('campaigns.og-image', ['slug' => $slug], 301));
Route::get('/category/{slug}', fn ($slug) => redirect()->route('categories.show', ['slug' => $slug], 301));
Route::get('/search', function (Request $request) {
    $params = array_filter([
        'search' => trim((string) ($request->query('q') ?: $request->query('search', ''))),
        'category' => trim((string) $request->query('category', '')),
        'tier' => trim((string) $request->query('tier', '')),
    ], fn (string $v) => $v !== '');

    return redirect()->route('campaigns.explore', $params, 301);
});

// SEO Dynamic Sitemaps & Crawlers
Route::get('/sitemap.xml', [SitemapController::class, 'index'])->name('sitemap');
Route::get('/sitemaps/pages.xml', [SitemapController::class, 'pages'])->name('sitemaps.pages');
Route::get('/sitemaps/categories.xml', [SitemapController::class, 'categories'])->name('sitemaps.categories');
Route::get('/sitemaps/campaigns-{page}.xml', [SitemapController::class, 'campaigns'])->whereNumber('page')->name('sitemaps.campaigns');
Route::get('/sitemaps/resources.xml', [SitemapController::class, 'resources'])->name('sitemaps.resources');
Route::get('/robots.txt', [SitemapController::class, 'robots'])->name('robots');
Route::get('/ads.txt', [AdvertisementController::class, 'adsTxt'])->name('ads.txt');

// Dynamic PWA Web App Manifest synced with Super Admin branding & theme
Route::get('/pwa/manifest.webmanifest', [AdminGrowthController::class, 'manifest'])->name('pwa.manifest');

// Secure Token-Protected Web-Cron for Social Media & Daily Auto-Posting
Route::get('/cron/social-autopost', [SocialAutomationController::class, 'cronRun'])->name('cron.social-autopost');

// Public Free News Site Checker & PDF Audit Report (/checker)
Route::get('/checker', [SiteCheckerController::class, 'index'])->name('site-checker.index');
Route::post('/checker/scan', [SiteCheckerController::class, 'scan'])->middleware('throttle:20,1')->name('site-checker.scan');

// Telegram & WhatsApp 2-Way Photocard Bots (Webhooks + User Bot Studio)
Route::post('/webhooks/telegram/{secret}', [BotWebhookController::class, 'telegram'])->name('webhooks.telegram');
Route::get('/webhooks/whatsapp', [BotWebhookController::class, 'whatsappVerify'])->name('webhooks.whatsapp.verify');
Route::post('/webhooks/whatsapp', [BotWebhookController::class, 'whatsappHandle'])->name('webhooks.whatsapp.handle');

Route::get('/bots', [BotHubController::class, 'index'])->name('bots.studio');
Route::middleware('auth')->prefix('bots')->group(function () {
    Route::post('/telegram/link', [BotHubController::class, 'generateTelegramLink'])->name('bots.telegram.link');
    Route::post('/telegram/disconnect', [BotHubController::class, 'disconnectTelegram'])->name('bots.telegram.disconnect');
    Route::post('/preferences', [BotHubController::class, 'savePreferences'])->name('bots.preferences');
    Route::post('/logs/{id}/post-fb', [BotHubController::class, 'postLogToFacebook'])->whereNumber('id')->name('bots.logs.post-fb');
});

// Bangla AI Voice Studio (/ai-voice)
Route::get('/ai-voice', [AiVoiceController::class, 'index'])->name('ai.voice');
Route::post('/ai-voice/generate', [AiVoiceController::class, 'generate'])->middleware('throttle:20,1')->name('ai.voice.generate');
Route::post('/ai-voice/extract-url', [AiVoiceController::class, 'extractFromUrl'])->middleware('throttle:20,1')->name('ai.voice.extract');
Route::post('/ai-voice/ai-script', [AiVoiceController::class, 'generateReelScript'])->middleware('throttle:20,1')->name('ai.voice.script');
Route::delete('/ai-voice/{id}', [AiVoiceController::class, 'destroy'])->whereNumber('id')->middleware('auth')->name('ai.voice.destroy');

// Social Media Automation Studio (Facebook Pages, Instagram Business, Telegram Channels, YouTube Shorts & Reels)
Route::get('/social-automation', [SocialAutomationController::class, 'index'])->name('social.automation');
Route::post('/social-automation/meta/deauthorize', [SocialAutomationController::class, 'handleMetaDeauthorize'])->name('social.meta.deauthorize');
Route::post('/social-automation/meta/data-deletion', [SocialAutomationController::class, 'handleMetaDataDeletion'])->name('social.meta.data-deletion');
Route::middleware('auth')->group(function () {
    Route::get('/social-automation/meta/connect', [SocialAutomationController::class, 'redirectToMeta'])->name('social.meta.connect');
    Route::get('/social-automation/meta/callback', [SocialAutomationController::class, 'handleMetaCallback'])->name('social.meta.callback');
    Route::post('/social-automation/accounts/manual', [SocialAutomationController::class, 'connectManual'])->name('social.accounts.manual');
    Route::post('/social-automation/accounts/telegram', [SocialAutomationController::class, 'connectTelegramChannel'])->name('social.accounts.telegram');
    Route::get('/social-automation/youtube/connect', [SocialAutomationController::class, 'redirectToYouTube'])->name('social.youtube.connect');
    Route::get('/social-automation/youtube/callback', [SocialAutomationController::class, 'handleYouTubeCallback'])->name('social.youtube.callback');
    Route::post('/social-automation/accounts/{id}/default', [SocialAutomationController::class, 'setDefaultAccount'])->whereNumber('id')->name('social.accounts.default');
    Route::delete('/social-automation/accounts/{id}', [SocialAutomationController::class, 'destroyAccount'])->whereNumber('id')->name('social.accounts.destroy');
    Route::post('/social-automation/rules', [SocialAutomationController::class, 'storeRule'])->name('social.rules.store');
    Route::post('/social-automation/rules/{id}/toggle', [SocialAutomationController::class, 'toggleRule'])->whereNumber('id')->name('social.rules.toggle');
    Route::post('/social-automation/rules/{id}/run-now', [SocialAutomationController::class, 'runRuleNow'])->whereNumber('id')->name('social.rules.run');
    Route::delete('/social-automation/rules/{id}', [SocialAutomationController::class, 'destroyRule'])->whereNumber('id')->name('social.rules.destroy');
    Route::post('/social-automation/posts', [SocialAutomationController::class, 'storePost'])->name('social.posts.store');
    Route::post('/social-automation/posts/{id}/publish-now', [SocialAutomationController::class, 'publishPostNow'])->whereNumber('id')->name('social.posts.publish');
    Route::delete('/social-automation/posts/{id}', [SocialAutomationController::class, 'destroyPost'])->whereNumber('id')->name('social.posts.destroy');
    Route::post('/social-automation/ai-caption', [SocialAutomationController::class, 'generateAiCaption'])->name('social.ai-caption');
    Route::post('/social-automation/preview-card', [SocialAutomationController::class, 'previewCard'])->name('social.preview-card');
});

// Direct Storage & Uploaded Frames Handler (CPanel, LiteSpeed & Shared Hosting compatibility)
Route::match(['get', 'head'], '/storage/{path}', function (string $path) {
    // Reject path traversal, null bytes, hidden files, private KYC docs, and executable extensions
    if (
        str_contains($path, '..') ||
        str_contains($path, "\0") ||
        str_contains($path, '\\') ||
        preg_match('/(^|\/)\./', $path) ||
        preg_match('/(^|\/)kyc(\/|$)/i', $path)
    ) {
        abort(403);
    }

    $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
    $blockedExtensions = ['php', 'phtml', 'phar', 'sh', 'env', 'sql', 'ini', 'htaccess', 'log', 'sqlite', 'db', 'html', 'htm', 'xhtml', 'js', 'mjs', 'swf', 'cgi', 'pl'];
    if ($ext === '' || in_array($ext, $blockedExtensions, true)) {
        abort(403);
    }

    $attachmentExts = ['svg', 'xml', 'pdf', 'psd', 'ai', 'eps', 'zip'];
    $buildHeaders = static function () use ($ext, $attachmentExts): array {
        $headers = [
            'Access-Control-Allow-Origin' => '*',
            'Access-Control-Allow-Methods' => 'GET, HEAD, OPTIONS',
            'Cache-Control' => 'public, max-age=604800',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
        ];
        if (in_array($ext, $attachmentExts, true)) {
            $headers['Content-Disposition'] = 'attachment';
        }

        return $headers;
    };

    // 1. Check storage/app/public safely using realpath boundary check
    $appPublicBase = realpath(storage_path('app/public'));
    if ($appPublicBase !== false) {
        $appPublicFile = realpath($appPublicBase.DIRECTORY_SEPARATOR.$path);
        if (
            $appPublicFile !== false &&
            str_starts_with($appPublicFile, $appPublicBase.DIRECTORY_SEPARATOR) &&
            is_file($appPublicFile)
        ) {
            // Sync to public/storage so webserver can also serve it directly
            $relativePath = ltrim(substr($appPublicFile, strlen($appPublicBase)), DIRECTORY_SEPARATOR);
            $pubFile = public_path('storage'.DIRECTORY_SEPARATOR.$relativePath);
            $pubDir = dirname($pubFile);
            if (! file_exists($pubDir)) {
                @mkdir($pubDir, 0755, true);
            }
            if (! file_exists($pubFile)) {
                @copy($appPublicFile, $pubFile);
                @chmod($pubFile, 0644);
            }

            return response()->file($appPublicFile, $buildHeaders());
        }
    }

    // 2. Check public/storage safely using realpath boundary check
    $publicStorageBase = realpath(public_path('storage'));
    if ($publicStorageBase !== false) {
        $publicStorageFile = realpath($publicStorageBase.DIRECTORY_SEPARATOR.$path);
        if (
            $publicStorageFile !== false &&
            str_starts_with($publicStorageFile, $publicStorageBase.DIRECTORY_SEPARATOR) &&
            is_file($publicStorageFile)
        ) {
            return response()->file($publicStorageFile, $buildHeaders());
        }
    }

    abort(404);
})->where('path', '.*')->name('storage.serve');

Route::options('/storage/{path}', function () {
    return response('', 204)
        ->header('Access-Control-Allow-Origin', '*')
        ->header('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
        ->header('Access-Control-Allow-Headers', '*');
})->where('path', '.*');

// Campaign Actions (Guest & User)
Route::get('/campaigns/{id}/supporters', [CampaignController::class, 'getSupporters'])->whereNumber('id')->name('campaigns.supporters.list');
Route::post('/campaigns/{id}/generate', [CampaignController::class, 'generate'])->whereNumber('id')->name('campaigns.generate')->middleware('throttle:60,1');
Route::post('/campaigns/{id}/supporters/{supporterId}/like', [CampaignController::class, 'likeSupporter'])->whereNumber(['id', 'supporterId'])->name('campaigns.supporters.like')->middleware('throttle:30,1');
Route::post('/campaigns/{id}/supporters/{supporterId}/status', [CampaignController::class, 'updateSupporterStatus'])->whereNumber(['id', 'supporterId'])->name('campaigns.supporters.status')->middleware('auth');
Route::delete('/campaigns/{id}/supporters/{supporterId}', [CampaignController::class, 'deleteSupporter'])->whereNumber(['id', 'supporterId'])->name('campaigns.supporters.delete')->middleware('auth');
Route::post('/campaigns/{id}/save', [CampaignController::class, 'toggleSave'])->whereNumber('id')->name('campaigns.save')->middleware('throttle:60,1');
Route::post('/campaigns/{id}/report', [CampaignController::class, 'report'])->whereNumber('id')->name('campaigns.report')->middleware('throttle:20,1');

// Advertisement Tracking & Public Actions
Route::post('/ads/{id}/impression', [AdvertisementController::class, 'recordImpression'])->whereNumber('id')->name('ads.impression')->middleware('throttle:120,1');
Route::post('/ads/{id}/click', [AdvertisementController::class, 'recordClick'])->whereNumber('id')->name('ads.click')->middleware('throttle:120,1');
Route::get('/ads/{id}/go', [AdvertisementController::class, 'clickRedirect'])->whereNumber('id')->name('ads.redirect');

// Static Pages
Route::get('/about', [StaticPageController::class, 'about'])->name('about');
Route::get('/contact', [StaticPageController::class, 'contact'])->name('contact');
Route::get('/privacy', [StaticPageController::class, 'privacy'])->name('privacy');
Route::get('/terms', [StaticPageController::class, 'terms'])->name('terms');

// Authenticated User Dashboard
Route::middleware(['auth'])->group(function () {
    Route::post('/stop-impersonating', [AdminController::class, 'stopImpersonating'])->name('admin.stop-impersonating');
    Route::post('/phone/send-otp', [PhoneVerificationController::class, 'sendOtp'])->name('phone.send-otp')->middleware('throttle:5,1');
    Route::post('/phone/verify-otp', [PhoneVerificationController::class, 'verifyOtp'])->name('phone.verify-otp')->middleware('throttle:10,1');
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/creator/studio', [CreatorStudioController::class, 'index'])->name('creator.studio');
    Route::post('/creator/apply', [CreatorApplicationController::class, 'store'])->name('creator.apply')->middleware('throttle:5,10');
    Route::delete('/creator/studio/resources/{id}', [CreatorStudioController::class, 'destroyResource'])->whereNumber('id')->name('creator.studio.resources.destroy');
    Route::get('/dashboard/campaigns', [DashboardController::class, 'myCampaigns'])->name('dashboard.campaigns');
    Route::get('/dashboard/photos', [DashboardController::class, 'myPhotos'])->name('dashboard.photos');
    Route::get('/dashboard/saved', [DashboardController::class, 'savedCampaigns'])->name('dashboard.saved');
    Route::get('/dashboard/transactions', [DashboardController::class, 'transactions'])->name('dashboard.transactions');
    Route::get('/dashboard/purchased', [DashboardController::class, 'purchased'])->name('dashboard.purchased');
    Route::post('/dashboard/wallet/deposit', [DashboardController::class, 'depositWallet'])->name('dashboard.wallet.deposit');
    Route::post('/dashboard/wallet/withdraw', [DashboardController::class, 'withdrawWallet'])->name('dashboard.wallet.withdraw');
    Route::post('/dashboard/kyc', [DashboardController::class, 'submitKyc'])->name('dashboard.kyc');
    Route::post('/dashboard/xp/redeem', [GamificationController::class, 'redeem'])->name('dashboard.xp.redeem')->middleware('throttle:10,1');
    Route::post('/two-factor/enable', [TwoFactorController::class, 'enable'])->name('two-factor.enable')->middleware('throttle:5,1');
    Route::post('/two-factor/disable', [TwoFactorController::class, 'disable'])->name('two-factor.disable')->middleware('throttle:5,1');
    Route::post('/two-factor/recovery-codes', [TwoFactorController::class, 'regenerateCodes'])->name('two-factor.recovery-codes')->middleware('throttle:5,1');
    Route::post('/dashboard/trial/start', [DashboardController::class, 'startTrial'])->name('dashboard.trial.start');
    Route::post('/dashboard/support/send', [DashboardController::class, 'sendSupportMessage'])->name('dashboard.support.send');
    Route::get('/dashboard/support', [SupportTicketController::class, 'index'])->name('dashboard.support');
    Route::post('/dashboard/support', [SupportTicketController::class, 'store'])->name('dashboard.support.store');
    Route::post('/dashboard/support/{id}/reply', [SupportTicketController::class, 'reply'])->whereNumber('id')->name('dashboard.support.reply');
    Route::post('/dashboard/support/{id}/close', [SupportTicketController::class, 'close'])->whereNumber('id')->name('dashboard.support.close');
    Route::get('/refer', [DashboardController::class, 'refer'])->name('refer');
    Route::get('/notifications', [DashboardController::class, 'notifications'])->name('notifications');
    Route::get('/api/notifications/summary', [DashboardController::class, 'notificationsSummary'])->middleware('throttle:30,1')->name('notifications.summary');
    Route::post('/notifications/preferences', [DashboardController::class, 'updateNotificationPreferences'])->name('notifications.preferences');
    Route::post('/notifications/{id}/read', [DashboardController::class, 'markNotificationRead'])->whereNumber('id')->name('notifications.read');
    Route::delete('/notifications/{id}', [DashboardController::class, 'destroyNotification'])->whereNumber('id')->name('notifications.destroy');
    Route::post('/notifications/clear-read', [DashboardController::class, 'clearReadNotifications'])->name('notifications.clear-read');
    Route::post('/notifications/read-all', [DashboardController::class, 'markAllNotificationsRead'])->name('notifications.read-all');
    Route::post('/dashboard/campaigns/{id}/toggle-status', [DashboardController::class, 'toggleCampaignStatus'])->name('dashboard.campaigns.toggle');
    Route::delete('/dashboard/campaigns/{id}', [DashboardController::class, 'deleteCampaign'])->name('dashboard.campaigns.delete');

    // Profile Settings
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

// Admin Dashboard Routes
Route::middleware(['auth'])->prefix('admin')->group(function () {
    Route::get('/', [AdminController::class, 'index'])->name('admin.index');
    Route::get('/profile', [AdminController::class, 'adminProfile'])->name('admin.profile');
    Route::post('/profile', [AdminController::class, 'updateAdminProfile'])->name('admin.profile.update');
    Route::post('/profile/password', [AdminController::class, 'updateAdminPassword'])->name('admin.profile.password');
    Route::post('/profile/logout-others', [AdminController::class, 'logoutOtherSessions'])->name('admin.profile.logout-others');

    Route::get('/users', [AdminController::class, 'users'])->name('admin.users');
    Route::post('/users/bulk', [AdminController::class, 'bulkActionUsers'])->name('admin.users.bulk');
    Route::get('/users/{id}', [AdminController::class, 'showUser'])->name('admin.users.show');
    Route::put('/users/{id}', [AdminController::class, 'updateUserProfile'])->name('admin.users.update');
    Route::post('/users/{id}/wallet-adjust', [AdminController::class, 'adjustUserWallet'])->name('admin.users.wallet-adjust');
    Route::post('/users/{id}/subscription', [AdminController::class, 'assignUserSubscription'])->name('admin.users.subscription');
    Route::post('/users/{id}/notify', [AdminController::class, 'sendUserNotification'])->name('admin.users.notify');
    Route::post('/users/{id}/send-email', [AdminMailController::class, 'sendToSingleUser'])->name('admin.users.send-email');
    Route::post('/users/{id}/send-sms', [AdminSmsController::class, 'sendToSingleUser'])->name('admin.users.send-sms');

    // Unified Super Admin AI Control Center (/admin/ai)
    Route::get('/ai', [AdminAiController::class, 'index'])->name('admin.ai');
    Route::post('/ai/settings', [AdminAiController::class, 'saveSettings'])->name('admin.ai.settings');
    Route::post('/ai/test', [AdminAiController::class, 'testConnection'])->name('admin.ai.test');
    Route::post('/ai/models', [AdminAiController::class, 'fetchModels'])->name('admin.ai.models');
    Route::get('/ai/logs/export', [AdminAiController::class, 'exportLogs'])->name('admin.ai.logs.export');
    Route::post('/ai/logs/prune', [AdminAiController::class, 'pruneLogs'])->name('admin.ai.logs.prune');
    Route::post('/ai/logs/clear', [AdminAiController::class, 'clearLogs'])->name('admin.ai.logs.clear');

    // Super Admin AI Copilot (Step 1 — Read reports, navigation & confirm-gated cache/maintenance)
    Route::get('/copilot', [AdminCopilotController::class, 'index'])->name('admin.copilot');
    Route::post('/copilot/ask', [AdminCopilotController::class, 'ask'])->name('admin.copilot.ask')->middleware('throttle:40,1');
    Route::post('/copilot/confirm/{id}', [AdminCopilotController::class, 'confirm'])->whereNumber('id')->name('admin.copilot.confirm')->middleware('throttle:30,1');
    Route::post('/copilot/cancel/{id}', [AdminCopilotController::class, 'cancel'])->whereNumber('id')->name('admin.copilot.cancel')->middleware('throttle:30,1');
    Route::post('/copilot/undo/{id}', [AdminCopilotController::class, 'undo'])->whereNumber('id')->name('admin.copilot.undo')->middleware('throttle:30,1');
    Route::get('/copilot/history', [AdminCopilotController::class, 'history'])->name('admin.copilot.history');

    // Super Admin Growth, Coupons, Referrals, Watermark & 1-Click DB Backup
    Route::get('/growth', [AdminGrowthController::class, 'index'])->name('admin.growth');
    Route::post('/growth/coupons', [AdminGrowthController::class, 'storeCoupon'])->name('admin.growth.coupons.store');
    Route::post('/growth/coupons/{id}/toggle', [AdminGrowthController::class, 'toggleCoupon'])->whereNumber('id')->name('admin.growth.coupons.toggle');
    Route::delete('/growth/coupons/{id}', [AdminGrowthController::class, 'destroyCoupon'])->whereNumber('id')->name('admin.growth.coupons.destroy');
    Route::post('/growth/settings', [AdminGrowthController::class, 'saveSettings'])->name('admin.growth.settings');
    Route::post('/growth/pwa', [AdminGrowthController::class, 'savePwaSettings'])->name('admin.growth.pwa');
    Route::get('/social-automation', [AdminSocialAutomationController::class, 'index'])->name('admin.social-automation');
    Route::post('/social-automation/settings', [AdminSocialAutomationController::class, 'saveSettings'])->name('admin.social-automation.settings');
    Route::post('/social-automation/test-meta', [AdminSocialAutomationController::class, 'testMeta'])->name('admin.social-automation.test-meta');
    Route::post('/social-automation/cron-token', [AdminSocialAutomationController::class, 'regenerateCronToken'])->name('admin.social-automation.cron-token');
    Route::post('/social-automation/run-now', [AdminSocialAutomationController::class, 'runCronNow'])->name('admin.social-automation.run-now');
    Route::post('/social-automation/run-job/{job}', [AdminSocialAutomationController::class, 'runJob'])->name('admin.social-automation.run-job');
    Route::post('/social-automation/accounts/{id}/toggle', [AdminSocialAutomationController::class, 'toggleAccount'])->whereNumber('id')->name('admin.social-automation.accounts.toggle');
    Route::post('/social-automation/accounts/{id}/check-token', [AdminSocialAutomationController::class, 'checkAccountToken'])->whereNumber('id')->name('admin.social-automation.accounts.check-token');
    Route::delete('/social-automation/accounts/{id}', [AdminSocialAutomationController::class, 'destroyAccount'])->whereNumber('id')->name('admin.social-automation.accounts.destroy');
    Route::post('/social-automation/rules/{id}/toggle', [AdminSocialAutomationController::class, 'toggleRule'])->whereNumber('id')->name('admin.social-automation.rules.toggle');
    Route::post('/social-automation/rules/{id}/run-now', [AdminSocialAutomationController::class, 'runRuleNow'])->whereNumber('id')->name('admin.social-automation.rules.run');
    Route::delete('/social-automation/rules/{id}', [AdminSocialAutomationController::class, 'destroyRule'])->whereNumber('id')->name('admin.social-automation.rules.destroy');
    Route::post('/social-automation/posts/{id}/retry', [AdminSocialAutomationController::class, 'retryPost'])->whereNumber('id')->name('admin.social-automation.posts.retry');
    Route::delete('/social-automation/posts/{id}', [AdminSocialAutomationController::class, 'destroyPost'])->whereNumber('id')->name('admin.social-automation.posts.destroy');
    Route::post('/social-automation/cleanup-media', [AdminSocialAutomationController::class, 'cleanupMedia'])->name('admin.social-automation.cleanup-media');
    Route::get('/social-automation/linkedin/connect', [AdminSocialAutomationController::class, 'redirectToLinkedIn'])->name('admin.social-automation.linkedin.connect');
    Route::get('/social-automation/linkedin/callback', [AdminSocialAutomationController::class, 'handleLinkedInCallback'])->name('admin.social-automation.linkedin.callback');
    Route::post('/social-automation/promo/generate', [AdminSocialAutomationController::class, 'generatePromo'])->name('admin.social-automation.promo.generate');
    Route::post('/social-automation/promo/rerender', [AdminSocialAutomationController::class, 'rerenderPromo'])->name('admin.social-automation.promo.rerender');
    Route::post('/social-automation/promo/schedule', [AdminSocialAutomationController::class, 'schedulePromo'])->name('admin.social-automation.promo.schedule');
    Route::post('/social-automation/promo-calendar/settings', [AdminSocialAutomationController::class, 'savePromoCalendarSettings'])->name('admin.social-automation.promo-calendar.settings');
    Route::post('/social-automation/promo-calendar/generate', [AdminSocialAutomationController::class, 'generatePromoCalendar'])->name('admin.social-automation.promo-calendar.generate');
    Route::post('/social-automation/promo-calendar/approve-all', [AdminSocialAutomationController::class, 'approveAllPromoDrafts'])->name('admin.social-automation.promo-calendar.approve-all');
    Route::post('/social-automation/promo-calendar/{id}/approve', [AdminSocialAutomationController::class, 'approvePromoDraft'])->whereNumber('id')->name('admin.social-automation.promo-calendar.approve');
    Route::delete('/social-automation/promo-calendar/{id}', [AdminSocialAutomationController::class, 'destroyPromoDraft'])->whereNumber('id')->name('admin.social-automation.promo-calendar.destroy');
    Route::get('/site-checker', [AdminSiteCheckerController::class, 'index'])->name('admin.site-checker');
    Route::post('/site-checker/settings', [AdminSiteCheckerController::class, 'saveSettings'])->name('admin.site-checker.settings');
    Route::delete('/site-checker/logs/{id}', [AdminSiteCheckerController::class, 'destroyLog'])->whereNumber('id')->name('admin.site-checker.logs.destroy');

    // Super Admin Telegram & WhatsApp Photocard Bots Control Center
    Route::get('/bots', [AdminBotController::class, 'index'])->name('admin.bots');
    Route::post('/bots/telegram', [AdminBotController::class, 'saveTelegram'])->name('admin.bots.telegram');
    Route::post('/bots/telegram/test', [AdminBotController::class, 'testTelegram'])->name('admin.bots.telegram.test');
    Route::post('/bots/telegram/webhook', [AdminBotController::class, 'registerTelegramWebhook'])->name('admin.bots.telegram.webhook');
    Route::post('/bots/telegram/webhook-info', [AdminBotController::class, 'inspectTelegramWebhook'])->name('admin.bots.telegram.webhook-info');
    Route::post('/bots/whatsapp', [AdminBotController::class, 'saveWhatsApp'])->name('admin.bots.whatsapp');
    Route::post('/bots/whatsapp/test', [AdminBotController::class, 'testWhatsApp'])->name('admin.bots.whatsapp.test');
    Route::post('/bots/connections/{id}/block', [AdminBotController::class, 'toggleBlockConnection'])->whereNumber('id')->name('admin.bots.connections.block');
    Route::delete('/bots/logs/{id}', [AdminBotController::class, 'destroyLog'])->whereNumber('id')->name('admin.bots.logs.destroy');

    // Super Admin Bangla AI Voice Studio Control Center
    Route::get('/ai-voice', [AdminAiVoiceController::class, 'index'])->name('admin.ai-voice');
    Route::post('/ai-voice/settings', [AdminAiVoiceController::class, 'saveSettings'])->name('admin.ai-voice.settings');
    Route::post('/ai-voice/test', [AdminAiVoiceController::class, 'testVoice'])->name('admin.ai-voice.test');
    Route::delete('/ai-voice/logs/{id}', [AdminAiVoiceController::class, 'destroyLog'])->whereNumber('id')->name('admin.ai-voice.logs.destroy');

    // Super Admin System Health & Error Log Viewer
    Route::get('/system-logs', [AdminSystemLogController::class, 'index'])->name('admin.system-logs');
    Route::post('/system-logs/clear', [AdminSystemLogController::class, 'clearLog'])->name('admin.system-logs.clear');
    Route::get('/backup/sql', [AdminGrowthController::class, 'downloadSqlBackup'])->name('admin.backup.sql');
    Route::get('/backup/settings-json', [AdminGrowthController::class, 'downloadSettingsBackup'])->name('admin.backup.settings-json');

    // Super Admin Support Tickets Help Desk
    Route::get('/support', [AdminSupportController::class, 'index'])->name('admin.support');
    Route::post('/support/{id}/reply', [AdminSupportController::class, 'reply'])->whereNumber('id')->name('admin.support.reply');
    Route::post('/support/{id}/status', [AdminSupportController::class, 'updateStatus'])->whereNumber('id')->name('admin.support.status');

    // Super Admin Email Notice Center & SMTP Settings
    Route::get('/emails', [AdminMailController::class, 'index'])->name('admin.emails');
    Route::post('/emails/send', [AdminMailController::class, 'send'])->name('admin.emails.send');
    Route::post('/emails/smtp', [AdminMailController::class, 'saveSmtpSettings'])->name('admin.emails.smtp');
    Route::post('/emails/automation', [AdminMailController::class, 'saveAutomationSettings'])->name('admin.emails.automation');
    Route::post('/emails/test', [AdminMailController::class, 'sendTest'])->name('admin.emails.test');

    // Super Admin SMS Notice Center & BulkSMSBD Settings
    Route::get('/sms', [AdminSmsController::class, 'index'])->name('admin.sms');
    Route::post('/sms/send', [AdminSmsController::class, 'send'])->name('admin.sms.send');
    Route::post('/sms/settings', [AdminSmsController::class, 'saveSettings'])->name('admin.sms.settings');
    Route::post('/sms/balance', [AdminSmsController::class, 'checkBalance'])->name('admin.sms.balance');
    Route::post('/sms/test', [AdminSmsController::class, 'sendTest'])->name('admin.sms.test');

    // Super Admin Finance, Accounting, Creator Tiers & Ledger
    Route::get('/finance', [AdminFinanceController::class, 'index'])->name('admin.finance');
    Route::post('/finance/settings', [AdminFinanceController::class, 'saveSettings'])->name('admin.finance.settings');
    Route::post('/finance/withdrawals/{id}', [AdminFinanceController::class, 'reviewWithdrawal'])->whereNumber('id')->name('admin.finance.withdrawals.review');
    Route::post('/finance/manual-payments/{id}', [AdminFinanceController::class, 'reviewManualPayment'])->whereNumber('id')->name('admin.finance.manual-payments.review');
    Route::get('/finance/export-csv', [AdminFinanceController::class, 'exportCsv'])->name('admin.finance.export');

    // Super Admin Role & Module Access Control Center
    Route::get('/access-control', [AdminAccessController::class, 'index'])->name('admin.access-control');
    Route::post('/access-control/defaults', [AdminAccessController::class, 'saveDefaults'])->name('admin.access-control.defaults');
    Route::post('/access-control/users/{id}', [AdminAccessController::class, 'updateUserAccess'])->whereNumber('id')->name('admin.access-control.users.update');
    Route::post('/access-control/creator-applications/{id}/review', [CreatorApplicationController::class, 'review'])->whereNumber('id')->name('admin.creator-applications.review');
    Route::post('/access-control/badges', [GamificationController::class, 'storeBadge'])->name('admin.badges.store');
    Route::post('/access-control/badges/{id}/toggle', [GamificationController::class, 'toggleBadge'])->whereNumber('id')->name('admin.badges.toggle');
    Route::post('/access-control/xp-gift', [GamificationController::class, 'giftUser'])->name('admin.xp.gift');
    Route::post('/access-control/invites', [AdminInviteController::class, 'store'])->name('admin.invites.store');
    Route::post('/access-control/invites/{id}/revoke', [AdminInviteController::class, 'revoke'])->whereNumber('id')->name('admin.invites.revoke');

    // In-App Notification Broadcast Center & Read Analytics
    Route::get('/notifications', [AdminNotificationController::class, 'index'])->name('admin.notifications');
    Route::post('/notifications/broadcast', [AdminNotificationController::class, 'broadcast'])->name('admin.notifications.broadcast');
    Route::delete('/notifications/broadcasts/{id}', [AdminNotificationController::class, 'destroyBroadcast'])->whereNumber('id')->name('admin.notifications.destroy');
    Route::post('/users/{id}/impersonate', [AdminController::class, 'impersonateUser'])->name('admin.users.impersonate');
    Route::post('/users/{id}/toggle-phone-verification', [AdminController::class, 'togglePhoneVerification'])->name('admin.users.toggle-phone');
    Route::post('/users/{id}/role', [AdminController::class, 'updateUserRole'])->name('admin.users.role');
    Route::post('/users/{id}/toggle-status', [AdminController::class, 'toggleUserStatus'])->name('admin.users.status');
    Route::post('/users/{id}/toggle-verification', [AdminController::class, 'toggleUserVerification'])->name('admin.users.verify');
    Route::post('/users/{id}/reset-password', [AdminController::class, 'resetUserPassword'])->name('admin.users.reset-password');
    Route::delete('/users/{id}', [AdminController::class, 'deleteUser'])->name('admin.users.delete');

    // Admin Community Feed Moderation (Supporter Framed Photos)
    Route::get('/community-feed', [AdminCommunityFeedController::class, 'index'])->name('admin.community-feed');
    Route::post('/community-feed/settings', [AdminCommunityFeedController::class, 'updateSettings'])->name('admin.community-feed.settings');
    Route::post('/community-feed/approve-all', [AdminCommunityFeedController::class, 'approveAllPending'])->name('admin.community-feed.approve-all');
    Route::post('/community-feed/bulk', [AdminCommunityFeedController::class, 'bulkAction'])->name('admin.community-feed.bulk');
    Route::post('/community-feed/{id}/status', [AdminCommunityFeedController::class, 'updateStatus'])->whereNumber('id')->name('admin.community-feed.status');
    Route::post('/community-feed/{id}/feature', [AdminCommunityFeedController::class, 'toggleFeatured'])->whereNumber('id')->name('admin.community-feed.feature');
    Route::delete('/community-feed/{id}', [AdminCommunityFeedController::class, 'destroy'])->whereNumber('id')->name('admin.community-feed.destroy');

    Route::get('/campaigns', [AdminController::class, 'campaigns'])->name('admin.campaigns');
    Route::post('/campaigns/bulk', [AdminController::class, 'bulkActionCampaigns'])->name('admin.campaigns.bulk');
    Route::post('/campaigns/{id}/feature', [AdminController::class, 'toggleCampaignFeature'])->name('admin.campaigns.feature');
    Route::post('/campaigns/{id}/trending', [AdminController::class, 'toggleCampaignTrending'])->name('admin.campaigns.trending');
    Route::post('/campaigns/{id}/pin', [AdminController::class, 'toggleCampaignPin'])->name('admin.campaigns.pin');
    Route::post('/campaigns/{id}/status', [AdminController::class, 'updateCampaignStatus'])->name('admin.campaigns.status');
    Route::post('/campaigns/{id}/pricing', [AdminController::class, 'updateCampaignPricing'])->name('admin.campaigns.pricing');
    Route::post('/campaigns/{id}/ai-audit', [AdminController::class, 'aiAuditCampaign'])->name('admin.campaigns.ai-audit');
    Route::delete('/campaigns/{id}', [AdminController::class, 'adminDeleteCampaign'])->name('admin.campaigns.delete');

    Route::get('/categories', [AdminController::class, 'categories'])->name('admin.categories');
    Route::post('/categories', [AdminController::class, 'storeCategory'])->name('admin.categories.store');
    Route::put('/categories/{id}', [AdminController::class, 'updateCategory'])->name('admin.categories.update');
    Route::delete('/categories/{id}', [AdminController::class, 'destroyCategory'])->name('admin.categories.destroy');

    Route::get('/campaign-types', [AdminController::class, 'campaignTypes'])->name('admin.campaign-types');
    Route::post('/campaign-types', [AdminController::class, 'storeCampaignType'])->name('admin.campaign-types.store');
    Route::put('/campaign-types/{id}', [AdminController::class, 'updateCampaignType'])->name('admin.campaign-types.update');
    Route::delete('/campaign-types/{id}', [AdminController::class, 'destroyCampaignType'])->name('admin.campaign-types.destroy');

    Route::get('/reports', [AdminController::class, 'reports'])->name('admin.reports');
    Route::post('/reports/{id}/status', [AdminController::class, 'updateReportStatus'])->name('admin.reports.status');

    Route::get('/settings', [AdminController::class, 'settings'])->name('admin.settings');
    Route::post('/settings', [AdminController::class, 'updateSettings'])->name('admin.settings.update');
    Route::post('/homepage-layout', [AdminController::class, 'saveHomepageLayout'])->name('admin.homepage-layout.save');
    Route::post('/homepage-layout/reset', [AdminController::class, 'resetHomepageLayout'])->name('admin.homepage-layout.reset');
    Route::post('/seo/rebuild-sitemap', [AdminController::class, 'rebuildSitemap'])->name('admin.seo.rebuild-sitemap');
    Route::post('/seo/upload-og', [AdminController::class, 'uploadOgBanner'])->name('admin.seo.upload-og');
    Route::post('/seo/ai-generate', [AdminController::class, 'generateSeoMeta'])->name('admin.seo.ai-generate');
    Route::post('/quick-toggle', [AdminController::class, 'quickToggleSetting'])->name('admin.quick-toggle');
    Route::post('/appearance', [AdminController::class, 'saveAppearanceSettings'])->name('admin.appearance');
    Route::post('/announcement', [AdminController::class, 'updateAnnouncement'])->name('admin.announcement');
    Route::post('/clear-cache', [AdminController::class, 'clearSystemCache'])->name('admin.clear-cache');

    // Hero Event Slides Management (static /reorder MUST come before /{id})
    Route::post('/hero-slides', [AdminController::class, 'storeHeroSlide'])->name('admin.hero-slides.store');
    Route::post('/hero-slides/reorder', [AdminController::class, 'reorderHeroSlides'])->name('admin.hero-slides.reorder');
    Route::post('/hero-slides/{id}', [AdminController::class, 'updateHeroSlide'])->whereNumber('id')->name('admin.hero-slides.update');
    Route::post('/hero-slides/{id}/toggle', [AdminController::class, 'toggleHeroSlide'])->whereNumber('id')->name('admin.hero-slides.toggle');
    Route::delete('/hero-slides/{id}', [AdminController::class, 'destroyHeroSlide'])->whereNumber('id')->name('admin.hero-slides.destroy');

    // Advertisements Management
    Route::get('/advertisements', [AdvertisementController::class, 'index'])->name('admin.advertisements');
    Route::post('/advertisements/settings', [AdvertisementController::class, 'saveSettings'])->name('admin.advertisements.settings');
    Route::post('/advertisements', [AdvertisementController::class, 'store'])->name('admin.advertisements.store');
    Route::post('/advertisements/{id}', [AdvertisementController::class, 'update'])->name('admin.advertisements.update');
    Route::post('/advertisements/{id}/toggle', [AdvertisementController::class, 'toggle'])->name('admin.advertisements.toggle');
    Route::delete('/advertisements/{id}', [AdvertisementController::class, 'destroy'])->name('admin.advertisements.destroy');

    Route::get('/analytics', [AdminController::class, 'analytics'])->name('admin.analytics');

    // PhotoCard Hub Admin Controls
    Route::get('/photocard-hub', [AdminPhotocardHubController::class, 'index'])->name('admin.photocard-hub');

    // Newsroom Live Monitor Admin Controls
    Route::get('/news-monitor', [AdminNewsMonitorController::class, 'index'])->name('admin.news-monitor');
    Route::post('/news-monitor/settings', [AdminNewsMonitorController::class, 'saveSettings'])->name('admin.news-monitor.settings');
    Route::post('/news-monitor/sources', [AdminNewsMonitorController::class, 'addSource'])->name('admin.news-monitor.sources.add');
    Route::post('/news-monitor/sources/{id}/toggle', [AdminNewsMonitorController::class, 'toggleSource'])->name('admin.news-monitor.sources.toggle');
    Route::delete('/news-monitor/sources/{id}', [AdminNewsMonitorController::class, 'deleteSource'])->name('admin.news-monitor.sources.delete');
    Route::post('/news-monitor/reset-defaults', [AdminNewsMonitorController::class, 'resetDefaults'])->name('admin.news-monitor.reset');
    Route::post('/news-monitor/clear-cache', [AdminNewsMonitorController::class, 'clearCache'])->name('admin.news-monitor.clear-cache');

    // Bulk Certificate/ID/Frame Studio Admin Controls
    Route::get('/bulk-studio', [AdminBulkStudioController::class, 'index'])->name('admin.bulk-studio');
    Route::post('/bulk-studio/settings', [AdminBulkStudioController::class, 'saveSettings'])->name('admin.bulk-studio.settings');
    Route::post('/photocard-hub/polls', [AdminPhotocardHubController::class, 'storePoll'])->name('admin.photocard-hub.polls.store');
    Route::post('/photocard-hub/polls/{id}/toggle', [AdminPhotocardHubController::class, 'togglePoll'])->whereNumber('id')->name('admin.photocard-hub.polls.toggle');
    Route::delete('/photocard-hub/polls/{id}', [AdminPhotocardHubController::class, 'destroyPoll'])->whereNumber('id')->name('admin.photocard-hub.polls.destroy');

    Route::post('/photocard-hub/tutorials/settings', [AdminPhotocardHubController::class, 'updateTutorialSettings'])->name('admin.photocard-hub.tutorials.settings');
    Route::post('/photocard-hub/tutorials', [AdminPhotocardHubController::class, 'storeTutorial'])->name('admin.photocard-hub.tutorials.store');
    Route::put('/photocard-hub/tutorials/{id}', [AdminPhotocardHubController::class, 'updateTutorial'])->whereNumber('id')->name('admin.photocard-hub.tutorials.update');
    Route::post('/photocard-hub/tutorials/{id}/move', [AdminPhotocardHubController::class, 'moveTutorial'])->whereNumber('id')->name('admin.photocard-hub.tutorials.move');
    Route::post('/photocard-hub/tutorials/{id}/toggle', [AdminPhotocardHubController::class, 'toggleTutorial'])->whereNumber('id')->name('admin.photocard-hub.tutorials.toggle');
    Route::delete('/photocard-hub/tutorials/{id}', [AdminPhotocardHubController::class, 'destroyTutorial'])->whereNumber('id')->name('admin.photocard-hub.tutorials.destroy');

    Route::post('/photocard-hub/templates', [AdminPhotocardHubController::class, 'storeTemplate'])->name('admin.photocard-hub.templates.store');
    Route::post('/photocard-hub/templates/{id}/toggle', [AdminPhotocardHubController::class, 'toggleTemplate'])->whereNumber('id')->name('admin.photocard-hub.templates.toggle');
    Route::post('/photocard-hub/templates/{id}/premium', [AdminPhotocardHubController::class, 'toggleTemplatePremium'])->whereNumber('id')->name('admin.photocard-hub.templates.premium');
    Route::delete('/photocard-hub/templates/{id}', [AdminPhotocardHubController::class, 'destroyTemplate'])->whereNumber('id')->name('admin.photocard-hub.templates.destroy');

    Route::post('/photocard-hub/resources/{id}/update', [AdminPhotocardHubController::class, 'updateResource'])->whereNumber('id')->name('admin.photocard-hub.resources.update');
    Route::delete('/photocard-hub/resources/{id}', [AdminPhotocardHubController::class, 'destroyResource'])->whereNumber('id')->name('admin.photocard-hub.resources.destroy');

    Route::post('/photocard-hub/plans', [AdminPhotocardHubController::class, 'storePlan'])->name('admin.photocard-hub.plans.store');
    Route::put('/photocard-hub/plans/{id}', [AdminPhotocardHubController::class, 'updatePlan'])->whereNumber('id')->name('admin.photocard-hub.plans.update');
    Route::delete('/photocard-hub/plans/{id}', [AdminPhotocardHubController::class, 'destroyPlan'])->whereNumber('id')->name('admin.photocard-hub.plans.destroy');
    Route::post('/photocard-hub/pack-pricing', [AdminPhotocardHubController::class, 'updatePackPricing'])->name('admin.photocard-hub.pack-pricing');
    Route::post('/photocard-hub/autopost/{id}/toggle', [AdminPhotocardHubController::class, 'toggleAutoPostBrand'])->whereNumber('id')->name('admin.photocard-hub.autopost.toggle');
    Route::post('/photocard-hub/autopost/{id}/run', [AdminPhotocardHubController::class, 'runAutoPostBrand'])->whereNumber('id')->name('admin.photocard-hub.autopost.run');

    Route::post('/photocard-hub/routines', [AdminPhotocardHubController::class, 'storeRoutine'])->name('admin.photocard-hub.routines.store');
    Route::post('/photocard-hub/routines/{id}/toggle', [AdminPhotocardHubController::class, 'toggleRoutine'])->whereNumber('id')->name('admin.photocard-hub.routines.toggle');
    Route::delete('/photocard-hub/routines/{id}', [AdminPhotocardHubController::class, 'destroyRoutine'])->whereNumber('id')->name('admin.photocard-hub.routines.destroy');

    Route::post('/photocard-hub/portals/{id}/toggle', [AdminPhotocardHubController::class, 'togglePortal'])->whereNumber('id')->name('admin.photocard-hub.portals.toggle');
    Route::delete('/photocard-hub/portals/{id}', [AdminPhotocardHubController::class, 'destroyPortal'])->whereNumber('id')->name('admin.photocard-hub.portals.destroy');

    Route::post('/photocard-hub/campaigns/{id}/flags', [AdminPhotocardHubController::class, 'toggleCampaignFlags'])->whereNumber('id')->name('admin.photocard-hub.campaigns.flags');
    Route::post('/photocard-hub/gateway-settings', [AdminPhotocardHubController::class, 'updateGatewaySettings'])->name('admin.photocard-hub.gateway');
    Route::post('/photocard-hub/bkash-settings', [AdminPhotocardHubController::class, 'updateBkashSettings'])->name('admin.photocard-hub.bkash.save');
    Route::post('/photocard-hub/bkash-test', [AdminPhotocardHubController::class, 'testBkashConnection'])->name('admin.photocard-hub.bkash.test');
    Route::get('/photocard-hub/kyc/{id}/document/{field}', [AdminPhotocardHubController::class, 'viewKycDocument'])->whereNumber('id')->name('admin.photocard-hub.kyc.document');
    Route::post('/photocard-hub/kyc/{id}', [AdminPhotocardHubController::class, 'reviewKyc'])->whereNumber('id')->name('admin.photocard-hub.kyc');
    Route::post('/photocard-hub/withdrawals/{id}', [AdminPhotocardHubController::class, 'reviewWithdrawal'])->whereNumber('id')->name('admin.photocard-hub.withdrawals');
    Route::post('/photocard-hub/wallet-adjust', [AdminPhotocardHubController::class, 'adjustUserWallet'])->name('admin.photocard-hub.wallet-adjust');
    Route::post('/photocard-hub/support-reply', [AdminPhotocardHubController::class, 'replySupport'])->name('admin.photocard-hub.support-reply');
});

require __DIR__.'/auth.php';
