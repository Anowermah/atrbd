<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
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
        return trim((string) PlatformSetting::get('meta_app_id', ''));
    }

    public function appSecret(): string
    {
        return trim((string) PlatformSetting::get('meta_app_secret', ''));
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

            // 3. Fetch Managed Pages + Linked Instagram Business Accounts
            $pagesResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->get("https://graph.facebook.com/{$v}/me/accounts", [
                    'fields' => 'id,name,username,access_token,picture.type(large){url},instagram_business_account{id,username}',
                    'limit' => 50,
                    'access_token' => $userToken,
                ]);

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
                ->get("https://graph.facebook.com/{$v}/".urlencode($pageId), [
                    'fields' => 'id,name,username,picture.type(large){url},instagram_business_account{id,username}',
                    'access_token' => $accessToken,
                ]);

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
                    ->post($endpoint, [
                        'caption' => $caption,
                        'published' => 'true',
                        'access_token' => $account->access_token,
                    ]);
            } else {
                $publicUrl = str_starts_with($mediaUrlOrPath, 'http')
                    ? $mediaUrlOrPath
                    : rtrim((string) config('app.url', 'https://atrbd.com'), '/').'/'.ltrim($mediaUrlOrPath, '/');

                $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(30)
                    ->asForm()
                    ->post($endpoint, [
                        'url' => $publicUrl,
                        'caption' => $caption,
                        'published' => 'true',
                        'access_token' => $account->access_token,
                    ]);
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

            // Reels need a brief processing pause before publish
            if ($mediaType === 'reel') {
                sleep(3);
            }

            $pubResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(30)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$account->ig_account_id}/media_publish", [
                    'creation_id' => $creationId,
                    'access_token' => $account->access_token,
                ]);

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

    public function postComment(string $objectId, string $accessToken, string $comment): void
    {
        try {
            $v = $this->graphVersion();
            Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(10)
                ->asForm()
                ->post("https://graph.facebook.com/{$v}/{$objectId}/comments", [
                    'message' => $comment,
                    'access_token' => $accessToken,
                ]);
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
