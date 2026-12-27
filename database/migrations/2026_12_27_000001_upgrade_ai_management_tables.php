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
        if (! Schema::hasTable('ai_chat_logs')) {
            Schema::create('ai_chat_logs', function (Blueprint $table): void {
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
            Schema::table('ai_chat_logs', function (Blueprint $table): void {
                if (! Schema::hasColumn('ai_chat_logs', 'task')) {
                    $table->string('task', 40)->nullable()->after('mode')->index();
                }
                if (! Schema::hasColumn('ai_chat_logs', 'status')) {
                    $table->string('status', 24)->default('success')->after('matched_count')->index();
                }
                if (! Schema::hasColumn('ai_chat_logs', 'fallback_used')) {
                    $table->boolean('fallback_used')->default(false)->after('status');
                }
                if (! Schema::hasColumn('ai_chat_logs', 'input_tokens')) {
                    $table->unsignedInteger('input_tokens')->default(0)->after('fallback_used');
                }
                if (! Schema::hasColumn('ai_chat_logs', 'output_tokens')) {
                    $table->unsignedInteger('output_tokens')->default(0)->after('input_tokens');
                }
                if (! Schema::hasColumn('ai_chat_logs', 'total_tokens')) {
                    $table->unsignedInteger('total_tokens')->default(0)->after('output_tokens');
                }
                if (! Schema::hasColumn('ai_chat_logs', 'estimated_cost_usd')) {
                    $table->decimal('estimated_cost_usd', 10, 6)->default(0)->after('total_tokens');
                }
                if (! Schema::hasColumn('ai_chat_logs', 'latency_ms')) {
                    $table->unsignedInteger('latency_ms')->default(0)->after('estimated_cost_usd');
                }
                if (! Schema::hasColumn('ai_chat_logs', 'error_message')) {
                    $table->text('error_message')->nullable()->after('latency_ms');
                }
            });
        }

        if (Schema::hasTable('users') && ! Schema::hasColumn('users', 'ai_bonus_credits')) {
            Schema::table('users', function (Blueprint $table): void {
                $afterCol = Schema::hasColumn('users', 'free_news_cards_remaining') ? 'free_news_cards_remaining' : 'wallet_balance';
                $table->unsignedInteger('ai_bonus_credits')->default(0)->after($afterCol);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'ai_bonus_credits')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->dropColumn('ai_bonus_credits');
            });
        }

        if (! Schema::hasTable('ai_chat_logs')) {
            Schema::create('ai_chat_logs', function (Blueprint $table): void {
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
            Schema::table('ai_chat_logs', function (Blueprint $table): void {
                $cols = [
                    'task',
                    'status',
                    'fallback_used',
                    'input_tokens',
                    'output_tokens',
                    'total_tokens',
                    'estimated_cost_usd',
                    'latency_ms',
                    'error_message',
                ];
                $existing = array_values(array_filter($cols, fn (string $c): bool => Schema::hasColumn('ai_chat_logs', $c)));
                if ($existing !== []) {
                    $table->dropColumn($existing);
                }
            });
        }
    }
};
