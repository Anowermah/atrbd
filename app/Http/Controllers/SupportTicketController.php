<?php

namespace App\Http\Controllers;

use App\Models\SupportTicket;
use App\Models\SupportTicketReply;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\AdminMailService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class SupportTicketController extends Controller
{
    public function index(): Response
    {
        $user = Auth::user();
        $tickets = Schema::hasTable('support_tickets')
            ? SupportTicket::where('user_id', $user->id)
                ->with(['replies.user:id,name,role'])
                ->orderByDesc('last_replied_at')
                ->orderByDesc('id')
                ->get()
                ->map(fn (SupportTicket $t) => [
                    'id' => $t->id,
                    'ticket_number' => $t->ticket_number,
                    'category' => $t->category,
                    'priority' => $t->priority,
                    'subject' => $t->subject,
                    'status' => $t->status,
                    'created_at' => $t->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'last_replied_at' => $t->last_replied_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    'replies' => $t->replies->map(fn (SupportTicketReply $r) => [
                        'id' => $r->id,
                        'is_admin' => $r->is_admin,
                        'author_name' => $r->is_admin ? ($r->user?->name ?: 'ATRBD সাপোর্ট টিম') : ($r->user?->name ?: $user->name),
                        'message' => $r->message,
                        'created_at' => $r->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    ]),
                ])
            : [];

        return Inertia::render('Dashboard/Support', [
            'tickets' => $tickets,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'category' => ['required', 'in:payment,kyc,design,withdraw,account,general'],
            'priority' => ['required', 'in:low,normal,high,urgent'],
            'subject' => ['required', 'string', 'min:4', 'max:180'],
            'message' => ['required', 'string', 'min:8', 'max:3000'],
        ], [
            'subject.min' => 'টিকিটের বিষয় অন্তত ৪ অক্ষরের লিখুন।',
            'message.min' => 'আপনার সমস্যার বিবরণ অন্তত ৮ অক্ষরের লিখুন।',
        ]);

        $user = Auth::user();
        $ticketNumber = 'TK-'.strtoupper(Str::random(6));

        $ticket = SupportTicket::create([
            'ticket_number' => $ticketNumber,
            'user_id' => $user->id,
            'category' => $validated['category'],
            'priority' => $validated['priority'],
            'subject' => trim($validated['subject']),
            'status' => 'open',
            'last_replied_at' => now(),
        ]);

        SupportTicketReply::create([
            'support_ticket_id' => $ticket->id,
            'user_id' => $user->id,
            'is_admin' => false,
            'message' => trim($validated['message']),
        ]);

        // Notify admins in-app + Super Admin email alert
        try {
            $adminIds = User::whereIn('role', ['super_admin', 'admin'])->pluck('id');
            foreach ($adminIds as $adminId) {
                UserNotification::notifyUser(
                    (int) $adminId,
                    "নতুন সাপোর্ট টিকিট ({$ticketNumber})",
                    "{$user->name}: {$ticket->subject}",
                    'info',
                    '/admin/support'
                );
            }
            AdminMailService::notifySuperAdmins(
                subject: "নতুন সাপোর্ট টিকিট #{$ticketNumber} — {$ticket->subject}",
                body: "ইউজার: {$user->name} ({$user->email})\nক্যাটাগরি: {$ticket->category}\nগুরুত্ব: {$ticket->priority}\nবিষয়: {$ticket->subject}\n\nবার্তা:\n{$validated['message']}",
                actionText: 'সাপোর্ট প্যানেলে রিপ্লাই দিন',
                actionUrl: url('/admin/support'),
            );
        } catch (\Throwable) {
        }

        return back()->with('success', "আপনার সাপোর্ট টিকিট #{$ticketNumber} তৈরি হয়েছে! সাপোর্ট টিম দ্রুত উত্তর দেবে।");
    }

    public function reply(Request $request, int $id): RedirectResponse
    {
        $ticket = SupportTicket::where('id', $id)->where('user_id', Auth::id())->firstOrFail();

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:2', 'max:3000'],
        ]);

        SupportTicketReply::create([
            'support_ticket_id' => $ticket->id,
            'user_id' => Auth::id(),
            'is_admin' => false,
            'message' => trim($validated['message']),
        ]);

        $ticket->update([
            'status' => $ticket->status === 'resolved' || $ticket->status === 'closed' ? 'open' : $ticket->status,
            'last_replied_at' => now(),
        ]);

        return back()->with('success', 'আপনার বার্তা টিকিটে যুক্ত হয়েছে।');
    }

    public function close(int $id): RedirectResponse
    {
        $ticket = SupportTicket::where('id', $id)->where('user_id', Auth::id())->firstOrFail();
        $ticket->update(['status' => 'resolved']);

        return back()->with('success', "টিকিট #{$ticket->ticket_number} সমাধান হিসেবে চিহ্নিত করা হয়েছে।");
    }
}
