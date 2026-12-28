<?php

namespace App\Services;

use App\Models\AiChatLog;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Models\UserSubscription;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class AiUsageService
{
    private const RAG_CACHE_KEY = 'ai_dynamic_rag_context';

    /**
     * Resolve daily AI quota + bonus credit pool without depending on mutable log rows.
     *
     * @return array{limit: int, used: int, bonus_credits: int, remaining: int, total_remaining: int, is_admin: bool, is_pro: bool}
     */
    public function resolveQuota(Request $request): array
    {
        $user = Auth::user();
        $isPro = false;

        if ($user) {
            if ($user->isAdmin()) {
                return [
                    'limit' => 9999,
                    'used' => 0,
                    'bonus_credits' => 0,
                    'remaining' => 9999,
                    'total_remaining' => 9999,
                    'is_admin' => true,
                    'is_pro' => true,
                ];
            }

            try {
                if (Schema::hasTable('user_subscriptions')) {
                    $isPro = UserSubscription::where('user_id', $user->id)
                        ->where('status', 'active')
                        ->where(function ($q): void {
                            $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
                        })
                        ->exists();
                }
            } catch (\Throwable) {
            }
        }

        $limit = $isPro
            ? max(10, (int) PlatformSetting::get('ai_daily_limit_pro', 200))
            : max(5, (int) PlatformSetting::get('ai_daily_limit_free', 30));

        $cacheKey = $this->quotaCacheKey($request, $user?->id);
        $used = (int) Cache::get($cacheKey, 0);

        $bonusCredits = ($user && Schema::hasColumn('users', 'ai_bonus_credits'))
            ? max(0, (int) ($user->ai_bonus_credits ?? 0))
            : 0;

        $dailyRemaining = max(0, $limit - $used);

        return [
            'limit' => $limit,
            'used' => $used,
            'bonus_credits' => $bonusCredits,
            'remaining' => $dailyRemaining,
            'total_remaining' => $dailyRemaining + $bonusCredits,
            'is_admin' => false,
            'is_pro' => $isPro,
        ];
    }

    /**
     * Consume 1 AI quota unit: first from daily limit, then from purchased ai_bonus_credits.
     *
     * @return array{limit: int, used: int, bonus_credits: int, remaining: int, total_remaining: int, is_admin: bool, is_pro: bool}
     */
    public function consumeQuota(Request $request): array
    {
        $info = $this->resolveQuota($request);
        if ($info['is_admin']) {
            return $info;
        }

        $user = Auth::user();
        if ($info['remaining'] > 0) {
            $cacheKey = $this->quotaCacheKey($request, $user?->id);
            $nextUsed = ((int) Cache::get($cacheKey, 0)) + 1;
            $secondsLeft = max(60, (int) now('Asia/Dhaka')->diffInSeconds(now('Asia/Dhaka')->endOfDay()));
            Cache::put($cacheKey, $nextUsed, $secondsLeft);

            return $this->resolveQuota($request);
        }

        if ($user && $info['bonus_credits'] > 0 && Schema::hasColumn('users', 'ai_bonus_credits')) {
            User::whereKey($user->id)
                ->where('ai_bonus_credits', '>', 0)
                ->decrement('ai_bonus_credits');

            $user->refresh();
        }

        return $this->resolveQuota($request);
    }

    /**
     * Execute or return cached AI response when ai_response_cache_enabled is active.
     *
     * @param  callable(): array<string, mixed>  $callback
     * @return array<string, mixed>
     */
    public function rememberResponse(string $namespace, string $seed, callable $callback, int $ttlMinutes = 10): array
    {
        $cacheEnabled = (bool) PlatformSetting::get('ai_response_cache_enabled', true);
        if (! $cacheEnabled || app()->runningUnitTests()) {
            $res = $callback();
            $res['cached'] = false;

            return $res;
        }

        $key = 'ai_resp_'.hash('sha256', $namespace.'|'.$seed);
        $cached = Cache::get($key);
        if (is_array($cached) && ! empty($cached['ok'])) {
            $cached['cached'] = true;
            $cached['input_tokens'] = 0;
            $cached['output_tokens'] = 0;
            $cached['total_tokens'] = 0;
            $cached['estimated_cost_usd'] = 0.0;
            $cached['latency_ms'] = 1;

            return $cached;
        }

        $res = $callback();
        if (! empty($res['ok']) && ! empty($res['text'])) {
            Cache::put($key, $res, now()->addMinutes($ttlMinutes));
        }
        $res['cached'] = false;

        return $res;
    }

    /**
     * Build dynamic live platform context from database (plans, gateways, categories).
     */
    public function buildDynamicKnowledgeContext(): string
    {
        $builder = function (): string {
            $lines = [];

            try {
                $activeGateways = [];
                if ((bool) PlatformSetting::get('bkash_enabled', true)) {
                    $activeGateways[] = 'bKash';
                }
                if ((bool) PlatformSetting::get('wallet_payment_enabled', true)) {
                    $activeGateways[] = 'ATRBD Wallet';
                }
                if ((bool) PlatformSetting::get('nagad_enabled', false)) {
                    $activeGateways[] = 'Nagad';
                }
                if ((bool) PlatformSetting::get('rocket_enabled', false)) {
                    $activeGateways[] = 'Rocket';
                }
                if ((bool) PlatformSetting::get('sslcommerz_enabled', false)) {
                    $activeGateways[] = 'SSLCommerz';
                }
                if ($activeGateways !== []) {
                    $lines[] = 'Active Payment Gateways: '.implode(', ', $activeGateways);
                }

                if (Schema::hasTable('subscription_plans')) {
                    $plans = SubscriptionPlan::query()
                        ->where('is_active', true)
                        ->orderBy('price')
                        ->take(5)
                        ->get(['name', 'name_bn', 'price', 'duration_days']);

                    if ($plans->isNotEmpty()) {
                        $planSummary = $plans->map(fn (SubscriptionPlan $p): string => ($p->name_bn ?: $p->name).' (৳'.number_format((float) $p->price, 0).' / '.$p->duration_days.' দিন)')->implode(', ');
                        $lines[] = 'Current PRO Plans (/pricing): '.$planSummary;
                    }
                }

                if (Schema::hasTable('categories')) {
                    $cats = Category::query()
                        ->orderBy('id')
                        ->take(8)
                        ->get(['name', 'name_bn'])
                        ->map(fn (Category $c): string => $c->name_bn ?: $c->name)
                        ->implode(', ');
                    if ($cats !== '') {
                        $lines[] = 'Popular Frame Categories: '.$cats;
                    }
                }

                $lines[] = 'Key URLs: /explore (All Frames), /ai-studio (AI Studio), /ai-voice (Bangla AI Voice Studio), /remove-bg (BG Remover), /news-card/maker (News Card), /news-card/video (Video Reel), /daily-card (64-District Daily Card), /checker (News Site Checker), /bots (Telegram & WhatsApp Bots), /tools (14+ Utility Tools), /design-resources (PSD/AI Files), /pricing (Plans & bKash), /news-card/buy-pack?kind=ai (AI Credit Packs), /creator/studio (Creator Studio)';
            } catch (\Throwable) {
            }

            return implode("\n", $lines);
        };

        try {
            if (app()->runningUnitTests()) {
                return $builder();
            }

            return (string) Cache::remember(self::RAG_CACHE_KEY, 300, $builder);
        } catch (\Throwable) {
            return '';
        }
    }

    public static function clearRagCache(): void
    {
        try {
            Cache::forget(self::RAG_CACHE_KEY);
        } catch (\Throwable) {
        }
    }

    /**
     * Persist a rich AI usage log entry including tokens, latency, cost, and fallback state.
     *
     * @param  array<string, mixed>  $result
     */
    public function logUsage(
        string $mode,
        string $prompt,
        string $reply,
        array $result = [],
        ?Request $request = null,
        string $task = 'default',
        int $matchedCount = 0,
    ): ?int {
        try {
            if (! Schema::hasTable('ai_chat_logs')) {
                return null;
            }

            $status = ! empty($result['ok'])
                ? (! empty($result['fallback_used']) ? 'fallback' : 'success')
                : (($result['provider'] ?? 'local') === 'local' ? 'local' : 'failed');

            $payload = [
                'user_id' => Auth::id(),
                'ip_address' => $request?->ip(),
                'mode' => $mode,
                'prompt' => mb_strimwidth($prompt, 0, 500, '...'),
                'reply_preview' => mb_strimwidth($reply, 0, 300, '...'),
                'engine' => (string) ($result['provider'] ?? 'local'),
                'model' => (string) ($result['model'] ?? 'smart-local'),
                'matched_count' => $matchedCount,
            ];

            if (Schema::hasColumn('ai_chat_logs', 'latency_ms')) {
                $payload['task'] = $task;
                $payload['status'] = ! empty($result['cached']) ? 'cached' : $status;
                $payload['fallback_used'] = ! empty($result['fallback_used']);
                $payload['input_tokens'] = (int) ($result['input_tokens'] ?? 0);
                $payload['output_tokens'] = (int) ($result['output_tokens'] ?? 0);
                $payload['total_tokens'] = (int) ($result['total_tokens'] ?? 0);
                $payload['estimated_cost_usd'] = (float) ($result['estimated_cost_usd'] ?? 0);
                $payload['latency_ms'] = (int) ($result['latency_ms'] ?? 0);
                $payload['error_message'] = ! empty($result['error']) ? mb_strimwidth((string) $result['error'], 0, 400, '...') : null;
            }

            $entry = AiChatLog::create($payload);

            return $entry->id;
        } catch (\Throwable) {
            return null;
        }
    }

    private function quotaCacheKey(Request $request, ?int $userId): string
    {
        $day = now('Asia/Dhaka')->format('Y-m-d');
        if ($userId !== null) {
            return "ai_quota_u_{$userId}_{$day}";
        }

        $fingerprint = hash('sha256', (string) $request->ip().'|'.(string) $request->userAgent());

        return "ai_quota_g_{$fingerprint}_{$day}";
    }
}
