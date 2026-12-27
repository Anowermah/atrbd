<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use App\Models\UserNotification;
use Carbon\Carbon;
use Illuminate\Support\Facades\Http;

class MetaGraphService
{
    public function graphVersion(): string
    {
        $v = trim((string) PlatformSetting::get('meta_graph_version', 'v21.0'));

        return preg_match('/^v\d+\.\d+$/', $v) ? $v : 'v21.0';
    }

    public function appId(): string
    {
        $meta = trim((string) PlatformSetting::get('meta_app_id', ''));
        if ($meta !== '') {
            return $meta;
        }
        $fb = trim((string) PlatformSetting::get('facebook_app_id', ''));
        if ($fb !== '') {
            return $fb;
        }

        return trim((string) config('services.facebook.client_id', ''));
    }

    public function appSecret(): string
    {
        $meta = trim((string) PlatformSetting::get('meta_app_secret', ''));
        if ($meta !== '') {
            return $meta;
        }
        $fb = trim((string) PlatformSetting::get('facebook_app_secret', ''));
        if ($fb !== '') {
            return $fb;
        }

        return trim((string) config('services.facebook.client_secret', ''));
    }

    public function credentialsSource(): string
    {
        if (trim((string) PlatformSetting::get('meta_app_id', '')) !== '' && trim((string) PlatformSetting::get('meta_app_secret', '')) !== '') {
            return 'meta';
        }
        if (trim((string) PlatformSetting::get('facebook_app_id', '')) !== '' && trim((string) PlatformSetting::get('facebook_app_secret', '')) !== '') {
            return 'facebook_login';
        }
        if (trim((string) config('services.facebook.client_id', '')) !== '' && trim((string) config('services.facebook.client_secret', '')) !== '') {
            return 'env';
        }

        return 'none';
    }

