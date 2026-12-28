<?php

namespace App\Services;

class PromoContentService
{
    public function __construct(private readonly AiProviderService $ai) {}

    /**
     * Built-in ATRBD promotional presets covering every flagship ecosystem.
     *
     * @return list<array<string, mixed>>
     */
    public static function presets(): array
    {
        return [
            [
                'key' => 'photo_frames',
                'label_bn' => 'ফটো ফ্রেম ও টুইবন মেকার',
                'path' => '/explore',
                'theme' => 'emerald_pro',
                'badge' => 'ফ্রি HD ফ্রেম',
                'headline' => '১ ক্লিকে তৈরি করুন দারুণ ফটো ফ্রেম',
                'subtitle' => 'জাতীয় দিবস, ইভেন্ট ও ক্যাম্পেইনের জন্য আল্ট্রা-HD PNG ফ্রেমে নিজের ছবি বসান।',
                'bullets' => ['কোনো ডিজাইন জ্ঞান লাগবে না', 'মোবাইলেই ১ ক্লিকে HD ডাউনলোড', 'নিজস্ব ক্যাম্পেইন ফ্রেম আপলোড করুন'],
                'cta_text' => 'ফ্রেম দেখুন →',
            ],
            [
                'key' => 'news_card',
                'label_bn' => 'নিউজ ফটো কার্ড ও রিলস স্টুডিও',
                'path' => '/news-card',
                'theme' => 'sunset_bold',
                'badge' => 'নিউজ পোর্টাল',
                'headline' => 'মিনিটেই বানান প্রফেশনাল নিউজ ফটো কার্ড',
                'subtitle' => 'ব্রেকিং নিউজ, উদ্ধৃতি ও রিলস ভিডিও বানান রেডি টেমপ্লেটে — একদম ঝামেলামুক্ত।',
                'bullets' => ['২০+ প্রফেশনাল বাংলা টেমপ্লেট', 'Auto-News ও REST API সাপোর্ট', 'ফেসবুক ও ইউটিউব রিলস এক্সপোর্ট'],
                'cta_text' => 'কার্ড বানান →',
            ],
            [
                'key' => 'daily_card',
                'label_bn' => '৬৪ জেলার ডেইলি রেডি কার্ড',
                'path' => '/daily-card',
                'theme' => 'ocean_modern',
                'badge' => 'প্রতিদিনের আপডেট',
                'headline' => 'নামাজ, আবহাওয়া ও তারিখের রেডি কার্ড',
                'subtitle' => 'বাংলাদেশের ৬৪ জেলার জন্য প্রতিদিন অটো আপডেট হওয়া শেয়ারযোগ্য কার্ড।',
                'bullets' => ['৬৪ জেলার নামাজ ও সেহরি-ইফতার সময়', 'বাংলা, ইংরেজি ও হিজরি তারিখ', 'প্রতিদিন ফেসবুকে অটো-পোস্ট সুবিধা'],
                'cta_text' => 'ডেইলি কার্ড →',
            ],
            [
                'key' => 'site_checker',
                'label_bn' => 'ফ্রি নিউজ সাইট চেকার ও SEO অডিট',
                'path' => '/checker',
                'theme' => 'midnight_gold',
                'badge' => 'নতুন ফ্রি টুল',
                'headline' => 'আপনার ওয়েবসাইটের SEO ও স্পিড অডিট করুন',
                'subtitle' => 'যেকোনো নিউজ পোর্টালের SSL, স্পিড, নিরাপত্তা ও SEO স্কোর দেখুন PDF রিপোর্টসহ।',
                'bullets' => ['১ ক্লিকে সম্পূর্ণ টেকনিক্যাল অডিট', 'SEO, SSL ও লোড স্পিড স্কোর', 'ফ্রি ডাউনলোডযোগ্য অডিট রিপোর্ট'],
                'cta_text' => 'সাইট চেক করুন →',
            ],
            [
                'key' => 'ai_studio',
                'label_bn' => 'AI ডিজাইন স্টুডিও ও বাংলা ভয়েস',
                'path' => '/ai-studio',
                'theme' => 'midnight_gold',
                'badge' => 'AI পাওয়ার্ড',
                'headline' => 'AI দিয়ে লিখুন, ডিজাইন করুন ও ভয়েস বানান',
                'subtitle' => 'বাংলা ক্যাপশন, শিরোনাম, ব্যাকড্রপ ও MP3 ভয়েসওভার — সব এক স্টুডিওতে।',
                'bullets' => ['স্মার্ট বাংলা ক্যাপশন ও শিরোনাম', 'ফ্রি বাংলা AI ভয়েসওভার MP3', 'ইনস্ট্যান্ট ব্যাকড্রপ ডিজাইন'],
                'cta_text' => 'AI স্টুডিও খুলুন →',
            ],
            [
                'key' => 'bg_remover',
                'label_bn' => '১-ক্লিক ব্যাকগ্রাউন্ড রিমুভার',
                'path' => '/remove-bg',
                'theme' => 'ocean_modern',
                'badge' => '১০০% ফ্রি টুল',
                'headline' => '১ ক্লিকে ছবির ব্যাকগ্রাউন্ড রিমুভ করুন',
                'subtitle' => 'কোনো সফটওয়্যার ছাড়াই সরাসরি ব্রাউজারে পরিষ্কার PNG কাটআউট তৈরি করুন।',
                'bullets' => ['লগইন ছাড়াই দ্রুত রেজাল্ট', 'হাই-কোয়ালিটি ট্রান্সপারেন্ট PNG', 'মোবাইল ও ডেস্কটপ ফ্রেন্ডলি'],
                'cta_text' => 'রিমুভ করুন →',
            ],
            [
                'key' => 'utility_tools',
                'label_bn' => '১৪+ ফ্রি বাংলাদেশি টুলস',
                'path' => '/tools',
                'theme' => 'emerald_pro',
                'badge' => 'অল-ইন-ওয়ান',
                'headline' => 'দৈনন্দিন ১৪+ প্রয়োজনীয় টুল এক ঠিকানায়',
                'subtitle' => 'নামাজ, রমজান, ক্যালেন্ডার, জমি মাপ, যাকাত, GPA, বয়স ও টাকা কথায় রূপান্তর।',
                'bullets' => ['জমি, GPA, বয়স ও যাকাত ক্যালকুলেটর', 'সরকারি ছুটি ও বাংলা পঞ্জিকা', 'সম্পূর্ণ ফ্রি ও মোবাইল-মিনিমাল'],
                'cta_text' => 'সব টুলস দেখুন →',
            ],
            [
                'key' => 'bots_studio',
                'label_bn' => 'Telegram ও WhatsApp ফটোকার্ড বট',
                'path' => '/social-automation',
                'theme' => 'clean_white',
                'badge' => 'অটোমেশন বট',
                'headline' => 'মেসেজ পাঠালেই তৈরি হবে ফটোকার্ড',
                'subtitle' => 'Telegram ও WhatsApp বটে লিংক বা শিরোনাম পাঠান, সাথে সাথে পেয়ে যান HD কার্ড।',
                'bullets' => ['২৪/৭ অটোমেটেড ফটোকার্ড ডেলিভারি', 'ফেসবুক ও ইউটিউবে অটো-পাবলিশ', 'সংবাদমাধ্যমের সময় বাঁচায় ১০ গুণ'],
                'cta_text' => 'বট চালু করুন →',
            ],
            [
                'key' => 'pro_bkash',
                'label_bn' => 'ক্রিয়েটর ইনকাম ও বিকাশ PRO প্ল্যান',
                'path' => '/pricing',
                'theme' => 'emerald_pro',
                'badge' => 'PRO অফার',
                'headline' => 'ওয়াটারমার্ক-ফ্রি HD ও ফুল অটোমেশন চালু করুন',
                'subtitle' => 'সহজেই বিকাশে পেমেন্ট করে পান প্রিমিয়াম টেমপ্লেট, রিলস ও সোশ্যাল অটো-পোস্ট।',
                'bullets' => ['বিকাশে তাৎক্ষণিক অ্যাক্টিভেশন', 'আনলিমিটেড HD ও ওয়াটারমার্ক-ফ্রি', 'ক্রিয়েটরদের জন্য ৭০%–৮৫% আয় শেয়ার'],
                'cta_text' => 'প্যাকেজ দেখুন →',
            ],
            [
                'key' => 'custom',
                'label_bn' => 'কাস্টম টপিক / ক্যাম্পেইন',
                'path' => '/',
                'theme' => 'emerald_pro',
                'badge' => 'ATRBD স্পেশাল',
                'headline' => 'ATRBD — বাংলাদেশের ক্রিয়েটিভ ডিজাইন হাব',
                'subtitle' => 'ফটো ফ্রেম, নিউজ কার্ড, AI স্টুডিও এবং ১৪+ ফ্রি টুলস এখন এক প্ল্যাটফর্মে।',
                'bullets' => ['দ্রুত, নিরাপদ ও মোবাইল ফ্রেন্ডলি', 'বাংলাদেশি ব্যবহারকারীদের জন্য তৈরি', 'ফ্রিতে শুরু করুন আজই'],
                'cta_text' => 'ভিজিট করুন →',
            ],
        ];
    }

