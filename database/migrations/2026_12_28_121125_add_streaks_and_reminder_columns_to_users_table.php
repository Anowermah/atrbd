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
                if (! Schema::hasColumn('users', 'login_streak')) {
                    $table->unsignedInteger('login_streak')->default(0)->after('last_daily_xp_at');
                }
                if (! Schema::hasColumn('users', 'longest_streak')) {
                    $table->unsignedInteger('longest_streak')->default(0)->after('login_streak');
                }
                if (! Schema::hasColumn('users', 'profile_reminder_sent_at')) {
                    $table->timestamp('profile_reminder_sent_at')->nullable()->after('profile_reward_claimed_at');
                }
            });
        }

        if (Schema::hasTable('gamification_badges')) {
            $now = now();
            $extraBadges = [
                ['key' => 'streak_7', 'name' => '7-Day Streak', 'name_bn' => '৭ দিনের স্ট্রিক', 'description_bn' => 'টানা ৭ দিন ATRBD-তে সক্রিয় ছিলেন', 'category' => 'Intermediate', 'icon' => 'trophy', 'points' => 50, 'color' => 'amber', 'sort_order' => 11],
                ['key' => 'follower_10', 'name' => 'Rising Creator', 'name_bn' => '১০ ফলোয়ার মাইলস্টোন', 'description_bn' => '১০ জন ব্যবহারকারী আপনাকে ফলো করেছেন', 'category' => 'Intermediate', 'icon' => 'users', 'points' => 40, 'color' => 'emerald', 'sort_order' => 12],
                ['key' => 'follower_50', 'name' => 'Popular Creator', 'name_bn' => '৫০ ফলোয়ার মাইলস্টোন', 'description_bn' => '৫০ জন ব্যবহারকারী আপনাকে ফলো করেছেন', 'category' => 'Expert', 'icon' => 'users', 'points' => 90, 'color' => 'sky', 'sort_order' => 13],
                ['key' => 'follower_100', 'name' => 'Community Star', 'name_bn' => '১০০ ফলোয়ার স্টার', 'description_bn' => '১০০ জন ব্যবহারকারী আপনাকে ফলো করেছেন', 'category' => 'Master', 'icon' => 'crown', 'points' => 150, 'color' => 'amber', 'sort_order' => 14],
            ];

            foreach ($extraBadges as $badge) {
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
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table): void {
                $cols = array_filter([
                    'login_streak',
                    'longest_streak',
                    'profile_reminder_sent_at',
                ], fn (string $c): bool => Schema::hasColumn('users', $c));

                if (! empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
