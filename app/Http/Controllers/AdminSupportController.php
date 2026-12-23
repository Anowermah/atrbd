<?php

namespace App\Http\Controllers;

use App\Models\SupportTicket;
use App\Models\SupportTicketReply;
use App\Models\UserNotification;
use App\Services\AdminMailService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminSupportController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }
                if (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_kyc_support')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে সাপোর্ট টিকিট ম্যানেজমেন্টের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(): Response
    {
        $hasTables = Schema::hasTable('support_tickets') && Schema::hasTable('support_ticket_replies');

        $tickets = $hasTables
            ? SupportTicket::with(['user:id,name,email,phone', 'replies.user:id,name,role'])
                ->orderByRaw("CASE status WHEN 'open' THEN 1 WHEN 'in_progress' THEN 2 WHEN 'resolved' THEN 3 ELSE 4 END")
                ->orderByDesc('last_replied_at')
                ->limit(100)
                ->get()
                ->map(fn (SupportTicket $t) => [
                    'id' => $t->id,
                    'ticket_number' => $t->ticket_number,
                    'category' => $t->category,
                    'priority' => $t->priority,
                    'subject' => $t->subject,
                    'status' => $t->status,
                    'user' => $t->user ? [
                        'id' => $t->user->id,
                        'name' => $t->user->name,
                        'email' => $t->user->email,
                        'phone' => $t->user->phone,
                    ] : null,
                    'created_at' => $t->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'last_replied_at' => $t->last_replied_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'replies' => $t->replies->map(fn (SupportTicketReply $r) => [
                        'id' => $r->id,
                        'is_admin' => $r->is_admin,
                        'author_name' => $r->user?->name ?? ($r->is_admin ? 'Admin' : 'User'),
                        'message' => $r->message,
                        'created_at' => $r->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    ]),
                ])
            : [];

        $stats = [
            'total' => $hasTables ? SupportTicket::count() : 0,
            'open' => $hasTables ? SupportTicket::where('status', 'open')->count() : 0,
            'in_progress' => $hasTables ? SupportTicket::where('status', 'in_progress')->count() : 0,
            'resolved' => $hasTables ? SupportTicket::whereIn('status', ['resolved', 'closed'])->count() : 0,
        ];

        return Inertia::render('Admin/SupportCenter', [
            'tickets' => $tickets,
            'stats' => $stats,
        ]);
    }

    public function reply(Request $request, int $id): RedirectResponse
    {
        $ticket = SupportTicket::with('user')->findOrFail($id);

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:2', 'max:3000'],
            'status' => ['nullable', 'in:open,in_progress,resolved,closed'],
        ]);

        SupportTicketReply::create([
            'support_ticket_id' => $ticket->id,
            'user_id' => Auth::id(),
            'is_admin' => true,
            'message' => trim($validated['message']),
        ]);

        $newStatus = $validated['status'] ?? ($ticket->status === 'open' ? 'in_progress' : $ticket->status);
        $ticket->update([
            'status' => $newStatus,
            'last_replied_at' => now(),
        ]);

        if ($ticket->user) {
            UserNotification::notifyUser(
                $ticket->user->id,
                "সাপোর্ট টিকিট #{$ticket->ticket_number}-এ উত্তর এসেছে",
                mb_strimwidth(trim($validated['message']), 0, 140, '...'),
                'success',
                '/dashboard/support'
            );

            AdminMailService::notifyEvent(
                settingKey: 'auto_email_welcome',
                user: $ticket->user,
                subject: "ATRBD সাপোর্ট উত্তর — টিকিট #{$ticket->ticket_number}",
                body: "আপনার সাপোর্ট টিকিট \"{$ticket->subject}\" (#{$ticket->ticket_number})-এ ATRBD সাপোর্ট টিম উত্তর দিয়েছে:\n\n{$validated['message']}",
                actionText: 'টিকিট দেখুন ও রিপ্লাই দিন',
                actionUrl: url('/dashboard/support'),
            );
        }

        return back()->with('success', "টিকিট #{$ticket->ticket_number}-এ রিপ্লাই পাঠানো হয়েছে!");
    }

    public function updateStatus(Request $request, int $id): RedirectResponse
    {
        $ticket = SupportTicket::findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', 'in:open,in_progress,resolved,closed'],
        ]);

        $ticket->update(['status' => $validated['status']]);

        return back()->with('success', "টিকিট #{$ticket->ticket_number}-এর স্ট্যাটাস আপডেট হয়েছে।");
    }
}