    /**
     * Append HMAC-SHA256 appsecret_proof for hardened Graph API requests.
     *
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    public function withProof(array $params, string $accessToken): array
    {
        $params['access_token'] = $accessToken;
        $secret = $this->appSecret();
        if ($secret !== '' && $accessToken !== '') {
            $params['appsecret_proof'] = hash_hmac('sha256', $accessToken, $secret);
        }

        return $params;
    }

    /**
     * 1-Click Live Verification of Meta App ID + App Secret via client_credentials grant.
     *
     * @return array{ok: bool, message: string, source: string, graph_version: string}
     */
    public function testAppCredentials(): array
    {
        $source = $this->credentialsSource();
        $v = $this->graphVersion();

        if (! $this->isOAuthConfigured()) {
            return [
                'ok' => false,
                'source' => 'none',
                'graph_version' => $v,
                'message' => 'Meta App ID ও App Secret কনফিগার করা হয়নি।',
            ];
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get("https://graph.facebook.com/{$v}/oauth/access_token", [
                    'client_id' => $this->appId(),
                    'client_secret' => $this->appSecret(),
                    'grant_type' => 'client_credentials',
                ]);

            if ($resp->successful() && $resp->json('access_token')) {
                return [
                    'ok' => true,
                    'source' => $source,
                    'graph_version' => $v,
                    'message' => "✅ Meta Graph API ({$v}) সংযোগ সফল! App ID ও App Secret সঠিক আছে।",
                ];
            }

            return [
                'ok' => false,
                'source' => $source,
                'graph_version' => $v,
                'message' => 'Meta যাচাই ব্যর্থ: '.(string) ($resp->json('error.message') ?: 'HTTP '.$resp->status()),
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'source' => $source,
                'graph_version' => $v,
                'message' => 'Meta সংযোগ ত্রুটি: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Inspect a connected SocialAccount's token validity, expiry date & granted scopes via /debug_token.
     *
     * @return array{ok: bool, is_valid: bool, token_status: string, expires_at: string|null, scopes: list<string>, message: string}
     */
    public function debugToken(SocialAccount $account): array
    {
        $v = $this->graphVersion();
        $token = (string) $account->access_token;

        if ($token === '') {
            $account->update([
                'token_status' => 'expired',
                'last_error' => 'টোকেন খালি বা ডিক্রিপ্ট করা যায়নি।',
                'last_health_check_at' => now(),
            ]);

            return ['ok' => false, 'is_valid' => false, 'token_status' => 'expired', 'expires_at' => null, 'scopes' => [], 'message' => 'টোকেন খালি বা অবৈধ।'];
        }

        try {
            $appToken = $this->isOAuthConfigured() ? ($this->appId().'|'.$this->appSecret()) : $token;
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get("https://graph.facebook.com/{$v}/debug_token", [
                    'input_token' => $token,
                    'access_token' => $appToken,
                ]);

            $data = $resp->json('data');
            if (! $resp->successful() || ! is_array($data)) {
                $verify = $this->verifyPageToken($account->account_id, $token);
                $status = $verify['ok'] ? 'active' : 'expired';
                $account->update([
                    'token_status' => $status,
                    'last_error' => $verify['ok'] ? null : ($verify['error'] ?? 'টোকেন যাচাই ব্যর্থ'),
                    'last_health_check_at' => now(),
                ]);

                return [
                    'ok' => $verify['ok'],
                    'is_valid' => $verify['ok'],
                    'token_status' => $status,
                    'expires_at' => null,
                    'scopes' => [],
                    'message' => $verify['ok'] ? 'পেজ টোকেন সক্রিয় আছে।' : ($verify['error'] ?? 'টোকেন মেয়াদোত্তীর্ণ বা বাতিল।'),
                ];
            }

            $isValid = (bool) ($data['is_valid'] ?? false);
            $expiresTs = (int) ($data['expires_at'] ?? 0);
            $scopes = array_values(array_map('strval', is_array($data['scopes'] ?? null) ? $data['scopes'] : []));
            $expiresAt = $expiresTs > 0 ? Carbon::createFromTimestamp($expiresTs) : null;

            $status = 'active';
            if (! $isValid) {
                $status = 'expired';
            } elseif ($expiresAt && $expiresAt->isPast()) {
                $status = 'expired';
            } elseif ($expiresAt && $expiresAt->diffInDays(now()) <= 7) {
                $status = 'expiring';
            }

            $missingScopes = array_values(array_diff(['pages_manage_posts'], $scopes));
            $errMsg = ! $isValid
                ? (string) ($data['error']['message'] ?? 'টোকেন আর বৈধ নয়।')
                : ($scopes !== [] && $missingScopes !== [] ? 'অনুপস্থিত পারমিশন: '.implode(', ', $missingScopes) : null);

            $account->update([
                'token_status' => $status,
                'token_expires_at' => $expiresAt,
                'granted_scopes' => $scopes,
                'last_health_check_at' => now(),
                'last_error' => $errMsg,
            ]);

            if (in_array($status, ['expired', 'expiring'], true)) {
                $alertTitle = $status === 'expired' ? 'Facebook পেজ টোকেন মেয়াদোত্তীর্ণ' : 'Facebook পেজ টোকেনের মেয়াদ শিগগিরই শেষ';
                $alertBody = "“{$account->account_name}” পেজের টোকেন স্ট্যাটাস: {$status}".($errMsg ? " — {$errMsg}" : '');
                if ($account->user_id) {
                    UserNotification::notifyUser((int) $account->user_id, $alertTitle, $alertBody, 'warning', '/social-automation');
                }
                UserNotification::notifyAdmins($alertTitle, $alertBody, 'warning', '/admin/social-automation');
            }

            return [
                'ok' => $isValid,
                'is_valid' => $isValid,
                'token_status' => $status,
                'expires_at' => $expiresAt?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                'scopes' => $scopes,
                'message' => $isValid
                    ? ($expiresAt ? "সক্রিয় (মেয়াদ: {$expiresAt->setTimezone('Asia/Dhaka')->format('d M Y')})" : 'সক্রিয় (Never-expiring Page Token)')
                    : ($errMsg ?: 'টোকেন মেয়াদোত্তীর্ণ বা বাতিল হয়েছে।'),
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'is_valid' => false, 'token_status' => 'unknown', 'expires_at' => null, 'scopes' => [], 'message' => $e->getMessage()];
        }
    }

    /**
     * Verify and decode Meta Deauthorize / Data Deletion signed_request payload.
     *
     * @return array<string, mixed>|null
     */
    public function parseSignedRequest(string $signedRequest): ?array
    {
        $secret = $this->appSecret();
        if ($secret === '' || ! str_contains($signedRequest, '.')) {
            return null;
        }

        [$encodedSig, $payload] = explode('.', $signedRequest, 2);
        $sig = base64_decode(strtr($encodedSig, '-_', '+/'), true);
        $expectedSig = hash_hmac('sha256', $payload, $secret, true);
        if (! is_string($sig) || ! hash_equals($expectedSig, $sig)) {
            return null;
        }

        $decoded = json_decode((string) base64_decode(strtr($payload, '-_', '+/'), true), true);

        return is_array($decoded) ? $decoded : null;
    }

    public function isOAuthConfigured(): bool
    {
        return $this->appId() !== '' && $this->appSecret() !== '';
    }

    /**
     * Build Meta OAuth Dialog URL for 1-click Facebook Page + linked Instagram Business connection.
     */
    public function buildOAuthUrl(string $redirectUri, string $state): string
    {
        $scopes = [
            'pages_show_list',
            'pages_read_engagement',
            'pages_manage_posts',
            'instagram_basic',
            'instagram_content_publish',
        ];

        $query = http_build_query([
            'client_id' => $this->appId(),
            'redirect_uri' => $redirectUri,
            'state' => $state,
            'scope' => implode(',', $scopes),
            'response_type' => 'code',
        ]);

        return "https://www.facebook.com/{$this->graphVersion()}/dialog/oauth?{$query}";
    }

    /**
     * Exchange OAuth code -> long-lived User Token -> Never-expiring Page Access Tokens (+ linked IG Business accounts).
     *
     * @return array{ok: bool, pages: list<array<string, mixed>>, error: string|null}
     */
    public function exchangeCodeForPages(string $code, string $redirectUri): array
    {
        $v = $this->graphVersion();

        try {
            // 1. Code -> Short-lived User Access Token
            $tokenResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->get("https://graph.facebook.com/{$v}/oauth/access_token", [
                    'client_id' => $this->appId(),
                    'client_secret' => $this->appSecret(),
                    'redirect_uri' => $redirectUri,
                    'code' => $code,
                ]);

            if (! $tokenResp->successful() || ! $tokenResp->json('access_token')) {
                return [
                    'ok' => false,
                    'pages' => [],
                    'error' => (string) ($tokenResp->json('error.message') ?: 'Facebook OAuth টোকেন এক্সচেঞ্জ ব্যর্থ হয়েছে।'),
                ];
            }

            $userToken = (string) $tokenResp->json('access_token');

            // 2. Short-lived -> Long-lived User Token (60 days, yields never-expiring Page tokens)
            $longResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->get("https://graph.facebook.com/{$v}/oauth/access_token", [
                    'grant_type' => 'fb_exchange_token',
                    'client_id' => $this->appId(),
                    'client_secret' => $this->appSecret(),
                    'fb_exchange_token' => $userToken,
                ]);

            if ($longResp->successful() && $longResp->json('access_token')) {
                $userToken = (string) $longResp->json('access_token');
            }

            // 2b. Fetch Facebook User ID (for Meta Deauthorize / Data Deletion matching)
            $fbUserId = null;
            try {
                $meResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(10)
                    ->get("https://graph.facebook.com/{$v}/me", $this->withProof(['fields' => 'id'], $userToken));
                if ($meResp->successful() && $meResp->json('id')) {
                    $fbUserId = (string) $meResp->json('id');
                }
            } catch (\Throwable) {
            }

            // 3. Fetch Managed Pages + Linked Instagram Business Accounts
            $pagesResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->get("https://graph.facebook.com/{$v}/me/accounts", $this->withProof([
                    'fields' => 'id,name,username,access_token,picture.type(large){url},instagram_business_account{id,username}',
                    'limit' => 50,
                ], $userToken));

            if (! $pagesResp->successful()) {
                return [
                    'ok' => false,
                    'pages' => [],
                    'error' => (string) ($pagesResp->json('error.message') ?: 'ফেসবুক পেজ লিস্ট আনা যায়নি।'),
                ];
            }

            $rawPages = $pagesResp->json('data') ?? [];
            $pages = [];
            foreach ($rawPages as $p) {
                if (empty($p['id']) || empty($p['access_token'])) {
                    continue;
                }
                $pages[] = [
                    'account_id' => (string) $p['id'],
                    'account_name' => (string) ($p['name'] ?? 'Facebook Page'),
                    'username' => isset($p['username']) ? (string) $p['username'] : null,
                    'avatar_url' => $p['picture']['data']['url'] ?? null,
                    'access_token' => (string) $p['access_token'],
                    'ig_account_id' => $p['instagram_business_account']['id'] ?? null,
                    'ig_username' => $p['instagram_business_account']['username'] ?? null,
                    'fb_user_id' => $fbUserId,
                ];
            }

            return ['ok' => true, 'pages' => $pages, 'error' => null];
        } catch (\Throwable $e) {
            return ['ok' => false, 'pages' => [], 'error' => $e->getMessage()];
        }
    }

    /**
     * Verify a manually pasted Facebook Page ID + Page Access Token against Graph API.
     *
     * @return array{ok: bool, page: array<string, mixed>|null, error: string|null}
     */
    public function verifyPageToken(string $pageId, string $accessToken): array
    {
        $v = $this->graphVersion();

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(12)
                ->get("https://graph.facebook.com/{$v}/".urlencode($pageId), $this->withProof([
                    'fields' => 'id,name,username,picture.type(large){url},instagram_business_account{id,username}',
                ], $accessToken));

            if (! $resp->successful() || ! $resp->json('id')) {
                return [
                    'ok' => false,
                    'page' => null,
                    'error' => (string) ($resp->json('error.message') ?: 'Page ID বা Access Token সঠিক নয় (HTTP '.$resp->status().')।'),
                ];
            }

            $data = $resp->json();

            return [
                'ok' => true,
                'page' => [
                    'account_id' => (string) $data['id'],
                    'account_name' => (string) ($data['name'] ?? 'Facebook Page'),
                    'username' => isset($data['username']) ? (string) $data['username'] : null,
                    'avatar_url' => $data['picture']['data']['url'] ?? null,
                    'ig_account_id' => $data['instagram_business_account']['id'] ?? null,
                    'ig_username' => $data['instagram_business_account']['username'] ?? null,
                ],
                'error' => null,
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'page' => null, 'error' => $e->getMessage()];
        }
    }

    /**
     * Publish a Photo Card to a Facebook Page (multipart upload if local file, else remote URL) + optional First Comment.
     *
     * @return array{ok: bool, post_id: string|null, permalink: string|null, message: string}
     */
    public function publishPhoto(SocialAccount $account, string $mediaUrlOrPath, string $caption, ?string $firstComment = null): array
    {
        $v = $this->graphVersion();
        $endpoint = "https://graph.facebook.com/{$v}/{$account->account_id}/photos";
        $localFile = $this->resolveLocalStoragePath($mediaUrlOrPath);

        try {
            if ($localFile && is_file($localFile) && is_readable($localFile)) {
                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(45)
                    ->attach('source', file_get_contents($localFile), basename($localFile))
                    ->post($endpoint, $this->withProof([
                        'caption' => $caption,
                        'published' => 'true',
                    ], $account->access_token));
            } else {
                $publicUrl = str_starts_with($mediaUrlOrPath, 'http')
                    ? $mediaUrlOrPath
                    : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($mediaUrlOrPath, '/');

                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(30)
                    ->asForm()
                    ->post($endpoint, $this->withProof([
                        'url' => $publicUrl,
                        'caption' => $caption,
                        'published' => 'true',
                    ], $account->access_token));
            }

            if (! $resp->successful()) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'Facebook Photo API ত্রুটি: '.(string) ($resp->json('error.message') ?: 'HTTP '.$resp->status()),
                ];
            }

            $postId = (string) ($resp->json('post_id') ?: $resp->json('id') ?: '');
            if ($postId !== '' && $firstComment && trim($firstComment) !== '') {
                $this->postComment($postId, $account->access_token, trim($firstComment));
            }

            $permalink = $postId !== '' ? "https://www.facebook.com/{$postId}" : null;

            return [
                'ok' => true,
                'post_id' => $postId !== '' ? $postId : null,
                'permalink' => $permalink,
                'message' => 'ফেসবুক পেজে ফটোকার্ড সফলভাবে পোস্ট হয়েছে!',
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'Facebook API ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Publish a text/link update to a Facebook Page feed.
     *
     * @return array{ok: bool, post_id: string|null, permalink: string|null, message: string}
     */
    public function publishText(SocialAccount $account, string $message, ?string $link = null, ?string $firstComment = null): array
    {
        $v = $this->graphVersion();
        $payload = [
            'message' => $message,
            'access_token' => $account->access_token,
        ];
        if ($link && filter_var($link, FILTER_VALIDATE_URL)) {
            $payload['link'] = $link;
        }

        try {
            $payload = $this->withProof($payload, $account->access_token);
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(20)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$account->account_id}/feed", $payload);

            if (! $resp->successful() || ! $resp->json('id')) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'Facebook Feed API ত্রুটি: '.(string) ($resp->json('error.message') ?: 'HTTP '.$resp->status()),
                ];
            }

            $postId = (string) $resp->json('id');
            if ($firstComment && trim($firstComment) !== '') {
                $this->postComment($postId, $account->access_token, trim($firstComment));
            }

            return [
                'ok' => true,
                'post_id' => $postId,
                'permalink' => "https://www.facebook.com/{$postId}",
                'message' => 'ফেসবুক পেজে পোস্ট সফলভাবে প্রকাশিত হয়েছে!',
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'Facebook API ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Publish a Facebook Reel via Meta's official 3-Step Video Reels API (/{pageId}/video_reels).
     *
     * @return array{ok: bool, post_id: string|null, permalink: string|null, message: string}
     */
    public function publishReel(SocialAccount $account, string $videoUrlOrPath, string $description, ?string $firstComment = null): array
    {
        $v = $this->graphVersion();
        $localFile = $this->resolveLocalStoragePath($videoUrlOrPath);

        try {
            // Step 1: Initialize Upload Session
            $startResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(20)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$account->account_id}/video_reels", [
                    'upload_phase' => 'start',
                    'access_token' => $account->access_token,
                ]);

            if (! $startResp->successful() || ! $startResp->json('video_id')) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'Facebook Reels Start ত্রুটি: '.(string) ($startResp->json('error.message') ?: 'HTTP '.$startResp->status()),
                ];
            }

