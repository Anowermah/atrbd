<?php

namespace App\Http\Controllers;

use App\Services\TelegramBotService;
use App\Services\WhatsAppBotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class BotWebhookController extends Controller
{
    /**
     * Public Telegram Bot Webhook endpoint (/webhooks/telegram/{secret}).
     */
    public function telegram(Request $request, string $secret, TelegramBotService $telegram): JsonResponse
    {
        $expected = $telegram->webhookSecret();
        $headerSecret = (string) $request->header('X-Telegram-Bot-Api-Secret-Token', '');

        if (! hash_equals($expected, $secret) && ($headerSecret === '' || ! hash_equals($expected, $headerSecret))) {
            return response()->json(['ok' => false, 'error' => 'Unauthorized webhook secret'], 403);
        }

        try {
            $telegram->handleUpdate($request->all());
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['ok' => true]);
    }

    /**
     * Meta WhatsApp Business Cloud API Webhook GET Verification Challenge (/webhooks/whatsapp).
     */
    public function whatsappVerify(Request $request, WhatsAppBotService $whatsapp): Response
    {
        $mode = (string) $request->query('hub_mode', $request->query('hub.mode', ''));
        $token = (string) $request->query('hub_verify_token', $request->query('hub.verify_token', ''));
        $challenge = (string) $request->query('hub_challenge', $request->query('hub.challenge', ''));

        if ($mode === 'subscribe' && $token !== '' && hash_equals($whatsapp->verifyToken(), $token)) {
            return response($challenge, 200)->header('Content-Type', 'text/plain');
        }

        return response('Forbidden', 403);
    }

    /**
     * Meta WhatsApp Business Cloud API Inbound Webhook POST Handler (/webhooks/whatsapp).
     */
    public function whatsappHandle(Request $request, WhatsAppBotService $whatsapp): JsonResponse
    {
        try {
            $whatsapp->handleCloudWebhook($request->all());
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['ok' => true]);
    }
}
