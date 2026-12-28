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
        if (! Schema::hasTable('ai_chat_logs') || Schema::hasColumn('ai_chat_logs', 'feedback')) {
            return;
        }

        Schema::table('ai_chat_logs', function (Blueprint $table): void {
            $table->string('feedback', 10)->nullable()->index()->after('error_message');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('ai_chat_logs') || ! Schema::hasColumn('ai_chat_logs', 'feedback')) {
            return;
        }

        Schema::table('ai_chat_logs', function (Blueprint $table): void {
            $table->dropColumn('feedback');
        });
    }
};
