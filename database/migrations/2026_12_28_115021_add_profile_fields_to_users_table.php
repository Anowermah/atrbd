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
        if (! Schema::hasTable('users')) {
            return;
        }

        Schema::table('users', function (Blueprint $table): void {
            if (! Schema::hasColumn('users', 'district')) {
                $table->string('district', 100)->nullable()->after('bio');
            }
            if (! Schema::hasColumn('users', 'address')) {
                $table->string('address', 255)->nullable()->after('district');
            }
            if (! Schema::hasColumn('users', 'designation')) {
                $table->string('designation', 120)->nullable()->after('address');
            }
            if (! Schema::hasColumn('users', 'organization')) {
                $table->string('organization', 150)->nullable()->after('designation');
            }
            if (! Schema::hasColumn('users', 'gender')) {
                $table->string('gender', 30)->nullable()->after('organization');
            }
            if (! Schema::hasColumn('users', 'date_of_birth')) {
                $table->date('date_of_birth')->nullable()->after('gender');
            }
            if (! Schema::hasColumn('users', 'profile_completed_at')) {
                $table->timestamp('profile_completed_at')->nullable()->after('social_links');
            }
            if (! Schema::hasColumn('users', 'profile_reward_claimed_at')) {
                $table->timestamp('profile_reward_claimed_at')->nullable()->after('profile_completed_at');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        Schema::table('users', function (Blueprint $table): void {
            $columns = array_filter([
                'district',
                'address',
                'designation',
                'organization',
                'gender',
                'date_of_birth',
                'profile_completed_at',
                'profile_reward_claimed_at',
            ], fn (string $col): bool => Schema::hasColumn('users', $col));

            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
