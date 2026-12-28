<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

class YouTubeService
{
    public function clientId(): string
    {
        $yt = trim((string) PlatformSetting::get('youtube_client_id', ''));
        if ($yt !== '') {
            return $yt;
        }
        $google = trim((string) PlatformSetting::get('google_client_id', ''));
        if ($google !== '') {
            return $google;
        }

        return trim((string) config('services.google.client_id', ''));
    }

    public function clientSecret(): string
    {
        $yt = trim((string) PlatformSetting::get('youtube_client_secret', ''));
        if ($yt !== '') {
            return $yt;
        }
        $google = trim((string) PlatformSetting::get('google_client_secret', ''));
        if ($google !== '') {
            return $google;
        }

        return trim((string) config('services.google.client_secret', ''));
    }

    public function credentialsSource(): string
    {
        if (trim((string) PlatformSetting::get('youtube_client_id', '')) !== '' && trim((string) PlatformSetting::get('youtube_client_secret', '')) !== '') {
            return 'youtube';
        }
        if (trim((string) PlatformSetting::get('google_client_id', '')) !== '' && trim((string) PlatformSetting::get('google_client_secret', '')) !== '') {
            return 'google_login';
        }
        if (trim((string) config('services.google.client_id', '')) !== '' && trim((string) config('services.google.client_secret', '')) !== '') {
            return 'env';
        }

        return 'none';
    }

    public function isOAuthConfigured(): bool
    {
        return $this->clientId() !== '' && $this->clientSecret() !== '';
    }

    public function buildOAuthUrl(string $redirectUri, string $state): string
    {
        $params = http_build_query([
            'client_id' => $this->clientId(),
            'redirect_uri' => $redirectUri,
            'response_type' => 'code',
            'scope' => 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
            'access_type' => 'offline',
            'prompt' => 'consent',
            'state' => $state,
        ]);

        return 'https://accounts.google.com/o/oauth2/v2/auth?'.$params;
    }

    /**
     * Exchange Google OAuth code for tokens + user's YouTube channel metadata.
     *
     * @return array{ok: bool, channel: array<string, mixed>|null, error: string|null}
     */
    public function exchangeCodeForChannel(string $code, string $redirectUri): array
    {
        if (! $this->isOAuthConfigured()) {
            return ['ok' => false, 'channel' => null, 'error' => 'YouTube / Google Client ID ও Secret কনফিগার করা হয়নি।'];
        }

        try {
            $tokenResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(18)
                ->asForm()
                ->post('https://oauth2.googleapis.com/token', [
                    'code' => $code,
                    'client_id' => $this->clientId(),
                    'client_secret' => $this->clientSecret(),
                    'redirect_uri' => $redirectUri,
                    'grant_type' => 'authorization_code',
                ]);

            if (! $tokenResp->successful() || ! $tokenResp->json('access_token')) {
                return [
                    'ok' => false,
                    'channel' => null,
                    'error' => 'Google Token ত্রুটি: '.(string) ($tokenResp->json('error_description') ?: $tokenResp->json('error') ?: 'HTTP '.$tokenResp->status()),
                ];
            }

            $accessToken = (string) $tokenResp->json('access_token');
            $refreshToken = (string) ($tokenResp->json('refresh_token') ?: '');
            $expiresIn = (int) ($tokenResp->json('expires_in') ?: 3600);

            $chResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($accessToken)
                ->timeout(15)
                ->get('https://www.googleapis.com/youtube/v3/channels', [
                    'part' => 'snippet',
                    'mine' => 'true',
                ]);

            $items = $chResp->json('items', []);
            if (! $chResp->successful() || empty($items) || ! is_array($items)) {
                return [
                    'ok' => false,
                    'channel' => null,
                    'error' => 'এই Google অ্যাকাউন্টে কোনো YouTube চ্যানেল পাওয়া যায়নি (YouTube Data API v3 চালু আছে কিনা যাচাই করুন)।',
                ];
            }

            $ch = $items[0];
            $snippet = $ch['snippet'] ?? [];

            return [
                'ok' => true,
                'channel' => [
                    'account_id' => (string) ($ch['id'] ?? ''),
                    'account_name' => (string) ($snippet['title'] ?? 'YouTube Channel'),
                    'username' => (string) ($snippet['customUrl'] ?? ''),
                    'avatar_url' => (string) ($snippet['thumbnails']['default']['url'] ?? ''),
                    'access_token' => $accessToken,
                    'refresh_token' => $refreshToken,
                    'expires_at' => now()->addSeconds(max(300, $expiresIn - 120)),
                ],
                'error' => null,
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'channel' => null, 'error' => 'YouTube OAuth সংযোগ ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Ensure a valid, fresh YouTube OAuth access token using the saved refresh_token when expired.
     */
    public function getFreshAccessToken(SocialAccount $account): ?string
    {
        $current = (string) $account->access_token;
        if ($current !== '' && (! $account->token_expires_at || $account->token_expires_at->isFuture())) {
            return $current;
        }

        $meta = is_array($account->meta) ? $account->meta : [];
        $refresh = trim((string) ($meta['refresh_token'] ?? ''));
        if ($refresh === '' || ! $this->isOAuthConfigured()) {
            return $current !== '' ? $current : null;
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(15)
                ->asForm()
                ->post('https://oauth2.googleapis.com/token', [
                    'client_id' => $this->clientId(),
                    'client_secret' => $this->clientSecret(),
                    'refresh_token' => $refresh,
                    'grant_type' => 'refresh_token',
                ]);

            if ($resp->successful() && $resp->json('access_token')) {
                $newToken = (string) $resp->json('access_token');
                $expiresIn = (int) ($resp->json('expires_in') ?: 3600);
                $account->update([
                    'access_token' => $newToken,
                    'token_expires_at' => now()->addSeconds(max(300, $expiresIn - 120)),
                    'token_status' => 'active',
                    'last_error' => null,
                ]);

                return $newToken;
            }
        } catch (\Throwable) {
        }

        return $current !== '' ? $current : null;
    }

    /**
     * Upload a vertical MP4 Short to YouTube using YouTube Data API v3 Resumable Upload.
     *
     * @param  list<string>  $tags
     * @return array{ok: bool, post_id: string|null, permalink: string|null, message: string}
     */
    public function uploadShort(
        SocialAccount $account,
        string $videoAbsolutePath,
        string $title,
        string $description = '',
        array $tags = ['Shorts', 'ATRBD', 'BangladeshNews'],
        ?string $privacy = null
    ): array {
        if (! is_file($videoAbsolutePath) || ! is_readable($videoAbsolutePath)) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'YouTube Shorts আপলোডের জন্য MP4 ভিডিও ফাইল পাওয়া যায়নি।'];
        }

        $accessToken = $this->getFreshAccessToken($account);
        if (! $accessToken) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'YouTube টোকেন মেয়াদোত্তীর্ণ—চ্যানেলটি আবার কানেক্ট করুন।'];
        }

