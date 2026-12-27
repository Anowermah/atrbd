<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('social_accounts')) {
            Schema::table('social_accounts', function (Blueprint $table): void {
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
            Schema::table('social_scheduled_posts', function (Blueprint $table): void {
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
            Schema::create('cron_job_logs', function (Blueprint $table): void {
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
    }

    public function down(): void
    {
        Schema::dropIfExists('cron_job_logs');

        if (Schema::hasTable('social_scheduled_posts')) {
            Schema::table('social_scheduled_posts', function (Blueprint $table): void {
                foreach (['source_hash', 'retry_count', 'next_retry_at', 'processing_started_at'] as $col) {
                    if (Schema::hasColumn('social_scheduled_posts', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('social_accounts')) {
            Schema::table('social_accounts', function (Blueprint $table): void {
                foreach (['token_status', 'granted_scopes', 'last_health_check_at'] as $col) {
                    if (Schema::hasColumn('social_accounts', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
