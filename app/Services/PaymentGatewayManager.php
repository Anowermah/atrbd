<?php

namespace App\Services;

use App\Models\Campaign;
use App\Models\Coupon;
use App\Models\DesignResource;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\UserSubscription;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PaymentGatewayManager
{
    public function isGatewayEnabled(string $gateway): bool
    {
        return match ($gateway) {
            'bkash' => (bool) PlatformSetting::get('bkash_enabled', true),
            'nagad' => (bool) PlatformSetting::get('nagad_enabled', false),
            'rocket' => (bool) PlatformSetting::get('rocket_enabled', false),
            'sslcommerz' => (bool) PlatformSetting::get('sslcommerz_enabled', false),
            'wallet' => (bool) PlatformSetting::get('wallet_payment_enabled', true),
            'manual_mfs' => (bool) PlatformSetting::get('manual_payment_enabled', true),
            'sandbox' => (bool) PlatformSetting::get('payment_sandbox_mode', false),
            default => false,
        };
    }

    /**
     * Initiate a payment across bKash, Nagad, SSLCommerz/Rocket, Wallet, or local Sandbox.
     *
     * @return array{redirect_url: string, mode: string, transaction: PaymentTransaction, error?: string}
     */
    public function initiate(
        int $userId,
        string $payableType,
        int $payableId,
        float $amount,
        string $gateway,
        array $metadata = []
    ): array {
        $txId = 'ATR'.strtoupper(Str::random(10));

        $tx = PaymentTransaction::create([
            'user_id' => $userId,
            'payable_type' => $payableType,
            'payable_id' => $payableId,
            'gateway' => $gateway,
            'transaction_id' => $txId,
            'amount' => $amount,
            'currency' => 'BDT',
            'status' => 'pending',
            'metadata' => $metadata,
        ]);

        if ($amount <= 0 && $payableType !== 'wallet_deposit') {
            $this->markPaid($tx, 'COUPON-FREE-'.$txId);

            return [
                'redirect_url' => route('dashboard', ['paid' => 1]),
                'mode' => 'free_coupon',
                'transaction' => $tx,
            ];
        }

        if (! $this->isGatewayEnabled($gateway)) {
            $tx->update(['status' => 'failed']);

            return [
                'redirect_url' => '',
                'mode' => 'unavailable',
                'error' => strtoupper($gateway).' পেমেন্ট মাধ্যমটি বর্তমানে বন্ধ রাখা হয়েছে।',
                'transaction' => $tx,
            ];
        }

        if ($gateway === 'manual_mfs') {
            return [
                'redirect_url' => route('payments.manual', ['tx' => $txId]),
                'mode' => 'manual_mfs',
                'transaction' => $tx,
            ];
        }

        if ($gateway === 'wallet') {
            if ($payableType === 'wallet_deposit') {
                $tx->update(['status' => 'failed']);

                return [
                    'redirect_url' => '',
                    'mode' => 'unavailable',
                    'error' => 'ওয়ালেট দিয়ে ওয়ালেট ডিপোজিট করা যাবে না।',
                    'transaction' => $tx,
                ];
            }

            $walletPaid = false;

            DB::transaction(function () use ($userId, $amount, $tx, $txId, $metadata, &$walletPaid): void {
                $lockedUser = User::query()->whereKey($userId)->lockForUpdate()->first();
                if (! $lockedUser || (float) $lockedUser->wallet_balance < $amount) {
                    return;
                }

                $newBalance = round((float) $lockedUser->wallet_balance - $amount, 2);
                $lockedUser->update(['wallet_balance' => $newBalance]);

                if (Schema::hasTable('wallet_transactions')) {
                    WalletTransaction::create([
                        'user_id' => $userId,
                        'type' => 'purchase',
                        'amount' => $amount,
                        'balance_after' => $newBalance,
                        'gateway' => 'wallet',
                        'status' => 'completed',
                        'reference_id' => $txId,
                        'note' => (string) ($metadata['item_name'] ?? 'Wallet Purchase'),
                    ]);
                }

                $this->markPaid($tx, 'WALLET-'.$txId);
                $walletPaid = true;
            });

            if (! $walletPaid) {
                $tx->update(['status' => 'failed']);

                return [
                    'redirect_url' => '',
                    'mode' => 'unavailable',
                    'error' => 'আপনার ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই। অনুগ্রহ করে bKash ব্যবহার করুন অথবা ওয়ালেটে টাকা যোগ করুন।',
                    'transaction' => $tx,
                ];
            }

            return [
                'redirect_url' => route('dashboard', ['paid' => 1]),
                'mode' => 'wallet',
                'transaction' => $tx,
            ];
        }

        $isSandbox = (bool) PlatformSetting::get('payment_sandbox_mode', false);

        if ($gateway === 'bkash') {
            $bkash = app(BkashPaymentService::class);
            if (! $bkash->isEnabled()) {
                $tx->update(['status' => 'failed']);

                return [
                    'redirect_url' => '',
                    'mode' => 'unavailable',
                    'error' => 'bKash পেমেন্ট বর্তমানে বন্ধ রাখা হয়েছে।',
                    'transaction' => $tx,
                ];
            }

            if ($bkash->isConfigured()) {
                $created = $bkash->createPayment($tx, $metadata);
                if ($created['success'] && ! empty($created['bkash_url'])) {
                    return [
                        'redirect_url' => $created['bkash_url'],
                        'mode' => $bkash->isSandbox() ? 'bkash_sandbox' : 'bkash_live',
                        'transaction' => $tx,
                    ];
                }

                $tx->update(['status' => 'failed']);

                return [
                    'redirect_url' => '',
                    'mode' => 'unavailable',
                    'error' => $created['message'],
                    'transaction' => $tx,
                ];
            }

            if (! $isSandbox) {
                $tx->update(['status' => 'failed']);

                return [
                    'redirect_url' => '',
                    'mode' => 'unavailable',
                    'error' => 'bKash মার্চেন্ট API কী সেট করা নেই। সুপার অ্যাডমিন Hub থেকে bKash App Key/Secret যুক্ত করুন।',
                    'transaction' => $tx,
                ];
            }
        }

        if (in_array($gateway, ['nagad', 'rocket'], true) && ! $isSandbox) {
            $tx->update(['status' => 'failed']);

            return [
                'redirect_url' => '',
                'mode' => 'unavailable',
                'error' => strtoupper($gateway).' গেটওয়ের লাইভ API এখনো যুক্ত করা হয়নি। অনুগ্রহ করে bKash বা ওয়ালেট ব্যবহার করুন।',
                'transaction' => $tx,
            ];
        }

        if ($gateway === 'sslcommerz') {
            $storeId = trim((string) PlatformSetting::get('sslcommerz_store_id', ''));
            $storePass = trim((string) PlatformSetting::get('sslcommerz_store_password', ''));
            if ($storeId !== '' && $storePass !== '') {
                try {
                    $endpoint = $isSandbox
                        ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
                        : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

                    $forceHttps = fn (string $u): string => (str_starts_with((string) config('app.url'), 'https://') && str_starts_with($u, 'http://'))
                        ? 'https://'.substr($u, strlen('http://'))
                        : $u;

                    $resp = Http::asForm()->timeout(10)->post($endpoint, [
                        'store_id' => $storeId,
                        'store_passwd' => $storePass,
                        'total_amount' => $amount,
                        'currency' => 'BDT',
                        'tran_id' => $txId,
                        'success_url' => $forceHttps(route('payments.callback', ['gateway' => 'sslcommerz', 'tx' => $txId, 'result' => 'success'])),
                        'fail_url' => $forceHttps(route('payments.callback', ['gateway' => 'sslcommerz', 'tx' => $txId, 'result' => 'fail'])),
                        'cancel_url' => $forceHttps(route('payments.callback', ['gateway' => 'sslcommerz', 'tx' => $txId, 'result' => 'cancel'])),
                        'cus_name' => $metadata['customer_name'] ?? 'ATRBD User',
                        'cus_email' => $metadata['customer_email'] ?? 'user@atrbd.com',
                        'cus_phone' => $metadata['customer_phone'] ?? '01700000000',
                        'product_name' => $metadata['item_name'] ?? 'ATRBD Plan',
                        'product_category' => 'Digital',
                        'product_profile' => 'non-physical-goods',
                        'shipping_method' => 'NO',
                    ]);
                    if ($resp->successful() && ! empty($resp->json('GatewayPageURL'))) {
                        return [
                            'redirect_url' => (string) $resp->json('GatewayPageURL'),
                            'mode' => 'live_sslcommerz',
                            'transaction' => $tx,
                        ];
                    }
                } catch (\Throwable) {
                }
            }

            if (! $isSandbox) {
                $tx->update(['status' => 'failed']);

                return [
                    'redirect_url' => '',
                    'mode' => 'unavailable',
                    'error' => 'SSLCommerz মার্চেন্ট Store ID ও Password সেট করা নেই অথবা গেটওয়ে থেকে সংযোগ পাওয়া যায়নি। অনুগ্রহ করে bKash ব্যবহার করুন।',
                    'transaction' => $tx,
                ];
            }
        }

        if (! $isSandbox) {
            $tx->update(['status' => 'failed']);

            return [
                'redirect_url' => '',
                'mode' => 'unavailable',
                'error' => 'নির্বাচিত পেমেন্ট গেটওয়েটি বর্তমানে লাইভ মোডে কনফিগার করা নেই। অনুগ্রহ করে bKash বা ওয়ালেট ব্যবহার করুন।',
                'transaction' => $tx,
            ];
        }

        // Sandbox / local checkout confirmation page for bKash, Nagad, Rocket & Cards
        return [
            'redirect_url' => route('payments.sandbox', ['tx' => $txId]),
            'mode' => 'sandbox',
            'transaction' => $tx,
        ];
    }

    /**
     * Generate a tamper-proof HMAC token for sandbox checkout confirmation.
     */
    public function makeSandboxToken(PaymentTransaction $tx): string
    {
        $payload = implode('|', [
            $tx->transaction_id,
            (string) $tx->user_id,
            number_format((float) $tx->amount, 2, '.', ''),
            $tx->gateway,
        ]);

        return hash_hmac('sha256', $payload, (string) config('app.key'));
    }

    /**
     * Validate a live or sandbox SSLCommerz transaction via SSLCommerz Validation API.
     */
    public function verifySslCommerz(PaymentTransaction $tx, string $valId): bool
    {
        $storeId = trim((string) PlatformSetting::get('sslcommerz_store_id', ''));
        $storePass = trim((string) PlatformSetting::get('sslcommerz_store_password', ''));

        if ($valId === '' || $storeId === '' || $storePass === '') {
            return false;
        }

        $isSandbox = (bool) PlatformSetting::get('payment_sandbox_mode', false);
        $endpoint = $isSandbox
            ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
            : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

        try {
            $resp = Http::timeout(10)->get($endpoint, [
                'val_id' => $valId,
                'store_id' => $storeId,
                'store_passwd' => $storePass,
                'format' => 'json',
            ]);

            if (! $resp->successful()) {
                return false;
            }

            $status = strtoupper((string) $resp->json('status', ''));
            $tranId = (string) $resp->json('tran_id', '');
            $paidAmount = (float) $resp->json('amount', 0);

            return in_array($status, ['VALID', 'VALIDATED'], true)
                && $tranId === $tx->transaction_id
                && abs($paidAmount - (float) $tx->amount) < 0.01;
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Mark a transaction as paid and fulfill subscription, wallet deposit, or item access + referral bonus.
     */
    public function markPaid(PaymentTransaction $tx, ?string $gatewayRef = null): void
    {
        $claimed = DB::transaction(function () use ($tx, $gatewayRef): bool {
            $updated = PaymentTransaction::whereKey($tx->id)
                ->where('status', '!=', 'paid')
                ->update([
                    'status' => 'paid',
                    'gateway_ref' => $gatewayRef ?: ('REF-'.strtoupper(Str::random(8))),
                    'paid_at' => now(),
                ]);

            return $updated > 0;
        });

        if (! $claimed) {
            return;
        }

        $tx->refresh();

        if (! $tx->user_id) {
            return;
        }

        $user = User::find($tx->user_id);
        if (! $user) {
            return;
        }

        // Track coupon redemption count when a discounted order is paid
        $txMeta = is_array($tx->metadata) ? $tx->metadata : [];
        if (! empty($txMeta['coupon_code']) && Schema::hasTable('coupons')) {
            try {
                Coupon::where('code', strtoupper((string) $txMeta['coupon_code']))->increment('used_count');
            } catch (\Throwable) {
            }
        }

        // 1. Wallet Deposit
        if ($tx->payable_type === 'wallet_deposit') {
            $newBalance = round((float) $user->wallet_balance + (float) $tx->amount, 2);
            $user->update(['wallet_balance' => $newBalance]);

            if (Schema::hasTable('wallet_transactions')) {
                WalletTransaction::create([
                    'user_id' => $user->id,
                    'type' => 'deposit',
                    'amount' => $tx->amount,
                    'balance_after' => $newBalance,
                    'gateway' => $tx->gateway,
                    'status' => 'completed',
                    'reference_id' => $tx->transaction_id,
                    'note' => 'ওয়ালেটে টাকা যোগ ('.$tx->gateway.')',
                ]);
            }

            app(FinanceAccountingService::class)->recordWalletDeposit($tx);

            UserNotification::notifyUser(
                $user->id,
                'ওয়ালেট ডিপোজিট সফল',
                'আপনার ওয়ালেটে ৳'.number_format((float) $tx->amount, 2).' যোগ করা হয়েছে।',
                'wallet',
                '/dashboard/transactions'
            );

            AdminMailService::notifyEvent(
                settingKey: 'auto_email_payments',
                user: $user,
                subject: 'ATRBD — ওয়ালেট ডিপোজিট সফল হয়েছে (৳'.number_format((float) $tx->amount, 0).')',
                body: 'আপনার ATRBD ওয়ালেটে ৳'.number_format((float) $tx->amount, 2)." সফলভাবে যোগ করা হয়েছে।\n\nপেমেন্ট মাধ্যম: ".strtoupper((string) $tx->gateway)."\nট্রানজেকশন আইডি: {$tx->transaction_id}\nবর্তমান ব্যালেন্স: ৳".number_format($newBalance, 2),
                actionText: 'ওয়ালেট ও লেনদেন দেখুন',
                actionUrl: url('/dashboard/transactions'),
            );

            return;
        }

        // 2. Add-on AI Credit, Voice or Reel Pack
        if ($tx->payable_type === 'ai_pack') {
            $meta = is_array($tx->metadata) ? $tx->metadata : [];
            $qty = max(1, (int) ($meta['quantity'] ?? 50));
            $itemTitle = (string) ($meta['item_name'] ?? "AI ক্রেডিট প্যাক ({$qty}টি)");

            if (Schema::hasColumn('users', 'ai_bonus_credits')) {
                $user->increment('ai_bonus_credits', $qty);
            }

            $this->recordPurchasedItem($user->id, $tx, $itemTitle);
            app(FinanceAccountingService::class)->recordPlatformProductSale($tx, 'ai_pack', $itemTitle);
            $this->creditReferralCommission($user, $tx);

            return;
        }

        if (in_array($tx->payable_type, ['voice_pack', 'reel_pack'], true)) {
            $meta = is_array($tx->metadata) ? $tx->metadata : [];
            $qty = max(1, (int) ($meta['quantity'] ?? 10));
            $itemTitle = (string) ($meta['item_name'] ?? 'Add-on Pack');
            $sub = UserSubscription::where('user_id', $user->id)->where('status', 'active')->latest()->first();

            if ($sub) {
                if ($tx->payable_type === 'voice_pack') {
                    $sub->increment('remaining_voices', $qty);
                } else {
                    $sub->increment('remaining_reels', $qty);
                }
            } elseif ($tx->payable_type === 'voice_pack' && Schema::hasColumn('users', 'bonus_voices')) {
                $user->increment('bonus_voices', $qty);
            } elseif ($tx->payable_type === 'reel_pack' && Schema::hasColumn('users', 'bonus_reels')) {
                $user->increment('bonus_reels', $qty);
            }

            $this->recordPurchasedItem($user->id, $tx, $itemTitle);
            app(FinanceAccountingService::class)->recordPlatformProductSale($tx, (string) $tx->payable_type, $itemTitle);
            $this->creditReferralCommission($user, $tx);

            return;
        }

        // 3. Subscription Plan (carry over unused reels/voices & extend duration on same-plan renewal)
        if ($tx->payable_type === SubscriptionPlan::class) {
            $plan = SubscriptionPlan::find($tx->payable_id);
            if ($plan) {
                $activeSubs = UserSubscription::where('user_id', $user->id)
                    ->where('status', 'active')
                    ->get();

                $carryReels = 0;
                $carryVoices = 0;
                $newEndsAt = now()->addDays($plan->duration_days);

                foreach ($activeSubs as $oldSub) {
                    if ($oldSub->ends_at && $oldSub->ends_at->isFuture()) {
                        $carryReels += max(0, (int) $oldSub->remaining_reels);
                        $carryVoices += max(0, (int) $oldSub->remaining_voices);
                        if ((int) $oldSub->subscription_plan_id === (int) $plan->id) {
                            $candidate = $oldSub->ends_at->copy()->addDays($plan->duration_days);
                            if ($candidate->gt($newEndsAt)) {
                                $newEndsAt = $candidate;
                            }
                        }
                    }
                    $oldSub->update(['status' => 'expired']);
                }

                UserSubscription::create([
                    'user_id' => $user->id,
                    'subscription_plan_id' => $plan->id,
                    'status' => 'active',
                    'starts_at' => now(),
                    'ends_at' => $newEndsAt,
                    'remaining_reels' => (int) $plan->reel_limit + $carryReels,
                    'remaining_voices' => (int) $plan->ai_voice_limit + $carryVoices,
                ]);

                $planTitle = $plan->name_bn ?: $plan->name;
                $this->recordPurchasedItem($user->id, $tx, $planTitle);
                app(FinanceAccountingService::class)->recordPlatformProductSale($tx, 'subscription', $planTitle);
                $this->creditReferralCommission($user, $tx);
            }

            return;
        }

        // 4. Paid Campaign Frame or Design Resource (auto-splits earnings to creator by level)
        if ($tx->payable_type === Campaign::class) {
            $camp = Campaign::find($tx->payable_id);
            $title = $camp ? ($camp->title_bn ?: $camp->title) : 'Premium Frame';
            $creator = ($camp && $camp->creator_id) ? User::find($camp->creator_id) : null;
            $this->recordPurchasedItem($user->id, $tx, $title);
            app(FinanceAccountingService::class)->recordCreatorDesignSale($tx, 'design_sale', $title, $creator);
            $this->creditReferralCommission($user, $tx);
        } elseif ($tx->payable_type === DesignResource::class) {
            $res = DesignResource::find($tx->payable_id);
            $title = $res ? ($res->title_bn ?: $res->title) : 'Design Resource';
            $creator = ($res && $res->user_id) ? User::find($res->user_id) : null;
            $this->recordPurchasedItem($user->id, $tx, $title);
            app(FinanceAccountingService::class)->recordCreatorDesignSale($tx, 'resource_sale', $title, $creator);
            $this->creditReferralCommission($user, $tx);
        }
    }

    private function recordPurchasedItem(int $userId, PaymentTransaction $tx, string $title): void
    {
        if (! Schema::hasTable('purchased_items')) {
            return;
        }

        $isOneTimeItem = in_array($tx->payable_type, [Campaign::class, DesignResource::class], true);
        $matchAttrs = $isOneTimeItem
            ? [
                'user_id' => $userId,
                'purchasable_type' => $tx->payable_type,
                'purchasable_id' => $tx->payable_id,
            ]
            : [
                'user_id' => $userId,
                'purchasable_type' => $tx->payable_type,
                'purchasable_id' => $tx->payable_id,
                'payment_transaction_id' => $tx->id,
            ];

        PurchasedItem::firstOrCreate($matchAttrs, [
            'title' => $title,
            'amount' => $tx->amount,
            'payment_transaction_id' => $tx->id,
        ]);

        UserNotification::notifyUser(
            $userId,
            'ক্রয় সফল হয়েছে',
            "{$title} (৳".number_format((float) $tx->amount, 0).') সফলভাবে সক্রিয় হয়েছে।',
            'success',
            '/dashboard/purchased'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_payments',
            user: $userId,
            subject: "ATRBD পেমেন্ট রিসিট — {$title}",
            body: "আপনার \"{$title}\" ক্রয় সফলভাবে সম্পন্ন ও সক্রিয় হয়েছে!\n\nমোট পরিশোধ: ৳".number_format((float) $tx->amount, 2)."\nপেমেন্ট মাধ্যম: ".strtoupper((string) $tx->gateway)."\nট্রানজেকশন আইডি: {$tx->transaction_id}",
            actionText: 'কেনা আইটেম দেখুন',
            actionUrl: url('/dashboard/purchased'),
        );
    }

    private function creditReferralCommission(User $buyer, PaymentTransaction $tx): void
    {
        if (! (bool) PlatformSetting::get('enable_referral_program', true)) {
            return;
        }

        if (! $buyer->referred_by_id || (float) $tx->amount <= 0) {
            return;
        }

        $referrer = User::find($buyer->referred_by_id);
        if (! $referrer || $referrer->id === $buyer->id) {
            return;
        }

        $commissionPercent = max(0, min(50, (float) PlatformSetting::get('referral_commission_percent', 20)));
        $commission = round((float) $tx->amount * ($commissionPercent / 100), 2);
        if ($commission <= 0) {
            return;
        }

        DB::transaction(function () use ($referrer, $buyer, $tx, $commission, $commissionPercent) {
            $lockedReferrer = User::query()->whereKey($referrer->id)->lockForUpdate()->first();
            if (! $lockedReferrer) {
                return;
            }

            $newBalance = round((float) $lockedReferrer->wallet_balance + $commission, 2);
            $lockedReferrer->update(['wallet_balance' => $newBalance]);

            if (Schema::hasTable('wallet_transactions')) {
                WalletTransaction::create([
                    'user_id' => $lockedReferrer->id,
                    'type' => 'referral_bonus',
                    'amount' => $commission,
                    'balance_after' => $newBalance,
                    'gateway' => 'referral',
                    'status' => 'completed',
                    'reference_id' => $tx->transaction_id,
                    'note' => "{$buyer->name}-এর প্যাকেজ ক্রয়ে {$commissionPercent}% রেফারেল বোনাস",
                ]);
            }

            app(FinanceAccountingService::class)->recordReferralBonus($buyer, $lockedReferrer, $tx, $commission, $commissionPercent);
        });

        UserNotification::notifyUser(
            $referrer->id,
            'রেফারেল বোনাস পেয়েছেন!',
            "{$buyer->name} প্যাকেজ কেনায় আপনার ওয়ালেটে ৳".number_format($commission, 2).' যোগ হয়েছে।',
            'wallet',
            '/refer'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_payments',
            user: $referrer,
            subject: 'ATRBD — আপনি ৳'.number_format($commission, 0).' রেফারেল বোনাস পেয়েছেন!',
            body: "অভিনন্দন! আপনার রেফার করা ইউজার {$buyer->name} প্যাকেজ ক্রয় করায় ({$commissionPercent}% কমিশন) আপনার ওয়ালেটে ৳".number_format($commission, 2)." যোগ হয়েছে।\n\nট্রানজেকশন আইডি: {$tx->transaction_id}",
            actionText: 'রেফারেল ড্যাশবোর্ড দেখুন',
            actionUrl: url('/refer'),
        );
    }
}
