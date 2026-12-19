<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('user_news_brands')) {
            Schema::table('user_news_brands', function (Blueprint $table) {
                if (! Schema::hasColumn('user_news_brands', 'website_url')) {
                    $table->string('website_url', 500)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'facebook_page')) {
                    $table->string('facebook_page', 500)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'youtube_channel')) {
                    $table->string('youtube_channel', 500)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'phone')) {
                    $table->string('phone', 40)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'card_language')) {
                    $table->string('card_language', 10)->default('bn');
                }
                if (! Schema::hasColumn('user_news_brands', 'sponsor_ad_name')) {
                    $table->string('sponsor_ad_name', 150)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'sponsor_ad_image_url')) {
                    $table->string('sponsor_ad_image_url', 500)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'sponsor_ad_note')) {
                    $table->string('sponsor_ad_note', 255)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'telegram_bot_token')) {
                    $table->string('telegram_bot_token', 255)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'telegram_channel_id')) {
                    $table->string('telegram_channel_id', 120)->nullable();
                }
                if (! Schema::hasColumn('user_news_brands', 'daily_autopost_enabled')) {
                    $table->boolean('daily_autopost_enabled')->default(false);
                }
                if (! Schema::hasColumn('user_news_brands', 'daily_autopost_time')) {
                    $table->string('daily_autopost_time', 10)->default('08:00');
                }
                if (! Schema::hasColumn('user_news_brands', 'daily_autopost_district')) {
                    $table->string('daily_autopost_district', 60)->default('dhaka');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('user_news_brands')) {
            Schema::table('user_news_brands', function (Blueprint $table) {
                $cols = array_filter([
                    'website_url', 'facebook_page', 'youtube_channel', 'phone', 'card_language',
                    'sponsor_ad_name', 'sponsor_ad_image_url', 'sponsor_ad_note',
                    'telegram_bot_token', 'telegram_channel_id',
                    'daily_autopost_enabled', 'daily_autopost_time', 'daily_autopost_district',
                ], fn (string $c) => Schema::hasColumn('user_news_brands', $c));
                if (! empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
