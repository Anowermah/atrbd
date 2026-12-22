<?php

namespace App\Services;

use App\Models\DesignResource;
use App\Models\ExamRoutine;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\SubscriptionPlan;
use App\Models\TutorialVideo;
use App\Models\User;
use Illuminate\Support\Facades\Schema;

class PlatformStarterDataService
{
    public static function ensureStarterData(): void
    {
        self::ensurePlans();
        self::ensureResources();
        self::ensurePolls();
        self::ensureTutorials();
        self::ensureExamRoutines();
    }

    public static function ensurePlans(): void
    {
        if (! Schema::hasTable('subscription_plans') || SubscriptionPlan::count() > 0) {
            return;
        }

        $plans = [
            [
                'name' => 'Starter',
                'name_bn' => 'স্টার্টার (১৫ দিন)',
                'slug' => 'starter-15-days',
                'billing_cycle' => '15_days',
                'duration_days' => 15,
                'price' => 299,
                'reel_limit' => 5,
                'ai_voice_limit' => 2,
                'is_popular' => false,
                'sort_order' => 1,
                'features' => [
                    'ওয়াটারমার্ক-মুক্ত আনলিমিটেড নিউজ কার্ড',
                    'বাল্ক ZIP ডাউনলোড সুবিধা',
                    'Facebook পেজে অটো-পোস্ট',
                    '৫টি রিল ভিডিও + ২টি AI ভয়েস',
                ],
            ],
            [
                'name' => 'Pro',
                'name_bn' => 'প্রো (৩০ দিন)',
                'slug' => 'pro-monthly',
                'billing_cycle' => 'monthly',
                'duration_days' => 30,
                'price' => 699,
                'reel_limit' => 50,
                'ai_voice_limit' => 5,
                'is_popular' => true,
                'sort_order' => 2,
                'features' => [
                    'সব প্রিমিয়াম নিউজ কার্ড ও ফ্রেম আনলক',
                    '৬৪ জেলার ডেইলি অটো-কার্ড',
                    'স্পন্সর অ্যাড ব্যানার সংযোজন',
                    '৫০টি রিল ভিডিও + ৫টি AI ভয়েস',
                ],
            ],
            [
                'name' => 'Business',
                'name_bn' => 'বিজনেস (৩০ দিন)',
                'slug' => 'business-monthly',
                'billing_cycle' => 'monthly',
                'duration_days' => 30,
                'price' => 1299,
                'reel_limit' => 9999,
                'ai_voice_limit' => 10,
                'is_popular' => false,
                'sort_order' => 3,
                'features' => [
                    'আনলিমিটেড রিল ভিডিও ও সব PRO রিসোর্স',
                    'Auto News (AI রিরাইটার) ও News Pilot API',
                    '১০টি AI ভয়েস + মাল্টি-পোর্টাল সিঙ্ক',
                    'প্রায়োরিটি সাপোর্ট',
                ],
            ],
            [
                'name' => 'Pro Annual',
                'name_bn' => 'প্রো বার্ষিক (২ মাস ফ্রি)',
                'slug' => 'pro-annual',
                'billing_cycle' => 'annual',
                'duration_days' => 365,
                'price' => 6990,
                'reel_limit' => 600,
                'ai_voice_limit' => 60,
                'is_popular' => false,
                'sort_order' => 4,
                'features' => ['বার্ষিক প্রো প্ল্যান — ২ মাস সাশ্রয়'],
            ],
            [
                'name' => 'Reel Add-on Pack (30)',
                'name_bn' => 'রিল ভিডিও প্যাক (৩০টি)',
                'slug' => 'reel-pack-30',
                'billing_cycle' => 'pack',
                'duration_days' => 90,
                'price' => 129,
                'reel_limit' => 30,
                'ai_voice_limit' => 5,
                'is_popular' => false,
                'sort_order' => 5,
                'features' => ['৯০ দিন মেয়াদী ৩০টি রিল ভিডিও এক্সপোর্ট'],
            ],
            [
                'name' => 'AI Voice Pack (20)',
                'name_bn' => 'AI কণ্ঠ প্যাক (২০টি)',
                'slug' => 'voice-pack-20',
                'billing_cycle' => 'voice_pack',
                'duration_days' => 45,
                'price' => 95,
                'reel_limit' => 0,
                'ai_voice_limit' => 20,
                'is_popular' => false,
                'sort_order' => 6,
                'features' => ['৪৫ দিন মেয়াদী ২০টি বাংলা AI ভয়েস ক্রেডিট'],
            ],
        ];

        foreach ($plans as $plan) {
            SubscriptionPlan::firstOrCreate(['slug' => $plan['slug']], $plan);
        }
    }