    /**
     * Find a preset by key or fall back to custom.
     *
     * @return array<string, mixed>
     */
    public function findPreset(string $key): array
    {
        foreach (self::presets() as $preset) {
            if ($preset['key'] === $key) {
                return $preset;
            }
        }

        return self::presets()[count(self::presets()) - 1];
    }

    /**
     * Generate complete design copy + platform-tailored captions for FB, YouTube & LinkedIn.
     * Uses configured AI provider when available, falling back cleanly to curated templates.
     *
     * @return array<string, mixed>
     */
    public function generatePack(
        string $featureKey,
        string $customTopic = '',
        string $tone = 'engaging',
        string $language = 'bn'
    ): array {
        $preset = $this->findPreset($featureKey);
        $baseUrl = rtrim((string) config('app.url', 'https://atrbd.com'), '/');
        if (! str_starts_with($baseUrl, 'http')) {
            $baseUrl = 'https://atrbd.com';
        }
        $path = (string) ($preset['path'] ?? '/');
        $cleanUrl = $baseUrl.$path;

        $campaignSlug = 'promo_'.preg_replace('/[^a-z0-9_]+/', '_', strtolower($featureKey));
        $fbUrl = $cleanUrl.(str_contains($cleanUrl, '?') ? '&' : '?')."utm_source=facebook&utm_medium=social&utm_campaign={$campaignSlug}";
        $ytUrl = $cleanUrl.(str_contains($cleanUrl, '?') ? '&' : '?')."utm_source=youtube&utm_medium=social&utm_campaign={$campaignSlug}";
        $liUrl = $cleanUrl.(str_contains($cleanUrl, '?') ? '&' : '?')."utm_source=linkedin&utm_medium=social&utm_campaign={$campaignSlug}";

        $headline = trim($customTopic) !== '' && $featureKey === 'custom'
            ? trim($customTopic)
            : (string) $preset['headline'];
        $subtitle = (string) $preset['subtitle'];
        $bullets = array_values($preset['bullets']);
        $badge = (string) $preset['badge'];
        $ctaText = (string) $preset['cta_text'];

        $fallback = $this->buildTemplateCopy($headline, $subtitle, $bullets, $fbUrl, $ytUrl, $liUrl, $language);
        $aiUsed = false;
        $engine = 'template';

        try {
            $topicText = trim($customTopic) !== '' ? trim($customTopic) : $preset['label_bn'].' — '.$subtitle;
            $langInstruction = $language === 'en' ? 'Write primarily in clear professional English.' : 'Write primarily in natural, crisp Bengali (বাংলা).';
            $toneInstruction = match ($tone) {
                'professional' => 'Use a credible, authoritative, business-value tone.',
                'informative' => 'Use a clear, educational, helpful step-by-step tone.',
                default => 'Use an engaging, scroll-stopping, friendly social-media tone.',
            };

            $prompt = <<<PROMPT
You are the social media strategist for ATRBD (atrbd.com), Bangladesh's all-in-one Photo Frame, News Photo Card, Daily Ready Card, AI Design Studio, Site Checker & 14+ Free Utility Tools platform.
Topic to promote: {$topicText}
Target URL: {$cleanUrl}
{$langInstruction}
{$toneInstruction}

Return STRICT JSON only (no markdown fences) with these exact keys:
{
  "headline": "Short punchy card headline (max 8 words)",
  "subtitle": "Concise 1-sentence subtitle (max 16 words)",
  "bullets": ["short benefit 1", "short benefit 2", "short benefit 3"],
  "facebook_caption": "Scroll-stopping Facebook post caption without putting raw URL inside body (CTA mentions first comment)",
  "facebook_first_comment": "Friendly first comment containing {$fbUrl}",
  "youtube_title": "SEO-friendly YouTube Shorts / Video title (max 75 chars)",
  "youtube_description": "YouTube description with key benefits, CTA with {$ytUrl}, and hashtags",
  "youtube_tags": "comma-separated 6-8 SEO tags",
  "youtube_voice_script": "25-second natural spoken narration script",
  "linkedin_post": "Thoughtful LinkedIn post highlighting productivity/value with clean spacing, {$liUrl}, and 4-5 hashtags"
}
PROMPT;

            $aiRes = $this->ai->generateText($prompt, 950, 'Respond strictly with valid JSON only.', 'social_promo');
            if ($aiRes['ok'] && trim((string) $aiRes['text']) !== '') {
                $decoded = $this->decodeJsonObject((string) $aiRes['text']);
                if (is_array($decoded) && ! empty($decoded['facebook_caption']) && ! empty($decoded['linkedin_post'])) {
                    $aiUsed = true;
                    $engine = (string) ($aiRes['provider'] ?? 'ai');
                    $headline = trim((string) ($decoded['headline'] ?? $headline)) ?: $headline;
                    $subtitle = trim((string) ($decoded['subtitle'] ?? $subtitle)) ?: $subtitle;
                    if (is_array($decoded['bullets'] ?? null) && count($decoded['bullets']) > 0) {
                        $bullets = array_values(array_slice(array_filter(array_map('strval', $decoded['bullets'])), 0, 3));
                    }
                    $fallback = [
                        'facebook' => [
                            'caption' => trim((string) $decoded['facebook_caption']),
                            'first_comment' => trim((string) ($decoded['facebook_first_comment'] ?? "এখনই ব্যবহার করুন: {$fbUrl}")),
                        ],
                        'youtube' => [
                            'title' => trim((string) ($decoded['youtube_title'] ?? $headline)),
                            'description' => trim((string) ($decoded['youtube_description'] ?? $subtitle."\n\nলিংক: ".$ytUrl)),
                            'tags' => trim((string) ($decoded['youtube_tags'] ?? 'ATRBD, Bangladesh, Photo Frame, News Card, Free Tools')),
                            'voice_script' => trim((string) ($decoded['youtube_voice_script'] ?? $headline.'। '.$subtitle.' এখনই ভিজিট করুন এ টি আর বি ডি ডট কম।')),
                        ],
                        'linkedin' => [
                            'post_text' => trim((string) $decoded['linkedin_post']),
                        ],
                    ];
                }
            }
        } catch (\Throwable) {
            // Gracefully use curated fallback copy when AI keys are absent or provider fails
        }

        return [
            'feature_key' => $featureKey,
            'ai_used' => $aiUsed,
            'engine' => $engine,
            'theme' => (string) $preset['theme'],
            'badge' => $badge,
            'headline' => $headline,
            'subtitle' => $subtitle,
            'bullets' => $bullets,
            'cta_text' => $ctaText,
            'display_url' => 'atrbd.com'.($path === '/' ? '' : $path),
            'target_url' => $cleanUrl,
            'utm_urls' => [
                'facebook' => $fbUrl,
                'youtube' => $ytUrl,
                'linkedin' => $liUrl,
            ],
            'copy' => $fallback,
        ];
    }

