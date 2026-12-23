<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use App\Models\KycVerification;
use App\Models\LoginHistory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Display the user's profile form.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();

        $loginHistories = Schema::hasTable('login_histories')
            ? LoginHistory::query()
                ->where('user_id', $user->id)
                ->latest('logged_in_at')
                ->limit(10)
                ->get(['id', 'ip_address', 'device_label', 'logged_in_at'])
                ->map(fn (LoginHistory $h) => [
                    'id' => $h->id,
                    'ip_address' => $h->ip_address,
                    'device_label' => $h->device_label,
                    'logged_in_at' => $h->logged_in_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
            : [];

        $latestKyc = Schema::hasTable('kyc_verifications')
            ? KycVerification::query()
                ->where('user_id', $user->id)
                ->latest()
                ->first(['id', 'status', 'admin_note', 'created_at'])
            : null;

        return Inertia::render('Profile/Edit', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => session('status'),
            'kycStatus' => $user->kyc_status ?? 'unverified',
            'latestKyc' => $latestKyc,
            'loginHistories' => $loginHistories,
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        unset($validated['avatar']);

        if ($request->hasFile('avatar') && $request->file('avatar')->isValid()) {
            $file = $request->file('avatar');
            $ext = strtolower((string) ($file->getClientOriginalExtension() ?: 'jpg'));
            $filename = time().'_u'.$user->id.'_'.bin2hex(random_bytes(3)).'.'.$ext;
            $file->storeAs('avatars', $filename, 'public');

            // Dual storage copy for cPanel / LiteSpeed shared hosting
            $storedPath = storage_path('app/public/avatars/'.$filename);
            $pubDir = public_path('storage/avatars');
            if (! is_dir($pubDir)) {
                @mkdir($pubDir, 0755, true);
            }
            if (file_exists($storedPath)) {
                @copy($storedPath, $pubDir.'/'.$filename);
                @chmod($pubDir.'/'.$filename, 0644);
            }

            $user->avatar_url = '/storage/avatars/'.$filename;
        }

        // Once phone or email is verified, lock it on self-service profile so users cannot reset & spam OTP/verification emails
        if ($user->phone_verified_at !== null) {
            unset($validated['phone']);
        } elseif (array_key_exists('phone', $validated) && $validated['phone'] !== $user->phone) {
            $user->phone_verified_at = null;
        }

        if ($user->hasVerifiedEmail()) {
            unset($validated['email']);
        }

        $user->fill($validated);

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        $user->save();

        return Redirect::route('profile.edit')->with('success', 'প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে।');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Redirect::to('/');
    }
}
