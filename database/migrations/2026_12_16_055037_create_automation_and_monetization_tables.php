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
        if (! Schema::hasTable('portal_automations')) {
            Schema::create('portal_automations', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('name');
                $table->string('site_url', 500);
                $table->string('feed_type', 30)->default('rss');
                $table->string('feed_url', 500)->nullable();
                $table->string('api_key', 80)->unique();
                $table->string('fb_page_id', 100)->nullable();
                $table->text('fb_access_token')->nullable();
                $table->boolean('auto_post_fb')->default(false);
                $table->boolean('first_comment_link')->default(true);
                $table->unsignedBigInteger('default_template_id')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamp('last_synced_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('automation_logs')) {
            Schema::create('automation_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('portal_automation_id')->constrained()->cascadeOnDelete();
                $table->string('article_url', 500);
                $table->string('article_title', 500)->nullable();
                $table->string('card_image_url', 500)->nullable();
                $table->string('fb_post_id', 120)->nullable();
                $table->string('status', 30)->default('pending');
                $table->text('message')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('auto_news_sources')) {
            Schema::create('auto_news_sources', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('name');
                $table->string('rss_url', 500);
                $table->string('category', 80)->default('general');
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('auto_news_drafts')) {
            Schema::create('auto_news_drafts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('title', 500);
                $table->longText('body');
                $table->json('source_urls')->nullable();
                $table->string('image_url', 500)->nullable();
                $table->string('category', 80)->default('general');
                $table->boolean('is_sensitive')->default(false);
                $table->string('sensitive_reason')->nullable();
                $table->string('status', 30)->default('draft')->index();
                $table->string('published_url', 500)->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('subscription_plans')) {
            Schema::create('subscription_plans', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('name_bn')->nullable();
                $table->string('slug')->unique();
                $table->string('billing_cycle', 30)->default('monthly');
                $table->integer('duration_days')->default(30);
                $table->decimal('price', 10, 2)->default(0);
                $table->json('features')->nullable();
                $table->integer('reel_limit')->default(5);
                $table->integer('ai_voice_limit')->default(2);
                $table->boolean('is_popular')->default(false);
                $table->boolean('is_active')->default(true);
                $table->integer('sort_order')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('user_subscriptions')) {
            Schema::create('user_subscriptions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->foreignId('subscription_plan_id')->constrained()->cascadeOnDelete();
                $table->string('status', 30)->default('active')->index();
                $table->timestamp('starts_at')->nullable();
                $table->timestamp('ends_at')->nullable();
                $table->integer('remaining_reels')->default(0);
                $table->integer('remaining_voices')->default(0);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('payment_transactions')) {
            Schema::create('payment_transactions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->string('payable_type', 100);
                $table->unsignedBigInteger('payable_id');
                $table->string('gateway', 40)->default('sandbox');
                $table->string('transaction_id', 100)->unique();
                $table->string('gateway_ref', 150)->nullable();
                $table->decimal('amount', 10, 2)->default(0);
                $table->string('currency', 10)->default('BDT');
                $table->string('status', 30)->default('pending')->index();
                $table->json('metadata')->nullable();
                $table->timestamp('paid_at')->nullable();
                $table->timestamps();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payment_transactions');
        Schema::dropIfExists('user_subscriptions');
        Schema::dropIfExists('subscription_plans');
        Schema::dropIfExists('auto_news_drafts');
        Schema::dropIfExists('auto_news_sources');
        Schema::dropIfExists('automation_logs');
        Schema::dropIfExists('portal_automations');
    }
};
