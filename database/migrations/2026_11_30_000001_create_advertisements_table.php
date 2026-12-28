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
        if (! Schema::hasTable('advertisements')) {
            Schema::create('advertisements', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->string('slot'); // popup_modal, header_top, home_between_sections, explore_in_feed, campaign_single_sidebar, download_success_modal, footer_sticky
                $table->string('size_variant')->default('leaderboard_standard');
                $table->string('type')->default('image'); // 'image' or 'code'
                $table->string('image_url')->nullable();
                $table->string('target_url')->nullable();
                $table->boolean('open_in_new_tab')->default(true);
                $table->text('code_snippet')->nullable();
                $table->string('device_target')->default('all'); // 'all', 'desktop', 'mobile'
                $table->integer('popup_delay_seconds')->default(3);
                $table->string('popup_frequency')->default('once_per_session'); // 'once_per_session', 'once_per_24h', 'always'
                $table->boolean('is_active')->default(true);
                $table->dateTime('start_date')->nullable();
                $table->dateTime('end_date')->nullable();
                $table->unsignedBigInteger('impressions_count')->default(0);
                $table->unsignedBigInteger('clicks_count')->default(0);
                $table->integer('order')->default(0);
                $table->timestamps();

                $table->index(['slot', 'is_active']);
                $table->index(['device_target', 'is_active']);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('advertisements');
    }
};
