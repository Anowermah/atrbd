<?php

namespace App\Http\Controllers;

use App\Models\Coupon;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\WalletTransaction;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminGrowthController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }
                if (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_settings')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে গ্রোথ ও মার্কেটিং সেন্টারের এক্সেস দেননি।');
                }

                return $next($request);
            }, except: ['manifest']),
        ];
    }

    /**
     * Unified Super Admin Growth, Coupons, Referrals, Watermark & DB Backup Center (/admin/growth)
     */
    public function index(): Response
    {
        $coupons = Schema::hasTable('coupons')
            ? Coupon::latest()->get()->map(fn (Coupon $c) => [
                'id' => $c->id,
                'code' => $c->code,
                'description' => $c->description,
                'discount_type' => $c->discount_type,
                'discount_value' => (float) $c->discount_value,
                'min_amount' => (float) $c->min_amount,
                'max_discount' => $c->max_discount !== null ? (float) $c->max_discount : null,
                'applies_to' => $c->applies_to,
                'usage_limit' => $c->usage_limit,
                'used_count' => $c->used_count,
                'expires_at' => $c->expires_at?->setTimezone('Asia/Dhaka')->format('Y-m-d'),
                'is_expired' => (bool) ($c->expires_at && $c->expires_at->isPast()),
                'is_active' => $c->is_active,
            ])
            : [];

        $totalReferredUsers = Schema::hasColumn('users', 'referred_by_id')
            ? User::whereNotNull('referred_by_id')->count()
            : 0;

        $totalReferralPaid = Schema::hasTable('wallet_transactions')
            ? (float) WalletTransaction::where('type', 'referral_bonus')->where('status', 'completed')->sum('amount')
            : 0.0;

        $recentReferrals = Schema::hasTable('wallet_transactions')
            ? WalletTransaction::with('user:id,name,email,referral_code')
                ->where('type', 'referral_bonus')
                ->latest()
                ->limit(25)
                ->get()
                ->map(fn (WalletTransaction $t) => [
                    'id' => $t->id,
                    'user_name' => $t->user?->name ?? 'User',
                    'user_email' => $t->user?->email ?? '',
                    'referral_code' => $t->user?->referral_code ?? '',
                    'amount' => (float) $t->amount,
                    'note' => $t->note,
                    'created_at' => $t->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
            : [];

        $topReferrers = [];
        if (Schema::hasColumn('users', 'referred_by_id')) {
            try {
                $rows = DB::table('users')
                    ->select('referred_by_id', DB::raw('COUNT(*) as ref_count'))
                    ->whereNotNull('referred_by_id')
                    ->groupBy('referred_by_id')
                    ->orderByDesc('ref_count')
                    ->limit(10)
                    ->get();

                $referrerUsers = User::whereIn('id', $rows->pluck('referred_by_id'))->get()->keyBy('id');
                foreach ($rows as $r) {
                    $u = $referrerUsers->get($r->referred_by_id);
                    if ($u) {
                        $earned = Schema::hasTable('wallet_transactions')
                            ? (float) WalletTransaction::where('user_id', $u->id)->where('type', 'referral_bonus')->sum('amount')
                            : 0.0;
                        $topReferrers[] = [
                            'id' => $u->id,
                            'name' => $u->name,
                            'email' => $u->email,
                            'referral_code' => $u->referral_code,
                            'referred_count' => (int) $r->ref_count,
                            'earned' => $earned,
                        ];
                    }
                }
            } catch (\Throwable) {
            }
        }

        // Live database table summary for 1-Click Backup tab
        $dbTables = [];
        $totalDbRows = 0;
        try {
            $tableNames = $this->listDatabaseTables();
            foreach ($tableNames as $tbl) {
                try {
                    $count = (int) DB::table($tbl)->count();
                    $totalDbRows += $count;
                    $dbTables[] = ['name' => $tbl, 'rows' => $count];
                } catch (\Throwable) {
                    $dbTables[] = ['name' => $tbl, 'rows' => 0];
                }
            }
        } catch (\Throwable) {
        }

        return Inertia::render('Admin/GrowthCenter', [
            'isSuperAdmin' => (bool) Auth::user()?->isSuperAdmin(),
            'coupons' => $coupons,
            'referralStats' => [
                'totalReferredUsers' => $totalReferredUsers,
                'totalReferralPaid' => $totalReferralPaid,
                'topReferrers' => $topReferrers,
                'recentReferrals' => $recentReferrals,
            ],
            'growthSettings' => [
                'enable_coupons' => (bool) PlatformSetting::get('enable_coupons', true),
                'enable_referral_program' => (bool) PlatformSetting::get('enable_referral_program', true),
                'referral_commission_percent' => (float) PlatformSetting::get('referral_commission_percent', 20),
                'trial_days_default' => (int) PlatformSetting::get('trial_days_default', 5),
                'trial_days_referred' => (int) PlatformSetting::get('trial_days_referred', 7),
                'enable_free_watermark' => (bool) PlatformSetting::get('enable_free_watermark', true),
                'free_watermark_text' => (string) PlatformSetting::get('free_watermark_text', 'atrbd.com'),
                'enable_pwa_install_prompt' => (bool) PlatformSetting::get('enable_pwa_install_prompt', true),
            ],
            'pwaSettings' => [
                'enable_pwa_install_prompt' => (bool) PlatformSetting::get('enable_pwa_install_prompt', true),
                'pwa_app_name' => (string) PlatformSetting::get('pwa_app_name', 'ATRBD - ফটো ফ্রেম ও নিউজ কার্ড স্টুডিও'),
                'pwa_short_name' => (string) PlatformSetting::get('pwa_short_name', 'ATRBD'),
                'pwa_description' => (string) PlatformSetting::get('pwa_description', 'বাংলাদেশের সেরা ফটো ফ্রেম, টুইবন, নিউজ কার্ড ও AI ডিজাইন স্টুডিও — atrbd.com'),
                'pwa_banner_title' => (string) PlatformSetting::get('pwa_banner_title', 'ATRBD অ্যাপ ইনস্টল করুন'),
                'pwa_banner_subtitle' => (string) PlatformSetting::get('pwa_banner_subtitle', '১ ট্যাপে হোম স্ক্রিনে রাখুন, অ্যাপের মতো দ্রুত ওপেন হবে'),
                'pwa_background_color' => (string) PlatformSetting::get('pwa_background_color', '#f0fdf4'),
                'pwa_custom_icon' => (string) PlatformSetting::get('pwa_custom_icon', ''),
                'theme_color' => (string) PlatformSetting::get('primary_color', '#0a6b0a'),
            ],
            'backupSummary' => [
                'driver' => (string) config('database.default'),
                'tableCount' => count($dbTables),
                'totalRows' => $totalDbRows,
                'tables' => $dbTables,
            ],
        ]);
    }

    public function storeCoupon(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'min:3', 'max:40', 'regex:/^[A-Za-z0-9_-]+$/'],
            'description' => ['nullable', 'string', 'max:200'],
            'discount_type' => ['required', 'in:percent,fixed'],
            'discount_value' => ['required', 'numeric', 'min:1', 'max:100000'],
            'min_amount' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'applies_to' => ['required', 'in:all,plan,pack,campaign,resource'],
            'usage_limit' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'expires_at' => ['nullable', 'date'],
        ], [
            'code.regex' => 'কুপন কোডে শুধু ইংরেজি অক্ষর, সংখ্যা, - বা _ ব্যবহার করুন (স্পেস ছাড়া)।',
        ]);

        $code = strtoupper(trim($validated['code']));
        if ($validated['discount_type'] === 'percent' && (float) $validated['discount_value'] > 95) {
            return back()->with('error', 'শতাংশ ছাড় সর্বোচ্চ ৯৫% হতে পারে।');
        }

        if (Coupon::where('code', $code)->exists()) {
            return back()->with('error', "কুপন কোড \"{$code}\" আগে থেকেই তৈরি করা আছে।");
        }

        Coupon::create([
            'code' => $code,
            'description' => trim((string) ($validated['description'] ?? '')),
            'discount_type' => $validated['discount_type'],
            'discount_value' => (float) $validated['discount_value'],
            'min_amount' => (float) ($validated['min_amount'] ?? 0),
            'max_discount' => isset($validated['max_discount']) && $validated['max_discount'] !== '' ? (float) $validated['max_discount'] : null,
            'applies_to' => $validated['applies_to'],
            'usage_limit' => isset($validated['usage_limit']) && $validated['usage_limit'] !== '' ? (int) $validated['usage_limit'] : null,
            'used_count' => 0,
            'expires_at' => ! empty($validated['expires_at']) ? now()->parse($validated['expires_at'])->endOfDay() : null,
            'is_active' => true,
        ]);

        return back()->with('success', "কুপন কোড \"{$code}\" সফলভাবে তৈরি হয়েছে!");
    }

    public function toggleCoupon(int $id): RedirectResponse
    {
        $coupon = Coupon::findOrFail($id);
        $coupon->update(['is_active' => ! $coupon->is_active]);

        return back()->with('success', "কুপন \"{$coupon->code}\" ".($coupon->is_active ? 'চালু' : 'বন্ধ').' করা হয়েছে।');
    }

    public function destroyCoupon(int $id): RedirectResponse
    {
        $coupon = Coupon::findOrFail($id);
        $code = $coupon->code;
        $coupon->delete();

        return back()->with('success', "কুপন \"{$code}\" মুছে ফেলা হয়েছে।");
    }

    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'enable_coupons' => ['required', 'boolean'],
            'enable_referral_program' => ['required', 'boolean'],
            'referral_commission_percent' => ['required', 'numeric', 'min:0', 'max:50'],
            'trial_days_default' => ['required', 'integer', 'min:0', 'max:90'],
            'trial_days_referred' => ['required', 'integer', 'min:0', 'max:90'],
            'enable_free_watermark' => ['required', 'boolean'],
            'free_watermark_text' => ['required', 'string', 'max:50'],
            'enable_pwa_install_prompt' => ['required', 'boolean'],
        ]);

        PlatformSetting::set('enable_coupons', (bool) $validated['enable_coupons'], 'boolean');
        PlatformSetting::set('enable_referral_program', (bool) $validated['enable_referral_program'], 'boolean');
        PlatformSetting::set('referral_commission_percent', (string) $validated['referral_commission_percent'], 'string');
        PlatformSetting::set('trial_days_default', (int) $validated['trial_days_default'], 'integer');
        PlatformSetting::set('trial_days_referred', (int) $validated['trial_days_referred'], 'integer');
        PlatformSetting::set('enable_free_watermark', (bool) $validated['enable_free_watermark'], 'boolean');
        PlatformSetting::set('free_watermark_text', trim($validated['free_watermark_text']), 'string');
        PlatformSetting::set('enable_pwa_install_prompt', (bool) $validated['enable_pwa_install_prompt'], 'boolean');
        PlatformSetting::clearCache();

        return back()->with('success', 'গ্রোথ, রেফারেল, ওয়াটারমার্ক ও PWA সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    /**
     * Public dynamic PWA Web App Manifest synced with Super Admin settings (/pwa/manifest.webmanifest).
     */
    public function manifest(): HttpResponse
    {
        $payload = $this->buildManifestPayload();

        return response(
            json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            200,
            [
                'Content-Type' => 'application/manifest+json; charset=utf-8',
                'Cache-Control' => 'no-cache, must-revalidate',
            ]
        );
    }

    /**
     * Save Super Admin PWA App Identity, Install Banner & Custom Icon settings.
     */
    public function savePwaSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'enable_pwa_install_prompt' => ['required', 'boolean'],
            'pwa_app_name' => ['required', 'string', 'max:80'],
            'pwa_short_name' => ['required', 'string', 'max:24'],
            'pwa_description' => ['required', 'string', 'max:220'],
            'pwa_banner_title' => ['required', 'string', 'max:60'],
            'pwa_banner_subtitle' => ['required', 'string', 'max:140'],
            'pwa_background_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'pwa_icon_file' => ['nullable', 'image', 'mimes:png,webp,jpg,jpeg', 'max:2048'],
            'remove_custom_icon' => ['nullable', 'boolean'],
        ]);

        PlatformSetting::set('enable_pwa_install_prompt', (bool) $validated['enable_pwa_install_prompt'], 'boolean');
        PlatformSetting::set('pwa_app_name', trim($validated['pwa_app_name']), 'string');
        PlatformSetting::set('pwa_short_name', trim($validated['pwa_short_name']), 'string');
        PlatformSetting::set('pwa_description', trim($validated['pwa_description']), 'string');
        PlatformSetting::set('pwa_banner_title', trim($validated['pwa_banner_title']), 'string');
        PlatformSetting::set('pwa_banner_subtitle', trim($validated['pwa_banner_subtitle']), 'string');
        PlatformSetting::set('pwa_background_color', $validated['pwa_background_color'], 'string');

        if (! empty($validated['remove_custom_icon'])) {
            $oldIcon = (string) PlatformSetting::get('pwa_custom_icon', '');
            if (str_starts_with($oldIcon, '/storage/pwa/')) {
                Storage::disk('public')->delete(str_replace('/storage/', '', $oldIcon));
            }
            PlatformSetting::set('pwa_custom_icon', '', 'string');
        } elseif ($request->hasFile('pwa_icon_file')) {
            $file = $request->file('pwa_icon_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
            $filename = 'app-icon-'.time().'.'.$ext;
            $storedPath = $file->storeAs('pwa', $filename, 'public');
            PlatformSetting::set('pwa_custom_icon', '/storage/'.$storedPath, 'string');
        }

        PlatformSetting::clearCache();

        // Also keep static fallback manifest.webmanifest synced if writable
        try {
            $staticPath = public_path('manifest.webmanifest');
            if (is_writable($staticPath) || is_writable(public_path())) {
                file_put_contents(
                    $staticPath,
                    json_encode($this->buildManifestPayload(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
                );
            }
        } catch (\Throwable) {
            // Non-fatal on read-only public paths; dynamic route always serves fresh JSON
        }

        return back()->with('success', 'মোবাইল অ্যাপ (PWA) সেটিংস ও ম্যানিফেস্ট সফলভাবে আপডেট হয়েছে!');
    }

    /**
     * @return array<string, mixed>
     */
    private function buildManifestPayload(): array
    {
        $siteName = (string) PlatformSetting::get('site_name', 'ATRBD');
        $appName = trim((string) PlatformSetting::get('pwa_app_name', '')) ?: "{$siteName} - ফটো ফ্রেম ও নিউজ কার্ড স্টুডিও";
        $shortName = trim((string) PlatformSetting::get('pwa_short_name', '')) ?: $siteName;
        $description = trim((string) PlatformSetting::get('pwa_description', '')) ?: 'বাংলাদেশের সেরা ফটো ফ্রেম, টুইবন, নিউজ কার্ড ও AI ডিজাইন স্টুডিও — atrbd.com';
        $themeColor = (string) PlatformSetting::get('primary_color', '#0a6b0a');
        $bgColor = (string) PlatformSetting::get('pwa_background_color', '#f0fdf4');
        $customIcon = trim((string) PlatformSetting::get('pwa_custom_icon', ''));

        $icons = [];
        if ($customIcon !== '') {
            $mime = str_ends_with(strtolower($customIcon), '.webp')
                ? 'image/webp'
                : (str_ends_with(strtolower($customIcon), '.jpg') || str_ends_with(strtolower($customIcon), '.jpeg') ? 'image/jpeg' : 'image/png');
            $icons[] = [
                'src' => $customIcon,
                'sizes' => '512x512',
                'type' => $mime,
                'purpose' => 'any',
            ];
            $icons[] = [
                'src' => $customIcon,
                'sizes' => '192x192',
                'type' => $mime,
                'purpose' => 'any',
            ];
        }

        $icons = array_merge($icons, [
            [
                'src' => '/icons/icon-192.png?v=4',
                'sizes' => '192x192',
                'type' => 'image/png',
                'purpose' => 'any',
            ],
            [
                'src' => '/icons/icon-512.png?v=4',
                'sizes' => '512x512',
                'type' => 'image/png',
                'purpose' => 'any',
            ],
            [
                'src' => '/icons/icon-maskable-192.png?v=4',
                'sizes' => '192x192',
                'type' => 'image/png',
                'purpose' => 'maskable',
            ],
            [
                'src' => '/icons/icon-maskable-512.png?v=4',
                'sizes' => '512x512',
                'type' => 'image/png',
                'purpose' => 'maskable',
            ],
            [
                'src' => '/favicon.svg?v=4',
                'sizes' => 'any',
                'type' => 'image/svg+xml',
                'purpose' => 'any',
            ],
        ]);

        $shortcutIcon = $customIcon !== '' ? $customIcon : '/icons/icon-192.png?v=4';

        return [
            'id' => '/',
            'name' => $appName,
            'short_name' => $shortName,
            'description' => $description,
            'start_url' => '/?source=pwa',
            'scope' => '/',
            'display' => 'standalone',
            'display_override' => ['window-controls-overlay', 'standalone', 'minimal-ui'],
            'orientation' => 'portrait-primary',
            'background_color' => $bgColor,
            'theme_color' => $themeColor,
            'lang' => 'bn',
            'dir' => 'ltr',
            'categories' => ['photo', 'graphics', 'social', 'utilities'],
            'icons' => $icons,
            'shortcuts' => [
                [
                    'name' => 'ফ্রেম খুঁজুন',
                    'short_name' => 'ফ্রেম',
                    'url' => '/explore',
                    'icons' => [['src' => $shortcutIcon, 'sizes' => '192x192', 'type' => 'image/png']],
                ],
                [
                    'name' => 'নতুন ফ্রেম তৈরি',
                    'short_name' => 'নতুন ফ্রেম',
                    'url' => '/campaigns/create',
                    'icons' => [['src' => $shortcutIcon, 'sizes' => '192x192', 'type' => 'image/png']],
                ],
                [
                    'name' => 'নিউজ ফটো কার্ড',
                    'short_name' => 'নিউজ কার্ড',
                    'url' => '/news-card',
                    'icons' => [['src' => $shortcutIcon, 'sizes' => '192x192', 'type' => 'image/png']],
                ],
                [
                    'name' => 'AI স্টুডিও',
                    'short_name' => 'AI স্টুডিও',
                    'url' => '/ai-studio',
                    'icons' => [['src' => $shortcutIcon, 'sizes' => '192x192', 'type' => 'image/png']],
                ],
            ],
        ];
    }

    /**
     * 1-Click Pure-PHP SQL Database Dump Download (Super Admin Only — works on cPanel without exec/mysqldump).
     */
    public function downloadSqlBackup(): StreamedResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ডাটাবেজ ব্যাকআপ ডাউনলোড করতে পারবেন।');
        }

        $filename = 'atrbd-db-backup-'.now('Asia/Dhaka')->format('Y-m-d_H-i-s').'.sql';
        $tables = $this->listDatabaseTables();
        $driver = DB::getDriverName();

        return response()->streamDownload(function () use ($tables, $driver) {
            $pdo = DB::getPdo();
            echo "-- ATRBD Database Backup\n";
            echo '-- Generated: '.now('Asia/Dhaka')->toDateTimeString()." (Asia/Dhaka)\n";
            echo "-- Driver: {$driver}\n\n";
            if ($driver === 'mysql' || $driver === 'mariadb') {
                echo "SET FOREIGN_KEY_CHECKS=0;\n";
                echo "SET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\n\n";
            }

            $skipTables = ['sessions', 'cache', 'cache_locks'];
            foreach ($tables as $table) {
                if (in_array($table, $skipTables, true)) {
                    continue;
                }

                $safeTable = str_replace('`', '', $table);
                echo "\n-- --------------------------------------------------------\n";
                echo "-- Table structure for `{$safeTable}`\n";
                echo "-- --------------------------------------------------------\n";

                if ($driver === 'mysql' || $driver === 'mariadb') {
                    try {
                        $createRow = DB::selectOne("SHOW CREATE TABLE `{$safeTable}`");
                        $createArr = (array) $createRow;
                        $createSql = $createArr['Create Table'] ?? '';
                        if ($createSql !== '') {
                            echo "DROP TABLE IF EXISTS `{$safeTable}`;\n{$createSql};\n\n";
                        }
                    } catch (\Throwable) {
                        continue;
                    }
                }

                $rows = DB::table($safeTable)->cursor();
                $batch = [];
                $columnsList = null;

                foreach ($rows as $row) {
                    $arr = (array) $row;
                    if ($columnsList === null) {
                        $cols = array_map(fn ($c) => '`'.str_replace('`', '', (string) $c).'`', array_keys($arr));
                        $columnsList = implode(', ', $cols);
                    }
                    $vals = [];
                    foreach ($arr as $val) {
                        if ($val === null) {
                            $vals[] = 'NULL';
                        } elseif (is_bool($val)) {
                            $vals[] = $val ? '1' : '0';
                        } elseif (is_int($val) || is_float($val)) {
                            $vals[] = (string) $val;
                        } else {
                            $vals[] = $pdo->quote((string) $val);
                        }
                    }
                    $batch[] = '('.implode(', ', $vals).')';

                    if (count($batch) >= 100) {
                        echo "INSERT INTO `{$safeTable}` ({$columnsList}) VALUES\n".implode(",\n", $batch).";\n";
                        $batch = [];
                    }
                }

                if (! empty($batch) && $columnsList !== null) {
                    echo "INSERT INTO `{$safeTable}` ({$columnsList}) VALUES\n".implode(",\n", $batch).";\n";
                }
            }

            if ($driver === 'mysql' || $driver === 'mariadb') {
                echo "\nSET FOREIGN_KEY_CHECKS=1;\n";
            }
        }, $filename, [
            'Content-Type' => 'application/sql; charset=UTF-8',
        ]);
    }

    /**
     * Download non-sensitive platform settings JSON snapshot (Super Admin Only).
     */
    public function downloadSettingsBackup(): StreamedResponse
    {
        if (! Auth::user()?->isSuperAdmin()) {
            abort(403, 'শুধুমাত্র সুপার অ্যাডমিন সেটিংস ব্যাকআপ ডাউনলোড করতে পারবেন।');
        }

        $filename = 'atrbd-settings-backup-'.now('Asia/Dhaka')->format('Y-m-d_H-i').'.json';
        $payload = [
            'exported_at' => now('Asia/Dhaka')->toIso8601String(),
            'site' => url('/'),
            'settings' => PlatformSetting::publicKeyMap(),
        ];

        return response()->streamDownload(function () use ($payload) {
            echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }, $filename, [
            'Content-Type' => 'application/json; charset=UTF-8',
        ]);
    }

    /**
     * @return list<string>
     */
    private function listDatabaseTables(): array
    {
        $driver = DB::getDriverName();
        $tables = [];
        if ($driver === 'mysql' || $driver === 'mariadb') {
            $rows = DB::select('SHOW TABLES');
            foreach ($rows as $r) {
                $vals = array_values((array) $r);
                if (! empty($vals[0])) {
                    $tables[] = (string) $vals[0];
                }
            }
        } elseif ($driver === 'sqlite') {
            $rows = DB::select("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
            foreach ($rows as $r) {
                $tables[] = (string) $r->name;
            }
        }
        sort($tables);

        return $tables;
    }
}
