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
        if (! Schema::hasTable('site_visits')) {
            Schema::create('site_visits', function (Blueprint $table) {
                $table->id();
                $table->string('visitor_hash', 64)->index();
                $table->date('visit_date')->index();
                $table->string('path', 255)->default('/');
                $table->string('device_type', 20)->default('desktop');
                $table->unsignedInteger('hits')->default(1);
                $table->timestamps();

                $table->unique(['visitor_hash', 'visit_date', 'path'], 'site_visits_unique_daily_path');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('site_visits');
    }
};
