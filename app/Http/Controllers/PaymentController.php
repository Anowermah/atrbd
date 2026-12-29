<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\Coupon;
use App\Models\DesignResource;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\SubscriptionPlan;
use App\Models\UserNotification;
use App\Models\UserSubscription;
use App\Services\BkashPaymentService;
use App\Services\PaymentGatewayManager;
use App\Services\PlatformStarterDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class PaymentController extends Controller
{
    public function __construct(
        private readonly PaymentGatewayManager $gatewayManager
    ) {}

    /**
     * Display Pricing & Subscription Plans.
     */
    public function pricing(): Response
    {
        PlatformStarterDataService::ensurePlans();

        $plans = SubscriptionPlan::where('is_active', true)->orderBy('sort_order')->get();
        $activeSub = Auth::check() && Schema::hasTable('user_subscriptions')
            ? UserSubscription::with('plan')->where('user_id', Auth::id())->where('status', 'active')->latest()->first()
            : null;

        return Inertia::render('Pricing/Index', [
            'plans' => $plans,
            'activeSubscription' => $activeSub,
            'walletBalance' => Auth::check() ? (float) (Auth::user()?->wallet_balance ?? 0) : 0,
        ]);
    }

    /**
     * Add-on Reel Video, AI Voice & AI Credit Pack store page (/news-card/buy-pack).
     */
    public function buyPack(Request $request): Response
    {
        $rawKind = (string) $request->query('kind', 'voice');
        $kind = in_array($rawKind, ['voice', 'reel', 'ai'], true) ? $rawKind : 'voice';
        $activeSub = Auth::check() && Schema::hasTable('user_subscriptions')
            ? UserSubscription::where('user_id', Auth::id())->where('status', 'active')->latest()->first()
            : null;
        $bonusCredits = Auth::check() && Schema::hasColumn('users', 'ai_bonus_credits')
            ? (int) (Auth::user()?->ai_bonus_credits ?? 0)
            : 0;

        $bonusReels = Auth::check() && Schema::hasColumn('users', 'bonus_reels')
            ? (int) (Auth::user()?->bonus_reels ?? 0)
            : 0;
        $bonusVoices = Auth::check() && Schema::hasColumn('users', 'bonus_voices')
            ? (int) (Auth::user()?->bonus_voices ?? 0)
            : 0;

        return Inertia::render('Pricing/BuyPack', [
            'kind' => $kind,
            'walletBalance' => Auth::check() ? (float) (Auth::user()?->wallet_balance ?? 0) : 0,
            'remainingReels' => (int) ($activeSub?->remaining_reels ?? 0) + $bonusReels,
            'remainingVoices' => (int) ($activeSub?->remaining_voices ?? 0) + $bonusVoices,
            'aiBonusCredits' => $bonusCredits,
            'packPricing' => $this->packPricing(),
        ]);
    }

    /**
     * Validate a promo / coupon code via AJAX (/api/coupons/validate).
     */
    public function validateCoupon(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('enable_coupons', true)) {
            return response()->json(['ok' => false, 'message' => 'কুপন সিস্টেম বর্তমানে বন্ধ রাখা হয়েছে।'], 403);
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'amount' => ['nullable', 'numeric', 'min:1'],
            'item_type' => ['nullable', 'in:plan,campaign,resource,voice_pack,reel_pack,ai_pack,pack'],
        ]);

        if (! Schema::hasTable('coupons')) {
            return response()->json(['ok' => false, 'message' => 'এই কুপন কোডটি পাওয়া যায়নি।'], 404);
        }

        $code = strtoupper(trim((string) $validated['code']));
        $coupon = Coupon::where('code', $code)->first();
        if (! $coupon) {
            return response()->json(['ok' => false, 'message' => 'সঠিক কুপন কোড লিখুন। এই কোডটি পাওয়া যায়নি।'], 404);
        }

        $amount = (float) ($validated['amount'] ?? 100);
        $itemType = (string) ($validated['item_type'] ?? 'plan');
        $eval = $coupon->evaluate($amount, $itemType);

        if (! $eval['ok']) {
            return response()->json($eval, 422);
        }

        if (Auth::check() && $this->hasUserUsedCoupon((int) Auth::id(), $code)) {
            return response()->json(['ok' => false, 'message' => 'আপনি এই কুপন কোডটি ইতিমধ্যেই ব্যবহার করেছেন।'], 422);
        }

        return response()->json([
            'ok' => true,
            'code' => $coupon->code,
            'description' => $coupon->description,
            'discount_type' => $coupon->discount_type,
            'discount_value' => (float) $coupon->discount_value,
            'max_discount' => $coupon->max_discount !== null ? (float) $coupon->max_discount : null,
            'min_amount' => (float) $coupon->min_amount,
            'applies_to' => $coupon->applies_to,
            'discount' => $eval['discount'],
            'final_amount' => $eval['final_amount'],
            'message' => $eval['message'],
        ]);
    }

    /**
     * Initiate checkout for a subscription plan, paid frame, paid resource, or add-on pack.
     */
    public function checkout(Request $request): RedirectResponse|SymfonyResponse
    {
        $validated = $request->validate([
            'item_type' => 'required|in:plan,campaign,resource,voice_pack,reel_pack,ai_pack',
            'item_id' => 'required_if:item_type,plan,campaign,resource|nullable|integer|min:1',
            'quantity' => 'nullable|integer|min:1|max:5000',
            'gateway' => 'required|in:bkash,nagad,rocket,sslcommerz,sandbox,wallet,manual_mfs',
            'coupon_code' => 'nullable|string|max:40',
        ]);

        $qty = max(1, (int) ($validated['quantity'] ?? 10));
        $user = Auth::user();
        $itemType = $validated['item_type'];
        $itemId = (int) ($validated['item_id'] ?? 0);

        // Guard against duplicate purchases, free items, and self-purchase commission farming
        if ($itemType === 'campaign') {
            $camp = Campaign::findOrFail($itemId);
            if ($user && ((int) $camp->creator_id === (int) $user->id || $user->isAdmin())) {
                return redirect()->route('campaigns.editor', $camp->slug)
                    ->with('success', 'এটি আপনার নিজের ফ্রেম — বিনামূল্যে ব্যবহার করতে পারবেন।');
            }
            if (! $camp->is_premium) {
                return redirect()->route('campaigns.editor', $camp->slug)
                    ->with('success', 'এটি একটি ফ্রি ফ্রেম — কেনার প্রয়োজন নেই।');
            }
            if ($user && Schema::hasTable('purchased_items') && PurchasedItem::where('user_id', $user->id)
                ->where('purchasable_type', Campaign::class)
                ->where('purchasable_id', $camp->id)
                ->exists()) {
                return redirect()->route('campaigns.editor', $camp->slug)
                    ->with('success', 'এই ফ্রেমটি আপনি ইতিমধ্যেই কিনেছেন — সরাসরি ব্যবহার করুন!');
            }
        } elseif ($itemType === 'resource') {
            $res = DesignResource::findOrFail($itemId);
            if ($user && ((int) $res->user_id === (int) $user->id || $user->isAdmin())) {
                return redirect()->route('resources.show', $res->slug)
                    ->with('success', 'এটি আপনার নিজের ডিজাইন রিসোর্স — সরাসরি ডাউনলোড করুন।');
            }
            if (! $res->is_premium) {
                return redirect()->route('resources.show', $res->slug)
                    ->with('success', 'এটি একটি ফ্রি রিসোর্স — সরাসরি ডাউনলোড করুন।');
            }
            if ($user && Schema::hasTable('purchased_items') && PurchasedItem::where('user_id', $user->id)
                ->where('purchasable_type', DesignResource::class)
                ->where('purchasable_id', $res->id)
                ->exists()) {
                return redirect()->route('resources.show', $res->slug)
                    ->with('success', 'এই রিসোর্সটি আপনি ইতিমধ্যেই কিনেছেন — সরাসরি ডাউনলোড করুন!');
            }
        } elseif ($itemType === 'plan' && $user && Schema::hasTable('user_subscriptions')) {
            $activeSub = $user->activeSubscription();
            if ($activeSub && (int) $activeSub->subscription_plan_id === $itemId && $activeSub->ends_at && now()->diffInDays($activeSub->ends_at, false) > 3) {
                return redirect()->route('pricing')
                    ->with('error', 'এই প্ল্যানটি ইতিমধ্যেই সক্রিয় রয়েছে (মেয়াদ: '.$activeSub->ends_at->format('d M Y').')। মেয়াদ ৩ দিনের মধ্যে নেমে এলে রিনিউ অথবা অন্য প্ল্যানে আপগ্রেড করতে পারবেন।');
            }
        }

        // Prevent rapid double-click duplicate checkout creation
        $lock = Cache::lock('checkout_lock:'.$user?->id.':'.$itemType.':'.$itemId, 5);
        if (! $lock->get()) {
            return back()->with('error', 'আপনার একটি পেমেন্ট অনুরোধ ইতিমধ্যে প্রসেস হচ্ছে — কয়েক সেকেন্ড অপেক্ষা করুন।');
        }

        try {

            [$payableType, $payableId, $amount, $itemName] = match ($validated['item_type']) {
                'plan' => (function () use ($validated) {
                    $plan = SubscriptionPlan::findOrFail((int) $validated['item_id']);

                    return [SubscriptionPlan::class, $plan->id, (float) $plan->price, $plan->name_bn ?: $plan->name];
                })(),
                'campaign' => (function () use ($validated) {
                    $camp = Campaign::findOrFail((int) $validated['item_id']);

                    return [Campaign::class, $camp->id, max(10.0, (float) ($camp->price ?: 30)), $camp->title_bn ?: $camp->title];
                })(),
                'resource' => (function () use ($validated) {
                    $res = DesignResource::findOrFail((int) $validated['item_id']);

                    return [DesignResource::class, $res->id, max(10.0, (float) ($res->price ?: 30)), $res->title_bn ?: $res->title];
                })(),
                'voice_pack' => (function () use ($qty) {
                    $p = $this->packPricing();
                    $price = match ($qty) {
                        10 => (float) $p['voice_10'],
                        20 => (float) $p['voice_20'],
                        50 => (float) $p['voice_50'],
                        default => $qty >= 500
                            ? round($qty * (float) $p['voice_unit_500'], 2)
                            : ($qty >= 200
                                ? round($qty * (float) $p['voice_unit_200'], 2)
                                : round($qty * (float) $p['voice_unit_default'], 2)),
                    };

                    return ['voice_pack', $qty, $price, "AI কণ্ঠ প্যাক ({$qty}টি)"];
                })(),
                'reel_pack' => (function () use ($qty) {
                    $p = $this->packPricing();
                    $price = match ($qty) {
                        10 => (float) $p['reel_10'],
                        30 => (float) $p['reel_30'],
                        100 => (float) $p['reel_100'],
                        default => round($qty * (float) $p['reel_unit_default'], 2),
                    };

                    return ['reel_pack', $qty, $price, "রিল ভিডিও প্যাক ({$qty}টি)"];
                })(),
                'ai_pack' => (function () use ($qty) {
                    $p = $this->packPricing();
                    $price = match ($qty) {
                        50 => (float) ($p['ai_50'] ?? 29),
                        200 => (float) ($p['ai_200'] ?? 99),
                        500 => (float) ($p['ai_500'] ?? 199),
                        default => max(10.0, round($qty * (float) ($p['ai_unit_default'] ?? 0.45), 2)),
                    };

                    return ['ai_pack', $qty, $price, "AI ক্রেডিট প্যাক ({$qty}টি)"];
                })(),
            };

            $originalAmount = $amount;
            $appliedCouponCode = null;
            $discountAmount = 0.0;

            $rawCoupon = strtoupper(trim((string) ($validated['coupon_code'] ?? '')));
            if ($rawCoupon !== '' && (bool) PlatformSetting::get('enable_coupons', true) && Schema::hasTable('coupons')) {
                $coupon = Coupon::where('code', $rawCoupon)->first();
                if (! $coupon) {
                    return back()->with('error', "কুপন কোড \"{$rawCoupon}\" সঠিক নয়।");
                }
                $eval = $coupon->evaluate($amount, $validated['item_type']);
                if (! $eval['ok']) {
                    return back()->with('error', $eval['message']);
                }
                if ($user && $this->hasUserUsedCoupon((int) $user->id, $coupon->code)) {
                    return back()->with('error', 'আপনি এই কুপন কোডটি ইতিমধ্যেই ব্যবহার করেছেন।');
                }
                $appliedCouponCode = $coupon->code;
                $discountAmount = $eval['discount'];
                $amount = $eval['final_amount'];
            }

            $init = $this->gatewayManager->initiate(
                (int) Auth::id(),
                $payableType,
                $payableId,
                $amount,
                $validated['gateway'],
                [
                    'item_name' => $itemName,
                    'quantity' => $qty,
                    'original_amount' => $originalAmount,
                    'discount_amount' => $discountAmount,
                    'coupon_code' => $appliedCouponCode,
                    'customer_name' => Auth::user()?->name,
                    'customer_email' => Auth::user()?->email,
                    'customer_phone' => Auth::user()?->phone,
                ]
            );

            if (in_array($init['mode'], ['wallet', 'free_coupon'], true)) {
                $successText = $init['mode'] === 'free_coupon'
                    ? "{$itemName} কুপনের মাধ্যমে সক্রিয় হয়েছে!"
                    : "{$itemName} ওয়ালেট থেকে কেনা সফল হয়েছে!";

                return $this->redirectAfterPaid($init['transaction'], $successText);
            }

            if ($init['mode'] === 'unavailable' || empty($init['redirect_url'])) {
                return back()->with('error', (string) ($init['error'] ?? 'নির্বাচিত পেমেন্ট গেটওয়েটি লাইভ মোডে কনফিগার করা নেই। অনুগ্রহ করে bKash ব্যবহার করুন।'));
            }

            if (in_array($init['mode'], ['bkash_live', 'bkash_sandbox', 'live_sslcommerz'], true)) {
                return Inertia::location($init['redirect_url']);
            }

            if ($init['mode'] === 'manual_mfs') {
                return redirect()->route('payments.manual', ['tx' => $init['transaction']->transaction_id]);
            }

            return Inertia::location($init['redirect_url']);
        } finally {
            optional($lock)->release();
        }
    }

    /**
     * Manual Send Money (bKash / Nagad / Rocket) TrxID submission page.
     */
    public function manualCheckout(string $tx): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('manual_payment_enabled', true)) {
            return redirect()->route('pricing')->with('error', 'ম্যানুয়াল Send Money পেমেন্ট বর্তমানে বন্ধ রয়েছে।');
        }

        $transaction = PaymentTransaction::where('transaction_id', $tx)
            ->where('user_id', Auth::id())
            ->first();

        if (! $transaction) {
            return redirect()->route('dashboard.transactions')
                ->with('error', 'লেনদেনটি খুঁজে পাওয়া যায়নি বা এটি আপনার অ্যাকাউন্টের নয়।');
        }

        if ($transaction->status === 'paid') {
            return redirect()->route('payments.invoice', ['tx' => $transaction->transaction_id]);
        }

        return Inertia::render('Pricing/ManualCheckout', [
            'transaction' => [
                'transaction_id' => $transaction->transaction_id,
                'amount' => (float) $transaction->amount,
                'status' => $transaction->status,
                'item_name' => (string) ($transaction->metadata['item_name'] ?? 'ATRBD Service'),
                'manual_submission' => $transaction->metadata['manual_submission'] ?? null,
            ],
            'manualConfig' => [
                'bkash' => trim((string) PlatformSetting::get('manual_payment_bkash_number', '')),
                'nagad' => trim((string) PlatformSetting::get('manual_payment_nagad_number', '')),
                'rocket' => trim((string) PlatformSetting::get('manual_payment_rocket_number', '')),
                'instructions' => (string) PlatformSetting::get('manual_payment_instructions', ''),
            ],
        ]);
    }

    /**
     * Submit Sender Phone + TrxID for Super Admin manual verification.
     */
    public function submitManualTrx(Request $request, string $tx): RedirectResponse
    {
        $transaction = PaymentTransaction::where('transaction_id', $tx)
            ->where('user_id', Auth::id())
            ->first();

        if (! $transaction) {
            return redirect()->route('dashboard.transactions')
                ->with('error', 'লেনদেনটি খুঁজে পাওয়া যায়নি বা এটি আপনার অ্যাকাউন্টের নয়।');
        }

        if ($transaction->status === 'paid') {
            return redirect()->route('payments.invoice', ['tx' => $transaction->transaction_id]);
        }

        $validated = $request->validate([
            'mfs_provider' => ['required', 'in:bkash,nagad,rocket'],
            'sender_phone' => ['required', 'string', 'min:10', 'max:20'],
            'trx_id' => ['required', 'string', 'min:5', 'max:60'],
            'note' => ['nullable', 'string', 'max:250'],
        ]);

        $normalizedTrxId = strtoupper(trim($validated['trx_id']));
        $duplicateTrx = PaymentTransaction::where('id', '!=', $transaction->id)
            ->whereIn('status', ['pending_review', 'paid'])
            ->where(function ($q) use ($normalizedTrxId) {
                $q->where('gateway_ref', $normalizedTrxId);
                try {
                    $q->orWhere('metadata->manual_submission->trx_id', $normalizedTrxId);
                } catch (\Throwable) {
                }
            })
            ->exists();

        if ($duplicateTrx) {
            return back()->with('error', "এই TrxID ({$normalizedTrxId}) ইতিমধ্যেই অন্য একটি পেমেন্টে জমা দেওয়া হয়েছে। অনুগ্রহ করে সঠিক নতুন TrxID দিন।");
        }

        $meta = is_array($transaction->metadata) ? $transaction->metadata : [];
        $meta['manual_submission'] = [
            'mfs_provider' => $validated['mfs_provider'],
            'sender_phone' => trim($validated['sender_phone']),
            'trx_id' => $normalizedTrxId,
            'note' => trim((string) ($validated['note'] ?? '')),
            'submitted_at' => now()->toDateTimeString(),
        ];

        $transaction->update([
            'status' => 'pending_review',
            'gateway_ref' => $normalizedTrxId,
            'metadata' => $meta,
        ]);

        UserNotification::notifyAdmins(
            'নতুন ম্যানুয়াল পেমেন্ট যাচাইয়ের আবেদন',
            Auth::user()->name.' ('.strtoupper($validated['mfs_provider']).' · TrxID: '.strtoupper(trim($validated['trx_id'])).') — ৳'.number_format((float) $transaction->amount, 0),
            'payment',
            '/admin/finance'
        );

        return back()->with('success', '✅ আপনার TrxID জমা হয়েছে! সুপার অ্যাডমিন যাচাই করে শীঘ্রই সার্ভিস সক্রিয় করে দেবেন।');
    }

    /**
     * Branded Printable PDF Invoice for any paid transaction (/payments/invoice/{tx}).
     */
    public function invoice(string $tx): Response
    {
        $transaction = PaymentTransaction::with('user:id,name,email,phone,address,district')
            ->where('transaction_id', $tx)
            ->firstOrFail();

        $user = Auth::user();
        if (! $user || ((int) $transaction->user_id !== (int) $user->id && ! $user->isAdmin())) {
            abort(403, 'Unauthorized invoice access.');
        }

        return Inertia::render('Pricing/Invoice', [
            'invoice' => [
                'transaction_id' => $transaction->transaction_id,
                'gateway' => $transaction->gateway,
                'gateway_ref' => $transaction->gateway_ref,
                'amount' => (float) $transaction->amount,
                'original_amount' => (float) ($transaction->metadata['original_amount'] ?? $transaction->amount),
                'discount_amount' => (float) ($transaction->metadata['discount_amount'] ?? 0),
                'coupon_code' => $transaction->metadata['coupon_code'] ?? null,
                'item_name' => (string) ($transaction->metadata['item_name'] ?? 'ATRBD Digital Service'),
                'status' => $transaction->status,
                'paid_at' => ($transaction->paid_at ?: $transaction->updated_at)?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'customer' => [
                    'name' => $transaction->user?->name ?: ($transaction->metadata['customer_name'] ?? 'Customer'),
                    'email' => $transaction->user?->email ?: ($transaction->metadata['customer_email'] ?? ''),
                    'phone' => $transaction->user?->phone ?: ($transaction->metadata['customer_phone'] ?? ''),
                    'address' => trim(($transaction->user?->address ?? '').' '.($transaction->user?->district ?? '')),
                ],
            ],
            'company' => [
                'name' => (string) PlatformSetting::get('site_name', 'ATRBD'),
                'email' => (string) PlatformSetting::get('contact_email', 'info@atrbd.com'),
                'phone' => (string) PlatformSetting::get('contact_phone', '+880 1777-028791'),
                'address' => (string) PlatformSetting::get('contact_address', 'শিলন্দা, শিয়ালকোল, সিরাজগঞ্জ'),
                'website' => rtrim((string) config('app.url', 'https://atrbd.com'), '/'),
            ],
        ]);
    }

    /**
     * Local/Sandbox checkout confirmation view (bKash / Nagad / Rocket / Card).
     */
    public function sandboxCheckout(string $tx): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('payment_sandbox_mode', false)) {
            return redirect()->route('pricing')->with('error', 'স্যান্ডবক্স পেমেন্ট মোড বর্তমানে বন্ধ রয়েছে।');
        }

        $transaction = PaymentTransaction::where('transaction_id', $tx)
            ->where('user_id', Auth::id())
            ->first();

        if (! $transaction) {
            return redirect()->route('pricing')
                ->with('error', 'স্যান্ডবক্স লেনদেনটি খুঁজে পাওয়া যায়নি।');
        }
        if ($transaction->status === 'paid') {
            return redirect()->route('payments.invoice', ['tx' => $transaction->transaction_id]);
        }
        if ($transaction->status !== 'pending') {
            return redirect()->route('pricing')
                ->with('error', 'এই পেমেন্ট সেশনটি ইতিমধ্যে শেষ বা বাতিল হয়েছে।');
        }

        return Inertia::render('Pricing/SandboxCheckout', [
            'transaction' => $transaction,
            'sandboxToken' => $this->gatewayManager->makeSandboxToken($transaction),
        ]);
    }

    /**
     * Confirm sandbox payment or handle gateway callback.
     */
    public function callback(Request $request, string $gateway): RedirectResponse
    {
        $txId = (string) (
            $request->input('tx')
            ?: $request->input('tran_id')
            ?: $request->input('merchantInvoiceNumber')
            ?: $request->input('merchant_invoice_number', '')
        );
        $paymentId = (string) (
            $request->input('paymentID')
            ?: $request->input('paymentId')
            ?: $request->input('payment_id', '')
        );

        // Handle malformed double-query fallbacks (e.g. tx=ATR123?paymentID=... or paymentID=TR123?status=...)
        if (str_contains($txId, '?')) {
            [$cleanTx, $extraQuery] = explode('?', $txId, 2);
            $txId = $cleanTx;
            parse_str($extraQuery, $extraParams);
            if ($paymentId === '') {
                $paymentId = (string) ($extraParams['paymentID'] ?? $extraParams['paymentId'] ?? $extraParams['payment_id'] ?? '');
            }
            if (! $request->filled('status') && ! empty($extraParams['status'])) {
                $request->merge(['status' => (string) $extraParams['status']]);
            }
        }
        if (str_contains($paymentId, '?')) {
            [$cleanPayId, $extraQuery] = explode('?', $paymentId, 2);
            $paymentId = $cleanPayId;
            parse_str($extraQuery, $extraParams);
            if (! $request->filled('status') && ! empty($extraParams['status'])) {
                $request->merge(['status' => (string) $extraParams['status']]);
            }
        }

        $txId = trim($txId);
        $paymentId = trim($paymentId);

        $tx = null;
        if ($txId !== '') {
            $tx = PaymentTransaction::where('transaction_id', $txId)->first();
        }
        if (! $tx && $gateway === 'bkash' && $paymentId !== '') {
            $tx = PaymentTransaction::where('gateway', 'bkash')
                ->where('gateway_ref', $paymentId)
                ->latest()
                ->first();
        }
        if (! $tx && $gateway === 'bkash' && $paymentId !== '') {
            try {
                $cachedTxId = Cache::get("bkash_tx_by_payment:{$paymentId}");
                if ($cachedTxId) {
                    $tx = PaymentTransaction::where('gateway', 'bkash')->find((int) $cachedTxId);
                }
            } catch (\Throwable) {
            }
        }
        if (! $tx && $gateway === 'bkash' && $paymentId !== '') {
            try {
                $tx = PaymentTransaction::where('gateway', 'bkash')
                    ->where('metadata->bkash_payment_id', $paymentId)
                    ->latest()
                    ->first();
            } catch (\Throwable) {
            }
        }
        if (! $tx) {
            Log::warning('Payment callback transaction not found', [
                'gateway' => $gateway,
                'method' => $request->method(),
                'tx' => $txId,
                'paymentID' => $paymentId,
                'status' => (string) $request->input('status', ''),
                'query_keys' => array_keys($request->query()),
            ]);

            $ref = $paymentId !== '' ? " (Payment ID: {$paymentId})" : '';
            $fallbackMsg = "পেমেন্ট লেনদেনটি খুঁজে পাওয়া যায়নি{$ref}। টাকা কেটে থাকলে অনুগ্রহ করে লেনদেন ইতিহাস দেখুন অথবা সাপোর্টে যোগাযোগ করুন।";

            return redirect()
                ->route(Auth::check() ? 'dashboard.transactions' : 'pricing')
                ->with('error', $fallbackMsg);
        }

        if ($tx->gateway !== $gateway && $gateway !== 'sandbox') {
            abort(403, 'Gateway mismatch.');
        }

        if ($tx->status === 'paid') {
            return $this->redirectAfterPaid($tx, 'পেমেন্ট ইতিমধ্যেই সফল হয়েছে।');
        }

        // Handle real bKash Tokenized Checkout callback (query params: paymentID & status=success|failure|cancel)
        if ($gateway === 'bkash' && $paymentId !== '') {
            $bkashStatus = strtolower((string) $request->input('status', 'failure'));

            if ($bkashStatus !== 'success') {
                Log::warning('bKash callback returned non-success status', [
                    'tx' => $tx->transaction_id,
                    'paymentID' => $paymentId,
                    'status' => $bkashStatus,
                ]);
                if ($tx->status === 'pending') {
                    $tx->update(['status' => $bkashStatus === 'cancel' ? 'cancelled' : 'failed']);
                }

                return $this->redirectAfterFailure(
                    $tx,
                    $bkashStatus === 'cancel' ? 'bKash পেমেন্ট বাতিল করা হয়েছে।' : 'bKash পেমেন্ট ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
                );
            }

            $exec = app(BkashPaymentService::class)->executePayment($tx, $paymentId);
            if (! $exec['success']) {
                Log::error('bKash executePayment failed on callback', [
                    'tx' => $tx->transaction_id,
                    'paymentID' => $paymentId,
                    'message' => $exec['message'],
                ]);
                if ($tx->status === 'pending') {
                    $tx->update(['status' => 'failed']);
                }

                return $this->redirectAfterFailure($tx, $exec['message']);
            }

            $this->gatewayManager->markPaid($tx, $exec['trx_id']);

            if ($tx->payable_type === 'wallet_deposit') {
                return redirect()->route('dashboard')->with('success', 'bKash দিয়ে ওয়ালেটে ৳'.number_format((float) $tx->amount, 0).' সফলভাবে যোগ হয়েছে! (TrxID: '.$exec['trx_id'].')');
            }

            return $this->redirectAfterPaid($tx, 'bKash পেমেন্ট সফল হয়েছে! (TrxID: '.$exec['trx_id'].')');
        }

        $result = (string) $request->input('result', 'fail');
        $isSandbox = (bool) PlatformSetting::get('payment_sandbox_mode', false);

        if ($result === 'success') {
            $verified = false;
            $gatewayRef = (string) $request->input('gateway_ref', '');

            if ($gateway === 'sslcommerz' && $request->filled('val_id')) {
                $valId = (string) $request->input('val_id');
                $verified = $this->gatewayManager->verifySslCommerz($tx, $valId);
                $gatewayRef = $gatewayRef ?: $valId;
            } elseif ($isSandbox) {
                $providedToken = (string) $request->input('sandbox_token', '');
                $expectedToken = $this->gatewayManager->makeSandboxToken($tx);
                $isOwner = Auth::check() && (int) Auth::id() === (int) $tx->user_id;

                if ($isOwner && $providedToken !== '' && hash_equals($expectedToken, $providedToken)) {
                    $verified = true;
                }
            }

            if (! $verified) {
                return $this->redirectAfterFailure($tx, 'পেমেন্ট ভেরিফিকেশন ব্যর্থ হয়েছে।');
            }

            $this->gatewayManager->markPaid($tx, $gatewayRef);

            if ($tx->payable_type === 'wallet_deposit') {
                return redirect()->route('dashboard')->with('success', 'ওয়ালেটে ৳'.number_format((float) $tx->amount, 0).' সফলভাবে যোগ হয়েছে!');
            }

            return $this->redirectAfterPaid($tx, 'পেমেন্ট সফল হয়েছে! আপনার ক্রয়কৃত সুবিধা সক্রিয় করা হয়েছে।');
        }

        if ($tx->status === 'pending') {
            $tx->update(['status' => $result === 'cancel' ? 'cancelled' : 'failed']);
        }

        return $this->redirectAfterFailure($tx, 'পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
    }

    private function redirectAfterPaid(PaymentTransaction $tx, string $message): RedirectResponse
    {
        if ($tx->payable_type === 'wallet_deposit') {
            return redirect()->route('dashboard')->with('success', $message);
        }
        if ($tx->payable_type === Campaign::class) {
            $camp = Campaign::find($tx->payable_id);
            if ($camp) {
                $isOwnerOrAdmin = Auth::check() && ((int) Auth::id() === (int) $camp->creator_id || Auth::user()->isAdmin());
                if (($camp->status === 'published' && $camp->visibility !== 'private') || $isOwnerOrAdmin) {
                    return redirect()->route('campaigns.editor', $camp->slug)->with('success', $message);
                }

                return redirect()->route('dashboard.purchased')->with('success', $message);
            }
        }
        if ($tx->payable_type === DesignResource::class) {
            $resource = DesignResource::find($tx->payable_id);
            if ($resource && $resource->slug && $resource->status === 'published') {
                return redirect()->route('resources.show', $resource->slug)->with('success', $message);
            }

            return redirect()->route('resources.index')->with('success', $message);
        }
        if (in_array($tx->payable_type, ['voice_pack', 'reel_pack'], true)) {
            return redirect()->route('news-card.video')->with('success', $message);
        }
        if ($tx->payable_type === 'ai_pack') {
            return redirect()->route('ai.studio')->with('success', $message);
        }

        return redirect()->route('pricing')->with('success', $message);
    }

    private function redirectAfterFailure(PaymentTransaction $tx, string $message): RedirectResponse
    {
        if ($tx->payable_type === 'wallet_deposit') {
            return redirect()->route('dashboard')->with('error', $message);
        }
        if ($tx->payable_type === Campaign::class) {
            $camp = Campaign::find($tx->payable_id);
            if ($camp) {
                return redirect()->route('campaigns.show', $camp->slug)->with('error', $message);
            }
        }
        if ($tx->payable_type === DesignResource::class) {
            return redirect()->route('resources.index')->with('error', $message);
        }
        if (in_array($tx->payable_type, ['voice_pack', 'reel_pack', 'ai_pack'], true)) {
            $kind = match ($tx->payable_type) {
                'reel_pack' => 'reel',
                'ai_pack' => 'ai',
                default => 'voice',
            };

            return redirect()->route('news-card.buy-pack', ['kind' => $kind])->with('error', $message);
        }

        return redirect()->route('pricing')->with('error', $message);
    }

    /**
     * Check whether the given user has already redeemed a coupon on a paid order.
     */
    private function hasUserUsedCoupon(int $userId, string $code): bool
    {
        if ($userId <= 0 || $code === '' || ! Schema::hasTable('payment_transactions')) {
            return false;
        }

        try {
            return PaymentTransaction::where('user_id', $userId)
                ->where('status', 'paid')
                ->where('metadata->coupon_code', strtoupper($code))
                ->exists();
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * @return array<string, float>
     */
    private function packPricing(): array
    {
        $defaults = PlatformSetting::defaults()['pack_pricing'];
        $saved = PlatformSetting::get('pack_pricing');

        return is_array($saved) ? array_merge($defaults, $saved) : $defaults;
    }
}
