<?php

namespace App\Services;

use App\Models\Campaign;
use App\Models\DesignResource;
use App\Models\FinancialLedger;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class FinanceAccountingService
{
    /**
     * Return configured 4-level creator commission tiers sorted by min_sales ascending.
     *
     * @return list<array{level: int, name: string, name_bn: string, min_sales: int, creator_percent: float, platform_percent: float}>
     */
    public function commissionTiers(): array
    {
        $raw = PlatformSetting::get('creator_commission_tiers');
        if (! is_array($raw) || empty($raw)) {
            $raw = PlatformSetting::defaults()['creator_commission_tiers'];
        }

        $tiers = [];
        foreach ($raw as $idx => $t) {
            $creatorPct = max(0, min(100, (float) ($t['creator_percent'] ?? 70)));
            $tiers[] = [
                'level' => (int) ($t['level'] ?? ($idx + 1)),
                'name' => (string) ($t['name'] ?? ('Level '.($idx + 1))),
                'name_bn' => (string) ($t['name_bn'] ?? ('লেভেল '.($idx + 1))),
                'min_sales' => max(0, (int) ($t['min_sales'] ?? 0)),
                'creator_percent' => $creatorPct,
                'platform_percent' => round(100 - $creatorPct, 2),
            ];
        }

        usort($tiers, fn (array $a, array $b) => $a['min_sales'] <=> $b['min_sales']);

        return $tiers;
    }

    /**
     * Determine a creator's active tier/level based on total completed design/resource sales.
     *
     * @return array{level: int, name: string, name_bn: string, min_sales: int, creator_percent: float, platform_percent: float, sales_count: int}
     */
    public function resolveCreatorTier(User $creator): array
    {
        $salesCount = 0;
        if (Schema::hasTable('financial_ledgers')) {
            $salesCount = FinancialLedger::query()
                ->where('beneficiary_user_id', $creator->id)
                ->whereIn('category', ['design_sale', 'resource_sale'])
                ->where('status', 'completed')
                ->count();
        }

        $tiers = $this->commissionTiers();
        $matched = $tiers[0];
        foreach ($tiers as $tier) {
            if ($salesCount >= $tier['min_sales']) {
                $matched = $tier;
            }
        }

        return array_merge($matched, ['sales_count' => $salesCount]);
    }

    /**
     * Record a subscription or add-on pack sale (100% platform gross revenue before referral).
     */
    public function recordPlatformProductSale(PaymentTransaction $tx, string $category, string $itemTitle): void
    {
        if (! Schema::hasTable('financial_ledgers')) {
            return;
        }

        $gross = round((float) $tx->amount, 2);

        FinancialLedger::create([
            'reference_id' => $tx->transaction_id,
            'category' => $category,
            'direction' => $tx->gateway === 'wallet' ? 'internal' : 'inflow',
            'payment_gateway' => $tx->gateway,
            'payer_user_id' => $tx->user_id,
            'beneficiary_user_id' => null,
            'gross_amount' => $gross,
            'platform_commission_percent' => 100,
            'platform_amount' => $gross,
            'creator_amount' => 0,
            'item_title' => $itemTitle,
            'status' => 'completed',
            'note' => $tx->gateway === 'wallet'
                ? 'ইউজারের ওয়ালেট ব্যালেন্স থেকে পরিশোধিত'
                : "অনলাইন গেটওয়ে ({$tx->gateway}) মাধ্যমে প্রাপ্ত",
        ]);
    }

    /**
     * Record a paid design/campaign/resource sale and split earnings automatically by creator level.
     */
    public function recordCreatorDesignSale(
        PaymentTransaction $tx,
        string $category,
        string $itemTitle,
        ?User $creator,
    ): void {
        $gross = round((float) $tx->amount, 2);
        if ($gross <= 0) {
            return;
        }

        // If design belongs to platform (or creator bought their own), 100% platform revenue
        if (! $creator || (int) $creator->id === (int) $tx->user_id) {
            $this->recordPlatformProductSale($tx, $category, $itemTitle);

            return;
        }

        $tier = $this->resolveCreatorTier($creator);
        $creatorPct = $tier['creator_percent'];
        $platformPct = $tier['platform_percent'];
        $creatorShare = round($gross * ($creatorPct / 100), 2);
        $platformShare = round($gross - $creatorShare, 2);

        DB::transaction(function () use ($creator, $creatorShare, $tx, $itemTitle, $tier, $creatorPct, $platformPct, $gross, $platformShare, $category) {
            $lockedCreator = User::query()->whereKey($creator->id)->lockForUpdate()->first();
            if ($lockedCreator && $creatorShare > 0) {
                $newBalance = round((float) $lockedCreator->wallet_balance + $creatorShare, 2);
                $lockedCreator->update(['wallet_balance' => $newBalance]);

                if (Schema::hasTable('wallet_transactions')) {
                    WalletTransaction::create([
                        'user_id' => $lockedCreator->id,
                        'type' => 'design_earning',
                        'amount' => $creatorShare,
                        'balance_after' => $newBalance,
                        'gateway' => 'sale_split',
                        'status' => 'completed',
                        'reference_id' => $tx->transaction_id,
                        'note' => "{$itemTitle} বিক্রি ({$tier['name_bn']} · {$creatorPct}% ক্রিয়েটর আয়)",
                    ]);
                }
            }

            if (Schema::hasTable('financial_ledgers')) {
                FinancialLedger::create([
                    'reference_id' => $tx->transaction_id,
                    'category' => $category,
                    'direction' => $tx->gateway === 'wallet' ? 'internal' : 'inflow',
                    'payment_gateway' => $tx->gateway,
                    'payer_user_id' => $tx->user_id,
                    'beneficiary_user_id' => $creator->id,
                    'gross_amount' => $gross,
                    'platform_commission_percent' => $platformPct,
                    'platform_amount' => $platformShare,
                    'creator_amount' => $creatorShare,
                    'creator_level' => "L{$tier['level']} {$tier['name']} ({$creatorPct}%)",
                    'item_title' => $itemTitle,
                    'status' => 'completed',
                    'note' => "ক্রিয়েটর {$creatorPct}% (৳{$creatorShare}) · সাইট কমিশন {$platformPct}% (৳{$platformShare})",
                ]);
            }
        });

        UserNotification::notifyUser(
            $creator->id,
            'ডিজাইন বিক্রি থেকে আয় হয়েছে!',
            "আপনার \"{$itemTitle}\" বিক্রি হয়েছে। {$tier['name_bn']} ({$creatorPct}%) হিসেবে ৳".number_format($creatorShare, 2).' আপনার ওয়ালেটে যোগ হয়েছে।',
            'wallet',
            '/dashboard/transactions'
        );

        app(GamificationService::class)->awardEvent(
            $creator,
            'first_sale',
            100,
            'প্ল্যাটফর্মে প্রথম ডিজাইন/রিসোর্স বিক্রি করেছেন',
            'first_sale',
            'first_sale'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_creator_updates',
            user: $creator,
            subject: 'ATRBD ক্রিয়েটর ইনকাম — ৳'.number_format($creatorShare, 2).' যোগ হয়েছে!',
            body: "অভিনন্দন! আপনার ডিজাইন \"{$itemTitle}\" বিক্রি হয়েছে।\n\nমোট বিক্রয় মূল্য: ৳".number_format($gross, 2)."\nআপনার লেভেল ({$tier['name_bn']} - {$creatorPct}%): ৳".number_format($creatorShare, 2)."\nএই টাকা ইতিমধ্যেই আপনার ATRBD ওয়ালেটে যোগ করা হয়েছে।",
            actionText: 'আয়ের হিসাব দেখুন',
            actionUrl: url('/dashboard/transactions'),
        );
    }

    /**
     * Record a user wallet deposit (held as user liability, NOT platform profit).
     */
    public function recordWalletDeposit(PaymentTransaction $tx): void
    {
        if (! Schema::hasTable('financial_ledgers')) {
            return;
        }

        FinancialLedger::create([
            'reference_id' => $tx->transaction_id,
            'category' => 'wallet_deposit',
            'direction' => 'inflow',
            'payment_gateway' => $tx->gateway,
            'payer_user_id' => $tx->user_id,
            'beneficiary_user_id' => $tx->user_id,
            'gross_amount' => round((float) $tx->amount, 2),
            'platform_commission_percent' => 0,
            'platform_amount' => 0,
            'creator_amount' => round((float) $tx->amount, 2),
            'item_title' => 'ইউজার ওয়ালেট ডিপোজিট',
            'status' => 'completed',
            'note' => "ইউজারের ওয়ালেটে জমা ({$tx->gateway}) — ইউজারের পাওনা ব্যালেন্স হিসেবে সংরক্ষিত",
        ]);
    }

    /**
     * Record a referral bonus paid out of platform revenue into referrer's wallet.
     */
    public function recordReferralBonus(User $buyer, User $referrer, PaymentTransaction $tx, float $commission, float $percent): void
    {
        if (! Schema::hasTable('financial_ledgers')) {
            return;
        }

        FinancialLedger::create([
            'reference_id' => $tx->transaction_id,
            'category' => 'referral_bonus',
            'direction' => 'internal',
            'payment_gateway' => 'referral',
            'payer_user_id' => $buyer->id,
            'beneficiary_user_id' => $referrer->id,
            'gross_amount' => round($commission, 2),
            'platform_commission_percent' => 0,
            'platform_amount' => -round($commission, 2),
            'creator_amount' => round($commission, 2),
            'item_title' => "রেফারেল বোনাস ({$percent}%)",
            'status' => 'completed',
            'note' => "{$buyer->name}-এর ক্রয়ে {$referrer->name}-কে {$percent}% রেফারেল কমিশন",
        ]);

        app(GamificationService::class)->awardEvent(
            $referrer,
            'referral_1',
            50,
            'প্রথম রেফারেল থেকে কমিশন অর্জন করেছেন',
            'referral_1',
            'referral_1'
        );
    }

    /**
     * Record an approved withdrawal payout to a user.
     */
    public function recordWithdrawalPayout(WalletTransaction $wt, User $admin, ?string $payoutRef = null, ?string $note = null): void
    {
        if (! Schema::hasTable('financial_ledgers')) {
            return;
        }

        $feePct = max(0, min(20, (float) PlatformSetting::get('withdrawal_fee_percent', 0)));
        $gross = round((float) $wt->amount, 2);
        $fee = round($gross * ($feePct / 100), 2);
        $netPaid = round($gross - $fee, 2);

        FinancialLedger::create([
            'reference_id' => $payoutRef ?: ('WD-'.$wt->id),
            'category' => 'withdrawal_payout',
            'direction' => 'outflow',
            'payment_gateway' => (string) ($wt->gateway ?: 'bkash'),
            'payer_user_id' => null,
            'beneficiary_user_id' => $wt->user_id,
            'admin_user_id' => $admin->id,
            'gross_amount' => $gross,
            'platform_commission_percent' => $feePct,
            'platform_amount' => $fee,
            'creator_amount' => $netPaid,
            'item_title' => 'ইউজার টাকা উত্তোলন পরিশোধ',
            'status' => 'completed',
            'note' => trim(($wt->note ? $wt->note.' · ' : '').($payoutRef ? "TrxID: {$payoutRef} · " : '').($note ?: 'অ্যাডমিন অনুমোদিত')),
        ]);
    }

    /**
     * Build complete audit-grade Super Admin accounting summary, gateway split, and creator earnings table.
     *
     * @return array<string, mixed>
     */
    public function buildDashboardData(?string $categoryFilter = null, ?string $gatewayFilter = null, ?string $search = null): array
    {
        $hasTx = Schema::hasTable('payment_transactions');
        $hasWt = Schema::hasTable('wallet_transactions');
        $hasLedger = Schema::hasTable('financial_ledgers');

        // 1. Real Gateway Inflow (bKash, SSLCommerz, Nagad, Rocket — excluding internal wallet spend)
        $grossGatewayInflow = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')->where('gateway', '!=', 'wallet')->sum('amount')
            : 0.0;

        $walletSpentTotal = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')->where('gateway', 'wallet')->sum('amount')
            : 0.0;

        $subscriptionRevenue = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')
                ->whereIn('payable_type', [SubscriptionPlan::class, 'voice_pack', 'reel_pack'])
                ->sum('amount')
            : 0.0;

        $designGrossSales = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')
                ->whereIn('payable_type', [Campaign::class, DesignResource::class])
                ->sum('amount')
            : 0.0;

        $walletDepositsTotal = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')
                ->where('payable_type', 'wallet_deposit')
                ->sum('amount')
            : 0.0;

        $designPlatformCommission = $hasLedger
            ? (float) FinancialLedger::whereIn('category', ['design_sale', 'resource_sale'])->where('status', 'completed')->sum('platform_amount')
            : 0.0;

        $designCreatorEarnings = $hasLedger
            ? (float) FinancialLedger::whereIn('category', ['design_sale', 'resource_sale'])->where('status', 'completed')->sum('creator_amount')
            : 0.0;

        $withdrawalFeeRevenue = $hasLedger
            ? (float) FinancialLedger::where('category', 'withdrawal_payout')->where('status', 'completed')->sum('platform_amount')
            : 0.0;

        // If historical design sales existed before ledger was created, estimate default 20% commission
        if ($designGrossSales > 0 && ($designPlatformCommission + $designCreatorEarnings) <= 0) {
            $designPlatformCommission = round($designGrossSales * 0.20, 2);
            $designCreatorEarnings = round($designGrossSales - $designPlatformCommission, 2);
        }

        $referralExpenseTotal = $hasWt
            ? (float) WalletTransaction::whereIn('type', ['referral_bonus', 'referral'])->where('status', 'completed')->sum('amount')
            : 0.0;

        $totalPaidOutWithdrawals = $hasWt
            ? (float) WalletTransaction::where('type', 'withdraw')->where('status', 'completed')->sum('amount')
            : 0.0;

        $pendingWithdrawalsQuery = $hasWt
            ? WalletTransaction::with('user:id,name,email,phone,wallet_balance,kyc_status')
                ->where('type', 'withdraw')
                ->where('status', 'pending')
                ->latest()
            : null;

        $pendingWithdrawals = $pendingWithdrawalsQuery ? $pendingWithdrawalsQuery->limit(50)->get() : collect([]);
        $pendingWithdrawalsAmount = $hasWt
            ? (float) WalletTransaction::where('type', 'withdraw')->where('status', 'pending')->sum('amount')
            : 0.0;

        $completedWithdrawals = $hasWt
            ? WalletTransaction::with('user:id,name,email,phone')
                ->where('type', 'withdraw')
                ->whereIn('status', ['completed', 'rejected'])
                ->latest()
                ->limit(30)
                ->get()
            : collect([]);

        $totalUserWalletLiability = Schema::hasColumn('users', 'wallet_balance')
            ? (float) User::sum('wallet_balance')
            : 0.0;

        $platformNetRevenue = round(($subscriptionRevenue + $designPlatformCommission + $withdrawalFeeRevenue) - $referralExpenseTotal, 2);
        $ownerSafeNetBalance = round($grossGatewayInflow - $totalPaidOutWithdrawals - $totalUserWalletLiability, 2);

        // Today & Last 30 days inflow
        $todayInflow = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')->where('gateway', '!=', 'wallet')->where('paid_at', '>=', now()->startOfDay())->sum('amount')
            : 0.0;
        $monthInflow = $hasTx
            ? (float) PaymentTransaction::where('status', 'paid')->where('gateway', '!=', 'wallet')->where('paid_at', '>=', now()->subDays(30))->sum('amount')
            : 0.0;

        // Gateway breakdown
        $gatewayBreakdown = $hasTx
            ? PaymentTransaction::query()
                ->where('status', 'paid')
                ->selectRaw('gateway, COUNT(*) as tx_count, SUM(amount) as total_amount')
                ->groupBy('gateway')
                ->orderByDesc('total_amount')
                ->get()
                ->map(fn ($r) => [
                    'gateway' => (string) $r->gateway,
                    'count' => (int) $r->tx_count,
                    'amount' => round((float) $r->total_amount, 2),
                ])
                ->values()
            : collect([]);

        // Creator earnings & level breakdown
        $tiers = $this->commissionTiers();
        $creators = User::query()
            ->where(function ($q) {
                $q->whereIn('role', ['creator', 'admin', 'super_admin'])
                    ->orWhere('wallet_balance', '>', 0);
            })
            ->withCount('campaigns')
            ->orderByDesc('wallet_balance')
            ->limit(60)
            ->get(['id', 'name', 'email', 'phone', 'role', 'wallet_balance', 'kyc_status']);

        $creatorEarningsMap = $hasLedger
            ? FinancialLedger::query()
                ->whereIn('category', ['design_sale', 'resource_sale'])
                ->where('status', 'completed')
                ->whereNotNull('beneficiary_user_id')
                ->selectRaw('beneficiary_user_id, COUNT(*) as sales_count, SUM(gross_amount) as gross_sum, SUM(platform_amount) as platform_sum, SUM(creator_amount) as creator_sum')
                ->groupBy('beneficiary_user_id')
                ->get()
                ->keyBy('beneficiary_user_id')
            : collect([]);

        $creatorWithdrawnMap = $hasWt
            ? WalletTransaction::query()
                ->where('type', 'withdraw')
                ->where('status', 'completed')
                ->selectRaw('user_id, SUM(amount) as withdrawn_sum')
                ->groupBy('user_id')
                ->get()
                ->keyBy('user_id')
            : collect([]);

        $creatorRows = $creators->map(function (User $u) use ($creatorEarningsMap, $creatorWithdrawnMap, $tiers) {
            $e = $creatorEarningsMap->get($u->id);
            $w = $creatorWithdrawnMap->get($u->id);
            $salesCount = (int) ($e->sales_count ?? 0);

            $matchedTier = $tiers[0];
            foreach ($tiers as $t) {
                if ($salesCount >= $t['min_sales']) {
                    $matchedTier = $t;
                }
            }

            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'role' => $u->role,
                'kyc_status' => $u->kyc_status ?? 'unverified',
                'campaigns_count' => (int) ($u->campaigns_count ?? 0),
                'level' => $matchedTier['level'],
                'level_name' => $matchedTier['name_bn'],
                'creator_percent' => $matchedTier['creator_percent'],
                'platform_percent' => $matchedTier['platform_percent'],
                'sales_count' => $salesCount,
                'gross_sales' => round((float) ($e->gross_sum ?? 0), 2),
                'platform_commission' => round((float) ($e->platform_sum ?? 0), 2),
                'creator_net_earned' => round((float) ($e->creator_sum ?? 0), 2),
                'wallet_balance' => round((float) ($u->wallet_balance ?? 0), 2),
                'total_withdrawn' => round((float) ($w->withdrawn_sum ?? 0), 2),
            ];
        })->values();

        // Filtered Ledger Query
        $ledgers = collect([]);
        if ($hasLedger) {
            $lq = FinancialLedger::with(['payer:id,name,email', 'beneficiary:id,name,email', 'admin:id,name'])->latest();
            if ($categoryFilter && $categoryFilter !== 'all') {
                $lq->where('category', $categoryFilter);
            }
            if ($gatewayFilter && $gatewayFilter !== 'all') {
                $lq->where('payment_gateway', $gatewayFilter);
            }
            if ($search && trim($search) !== '') {
                $s = trim($search);
                $lq->where(function ($q) use ($s) {
                    $q->where('reference_id', 'like', "%{$s}%")
                        ->orWhere('item_title', 'like', "%{$s}%")
                        ->orWhere('note', 'like', "%{$s}%");
                });
            }
            $ledgers = $lq->limit(100)->get();
        }

        // Recent Paid Payment Transactions (for direct reconciliation with bKash statement)
        $recentPayments = $hasTx
            ? PaymentTransaction::with('user:id,name,email')
                ->where('status', 'paid')
                ->latest('paid_at')
                ->limit(40)
                ->get()
            : collect([]);

        return [
            'summary' => [
                'grossGatewayInflow' => round($grossGatewayInflow, 2),
                'todayInflow' => round($todayInflow, 2),
                'monthInflow' => round($monthInflow, 2),
                'walletSpentTotal' => round($walletSpentTotal, 2),
                'subscriptionRevenue' => round($subscriptionRevenue, 2),
                'designGrossSales' => round($designGrossSales, 2),
                'designPlatformCommission' => round($designPlatformCommission, 2),
                'designCreatorEarnings' => round($designCreatorEarnings, 2),
                'walletDepositsTotal' => round($walletDepositsTotal, 2),
                'referralExpenseTotal' => round($referralExpenseTotal, 2),
                'withdrawalFeeRevenue' => round($withdrawalFeeRevenue, 2),
                'platformNetRevenue' => $platformNetRevenue,
                'totalUserWalletLiability' => round($totalUserWalletLiability, 2),
                'totalPaidOutWithdrawals' => round($totalPaidOutWithdrawals, 2),
                'pendingWithdrawalsAmount' => round($pendingWithdrawalsAmount, 2),
                'pendingWithdrawalsCount' => $pendingWithdrawals->count(),
                'ownerSafeNetBalance' => $ownerSafeNetBalance,
            ],
            'gatewayBreakdown' => $gatewayBreakdown,
            'creators' => $creatorRows,
            'pendingWithdrawals' => $pendingWithdrawals,
            'completedWithdrawals' => $completedWithdrawals,
            'ledgers' => $ledgers,
            'recentPayments' => $recentPayments,
            'financeConfig' => [
                'creator_commission_tiers' => $tiers,
                'referral_commission_percent' => (float) PlatformSetting::get('referral_commission_percent', 20),
                'min_withdrawal_amount' => (float) PlatformSetting::get('min_withdrawal_amount', 500),
                'withdrawal_fee_percent' => (float) PlatformSetting::get('withdrawal_fee_percent', 0),
            ],
        ];
    }
}
