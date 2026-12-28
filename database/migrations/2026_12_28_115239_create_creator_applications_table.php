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
        if (! Schema::hasTable('creator_applications')) {
            Schema::create('creator_applications', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('status', 20)->default('pending');
                $table->string('category_focus', 100)->nullable();
                $table->string('portfolio_url', 255)->nullable();
                $table->text('pitch');
                $table->string('sample_work_note', 255)->nullable();
                $table->unsignedTinyInteger('profile_percent_snapshot')->default(0);
                $table->text('admin_note')->nullable();
                $table->foreignId('reviewed_by_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'status'], 'creator_apps_user_status_idx');
                $table->index(['status', 'created_at'], 'creator_apps_status_created_idx');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('creator_applications');
    }
};
