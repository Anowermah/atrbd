<?php

namespace App\Http\Controllers;

use App\Models\AdminCopilotLog;
use App\Services\AdminCopilotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminCopilotController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন AI Copilot ব্যবহার করতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Full-page Super Admin Copilot workspace & audit trail (/admin/copilot).
     */
    public function index(): Response
    {
        $logs = $this->recentLogsPayload(40);

        return Inertia::render('Admin/Copilot', [
            'logs' => $logs,
        ]);
    }

    /**
     * Process a natural-language Super Admin command (read executes immediately, write returns preview card).
     */
    public function ask(Request $request, AdminCopilotService $copilot): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:1000'],
        ]);

        $admin = Auth::user();
        $result = $copilot->handlePrompt($admin, trim((string) $validated['message']));

        return response()->json($result);
    }

    /**
     * Confirm and execute a pending write action strictly from its DB audit record.
     */
    public function confirm(int $id, AdminCopilotService $copilot): JsonResponse
    {
        $log = AdminCopilotLog::findOrFail($id);
        $admin = Auth::user();
        $res = $copilot->confirmAction($admin, $log);

        return response()->json([
            'ok' => $res['ok'],
            'status' => $res['status'],
            'reply' => $res['reply'],
            'can_undo' => $res['can_undo'],
            'links' => $res['links'],
        ], $res['http_status']);
    }

    /**
     * Revert a previously confirmed reversible write action.
     */
    public function undo(int $id, AdminCopilotService $copilot): JsonResponse
    {
        $log = AdminCopilotLog::findOrFail($id);
        $admin = Auth::user();
        $res = $copilot->undoAction($admin, $log);

        return response()->json([
            'ok' => $res['ok'],
            'status' => $res['status'],
            'reply' => $res['reply'],
        ], $res['http_status']);
    }

    /**
     * Cancel a pending write action without modifying site state.
     */
    public function cancel(int $id, AdminCopilotService $copilot): JsonResponse
    {
        $log = AdminCopilotLog::findOrFail($id);
        $admin = Auth::user();
        $res = $copilot->cancelAction($admin, $log);

        return response()->json([
            'ok' => $res['ok'],
            'status' => $res['status'],
            'reply' => $res['reply'],
        ], $res['http_status']);
    }

    /**
     * Recent Copilot audit entries for the slide-over drawer.
     */
    public function history(): JsonResponse
    {
        return response()->json([
            'ok' => true,
            'logs' => $this->recentLogsPayload(20),
        ]);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function recentLogsPayload(int $limit): array
    {
        if (! Schema::hasTable('admin_copilot_logs')) {
            return [];
        }

        return AdminCopilotLog::with('user:id,name')
            ->latest()
            ->take($limit)
            ->get()
            ->map(fn (AdminCopilotLog $l): array => [
                'id' => $l->id,
                'prompt' => $l->prompt,
                'action_key' => $l->action_key,
                'action_type' => $l->action_type,
                'status' => $l->status,
                'result_summary' => $l->result_summary,
                'engine' => $l->engine,
                'user_name' => $l->user?->name ?? 'Super Admin',
                'created_at' => $l->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
            ])
            ->all();
    }
}
