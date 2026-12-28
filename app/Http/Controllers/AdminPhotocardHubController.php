<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\DesignResource;
use App\Models\ExamRoutine;
use App\Models\FinancialLedger;
use App\Models\KycVerification;
use App\Models\NewsCardTemplate;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\PortalAutomation;
use App\Models\SubscriptionPlan;
use App\Models\SupportMessage;
use App\Models\TutorialVideo;
use App\Models\User;
use App\Models\UserNewsBrand;
use App\Models\UserNotification;
use App\Models\WalletTransaction;
use App\Services\AdminMailService;
use App\Services\BkashPaymentService;
use App\Services\DailyAutoPostService;
use App\Services\FinanceAccountingService;
use App\Services\GamificationService;
use App\Services\NewsCardTemplateSeederService;
use App\Services\PlatformStarterDataService;
use App\Services\RoleManagementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AdminPhotocardHubController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }

                $user = Auth::user();
                if (! $user->isSuperAdmin()) {
                    $isKycOrSupport = $request->is(
                        'admin/photocard-hub/kyc*',
                        'admin/photocard-hub/withdrawals*',
                        'admin/photocard-hub/support-reply'
                    );
                    if ($isKycOrSupport && ! $user->hasAdminPermission('manage_kyc_support')) {
                        abort(403, 'সুপার অ্যাডমিন আপনাকে KYC ও সাপোর্ট এক্সেস দেননি।');
                    }
                    if (! $isKycOrSupport && ! $user->hasAdminPermission('manage_hub_content') && ! $user->hasAdminPermission('manage_kyc_support')) {
                        abort(403, 'সুপার অ্যাডমিন আপনাকে এই হাব মডিউলের এক্সেস দেননি।');
                    }
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Unified Admin Hub for News Templates, Resources, Polls, Videos, Routines, Portals & Payments.
     */
    public function index(): Response
    {
        NewsCardTemplateSeederService::ensureDefaultTemplates();
        PlatformStarterDataService::ensureStarterData();

        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();
        $bkashService = app(BkashPaymentService::class);
        $bkashCreds = $bkashService->credentials();

        return Inertia::render('Admin/PhotocardHub', [
            'isSuperAdmin' => $isSuperAdmin,
            'bkashStatus' => $bkashService->statusSummary(),
            'bkashConfig' => [
                'bkash_enabled' => $bkashService->isEnabled(),
                'bkash_sandbox_mode' => $bkashService->isSandbox(),
                'bkash_username' => $isSuperAdmin ? $bkashCreds['username'] : '',
                'bkash_app_key' => $isSuperAdmin ? $bkashCreds['app_key'] : '',
            ],
            'tutorialsConfig' => [
                'tutorials_enabled' => (bool) PlatformSetting::get('tutorials_enabled', true),
                'tutorials_show_on_home' => (bool) PlatformSetting::get('tutorials_show_on_home', true),
                'tutorials_home_limit' => (int) PlatformSetting::get('tutorials_home_limit', 3),
                'tutorials_home_title' => (string) PlatformSetting::get('tutorials_home_title', 'ভিডিও টিউটোরিয়াল ও গাইড'),
            ],
            'newsTemplates' => NewsCardTemplate::orderBy('sort_order')->orderByDesc('id')->get(),
            'resources' => DesignResource::with('creator:id,name,email')->latest()->take(50)->get(),
            'polls' => Poll::latest()->take(50)->get(),
            'tutorials' => TutorialVideo::orderBy('sort_order')->orderByDesc('id')->get(),
            'routines' => ExamRoutine::latest()->take(50)->get(),
            'plans' => SubscriptionPlan::orderBy('sort_order')->orderBy('id')->get(),
            'packPricing' => is_array(PlatformSetting::get('pack_pricing'))
                ? array_merge(PlatformSetting::defaults()['pack_pricing'], PlatformSetting::get('pack_pricing'))
                : PlatformSetting::defaults()['pack_pricing'],
            'autopostConfig' => [
                'daily_card_enabled' => (bool) PlatformSetting::get('daily_card_enabled', true),
                'daily_autopost_enabled' => (bool) PlatformSetting::get('daily_autopost_enabled', true),
                'daily_autopost_require_pro' => (bool) PlatformSetting::get('daily_autopost_require_pro', true),
            ],
            'autopostBrands' => Schema::hasTable('user_news_brands')
                ? UserNewsBrand::with('user:id,name,email')
                    ->latest('updated_at')
                    ->take(50)
                    ->get()
                    ->map(fn (UserNewsBrand $b) => [
                        'id' => $b->id,
                        'org_name' => $b->org_name ?: ($b->user?->name ?? 'User'),
                        'user' => $b->user,
                        'daily_autopost_enabled' => (bool) $b->daily_autopost_enabled,
                        'daily_autopost_time' => $b->daily_autopost_time ?: '08:00',
                        'daily_autopost_district' => $b->daily_autopost_district ?: 'dhaka',
                        'has_telegram' => ! empty($b->telegram_bot_token) && ! empty($b->telegram_channel_id),
                        'has_facebook' => ! empty($b->fb_page_id) && ! empty($b->fb_page_access_token),
                        'has_webhook' => ! empty($b->autopost_webhook_url),
                        'last_run_at' => $b->daily_autopost_last_run_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                        'last_status' => $b->daily_autopost_last_status,
                        'last_message' => $b->daily_autopost_last_message,
                    ])
                : [],
            'portals' => Schema::hasTable('portal_automations')
                ? PortalAutomation::with('user:id,name,email')->latest()->take(50)->get()
                : [],
            'transactions' => PaymentTransaction::with('user:id,name,email')->latest()->take(50)->get(),
            'campaigns' => Campaign::select('id', 'title', 'title_bn', 'slug', 'frame_url', 'status', 'creator_id', 'is_editors_choice', 'is_premium', 'price')
                ->with('creator:id,name')
                ->latest()
                ->take(80)
                ->get(),
            'pendingKyc' => Schema::hasTable('kyc_verifications')
                ? KycVerification::with('user:id,name,email')->where('status', 'pending')->latest()->take(50)->get()
                : [],
            'pendingWithdrawals' => Schema::hasTable('wallet_transactions')
                ? WalletTransaction::with('user:id,name,email')->where('type', 'withdraw')->where('status', 'pending')->latest()->take(50)->get()
                : [],
            'recentSupportMessages' => Schema::hasTable('support_messages')
                ? SupportMessage::with('user:id,name,email')->where('sender_type', 'user')->latest()->take(30)->get()
                : [],
            'gatewayConfig' => [
                'openweather_api_key' => $isSuperAdmin ? (string) PlatformSetting::get('openweather_api_key', '') : '',
                'sslcommerz_store_id' => $isSuperAdmin ? (string) PlatformSetting::get('sslcommerz_store_id', '') : '',
                'payment_sandbox_mode' => (bool) PlatformSetting::get('payment_sandbox_mode', false),
                'bkash_enabled' => (bool) PlatformSetting::get('bkash_enabled', true),
                'nagad_enabled' => (bool) PlatformSetting::get('nagad_enabled', false),
                'rocket_enabled' => (bool) PlatformSetting::get('rocket_enabled', false),
                'sslcommerz_enabled' => (bool) PlatformSetting::get('sslcommerz_enabled', false),
                'wallet_payment_enabled' => (bool) PlatformSetting::get('wallet_payment_enabled', true),
                'manual_payment_enabled' => (bool) PlatformSetting::get('manual_payment_enabled', true),
                'manual_payment_bkash_number' => (string) PlatformSetting::get('manual_payment_bkash_number', ''),
                'manual_payment_nagad_number' => (string) PlatformSetting::get('manual_payment_nagad_number', ''),
                'manual_payment_rocket_number' => (string) PlatformSetting::get('manual_payment_rocket_number', ''),
                'manual_payment_instructions' => (string) PlatformSetting::get('manual_payment_instructions', ''),
                'referral_commission_percent' => (int) PlatformSetting::get('referral_commission_percent', 20),
                'trial_days_default' => (int) PlatformSetting::get('trial_days_default', 5),
                'trial_days_referred' => (int) PlatformSetting::get('trial_days_referred', 7),
            ],
        ]);
    }

    /**
     * Stream a private KYC document securely to authenticated admins only.
     */
    public function viewKycDocument(int $id, string $field): BinaryFileResponse
    {
        if (! in_array($field, ['selfie', 'front', 'back'], true)) {
            abort(404);
        }

        $kyc = KycVerification::findOrFail($id);
        $rawPath = match ($field) {
            'selfie' => $kyc->selfie_url,
            'front' => $kyc->front_image_url,
            'back' => $kyc->back_image_url,
        };

        if (empty($rawPath)) {
            abort(404);
        }

        $fullPath = null;

        // 1. Private local disk (new secure storage)
        if (! str_starts_with($rawPath, '/storage/')) {
            $candidate = Storage::disk('local')->path(ltrim($rawPath, '/'));
            $realBase = realpath(Storage::disk('local')->path('kyc'));
            $realCandidate = realpath($candidate);
            if ($realBase !== false && $realCandidate !== false && str_starts_with($realCandidate, $realBase.DIRECTORY_SEPARATOR) && is_file($realCandidate)) {
                $fullPath = $realCandidate;
            }
        }

        // 2. Legacy fallback for older records stored before privatization
        if ($fullPath === null && str_starts_with($rawPath, '/storage/kyc/')) {
            $legacyName = basename($rawPath);
            foreach ([storage_path('app/public/kyc/'.$legacyName), public_path('storage/kyc/'.$legacyName)] as $legacyCandidate) {
                $realLegacy = realpath($legacyCandidate);
                if ($realLegacy !== false && is_file($realLegacy)) {
                    $fullPath = $realLegacy;
                    break;
                }
            }
        }

        if ($fullPath === null) {
            abort(404);
        }

        return response()->file($fullPath, [
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function storePoll(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'question_bn' => 'required|string|max:400',
            'options_raw' => 'required|string',
        ]);

        $lines = array_values(array_filter(array_map('trim', preg_split('/\r?\n/', $validated['options_raw']))));
        $options = array_map(fn (string $l) => ['label' => $l, 'votes' => 0], $lines);

        Poll::create([
            'user_id' => Auth::id(),
            'question' => $validated['question_bn'],
            'question_bn' => $validated['question_bn'],
            'slug' => Str::slug(Str::limit($validated['question_bn'], 40, '')).'-'.time(),
            'options' => $options,
            'is_active' => true,
        ]);

        return back()->with('success', 'নতুন পোল তৈরি হয়েছে!');
    }

    public function togglePoll(int $id): RedirectResponse
    {
        $poll = Poll::findOrFail($id);
        $poll->update(['is_active' => ! $poll->is_active]);

        return back()->with('success', 'পোলের স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function destroyPoll(int $id): RedirectResponse
    {
        Poll::findOrFail($id)->delete();

        return back()->with('success', 'পোল মুছে ফেলা হয়েছে।');
    }

    public function storeTutorial(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title_bn' => 'required|string|max:200',
            'title' => 'nullable|string|max:200',
            'video_url' => 'required|url|max:500',
            'category' => 'required|string|max:50',
            'duration' => 'nullable|string|max:20',
            'sort_order' => 'nullable|integer|min:0|max:9999',
        ]);

        $embedUrl = $this->normalizeVideoEmbedUrl($validated['video_url']);
        $thumbUrl = $this->extractYoutubeThumbnail($embedUrl);
        $nextOrder = isset($validated['sort_order'])
            ? (int) $validated['sort_order']
            : ((int) (TutorialVideo::max('sort_order') ?? 0) + 1);

        TutorialVideo::create([
            'title' => trim((string) ($validated['title'] ?? '')) ?: $validated['title_bn'],
            'title_bn' => $validated['title_bn'],
            'video_url' => $embedUrl,
            'thumbnail_url' => $thumbUrl,
            'duration' => trim((string) ($validated['duration'] ?? '')) ?: null,
            'category' => $validated['category'],
            'sort_order' => $nextOrder,
            'is_active' => true,
        ]);

        PlatformSetting::set('tutorials_seeded', true, 'boolean');

        return back()->with('success', 'টিউটোরিয়াল ভিডিও সফলভাবে যুক্ত হয়েছে!');
    }

    public function updateTutorial(Request $request, int $id): RedirectResponse
    {
        $video = TutorialVideo::findOrFail($id);

        $validated = $request->validate([
            'title_bn' => 'required|string|max:200',
            'title' => 'nullable|string|max:200',
            'video_url' => 'required|url|max:500',
            'category' => 'required|string|max:50',
            'duration' => 'nullable|string|max:20',
            'sort_order' => 'nullable|integer|min:0|max:9999',
            'is_active' => 'nullable|boolean',
        ]);

        $embedUrl = $this->normalizeVideoEmbedUrl($validated['video_url']);
        $thumbUrl = $this->extractYoutubeThumbnail($embedUrl);

        $video->update([
            'title' => trim((string) ($validated['title'] ?? '')) ?: $validated['title_bn'],
            'title_bn' => $validated['title_bn'],
            'video_url' => $embedUrl,
            'thumbnail_url' => $thumbUrl ?: $video->thumbnail_url,
            'duration' => trim((string) ($validated['duration'] ?? '')) ?: null,
            'category' => $validated['category'],
            'sort_order' => isset($validated['sort_order']) ? (int) $validated['sort_order'] : $video->sort_order,
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : $video->is_active,
        ]);

        return back()->with('success', 'টিউটোরিয়াল ভিডিও আপডেট হয়েছে!');
    }

    public function moveTutorial(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'direction' => 'required|in:up,down',
        ]);

        $videos = TutorialVideo::orderBy('sort_order')->orderByDesc('id')->get()->values();
        $index = $videos->search(fn (TutorialVideo $item) => $item->id === $id);

        if ($index === false) {
            return back();
        }

        $targetIndex = $validated['direction'] === 'up' ? $index - 1 : $index + 1;
        if ($targetIndex < 0 || $targetIndex >= $videos->count()) {
            return back();
        }

        $ordered = $videos->all();
        $temp = $ordered[$index];
        $ordered[$index] = $ordered[$targetIndex];
        $ordered[$targetIndex] = $temp;

        foreach ($ordered as $pos => $item) {
            $item->update(['sort_order' => $pos + 1]);
        }

        return back()->with('success', 'টিউটোরিয়াল ভিডিওর ক্রম আপডেট হয়েছে!');
    }

    public function updateTutorialSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'tutorials_enabled' => 'required|boolean',
            'tutorials_show_on_home' => 'required|boolean',
            'tutorials_home_limit' => 'required|integer|min:1|max:12',
            'tutorials_home_title' => 'required|string|max:150',
        ]);

        PlatformSetting::set('tutorials_enabled', (bool) $validated['tutorials_enabled'], 'boolean');
        PlatformSetting::set('tutorials_show_on_home', (bool) $validated['tutorials_show_on_home'], 'boolean');
        PlatformSetting::set('tutorials_home_limit', (int) $validated['tutorials_home_limit'], 'integer');
        PlatformSetting::set('tutorials_home_title', trim($validated['tutorials_home_title']), 'string');

        return back()->with('success', 'টিউটোরিয়াল সেকশন সেটিংস সংরক্ষিত হয়েছে!');
    }

    public function toggleTutorial(int $id): RedirectResponse
    {
        $video = TutorialVideo::findOrFail($id);
        $video->update(['is_active' => ! $video->is_active]);

        return back()->with('success', 'টিউটোরিয়াল ভিডিও স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function destroyTutorial(int $id): RedirectResponse
    {
        TutorialVideo::findOrFail($id)->delete();
        PlatformSetting::set('tutorials_seeded', true, 'boolean');

        return back()->with('success', 'টিউটোরিয়াল ভিডিও মুছে ফেলা হয়েছে।');
    }

    /**
     * Convert standard YouTube (watch, youtu.be, shorts, live) or Vimeo links into embeddable URLs.
     */
    private function normalizeVideoEmbedUrl(string $url): string
    {
        $trimmed = trim($url);

        if (preg_match('~(?:youtube\.com/(?:watch\?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})~i', $trimmed, $m)) {
            return 'https://www.youtube.com/embed/'.$m[1];
        }

        if (preg_match('~vimeo\.com/(?:video/)?(\d+)~i', $trimmed, $m)) {
            return 'https://player.vimeo.com/video/'.$m[1];
        }

        return $trimmed;
    }

    /**
     * Extract YouTube thumbnail image URL from an embed URL.
     */
    private function extractYoutubeThumbnail(string $embedUrl): ?string
    {
        if (preg_match('~youtube\.com/embed/([A-Za-z0-9_-]{11})~i', $embedUrl, $m)) {
            return 'https://img.youtube.com/vi/'.$m[1].'/hqdefault.jpg';
        }

        return null;
    }

    public function storeTemplate(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'name_bn' => 'nullable|string|max:150',
            'category' => 'required|string|max:60',
            'style_key' => 'required|string|max:80',
            'is_premium' => 'boolean',
            'is_no_photo' => 'boolean',
        ]);

        $slug = Str::slug($validated['name']).'-'.Str::lower(Str::random(4));

        NewsCardTemplate::create([
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?: $validated['name'],
            'slug' => $slug,
            'category' => $validated['category'],
            'style_key' => $validated['style_key'],
            'is_premium' => $request->boolean('is_premium'),
            'is_no_photo' => $request->boolean('is_no_photo'),
            'is_active' => true,
            'sort_order' => (int) (NewsCardTemplate::max('sort_order') ?? 0) + 1,
        ]);

        return back()->with('success', 'নতুন নিউজ কার্ড টেমপ্লেট যুক্ত হয়েছে!');
    }

    public function toggleTemplate(int $id): RedirectResponse
    {
        $tpl = NewsCardTemplate::findOrFail($id);
        $tpl->update(['is_active' => ! $tpl->is_active]);

        return back()->with('success', 'টেমপ্লেট স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function toggleTemplatePremium(int $id): RedirectResponse
    {
        $tpl = NewsCardTemplate::findOrFail($id);
        $tpl->update(['is_premium' => ! $tpl->is_premium]);

        return back()->with('success', 'টেমপ্লেট প্রিমিয়াম স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function destroyTemplate(int $id): RedirectResponse
    {
        NewsCardTemplate::findOrFail($id)->delete();

        return back()->with('success', 'টেমপ্লেট মুছে ফেলা হয়েছে।');
    }

    public function updateResource(Request $request, int $id): RedirectResponse
    {
        $resource = DesignResource::findOrFail($id);

        $validated = $request->validate([
            'status' => 'nullable|in:published,pending,draft,rejected',
            'is_premium' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0|max:50000',
        ]);

        $updates = [];
        if (array_key_exists('status', $validated) && $validated['status'] !== null) {
            $updates['status'] = $validated['status'];
        }
        if ($request->has('is_premium')) {
            $updates['is_premium'] = $request->boolean('is_premium');
        }
        if (array_key_exists('price', $validated) && $validated['price'] !== null) {
            $updates['price'] = (float) $validated['price'];
            if (! array_key_exists('is_premium', $updates)) {
                $updates['is_premium'] = $updates['price'] > 0;
            }
        }
        if (isset($updates['is_premium']) && $updates['is_premium'] === false) {
            $updates['price'] = 0.0;
        }

        if (! empty($updates)) {
            $oldStatus = $resource->status;
            $resource->update($updates);

            if ($resource->user_id && isset($updates['status']) && $updates['status'] !== $oldStatus && in_array($updates['status'], ['published', 'rejected'], true)) {
                $title = $resource->title_bn ?: $resource->title;
                UserNotification::notifyUser(
                    (int) $resource->user_id,
                    $updates['status'] === 'published' ? 'ডিজাইন রিসোর্স অনুমোদিত!' : 'ডিজাইন রিসোর্স বাতিল হয়েছে',
                    $updates['status'] === 'published'
                        ? "আপনার \"{$title}\" ডিজাইন রিসোর্সটি অনুমোদিত হয়ে /design-resources-এ প্রকাশিত হয়েছে।"
                        : "আপনার \"{$title}\" ডিজাইন রিসোর্সটি বাতিল করা হয়েছে।",
                    $updates['status'] === 'published' ? 'success' : 'warning',
                    $updates['status'] === 'published' ? '/design-resources' : '/creator/studio'
                );

                AdminMailService::notifyEvent(
                    settingKey: 'auto_email_creator_updates',
                    user: (int) $resource->user_id,
                    subject: $updates['status'] === 'published'
                        ? "ATRBD — আপনার ডিজাইন রিসোর্স \"{$title}\" অনুমোদিত হয়েছে!"
                        : "ATRBD — আপনার ডিজাইন রিসোর্স \"{$title}\" বাতিল হয়েছে",
                    body: $updates['status'] === 'published'
                        ? "অভিনন্দন! আপনার আপলোড করা \"{$title}\" ডিজাইন রিসোর্সটি অ্যাডমিন অনুমোদন করেছেন এবং এখন সাইটে লাইভ আছে।"
                        : "দুঃখিত, আপনার \"{$title}\" ডিজাইন রিসোর্সটি মডারেশনে বাতিল করা হয়েছে। প্রয়োজনে সংশোধন করে ক্রিয়েটর স্টুডিও থেকে পুনরায় আপলোড করুন।",
                    actionText: $updates['status'] === 'published' ? 'ডিজাইন রিসোর্স দেখুন' : 'ক্রিয়েটর স্টুডিও',
                    actionUrl: url($updates['status'] === 'published' ? '/design-resources' : '/creator/studio'),
                );
            }
        }

        return back()->with('success', 'ডিজাইন রিসোর্স আপডেট হয়েছে!');
    }

    public function destroyResource(int $id): RedirectResponse
    {
        DesignResource::findOrFail($id)->delete();

        return back()->with('success', 'ডিজাইন রিসোর্স মুছে ফেলা হয়েছে।');
    }

    public function storePlan(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:120',
            'name_bn' => 'required|string|max:150',
            'billing_cycle' => 'required|in:weekly,biweekly,monthly,quarterly,yearly,lifetime',
            'price' => 'required|numeric|min:0|max:100000',
            'duration_days' => 'required|integer|min:1|max:3650',
            'reel_limit' => 'required|integer|min:0|max:100000',
            'ai_voice_limit' => 'required|integer|min:0|max:100000',
            'features_text' => 'nullable|string|max:3000',
            'is_popular' => 'boolean',
            'is_active' => 'boolean',
        ]);

        $features = collect(preg_split('/\r\n|\r|\n/', (string) ($validated['features_text'] ?? '')))
            ->map(fn ($line) => trim((string) $line))
            ->filter()
            ->values()
            ->all();

        $slugBase = Str::slug($validated['name']) ?: 'plan';
        $slug = $slugBase;
        $i = 1;
        while (SubscriptionPlan::where('slug', $slug)->exists()) {
            $slug = $slugBase.'-'.(++$i);
        }

        SubscriptionPlan::create([
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'],
            'slug' => $slug,
            'billing_cycle' => $validated['billing_cycle'],
            'price' => (float) $validated['price'],
            'duration_days' => (int) $validated['duration_days'],
            'reel_limit' => (int) $validated['reel_limit'],
            'ai_voice_limit' => (int) $validated['ai_voice_limit'],
            'features' => $features,
            'is_popular' => $request->boolean('is_popular'),
            'is_active' => $request->boolean('is_active', true),
            'sort_order' => (int) (SubscriptionPlan::max('sort_order') ?? 0) + 1,
        ]);

        return back()->with('success', 'নতুন সাবস্ক্রিপশন প্ল্যান তৈরি হয়েছে!');
    }

    public function updatePlan(Request $request, int $id): RedirectResponse
    {
        $plan = SubscriptionPlan::findOrFail($id);

        $validated = $request->validate([
            'name_bn' => 'required|string|max:150',
            'price' => 'required|numeric|min:0|max:100000',
            'duration_days' => 'required|integer|min:1|max:3650',
            'reel_limit' => 'required|integer|min:0|max:100000',
            'ai_voice_limit' => 'required|integer|min:0|max:100000',
            'features_text' => 'nullable|string|max:3000',
            'is_popular' => 'boolean',
            'is_active' => 'boolean',
        ]);

        $payload = [
            'name_bn' => $validated['name_bn'],
            'price' => (float) $validated['price'],
            'duration_days' => (int) $validated['duration_days'],
            'reel_limit' => (int) $validated['reel_limit'],
            'ai_voice_limit' => (int) $validated['ai_voice_limit'],
            'is_popular' => $request->boolean('is_popular'),
            'is_active' => $request->boolean('is_active'),
        ];

        if ($request->has('features_text')) {
            $payload['features'] = collect(preg_split('/\r\n|\r|\n/', (string) ($validated['features_text'] ?? '')))
                ->map(fn ($line) => trim((string) $line))
                ->filter()
                ->values()
                ->all();
        }

        $plan->update($payload);

        return back()->with('success', 'সাবস্ক্রিপশন প্ল্যান আপডেট হয়েছে!');
    }

    public function destroyPlan(int $id): RedirectResponse
    {
        if (SubscriptionPlan::count() <= 1) {
            return back()->with('error', 'কমপক্ষে ১টি সাবস্ক্রিপশন প্ল্যান চালু রাখতে হবে।');
        }

        SubscriptionPlan::findOrFail($id)->delete();

        return back()->with('success', 'সাবস্ক্রিপশন প্ল্যান মুছে ফেলা হয়েছে।');
    }

    public function updatePackPricing(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'voice_10' => 'required|numeric|min:5|max:50000',
            'voice_20' => 'required|numeric|min:5|max:50000',
            'voice_50' => 'required|numeric|min:5|max:50000',
            'voice_unit_default' => 'required|numeric|min:0.5|max:500',
            'voice_unit_200' => 'required|numeric|min:0.5|max:500',
            'voice_unit_500' => 'required|numeric|min:0.5|max:500',
            'reel_10' => 'required|numeric|min:5|max:50000',
            'reel_30' => 'required|numeric|min:5|max:50000',
            'reel_100' => 'required|numeric|min:5|max:50000',
            'reel_unit_default' => 'required|numeric|min:0.5|max:500',
        ]);

        $clean = [];
        foreach ($validated as $k => $v) {
            $clean[$k] = round((float) $v, 2);
        }

        PlatformSetting::set('pack_pricing', $clean, 'json');
        PlatformSetting::clearCache();

        return back()->with('success', 'AI কণ্ঠ ও রিল প্যাকের মূল্য সফলভাবে আপডেট হয়েছে!');
    }

    public function toggleAutoPostBrand(int $id): RedirectResponse
    {
        $brand = UserNewsBrand::findOrFail($id);
        $brand->update(['daily_autopost_enabled' => ! $brand->daily_autopost_enabled]);

        return back()->with('success', 'ডেইলি অটো-পোস্ট স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function runAutoPostBrand(int $id, DailyAutoPostService $autoPost): RedirectResponse
    {
        $brand = UserNewsBrand::findOrFail($id);
        $res = $autoPost->dispatchForBrand($brand);

        return $res['success']
            ? back()->with('success', '✅ অটো-পোস্ট রান সফল: '.$res['summary'])
            : back()->with('error', '❌ '.$res['summary']);
    }

    public function storeRoutine(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title_bn' => 'required|string|max:200',
            'board_name' => 'required|string|max:100',
            'exam_year' => 'required|integer|min:2020|max:2040',
            'exam_date' => 'nullable|date',
            'pdf_url' => 'nullable|url|max:500',
        ]);

        ExamRoutine::create([
            'title' => $validated['title_bn'],
            'title_bn' => $validated['title_bn'],
            'board_name' => $validated['board_name'],
            'exam_year' => (int) $validated['exam_year'],
            'exam_date' => $validated['exam_date'] ?? null,
            'pdf_url' => $validated['pdf_url'] ?? null,
            'subjects' => [],
            'is_active' => true,
        ]);

        return back()->with('success', 'পরীক্ষার রুটিন যুক্ত হয়েছে!');
    }

    public function toggleRoutine(int $id): RedirectResponse
    {
        $routine = ExamRoutine::findOrFail($id);
        $routine->update(['is_active' => ! $routine->is_active]);

        return back()->with('success', 'পরীক্ষার রুটিন স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function destroyRoutine(int $id): RedirectResponse
    {
        ExamRoutine::findOrFail($id)->delete();

        return back()->with('success', 'পরীক্ষার রুটিন মুছে ফেলা হয়েছে।');
    }

    public function togglePortal(int $id): RedirectResponse
    {
        $portal = PortalAutomation::findOrFail($id);
        $portal->update(['is_active' => ! $portal->is_active]);

        return back()->with('success', 'নিউজ পোর্টাল অটোমেশন স্ট্যাটাস আপডেট হয়েছে!');
    }

    public function destroyPortal(int $id): RedirectResponse
    {
        PortalAutomation::findOrFail($id)->delete();

        return back()->with('success', 'নিউজ পোর্টাল অটোমেশন মুছে ফেলা হয়েছে।');
    }

    public function toggleCampaignFlags(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'is_editors_choice' => 'nullable|boolean',
            'is_premium' => 'nullable|boolean',
            'price' => 'nullable|numeric|min:0|max:50000',
        ]);

        $campaign = Campaign::findOrFail($id);
        $isPremium = $request->has('is_premium') ? $request->boolean('is_premium') : (bool) $campaign->is_premium;
        $price = array_key_exists('price', $validated) && $validated['price'] !== null
            ? (float) $validated['price']
            : (float) $campaign->price;

        if ($request->has('price') && ! $request->has('is_premium')) {
            $isPremium = $price > 0;
        }
        if (! $isPremium) {
            $price = 0.0;
        } elseif ($price <= 0) {
            $price = 30.0;
        }

        $campaign->update([
            'is_editors_choice' => $request->has('is_editors_choice') ? $request->boolean('is_editors_choice') : $campaign->is_editors_choice,
            'is_premium' => $isPremium,
            'price' => $price,
        ]);

        return back()->with('success', 'ক্যাম্পেইন মূল্য ও ফ্ল্যাগ আপডেট হয়েছে!');
    }

    public function updateGatewaySettings(Request $request): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন পেমেন্ট গেটওয়ে ও API সেটিংস পরিবর্তন করতে পারবেন।');
        }

        if ($request->has('openweather_api_key')) {
            PlatformSetting::set('openweather_api_key', (string) $request->input('openweather_api_key', ''));
        }
        if ($request->has('sslcommerz_store_id')) {
            PlatformSetting::set('sslcommerz_store_id', (string) $request->input('sslcommerz_store_id', ''));
        }
        if ($request->filled('sslcommerz_store_password')) {
            PlatformSetting::set('sslcommerz_store_password', (string) $request->input('sslcommerz_store_password'));
        }

        PlatformSetting::set('payment_sandbox_mode', $request->boolean('payment_sandbox_mode'), 'boolean');

        if ($request->has('bkash_enabled')) {
            PlatformSetting::set('bkash_enabled', $request->boolean('bkash_enabled'), 'boolean');
        }
        if ($request->has('nagad_enabled')) {
            PlatformSetting::set('nagad_enabled', $request->boolean('nagad_enabled'), 'boolean');
        }
        if ($request->has('rocket_enabled')) {
            PlatformSetting::set('rocket_enabled', $request->boolean('rocket_enabled'), 'boolean');
        }
        if ($request->has('sslcommerz_enabled')) {
            PlatformSetting::set('sslcommerz_enabled', $request->boolean('sslcommerz_enabled'), 'boolean');
        }
        if ($request->has('wallet_payment_enabled')) {
            PlatformSetting::set('wallet_payment_enabled', $request->boolean('wallet_payment_enabled'), 'boolean');
        }
        if ($request->has('manual_payment_enabled')) {
            PlatformSetting::set('manual_payment_enabled', $request->boolean('manual_payment_enabled'), 'boolean');
        }
        if ($request->has('manual_payment_bkash_number')) {
            PlatformSetting::set('manual_payment_bkash_number', trim((string) $request->input('manual_payment_bkash_number', '')), 'string');
        }
        if ($request->has('manual_payment_nagad_number')) {
            PlatformSetting::set('manual_payment_nagad_number', trim((string) $request->input('manual_payment_nagad_number', '')), 'string');
        }
        if ($request->has('manual_payment_rocket_number')) {
            PlatformSetting::set('manual_payment_rocket_number', trim((string) $request->input('manual_payment_rocket_number', '')), 'string');
        }
        if ($request->has('manual_payment_instructions')) {
            PlatformSetting::set('manual_payment_instructions', trim((string) $request->input('manual_payment_instructions', '')), 'string');
        }

        if ($request->filled('referral_commission_percent')) {
            $pct = max(0, min(50, (int) $request->input('referral_commission_percent')));
            PlatformSetting::set('referral_commission_percent', $pct, 'integer');
        }
        if ($request->filled('trial_days_default')) {
            PlatformSetting::set('trial_days_default', max(1, min(60, (int) $request->input('trial_days_default'))), 'integer');
        }
        if ($request->filled('trial_days_referred')) {
            PlatformSetting::set('trial_days_referred', max(1, min(60, (int) $request->input('trial_days_referred'))), 'integer');
        }

        return back()->with('success', 'API, পেমেন্ট ও রেফারেল সেটিংস সেভ হয়েছে!');
    }

    public function updateBkashSettings(Request $request): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'Only Super Admin can configure bKash merchant credentials.');
        }

        $validated = $request->validate([
            'bkash_enabled' => 'boolean',
            'bkash_sandbox_mode' => 'boolean',
            'bkash_username' => 'nullable|string|max:120',
            'bkash_password' => 'nullable|string|max:255',
            'bkash_app_key' => 'nullable|string|max:255',
            'bkash_app_secret' => 'nullable|string|max:255',
        ]);

        PlatformSetting::set('bkash_enabled', $request->boolean('bkash_enabled'), 'boolean');
        PlatformSetting::set('bkash_sandbox_mode', $request->boolean('bkash_sandbox_mode'), 'boolean');

        if ($request->filled('bkash_username')) {
            PlatformSetting::set('bkash_username', trim((string) $validated['bkash_username']));
        }
        if ($request->filled('bkash_password')) {
            PlatformSetting::set('bkash_password', trim((string) $validated['bkash_password']));
        }
        if ($request->filled('bkash_app_key')) {
            PlatformSetting::set('bkash_app_key', trim((string) $validated['bkash_app_key']));
        }
        if ($request->filled('bkash_app_secret')) {
            PlatformSetting::set('bkash_app_secret', trim((string) $validated['bkash_app_secret']));
        }

        $bkashService = app(BkashPaymentService::class);
        $bkashService->clearTokenCache();

        if ($request->boolean('test_after_save') && $bkashService->isConfigured()) {
            $test = $bkashService->testConnection();

            return $test['success']
                ? back()->with('success', 'bKash সেটিংস সেভ ও কানেকশন সফল হয়েছে: '.$test['message'])
                : back()->with('error', 'bKash সেটিংস সেভ হয়েছে কিন্তু কানেকশন ব্যর্থ: '.$test['message']);
        }

        return back()->with('success', 'bKash পেমেন্ট সেটিংস সফলভাবে সেভ হয়েছে!');
    }

    public function testBkashConnection(): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'Only Super Admin can test bKash gateway.');
        }

        $res = app(BkashPaymentService::class)->testConnection();

        return $res['success']
            ? back()->with('success', '✅ bKash সক্রিয় আছে! '.$res['message'])
            : back()->with('error', '❌ '.$res['message']);
    }

    public function adjustUserWallet(Request $request): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'Only Super Admin can manually adjust user wallet balances.');
        }

        $validated = $request->validate([
            'user_email' => 'required|email|exists:users,email',
            'action' => 'required|in:credit,debit',
            'amount' => 'required|numeric|min:1|max:500000',
            'note' => 'required|string|max:255',
        ]);

        $target = User::where('email', $validated['user_email'])->firstOrFail();
        $amount = round((float) $validated['amount'], 2);
        $newBalance = 0.0;
        $insufficient = false;

        DB::transaction(function () use ($target, $validated, $amount, &$newBalance, &$insufficient) {
            $lockedUser = User::whereKey($target->id)->lockForUpdate()->firstOrFail();

            if ($validated['action'] === 'debit' && (float) $lockedUser->wallet_balance < $amount) {
                $insufficient = true;

                return;
            }

            $newBalance = $validated['action'] === 'credit'
                ? round((float) $lockedUser->wallet_balance + $amount, 2)
                : round((float) $lockedUser->wallet_balance - $amount, 2);

            $lockedUser->update(['wallet_balance' => $newBalance]);
            $ref = 'ADM'.strtoupper(Str::random(8));

            if (Schema::hasTable('wallet_transactions')) {
                WalletTransaction::create([
                    'user_id' => $lockedUser->id,
                    'type' => $validated['action'] === 'credit' ? 'deposit' : 'purchase',
                    'amount' => $amount,
                    'balance_after' => $newBalance,
                    'gateway' => 'admin',
                    'status' => 'completed',
                    'reference_id' => $ref,
                    'note' => 'Super Admin Adjustment: '.trim($validated['note']),
                ]);
            }

            if (Schema::hasTable('financial_ledgers')) {
                FinancialLedger::create([
                    'reference_id' => $ref,
                    'category' => 'admin_adjustment',
                    'direction' => 'internal',
                    'payment_gateway' => 'admin',
                    'payer_user_id' => null,
                    'beneficiary_user_id' => $lockedUser->id,
                    'admin_user_id' => Auth::id(),
                    'gross_amount' => $amount,
                    'platform_commission_percent' => 0,
                    'platform_amount' => $validated['action'] === 'credit' ? -$amount : $amount,
                    'creator_amount' => $validated['action'] === 'credit' ? $amount : -$amount,
                    'item_title' => $validated['action'] === 'credit' ? 'সুপার অ্যাডমিন ওয়ালেট ক্রেডিট' : 'সুপার অ্যাডমিন ওয়ালেট ডেবিট',
                    'status' => 'completed',
                    'note' => trim($validated['note']),
                ]);
            }
        });

        if ($insufficient) {
            return back()->with('error', 'ইউজারের ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই।');
        }

        UserNotification::notifyUser(
            $target->id,
            $validated['action'] === 'credit' ? 'ওয়ালেটে ব্যালেন্স যোগ হয়েছে' : 'ওয়ালেট ব্যালেন্স অ্যাডজাস্টমেন্ট',
            '৳'.number_format($amount, 0).' — '.trim($validated['note']),
            'wallet',
            '/dashboard/transactions'
        );

        return back()->with('success', "{$target->name}-এর ওয়ালেট আপডেট হয়েছে (নতুন ব্যালেন্স: ৳".number_format($newBalance, 2).')!');
    }

    public function reviewKyc(Request $request, int $id): RedirectResponse
    {
        $kyc = KycVerification::findOrFail($id);
        $decision = $request->input('status') === 'approved' ? 'approved' : 'rejected';

        $kyc->update([
            'status' => $decision,
            'admin_note' => $request->input('admin_note'),
            'reviewed_at' => now(),
        ]);

        $user = User::find($kyc->user_id);
        if ($user) {
            $oldRole = $user->role;
            $updates = [
                'kyc_status' => $decision === 'approved' ? 'verified' : 'rejected',
            ];

            if ($decision === 'approved') {
                if (filter_var(PlatformSetting::get('kyc_auto_verify_badge', true), FILTER_VALIDATE_BOOLEAN) && Schema::hasColumn('users', 'is_verified')) {
                    $updates['is_verified'] = true;
                }
                if (filter_var(PlatformSetting::get('kyc_auto_promote_creator', false), FILTER_VALIDATE_BOOLEAN) && $user->role === 'user') {
                    $updates['role'] = 'creator';
                }
            }

            $user->update($updates);
            $freshUser = $user->fresh() ?? $user;

            if ($decision === 'approved') {
                if ($oldRole !== $freshUser->role) {
                    app(RoleManagementService::class)->recordChange(
                        actor: Auth::user(),
                        target: $freshUser,
                        oldRole: $oldRole,
                        newRole: $freshUser->role,
                        reason: 'KYC অনুমোদনের মাধ্যমে অটো ক্রিয়েটর আপগ্রেড',
                        source: 'kyc_auto',
                        ipAddress: $request->ip()
                    );
                    app(GamificationService::class)->awardEvent(
                        $freshUser,
                        'creator_star',
                        100,
                        'অফিসিয়াল ATRBD ক্রিয়েটর হিসেবে অনুমোদিত হয়েছেন',
                        'creator_star',
                        'creator_star'
                    );
                }

                app(GamificationService::class)->awardEvent(
                    $freshUser,
                    'kyc_verified',
                    80,
                    'KYC পরিচয়পত্র ভেরিফিকেশন সম্পন্ন করেছেন',
                    'kyc_verified',
                    'kyc_verified'
                );
            }

            UserNotification::notifyUser(
                $user->id,
                $decision === 'approved' ? 'KYC ভেরিফিকেশন অনুমোদিত' : 'KYC ভেরিফিকেশন বাতিল হয়েছে',
                $decision === 'approved'
                    ? 'অভিনন্দন! আপনার অ্যাকাউন্ট ভেরিফাইড হয়েছে এবং টাকা উত্তোলন আনলক হয়েছে।'
                    : 'আপনার KYC ডকুমেন্ট বাতিল করা হয়েছে। সঠিক ডকুমেন্ট দিয়ে আবার আবেদন করুন।',
                'kyc',
                '/dashboard'
            );

            $noteLine = trim((string) $request->input('admin_note', '')) !== ''
                ? "\n\nঅ্যাডমিন নোট: ".trim((string) $request->input('admin_note'))
                : '';

            AdminMailService::notifyEvent(
                settingKey: 'auto_email_kyc',
                user: $user,
                subject: $decision === 'approved'
                    ? 'ATRBD — আপনার KYC ভেরিফিকেশন অনুমোদিত হয়েছে!'
                    : 'ATRBD — আপনার KYC ভেরিফিকেশন বাতিল হয়েছে',
                body: ($decision === 'approved'
                    ? 'অভিনন্দন! আপনার অ্যাকাউন্ট সফলভাবে KYC ভেরিফাইড হয়েছে। এখন আপনি ক্রিয়েটর পোর্টফোলিও ও ওয়ালেট থেকে টাকা উত্তোলন ব্যবহার করতে পারবেন।'
                    : 'আপনার জমা দেওয়া KYC ডকুমেন্টটি বাতিল করা হয়েছে। সঠিক ও স্পষ্ট ডকুমেন্ট দিয়ে আবার আবেদন করুন।').$noteLine,
                actionText: 'ড্যাশবোর্ডে যান',
                actionUrl: url('/dashboard'),
            );
        }

        return back()->with('success', 'KYC রিভিউ সম্পন্ন হয়েছে!');
    }

    public function reviewWithdrawal(Request $request, int $id): RedirectResponse
    {
        $tx = WalletTransaction::where('type', 'withdraw')->findOrFail($id);
        $decision = $request->input('status') === 'completed' ? 'completed' : 'rejected';

        if ($tx->status !== 'pending') {
            return back();
        }

        $payoutRef = trim((string) $request->input('payout_ref', ''));
        $adminNote = trim((string) $request->input('admin_note', ''));

        DB::transaction(function () use ($tx, $decision, $payoutRef, $adminNote) {
            $lockedTx = WalletTransaction::whereKey($tx->id)->lockForUpdate()->firstOrFail();
            if ($lockedTx->status !== 'pending') {
                return;
            }

            if ($decision === 'rejected') {
                $user = User::whereKey($lockedTx->user_id)->lockForUpdate()->first();
                if ($user) {
                    $user->update(['wallet_balance' => round((float) $user->wallet_balance + (float) $lockedTx->amount, 2)]);
                }
            }

            $lockedTx->update([
                'status' => $decision,
                'reference_id' => $payoutRef !== '' ? $payoutRef : $lockedTx->reference_id,
            ]);

            if ($decision === 'completed') {
                app(FinanceAccountingService::class)->recordWithdrawalPayout(
                    $lockedTx,
                    Auth::user(),
                    $payoutRef !== '' ? $payoutRef : null,
                    $adminNote !== '' ? $adminNote : null
                );
            }
        });

        UserNotification::notifyUser(
            (int) $tx->user_id,
            $decision === 'completed' ? 'উত্তোলন সম্পন্ন হয়েছে' : 'উত্তোলনের আবেদন বাতিল',
            $decision === 'completed'
                ? 'আপনার ৳'.number_format((float) $tx->amount, 0).' টাকা '.$tx->account_number.' নম্বরে পাঠানো হয়েছে।'
                : 'আপনার উত্তোলনের আবেদন বাতিল হওয়ায় টাকা ওয়ালেটে ফেরত দেওয়া হয়েছে।',
            'wallet',
            '/dashboard/transactions'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_withdrawals',
            user: (int) $tx->user_id,
            subject: $decision === 'completed'
                ? 'ATRBD — টাকা উত্তোলন সম্পন্ন হয়েছে (৳'.number_format((float) $tx->amount, 0).')'
                : 'ATRBD — টাকা উত্তোলনের আবেদন বাতিল ও রিফান্ড',
            body: $decision === 'completed'
                ? 'আপনার ৳'.number_format((float) $tx->amount, 2)." টাকা উত্তোলন সফলভাবে সম্পন্ন হয়েছে।\n\nনম্বর: {$tx->account_number}".($payoutRef !== '' ? "\nট্রানজেকশন রেফারেন্স: {$payoutRef}" : '').($adminNote !== '' ? "\nনোট: {$adminNote}" : '')
                : 'আপনার ৳'.number_format((float) $tx->amount, 2).' টাকা উত্তোলনের আবেদন বাতিল করা হয়েছে এবং সম্পূর্ণ টাকা আপনার ATRBD ওয়ালেটে ফেরত দেওয়া হয়েছে।'.($adminNote !== '' ? "\nকারণ: {$adminNote}" : ''),
            actionText: 'লেনদেন দেখুন',
            actionUrl: url('/dashboard/transactions'),
        );

        return back()->with('success', 'উত্তোলন অনুরোধ আপডেট হয়েছে!');
    }

    public function replySupport(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'message' => 'required|string|max:1000',
        ]);

        SupportMessage::create([
            'user_id' => (int) $validated['user_id'],
            'sender_type' => 'admin',
            'message' => trim($validated['message']),
            'is_read' => false,
        ]);

        UserNotification::notifyUser(
            (int) $validated['user_id'],
            'সাপোর্ট টিম থেকে উত্তর এসেছে',
            mb_substr(trim($validated['message']), 0, 120),
            'info',
            '/dashboard'
        );

        return back()->with('success', 'সাপোর্ট উত্তর পাঠানো হয়েছে!');
    }
}
