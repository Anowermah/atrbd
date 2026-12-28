<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Services\GamificationService;
use App\Services\ProfileCompletionService;
use App\Services\SmsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

class PhoneVerificationController extends Controller
{
    private function ensurePhoneColumnsExist(): void
    {
        if (! Schema::hasColumn('users', 'phone')) {
            Schema::table('users', function ($table) {
                $table->string('phone', 20)->nullable()->unique()->after('email');
                $table->timestamp('phone_verified_at')->nullable()->after('email_verified_at');
                $table->string('phone_otp', 6)->nullable()->after('phone_verified_at');
                $table->timestamp('phone_otp_expires_at')->nullable()->after('phone_otp');
            });
        }
    }

    /**
     * Send 6-digit OTP to the authenticated user's Bangladeshi mobile number.
     */
    public function sendOtp(Request $request, SmsService $smsService)
    {
        $user = Auth::user();
        if ($user && $user->phone_verified_at !== null) {
            return back()->with('error', 'আপনার মোবাইল নম্বর ইতিমধ্যেই ভেরিফাইড হয়েছে। পুনরায় OTP কোড পাঠানো যাবে না।');
        }

        if (! filter_var(PlatformSetting::get('enable_sms_verification', true), FILTER_VALIDATE_BOOLEAN)) {
            return back()->with('error', 'SMS ভেরিফিকেশন বর্তমানে সুপার অ্যাডমিন দ্বারা বন্ধ রাখা হয়েছে।');
        }

        $this->ensurePhoneColumnsExist();

        $normalized = SmsService::normalizeLocalBdPhone($request->input('phone'));
        $request->merge(['phone' => $normalized]);

        $validated = $request->validate([
            'phone' => [
                'required',
                'string',
                'regex:/^01[3-9]\d{8}$/',
                'unique:users,phone,'.$user->id,
            ],
        ], [
            'phone.required' => 'মোবাইল নম্বর লিখুন।',
            'phone.regex' => 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
            'phone.unique' => 'এই মোবাইল নম্বরটি ইতিমধ্যে অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।',
        ]);

        $otp = (string) random_int(100000, 999999);

        $user->update([
            'phone' => $validated['phone'],
            'phone_verified_at' => null,
            'phone_otp' => $otp,
            'phone_otp_expires_at' => now()->addMinutes(10),
        ]);

        $res = $smsService->sendDetailed(
            $validated['phone'],
            "Your ATRBD verification code (OTP) is {$otp}. Valid for 10 minutes."
        );

        if (! $res['ok']) {
            return back()->with('error', 'নম্বরটি সেভ হয়েছে, কিন্তু SMS OTP পাঠানো যায়নি: '.$res['message']);
        }

        return back()->with('success', 'আপনার মোবাইলে ৬ ডিজিটের ভেরিফিকেশন কোড (OTP) পাঠানো হয়েছে।');
    }

    /**
     * Verify the 6-digit OTP entered by the user.
     */
    public function verifyOtp(Request $request)
    {
        $user = Auth::user();
        if ($user && $user->phone_verified_at !== null) {
            return back()->with('success', 'আপনার মোবাইল নম্বর ইতিমধ্যেই ভেরিফাইড হয়েছে।');
        }

        $this->ensurePhoneColumnsExist();

        $normalizedOtp = preg_replace('/\D+/', '', SmsService::toAsciiDigits((string) $request->input('otp', ''))) ?? '';
        $request->merge(['otp' => $normalizedOtp]);

        $request->validate([
            'otp' => 'required|string|size:6',
        ], [
            'otp.required' => '৬ ডিজিটের OTP কোড লিখুন।',
            'otp.size' => 'OTP কোড অবশ্যই ৬ ডিজিটের হতে হবে।',
        ]);

        if (! $user->phone_otp || ! $user->phone_otp_expires_at || now()->gt($user->phone_otp_expires_at)) {
            return back()->with('error', 'OTP কোডের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে নতুন কোড পাঠান।');
        }

        if (! hash_equals((string) $user->phone_otp, (string) $request->otp)) {
            return back()->with('error', 'ভুল OTP কোড দিয়েছেন। অনুগ্রহ করে সঠিক কোড দিন।');
        }

        $user->update([
            'phone_verified_at' => now(),
            'phone_otp' => null,
            'phone_otp_expires_at' => null,
        ]);

        $freshUser = $user->fresh() ?? $user;
        app(GamificationService::class)->awardEvent($freshUser, 'phone_verified', 30, 'মোবাইল নম্বর OTP ভেরিফাই করেছেন', 'phone_verified', 'phone_verified');
        app(ProfileCompletionService::class)->syncAndReward($freshUser);

        return back()->with('success', 'আপনার মোবাইল নম্বরটি সফলভাবে ভেরিফাইড হয়েছে!');
    }
}
