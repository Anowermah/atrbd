<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('bot_connections')) {
            Schema::create('bot_connections', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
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

                $table->unique('user_id');
            });
        }

        if (! Schema::hasTable('bot_card_logs')) {
            Schema::create('bot_card_logs', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->string('platform', 24)->index(); // telegram, whatsapp
                $table->string('sender_id', 80)->index();
                $table->string('sender_name', 120)->nullable();
                $table->string('input_type', 24)->default('text'); // url, photo, text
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
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_voice_generations');
        Schema::dropIfExists('bot_card_logs');
        Schema::dropIfExists('bot_connections');
    }
};
