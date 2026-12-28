<?php

return [
    /*
     * Only expose the named routes actually referenced by frontend TSX (`route(...)`).
     * Prevents leaking internal admin, webhook, cron, and API endpoints in public HTML
     * and cuts ~34 KB of uncompressed HTML from every page load.
     */
    'only' => [
        'dashboard',
        'profile.edit',
        'login',
        'register',
        'logout',
        'home',
        'campaigns.explore',
        'campaigns.show',
        'categories.show',
    ],
];
