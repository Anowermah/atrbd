<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID') ? trim(env('GOOGLE_CLIENT_ID'), " \t\n\r\0\x0B\"'") : null,
        'client_secret' => env('GOOGLE_CLIENT_SECRET') ? trim(env('GOOGLE_CLIENT_SECRET'), " \t\n\r\0\x0B\"'") : null,
        'explicit_redirect' => env('GOOGLE_REDIRECT_URI') ? trim(env('GOOGLE_REDIRECT_URI'), " \t\n\r\0\x0B\"'") : '',
        'redirect' => env('GOOGLE_REDIRECT_URI')
            ? trim(env('GOOGLE_REDIRECT_URI'), " \t\n\r\0\x0B\"'")
            : (env('APP_URL') ? rtrim(trim(env('APP_URL'), " \t\n\r\0\x0B\"'"), '/').'/auth/google/callback' : '/auth/google/callback'),
    ],

    'facebook' => [
        'client_id' => env('FACEBOOK_CLIENT_ID') ? trim(env('FACEBOOK_CLIENT_ID'), " \t\n\r\0\x0B\"'") : null,
        'client_secret' => env('FACEBOOK_CLIENT_SECRET') ? trim(env('FACEBOOK_CLIENT_SECRET'), " \t\n\r\0\x0B\"'") : null,
        'explicit_redirect' => env('FACEBOOK_REDIRECT_URI') ? trim(env('FACEBOOK_REDIRECT_URI'), " \t\n\r\0\x0B\"'") : '',
        'redirect' => env('FACEBOOK_REDIRECT_URI')
            ? trim(env('FACEBOOK_REDIRECT_URI'), " \t\n\r\0\x0B\"'")
            : (env('APP_URL') ? rtrim(trim(env('APP_URL'), " \t\n\r\0\x0B\"'"), '/').'/auth/facebook/callback' : '/auth/facebook/callback'),
    ],

    'bulksmsbd' => [
        'api_key' => env('BULKSMSBD_API_KEY'),
        'sender_id' => env('BULKSMSBD_SENDER_ID'),
        'url' => env('BULKSMSBD_API_URL', 'https://bulksmsbd.net/api/smsapi'),
    ],

    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'model' => env('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
    ],

    'bkash' => [
        'username' => env('BKASH_USERNAME'),
        'password' => env('BKASH_PASSWORD'),
        'app_key' => env('BKASH_APP_KEY'),
        'app_secret' => env('BKASH_APP_SECRET'),
        'sandbox' => env('BKASH_SANDBOX', false),
    ],

];