    public static function ensureResources(): void
    {
        if (! Schema::hasTable('design_resources') || DesignResource::count() > 0) {
            return;
        }

        $ownerId = User::first()?->id;
        $resources = [
            ['title' => 'Eid Mubarak Bangla Calligraphy PNG', 'title_bn' => 'ঈদ মোবারক বাংলা ক্যালিগ্রাফি (PNG)', 'slug' => 'eid-mubarak-bangla-calligraphy', 'category' => 'calligraphy', 'file_format' => 'PNG', 'file_size_kb' => 840, 'is_premium' => false, 'price' => 0, 'downloads_count' => 420],
            ['title' => 'Breaking News Ribbon Vector Pack', 'title_bn' => 'ব্রেকিং নিউজ রিবন ভেক্টর প্যাক', 'slug' => 'breaking-news-ribbon-vector', 'category' => 'vector', 'file_format' => 'SVG/PNG', 'file_size_kb' => 1250, 'is_premium' => false, 'price' => 0, 'downloads_count' => 315],
            ['title' => 'Bangla Typography 21 February Set', 'title_bn' => '২১শে ফেব্রুয়ারি বাংলা টাইপোগ্রাফি সেট', 'slug' => '21-february-bangla-typography', 'category' => 'typography', 'file_format' => 'PNG', 'file_size_kb' => 960, 'is_premium' => false, 'price' => 0, 'downloads_count' => 280],
            ['title' => 'Election Campaign Poster PSD Kit', 'title_bn' => 'নির্বাচন প্রচারণা পোস্টার PSD কিট', 'slug' => 'election-campaign-poster-psd', 'category' => 'psd', 'file_format' => 'PSD', 'file_size_kb' => 8420, 'is_premium' => true, 'price' => 30, 'downloads_count' => 190],
            ['title' => 'Islamic Geometric Badge Icons', 'title_bn' => 'ইসলামিক জ্যামিতিক ব্যাজ আইকন', 'slug' => 'islamic-geometric-badge-icons', 'category' => 'icon', 'file_format' => 'SVG', 'file_size_kb' => 410, 'is_premium' => false, 'price' => 0, 'downloads_count' => 510],
            ['title' => 'News Portal Modern Logo Templates', 'title_bn' => 'নিউজ পোর্টাল মডার্ন লোগো টেমপ্লেট', 'slug' => 'news-portal-logo-templates', 'category' => 'logo', 'file_format' => 'PNG/SVG', 'file_size_kb' => 1120, 'is_premium' => true, 'price' => 30, 'downloads_count' => 145],
        ];

        foreach ($resources as $res) {
            DesignResource::firstOrCreate(['slug' => $res['slug']], array_merge($res, [
                'user_id' => $ownerId,
                'file_url' => '/storage/frames/bangladesh-independence.png',
                'preview_url' => '/storage/frames/bangladesh-independence.png',
                'status' => 'published',
            ]));
        }
    }

