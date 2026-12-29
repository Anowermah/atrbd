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
        if (Schema::hasTable('advertisements') && ! Schema::hasColumn('advertisements', 'hide_for_pro')) {
            Schema::table('advertisements', function (Blueprint $table): void {
                $table->boolean('hide_for_pro')->default(false)->after('audience_target');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('advertisements') && Schema::hasColumn('advertisements', 'hide_for_pro')) {
            Schema::table('advertisements', function (Blueprint $table): void {
                $table->dropColumn('hide_for_pro');
            });
        }
    }
};
