<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\GamificationService;
use App\Services\ProfileCompletionService;
use Illuminate\Auth\Events\Verified;
use Illuminate\Foundation\Auth\EmailVerificationRequest;
use Illuminate\Http\RedirectResponse;

class VerifyEmailController extends Controller
{
    /**
     * Mark the authenticated user's email address as verified.
     */
    public function __invoke(EmailVerificationRequest $request): RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return redirect()
                ->intended(route('dashboard', absolute: false).'?verified=1')
                ->with('success', 'আপনার ইমেইল ইতিমধ্যেই ভেরিফাইড আছে।');
        }

        if ($request->user()->markEmailAsVerified()) {
            event(new Verified($request->user()));
            $freshUser = $request->user()->fresh() ?? $request->user();
            app(GamificationService::class)->awardEvent($freshUser, 'email_verified', 20, 'ইমেইল ঠিকানা ভেরিফাই করেছেন', 'email_verified', 'email_verified');
            app(ProfileCompletionService::class)->syncAndReward($freshUser);
        }

        return redirect()
            ->intended(route('dashboard', absolute: false).'?verified=1')
            ->with('success', 'অভিনন্দন! আপনার ইমেইল সফলভাবে ভেরিফাইড হয়েছে।');
    }
}