    public static function ensurePolls(): void
    {
        if (! Schema::hasTable('polls') || Poll::count() > 0) {
            return;
        }

        Poll::firstOrCreate(['slug' => 'favorite-news-card-ratio'], [
            'question' => 'Which social media card ratio performs best for your page?',
            'question_bn' => 'আপনার ফেসবুক পেজে কোন সাইজের ফটো কার্ড সবচেয়ে বেশি রিচ পায়?',
            'category' => 'social',
            'options' => [
                ['label' => '4:5 Portrait (1080×1350)', 'votes' => 148],
                ['label' => '1:1 Square (1080×1080)', 'votes' => 84],
                ['label' => '9:16 Reel / Story', 'votes' => 62],
            ],
            'total_votes' => 294,
            'is_active' => true,
        ]);

        Poll::firstOrCreate(['slug' => 'best-bangla-headline-font'], [
            'question' => 'Which Bangla font looks cleanest for breaking news cards?',
            'question_bn' => 'ব্রেকিং নিউজ কার্ডে কোন বাংলা ফন্ট আপনার সবচেয়ে পছন্দ?',
            'category' => 'design',
            'options' => [
                ['label' => 'Hind Siliguri (হিন্দ শিলিগুড়ি)', 'votes' => 210],
                ['label' => 'Noto Serif Bengali (নোটো সেরিফ)', 'votes' => 132],
                ['label' => 'Anek Bangla (অনেক বাংলা)', 'votes' => 95],
            ],
            'total_votes' => 437,
            'is_active' => true,
        ]);
    }

    public static function ensureTutorials(): void
    {
        if (! Schema::hasTable('tutorial_videos')) {
            return;
        }

        if ((bool) PlatformSetting::get('tutorials_seeded', false) || TutorialVideo::count() > 0) {
            if (! (bool) PlatformSetting::get('tutorials_seeded', false)) {
                PlatformSetting::set('tutorials_seeded', true, 'boolean');
            }

            return;
        }

        $videos = [
            ['title' => 'How to Frame Your Photo in 10 Seconds', 'title_bn' => '১০ সেকেন্ডে ফটো ফ্রেম তৈরি করার নিয়ম', 'video_url' => 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'duration' => '02:15', 'category' => 'frame', 'sort_order' => 1],
            ['title' => 'Create News Cards Directly from Article URL', 'title_bn' => 'নিউজ লিংক দিয়ে অটো ফটো কার্ড বানানোর নিয়ম', 'video_url' => 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'duration' => '03:40', 'category' => 'news-card', 'sort_order' => 2],
            ['title' => 'AI Background Removal & Studio Polish Guide', 'title_bn' => 'AI দিয়ে ছবির ব্যাকগ্রাউন্ড রিমুভ ও ব্লার গাইড', 'video_url' => 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'duration' => '02:50', 'category' => 'ai', 'sort_order' => 3],
        ];

        foreach ($videos as $v) {
            TutorialVideo::create($v);
        }

        PlatformSetting::set('tutorials_seeded', true, 'boolean');
    }

    public static function ensureExamRoutines(): void
    {
        if (! Schema::hasTable('exam_routines') || ExamRoutine::count() > 0) {
            return;
        }

        ExamRoutine::create([
            'title' => 'SSC Board Examination Routine 2027 (Sample)',
            'title_bn' => 'এসএসসি বোর্ড পরীক্ষার রুটিন ২০২৭ (নমুনা)',
            'board_name' => 'Dhaka & All Education Boards',
            'exam_year' => '2027',
            'exam_date' => '2027-02-15',
            'subjects' => [
                ['date' => '১৫ ফেব্রুয়ারি ২০২৭', 'subject' => 'বাংলা ১ম পত্র', 'time' => 'সকাল ১০:০০ - দুপুর ১:০০'],
                ['date' => '১৭ ফেব্রুয়ারি ২০২৭', 'subject' => 'বাংলা ২য় পত্র', 'time' => 'সকাল ১০:০০ - দুপুর ১:০০'],
                ['date' => '২০ ফেব্রুয়ারি ২০২৭', 'subject' => 'ইংরেজি ১ম পত্র', 'time' => 'সকাল ১০:০০ - দুপুর ১:০০'],
                ['date' => '২৩ ফেব্রুয়ারি ২০২৭', 'subject' => 'ইংরেজি ২য় পত্র', 'time' => 'সকাল ১০:০০ - দুপুর ১:০০'],
                ['date' => '২৬ ফেব্রুয়ারি ২০২৭', 'subject' => 'গণিত', 'time' => 'সকাল ১০:০০ - দুপুর ১:০০'],
            ],
            'is_active' => true,
        ]);
    }
}