            $videoId = (string) $startResp->json('video_id');
            $uploadUrl = (string) ($startResp->json('upload_url') ?: "https://rupload.facebook.com/video-upload/{$v}/{$videoId}");

            // Step 2: Upload Video Binary (local) OR Hosted URL (remote)
            if ($localFile && is_file($localFile) && is_readable($localFile)) {
                $bytes = file_get_contents($localFile);
                $size = strlen($bytes);
                $uploadResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(120)
                    ->withHeaders([
                        'Authorization' => 'OAuth '.$account->access_token,
                        'offset' => '0',
                        'file_size' => (string) $size,
                    ])
                    ->withBody($bytes, 'application/octet-stream')
                    ->post($uploadUrl);
            } else {
                $publicUrl = str_starts_with($videoUrlOrPath, 'http')
                    ? $videoUrlOrPath
                    : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($videoUrlOrPath, '/');

                $uploadResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(60)
                    ->withHeaders([
                        'Authorization' => 'OAuth '.$account->access_token,
                        'file_url' => $publicUrl,
                    ])
                    ->post($uploadUrl);
            }

            if (! $uploadResp->successful()) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'Facebook Reels Upload ত্রুটি: '.(string) ($uploadResp->json('error.message') ?: 'HTTP '.$uploadResp->status()),
                ];
            }

            // Step 3: Finish & Publish Reel
            $finishResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(30)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$account->account_id}/video_reels", [
                    'upload_phase' => 'finish',
                    'video_id' => $videoId,
                    'video_state' => 'PUBLISHED',
                    'description' => $description,
                    'access_token' => $account->access_token,
                ]);

            if (! $finishResp->successful() || ! (bool) ($finishResp->json('success') ?? true)) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'Facebook Reels Publish ত্রুটি: '.(string) ($finishResp->json('error.message') ?: 'HTTP '.$finishResp->status()),
                ];
            }

            if ($firstComment && trim($firstComment) !== '') {
                $this->postComment($videoId, $account->access_token, trim($firstComment));
            }

            return [
                'ok' => true,
                'post_id' => $videoId,
                'permalink' => "https://www.facebook.com/reel/{$videoId}",
                'message' => 'ফেসবুক রিলস (Reel) সফলভাবে প্রকাশিত হয়েছে!',
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'Facebook Reels ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Cross-post a Photo or Reel to the linked Instagram Business Account.
     *
     * @return array{ok: bool, post_id: string|null, message: string}
     */
    public function publishInstagram(SocialAccount $account, string $mediaType, string $mediaUrl, string $caption): array
    {
        if (empty($account->ig_account_id)) {
            return ['ok' => false, 'post_id' => null, 'message' => 'এই ফেসবুক পেজের সাথে কোনো Instagram Business অ্যাকাউন্ট যুক্ত নেই।'];
        }

        $v = $this->graphVersion();
        $publicUrl = str_starts_with($mediaUrl, 'http')
            ? $mediaUrl
            : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($mediaUrl, '/');

        try {
            $containerPayload = [
                'caption' => $caption,
                'access_token' => $account->access_token,
            ];

            if ($mediaType === 'reel') {
                $containerPayload['media_type'] = 'REELS';
                $containerPayload['video_url'] = $publicUrl;
            } else {
                $containerPayload['image_url'] = $publicUrl;
            }

            $createResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(30)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$account->ig_account_id}/media", $containerPayload);

            if (! $createResp->successful() || ! $createResp->json('id')) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'message' => 'Instagram Container ত্রুটি: '.(string) ($createResp->json('error.message') ?: 'HTTP '.$createResp->status()),
                ];
            }

            $creationId = (string) $createResp->json('id');

            // Poll Instagram container processing status instead of blind sleep(3)
            if ($mediaType === 'reel') {
                $ready = $this->waitForIgContainer($v, $creationId, $account->access_token);
                if (! $ready['ok']) {
                    return ['ok' => false, 'post_id' => null, 'message' => $ready['message']];
                }
            }

            $pubResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(30)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$account->ig_account_id}/media_publish", $this->withProof([
                    'creation_id' => $creationId,
                ], $account->access_token));

            if (! $pubResp->successful() || ! $pubResp->json('id')) {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'message' => 'Instagram Publish ত্রুটি: '.(string) ($pubResp->json('error.message') ?: 'HTTP '.$pubResp->status()),
                ];
            }

            return [
                'ok' => true,
                'post_id' => (string) $pubResp->json('id'),
                'message' => 'Instagram Business-এও সফলভাবে পোস্ট হয়েছে!',
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'post_id' => null, 'message' => 'Instagram API ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Poll Instagram media container status_code until FINISHED or ERROR.
     *
     * @return array{ok: bool, message: string}
     */
    private function waitForIgContainer(string $version, string $creationId, string $accessToken, int $maxAttempts = 8): array
    {
        for ($i = 0; $i < $maxAttempts; $i++) {
            $statusResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->get("https://graph.facebook.com/{$version}/{$creationId}", $this->withProof([
                    'fields' => 'status_code,status',
                ], $accessToken));

            if ($statusResp->successful()) {
                $code = strtoupper((string) ($statusResp->json('status_code') ?: ''));
                if ($code === 'FINISHED' || $code === 'PUBLISHED') {
                    return ['ok' => true, 'message' => 'Container ready'];
                }
                if ($code === 'ERROR' || $code === 'EXPIRED') {
                    return [
                        'ok' => false,
                        'message' => 'Instagram Reels প্রসেসিং ব্যর্থ: '.(string) ($statusResp->json('status') ?: $code),
                    ];
                }
            }

            if ($i < $maxAttempts - 1) {
                usleep(2000000);
            }
        }

        return [
            'ok' => false,
            'message' => 'Instagram Reels প্রসেসিং সময়সীমা অতিক্রম করেছে — পরে স্বয়ংক্রিয়ভাবে রিট্রাই করা হবে।',
        ];
    }

    public function postComment(string $objectId, string $accessToken, string $comment): void
    {
        try {
            $v = $this->graphVersion();
            Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(10)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$objectId}/comments", $this->withProof([
                    'message' => $comment,
                ], $accessToken));
        } catch (\Throwable) {
            // Best-effort first comment
        }
    }

    public function resolveLocalStoragePath(string $urlOrPath): ?string
    {
        if (str_starts_with($urlOrPath, '/storage/')) {
            $relative = ltrim(substr($urlOrPath, strlen('/storage/')), '/');
            $candidate = storage_path('app/public/'.$relative);
            if (is_file($candidate)) {
                return $candidate;
            }
            $publicCandidate = public_path('storage/'.$relative);
            if (is_file($publicCandidate)) {
                return $publicCandidate;
            }
        }

        if (is_file($urlOrPath)) {
            return $urlOrPath;
        }

        return null;
    }
}
