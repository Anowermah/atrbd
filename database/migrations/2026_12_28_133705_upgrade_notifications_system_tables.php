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
        if (! Schema::hasTable('notification_broadcasts')) {
            Schema::create('notification_broadcasts', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('sender_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('audience', 40)->default('all');
                $table->string('title', 200);
                $table->text('message');
                $table->string('type', 30)->default('notice');
                $table->string('link', 500)->nullable();
                $table->unsignedInteger('recipients_count')->default(0);
                $table->timestamps();

                $table->index(['created_at'], 'notif_broadcasts_created_idx');
            });
        }

        if (Schema::hasTable('user_notifications')) {
            Schema::table('user_notifications', function (Blueprint $table): void {
                if (! Schema::hasColumn('user_notifications', 'broadcast_id')) {
                    $table->unsignedBigInteger('broadcast_id')->nullable()->after('user_id');
                    $table->index('broadcast_id', 'notif_broadcast_id_idx');
                }
            });

            // Add composite index safely (skip if already exists)
            try {
                Schema::table('user_notifications', function (Blueprint $table): void {
                    $table->index(['user_id', 'read_at', 'created_at'], 'notif_user_read_created_idx');
                });
            } catch (Throwable) {
                // Index already exists
            }
        }

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table): void {
                if (! Schema::hasColumn('users', 'notification_preferences')) {
                    $table->json('notification_preferences')->nullable()->after('social_links');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('user_notifications')) {
            try {
                Schema::table('user_notifications', function (Blueprint $table): void {
                    $table->dropIndex('notif_user_read_created_idx');
                });
            } catch (Throwable) {
            }

            if (Schema::hasColumn('user_notifications', 'broadcast_id')) {
                Schema::table('user_notifications', function (Blueprint $table): void {
                    $table->dropIndex('notif_broadcast_id_idx');
                    $table->dropColumn('broadcast_id');
                });
            }
        }

        Schema::dropIfExists('notification_broadcasts');

        if (Schema::hasTable('users') && Schema::hasColumn('users', 'notification_preferences')) {
            Schema::table('users', function (Blueprint $table): void {
                $table->dropColumn('notification_preferences');
            });
        }
    }
};
