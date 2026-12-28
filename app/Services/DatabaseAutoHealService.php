<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class DatabaseAutoHealService
{
    /**
     * Ensure all Photocard, News Card, Automation, Monetization, Community,
     * Utility Tools, Wallet, KYC, and Notification tables/columns exist.
     * Safe and idempotent for cPanel shared hosting without CLI migrate access.
     */
    public static function ensureExtendedSchema(): void
    {
        // Fast-path check: skip heavy checks when latest tables & columns already exist
        if (
            Schema::hasTable('news_card_templates') &&
            Schema::hasTable('subscription_plans') &&
            Schema::hasTable('design_resources') &&
            Schema::hasTable('polls') &&
            Schema::hasTable('tutorial_videos') &&
            Schema::hasTable('exam_routines') &&
            Schema::hasTable('wallet_transactions') &&
            Schema::hasTable('kyc_verifications') &&
            Schema::hasTable('user_notifications') &&
            Schema::hasTable('purchased_items') &&
            Schema::hasTable('portal_automations') &&
            Schema::hasTable('admin_email_logs') &&
            Schema::hasTable('admin_sms_logs') &&
            Schema::hasTable('financial_ledgers') &&
            Schema::hasTable('site_visits') &&
            Schema::hasTable('ai_chat_logs') &&
            Schema::hasTable('social_accounts') &&
            Schema::hasTable('social_scheduled_posts') &&
            Schema::hasTable('social_auto_rules') &&
            Schema::hasTable('cron_job_logs') &&
            Schema::hasColumn('social_accounts', 'token_status') &&
            Schema::hasColumn('social_scheduled_posts', 'source_hash') &&
            Schema::hasColumn('social_scheduled_posts', 'retry_count') &&
            Schema::hasTable('site_check_logs') &&
            Schema::hasTable('bot_connections') &&
            Schema::hasTable('bot_card_logs') &&
            Schema::hasTable('ai_voice_generations') &&
            Schema::hasTable('admin_copilot_logs') &&
            Schema::hasTable('gamification_badges') &&
            Schema::hasTable('user_badges') &&
            Schema::hasTable('xp_transactions') &&
            Schema::hasTable('creator_applications') &&
            Schema::hasTable('role_change_logs') &&
            Schema::hasColumn('users', 'login_streak') &&
            Schema::hasColumn('users', 'profile_completed_at') &&
            Schema::hasColumn('ai_chat_logs', 'feedback') &&
            Schema::hasColumn('users', 'wallet_balance') &&
            Schema::hasColumn('users', 'phone') &&
            Schema::hasColumn('users', 'permissions') &&
            Schema::hasColumn('campaigns', 'is_editors_choice') &&
            Schema::hasColumn('campaigns', 'is_pinned') &&
            Schema::hasColumn('campaign_types', 'field_presets') &&
            Schema::hasColumn('user_news_brands', 'daily_autopost_district') &&
            Schema::hasColumn('user_news_brands', 'daily_autopost_last_run_at') &&
            Schema::hasColumn('users', 'ai_bonus_credits') &&
            Schema::hasColumn('ai_chat_logs', 'latency_ms')
        ) {
            self::syncLegacyBrandDefaults();
            self::syncOfficialContactDefaults();

            return;
        }

        // 1. Campaigns Photocard columns & CampaignType field_presets
        try {
            if (Schema::hasTable('campaign_types') && ! Schema::hasColumn('campaign_types', 'field_presets')) {
                Schema::table('campaign_types', function (Blueprint $table) {
                    $table->json('field_presets')->nullable()->after('default_fields');
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (Schema::hasTable('campaigns')) {
                Schema::table('campaigns', function (Blueprint $table) {
                    if (! Schema::hasColumn('campaigns', 'is_premium')) {
                        $table->boolean('is_premium')->default(false)->index();
                    }
                    if (! Schema::hasColumn('campaigns', 'price')) {
                        $table->decimal('price', 10, 2)->default(0);
                    }
                    if (! Schema::hasColumn('campaigns', 'is_editors_choice')) {
                        $table->boolean('is_editors_choice')->default(false)->index();
                    }
                    if (! Schema::hasColumn('campaigns', 'is_pinned')) {
                        $table->boolean('is_pinned')->default(false)->index();
                    }
                });
            }
        } catch (\Throwable) {
        }

        // 2. Users Wallet / Referral / KYC columns
        try {
            if (Schema::hasTable('users')) {
                Schema::table('users', function (Blueprint $table) {
                    if (! Schema::hasColumn('users', 'wallet_balance')) {
                        $table->decimal('wallet_balance', 12, 2)->default(0);
                    }
                    if (! Schema::hasColumn('users', 'referral_code')) {
                        $table->string('referral_code', 24)->nullable()->unique();
                    }
                    if (! Schema::hasColumn('users', 'referred_by_id')) {
                        $table->unsignedBigInteger('referred_by_id')->nullable()->index();
                    }
                    if (! Schema::hasColumn('users', 'kyc_status')) {
                        $table->string('kyc_status', 30)->default('unverified')->index();
                    }
                    if (! Schema::hasColumn('users', 'trial_started_at')) {
                        $table->timestamp('trial_started_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'free_news_cards_remaining')) {
                        $table->integer('free_news_cards_remaining')->default(5);
                    }
                });
            }
        } catch (\Throwable) {
        }

        // 3. News Card Suite tables
        try {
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
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('user_news_brands')) {
                Schema::create('user_news_brands', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->unique();
                    $table->string('org_name')->nullable();
                    $table->string('logo_url', 500)->nullable();
                    $table->string('primary_color', 20)->default('#d32f2f');
                    $table->string('highlight_color', 20)->default('#facc15');
                    $table->string('default_font', 80)->default('Hind Siliguri');
                    $table->string('default_ratio', 10)->default('4:5');
                    $table->string('website_url', 500)->nullable();
                    $table->string('facebook_page', 500)->nullable();
                    $table->string('youtube_channel', 500)->nullable();
                    $table->string('phone', 40)->nullable();
                    $table->string('card_language', 10)->default('bn');
                    $table->string('sponsor_ad_name', 150)->nullable();
                    $table->string('sponsor_ad_image_url', 500)->nullable();
                    $table->string('sponsor_ad_note', 255)->nullable();
                    $table->string('telegram_bot_token', 255)->nullable();
                    $table->string('telegram_channel_id', 120)->nullable();
                    $table->boolean('daily_autopost_enabled')->default(false);
                    $table->string('daily_autopost_time', 10)->default('08:00');
                    $table->string('daily_autopost_district', 60)->default('dhaka');
                    $table->timestamps();
                });
            } else {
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
                    if (! Schema::hasColumn('user_news_brands', 'daily_autopost_cards')) {
                        $table->json('daily_autopost_cards')->nullable();
                    }
                    if (! Schema::hasColumn('user_news_brands', 'fb_page_id')) {
                        $table->string('fb_page_id', 120)->nullable();
                    }
                    if (! Schema::hasColumn('user_news_brands', 'fb_page_access_token')) {
                        $table->text('fb_page_access_token')->nullable();
                    }
                    if (! Schema::hasColumn('user_news_brands', 'autopost_webhook_url')) {
                        $table->string('autopost_webhook_url', 500)->nullable();
                    }
                    if (! Schema::hasColumn('user_news_brands', 'daily_autopost_last_run_at')) {
                        $table->timestamp('daily_autopost_last_run_at')->nullable();
                    }
                    if (! Schema::hasColumn('user_news_brands', 'daily_autopost_last_status')) {
                        $table->string('daily_autopost_last_status', 40)->nullable();
                    }
                    if (! Schema::hasColumn('user_news_brands', 'daily_autopost_last_message')) {
                        $table->text('daily_autopost_last_message')->nullable();
                    }
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('saved_news_cards')) {
                Schema::create('saved_news_cards', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->unsignedBigInteger('template_id')->nullable()->index();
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
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('news_card_favorites')) {
                Schema::create('news_card_favorites', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->unsignedBigInteger('template_id')->index();
                    $table->timestamps();
                    $table->unique(['user_id', 'template_id']);
                });
            }
        } catch (\Throwable) {
        }

        // 4. Automation & Monetization tables
        try {
            if (! Schema::hasTable('portal_automations')) {
                Schema::create('portal_automations', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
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
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('automation_logs')) {
                Schema::create('automation_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('portal_automation_id')->index();
                    $table->string('article_url', 500);
                    $table->string('article_title', 500)->nullable();
                    $table->string('card_image_url', 500)->nullable();
                    $table->string('fb_post_id', 120)->nullable();
                    $table->string('status', 30)->default('pending');
                    $table->text('message')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('auto_news_sources')) {
                Schema::create('auto_news_sources', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('name');
                    $table->string('rss_url', 500);
                    $table->string('category', 80)->default('general');
                    $table->boolean('is_active')->default(true);
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('auto_news_drafts')) {
                Schema::create('auto_news_drafts', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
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
        } catch (\Throwable) {
        }

        try {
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
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('user_subscriptions')) {
                Schema::create('user_subscriptions', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->unsignedBigInteger('subscription_plan_id')->index();
                    $table->string('status', 30)->default('active')->index();
                    $table->timestamp('starts_at')->nullable();
                    $table->timestamp('ends_at')->nullable();
                    $table->integer('remaining_reels')->default(0);
                    $table->integer('remaining_voices')->default(0);
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('payment_transactions')) {
                Schema::create('payment_transactions', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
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
        } catch (\Throwable) {
        }

        // 5. Community Resources, Polls, Tutorials & Exam Routines
        try {
            if (! Schema::hasTable('design_resources')) {
                Schema::create('design_resources', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('title');
                    $table->string('title_bn')->nullable();
                    $table->string('slug')->unique();
                    $table->string('category', 50)->default('vector')->index();
                    $table->text('description')->nullable();
                    $table->string('file_url', 500);
                    $table->string('preview_url', 500)->nullable();
                    $table->string('file_format', 30)->default('png');
                    $table->unsignedInteger('file_size_kb')->default(0);
                    $table->boolean('is_premium')->default(false)->index();
                    $table->decimal('price', 10, 2)->default(0);
                    $table->unsignedInteger('downloads_count')->default(0);
                    $table->string('status', 30)->default('published')->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('creator_follows')) {
                Schema::create('creator_follows', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('follower_id')->index();
                    $table->unsignedBigInteger('creator_id')->index();
                    $table->timestamps();
                    $table->unique(['follower_id', 'creator_id']);
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('polls')) {
                Schema::create('polls', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('question', 500);
                    $table->string('question_bn', 500)->nullable();
                    $table->string('slug')->unique();
                    $table->string('category', 60)->default('general');
                    $table->json('options');
                    $table->unsignedInteger('total_votes')->default(0);
                    $table->timestamp('closes_at')->nullable();
                    $table->boolean('is_active')->default(true)->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('poll_votes')) {
                Schema::create('poll_votes', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('poll_id')->index();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('voter_hash', 64)->index();
                    $table->unsignedInteger('option_index');
                    $table->timestamps();
                    $table->unique(['poll_id', 'voter_hash']);
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('tutorial_videos')) {
                Schema::create('tutorial_videos', function (Blueprint $table) {
                    $table->id();
                    $table->string('title');
                    $table->string('title_bn')->nullable();
                    $table->string('video_url', 500);
                    $table->string('thumbnail_url', 500)->nullable();
                    $table->string('duration', 30)->nullable();
                    $table->string('category', 50)->default('general');
                    $table->integer('sort_order')->default(0);
                    $table->boolean('is_active')->default(true)->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('exam_routines')) {
                Schema::create('exam_routines', function (Blueprint $table) {
                    $table->id();
                    $table->string('title');
                    $table->string('title_bn')->nullable();
                    $table->string('board_name', 100)->default('All Boards');
                    $table->string('exam_year', 10)->default('2027');
                    $table->date('exam_date')->nullable();
                    $table->json('subjects');
                    $table->string('pdf_url', 500)->nullable();
                    $table->boolean('is_active')->default(true)->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        // 6. Wallet, KYC, Notifications, Support, Login History & Purchased Items
        try {
            if (! Schema::hasTable('wallet_transactions')) {
                Schema::create('wallet_transactions', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('type', 30)->index();
                    $table->decimal('amount', 12, 2);
                    $table->decimal('balance_after', 12, 2)->default(0);
                    $table->string('gateway', 40)->nullable();
                    $table->string('account_number', 60)->nullable();
                    $table->string('status', 30)->default('completed')->index();
                    $table->string('reference_id', 100)->nullable();
                    $table->string('note', 500)->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('kyc_verifications')) {
                Schema::create('kyc_verifications', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('document_type', 40);
                    $table->string('document_number', 100);
                    $table->string('selfie_url', 500);
                    $table->string('front_image_url', 500);
                    $table->string('back_image_url', 500)->nullable();
                    $table->string('status', 30)->default('pending')->index();
                    $table->string('admin_note', 500)->nullable();
                    $table->timestamp('reviewed_at')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('user_notifications')) {
                Schema::create('user_notifications', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('title', 200);
                    $table->text('message');
                    $table->string('type', 30)->default('info');
                    $table->string('link', 500)->nullable();
                    $table->timestamp('read_at')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('support_messages')) {
                Schema::create('support_messages', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('sender_type', 20)->default('user');
                    $table->text('message');
                    $table->boolean('is_read')->default(false);
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('login_histories')) {
                Schema::create('login_histories', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('ip_address', 64)->nullable();
                    $table->string('user_agent', 500)->nullable();
                    $table->string('device_label', 120)->nullable();
                    $table->timestamp('logged_in_at')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('purchased_items')) {
                Schema::create('purchased_items', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('purchasable_type', 120);
                    $table->unsignedBigInteger('purchasable_id');
                    $table->string('title', 255);
                    $table->decimal('amount', 10, 2)->default(0);
                    $table->unsignedBigInteger('payment_transaction_id')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('admin_email_logs')) {
                Schema::create('admin_email_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('sender_id')->nullable()->index();
                    $table->string('audience_type', 40)->default('single');
                    $table->string('audience_label', 255)->nullable();
                    $table->string('subject', 255);
                    $table->text('body');
                    $table->string('action_text', 120)->nullable();
                    $table->string('action_url', 500)->nullable();
                    $table->unsignedInteger('recipients_count')->default(0);
                    $table->unsignedInteger('sent_count')->default(0);
                    $table->unsignedInteger('failed_count')->default(0);
                    $table->string('status', 30)->default('sent');
                    $table->text('error_summary')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('admin_sms_logs')) {
                Schema::create('admin_sms_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('sender_id')->nullable()->index();
                    $table->string('audience_type', 40)->default('single');
                    $table->string('audience_label', 255)->nullable();
                    $table->text('message');
                    $table->unsignedInteger('recipients_count')->default(0);
                    $table->unsignedInteger('sent_count')->default(0);
                    $table->unsignedInteger('failed_count')->default(0);
                    $table->string('status', 30)->default('sent');
                    $table->text('error_summary')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('financial_ledgers')) {
                Schema::create('financial_ledgers', function (Blueprint $table) {
                    $table->id();
                    $table->string('reference_id', 120)->nullable()->index();
                    $table->string('category', 50)->index();
                    $table->string('direction', 20)->default('inflow');
                    $table->string('payment_gateway', 40)->default('bkash');
                    $table->unsignedBigInteger('payer_user_id')->nullable()->index();
                    $table->unsignedBigInteger('beneficiary_user_id')->nullable()->index();
                    $table->unsignedBigInteger('admin_user_id')->nullable()->index();
                    $table->decimal('gross_amount', 12, 2)->default(0);
                    $table->decimal('platform_commission_percent', 5, 2)->default(100);
                    $table->decimal('platform_amount', 12, 2)->default(0);
                    $table->decimal('creator_amount', 12, 2)->default(0);
                    $table->string('creator_level', 60)->nullable();
                    $table->string('item_title', 255)->nullable();
                    $table->string('status', 30)->default('completed')->index();
                    $table->text('note')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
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
        } catch (\Throwable) {
        }

        try {
            if (Schema::hasTable('users')) {
                Schema::table('users', function (Blueprint $table) {
                    if (! Schema::hasColumn('users', 'phone')) {
                        $table->string('phone', 20)->nullable()->unique();
                    }
                    if (! Schema::hasColumn('users', 'phone_verified_at')) {
                        $table->timestamp('phone_verified_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'phone_otp')) {
                        $table->string('phone_otp', 6)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'phone_otp_expires_at')) {
                        $table->timestamp('phone_otp_expires_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'permissions')) {
                        $table->json('permissions')->nullable();
                    }
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('ai_chat_logs')) {
                Schema::create('ai_chat_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('ip_address', 64)->nullable()->index();
                    $table->string('mode', 32)->default('chat')->index();
                    $table->string('task', 40)->nullable()->index();
                    $table->text('prompt');
                    $table->text('reply_preview')->nullable();
                    $table->string('engine', 32)->default('local')->index();
                    $table->string('model', 64)->nullable();
                    $table->integer('matched_count')->default(0);
                    $table->string('status', 24)->default('success')->index();
                    $table->boolean('fallback_used')->default(false);
                    $table->unsignedInteger('input_tokens')->default(0);
                    $table->unsignedInteger('output_tokens')->default(0);
                    $table->unsignedInteger('total_tokens')->default(0);
                    $table->decimal('estimated_cost_usd', 10, 6)->default(0);
                    $table->unsignedInteger('latency_ms')->default(0);
                    $table->text('error_message')->nullable();
                    $table->timestamps();
                });
            } else {
                Schema::table('ai_chat_logs', function (Blueprint $table) {
                    if (! Schema::hasColumn('ai_chat_logs', 'task')) {
                        $table->string('task', 40)->nullable()->index();
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'status')) {
                        $table->string('status', 24)->default('success')->index();
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'fallback_used')) {
                        $table->boolean('fallback_used')->default(false);
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'input_tokens')) {
                        $table->unsignedInteger('input_tokens')->default(0);
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'output_tokens')) {
                        $table->unsignedInteger('output_tokens')->default(0);
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'total_tokens')) {
                        $table->unsignedInteger('total_tokens')->default(0);
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'estimated_cost_usd')) {
                        $table->decimal('estimated_cost_usd', 10, 6)->default(0);
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'latency_ms')) {
                        $table->unsignedInteger('latency_ms')->default(0);
                    }
                    if (! Schema::hasColumn('ai_chat_logs', 'error_message')) {
                        $table->text('error_message')->nullable();
                    }
                });
            }

            if (Schema::hasTable('users') && ! Schema::hasColumn('users', 'ai_bonus_credits')) {
                Schema::table('users', function (Blueprint $table) {
                    $table->unsignedInteger('ai_bonus_credits')->default(0);
                });
            }
        } catch (\Throwable) {
        }

        // Coupons & Promo Codes
        try {
            if (! Schema::hasTable('coupons')) {
                Schema::create('coupons', function (Blueprint $table) {
                    $table->id();
                    $table->string('code', 40)->unique();
                    $table->string('description', 200)->nullable();
                    $table->string('discount_type', 20)->default('percent');
                    $table->decimal('discount_value', 10, 2)->default(10);
                    $table->decimal('min_amount', 10, 2)->default(0);
                    $table->decimal('max_discount', 10, 2)->nullable();
                    $table->string('applies_to', 30)->default('all');
                    $table->unsignedInteger('usage_limit')->nullable();
                    $table->unsignedInteger('used_count')->default(0);
                    $table->timestamp('expires_at')->nullable();
                    $table->boolean('is_active')->default(true)->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        // Threaded Support Tickets & Replies
        try {
            if (! Schema::hasTable('support_tickets')) {
                Schema::create('support_tickets', function (Blueprint $table) {
                    $table->id();
                    $table->string('ticket_number', 32)->unique();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('category', 40)->default('general')->index();
                    $table->string('priority', 20)->default('normal');
                    $table->string('subject', 200);
                    $table->string('status', 30)->default('open')->index();
                    $table->timestamp('last_replied_at')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('support_ticket_replies')) {
                Schema::create('support_ticket_replies', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('support_ticket_id')->index();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->boolean('is_admin')->default(false);
                    $table->text('message');
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        // Social Media Automation (Connected Pages, Scheduled Posts & Recurring Auto-Rules)
        try {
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
        } catch (\Throwable) {
        }

        try {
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
        } catch (\Throwable) {
        }

        try {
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
        } catch (\Throwable) {
        }

        try {
            if (Schema::hasTable('social_accounts')) {
                Schema::table('social_accounts', function (Blueprint $table) {
                    if (! Schema::hasColumn('social_accounts', 'token_status')) {
                        $table->string('token_status', 30)->default('active')->index();
                    }
                    if (! Schema::hasColumn('social_accounts', 'granted_scopes')) {
                        $table->json('granted_scopes')->nullable();
                    }
                    if (! Schema::hasColumn('social_accounts', 'last_health_check_at')) {
                        $table->timestamp('last_health_check_at')->nullable();
                    }
                });
            }
            if (Schema::hasTable('social_scheduled_posts')) {
                Schema::table('social_scheduled_posts', function (Blueprint $table) {
                    if (! Schema::hasColumn('social_scheduled_posts', 'source_hash')) {
                        $table->string('source_hash', 64)->nullable()->index();
                    }
                    if (! Schema::hasColumn('social_scheduled_posts', 'retry_count')) {
                        $table->unsignedTinyInteger('retry_count')->default(0);
                    }
                    if (! Schema::hasColumn('social_scheduled_posts', 'next_retry_at')) {
                        $table->timestamp('next_retry_at')->nullable()->index();
                    }
                    if (! Schema::hasColumn('social_scheduled_posts', 'processing_started_at')) {
                        $table->timestamp('processing_started_at')->nullable();
                    }
                });
            }
            if (! Schema::hasTable('cron_job_logs')) {
                Schema::create('cron_job_logs', function (Blueprint $table) {
                    $table->id();
                    $table->string('job_key', 60)->index();
                    $table->string('trigger_source', 30)->default('scheduler');
                    $table->string('status', 20)->default('success')->index();
                    $table->unsignedInteger('duration_ms')->default(0);
                    $table->unsignedInteger('processed_count')->default(0);
                    $table->unsignedInteger('failed_count')->default(0);
                    $table->text('summary')->nullable();
                    $table->text('error_message')->nullable();
                    $table->timestamp('ran_at')->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        try {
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
        } catch (\Throwable) {
        }

        try {
            if (! Schema::hasTable('bot_connections')) {
                Schema::create('bot_connections', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->unique();
                    $table->string('telegram_chat_id', 64)->nullable()->unique();
                    $table->string('telegram_username', 100)->nullable();
                    $table->string('telegram_first_name', 120)->nullable();
                    $table->string('whatsapp_phone', 32)->nullable()->index();
                    $table->string('link_token', 64)->nullable()->index();
                    $table->timestamp('link_token_expires_at')->nullable();
                    $table->string('default_style', 32)->default('breaking');
                    $table->string('brand_name', 120)->nullable();
                    $table->string('theme_color', 20)->default('#b91c1c');
                    $table->unsignedBigInteger('auto_post_account_id')->nullable();
                    $table->boolean('is_active')->default(true)->index();
                    $table->boolean('is_blocked')->default(false)->index();
                    $table->unsignedInteger('cards_generated_count')->default(0);
                    $table->timestamp('last_interaction_at')->nullable();
                    $table->timestamps();
                });
            }
            if (! Schema::hasTable('bot_card_logs')) {
                Schema::create('bot_card_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('platform', 24)->index();
                    $table->string('sender_id', 80)->index();
                    $table->string('sender_name', 120)->nullable();
                    $table->string('input_type', 24)->default('text');
                    $table->text('input_preview')->nullable();
                    $table->string('headline', 300)->nullable();
                    $table->string('source_url', 600)->nullable();
                    $table->string('source_image_path', 600)->nullable();
                    $table->string('style', 32)->default('breaking');
                    $table->string('card_url', 500)->nullable();
                    $table->boolean('posted_to_facebook')->default(false);
                    $table->string('fb_post_id', 120)->nullable();
                    $table->string('status', 24)->default('success')->index();
                    $table->string('error_message', 500)->nullable();
                    $table->timestamps();
                });
            }
            if (! Schema::hasTable('ai_voice_generations')) {
                Schema::create('ai_voice_generations', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('title', 200)->nullable();
                    $table->text('script_text');
                    $table->unsignedInteger('char_count')->default(0);
                    $table->string('voice_preset', 80)->default('সংবাদ পাঠক (পুরুষ)');
                    $table->string('provider', 40)->default('free_bangla')->index();
                    $table->string('model', 80)->nullable();
                    $table->string('audio_url', 500)->nullable();
                    $table->unsignedInteger('duration_sec')->default(0);
                    $table->string('status', 24)->default('success')->index();
                    $table->string('error_message', 500)->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        // Auto-heal Copilot, Gamification, Profile Completion, Creator Applications & Role Audit Logs
        try {
            if (Schema::hasTable('ai_chat_logs') && ! Schema::hasColumn('ai_chat_logs', 'feedback')) {
                Schema::table('ai_chat_logs', function (Blueprint $table) {
                    $table->string('feedback', 10)->nullable()->index();
                });
            }

            if (! Schema::hasTable('admin_copilot_logs')) {
                Schema::create('admin_copilot_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->text('prompt');
                    $table->string('action_key', 80)->index();
                    $table->string('action_type', 20)->default('read')->index();
                    $table->json('params')->nullable();
                    $table->json('undo_payload')->nullable();
                    $table->string('status', 20)->default('executed')->index();
                    $table->text('result_summary')->nullable();
                    $table->string('engine', 40)->default('local');
                    $table->timestamp('executed_at')->nullable();
                    $table->timestamps();
                });
            } elseif (! Schema::hasColumn('admin_copilot_logs', 'undo_payload')) {
                Schema::table('admin_copilot_logs', function (Blueprint $table) {
                    $table->json('undo_payload')->nullable();
                });
            }

            if (Schema::hasTable('users')) {
                Schema::table('users', function (Blueprint $table) {
                    if (! Schema::hasColumn('users', 'district')) {
                        $table->string('district', 100)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'address')) {
                        $table->string('address', 255)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'designation')) {
                        $table->string('designation', 120)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'organization')) {
                        $table->string('organization', 150)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'gender')) {
                        $table->string('gender', 30)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'date_of_birth')) {
                        $table->date('date_of_birth')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'profile_completed_at')) {
                        $table->timestamp('profile_completed_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'profile_reward_claimed_at')) {
                        $table->timestamp('profile_reward_claimed_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'xp_points')) {
                        $table->unsignedBigInteger('xp_points')->default(0);
                    }
                    if (! Schema::hasColumn('users', 'user_level')) {
                        $table->unsignedTinyInteger('user_level')->default(1);
                    }
                    if (! Schema::hasColumn('users', 'last_daily_xp_at')) {
                        $table->date('last_daily_xp_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'login_streak')) {
                        $table->unsignedInteger('login_streak')->default(0);
                    }
                    if (! Schema::hasColumn('users', 'longest_streak')) {
                        $table->unsignedInteger('longest_streak')->default(0);
                    }
                    if (! Schema::hasColumn('users', 'profile_reminder_sent_at')) {
                        $table->timestamp('profile_reminder_sent_at')->nullable();
                    }
                });
            }

            if (! Schema::hasTable('gamification_badges')) {
                Schema::create('gamification_badges', function (Blueprint $table) {
                    $table->id();
                    $table->string('key', 64)->unique();
                    $table->string('name', 100);
                    $table->string('name_bn', 120);
                    $table->string('description_bn', 255)->nullable();
                    $table->string('category', 40)->default('Beginner');
                    $table->string('icon', 40)->default('award');
                    $table->unsignedInteger('points')->default(10);
                    $table->string('color', 30)->default('emerald');
                    $table->boolean('is_active')->default(true);
                    $table->unsignedInteger('sort_order')->default(0);
                    $table->timestamps();
                });
            }

            if (! Schema::hasTable('user_badges')) {
                Schema::create('user_badges', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id');
                    $table->unsignedBigInteger('badge_id');
                    $table->timestamp('awarded_at')->useCurrent();
                    $table->timestamps();
                    $table->unique(['user_id', 'badge_id']);
                });
            }

            if (! Schema::hasTable('xp_transactions')) {
                Schema::create('xp_transactions', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('event_key', 64);
                    $table->integer('points');
                    $table->string('description_bn', 255);
                    $table->string('reference_id', 100)->nullable();
                    $table->timestamp('created_at')->useCurrent();
                });
            }

            if (! Schema::hasTable('creator_applications')) {
                Schema::create('creator_applications', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->string('status', 20)->default('pending')->index();
                    $table->string('category_focus', 100)->nullable();
                    $table->string('portfolio_url', 255)->nullable();
                    $table->text('pitch');
                    $table->string('sample_work_note', 255)->nullable();
                    $table->unsignedTinyInteger('profile_percent_snapshot')->default(0);
                    $table->text('admin_note')->nullable();
                    $table->unsignedBigInteger('reviewed_by_id')->nullable();
                    $table->timestamp('reviewed_at')->nullable();
                    $table->timestamps();
                });
            }

            if (! Schema::hasTable('role_change_logs')) {
                Schema::create('role_change_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('actor_id')->nullable()->index();
                    $table->unsignedBigInteger('target_user_id')->index();
                    $table->string('old_role', 30);
                    $table->string('new_role', 30);
                    $table->json('old_permissions')->nullable();
                    $table->json('new_permissions')->nullable();
                    $table->string('reason', 255)->nullable();
                    $table->string('source', 40)->default('access_control');
                    $table->string('ip_address', 45)->nullable();
                    $table->timestamp('created_at')->useCurrent();
                });
            }

            if (Schema::hasTable('users')) {
                Schema::table('users', function (Blueprint $table) {
                    if (! Schema::hasColumn('users', 'two_factor_enabled')) {
                        $table->boolean('two_factor_enabled')->default(false);
                    }
                    if (! Schema::hasColumn('users', 'two_factor_code_hash')) {
                        $table->string('two_factor_code_hash', 255)->nullable();
                    }
                    if (! Schema::hasColumn('users', 'two_factor_expires_at')) {
                        $table->timestamp('two_factor_expires_at')->nullable();
                    }
                    if (! Schema::hasColumn('users', 'two_factor_recovery_codes')) {
                        $table->json('two_factor_recovery_codes')->nullable();
                    }
                });
            }

            if (! Schema::hasTable('admin_invites')) {
                Schema::create('admin_invites', function (Blueprint $table) {
                    $table->id();
                    $table->string('token_hash', 64)->unique();
                    $table->string('email', 255)->nullable();
                    $table->string('role', 30)->default('admin');
                    $table->json('permissions')->nullable();
                    $table->string('note', 255)->nullable();
                    $table->unsignedBigInteger('created_by_id')->index();
                    $table->unsignedBigInteger('accepted_by_id')->nullable();
                    $table->timestamp('expires_at');
                    $table->timestamp('accepted_at')->nullable();
                    $table->timestamp('revoked_at')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable) {
        }

        self::syncLegacyBrandDefaults();
        self::syncOfficialContactDefaults();
    }

    /**
     * One-time safe migration of untouched legacy FrameFusion defaults in platform_settings
     * to match the live atrbd.com domain (ATRBD / info@atrbd.com / emerald #0a6b0a).
     */
    public static function syncLegacyBrandDefaults(): void
    {
        try {
            if (! Schema::hasTable('platform_settings')) {
                return;
            }

            if ((bool) PlatformSetting::get('brand_migrated_atrbd', false)) {
                return;
            }

            $legacyReplacements = [
                'site_name' => [
                    'old' => ['FrameFusion', 'framefusion', ''],
                    'new' => 'ATRBD',
                ],
                'primary_color' => [
                    'old' => ['#635BFF', '#635bff'],
                    'new' => '#0a6b0a',
                ],
                'contact_email' => [
                    'old' => ['support@framefusion.io', 'support@atrbd.com', ''],
                    'new' => 'info@atrbd.com',
                ],
                'footer_text' => [
                    'old' => ['FrameFusion. All rights reserved. High-Performance Campaign & Twibbon Platform.', 'FrameFusion. All rights reserved.'],
                    'new' => 'ATRBD (atrbd.com). All rights reserved. Photo Frame & News Card Platform.',
                ],
                'default_campaign_hashtags' => [
                    'old' => ['#FrameFusion #Campaign #PhotoFrame'],
                    'new' => '#ATRBD #PhotoFrame #NewsCard',
                ],
                'watermark_text' => [
                    'old' => ['FrameFusion'],
                    'new' => 'ATRBD',
                ],
                'meta_title' => [
                    'old' => ['FrameFusion - Custom Photo Campaign & Twibbon Platform'],
                    'new' => 'ATRBD - Photo Frame, Twibbon & News Card Platform',
                ],
                'meta_description' => [
                    'old' => ['Create, customize, and celebrate visual photo campaigns and twibbons effortlessly.'],
                    'new' => 'ATRBD (atrbd.com) - Create, customize, and share Bangladeshi photo frames, twibbons, and news photo cards effortlessly.',
                ],
                'meta_keywords' => [
                    'old' => ['twibbon, photo frame, campaign, profile frame, photo editor, twibbon bangladesh, framefusion'],
                    'new' => 'atrbd, photo frame, news card, twibbon bangladesh, campaign frame, photo editor, atrbd.com',
                ],
                'twitter_handle' => [
                    'old' => ['@FrameFusion'],
                    'new' => '@atrbd',
                ],
                'ai_bot_name' => [
                    'old' => ['FrameFusion AI'],
                    'new' => 'ATRBD AI',
                ],
                'ai_bot_name_bn' => [
                    'old' => ['ফ্রেমফিউশন এআই'],
                    'new' => 'এটিআর বিডি এআই',
                ],
            ];

            $existing = PlatformSetting::whereIn('key', array_keys($legacyReplacements))->get()->keyBy('key');
            foreach ($legacyReplacements as $key => $rule) {
                $row = $existing->get($key);
                if ($row === null || in_array(trim((string) $row->value), $rule['old'], true)) {
                    PlatformSetting::set($key, $rule['new'], 'string');
                }
            }

            PlatformSetting::set('brand_migrated_atrbd', true, 'boolean');
            PlatformSetting::clearCache();
        } catch (\Throwable) {
        }
    }

    /**
     * One-time safe migration replacing untouched placeholder contact phone/address
     * with official ATRBD business details for Meta Business Verification consistency.
     */
    public static function syncOfficialContactDefaults(): void
    {
        try {
            if (! Schema::hasTable('platform_settings')) {
                return;
            }

            if ((bool) PlatformSetting::get('contact_migrated_atrbd_v1', false)) {
                return;
            }

            $updates = [
                'contact_phone' => [
                    'old' => ['+880 1700-000000', '01700000000', ''],
                    'new' => '+880 1777-028791',
                ],
                'contact_address' => [
                    'old' => ['Dhaka, Bangladesh', ''],
                    'new' => 'শিলন্দা, শিয়ালকোল, সিরাজগঞ্জ (Shilonda, Shialkol, Sirajganj, Bangladesh)',
                ],
                'contact_email' => [
                    'old' => ['support@framefusion.io', ''],
                    'new' => 'info@atrbd.com',
                ],
            ];

            $existing = PlatformSetting::whereIn('key', array_keys($updates))->get()->keyBy('key');
            foreach ($updates as $key => $rule) {
                $row = $existing->get($key);
                if ($row === null || in_array(trim((string) $row->value), $rule['old'], true)) {
                    PlatformSetting::set($key, $rule['new'], 'string');
                }
            }

            PlatformSetting::set('contact_migrated_atrbd_v1', true, 'boolean');
            PlatformSetting::clearCache();
        } catch (\Throwable) {
        }
    }
}
