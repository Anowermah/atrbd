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
        if (! Schema::hasTable('admin_copilot_logs') || Schema::hasColumn('admin_copilot_logs', 'undo_payload')) {
            return;
        }

        Schema::table('admin_copilot_logs', function (Blueprint $table): void {
            $table->json('undo_payload')->nullable()->after('params');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('admin_copilot_logs') || ! Schema::hasColumn('admin_copilot_logs', 'undo_payload')) {
            return;
        }

        Schema::table('admin_copilot_logs', function (Blueprint $table): void {
            $table->dropColumn('undo_payload');
        });
    }
};
