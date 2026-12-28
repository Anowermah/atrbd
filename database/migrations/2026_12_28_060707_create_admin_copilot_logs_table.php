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
        if (Schema::hasTable('admin_copilot_logs')) {
            return;
        }

        Schema::create('admin_copilot_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('prompt');
            $table->string('action_key', 80)->index();
            $table->string('action_type', 20)->default('read')->index();
            $table->json('params')->nullable();
            $table->string('status', 20)->default('executed')->index();
            $table->text('result_summary')->nullable();
            $table->string('engine', 40)->default('local');
            $table->timestamp('executed_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('admin_copilot_logs');
    }
};
