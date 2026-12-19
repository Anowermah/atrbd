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
        if (! Schema::hasTable('news_card_templates')) {
            Schema::create('news_card_templates', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('name_bn')->nullable();
                $table->string('slug')->unique();
                $table->string('category', 50)->default('general')->index();
                $table->string('style_key', 60)->default('classic_paper');
                $table->json('config')->nullable();
                $table->boolean('is_premium')->default(false)->index();
                $table->boolean('is_no_photo')->default(false)->index();
                $table->boolean('is_active')->default(true)->index();
                $table->integer('sort_order')->default(0);
                $table->unsignedInteger('uses_count')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('user_news_brands')) {
            Schema::create('user_news_brands', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
                $table->string('org_name')->nullable();
                $table->string('logo_url', 500)->nullable();
                $table->string('primary_color', 20)->default('#d32f2f');
                $table->string('highlight_color', 20)->default('#facc15');
                $table->string('default_font', 80)->default('Hind Siliguri');
                $table->string('default_ratio', 10)->default('4:5');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('saved_news_cards')) {
            Schema::create('saved_news_cards', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->foreignId('template_id')->nullable()->constrained('news_card_templates')->nullOnDelete();
                $table->string('headline', 500);
                $table->string('subtitle', 500)->nullable();
                $table->string('category_badge', 100)->nullable();
                $table->json('image_urls')->nullable();
                $table->string('rendered_url', 500)->nullable();
                $table->string('qr_link', 500)->nullable();
                $table->string('module_type', 40)->default('standard');
                $table->json('module_data')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('news_card_favorites')) {
            Schema::create('news_card_favorites', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->foreignId('template_id')->constrained('news_card_templates')->cascadeOnDelete();
                $table->timestamps();
                $table->unique(['user_id', 'template_id']);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('news_card_favorites');
        Schema::dropIfExists('saved_news_cards');
        Schema::dropIfExists('user_news_brands');
        Schema::dropIfExists('news_card_templates');
    }
};
