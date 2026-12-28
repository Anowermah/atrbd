<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class HeroSlide extends Model
{
    use HasFactory;

    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget('home:payload:v1'));
        static::deleted(fn () => Cache::forget('home:payload:v1'));
    }

    protected $fillable = [
        'title',
        'title_bn',
        'subtitle',
        'subtitle_bn',
        'badge_text',
        'badge_text_bn',
        'image_url',
        'secondary_image_url',
        'cta_text',
        'cta_text_bn',
        'cta_link',
        'secondary_cta_text',
        'secondary_cta_text_bn',
        'secondary_cta_link',
        'theme_gradient',
        'order',
        'is_active',
        'start_date',
        'end_date',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'order' => 'integer',
        'start_date' => 'datetime',
        'end_date' => 'datetime',
    ];

    /**
     * Scope for active slides within valid date range (Asia/Dhaka aware).
     */
    public function scopeActive(Builder $query): Builder
    {
        $now = now('Asia/Dhaka');

        return $query->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('start_date')
                    ->orWhere('start_date', '<=', $now->copy()->endOfDay()->toDateTimeString());
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('end_date')
                    ->orWhere('end_date', '>=', $now->copy()->startOfDay()->toDateTimeString());
            })
            ->orderBy('order', 'asc')
            ->orderBy('id', 'desc');
    }

    /**
     * Safely delete an uploaded hero slide file stored under /storage/hero_slides/ (never touches shared /frames/).
     */
    public static function cleanupUploadedImage(?string $url): void
    {
        $clean = trim((string) $url);
        if (! str_starts_with($clean, '/storage/hero_slides/')) {
            return;
        }

        $filename = basename(substr($clean, strlen('/storage/hero_slides/')));
        if ($filename === '' || str_contains($filename, '..')) {
            return;
        }

        @unlink(storage_path('app/public/hero_slides/'.$filename));
        @unlink(public_path('storage/hero_slides/'.$filename));
    }

    /**
     * Auto-create hero_slides table and seed defaults if missing in MySQL
     */
    public static function ensureTableExists(): void
    {
        try {
            if (! Schema::hasTable('hero_slides')) {
                Schema::create('hero_slides', function (Blueprint $table) {
                    $table->id();
                    $table->string('title');
                    $table->string('title_bn')->nullable();
                    $table->text('subtitle')->nullable();
                    $table->text('subtitle_bn')->nullable();
                    $table->string('badge_text')->nullable();
                    $table->string('badge_text_bn')->nullable();
                    $table->string('image_url');
                    $table->string('secondary_image_url')->nullable();
                    $table->string('cta_text')->nullable()->default('Explore Frames');
                    $table->string('cta_text_bn')->nullable()->default('ফ্রেম দেখুন');
                    $table->string('cta_link')->nullable()->default('/explore');
                    $table->string('secondary_cta_text')->nullable()->default('Create Campaign');
                    $table->string('secondary_cta_text_bn')->nullable()->default('ক্যাম্পেইন শুরু করুন');
                    $table->string('secondary_cta_link')->nullable()->default('/campaigns/create');
                    $table->string('theme_gradient')->nullable()->default('violet');
                    $table->integer('order')->default(0);
                    $table->boolean('is_active')->default(true);
                    $table->dateTime('start_date')->nullable();
                    $table->dateTime('end_date')->nullable();
                    $table->timestamps();
                });

                static::seedDefaultSlides();
            }
        } catch (\Throwable $e) {
            // Gracefully ignore
        }
    }

    /**
     * Seed initial responsive hero slides
     */
    public static function seedDefaultSlides(): void
    {
        try {
            if (! Schema::hasTable('hero_slides')) {
                return;
            }

            if (static::count() === 0) {
                static::create([
                    'title' => 'Victory Day Special Frames 2026',
                    'title_bn' => '১৬ই ডিসেম্বর মহান বিজয় দিবস বিশেষ ফ্রেম ২০২৬',
                    'subtitle' => 'Celebrate the glory of Bangladesh victory with official national commemorative photo frames.',
                    'subtitle_bn' => 'লাল-সবুজের অহংকার নিয়ে তৈরি করুন মহান বিজয় দিবসের দৃষ্টিনন্দন ফটো ফ্রেম ও টুইবন।',
                    'badge_text' => 'National Celebration',
                    'badge_text_bn' => 'জাতীয় উৎসব',
                    'image_url' => '/storage/frames/bangladesh-independence.png',
                    'secondary_image_url' => '/storage/frames/tech-summit-2026.png',
                    'cta_text' => 'Get Victory Frame',
                    'cta_text_bn' => 'বিজয় দিবসের ফ্রেম নিন',
                    'cta_link' => '/explore?search=Bangladesh',
                    'secondary_cta_text' => 'Create Custom Frame',
                    'secondary_cta_text_bn' => 'কাস্টম ফ্রেম তৈরি করুন',
                    'secondary_cta_link' => '/campaigns/create',
                    'theme_gradient' => 'emerald',
                    'order' => 1,
                    'is_active' => true,
                ]);

                static::create([
                    'title' => 'Friday Juma\'ah & Islamic Event Notices',
                    'title_bn' => 'পবিত্র জুম\'আ ও মাহফিল নোটিশ পোস্টার ফ্রেম',
                    'subtitle' => 'Generate elegant khutbah, waz mahfil, and Islamic gathering posters with your photo & details in 10 seconds.',
                    'subtitle_bn' => 'নাম, পদবি ও ছবি দিয়ে ১০ সেকেন্ডে তৈরি করুন জুম\'আর খুতবা ও ওয়াজ মাহফিলের অফিশিয়াল পোস্টার।',
                    'badge_text' => 'Trending Event Frame',
                    'badge_text_bn' => 'ট্রেন্ডিং ইভেন্ট ফ্রেম',
                    'image_url' => '/storage/frames/juma-khutbah-template.png',
                    'secondary_image_url' => '/storage/frames/eid-mubarak.png',
                    'cta_text' => 'Create Notice Poster',
                    'cta_text_bn' => 'নোটিশ পোস্টার তৈরি করুন',
                    'cta_link' => '/explore?search=Juma',
                    'secondary_cta_text' => 'Explore Islamic Frames',
                    'secondary_cta_text_bn' => 'ইসলামিক ফ্রেম দেখুন',
                    'secondary_cta_link' => '/explore',
                    'theme_gradient' => 'ocean',
                    'order' => 2,
                    'is_active' => true,
                ]);

                static::create([
                    'title' => 'Graduation Pride & Convocation 2026',
                    'title_bn' => 'গ্র্যাজুয়েশন ও সমাবর্তন উৎসব ২০২৬',
                    'subtitle' => 'Celebrate your hard-earned milestone, share university memories, and create graduation twibbons in seconds.',
                    'subtitle_bn' => 'আপনার জীবনের অনন্য অর্জন ও ক্যাম্পাস স্মৃতি উদযাপন করুন স্পেশাল কনভোকেশন ও গ্র্যাজুয়েশন ফ্রেমে।',
                    'badge_text' => 'Campus & Youth',
                    'badge_text_bn' => 'ক্যাম্পাস ও যুব উৎসব',
                    'image_url' => '/storage/frames/graduation-2026.png',
                    'secondary_image_url' => '/storage/frames/bangladesh-independence.png',
                    'cta_text' => 'Graduation Frames',
                    'cta_text_bn' => 'গ্র্যাজুয়েশন ফ্রেম নিন',
                    'cta_link' => '/explore?search=Graduation',
                    'secondary_cta_text' => 'Explore All',
                    'secondary_cta_text_bn' => 'সব ফ্রেম দেখুন',
                    'secondary_cta_link' => '/explore',
                    'theme_gradient' => 'violet',
                    'order' => 3,
                    'is_active' => true,
                ]);
            }
        } catch (\Throwable $e) {
            // Gracefully ignore
        }
    }
}
