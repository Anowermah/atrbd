<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\LoginHistory;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    /**
     * Display the registration view.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/Register');
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        if ($request->has('phone')) {
            $request->merge(['phone' => \App\Services\SmsService::normalizeLocalBdPhone($request->input('phone'))]);
        }

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'phone' => ['nullable', 'string', 'regex:/^01[3-9]\d{8}$/', 'unique:users,phone'],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ], [
            'phone.regex' => 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
            'phone.unique' => 'এই মোবাইল নম্বরটি ইতিমধ্যে অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।',
        ]);

        $userData = [
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ];

        if ($request->filled('phone') && Schema::hasColumn('users', 'phone')) {
            $userData['phone'] = $request->phone;
        }

        $refCode = trim((string) ($request->input('ref') ?: $request->cookie('ff_ref', '') ?: session('ff_ref', '')));
        if ($refCode !== '' && Schema::hasColumn('users', 'referred_by_id')) {
            $referrer = User::where('referral_code', $refCode)->first();
            if ($referrer) {
                $userData['referred_by_id'] = $referrer->id;
            }
        }

        $user = User::create($userData);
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
        if (Schema::hasTable('login_histories')) {
            LoginHistory::recordForUser($user->id, $request->ip(), $request->userAgent());
        }

        event(new Registered($user));

        Auth::login($user);

        return redirect(route('dashboard', absolute: false));
    }
}
