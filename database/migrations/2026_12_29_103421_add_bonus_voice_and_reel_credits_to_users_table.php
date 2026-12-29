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
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'bonus_voices')) {
                $table->unsignedInteger('bonus_voices')->default(0)->after('ai_bonus_credits');
            }
            if (! Schema::hasColumn('users', 'bonus_reels')) {
                $table->unsignedInteger('bonus_reels')->default(0)->after('bonus_voices');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'bonus_reels')) {
                $table->dropColumn('bonus_reels');
            }
            if (Schema::hasColumn('users', 'bonus_voices')) {
                $table->dropColumn('bonus_voices');
            }
        });
    }
};
