<?php

namespace App\Services;

use App\Mail\AdminNoticeMail;
use App\Models\AdminEmailLog;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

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

        try {
            Mail::purge($cfg['mailer']);
            Mail::purge('smtp');
        } catch (\Throwable) {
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
}