        $privacyStatus = $privacy ?: (string) PlatformSetting::get('youtube_default_privacy', 'public');
        if (! in_array($privacyStatus, ['public', 'unlisted', 'private'], true)) {
            $privacyStatus = 'public';
        }

        $cleanTitle = mb_substr(trim($title), 0, 90);
        if (! str_contains(strtolower($cleanTitle), '#shorts')) {
            $cleanTitle = trim($cleanTitle).' #Shorts';
        }

        $bytes = file_get_contents($videoAbsolutePath);
        if (! is_string($bytes) || strlen($bytes) < 512) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'ভিডিও ফাইলটি খালি বা ত্রুটিপূর্ণ।'];
        }

        try {
            // Step 1: Initiate resumable upload session
            $initResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($accessToken)
                ->withHeaders([
                    'X-Upload-Content-Length' => (string) strlen($bytes),
                    'X-Upload-Content-Type' => 'video/mp4',
                ])
                ->timeout(25)
                ->post('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', [
                    'snippet' => [
                        'title' => $cleanTitle,
                        'description' => mb_substr($description, 0, 4800),
                        'tags' => array_slice($tags, 0, 15),
                        'categoryId' => '25', // News & Politics
                    ],
                    'status' => [
                        'privacyStatus' => $privacyStatus,
                        'selfDeclaredMadeForKids' => false,
                    ],
                ]);

            $uploadUrl = (string) ($initResp->header('Location') ?: '');
            if (! $initResp->successful() || $uploadUrl === '') {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'YouTube আপলোড সেশন ব্যর্থ: '.(string) ($initResp->json('error.message') ?: 'HTTP '.$initResp->status()),
                ];
            }

            // Step 2: Upload MP4 video bytes
            $putResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($accessToken)
                ->withHeaders([
                    'Content-Length' => (string) strlen($bytes),
                    'Content-Type' => 'video/mp4',
                ])
                ->timeout(150)
                ->withBody($bytes, 'video/mp4')
                ->put($uploadUrl);

            $videoId = (string) ($putResp->json('id') ?: '');
            if (! $putResp->successful() || $videoId === '') {
                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'YouTube ভিডিও আপলোড ব্যর্থ: '.(string) ($putResp->json('error.message') ?: 'HTTP '.$putResp->status()),
                ];
            }

            return [
                'ok' => true,
                'post_id' => $videoId,
                'permalink' => "https://www.youtube.com/shorts/{$videoId}",
                'message' => 'YouTube Shorts সফলভাবে আপলোড হয়েছে!',
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'YouTube API ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Extract YouTube Video ID, title & HD thumbnail from any YouTube URL (for News Card Maker / Voice Studio).
     *
     * @return array{ok: bool, video_id: string|null, title: string, thumbnail_url: string|null, author: string}
     */
    public function extractVideoInfo(string $url): array
    {
        if (! preg_match('~(?:youtube\.com/(?:watch\?v=|shorts/|live/|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})~i', $url, $m)) {
            return ['ok' => false, 'video_id' => null, 'title' => '', 'thumbnail_url' => null, 'author' => ''];
        }

        $videoId = $m[1];
        $thumb = "https://i.ytimg.com/vi/{$videoId}/maxresdefault.jpg";
        $title = '';
        $author = '';

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(8)
                ->get('https://www.youtube.com/oembed', [
                    'url' => "https://www.youtube.com/watch?v={$videoId}",
                    'format' => 'json',
                ]);
            if ($resp->successful()) {
                $title = (string) ($resp->json('title') ?: '');
                $author = (string) ($resp->json('author_name') ?: '');
                $thumb = (string) ($resp->json('thumbnail_url') ?: $thumb);
            }
        } catch (\Throwable) {
        }

        return [
            'ok' => true,
            'video_id' => $videoId,
            'title' => $title,
            'thumbnail_url' => $thumb,
            'author' => $author,
        ];
    }
}
