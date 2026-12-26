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
        if (Schema::hasTable('users') && ! Schema::hasColumn('users', 'permissions')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->json('permissions')->nullable();
            });
        }

        if (Schema::hasTable('campaigns') && ! Schema::hasColumn('campaigns', 'is_pinned')) {
            Schema::table('campaigns', function (Blueprint $table): void {
                $table->boolean('is_pinned')->default(false)->index();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'permissions')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->dropColumn('permissions');
            });
        }

        if (Schema::hasTable('campaigns') && Schema::hasColumn('campaigns', 'is_pinned')) {
            Schema::table('campaigns', function (Blueprint $table): void {
                $table->dropColumn('is_pinned');
            });
        }
    }
};
