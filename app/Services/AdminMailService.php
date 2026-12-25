<?php

namespace App\Services;

use App\Mail\AdminNoticeMail;
use App\Models\AdminEmailLog;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\URL;

class AdminMailService
{
    /**
     * Load SMTP / Mailer config from PlatformSetting (with .env fallback) and apply at runtime.
     *
     * @return array<string, mixed>
     */
    public function effectiveConfig(): array
    {
        $dbMailer = trim((string) PlatformSetting::get('mail_mailer', ''));
        $dbHost = trim((string) PlatformSetting::get('mail_host', ''));
        $dbPort = (int) PlatformSetting::get('mail_port', 0);
        $dbScheme = trim((string) PlatformSetting::get('mail_scheme', ''));
        $dbUsername = trim((string) PlatformSetting::get('mail_username', ''));
        $dbPassword = (string) PlatformSetting::get('mail_password', '');
        $dbFromAddress = trim((string) PlatformSetting::get('mail_from_address', ''));
        $dbFromName = trim((string) PlatformSetting::get('mail_from_name', ''));

        $envMailer = (string) env('MAIL_MAILER', config('mail.default', 'log'));
        $envHost = (string) env('MAIL_HOST', '');
        $envPort = (int) env('MAIL_PORT', 465);
        $envUsername = (string) env('MAIL_USERNAME', '');
        $envPassword = (string) env('MAIL_PASSWORD', '');
        $envFromAddress = (string) env('MAIL_FROM_ADDRESS', 'info@atrbd.com');
        $envFromName = (string) env('MAIL_FROM_NAME', PlatformSetting::get('site_name', 'ATRBD'));

        $useDbSmtp = $dbMailer === 'smtp' && $dbHost !== '' && $dbUsername !== '' && $dbPassword !== '';
        $mailer = $dbMailer !== '' ? $dbMailer : $envMailer;

        // If user selected smtp in DB but hasn't filled password yet, fall back to .env if available
        if ($mailer === 'smtp' && ! $useDbSmtp && $envHost !== '' && $envHost !== '127.0.0.1' && $envUsername !== '') {
            $host = $envHost;
            $port = $envPort ?: 465;
            $username = $envUsername;
            $password = $envPassword;
            $scheme = (string) env('MAIL_SCHEME', $port === 465 ? 'smtps' : 'smtp');
        } else {
            $host = $dbHost !== '' ? $dbHost : $envHost;
            $port = $dbPort > 0 ? $dbPort : ($envPort ?: 465);
            $username = $dbUsername !== '' ? $dbUsername : $envUsername;
            $password = $dbPassword !== '' ? $dbPassword : $envPassword;
            $scheme = $dbScheme !== '' ? $dbScheme : ($port === 465 ? 'smtps' : 'smtp');
        }

        $fromAddress = $dbFromAddress !== '' ? $dbFromAddress : ($envFromAddress !== '' ? $envFromAddress : 'info@atrbd.com');
        $fromName = $dbFromName !== '' ? $dbFromName : ($envFromName !== '' ? $envFromName : 'ATRBD');

        $configured = match ($mailer) {
            'array' => true,
            'sendmail' => true,
            'log' => true,
            'smtp' => $host !== '' && $host !== '127.0.0.1' && $username !== '' && $password !== '',
            default => false,
        };

        return [
            'mailer' => $mailer,
            'host' => $host,
            'port' => $port,
            'scheme' => $scheme,
            'username' => $username,
            'password' => $password,
            'has_password' => $password !== '',
            'from_address' => $fromAddress,
            'from_name' => $fromName,
            'configured' => $configured,
        ];
    }

    /**
     * Apply runtime configuration to Laravel's Mail manager.
     *
     * @return array<string, mixed>
     */
    public function applyRuntimeConfig(): array
    {
        $cfg = $this->effectiveConfig();

        Config::set('mail.default', $cfg['mailer']);
        Config::set('mail.mailers.smtp.host', $cfg['host']);
        Config::set('mail.mailers.smtp.port', $cfg['port']);
        Config::set('mail.mailers.smtp.scheme', $cfg['scheme'] === 'smtps' ? 'smtps' : 'smtp');
        Config::set('mail.mailers.smtp.username', $cfg['username']);
        Config::set('mail.mailers.smtp.password', $cfg['password']);
        Config::set('mail.from.address', $cfg['from_address']);
        Config::set('mail.from.name', $cfg['from_name']);

        if ($cfg['mailer'] !== 'array') {
            try {
                Mail::purge($cfg['mailer']);
                Mail::purge('smtp');
            } catch (\Throwable) {
            }
        }

        return $cfg;
    }

