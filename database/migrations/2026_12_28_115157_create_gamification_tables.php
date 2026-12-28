<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table): void {
                if (! Schema::hasColumn('users', 'xp_points')) {
                    $table->unsignedBigInteger('xp_points')->default(0)->after('ai_bonus_credits');
                }
                if (! Schema::hasColumn('users', 'user_level')) {
                    $table->unsignedTinyInteger('user_level')->default(1)->after('xp_points');
                }
                if (! Schema::hasColumn('users', 'last_daily_xp_at')) {
                    $table->date('last_daily_xp_at')->nullable()->after('user_level');
                }
            });
        }

        if (! Schema::hasTable('gamification_badges')) {
            Schema::create('gamification_badges', function (Blueprint $table): void {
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
            Schema::create('user_badges', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->foreignId('badge_id')->constrained('gamification_badges')->cascadeOnDelete();
                $table->timestamp('awarded_at')->useCurrent();
                $table->timestamps();

                $table->unique(['user_id', 'badge_id']);
            });
        }

        if (! Schema::hasTable('xp_transactions')) {
            Schema::create('xp_transactions', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('event_key', 64);
                $table->integer('points');
                $table->string('description_bn', 255);
                $table->string('reference_id', 100)->nullable();
                $table->timestamp('created_at')->useCurrent();

                $table->index(['user_id', 'event_key', 'reference_id'], 'xp_user_event_ref_idx');
                $table->index(['user_id', 'created_at'], 'xp_user_created_idx');
            });
        }

        if (Schema::hasTable('gamification_badges')) {
            $now = now();
            $defaults = [
                ['key' => 'welcome', 'name' => 'Welcome Member', 'name_bn' => 'স্বাগতম সদস্য', 'description_bn' => 'ATRBD পরিবারের নতুন সদস্য', 'category' => 'Beginner', 'icon' => 'sparkles', 'points' => 10, 'color' => 'emerald', 'sort_order' => 1],
                ['key' => 'email_verified', 'name' => 'Email Verified', 'name_bn' => 'ইমেইল ভেরিফাইড', 'description_bn' => 'ইমেইল ঠিকানা সফলভাবে নিশ্চিত করেছেন', 'category' => 'Beginner', 'icon' => 'mail-check', 'points' => 20, 'color' => 'teal', 'sort_order' => 2],
                ['key' => 'phone_verified', 'name' => 'Phone Verified', 'name_bn' => 'মোবাইল ভেরিফাইড', 'description_bn' => 'SMS OTP দিয়ে মোবাইল নম্বর নিশ্চিত করেছেন', 'category' => 'Beginner', 'icon' => 'phone-call', 'points' => 30, 'color' => 'sky', 'sort_order' => 3],
                ['key' => 'profile_100', 'name' => 'Complete Profile', 'name_bn' => '১০০% প্রোফাইল', 'description_bn' => 'প্রোফাইলের সকল প্রয়োজনীয় তথ্য সম্পন্ন করেছেন', 'category' => 'Intermediate', 'icon' => 'check-circle', 'points' => 50, 'color' => 'amber', 'sort_order' => 4],
                ['key' => 'first_campaign', 'name' => 'First Frame', 'name_bn' => 'প্রথম ফ্রেম নির্মাতা', 'description_bn' => 'প্রথম ফটো ফ্রেম বা ক্যাম্পেইন তৈরি করেছেন', 'category' => 'Intermediate', 'icon' => 'image', 'points' => 40, 'color' => 'emerald', 'sort_order' => 5],
                ['key' => 'referral_1', 'name' => 'Community Builder', 'name_bn' => 'কমিউনিটি বিল্ডার', 'description_bn' => 'বন্ধুকে রেফার করে ATRBD-তে যুক্ত করেছেন', 'category' => 'Intermediate', 'icon' => 'users', 'points' => 50, 'color' => 'violet', 'sort_order' => 6],
                ['key' => 'kyc_verified', 'name' => 'KYC Trusted', 'name_bn' => 'KYC ভেরিফাইড', 'description_bn' => 'পরিচয়পত্র ভেরিফিকেশন সম্পন্ন করেছেন', 'category' => 'Expert', 'icon' => 'shield-check', 'points' => 80, 'color' => 'blue', 'sort_order' => 7],
                ['key' => 'creator_star', 'name' => 'Official Creator', 'name_bn' => 'অফিসিয়াল ক্রিয়েটর', 'description_bn' => 'অনুমোদিত ATRBD ক্রিয়েটর হিসেবে যুক্ত হয়েছেন', 'category' => 'Expert', 'icon' => 'crown', 'points' => 100, 'color' => 'amber', 'sort_order' => 8],
                ['key' => 'first_sale', 'name' => 'First Sale', 'name_bn' => 'প্রথম বিক্রয়', 'description_bn' => 'প্ল্যাটফর্মে প্রথম ডিজাইন/রিসোর্স বিক্রি করেছেন', 'category' => 'Master', 'icon' => 'wallet', 'points' => 100, 'color' => 'emerald', 'sort_order' => 9],
                ['key' => 'streak_veteran', 'name' => 'Level 5 Veteran', 'name_bn' => 'লেভেল ৫ ভেটেরান', 'description_bn' => 'সক্রিয় অবদানের মাধ্যমে লেভেল ৫+ অর্জন করেছেন', 'category' => 'Master', 'icon' => 'trophy', 'points' => 120, 'color' => 'rose', 'sort_order' => 10],
            ];

            foreach ($defaults as $badge) {
                DB::table('gamification_badges')->updateOrInsert(
                    ['key' => $badge['key']],
                    array_merge($badge, ['is_active' => true, 'created_at' => $now, 'updated_at' => $now])
                );
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('xp_transactions');
        Schema::dropIfExists('user_badges');
        Schema::dropIfExists('gamification_badges');

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table): void {
                $columns = array_filter([
                    'xp_points',
                    'user_level',
                    'last_daily_xp_at',
                ], fn (string $col): bool => Schema::hasColumn('users', $col));

                if (! empty($columns)) {
                    $table->dropColumn($columns);
                }
            });
        }
    }
};
