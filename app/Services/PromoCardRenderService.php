<?php

namespace App\Services;

class PromoCardRenderService
{
    public function __construct(private readonly SocialCardRenderService $baseRenderer) {}

    /**
     * Curated visual themes for ATRBD promotional social graphics.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function themes(): array
    {
        return [
            'emerald_pro' => [
                'id' => 'emerald_pro',
                'name_bn' => 'এমারেল্ড ব্র্যান্ড',
                'bg_start' => '#064e3b',
                'bg_end' => '#022c22',
                'accent' => '#34d399',
                'pill_bg' => '#059669',
                'text' => '#ffffff',
                'muted' => '#a7f3d0',
                'card_bg' => '#065f46',
                'cta_bg' => '#10b981',
                'cta_text' => '#022c22',
            ],
            'midnight_gold' => [
                'id' => 'midnight_gold',
                'name_bn' => 'মিডনাইট গোল্ড',
                'bg_start' => '#0f172a',
                'bg_end' => '#1e293b',
                'accent' => '#fbbf24',
                'pill_bg' => '#d97706',
                'text' => '#ffffff',
                'muted' => '#cbd5e1',
                'card_bg' => '#1e293b',
                'cta_bg' => '#fbbf24',
                'cta_text' => '#0f172a',
            ],
            'ocean_modern' => [
                'id' => 'ocean_modern',
                'name_bn' => 'ওশান মডার্ন',
                'bg_start' => '#0c4a6e',
                'bg_end' => '#082f49',
                'accent' => '#38bdf8',
                'pill_bg' => '#0284c7',
                'text' => '#ffffff',
                'muted' => '#bae6fd',
                'card_bg' => '#075985',
                'cta_bg' => '#38bdf8',
                'cta_text' => '#082f49',
            ],
            'sunset_bold' => [
                'id' => 'sunset_bold',
                'name_bn' => 'সানসেট বোল্ড',
                'bg_start' => '#881337',
                'bg_end' => '#4c0519',
                'accent' => '#fb7185',
                'pill_bg' => '#e11d48',
                'text' => '#ffffff',
                'muted' => '#fecdd3',
                'card_bg' => '#9f1239',
                'cta_bg' => '#fbbf24',
                'cta_text' => '#4c0519',
            ],
            'clean_white' => [
                'id' => 'clean_white',
                'name_bn' => 'ক্লিন লাইট (LinkedIn)',
                'bg_start' => '#f0fdf4',
                'bg_end' => '#ffffff',
                'accent' => '#0a6b0a',
                'pill_bg' => '#0a6b0a',
                'text' => '#0f172a',
                'muted' => '#334155',
                'card_bg' => '#e2f8ea',
                'cta_bg' => '#0a6b0a',
                'cta_text' => '#ffffff',
            ],
        ];
    }

    /**
     * Exact canvas dimensions per target platform format.
     *
     * @return array<string, array{w: int, h: int, label: string}>
     */
    public static function formats(): array
    {
        return [
            'facebook' => ['w' => 1080, 'h' => 1080, 'label' => 'Facebook (1080×1080)'],
            'facebook_portrait' => ['w' => 1080, 'h' => 1350, 'label' => 'Facebook Portrait (1080×1350)'],
            'linkedin' => ['w' => 1200, 'h' => 627, 'label' => 'LinkedIn (1200×627)'],
            'youtube' => ['w' => 1280, 'h' => 720, 'label' => 'YouTube Thumbnail (1280×720)'],
            'youtube_shorts' => ['w' => 1080, 'h' => 1920, 'label' => 'YouTube Shorts / Reels (1080×1920)'],
        ];
    }

