<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (! Schema::hasColumn('users', 'phone')) {
                    $table->string('phone', 20)->nullable()->unique()->after('email');
                }
                if (! Schema::hasColumn('users', 'phone_verified_at')) {
                    $table->timestamp('phone_verified_at')->nullable()->after('email_verified_at');
                }
                if (! Schema::hasColumn('users', 'phone_otp')) {
                    $table->string('phone_otp', 6)->nullable()->after('phone_verified_at');
                }
                if (! Schema::hasColumn('users', 'phone_otp_expires_at')) {
                    $table->timestamp('phone_otp_expires_at')->nullable()->after('phone_otp');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                $cols = array_filter(
                    ['phone', 'phone_verified_at', 'phone_otp', 'phone_otp_expires_at'],
                    fn (string $c) => Schema::hasColumn('users', $c)
                );
                if (! empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
