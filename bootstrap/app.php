<?php

use App\Http\Middleware\CheckMaintenanceMode;
use App\Http\Middleware\EnforceLoginRequirement;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\TrackSiteVisit;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');

        $middleware->web(append: [
            CheckMaintenanceMode::class,
            HandleInertiaRequests::class,
            EnforceLoginRequirement::class,
            AddLinkHeadersForPreloadedAssets::class,
            SecurityHeaders::class,
            TrackSiteVisit::class,
        ]);

        $middleware->validateCsrfTokens(except: [
            'api/v1/news-card/webhook',
            'payments/callback/*',
            'social-automation/meta/deauthorize',
            'social-automation/meta/data-deletion',
            'webhooks/*',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
