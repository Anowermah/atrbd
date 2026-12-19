<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\DesignResource;
use App\Models\ExamRoutine;
use App\Models\KycVerification;
use App\Models\NewsCardTemplate;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\SubscriptionPlan;
use App\Models\SupportMessage;
use App\Models\TutorialVideo;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\WalletTransaction;
use App\Services\NewsCardTemplateSeederService;
use App\Services\PlatformStarterDataService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminPhotocardHubController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Unified Admin Hub for News Templates, Resources, Polls, Videos, Routines & Payments.
     */
    public function index(): Response
    {
        NewsCardTemplateSeederService::ensureDefaultTemplates();
        PlatformStarterDataService::ensureStarterData();

        return Inertia::render('Admin/PhotocardHub', [
            'newsTemplates' => NewsCardTemplate::orderBy('sort_order')->get(),
            'resources' => DesignResource::latest()->take(20)->get(),
            'polls' => Poll::latest()->take(20)->get(),
            'tutorials' => TutorialVideo::orderBy('sort_order')->get(),
            'routines' => ExamRoutine::latest()->take(10)->get(),
            'plans' => SubscriptionPlan::orderBy('sort_order')->get(),
            'transactions' => PaymentTransaction::with('user:id,name,email')->latest()->take(20)->get(),
            'campaigns' => Campaign::select('id', 'title', 'title_bn', 'slug', 'is_editors_choice', 'is_premium', 'price')->latest()->take(20)->get(),
            'pendingKyc' => Schema::hasTable('kyc_verifications')
                ? KycVerification::with('user:id,name,email')->where('status', 'pending')->latest()->take(20)->get()
                : [],
            'pendingWithdrawals' => Schema::hasTable('wallet_transactions')
                ? WalletTransaction::with('user:id,name,email')->where('type', 'withdraw')->where('status', 'pending')->latest()->take(20)->get()
                : [],
            'recentSupportMessages' => Schema::hasTable('support_messages')
                ? SupportMessage::with('user:id,name,email')->where('sender_type', 'user')->latest()->take(15)->get()
                : [],
            'gatewayConfig' => [
                'openweather_api_key' => (string) PlatformSetting::get('openweather_api_key', ''),
                'sslcommerz_store_id' => (string) PlatformSetting::get('sslcommerz_store_id', ''),
                'payment_sandbox_mode' => (bool) PlatformSetting::get('payment_sandbox_mode', true),
            ],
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

    public function storeTutorial(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title_bn' => 'required|string|max:200',
            'video_url' => 'required|url|max:500',
            'category' => 'required|string|max:50',
        ]);

        TutorialVideo::create([
            'title' => $validated['title_bn'],
            'title_bn' => $validated['title_bn'],
            'video_url' => $validated['video_url'],
            'category' => $validated['category'],
            'is_active' => true,
        ]);

        return back()->with('success', 'টিউটোরিয়াল ভিডিও যুক্ত হয়েছে!');
    }

    public function toggleCampaignFlags(Request $request, int $id): RedirectResponse
    {
        $campaign = Campaign::findOrFail($id);
        $campaign->update([
            'is_editors_choice' => $request->has('is_editors_choice') ? $request->boolean('is_editors_choice') : $campaign->is_editors_choice,
            'is_premium' => $request->has('is_premium') ? $request->boolean('is_premium') : $campaign->is_premium,
            'price' => $request->filled('price') ? (float) $request->input('price') : $campaign->price,
        ]);

        return back()->with('success', 'ক্যাম্পেইন ফ্ল্যাগ আপডেট হয়েছে!');
    }

    public function updateGatewaySettings(Request $request): RedirectResponse
    {
        PlatformSetting::set('openweather_api_key', (string) $request->input('openweather_api_key', ''));
        PlatformSetting::set('sslcommerz_store_id', (string) $request->input('sslcommerz_store_id', ''));
        if ($request->filled('sslcommerz_store_password')) {
            PlatformSetting::set('sslcommerz_store_password', (string) $request->input('sslcommerz_store_password'));
        }
        PlatformSetting::set('payment_sandbox_mode', $request->boolean('payment_sandbox_mode'), 'boolean');

        return back()->with('success', 'API ও পেমেন্ট সেটিংস সেভ হয়েছে!');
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
            $user->update([
                'kyc_status' => $decision === 'approved' ? 'verified' : 'rejected',
            ]);
            UserNotification::notifyUser(
                $user->id,
                $decision === 'approved' ? 'KYC ভেরিফিকেশন অনুমোদিত' : 'KYC ভেরিফিকেশন বাতিল হয়েছে',
                $decision === 'approved'
                    ? 'অভিনন্দন! আপনার অ্যাকাউন্ট ভেরিফাইড হয়েছে এবং টাকা উত্তোলন আনলক হয়েছে।'
                    : 'আপনার KYC ডকুমেন্ট বাতিল করা হয়েছে। সঠিক ডকুমেন্ট দিয়ে আবার আবেদন করুন।',
                'kyc',
                '/dashboard'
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

        $tx->update(['status' => $decision]);

        $user = User::find($tx->user_id);
        if ($user) {
            if ($decision === 'rejected') {
                $user->update(['wallet_balance' => round((float) $user->wallet_balance + (float) $tx->amount, 2)]);
            }
            UserNotification::notifyUser(
                $user->id,
                $decision === 'completed' ? 'উত্তোলন সম্পন্ন হয়েছে' : 'উত্তোলনের আবেদন বাতিল',
                $decision === 'completed'
                    ? 'আপনার ৳'.number_format((float) $tx->amount, 0).' টাকা '.$tx->account_number.' নম্বরে পাঠানো হয়েছে।'
                    : 'আপনার উত্তোলনের আবেদন বাতিল হওয়ায় টাকা ওয়ালেটে ফেরত দেওয়া হয়েছে।',
                'wallet',
                '/dashboard/transactions'
            );
        }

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
