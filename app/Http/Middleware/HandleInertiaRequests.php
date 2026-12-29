<?php

namespace App\Http\Middleware;

use App\Models\Advertisement;
use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\CreatorApplication;
use App\Models\DesignResource;
use App\Models\KycVerification;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\Report;
use App\Models\SupportTicket;
use App\Models\UserNotification;
use App\Models\WalletTransaction;
use App\Services\ProfileCompletionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => function () use ($request) {
                    $u = $request->user();
                    if (! $u) {
                        return null;
                    }
                    $arr = $u->toArray();
                    $isPro = false;
                    $purchasedCampaignIds = [];

                    try {
                        $isPro = $u->hasActiveProSubscription();
                    } catch (\Throwable) {
                    }

                    $purchasedCacheKey = "inertia:purchased_campaigns:{$u->id}";
                    $purchasedCampaignIds = ! app()->runningUnitTests()
                        ? Cache::remember($purchasedCacheKey, 30, function () use ($u): array {
                            if (! Schema::hasTable('purchased_items')) {
                                return [];
                            }
                            try {
                                return PurchasedItem::where('user_id', $u->id)
                                    ->where('purchasable_type', Campaign::class)
                                    ->pluck('purchasable_id')
                                    ->map(fn ($id) => (int) $id)
                                    ->all();
                            } catch (\Throwable) {
                                return [];
                            }
                        })
                        : (Schema::hasTable('purchased_items')
                            ? PurchasedItem::where('user_id', $u->id)
                                ->where('purchasable_type', Campaign::class)
                                ->pluck('purchasable_id')
                                ->map(fn ($id) => (int) $id)
                                ->all()
                            : []);

                    $arr['is_pro'] = $isPro;
                    $arr['purchased_campaign_ids'] = $purchasedCampaignIds;
                    $arr['profile_completion'] = app(ProfileCompletionService::class)->compactSummary($u);

                    return $arr;
                },
                'impersonating' => $request->session()->has('impersonator_id'),
                'permissions' => fn () => $request->user() ? $request->user()->effectivePermissions() : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'login_required_notice' => fn () => $request->session()->get('login_required_notice'),
                'two_factor_recovery_codes' => fn () => $request->session()->get('two_factor_recovery_codes'),
                'generated_invite_url' => fn () => $request->session()->get('generated_invite_url'),
            ],
            'notifications_summary' => function () use ($request) {
                $user = $request->user();
                if (! $user) {
                    return ['unreadCount' => 0, 'items' => []];
                }
                $loader = function () use ($user) {
                    if (! Schema::hasTable('user_notifications')) {
                        return ['unreadCount' => 0, 'items' => []];
                    }
                    try {
                        return [
                            'unreadCount' => UserNotification::where('user_id', $user->id)->whereNull('read_at')->count(),
                            'items' => UserNotification::where('user_id', $user->id)->latest()->take(6)->get(),
                        ];
                    } catch (\Throwable) {
                        return ['unreadCount' => 0, 'items' => []];
                    }
                };

                return app()->runningUnitTests()
                    ? $loader()
                    : Cache::remember("inertia:notif:{$user->id}", 20, $loader);
            },
            'platform_settings' => fn () => PlatformSetting::publicKeyMap(),
            'admin_badges' => function () use ($request) {
                $user = $request->user();
                if (! $user || ! $user->isAdmin() || ! $request->is('admin', 'admin/*')) {
                    return null;
                }

                $loader = function () {
                    try {
                        $pendingReports = Schema::hasTable('reports') ? Report::where('status', 'pending')->count() : 0;
                        $pendingCampaigns = Schema::hasTable('campaigns') ? Campaign::where('status', 'pending')->count() : 0;
                        $pendingResources = Schema::hasTable('design_resources') ? DesignResource::where('status', 'pending')->count() : 0;
                        $pendingKyc = Schema::hasTable('kyc_verifications') ? KycVerification::where('status', 'pending')->count() : 0;
                        $pendingWithdrawals = Schema::hasTable('wallet_transactions')
                            ? WalletTransaction::where('type', 'withdraw')->where('status', 'pending')->count()
                            : 0;
                        $openTickets = Schema::hasTable('support_tickets')
                            ? SupportTicket::whereIn('status', ['open', 'in_progress'])->count()
                            : 0;
                        $pendingSupporters = Schema::hasTable('campaign_supporters')
                            ? CampaignSupporter::where('status', 'pending')->whereNotNull('photo_url')->where('photo_url', '!=', '')->count()
                            : 0;
                        $pendingCreatorApps = Schema::hasTable('creator_applications')
                            ? CreatorApplication::where('status', 'pending')->count()
                            : 0;

                        return [
                            'pendingReports' => $pendingReports,
                            'pendingCampaigns' => $pendingCampaigns,
                            'pendingResources' => $pendingResources,
                            'pendingKyc' => $pendingKyc,
                            'pendingWithdrawals' => $pendingWithdrawals,
                            'openTickets' => $openTickets,
                            'pendingSupporters' => $pendingSupporters,
                            'pendingCreatorApps' => $pendingCreatorApps,
                            'pendingHubTasks' => $pendingKyc + $pendingWithdrawals,
                            'totalPending' => $pendingReports + $pendingCampaigns + $pendingResources + $pendingKyc + $pendingWithdrawals + $openTickets + $pendingSupporters + $pendingCreatorApps,
                        ];
                    } catch (\Throwable $e) {
                        return [
                            'pendingReports' => 0,
                            'pendingCampaigns' => 0,
                            'pendingResources' => 0,
                            'pendingKyc' => 0,
                            'pendingWithdrawals' => 0,
                            'openTickets' => 0,
                            'pendingSupporters' => 0,
                            'pendingCreatorApps' => 0,
                            'pendingHubTasks' => 0,
                            'totalPending' => 0,
                        ];
                    }
                };

                return app()->runningUnitTests()
                    ? $loader()
                    : Cache::remember('inertia:admin_badges', 30, $loader);
            },
            'active_ads' => function () use ($request) {
                $user = $request->user();
                $audienceKey = $user ? ($user->isAdmin() ? 'admin' : ($user->hasActiveProSubscription() ? 'pro' : 'user')) : 'guest';
                $loader = function () use ($user) {
                    try {
                        if (! Schema::hasTable('advertisements')) {
                            return (object) [];
                        }
                        $ads = Advertisement::active()
                            ->forAudience($user)
                            ->get();

                        return $ads->groupBy('slot');
                    } catch (\Throwable $e) {
                        return (object) [];
                    }
                };

                return app()->runningUnitTests()
                    ? $loader()
                    : Cache::remember("inertia:ads:{$audienceKey}", 60, $loader);
            },
            'ads_meta' => function () {
                try {
                    return [
                        'placeholder_enabled' => (bool) PlatformSetting::get('ads_placeholder_enabled', false),
                        'placeholder_url' => (string) PlatformSetting::get('ads_placeholder_url', '/contact'),
                    ];
                } catch (\Throwable) {
                    return [
                        'placeholder_enabled' => false,
                        'placeholder_url' => '/contact',
                    ];
                }
            },
            'active_campaigns_pool' => function () use ($request) {
                if ($request->is('admin', 'admin/*')) {
                    return [];
                }

                try {
                    return Cache::remember(
                        'active_campaigns_pool_v2',
                        300,
                        fn () => Campaign::where('status', 'published')
                            ->where('visibility', 'public')
                            ->select('id', 'title', 'title_bn', 'slug', 'frame_url', 'thumbnail_url', 'category_id', 'supporters_count', 'tags', 'slots_config')
                            ->with(['category:id,name,name_bn,slug'])
                            ->orderByDesc('supporters_count')
                            ->take(8)
                            ->get()
                    );
                } catch (\Throwable $e) {
                    return [];
                }
            },
        ];
    }
}
