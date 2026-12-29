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
        if (! Schema::hasColumn('campaigns', 'og_image_url')) {
            Schema::table('campaigns', function (Blueprint $table) {
                $table->string('og_image_url')->nullable()->after('thumbnail_url');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('campaigns', 'og_image_url')) {
            Schema::table('campaigns', function (Blueprint $table) {
                $table->dropColumn('og_image_url');
            });
        }
    }
};
