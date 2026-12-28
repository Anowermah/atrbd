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
        if (! Schema::hasTable('hero_slides')) {
            Schema::create('hero_slides', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->string('title_bn')->nullable();
                $table->text('subtitle')->nullable();
                $table->text('subtitle_bn')->nullable();
                $table->string('badge_text')->nullable();
                $table->string('badge_text_bn')->nullable();
                $table->string('image_url');
                $table->string('secondary_image_url')->nullable();
                $table->string('cta_text')->nullable()->default('Explore Frames');
                $table->string('cta_text_bn')->nullable()->default('ফ্রেম দেখুন');
                $table->string('cta_link')->nullable()->default('/explore');
                $table->string('secondary_cta_text')->nullable()->default('Create Campaign');
                $table->string('secondary_cta_text_bn')->nullable()->default('ক্যাম্পেইন শুরু করুন');
                $table->string('secondary_cta_link')->nullable()->default('/campaigns/create');
                $table->string('theme_gradient')->nullable()->default('violet');
                $table->integer('order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->dateTime('start_date')->nullable();
                $table->dateTime('end_date')->nullable();
                $table->timestamps();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('hero_slides');
    }
};
