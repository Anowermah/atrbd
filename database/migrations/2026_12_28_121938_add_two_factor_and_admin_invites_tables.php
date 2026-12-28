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
            Schema::table('users', function (Blueprint $table): void {
                if (! Schema::hasColumn('users', 'two_factor_enabled')) {
                    $table->boolean('two_factor_enabled')->default(false)->after('password');
                }
                if (! Schema::hasColumn('users', 'two_factor_code_hash')) {
                    $table->string('two_factor_code_hash', 255)->nullable()->after('two_factor_enabled');
                }
                if (! Schema::hasColumn('users', 'two_factor_expires_at')) {
                    $table->timestamp('two_factor_expires_at')->nullable()->after('two_factor_code_hash');
                }
                if (! Schema::hasColumn('users', 'two_factor_recovery_codes')) {
                    $table->json('two_factor_recovery_codes')->nullable()->after('two_factor_expires_at');
                }
            });
        }

        if (! Schema::hasTable('admin_invites')) {
            Schema::create('admin_invites', function (Blueprint $table): void {
                $table->id();
                $table->string('token_hash', 64)->unique();
                $table->string('email', 255)->nullable();
                $table->string('role', 30)->default('admin');
                $table->json('permissions')->nullable();
                $table->string('note', 255)->nullable();
                $table->foreignId('created_by_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('accepted_by_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('expires_at');
                $table->timestamp('accepted_at')->nullable();
                $table->timestamp('revoked_at')->nullable();
                $table->timestamps();

                $table->index(['expires_at', 'accepted_at', 'revoked_at'], 'admin_invites_status_idx');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('admin_invites');

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table): void {
                $cols = array_filter([
                    'two_factor_enabled',
                    'two_factor_code_hash',
                    'two_factor_expires_at',
                    'two_factor_recovery_codes',
                ], fn (string $c): bool => Schema::hasColumn('users', $c));

                if (! empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
