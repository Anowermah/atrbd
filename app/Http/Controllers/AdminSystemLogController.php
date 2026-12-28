<?php

namespace App\Http\Controllers;

use App\Services\CronRunnerService;
use App\Services\SocialCardRenderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminSystemLogController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন সিস্টেম ও এরর লগ দেখতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(SocialCardRenderService $renderer, CronRunnerService $cron): Response
    {
        $logPath = storage_path('logs/laravel.log');
        $logSizeKb = is_file($logPath) ? (int) round((filesize($logPath) ?: 0) / 1024) : 0;
        $tailLines = [];

        if (is_file($logPath) && is_readable($logPath)) {
            try {
                $size = filesize($logPath) ?: 0;
                $readBytes = min($size, 65536);
                $fp = fopen($logPath, 'rb');
                if ($fp) {
                    if ($size > $readBytes) {
                        fseek($fp, -$readBytes, SEEK_END);
                    }
                    $chunk = fread($fp, $readBytes) ?: '';
                    fclose($fp);
                    $all = preg_split('/\r\n|\r|\n/', trim($chunk)) ?: [];
                    $tailLines = array_slice($all, -140);
                }
            } catch (\Throwable) {
            }
        }

        $coreTables = [
            'users',
            'campaigns',
            'platform_settings',
            'social_accounts',
            'site_check_logs',
            'bot_connections',
            'bot_card_logs',
            'ai_voice_generations',
            'cron_job_logs',
        ];
        $missingTables = array_values(array_filter($coreTables, fn (string $t): bool => ! Schema::hasTable($t)));

        $diskFreeGb = null;
        try {
            $free = @disk_free_space(base_path());
            if ($free !== false) {
                $diskFreeGb = round($free / (1024 ** 3), 2);
            }
        } catch (\Throwable) {
        }

        return Inertia::render('Admin/SystemLogs', [
            'health' => [
                'php' => PHP_VERSION,
                'laravel' => app()->version(),
                'env' => (string) config('app.env', 'production'),
                'debug' => (bool) config('app.debug', false),
                'gd' => $renderer->hasGd(),
                'ffmpeg' => $renderer->isFfmpegAvailable(),
                'disk_free_gb' => $diskFreeGb,
                'log_size_kb' => $logSizeKb,
                'missing_tables' => $missingTables,
                'cron' => $cron->healthStatus(),
            ],
            'logLines' => $tailLines,
        ]);
    }

    public function clearLog(): RedirectResponse
    {
        $logPath = storage_path('logs/laravel.log');
        if (is_file($logPath) && is_writable($logPath)) {
            @file_put_contents($logPath, '');
        }

        return back()->with('success', 'লগ ফাইল পরিষ্কার করা হয়েছে।');
    }
}
