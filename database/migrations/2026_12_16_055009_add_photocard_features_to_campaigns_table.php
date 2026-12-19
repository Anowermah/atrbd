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
                if (! Schema::hasColumn('campaigns', 'is_premium')) {
                    $table->boolean('is_premium')->default(false)->index();
                }
                if (! Schema::hasColumn('campaigns', 'price')) {
                    $table->decimal('price', 10, 2)->default(0);
                }
                if (! Schema::hasColumn('campaigns', 'is_editors_choice')) {
                    $table->boolean('is_editors_choice')->default(false)->index();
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
                $columns = array_filter(
                    ['is_premium', 'price', 'is_editors_choice'],
                    fn (string $col) => Schema::hasColumn('campaigns', $col)
                );
                if (! empty($columns)) {
                    $table->dropColumn($columns);
                }
            });
        }
    }
};
