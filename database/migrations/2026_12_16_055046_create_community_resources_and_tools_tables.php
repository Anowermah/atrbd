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
        if (! Schema::hasTable('design_resources')) {
            Schema::create('design_resources', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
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

        if (! Schema::hasTable('creator_follows')) {
            Schema::create('creator_follows', function (Blueprint $table) {
                $table->id();
                $table->foreignId('follower_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('creator_id')->constrained('users')->cascadeOnDelete();
                $table->timestamps();
                $table->unique(['follower_id', 'creator_id']);
            });
        }

        if (! Schema::hasTable('polls')) {
            Schema::create('polls', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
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

        if (! Schema::hasTable('poll_votes')) {
            Schema::create('poll_votes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('poll_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->string('voter_hash', 64)->index();
                $table->unsignedInteger('option_index');
                $table->timestamps();
                $table->unique(['poll_id', 'voter_hash']);
            });
        }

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
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('exam_routines');
        Schema::dropIfExists('tutorial_videos');
        Schema::dropIfExists('poll_votes');
        Schema::dropIfExists('polls');
        Schema::dropIfExists('creator_follows');
        Schema::dropIfExists('design_resources');
    }
};
