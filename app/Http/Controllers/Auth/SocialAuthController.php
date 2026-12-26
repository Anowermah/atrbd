<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\LoginHistory;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\AdminMailService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;

class SocialAuthController extends Controller
{
    /**
     * Redirect the user to Google OAuth 2.0 login.
     */
    public function redirectToGoogle(Request $request): RedirectResponse
    {
        if (! (bool) PlatformSetting::get('google_login_enabled', true)) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google লগইন বর্তমানে বন্ধ রাখা হয়েছে।',
            ]);
        }

        $this->captureContext($request);

        $cfg = $this->resolveGoogleConfig();
        if ($cfg['client_id'] === '' || $cfg['client_secret'] === '') {
            return redirect()->route('login')->withErrors([
                'email' => 'Google লগইন এখনো কনফিগার করা হয়নি। Super Admin Settings থেকে Google Client ID ও Secret যুক্ত করুন অথবা .env ফাইলে সেট করুন।',
            ]);
        }

        $request->session()->put('google_oauth_redirect', $cfg['redirect']);

        config([
            'services.google.client_id' => $cfg['client_id'],
            'services.google.client_secret' => $cfg['client_secret'],
            'services.google.redirect' => $cfg['redirect'],
        ]);

        if (class_exists(Socialite::class)) {
            try {
                return Socialite::driver('google')->redirect();
            } catch (\Throwable $e) {
                Log::warning('Socialite Google redirect fallback: '.$e->getMessage());
            }
        }

        $state = Str::random(40);
        $request->session()->put('google_oauth_state', $state);

        $query = http_build_query([
            'client_id' => $cfg['client_id'],
            'redirect_uri' => $cfg['redirect'],
            'response_type' => 'code',
            'scope' => 'openid profile email',
            'state' => $state,
            'access_type' => 'online',
            'prompt' => 'select_account',
        ]);

        return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.$query);
    }

    /**
     * Handle Google OAuth 2.0 callback and authenticate the user.
     */
    public function handleGoogleCallback(Request $request): RedirectResponse
    {
        if (! (bool) PlatformSetting::get('google_login_enabled', true)) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google লগইন বর্তমানে বন্ধ রাখা হয়েছে।',
            ]);
        }

        try {
            $cfg = $this->resolveGoogleConfig();
            $redirect = (string) ($request->session()->pull('google_oauth_redirect') ?: $cfg['redirect']);

            config([
                'services.google.client_id' => $cfg['client_id'],
                'services.google.client_secret' => $cfg['client_secret'],
                'services.google.redirect' => $redirect,
            ]);

            $googleId = null;
            $googleEmail = null;
            $googleName = null;
            $googleAvatar = null;

            if (class_exists(Socialite::class)) {
                try {
                    $googleUser = Socialite::driver('google')->user();
                    if ($googleUser && ! empty($googleUser->getEmail())) {
                        $googleId = (string) $googleUser->getId();
                        $googleEmail = (string) $googleUser->getEmail();
                        $googleName = (string) ($googleUser->getName() ?? $googleUser->getNickname() ?? 'Google User');
                        $googleAvatar = $googleUser->getAvatar();
                    }
                } catch (\Throwable $socialiteEx) {
                    Log::warning('Socialite Google callback fallback: '.$socialiteEx->getMessage());
                }
            }

            if (empty($googleEmail)) {
                $expectedState = (string) ($request->session()->pull('google_oauth_state') ?? $request->session()->pull('state') ?? '');
                $providedState = (string) $request->query('state', '');
                if ($expectedState === '' || $providedState === '' || ! hash_equals($expectedState, $providedState)) {
                    return redirect()->route('login')->withErrors([
                        'email' => 'নিরাপত্তা যাচাই (OAuth state) ব্যর্থ হয়েছে। অনুগ্রহ করে আবার Google দিয়ে চেষ্টা করুন।',
                    ]);
                }

                $code = (string) $request->query('code', '');
                if ($code === '') {
                    $errorDesc = (string) ($request->query('error_description') ?? $request->query('error') ?? 'Google অনুমোদন বাতিল করা হয়েছে।');

                    return redirect()->route('login')->withErrors([
                        'email' => 'Google লগইন সম্পন্ন হয়নি: '.$errorDesc,
                    ]);
                }

                $tokenResponse = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(15)
                    ->asForm()
                    ->post('https://oauth2.googleapis.com/token', [
                        'client_id' => $cfg['client_id'],
                        'client_secret' => $cfg['client_secret'],
                        'code' => $code,
                        'grant_type' => 'authorization_code',
                        'redirect_uri' => $redirect,
                    ]);

                if ($tokenResponse->failed() || empty($tokenResponse->json('access_token'))) {
                    $errorMsg = (string) ($tokenResponse->json('error_description') ?? $tokenResponse->json('error') ?? 'Token exchange failed');

                    return redirect()->route('login')->withErrors([
                        'email' => 'Google অথেনটিকেশন ত্রুটি: '.$errorMsg,
                    ]);
                }

                $userInfoResponse = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(15)
                    ->withToken((string) $tokenResponse->json('access_token'))
                    ->get('https://www.googleapis.com/oauth2/v3/userinfo');

                if ($userInfoResponse->failed()) {
                    return redirect()->route('login')->withErrors([
                        'email' => 'Google থেকে প্রোফাইল তথ্য আনা যায়নি।',
                    ]);
                }

                $googleData = $userInfoResponse->json() ?? [];
                $googleId = (string) ($googleData['sub'] ?? '');
                $googleEmail = (string) ($googleData['email'] ?? '');
                $googleName = (string) ($googleData['name'] ?? $googleData['given_name'] ?? 'Google User');
                $googleAvatar = $googleData['picture'] ?? null;
            }

            if (empty($googleEmail)) {
                return redirect()->route('login')->withErrors([
                    'email' => 'আপনার Google অ্যাকাউন্ট থেকে ইমেইল পাওয়া যায়নি।',
                ]);
            }

            $result = $this->completeSocialLogin(
                $request,
                'google',
                (string) $googleId,
                strtolower(trim((string) $googleEmail)),
                (string) ($googleName ?: 'Google User'),
                $googleAvatar ? (string) $googleAvatar : null
            );

            if ($result['blocked']) {
                return redirect()->route('login')->withErrors([
                    'email' => 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।',
                ]);
            }

            return redirect()
                ->intended(route('dashboard', absolute: false))
                ->withCookie(cookie()->forget('atrbd_onetap_cooldown'));
        } catch (\Throwable $e) {
            Log::error('Google Social Login Error', [
                'message' => $e->getMessage(),
            ]);

            return redirect()->route('login')->withErrors([
                'email' => 'Google লগইন ব্যর্থ হয়েছে বা বাতিল করা হয়েছে। ('.Str::limit($e->getMessage(), 120).')',
            ]);
        }
    }

    /**
     * Verify Google One Tap / Auto Sign-In ID token and establish session seamlessly.
     */
    public function handleGoogleOneTap(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('google_login_enabled', true) || ! (bool) PlatformSetting::get('google_one_tap_enabled', true)) {
            return response()->json([
                'success' => false,
                'message' => 'Google One Tap অটো-লগইন বর্তমানে বন্ধ রয়েছে।',
            ], 403);
        }

        $validated = $request->validate([
            'credential' => ['required', 'string', 'min:20', 'max:4096'],
            'redirect' => ['nullable', 'string', 'max:255'],
            'ref' => ['nullable', 'string', 'max:60'],
        ]);

        $cfg = $this->resolveGoogleConfig();
        if ($cfg['client_id'] === '') {
            return response()->json([
                'success' => false,
                'message' => 'Google Client ID সেট করা নেই।',
            ], 422);
        }

        try {
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->timeout(10)
                ->get('https://oauth2.googleapis.com/tokeninfo', [
                    'id_token' => $validated['credential'],
                ]);

            if (! $resp->successful()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Google টোকেন যাচাই করা যায়নি।',
                ], 422);
            }

            $payload = $resp->json() ?? [];
            $aud = trim((string) ($payload['aud'] ?? ''));
            $iss = trim((string) ($payload['iss'] ?? ''));
            $exp = (int) ($payload['exp'] ?? 0);
            $emailVerified = filter_var($payload['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
            $email = strtolower(trim((string) ($payload['email'] ?? '')));
            $sub = trim((string) ($payload['sub'] ?? ''));

            if (
                $aud === '' ||
                ! hash_equals($cfg['client_id'], $aud) ||
                ! in_array($iss, ['accounts.google.com', 'https://accounts.google.com'], true) ||
                $exp <= time() ||
                ! $emailVerified ||
                $email === '' ||
                $sub === ''
            ) {
                return response()->json([
                    'success' => false,
                    'message' => 'অবৈধ বা মেয়াদোত্তীর্ণ Google One Tap টোকেন।',
                ], 422);
            }

            if (! empty($validated['redirect'])) {
                $intended = trim($validated['redirect']);
                if (str_starts_with($intended, '/') && ! str_starts_with($intended, '//')) {
                    redirect()->setIntendedUrl($intended);
                }
            }

            if (! empty($validated['ref'])) {
                $request->session()->put('ff_ref', trim($validated['ref']));
            }

            $result = $this->completeSocialLogin(
                $request,
                'google',
                $sub,
                $email,
                (string) ($payload['name'] ?? $payload['given_name'] ?? 'Google User'),
                isset($payload['picture']) ? (string) $payload['picture'] : null
            );

            if ($result['blocked']) {
                return response()->json([
                    'success' => false,
                    'message' => 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে।',
                ], 403);
            }

            $targetUrl = redirect()->intended(route('dashboard', absolute: false))->getTargetUrl();

            return response()->json([
                'success' => true,
                'redirect_url' => $targetUrl,
                'user' => [
                    'id' => $result['user']->id,
                    'name' => $result['user']->name,
                ],
            ])->withCookie(cookie()->forget('atrbd_onetap_cooldown'));
        } catch (\Throwable $e) {
            Log::warning('Google One Tap verification error: '.$e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Google One Tap লগইন সম্পন্ন করা যায়নি।',
            ], 422);
        }
    }

    /**
     * Redirect the user to Facebook OAuth 2.0 dialog.
     */
    public function redirectToFacebook(Request $request): RedirectResponse
    {
        if (! (bool) PlatformSetting::get('facebook_login_enabled', true)) {
            return redirect()->route('login')->withErrors([
                'email' => 'Facebook লগইন বর্তমানে বন্ধ রাখা হয়েছে।',
            ]);
        }

        $this->captureContext($request);

        $cfg = $this->resolveFacebookConfig();
        if ($cfg['client_id'] === '' || $cfg['client_secret'] === '') {
            return redirect()->route('login')->withErrors([
                'email' => 'Facebook লগইন এখনো কনফিগার করা হয়নি। Super Admin Settings থেকে Facebook App ID ও Secret যুক্ত করুন।',
            ]);
        }

        $request->session()->put('facebook_oauth_redirect', $cfg['redirect']);

        config([
            'services.facebook.client_id' => $cfg['client_id'],
            'services.facebook.client_secret' => $cfg['client_secret'],
            'services.facebook.redirect' => $cfg['redirect'],
        ]);

        if (class_exists(Socialite::class)) {
            try {
                return Socialite::driver('facebook')
                    ->scopes(['email', 'public_profile'])
                    ->redirect();
            } catch (\Throwable $e) {
                Log::warning('Socialite Facebook redirect fallback: '.$e->getMessage());
            }
        }

        $state = Str::random(40);
        $request->session()->put('facebook_oauth_state', $state);
        $graphVersion = $this->resolveGraphVersion();

        $query = http_build_query([
            'client_id' => $cfg['client_id'],
            'redirect_uri' => $cfg['redirect'],
            'state' => $state,
            'scope' => 'email,public_profile',
            'response_type' => 'code',
        ]);

        return redirect()->away("https://www.facebook.com/{$graphVersion}/dialog/oauth?{$query}");
    }

    /**
     * Handle Facebook OAuth 2.0 callback and authenticate the user.
     */
    public function handleFacebookCallback(Request $request): RedirectResponse
    {
        if (! (bool) PlatformSetting::get('facebook_login_enabled', true)) {
            return redirect()->route('login')->withErrors([
                'email' => 'Facebook লগইন বর্তমানে বন্ধ রাখা হয়েছে।',
            ]);
        }

        try {
            $cfg = $this->resolveFacebookConfig();
            $redirect = (string) ($request->session()->pull('facebook_oauth_redirect') ?: $cfg['redirect']);
            $graphVersion = $this->resolveGraphVersion();

            config([
                'services.facebook.client_id' => $cfg['client_id'],
                'services.facebook.client_secret' => $cfg['client_secret'],
                'services.facebook.redirect' => $redirect,
            ]);

            $fbId = null;
            $fbEmail = null;
            $fbName = null;
            $fbAvatar = null;

            if (class_exists(Socialite::class)) {
                try {
                    $fbUser = Socialite::driver('facebook')->user();
                    if ($fbUser) {
                        $fbId = (string) $fbUser->getId();
                        $fbEmail = $fbUser->getEmail() ? (string) $fbUser->getEmail() : null;
                        $fbName = (string) ($fbUser->getName() ?? $fbUser->getNickname() ?? 'Facebook User');
                        $fbAvatar = $fbUser->getAvatar();
                    }
                } catch (\Throwable $socialiteEx) {
                    Log::warning('Socialite Facebook callback fallback: '.$socialiteEx->getMessage());
                }
            }

            if (empty($fbId)) {
                $expectedState = (string) ($request->session()->pull('facebook_oauth_state') ?? $request->session()->pull('state') ?? '');
                $providedState = (string) $request->query('state', '');
                if ($expectedState === '' || $providedState === '' || ! hash_equals($expectedState, $providedState)) {
                    return redirect()->route('login')->withErrors([
                        'email' => 'নিরাপত্তা যাচাই (OAuth state) ব্যর্থ হয়েছে। অনুগ্রহ করে আবার Facebook দিয়ে চেষ্টা করুন।',
                    ]);
                }

                $code = (string) $request->query('code', '');
                if ($code === '') {
                    $errorDesc = (string) ($request->query('error_description') ?? $request->query('error_message') ?? $request->query('error') ?? 'Facebook অনুমোদন বাতিল করা হয়েছে।');

                    return redirect()->route('login')->withErrors([
                        'email' => 'Facebook লগইন সম্পন্ন হয়নি: '.$errorDesc,
                    ]);
                }

                $tokenResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(15)
                    ->get("https://graph.facebook.com/{$graphVersion}/oauth/access_token", [
                        'client_id' => $cfg['client_id'],
                        'client_secret' => $cfg['client_secret'],
                        'redirect_uri' => $redirect,
                        'code' => $code,
                    ]);

                if ($tokenResp->failed() || empty($tokenResp->json('access_token'))) {
                    $errorMsg = (string) ($tokenResp->json('error.message') ?? 'Token exchange failed');

                    return redirect()->route('login')->withErrors([
                        'email' => 'Facebook অথেনটিকেশন ত্রুটি: '.$errorMsg,
                    ]);
                }

                $profileResp = Http::withOptions(['force_ip_resolve' => 'v4'])
                    ->timeout(15)
                    ->get("https://graph.facebook.com/{$graphVersion}/me", [
                        'fields' => 'id,name,email,picture.type(large)',
                        'access_token' => (string) $tokenResp->json('access_token'),
                    ]);

                if ($profileResp->failed()) {
                    return redirect()->route('login')->withErrors([
                        'email' => 'Facebook থেকে প্রোফাইল তথ্য আনা যায়নি।',
                    ]);
                }

                $fbData = $profileResp->json() ?? [];
                $fbId = (string) ($fbData['id'] ?? '');
                $fbEmail = isset($fbData['email']) ? (string) $fbData['email'] : null;
                $fbName = (string) ($fbData['name'] ?? 'Facebook User');
                $fbAvatar = $fbData['picture']['data']['url'] ?? null;
            }

            if (empty($fbId)) {
                return redirect()->route('login')->withErrors([
                    'email' => 'Facebook অ্যাকাউন্ট আইডি পাওয়া যায়নি।',
                ]);
            }

            // Look up by existing facebook_id first, even if Facebook omitted email
            $existingByFbId = Schema::hasColumn('users', 'facebook_id')
                ? User::where('facebook_id', $fbId)->first()
                : null;

            $cleanEmail = strtolower(trim((string) $fbEmail));
            if ($cleanEmail === '' && ! $existingByFbId) {
                return redirect()->route('register')->withErrors([
                    'email' => 'আপনার Facebook অ্যাকাউন্টে ইমেইল শেয়ার করা নেই। অনুগ্রহ করে Facebook-এ ইমেইল অনুমতি দিন অথবা ফ্রি ইমেইল/Google দিয়ে রেজিস্ট্রেশন করুন।',
                ]);
            }

            $result = $this->completeSocialLogin(
                $request,
                'facebook',
                $fbId,
                $cleanEmail !== '' ? $cleanEmail : (string) $existingByFbId->email,
                (string) ($fbName ?: 'Facebook User'),
                $fbAvatar ? (string) $fbAvatar : null
            );

            if ($result['blocked']) {
                return redirect()->route('login')->withErrors([
                    'email' => 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।',
                ]);
            }

            return redirect()
                ->intended(route('dashboard', absolute: false))
                ->withCookie(cookie()->forget('atrbd_onetap_cooldown'));
        } catch (\Throwable $e) {
            Log::error('Facebook Social Login Error', [
                'message' => $e->getMessage(),
            ]);

            return redirect()->route('login')->withErrors([
                'email' => 'Facebook লগইন ব্যর্থ হয়েছে বা বাতিল করা হয়েছে। ('.Str::limit($e->getMessage(), 120).')',
            ]);
        }
    }

    /**
     * Find or register a user from verified social identity, preserve referral/login history, and authenticate.
     *
     * @return array{blocked: bool, user: ?User}
     */
    private function completeSocialLogin(
        Request $request,
        string $provider,
        string $providerId,
        string $email,
        string $name,
        ?string $avatarUrl
    ): array {
        $idColumn = $provider === 'facebook' ? 'facebook_id' : 'google_id';
        $hasProviderColumn = Schema::hasColumn('users', $idColumn);

        $user = User::query()
            ->where(function ($query) use ($hasProviderColumn, $idColumn, $providerId, $email): void {
                if ($hasProviderColumn && $providerId !== '') {
                    $query->where($idColumn, $providerId)
                        ->orWhere('email', $email);
                } else {
                    $query->where('email', $email);
                }
            })
            ->first();

        if ($user) {
            if ($user->status === 'suspended') {
                return ['blocked' => true, 'user' => null];
            }

            if ($hasProviderColumn && empty($user->{$idColumn}) && $providerId !== '') {
                $user->{$idColumn} = $providerId;
            }
            if (empty($user->avatar_url) && ! empty($avatarUrl)) {
                $user->avatar_url = $avatarUrl;
            }
            if (empty($user->email_verified_at)) {
                $user->email_verified_at = now();
            }
            $user->save();
        } else {
            $nameSlug = Str::slug($name ?: explode('@', $email)[0], '_');
            $candidate = $nameSlug ?: 'user';
            $username = $candidate;
            $counter = 1;
            while (User::where('username', $username)->exists()) {
                $username = $candidate.'_'.$counter++;
            }

            $userData = [
                'name' => $name,
                'username' => $username,
                'email' => $email,
                'avatar_url' => $avatarUrl,
                'password' => Hash::make(Str::random(32)),
                'role' => 'user',
                'status' => 'active',
            ];

            if ($hasProviderColumn && $providerId !== '') {
                $userData[$idColumn] = $providerId;
            }

            $refCode = trim((string) ($request->cookie('ff_ref', '') ?: session('ff_ref', '')));
            if ($refCode !== '' && Schema::hasColumn('users', 'referred_by_id')) {
                $referrer = User::where('referral_code', $refCode)->first();
                if ($referrer) {
                    $userData['referred_by_id'] = $referrer->id;
                }
            }

            $user = User::create($userData);
            $user->forceFill(['email_verified_at' => now()])->save();
            if (Schema::hasColumn('users', 'referral_code')) {
                $user->ensureReferralCode();
            }
            if (Schema::hasTable('user_notifications')) {
                UserNotification::notifyUser(
                    $user->id,
                    'এটিআর বিডি-তে স্বাগতম!',
                    'আপনার অ্যাকাউন্ট তৈরি হয়েছে। ৫ দিন ফ্রি বিজনেস ট্রায়াল ও ৫টি ফ্রি নিউজ কার্ড উপভোগ করুন।',
                    'success',
                    '/dashboard'
                );
            }

            event(new Registered($user));

            AdminMailService::notifyEvent(
                settingKey: 'auto_email_welcome',
                user: $user,
                subject: 'ATRBD-তে আপনাকে স্বাগতম!',
                body: "আপনার ATRBD (atrbd.com) অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!\n\nএখন আপনি ফটো ফ্রেম, ডেইলি নিউজ কার্ড, পোস্টার ও ক্রিয়েটর স্টুডিও ব্যবহার করতে পারবেন। সাথে পাচ্ছেন ৫ দিন ফ্রি বিজনেস ট্রায়াল ও ৫টি ফ্রি নিউজ কার্ড।",
                actionText: 'ড্যাশবোর্ডে যান',
                actionUrl: url('/dashboard'),
            );
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        if (Schema::hasTable('login_histories')) {
            LoginHistory::recordForUser($user->id, $request->ip(), $request->userAgent());
        }

        return ['blocked' => false, 'user' => $user];
    }

    private function captureContext(Request $request): void
    {
        $intended = trim((string) $request->query('redirect', ''));
        if ($intended !== '' && str_starts_with($intended, '/') && ! str_starts_with($intended, '//')) {
            redirect()->setIntendedUrl($intended);
        }

        $ref = trim((string) $request->query('ref', ''));
        if ($ref !== '') {
            $request->session()->put('ff_ref', $ref);
        }
    }

    /**
     * @return array{client_id: string, client_secret: string, redirect: string}
     */
    private function resolveGoogleConfig(): array
    {
        $clientId = trim((string) PlatformSetting::get('google_client_id', ''))
            ?: trim((string) config('services.google.client_id', ''));
        $clientSecret = trim((string) PlatformSetting::get('google_client_secret', ''))
            ?: trim((string) config('services.google.client_secret', ''));

        $explicitRedirect = trim((string) config('services.google.explicit_redirect', ''));
        $redirect = $explicitRedirect !== '' ? $explicitRedirect : route('auth.google.callback');

        return [
            'client_id' => $clientId,
            'client_secret' => $clientSecret,
            'redirect' => $redirect,
        ];
    }

    /**
     * @return array{client_id: string, client_secret: string, redirect: string}
     */
    private function resolveFacebookConfig(): array
    {
        $clientId = trim((string) PlatformSetting::get('facebook_app_id', ''))
            ?: trim((string) PlatformSetting::get('meta_app_id', ''))
            ?: trim((string) config('services.facebook.client_id', ''));

        $clientSecret = trim((string) PlatformSetting::get('facebook_app_secret', ''))
            ?: trim((string) PlatformSetting::get('meta_app_secret', ''))
            ?: trim((string) config('services.facebook.client_secret', ''));

        $explicitRedirect = trim((string) config('services.facebook.explicit_redirect', ''));
        $redirect = $explicitRedirect !== '' ? $explicitRedirect : route('auth.facebook.callback');

        return [
            'client_id' => $clientId,
            'client_secret' => $clientSecret,
            'redirect' => $redirect,
        ];
    }

    private function resolveGraphVersion(): string
    {
        $v = trim((string) PlatformSetting::get('meta_graph_version', 'v21.0'));

        return preg_match('/^v\d+\.\d+$/', $v) ? $v : 'v21.0';
    }
}