    /**
     * Render a branded promotional card PNG for the given platform format.
     *
     * @param  array{
     *     badge?: string,
     *     headline: string,
     *     subtitle?: string,
     *     bullets?: list<string>,
     *     cta_text?: string,
     *     display_url?: string,
     *     theme?: string,
     *     format?: string
     * }  $data
     * @return array{ok: bool, url: string|null, path: string|null, format: string, width: int, height: int, error: string|null}
     */
    public function renderPromoCard(array $data): array
    {
        $formats = self::formats();
        $formatKey = isset($formats[$data['format'] ?? '']) ? (string) $data['format'] : 'facebook';
        $dims = $formats[$formatKey];
        $w = $dims['w'];
        $h = $dims['h'];

        if (! $this->baseRenderer->hasGd()) {
            return ['ok' => false, 'url' => null, 'path' => null, 'format' => $formatKey, 'width' => $w, 'height' => $h, 'error' => 'সার্ভারে PHP GD + FreeType চালু নেই।'];
        }

        $boldFont = $this->baseRenderer->boldFontPath();
        $regFont = $this->baseRenderer->regularFontPath();
        if (! $boldFont || ! $regFont) {
            return ['ok' => false, 'url' => null, 'path' => null, 'format' => $formatKey, 'width' => $w, 'height' => $h, 'error' => 'HindSiliguri বাংলা ফন্ট পাওয়া যায়নি।'];
        }

        $allThemes = self::themes();
        $theme = $allThemes[$data['theme'] ?? ''] ?? $allThemes['emerald_pro'];
        $isLandscape = $w > $h;

        $img = imagecreatetruecolor($w, $h);
        imagealphablending($img, true);

        // Smooth diagonal gradient backdrop
        $c1 = $this->hexToRgb($theme['bg_start']);
        $c2 = $this->hexToRgb($theme['bg_end']);
        for ($y = 0; $y < $h; $y++) {
            $t = $y / max(1, $h - 1);
            $r = (int) round($c1[0] + ($c2[0] - $c1[0]) * $t);
            $g = (int) round($c1[1] + ($c2[1] - $c1[1]) * $t);
            $b = (int) round($c1[2] + ($c2[2] - $c1[2]) * $t);
            $lineCol = imagecolorallocate($img, $r, $g, $b);
            imageline($img, 0, $y, $w, $y, $lineCol);
        }

        // Subtle decorative circles
        $accentRgb = $this->hexToRgb($theme['accent']);
        $glow1 = imagecolorallocatealpha($img, $accentRgb[0], $accentRgb[1], $accentRgb[2], 112);
        $glow2 = imagecolorallocatealpha($img, $accentRgb[0], $accentRgb[1], $accentRgb[2], 118);
        imagefilledellipse($img, (int) ($w * 0.92), (int) ($h * 0.12), (int) ($w * 0.55), (int) ($w * 0.55), $glow1);
        imagefilledellipse($img, (int) ($w * 0.08), (int) ($h * 0.92), (int) ($w * 0.45), (int) ($w * 0.45), $glow2);

        $textRgb = $this->hexToRgb($theme['text']);
        $mutedRgb = $this->hexToRgb($theme['muted']);
        $pillRgb = $this->hexToRgb($theme['pill_bg']);
        $cardRgb = $this->hexToRgb($theme['card_bg']);
        $ctaBgRgb = $this->hexToRgb($theme['cta_bg']);
        $ctaTextRgb = $this->hexToRgb($theme['cta_text']);

        $textCol = imagecolorallocate($img, $textRgb[0], $textRgb[1], $textRgb[2]);
        $mutedCol = imagecolorallocate($img, $mutedRgb[0], $mutedRgb[1], $mutedRgb[2]);
        $accentCol = imagecolorallocate($img, $accentRgb[0], $accentRgb[1], $accentRgb[2]);
        $pillBgCol = imagecolorallocate($img, $pillRgb[0], $pillRgb[1], $pillRgb[2]);
        $cardBgCol = imagecolorallocatealpha($img, $cardRgb[0], $cardRgb[1], $cardRgb[2], 50);
        $ctaBgCol = imagecolorallocate($img, $ctaBgRgb[0], $ctaBgRgb[1], $ctaBgRgb[2]);
        $ctaTextCol = imagecolorallocate($img, $ctaTextRgb[0], $ctaTextRgb[1], $ctaTextRgb[2]);
        $whiteCol = imagecolorallocate($img, 255, 255, 255);

        $padX = $isLandscape ? 70 : 72;
        $topY = $isLandscape ? 60 : ($formatKey === 'youtube_shorts' ? 190 : 82);

        // Top ATRBD brand badge + promo tag
        $this->drawFilledRoundedRect($img, $padX, $topY, $padX + 215, $topY + 52, 26, $pillBgCol);
        $this->drawText($img, $isLandscape ? 21 : 22, $padX + 28, $topY + 34, $whiteCol, $boldFont, 'ATRBD.COM');

        $badge = trim((string) ($data['badge'] ?? 'ফ্রি অনলাইন টুল'));
        if ($badge !== '') {
            $badgeText = mb_strimwidth($badge, 0, 28, '');
            $bx = $padX + 235;
            $this->drawFilledRoundedRect($img, $bx, $topY, $bx + 290, $topY + 52, 26, $cardBgCol);
            $this->drawText($img, 18, $bx + 24, $topY + 33, $accentCol, $boldFont, $badgeText);
        }

        // Main headline
        $headlineSize = match ($formatKey) {
            'linkedin' => 42,
            'youtube' => 46,
            'youtube_shorts' => 58,
            default => 52,
        };
        $maxTextW = $isLandscape ? ($w - $padX * 2 - 20) : ($w - $padX * 2);
        $headlineY = $topY + ($isLandscape ? 128 : 155);
        $headlineLines = $this->wrapText((string) $data['headline'], $headlineSize, $boldFont, $maxTextW, $isLandscape ? 2 : 3);
        foreach ($headlineLines as $line) {
            $this->drawText($img, $headlineSize, $padX, $headlineY, $textCol, $boldFont, $line);
            $headlineY += (int) round($headlineSize * 1.42);
        }

        // Accent divider bar
        $divY = $headlineY - 12;
        $this->drawFilledRoundedRect($img, $padX, $divY, $padX + 120, $divY + 8, 4, $accentCol);

        // Subtitle
        $subtitle = trim((string) ($data['subtitle'] ?? ''));
        $cursorY = $divY + ($isLandscape ? 48 : 58);
        if ($subtitle !== '') {
            $subSize = $isLandscape ? 23 : 27;
            $subLines = $this->wrapText($subtitle, $subSize, $regFont, $maxTextW, 2);
            foreach ($subLines as $line) {
                $this->drawText($img, $subSize, $padX, $cursorY, $mutedCol, $regFont, $line);
                $cursorY += (int) round($subSize * 1.5);
            }
        }

        // Up to 3 clean feature bullets inside rounded card
        $bullets = array_values(array_filter(array_map(fn ($b) => trim((string) $b), $data['bullets'] ?? [])));
        $bullets = array_slice($bullets, 0, 3);
        if ($bullets !== []) {
            $bStartY = $cursorY + ($isLandscape ? 14 : 36);
            $rowH = $isLandscape ? 50 : 72;
            $boxH = (count($bullets) * $rowH) + ($isLandscape ? 26 : 38);
            $maxBoxBottom = $h - ($isLandscape ? 125 : ($formatKey === 'youtube_shorts' ? 280 : 175));
            if ($bStartY + $boxH <= $maxBoxBottom) {
                $this->drawFilledRoundedRect($img, $padX, $bStartY, $w - $padX, $bStartY + $boxH, 24, $cardBgCol);
                $by = $bStartY + ($isLandscape ? 46 : 62);
                foreach ($bullets as $bText) {
                    $dotX = $padX + 34;
                    imagefilledellipse($img, $dotX, $by - 9, 14, 14, $accentCol);
                    $this->drawText(
                        $img,
                        $isLandscape ? 21 : 25,
                        $padX + 60,
                        $by,
                        $textCol,
                        $boldFont,
                        mb_strimwidth($bText, 0, 52, '...')
                    );
                    $by += $rowH;
                }
            }
        }

        // Bottom CTA strip
        $ctaY = $h - ($isLandscape ? 105 : ($formatKey === 'youtube_shorts' ? 245 : 145));
        $ctaH = $isLandscape ? 66 : 82;
        $ctaW = $isLandscape ? 360 : 450;
        $this->drawFilledRoundedRect($img, $padX, $ctaY, $padX + $ctaW, $ctaY + $ctaH, (int) ($ctaH / 2), $ctaBgCol);
        $ctaText = mb_strimwidth(trim((string) ($data['cta_text'] ?? 'এখনই ব্যবহার করুন →')), 0, 26, '');
        $this->drawCenteredText($img, $isLandscape ? 22 : 26, $padX + ($ctaW / 2), $ctaY + (int) ($ctaH * 0.64), $ctaTextCol, $boldFont, $ctaText);

        $displayUrl = trim((string) ($data['display_url'] ?? 'atrbd.com'));
        $this->drawTextRight($img, $isLandscape ? 21 : 24, $w - $padX, $ctaY + (int) ($ctaH * 0.64), $mutedCol, $boldFont, $displayUrl);

        $dir = storage_path('app/public/social-cards');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        $filename = 'promo-'.$formatKey.'-'.date('Ymd-His').'-'.bin2hex(random_bytes(3)).'.png';
        $fullPath = $dir.DIRECTORY_SEPARATOR.$filename;
        $saved = imagepng($img, $fullPath, 6);
        imagedestroy($img);

        if (! $saved || ! is_file($fullPath)) {
            return ['ok' => false, 'url' => null, 'path' => null, 'format' => $formatKey, 'width' => $w, 'height' => $h, 'error' => 'প্রমো কার্ড সংরক্ষণ করা যায়নি।'];
        }

        return [
            'ok' => true,
            'url' => '/storage/social-cards/'.$filename,
            'path' => $fullPath,
            'format' => $formatKey,
            'width' => $w,
            'height' => $h,
            'error' => null,
        ];
    }

