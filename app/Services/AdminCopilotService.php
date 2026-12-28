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
     * Strict allow-listed write action identifiers.
     *
     * @var list<string>
     */
    private const WRITE_ACTIONS = [
        'clear_cache',
        'toggle_maintenance',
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
            $summary = "আমি এই মুহূর্তে ধাপ ১-এর অনুমোদিত কমান্ডগুলো করতে পারি:\n- **আজকের আয়** বা **বিক্রি রিপোর্ট**\n- **পেন্ডিং কাজ** (ফ্রেম, KYC, উইথড্রয়াল, টিকেট)\n- **এরর লগ** (গত ২৪ ঘণ্টার সমস্যা)\n- **মিসিং ডিমান্ড** (ইউজাররা কী ফ্রেম খুঁজছে)\n- **সাইট হেলথ** (PHP, ডিস্ক, ক্রন স্ট্যাটাস)\n- **ক্যাশ ক্লিয়ার** *(কনফার্মেশনসহ)*\n- **মেইনটেন্যান্স মোড চালু/বন্ধ** *(কনফার্মেশনসহ)*\n- যেকোনো পেজে যেতে লিখুন: যেমন **\"ফাইন্যান্স পেজে যাও\"**।";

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
                    ['label' => 'সিস্টেম লগ', 'href' => '/admin/system-logs'],
                    ['label' => 'AI কন্ট্রোল', 'href' => '/admin/ai'],
                ],
                'pending_action' => null,
            ];
        }

        $actionKey = (string) $plan['action'];
        $params = is_array($plan['params'] ?? null) ? $plan['params'] : [];

        // Enforce strict allow-list for write actions: NEVER execute immediately, always return preview card!
        if (in_array($actionKey, self::WRITE_ACTIONS, true)) {
            $preview = $this->buildWritePreview($actionKey, $params);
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
                ],
            ];
        }

        // Execute strictly allow-listed read / navigate actions immediately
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
     * @return array{ok: bool, http_status: int, status: string, reply: string, links: list<array{label: string, href: string}>}
     */
    public function confirmAction(User $admin, AdminCopilotLog $log): array
    {
        if ($log->user_id !== $admin->id) {
            return ['ok' => false, 'http_status' => 403, 'status' => $log->status, 'reply' => 'অন্য অ্যাডমিনের অ্যাকশন অনুমোদন করা যাবে না।', 'links' => []];
        }

        if ($log->action_type !== 'write' || $log->status !== 'pending_confirm') {
            return ['ok' => false, 'http_status' => 409, 'status' => $log->status, 'reply' => 'এই অ্যাকশনটি আর অনুমোদনের অপেক্ষায় নেই।', 'links' => []];
        }

        if (! in_array($log->action_key, self::WRITE_ACTIONS, true)) {
            $log->update(['status' => 'failed', 'result_summary' => 'অননুমোদিত অ্যাকশন ব্লক করা হয়েছে।']);

            return ['ok' => false, 'http_status' => 422, 'status' => 'failed', 'reply' => 'অননুমোদিত অ্যাকশন ব্লক করা হয়েছে।', 'links' => []];
        }

        try {
            $exec = $this->executeWriteAction($log->action_key, is_array($log->params) ? $log->params : []);
            $log->update([
                'status' => 'confirmed',
                'result_summary' => $exec['reply'],
                'executed_at' => now(),
            ]);

            return [
                'ok' => true,
                'http_status' => 200,
                'status' => 'confirmed',
                'reply' => $exec['reply'],
                'links' => $exec['links'],
            ];
        } catch (\Throwable $e) {
            $msg = 'কাজটি করতে গিয়ে সমস্যা হয়েছে: '.$this->redactSecrets($e->getMessage());
            $log->update(['status' => 'failed', 'result_summary' => $msg]);

            return ['ok' => false, 'http_status' => 500, 'status' => 'failed', 'reply' => $msg, 'links' => []];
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
     * Deterministic Bangla & English command parser (works with zero API cost).
     *
     * @return array{action: string, params: array<string, mixed>}|null
     */
    private function parseLocalIntent(string $prompt): ?array
    {
        $lower = mb_strtolower($prompt);

        if (preg_match('/(ক্যাশ|cache).*(ক্লিয়ার|ক্লিয়ার|পরিষ্কার|মুছ|clear|flush|clean)|(ক্লিয়ার|clear|flush).*(ক্যাশ|cache)/iu', $lower)) {
            return ['action' => 'clear_cache', 'params' => []];
        }

        if (preg_match('/(মেইনটেন্যান্স|maintenance)/iu', $lower)) {
            $disable = (bool) preg_match('/(বন্ধ|অফ|off|disable|খোল|খুলে|চালু কর না)/iu', $lower);
            $enable = (bool) preg_match('/(চালু|অন|on|enable|সক্রিয়|সক্রিয়)/iu', $lower);
            if ($disable || $enable) {
                return ['action' => 'toggle_maintenance', 'params' => ['enabled' => $enable && ! $disable]];
            }
        }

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

        $allowed = 'daily_overview, pending_queue, recent_errors, missing_demand, site_health, clear_cache, toggle_maintenance (params: {"enabled":true|false}), navigate (params: {"target":"dashboard|campaigns|users|finance|settings|ai|system_logs|support|reports|growth|social|emails|sms"}), none';
        $sys = "You are ATRBD Super Admin Copilot router. Map the admin's Bangla/English request to EXACTLY ONE allow-listed JSON action.\n"
            ."Allowed actions: {$allowed}\n"
            .'Return ONLY JSON: {"action":"<key>","params":{}}';

        $res = $aiService->generateText($prompt, 120, $sys, 'chat');
        if (empty($res['ok']) || empty($res['text'])) {
            return null;
        }

        $raw = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim((string) $res['text'])) ?? '';
        $decoded = json_decode($raw, true);
        if (! is_array($decoded) && preg_match('/\{[\s\S]*\}/', $raw, $m)) {
            $decoded = json_decode($m[0], true);
        }

        $action = is_array($decoded) ? trim((string) ($decoded['action'] ?? '')) : '';
        $validActions = ['daily_overview', 'pending_queue', 'recent_errors', 'missing_demand', 'site_health', 'navigate', ...self::WRITE_ACTIONS];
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
     * @return array{title: string, description: string, reply: string, risk: string, confirm_label: string, params: array<string, mixed>}
     */
    private function buildWritePreview(string $actionKey, array $params): array
    {
        if ($actionKey === 'clear_cache') {
            return [
                'title' => 'সাইটের সব ক্যাশ ক্লিয়ার করা হবে',
                'description' => 'PlatformSetting, হোমপেজ পে-লোড, ক্যাম্পেইন পুল, অ্যাডমিন ব্যাজ, বিজ্ঞাপন, সাইটম্যাপ, AI RAG ও Blade ভিউ ক্যাশ পরিষ্কার হবে। ডাটাবেজের কোনো তথ্য মুছবে না।',
                'reply' => 'ক্যাশ ক্লিয়ার করার আগে আপনার অনুমোদন প্রয়োজন — নিচের কার্ডে **অনুমোদন করুন** বাটনে ক্লিক করুন:',
                'risk' => 'low',
                'confirm_label' => 'হ্যাঁ, ক্যাশ ক্লিয়ার করুন',
                'params' => [],
            ];
        }

        $enabled = (bool) ($params['enabled'] ?? false);

        return [
            'title' => $enabled ? 'মেইনটেন্যান্স মোড চালু করা হবে' : 'মেইনটেন্যান্স মোড বন্ধ করা হবে',
            'description' => $enabled
                ? 'চালু করলে সাধারণ ভিজিটররা সাইটে ঢুকতে পারবে না (শুধু অ্যাডমিন লগইন ও পেমেন্ট কলব্যাক চালু থাকবে)।'
                : 'বন্ধ করলে সাইটটি আবার সবার জন্য উন্মুক্ত হয়ে যাবে।',
            'reply' => 'এটি সাইটের ভিজিটর অ্যাক্সেসে প্রভাব ফেলবে — অনুগ্রহ করে নিচে অনুমোদন অথবা বাতিল করুন:',
            'risk' => $enabled ? 'high' : 'medium',
            'confirm_label' => $enabled ? 'মেইনটেন্যান্স চালু করুন' : 'মেইনটেন্যান্স বন্ধ করুন',
            'params' => ['enabled' => $enabled],
        ];
    }

    /**
     * Execute strictly allow-listed write operations (only after explicit Super Admin confirmation).
     *
     * @param  array<string, mixed>  $params
     * @return array{reply: string, links: list<array{label: string, href: string}>}
     */
    private function executeWriteAction(string $actionKey, array $params): array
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
                'reply' => '✅ সাইটের সব ক্যাশ সফলভাবে পরিষ্কার করা হয়েছে! নতুন পরিবর্তন এখনই লাইভ দেখা যাবে।',
                'links' => [
                    ['label' => 'হোমপেজ দেখুন', 'href' => '/'],
                    ['label' => 'সিস্টেম লগ', 'href' => '/admin/system-logs'],
                ],
            ];
        }

        $enabled = (bool) ($params['enabled'] ?? false);
        PlatformSetting::set('maintenance_mode', $enabled, 'boolean');
        PlatformSetting::clearCache();

        return [
            'reply' => $enabled
                ? '⚠️ মেইনটেন্যান্স মোড **চালু** করা হয়েছে। সাধারণ ভিজিটররা এখন মেইনটেন্যান্স পেজ দেখবে।'
                : '✅ মেইনটেন্যান্স মোড **বন্ধ** করা হয়েছে। সাইটটি এখন সবার জন্য উন্মুক্ত!',
            'links' => [['label' => 'সাইট সেটিংস', 'href' => '/admin/settings']],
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
                ? "বর্তমানে মোট **{$total}টি পেন্ডিং কাজ** আপনার রিভিউয়ের অপেক্ষায় আছে। নিচ থেকে যেকোনোটিতে ক্লিক করে সরাসরি কাজ শেষ করতে পারবেন:"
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
