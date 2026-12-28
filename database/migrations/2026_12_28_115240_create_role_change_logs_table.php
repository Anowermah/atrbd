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
        if (! Schema::hasTable('role_change_logs')) {
            Schema::create('role_change_logs', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('target_user_id')->constrained('users')->cascadeOnDelete();
                $table->string('old_role', 30);
                $table->string('new_role', 30);
                $table->json('old_permissions')->nullable();
                $table->json('new_permissions')->nullable();
                $table->string('reason', 255)->nullable();
                $table->string('source', 40)->default('access_control');
                $table->string('ip_address', 45)->nullable();
                $table->timestamp('created_at')->useCurrent();

                $table->index(['target_user_id', 'created_at'], 'role_logs_target_created_idx');
                $table->index(['actor_id', 'created_at'], 'role_logs_actor_created_idx');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('role_change_logs');
    }
};
