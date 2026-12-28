<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\CreatorApplication;
use App\Models\DesignResource;
use App\Models\FinancialLedger;
use App\Models\PlatformSetting;
use App\Models\WalletTransaction;
use App\Services\FinanceAccountingService;
use App\Services\RoleManagementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class CreatorStudioController extends Controller
{
    /**
     * Dedicated Creator Studio Dashboard: Level, Earnings, Resource Upload & My Designs.
     */
    public function index(FinanceAccountingService $finance, RoleManagementService $roleService): Response
    {
        $user = Auth::user();
        $isCreator = $user->isCreator();
        $eligibility = $roleService->checkCreatorEligibility($user);
        $latestApplication = Schema::hasTable('creator_applications')
            ? CreatorApplication::where('user_id', $user->id)->latest()->first(['id', 'status', 'category_focus', 'portfolio_url', 'pitch', 'sample_work_note', 'admin_note', 'created_at', 'reviewed_at'])
            : null;

        if (! $isCreator) {
            return Inertia::render('Creator/Studio', [
                'isCreator' => false,
                'applicationEnabled' => (bool) PlatformSetting::get('creator_application_enabled', true),
                'eligibility' => $eligibility,
                'latestApplication' => $latestApplication,
                'currentTier' => array_merge($finance->commissionTiers()[0], ['sales_count' => 0]),
                'nextTier' => $finance->commissionTiers()[1] ?? null,
                'tiers' => $finance->commissionTiers(),
                'stats' => [
                    'campaignsCount' => 0,
                    'resourcesCount' => 0,
                    'salesCount' => 0,
                    'totalGrossSales' => 0,
                    'totalNetEarned' => 0,
                    'walletBalance' => round((float) ($user->wallet_balance ?? 0), 2),
                    'totalWithdrawn' => 0,
                ],
                'permissions' => $user->effectivePermissions()['creator'],
                'policies' => [
                    'require_campaign_approval' => (bool) PlatformSetting::get('require_campaign_approval', false),
                    'require_resource_approval' => (bool) PlatformSetting::get('require_resource_approval', true),
                    'min_withdrawal_amount' => (int) PlatformSetting::get('min_withdrawal_amount', 500),
                ],
                'myCampaigns' => [],
                'myResources' => [],
                'recentSales' => [],
            ]);
        }

        $tiers = $finance->commissionTiers();
        $currentTier = $finance->resolveCreatorTier($user);

        // Determine next level target
        $nextTier = null;
        foreach ($tiers as $t) {
            if ($t['min_sales'] > $currentTier['sales_count']) {
                $nextTier = $t;
                break;
            }
        }

        $myCampaigns = Campaign::query()
            ->where('creator_id', $user->id)
            ->with('category:id,name,name_bn')
            ->latest()
            ->limit(50)
            ->get(['id', 'title', 'title_bn', 'slug', 'frame_url', 'status', 'visibility', 'is_premium', 'price', 'supporters_count', 'views_count', 'category_id', 'created_at']);

        $myResources = Schema::hasTable('design_resources')
            ? DesignResource::query()
                ->where('user_id', $user->id)
                ->latest()
                ->limit(50)
                ->get()
            : collect([]);

        $recentSales = Schema::hasTable('financial_ledgers')
            ? FinancialLedger::query()
                ->where('beneficiary_user_id', $user->id)
                ->whereIn('category', ['design_sale', 'resource_sale'])
                ->with('payer:id,name')
                ->latest()
                ->limit(30)
                ->get()
            : collect([]);

        $totalGrossSales = Schema::hasTable('financial_ledgers')
            ? (float) FinancialLedger::where('beneficiary_user_id', $user->id)->whereIn('category', ['design_sale', 'resource_sale'])->where('status', 'completed')->sum('gross_amount')
            : 0.0;
        $totalNetEarned = Schema::hasTable('financial_ledgers')
            ? (float) FinancialLedger::where('beneficiary_user_id', $user->id)->whereIn('category', ['design_sale', 'resource_sale'])->where('status', 'completed')->sum('creator_amount')
            : 0.0;
        $totalWithdrawn = Schema::hasTable('wallet_transactions')
            ? (float) WalletTransaction::where('user_id', $user->id)->where('type', 'withdraw')->where('status', 'completed')->sum('amount')
            : 0.0;

        return Inertia::render('Creator/Studio', [
            'isCreator' => true,
            'applicationEnabled' => (bool) PlatformSetting::get('creator_application_enabled', true),
            'eligibility' => $eligibility,
            'latestApplication' => $latestApplication,
            'currentTier' => $currentTier,
            'nextTier' => $nextTier,
            'tiers' => $tiers,
            'stats' => [
                'campaignsCount' => $myCampaigns->count(),
                'resourcesCount' => $myResources->count(),
                'salesCount' => (int) $currentTier['sales_count'],
                'totalGrossSales' => round($totalGrossSales, 2),
                'totalNetEarned' => round($totalNetEarned, 2),
                'walletBalance' => round((float) ($user->wallet_balance ?? 0), 2),
                'totalWithdrawn' => round($totalWithdrawn, 2),
            ],
            'permissions' => $user->effectivePermissions()['creator'],
            'policies' => [
                'require_campaign_approval' => (bool) PlatformSetting::get('require_campaign_approval', false),
                'require_resource_approval' => (bool) PlatformSetting::get('require_resource_approval', true),
                'min_withdrawal_amount' => (int) PlatformSetting::get('min_withdrawal_amount', 500),
            ],
            'myCampaigns' => $myCampaigns,
            'myResources' => $myResources,
            'recentSales' => $recentSales,
        ]);
    }

    /**
     * Delete creator's own design resource.
     */
    public function destroyResource(int $id): RedirectResponse
    {
        if (! Auth::user()?->isCreator()) {
            abort(403, 'শুধুমাত্র অনুমোদিত ক্রিয়েটররা ডিজাইন রিসোর্স পরিচালনা করতে পারবেন।');
        }

        $resource = DesignResource::where('id', $id)
            ->where('user_id', Auth::id())
            ->firstOrFail();

        $resource->delete();

        return back()->with('success', 'ডিজাইন রিসোর্সটি মুছে ফেলা হয়েছে।');
    }
}
