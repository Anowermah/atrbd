<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class TwoFactorService
{
    public function __construct(
        private readonly AdminMailService $mailService
    ) {}

    /**
     * Generate and email a 6-digit one-time 2FA verification code.
     */
    public function sendChallengeOtp(User $user): bool
    {
        if (! Schema::hasColumn('users', 'two_factor_code_hash')) {
            return false;
        }

        $code = (string) random_int(100000, 999999);

        $user->forceFill([
            'two_factor_code_hash' => Hash::make($code),
            'two_factor_expires_at' => now()->addMinutes(10),
        ])->save();

        return $this->mailService->sendTransactional(
            toEmail: $user->email,
            recipientName: $user->name,
            subject: 'ATRBD — আপনার লগইন 2FA কোড',
            body: "আপনার ATRBD অ্যাকাউন্টে লগইন নিশ্চিত করতে নিচের ৬ ডিজিটের কোডটি ব্যবহার করুন (মেয়াদ ১০ মিনিট):\n\n{$code}\n\nআপনি যদি এই লগইনের চেষ্টা না করে থাকেন, অবিলম্বে পাসওয়ার্ড পরিবর্তন করুন।",
        );
    }

    /**
     * Verify either the active 6-digit OTP code or a single-use recovery code.
     *
     * @return array{ok: bool, used_recovery: bool}
     */
    public function verifyCodeOrRecovery(User $user, string $rawInput): array
    {
        $trimmed = trim($rawInput);
        if ($trimmed === '') {
            return ['ok' => false, 'used_recovery' => false];
        }

        $digitsOnly = preg_replace('/\D+/', '', $trimmed) ?? '';
        if (
            strlen($digitsOnly) === 6 &&
            $digitsOnly === $trimmed &&
            ! empty($user->two_factor_code_hash) &&
            $user->two_factor_expires_at !== null &&
            now()->lte($user->two_factor_expires_at) &&
            Hash::check($digitsOnly, (string) $user->two_factor_code_hash)
        ) {
            $user->forceFill([
                'two_factor_code_hash' => null,
                'two_factor_expires_at' => null,
            ])->save();

            return ['ok' => true, 'used_recovery' => false];
        }

        $normalizedRecovery = strtoupper($trimmed);
        $matched = false;

        DB::transaction(function () use ($user, $normalizedRecovery, &$matched): void {
            $locked = User::whereKey($user->id)->lockForUpdate()->first();
            if (! $locked || ! is_array($locked->two_factor_recovery_codes)) {
                return;
            }

            $remaining = [];
            foreach ($locked->two_factor_recovery_codes as $hash) {
                if (! $matched && is_string($hash) && Hash::check($normalizedRecovery, $hash)) {
                    $matched = true;

                    continue;
                }
                $remaining[] = $hash;
            }

            if ($matched) {
                $locked->forceFill([
                    'two_factor_recovery_codes' => $remaining,
                    'two_factor_code_hash' => null,
                    'two_factor_expires_at' => null,
                ])->save();
            }
        });

        return ['ok' => $matched, 'used_recovery' => $matched];
    }

    /**
     * Generate 8 fresh single-use recovery codes, store their hashes, and return plain copies ONCE.
     *
     * @return list<string>
     */
    public function regenerateRecoveryCodes(User $user): array
    {
        $plainCodes = [];
        $hashedCodes = [];

        for ($i = 0; $i < 8; $i++) {
            $code = 'ATR-'.strtoupper(Str::random(4)).'-'.strtoupper(Str::random(4));
            $plainCodes[] = $code;
            $hashedCodes[] = Hash::make($code);
        }

        $user->forceFill([
            'two_factor_recovery_codes' => $hashedCodes,
        ])->save();

        return $plainCodes;
    }
}