    /**
     * Send notice email to one or many recipients and record an AdminEmailLog.
     *
     * @param  array<int, array{id?: int|null, name: string, email: string}>  $recipients
     * @return array{sent: int, failed: int, errors: list<string>, log_id: int|null}
     */
    public function sendNotice(
        array $recipients,
        string $subject,
        string $body,
        ?string $actionText,
        ?string $actionUrl,
        bool $alsoNotifyInApp,
        User $sender,
        string $audienceType,
        string $audienceLabel,
    ): array {
        $this->applyRuntimeConfig();

        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $contactEmail = (string) PlatformSetting::get('contact_email', 'info@atrbd.com');

        $sent = 0;
        $failed = 0;
        $errors = [];

        $uniqueRecipients = [];
        foreach ($recipients as $r) {
            $email = strtolower(trim((string) ($r['email'] ?? '')));
            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            if (! isset($uniqueRecipients[$email])) {
                $uniqueRecipients[$email] = [
                    'id' => isset($r['id']) ? (int) $r['id'] : null,
                    'name' => trim((string) ($r['name'] ?? '')) ?: 'সম্মানিত ব্যবহারকারী',
                    'email' => $email,
                ];
            }
        }

        foreach ($uniqueRecipients as $recipient) {
            try {
                Mail::to($recipient['email'])->send(new AdminNoticeMail(
                    noticeSubject: $subject,
                    noticeBody: $body,
                    recipientName: $recipient['name'],
                    actionText: $actionText,
                    actionUrl: $actionUrl,
                    siteName: $siteName,
                    contactEmail: $contactEmail,
                ));
                $sent++;

                if ($alsoNotifyInApp && ! empty($recipient['id'])) {
                    UserNotification::notifyUser(
                        $recipient['id'],
                        $subject,
                        mb_strimwidth($body, 0, 240, '...'),
                        'admin',
                        $actionUrl ?: '/dashboard'
                    );
                }
            } catch (\Throwable $e) {
                $failed++;
                if (count($errors) < 5) {
                    $errors[] = "{$recipient['email']}: ".$e->getMessage();
                }
            }
        }

        $status = $sent > 0 && $failed === 0
            ? 'sent'
            : ($sent > 0 ? 'partial' : 'failed');

        $logId = null;
        if (Schema::hasTable('admin_email_logs')) {
            try {
                $log = AdminEmailLog::create([
                    'sender_id' => $sender->id,
                    'audience_type' => $audienceType,
                    'audience_label' => $audienceLabel,
                    'subject' => $subject,
                    'body' => $body,
                    'action_text' => $actionText,
                    'action_url' => $actionUrl,
                    'recipients_count' => count($uniqueRecipients),
                    'sent_count' => $sent,
                    'failed_count' => $failed,
                    'status' => $status,
                    'error_summary' => ! empty($errors) ? implode(' | ', $errors) : null,
                ]);
                $logId = $log->id;
            } catch (\Throwable) {
            }
        }

        return [
            'sent' => $sent,
            'failed' => $failed,
            'errors' => $errors,
            'log_id' => $logId,
        ];
    }