    /**
     * Render the full platform bundle (Facebook, LinkedIn, YouTube Thumbnail & Shorts).
     *
     * @param  array<string, mixed>  $cardData
     * @return array<string, array<string, mixed>>
     */
    public function renderPromoBundle(array $cardData): array
    {
        $results = [];
        foreach (['facebook', 'linkedin', 'youtube', 'youtube_shorts'] as $format) {
            $results[$format] = $this->renderPromoCard(array_merge($cardData, ['format' => $format]));
        }

        return $results;
    }

    private function shapeBengaliForGd(string $text): string
    {
        $text = preg_replace('/([\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}])*)(\x{09CB})/u', "\u{09C7}$1\u{09BE}", $text) ?? $text;
        $text = preg_replace('/([\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}])*)(\x{09CC})/u', "\u{09C7}$1\u{09D7}", $text) ?? $text;
        $text = preg_replace('/([\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}])*)([\x{09BF}\x{09C7}\x{09C8}])/u', '$2$1', $text) ?? $text;

        return $text;
    }

    /**
     * @return list<string>
     */
    private function wrapText(string $text, float $fontSize, string $fontPath, int $maxWidth, int $maxLines = 3): array
    {
        $words = preg_split('/\s+/u', trim($text)) ?: [];
        $lines = [];
        $current = '';

        foreach ($words as $word) {
            $candidate = $current === '' ? $word : $current.' '.$word;
            $bbox = imagettfbbox($fontSize, 0, $fontPath, $this->shapeBengaliForGd($candidate));
            $width = abs($bbox[2] - $bbox[0]);
            if ($width > $maxWidth && $current !== '') {
                $lines[] = $current;
                $current = $word;
                if (count($lines) >= $maxLines) {
                    return $lines;
                }
            } else {
                $current = $candidate;
            }
        }

        if ($current !== '' && count($lines) < $maxLines) {
            $lines[] = $current;
        }

        return $lines;
    }

