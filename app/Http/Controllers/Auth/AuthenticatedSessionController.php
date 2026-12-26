<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\LoginHistory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    /**
     * Display the login view.
     */
    public function create(Request $request): Response
    {
        $intended = trim((string) $request->query('redirect', ''));
        if ($intended !== '' && str_starts_with($intended, '/') && ! str_starts_with($intended, '//')) {
            redirect()->setIntendedUrl($intended);
        }

        return Inertia::render('Auth/Login', [
            'canResetPassword' => Route::has('password.request'),
            'status' => session('status'),
        ]);
    }

    /**
     * Handle an incoming authentication request.
     */
    public function store(LoginRequest $request): RedirectResponse
    {
        $request->authenticate();

        $request->session()->regenerate();

        if (Auth::check() && Schema::hasTable('login_histories')) {
            LoginHistory::recordForUser((int) Auth::id(), $request->ip(), $request->userAgent());
        }

        return redirect()
            ->intended(route('dashboard', absolute: false))
            ->withCookie(cookie()->forget('atrbd_onetap_cooldown'));
    }

    /**
     * Destroy an authenticated session.
     */
    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();

        $request->session()->regenerateToken();

        return redirect('/')->withCookie(
            cookie('atrbd_onetap_cooldown', '1', 15, '/', null, $request->isSecure(), false)
        );
    }
}
