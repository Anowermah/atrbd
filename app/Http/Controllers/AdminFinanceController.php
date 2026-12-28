<?php

namespace App\Http\Controllers;

use App\Models\FinancialLedger;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\UserNotification;
use App\Models\WalletTransaction;
use App\Services\AdminMailService;
use App\Services\FinanceAccountingService;
use App\Services\PaymentGatewayManager;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminFinanceController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                if (! Auth::check() || ! Auth::user()->isSuperAdmin()) {
                    abort(403, 'শুধুমাত্র সুপার অ্যাডমিন ফিন্যান্স ও হিসাব-নিকাশ দেখতে ও নিয়ন্ত্রণ করতে পারবেন।');
                }

                return $next($request);
            }),
        ];
    }

    /**
     * Super Admin Finance, Revenue, Creator Commission Tiers & Audit Ledger Dashboard
     */
    public function index(Request $request, FinanceAccountingService $finance): Response
    {
        $category = (string) $request->query('category', 'all');
        $gateway = (string) $request->query('gateway', 'all');
        $search = (string) $request->query('search', '');

        $data = $finance->buildDashboardData($category, $gateway, $search);

        $pendingManualPayments = Schema::hasTable('payment_transactions')
            ? PaymentTransaction::with('user:id,name,email,phone')
                ->where('gateway', 'manual_mfs')
                ->where('status', 'pending_review')
                ->latest()
                ->take(50)
                ->get()
                ->map(fn (PaymentTransaction $t) => [
                    'id' => $t->id,
                    'transaction_id' => $t->transaction_id,
                    'amount' => (float) $t->amount,
                    'item_name' => (string) ($t->metadata['item_name'] ?? 'Service'),
                    'mfs_provider' => (string) ($t->metadata['manual_submission']['mfs_provider'] ?? 'bkash'),
                    'sender_phone' => (string) ($t->metadata['manual_submission']['sender_phone'] ?? ''),
                    'trx_id' => (string) ($t->metadata['manual_submission']['trx_id'] ?? $t->gateway_ref ?? ''),
                    'note' => (string) ($t->metadata['manual_submission']['note'] ?? ''),
                    'user_name' => $t->user?->name ?: 'User #'.$t->user_id,
                    'user_email' => $t->user?->email ?: '',
                    'submitted_at' => $t->updated_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                ])
            : collect();

        return Inertia::render('Admin/Finance', array_merge($data, [
            'pendingManualPayments' => $pendingManualPayments,
            'filters' => [
                'category' => $category,
                'gateway' => $gateway,
                'search' => $search,
            ],
        ]));
    }

    /**
     * Super Admin 1-click Approve (activates service + invoice) or Reject a manual bKash/Nagad/Rocket TrxID payment.
     */
    public function reviewManualPayment(Request $request, int $id, PaymentGatewayManager $gatewayManager): RedirectResponse
    {
        $validated = $request->validate([
            'action' => ['required', 'in:approve,reject'],
            'admin_note' => ['nullable', 'string', 'max:250'],
        ]);

        $tx = PaymentTransaction::where('gateway', 'manual_mfs')->findOrFail($id);
        if ($tx->status === 'paid') {
            return back()->with('error', 'এই পেমেন্টটি ইতিমধ্যেই অনুমোদিত হয়েছে।');
        }

        if ($validated['action'] === 'approve') {
            $ref = (string) ($tx->gateway_ref ?: ('MANUAL-'.$tx->transaction_id));
            $gatewayManager->markPaid($tx, $ref);

            if ($tx->user_id) {
                UserNotification::notifyUser(
                    (int) $tx->user_id,
                    'ম্যানুয়াল পেমেন্ট অনুমোদিত হয়েছে!',
                    'আপনার ৳'.number_format((float) $tx->amount, 0)." পেমেন্ট (TrxID: {$ref}) সফলভাবে যাচাই হয়ে সার্ভিস সক্রিয় হয়েছে।",
                    'success',
                    '/payments/invoice/'.$tx->transaction_id
                );
            }

            return back()->with('success', "পেমেন্ট ({$tx->transaction_id}) অনুমোদিত হয়ে ইউজারের সার্ভিস স্বয়ংক্রিয়ভাবে সক্রিয় হয়েছে!");
        }

        $tx->update(['status' => 'rejected']);
        if ($tx->user_id) {
            UserNotification::notifyUser(
                (int) $tx->user_id,
                'ম্যানুয়াল পেমেন্ট বাতিল হয়েছে',
                'আপনার জমা দেওয়া TrxID যাচাই করা যায়নি।'.(! empty($validated['admin_note']) ? ' কারণ: '.$validated['admin_note'] : ''),
                'warning',
                '/dashboard/transactions'
            );
        }

        return back()->with('success', "পেমেন্ট ({$tx->transaction_id}) বাতিল করা হয়েছে।");
    }

    /**
     * Save 4-level Creator Commission Tiers, Referral %, Min Withdrawal & Fee %.
     */
    public function saveSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'referral_commission_percent' => ['required', 'numeric', 'min:0', 'max:50'],
            'min_withdrawal_amount' => ['required', 'numeric', 'min:50', 'max:50000'],
            'withdrawal_fee_percent' => ['required', 'numeric', 'min:0', 'max:20'],
            'creator_commission_tiers' => ['required', 'array', 'min:1', 'max:6'],
            'creator_commission_tiers.*.level' => ['required', 'integer', 'min:1', 'max:10'],
            'creator_commission_tiers.*.name' => ['required', 'string', 'max:40'],
            'creator_commission_tiers.*.name_bn' => ['required', 'string', 'max:80'],
            'creator_commission_tiers.*.min_sales' => ['required', 'integer', 'min:0', 'max:100000'],
            'creator_commission_tiers.*.creator_percent' => ['required', 'numeric', 'min:10', 'max:100'],
        ]);

        $normalizedTiers = [];
        foreach ($validated['creator_commission_tiers'] as $t) {
            $creatorPct = round((float) $t['creator_percent'], 2);
            $normalizedTiers[] = [
                'level' => (int) $t['level'],
                'name' => trim($t['name']),
                'name_bn' => trim($t['name_bn']),
                'min_sales' => (int) $t['min_sales'],
                'creator_percent' => $creatorPct,
                'platform_percent' => round(100 - $creatorPct, 2),
            ];
        }

        usort($normalizedTiers, fn (array $a, array $b) => $a['min_sales'] <=> $b['min_sales']);

        PlatformSetting::set('referral_commission_percent', (int) round((float) $validated['referral_commission_percent']), 'integer');
        PlatformSetting::set('min_withdrawal_amount', (int) round((float) $validated['min_withdrawal_amount']), 'integer');
        PlatformSetting::set('withdrawal_fee_percent', (string) round((float) $validated['withdrawal_fee_percent'], 2), 'string');
        PlatformSetting::set('creator_commission_tiers', $normalizedTiers, 'json');
        PlatformSetting::clearCache();

        return back()->with('success', 'ক্রিয়েটর লেভেল, কমিশন হার ও উত্তোলন নিয়মাবলী সংরক্ষিত হয়েছে!');
    }

    /**
     * Approve (with payout TrxID) or Reject (with atomic refund) a user withdrawal request.
     */
    public function reviewWithdrawal(Request $request, int $id, FinanceAccountingService $finance): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:completed,rejected'],
            'payout_ref' => ['nullable', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $tx = WalletTransaction::where('type', 'withdraw')->findOrFail($id);
        if ($tx->status !== 'pending') {
            return back()->with('error', 'এই উত্তোলন আবেদনটি ইতিমধ্যেই প্রক্রিয়া করা হয়েছে।');
        }

        DB::transaction(function () use ($tx, $validated, $finance) {
            $lockedTx = WalletTransaction::whereKey($tx->id)->lockForUpdate()->firstOrFail();
            if ($lockedTx->status !== 'pending') {
                return;
            }

            if ($validated['status'] === 'rejected') {
                $user = User::whereKey($lockedTx->user_id)->lockForUpdate()->first();
                if ($user) {
                    $refunded = round((float) $user->wallet_balance + (float) $lockedTx->amount, 2);
                    $user->update(['wallet_balance' => $refunded]);
                }
            }

            $ref = trim((string) ($validated['payout_ref'] ?? ''));
            $adminNote = trim((string) ($validated['note'] ?? ''));
            $combinedNote = trim(implode(' · ', array_filter([
                $lockedTx->note,
                $ref !== '' ? "TrxID: {$ref}" : null,
                $adminNote !== '' ? $adminNote : null,
            ])));

            $lockedTx->update([
                'status' => $validated['status'],
                'reference_id' => $ref !== '' ? $ref : $lockedTx->reference_id,
                'note' => $combinedNote,
            ]);

            if ($validated['status'] === 'completed') {
                $finance->recordWithdrawalPayout($lockedTx, Auth::user(), $ref ?: null, $adminNote ?: null);
            }
        });

        UserNotification::notifyUser(
            (int) $tx->user_id,
            $validated['status'] === 'completed' ? 'টাকা উত্তোলন সম্পন্ন হয়েছে!' : 'টাকা উত্তোলন বাতিল ও রিফান্ড',
            $validated['status'] === 'completed'
                ? 'আপনার ৳'.number_format((float) $tx->amount, 2).' উত্তোলন পরিশোধ করা হয়েছে।'.(! empty($validated['payout_ref']) ? " (TrxID: {$validated['payout_ref']})" : '')
                : 'আপনার উত্তোলন আবেদন বাতিল করে ৳'.number_format((float) $tx->amount, 2).' ওয়ালেটে ফেরত দেওয়া হয়েছে।',
            'wallet',
            '/dashboard/transactions'
        );

        AdminMailService::notifyEvent(
            settingKey: 'auto_email_withdrawals',
            user: (int) $tx->user_id,
            subject: $validated['status'] === 'completed'
                ? 'ATRBD — টাকা উত্তোলন পরিশোধ হয়েছে (৳'.number_format((float) $tx->amount, 0).')'
                : 'ATRBD — টাকা উত্তোলন বাতিল ও ওয়ালেটে রিফান্ড',
            body: $validated['status'] === 'completed'
                ? 'আপনার ৳'.number_format((float) $tx->amount, 2).' টাকা উত্তোলন সফলভাবে পরিশোধ করা হয়েছে।'.(! empty($validated['payout_ref']) ? "\nTrxID: {$validated['payout_ref']}" : '').(! empty($validated['note']) ? "\nনোট: {$validated['note']}" : '')
                : 'আপনার উত্তোলনের আবেদন বাতিল করে ৳'.number_format((float) $tx->amount, 2).' আপনার ATRBD ওয়ালেটে ফেরত দেওয়া হয়েছে।'.(! empty($validated['note']) ? "\nকারণ: {$validated['note']}" : ''),
            actionText: 'লেনদেন ইতিহাস দেখুন',
            actionUrl: url('/dashboard/transactions'),
        );

        return back()->with('success', $validated['status'] === 'completed' ? 'উত্তোলন পরিশোধ ও লেজারে সংরক্ষণ সম্পন্ন হয়েছে!' : 'উত্তোলন বাতিল করে ইউজারের ওয়ালেটে টাকা ফেরত দেওয়া হয়েছে।');
    }

    /**
     * Download UTF-8 CSV Audit Ledger for Excel / accounting records.
     */
    public function exportCsv(Request $request): StreamedResponse
    {
        $fileName = 'atrbd-financial-ledger-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            // UTF-8 BOM for proper Bangla rendering in Excel
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'ID', 'Date', 'Reference', 'Category', 'Direction', 'Gateway',
                'Item Title', 'Payer', 'Beneficiary', 'Creator Level',
                'Gross (BDT)', 'Site Commission %', 'Site Net (BDT)', 'Creator Share (BDT)', 'Status', 'Note',
            ]);

            if (Schema::hasTable('financial_ledgers')) {
                FinancialLedger::with(['payer:id,name,email', 'beneficiary:id,name,email'])
                    ->latest()
                    ->chunk(200, function ($rows) use ($out) {
                        foreach ($rows as $row) {
                            fputcsv($out, [
                                $row->id,
                                $row->created_at?->format('Y-m-d H:i:s'),
                                $row->reference_id,
                                $row->category,
                                $row->direction,
                                $row->payment_gateway,
                                $row->item_title,
                                $row->payer?->email ?? '',
                                $row->beneficiary?->email ?? '',
                                $row->creator_level ?? '',
                                $row->gross_amount,
                                $row->platform_commission_percent,
                                $row->platform_amount,
                                $row->creator_amount,
                                $row->status,
                                $row->note,
                            ]);
                        }
                    });
            }

            fclose($out);
        }, $fileName, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
