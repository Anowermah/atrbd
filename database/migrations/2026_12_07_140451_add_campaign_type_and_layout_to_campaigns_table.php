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
        if (Schema::hasTable('campaigns')) {
            Schema::table('campaigns', function (Blueprint $table) {
                if (! Schema::hasColumn('campaigns', 'campaign_type_id')) {
                    if (Schema::hasTable('campaign_types')) {
                        $table->foreignId('campaign_type_id')->nullable()->after('category_id')->constrained('campaign_types')->nullOnDelete();
                    } else {
                        $table->unsignedBigInteger('campaign_type_id')->nullable()->after('category_id');
                    }
                }
                if (! Schema::hasColumn('campaigns', 'layout_config')) {
                    $table->json('layout_config')->nullable()->after('slots_config');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('campaigns')) {
            Schema::table('campaigns', function (Blueprint $table) {
                if (Schema::hasColumn('campaigns', 'campaign_type_id')) {
                    // If campaign_type_id was added as foreignId with constrained FK, dropConstrainedForeignId would work.
                    // But since the up() method may have added unsignedBigInteger when campaign_types table doesn't exist,
                    // we use dropColumn which works for both cases.
                    $table->dropColumn('campaign_type_id');
                }
                if (Schema::hasColumn('campaigns', 'layout_config')) {
                    $table->dropColumn('layout_config');
                }
            });
        }
    }
};
