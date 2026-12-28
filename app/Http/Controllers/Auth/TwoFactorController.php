<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\LoginHistory;
use App\Models\User;
use App\Services\AdminMailService;
use App\Services\TwoFactorService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorController extends Controller
{
    public function __construct(
        private readonly TwoFactorService $twoFactor,
        private readonly AdminMailService $mailService
    ) {}

    /**
     * Show the 2FA Email OTP / Recovery Code challenge screen.
     */
    public function showChallenge(Request $request): Response|RedirectResponse
    {
        $pendingId = $request->session()->get('two_factor_pending_user_id');
        if (! $pendingId) {
            return redirect()->route('login');
        }

        $user = User::find($pendingId);
        if (! $user || ! $user->two_factor_enabled) {
            $request->session()->forget(['two_factor_pending_user_id', 'two_factor_remember']);

            return redirect()->route('login');
        }

        $parts = explode('@', $user->email);
        $masked = substr($parts[0], 0, 2).'***@'.($parts[1] ?? '***');

        return Inertia::render('Auth/TwoFactorChallenge', [
            'maskedEmail' => $masked,
            'mailSent' => (bool) $request->session()->get('two_factor_mail_sent', true),
        ]);
    }

    /**
     * Verify 6-digit OTP or recovery code and complete login.
     */
    public function verifyChallenge(Request $request): RedirectResponse
    {
        $pendingId = $request->session()->get('two_factor_pending_user_id');
        if (! $pendingId) {
            return redirect()->route('login')->with('error', 'সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:32'],
        ]);

        $user = User::find($pendingId);
        if (! $user) {
            $request->session()->forget(['two_factor_pending_user_id', 'two_factor_remember', 'two_factor_mail_sent']);

            return redirect()->route('login');
        }

        $result = $this->twoFactor->verifyCodeOrRecovery($user, $validated['code']);
        if (! $result['ok']) {
            return back()->withErrors(['code' => 'ভুল বা মেয়াদোত্তীর্ণ কোড। সঠিক ৬ ডিজিটের কোড অথবা রিকভারি কোড দিন।']);
        }

        $remember = (bool) $request->session()->get('two_factor_remember', false);
        $request->session()->forget(['two_factor_pending_user_id', 'two_factor_remember', 'two_factor_mail_sent']);

        Auth::login($user, $remember);
        $request->session()->regenerate();

        if (Schema::hasTable('login_histories')) {
            LoginHistory::recordForUser((int) $user->id, $request->ip(), $request->userAgent());
        }

        $redirect = redirect()
            ->intended(route('dashboard', absolute: false))
            ->withCookie(cookie()->forget('atrbd_onetap_cooldown'));

        if ($result['used_recovery']) {
            $redirect->with('success', 'রিকভারি কোড দিয়ে লগইন সফল হয়েছে। এটি আর ব্যবহার করা যাবে না।');
        }

        return $redirect;
    }

    /**
     * Resend 6-digit Email OTP code during pending 2FA challenge.
     */
    public function resend(Request $request): RedirectResponse
    {
        $pendingId = $request->session()->get('two_factor_pending_user_id');
        if (! $pendingId) {
            return redirect()->route('login');
        }

        $user = User::find($pendingId);
        if (! $user) {
            return redirect()->route('login');
        }

        $sent = $this->twoFactor->sendChallengeOtp($user);
        $request->session()->put('two_factor_mail_sent', $sent);

        return $sent
            ? back()->with('success', 'আপনার ইমেইলে নতুন ৬ ডিজিটের 2FA কোড পাঠানো হয়েছে।')
            : back()->with('error', 'ইমেইল সার্ভার কনফিগার করা না থাকায় কোড পাঠানো যায়নি। আপনার রিকভারি কোড ব্যবহার করুন।');
    }

    /**
     * Enable opt-in Email 2FA and return 8 single-use recovery codes once.
     */
    public function enable(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();
        if (! Schema::hasColumn('users', 'two_factor_enabled')) {
            return back()->with('error', '2FA কলাম ডেটাবেসে নেই। আগে মাইগ্রেশন রান করুন।');
        }

        $codes = $this->twoFactor->regenerateRecoveryCodes($user);
        $user->forceFill(['two_factor_enabled' => true])->save();

        $mailConfigured = (bool) ($this->mailService->effectiveConfig()['configured'] ?? false);
        $msg = $mailConfigured
            ? 'Email 2FA সফলভাবে চালু হয়েছে! নিচের ৮টি রিকভারি কোড নিরাপদে সংরক্ষণ করুন।'
            : '2FA চালু হয়েছে, তবে SMTP এখনো কনফিগার না থাকায় নিচের রিকভারি কোডগুলো অবশ্যই সংরক্ষণ করুন!';

        return back()
            ->with('success', $msg)
            ->with('two_factor_recovery_codes', $codes);
    }

    /**
     * Disable Email 2FA after password confirmation.
     */
    public function disable(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $request->user()->forceFill([
            'two_factor_enabled' => false,
            'two_factor_code_hash' => null,
            'two_factor_expires_at' => null,
            'two_factor_recovery_codes' => null,
        ])->save();

        return back()->with('success', 'Email 2FA বন্ধ করা হয়েছে।');
    }

    /**
     * Regenerate 8 fresh recovery codes (requires current password).
     */
    public function regenerateCodes(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $codes = $this->twoFactor->regenerateRecoveryCodes($request->user());

        return back()
            ->with('success', 'নতুন ৮টি রিকভারি কোড তৈরি হয়েছে। আগের কোডগুলো আর কাজ করবে না।')
            ->with('two_factor_recovery_codes', $codes);
    }
}