    private function drawText(\GdImage $img, float $size, float $x, float $y, int $color, string $font, string $text): void
    {
        imagettftext($img, $size, 0, (int) round($x), (int) round($y), $color, $font, $this->shapeBengaliForGd($text));
    }

    private function drawCenteredText(\GdImage $img, float $size, float $cx, float $y, int $color, string $font, string $text): void
    {
        $shaped = $this->shapeBengaliForGd($text);
        $bbox = imagettfbbox($size, 0, $font, $shaped);
        $width = abs($bbox[2] - $bbox[0]);
        imagettftext($img, $size, 0, (int) round($cx - ($width / 2)), (int) round($y), $color, $font, $shaped);
    }

    private function drawTextRight(\GdImage $img, float $size, float $rx, float $y, int $color, string $font, string $text): void
    {
        $shaped = $this->shapeBengaliForGd($text);
        $bbox = imagettfbbox($size, 0, $font, $shaped);
        $width = abs($bbox[2] - $bbox[0]);
        imagettftext($img, $size, 0, (int) round($rx - $width), (int) round($y), $color, $font, $shaped);
    }

    private function drawFilledRoundedRect(\GdImage $img, int $x1, int $y1, int $x2, int $y2, int $r, int $color): void
    {
        $r = min($r, (int) (($x2 - $x1) / 2), (int) (($y2 - $y1) / 2));
        imagefilledrectangle($img, $x1 + $r, $y1, $x2 - $r, $y2, $color);
        imagefilledrectangle($img, $x1, $y1 + $r, $x2, $y2 - $r, $color);
        imagefilledellipse($img, $x1 + $r, $y1 + $r, $r * 2, $r * 2, $color);
        imagefilledellipse($img, $x2 - $r, $y1 + $r, $r * 2, $r * 2, $color);
        imagefilledellipse($img, $x1 + $r, $y2 - $r, $r * 2, $r * 2, $color);
        imagefilledellipse($img, $x2 - $r, $y2 - $r, $r * 2, $r * 2, $color);
    }

    /**
     * @return array{0: int, 1: int, 2: int}
     */
    private function hexToRgb(string $hex): array
    {
        $hex = ltrim(trim($hex), '#');
        if (strlen($hex) !== 6 || ! ctype_xdigit($hex)) {
            return [6, 78, 59];
        }

        return [
            hexdec(substr($hex, 0, 2)),
            hexdec(substr($hex, 2, 2)),
            hexdec(substr($hex, 4, 2)),
        ];
    }
}