    /**
     * Send a 1-click test email to verify SMTP delivery.
     *
     * @return array{ok: bool, message: string}
     */
    public function sendTestEmail(string $toEmail): array
    {
        $cfg = $this->applyRuntimeConfig();
        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $contactEmail = (string) PlatformSetting::get('contact_email', 'info@atrbd.com');

        try {
            Mail::to($toEmail)->send(new AdminNoticeMail(
                noticeSubject: "{$siteName} — মেইল সার্ভার টেস্ট সফল হয়েছে",
                noticeBody: "অভিনন্দন! আপনার {$siteName} (atrbd.com) সুপার অ্যাডমিন ইমেইল সিস্টেম সঠিকভাবে কাজ করছে।\n\nMailer: {$cfg['mailer']}\nHost: {$cfg['host']}:{$cfg['port']}\nFrom: {$cfg['from_address']}\nসময়: ".now()->format('Y-m-d H:i:s'),
                recipientName: 'Super Admin',
                actionText: 'অ্যাডমিন প্যানেলে যান',
                actionUrl: url('/admin/emails'),
                siteName: $siteName,
                contactEmail: $contactEmail,
            ));

            return [
                'ok' => true,
                'message' => "টেস্ট মেইল সফলভাবে {$toEmail} ঠিকানায় পাঠানো হয়েছে! (Driver: {$cfg['mailer']})",
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'message' => 'মেইল পাঠানো যায়নি: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Send a single transactional/system email safely (never throws so user actions never fail).
     */
    public function sendTransactional(
        string $toEmail,
        string $recipientName,
        string $subject,
        string $body,
        ?string $actionText = null,
        ?string $actionUrl = null,
    ): bool {
        $email = strtolower(trim($toEmail));
        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return false;
        }

        try {
            $cfg = $this->applyRuntimeConfig();
            if (! $cfg['configured']) {
                return false;
            }

            $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
            $contactEmail = (string) PlatformSetting::get('contact_email', 'info@atrbd.com');

            Mail::to($email)->send(new AdminNoticeMail(
                noticeSubject: $subject,
                noticeBody: $body,
                recipientName: trim($recipientName) !== '' ? $recipientName : 'সম্মানিত ব্যবহারকারী',
                actionText: $actionText,
                actionUrl: $actionUrl,
                siteName: $siteName,
                contactEmail: $contactEmail,
            ));

            return true;
        } catch (\Throwable $e) {
            Log::warning('Transactional email failed', [
                'to' => $email,
                'subject' => $subject,
                'error' => $e->getMessage(),
            ]);

            return false;
        }
    }

    /**
     * Send branded Bengali email verification link via dynamic SMTP settings.
     */
    public function sendEmailVerification(User $user): bool
    {
        if (! filter_var(PlatformSetting::get('enable_email_verification', true), FILTER_VALIDATE_BOOLEAN)) {
            return false;
        }

        if ($user->hasVerifiedEmail() || empty($user->email)) {
            return false;
        }

        $verificationUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            [
                'id' => $user->getKey(),
                'hash' => sha1($user->getEmailForVerification()),
            ]
        );

        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');

        return $this->sendTransactional(
            toEmail: (string) $user->email,
            recipientName: (string) $user->name,
            subject: "{$siteName} — আপনার ইমেইল ভেরিফাই করুন",
            body: "{$siteName}-এ অ্যাকাউন্ট তৈরি করার জন্য ধন্যবাদ!\n\nআপনার ইমেইল ঠিকানা ({$user->email}) নিশ্চিত করতে নিচের বাটনে ক্লিক করুন। এই ভেরিফিকেশন লিংকটি আগামী ৬০ মিনিট পর্যন্ত কার্যকর থাকবে।\n\nযদি আপনি এই অ্যাকাউন্ট তৈরি না করে থাকেন, তাহলে এই ইমেইলটি উপেক্ষা করুন।",
            actionText: 'ইমেইল ভেরিফাই করুন',
            actionUrl: $verificationUrl,
        );
    }

    /**
     * Send branded Bengali password reset link via dynamic SMTP settings.
     */
    public function sendPasswordReset(User $user, string $token): bool
    {
        if (empty($user->email)) {
            return false;
        }

        $resetUrl = url(route('password.reset', [
            'token' => $token,
            'email' => $user->getEmailForPasswordReset(),
        ], false));

        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');

        return $this->sendTransactional(
            toEmail: (string) $user->email,
            recipientName: (string) $user->name,
            subject: "{$siteName} — পাসওয়ার্ড রিসেট লিংক",
            body: "আপনার {$siteName} অ্যাকাউন্টের পাসওয়ার্ড রিসেট করার অনুরোধ পাওয়া গেছে।\n\nনতুন পাসওয়ার্ড সেট করতে নিচের বাটনে ক্লিক করুন। এই লিংকটি আগামী ৬০ মিনিট পর্যন্ত কার্যকর থাকবে।\n\nআপনি এই অনুরোধ না করে থাকলে কিছুই করার প্রয়োজন নেই।",
            actionText: 'নতুন পাসওয়ার্ড সেট করুন',
            actionUrl: $resetUrl,
        );
    }

    /**
     * Send an event-based automatic update email to a user if its Super Admin toggle is enabled.
     */
    public static function notifyEvent(
        string $settingKey,
        User|int $user,
        string $subject,
        string $body,
        ?string $actionText = null,
        ?string $actionUrl = null,
    ): bool {
        try {
            if (! filter_var(PlatformSetting::get($settingKey, true), FILTER_VALIDATE_BOOLEAN)) {
                return false;
            }

            $target = $user instanceof User ? $user : User::find($user);
            if (! $target || empty($target->email)) {
                return false;
            }

            return app(self::class)->sendTransactional(
                toEmail: (string) $target->email,
                recipientName: (string) $target->name,
                subject: $subject,
                body: $body,
                actionText: $actionText,
                actionUrl: $actionUrl,
            );
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Send an automatic alert email to Super Admin / site contact email if enabled.
     */
    public static function notifyAdminAlert(
        string $subject,
        string $body,
        ?string $actionText = null,
        ?string $actionUrl = null,
    ): bool {
        try {
            if (! filter_var(PlatformSetting::get('auto_email_admin_alerts', true), FILTER_VALIDATE_BOOLEAN)) {
                return false;
            }

            $emails = [];
            $contactEmail = trim((string) PlatformSetting::get('contact_email', ''));
            if ($contactEmail !== '' && filter_var($contactEmail, FILTER_VALIDATE_EMAIL)) {
                $emails[] = strtolower($contactEmail);
            }

            $superAdmins = User::where('role', 'super_admin')
                ->where(function ($q) {
                    $q->whereNull('status')->orWhere('status', 'active');
                })
                ->pluck('email');

            foreach ($superAdmins as $em) {
                $clean = strtolower(trim((string) $em));
                if ($clean !== '' && filter_var($clean, FILTER_VALIDATE_EMAIL)) {
                    $emails[] = $clean;
                }
            }

            $emails = array_values(array_unique($emails));
            if (empty($emails)) {
                return false;
            }

            $service = app(self::class);
            $sentAny = false;
            foreach ($emails as $email) {
                if ($service->sendTransactional($email, 'Super Admin', $subject, $body, $actionText, $actionUrl)) {
                    $sentAny = true;
                }
            }

            return $sentAny;
        } catch (\Throwable) {
            return false;
        }
    }
}
