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
        if (Schema::hasTable('campaign_frames') && ! Schema::hasColumn('campaign_frames', 'label')) {
            Schema::table('campaign_frames', function (Blueprint $table) {
                $table->string('label', 60)->nullable()->after('campaign_id');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('campaign_frames') && Schema::hasColumn('campaign_frames', 'label')) {
            Schema::table('campaign_frames', function (Blueprint $table) {
                $table->dropColumn('label');
            });
        }
    }
};
