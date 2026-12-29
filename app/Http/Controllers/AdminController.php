<?php

namespace App\Http\Controllers;

use App\Models\Advertisement;
use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\CampaignType;
use App\Models\Category;
use App\Models\DesignResource;
use App\Models\GeneratedPhoto;
use App\Models\HeroSlide;
use App\Models\KycVerification;
use App\Models\LoginHistory;
use App\Models\PlatformSetting;
use App\Models\Report;
use App\Models\SiteVisit;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\UserSubscription;
use App\Models\WalletTransaction;
use App\Services\AdminMailService;
use App\Services\AiProviderService;
use App\Services\AiUsageService;
use App\Services\DatabaseAutoHealService;
use App\Services\NewsAutomationService;
use App\Services\ProfileCompletionService;
use App\Services\RoleManagementService;
use App\Services\SeoMetaService;
use App\Services\SmsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class AdminController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isAdmin()) {
                    abort(403, 'Unauthorized. Admin or Super Admin access required.');
                }

                $user = Auth::user();
                if (! $user->isSuperAdmin()) {
                    $permMap = [
                        'admin/users*' => 'manage_users',
                        'admin/campaigns*' => 'manage_campaigns',
                        'admin/categories*' => 'manage_categories',
                        'admin/campaign-types*' => 'manage_categories',
                        'admin/reports*' => 'manage_reports',
                        'admin/analytics*' => 'view_analytics',
                        'admin/settings*' => 'manage_settings',
                        'admin/appearance' => 'manage_settings',
                        'admin/quick-toggle' => 'manage_settings',
                        'admin/announcement' => 'manage_settings',
                        'admin/clear-cache' => 'manage_settings',
                        'admin/hero-slides*' => 'manage_settings',
                    ];

                    foreach ($permMap as $pattern => $perm) {
                        if ($request->is($pattern) && ! $user->hasAdminPermission($perm)) {
                            abort(403, 'সুপার অ্যাডমিন আপনাকে এই সেকশনের এক্সেস দেননি।');
                        }
                    }
                }

                return $next($request);
            }, except: ['stopImpersonating']),
        ];
    }

    /**
     * Admin Overview
     */
    public function index()
    {
        $todayStart = now()->startOfDay();
        $weekStart = now()->subDays(6)->startOfDay();

        $totalUsers = User::count();
        $newUsersToday = User::where('created_at', '>=', $todayStart)->count();
        $newUsersWeek = User::where('created_at', '>=', $weekStart)->count();
        $verifiedUsers = Schema::hasColumn('users', 'is_verified') ? User::where('is_verified', true)->count() : 0;
        $suspendedUsers = Schema::hasColumn('users', 'status') ? User::where('status', 'suspended')->count() : 0;

        $totalCampaigns = Campaign::count();
        $publishedCampaigns = Campaign::where('status', 'published')->count();
        $pendingCampaigns = Campaign::where('status', 'pending')->count();
        $draftCampaigns = Campaign::where('status', 'draft')->count();
        $featuredCampaigns = Campaign::where('is_featured', true)->count();
        $trendingCampaigns = Campaign::where('is_trending', true)->count();

        $generatedCount = Schema::hasTable('generated_photos') ? GeneratedPhoto::count() : 0;
        $supporterRowsCount = Schema::hasTable('campaign_supporters') ? CampaignSupporter::count() : 0;
        $totalPhotos = max($generatedCount, $supporterRowsCount);
        $pendingReports = Schema::hasTable('reports') ? Report::where('status', 'pending')->count() : 0;
        $totalSupporters = (int) (Campaign::sum('supporters_count') ?? 0);
        $totalViews = (int) (Campaign::sum('views_count') ?? 0);

        $totalCategories = Schema::hasTable('categories') ? Category::count() : 0;
        $totalCampaignTypes = Schema::hasTable('campaign_types') ? CampaignType::count() : 0;
        $activeAds = Schema::hasTable('advertisements') ? Advertisement::where('is_active', true)->count() : 0;
        $totalAdClicks = Schema::hasTable('advertisements') ? (int) (Advertisement::sum('clicks_count') ?? 0) : 0;
        $activeHeroSlides = Schema::hasTable('hero_slides') ? HeroSlide::where('is_active', true)->count() : 0;

        $todayVisitors = 0;
        $last7DaysVisitors = 0;
        $totalPageViews = 0;
        $dailyVisitors = [];

        if (Schema::hasTable('site_visits')) {
            $nowDhaka = now('Asia/Dhaka');
            $todayDate = $nowDhaka->toDateString();
            $last7Date = $nowDhaka->copy()->subDays(6)->toDateString();

            $todayVisitors = SiteVisit::where('visit_date', $todayDate)->distinct('visitor_hash')->count('visitor_hash');
            $last7DaysVisitors = SiteVisit::where('visit_date', '>=', $last7Date)->distinct('visitor_hash')->count('visitor_hash');
            $totalPageViews = (int) SiteVisit::sum('hits');

            $rawTrend = SiteVisit::where('visit_date', '>=', $last7Date)
                ->selectRaw('visit_date, COUNT(DISTINCT visitor_hash) as visitors, SUM(hits) as views')
                ->groupBy('visit_date')
                ->orderBy('visit_date')
                ->get()
                ->keyBy(fn ($row) => Carbon::parse($row->visit_date)->toDateString());

            for ($i = 6; $i >= 0; $i--) {
                $d = $nowDhaka->copy()->subDays($i);
                $key = $d->toDateString();
                $row = $rawTrend->get($key);
                $dailyVisitors[] = [
                    'date' => $d->format('M d'),
                    'visitors' => $row ? (int) $row->visitors : 0,
                    'views' => $row ? (int) $row->views : 0,
                ];
            }
        }

        $recentUsers = User::withCount('campaigns')->latest()->take(6)->get();
        $recentCampaigns = Campaign::with(['creator', 'category'])->latest()->take(6)->get();
        $recentReports = Schema::hasTable('reports')
            ? Report::with(['campaign', 'reporter'])->latest()->take(6)->get()
            : collect([]);

        $allSettings = PlatformSetting::allKeyMap();
        $quickSettings = [
            'maintenance_mode' => (bool) ($allSettings['maintenance_mode'] ?? false),
            'allow_guest_downloads' => (bool) ($allSettings['allow_guest_downloads'] ?? true),
            'require_login_for_tools' => (bool) ($allSettings['require_login_for_tools'] ?? false),
            'require_login_full_site' => (bool) ($allSettings['require_login_full_site'] ?? false),
            'require_campaign_approval' => (bool) ($allSettings['require_campaign_approval'] ?? false),
            'enable_sms_verification' => (bool) ($allSettings['enable_sms_verification'] ?? true),
            'ai_assistant_enabled' => (bool) ($allSettings['ai_assistant_enabled'] ?? true),
            'enable_ai_bg_removal' => (bool) ($allSettings['enable_ai_bg_removal'] ?? true),
            'hero_slider_enabled' => (bool) ($allSettings['hero_slider_enabled'] ?? true),
            'google_login_enabled' => (bool) ($allSettings['google_login_enabled'] ?? true),
            'google_one_tap_enabled' => (bool) ($allSettings['google_one_tap_enabled'] ?? true),
            'facebook_login_enabled' => (bool) ($allSettings['facebook_login_enabled'] ?? true),
            'enable_sms_otp_login' => (bool) ($allSettings['enable_sms_otp_login'] ?? true),
            'site_checker_enabled' => (bool) ($allSettings['site_checker_enabled'] ?? true),
            'social_automation_enabled' => (bool) ($allSettings['social_automation_enabled'] ?? true),
            'news_card_pro_ratios_enabled' => (bool) ($allSettings['news_card_pro_ratios_enabled'] ?? true),
            'news_card_top10_enabled' => (bool) ($allSettings['news_card_top10_enabled'] ?? true),
            'news_card_photo_effects_enabled' => (bool) ($allSettings['news_card_photo_effects_enabled'] ?? true),
            'telegram_bot_enabled' => (bool) ($allSettings['telegram_bot_enabled'] ?? true),
            'whatsapp_bot_enabled' => (bool) ($allSettings['whatsapp_bot_enabled'] ?? true),
            'telegram_autopost_enabled' => (bool) ($allSettings['telegram_autopost_enabled'] ?? true),
            'youtube_autopost_enabled' => (bool) ($allSettings['youtube_autopost_enabled'] ?? true),
            'fb_auto_first_comment_enabled' => (bool) ($allSettings['fb_auto_first_comment_enabled'] ?? true),
            'ai_voice_studio_enabled' => (bool) ($allSettings['ai_voice_studio_enabled'] ?? true),
            'announcement_enabled' => (bool) ($allSettings['announcement_enabled'] ?? false),
            'announcement_text' => (string) ($allSettings['announcement_text'] ?? ''),
        ];

        $requiredTables = ['users', 'campaigns', 'categories', 'campaign_supporters', 'platform_settings', 'reports', 'site_visits', 'advertisements', 'hero_slides'];
        $missingTables = array_values(array_filter($requiredTables, fn (string $t): bool => ! Schema::hasTable($t)));

        return Inertia::render('Admin/Overview', [
            'stats' => [
                'totalUsers' => $totalUsers,
                'newUsersToday' => $newUsersToday,
                'newUsersWeek' => $newUsersWeek,
                'verifiedUsers' => $verifiedUsers,
                'suspendedUsers' => $suspendedUsers,
                'totalCampaigns' => $totalCampaigns,
                'publishedCampaigns' => $publishedCampaigns,
                'pendingCampaigns' => $pendingCampaigns,
                'draftCampaigns' => $draftCampaigns,
                'featuredCampaigns' => $featuredCampaigns,
                'trendingCampaigns' => $trendingCampaigns,
                'totalPhotos' => $totalPhotos,
                'pendingReports' => $pendingReports,
                'totalSupporters' => $totalSupporters,
                'totalViews' => $totalViews,
                'totalCategories' => $totalCategories,
                'totalCampaignTypes' => $totalCampaignTypes,
                'activeAds' => $activeAds,
                'totalAdClicks' => $totalAdClicks,
                'activeHeroSlides' => $activeHeroSlides,
                'todayVisitors' => $todayVisitors,
                'last7DaysVisitors' => $last7DaysVisitors,
                'totalPageViews' => $totalPageViews,
            ],
            'dailyVisitors' => $dailyVisitors,
            'quickSettings' => $quickSettings,
            'systemHealth' => [
                'phpVersion' => PHP_VERSION,
                'laravelVersion' => app()->version(),
                'appEnv' => (string) config('app.env', 'production'),
                'appDebug' => (bool) config('app.debug', false),
                'missingTables' => $missingTables,
            ],
            'recentUsers' => $recentUsers,
            'recentCampaigns' => $recentCampaigns,
            'recentReports' => $recentReports,
        ]);
    }

    /**
     * One-click toggle for core platform switches from the Super Admin Overview
     */
    public function quickToggleSetting(Request $request)
    {
        $allowedKeys = [
            'maintenance_mode',
            'allow_guest_downloads',
            'require_login_full_site',
            'require_login_for_tools',
            'require_login_frame_editor',
            'require_login_news_card',
            'require_login_daily_card',
            'require_login_ai_studio',
            'require_login_bg_remover',
            'require_login_resources',
            'require_login_utility_tools',
            'require_campaign_approval',
            'enable_sms_verification',
            'ai_assistant_enabled',
            'enable_ai_bg_removal',
            'hero_slider_enabled',
            'google_login_enabled',
            'google_one_tap_enabled',
            'facebook_login_enabled',
            'enable_sms_otp_login',
            'site_checker_enabled',
            'site_checker_require_login',
            'social_automation_enabled',
            'social_automation_require_pro',
            'news_card_pro_ratios_enabled',
            'news_card_top10_enabled',
            'news_card_photo_effects_enabled',
            'telegram_bot_enabled',
            'whatsapp_bot_enabled',
            'telegram_autopost_enabled',
            'youtube_autopost_enabled',
            'fb_auto_first_comment_enabled',
            'ai_voice_studio_enabled',
            'ai_voice_free_engine_enabled',
            'wp_plugin_download_enabled',
            'video_mp4_export_enabled',
            'manual_payment_enabled',
            'enable_dark_mode',
            'badges_enabled',
            'points_system_enabled',
            'level_system_enabled',
            'achievement_tracking_enabled',
            'premium_portfolio_enabled',
            'require_kyc_for_portfolio',
            'batch_processing_enabled',
            'community_showcase_enabled',
            'custom_fonts_enabled',
            'element_library_enabled',
            'news_card_enabled',
            'daily_card_enabled',
            'daily_autopost_enabled',
            'daily_autopost_require_pro',
            'utility_tools_enabled',
            'design_resources_enabled',
            'polls_enabled',
            'tutorials_enabled',
            'payment_sandbox_mode',
            'bkash_enabled',
            'nagad_enabled',
            'rocket_enabled',
            'sslcommerz_enabled',
            'wallet_payment_enabled',
            'bkash_sandbox_mode',
        ];

        $validated = $request->validate([
            'key' => 'required|string|in:'.implode(',', $allowedKeys),
            'value' => 'nullable|boolean',
        ]);

        $key = $validated['key'];

        if (str_starts_with($key, 'require_login_') && ! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন বাধ্যতামূলক লগইন কন্ট্রোল পরিবর্তন করতে পারবেন।');
        }

        $current = (bool) PlatformSetting::get($key, false);
        $next = array_key_exists('value', $validated) && $validated['value'] !== null
            ? (bool) $validated['value']
            : ! $current;

        PlatformSetting::set($key, $next, 'boolean');

        // Keep allow_guest_downloads consistent when mandatory login is enabled
        if ($next && in_array($key, ['require_login_full_site', 'require_login_for_tools', 'require_login_frame_editor'], true)) {
            PlatformSetting::set('allow_guest_downloads', false, 'boolean');
        }
        PlatformSetting::clearCache();

        $statusLabel = $next ? 'চালু (ON)' : 'বন্ধ (OFF)';

        return back()->with('success', "সেটিং আপডেট হয়েছে: {$key} → {$statusLabel}");
    }

    /**
     * Quick update for site-wide top announcement bar from Overview
     */
    public function updateAnnouncement(Request $request)
    {
        $validated = $request->validate([
            'announcement_enabled' => 'required|boolean',
            'announcement_text' => 'nullable|string|max:500',
        ]);

        PlatformSetting::set('announcement_enabled', (bool) $validated['announcement_enabled'], 'boolean');
        PlatformSetting::set('announcement_text', (string) ($validated['announcement_text'] ?? ''), 'string');

        return back()->with('success', 'অ্যানাউন্সমেন্ট ব্যানার সফলভাবে আপডেট হয়েছে!');
    }

    /**
     * Save global typography, font size scale, primary/secondary accent & text color.
     */
    public function saveAppearanceSettings(Request $request)
    {
        $validated = $request->validate([
            'ui_font_family' => ['required', 'string', 'in:Bornomala,Hind Siliguri,Anek Bangla,Noto Sans Bengali,Baloo Da 2,Mina,Noto Serif Bengali,Tiro Bangla,Inter'],
            'ui_font_scale' => ['required', 'integer', 'min:85', 'max:125'],
            'primary_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'secondary_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'ui_text_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);

        PlatformSetting::set('ui_font_family', $validated['ui_font_family'], 'string');
        PlatformSetting::set('ui_font_scale', (int) $validated['ui_font_scale'], 'integer');
        PlatformSetting::set('primary_color', $validated['primary_color'], 'string');
        PlatformSetting::set('secondary_color', $validated['secondary_color'], 'string');
        PlatformSetting::set('ui_text_color', $validated['ui_text_color'], 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'ফন্ট, লেখার সাইজ ও থিম কালার সফলভাবে সেভ হয়েছে!');
    }

    /**
     * One-click system cache clearing from Admin Console
     */
    public function clearSystemCache()
    {
        try {
            PlatformSetting::clearCache();
            Cache::flush();
            Artisan::call('view:clear');
            Artisan::call('route:clear');
            Artisan::call('config:clear');
        } catch (\Throwable $e) {
            return back()->with('error', 'ক্যাশ ক্লিয়ার করতে সমস্যা হয়েছে: '.$e->getMessage());
        }

        return back()->with('success', 'সব সিস্টেম ও ভিউ ক্যাশ সফলভাবে ক্লিয়ার করা হয়েছে!');
    }

    /**
     * Manage Users
     */
    public function users(Request $request)
    {
        if (! Schema::hasColumn('users', 'profile_completed_at') || ! Schema::hasColumn('users', 'xp_points')) {
            DatabaseAutoHealService::ensure();
        }

        $withCount = ['campaigns'];
        if (Schema::hasTable('generated_photos')) {
            $withCount[] = 'generatedPhotos';
        }
        $query = User::withCount($withCount)->latest();

        if ($search = trim((string) $request->input('search', ''))) {
            $hasPhone = Schema::hasColumn('users', 'phone');
            $query->where(function ($q) use ($search, $hasPhone) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('username', 'like', "%{$search}%");
                if ($hasPhone) {
                    $q->orWhere('phone', 'like', "%{$search}%");
                }
            });
        }

        if ($role = $request->input('role')) {
            $query->where('role', $role);
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($request->input('verified') === '1' && Schema::hasColumn('users', 'is_verified')) {
            $query->where('is_verified', true);
        }

        if ($request->input('profile') === 'complete' && Schema::hasColumn('users', 'profile_completed_at')) {
            $query->whereNotNull('profile_completed_at');
        } elseif ($request->input('profile') === 'incomplete' && Schema::hasColumn('users', 'profile_completed_at')) {
            $query->whereNull('profile_completed_at');
        }

        if ($request->input('sort') === 'xp' && Schema::hasColumn('users', 'xp_points')) {
            $query->reorder()->orderByDesc('xp_points');
        }

        $users = $query->paginate(15)->withQueryString();
        $completionService = app(ProfileCompletionService::class);
        $users->getCollection()->transform(function (User $u) use ($completionService): User {
            try {
                $u->setAttribute('profile_percent', (int) ($completionService->evaluate($u)['percent'] ?? 0));
            } catch (\Throwable) {
                $u->setAttribute('profile_percent', 0);
            }

            return $u;
        });

        $summary = [
            'total' => User::count(),
            'active' => Schema::hasColumn('users', 'status') ? User::where('status', 'active')->count() : User::count(),
            'suspended' => Schema::hasColumn('users', 'status') ? User::where('status', 'suspended')->count() : 0,
            'verified' => Schema::hasColumn('users', 'is_verified') ? User::where('is_verified', true)->count() : 0,
            'complete_profiles' => Schema::hasColumn('users', 'profile_completed_at') ? User::whereNotNull('profile_completed_at')->count() : 0,
        ];

        return Inertia::render('Admin/Users', [
            'users' => $users,
            'summary' => $summary,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'role' => (string) $request->input('role', ''),
                'status' => (string) $request->input('status', ''),
                'verified' => (string) $request->input('verified', ''),
                'profile' => (string) $request->input('profile', ''),
                'sort' => (string) $request->input('sort', ''),
            ],
        ]);
    }

    public function updateUserRole(Request $request, int $id)
    {
        $request->validate(['role' => 'required|in:user,creator,admin,super_admin']);
        $currentUser = Auth::user();
        $targetUser = User::findOrFail($id);

        if ($targetUser->id === $currentUser->id && ! $currentUser->isSuperAdmin()) {
            return back()->with('error', 'নিজের রোল পরিবর্তন করা যাবে না।');
        }

        // Prevent demoting the last remaining Super Admin (prevents total admin lockout)
        if ($targetUser->role === 'super_admin' && $request->role !== 'super_admin') {
            $superAdminCount = User::where('role', 'super_admin')->count();
            if ($superAdminCount <= 1) {
                return back()->with('error', 'কমপক্ষে ১ জন সুপার অ্যাডমিন থাকা বাধ্যতামূলক—শেষ সুপার অ্যাডমিনের রোল নামানো যাবে না।');
            }
        }

        // Only super_admin can modify existing admins/super_admins or promote anyone to admin/super_admin
        if ($targetUser->isAdmin() && ! $currentUser->isSuperAdmin()) {
            return back()->with('error', 'Only Super Admin can modify Admin or Super Admin accounts.');
        }

        if (in_array($request->role, ['admin', 'super_admin'], true) && ! $currentUser->isSuperAdmin()) {
            return back()->with('error', 'Only Super Admin can promote someone to Admin or Super Admin.');
        }

        $oldRole = $targetUser->role;
        $roleService = app(RoleManagementService::class);
        if ($request->role === 'admin' && ! $targetUser->isAdmin()) {
            $check = $roleService->checkAdminPromotionEligibility($targetUser);
            if (! $check['eligible']) {
                return back()->with('error', 'অ্যাডমিন প্রোমোশনের শর্ত পূরণ হয়নি: '.$roleService->failedChecksMessage($check['checks']));
            }
        }

        $targetUser->role = $request->role;
        $targetUser->save();

        $roleService->recordChange(
            actor: $currentUser,
            target: $targetUser,
            oldRole: $oldRole,
            newRole: $targetUser->role,
            reason: $request->input('reason', 'ইউজার ম্যানেজমেন্ট থেকে আপডেট'),
            source: 'users_page',
            ipAddress: $request->ip()
        );

        return back()->with('success', 'User role updated to '.$request->role.'.');
    }

    public function toggleUserStatus(int $id)
    {
        $currentUser = Auth::user();
        $targetUser = User::findOrFail($id);

        if ($targetUser->id === $currentUser->id) {
            return back()->with('error', 'You cannot suspend your own account.');
        }

        if ($targetUser->isAdmin() && ! $currentUser->isSuperAdmin()) {
            return back()->with('error', 'Only Super Admin can suspend an Admin or Super Admin.');
        }

        $targetUser->status = $targetUser->status === 'active' ? 'suspended' : 'active';
        $targetUser->save();

        return back()->with('success', 'User status updated to '.$targetUser->status.'.');
    }

    public function toggleUserVerification(int $id)
    {
        $targetUser = User::findOrFail($id);
        if (! Schema::hasColumn('users', 'is_verified')) {
            try {
                Schema::table('users', function ($table) {
                    $table->boolean('is_verified')->default(false);
                });
            } catch (\Throwable $e) {
            }
        }

        if (Schema::hasColumn('users', 'is_verified')) {
            $targetUser->is_verified = ! $targetUser->is_verified;
            $targetUser->save();
        }

        $statusText = ! empty($targetUser->is_verified) ? 'verified as Official Creator' : 'unverified';

        return back()->with('success', "User {$targetUser->name} is now {$statusText}.");
    }

    public function resetUserPassword(Request $request, int $id)
    {
        $request->validate([
            'password' => 'required|string|min:8',
        ]);

        $currentUser = Auth::user();
        $targetUser = User::findOrFail($id);

        if ($targetUser->isAdmin() && ! $currentUser->isSuperAdmin()) {
            return back()->with('error', 'Only Super Admin can reset an Admin or Super Admin password.');
        }

        $targetUser->password = Hash::make($request->password);
        $targetUser->save();

        return back()->with('success', 'Password reset successfully for '.$targetUser->name.'.');
    }

    public function deleteUser(int $id)
    {
        $currentUser = Auth::user();
        $targetUser = User::findOrFail($id);

        if ($targetUser->id === $currentUser->id) {
            return back()->with('error', 'You cannot delete your own account.');
        }

        if ($targetUser->isAdmin() && ! $currentUser->isSuperAdmin()) {
            return back()->with('error', 'Only Super Admin can delete an Admin or Super Admin account.');
        }

        $targetUser->delete();

        return back()->with('success', 'User deleted successfully.');
    }

    /**
     * Bulk activate, suspend, or verify selected non-self users.
     */
    public function bulkActionUsers(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer'],
            'action' => ['required', 'in:activate,suspend,verify,unverify'],
        ]);

        $currentUser = Auth::user();
        $ids = array_values(array_diff(
            array_unique(array_map('intval', $validated['ids'])),
            [(int) $currentUser->id]
        ));

        if (empty($ids)) {
            return back()->with('error', 'নিজের অ্যাকাউন্টে বাল্ক অ্যাকশন চালানো যাবে না।');
        }

        $query = User::whereIn('id', $ids);
        if (! $currentUser->isSuperAdmin()) {
            $query->whereNotIn('role', ['admin', 'super_admin']);
        } else {
            // Never suspend super_admins in bulk
            if ($validated['action'] === 'suspend') {
                $query->where('role', '!=', 'super_admin');
            }
        }

        $action = (string) $validated['action'];
        $count = match ($action) {
            'activate' => $query->update(['status' => 'active']),
            'suspend' => $query->update(['status' => 'suspended']),
            'verify' => $query->update(['is_verified' => true]),
            'unverify' => $query->update(['is_verified' => false]),
            default => 0,
        };

        return back()->with('success', "{$count} জন ইউজারের উপর বাল্ক অ্যাকশন সম্পন্ন হয়েছে।");
    }

    /**
     * Manage Campaigns
     */
    public function campaigns(Request $request)
    {
        $hasPinnedColumn = Schema::hasColumn('campaigns', 'is_pinned');
        $query = Campaign::with(['creator', 'category']);

        if ($hasPinnedColumn) {
            $query->orderByDesc('is_pinned');
        }

        $query->latest();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($catId = $request->input('category_id')) {
            $query->where('category_id', $catId);
        }

        $pricing = $request->input('pricing');
        if ($pricing === 'pro') {
            $query->where('is_premium', true);
        } elseif ($pricing === 'free') {
            $query->where(function ($q) {
                $q->where('is_premium', false)->orWhereNull('is_premium');
            });
        }

        $curate = $request->input('curate');
        if ($curate === 'pinned' && $hasPinnedColumn) {
            $query->where('is_pinned', true);
        } elseif ($curate === 'featured') {
            $query->where('is_featured', true);
        } elseif ($curate === 'trending') {
            $query->where('is_trending', true);
        }

        $campaigns = $query->paginate(15)->withQueryString();
        $categories = Category::orderBy('name')->get();

        $stats = [
            'total' => Campaign::count(),
            'published' => Campaign::where('status', 'published')->count(),
            'pending' => Campaign::where('status', 'pending')->count(),
            'pro' => Campaign::where('is_premium', true)->count(),
            'pinned' => $hasPinnedColumn ? Campaign::where('is_pinned', true)->count() : 0,
        ];

        return Inertia::render('Admin/Campaigns', [
            'campaigns' => $campaigns,
            'categories' => $categories,
            'stats' => $stats,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'status' => (string) $request->input('status', ''),
                'category_id' => (string) $request->input('category_id', ''),
                'pricing' => (string) $request->input('pricing', ''),
                'curate' => (string) $request->input('curate', ''),
            ],
        ]);
    }

    public function toggleCampaignFeature(int $id)
    {
        $campaign = Campaign::findOrFail($id);
        $campaign->is_featured = ! $campaign->is_featured;
        $campaign->save();

        return back()->with('success', $campaign->is_featured ? 'ফ্রেমটি Featured তালিকায় যুক্ত হয়েছে!' : 'ফ্রেমটি Featured তালিকা থেকে সরানো হয়েছে।');
    }

    public function toggleCampaignTrending(int $id)
    {
        $campaign = Campaign::findOrFail($id);
        $campaign->is_trending = ! $campaign->is_trending;
        $campaign->save();

        return back()->with('success', $campaign->is_trending ? 'ফ্রেমটি Trending তালিকায় যুক্ত হয়েছে!' : 'ফ্রেমটি Trending তালিকা থেকে সরানো হয়েছে।');
    }

    public function toggleCampaignPin(int $id)
    {
        if (! Schema::hasColumn('campaigns', 'is_pinned')) {
            DatabaseAutoHealService::ensure();
        }
        $campaign = Campaign::findOrFail($id);
        $campaign->is_pinned = ! (bool) $campaign->is_pinned;
        $campaign->save();

        return back()->with('success', $campaign->is_pinned ? 'ফ্রেমটি হোমপেজের ১ নম্বরে পিন করা হয়েছে!' : 'ফ্রেমটি আনপিন করা হয়েছে।');
    }

    public function updateCampaignStatus(Request $request, int $id)
    {
        $request->validate([
            'status' => 'required|in:published,draft,pending,rejected,suspended',
        ]);

        $campaign = Campaign::findOrFail($id);
        $oldStatus = $campaign->status;
        $campaign->status = $request->status;
        $campaign->save();

        if ($campaign->creator_id && $oldStatus !== $campaign->status && in_array($campaign->status, ['published', 'rejected'], true)) {
            $title = $campaign->title_bn ?: $campaign->title;
            UserNotification::notifyUser(
                (int) $campaign->creator_id,
                $campaign->status === 'published' ? 'আপনার ফ্রেমটি প্রকাশিত হয়েছে!' : 'আপনার ফ্রেমটি বাতিল করা হয়েছে',
                $campaign->status === 'published'
                    ? "অভিনন্দন! আপনার \"{$title}\" ফ্রেমটি অ্যাডমিন অনুমোদন করেছেন এবং এখন সাইটে লাইভ আছে।"
                    : "আপনার \"{$title}\" ফ্রেমটি মডারেশনে বাতিল করা হয়েছে। প্রয়োজনে সংশোধন করে আবার আপলোড করুন।",
                $campaign->status === 'published' ? 'success' : 'warning',
                $campaign->status === 'published' ? '/campaigns/'.$campaign->slug : '/creator/studio'
            );

            AdminMailService::notifyEvent(
                settingKey: 'auto_email_creator_updates',
                user: (int) $campaign->creator_id,
                subject: $campaign->status === 'published'
                    ? "ATRBD — আপনার ফ্রেম \"{$title}\" লাইভ হয়েছে!"
                    : "ATRBD — আপনার ফ্রেম \"{$title}\" বাতিল হয়েছে",
                body: $campaign->status === 'published'
                    ? "অভিনন্দন! আপনার তৈরি করা ফ্রেম \"{$title}\" অ্যাডমিন অনুমোদন করেছেন এবং এখন ATRBD-তে লাইভ আছে।"
                    : "দুঃখিত, আপনার \"{$title}\" ফ্রেমটি মডারেশনে বাতিল করা হয়েছে। প্রয়োজনে সংশোধন করে আবার আপলোড করুন।",
                actionText: $campaign->status === 'published' ? 'ফ্রেমটি দেখুন' : 'ক্রিয়েটর স্টুডিও',
                actionUrl: url($campaign->status === 'published' ? '/campaigns/'.$campaign->slug : '/creator/studio'),
            );
        }

        $statusLabels = [
            'published' => 'লাইভ (Published)',
            'pending' => 'পেন্ডিং (Pending)',
            'draft' => 'খসড়া (Draft)',
            'rejected' => 'বাতিল (Rejected)',
            'suspended' => 'সাসপেন্ডেড (Suspended)',
        ];
        $statusLabel = $statusLabels[$request->status] ?? $request->status;

        return back()->with('success', 'ফ্রেমের স্ট্যাটাস '.$statusLabel.'-এ আপডেট হয়েছে।');
    }

    public function updateCampaignPricing(Request $request, int $id)
    {
        $validated = $request->validate([
            'is_premium' => ['required', 'boolean'],
            'price' => ['nullable', 'numeric', 'min:0', 'max:50000'],
        ]);

        $campaign = Campaign::findOrFail($id);
        $isPremium = (bool) $validated['is_premium'];
        $requestedPrice = (float) ($validated['price'] ?? 0);
        $fallbackPrice = (float) $campaign->price > 0 ? (float) $campaign->price : 30.0;
        $price = $isPremium ? max(1, $requestedPrice > 0 ? $requestedPrice : $fallbackPrice) : 0.0;

        $campaign->update([
            'is_premium' => $isPremium,
            'price' => $price,
        ]);

        return back()->with('success', $isPremium
            ? 'ফ্রেমটি PRO (৳'.number_format($price, 0).') হিসেবে আপডেট হয়েছে।'
            : 'ফ্রেমটি Free হিসেবে আপডেট হয়েছে।');
    }

    public function adminDeleteCampaign(int $id)
    {
        $campaign = Campaign::findOrFail($id);
        $campaign->delete();

        return back()->with('success', 'ফ্রেমটি সফলভাবে ডিলিট করা হয়েছে।');
    }

    /**
     * Bulk approve/status-change/delete selected campaigns.
     */
    public function bulkActionCampaigns(Request $request)
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer'],
            'action' => ['required', 'in:publish,pending,draft,delete'],
        ]);

        $ids = array_values(array_unique(array_map('intval', $validated['ids'])));
        $action = (string) $validated['action'];

        if ($action === 'delete') {
            $count = Campaign::whereIn('id', $ids)->delete();

            return back()->with('success', "{$count}টি ফ্রেম একসাথে ডিলিট করা হয়েছে।");
        }

        $statusMap = [
            'publish' => 'published',
            'pending' => 'pending',
            'draft' => 'draft',
        ];
        $newStatus = $statusMap[$action] ?? 'published';
        $count = Campaign::whereIn('id', $ids)->update(['status' => $newStatus]);

        return back()->with('success', "{$count}টি ফ্রেমের স্ট্যাটাস আপডেট করা হয়েছে।");
    }

    /**
     * Manage Categories
     */
    public function categories()
    {
        $categories = Category::withCount('campaigns')->orderBy('order')->get();

        return Inertia::render('Admin/Categories', [
            'categories' => $categories,
        ]);
    }

    public function storeCategory(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:100',
            'name_bn' => 'nullable|string|max:100',
            'slug' => 'required|string|unique:categories,slug',
            'description' => 'nullable|string',
            'icon' => 'nullable|string',
            'order' => 'nullable|integer',
        ]);

        Category::create([
            'name' => $request->name,
            'name_bn' => $request->name_bn,
            'slug' => $request->slug,
            'description' => $request->description,
            'icon' => $request->icon ?? 'Briefcase',
            'order' => (int) ($request->order ?? 0),
        ]);

        return back()->with('success', 'Category created successfully.');
    }

    public function updateCategory(Request $request, int $id)
    {
        $request->validate([
            'name' => 'required|string|max:100',
            'name_bn' => 'nullable|string|max:100',
            'slug' => 'required|string|unique:categories,slug,'.$id,
            'description' => 'nullable|string',
            'icon' => 'nullable|string',
            'order' => 'nullable|integer',
        ]);

        $category = Category::findOrFail($id);
        $category->update([
            'name' => $request->name,
            'name_bn' => $request->name_bn,
            'slug' => $request->slug,
            'description' => $request->description,
            'icon' => $request->icon ?? $category->icon ?? 'Briefcase',
            'order' => (int) ($request->order ?? 0),
        ]);

        return back()->with('success', 'Category updated successfully.');
    }

    public function destroyCategory(int $id)
    {
        $category = Category::findOrFail($id);
        if ($category->campaigns()->count() > 0) {
            return back()->with('error', 'Cannot delete this category because campaigns are assigned to it. Move or delete those campaigns first.');
        }

        $category->delete();

        return back()->with('success', 'Category deleted successfully.');
    }

    /**
     * Manage Reports
     */
    public function reports()
    {
        $reports = Schema::hasTable('reports')
            ? Report::with(['campaign', 'reporter'])->latest()->paginate(15)
            : new LengthAwarePaginator([], 0, 15);

        return Inertia::render('Admin/Reports', [
            'reports' => $reports,
        ]);
    }

    public function updateReportStatus(Request $request, int $id)
    {
        $request->validate(['status' => 'required|in:resolved,dismissed,pending']);
        $report = Report::findOrFail($id);
        $report->status = $request->status;
        $report->save();

        return back()->with('success', 'Report status updated.');
    }

    /**
     * Website Settings
     */
    public function settings()
    {
        try {
            HeroSlide::ensureTableExists();
            $heroSlides = Schema::hasTable('hero_slides')
                ? HeroSlide::orderBy('order')->orderBy('id')->get()
                : collect([]);
        } catch (\Throwable $e) {
            $heroSlides = collect([]);
        }

        $allSettings = PlatformSetting::allKeyMap();
        if (! Auth::user()?->isSuperAdmin()) {
            foreach (PlatformSetting::SENSITIVE_KEYS as $sensitiveKey) {
                $allSettings[$sensitiveKey] = '';
            }
        }

        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();
        $dbGoogleId = trim((string) PlatformSetting::get('google_client_id', ''));
        $envGoogleId = trim((string) config('services.google.client_id', ''));
        $dbGoogleSecret = trim((string) PlatformSetting::get('google_client_secret', ''));
        $envGoogleSecret = trim((string) config('services.google.client_secret', ''));

        $dbFbId = trim((string) PlatformSetting::get('facebook_app_id', ''));
        $metaFbId = trim((string) PlatformSetting::get('meta_app_id', ''));
        $envFbId = trim((string) config('services.facebook.client_id', ''));
        $dbFbSecret = trim((string) PlatformSetting::get('facebook_app_secret', ''));
        $metaFbSecret = trim((string) PlatformSetting::get('meta_app_secret', ''));
        $envFbSecret = trim((string) config('services.facebook.client_secret', ''));

        $hasGoogleSecret = $dbGoogleSecret !== '' || $envGoogleSecret !== '';
        $hasGoogleId = $dbGoogleId !== '' || $envGoogleId !== '';
        $hasFbSecret = $dbFbSecret !== '' || $metaFbSecret !== '' || $envFbSecret !== '';
        $hasFbId = $dbFbId !== '' || $metaFbId !== '' || $envFbId !== '';

        return Inertia::render('Admin/Settings', [
            'settings' => $allSettings,
            'seoAudit' => $this->buildSeoAuditSummary(),
            'homeBuilderConfig' => [
                'is_super_admin' => $isSuperAdmin,
                'template' => PlatformSetting::resolvedHomeLayoutTemplate(),
                'templates' => array_values(PlatformSetting::homeLayoutTemplates()),
                'sections' => PlatformSetting::resolvedHomeSections(),
                'default_sections' => PlatformSetting::defaultHomeSections(),
                'primary_section' => (string) PlatformSetting::get('home_primary_section', 'latest'),
            ],
            'socialAuthStatus' => [
                'is_super_admin' => $isSuperAdmin,
                'site_origin' => request()->getSchemeAndHttpHost(),
                'google_configured' => $hasGoogleId && $hasGoogleSecret,
                'has_google_secret' => $hasGoogleSecret,
                'google_source' => $dbGoogleId !== '' ? 'database' : ($envGoogleId !== '' ? 'env' : 'none'),
                'effective_google_client_id' => $dbGoogleId !== '' ? $dbGoogleId : $envGoogleId,
                'google_callback_url' => route('auth.google.callback'),
                'facebook_configured' => $hasFbId && $hasFbSecret,
                'has_facebook_secret' => $hasFbSecret,
                'facebook_source' => $dbFbId !== '' ? 'database' : ($metaFbId !== '' ? 'social_automation' : ($envFbId !== '' ? 'env' : 'none')),
                'effective_facebook_app_id' => $dbFbId !== '' ? $dbFbId : ($metaFbId !== '' ? $metaFbId : $envFbId),
                'facebook_callback_url' => route('auth.facebook.callback'),
            ],
            'heroSlides' => $heroSlides,
            'publishedCampaigns' => Campaign::where('status', 'published')
                ->with(['frames:id,campaign_id,frame_url', 'category:id,name,name_bn'])
                ->select('id', 'title', 'title_bn', 'slug', 'description', 'description_bn', 'frame_url', 'thumbnail_url', 'category_id')
                ->latest()
                ->take(100)
                ->get(),
        ]);
    }

    public function updateSettings(Request $request)
    {
        $data = $request->except(['_token']);
        $defaults = PlatformSetting::defaults();
        $allowedKeys = array_keys($defaults);
        $isSuperAdmin = (bool) Auth::user()?->isSuperAdmin();

        foreach ($data as $key => $val) {
            if (! in_array($key, $allowedKeys, true)) {
                continue;
            }

            if (! $isSuperAdmin && (in_array($key, PlatformSetting::SENSITIVE_KEYS, true) || str_starts_with($key, 'require_login_') || in_array($key, ['home_layout_template', 'home_sections_config'], true))) {
                continue;
            }

            if ($key === 'home_layout_template') {
                $allowedTemplates = array_keys(PlatformSetting::homeLayoutTemplates());
                $val = in_array((string) $val, $allowedTemplates, true) ? (string) $val : 'minimal_mobile';
            }

            if ($key === 'home_sections_config') {
                $val = PlatformSetting::normalizeHomeSections($val);
            }

            if ($key === 'hero_slider_mode') {
                $val = in_array((string) $val, ['hybrid', 'auto', 'manual'], true) ? (string) $val : 'hybrid';
            }

            if ($key === 'hero_slider_auto_source') {
                $val = in_array((string) $val, ['pinned_latest', 'latest', 'trending', 'featured'], true) ? (string) $val : 'pinned_latest';
            }

            if ($key === 'hero_slider_auto_limit') {
                $val = max(1, min(10, (int) $val));
            }

            $blankProtectedSecrets = array_diff(PlatformSetting::SENSITIVE_KEYS, [
                'custom_header_scripts',
                'custom_footer_scripts',
            ]);
            if (in_array($key, $blankProtectedSecrets, true) && trim((string) $val) === '') {
                continue;
            }

            $defaultVal = $defaults[$key];
            if (is_bool($defaultVal)) {
                $type = 'boolean';
                $val = filter_var($val, FILTER_VALIDATE_BOOLEAN);
            } elseif (is_int($defaultVal)) {
                $type = 'integer';
                $val = (int) $val;
            } elseif (is_array($defaultVal)) {
                $type = 'json';
            } else {
                $type = 'string';
            }

            PlatformSetting::set($key, $val, $type);
        }

        PlatformSetting::clearCache();
        Cache::forget('home:payload:v1');

        return back()->with('success', 'Website settings saved and updated in database successfully.');
    }

    /**
     * Save Super Admin Homepage Layout Template & Section Ordering.
     */
    public function saveHomepageLayout(Request $request)
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন হোমপেজ লেআউট পরিবর্তন করতে পারবেন।');
        }

        $allowedTemplates = array_keys(PlatformSetting::homeLayoutTemplates());
        $validated = $request->validate([
            'template' => 'required|string|in:'.implode(',', $allowedTemplates),
            'sections' => 'required|array|min:1',
            'sections.*.key' => 'required|string|max:50',
            'sections.*.enabled' => 'required|boolean',
            'sections.*.label_bn' => 'nullable|string|max:80',
            'sections.*.label_en' => 'nullable|string|max:80',
            'sections.*.mobile_compact' => 'nullable|boolean',
            'sections.*.item_limit' => 'nullable|integer|min:1|max:24',
            'primary_section' => 'nullable|string|in:latest,trending',
        ]);

        $normalized = PlatformSetting::normalizeHomeSections($validated['sections']);

        PlatformSetting::set('home_layout_template', $validated['template'], 'string');
        PlatformSetting::set('home_sections_config', $normalized, 'json');

        if (! empty($validated['primary_section'])) {
            PlatformSetting::set('home_primary_section', $validated['primary_section'], 'string');
        }

        PlatformSetting::clearCache();
        Cache::forget('home:payload:v1');

        if ($request->expectsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'হোমপেজ লেআউট ও সেকশন বিন্যাস সফলভাবে সংরক্ষিত হয়েছে।',
                'template' => $validated['template'],
                'sections' => $normalized,
                'primary_section' => (string) PlatformSetting::get('home_primary_section', 'latest'),
            ]);
        }

        return back()->with('success', 'হোমপেজ লেআউট ও সেকশন বিন্যাস সফলভাবে সংরক্ষিত হয়েছে।');
    }

    /**
     * Reset Homepage Layout Template & Section Ordering to factory defaults.
     */
    public function resetHomepageLayout(Request $request)
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন হোমপেজ লেআউট রিসেট করতে পারবেন।');
        }

        $defaults = PlatformSetting::defaultHomeSections();
        PlatformSetting::set('home_layout_template', 'minimal_mobile', 'string');
        PlatformSetting::set('home_sections_config', $defaults, 'json');
        PlatformSetting::set('home_primary_section', 'latest', 'string');

        PlatformSetting::clearCache();
        Cache::forget('home:payload:v1');

        if ($request->expectsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'হোমপেজ লেআউট ডিফল্ট টেম্পলেটে রিসেট হয়েছে।',
                'template' => 'minimal_mobile',
                'sections' => $defaults,
                'primary_section' => 'latest',
            ]);
        }

        return back()->with('success', 'হোমপেজ লেআউট ডিফল্ট টেম্পলেটে রিসেট হয়েছে।');
    }

    /**
     * Store a new Hero Slide
     */
    public function storeHeroSlide(Request $request)
    {
        HeroSlide::ensureTableExists();

        // Normalize inputs for robust FormData parsing
        if ($request->has('is_active')) {
            $request->merge([
                'is_active' => $request->boolean('is_active'),
            ]);
        }
        if ($request->has('start_date') && trim((string) $request->start_date) === '') {
            $request->merge(['start_date' => null]);
        }
        if ($request->has('end_date') && trim((string) $request->end_date) === '') {
            $request->merge(['end_date' => null]);
        }
        if ($request->has('order') && trim((string) $request->order) === '') {
            $request->merge(['order' => null]);
        }

        $safeUrlRule = function (string $attribute, mixed $value, \Closure $fail): void {
            $trimmed = trim((string) $value);
            if ($trimmed === '') {
                return;
            }
            if (str_starts_with($trimmed, '/') && ! str_starts_with($trimmed, '//')) {
                return;
            }
            if (preg_match('#^https?://#i', $trimmed)) {
                return;
            }
            $fail('লিংকটি অবশ্যই / দিয়ে শুরু অথবা বৈধ http(s):// URL হতে হবে।');
        };

        $request->validate([
            'title' => 'required|string|max:255',
            'title_bn' => 'nullable|string|max:255',
            'subtitle' => 'nullable|string',
            'subtitle_bn' => 'nullable|string',
            'badge_text' => 'nullable|string|max:100',
            'badge_text_bn' => 'nullable|string|max:100',
            'image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:10240',
            'image_url' => ['nullable', 'string', 'max:500', $safeUrlRule],
            'secondary_image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:10240',
            'secondary_image_url' => ['nullable', 'string', 'max:500', $safeUrlRule],
            'cta_text' => 'nullable|string|max:100',
            'cta_text_bn' => 'nullable|string|max:100',
            'cta_link' => ['nullable', 'string', 'max:255', $safeUrlRule],
            'secondary_cta_text' => 'nullable|string|max:100',
            'secondary_cta_text_bn' => 'nullable|string|max:100',
            'secondary_cta_link' => ['nullable', 'string', 'max:255', $safeUrlRule],
            'theme_gradient' => 'nullable|string|max:50',
            'order' => 'nullable|integer|min:0|max:9999',
            'is_active' => 'nullable|boolean',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $imageUrl = $request->input('image_url') ?: '/storage/frames/bangladesh-independence.png';
        if ($request->hasFile('image_file')) {
            $file = $request->file('image_file');
            $fileName = time().'_slide_'.Str::slug($request->title).'.'.$file->getClientOriginalExtension();
            $file->storeAs('hero_slides', $fileName, 'public');

            $storedPath = storage_path('app/public/hero_slides/'.$fileName);
            $publicDir = public_path('storage/hero_slides');
            if (! file_exists($publicDir)) {
                @mkdir($publicDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $publicDir.'/'.$fileName);
            }
            $imageUrl = '/storage/hero_slides/'.$fileName;
        }

        $secImageUrl = trim((string) $request->input('secondary_image_url', '')) ?: null;
        if ($request->hasFile('secondary_image_file')) {
            $file = $request->file('secondary_image_file');
            $fileName = time().'_sec_slide_'.Str::slug($request->title).'.'.$file->getClientOriginalExtension();
            $file->storeAs('hero_slides', $fileName, 'public');

            $storedPath = storage_path('app/public/hero_slides/'.$fileName);
            $publicDir = public_path('storage/hero_slides');
            if (! file_exists($publicDir)) {
                @mkdir($publicDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $publicDir.'/'.$fileName);
            }
            $secImageUrl = '/storage/hero_slides/'.$fileName;
        }

        $order = $request->filled('order')
            ? (int) $request->order
            : ((int) (HeroSlide::max('order') ?? 0) + 1);

        HeroSlide::create([
            'title' => $request->title,
            'title_bn' => $request->title_bn,
            'subtitle' => $request->subtitle,
            'subtitle_bn' => $request->subtitle_bn,
            'badge_text' => $request->badge_text,
            'badge_text_bn' => $request->badge_text_bn,
            'image_url' => $imageUrl,
            'secondary_image_url' => $secImageUrl,
            'cta_text' => $request->cta_text ?: 'Explore Frames',
            'cta_text_bn' => $request->cta_text_bn ?: 'ফ্রেম দেখুন',
            'cta_link' => $request->cta_link ?: '/explore',
            'secondary_cta_text' => $request->secondary_cta_text ?: 'Create Campaign',
            'secondary_cta_text_bn' => $request->secondary_cta_text_bn ?: 'ক্যাম্পেইন শুরু করুন',
            'secondary_cta_link' => $request->secondary_cta_link ?: '/campaigns/create',
            'theme_gradient' => $request->theme_gradient ?: 'violet',
            'order' => $order,
            'is_active' => $request->boolean('is_active', true),
            'start_date' => $request->start_date,
            'end_date' => $request->end_date,
        ]);

        return back()->with('success', 'ইভেন্ট স্লাইড সফলভাবে তৈরি করা হয়েছে।');
    }

    /**
     * Update an existing Hero Slide
     */
    public function updateHeroSlide(Request $request, int $id)
    {
        $slide = HeroSlide::findOrFail($id);

        // Normalize inputs for robust FormData parsing
        if ($request->has('is_active')) {
            $request->merge([
                'is_active' => $request->boolean('is_active'),
            ]);
        }
        if ($request->has('start_date') && trim((string) $request->start_date) === '') {
            $request->merge(['start_date' => null]);
        }
        if ($request->has('end_date') && trim((string) $request->end_date) === '') {
            $request->merge(['end_date' => null]);
        }
        if ($request->has('order') && trim((string) $request->order) === '') {
            $request->merge(['order' => null]);
        }

        $safeUrlRule = function (string $attribute, mixed $value, \Closure $fail): void {
            $trimmed = trim((string) $value);
            if ($trimmed === '') {
                return;
            }
            if (str_starts_with($trimmed, '/') && ! str_starts_with($trimmed, '//')) {
                return;
            }
            if (preg_match('#^https?://#i', $trimmed)) {
                return;
            }
            $fail('লিংকটি অবশ্যই / দিয়ে শুরু অথবা বৈধ http(s):// URL হতে হবে।');
        };

        $request->validate([
            'title' => 'required|string|max:255',
            'title_bn' => 'nullable|string|max:255',
            'subtitle' => 'nullable|string',
            'subtitle_bn' => 'nullable|string',
            'badge_text' => 'nullable|string|max:100',
            'badge_text_bn' => 'nullable|string|max:100',
            'image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:10240',
            'image_url' => ['nullable', 'string', 'max:500', $safeUrlRule],
            'secondary_image_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:10240',
            'secondary_image_url' => ['nullable', 'string', 'max:500', $safeUrlRule],
            'cta_text' => 'nullable|string|max:100',
            'cta_text_bn' => 'nullable|string|max:100',
            'cta_link' => ['nullable', 'string', 'max:255', $safeUrlRule],
            'secondary_cta_text' => 'nullable|string|max:100',
            'secondary_cta_text_bn' => 'nullable|string|max:100',
            'secondary_cta_link' => ['nullable', 'string', 'max:255', $safeUrlRule],
            'theme_gradient' => 'nullable|string|max:50',
            'order' => 'nullable|integer|min:0|max:9999',
            'is_active' => 'nullable|boolean',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
        ]);

        $data = $request->only([
            'title', 'title_bn', 'subtitle', 'subtitle_bn',
            'badge_text', 'badge_text_bn', 'cta_text', 'cta_text_bn',
            'cta_link', 'secondary_cta_text', 'secondary_cta_text_bn',
            'secondary_cta_link', 'theme_gradient', 'order', 'start_date', 'end_date',
        ]);

        if ($request->has('order') && $request->input('order') === null) {
            unset($data['order']);
        }

        if ($request->has('is_active')) {
            $data['is_active'] = $request->boolean('is_active');
        }

        if ($request->filled('image_url')) {
            $data['image_url'] = trim((string) $request->image_url);
        }

        if ($request->hasFile('image_file')) {
            $oldMain = $slide->image_url;
            $file = $request->file('image_file');
            $fileName = time().'_slide_'.Str::slug($request->title).'.'.$file->getClientOriginalExtension();
            $file->storeAs('hero_slides', $fileName, 'public');

            $storedPath = storage_path('app/public/hero_slides/'.$fileName);
            $publicDir = public_path('storage/hero_slides');
            if (! file_exists($publicDir)) {
                @mkdir($publicDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $publicDir.'/'.$fileName);
            }
            $data['image_url'] = '/storage/hero_slides/'.$fileName;
            HeroSlide::cleanupUploadedImage($oldMain);
        }

        if ($request->has('secondary_image_url')) {
            $secVal = trim((string) $request->input('secondary_image_url', ''));
            if ($secVal === '' && ! $request->hasFile('secondary_image_file')) {
                HeroSlide::cleanupUploadedImage($slide->secondary_image_url);
                $data['secondary_image_url'] = null;
            } elseif ($secVal !== '') {
                $data['secondary_image_url'] = $secVal;
            }
        }

        if ($request->hasFile('secondary_image_file')) {
            $oldSec = $slide->secondary_image_url;
            $file = $request->file('secondary_image_file');
            $fileName = time().'_sec_slide_'.Str::slug($request->title).'.'.$file->getClientOriginalExtension();
            $file->storeAs('hero_slides', $fileName, 'public');

            $storedPath = storage_path('app/public/hero_slides/'.$fileName);
            $publicDir = public_path('storage/hero_slides');
            if (! file_exists($publicDir)) {
                @mkdir($publicDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $publicDir.'/'.$fileName);
            }
            $data['secondary_image_url'] = '/storage/hero_slides/'.$fileName;
            HeroSlide::cleanupUploadedImage($oldSec);
        }

        $slide->update($data);

        return back()->with('success', 'ইভেন্ট স্লাইড সফলভাবে আপডেট করা হয়েছে।');
    }

    /**
     * Toggle slide active state
     */
    public function toggleHeroSlide(int $id)
    {
        $slide = HeroSlide::findOrFail($id);
        $slide->is_active = ! $slide->is_active;
        $slide->save();

        return back()->with('success', 'স্লাইড স্ট্যাটাস সফলভাবে পরিবর্তন হয়েছে।');
    }

    /**
     * Reorder slides
     */
    public function reorderHeroSlides(Request $request)
    {
        $validated = $request->validate([
            'orders' => 'required|array|min:1',
            'orders.*' => 'required|integer|min:0|max:9999',
        ]);

        foreach ($validated['orders'] as $id => $order) {
            HeroSlide::whereKey((int) $id)->update(['order' => (int) $order]);
        }

        Cache::forget('home:payload:v1');

        return back()->with('success', 'স্লাইডের ক্রম সফলভাবে সংরক্ষিত হয়েছে।');
    }

    /**
     * Delete a slide
     */
    public function destroyHeroSlide(int $id)
    {
        $slide = HeroSlide::findOrFail($id);
        HeroSlide::cleanupUploadedImage($slide->image_url);
        HeroSlide::cleanupUploadedImage($slide->secondary_image_url);
        $slide->delete();

        return back()->with('success', 'স্লাইড মুছে ফেলা হয়েছে।');
    }

    /**
     * Analytics
     */
    public function analytics()
    {
        $nowDhaka = now('Asia/Dhaka');
        $generatedCount = Schema::hasTable('generated_photos') ? GeneratedPhoto::count() : 0;
        $supporterRowsCount = Schema::hasTable('campaign_supporters') ? CampaignSupporter::count() : 0;

        $stats = [
            'totalUsers' => User::count(),
            'newUsers7d' => User::where('created_at', '>=', $nowDhaka->copy()->subDays(7))->count(),
            'verifiedUsers' => User::where('is_verified', true)->count(),
            'totalCampaigns' => Campaign::count(),
            'publishedCampaigns' => Campaign::where('status', 'published')->count(),
            'totalPhotos' => max($generatedCount, $supporterRowsCount),
            'totalSupporters' => (int) (Campaign::sum('supporters_count') ?? 0),
            'totalCampaignViews' => (int) (Campaign::sum('views_count') ?? 0),
            'topCampaigns' => Campaign::orderByDesc('supporters_count')
                ->orderByDesc('views_count')
                ->take(10)
                ->get(['id', 'title', 'title_bn', 'slug', 'supporters_count', 'views_count', 'status']),
        ];

        $hasVisitsTable = Schema::hasTable('site_visits');
        $visitorStats = [
            'trackingActive' => $hasVisitsTable,
            'todayVisitors' => 0,
            'todayViews' => 0,
            'yesterdayVisitors' => 0,
            'yesterdayViews' => 0,
            'last7DaysVisitors' => 0,
            'last30DaysVisitors' => 0,
            'totalUniqueVisitors' => 0,
            'totalPageViews' => 0,
            'mobileVisitors' => 0,
            'desktopVisitors' => 0,
            'topPages' => [],
            'dailyTrend' => [],
        ];

        if ($hasVisitsTable) {
            $today = $nowDhaka->toDateString();
            $yesterday = $nowDhaka->copy()->subDay()->toDateString();
            $last7Days = $nowDhaka->copy()->subDays(6)->toDateString();
            $last30Days = $nowDhaka->copy()->subDays(29)->toDateString();
            $last14Days = $nowDhaka->copy()->subDays(13)->toDateString();

            $visitorStats['todayVisitors'] = SiteVisit::where('visit_date', $today)->distinct('visitor_hash')->count('visitor_hash');
            $visitorStats['todayViews'] = (int) SiteVisit::where('visit_date', $today)->sum('hits');
            $visitorStats['yesterdayVisitors'] = SiteVisit::where('visit_date', $yesterday)->distinct('visitor_hash')->count('visitor_hash');
            $visitorStats['yesterdayViews'] = (int) SiteVisit::where('visit_date', $yesterday)->sum('hits');
            $visitorStats['last7DaysVisitors'] = SiteVisit::where('visit_date', '>=', $last7Days)->distinct('visitor_hash')->count('visitor_hash');
            $visitorStats['last30DaysVisitors'] = SiteVisit::where('visit_date', '>=', $last30Days)->distinct('visitor_hash')->count('visitor_hash');
            $visitorStats['totalUniqueVisitors'] = SiteVisit::distinct('visitor_hash')->count('visitor_hash');
            $visitorStats['totalPageViews'] = (int) SiteVisit::sum('hits');
            $visitorStats['mobileVisitors'] = SiteVisit::where('visit_date', '>=', $last30Days)->where('device_type', 'mobile')->distinct('visitor_hash')->count('visitor_hash');
            $visitorStats['desktopVisitors'] = SiteVisit::where('visit_date', '>=', $last30Days)->where('device_type', 'desktop')->distinct('visitor_hash')->count('visitor_hash');

            $visitorStats['topPages'] = SiteVisit::where('visit_date', '>=', $last30Days)
                ->selectRaw('path, SUM(hits) as views, COUNT(DISTINCT visitor_hash) as unique_visitors')
                ->groupBy('path')
                ->orderByDesc('views')
                ->take(10)
                ->get();

            $rawDaily = SiteVisit::where('visit_date', '>=', $last14Days)
                ->selectRaw('visit_date, COUNT(DISTINCT visitor_hash) as visitors, SUM(hits) as views')
                ->groupBy('visit_date')
                ->orderBy('visit_date')
                ->get()
                ->keyBy(fn ($row) => Carbon::parse($row->visit_date)->toDateString());

            $trend = [];
            for ($i = 13; $i >= 0; $i--) {
                $d = $nowDhaka->copy()->subDays($i);
                $key = $d->toDateString();
                $row = $rawDaily->get($key);
                $trend[] = [
                    'date' => $d->format('d M'),
                    'iso' => $key,
                    'visitors' => $row ? (int) $row->visitors : 0,
                    'views' => $row ? (int) $row->views : 0,
                ];
            }
            $visitorStats['dailyTrend'] = $trend;
        }

        return Inertia::render('Admin/Analytics', [
            'stats' => $stats,
            'visitorStats' => $visitorStats,
        ]);
    }

    /**
     * Ensure campaign_types table and campaigns columns exist (for shared hosting without CLI migrate)
     */
    private function ensureCampaignTypesSchema(): void
    {
        if (! Schema::hasTable('campaign_types')) {
            Schema::create('campaign_types', function ($table) {
                $table->id();
                $table->string('name');
                $table->string('name_bn')->nullable();
                $table->string('slug')->unique();
                $table->string('icon', 60)->default('Sparkles');
                $table->string('aspect_ratio', 20)->default('1:1');
                $table->json('default_fields')->nullable();
                $table->json('field_presets')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        } elseif (! Schema::hasColumn('campaign_types', 'field_presets')) {
            Schema::table('campaign_types', function ($table) {
                $table->json('field_presets')->nullable()->after('default_fields');
            });
        }

        if (Schema::hasTable('campaigns')) {
            Schema::table('campaigns', function ($table) {
                if (! Schema::hasColumn('campaigns', 'campaign_type_id')) {
                    $table->unsignedBigInteger('campaign_type_id')->nullable()->after('category_id');
                }
                if (! Schema::hasColumn('campaigns', 'layout_config')) {
                    $table->json('layout_config')->nullable()->after('slots_config');
                }
            });
        }
    }

    /**
     * Display Admin Campaign Types Management
     */
    public function campaignTypes()
    {
        $this->ensureCampaignTypesSchema();

        $campaignTypes = CampaignType::withCount('campaigns')
            ->orderByDesc('id')
            ->get();

        return Inertia::render('Admin/CampaignTypes', [
            'campaignTypes' => $campaignTypes,
        ]);
    }

    /**
     * Store a new Campaign Type
     */
    public function storeCampaignType(Request $request)
    {
        $this->ensureCampaignTypesSchema();

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'name_bn' => 'nullable|string|max:100',
            'icon' => 'nullable|string|max:60',
            'aspect_ratio' => 'required|string|in:1:1,4:5,16:9,3:4,9:16',
            'default_fields' => 'nullable|array|max:20',
            'field_presets' => 'nullable|array|max:20',
            'is_active' => 'boolean',
        ]);

        $slug = SeoMetaService::slugify($validated['name'], 'campaign-type');
        if (CampaignType::where('slug', $slug)->exists()) {
            $slug .= '-'.strtolower(Str::random(4));
        }

        CampaignType::create([
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? $validated['name'],
            'slug' => $slug,
            'icon' => $validated['icon'] ?? 'Sparkles',
            'aspect_ratio' => $validated['aspect_ratio'],
            'default_fields' => $validated['default_fields'] ?? ['photo', 'name'],
            'field_presets' => $validated['field_presets'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return back()->with('success', 'ক্যাম্পেইন টাইপ সফলভাবে তৈরি হয়েছে!');
    }

    /**
     * Update an existing Campaign Type
     */
    public function updateCampaignType(Request $request, $id)
    {
        $this->ensureCampaignTypesSchema();
        $campaignType = CampaignType::findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'name_bn' => 'nullable|string|max:100',
            'icon' => 'nullable|string|max:60',
            'aspect_ratio' => 'required|string|in:1:1,4:5,16:9,3:4,9:16',
            'default_fields' => 'nullable|array|max:20',
            'field_presets' => 'nullable|array|max:20',
            'is_active' => 'boolean',
        ]);

        $campaignType->update($validated);

        return back()->with('success', 'ক্যাম্পেইন টাইপ আপডেট সম্পন্ন হয়েছে!');
    }

    /**
     * Delete a Campaign Type
     */
    public function destroyCampaignType($id)
    {
        $campaignType = CampaignType::findOrFail($id);

        if (Schema::hasColumn('campaigns', 'campaign_type_id')) {
            Campaign::where('campaign_type_id', $campaignType->id)->update(['campaign_type_id' => null]);
        }

        $campaignType->delete();

        return back()->with('success', 'ক্যাম্পেইন টাইপ সফলভাবে মুছে ফেলা হয়েছে।');
    }

    /**
     * Display a specific User's full profile and campaigns for Super Admin / Admin
     */
    public function showUser(int $id): InertiaResponse
    {
        $targetUser = User::withCount('campaigns')->findOrFail($id);
        $campaigns = Campaign::where('creator_id', $targetUser->id)
            ->orderByDesc('created_at')
            ->get();

        $totalSupporters = (int) $campaigns->sum('supporters_count');

        $walletTransactions = Schema::hasTable('wallet_transactions')
            ? WalletTransaction::query()
                ->where('user_id', $targetUser->id)
                ->latest()
                ->limit(10)
                ->get()
            : [];

        $latestKyc = Schema::hasTable('kyc_verifications')
            ? KycVerification::query()
                ->where('user_id', $targetUser->id)
                ->latest()
                ->first()
            : null;

        $activeSubscription = Schema::hasTable('user_subscriptions')
            ? UserSubscription::query()
                ->with('plan')
                ->where('user_id', $targetUser->id)
                ->where('status', 'active')
                ->where(function ($q) {
                    $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
                })
                ->latest()
                ->first()
            : null;

        $availablePlans = Schema::hasTable('subscription_plans')
            ? SubscriptionPlan::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->get(['id', 'name', 'name_bn', 'price', 'duration_days', 'reel_limit', 'ai_voice_limit'])
            : [];

        $loginHistories = Schema::hasTable('login_histories')
            ? LoginHistory::query()
                ->where('user_id', $targetUser->id)
                ->latest('logged_in_at')
                ->limit(8)
                ->get(['id', 'ip_address', 'device_label', 'logged_in_at'])
            : [];

        $referralsCount = Schema::hasColumn('users', 'referred_by_id')
            ? User::where('referred_by_id', $targetUser->id)->count()
            : 0;

        $referralEarnings = Schema::hasTable('wallet_transactions')
            ? (float) WalletTransaction::query()
                ->where('user_id', $targetUser->id)
                ->where('type', 'referral')
                ->where('status', 'completed')
                ->sum('amount')
            : 0.0;

        return Inertia::render('Admin/UserProfile', [
            'targetUser' => $targetUser,
            'campaigns' => $campaigns,
            'totalSupporters' => $totalSupporters,
            'walletTransactions' => $walletTransactions,
            'latestKyc' => $latestKyc,
            'activeSubscription' => $activeSubscription,
            'availablePlans' => $availablePlans,
            'loginHistories' => $loginHistories,
            'referralStats' => [
                'count' => $referralsCount,
                'earnings' => $referralEarnings,
                'code' => $targetUser->referral_code,
            ],
        ]);
    }

    /**
     * Dedicated Admin / Super Admin Profile, Security, Sessions & Team Page
     */
    public function adminProfile(): InertiaResponse
    {
        $admin = Auth::user();

        $loginHistories = Schema::hasTable('login_histories')
            ? LoginHistory::query()
                ->where('user_id', $admin->id)
                ->latest('logged_in_at')
                ->limit(10)
                ->get(['id', 'ip_address', 'device_label', 'logged_in_at'])
            : [];

        $adminTeam = User::query()
            ->whereIn('role', ['super_admin', 'admin'])
            ->orderByRaw("CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone', 'role', 'status', 'avatar_url', 'created_at']);

        $platformSummary = [
            'totalUsers' => User::count(),
            'totalCampaigns' => Campaign::count(),
            'pendingCampaigns' => Campaign::where('status', 'pending')->count(),
            'pendingKyc' => Schema::hasTable('kyc_verifications')
                ? KycVerification::where('status', 'pending')->count()
                : 0,
            'maintenanceMode' => (bool) PlatformSetting::get('maintenance_mode', false),
            'bkashEnabled' => (bool) PlatformSetting::get('bkash_enabled', true),
            'phpVersion' => PHP_VERSION,
            'laravelVersion' => app()->version(),
        ];

        return Inertia::render('Admin/Profile', [
            'adminUser' => $admin,
            'loginHistories' => $loginHistories,
            'adminTeam' => $adminTeam,
            'platformSummary' => $platformSummary,
        ]);
    }

    /**
     * Update current Admin's own profile & avatar
     */
    public function updateAdminProfile(Request $request): RedirectResponse
    {
        $admin = Auth::user();
        if ($request->has('phone')) {
            $request->merge(['phone' => SmsService::normalizeLocalBdPhone($request->input('phone'))]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email,'.$admin->id],
            'phone' => ['nullable', 'string', 'regex:/^01[3-9]\d{8}$/', 'unique:users,phone,'.$admin->id],
            'bio' => ['nullable', 'string', 'max:500'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'phone.regex' => 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
            'phone.unique' => 'এই মোবাইল নম্বরটি ইতিমধ্যে অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।',
        ]);

        unset($validated['avatar']);

        if ($request->hasFile('avatar') && $request->file('avatar')->isValid()) {
            $file = $request->file('avatar');
            $ext = strtolower((string) ($file->getClientOriginalExtension() ?: 'jpg'));
            $filename = time().'_adm'.$admin->id.'_'.bin2hex(random_bytes(3)).'.'.$ext;
            $file->storeAs('avatars', $filename, 'public');

            $storedPath = storage_path('app/public/avatars/'.$filename);
            $pubDir = public_path('storage/avatars');
            if (! is_dir($pubDir)) {
                @mkdir($pubDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $pubDir.'/'.$filename);
                @chmod($pubDir.'/'.$filename, 0644);
            }

            $admin->avatar_url = '/storage/avatars/'.$filename;
        }

        $admin->fill($validated);
        $admin->save();

        return back()->with('success', 'অ্যাডমিন প্রোফাইল সফলভাবে আপডেট হয়েছে।');
    }

    /**
     * Change current Admin's password
     */
    public function updateAdminPassword(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $admin = Auth::user();
        $admin->password = Hash::make($validated['password']);
        $admin->save();

        return back()->with('success', 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।');
    }

    /**
     * Log out current Admin from all other devices/browsers
     */
    public function logoutOtherSessions(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        Auth::logoutOtherDevices($validated['password']);

        return back()->with('success', 'অন্য সব ডিভাইসের সেশন সফলভাবে লগআউট করা হয়েছে।');
    }

    /**
     * Adjust a user's wallet balance directly from Admin User Profile
     */
    public function adjustUserWallet(Request $request, int $id): RedirectResponse
    {
        $currentUser = Auth::user();
        if (! $currentUser->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ইউজারের ওয়ালেট ব্যালেন্স পরিবর্তন করতে পারবেন।');
        }

        $targetUser = User::findOrFail($id);

        $validated = $request->validate([
            'direction' => ['required', 'in:credit,debit'],
            'amount' => ['required', 'numeric', 'min:1', 'max:500000'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $amount = round((float) $validated['amount'], 2);
        $direction = $validated['direction'];
        $note = trim((string) ($validated['note'] ?? ''));

        $error = null;

        DB::transaction(function () use ($targetUser, $amount, $direction, $note, &$error) {
            $locked = User::query()->whereKey($targetUser->id)->lockForUpdate()->firstOrFail();
            $currentBalance = (float) ($locked->wallet_balance ?? 0);

            if ($direction === 'debit' && $currentBalance < $amount) {
                $error = 'ইউজারের ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই।';

                return;
            }

            $newBalance = $direction === 'credit'
                ? $currentBalance + $amount
                : $currentBalance - $amount;

            $locked->wallet_balance = $newBalance;
            $locked->save();

            if (Schema::hasTable('wallet_transactions')) {
                WalletTransaction::create([
                    'user_id' => $locked->id,
                    'type' => $direction === 'credit' ? 'deposit' : 'withdraw',
                    'amount' => $amount,
                    'balance_after' => $newBalance,
                    'gateway' => 'admin_manual',
                    'status' => 'completed',
                    'note' => $note !== '' ? $note : ($direction === 'credit' ? 'Admin Wallet Credit' : 'Admin Wallet Debit'),
                ]);
            }
        });

        if ($error !== null) {
            return back()->with('error', $error);
        }

        $label = $direction === 'credit' ? "৳{$amount} যোগ করা হয়েছে" : "৳{$amount} কর্তন করা হয়েছে";
        UserNotification::notifyUser(
            $targetUser->id,
            'ওয়ালেট ব্যালেন্স আপডেট',
            "অ্যাডমিন আপনার ওয়ালেটে {$label}।".($note !== '' ? " নোট: {$note}" : ''),
            'wallet',
            '/dashboard/transactions'
        );

        return back()->with('success', "{$targetUser->name}-এর ওয়ালেটে {$label}।");
    }

    /**
     * Manually assign or extend a user's subscription plan from Admin User Profile
     */
    public function assignUserSubscription(Request $request, int $id): RedirectResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ম্যানুয়ালি সাবস্ক্রিপশন সক্রিয় করতে পারবেন।');
        }

        $targetUser = User::findOrFail($id);

        if (! Schema::hasTable('user_subscriptions') || ! Schema::hasTable('subscription_plans')) {
            return back()->with('error', 'সাবস্ক্রিপশন টেবিল ডাটাবেজে পাওয়া যায়নি।');
        }

        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:subscription_plans,id'],
            'duration_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
        ]);

        $plan = SubscriptionPlan::findOrFail($validated['plan_id']);
        $days = (int) ($validated['duration_days'] ?: $plan->duration_days ?: 30);

        UserSubscription::query()
            ->where('user_id', $targetUser->id)
            ->where('status', 'active')
            ->update(['status' => 'expired']);

        UserSubscription::create([
            'user_id' => $targetUser->id,
            'subscription_plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now(),
            'ends_at' => now()->addDays($days),
            'remaining_reels' => (int) ($plan->reel_limit ?? 0),
            'remaining_voices' => (int) ($plan->ai_voice_limit ?? 0),
        ]);

        UserNotification::notifyUser(
            $targetUser->id,
            'প্রিমিয়াম প্যাকেজ সক্রিয় হয়েছে',
            "অ্যাডমিন আপনার অ্যাকাউন্টে {$plan->name} ({$days} দিন) চালু করেছেন।",
            'subscription',
            '/dashboard'
        );

        return back()->with('success', "{$targetUser->name}-এর জন্য {$plan->name} ({$days} দিন) চালু করা হয়েছে।");
    }

    /**
     * Send a direct in-app notification to a user from Admin User Profile
     */
    public function sendUserNotification(Request $request, int $id): RedirectResponse
    {
        $targetUser = User::findOrFail($id);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:1000'],
            'link' => ['nullable', 'string', 'max:255'],
        ]);

        UserNotification::notifyUser(
            $targetUser->id,
            $validated['title'],
            $validated['message'],
            'admin',
            $validated['link'] ?: '/dashboard'
        );

        return back()->with('success', "{$targetUser->name}-কে নটিফিকেশন পাঠানো হয়েছে।");
    }

    /**
     * Update a User's profile details (Super Admin only for super_admin targets)
     */
    public function updateUserProfile(Request $request, int $id)
    {
        $targetUser = User::findOrFail($id);
        $currentUser = Auth::user();

        if ($targetUser->isAdmin() && $targetUser->id !== $currentUser->id && ! $currentUser->isSuperAdmin()) {
            abort(403, 'Only Super Admin can edit another Admin or Super Admin profile.');
        }

        if ($request->has('phone')) {
            $request->merge(['phone' => SmsService::normalizeLocalBdPhone($request->input('phone'))]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email,'.$targetUser->id,
            'phone' => ['nullable', 'string', 'regex:/^01[3-9]\d{8}$/', 'unique:users,phone,'.$targetUser->id],
            'bio' => 'nullable|string|max:500',
        ], [
            'phone.regex' => 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
            'phone.unique' => 'এই মোবাইল নম্বরটি ইতিমধ্যে অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।',
        ]);

        if (array_key_exists('phone', $validated) && $validated['phone'] !== $targetUser->phone) {
            $validated['phone_verified_at'] = null;
        }

        $targetUser->update($validated);

        return back()->with('success', 'User profile updated successfully.');
    }

    /**
     * Toggle a user's mobile phone verification status (Super Admin / Admin)
     */
    public function togglePhoneVerification(int $id)
    {
        $targetUser = User::findOrFail($id);
        $currentUser = Auth::user();

        if ($targetUser->isAdmin() && ! $currentUser->isSuperAdmin()) {
            abort(403, 'Only Super Admin can modify an Admin or Super Admin phone verification.');
        }

        $targetUser->update([
            'phone_verified_at' => $targetUser->phone_verified_at ? null : now(),
        ]);

        return back()->with('success', 'User phone verification status updated.');
    }

    /**
     * Impersonate a user (Super Admin only)
     */
    public function impersonateUser(int $id)
    {
        $currentUser = Auth::user();
        if (! $currentUser->isSuperAdmin()) {
            abort(403, 'Only Super Admin can log in as another user.');
        }

        $targetUser = User::findOrFail($id);
        if ($targetUser->id === $currentUser->id) {
            return back()->with('error', 'You are already logged in as this user.');
        }

        session(['impersonator_id' => $currentUser->id]);
        Auth::login($targetUser);

        return redirect('/dashboard')->with('success', "Logged in as {$targetUser->name}");
    }

    /**
     * AI Safety & Bilingual SEO Audit for any Campaign inside Admin Panel.
     */
    public function aiAuditCampaign(int $id, AiProviderService $aiService, AiUsageService $usageService): JsonResponse
    {
        $campaign = Campaign::with('category:id,name,name_bn')->findOrFail($id);
        $haystack = trim("{$campaign->title} {$campaign->title_bn} {$campaign->description} {$campaign->description_bn} {$campaign->tags}");
        $sensitive = app(NewsAutomationService::class)->detectSensitiveTopic($campaign->title.' '.$campaign->title_bn, (string) ($campaign->description.' '.$campaign->description_bn));

        $cfg = $aiService->activeConfig(null, 'copy');
        $audit = [
            'risk_level' => $sensitive ? 'medium' : 'low',
            'verdict' => $sensitive ? "সতর্কতা: {$sensitive}" : 'নিরাপদ ও প্রকাশযোগ্য',
            'notes' => [],
            'suggested_tags' => (string) ($campaign->tags ?? ''),
        ];
        $engineUsed = 'local';

        if ($cfg['configured']) {
            $prompt = "You are a platform trust & SEO moderator for ATRBD (atrbd.com).\n"
                ."Inspect this campaign frame metadata and return ONLY a valid JSON object:\n"
                ."{\"risk_level\":\"low|medium|high\",\"verdict\":\"Short Bengali summary max 10 words\",\"notes\":[\"point 1 in Bengali\",\"point 2 in Bengali\"],\"suggested_tags\":\"5,comma,separated,seo,tags\"}\n\n"
                .'Category: '.($campaign->category?->name ?? 'General')."\n{$haystack}";

            $res = $aiService->generateText($prompt, 420, '', 'copy');
            $usageService->logUsage('campaign_audit', $campaign->title, (string) ($res['text'] ?? ''), $res, request(), 'copy', 1);

            if ($res['ok'] && ! empty($res['text'])) {
                $clean = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($res['text'])) ?? trim($res['text']);
                $decoded = json_decode($clean, true);
                if (! is_array($decoded) && preg_match('/\{[\s\S]*\}/', $clean, $m)) {
                    $decoded = json_decode($m[0], true);
                }
                if (is_array($decoded) && ! empty($decoded['verdict'])) {
                    $audit = [
                        'risk_level' => in_array($decoded['risk_level'] ?? 'low', ['low', 'medium', 'high'], true) ? $decoded['risk_level'] : 'low',
                        'verdict' => trim((string) $decoded['verdict']),
                        'notes' => array_values(array_slice(array_filter(array_map('strval', (array) ($decoded['notes'] ?? []))), 0, 4)),
                        'suggested_tags' => trim((string) ($decoded['suggested_tags'] ?? $campaign->tags ?? '')),
                    ];
                    $engineUsed = $res['provider'];
                }
            }
        }

        if ($audit['notes'] === []) {
            $notes = [];
            if ($sensitive) {
                $notes[] = "সংবেদনশীল টপিক সনাক্ত ({$sensitive}) — অনুমোদনের আগে ফ্রেম ইমেজ যাচাই করুন।";
            } else {
                $notes[] = 'টেক্সট ও বর্ণনায় কোনো ক্ষতিকর বা নিষিদ্ধ কীওয়ার্ড পাওয়া যায়নি।';
            }
            if (trim((string) $campaign->title_bn) === '') {
                $notes[] = 'বাংলা শিরোনাম (`title_bn`) ফাঁকা আছে — সার্চ র‍্যাঙ্কিংয়ের জন্য বাংলা শিরোনাম যোগ করুন।';
            }
            if (trim((string) $campaign->tags) === '') {
                $notes[] = 'ট্যাগ (`tags`) ফাঁকা আছে — ৫টি প্রাসঙ্গিক ট্যাগ দিলে সার্চে সহজে আসবে।';
            }
            $audit['notes'] = $notes;
        }

        return response()->json([
            'success' => true,
            'engine' => $engineUsed,
            'audit' => $audit,
        ]);
    }

    /**
     * Rebuild cached dynamic XML sitemap on demand.
     */
    public function rebuildSitemap(): JsonResponse
    {
        SitemapController::clearCache();

        $campaigns = Schema::hasTable('campaigns')
            ? Campaign::where('status', 'published')->where('visibility', 'public')->count()
            : 0;
        $categories = Schema::hasTable('categories') ? Category::count() : 0;
        $resources = Schema::hasTable('design_resources') ? DesignResource::where('status', 'published')->count() : 0;

        return response()->json([
            'success' => true,
            'sitemap_url' => url('/sitemap.xml'),
            'robots_url' => url('/robots.txt'),
            'estimated_urls' => 34 + $campaigns + $categories + $resources,
            'mode' => $campaigns > 500 ? 'sitemapindex' : 'urlset',
            'rebuilt_at' => now()->format('Y-m-d H:i:s'),
        ]);
    }

    /**
     * Upload a custom default 1200x630 Open Graph share banner.
     */
    public function uploadOgBanner(Request $request): JsonResponse
    {
        $request->validate([
            'og_image' => ['required', 'image', 'mimes:png,jpg,jpeg,webp', 'max:5120'],
        ]);

        $file = $request->file('og_image');
        $ext = strtolower((string) ($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'png'));
        $fileName = 'og_default_'.time().'.'.$ext;

        $dir = storage_path('app/public/seo');
        $pubDir = public_path('storage/seo');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        if (! is_dir($pubDir)) {
            @mkdir($pubDir, 0755, true);
        }

        $file->storeAs('seo', $fileName, 'public');
        $stored = $dir.'/'.$fileName;
        if (file_exists($stored)) {
            @chmod($stored, 0644);
            @copy($stored, $pubDir.'/'.$fileName);
            @chmod($pubDir.'/'.$fileName, 0644);
        }

        $url = '/storage/seo/'.$fileName;
        PlatformSetting::set('og_default_image', $url, 'string');
        PlatformSetting::clearCache();

        return response()->json([
            'success' => true,
            'url' => $url,
            'message' => 'ডিফল্ট OG শেয়ার ব্যানার সফলভাবে আপলোড ও সেভ হয়েছে।',
        ]);
    }

    /**
     * 1-Click AI SEO meta title, description & keywords generator using AiProviderService.
     */
    public function generateSeoMeta(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'topic' => ['nullable', 'string', 'max:180'],
            'language' => ['nullable', 'in:bn,en,both'],
        ]);

        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $campaignsCount = Schema::hasTable('campaigns')
            ? Campaign::where('status', 'published')->where('visibility', 'public')->count()
            : 0;
        $categoriesCount = Schema::hasTable('categories') ? Category::count() : 0;
        $focus = trim((string) ($validated['topic'] ?? 'ফটো ফ্রেম, টুইবন, নিউজ ফটো কার্ড ও AI ডিজাইন স্টুডিও'));
        $lang = (string) ($validated['language'] ?? 'bn');

        $prompt = "You are an expert Bangladeshi SEO strategist for {$siteName} (atrbd.com), which currently hosts {$campaignsCount} public photo frame campaigns and {$categoriesCount} categories.\n"
            ."Focus topic: {$focus}\n"
            ."Target language: {$lang}.\n"
            .'Return STRICT valid JSON only (no markdown fences) with exact keys: '
            .'{"meta_title": "<50-60 chars>", "meta_description": "<125-155 chars>", "meta_keywords": "<8-12 comma-separated keywords>"}.';

        $meta = null;
        $engine = 'local-fallback';

        try {
            $ai = app(AiProviderService::class);
            $res = $ai->generateText(
                prompt: $prompt,
                maxTokens: 320,
                systemPrompt: 'Respond ONLY with a valid JSON object containing meta_title, meta_description, and meta_keywords.',
                task: 'seo'
            );

            if (! empty($res['ok']) && ! empty($res['text'])) {
                $clean = trim((string) $res['text']);
                $clean = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $clean) ?? $clean;
                $decoded = json_decode($clean, true);
                if (is_array($decoded) && ! empty($decoded['meta_title']) && ! empty($decoded['meta_description'])) {
                    $meta = [
                        'meta_title' => Str::limit(trim((string) $decoded['meta_title']), 70, ''),
                        'meta_description' => Str::limit(trim((string) $decoded['meta_description']), 165, ''),
                        'meta_keywords' => trim((string) ($decoded['meta_keywords'] ?? '')),
                    ];
                    $engine = (string) ($res['provider'] ?? 'ai');
                }
            }
        } catch (\Throwable $e) {
            // Fall through to deterministic SEO copy
        }

        if (! $meta) {
            $meta = $lang === 'en'
                ? [
                    'meta_title' => "{$siteName} — Photo Frame, News Card & AI Design Studio",
                    'meta_description' => "Create HD Bangladeshi photo frames, twibbons, news photo cards, and remove image backgrounds in 1 click on {$siteName} (atrbd.com).",
                    'meta_keywords' => 'atrbd, photo frame bangladesh, twibbon maker, news photo card, ai background remover, campaign frame, atrbd.com',
                ]
                : [
                    'meta_title' => "{$siteName} — বাংলা ফটো ফ্রেম, নিউজ কার্ড ও AI ডিজাইন স্টুডিও",
                    'meta_description' => "{$focus} তৈরি করুন ১ ক্লিকেই। {$siteName} (atrbd.com)-এ পান HD ফটো ফ্রেম, নিউজ কার্ড মেকার, AI ব্যাকগ্রাউন্ড রিমুভার ও ১২+ ফ্রি বাংলাদেশি টুল।",
                    'meta_keywords' => 'atrbd, ফটো ফ্রেম, টুইবন বাংলাদেশ, নিউজ ফটো কার্ড মেকার, photo frame bangladesh, news card maker, ai background remover, atrbd.com',
                ];
        }

        return response()->json([
            'success' => true,
            'engine' => $engine,
            'meta' => $meta,
        ]);
    }

    /**
     * Build lightweight SEO health audit metrics for the Admin SEO Studio tab.
     *
     * @return array<string, mixed>
     */
    private function buildSeoAuditSummary(): array
    {
        $publishedCampaigns = 0;
        $missingDesc = 0;
        $missingTags = 0;
        $missingBnTitle = 0;
        $samples = [];

        if (Schema::hasTable('campaigns')) {
            $pubQuery = Campaign::where('status', 'published')->where('visibility', 'public');
            $publishedCampaigns = (clone $pubQuery)->count();
            $missingDesc = (clone $pubQuery)->where(function ($q): void {
                $q->whereNull('description')->orWhere('description', '');
            })->where(function ($q): void {
                $q->whereNull('description_bn')->orWhere('description_bn', '');
            })->count();
            $missingTags = (clone $pubQuery)->where(function ($q): void {
                $q->whereNull('tags')->orWhere('tags', '');
            })->count();
            $missingBnTitle = (clone $pubQuery)->where(function ($q): void {
                $q->whereNull('title_bn')->orWhere('title_bn', '');
            })->count();

            $samples = (clone $pubQuery)
                ->where(function ($q): void {
                    $q->whereNull('description')->orWhere('description', '')
                        ->orWhereNull('tags')->orWhere('tags', '');
                })
                ->select('id', 'title', 'title_bn', 'slug', 'description', 'description_bn', 'tags')
                ->latest('updated_at')
                ->take(6)
                ->get()
                ->map(fn (Campaign $c) => [
                    'id' => $c->id,
                    'title' => $c->title_bn ?: $c->title,
                    'slug' => $c->slug,
                    'missing_description' => trim((string) ($c->description.$c->description_bn)) === '',
                    'missing_tags' => trim((string) $c->tags) === '',
                ])
                ->all();
        }

        $categoriesTotal = Schema::hasTable('categories') ? Category::count() : 0;
        $categoriesMissingDesc = Schema::hasTable('categories')
            ? Category::where(function ($q): void {
                $q->whereNull('description')->orWhere('description', '');
            })->where(function ($q): void {
                $q->whereNull('description_bn')->orWhere('description_bn', '');
            })->count()
            : 0;

        $resourcesTotal = Schema::hasTable('design_resources') ? DesignResource::where('status', 'published')->count() : 0;
        $resourcesMissingDesc = Schema::hasTable('design_resources')
            ? DesignResource::where('status', 'published')->where(function ($q): void {
                $q->whereNull('description')->orWhere('description', '');
            })->count()
            : 0;

        return [
            'site_origin' => request()->getSchemeAndHttpHost(),
            'sitemap_url' => url('/sitemap.xml'),
            'robots_url' => url('/robots.txt'),
            'default_og_exists' => file_exists(public_path('images/og-default.png')),
            'published_campaigns' => $publishedCampaigns,
            'campaigns_missing_description' => $missingDesc,
            'campaigns_missing_tags' => $missingTags,
            'campaigns_missing_bn_title' => $missingBnTitle,
            'categories_total' => $categoriesTotal,
            'categories_missing_description' => $categoriesMissingDesc,
            'resources_total' => $resourcesTotal,
            'resources_missing_description' => $resourcesMissingDesc,
            'estimated_urls' => 34 + $publishedCampaigns + $categoriesTotal + $resourcesTotal,
            'sample_issues' => $samples,
        ];
    }

    /**
     * Stop impersonating and return to Super Admin account
     */
    public function stopImpersonating()
    {
        $impersonatorId = session()->pull('impersonator_id');
        if (! $impersonatorId) {
            return redirect('/dashboard');
        }

        $superAdmin = User::findOrFail($impersonatorId);
        Auth::login($superAdmin);

        return redirect('/admin/users')->with('success', 'Returned to Super Admin account.');
    }
}
