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
        if (Schema::hasTable('users') && ! Schema::hasColumn('users', 'facebook_id')) {
            Schema::table('users', function (Blueprint $table): void {
                $afterCol = Schema::hasColumn('users', 'google_id') ? 'google_id' : 'email';
                $table->string('facebook_id')->nullable()->unique()->after($afterCol);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'facebook_id')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->dropUnique(['facebook_id']);
                $table->dropColumn('facebook_id');
            });
        }
    }
};
