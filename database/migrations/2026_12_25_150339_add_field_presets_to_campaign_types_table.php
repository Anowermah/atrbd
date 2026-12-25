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
        if (Schema::hasTable('campaign_types') && ! Schema::hasColumn('campaign_types', 'field_presets')) {
            Schema::table('campaign_types', function (Blueprint $table) {
                $table->json('field_presets')->nullable()->after('default_fields');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('campaign_types') && Schema::hasColumn('campaign_types', 'field_presets')) {
            Schema::table('campaign_types', function (Blueprint $table) {
                $table->dropColumn('field_presets');
            });
        }
    }
};
