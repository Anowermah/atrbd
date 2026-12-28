<?php

namespace App\Services;

use App\Models\PlatformSetting;
use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

class LinkedInService
{
    public function clientId(): string
    {
        $db = trim((string) PlatformSetting::get('linkedin_client_id', ''));
        if ($db !== '') {
            return $db;
        }

        return trim((string) config('services.linkedin.client_id', ''));
    }

    public function clientSecret(): string
    {
        $db = trim((string) PlatformSetting::get('linkedin_client_secret', ''));
        if ($db !== '') {
            return $db;
        }

        return trim((string) config('services.linkedin.client_secret', ''));
    }

    public function isOAuthConfigured(): bool
    {
        return $this->clientId() !== '' && $this->clientSecret() !== '';
    }

    public function buildOAuthUrl(string $redirectUri, string $state, bool $includeOrgScope = false): string
    {
        $scopes = ['openid', 'profile', 'email', 'w_member_social'];
        if ($includeOrgScope) {
            $scopes[] = 'w_organization_social';
        }

        $params = http_build_query([
            'response_type' => 'code',
            'client_id' => $this->clientId(),
            'redirect_uri' => $redirectUri,
            'state' => $state,
            'scope' => implode(' ', $scopes),
        ]);

        return 'https://www.linkedin.com/oauth/v2/authorization?'.$params;
    }