    /**
     * @param  list<string>  $bullets
     * @return array<string, array<string, string>>
     */
    private function buildTemplateCopy(
        string $headline,
        string $subtitle,
        array $bullets,
        string $fbUrl,
        string $ytUrl,
        string $liUrl,
        string $language
    ): array {
        $bulletLines = implode("\n", array_map(fn ($b) => '✅ '.$b, $bullets));

        if ($language === 'en') {
            return [
                'facebook' => [
                    'caption' => "🚀 {$headline}\n\n{$subtitle}\n\n{$bulletLines}\n\n👉 Try it free right now — direct link in the first comment!\n\n#ATRBD #Bangladesh #DesignTools #FreeTools #DigitalBD",
                    'first_comment' => "Try it free here: {$fbUrl}",
                ],
                'youtube' => [
                    'title' => mb_strimwidth($headline.' | ATRBD', 0, 95, ''),
                    'description' => "{$headline}\n{$subtitle}\n\n{$bulletLines}\n\nTry it free: {$ytUrl}\n\n#ATRBD #Shorts #Bangladesh #DesignTools #Productivity",
                    'tags' => 'ATRBD, Bangladesh, Photo Frame, News Card Maker, AI Studio, Free Tools, Online Design',
                    'voice_script' => "{$headline}. {$subtitle} Try it completely free today at atrbd dot com!",
                ],
                'linkedin' => [
                    'post_text' => "{$headline}\n\n{$subtitle}\n\nWhy teams & creators in Bangladesh use ATRBD:\n{$bulletLines}\n\nExplore it here: {$liUrl}\n\n#ATRBD #Bangladesh #MediaTech #DigitalTools #ContentCreation",
                ],
            ];
        }

        return [
            'facebook' => [
                'caption' => "✨ {$headline}\n\n{$subtitle}\n\n{$bulletLines}\n\n👉 এখনই ফ্রিতে ব্যবহার করতে প্রথম কমেন্টের লিংকে ক্লিক করুন!\n\n#ATRBD #PhotoFrame #NewsCard #Bangladesh #FreeTools",
                'first_comment' => "সরাসরি ব্যবহার করুন এই লিংকে: {$fbUrl}",
            ],
            'youtube' => [
                'title' => mb_strimwidth($headline.' | ATRBD', 0, 95, ''),
                'description' => "{$headline}\n{$subtitle}\n\n{$bulletLines}\n\nসরাসরি লিংক: {$ytUrl}\n\n#ATRBD #Shorts #BanglaTech #NewsCard #PhotoFrame #Bangladesh",
                'tags' => 'ATRBD, ফটো ফ্রেম, নিউজ কার্ড মেকার, বাংলা টুলস, Bangladesh, AI Studio, Free Online Tools',
                'voice_script' => "{$headline}। {$subtitle} কোনো ঝামেলা ছাড়াই এখনই ফ্রিতে ব্যবহার করতে ভিজিট করুন এ টি আর বি ডি ডট কম।",
            ],
            'linkedin' => [
                'post_text' => "{$headline}\n\n{$subtitle}\n\nবাংলাদেশের ক্রিয়েটর, সংবাদমাধ্যম ও প্রতিষ্ঠানের জন্য ATRBD-তে যা থাকছে:\n{$bulletLines}\n\nবিস্তারিত দেখুন ও ফ্রিতে শুরু করুন: {$liUrl}\n\n#ATRBD #Bangladesh #MediaTech #DigitalProductivity #ContentCreation",
            ],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function decodeJsonObject(string $raw): ?array
    {
        $clean = trim($raw);
        $clean = preg_replace('/^```(?:json)?\s*/i', '', $clean) ?? $clean;
        $clean = preg_replace('/\s*```$/', '', $clean) ?? $clean;

        $decoded = json_decode($clean, true);
        if (is_array($decoded)) {
            return $decoded;
        }

        if (preg_match('/\{.*\}/s', $clean, $m)) {
            $nested = json_decode($m[0], true);
            if (is_array($nested)) {
                return $nested;
            }
        }

        return null;
    }
}
