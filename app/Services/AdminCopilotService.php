<?php

namespace App\Services;

use App\Http\Controllers\SitemapController;
use App\Models\AdminCopilotLog;
use App\Models\AiChatLog;
use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\DesignResource;
use App\Models\KycVerification;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\Report;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class AdminCopilotService
{
    /**
     * Strict allow-listed navigation targets.
     *
     * @var array<string, array{label: string, href: string, keywords: string}>
     */
    private const NAV_TARGETS = [
        'dashboard' => ['label' => 'অ্যাডমিন ড্যাশবোর্ড', 'href' => '/admin', 'keywords' => 'ড্যাশবোর্ড|dashboard|ওভারভিউ|overview'],
        'campaigns' => ['label' => 'ক্যাম্পেইন ও ফ্রেমসমূহ', 'href' => '/admin/campaigns', 'keywords' => 'ক্যাম্পেইন|ফ্রেম|campaign|frame'],
        'users' => ['label' => 'ইউজার ম্যানেজমেন্ট', 'href' => '/admin/users', 'keywords' => 'ইউজার|ব্যবহারকারী|user|member'],
        'finance' => ['label' => 'আয়-ব্যয় ও উইথড্র', 'href' => '/admin/finance', 'keywords' => 'আয়|ব্যয়|ফাইন্যান্স|উইথড্র|finance|withdraw|revenue'],
        'settings' => ['label' => 'সাইট সেটিংস', 'href' => '/admin/settings', 'keywords' => 'সেটিংস|settings|লোগো|থিম|হোমপেজ|homepage'],
        'ai' => ['label' => 'AI কন্ট্রোল সেন্টার', 'href' => '/admin/ai', 'keywords' => 'এআই|ai|gemini|openai|মডেল|model'],
        'system_logs' => ['label' => 'সিস্টেম ও এরর লগ', 'href' => '/admin/system-logs', 'keywords' => 'লগ|এরর|error|log|সিস্টেম|system'],
        'support' => ['label' => 'সাপোর্ট টিকেট', 'href' => '/admin/support', 'keywords' => 'সাপোর্ট|টিকেট|support|ticket'],
        'reports' => ['label' => 'রিপোর্ট মডারেশন', 'href' => '/admin/reports', 'keywords' => 'অভিযোগ|রিপোর্ট|report'],
        'growth' => ['label' => 'গ্রোথ, কুপন ও ব্যাকআপ', 'href' => '/admin/growth', 'keywords' => 'কুপন|গ্রোথ|ব্যাকআপ|coupon|growth|backup'],
        'social' => ['label' => 'সোশ্যাল অটোমেশন ও প্রোমো', 'href' => '/admin/social-automation', 'keywords' => 'সোশ্যাল|প্রোমো|ফেসবুক|লিংকডইন|social|promo|linkedin'],
        'emails' => ['label' => 'ইমেইল সেন্টার', 'href' => '/admin/emails', 'keywords' => 'ইমেইল|মেইল|email|smtp'],
        'sms' => ['label' => 'SMS ও OTP সেন্টার', 'href' => '/admin/sms', 'keywords' => 'এসএমএস|sms|otp'],
    ];

    /**
     * Strict allow-listed write action identifiers (ALWAYS preview + confirm!).
     *
     * @var list<string>
     */
    private const WRITE_ACTIONS = [
        'clear_cache',
        'toggle_maintenance',
        'campaign_action',
        'user_action',
        'set_home_template',
        'set_hero_mode',
        'save_seo_meta',
        'generate_promo_calendar',
        'run_cron_job',
        'cleanup_media',
    ];

    /**
     * Allowed read action identifiers.
     *
     * @var list<string>
     */
    private const READ_ACTIONS = [
        'daily_overview',
        'pending_queue',
        'recent_errors',
        'missing_demand',
        'site_health',
        'media_storage',
        'find_campaigns',
        'find_users',
        'audit_campaign',
        'generate_seo',
        'navigate',
    ];

    /**
     * Process a Super Admin Copilot natural-language command safely.
     *
     * @return array<string, mixed>
     */
    public function handlePrompt(User $admin, string $prompt): array
    {
        $cleanPrompt = trim($prompt);
        $engine = 'local';
        $plan = $this->parseLocalIntent($cleanPrompt);

        if ($plan === null) {
            $aiPlan = $this->parseWithAiProvider($cleanPrompt);
            if ($aiPlan !== null) {
                $plan = $aiPlan;
                $engine = $aiPlan['engine'];
            }
        }

        if ($plan === null) {
            $summary = "আমি ধাপ ১ ও ২-এর অনুমোদিত কমান্ডগুলো করতে পারি:\n"
                ."- **রিপোর্ট:** `আজকের আয়`, `পেন্ডিং কাজ`, `এরর লগ`, `মিসিং ডিমান্ড`, `সাইট হেলথ`, `মিডিয়া স্টোরেজ`\n"
                ."- **ক্যাম্পেইন:** `পেন্ডিং ফ্রেম দেখাও`, `ক্যাম্পেইন #৫ অ্যাপ্রুভ করো`, `ফ্রেম #৫ পিন করো`, `ফ্রেম #৫ দাম ৫০ টাকা দাও`, `ফ্রেম #৫ অডিট করো`\n"
                ."- **ইউজার:** `ইউজার খোঁজ rahim`, `ইউজার #৫ কে ৫০ ক্রেডিট দাও`, `ইউজার #৫ ভেরিফাই করো`, `ইউজার #৫ সাসপেন্ড করো`\n"
                .'- **সাইট ও অটোমেশন:** `ক্যাশ ক্লিয়ার`, `মেইনটেন্যান্স বন্ধ/চালু`, `হোমপেজ টেম্পলেট feature_hub`, `হিরো মোড auto`, `৭ দিনের প্রোমো ড্রাফট`, `SEO জেনারেট <বিষয়>`, `ক্রন social চালাও`, `৩০ দিনের পুরোনো মিডিয়া ক্লিন`';

            $log = $this->recordLog($admin, $cleanPrompt, 'help', 'read', [], 'executed', 'হেল্প মেনু দেখানো হয়েছে।', $engine);

            return [
                'ok' => true,
                'log_id' => $log?->id,
                'action_key' => 'help',
                'action_type' => 'read',
                'status' => 'executed',
                'engine' => $engine,
                'reply' => $summary,
                'metrics' => [],
                'items' => [],
                'links' => [
                    ['label' => 'ক্যাম্পেইন', 'href' => '/admin/campaigns'],
                    ['label' => 'ইউজার', 'href' => '/admin/users'],
                    ['label' => 'সোশ্যাল ও প্রোমো', 'href' => '/admin/social-automation'],
                ],
                'pending_action' => null,
            ];
        }

        $actionKey = (string) $plan['action'];
        $params = is_array($plan['params'] ?? null) ? $plan['params'] : [];

        if (in_array($actionKey, self::WRITE_ACTIONS, true)) {
            $preview = $this->buildWritePreview($admin, $actionKey, $params);
            if (! $preview['ok']) {
                $log = $this->recordLog($admin, $cleanPrompt, $actionKey, 'write', $params, 'failed', $preview['reply'], $engine);

                return [
                    'ok' => true,
                    'log_id' => $log?->id,
                    'action_key' => $actionKey,
                    'action_type' => 'read',
                    'status' => 'failed',
                    'engine' => $engine,
                    'reply' => $preview['reply'],
                    'metrics' => [],
                    'items' => [],
                    'links' => $preview['links'] ?? [],
                    'pending_action' => null,
                ];
            }

            $log = $this->recordLog(
                admin: $admin,
                prompt: $cleanPrompt,
                actionKey: $actionKey,
                actionType: 'write',
                params: $preview['params'],
                status: 'pending_confirm',
                summary: $preview['title'],
                engine: $engine,
            );

            return [
                'ok' => true,
                'log_id' => $log?->id,
                'action_key' => $actionKey,
                'action_type' => 'write',
                'status' => 'pending_confirm',
                'engine' => $engine,
                'reply' => $preview['reply'],
                'metrics' => [],
                'items' => [],
                'links' => [],
                'pending_action' => [
                    'log_id' => $log?->id,
                    'action_key' => $actionKey,
                    'title' => $preview['title'],
                    'description' => $preview['description'],
                    'risk' => $preview['risk'],
                    'confirm_label' => $preview['confirm_label'],
                    'reversible' => $preview['reversible'],
                ],
            ];
        }

        $result = $this->executeReadAction($actionKey, $params);
        $log = $this->recordLog(
            admin: $admin,
            prompt: $cleanPrompt,
            actionKey: $actionKey,
            actionType: $actionKey === 'navigate' ? 'navigate' : 'read',
            params: $params,
            status: 'executed',
            summary: $result['summary'],
            engine: $engine,
        );

        return array_merge($result, [
            'ok' => true,
            'log_id' => $log?->id,
            'action_key' => $actionKey,
            'action_type' => $actionKey === 'navigate' ? 'navigate' : 'read',
            'status' => 'executed',
            'engine' => $engine,
            'pending_action' => null,
        ]);
    }

    /**
     * Confirm and execute a previously previewed write action strictly from its saved DB log record.
     *
     * @return array{ok: bool, http_status: int, status: string, reply: string, can_undo: bool, links: list<array{label: string, href: string}>}
     */
    public function confirmAction(User $admin, AdminCopilotLog $log): array
    {
        if ($log->user_id !== $admin->id) {
            return ['ok' => false, 'http_status' => 403, 'status' => $log->status, 'reply' => 'অন্য অ্যাডমিনের অ্যাকশন অনুমোদন করা যাবে না।', 'can_undo' => false, 'links' => []];
        }

        if ($log->action_type !== 'write' || $log->status !== 'pending_confirm') {
            return ['ok' => false, 'http_status' => 409, 'status' => $log->status, 'reply' => 'এই অ্যাকশনটি আর অনুমোদনের অপেক্ষায় নেই।', 'can_undo' => false, 'links' => []];
        }

        if (! in_array($log->action_key, self::WRITE_ACTIONS, true)) {
            $log->update(['status' => 'failed', 'result_summary' => 'অননুমোদিত অ্যাকশন ব্লক করা হয়েছে।']);

            return ['ok' => false, 'http_status' => 422, 'status' => 'failed', 'reply' => 'অননুমোদিত অ্যাকশন ব্লক করা হয়েছে।', 'can_undo' => false, 'links' => []];
        }

        try {
            $exec = $this->executeWriteAction($admin, $log->action_key, is_array($log->params) ? $log->params : []);
            $undoPayload = $exec['undo_payload'] ?? null;

            $updateData = [
                'status' => 'confirmed',
                'result_summary' => $exec['reply'],
                'executed_at' => now(),
            ];
            if (Schema::hasColumn('admin_copilot_logs', 'undo_payload')) {
                $updateData['undo_payload'] = $undoPayload;
            }
            $log->update($updateData);

            return [
                'ok' => true,
                'http_status' => 200,
                'status' => 'confirmed',
                'reply' => $exec['reply'],
                'can_undo' => is_array($undoPayload) && $undoPayload !== [],
                'links' => $exec['links'],
            ];
        } catch (\Throwable $e) {
            $msg = 'কাজটি করতে গিয়ে সমস্যা হয়েছে: '.$this->redactSecrets($e->getMessage());
            $log->update(['status' => 'failed', 'result_summary' => $msg]);

            return ['ok' => false, 'http_status' => 500, 'status' => 'failed', 'reply' => $msg, 'can_undo' => false, 'links' => []];
        }
    }

    /**
     * Cancel a pending write action without touching any site state.
     *
     * @return array{ok: bool, http_status: int, status: string, reply: string}
     */
    public function cancelAction(User $admin, AdminCopilotLog $log): array
    {
        if ($log->user_id !== $admin->id) {
            return ['ok' => false, 'http_status' => 403, 'status' => $log->status, 'reply' => 'অনুমতি নেই।'];
        }

        if ($log->status !== 'pending_confirm') {
            return ['ok' => false, 'http_status' => 409, 'status' => $log->status, 'reply' => 'এই অ্যাকশনটি ইতিমধ্যেই সম্পন্ন বা বাতিল হয়েছে।'];
        }

        $log->update(['status' => 'cancelled', 'result_summary' => 'সুপার অ্যাডমিন বাতিল করেছেন।']);

        return ['ok' => true, 'http_status' => 200, 'status' => 'cancelled', 'reply' => 'অ্যাকশনটি বাতিল করা হয়েছে — সাইটের কোনো কিছু বদলানো হয়নি।'];
    }

    /**
     * Revert a previously confirmed reversible write action from its stored undo_payload.
     *
     * @return array{ok: bool, http_status: int, status: string, reply: string}
     */
    public function undoAction(User $admin, AdminCopilotLog $log): array
    {
        if ($log->user_id !== $admin->id) {
            return ['ok' => false, 'http_status' => 403, 'status' => $log->status, 'reply' => 'অনুমতি নেই।'];
        }

        if (! Schema::hasColumn('admin_copilot_logs', 'undo_payload')) {
            return ['ok' => false, 'http_status' => 422, 'status' => $log->status, 'reply' => 'Undo কলাম মাইগ্রেট করা নেই (`php artisan migrate --force`)।'];
        }

        $undo = is_array($log->undo_payload) ? $log->undo_payload : null;
        if ($log->status !== 'confirmed' || ! $undo) {
            return ['ok' => false, 'http_status' => 409, 'status' => $log->status, 'reply' => 'এই অ্যাকশনটি আর পূর্বাবস্থায় ফেরানো যাবে না।'];
        }

        try {
            $type = (string) ($undo['type'] ?? '');
            $reply = '';

            if ($type === 'settings' && is_array($undo['values'] ?? null)) {
                foreach ($undo['values'] as $key => $val) {
                    $settingType = is_bool($val) ? 'boolean' : 'string';
                    PlatformSetting::set((string) $key, $val, $settingType);
                }
                PlatformSetting::clearCache();
                Cache::forget('home:payload:v1');
                $reply = '↩️ সেটিংসটি সফলভাবে আগের অবস্থায় ফিরিয়ে আনা হয়েছে।';
            } elseif ($type === 'campaign' && ! empty($undo['id']) && is_array($undo['values'] ?? null)) {
                $camp = Campaign::find((int) $undo['id']);
                if (! $camp) {
                    return ['ok' => false, 'http_status' => 404, 'status' => $log->status, 'reply' => 'ক্যাম্পেইনটি আর খুঁজে পাওয়া যায়নি।'];
                }
                foreach (['status', 'is_pinned', 'is_featured', 'is_trending', 'is_premium', 'price'] as $col) {
                    if (array_key_exists($col, $undo['values'])) {
                        $camp->{$col} = $undo['values'][$col];
                    }
                }
                $camp->save();
                $reply = "↩️ ক্যাম্পেইন #{$camp->id} আগের অবস্থায় ফিরিয়ে আনা হয়েছে।";
            } elseif ($type === 'user' && ! empty($undo['id']) && is_array($undo['values'] ?? null)) {
                $user = User::find((int) $undo['id']);
                if (! $user) {
                    return ['ok' => false, 'http_status' => 404, 'status' => $log->status, 'reply' => 'ইউজারটি আর খুঁজে পাওয়া যায়নি।'];
                }
                foreach (['status', 'is_verified', 'ai_bonus_credits'] as $col) {
                    if (array_key_exists($col, $undo['values'])) {
                        $user->{$col} = $undo['values'][$col];
                    }
                }
                $user->save();
                $reply = "↩️ ইউজার #{$user->id} ({$user->name}) আগের অবস্থায় ফিরিয়ে আনা হয়েছে।";
            } else {
                return ['ok' => false, 'http_status' => 422, 'status' => $log->status, 'reply' => 'এই অ্যাকশনের জন্য Undo সাপোর্ট নেই।'];
            }

            $log->update([
                'status' => 'reverted',
                'undo_payload' => null,
                'result_summary' => $reply,
            ]);

            return ['ok' => true, 'http_status' => 200, 'status' => 'reverted', 'reply' => $reply];
        } catch (\Throwable $e) {
            return ['ok' => false, 'http_status' => 500, 'status' => $log->status, 'reply' => 'Undo ব্যর্থ: '.$this->redactSecrets($e->getMessage())];
        }
    }

    /**
     * Deterministic Bangla & English command parser (works with zero API cost).
     *
     * @return array{action: string, params: array<string, mixed>}|null
     */
    private function parseLocalIntent(string $rawPrompt): ?array
    {
        $prompt = $this->normalizeDigits($rawPrompt);
        $lower = mb_strtolower($prompt);

        // 1. Cache clear
        if (preg_match('/(ক্যাশ|cache).*(ক্লিয়ার|ক্লিয়ার|পরিষ্কার|মুছ|clear|flush|clean)|(ক্লিয়ার|clear|flush).*(ক্যাশ|cache)/iu', $lower)) {
            return ['action' => 'clear_cache', 'params' => []];
        }

        // 2. Maintenance mode toggle
        if (preg_match('/(মেইনটেন্যান্স|maintenance)/iu', $lower)) {
            $disable = (bool) preg_match('/(বন্ধ|অফ|off|disable|খোল|খুলে)/iu', $lower);
            $enable = (bool) preg_match('/(চালু|অন|on|enable|সক্রিয়|সক্রিয়)/iu', $lower);
            if ($disable || $enable) {
                return ['action' => 'toggle_maintenance', 'params' => ['enabled' => $enable && ! $disable]];
            }
        }

        // 3. Homepage layout template switch
        if (preg_match('/(হোমপেজ|homepage|টেম্পলেট|template|লেআউট|layout)/iu', $lower) && preg_match('/(minimal_mobile|feature_hub|classic_showcase|মিনিমাল|ফিচার হাব|ক্লাসিক)/iu', $lower, $tm)) {
            $t = mb_strtolower($tm[1]);
            $mapped = match (true) {
                str_contains($t, 'feature'), str_contains($t, 'ফিচার') => 'feature_hub',
                str_contains($t, 'classic'), str_contains($t, 'ক্লাসিক') => 'classic_showcase',
                default => 'minimal_mobile',
            };

            return ['action' => 'set_home_template', 'params' => ['template' => $mapped]];
        }

        // 4. Hero slider mode switch
        if (preg_match('/(হিরো|hero|স্লাইডার|slider)/iu', $lower) && preg_match('/(auto|hybrid|manual|অটো|হাইব্রিড|ম্যানুয়াল|ম্যানুয়াল)/iu', $lower, $hm)) {
            $h = mb_strtolower($hm[1]);
            $mapped = match (true) {
                str_contains($h, 'auto'), str_contains($h, 'অটো') => 'auto',
                str_contains($h, 'manual'), str_contains($h, 'ম্যানু') => 'manual',
                default => 'hybrid',
            };

            return ['action' => 'set_hero_mode', 'params' => ['mode' => $mapped]];
        }

        // 5. Promo calendar generation
        if (preg_match('/(প্রোমো|promo|ক্যালেন্ডার|calendar)/iu', $lower)) {
            $days = 7;
            if (preg_match('/(\d{1,2})\s*(দিন|day)/iu', $lower, $dm)) {
                $days = max(1, min(30, (int) $dm[1]));
            }

            return ['action' => 'generate_promo_calendar', 'params' => ['days' => $days]];
        }

        // 6. Media storage stats / cleanup
        if (preg_match('/(মিডিয়া|মিডিয়া|media|স্টোরেজ|storage)/iu', $lower)) {
            if (preg_match('/(ক্লিন|পরিষ্কার|মুছ|delete|clean|prune)/iu', $lower)) {
                $days = 30;
                if (preg_match('/(\d{1,3})\s*(দিন|day)/iu', $lower, $dm)) {
                    $days = max(7, min(365, (int) $dm[1]));
                }

                return ['action' => 'cleanup_media', 'params' => ['days' => $days]];
            }

            return ['action' => 'media_storage', 'params' => []];
        }

        // 7. Run cron job
        if (preg_match('/(ক্রন|cron).*(চালা|রান|run|start|execute)|(রান|run).*(ক্রন|cron)/iu', $lower)) {
            $job = 'all';
            if (preg_match('/\b(social|daily|news_pilot|cleanup)\b/i', $lower, $jm)) {
                $job = strtolower($jm[1]);
            }

            return ['action' => 'run_cron_job', 'params' => ['job' => $job]];
        }

        // 8. Campaign actions with explicit ID (#12 or ক্যাম্পেইন 12 or ফ্রেম 12)
        if (preg_match('/(ক্যাম্পেইন|ফ্রেম|campaign|frame)\s*#?(\d+)/iu', $lower, $cm)) {
            $campaignId = (int) $cm[2];
            if (preg_match('/(অডিট|audit|চেক|check)/iu', $lower)) {
                return ['action' => 'audit_campaign', 'params' => ['campaign_id' => $campaignId]];
            }
            if (preg_match('/(অ্যাপ্রুভ|approve|পাবলিশ|publish|প্রকাশ)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'approve']];
            }
            if (preg_match('/(রিজেক্ট|reject|বন্ধ|ড্রাফট|draft|আনপাবলিশ)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'reject']];
            }
            if (preg_match('/(আনপিন|unpin|পিন.*বাদ|পিন.*সরা)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'unpin']];
            }
            if (preg_match('/(পিন|pin)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'pin']];
            }
            if (preg_match('/(আনফিচার|unfeature)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'unfeature']];
            }
            if (preg_match('/(ফিচার|feature)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'feature']];
            }
            if (preg_match('/(ট্রেন্ডিং|trending)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'trending']];
            }
            if (preg_match('/(ফ্রি|free)/iu', $lower)) {
                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'set_price', 'is_premium' => false, 'price' => 0]];
            }
            if (preg_match('/(দাম|প্রাইস|price|৳|টাকা|প্রিমিয়াম|প্রিমিয়াম|premium)/iu', $lower)) {
                $price = 50.0;
                if (preg_match('/(\d+(?:\.\d{1,2})?)\s*(টাকা|tk|bdt)?/iu', str_replace($cm[0], '', $lower), $pm)) {
                    $price = max(0, min(50000, (float) $pm[1]));
                }

                return ['action' => 'campaign_action', 'params' => ['campaign_id' => $campaignId, 'op' => 'set_price', 'is_premium' => $price > 0, 'price' => $price]];
            }

            return ['action' => 'find_campaigns', 'params' => ['query' => (string) $campaignId]];
        }

        // 9. User actions with explicit ID (#12 or ইউজার 12)
        if (preg_match('/(ইউজার|user|ব্যবহারকারী)\s*#?(\d+)/iu', $lower, $um)) {
            $userId = (int) $um[2];
            if (preg_match('/(ক্রেডিট|credit)/iu', $lower)) {
                $amount = 50;
                if (preg_match('/(\d{1,4})\s*(টি|টা)?\s*(ai|এআই)?\s*(ক্রেডিট|credit)/iu', $lower, $am)) {
                    $amount = max(1, min(5000, (int) $am[1]));
                }

                return ['action' => 'user_action', 'params' => ['user_id' => $userId, 'op' => 'add_ai_credits', 'amount' => $amount]];
            }
            if (preg_match('/(আনভেরিফাই|unverify)/iu', $lower)) {
                return ['action' => 'user_action', 'params' => ['user_id' => $userId, 'op' => 'unverify']];
            }
            if (preg_match('/(ভেরিফাই|verify)/iu', $lower)) {
                return ['action' => 'user_action', 'params' => ['user_id' => $userId, 'op' => 'verify']];
            }
            if (preg_match('/(সাসপেন্ড|ব্যান|suspend|ban|ব্লক|block)/iu', $lower)) {
                return ['action' => 'user_action', 'params' => ['user_id' => $userId, 'op' => 'suspend']];
            }
            if (preg_match('/(সক্রিয়|সক্রিয়|এক্টিভ|অ্যাক্টিভ|activate|unban|খোল)/iu', $lower)) {
                return ['action' => 'user_action', 'params' => ['user_id' => $userId, 'op' => 'activate']];
            }

            return ['action' => 'find_users', 'params' => ['query' => (string) $userId]];
        }

        // 10. Search campaigns or pending list
        if (preg_match('/(পেন্ডিং|pending)\s*(ফ্রেম|ক্যাম্পেইন|frame|campaign)/iu', $lower)) {
            return ['action' => 'find_campaigns', 'params' => ['status' => 'pending', 'query' => '']];
        }
        if (preg_match('/(ক্যাম্পেইন|ফ্রেম|campaign|frame)\s*(খোঁজ|খুঁজ|সার্চ|search|find)\s*(.*)$/iu', $prompt, $fcm)) {
            return ['action' => 'find_campaigns', 'params' => ['query' => trim($fcm[3])]];
        }

        // 11. Search users
        if (preg_match('/(ইউজার|user|ব্যবহারকারী)\s*(খোঁজ|খুঁজ|সার্চ|search|find)\s*(.*)$/iu', $prompt, $fum)) {
            return ['action' => 'find_users', 'params' => ['query' => trim($fum[3])]];
        }

        // 12. SEO meta generator draft
        if (preg_match('/\b(seo|এসইও)\b/iu', $lower)) {
            $topic = trim((string) preg_replace('/(seo|এসইও|জেনারেট|তৈরি|বানাও|generate|meta|মেটা|করো|দাও|এর|জন্য)/iu', '', $prompt));

            return ['action' => 'generate_seo', 'params' => ['topic' => $topic !== '' ? $topic : 'ফটো ফ্রেম, টুইবন ও নিউজ ফটো কার্ড']];
        }

        // 13. Read-only queues, revenue, logs, missing demand, health
        if (preg_match('/(পেন্ডিং|pending|অপেক্ষমাণ|কি কি কাজ|কী কী কাজ|অনুমোদন বাকি|queue|kyc|উইথড্র|withdraw|টিকেট|ticket)/iu', $lower) && ! preg_match('/(যাও|খোল|ওপেন|open|go to)/iu', $lower)) {
            return ['action' => 'pending_queue', 'params' => []];
        }

        if (preg_match('/(আয়|আয়|বিক্রি|ইনকাম|revenue|earning|sales|আজকের রিপোর্ট|আজকে কত|নতুন ইউজার|পেমেন্ট কত|summary|ওভারভিউ)/iu', $lower)) {
            return ['action' => 'daily_overview', 'params' => []];
        }

        if (preg_match('/(এরর|error|exception|ক্র্যাশ|সিস্টেম লগ|laravel\.log)/iu', $lower) && ! preg_match('/(যাও|খোল|ওপেন|open|go to)/iu', $lower)) {
            return ['action' => 'recent_errors', 'params' => []];
        }

        if (preg_match('/(মিসিং|missing|খুঁজে পায়নি|খুঁজে পায়নি|ডিমান্ড|demand)/iu', $lower)) {
            return ['action' => 'missing_demand', 'params' => []];
        }

        if (preg_match('/(হেলথ|health|সার্ভার|server|ডিস্ক|disk|ক্রন|cron|php|স্ট্যাটাস|status)/iu', $lower)) {
            return ['action' => 'site_health', 'params' => []];
        }

        // 14. Direct navigation
        if (preg_match('/(যাও|খোল|ওপেন|নিয়ে যাও|নিয়ে যাও|open|go to|navigate)/iu', $lower)) {
            foreach (self::NAV_TARGETS as $targetKey => $meta) {
                if (preg_match('/('.$meta['keywords'].')/iu', $lower)) {
                    return ['action' => 'navigate', 'params' => ['target' => $targetKey]];
                }
            }
        }

        return null;
    }

    /**
     * Optional LLM allow-listed tool planner (only used when local parser doesn't match and a provider key exists).
     *
     * @return array{action: string, params: array<string, mixed>, engine: string}|null
     */
    private function parseWithAiProvider(string $prompt): ?array
    {
        $aiService = app(AiProviderService::class);
        $cfg = $aiService->activeConfig(null, 'chat');
        if (! $cfg['configured']) {
            return null;
        }

        $allowed = 'daily_overview, pending_queue, recent_errors, missing_demand, site_health, media_storage, '
            .'find_campaigns ({"query":"","status":""}), find_users ({"query":""}), audit_campaign ({"campaign_id":1}), '
            .'generate_seo ({"topic":"..."}), clear_cache, toggle_maintenance ({"enabled":true|false}), '
            .'campaign_action ({"campaign_id":1,"op":"approve|reject|pin|unpin|feature|unfeature|trending|set_price","price":50,"is_premium":true}), '
            .'user_action ({"user_id":1,"op":"add_ai_credits|verify|unverify|suspend|activate","amount":50}), '
            .'set_home_template ({"template":"minimal_mobile|feature_hub|classic_showcase"}), '
            .'set_hero_mode ({"mode":"hybrid|auto|manual"}), generate_promo_calendar ({"days":7}), '
            .'run_cron_job ({"job":"social|daily|news_pilot|cleanup|all"}), cleanup_media ({"days":30}), '
            .'navigate ({"target":"dashboard|campaigns|users|finance|settings|ai|system_logs|support|reports|growth|social|emails|sms"}), none';

        $sys = "You are ATRBD Super Admin Copilot router. Map the admin's Bangla/English request to EXACTLY ONE allow-listed JSON action.\n"
            ."Allowed actions: {$allowed}\n"
            .'Return ONLY JSON: {"action":"<key>","params":{}}';

        $res = $aiService->generateText($prompt, 160, $sys, 'chat');
        if (empty($res['ok']) || empty($res['text'])) {
            return null;
        }

        $raw = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim((string) $res['text'])) ?? '';
        $decoded = json_decode($raw, true);
        if (! is_array($decoded) && preg_match('/\{[\s\S]*\}/', $raw, $m)) {
            $decoded = json_decode($m[0], true);
        }

        $action = is_array($decoded) ? trim((string) ($decoded['action'] ?? '')) : '';
        $validActions = [...self::READ_ACTIONS, ...self::WRITE_ACTIONS];
        if (! in_array($action, $validActions, true)) {
            return null;
        }

        return [
            'action' => $action,
            'params' => is_array($decoded['params'] ?? null) ? $decoded['params'] : [],
            'engine' => (string) ($res['provider'] ?? 'ai'),
        ];
    }

    /**
     * Build a human-readable preview card for a pending write action.
     *
     * @param  array<string, mixed>  $params
     * @return array{ok: bool, title?: string, description?: string, reply: string, risk?: string, confirm_label?: string, reversible?: bool, params?: array<string, mixed>, links?: list<array{label: string, href: string}>}
     */
    private function buildWritePreview(User $admin, string $actionKey, array $params): array
    {
        if ($actionKey === 'clear_cache') {
            return [
                'ok' => true,
                'title' => 'সাইটের সব ক্যাশ ক্লিয়ার করা হবে',
                'description' => 'Settings, হোমপেজ, ক্যাম্পেইন পুল, অ্যাডমিন ব্যাজ, বিজ্ঞাপন, সাইটম্যাপ, AI RAG ও Blade ভিউ ক্যাশ পরিষ্কার হবে।',
                'reply' => 'ক্যাশ ক্লিয়ার করার আগে আপনার অনুমোদন প্রয়োজন:',
                'risk' => 'low',
                'confirm_label' => 'হ্যাঁ, ক্যাশ ক্লিয়ার করুন',
                'reversible' => false,
                'params' => [],
            ];
        }

        if ($actionKey === 'toggle_maintenance') {
            $enabled = (bool) ($params['enabled'] ?? false);

            return [
                'ok' => true,
                'title' => $enabled ? 'মেইনটেন্যান্স মোড চালু করা হবে' : 'মেইনটেন্যান্স মোড বন্ধ করা হবে',
                'description' => $enabled
                    ? 'সাধারণ ভিজিটররা সাইটে ঢুকতে পারবে না (অ্যাডমিন ও পেমেন্ট কলব্যাক চালু থাকবে)।'
                    : 'সাইটটি সবার জন্য পুনরায় উন্মুক্ত হবে।',
                'reply' => 'মেইনটেন্যান্স মোড পরিবর্তনের আগে অনুমোদন দিন:',
                'risk' => $enabled ? 'high' : 'medium',
                'confirm_label' => $enabled ? 'মেইনটেন্যান্স চালু করুন' : 'মেইনটেন্যান্স বন্ধ করুন',
                'reversible' => true,
                'params' => ['enabled' => $enabled],
            ];
        }

        if ($actionKey === 'campaign_action') {
            $campaignId = (int) ($params['campaign_id'] ?? 0);
            $op = (string) ($params['op'] ?? '');
            $camp = Campaign::find($campaignId);
            if (! $camp) {
                return ['ok' => false, 'reply' => "ক্যাম্পেইন #{$campaignId} পাওয়া যায়নি।", 'links' => [['label' => 'ক্যাম্পেইন তালিকা', 'href' => '/admin/campaigns']]];
            }
            $labelMap = [
                'approve' => ['অ্যাপ্রুভ (Published)', 'low'],
                'reject' => ['ড্রাফট / বন্ধ (Draft)', 'medium'],
                'pin' => ['শীর্ষে পিন (Pin)', 'low'],
                'unpin' => ['আনপিন (Unpin)', 'low'],
                'feature' => ['ফিচারড (Featured)', 'low'],
                'unfeature' => ['আনফিচার (Unfeature)', 'low'],
                'trending' => ['ট্রেন্ডিং (Trending)', 'low'],
                'untrending' => ['ট্রেন্ডিং বন্ধ', 'low'],
                'set_price' => [(bool) ($params['is_premium'] ?? false) ? 'প্রিমিয়াম দাম ৳'.number_format((float) ($params['price'] ?? 0), 0).' সেট' : 'ফ্রি করা হবে', 'medium'],
            ];
            if (! isset($labelMap[$op])) {
                return ['ok' => false, 'reply' => 'অননুমোদিত ক্যাম্পেইন অ্যাকশন।'];
            }
            $title = $camp->title_bn ?: $camp->title;

            return [
                'ok' => true,
                'title' => "ক্যাম্পেইন #{$camp->id}: {$labelMap[$op][0]}",
                'description' => "ফ্রেম: \"{$title}\" — বর্তমান স্ট্যাটাস: {$camp->status} | দাম: ৳".number_format((float) ($camp->price ?? 0), 0),
                'reply' => 'পরিবর্তনটি নিশ্চিত করতে নিচে অনুমোদন করুন (পরে Undo করা যাবে):',
                'risk' => $labelMap[$op][1],
                'confirm_label' => 'অনুমোদন করুন',
                'reversible' => true,
                'params' => [
                    'campaign_id' => $camp->id,
                    'op' => $op,
                    'is_premium' => (bool) ($params['is_premium'] ?? false),
                    'price' => max(0, min(50000, (float) ($params['price'] ?? 0))),
                ],
            ];
        }

        if ($actionKey === 'user_action') {
            $userId = (int) ($params['user_id'] ?? 0);
            $op = (string) ($params['op'] ?? '');
            $target = User::find($userId);
            if (! $target) {
                return ['ok' => false, 'reply' => "ইউজার #{$userId} পাওয়া যায়নি।", 'links' => [['label' => 'ইউজার তালিকা', 'href' => '/admin/users']]];
            }
            if ($op === 'suspend' && $target->id === $admin->id) {
                return ['ok' => false, 'reply' => 'নিরাপত্তার স্বার্থে নিজের সুপার অ্যাডমিন অ্যাকাউন্ট সাসপেন্ড করা যাবে না।'];
            }
            $amount = max(1, min(5000, (int) ($params['amount'] ?? 50)));
            $desc = match ($op) {
                'add_ai_credits' => "ইউজার \"{$target->name}\" কে +{$amount}টি AI বোনাস ক্রেডিট যোগ করা হবে (বর্তমান: ".(int) ($target->ai_bonus_credits ?? 0).')।',
                'verify' => "\"{$target->name}\" কে অফিসিয়াল ভেরিফায়েড ব্যাজ দেওয়া হবে।",
                'unverify' => "\"{$target->name}\" এর ভেরিফায়েড ব্যাজ সরানো হবে।",
                'suspend' => "\"{$target->name}\" অ্যাকাউন্ট সাময়িকভাবে সাসপেন্ড হবে।",
                'activate' => "\"{$target->name}\" অ্যাকাউন্ট পুনরায় সক্রিয় করা হবে।",
                default => null,
            };
            if ($desc === null) {
                return ['ok' => false, 'reply' => 'অননুমোদিত ইউজার অ্যাকশন।'];
            }

            return [
                'ok' => true,
                'title' => "ইউজার #{$target->id} ({$target->name})",
                'description' => $desc,
                'reply' => 'অনুমোদন না করা পর্যন্ত ইউজারের কোনো তথ্য বদলাবে না:',
                'risk' => $op === 'suspend' ? 'high' : 'low',
                'confirm_label' => $op === 'suspend' ? 'হ্যাঁ, সাসপেন্ড করুন' : 'অনুমোদন করুন',
                'reversible' => true,
                'params' => ['user_id' => $target->id, 'op' => $op, 'amount' => $amount],
            ];
        }

        if ($actionKey === 'set_home_template') {
            $tpl = (string) ($params['template'] ?? '');
            if (! in_array($tpl, ['minimal_mobile', 'feature_hub', 'classic_showcase'], true)) {
                return ['ok' => false, 'reply' => 'অবৈধ হোমপেজ টেম্পলেট। বৈধ মান: `minimal_mobile`, `feature_hub`, `classic_showcase`।'];
            }
            $current = (string) PlatformSetting::get('home_layout_template', 'minimal_mobile');

            return [
                'ok' => true,
                'title' => "হোমপেজ টেম্পলেট → {$tpl}",
                'description' => "বর্তমান টেম্পলেট: {$current} → নতুন: {$tpl}।",
                'reply' => 'হোমপেজ লেআউট বদলানোর আগে অনুমোদন দিন (Undo সাপোর্ট আছে):',
                'risk' => 'low',
                'confirm_label' => 'টেম্পলেট পরিবর্তন করুন',
                'reversible' => true,
                'params' => ['template' => $tpl],
            ];
        }

        if ($actionKey === 'set_hero_mode') {
            $mode = (string) ($params['mode'] ?? '');
            if (! in_array($mode, ['hybrid', 'auto', 'manual'], true)) {
                return ['ok' => false, 'reply' => 'অবৈধ হিরো স্লাইডার মোড। বৈধ মান: `hybrid`, `auto`, `manual`।'];
            }
            $current = (string) PlatformSetting::get('hero_slider_mode', 'hybrid');

            return [
                'ok' => true,
                'title' => "হিরো স্লাইডার মোড → {$mode}",
                'description' => "বর্তমান মোড: {$current} → নতুন: {$mode}।",
                'reply' => 'হিরো স্লাইডার মোড বদলানোর আগে অনুমোদন দিন:',
                'risk' => 'low',
                'confirm_label' => 'মোড আপডেট করুন',
                'reversible' => true,
                'params' => ['mode' => $mode],
            ];
        }

        if ($actionKey === 'save_seo_meta') {
            $title = trim((string) ($params['meta_title'] ?? ''));
            $desc = trim((string) ($params['meta_description'] ?? ''));
            $kw = trim((string) ($params['meta_keywords'] ?? ''));
            if ($title === '' || $desc === '') {
                return ['ok' => false, 'reply' => 'SEO টাইটেল ও ডেসক্রিপশন ফাঁকা রাখা যাবে না।'];
            }

            return [
                'ok' => true,
                'title' => 'সাইট SEO মেটা আপডেট করা হবে',
                'description' => "Title: {$title}\nDesc: ".mb_strimwidth($desc, 0, 120, '...'),
                'reply' => 'লাইভ সাইটের মেটা ট্যাগ আপডেট করার আগে অনুমোদন করুন:',
                'risk' => 'medium',
                'confirm_label' => 'SEO সেভ করুন',
                'reversible' => true,
                'params' => ['meta_title' => $title, 'meta_description' => $desc, 'meta_keywords' => $kw],
            ];
        }

        if ($actionKey === 'generate_promo_calendar') {
            $days = max(1, min(30, (int) ($params['days'] ?? 7)));

            return [
                'ok' => true,
                'title' => "{$days} দিনের প্রোমো ক্যালেন্ডার ড্রাফট",
                'description' => "Facebook, YouTube ও LinkedIn-এর জন্য আগামী {$days} দিনের ড্রাফট পোস্ট তৈরি হবে (স্বয়ংক্রিয়ভাবে পাবলিশ হবে না — আগে অনুমোদন কিউতে থাকবে)।",
                'reply' => 'ড্রাফট তৈরি করতে নিচে অনুমোদন দিন:',
                'risk' => 'low',
                'confirm_label' => "{$days} দিনের ড্রাফট বানান",
                'reversible' => false,
                'params' => ['days' => $days],
            ];
        }

        if ($actionKey === 'run_cron_job') {
            $job = (string) ($params['job'] ?? 'all');
            if (! in_array($job, ['social', 'daily', 'news_pilot', 'cleanup', 'all'], true)) {
                $job = 'all';
            }

            return [
                'ok' => true,
                'title' => "ক্রন জব চালু: {$job}",
                'description' => "সার্ভার শিডিউল জব `{$job}` এখনই ম্যানুয়ালি চালানো হবে।",
                'reply' => 'ক্রন জব চালানোর আগে অনুমোদন করুন:',
                'risk' => 'medium',
                'confirm_label' => "এখনই {$job} চালান",
                'reversible' => false,
                'params' => ['job' => $job],
            ];
        }

        // cleanup_media
        $days = max(7, min(365, (int) ($params['days'] ?? 30)));

        return [
            'ok' => true,
            'title' => "{$days} দিনের পুরোনো জেনারেটেড মিডিয়া ক্লিন",
            'description' => "কিউতে থাকা পোস্ট বাদ দিয়ে {$days} দিনের পুরোনো `social-cards` ও `social-reels` ফাইল মুছে স্পেস ফ্রি করা হবে।",
            'reply' => 'ডিলিট করা ফাইল Undo করা যাবে না — নিশ্চিত হলে অনুমোদন করুন:',
            'risk' => 'high',
            'confirm_label' => 'হ্যাঁ, ক্লিন করুন',
            'reversible' => false,
            'params' => ['days' => $days],
        ];
    }

    /**
     * Execute strictly allow-listed write operations (only after explicit Super Admin confirmation).
     *
     * @param  array<string, mixed>  $params
     * @return array{reply: string, undo_payload: array<string, mixed>|null, links: list<array{label: string, href: string}>}
     */
    private function executeWriteAction(User $admin, string $actionKey, array $params): array
    {
        if ($actionKey === 'clear_cache') {
            PlatformSetting::clearCache();
            SitemapController::clearCache();
            AiUsageService::clearRagCache();
            foreach ([
                'home:payload:v1',
                'active_campaigns_pool_v2',
                'inertia:admin_badges',
                'inertia:ads:guest',
                'inertia:ads:user',
                'inertia:ads:pro',
                'inertia:ads:admin',
            ] as $key) {
                Cache::forget($key);
            }
            try {
                Artisan::call('view:clear');
            } catch (\Throwable) {
            }

            return [
                'reply' => '✅ সাইটের সব ক্যাশ সফলভাবে পরিষ্কার করা হয়েছে!',
                'undo_payload' => null,
                'links' => [
                    ['label' => 'হোমপেজ দেখুন', 'href' => '/'],
                    ['label' => 'সিস্টেম লগ', 'href' => '/admin/system-logs'],
                ],
            ];
        }

        if ($actionKey === 'toggle_maintenance') {
            $prev = (bool) PlatformSetting::get('maintenance_mode', false);
            $enabled = (bool) ($params['enabled'] ?? false);
            PlatformSetting::set('maintenance_mode', $enabled, 'boolean');
            PlatformSetting::clearCache();

            return [
                'reply' => $enabled
                    ? '⚠️ মেইনটেন্যান্স মোড **চালু** করা হয়েছে।'
                    : '✅ মেইনটেন্যান্স মোড **বন্ধ** করা হয়েছে। সাইট সবার জন্য উন্মুক্ত!',
                'undo_payload' => ['type' => 'settings', 'values' => ['maintenance_mode' => $prev]],
                'links' => [['label' => 'সাইট সেটিংস', 'href' => '/admin/settings']],
            ];
        }

        if ($actionKey === 'campaign_action') {
            $camp = Campaign::findOrFail((int) ($params['campaign_id'] ?? 0));
            $prev = [
                'status' => $camp->status,
                'is_pinned' => (bool) $camp->is_pinned,
                'is_featured' => (bool) $camp->is_featured,
                'is_trending' => (bool) $camp->is_trending,
                'is_premium' => (bool) $camp->is_premium,
                'price' => (float) ($camp->price ?? 0),
            ];
            $op = (string) ($params['op'] ?? '');
            if ($op === 'set_price') {
                $camp->is_premium = (bool) ($params['is_premium'] ?? false);
                $camp->price = max(0, min(50000, (float) ($params['price'] ?? 0)));
            } else {
                match ($op) {
                    'approve' => $camp->status = 'published',
                    'reject' => $camp->status = 'draft',
                    'pin' => $camp->is_pinned = true,
                    'unpin' => $camp->is_pinned = false,
                    'feature' => $camp->is_featured = true,
                    'unfeature' => $camp->is_featured = false,
                    'trending' => $camp->is_trending = true,
                    'untrending' => $camp->is_trending = false,
                    default => null,
                };
            }
            $camp->save();

            return [
                'reply' => "✅ ক্যাম্পেইন #{$camp->id} ({$op}) সফলভাবে আপডেট হয়েছে!",
                'undo_payload' => ['type' => 'campaign', 'id' => $camp->id, 'values' => $prev],
                'links' => [['label' => 'ক্যাম্পেইন দেখুন', 'href' => '/admin/campaigns']],
            ];
        }

        if ($actionKey === 'user_action') {
            $target = User::findOrFail((int) ($params['user_id'] ?? 0));
            $op = (string) ($params['op'] ?? '');
            if ($op === 'suspend' && $target->id === $admin->id) {
                throw new \RuntimeException('নিজের অ্যাকাউন্ট সাসপেন্ড করা যাবে না।');
            }
            $prev = [
                'status' => $target->status,
                'is_verified' => (bool) $target->is_verified,
                'ai_bonus_credits' => (int) ($target->ai_bonus_credits ?? 0),
            ];

            if ($op === 'add_ai_credits') {
                $amount = max(1, min(5000, (int) ($params['amount'] ?? 50)));
                $target->ai_bonus_credits = ((int) ($target->ai_bonus_credits ?? 0)) + $amount;
                $target->save();
                $reply = "✅ {$target->name} কে +{$amount}টি AI ক্রেডিট দেওয়া হয়েছে (নতুন ব্যালেন্স: {$target->ai_bonus_credits})।";
            } elseif ($op === 'verify') {
                $target->is_verified = true;
                $target->save();
                $reply = "✅ {$target->name} কে ভেরিফায়েড করা হয়েছে।";
            } elseif ($op === 'unverify') {
                $target->is_verified = false;
                $target->save();
                $reply = "✅ {$target->name} এর ভেরিফায়েড ব্যাজ সরানো হয়েছে।";
            } elseif ($op === 'suspend') {
                $target->status = 'suspended';
                $target->save();
                $reply = "⚠️ {$target->name} অ্যাকাউন্ট সাসপেন্ড করা হয়েছে।";
            } else {
                $target->status = 'active';
                $target->save();
                $reply = "✅ {$target->name} অ্যাকাউন্ট সক্রিয় করা হয়েছে।";
            }

            return [
                'reply' => $reply,
                'undo_payload' => ['type' => 'user', 'id' => $target->id, 'values' => $prev],
                'links' => [['label' => 'ইউজার প্রোফাইল', 'href' => "/admin/users/{$target->id}"]],
            ];
        }

        if ($actionKey === 'set_home_template') {
            $prev = (string) PlatformSetting::get('home_layout_template', 'minimal_mobile');
            $tpl = (string) ($params['template'] ?? 'minimal_mobile');
            PlatformSetting::set('home_layout_template', $tpl, 'string');
            PlatformSetting::clearCache();
            Cache::forget('home:payload:v1');

            return [
                'reply' => "✅ হোমপেজ টেম্পলেট **{$tpl}** সেট করা হয়েছে!",
                'undo_payload' => ['type' => 'settings', 'values' => ['home_layout_template' => $prev]],
                'links' => [['label' => 'হোমপেজ দেখুন', 'href' => '/'], ['label' => 'হোমপেজ বিল্ডার', 'href' => '/admin/settings?tab=homepage']],
            ];
        }

        if ($actionKey === 'set_hero_mode') {
            $prev = (string) PlatformSetting::get('hero_slider_mode', 'hybrid');
            $mode = (string) ($params['mode'] ?? 'hybrid');
            PlatformSetting::set('hero_slider_mode', $mode, 'string');
            PlatformSetting::clearCache();
            Cache::forget('home:payload:v1');

            return [
                'reply' => "✅ হিরো স্লাইডার মোড **{$mode}** সেট করা হয়েছে!",
                'undo_payload' => ['type' => 'settings', 'values' => ['hero_slider_mode' => $prev]],
                'links' => [['label' => 'হিরো স্লাইডার সেটিংস', 'href' => '/admin/settings?tab=hero']],
            ];
        }

        if ($actionKey === 'save_seo_meta') {
            $prev = [
                'meta_title' => (string) PlatformSetting::get('meta_title', ''),
                'meta_description' => (string) PlatformSetting::get('meta_description', ''),
                'meta_keywords' => (string) PlatformSetting::get('meta_keywords', ''),
            ];
            PlatformSetting::set('meta_title', (string) ($params['meta_title'] ?? ''), 'string');
            PlatformSetting::set('meta_description', (string) ($params['meta_description'] ?? ''), 'string');
            PlatformSetting::set('meta_keywords', (string) ($params['meta_keywords'] ?? ''), 'string');
            PlatformSetting::clearCache();

            return [
                'reply' => '✅ সাইটের SEO মেটা ট্যাগ সফলভাবে আপডেট করা হয়েছে!',
                'undo_payload' => ['type' => 'settings', 'values' => $prev],
                'links' => [['label' => 'SEO সেটিংস', 'href' => '/admin/settings']],
            ];
        }

        if ($actionKey === 'generate_promo_calendar') {
            $days = max(1, min(30, (int) ($params['days'] ?? 7)));
            $res = app(PromoCalendarService::class)->generateDays($days, $admin->id, ['facebook', 'youtube', 'linkedin'], 'approval');

            return [
                'reply' => ! empty($res['ok'])
                    ? "✅ {$days} দিনের প্রোমো ড্রাফট সম্পন্ন! নতুন তৈরি: **{$res['created']}টি**, স্কিপ (আগে ছিল): **{$res['skipped']}টি**।"
                    : '⚠️ '.($res['message'] ?? 'প্রোমো ড্রাফট তৈরি করা যায়নি।'),
                'undo_payload' => null,
                'links' => [['label' => 'প্রোমো ক্যালেন্ডার দেখুন', 'href' => '/admin/social-automation']],
            ];
        }

        if ($actionKey === 'run_cron_job') {
            $job = (string) ($params['job'] ?? 'all');
            $res = app(CronRunnerService::class)->runJob($job, 'copilot', false);

            return [
                'reply' => ! empty($res['ok'])
                    ? "✅ ক্রন জব `{$job}` সম্পন্ন ({$res['status']}): {$res['summary']}"
                    : "⚠️ ক্রন জব `{$job}` ব্যর্থ: ".($res['error'] ?? $res['summary']),
                'undo_payload' => null,
                'links' => [['label' => 'সিস্টেম ও ক্রন লগ', 'href' => '/admin/system-logs']],
            ];
        }

        // cleanup_media
        $days = max(7, min(365, (int) ($params['days'] ?? 30)));
        $res = app(CronRunnerService::class)->cleanupOldMedia($days);

        return [
            'reply' => "✅ {$days} দিনের পুরোনো **{$res['deleted_files']}টি** ফাইল মুছে **{$res['freed_mb']} MB** স্পেস ফ্রি করা হয়েছে।",
            'undo_payload' => null,
            'links' => [['label' => 'সিস্টেম লগ', 'href' => '/admin/system-logs']],
        ];
    }

    /**
     * Execute strictly allow-listed read / navigate actions.
     *
     * @param  array<string, mixed>  $params
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function executeReadAction(string $actionKey, array $params): array
    {
        return match ($actionKey) {
            'daily_overview' => $this->readDailyOverview(),
            'pending_queue' => $this->readPendingQueue(),
            'recent_errors' => $this->readRecentErrors(),
            'missing_demand' => $this->readMissingDemand(),
            'site_health' => $this->readSiteHealth(),
            'media_storage' => $this->readMediaStorage(),
            'find_campaigns' => $this->readFindCampaigns((string) ($params['query'] ?? ''), (string) ($params['status'] ?? '')),
            'find_users' => $this->readFindUsers((string) ($params['query'] ?? '')),
            'audit_campaign' => $this->readAuditCampaign((int) ($params['campaign_id'] ?? 0)),
            'generate_seo' => $this->readGenerateSeo((string) ($params['topic'] ?? '')),
            'navigate' => $this->readNavigate((string) ($params['target'] ?? 'dashboard')),
            default => [
                'reply' => 'অনুরোধটি বোঝা যায়নি। নিচের কুইক কমান্ডগুলো চেষ্টা করুন।',
                'summary' => 'অজানা রিড অ্যাকশন',
                'metrics' => [],
                'items' => [],
                'links' => [],
            ],
        };
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readDailyOverview(): array
    {
        $todayStart = now('Asia/Dhaka')->startOfDay()->utc();

        $todaySales = Schema::hasTable('payment_transactions')
            ? (float) PaymentTransaction::where('status', 'paid')->where('created_at', '>=', $todayStart)->sum('amount')
            : 0.0;
        $totalSales = Schema::hasTable('payment_transactions')
            ? (float) PaymentTransaction::where('status', 'paid')->sum('amount')
            : 0.0;
        $pendingPayments = Schema::hasTable('payment_transactions')
            ? PaymentTransaction::where('status', 'pending')->count()
            : 0;
        $newUsersToday = Schema::hasTable('users') ? User::where('created_at', '>=', $todayStart)->count() : 0;
        $totalUsers = Schema::hasTable('users') ? User::count() : 0;
        $newCampaignsToday = Schema::hasTable('campaigns') ? Campaign::where('created_at', '>=', $todayStart)->count() : 0;
        $totalCampaigns = Schema::hasTable('campaigns') ? Campaign::count() : 0;
        $maintenance = (bool) PlatformSetting::get('maintenance_mode', false);

        return [
            'reply' => sprintf(
                'আজকের (বাংলাদেশ সময়) সারসংক্ষেপ: বিক্রি **৳%s**, নতুন ইউজার **%d জন**, নতুন ফ্রেম **%dটি**। পেন্ডিং পেমেন্ট **%dটি** এবং মেইনটেন্যান্স মোড **%s**।',
                number_format($todaySales, 0),
                $newUsersToday,
                $newCampaignsToday,
                $pendingPayments,
                $maintenance ? 'চালু' : 'বন্ধ',
            ),
            'summary' => "আজকের বিক্রি ৳{$todaySales}, নতুন ইউজার {$newUsersToday}",
            'metrics' => [
                ['label' => 'আজকের আয়', 'value' => '৳'.number_format($todaySales, 0)],
                ['label' => 'মোট আয়', 'value' => '৳'.number_format($totalSales, 0)],
                ['label' => 'নতুন / মোট ইউজার', 'value' => "{$newUsersToday} / {$totalUsers}"],
                ['label' => 'নতুন / মোট ফ্রেম', 'value' => "{$newCampaignsToday} / {$totalCampaigns}"],
            ],
            'items' => [],
            'links' => [
                ['label' => 'আয়-ব্যয় ও ফাইন্যান্স', 'href' => '/admin/finance'],
                ['label' => 'ইউজার তালিকা', 'href' => '/admin/users'],
                ['label' => 'ক্যাম্পেইনসমূহ', 'href' => '/admin/campaigns'],
            ],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readPendingQueue(): array
    {
        $campaigns = Schema::hasTable('campaigns') ? Campaign::where('status', 'pending')->count() : 0;
        $resources = Schema::hasTable('design_resources') ? DesignResource::where('status', 'pending')->count() : 0;
        $kyc = Schema::hasTable('kyc_verifications') ? KycVerification::where('status', 'pending')->count() : 0;
        $withdrawals = Schema::hasTable('wallet_transactions') ? WalletTransaction::where('type', 'withdraw')->where('status', 'pending')->count() : 0;
        $reports = Schema::hasTable('reports') ? Report::where('status', 'pending')->count() : 0;
        $tickets = Schema::hasTable('support_tickets') ? SupportTicket::whereIn('status', ['open', 'in_progress'])->count() : 0;
        $supporters = Schema::hasTable('campaign_supporters') ? CampaignSupporter::where('status', 'pending')->whereNotNull('photo_url')->where('photo_url', '!=', '')->count() : 0;
        $total = $campaigns + $resources + $kyc + $withdrawals + $reports + $tickets + $supporters;

        $items = [
            ['title' => 'পেন্ডিং ক্যাম্পেইন / ফ্রেম', 'subtitle' => 'অ্যাপ্রুভালের অপেক্ষায়', 'badge' => "{$campaigns}টি", 'href' => '/admin/campaigns'],
            ['title' => 'পেন্ডিং KYC আবেদন', 'subtitle' => 'ক্রিয়েটর ভেরিফিকেশন', 'badge' => "{$kyc}টি", 'href' => '/admin/photocard-hub'],
            ['title' => 'পেন্ডিং উইথড্রয়াল', 'subtitle' => 'পেমেন্ট রিভিউ বাকি', 'badge' => "{$withdrawals}টি", 'href' => '/admin/finance'],
            ['title' => 'ওপেন সাপোর্ট টিকেট', 'subtitle' => 'ইউজার মেসেজ উত্তর বাকি', 'badge' => "{$tickets}টি", 'href' => '/admin/support'],
            ['title' => 'পেন্ডিং অভিযোগ / রিপোর্ট', 'subtitle' => 'মডারেশন বাকি', 'badge' => "{$reports}টি", 'href' => '/admin/reports'],
            ['title' => 'পেন্ডিং ডিজাইন রিসোর্স', 'subtitle' => 'ফাইল রিভিউ বাকি', 'badge' => "{$resources}টি", 'href' => '/admin/photocard-hub'],
        ];

        return [
            'reply' => $total > 0
                ? "বর্তমানে মোট **{$total}টি পেন্ডিং কাজ** আপনার রিভিউয়ের অপেক্ষায় আছে। যেমন: লিখুন `পেন্ডিং ফ্রেম দেখাও` অথবা `ক্যাম্পেইন #5 অ্যাপ্রুভ করো`।"
                : 'দারুণ! এই মুহূর্তে কোনো পেন্ডিং কাজ জমে নেই।',
            'summary' => "মোট {$total}টি পেন্ডিং কাজ",
            'metrics' => [
                ['label' => 'মোট পেন্ডিং', 'value' => "{$total}টি"],
                ['label' => 'পেন্ডিং ফ্রেম', 'value' => "{$campaigns}টি"],
                ['label' => 'উইথড্রয়াল', 'value' => "{$withdrawals}টি"],
                ['label' => 'টিকেট', 'value' => "{$tickets}টি"],
            ],
            'items' => $items,
            'links' => [
                ['label' => 'ক্যাম্পেইন রিভিউ', 'href' => '/admin/campaigns'],
                ['label' => 'ফাইন্যান্স', 'href' => '/admin/finance'],
            ],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readFindCampaigns(string $query, string $status): array
    {
        $q = Campaign::query()->latest();
        if ($status !== '') {
            $q->where('status', $status);
        }
        $trim = trim($query);
        if ($trim !== '') {
            if (ctype_digit($trim)) {
                $q->whereKey((int) $trim);
            } else {
                $q->where(function ($sub) use ($trim): void {
                    $sub->where('title', 'like', "%{$trim}%")
                        ->orWhere('title_bn', 'like', "%{$trim}%")
                        ->orWhere('slug', 'like', "%{$trim}%")
                        ->orWhere('tags', 'like', "%{$trim}%");
                });
            }
        }
        $rows = $q->take(8)->get(['id', 'title', 'title_bn', 'status', 'is_premium', 'price', 'is_pinned']);
        $items = $rows->map(fn (Campaign $c): array => [
            'title' => "#{$c->id} ".($c->title_bn ?: $c->title),
            'subtitle' => $c->status.($c->is_pinned ? ' • Pinned' : '').($c->is_premium ? ' • ৳'.number_format((float) $c->price, 0) : ' • Free'),
            'badge' => $c->status,
            'href' => '/admin/campaigns',
        ])->all();

        return [
            'reply' => count($items) > 0
                ? '**'.count($items).'টি ক্যাম্পেইন** পাওয়া গেছে। সরাসরি পরিবর্তন করতে লিখুন: যেমন `ক্যাম্পেইন #'.$rows->first()->id.' অ্যাপ্রুভ করো` বা `ক্যাম্পেইন #'.$rows->first()->id.' পিন করো`।'
                : 'ম্যাচিং কোনো ক্যাম্পেইন পাওয়া যায়নি।',
            'summary' => count($items).'টি ক্যাম্পেইন পাওয়া গেছে',
            'metrics' => [],
            'items' => $items,
            'links' => [['label' => 'সব ক্যাম্পেইন', 'href' => '/admin/campaigns']],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readFindUsers(string $query): array
    {
        $q = User::query()->latest();
        $trim = trim($query);
        if ($trim !== '') {
            if (ctype_digit($trim)) {
                $q->whereKey((int) $trim);
            } else {
                $q->where(function ($sub) use ($trim): void {
                    $sub->where('name', 'like', "%{$trim}%")
                        ->orWhere('email', 'like', "%{$trim}%")
                        ->orWhere('phone', 'like', "%{$trim}%");
                });
            }
        }
        $rows = $q->take(6)->get(['id', 'name', 'email', 'role', 'status', 'is_verified', 'wallet_balance', 'ai_bonus_credits']);
        $items = $rows->map(fn (User $u): array => [
            'title' => "#{$u->id} {$u->name}".($u->is_verified ? ' ✓' : ''),
            'subtitle' => "{$u->email} • {$u->role} • AI: ".(int) ($u->ai_bonus_credits ?? 0).' • ৳'.number_format((float) ($u->wallet_balance ?? 0), 0),
            'badge' => $u->status,
            'href' => "/admin/users/{$u->id}",
        ])->all();

        return [
            'reply' => count($items) > 0
                ? '**'.count($items).'জন ইউজার** পাওয়া গেছে। যেমন লিখতে পারেন: `ইউজার #'.$rows->first()->id.' কে ৫০ ক্রেডিট দাও` বা `ইউজার #'.$rows->first()->id.' ভেরিফাই করো`।'
                : 'এই নামে/ইমেইলে কোনো ইউজার পাওয়া যায়নি।',
            'summary' => count($items).'জন ইউজার পাওয়া গেছে',
            'metrics' => [],
            'items' => $items,
            'links' => [['label' => 'ইউজার ম্যানেজমেন্ট', 'href' => '/admin/users']],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readAuditCampaign(int $campaignId): array
    {
        $camp = Campaign::find($campaignId);
        if (! $camp) {
            return [
                'reply' => "ক্যাম্পেইন #{$campaignId} পাওয়া যায়নি।",
                'summary' => 'ক্যাম্পেইন পাওয়া যায়নি',
                'metrics' => [],
                'items' => [],
                'links' => [['label' => 'ক্যাম্পেইন তালিকা', 'href' => '/admin/campaigns']],
            ];
        }

        $sensitive = app(NewsAutomationService::class)->detectSensitiveTopic(
            $camp->title.' '.$camp->title_bn,
            (string) ($camp->description.' '.$camp->description_bn)
        );
        $notes = [];
        if ($sensitive) {
            $notes[] = ['title' => "সংবেদনশীল বিষয়: {$sensitive}", 'subtitle' => 'অ্যাপ্রুভালের আগে ছবি যাচাই করুন', 'badge' => 'সতর্কতা'];
        }
        if (trim((string) $camp->title_bn) === '') {
            $notes[] = ['title' => 'বাংলা শিরোনাম ফাঁকা', 'subtitle' => 'সার্চ র‍্যাঙ্কিংয়ের জন্য title_bn যোগ করুন', 'badge' => 'SEO'];
        }
        if (trim((string) $camp->tags) === '') {
            $notes[] = ['title' => 'ট্যাগ ফাঁকা আছে', 'subtitle' => '৫টি প্রাসঙ্গিক ট্যাগ দিলে সার্চে সহজে আসবে', 'badge' => 'SEO'];
        }
        if ($notes === []) {
            $notes[] = ['title' => 'নিরাপদ ও প্রকাশযোগ্য', 'subtitle' => 'কোনো ঝুঁকিপূর্ণ কীওয়ার্ড বা SEO ঘাটতি পাওয়া যায়নি', 'badge' => 'OK'];
        }

        return [
            'reply' => "ক্যাম্পেইন **#{$camp->id} ({$camp->title})** অডিট রিপোর্ট প্রস্তুত:",
            'summary' => "অডিট: ক্যাম্পেইন #{$camp->id}",
            'metrics' => [
                ['label' => 'ঝুঁকি স্তর', 'value' => $sensitive ? 'মাঝারি' : 'কম'],
                ['label' => 'স্ট্যাটাস', 'value' => $camp->status],
            ],
            'items' => $notes,
            'links' => [['label' => 'ক্যাম্পেইন ম্যানেজার', 'href' => '/admin/campaigns']],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readGenerateSeo(string $topic): array
    {
        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $cleanTopic = trim($topic) !== '' ? trim($topic) : 'ফটো ফ্রেম, টুইবন ও নিউজ ফটো কার্ড';
        $metaTitle = Str::limit("{$cleanTopic} | {$siteName}", 60, '');
        $metaDesc = Str::limit("{$siteName}-তে {$cleanTopic} তৈরি করুন মাত্র ১ ক্লিকে। ফ্রি ও HD কোয়ালিটিতে ডাউনলোড ও শেয়ার করুন।", 155, '');
        $metaKw = "{$cleanTopic}, photo frame, twibbon bangladesh, news card, atrbd";

        $ai = app(AiProviderService::class);
        if ($ai->activeConfig(null, 'copy')['configured']) {
            $res = $ai->generateText(
                prompt: "Return strict JSON only: {\"meta_title\":\"<=60 chars Bangla\",\"meta_description\":\"<=150 chars Bangla\",\"meta_keywords\":\"8 comma separated keywords\"} for {$siteName} topic: {$cleanTopic}",
                maxTokens: 260,
                systemPrompt: 'Output valid JSON only.',
                task: 'copy',
            );
            $raw = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim((string) ($res['text'] ?? ''))) ?? '';
            $decoded = json_decode($raw, true);
            if (is_array($decoded) && ! empty($decoded['meta_title']) && ! empty($decoded['meta_description'])) {
                $metaTitle = Str::limit(trim((string) $decoded['meta_title']), 70, '');
                $metaDesc = Str::limit(trim((string) $decoded['meta_description']), 165, '');
                $metaKw = trim((string) ($decoded['meta_keywords'] ?? $metaKw));
            }
        }

        return [
            'reply' => "**SEO মেটা ড্রাফট প্রস্তুত:**\n- **Title:** {$metaTitle}\n- **Description:** {$metaDesc}\n- **Keywords:** `{$metaKw}`\n\nসেভ করতে চাইলে `/admin/settings` পেজে গিয়ে বসান।",
            'summary' => "SEO ড্রাফট: {$cleanTopic}",
            'metrics' => [],
            'items' => [],
            'links' => [['label' => 'SEO সেটিংস খুলুন', 'href' => '/admin/settings']],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readMediaStorage(): array
    {
        $stats = app(CronRunnerService::class)->mediaStorageStats();

        return [
            'reply' => "জেনারেটেড মিডিয়া স্টোরেজ ব্যবহার: মোট **{$stats['total_mb']} MB** (কার্ড: {$stats['cards_count']}টি, রিল: {$stats['reels_count']}টি)।\nপরিষ্কার করতে লিখুন: `৩০ দিনের পুরোনো মিডিয়া ক্লিন করো`।",
            'summary' => "মিডিয়া স্টোরেজ {$stats['total_mb']} MB",
            'metrics' => [
                ['label' => 'মোট স্পেস', 'value' => "{$stats['total_mb']} MB"],
                ['label' => 'সোশ্যাল কার্ড', 'value' => "{$stats['cards_count']}টি ({$stats['cards_mb']} MB)"],
                ['label' => 'ভিডিও রিল', 'value' => "{$stats['reels_count']}টি ({$stats['reels_mb']} MB)"],
            ],
            'items' => [],
            'links' => [['label' => 'সোশ্যাল অটোমেশন', 'href' => '/admin/social-automation']],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readRecentErrors(): array
    {
        $logPath = storage_path('logs/laravel.log');
        $logSizeKb = is_file($logPath) ? (int) round((filesize($logPath) ?: 0) / 1024) : 0;
        $errors = [];

        if (is_file($logPath) && is_readable($logPath)) {
            $size = filesize($logPath) ?: 0;
            $readBytes = min($size, 65536);
            $fp = @fopen($logPath, 'rb');
            if ($fp) {
                if ($size > $readBytes) {
                    fseek($fp, -$readBytes, SEEK_END);
                }
                $chunk = fread($fp, $readBytes) ?: '';
                fclose($fp);
                $lines = preg_split('/\r\n|\r|\n/', trim($chunk)) ?: [];
                foreach (array_reverse($lines) as $line) {
                    if (preg_match('/^\[([^\]]+)\]\s+[a-zA-Z0-9_-]+\.(ERROR|CRITICAL|ALERT|EMERGENCY):\s*(.+)$/', $line, $m)) {
                        $errors[] = [
                            'title' => mb_strimwidth($this->redactSecrets($m[3]), 0, 120, '...'),
                            'subtitle' => $m[1],
                            'badge' => $m[2],
                            'href' => '/admin/system-logs',
                        ];
                        if (count($errors) >= 6) {
                            break;
                        }
                    }
                }
            }
        }

        return [
            'reply' => count($errors) > 0
                ? 'সর্বশেষ লগ ফাইল থেকে **'.count($errors).'টি এরর এন্ট্রি** পাওয়া গেছে (নিরাপত্তার স্বার্থে সিক্রেট/টোকেন লুকানো হয়েছে):'
                : 'দারুণ! সর্বশেষ লগ অংশে কোনো `ERROR` বা `CRITICAL` এন্ট্রি পাওয়া যায়নি।',
            'summary' => count($errors).'টি সাম্প্রতিক এরর',
            'metrics' => [
                ['label' => 'এরর পাওয়া গেছে', 'value' => count($errors).'টি'],
                ['label' => 'লগ ফাইল সাইজ', 'value' => "{$logSizeKb} KB"],
            ],
            'items' => $errors,
            'links' => [['label' => 'সম্পূর্ণ সিস্টেম লগ দেখুন', 'href' => '/admin/system-logs']],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readMissingDemand(): array
    {
        $items = [];
        if (Schema::hasTable('ai_chat_logs')) {
            $noisePattern = '/^(hi|hello|hey|ok|thanks|thank you|help|হাই|হ্যালো|সালাম|আসসালামু.*|নমস্কার|ধন্যবাদ|শুকরিয়া|শুকরিয়া)$/iu';
            $toolOnlyPattern = '/(ভয়েস|ভয়েস|voice|অডিও|tts|বট|bot|টেলিগ্রাম|telegram|হোয়াটসঅ্যাপ|হোয়াটসঅ্যাপ|whatsapp|পেমেন্ট|বিকাশ|bkash|payment|প্রাইসিং|pricing|চেকার|checker|অডিট|audit|কীভাবে|help|সাহায্য|নিয়ম|পদ্ধতি)/iu';

            $items = AiChatLog::query()
                ->where('mode', 'chat')
                ->where('matched_count', 0)
                ->where('prompt', '!=', '')
                ->selectRaw('prompt, COUNT(*) as hits, MAX(created_at) as last_seen')
                ->groupBy('prompt')
                ->orderByDesc('hits')
                ->orderByDesc('last_seen')
                ->limit(30)
                ->get()
                ->reject(function ($row) use ($noisePattern, $toolOnlyPattern): bool {
                    $p = trim((string) $row->prompt);

                    return mb_strlen($p) < 3
                        || (bool) preg_match($noisePattern, $p)
                        || (bool) preg_match($toolOnlyPattern, $p);
                })
                ->take(10)
                ->values()
                ->map(fn ($row): array => [
                    'title' => (string) $row->prompt,
                    'subtitle' => $row->last_seen ? Carbon::parse($row->last_seen)->setTimezone('Asia/Dhaka')->format('d M, h:i A') : '',
                    'badge' => ((int) $row->hits).' বার',
                    'href' => '/campaigns/create',
                ])
                ->all();
        }

        return [
            'reply' => count($items) > 0
                ? 'ইউজাররা AI চ্যাটে চেয়েও পাননি এমন শীর্ষ **'.count($items).'টি ফ্রেম চাহিদা**:'
                : 'এখনো কোনো পূরণ না হওয়া ফ্রেম চাহিদা জমা হয়নি।',
            'summary' => count($items).'টি মিসিং ডিমান্ড',
            'metrics' => [['label' => 'মিসিং ডিমান্ড', 'value' => count($items).'টি']],
            'items' => $items,
            'links' => [
                ['label' => 'নতুন ফ্রেম তৈরি করুন', 'href' => '/campaigns/create'],
                ['label' => 'AI কন্ট্রোল সেন্টার', 'href' => '/admin/ai'],
            ],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readSiteHealth(): array
    {
        $diskFreeGb = 'N/A';
        try {
            $free = @disk_free_space(base_path());
            if ($free !== false) {
                $diskFreeGb = round($free / (1024 ** 3), 2).' GB';
            }
        } catch (\Throwable) {
        }

        $logPath = storage_path('logs/laravel.log');
        $logSizeKb = is_file($logPath) ? (int) round((filesize($logPath) ?: 0) / 1024) : 0;
        $maintenance = (bool) PlatformSetting::get('maintenance_mode', false);
        $activeAi = app(AiProviderService::class)->activeConfig(null, 'chat');
        $cronOk = null;
        try {
            $health = app(CronRunnerService::class)->healthStatus();
            $cronOk = $health['healthy'] ?? null;
        } catch (\Throwable) {
        }

        return [
            'reply' => sprintf(
                'সিস্টেম স্ট্যাটাস: PHP **%s**, Laravel **%s**, ফ্রি ডিস্ক **%s**, মেইনটেন্যান্স **%s**, অ্যাক্টিভ AI **%s** (%s)।',
                PHP_VERSION,
                app()->version(),
                $diskFreeGb,
                $maintenance ? 'চালু' : 'বন্ধ',
                $activeAi['name'],
                $activeAi['configured'] ? 'কানেক্টেড' : 'লোকাল ফলব্যাক',
            ),
            'summary' => 'PHP '.PHP_VERSION.", ডিস্ক {$diskFreeGb}",
            'metrics' => [
                ['label' => 'PHP / Laravel', 'value' => PHP_VERSION.' / '.app()->version()],
                ['label' => 'ফ্রি ডিস্ক', 'value' => $diskFreeGb],
                ['label' => 'লগ সাইজ', 'value' => "{$logSizeKb} KB"],
                ['label' => 'ক্রন স্ট্যাটাস', 'value' => $cronOk === true ? 'সচল' : ($cronOk === false ? 'চেক করুন' : 'তথ্য নেই')],
            ],
            'items' => [],
            'links' => [
                ['label' => 'সিস্টেম ও ক্রন লগ', 'href' => '/admin/system-logs'],
                ['label' => 'AI কন্ট্রোল সেন্টার', 'href' => '/admin/ai'],
            ],
        ];
    }

    /**
     * @return array{reply: string, summary: string, metrics: list<array{label: string, value: string}>, items: list<array{title: string, subtitle: string, badge?: string, href?: string}>, links: list<array{label: string, href: string}>}
     */
    private function readNavigate(string $targetKey): array
    {
        $target = self::NAV_TARGETS[$targetKey] ?? self::NAV_TARGETS['dashboard'];

        return [
            'reply' => "**{$target['label']}** পেজে যাওয়ার লিংক প্রস্তুত — নিচের বাটনে ক্লিক করুন:",
            'summary' => "নেভিগেশন: {$target['href']}",
            'metrics' => [],
            'items' => [],
            'links' => [['label' => "{$target['label']} খুলুন", 'href' => $target['href']]],
        ];
    }

    /**
     * Convert Bengali numerals to ASCII digits for reliable ID/amount parsing.
     */
    private function normalizeDigits(string $text): string
    {
        return strtr($text, [
            '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4',
            '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9',
        ]);
    }

    private function redactSecrets(string $text): string
    {
        $patterns = [
            '/AIza[0-9A-Za-z\-_]{16,}/' => '[REDACTED_KEY]',
            '/sk-[0-9A-Za-z\-_]{16,}/' => '[REDACTED_KEY]',
            '/gsk_[0-9A-Za-z\-_]{16,}/' => '[REDACTED_KEY]',
            '/Bearer\s+[0-9A-Za-z\-_\.]+/i' => 'Bearer [REDACTED]',
            '/(password|secret|token|api_key)\s*[=:]\s*[^\s,;]+/i' => '$1=[REDACTED]',
        ];

        return (string) preg_replace(array_keys($patterns), array_values($patterns), $text);
    }

    /**
     * @param  array<string, mixed>  $params
     */
    private function recordLog(
        User $admin,
        string $prompt,
        string $actionKey,
        string $actionType,
        array $params,
        string $status,
        string $summary,
        string $engine,
    ): ?AdminCopilotLog {
        try {
            if (! Schema::hasTable('admin_copilot_logs')) {
                return null;
            }

            return AdminCopilotLog::create([
                'user_id' => $admin->id,
                'prompt' => mb_strimwidth($prompt, 0, 1000, '...'),
                'action_key' => $actionKey,
                'action_type' => $actionType,
                'params' => $params,
                'status' => $status,
                'result_summary' => mb_strimwidth($summary, 0, 1000, '...'),
                'engine' => $engine,
                'executed_at' => $status === 'executed' ? now() : null,
            ]);
        } catch (\Throwable) {
            return null;
        }
    }
}