    /**
     * Exchange LinkedIn OAuth authorization code for token and profile metadata.
     *
     * @return array{ok: bool, profile: array<string, mixed>|null, error: string|null}
     */
    public function exchangeCodeForProfile(string $code, string $redirectUri): array
    {
        if (! $this->isOAuthConfigured()) {
            return ['ok' => false, 'profile' => null, 'error' => 'LinkedIn Client ID ও Client Secret কনফিগার করা হয়নি।'];
        }

        try {
            $tokenResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(18)
                ->asForm()
                ->post('https://www.linkedin.com/oauth/v2/accessToken', [
                    'grant_type' => 'authorization_code',
                    'code' => $code,
                    'redirect_uri' => $redirectUri,
                    'client_id' => $this->clientId(),
                    'client_secret' => $this->clientSecret(),
                ]);

            if (! $tokenResp->successful() || ! $tokenResp->json('access_token')) {
                return [
                    'ok' => false,
                    'profile' => null,
                    'error' => 'LinkedIn Token ত্রুটি: '.(string) ($tokenResp->json('error_description') ?: $tokenResp->json('error') ?: 'HTTP '.$tokenResp->status()),
                ];
            }

            $accessToken = (string) $tokenResp->json('access_token');
            $expiresIn = (int) ($tokenResp->json('expires_in') ?: 5184000);

            $meResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($accessToken)
                ->timeout(15)
                ->get('https://api.linkedin.com/v2/userinfo');

            $sub = trim((string) $meResp->json('sub', ''));
            if (! $meResp->successful() || $sub === '') {
                return [
                    'ok' => false,
                    'profile' => null,
                    'error' => 'LinkedIn প্রোফাইল তথ্য পাওয়া যায়নি (Sign In with LinkedIn using OpenID Connect চালু আছে কিনা যাচাই করুন)।',
                ];
            }

            $name = trim((string) ($meResp->json('name') ?: $meResp->json('given_name') ?: 'LinkedIn Account'));
            $defaultOrg = trim((string) PlatformSetting::get('linkedin_default_org_urn', ''));
            $authorUrn = $this->isValidAuthorUrn($defaultOrg) ? $defaultOrg : 'urn:li:person:'.$sub;

            return [
                'ok' => true,
                'profile' => [
                    'account_id' => $sub,
                    'account_name' => $name,
                    'username' => (string) ($meResp->json('email') ?: ''),
                    'avatar_url' => (string) ($meResp->json('picture') ?: ''),
                    'access_token' => $accessToken,
                    'expires_at' => now()->addSeconds(max(3600, $expiresIn - 300)),
                    'author_urn' => $authorUrn,
                ],
                'error' => null,
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'profile' => null, 'error' => 'LinkedIn OAuth ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Publish text or image+text post to LinkedIn via REST Posts API.
     *
     * @return array{ok: bool, post_id: string|null, permalink: string|null, message: string}
     */
    public function publishPost(SocialAccount $account, string $text, ?string $localImagePath = null): array
    {
        $token = trim((string) $account->access_token);
        if ($token === '') {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'LinkedIn অ্যাক্সেস টোকেন পাওয়া যায়নি।'];
        }

        $configuredOrg = trim((string) PlatformSetting::get('linkedin_default_org_urn', ''));
        $metaAuthor = trim((string) ($account->meta['author_urn'] ?? ''));
        $authorUrn = $this->isValidAuthorUrn($metaAuthor)
            ? $metaAuthor
            : ($this->isValidAuthorUrn($configuredOrg) ? $configuredOrg : 'urn:li:person:'.$account->account_id);

        $headers = [
            'LinkedIn-Version' => '202405',
            'X-Restli-Protocol-Version' => '2.0.0',
        ];

        $imageUrn = null;
        if ($localImagePath && is_file($localImagePath)) {
            $uploadRes = $this->uploadImage($token, $authorUrn, $localImagePath, $headers);
            if ($uploadRes['ok']) {
                $imageUrn = $uploadRes['image_urn'];
            } else {
                return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => $uploadRes['error'] ?: 'LinkedIn ইমেজ আপলোড ব্যর্থ।'];
            }
        }

        $payload = [
            'author' => $authorUrn,
            'commentary' => mb_substr(trim($text), 0, 2900),
            'visibility' => 'PUBLIC',
            'distribution' => [
                'feedDistribution' => 'MAIN_FEED',
                'targetEntities' => [],
                'thirdPartyDistributionChannels' => [],
            ],
            'lifecycleState' => 'PUBLISHED',
            'isReshareDisabledByAuthor' => false,
        ];

        if ($imageUrn) {
            $payload['content'] = [
                'media' => [
                    'id' => $imageUrn,
                    'title' => 'ATRBD Promo',
                ],
            ];
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->withHeaders($headers)
                ->timeout(25)
                ->post('https://api.linkedin.com/rest/posts', $payload);

            if (! in_array($resp->status(), [200, 201], true)) {
                $err = (string) ($resp->json('message') ?: $resp->body() ?: 'HTTP '.$resp->status());

                return [
                    'ok' => false,
                    'post_id' => null,
                    'permalink' => null,
                    'message' => 'LinkedIn পোস্ট ব্যর্থ: '.mb_substr($err, 0, 220),
                ];
            }

            $postId = (string) ($resp->header('x-restli-id') ?: $resp->json('id') ?: '');
            $permalink = $postId !== '' ? 'https://www.linkedin.com/feed/update/'.$postId.'/' : null;

            return [
                'ok' => true,
                'post_id' => $postId !== '' ? $postId : null,
                'permalink' => $permalink,
                'message' => 'LinkedIn-এ সফলভাবে প্রকাশিত হয়েছে!',
            ];
        } catch (\Throwable $e) {
            return ['ok' => false, 'post_id' => null, 'permalink' => null, 'message' => 'LinkedIn নেটওয়ার্ক ত্রুটি: '.$e->getMessage()];
        }
    }

    /**
     * Initialize and upload image binary to LinkedIn Images API.
     *
     * @param  array<string, string>  $headers
     * @return array{ok: bool, image_urn: string|null, error: string|null}
     */
    private function uploadImage(string $token, string $ownerUrn, string $localPath, array $headers): array
    {
        try {
            $initResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->withHeaders($headers)
                ->timeout(20)
                ->post('https://api.linkedin.com/rest/images?action=initializeUpload', [
                    'initializeUploadRequest' => [
                        'owner' => $ownerUrn,
                    ],
                ]);

            $uploadUrl = (string) ($initResp->json('value.uploadUrl') ?: '');
            $imageUrn = (string) ($initResp->json('value.image') ?: '');
            if (! $initResp->successful() || $uploadUrl === '' || $imageUrn === '') {
                return [
                    'ok' => false,
                    'image_urn' => null,
                    'error' => 'LinkedIn ইমেজ ইনিশিয়ালাইজ ব্যর্থ: HTTP '.$initResp->status(),
                ];
            }

            $bytes = @file_get_contents($localPath);
            if ($bytes === false || $bytes === '') {
                return ['ok' => false, 'image_urn' => null, 'error' => 'লোকাল ইমেজ পড়া যায়নি।'];
            }

            $mime = str_ends_with(strtolower($localPath), '.png') ? 'image/png' : 'image/jpeg';
            $putResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withToken($token)
                ->withBody($bytes, $mime)
                ->timeout(30)
                ->put($uploadUrl);

            if (! $putResp->successful()) {
                return ['ok' => false, 'image_urn' => null, 'error' => 'LinkedIn ইমেজ বাইনারি আপলোড ব্যর্থ: HTTP '.$putResp->status()];
            }

            return ['ok' => true, 'image_urn' => $imageUrn, 'error' => null];
        } catch (\Throwable $e) {
            return ['ok' => false, 'image_urn' => null, 'error' => 'LinkedIn ইমেজ আপলোড ত্রুটি: '.$e->getMessage()];
        }
    }

    private function isValidAuthorUrn(string $urn): bool
    {
        return (bool) preg_match('/^urn:li:(person|organization):[A-Za-z0-9_-]+$/', $urn);
    }
}
