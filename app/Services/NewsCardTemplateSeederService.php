<?php

namespace App\Services;

use App\Models\NewsCardTemplate;
use Illuminate\Support\Facades\Schema;

class NewsCardTemplateSeederService
{
    /**
     * Ensure rich starter News Card templates exist in the database.
     */
    public static function ensureDefaultTemplates(): void
    {
        if (! Schema::hasTable('news_card_templates')) {
            return;
        }

        if (NewsCardTemplate::count() > 0) {
            return;
        }

        $templates = [
            [
                'name' => 'Classic Paper',
                'name_bn' => 'ক্লাসিক পেপার',
                'slug' => 'classic-paper',
                'category' => 'newspaper',
                'style_key' => 'classic_paper',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 1,
                'config' => ['bg' => '#FFFFFF', 'accent' => '#D32F2F', 'text' => '#0F172A', 'layout' => 'top_image_bottom_headline'],
            ],
            [
                'name' => 'TV Breaking Red',
                'name_bn' => 'টিভি ব্রেকিং রেড',
                'slug' => 'tv-breaking-red',
                'category' => 'tv',
                'style_key' => 'tv_breaking',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 2,
                'config' => ['bg' => '#111827', 'accent' => '#DC2626', 'text' => '#FFFFFF', 'layout' => 'full_bleed_ticker'],
            ],
            [
                'name' => 'Online Portal Modern',
                'name_bn' => 'অনলাইন পোর্টাল মডার্ন',
                'slug' => 'online-portal-modern',
                'category' => 'portal',
                'style_key' => 'portal_modern',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 3,
                'config' => ['bg' => '#0F172A', 'accent' => '#2563EB', 'text' => '#FFFFFF', 'layout' => 'split_overlay'],
            ],
            [
                'name' => 'Radio Live Wave',
                'name_bn' => 'রেডিও লাইভ ওয়েভ',
                'slug' => 'radio-live-wave',
                'category' => 'radio',
                'style_key' => 'radio_wave',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 4,
                'config' => ['bg' => '#1E1B4B', 'accent' => '#F59E0B', 'text' => '#FFFFFF', 'layout' => 'dark_glass'],
            ],
            [
                'name' => 'Editorial Quote Card',
                'name_bn' => 'উক্তি কার্ড',
                'slug' => 'editorial-quote-card',
                'category' => 'quote',
                'style_key' => 'quote_editorial',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 5,
                'config' => ['bg' => '#FFFBEB', 'accent' => '#B45309', 'text' => '#1E293B', 'layout' => 'quote_box'],
            ],
            [
                'name' => 'Shok Songbad (Condolence)',
                'name_bn' => 'শোক সংবাদ কার্ড',
                'slug' => 'shok-songbad-card',
                'category' => 'obituary',
                'style_key' => 'obituary_black',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 6,
                'config' => ['bg' => '#09090B', 'accent' => '#A1A1AA', 'text' => '#FAFAFA', 'layout' => 'obituary_memorial'],
            ],
            [
                'name' => 'Reaction Poll Card',
                'name_bn' => 'জনমত পোল কার্ড',
                'slug' => 'reaction-poll-card',
                'category' => 'poll',
                'style_key' => 'poll_versus',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 7,
                'config' => ['bg' => '#1E293B', 'accent' => '#10B981', 'text' => '#FFFFFF', 'layout' => 'poll_card'],
            ],
            [
                'name' => 'Sports & Election Score',
                'name_bn' => 'খেলা ও ভোট স্কোর কার্ড',
                'slug' => 'sports-election-score',
                'category' => 'score',
                'style_key' => 'score_board',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 8,
                'config' => ['bg' => '#064E3B', 'accent' => '#FACC15', 'text' => '#FFFFFF', 'layout' => 'score_card'],
            ],
            [
                'name' => 'Talkshow Spotlight',
                'name_bn' => 'টকশো স্পটলাইট',
                'slug' => 'talkshow-spotlight',
                'category' => 'talkshow',
                'style_key' => 'talkshow_live',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 9,
                'config' => ['bg' => '#311042', 'accent' => '#EC4899', 'text' => '#FFFFFF', 'layout' => 'talkshow_stage'],
            ],
            [
                'name' => 'Minimal Typography (No Photo)',
                'name_bn' => 'মিনিমাল টেক্সট কার্ড (ছবি ছাড়া)',
                'slug' => 'minimal-typography-no-photo',
                'category' => 'no_photo',
                'style_key' => 'no_photo_minimal',
                'is_premium' => false,
                'is_no_photo' => true,
                'sort_order' => 10,
                'config' => ['bg' => '#FFFFFF', 'accent' => '#DC2626', 'text' => '#0F172A', 'layout' => 'text_only_bold'],
            ],
            [
                'name' => 'Midnight Alert (No Photo)',
                'name_bn' => 'মিডনাইট অ্যালার্ট (ছবি ছাড়া)',
                'slug' => 'midnight-alert-no-photo',
                'category' => 'no_photo',
                'style_key' => 'no_photo_midnight',
                'is_premium' => false,
                'is_no_photo' => true,
                'sort_order' => 11,
                'config' => ['bg' => '#0F172A', 'accent' => '#FACC15', 'text' => '#FFFFFF', 'layout' => 'text_only_dark'],
            ],
            [
                'name' => 'Multi-Photo Collage Pro',
                'name_bn' => 'মাল্টি-ফটো কোলাজ প্রো',
                'slug' => 'multi-photo-collage-pro',
                'category' => 'general',
                'style_key' => 'collage_grid',
                'is_premium' => true,
                'is_no_photo' => false,
                'sort_order' => 12,
                'config' => ['bg' => '#FFFFFF', 'accent' => '#635BFF', 'text' => '#0F172A', 'layout' => 'multi_photo_grid'],
            ],
            [
                'name' => 'Prime Broadcast Gold',
                'name_bn' => 'প্রাইম ব্রডকাস্ট গোল্ড',
                'slug' => 'prime-broadcast-gold',
                'category' => 'tv',
                'style_key' => 'tv_gold',
                'is_premium' => true,
                'is_no_photo' => false,
                'sort_order' => 13,
                'config' => ['bg' => '#18181B', 'accent' => '#EAB308', 'text' => '#FFFFFF', 'layout' => 'full_bleed_gold'],
            ],
            [
                'name' => 'Daily Newspaper Frontline',
                'name_bn' => 'দৈনিক পত্রিকা ফ্রন্টলাইন',
                'slug' => 'daily-newspaper-frontline',
                'category' => 'newspaper',
                'style_key' => 'paper_frontline',
                'is_premium' => false,
                'is_no_photo' => false,
                'sort_order' => 14,
                'config' => ['bg' => '#FAF8F5', 'accent' => '#991B1B', 'text' => '#111827', 'layout' => 'serif_editorial'],
            ],
        ];

        foreach ($templates as $tpl) {
            NewsCardTemplate::firstOrCreate(['slug' => $tpl['slug']], $tpl);
        }
    }
}
