<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('social_accounts')) {
            Schema::create('social_accounts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->index();
                $table->string('platform', 40)->default('facebook_page')->index();
                $table->string('account_id', 120)->index();
                $table->string('account_name', 180);
                $table->string('username', 120)->nullable();
                $table->string('avatar_url', 600)->nullable();
                $table->longText('access_token');
                $table->timestamp('token_expires_at')->nullable();
                $table->string('ig_account_id', 120)->nullable();
                $table->string('ig_username', 120)->nullable();
                $table->boolean('is_active')->default(true)->index();
                $table->boolean('is_default')->default(false);
                $table->json('meta')->nullable();
                $table->timestamp('last_posted_at')->nullable();
                $table->text('last_error')->nullable();
                $table->timestamps();
                $table->unique(['user_id', 'platform', 'account_id']);
            });
        }

        if (! Schema::hasTable('social_scheduled_posts')) {
            Schema::create('social_scheduled_posts', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->index();
                $table->unsignedBigInteger('social_account_id')->nullable()->index();
                $table->string('platform', 40)->default('facebook_page');
                $table->string('media_type', 30)->default('photo');
                $table->string('source_type', 40)->default('manual');
                $table->string('title', 240)->nullable();
                $table->longText('caption');
                $table->text('first_comment')->nullable();
                $table->string('media_url', 600)->nullable();
                $table->timestamp('scheduled_at')->nullable()->index();
                $table->string('status', 30)->default('scheduled')->index();
                $table->string('remote_post_id', 160)->nullable();
                $table->string('remote_permalink', 500)->nullable();
                $table->text('error_message')->nullable();
                $table->timestamp('published_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('social_auto_rules')) {
            Schema::create('social_auto_rules', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->index();
                $table->unsignedBigInteger('social_account_id')->index();
                $table->string('name', 160);
                $table->string('rule_type', 40)->default('daily_card')->index();
                $table->string('media_format', 30)->default('photo_card');
                $table->string('schedule_time', 10)->default('08:00');
                $table->json('days_of_week')->nullable();
                $table->string('district', 60)->default('dhaka');
                $table->json('card_modules')->nullable();
                $table->string('ai_topic', 60)->nullable();
                $table->text('custom_prompt')->nullable();
                $table->string('rss_url', 500)->nullable();
                $table->string('brand_name', 140)->nullable();
                $table->string('theme_color', 20)->default('#0a6b0a');
                $table->boolean('add_first_comment_link')->default(true);
                $table->boolean('cross_post_instagram')->default(false);
                $table->boolean('is_active')->default(true)->index();
                $table->timestamp('last_run_at')->nullable();
                $table->string('last_status', 40)->nullable();
                $table->text('last_message')->nullable();
                $table->unsignedInteger('total_posts')->default(0);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('social_auto_rules');
        Schema::dropIfExists('social_scheduled_posts');
        Schema::dropIfExists('social_accounts');
    }
};
