<?php

return [
    /*
     * Only expose the named routes actually referenced by frontend JS/TSX (`route(...)`).
     * Prevents leaking internal admin, webhook, cron, and API endpoints in public HTML
     * while keeping every Auth, Profile, and Dashboard screen working properly.
     */
    'only' => [
        'dashboard',
        'login',
        'logout',
        'password.confirm',
        'password.email',
        'password.request',
        'password.store',
        'password.update',
        'profile.destroy',
        'profile.edit',
        'profile.update',
        'register',
        'verification.send',
        'home',
        'campaigns.explore',
        'campaigns.show',
        'categories.show',
    ],
];
