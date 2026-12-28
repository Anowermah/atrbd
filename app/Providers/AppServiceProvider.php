<?php

namespace App\Providers;

use App\Models\Advertisement;
use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\Category;
use App\Models\HeroSlide;
use App\Models\User;
use App\Services\DatabaseAutoHealService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Safe session fallback checked once via cache (avoids Schema::hasTable DB hit on every request)
        if (config('session.driver') === 'database' && ! app()->runningUnitTests()) {
            try {
                $hasSessions = Cache::remember('atrbd:has_sessions_table', 86400, fn () => Schema::hasTable('sessions'));
                if (! $hasSessions) {
                    config(['session.driver' => 'file']);
                }
            } catch (\Throwable $e) {
                config(['session.driver' => 'file']);
            }
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Vite::prefetch(concurrency: 2);

        // Auto-heal missing database tables once per 24h (never hammer DB with 30+ Schema checks per HTTP request!)
        if (! app()->runningInConsole() && ! app()->runningUnitTests()) {
            try {
                if (Cache::get('atrbd:schema_boot_healed_v2')) {
                    return;
                }
            } catch (\Throwable) {
            }
            try {
                if (! Schema::hasTable('generated_photos')) {
                    Schema::create('generated_photos', function (Blueprint $table) {
                        $table->id();
                        $table->unsignedBigInteger('user_id')->nullable()->index();
                        $table->unsignedBigInteger('campaign_id')->index();
                        $table->string('image_url');
                        $table->string('format')->default('png');
                        $table->string('quality')->default('standard');
                        $table->timestamps();
                    });
                }
            } catch (\Throwable $e) {
            }

            try {
                if (! Schema::hasTable('saved_campaigns')) {
                    Schema::create('saved_campaigns', function (Blueprint $table) {
                        $table->id();
                        $table->unsignedBigInteger('user_id')->index();
                        $table->unsignedBigInteger('campaign_id')->index();
                        $table->timestamps();
                        $table->unique(['user_id', 'campaign_id']);
                    });
                }
            } catch (\Throwable $e) {
            }

            try {
                CampaignSupporter::ensureTableExists();
            } catch (\Throwable $e) {
            }

            try {
                if (! Schema::hasTable('campaign_frames')) {
                    Schema::create('campaign_frames', function (Blueprint $table) {
                        $table->id();
                        $table->unsignedBigInteger('campaign_id')->index();
                        $table->string('frame_url');
                        $table->integer('canvas_width')->default(1080);
                        $table->integer('canvas_height')->default(1080);
                        $table->string('aspect_ratio')->default('1:1');
                        $table->json('photo_area_config')->nullable();
                        $table->timestamps();
                    });
                }
            } catch (\Throwable $e) {
            }

            try {
                if (! Schema::hasTable('gallery_posts')) {
                    Schema::create('gallery_posts', function (Blueprint $table) {
                        $table->id();
                        $table->unsignedBigInteger('campaign_id')->index();
                        $table->unsignedBigInteger('user_id')->index();
                        $table->string('image_url');
                        $table->text('caption')->nullable();
                        $table->string('status')->default('published');
                        $table->timestamps();
                    });
                }
            } catch (\Throwable $e) {
            }

            try {
                if (! Schema::hasTable('platform_settings')) {
                    Schema::create('platform_settings', function (Blueprint $table) {
                        $table->id();
                        $table->string('key')->unique();
                        $table->longText('value')->nullable();
                        $table->string('type')->default('string');
                        $table->timestamps();
                    });
                }
            } catch (\Throwable $e) {
            }

            // Auto-heal missing hero_slides table
            try {
                HeroSlide::ensureTableExists();
                if (Schema::hasTable('hero_slides')) {
                    DB::table('hero_slides')
                        ->where('secondary_image_url', 'like', '%victory-day%')
                        ->update(['secondary_image_url' => '/storage/frames/tech-summit-2026.png']);
                    DB::table('hero_slides')
                        ->where('image_url', 'like', '%victory-day%')
                        ->update(['image_url' => '/storage/frames/bangladesh-independence.png']);
                    DB::table('hero_slides')
                        ->where('secondary_image_url', 'like', '%birthday-celebration%')
                        ->update(['secondary_image_url' => '/storage/frames/bangladesh-independence.png']);
                    DB::table('hero_slides')
                        ->where('image_url', 'like', '%birthday-celebration%')
                        ->update(['image_url' => '/storage/frames/graduation-2026.png']);
                }
            } catch (\Throwable $e) {
            }

            // Auto-heal missing advertisements table on shared hosting/cPanel
            try {
                Advertisement::ensureTableExists();
            } catch (\Throwable $e) {
            }

            // Auto-heal missing Twibbonize columns on campaigns table
            try {
                if (Schema::hasTable('campaigns')) {
                    if (! Schema::hasColumn('campaigns', 'caption_template')) {
                        Schema::table('campaigns', function (Blueprint $table) {
                            $table->text('caption_template')->nullable();
                        });
                    }
                    if (! Schema::hasColumn('campaigns', 'action_link_url')) {
                        Schema::table('campaigns', function (Blueprint $table) {
                            $table->string('action_link_url')->nullable();
                        });
                    }
                    if (! Schema::hasColumn('campaigns', 'action_link_text')) {
                        Schema::table('campaigns', function (Blueprint $table) {
                            $table->string('action_link_text')->nullable();
                        });
                    }
                    if (! Schema::hasColumn('campaigns', 'slots_config')) {
                        Schema::table('campaigns', function (Blueprint $table) {
                            $table->json('slots_config')->nullable();
                        });
                    }
                    if (! Schema::hasColumn('campaigns', 'enable_showcase')) {
                        Schema::table('campaigns', function (Blueprint $table) {
                            $table->boolean('enable_showcase')->default(true);
                        });
                    }
                    if (! Schema::hasColumn('campaigns', 'showcase_mode')) {
                        Schema::table('campaigns', function (Blueprint $table) {
                            $table->string('showcase_mode', 50)->default('instant');
                        });
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Campaigns schema auto-heal: '.$e->getMessage());
            }

            // Auto-heal missing showcase columns on campaign_supporters table
            try {
                if (Schema::hasTable('campaign_supporters')) {
                    if (! Schema::hasColumn('campaign_supporters', 'photo_url')) {
                        Schema::table('campaign_supporters', function (Blueprint $table) {
                            $table->string('photo_url', 500)->nullable();
                        });
                    }
                    if (! Schema::hasColumn('campaign_supporters', 'status')) {
                        Schema::table('campaign_supporters', function (Blueprint $table) {
                            $table->string('status', 50)->default('published')->index();
                        });
                    }
                    if (! Schema::hasColumn('campaign_supporters', 'likes_count')) {
                        Schema::table('campaign_supporters', function (Blueprint $table) {
                            $table->integer('likes_count')->default(0);
                        });
                    }
                    if (! Schema::hasColumn('campaign_supporters', 'is_featured')) {
                        Schema::table('campaign_supporters', function (Blueprint $table) {
                            $table->boolean('is_featured')->default(false);
                        });
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Supporters schema auto-heal: '.$e->getMessage());
            }

            // Ensure any existing supporters with empty/null status are published
            try {
                if (Schema::hasTable('campaign_supporters')) {
                    DB::table('campaign_supporters')
                        ->whereNull('status')
                        ->orWhere('status', '')
                        ->update(['status' => 'published']);
                }
            } catch (\Throwable $e) {
            }

            try {
                if (Schema::hasTable('campaigns')) {
                    DB::table('campaigns')
                        ->whereNull('showcase_mode')
                        ->orWhere('showcase_mode', '')
                        ->update(['showcase_mode' => 'instant']);
                }
            } catch (\Throwable $e) {
            }

            try {
                if (Schema::hasTable('campaign_frames')) {
                    Schema::table('campaign_frames', function (Blueprint $table) {
                        if (! Schema::hasColumn('campaign_frames', 'slots_config')) {
                            $table->json('slots_config')->nullable();
                        }
                    });
                }
            } catch (\Throwable $e) {
            }

            // Auto-heal missing creator verification column on users table
            try {
                if (Schema::hasTable('users')) {
                    Schema::table('users', function (Blueprint $table) {
                        if (! Schema::hasColumn('users', 'is_verified')) {
                            $table->boolean('is_verified')->default(false);
                        }
                    });
                }
            } catch (\Throwable $e) {
            }

            // Auto-heal all Photocard, News Card, Pricing, Resources, Polls, Tutorials,
            // Exam Routines, Wallet, KYC & Notification tables on cPanel shared hosting
            try {
                DatabaseAutoHealService::ensureExtendedSchema();
            } catch (\Throwable $e) {
            }

            // Auto-heal default event poster campaign if missing
            try {
                if (Schema::hasTable('campaigns') && ! Campaign::where('slug', 'jumar-khutbah-event-poster')->exists()) {
                    $creator = User::first();
                    $category = Category::first();
                    $frameUrl = '/storage/frames/juma-khutbah-template.png';

                    if ($creator && $category) {
                        Campaign::create([
                            'creator_id' => $creator->id,
                            'category_id' => $category->id,
                            'title' => 'Juma\'ar Khutbah & Event Poster',
                            'title_bn' => 'পবিত্র জুম\'আর খুতবা ও মাহফিল পোস্টার ফ্রেম',
                            'slug' => 'jumar-khutbah-event-poster',
                            'description' => 'Official event and Friday Khutbah poster frame. Customize your date, time, venue, topic, designation, and name with your photo.',
                            'description_bn' => 'পবিত্র জুম\'আর খুতবা, মাহফিল ও বিশেষ অনুষ্ঠানের পোস্টার ফ্রেম। তারিখ, সময়, স্থান, আলোচ্য বিষয়, পদবি ও নিজের নাম যুক্ত করে ছবি তৈরি করুন।',
                            'campaign_type' => 'event_notice',
                            'frame_url' => $frameUrl,
                            'thumbnail_url' => $frameUrl,
                            'status' => 'published',
                            'visibility' => 'public',
                            'is_featured' => true,
                            'is_trending' => true,
                            'supporters_count' => 1250,
                            'views_count' => 4500,
                            'start_date' => now()->subDays(2),
                            'end_date' => now()->addDays(90),
                            'tags' => 'juma,khutbah,islamic,event,poster,notice,mahfil',
                            'caption_template' => 'আমি পবিত্র জুম\'আর খুতবা ও মাহফিল পোস্টার ফ্রেমে নিজের ছবি ও তথ্য যুক্ত করে পোস্টার তৈরি করেছি! আপনিও তৈরি করুন: ',
                            'action_link_text' => 'খুতবার পোস্টার ফ্রেম তৈরি করুন',
                        ]);
                    }
                }
            } catch (\Throwable $e) {
            }

            try {
                Cache::put('atrbd:schema_boot_healed_v2', true, 86400);
            } catch (\Throwable) {
            }
        }
    }
}
