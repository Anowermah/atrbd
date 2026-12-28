<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('site_check_logs')) {
            Schema::create('site_check_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->string('domain', 200)->index();
                $table->string('checked_url', 500);
                $table->string('cms_detected', 80)->default('Unknown')->index();
                $table->unsignedTinyInteger('score')->default(0);
                $table->string('grade', 5)->default('C');
                $table->boolean('has_ssl')->default(false);
                $table->boolean('has_rss')->default(false);
                $table->boolean('has_sitemap')->default(false);
                $table->boolean('has_og_tags')->default(false);
                $table->string('rss_url', 500)->nullable();
                $table->unsignedInteger('response_ms')->default(0);
                $table->json('report_json')->nullable();
                $table->string('ip_address', 64)->nullable()->index();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('site_check_logs');
    }
};
