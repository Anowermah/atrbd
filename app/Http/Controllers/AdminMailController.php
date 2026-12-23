<?php

namespace App\Http\Controllers;

use App\Models\AdminEmailLog;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\AdminMailService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminMailController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ইমেইল নোটিশ পাঠাতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Super Admin Email Notice Center & SMTP Settings
     */
    public function index(AdminMailService $mailService): Response
    {
        $users = User::query()
            ->select(['id', 'name', 'email', 'role', 'status', 'kyc_status', 'is_verified'])
            ->orderByDesc('id')
            ->limit(500)
            ->get();

        $counts = [
            'all_active' => User::where(function ($q) {
                $q->where('status', 'active')->orWhereNull('status');
            })->count(),
            'creators' => User::where('role', 'creator')->count(),
            'users' => User::where('role', 'user')->count(),
            'admins' => User::whereIn('role', ['admin', 'super_admin'])->count(),
            'kyc_verified' => Schema::hasColumn('users', 'kyc_status')
                ? User::where('kyc_status', 'verified')->count()
                : 0,
            'kyc_unverified' => Schema::hasColumn('users', 'kyc_status')
                ? User::where(function ($q) {
                    $q->whereNull('kyc_status')->orWhere('kyc_status', '!=', 'verified');
                })->count()
                : 0,
            'suspended' => Schema::hasColumn('users', 'status')
                ? User::where('status', 'suspended')->count()
                : 0,
        ];

        $logs = Schema::hasTable('admin_email_logs')
            ? AdminEmailLog::with('sender:id,name,email')->latest()->limit(30)->get()
            : [];

        $cfg = $mailService->effectiveConfig();

        return Inertia::render('Admin/EmailCenter', [
            'users' => $users,
            'counts' => $counts,
            'logs' => $logs,
            'smtpConfig' => [
                'mail_mailer' => $cfg['mailer'],
                'mail_host' => $cfg['host'],
                'mail_port' => $cfg['port'],
                'mail_scheme' => $cfg['scheme'],
                'mail_username' => $cfg['username'],
                'has_password' => $cfg['has_password'],
                'mail_from_address' => $cfg['from_address'],
                'mail_from_name' => $cfg['from_name'],
                'configured' => $cfg['configured'],
            ],
            'automationConfig' => [
                'enable_email_verification' => (bool) PlatformSetting::get('enable_email_verification', true),
                'auto_email_welcome' => (bool) PlatformSetting::get('auto_email_welcome', true),
                'auto_email_payments' => (bool) PlatformSetting::get('auto_email_payments', true),
                'auto_email_kyc' => (bool) PlatformSetting::get('auto_email_kyc', true),
                'auto_email_withdrawals' => (bool) PlatformSetting::get('auto_email_withdrawals', true),
                'auto_email_creator_updates' => (bool) PlatformSetting::get('auto_email_creator_updates', true),
                'auto_email_admin_alerts' => (bool) PlatformSetting::get('auto_email_admin_alerts', true),
            ],
        ]);
    }

    /**
     * Send notice email to selected users, user group, or custom email list.
     */
    public function send(Request $request, AdminMailService $mailService): RedirectResponse
    {
        $validated = $request->validate([
            'audience_type' => ['required', 'in:selected,all_active,role_user,role_creator,role_admin,kyc_verified,kyc_unverified,suspended,custom'],
            'user_ids' => ['nullable', 'array'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'custom_emails' => ['nullable', 'string', 'max:5000'],
            'subject' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:10000'],
            'action_text' => ['nullable', 'string', 'max:80'],
            'action_url' => ['nullable', 'url', 'max:400'],
            'also_notify_in_app' => ['nullable', 'boolean'],
        ]);

        $audienceType = $validated['audience_type'];
        $recipients = [];
        $audienceLabel = '';

        if ($audienceType === 'selected') {
            $ids = $validated['user_ids'] ?? [];
            if (empty($ids)) {
                return back()->with('error', 'অনুগ্রহ করে কমপক্ষে একজন ইউজার সিলেক্ট করুন।');
            }
            $matched = User::whereIn('id', $ids)->get(['id', 'name', 'email']);
            foreach ($matched as $u) {
                $recipients[] = ['id' => $u->id, 'name' => $u->name, 'email' => $u->email];
            }
            $audienceLabel = count($recipients) === 1
                ? "{$recipients[0]['name']} ({$recipients[0]['email']})"
                : 'নির্বাচিত '.count($recipients).' জন ইউজার';
        } elseif ($audienceType === 'custom') {
            $raw = preg_split('/[\r\n,;]+/', (string) ($validated['custom_emails'] ?? ''));
            $emails = array_values(array_filter(array_map('trim', $raw ?: [])));
            foreach ($emails as $em) {
                if (filter_var($em, FILTER_VALIDATE_EMAIL)) {
                    $recipients[] = ['id' => null, 'name' => 'সম্মানিত ব্যবহারকারী', 'email' => $em];
                }
            }
            $audienceLabel = 'কাস্টম ইমেইল ('.count($recipients).'টি)';
        } else {
            $query = User::query()->select(['id', 'name', 'email']);
            $audienceLabel = match ($audienceType) {
                'all_active' => (function () use ($query) {
                    $query->where(function ($q) {
                        $q->where('status', 'active')->orWhereNull('status');
                    });

                    return 'সব অ্যাক্টিভ ইউজার';
                })(),
                'role_user' => (function () use ($query) {
                    $query->where('role', 'user');

                    return 'সাধারণ ইউজার (User)';
                })(),
                'role_creator' => (function () use ($query) {
                    $query->where('role', 'creator');

                    return 'ক্রিয়েটর (Creator)';
                })(),
                'role_admin' => (function () use ($query) {
                    $query->whereIn('role', ['admin', 'super_admin']);

                    return 'অ্যাডমিন টিম';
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
                $recipients[] = ['id' => $u->id, 'name' => $u->name, 'email' => $u->email];
            }
        }

        if (empty($recipients)) {
            return back()->with('error', 'এই গ্রুপে মেইল পাঠানোর মতো কোনো বৈধ ইমেইল পাওয়া যায়নি।');
        }

        $result = $mailService->sendNotice(
            recipients: $recipients,
            subject: trim($validated['subject']),
            body: trim($validated['body']),
            actionText: trim((string) ($validated['action_text'] ?? '')) ?: null,
            actionUrl: trim((string) ($validated['action_url'] ?? '')) ?: null,
            alsoNotifyInApp: (bool) ($validated['also_notify_in_app'] ?? true),
            sender: Auth::user(),
            audienceType: $audienceType,
            audienceLabel: $audienceLabel,
        );

        if ($result['sent'] > 0 && $result['failed'] === 0) {
            return back()->with('success', "সফলভাবে {$result['sent']} জন ইউজারকে ইমেইল নোটিশ পাঠানো হয়েছে!");
        }

        if ($result['sent'] > 0 && $result['failed'] > 0) {
            return back()->with('success', "{$result['sent']}টি মেইল সফল হয়েছে এবং {$result['failed']}টি ব্যর্থ হয়েছে।");
        }

        $firstErr = $result['errors'][0] ?? 'SMTP সেটিংস যাচাই করুন।';

        return back()->with('error', 'মেইল পাঠানো ব্যর্থ হয়েছে: '.$firstErr);
    }

    /**
     * Quick single-user email from /admin/users/{id}
     */
    public function sendToSingleUser(Request $request, int $id, AdminMailService $mailService): RedirectResponse
    {
        $targetUser = User::findOrFail($id);

        $validated = $request->validate([
            'subject' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:5000'],
            'also_notify_in_app' => ['nullable', 'boolean'],
        ]);

        $result = $mailService->sendNotice(
            recipients: [[
                'id' => $targetUser->id,
                'name' => $targetUser->name,
                'email' => $targetUser->email,
            ]],
            subject: trim($validated['subject']),
            body: trim($validated['body']),
            actionText: 'ড্যাশবোর্ডে যান',
            actionUrl: url('/dashboard'),
            alsoNotifyInApp: (bool) ($validated['also_notify_in_app'] ?? true),
            sender: Auth::user(),
            audienceType: 'single',
            audienceLabel: "{$targetUser->name} ({$targetUser->email})",
        );

        if ($result['sent'] > 0) {
            return back()->with('success', "{$targetUser->name} ({$targetUser->email})-কে ইমেইল নোটিশ পাঠানো হয়েছে!");
        }

        $firstErr = $result['errors'][0] ?? 'SMTP সেটিংস যাচাই করুন।';

        return back()->with('error', 'ইমেইল পাঠানো ব্যর্থ হয়েছে: '.$firstErr);
    }

    /**
     * Save SMTP / Mailer settings from Super Admin Email Center
     */
    public function saveSmtpSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'mail_mailer' => ['required', 'in:smtp,sendmail,log'],
            'mail_host' => ['nullable', 'string', 'max:255'],
            'mail_port' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'mail_scheme' => ['nullable', 'in:smtps,smtp'],
            'mail_username' => ['nullable', 'string', 'max:255'],
            'mail_password' => ['nullable', 'string', 'max:255'],
            'mail_from_address' => ['required', 'email', 'max:255'],
            'mail_from_name' => ['required', 'string', 'max:120'],
        ]);

        PlatformSetting::set('mail_mailer', $validated['mail_mailer'], 'string');
        PlatformSetting::set('mail_host', trim((string) ($validated['mail_host'] ?? '')), 'string');
        PlatformSetting::set('mail_port', (int) ($validated['mail_port'] ?: 465), 'integer');
        PlatformSetting::set('mail_scheme', (string) ($validated['mail_scheme'] ?: 'smtps'), 'string');
        PlatformSetting::set('mail_username', trim((string) ($validated['mail_username'] ?? '')), 'string');
        if (! empty($validated['mail_password'])) {
            PlatformSetting::set('mail_password', $validated['mail_password'], 'string');
        }
        PlatformSetting::set('mail_from_address', trim($validated['mail_from_address']), 'string');
        PlatformSetting::set('mail_from_name', trim($validated['mail_from_name']), 'string');
        PlatformSetting::clearCache();

        return back()->with('success', 'SMTP মেইল সার্ভার সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Save Automated Email Verification & Event Notification toggles
     */
    public function saveAutomationSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'enable_email_verification' => ['required', 'boolean'],
            'auto_email_welcome' => ['required', 'boolean'],
            'auto_email_payments' => ['required', 'boolean'],
            'auto_email_kyc' => ['required', 'boolean'],
            'auto_email_withdrawals' => ['required', 'boolean'],
            'auto_email_creator_updates' => ['required', 'boolean'],
            'auto_email_admin_alerts' => ['required', 'boolean'],
        ]);

        foreach ($validated as $key => $val) {
            PlatformSetting::set($key, (bool) $val, 'boolean');
        }
        PlatformSetting::clearCache();

        return back()->with('success', 'ইমেইল ভেরিফিকেশন ও অটো-ইমেইল সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Send a test email to verify SMTP credentials
     */
    public function sendTest(Request $request, AdminMailService $mailService): RedirectResponse
    {
        $validated = $request->validate([
            'test_email' => ['required', 'email', 'max:255'],
        ]);

        $res = $mailService->sendTestEmail($validated['test_email']);

        return $res['ok']
            ? back()->with('success', $res['message'])
            : back()->with('error', $res['message']);
    }
}
