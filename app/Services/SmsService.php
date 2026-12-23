<?php

namespace App\Services;

use App\Models\AdminSmsLog;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class SmsService
{
    /**
     * Convert Bangla digits (০-৯) to ASCII digits (0-9).
     */
    public static function toAsciiDigits(string $input): string
    {
        return strtr($input, [
            '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4',
            '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9',
        ]);
    }

    /**
     * Normalize Bangladeshi mobile number to local 11-digit 01XXXXXXXXX format (or null if blank).
     */
    public static function normalizeLocalBdPhone(?string $phone): ?string
    {
        $raw = trim((string) ($phone ?? ''));
        if ($raw === '') {
            return null;
        }

        $digits = preg_replace('/\D+/', '', self::toAsciiDigits($raw)) ?? '';
        if (str_starts_with($digits, '8801') && strlen($digits) === 13) {
            return substr($digits, 2);
        }
        if (str_starts_with($digits, '01') && strlen($digits) === 11) {
            return $digits;
        }
        if (str_starts_with($digits, '1') && strlen($digits) === 10) {
            return '0'.$digits;
        }

        return $digits !== '' ? $digits : null;
    }

    /**
     * Normalize Bangladeshi mobile number to 8801XXXXXXXXX format.
     */
    public static function normalizeBdNumber(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', self::toAsciiDigits($phone)) ?? '';
        if (str_starts_with($digits, '8801') && strlen($digits) === 13) {
            return $digits;
        }
        if (str_starts_with($digits, '01') && strlen($digits) === 11) {
            return '88'.$digits;
        }
        if (str_starts_with($digits, '1') && strlen($digits) === 10) {
            return '880'.$digits;
        }

        return $digits;
    }

    /**
     * Validate whether a normalized number is a valid Bangladeshi mobile number.
     */
    public static function isValidBdNumber(string $normalized): bool
    {
        return (bool) preg_match('/^8801[3-9]\d{8}$/', $normalized);
    }

    /**
     * Return active BulkSMSBD credentials & status.
     *
     * @return array{api_key: string, sender_id: string, api_url: string, configured: bool}
     */
    public function config(): array
    {
        $apiKey = trim((string) (PlatformSetting::get('bulksms_api_key') ?: config('services.bulksmsbd.api_key', '')));
        $senderId = trim((string) (PlatformSetting::get('bulksms_sender_id') ?: config('services.bulksmsbd.sender_id', '')));
        $apiUrl = trim((string) (PlatformSetting::get('bulksms_api_url') ?: config('services.bulksmsbd.url', 'https://bulksmsbd.net/api/smsapi')));

        return [
            'api_key' => $apiKey,
            'sender_id' => $senderId,
            'api_url' => $apiUrl !== '' ? $apiUrl : 'https://bulksmsbd.net/api/smsapi',
            'configured' => $apiKey !== '' && $senderId !== '',
        ];
    }

    /**
     * Send an SMS using BulkSMSBD API (boolean wrapper for OTP & existing callers).
     */
    public function send(string $phone, string $message): bool
    {
        return $this->sendDetailed($phone, $message)['ok'];
    }

    /**
     * Send an SMS and return detailed gateway status & error message.
     *
     * @return array{ok: bool, code: ?int, message: string, raw: string}
     */
    public function sendDetailed(string $phone, string $message): array
    {
        $cfg = $this->config();
        $number = self::normalizeBdNumber($phone);

        if (! $cfg['configured']) {
            Log::warning('BulkSMSBD configuration missing: set bulksms_api_key and bulksms_sender_id.');

            return [
                'ok' => false,
                'code' => null,
                'message' => 'SMS API Key অথবা Sender ID সেটআপ করা নেই।',
                'raw' => '',
            ];
        }

        if (! self::isValidBdNumber($number)) {
            return [
                'ok' => false,
                'code' => 1001,
                'message' => "অবৈধ মোবাইল নম্বর: {$phone}",
                'raw' => '',
            ];
        }

        try {
            $response = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->asForm()
                ->post($cfg['api_url'], [
                    'api_key' => $cfg['api_key'],
                    'type' => 'text',
                    'number' => $number,
                    'senderid' => $cfg['sender_id'],
                    'message' => $message,
                ]);

            $raw = trim($response->body());
            $json = json_decode($raw, true);

            if (is_array($json) && isset($json['response_code'])) {
                $code = (int) $json['response_code'];
                if ($code === 202) {
                    return [
                        'ok' => true,
                        'code' => 202,
                        'message' => (string) ($json['success_message'] ?? 'SMS সফলভাবে পাঠানো হয়েছে।'),
                        'raw' => $raw,
                    ];
                }

                $errMsg = (string) ($json['error_message'] ?? $this->describeCode($code));
                Log::warning('BulkSMSBD API returned error', ['code' => $code, 'body' => $raw]);

                return [
                    'ok' => false,
                    'code' => $code,
                    'message' => "[Code {$code}] {$errMsg}",
                    'raw' => $raw,
                ];
            }

            if ($response->successful() && ! str_contains(strtolower($raw), 'error')) {
                return [
                    'ok' => true,
                    'code' => 202,
                    'message' => 'SMS সফলভাবে পাঠানো হয়েছে।',
                    'raw' => $raw,
                ];
            }

            Log::warning('BulkSMSBD API failed', ['status' => $response->status(), 'body' => $raw]);

            return [
                'ok' => false,
                'code' => $response->status(),
                'message' => "SMS গেটওয়ে এরর (HTTP {$response->status()}): ".mb_strimwidth($raw, 0, 180, '...'),
                'raw' => $raw,
            ];
        } catch (\Throwable $e) {
            Log::error('BulkSMSBD Exception: '.$e->getMessage());

            return [
                'ok' => false,
                'code' => null,
                'message' => 'SMS সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে: '.$e->getMessage(),
                'raw' => '',
            ];
        }
    }

    /**
     * Send personalized SMS to multiple recipients and log the broadcast.
     *
     * @param  array<int, array{id?: int|null, name?: string, phone: string}>  $recipients
     * @return array{sent: int, failed: int, total: int, errors: list<string>, log_id: ?int}
     */
    public function sendBulk(
        array $recipients,
        string $messageTemplate,
        User $sender,
        string $audienceType,
        string $audienceLabel,
        bool $alsoNotifyInApp = false,
    ): array {
        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $unique = [];

        foreach ($recipients as $r) {
            $normalized = self::normalizeBdNumber((string) ($r['phone'] ?? ''));
            if (! self::isValidBdNumber($normalized)) {
                continue;
            }
            if (! isset($unique[$normalized])) {
                $unique[$normalized] = [
                    'id' => isset($r['id']) ? (int) $r['id'] : null,
                    'name' => trim((string) ($r['name'] ?? '')) ?: 'সম্মানিত ব্যবহারকারী',
                    'phone' => $normalized,
                ];
            }
        }

        $sent = 0;
        $failed = 0;
        $errors = [];

        foreach ($unique as $recipient) {
            $personalized = str_replace(
                ['{name}', '{phone}', '{site_name}'],
                [$recipient['name'], $recipient['phone'], $siteName],
                $messageTemplate
            );

            $res = $this->sendDetailed($recipient['phone'], $personalized);
            if ($res['ok']) {
                $sent++;
                if ($alsoNotifyInApp && ! empty($recipient['id'])) {
                    UserNotification::notifyUser(
                        $recipient['id'],
                        "{$siteName} SMS নোটিশ",
                        mb_strimwidth($personalized, 0, 240, '...'),
                        'admin',
                        '/dashboard'
                    );
                }
            } else {
                $failed++;
                if (count($errors) < 5) {
                    $errors[] = "{$recipient['phone']}: {$res['message']}";
                }
            }
        }

        $status = $sent > 0 && $failed === 0
            ? 'sent'
            : ($sent > 0 ? 'partial' : 'failed');

        $logId = null;
        if (Schema::hasTable('admin_sms_logs')) {
            try {
                $log = AdminSmsLog::create([
                    'sender_id' => $sender->id,
                    'audience_type' => $audienceType,
                    'audience_label' => $audienceLabel,
                    'message' => $messageTemplate,
                    'recipients_count' => count($unique),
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
            'total' => count($unique),
            'errors' => $errors,
            'log_id' => $logId,
        ];
    }

    /**
     * Check live BulkSMSBD account balance.
     *
     * @return array{ok: bool, balance: ?string, message: string}
     */
    public function checkBalance(): array
    {
        $cfg = $this->config();
        if ($cfg['api_key'] === '') {
            return ['ok' => false, 'balance' => null, 'message' => 'প্রথমে SMS API Key সেভ করুন।'];
        }

        $balanceUrl = str_replace('/smsapi', '/getBalanceApi', $cfg['api_url']);
        if (! str_contains($balanceUrl, 'getBalanceApi')) {
            $balanceUrl = 'https://bulksmsbd.net/api/getBalanceApi';
        }

        try {
            $response = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get($balanceUrl, ['api_key' => $cfg['api_key']]);

            $json = $response->json();
            if (is_array($json) && isset($json['balance'])) {
                $bal = (string) $json['balance'];

                return [
                    'ok' => true,
                    'balance' => $bal,
                    'message' => "বর্তমান SMS ব্যালেন্স: ৳{$bal}",
                ];
            }

            $code = is_array($json) && isset($json['response_code']) ? (int) $json['response_code'] : null;
            $err = is_array($json) && isset($json['error_message'])
                ? (string) $json['error_message']
                : ($code ? $this->describeCode($code) : trim($response->body()));

            return ['ok' => false, 'balance' => null, 'message' => 'ব্যালেন্স চেক ব্যর্থ: '.$err];
        } catch (\Throwable $e) {
            return ['ok' => false, 'balance' => null, 'message' => 'সার্ভার সংযোগ ব্যর্থ: '.$e->getMessage()];
        }
    }

    private function describeCode(int $code): string
    {
        return match ($code) {
            1001 => 'অবৈধ মোবাইল নম্বর (Invalid Number)',
            1002 => 'Sender ID সঠিক নয় বা বন্ধ আছে',
            1003 => 'প্রয়োজনীয় প্যারামিটার অনুপস্থিত',
            1005 => 'সার্ভার ইন্টারনাল এরর',
            1006 => 'ব্যালেন্স ভ্যালিডিটি পাওয়া যায়নি',
            1007 => 'SMS ব্যালেন্স পর্যাপ্ত নয় (Insufficient Balance)',
            1011 => 'ইউজার আইডি পাওয়া যায়নি',
            1012 => 'মাস্কিং SMS অবশ্যই বাংলায় হতে হবে',
            1013 => 'Sender ID-এর জন্য গেটওয়ে পাওয়া যায়নি',
            1014 => 'Sender Type Name সঠিক নয়',
            1015 => 'Sender ID-তে বৈধ গেটওয়ে নেই',
            1016 => 'Active Price Info পাওয়া যায়নি',
            1017 => 'Price Info পাওয়া যায়নি',
            1019 => 'এই অ্যাকাউন্টের জন্য Sender Type বন্ধ',
            1020 => 'Parent অ্যাকাউন্ট পাওয়া যায়নি',
            1031 => 'অ্যাকাউন্ট ভেরিফাইড নয়',
            1032 => 'সার্ভারের IP হোয়াইটলিস্ট করা নেই (BulkSMSBD ড্যাশবোর্ডে IP অ্যাড করুন)',
            default => 'অজানা SMS গেটওয়ে রেসপন্স',
        };
    }
}
