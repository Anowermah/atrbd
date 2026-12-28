<?php

namespace App\Http\Controllers;

use App\Models\AdminSmsLog;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\SmsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminSmsController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন SMS নোটিশ পাঠাতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Super Admin SMS Notice Center & BulkSMSBD Configuration
     */
    public function index(SmsService $smsService): Response
    {
        $hasPhone = Schema::hasColumn('users', 'phone');

        $usersWithPhone = $hasPhone
            ? User::query()
                ->whereNotNull('phone')
                ->where('phone', '!=', '')
                ->select(['id', 'name', 'email', 'phone', 'phone_verified_at', 'role', 'status', 'kyc_status'])
                ->orderByDesc('id')
                ->limit(500)
                ->get()
            : collect([]);

        $counts = [
            'all_with_phone' => $hasPhone ? User::whereNotNull('phone')->where('phone', '!=', '')->count() : 0,
            'phone_verified' => $hasPhone && Schema::hasColumn('users', 'phone_verified_at')
                ? User::whereNotNull('phone')->where('phone', '!=', '')->whereNotNull('phone_verified_at')->count()
                : 0,
            'creators' => $hasPhone ? User::where('role', 'creator')->whereNotNull('phone')->where('phone', '!=', '')->count() : 0,
            'users' => $hasPhone ? User::where('role', 'user')->whereNotNull('phone')->where('phone', '!=', '')->count() : 0,
            'kyc_verified' => $hasPhone && Schema::hasColumn('users', 'kyc_status')
                ? User::where('kyc_status', 'verified')->whereNotNull('phone')->where('phone', '!=', '')->count()
                : 0,
            'kyc_unverified' => $hasPhone && Schema::hasColumn('users', 'kyc_status')
                ? User::whereNotNull('phone')->where('phone', '!=', '')->where(function ($q) {
                    $q->whereNull('kyc_status')->orWhere('kyc_status', '!=', 'verified');
                })->count()
                : 0,
            'suspended' => $hasPhone && Schema::hasColumn('users', 'status')
                ? User::where('status', 'suspended')->whereNotNull('phone')->where('phone', '!=', '')->count()
                : 0,
        ];

        $logs = Schema::hasTable('admin_sms_logs')
            ? AdminSmsLog::with('sender:id,name,email')->latest()->limit(30)->get()
            : [];

        $cfg = $smsService->config();

        return Inertia::render('Admin/SmsCenter', [
            'users' => $usersWithPhone,
            'counts' => $counts,
            'logs' => $logs,
            'smsConfig' => [
                'enable_sms_verification' => (bool) PlatformSetting::get('enable_sms_verification', true),
                'enable_sms_otp_login' => (bool) PlatformSetting::get('enable_sms_otp_login', true),
                'bulksms_sender_id' => $cfg['sender_id'],
                'bulksms_api_url' => $cfg['api_url'],
                'has_api_key' => $cfg['api_key'] !== '',
                'configured' => $cfg['configured'],
            ],
        ]);
    }

    /**
     * Send SMS to selected users, a user group, or custom mobile numbers.
     */
    public function send(Request $request, SmsService $smsService): RedirectResponse
    {
        $validated = $request->validate([
            'audience_type' => ['required', 'in:custom,selected,all_with_phone,phone_verified,role_creator,role_user,kyc_verified,kyc_unverified,suspended'],
            'user_ids' => ['nullable', 'array'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'custom_numbers' => ['nullable', 'string', 'max:5000'],
            'message' => ['required', 'string', 'max:1000'],
            'also_notify_in_app' => ['nullable', 'boolean'],
        ]);

        $audienceType = $validated['audience_type'];
        $recipients = [];
        $audienceLabel = '';

        if ($audienceType === 'custom') {
            $rawList = preg_split('/[\r\n,;\s]+/', (string) ($validated['custom_numbers'] ?? ''));
            $numbers = array_values(array_filter(array_map('trim', $rawList ?: [])));

            foreach ($numbers as $num) {
                $norm = SmsService::normalizeBdNumber($num);
                if (SmsService::isValidBdNumber($norm)) {
                    $recipients[] = ['id' => null, 'name' => 'সম্মানিত ব্যবহারকারী', 'phone' => $norm];
                }
            }

            if (empty($recipients)) {
                return back()->with('error', 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
            }

            $audienceLabel = count($recipients) === 1
                ? "কাস্টম নম্বর ({$recipients[0]['phone']})"
                : 'কাস্টম নম্বর ('.count($recipients).'টি)';
        } elseif ($audienceType === 'selected') {
            $ids = $validated['user_ids'] ?? [];
            if (empty($ids)) {
                return back()->with('error', 'অনুগ্রহ করে কমপক্ষে একজন ইউজার সিলেক্ট করুন।');
            }

            $matched = User::whereIn('id', $ids)->whereNotNull('phone')->where('phone', '!=', '')->get(['id', 'name', 'phone']);
            foreach ($matched as $u) {
                $recipients[] = ['id' => $u->id, 'name' => $u->name, 'phone' => $u->phone];
            }

            $audienceLabel = count($recipients) === 1
                ? "{$recipients[0]['name']} ({$recipients[0]['phone']})"
                : 'নির্বাচিত '.count($recipients).' জন ইউজার';
        } else {
            $query = User::query()
                ->whereNotNull('phone')
                ->where('phone', '!=', '')
                ->select(['id', 'name', 'phone']);

            $audienceLabel = match ($audienceType) {
                'all_with_phone' => 'ফোন নম্বরযুক্ত সব ইউজার',
                'phone_verified' => (function () use ($query) {
                    $query->whereNotNull('phone_verified_at');

                    return 'ফোন ভেরিফাইড ইউজার';
                })(),
                'role_creator' => (function () use ($query) {
                    $query->where('role', 'creator');

                    return 'ক্রিয়েটর (Creator)';
                })(),
                'role_user' => (function () use ($query) {
                    $query->where('role', 'user');

                    return 'সাধারণ ইউজার (User)';
                })(),
                'kyc_verified' => (function () use ($query) {
                    $query->where('kyc_status', 'verified');

                    return 'KYC ভেরিফাইড ইউজার';
                })(),
                'kyc_unverified' => (function () use ($query) {
                    $query->where(function ($q) {
                        $q->whereNull('kyc_status')->orWhere('kyc_status', '!=', 'verified');
                    });

                    return 'KYC আনভেরিফাইড ইউজার';
                })(),
                'suspended' => (function () use ($query) {
                    $query->where('status', 'suspended');

                    return 'সাসপেন্ডেড ইউজার';
                })(),
            };

            foreach ($query->limit(500)->get() as $u) {
                $recipients[] = ['id' => $u->id, 'name' => $u->name, 'phone' => $u->phone];
            }
        }

        if (empty($recipients)) {
            return back()->with('error', 'এই গ্রুপে বৈধ মোবাইল নম্বরযুক্ত কোনো ইউজার পাওয়া যায়নি।');
        }

        $result = $smsService->sendBulk(
            recipients: $recipients,
            messageTemplate: trim($validated['message']),
            sender: Auth::user(),
            audienceType: $audienceType,
            audienceLabel: $audienceLabel,
            alsoNotifyInApp: (bool) ($validated['also_notify_in_app'] ?? false),
        );

        if ($result['sent'] > 0 && $result['failed'] === 0) {
            return back()->with('success', "সফলভাবে {$result['sent']}টি নম্বরে SMS পাঠানো হয়েছে!");
        }

        if ($result['sent'] > 0 && $result['failed'] > 0) {
            return back()->with('success', "{$result['sent']}টি SMS সফল হয়েছে এবং {$result['failed']}টি ব্যর্থ হয়েছে।");
        }

        $firstErr = $result['errors'][0] ?? 'SMS API Key, Sender ID বা ব্যালেন্স যাচাই করুন।';

        return back()->with('error', 'SMS পাঠানো ব্যর্থ হয়েছে: '.$firstErr);
    }

    /**
     * Quick single-user SMS from /admin/users/{id}
     */
    public function sendToSingleUser(Request $request, int $id, SmsService $smsService): RedirectResponse
    {
        $targetUser = User::findOrFail($id);

        $validated = $request->validate([
            'phone' => ['nullable', 'string', 'max:25'],
            'message' => ['required', 'string', 'max:1000'],
            'also_notify_in_app' => ['nullable', 'boolean'],
        ]);

        $phone = trim((string) ($validated['phone'] ?: $targetUser->phone));
        if ($phone === '') {
            return back()->with('error', 'এই ইউজারের মোবাইল নম্বর যুক্ত নেই—অনুগ্রহ করে নম্বরটি লিখুন।');
        }

        $result = $smsService->sendBulk(
            recipients: [[
                'id' => $targetUser->id,
                'name' => $targetUser->name,
                'phone' => $phone,
            ]],
            messageTemplate: trim($validated['message']),
            sender: Auth::user(),
            audienceType: 'single',
            audienceLabel: "{$targetUser->name} ({$phone})",
            alsoNotifyInApp: (bool) ($validated['also_notify_in_app'] ?? false),
        );

        if ($result['sent'] > 0) {
            return back()->with('success', "{$targetUser->name} ({$phone}) নম্বরে SMS পাঠানো হয়েছে!");
        }

        $firstErr = $result['errors'][0] ?? 'SMS API সেটিংস যাচাই করুন।';

        return back()->with('error', 'SMS পাঠানো ব্যর্থ হয়েছে: '.$firstErr);
    }

    /**
     * Save BulkSMSBD API credentials & OTP switch.
     */
    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'enable_sms_verification' => ['required', 'boolean'],
            'enable_sms_otp_login' => ['nullable', 'boolean'],
            'bulksms_api_key' => ['nullable', 'string', 'max:255'],
            'bulksms_sender_id' => ['required', 'string', 'max:100'],
            'bulksms_api_url' => ['required', 'url', 'max:255'],
        ]);

        PlatformSetting::set('enable_sms_verification', (bool) $validated['enable_sms_verification'], 'boolean');
        if (array_key_exists('enable_sms_otp_login', $validated) && $validated['enable_sms_otp_login'] !== null) {
            PlatformSetting::set('enable_sms_otp_login', (bool) $validated['enable_sms_otp_login'], 'boolean');
        }
        if (! empty(trim((string) ($validated['bulksms_api_key'] ?? '')))) {
            PlatformSetting::set('bulksms_api_key', trim((string) $validated['bulksms_api_key']), 'string');
        }
        PlatformSetting::set('bulksms_sender_id', trim($validated['bulksms_sender_id']), 'string');
        PlatformSetting::set('bulksms_api_url', trim($validated['bulksms_api_url']), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'SMS API সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Check live BulkSMSBD balance.
     */
    public function checkBalance(SmsService $smsService): RedirectResponse
    {
        $res = $smsService->checkBalance();

        return $res['ok']
            ? back()->with('success', $res['message'])
            : back()->with('error', $res['message']);
    }

    /**
     * Send 1-click test SMS to verify gateway credentials.
     */
    public function sendTest(Request $request, SmsService $smsService): RedirectResponse
    {
        $validated = $request->validate([
            'test_phone' => ['required', 'string', 'max:25'],
        ]);

        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $res = $smsService->sendDetailed(
            $validated['test_phone'],
            "{$siteName} (atrbd.com) — আপনার SMS গেটওয়ে টেস্ট সফল হয়েছে! সময়: ".now()->format('H:i')
        );

        return $res['ok']
            ? back()->with('success', "টেস্ট SMS সফলভাবে {$validated['test_phone']} নম্বরে পাঠানো হয়েছে!")
            : back()->with('error', $res['message']);
    }
}
