<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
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

        if (! Schema::hasTable('wallet_transactions')) {
            Schema::create('wallet_transactions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('type', 30)->index(); // deposit, withdraw, referral_bonus, purchase, refund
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

        if (! Schema::hasTable('kyc_verifications')) {
            Schema::create('kyc_verifications', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('document_type', 40); // nid, passport, driving_license
                $table->string('document_number', 100);
                $table->string('selfie_url', 500);
                $table->string('front_image_url', 500);
                $table->string('back_image_url', 500)->nullable();
                $table->string('status', 30)->default('pending')->index(); // pending, approved, rejected
                $table->string('admin_note', 500)->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('user_notifications')) {
            Schema::create('user_notifications', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('title', 200);
                $table->text('message');
                $table->string('type', 30)->default('info');
                $table->string('link', 500)->nullable();
                $table->timestamp('read_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('support_messages')) {
            Schema::create('support_messages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('sender_type', 20)->default('user'); // user, admin, bot
                $table->text('message');
                $table->boolean('is_read')->default(false);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('login_histories')) {
            Schema::create('login_histories', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('ip_address', 64)->nullable();
                $table->string('user_agent', 500)->nullable();
                $table->string('device_label', 120)->nullable();
                $table->timestamp('logged_in_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('purchased_items')) {
            Schema::create('purchased_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('purchasable_type', 120);
                $table->unsignedBigInteger('purchasable_id');
                $table->string('title', 255);
                $table->decimal('amount', 10, 2)->default(0);
                $table->unsignedBigInteger('payment_transaction_id')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('purchased_items');
        Schema::dropIfExists('login_histories');
        Schema::dropIfExists('support_messages');
        Schema::dropIfExists('user_notifications');
        Schema::dropIfExists('kyc_verifications');
        Schema::dropIfExists('wallet_transactions');

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                $cols = array_filter(
                    ['wallet_balance', 'referral_code', 'referred_by_id', 'kyc_status', 'trial_started_at', 'free_news_cards_remaining'],
                    fn (string $c) => Schema::hasColumn('users', $c)
                );
                if (! empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
