<?php

namespace App\Http\Controllers;

use App\Models\AutomationLog;
use App\Models\AutoNewsDraft;
use App\Models\AutoNewsSource;
use App\Models\PlatformSetting;
use App\Models\PortalAutomation;
use App\Services\NewsAutomationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class NewsAutomationController extends Controller
{
    public function __construct(
        private readonly NewsAutomationService $automationService
    ) {}

    /**
     * Card-to-Reel Video & AI Voice Maker page.
     */
    public function videoMaker(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('news_card_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'নিউজ রিল স্টুডিও বর্তমানে বন্ধ রয়েছে।');
        }

        $user = Auth::user();
        $activeSub = $user?->activeSubscription();

        return Inertia::render('NewsCard/VideoMaker', [
            'initialHeadline' => (string) $request->query('headline', 'ব্রেকিং নিউজ: আজকের বিশেষ ফটো কার্ড রিল'),
            'quota' => [
                'isAuthenticated' => (bool) $user,
                'hasActivePro' => $user ? $user->hasActiveProSubscription() : false,
                'isAdmin' => $user ? $user->isAdmin() : false,
                'remainingReels' => $user?->isAdmin() ? 9999 : (int) ($activeSub?->remaining_reels ?? 0),
                'remainingVoices' => $user?->isAdmin() ? 9999 : (int) ($activeSub?->remaining_voices ?? 0),
            ],
        ]);
    }

    /**
     * Consume 1 Reel Video quota before recording/exporting in Video Studio.
     */
    public function consumeReelQuota(Request $request): JsonResponse
    {
        $user = Auth::user();
        if (! $user) {
            return response()->json([
                'success' => false,
                'requires_auth' => true,
                'message' => 'রিল ভিডিও তৈরি করতে অনুগ্রহ করে লগইন করুন।',
            ], 401);
        }

        if ($user->isAdmin()) {
            return response()->json([
                'success' => true,
                'remaining_reels' => 9999,
            ]);
        }

        $activeSub = $user->activeSubscription();
        if (! $activeSub || (int) $activeSub->remaining_reels <= 0) {
            return response()->json([
                'success' => false,
                'requires_pack' => true,
                'buy_pack_url' => route('news-card.buy-pack', ['kind' => 'reel']),
                'pricing_url' => route('pricing'),
                'message' => 'আপনার রিল ভিডিও কোটা শেষ অথবা কোনো সক্রিয় প্যাক নেই। অনুগ্রহ করে bKash দিয়ে রিল প্যাক বা প্রো প্যাকেজ কিনুন।',
            ], 403);
        }

        $activeSub->decrement('remaining_reels');

        return response()->json([
            'success' => true,
            'remaining_reels' => (int) $activeSub->fresh()->remaining_reels,
        ]);
    }

    /**
     * Generate or shorten Bangla AI voice narration script for Video Studio.
     */
    public function generateAiScript(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'headline' => 'required|string|max:500',
            'mode' => 'nullable|in:expand,shorten',
        ]);

        $mode = $validated['mode'] ?? 'expand';
        $headline = trim($validated['headline']);
        $rewritten = $this->automationService->rewriteWithGemini(
            $headline,
            $mode === 'shorten'
                ? '৩০ থেকে ৫০ শব্দের মধ্যে সংক্ষিপ্ত ও আকর্ষণীয় বাংলা নিউজ রিল ভয়েস স্ক্রিপ্ট লিখুন।'
                : '৬০ থেকে ১০০ শব্দের মধ্যে সাবলীল বাংলা নিউজ রিল ভয়েস স্ক্রিপ্ট লিখুন।'
        );

        $script = trim(str_replace('[খসড়া তৈরি হয়েছে — প্রকাশের আগে তথ্য যাচাই করে নিন।]', '', $rewritten['body']));
        if ($script === '' || $script === $headline) {
            $script = $mode === 'shorten'
                ? "ব্রেকিং আপডেট: {$headline}। বিস্তারিত জানতে আমাদের পেজ ফলো করুন।"
                : "দর্শক, এই মুহূর্তের গুরুত্বপূর্ণ খবর— {$headline}। সাম্প্রতিক এই ঘটনায় দেশজুড়ে ব্যাপক আলোচনা শুরু হয়েছে। বিস্তারিত জানতে আমাদের ওয়েবসাইট ভিজিট করুন এবং কমেন্টে থাকা লিংক দেখুন।";
        }

        return response()->json([
            'success' => true,
            'script' => $script,
        ]);
    }

    /**
     * News Pilot Portal Automation dashboard.
     */
    public function automation(): Response
    {
        $portals = Auth::check() && Schema::hasTable('portal_automations')
            ? PortalAutomation::with('logs')->where('user_id', Auth::id())->latest()->get()
            : [];

        return Inertia::render('NewsCard/Automation', [
            'portals' => $portals,
        ]);
    }

    /**
     * Developer API documentation page.
     */
    public function apiDocs(): Response
    {
        return Inertia::render('NewsCard/ApiDocs');
    }

    /**
     * Create a new News Pilot portal connection.
     */
    public function storePortal(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'site_url' => 'required|url|max:500',
            'feed_type' => 'required|in:wordpress,rss,html,webhook',
            'feed_url' => 'nullable|url|max:500',
            'fb_page_id' => 'nullable|string|max:100',
            'fb_access_token' => 'nullable|string|max:1000',
            'auto_post_fb' => 'boolean',
            'first_comment_link' => 'boolean',
        ]);

        PortalAutomation::create([
            'user_id' => Auth::id(),
            'name' => $validated['name'],
            'site_url' => $validated['site_url'],
            'feed_type' => $validated['feed_type'],
            'feed_url' => $validated['feed_url'] ?? null,
            'api_key' => 'ff_'.Str::random(32),
            'fb_page_id' => $validated['fb_page_id'] ?? null,
            'fb_access_token' => $validated['fb_access_token'] ?? null,
            'auto_post_fb' => $request->boolean('auto_post_fb'),
            'first_comment_link' => $request->boolean('first_comment_link', true),
        ]);

        return back()->with('success', 'নিউজ পোর্টাল অটোমেশন যুক্ত হয়েছে!');
    }

    /**
     * Manually trigger feed sync for a connected portal.
     */
    public function syncPortal(int $id): RedirectResponse
    {
        $portal = PortalAutomation::where('user_id', Auth::id())->findOrFail($id);
        $count = $this->automationService->syncPortal($portal);

        return back()->with('success', "{$count}টি নতুন আর্টিকেল সিঙ্ক হয়েছে।");
    }

    /**
     * Webhook endpoint for WordPress plugin & external developer API.
     */
    public function webhookGenerate(Request $request): JsonResponse
    {
        $apiKey = (string) ($request->header('X-API-Key') ?: $request->input('api_key', ''));
        $portal = PortalAutomation::where('api_key', $apiKey)->where('is_active', true)->first();

        if (! $portal) {
            return response()->json(['success' => false, 'message' => 'Invalid API key'], 401);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:500',
            'url' => 'required|url|max:500',
            'image_url' => 'nullable|url|max:500',
        ]);

        $fbPostId = null;
        $status = 'posted';
        $message = 'Webhook received & card queued.';

        if ($portal->auto_post_fb && $portal->fb_page_id && $portal->fb_access_token) {
            $fb = $this->automationService->postToFacebookPage(
                $portal->fb_page_id,
                $portal->fb_access_token,
                $validated['title'],
                $validated['image_url'] ?? null,
                $portal->first_comment_link ? $validated['url'] : null
            );
            $fbPostId = $fb['post_id'];
            $status = $fb['success'] ? 'posted' : 'failed';
            $message = $fb['message'];
        }

        $log = AutomationLog::create([
            'portal_automation_id' => $portal->id,
            'article_url' => $validated['url'],
            'article_title' => $validated['title'],
            'card_image_url' => $validated['image_url'] ?? null,
            'fb_post_id' => $fbPostId,
            'status' => $status,
            'message' => $message,
        ]);

        return response()->json([
            'success' => true,
            'log' => $log,
        ]);
    }

    /**
     * Auto News AI aggregator & draft manager.
     */
    public function autoNews(): Response
    {
        $sources = Auth::check() && Schema::hasTable('auto_news_sources')
            ? AutoNewsSource::where('user_id', Auth::id())->latest()->get()
            : [];

        $drafts = Auth::check() && Schema::hasTable('auto_news_drafts')
            ? AutoNewsDraft::where('user_id', Auth::id())->latest()->take(30)->get()
            : [];

        return Inertia::render('NewsCard/AutoNews', [
            'sources' => $sources,
            'drafts' => $drafts,
        ]);
    }

    /**
     * Add a new RSS news source for Auto News.
     */
    public function storeSource(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'rss_url' => 'required|url|max:500',
            'category' => 'required|string|max:80',
        ]);

        AutoNewsSource::create([
            'user_id' => Auth::id(),
            'name' => $validated['name'],
            'rss_url' => $validated['rss_url'],
            'category' => $validated['category'],
        ]);

        return back()->with('success', 'অটো নিউজ সোর্স যুক্ত হয়েছে!');
    }

    /**
     * Fetch & rewrite trending news into drafts using Gemini AI.
     */
    public function fetchAutoNews(): RedirectResponse
    {
        $created = $this->automationService->runAutoNewsForUser((int) Auth::id());

        return back()->with('success', "{$created}টি নতুন অটো নিউজ ড্রাফট তৈরি হয়েছে।");
    }

    /**
     * Approve, publish, or reject an Auto News draft.
     */
    public function updateDraftStatus(Request $request, int $id): RedirectResponse
    {
        $draft = AutoNewsDraft::where('user_id', Auth::id())->findOrFail($id);
        $validated = $request->validate([
            'status' => 'required|in:draft,approved,published,rejected',
            'title' => 'nullable|string|max:500',
            'body' => 'nullable|string',
        ]);

        $draft->update([
            'status' => $validated['status'],
            'title' => $validated['title'] ?? $draft->title,
            'body' => $validated['body'] ?? $draft->body,
        ]);

        return back()->with('success', 'ড্রাফট স্ট্যাটাস আপডেট হয়েছে।');
    }
}
