<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\DatabaseAutoHealService;
use App\Services\SmsService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class OtpLoginController extends Controller
{
    /**
     * Send a 6-digit passwordless login OTP to a Bangladeshi mobile number.
     */
    public function send(Request $request, SmsService $sms): JsonResponse
    {
        if (! (bool) PlatformSetting::get('enable_sms_otp_login', true)) {
            return response()->json([
                'ok' => false,
                'message' => 'মোবাইল OTP লগইন বর্তমানে সুপার অ্যাডমিন দ্বারা বন্ধ রাখা হয়েছে।',
            ], 403);
        }

        $phone = SmsService::normalizeLocalBdPhone((string) $request->input('phone', ''));
        if (! preg_match('/^01[3-9]\d{8}$/', $phone)) {
            return response()->json([
                'ok' => false,
                'message' => 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
            ], 422);
        }

        $cooldownKey = "otp_login_cd:{$phone}";
        if (Cache::has($cooldownKey)) {
            return response()->json([
                'ok' => false,
                'message' => 'অনুগ্রহ করে ৪৫ সেকেন্ড অপেক্ষা করে আবার OTP পাঠান।',
            ], 429);
        }

        $otp = (string) random_int(100000, 999999);
        $res = $sms->sendDetailed(
            $phone,
            "Your ATRBD login OTP is {$otp}. Valid for 5 minutes. Do not share this code."
        );

        if (! $res['ok']) {
            return response()->json([
                'ok' => false,
                'message' => 'SMS OTP পাঠানো যায়নি: '.$res['message'],
            ], 502);
        }

        Cache::put("otp_login:{$phone}", [
            'hash' => Hash::make($otp),
            'attempts' => 0,
        ], now()->addMinutes(5));
        Cache::put($cooldownKey, true, now()->addSeconds(45));

        $existingUser = User::where('phone', $phone)->exists();

        return response()->json([
            'ok' => true,
            'is_existing_user' => $existingUser,
            'message' => 'আপনার মোবাইলে ৬ ডিজিটের লগইন OTP পাঠানো হয়েছে (মেয়াদ ৫ মিনিট)।',
        ]);
    }

    /**
     * Verify 6-digit OTP and sign in (or auto-create a verified account for new mobile users).
     */
    public function verify(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('enable_sms_otp_login', true)) {
            return response()->json([
                'ok' => false,
                'message' => 'মোবাইল OTP লগইন বর্তমানে বন্ধ রাখা হয়েছে।',
            ], 403);
        }

        DatabaseAutoHealService::ensureExtendedSchema();

        $phone = SmsService::normalizeLocalBdPhone((string) $request->input('phone', ''));
        $otp = preg_replace('/\D+/', '', SmsService::toAsciiDigits((string) $request->input('otp', ''))) ?? '';
        $displayName = trim((string) $request->input('name', ''));

        if (! preg_match('/^01[3-9]\d{8}$/', $phone) || strlen($otp) !== 6) {
            return response()->json([
                'ok' => false,
                'message' => 'সঠিক মোবাইল নম্বর এবং ৬ ডিজিটের OTP কোড দিন।',
            ], 422);
        }

        $cacheKey = "otp_login:{$phone}";
        $record = Cache::get($cacheKey);
        if (! is_array($record) || empty($record['hash'])) {
            return response()->json([
                'ok' => false,
                'message' => 'OTP কোডটির মেয়াদ শেষ হয়ে গেছে বা পাওয়া যায়নি। নতুন OTP পাঠান।',
            ], 422);
        }

        $attempts = (int) ($record['attempts'] ?? 0);
        if ($attempts >= 5) {
            Cache::forget($cacheKey);

            return response()->json([
                'ok' => false,
                'message' => 'অতিরিক্ত ভুল চেষ্টার কারণে OTP বাতিল হয়েছে। নতুন কোড পাঠান।',
            ], 429);
        }

        if (! Hash::check($otp, (string) $record['hash'])) {
            $record['attempts'] = $attempts + 1;
            Cache::put($cacheKey, $record, now()->addMinutes(5));

            return response()->json([
                'ok' => false,
                'message' => 'OTP কোডটি সঠিক নয়। আবার যাচাই করে লিখুন।',
            ], 422);
        }

        Cache::forget($cacheKey);

        $user = User::where('phone', $phone)->first();

        if ($user) {
            if (($user->status ?? 'active') === 'suspended' || ($user->status ?? 'active') === 'banned') {
                return response()->json([
                    'ok' => false,
                    'message' => 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে। সাপোর্টে যোগাযোগ করুন।',
                ], 403);
            }
            if ($user->phone_verified_at === null) {
                $user->forceFill(['phone_verified_at' => now()])->save();
            }
        } else {
            $safeEmail = $phone.'@phone.atrbd.com';
            if (User::where('email', $safeEmail)->exists()) {
                $safeEmail = $phone.'.'.Str::lower(Str::random(4)).'@phone.atrbd.com';
            }

            $user = User::create([
                'name' => $displayName !== '' ? mb_substr($displayName, 0, 80) : ('ATRBD '.substr($phone, -4)),
                'email' => $safeEmail,
                'password' => Hash::make(Str::random(32)),
            ]);
            $user->forceFill([
                'phone' => $phone,
                'phone_verified_at' => now(),
                'email_verified_at' => now(),
                'role' => 'user',
            ])->save();

            event(new Registered($user));
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return response()->json([
            'ok' => true,
            'redirect' => redirect()->intended(route('dashboard'))->getTargetUrl(),
        ]);
    }
}
