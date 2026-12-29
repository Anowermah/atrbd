<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\DesignResource;
use App\Models\GeneratedPhoto;
use App\Models\KycVerification;
use App\Models\LoginHistory;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\PurchasedItem;
use App\Models\SavedCampaign;
use App\Models\SubscriptionPlan;
use App\Models\SupportMessage;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\UserSubscription;
use App\Models\WalletTransaction;
use App\Services\AdminMailService;
use App\Services\GamificationService;
use App\Services\PaymentGatewayManager;
use App\Services\PlatformStarterDataService;
use App\Services\ProfileCompletionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class DashboardController extends Controller
{
    public function __construct(
        private readonly PaymentGatewayManager $gatewayManager
    ) {}

    /**
     * Dashboard Overview
     */
    public function index(): Response
    {
        $user = Auth::user();
        if (Schema::hasColumn('users', 'referral_code')) {
            $user->ensureReferralCode();
        }
        app(GamificationService::class)->recordDailyLoginXp($user);
        $user->refresh();
        $profileCompletion = app(ProfileCompletionService::class)->evaluate($user);
        $gamification = app(GamificationService::class)->summaryForUser($user);

        $campaignsQuery = Campaign::where('creator_id', $user->id);
        $campaignsCount = (clone $campaignsQuery)->count();
        $liveCount = (clone $campaignsQuery)->where('status', 'published')->count();
        $pendingCount = (clone $campaignsQuery)->where('status', 'pending')->count();
        $totalViews = (int) ((clone $campaignsQuery)->sum('views_count') ?? 0);
        $totalSupporters = (int) ((clone $campaignsQuery)->sum('supporters_count') ?? 0);
        $generatedPhotosCount = Schema::hasTable('generated_photos') ? GeneratedPhoto::where('user_id', $user->id)->count() : 0;
        $savedCampaignsCount = Schema::hasTable('saved_campaigns') ? SavedCampaign::where('user_id', $user->id)->count() : 0;

        $allUserCampaigns = Campaign::with('category')
            ->where('creator_id', $user->id)
            ->latest()
            ->take(40)
            ->get();

        $recentGenerated = Schema::hasTable('generated_photos')
            ? GeneratedPhoto::with('campaign')
                ->where('user_id', $user->id)
                ->latest()
                ->take(6)
                ->get()
            : collect([]);

        $activeSub = Schema::hasTable('user_subscriptions')
            ? UserSubscription::with('plan')->where('user_id', $user->id)->where('status', 'active')->latest()->first()
            : null;

        $latestKyc = Schema::hasTable('kyc_verifications')
            ? KycVerification::where('user_id', $user->id)->latest()->first()
            : null;

        $purchasedItems = Schema::hasTable('purchased_items')
            ? PurchasedItem::where('user_id', $user->id)->latest()->take(20)->get()
            : collect([]);

        $loginHistories = Schema::hasTable('login_histories')
            ? LoginHistory::where('user_id', $user->id)
                ->latest('logged_in_at')
                ->take(12)
                ->get(['id', 'ip_address', 'device_label', 'logged_in_at'])
                ->map(fn (LoginHistory $h): array => [
                    'id' => $h->id,
                    'ip_address' => $h->ip_address,
                    'device_label' => $h->device_label,
                    'logged_in_at' => $h->logged_in_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
                ->values()
            : collect([]);

        $supportMessages = Schema::hasTable('support_messages')
            ? SupportMessage::where('user_id', $user->id)->orderBy('id')->take(40)->get()
            : collect([]);

        $referralJoined = Schema::hasColumn('users', 'referred_by_id')
            ? User::where('referred_by_id', $user->id)->count()
            : 0;

        $referralEarnings = Schema::hasTable('wallet_transactions')
            ? (float) WalletTransaction::where('user_id', $user->id)->where('type', 'referral_bonus')->sum('amount')
            : 0.0;

        return Inertia::render('Dashboard/Overview', [
            'stats' => [
                'totalCampaigns' => $campaignsCount,
                'liveCampaigns' => $liveCount,
                'pendingCampaigns' => $pendingCount,
                'totalViews' => $totalViews,
                'totalSupporters' => $totalSupporters,
                'generatedPhotos' => $generatedPhotosCount,
                'savedCampaigns' => $savedCampaignsCount,
                'purchasedCount' => $purchasedItems->count(),
            ],
            'wallet' => [
                'balance' => (float) ($user->wallet_balance ?? 0),
                'kycStatus' => (string) ($user->kyc_status ?? 'unverified'),
                'latestKyc' => $latestKyc,
                'minWithdrawal' => max(50, (int) PlatformSetting::get('min_withdrawal_amount', 500)),
                'withdrawalFeePercent' => (float) PlatformSetting::get('withdrawal_fee_percent', 0),
            ],
            'quotas' => [
                'freeCards' => (int) ($user->free_news_cards_remaining ?? 5),
                'reels' => (int) ($activeSub?->remaining_reels ?? 0) + (Schema::hasColumn('users', 'bonus_reels') ? (int) ($user->bonus_reels ?? 0) : 0),
                'voices' => (int) ($activeSub?->remaining_voices ?? 0) + (Schema::hasColumn('users', 'bonus_voices') ? (int) ($user->bonus_voices ?? 0) : 0),
                'planName' => $activeSub?->plan?->name_bn ?: $activeSub?->plan?->name,
                'planEndsAt' => $activeSub?->ends_at?->format('d M Y'),
            ],
            'trial' => [
                'eligible' => $user->trial_started_at === null,
                'days' => $user->referred_by_id
                    ? max(1, (int) PlatformSetting::get('trial_days_referred', 7))
                    : max(1, (int) PlatformSetting::get('trial_days_default', 5)),
                'startedAt' => $user->trial_started_at?->toIso8601String(),
            ],
            'referral' => [
                'code' => $user->referral_code ?? '',
                'url' => url('/register?ref='.($user->referral_code ?? '')),
                'joinedCount' => $referralJoined,
                'earnings' => $referralEarnings,
                'commissionPercent' => (float) PlatformSetting::get('referral_commission_percent', 20),
            ],
            'recentCampaigns' => $allUserCampaigns,
            'recentGenerated' => $recentGenerated,
            'purchasedItems' => $purchasedItems,
            'loginHistories' => $loginHistories,
            'supportMessages' => $supportMessages,
            'profileCompletion' => $profileCompletion,
            'gamification' => $gamification,
        ]);
    }

    /**
     * Deposit money into user's wallet (min ৳50).
     */
    public function depositWallet(Request $request): RedirectResponse|SymfonyResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:50|max:100000',
            'gateway' => 'required|in:bkash,nagad,rocket,sslcommerz,manual_mfs,sandbox',
        ]);

        $user = Auth::user();
        $init = $this->gatewayManager->initiate(
            $user->id,
            'wallet_deposit',
            $user->id,
            (float) $validated['amount'],
            $validated['gateway'],
            [
                'item_name' => 'ওয়ালেট ডিপোজিট (৳'.round((float) $validated['amount']).')',
                'customer_name' => $user->name,
                'customer_email' => $user->email,
                'customer_phone' => $user->phone,
            ]
        );

        if ($init['mode'] === 'unavailable' || empty($init['redirect_url'])) {
            return back()->with('error', (string) ($init['error'] ?? 'নির্বাচিত পেমেন্ট গেটওয়েটি লাইভ মোডে কনফিগার করা নেই। অনুগ্রহ করে bKash বা ম্যানুয়াল Send Money ব্যবহার করুন।'));
        }

        if (in_array($init['mode'], ['bkash_live', 'bkash_sandbox', 'live_sslcommerz'], true)) {
            return Inertia::location($init['redirect_url']);
        }

        return redirect($init['redirect_url']);
    }

    /**
     * Request wallet withdrawal via bKash / Nagad / Rocket (KYC required).
     */
    public function withdrawWallet(Request $request): RedirectResponse
    {
        $user = User::findOrFail(Auth::id());
        if (($user->kyc_status ?? 'unverified') !== 'verified') {
            return back()->with('error', 'ভেরিফিকেশন প্রয়োজন! টাকা উত্তোলনের আগে আপনার অ্যাকাউন্ট ভেরিফাই করুন।');
        }

        $minWithdraw = max(50, (int) PlatformSetting::get('min_withdrawal_amount', 500));

        $validated = $request->validate([
            'amount' => ['required', 'numeric', "min:{$minWithdraw}", 'max:50000'],
            'gateway' => 'required|in:bkash,nagad,rocket',
            'account_number' => ['required', 'string', 'regex:/^01[3-9]\d{8}$/'],
        ], [
            'amount.min' => "ন্যূনতম ৳{$minWithdraw} টাকা উত্তোলন করা যাবে।",
        ]);

        $amount = round((float) $validated['amount'], 2);
        $insufficient = false;

        DB::transaction(function () use ($user, $amount, $validated, &$insufficient) {
            $lockedUser = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            if ((float) $lockedUser->wallet_balance < $amount) {
                $insufficient = true;

                return;
            }

            $newBalance = round((float) $lockedUser->wallet_balance - $amount, 2);
            $lockedUser->update(['wallet_balance' => $newBalance]);

            WalletTransaction::create([
                'user_id' => $lockedUser->id,
                'type' => 'withdraw',
                'amount' => $amount,
                'balance_after' => $newBalance,
                'gateway' => $validated['gateway'],
                'account_number' => $validated['account_number'],
                'status' => 'pending',
                'reference_id' => 'WD'.strtoupper(uniqid()),
                'note' => strtoupper($validated['gateway']).' নম্বরে উত্তোলন অনুরোধ: '.$validated['account_number'],
            ]);
        });

        if ($insufficient) {
            return back()->with('error', 'ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই।');
        }

        UserNotification::notifyUser(
            $user->id,
            'উত্তোলনের আবেদন গৃহীত',
            '৳'.number_format($amount, 0).' টাকা উত্তোলনের আবেদন পেন্ডিং রয়েছে।',
            'wallet',
            '/dashboard/transactions'
        );

        UserNotification::notifyAdmins(
            'নতুন টাকা উত্তোলন আবেদন',
            "{$user->name} ৳".number_format($amount, 0).' ('.strtoupper($validated['gateway']).') উত্তোলনের আবেদন করেছেন।',
            'wallet',
            '/admin/finance?tab=payouts'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_withdrawals',
            user: $user,
            subject: 'ATRBD — টাকা উত্তোলনের আবেদন গৃহীত হয়েছে (৳'.number_format($amount, 0).')',
            body: 'আপনার ৳'.number_format($amount, 2)." উত্তোলনের আবেদন গৃহীত হয়েছে।\n\nমাধ্যম: ".strtoupper($validated['gateway'])."\nঅ্যাকাউন্ট নম্বর: {$validated['account_number']}\nস্ট্যাটাস: পেন্ডিং (অ্যাডমিন অনুমোদনের পর পাঠানো হবে)",
            actionText: 'লেনদেন ইতিহাস দেখুন',
            actionUrl: url('/dashboard/transactions'),
        );

        AdminMailService::notifyAdminAlert(
            subject: "নতুন উইথড্র আবেদন — {$user->name} (৳".number_format($amount, 0).')',
            body: "{$user->name} ({$user->email}) ৳".number_format($amount, 2)." টাকা উত্তোলনের আবেদন করেছেন।\n\nমাধ্যম: ".strtoupper($validated['gateway'])."\nনম্বর: {$validated['account_number']}",
            actionText: 'ফিন্যান্স প্যানেলে রিভিউ করুন',
            actionUrl: url('/admin/finance?tab=payouts'),
        );

        return back()->with('success', 'টাকা উত্তোলনের আবেদন জমা হয়েছে! অ্যাডমিন অনুমোদনের পর পাঠানো হবে।');
    }

    /**
     * Submit KYC Verification documents (Selfie + NID/Passport/Driving License).
     */
    public function submitKyc(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'document_type' => 'required|in:nid,passport,driving_license',
            'document_number' => 'required|string|max:80',
            'selfie_file' => 'required|image|max:5120',
            'front_file' => 'required|image|max:5120',
            'back_file' => 'nullable|image|max:5120',
        ]);

        $user = Auth::user();
        $selfieUrl = $this->storeKycFile($request->file('selfie_file'), 'selfie_'.$user->id);
        $frontUrl = $this->storeKycFile($request->file('front_file'), 'front_'.$user->id);
        $backUrl = $request->hasFile('back_file')
            ? $this->storeKycFile($request->file('back_file'), 'back_'.$user->id)
            : null;

        KycVerification::create([
            'user_id' => $user->id,
            'document_type' => $validated['document_type'],
            'document_number' => $validated['document_number'],
            'selfie_url' => $selfieUrl,
            'front_image_url' => $frontUrl,
            'back_image_url' => $backUrl,
            'status' => 'pending',
        ]);

        $user->update(['kyc_status' => 'pending']);

        UserNotification::notifyUser(
            $user->id,
            'ভেরিফিকেশন ডকুমেন্ট জমা হয়েছে',
            'আপনার KYC তথ্য পর্যালোচনার জন্য জমা হয়েছে। অনুমোদনের পর ওয়ালেট উত্তোলন আনলক হবে।',
            'kyc',
            '/dashboard'
        );

        UserNotification::notifyAdmins(
            'নতুন KYC ভেরিফিকেশন আবেদন',
            "{$user->name} ({$user->email}) KYC ডকুমেন্ট জমা দিয়েছেন।",
            'kyc',
            '/admin/photocard-hub?tab=finance'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_kyc',
            user: $user,
            subject: 'ATRBD — আপনার KYC ডকুমেন্ট জমা হয়েছে',
            body: "আপনার KYC ভেরিফিকেশন ডকুমেন্ট সফলভাবে জমা হয়েছে।\n\nআমাদের টিম যাচাই করার পর ইমেইল ও ড্যাশবোর্ডে ফলাফল জানানো হবে।",
            actionText: 'ড্যাশবোর্ড দেখুন',
            actionUrl: url('/dashboard'),
        );

        AdminMailService::notifyAdminAlert(
            subject: "নতুন KYC ভেরিফিকেশন আবেদন — {$user->name}",
            body: "{$user->name} ({$user->email}) নতুন KYC ডকুমেন্ট ({$validated['document_type']}) জমা দিয়েছেন। অনুগ্রহ করে অ্যাডমিন প্যানেল থেকে রিভিউ করুন।",
            actionText: 'KYC রিভিউ করুন',
            actionUrl: url('/admin/photocard-hub?tab=finance'),
        );

        return back()->with('success', 'ভেরিফিকেশন তথ্য সফলভাবে জমা হয়েছে!');
    }

    /**
     * Activate 5-day (or 7-day if referred) free Business trial.
     */
    public function startTrial(): RedirectResponse
    {
        $user = Auth::user();
        if ($user->trial_started_at !== null) {
            return back()->with('error', 'আপনি ইতিমধ্যেই ফ্রি ট্রায়াল ব্যবহার করেছেন।');
        }

        PlatformStarterDataService::ensurePlans();
        $plan = SubscriptionPlan::where('slug', 'business-monthly')->first() ?? SubscriptionPlan::first();
        $days = $user->referred_by_id
            ? max(1, (int) PlatformSetting::get('trial_days_referred', 7))
            : max(1, (int) PlatformSetting::get('trial_days_default', 5));

        if ($plan) {
            UserSubscription::where('user_id', $user->id)
                ->where('status', 'active')
                ->update(['status' => 'expired']);

            UserSubscription::create([
                'user_id' => $user->id,
                'subscription_plan_id' => $plan->id,
                'status' => 'active',
                'starts_at' => now(),
                'ends_at' => now()->addDays($days),
                'remaining_reels' => 25,
                'remaining_voices' => 5,
            ]);
        }

        $user->update(['trial_started_at' => now()]);

        UserNotification::notifyUser(
            $user->id,
            "{$days} দিনের ফ্রি ট্রায়াল চালু হয়েছে!",
            'বিজনেস প্যাকেজের সব প্রিমিয়াম সুবিধা উপভোগ করুন।',
            'success',
            '/news-card/maker'
        );

        return back()->with('success', "অভিনন্দন! {$days} দিনের ফ্রি বিজনেস ট্রায়াল চালু হয়েছে।");
    }

    /**
     * Wallet & Payment Transactions History page.
     */
    public function transactions(): Response
    {
        $user = Auth::user();
        $walletTx = Schema::hasTable('wallet_transactions')
            ? WalletTransaction::where('user_id', $user->id)->latest()->paginate(15)
            : [];
        $paymentTx = Schema::hasTable('payment_transactions')
            ? PaymentTransaction::where('user_id', $user->id)->latest()->take(20)->get()
            : [];

        return Inertia::render('Dashboard/Transactions', [
            'walletBalance' => (float) ($user->wallet_balance ?? 0),
            'walletTransactions' => $walletTx,
            'paymentTransactions' => $paymentTx,
        ]);
    }

    /**
     * Purchased items page.
     */
    public function purchased(): Response
    {
        $items = Schema::hasTable('purchased_items')
            ? PurchasedItem::where('user_id', Auth::id())->latest()->paginate(15)
            : new LengthAwarePaginator([], 0, 15);

        if ($items instanceof LengthAwarePaginator) {
            $campaignIds = $items->getCollection()
                ->where('purchasable_type', Campaign::class)
                ->pluck('purchasable_id')
                ->filter()
                ->all();
            $campaignSlugs = ! empty($campaignIds)
                ? Campaign::whereIn('id', $campaignIds)->pluck('slug', 'id')->all()
                : [];

            $items->getCollection()->transform(function ($item) use ($campaignSlugs) {
                $actionUrl = null;
                $actionLabel = null;
                $kindLabel = 'আইটেম';

                if ($item->purchasable_type === DesignResource::class && $item->purchasable_id) {
                    $actionUrl = '/design-resources/'.$item->purchasable_id.'/download';
                    $actionLabel = 'ফাইল ডাউনলোড';
                    $kindLabel = 'ডিজাইন রিসোর্স';
                } elseif ($item->purchasable_type === Campaign::class && isset($campaignSlugs[$item->purchasable_id])) {
                    $actionUrl = '/campaigns/'.$campaignSlugs[$item->purchasable_id];
                    $actionLabel = 'ফ্রেম ওপেন করুন';
                    $kindLabel = 'প্রিমিয়াম ফ্রেম';
                } elseif ($item->purchasable_type === SubscriptionPlan::class) {
                    $actionUrl = '/news-card/maker';
                    $actionLabel = 'স্টুডিও ব্যবহার করুন';
                    $kindLabel = 'সাবস্ক্রিপশন প্ল্যান';
                } elseif (in_array($item->purchasable_type, ['voice_pack', 'reel_pack'], true)) {
                    $actionUrl = '/news-card/video';
                    $actionLabel = 'ভিডিও/ভয়েস মেকার';
                    $kindLabel = $item->purchasable_type === 'voice_pack' ? 'AI কণ্ঠ প্যাক' : 'রিল ভিডিও প্যাক';
                }

                $item->action_url = $actionUrl;
                $item->action_label = $actionLabel;
                $item->kind_label = $kindLabel;

                return $item;
            });
        }

        return Inertia::render('Dashboard/Purchased', [
            'items' => $items,
        ]);
    }

    /**
     * Referral & Affiliate page (/refer).
     */
    public function refer(): Response
    {
        $user = Auth::user();
        $code = $user->ensureReferralCode();
        $joined = User::where('referred_by_id', $user->id)->count();
        $paidCount = Schema::hasTable('wallet_transactions')
            ? WalletTransaction::where('user_id', $user->id)->where('type', 'referral_bonus')->count()
            : 0;
        $earnings = Schema::hasTable('wallet_transactions')
            ? (float) WalletTransaction::where('user_id', $user->id)->where('type', 'referral_bonus')->sum('amount')
            : 0.0;
        $bonusLogs = Schema::hasTable('wallet_transactions')
            ? WalletTransaction::where('user_id', $user->id)->where('type', 'referral_bonus')->latest()->take(20)->get()
            : [];

        return Inertia::render('Dashboard/Refer', [
            'referralCode' => $code,
            'referralUrl' => url('/register?ref='.$code),
            'referralConfig' => [
                'commissionPercent' => max(0, (int) PlatformSetting::get('referral_commission_percent', 20)),
                'minWithdrawal' => max(50, (int) PlatformSetting::get('min_withdrawal_amount', 500)),
                'trialDaysDefault' => max(1, (int) PlatformSetting::get('trial_days_default', 5)),
                'trialDaysReferred' => max(1, (int) PlatformSetting::get('trial_days_referred', 7)),
            ],
            'stats' => [
                'joinedCount' => $joined,
                'paidCount' => $paidCount,
                'earnings' => $earnings,
            ],
            'bonusLogs' => $bonusLogs,
        ]);
    }

    /**
     * Notifications center (/notifications) with category/unread filters and pagination.
     */
    public function notifications(Request $request): Response
    {
        $filter = (string) $request->query('filter', 'all');
        $userId = (int) Auth::id();

        $unreadCount = 0;
        $totalCount = 0;
        $items = new LengthAwarePaginator([], 0, 20);

        if (Schema::hasTable('user_notifications')) {
            $unreadCount = UserNotification::where('user_id', $userId)->whereNull('read_at')->count();
            $totalCount = UserNotification::where('user_id', $userId)->count();

            $q = UserNotification::where('user_id', $userId)->latest();
            if ($filter === 'unread') {
                $q->whereNull('read_at');
            } elseif ($filter === 'wallet') {
                $q->where('type', 'wallet');
            } elseif ($filter === 'kyc') {
                $q->where('type', 'kyc');
            } elseif ($filter === 'profile') {
                $q->whereIn('type', ['profile', 'xp', 'badge', 'creator', 'follow', 'followers']);
            } elseif ($filter === 'system') {
                $q->whereNotIn('type', ['wallet', 'kyc', 'profile', 'xp', 'badge', 'creator', 'follow', 'followers']);
            }

            $items = $q->paginate(20)->withQueryString();
            $items->getCollection()->transform(function (UserNotification $n) {
                $n->setAttribute('created_at_bd', $n->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'));

                return $n;
            });
        }

        return Inertia::render('Dashboard/Notifications', [
            'notifications' => $items,
            'filter' => $filter,
            'unreadCount' => $unreadCount,
            'totalCount' => $totalCount,
            'preferences' => UserNotification::resolvePreferences(Auth::user()),
        ]);
    }

    /**
     * Save user's opt-in notification channel preferences.
     */
    public function updateNotificationPreferences(Request $request): RedirectResponse
    {
        if (! Schema::hasColumn('users', 'notification_preferences')) {
            return back()->with('error', 'নটিফিকেশন প্রিফারেন্স কলামটি এখনো তৈরি হয়নি।');
        }

        $clean = [];
        foreach (array_keys(UserNotification::DEFAULT_PREFERENCES) as $key) {
            $clean[$key] = $request->boolean($key);
        }

        $request->user()->forceFill(['notification_preferences' => $clean])->save();

        return back()->with('success', 'নটিফিকেশন পছন্দসমূহ সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Lightweight JSON polling endpoint for live Navbar bell updates.
     */
    public function notificationsSummary(): JsonResponse
    {
        $userId = (int) Auth::id();
        if (! Schema::hasTable('user_notifications')) {
            return response()->json(['unreadCount' => 0, 'items' => []]);
        }

        $items = UserNotification::where('user_id', $userId)
            ->latest()
            ->take(8)
            ->get()
            ->map(fn (UserNotification $n) => [
                'id' => $n->id,
                'title' => $n->title,
                'message' => $n->message,
                'type' => $n->type,
                'link' => $n->link,
                'read_at' => $n->read_at?->toIso8601String(),
                'created_at_bd' => $n->created_at?->setTimezone('Asia/Dhaka')->format('d M, h:i A'),
            ]);

        return response()->json([
            'unreadCount' => UserNotification::where('user_id', $userId)->whereNull('read_at')->count(),
            'items' => $items,
        ]);
    }

    /**
     * Mark a single notification as read.
     */
    public function markNotificationRead(int $id): RedirectResponse|JsonResponse
    {
        if (Schema::hasTable('user_notifications')) {
            UserNotification::where('id', $id)
                ->where('user_id', Auth::id())
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
            UserNotification::forgetCache((int) Auth::id());
        }

        if (request()->expectsJson()) {
            return response()->json(['success' => true]);
        }

        return back();
    }

    /**
     * Delete a single notification owned by the current user.
     */
    public function destroyNotification(int $id): RedirectResponse|JsonResponse
    {
        if (Schema::hasTable('user_notifications')) {
            UserNotification::where('user_id', Auth::id())
                ->where('id', $id)
                ->delete();
            UserNotification::forgetCache((int) Auth::id());
        }

        if (request()->expectsJson()) {
            return response()->json(['success' => true]);
        }

        return back()->with('success', 'নটিফিকেশন মুছে ফেলা হয়েছে।');
    }

    /**
     * Clear all already-read notifications for the current user.
     */
    public function clearReadNotifications(): RedirectResponse
    {
        if (Schema::hasTable('user_notifications')) {
            UserNotification::where('user_id', Auth::id())
                ->whereNotNull('read_at')
                ->delete();
            UserNotification::forgetCache((int) Auth::id());
        }

        return back()->with('success', 'পড়া হয়ে যাওয়া সব নটিফিকেশন মুছে ফেলা হয়েছে।');
    }

    /**
     * Mark all notifications as read.
     */
    public function markAllNotificationsRead(): RedirectResponse|JsonResponse
    {
        if (Schema::hasTable('user_notifications')) {
            UserNotification::where('user_id', Auth::id())
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
            UserNotification::forgetCache((int) Auth::id());
        }

        if (request()->expectsJson()) {
            return response()->json(['success' => true]);
        }

        return back()->with('success', 'সব নটিফিকেশন পড়া হয়েছে হিসেবে চিহ্নিত করা হয়েছে।');
    }

    /**
     * Send a live support message from user dashboard.
     */
    public function sendSupportMessage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => 'required|string|max:1000',
        ]);

        $userId = (int) Auth::id();
        $userMsg = SupportMessage::create([
            'user_id' => $userId,
            'sender_type' => 'user',
            'message' => trim($validated['message']),
            'is_read' => false,
        ]);

        $botReplyText = $this->matchSupportAutoReply($validated['message']);
        $botMsg = SupportMessage::create([
            'user_id' => $userId,
            'sender_type' => 'bot',
            'message' => $botReplyText,
            'is_read' => true,
        ]);

        return response()->json([
            'success' => true,
            'messages' => [$userMsg, $botMsg],
        ]);
    }

    /**
     * User's Campaigns
     */
    public function myCampaigns()
    {
        $user = Auth::user();
        $campaigns = Campaign::with('category')
            ->where('creator_id', $user->id)
            ->latest()
            ->paginate(10);

        return Inertia::render('Dashboard/MyCampaigns', [
            'campaigns' => $campaigns,
        ]);
    }

    /**
     * User's Generated Photos History
     */
    public function myPhotos()
    {
        $user = Auth::user();
        $photos = Schema::hasTable('generated_photos')
            ? GeneratedPhoto::with('campaign')
                ->where('user_id', $user->id)
                ->latest()
                ->paginate(12)
            : new LengthAwarePaginator([], 0, 12);

        return Inertia::render('Dashboard/MyPhotos', [
            'photos' => $photos,
        ]);
    }

    /**
     * Saved / Bookmarked Campaigns
     */
    public function savedCampaigns()
    {
        $user = Auth::user();
        $saved = Schema::hasTable('saved_campaigns')
            ? SavedCampaign::with(['campaign.creator', 'campaign.category'])
                ->where('user_id', $user->id)
                ->latest()
                ->paginate(12)
            : new LengthAwarePaginator([], 0, 12);

        return Inertia::render('Dashboard/Saved', [
            'savedCampaigns' => $saved,
        ]);
    }

    /**
     * Toggle Campaign Publish / Draft Status
     */
    public function toggleCampaignStatus(int $id)
    {
        $campaign = Campaign::where('id', $id)
            ->where('creator_id', Auth::id())
            ->firstOrFail();

        if (! in_array($campaign->status, ['published', 'draft'], true)) {
            return back()->with('error', 'এই ক্যাম্পেইনটি অ্যাডমিন মডারেশনের অধীনে রয়েছে, তাই স্ট্যাটাস পরিবর্তন করা যাবে না।');
        }

        if ($campaign->status === 'published') {
            $campaign->status = 'draft';
        } else {
            $requireApproval = (bool) PlatformSetting::get('require_campaign_approval', false);
            $campaign->status = ($requireApproval && ! Auth::user()?->isAdmin()) ? 'pending' : 'published';
        }
        $campaign->save();

        return back()->with('success', $campaign->status === 'pending'
            ? 'ক্যাম্পেইনটি অ্যাডমিন অনুমোদনের জন্য পাঠানো হয়েছে।'
            : 'Campaign status updated.');
    }

    /**
     * Delete Campaign
     */
    public function deleteCampaign(int $id)
    {
        $campaign = Campaign::where('id', $id)
            ->where('creator_id', Auth::id())
            ->firstOrFail();

        $campaign->delete();

        return back()->with('success', 'Campaign deleted successfully.');
    }

    private function storeKycFile(UploadedFile $file, string $prefix): string
    {
        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $filename = time().'_'.$prefix.'_'.bin2hex(random_bytes(4)).'.'.$ext;
        $file->storeAs('kyc', $filename, 'local');

        return 'kyc/'.$filename;
    }

    private function matchSupportAutoReply(string $message): string
    {
        $text = mb_strtolower($message);
        if (str_contains($text, 'প্যাকেজ') || str_contains($text, 'দাম') || str_contains($text, 'price')) {
            return 'আমাদের স্টার্টার প্যাকেজ ৳২৯৯ (১৫ দিন), প্রো ৳৬৯৯ (৩০ দিন) ও বিজনেস ৳১২৯৯ (৩০ দিন)। বিস্তারিত দেখতে /pricing পেজে যান।';
        }
        if (str_contains($text, 'রিল') || str_contains($text, 'কণ্ঠ') || str_contains($text, 'voice')) {
            return 'আপনি /news-card/video থেকে ৮-১৫ সেকেন্ডের রিল ও AI ভয়েস তৈরি করতে পারবেন এবং /news-card/buy-pack থেকে আলাদা প্যাক কিনতে পারবেন।';
        }
        if (str_contains($text, 'লোগো') || str_contains($text, 'ওয়েবসাইট') || str_contains($text, 'পেজ')) {
            return 'আপনার প্রতিষ্ঠানের লোগো, স্পন্সর ব্যানার ও ওয়েবসাইট/টেলিগ্রাম যুক্ত করতে /news-card/setup পেজে যান।';
        }

        return 'আপনার বার্তাটি সাপোর্ট টিমের কাছে পৌঁছেছে (#'.random_int(1000, 9999).')। আমাদের প্রতিনিধি দ্রুত উত্তর দেবেন অথবা জরুরি সহায়তায় WhatsApp-এ যোগাযোগ করুন।';
    }
}
