<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Services\AdminMailService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class EmailVerificationNotificationController extends Controller
{
    /**
     * Send a new email verification notification.
     */
    public function store(Request $request, AdminMailService $mailService): RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return back()->with('success', 'আপনার ইমেইল ইতিমধ্যেই ভেরিফাইড হয়েছে। পুনরায় ভেরিফিকেশন লিংক পাঠানোর প্রয়োজন নেই।');
        }

        if (! filter_var(PlatformSetting::get('enable_email_verification', true), FILTER_VALIDATE_BOOLEAN)) {
            return back()->with('error', 'ইমেইল ভেরিফিকেশন বর্তমানে সুপার অ্যাডমিন দ্বারা বন্ধ রাখা হয়েছে।');
        }

        $sent = $mailService->sendEmailVerification($request->user());
        if (! $sent) {
            return back()->with('error', 'ভেরিফিকেশন ইমেইল পাঠানো যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।');
        }

        return back()
            ->with('status', 'verification-link-sent')
            ->with('success', 'আপনার ইমেইলে নতুন ভেরিফিকেশন লিংক পাঠানো হয়েছে! ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।');
    }
}
