<?php

namespace App\Services;

use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class BkashPaymentService
{
    private const LIVE_BASE_URL = 'https://tokenized.pay.bka.sh/v1.2.0-beta';

    private const SANDBOX_BASE_URL = 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';

    public function isEnabled(): bool
    {
        return (bool) PlatformSetting::get('bkash_enabled', true);
    }

    public function isSandbox(): bool
    {
        $saved = PlatformSetting::get('bkash_sandbox_mode');
        if ($saved !== null) {
            return (bool) $saved;
        }

        return (bool) config('services.bkash.sandbox', false);
    }

    public function baseUrl(): string
    {
        return $this->isSandbox() ? self::SANDBOX_BASE_URL : self::LIVE_BASE_URL;
    }

    /**
     * Resolve bKash credentials (Super Admin DB settings override .env config).
     *
     * @return array{username: string, password: string, app_key: string, app_secret: string}
     */
    public function credentials(): array
    {
        $username = trim((string) PlatformSetting::get('bkash_username', ''));
        $password = trim((string) PlatformSetting::get('bkash_password', ''));
        $appKey = trim((string) PlatformSetting::get('bkash_app_key', ''));
        $appSecret = trim((string) PlatformSetting::get('bkash_app_secret', ''));

        return [
            'username' => $username !== '' ? $username : trim((string) config('services.bkash.username', '')),
            'password' => $password !== '' ? $password : trim((string) config('services.bkash.password', '')),
            'app_key' => $appKey !== '' ? $appKey : trim((string) config('services.bkash.app_key', '')),
            'app_secret' => $appSecret !== '' ? $appSecret : trim((string) config('services.bkash.app_secret', '')),
        ];
    }

    public function isConfigured(): bool
    {
        $c = $this->credentials();

        return $c['username'] !== ''
            && $c['password'] !== ''
            && $c['app_key'] !== ''
            && $c['app_secret'] !== '';
    }

    /**
     * Safe status summary for Super Admin dashboard (never returns raw passwords/secrets).
     *
     * @return array<string, mixed>
     */
    public function statusSummary(): array
    {
        $c = $this->credentials();
        $configured = $this->isConfigured();
        $enabled = $this->isEnabled();
        $sandbox = $this->isSandbox();
        $lastStatus = (string) PlatformSetting::get('bkash_last_test_status', 'untested');

        return [
            'enabled' => $enabled,
            'configured' => $configured,
            'active' => $enabled && $configured,
            'sandbox' => $sandbox,
            'mode_label' => $sandbox ? 'Sandbox' : 'Live',
            'endpoint' => $this->baseUrl(),
            'has_username' => $c['username'] !== '',
            'has_password' => $c['password'] !== '',
            'has_app_key' => $c['app_key'] !== '',
            'has_app_secret' => $c['app_secret'] !== '',
            'last_test_status' => $lastStatus,
            'last_test_message' => (string) PlatformSetting::get('bkash_last_test_message', ''),
            'last_test_at' => (string) PlatformSetting::get('bkash_last_test_at', ''),
        ];
    }

    public function clearTokenCache(): void
    {
        $c = $this->credentials();
        $cacheKey = $this->tokenCacheKey($c);
        try {
            Cache::forget($cacheKey);
        } catch (\Throwable) {
        }
    }

    /**
     * Request a fresh or cached bKash Grant Token (id_token).
     *
     * @return array{success: bool, id_token: ?string, message: string}
     */
    public function grantToken(bool $forceFresh = false): array
    {
        $c = $this->credentials();
        if (! $this->isConfigured()) {
            return [
                'success' => false,
                'id_token' => null,
                'message' => 'bKash API credentials (Username, Password, App Key, App Secret) সম্পূর্ণ নয়।',
            ];
        }

        $cacheKey = $this->tokenCacheKey($c);
        if (! $forceFresh) {
            try {
                $cached = Cache::get($cacheKey);
                if (is_string($cached) && $cached !== '') {
                    return [
                        'success' => true,
                        'id_token' => $cached,
                        'message' => 'Cached bKash token ready.',
                    ];
                }
            } catch (\Throwable) {
            }
        }

        try {
            $resp = Http::withHeaders([
                'Accept' => 'application/json',
                'Content-Type' => 'application/json',
                'User-Agent' => 'ATRBD/1.0',
                'username' => $c['username'],
                'password' => $c['password'],
            ])->withOptions([
                'force_ip_resolve' => 'v4',
            ])->connectTimeout(6)->timeout(15)->post($this->baseUrl().'/tokenized/checkout/token/grant', [
                'app_key' => $c['app_key'],
                'app_secret' => $c['app_secret'],
            ]);

            $rawBody = trim((string) $resp->body());
            $body = $resp->json();
            if (! is_array($body) && $rawBody !== '') {
                // bKash Sandbox occasionally returns unescaped newlines inside JSON strings
                $sanitized = preg_replace('/[\x00-\x1F\x7F]+/', ' ', $rawBody);
                $decoded = json_decode((string) $sanitized, true);
                $body = is_array($decoded) ? $decoded : [];
            }
            $body = is_array($body) ? $body : [];

            $token = (string) ($body['id_token'] ?? '');
            $statusCode = (string) ($body['statusCode'] ?? '');
            $statusMessage = (string) ($body['statusMessage'] ?? $body['errorMessage'] ?? $body['msg'] ?? $body['message'] ?? '');

            if ($resp->successful() && $token !== '' && ($statusCode === '' || $statusCode === '0000')) {
                try {
                    Cache::put($cacheKey, $token, now()->addMinutes(55));
                } catch (\Throwable) {
                }

                return [
                    'success' => true,
                    'id_token' => $token,
                    'message' => 'bKash টোকেন সফলভাবে পাওয়া গেছে ('.$this->modeLabel().')।',
                ];
            }

            if ($resp->status() === 429) {
                return [
                    'success' => false,
                    'id_token' => null,
                    'message' => "bKash রেট-লিমিট [{$this->modeLabel()} / HTTP 429]: খুব কম সময়ে একাধিকবার টোকেন চাওয়া হয়েছে। অনুগ্রহ করে ২-৫ মিনিট অপেক্ষা করে আবার চেষ্টা করুন।",
                ];
            }

            if ($statusMessage === '') {
                $snippet = mb_substr(strip_tags($rawBody), 0, 180);
                $statusMessage = $snippet !== '' ? $snippet : 'Empty response from bKash';
            }

            $hint = '';
            if ($this->isSandbox() && stripos($statusMessage, 'Invalid') !== false) {
                $hint = ' (টিপস: আপনার ক্রেডেনশিয়ালটি Live অ্যাকাউন্টের — bKash Sandbox Mode আনচেক করে সেভ ও টেস্ট করুন।)';
            }

            Log::warning('bKash token grant failed', [
                'mode' => $this->modeLabel(),
                'http' => $resp->status(),
                'statusCode' => $statusCode,
                'statusMessage' => $statusMessage,
            ]);

            $codeLabel = $statusCode !== '' ? $statusCode : 'HTTP '.$resp->status();

            return [
                'success' => false,
                'id_token' => null,
                'message' => "bKash অথেনটিকেশন ব্যর্থ [{$this->modeLabel()} / {$codeLabel}]: {$statusMessage}{$hint}",
            ];
        } catch (\Throwable $e) {
            Log::error('bKash token grant exception: '.$e->getMessage());

            return [
                'success' => false,
                'id_token' => null,
                'message' => 'bKash সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Test live connectivity to bKash Tokenized Checkout API and persist status for Super Admin.
     *
     * @return array{success: bool, mode: string, message: string}
     */
    public function testConnection(): array
    {
        // Reuse valid cached token if already obtained to avoid bKash HTTP 429 rate-limits on /token/grant
        $res = $this->grantToken(false);
        $mode = $this->modeLabel();

        PlatformSetting::set('bkash_last_test_status', $res['success'] ? 'connected' : 'failed', 'string');
        PlatformSetting::set('bkash_last_test_message', $res['message'], 'string');
        PlatformSetting::set('bkash_last_test_at', now()->toDateTimeString(), 'string');

        return [
            'success' => $res['success'],
            'mode' => $mode,
            'message' => $res['message'],
        ];
    }

    /**
     * Create a bKash Tokenized Checkout payment session and return bkashURL.
     *
     * @param  array<string, mixed>  $metadata
     * @return array{success: bool, bkash_url: ?string, payment_id: ?string, message: string}
     */
    public function createPayment(PaymentTransaction $tx, array $metadata = [], bool $isRetry = false): array
    {
        $tokenRes = $this->grantToken($isRetry);
        if (! $tokenRes['success'] || empty($tokenRes['id_token'])) {
            return [
                'success' => false,
                'bkash_url' => null,
                'payment_id' => null,
                'message' => $tokenRes['message'],
            ];
        }

        $c = $this->credentials();
        $payerRef = preg_replace('/[^0-9A-Za-z_-]/', '', (string) ($metadata['customer_phone'] ?? 'user'.$tx->user_id));
        if ($payerRef === '') {
            $payerRef = 'user'.$tx->user_id;
        }

        // Use a query-free HTTPS callback URL because bKash appends ?paymentID=...&status=...
        $callbackUrl = route('payments.callback', [
            'gateway' => 'bkash',
        ]);
        if (str_starts_with((string) config('app.url'), 'https://') && str_starts_with($callbackUrl, 'http://')) {
            $callbackUrl = 'https://'.substr($callbackUrl, strlen('http://'));
        }

        try {
            $resp = Http::withHeaders([
                'Accept' => 'application/json',
                'Content-Type' => 'application/json',
                'User-Agent' => 'ATRBD/1.0',
                'Authorization' => $tokenRes['id_token'],
                'X-APP-Key' => $c['app_key'],
            ])->withOptions([
                'force_ip_resolve' => 'v4',
            ])->connectTimeout(6)->timeout(20)->post($this->baseUrl().'/tokenized/checkout/create', [
                'mode' => '0011',
                'payerReference' => substr($payerRef, 0, 50),
                'callbackURL' => $callbackUrl,
                'amount' => number_format((float) $tx->amount, 2, '.', ''),
                'currency' => 'BDT',
                'intent' => 'sale',
                'merchantInvoiceNumber' => $tx->transaction_id,
            ]);

            $body = $resp->json() ?? [];
            $statusCode = (string) ($body['statusCode'] ?? '');
            $bkashUrl = (string) ($body['bkashURL'] ?? '');
            $paymentId = (string) ($body['paymentID'] ?? '');
            $statusMessage = (string) ($body['statusMessage'] ?? $body['message'] ?? 'Payment creation failed');

            if ($resp->successful() && $statusCode === '0000' && $bkashUrl !== '' && $paymentId !== '') {
                try {
                    Cache::put("bkash_tx_by_payment:{$paymentId}", $tx->id, now()->addHours(2));
                } catch (\Throwable) {
                }

                try {
                    $existingMeta = is_array($tx->metadata) ? $tx->metadata : [];
                    $tx->update([
                        'gateway_ref' => $paymentId,
                        'metadata' => array_merge($existingMeta, ['bkash_payment_id' => $paymentId]),
                    ]);
                } catch (\Throwable $e) {
                    Log::error('Failed to persist bKash paymentID on transaction', [
                        'tx' => $tx->transaction_id,
                        'paymentID' => $paymentId,
                        'error' => $e->getMessage(),
                    ]);
                }

                return [
                    'success' => true,
                    'bkash_url' => $bkashUrl,
                    'payment_id' => $paymentId,
                    'message' => 'bKash payment session created.',
                ];
            }

            // If token expired unexpectedly, clear cache and automatically retry once
            if ($resp->status() === 401 && ! $isRetry) {
                $this->clearTokenCache();

                return $this->createPayment($tx, $metadata, true);
            }

            Log::warning('bKash create payment failed', [
                'tx' => $tx->transaction_id,
                'http' => $resp->status(),
                'statusCode' => $statusCode,
                'statusMessage' => $statusMessage,
            ]);

            return [
                'success' => false,
                'bkash_url' => null,
                'payment_id' => null,
                'message' => "bKash পেমেন্ট তৈরি ব্যর্থ ({$statusCode}): {$statusMessage}",
            ];
        } catch (\Throwable $e) {
            Log::error('bKash create payment exception: '.$e->getMessage());

            return [
                'success' => false,
                'bkash_url' => null,
                'payment_id' => null,
                'message' => 'bKash পেমেন্ট শুরু করতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
            ];
        }
    }

    /**
     * Execute and verify a bKash payment on callback.
     *
     * @return array{success: bool, trx_id: ?string, message: string}
     */
    public function executePayment(PaymentTransaction $tx, string $paymentId): array
    {
        $expectedPaymentId = (string) ($tx->gateway_ref ?: ($tx->metadata['bkash_payment_id'] ?? ''));
        if ($expectedPaymentId !== '' && ! hash_equals($expectedPaymentId, $paymentId)) {
            return [
                'success' => false,
                'trx_id' => null,
                'message' => 'bKash Payment ID মেলেনি।',
            ];
        }

        $tokenRes = $this->grantToken();
        if (! $tokenRes['success'] || empty($tokenRes['id_token'])) {
            return [
                'success' => false,
                'trx_id' => null,
                'message' => $tokenRes['message'],
            ];
        }

        $c = $this->credentials();

        try {
            $resp = Http::withHeaders([
                'Accept' => 'application/json',
                'Content-Type' => 'application/json',
                'User-Agent' => 'ATRBD/1.0',
                'Authorization' => $tokenRes['id_token'],
                'X-APP-Key' => $c['app_key'],
            ])->withOptions([
                'force_ip_resolve' => 'v4',
            ])->connectTimeout(6)->timeout(30)->post($this->baseUrl().'/tokenized/checkout/execute', [
                'paymentID' => $paymentId,
            ]);

            $body = $resp->json() ?? [];
            $verified = $this->validateCompletedPayload($tx, $body);
            if ($verified['success']) {
                return $verified;
            }

            // Fallback: Query payment status in case execute timed out or already completed
            $queryResp = Http::withHeaders([
                'Accept' => 'application/json',
                'Content-Type' => 'application/json',
                'User-Agent' => 'ATRBD/1.0',
                'Authorization' => $tokenRes['id_token'],
                'X-APP-Key' => $c['app_key'],
            ])->withOptions([
                'force_ip_resolve' => 'v4',
            ])->connectTimeout(6)->timeout(15)->post($this->baseUrl().'/tokenized/checkout/payment/status', [
                'paymentID' => $paymentId,
            ]);

            $queryBody = $queryResp->json() ?? [];
            $queryVerified = $this->validateCompletedPayload($tx, $queryBody);
            if ($queryVerified['success']) {
                return $queryVerified;
            }

            return $verified;
        } catch (\Throwable $e) {
            Log::error('bKash execute payment exception: '.$e->getMessage());

            return [
                'success' => false,
                'trx_id' => null,
                'message' => 'bKash পেমেন্ট ভেরিফাই করতে সমস্যা হয়েছে।',
            ];
        }
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array{success: bool, trx_id: ?string, message: string}
     */
    private function validateCompletedPayload(PaymentTransaction $tx, array $body): array
    {
        $statusCode = (string) ($body['statusCode'] ?? '');
        $txStatus = strtolower((string) ($body['transactionStatus'] ?? ''));
        $trxId = (string) ($body['trxID'] ?? '');
        $invoice = (string) ($body['merchantInvoiceNumber'] ?? '');
        $paidAmount = (float) ($body['amount'] ?? 0);
        $statusMessage = (string) ($body['statusMessage'] ?? $body['message'] ?? 'Payment not completed');

        if (
            $statusCode === '0000' &&
            $txStatus === 'completed' &&
            $trxId !== '' &&
            ($invoice === '' || $invoice === $tx->transaction_id) &&
            abs($paidAmount - (float) $tx->amount) < 0.01
        ) {
            return [
                'success' => true,
                'trx_id' => $trxId,
                'message' => 'bKash পেমেন্ট সফলভাবে সম্পন্ন হয়েছে।',
            ];
        }

        return [
            'success' => false,
            'trx_id' => null,
            'message' => "bKash পেমেন্ট সম্পন্ন হয়নি ({$statusCode}): {$statusMessage}",
        ];
    }

    private function modeLabel(): string
    {
        return $this->isSandbox() ? 'Sandbox' : 'Live';
    }

    /**
     * @param  array{username: string, password: string, app_key: string, app_secret: string}  $c
     */
    private function tokenCacheKey(array $c): string
    {
        return 'bkash_id_token_'.sha1($this->baseUrl().'|'.$c['username'].'|'.$c['app_key']);
    }
}
