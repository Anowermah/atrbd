<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class SocialCardRenderService
{
    public function hasGd(): bool
    {
        return extension_loaded('gd') && function_exists('imagecreatetruecolor') && function_exists('imagettftext');
    }

    public function boldFontPath(): ?string
    {
        $path = resource_path('fonts/HindSiliguri-Bold.ttf');

        return is_file($path) ? $path : null;
    }

    public function regularFontPath(): ?string
    {
        $path = resource_path('fonts/HindSiliguri-Regular.ttf');

        return is_file($path) ? $path : $this->boldFontPath();
    }

    /**
     * Safely detect whether ffmpeg binary is available on this host (cPanel / VPS safe).
     */
    public function isFfmpegAvailable(): bool
    {
        if (! function_exists('shell_exec')) {
            return false;
        }
        $disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
        if (in_array('shell_exec', $disabled, true)) {
            return false;
        }

        try {
            $out = @shell_exec('command -v ffmpeg 2>/dev/null');

            return is_string($out) && trim($out) !== '';
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Render a 1080x1080 HD Daily Info Photo Card (Prayer Times, Weather, Dates, History).
     *
     * @param  array<string, mixed>  $bundle
     * @param  list<string>  $modules
     * @return array{ok: bool, url: string|null, path: string|null, error: string|null}
     */
    public function renderDailyCard(
        array $bundle,
        string $brandName = 'ATRBD',
        string $themeHex = '#0a6b0a',
        array $modules = ['prayer', 'weather', 'date', 'history']
    ): array {
        if (! $this->hasGd() || ! $this->boldFontPath()) {
            return ['ok' => false, 'url' => null, 'path' => null, 'error' => 'সার্ভারে PHP GD বা বাংলা ফন্ট পাওয়া যায়নি।'];
        }

        $w = 1080;
        $h = 1080;
        $img = imagecreatetruecolor($w, $h);
        imagealphablending($img, true);
        imagesavealpha($img, true);

        [$r, $g, $b] = $this->hexToRgb($themeHex);
        $darkR = max(8, (int) round($r * 0.28));
        $darkG = max(14, (int) round($g * 0.28));
        $darkB = max(12, (int) round($b * 0.28));

        // Vertical gradient background
        for ($y = 0; $y < $h; $y++) {
            $t = $y / $h;
            $cr = (int) round($r * (1 - $t * 0.72) + $darkR * ($t * 0.72));
            $cg = (int) round($g * (1 - $t * 0.72) + $darkG * ($t * 0.72));
            $cb = (int) round($b * (1 - $t * 0.72) + $darkB * ($t * 0.72));
            $lineCol = imagecolorallocate($img, $cr, $cg, $cb);
            imageline($img, 0, $y, $w, $y, $lineCol);
        }

        $white = imagecolorallocate($img, 255, 255, 255);
        $softWhite = imagecolorallocate($img, 226, 240, 232);
        $gold = imagecolorallocate($img, 253, 224, 71);
        $panelBg = imagecolorallocatealpha($img, 255, 255, 255, 112);
        $panelBorder = imagecolorallocatealpha($img, 255, 255, 255, 92);
        $darkChip = imagecolorallocatealpha($img, 0, 0, 0, 75);

        $bold = $this->boldFontPath();
        $reg = $this->regularFontPath();

        // Top Brand Pill & District Header
        $districtBn = (string) ($bundle['district']['name_bn'] ?? 'ঢাকা');
        $this->drawFilledRoundedRect($img, 60, 54, $w - 60, 152, 26, $darkChip);
        $this->drawText($img, 28, 96, 116, $gold, $bold, $brandName);
        $this->drawTextRight($img, 26, $w - 96, 116, $white, $bold, "জেলা: {$districtBn}");

        // Main Title
        $this->drawCenteredText($img, 42, $w / 2, 224, $white, $bold, "আজকের ডেইলি আপডেট — {$districtBn}");

        $cursorY = 266;

        // Date Strip
        if (in_array('date', $modules, true) && ! empty($bundle['dates'])) {
            $d = $bundle['dates'];
            $dateParts = array_filter([
                $d['english_bn'] ?? null,
                $d['bangla'] ?? null,
                $d['hijri'] ?? null,
            ]);
            if (! empty($dateParts)) {
                $this->drawFilledRoundedRect($img, 60, $cursorY, $w - 60, $cursorY + 96, 22, $panelBg);
                imagerectangle($img, 60, $cursorY, $w - 60, $cursorY + 96, $panelBorder);
                $this->drawCenteredText($img, 22, $w / 2, $cursorY + 38, $gold, $bold, 'আজকের তারিখ');
                $this->drawCenteredText($img, 22, $w / 2, $cursorY + 76, $white, $reg, implode('  •  ', $dateParts));
                $cursorY += 120;
            }
        }

        // Prayer Times Grid (5 Waqt + Sehri/Iftar)
        if (in_array('prayer', $modules, true) && ! empty($bundle['prayerTimes'])) {
            $p = $bundle['prayerTimes'];
            $boxH = 265;
            $this->drawFilledRoundedRect($img, 60, $cursorY, $w - 60, $cursorY + $boxH, 26, $panelBg);
            $this->drawText($img, 26, 94, $cursorY + 46, $gold, $bold, "নামাজের সময়সূচি ({$districtBn})");

            $waqts = [
                ['ফজর', (string) ($p['fajr'] ?? '—')],
                ['যোহর', (string) ($p['dhuhr'] ?? '—')],
                ['আসর', (string) ($p['asr'] ?? '—')],
                ['মাগরিব', (string) ($p['maghrib'] ?? '—')],
                ['ইশা', (string) ($p['isha'] ?? '—')],
            ];

            $colW = (int) (($w - 168) / 5);
            foreach ($waqts as $idx => [$label, $time]) {
                $x1 = 84 + $idx * $colW;
                $x2 = $x1 + $colW - 14;
                $this->drawFilledRoundedRect($img, $x1, $cursorY + 72, $x2, $cursorY + 186, 18, $darkChip);
                $cx = ($x1 + $x2) / 2;
                $this->drawCenteredText($img, 21, $cx, $cursorY + 114, $softWhite, $bold, $label);
                $this->drawCenteredText($img, 23, $cx, $cursorY + 158, $white, $bold, $time);
            }

            $sehri = (string) ($p['sehri_end'] ?? $p['sehri'] ?? '');
            $iftar = (string) ($p['iftar'] ?? '');
            if ($sehri !== '' && $iftar !== '') {
                $this->drawCenteredText($img, 22, $w / 2, $cursorY + 236, $gold, $bold, "সাহরি শেষ: {$sehri}   |   ইফতার: {$iftar}");
            }
            $cursorY += $boxH + 24;
        }

        // Weather Card
        if (in_array('weather', $modules, true) && ! empty($bundle['weather'])) {
            $wt = $bundle['weather'];
            $temp = (string) ($wt['temp_bn'] ?? (($wt['temp_c'] ?? '28').'°C'));
            $cond = (string) ($wt['condition_bn'] ?? 'স্বাভাবিক');
            $hum = (string) ($wt['humidity_bn'] ?? (($wt['humidity'] ?? '65').'%'));
            $this->drawFilledRoundedRect($img, 60, $cursorY, $w - 60, $cursorY + 112, 22, $panelBg);
            $this->drawText($img, 24, 94, $cursorY + 46, $gold, $bold, "আজকের আবহাওয়া ({$districtBn})");
            $this->drawText($img, 24, 94, $cursorY + 86, $white, $reg, "তাপমাত্রা: {$temp}  •  অবস্থা: {$cond}  •  আর্দ্রতা: {$hum}");
            $cursorY += 134;
        }

        // History Box (fit in remaining space)
        if (in_array('history', $modules, true) && ! empty($bundle['history']) && $cursorY < 870) {
            $hist = is_array($bundle['history']) ? $bundle['history'] : [];
            $firstEvent = isset($hist['text']) || isset($hist['year']) ? $hist : ($hist[0] ?? null);
            $histText = is_array($firstEvent)
                ? trim((string) (($firstEvent['year'] ?? '').' — '.($firstEvent['text'] ?? $firstEvent['event_bn'] ?? $firstEvent['event'] ?? '')))
                : (string) ($firstEvent ?? '');
            if ($histText !== '' && $histText !== '—') {
                $boxBottom = min(960, $cursorY + 132);
                $this->drawFilledRoundedRect($img, 60, $cursorY, $w - 60, $boxBottom, 22, $darkChip);
                $this->drawText($img, 22, 94, $cursorY + 42, $gold, $bold, 'ইতিহাসের আজকের দিনে');
                $lines = $this->wrapText($histText, 21, $reg, $w - 190, 2);
                foreach ($lines as $i => $line) {
                    $this->drawText($img, 21, 94, $cursorY + 78 + ($i * 32), $softWhite, $reg, $line);
                }
            }
        }

        // Footer Bar
        $this->drawFilledRoundedRect($img, 60, $h - 92, $w - 60, $h - 32, 18, $darkChip);
        $this->drawCenteredText($img, 20, $w / 2, $h - 54, $softWhite, $bold, "{$brandName}  •  atrbd.com");

        return $this->saveCardPng($img, 'daily-card');
    }

    /**
     * Render a 1080x1080 HD AI Quote / Islamic / Motivational Poster Card.
     *
     * @return array{ok: bool, url: string|null, path: string|null, error: string|null}
     */
    public function renderQuoteCard(
        string $headline,
        string $body,
        string $categoryLabel = 'আজকের বাণী',
        string $brandName = 'ATRBD',
        string $themeHex = '#0a6b0a'
    ): array {
        if (! $this->hasGd() || ! $this->boldFontPath()) {
            return ['ok' => false, 'url' => null, 'path' => null, 'error' => 'সার্ভারে PHP GD বা বাংলা ফন্ট পাওয়া যায়নি।'];
        }

        $w = 1080;
        $h = 1080;
        $img = imagecreatetruecolor($w, $h);
        imagealphablending($img, true);
        imagesavealpha($img, true);

        [$r, $g, $b] = $this->hexToRgb($themeHex);
        $darkR = max(10, (int) round($r * 0.22));
        $darkG = max(16, (int) round($g * 0.22));
        $darkB = max(14, (int) round($b * 0.22));

        for ($y = 0; $y < $h; $y++) {
            $t = $y / $h;
            $cr = (int) round($r * (1 - $t * 0.78) + $darkR * ($t * 0.78));
            $cg = (int) round($g * (1 - $t * 0.78) + $darkG * ($t * 0.78));
            $cb = (int) round($b * (1 - $t * 0.78) + $darkB * ($t * 0.78));
            imageline($img, 0, $y, $w, $y, imagecolorallocate($img, $cr, $cg, $cb));
        }

        $white = imagecolorallocate($img, 255, 255, 255);
        $softWhite = imagecolorallocate($img, 232, 245, 237);
        $gold = imagecolorallocate($img, 253, 224, 71);
        $glass = imagecolorallocatealpha($img, 255, 255, 255, 114);
        $darkPill = imagecolorallocatealpha($img, 0, 0, 0, 72);
        $accentGlow = imagecolorallocatealpha($img, 255, 255, 255, 116);

        // Decorative Corner Glows
        imagefilledellipse($img, 140, 140, 420, 420, $accentGlow);
        imagefilledellipse($img, $w - 140, $h - 140, 460, 460, $accentGlow);

        $bold = $this->boldFontPath();
        $reg = $this->regularFontPath();

        // Inner Card Frame
        $this->drawFilledRoundedRect($img, 76, 84, $w - 76, $h - 116, 36, $glass);

        // Category Badge
        $this->drawFilledRoundedRect($img, 310, 128, $w - 310, 194, 33, $darkPill);
        $this->drawCenteredText($img, 25, $w / 2, 171, $gold, $bold, $categoryLabel);

        // Decorative Quote Accent Line
        imagefilledrectangle($img, 460, 234, $w - 460, 242, $gold);

        // Main Headline (centered, wrapped up to 4 lines)
        $headLines = $this->wrapText($headline, 44, $bold, $w - 240, 4);
        $startY = 335;
        foreach ($headLines as $i => $line) {
            $this->drawCenteredText($img, 44, $w / 2, $startY + ($i * 72), $white, $bold, $line);
        }

        // Body Paragraph
        $bodyY = $startY + (count($headLines) * 72) + 46;
        if (trim($body) !== '' && $bodyY < 840) {
            $bodyLines = $this->wrapText($body, 28, $reg, $w - 260, 5);
            foreach ($bodyLines as $i => $line) {
                $this->drawCenteredText($img, 28, $w / 2, $bodyY + ($i * 48), $softWhite, $reg, $line);
            }
        }

        // Footer Branding
        $this->drawFilledRoundedRect($img, 180, $h - 94, $w - 180, $h - 34, 22, $darkPill);
        $this->drawCenteredText($img, 22, $w / 2, $h - 55, $gold, $bold, "{$brandName}  •  atrbd.com");

        return $this->saveCardPng($img, 'ai-quote');
    }

    /**
     * Render a 1080x1080 Branded News Photo Card from an article headline + optional image URL.
     *
     * @return array{ok: bool, url: string|null, path: string|null, error: string|null}
     */
    public function renderNewsCard(
        string $headline,
        ?string $remoteImageUrl = null,
        string $brandName = 'ATRBD News',
        string $themeHex = '#b91c1c',
        ?string $dateLabel = null
    ): array {
        if (! $this->hasGd() || ! $this->boldFontPath()) {
            return ['ok' => false, 'url' => null, 'path' => null, 'error' => 'সার্ভারে PHP GD বা বাংলা ফন্ট পাওয়া যায়নি।'];
        }

        $w = 1080;
        $h = 1080;
        $img = imagecreatetruecolor($w, $h);
        imagealphablending($img, true);
        imagesavealpha($img, true);

        [$r, $g, $b] = $this->hexToRgb($themeHex);
        $bgDark = imagecolorallocate($img, 15, 23, 42);
        imagefill($img, 0, 0, $bgDark);

        // Fetch & cover-crop article photo onto top 65% (SSRF-safe public URL check)
        $photoHeight = 680;
        $drawnPhoto = false;
        if ($remoteImageUrl && app(NewsArticleExtractorService::class)->isPublicHttpUrl($remoteImageUrl)) {
            try {
                $resp = Http::withOptions(['allow_redirects' => false, 'force_ip_resolve' => 'v4'])
                    ->withHeaders(['User-Agent' => 'ATRBDBot/1.0'])
                    ->timeout(10)
                    ->get($remoteImageUrl);
                if ($resp->successful() && strlen($resp->body()) > 512) {
                    $src = @imagecreatefromstring($resp->body());
                    if ($src) {
                        $sw = imagesx($src);
                        $sh = imagesy($src);
                        if ($sw > 0 && $sh > 0) {
                            $targetRatio = $w / $photoHeight;
                            $srcRatio = $sw / $sh;
                            if ($srcRatio > $targetRatio) {
                                $cropH = $sh;
                                $cropW = (int) round($sh * $targetRatio);
                                $sx = (int) round(($sw - $cropW) / 2);
                                $sy = 0;
                            } else {
                                $cropW = $sw;
                                $cropH = (int) round($sw / $targetRatio);
                                $sx = 0;
                                $sy = (int) round(($sh - $cropH) / 2);
                            }
                            imagecopyresampled($img, $src, 0, 0, $sx, $sy, $w, $photoHeight, $cropW, $cropH);
                            $drawnPhoto = true;
                        }
                        imagedestroy($src);
                    }
                }
            } catch (\Throwable) {
            }
        }

        if (! $drawnPhoto) {
            for ($y = 0; $y < $photoHeight; $y++) {
                $t = $y / $photoHeight;
                $c = imagecolorallocate($img, (int) round($r * (1 - $t * 0.5)), (int) round($g * (1 - $t * 0.5)), (int) round($b * (1 - $t * 0.5)));
                imageline($img, 0, $y, $w, $y, $c);
            }
        }

        // Smooth dark fade from y=460..700
        for ($y = 460; $y <= 700; $y++) {
            $alpha = (int) round(127 * (1 - (($y - 460) / 240)));
            $fade = imagecolorallocatealpha($img, 15, 23, 42, max(0, min(127, $alpha)));
            imageline($img, 0, $y, $w, $y, $fade);
        }

        $brandCol = imagecolorallocate($img, $r, $g, $b);
        $white = imagecolorallocate($img, 255, 255, 255);
        $gold = imagecolorallocate($img, 253, 224, 71);
        $slate = imagecolorallocate($img, 203, 213, 225);
        $darkBadge = imagecolorallocatealpha($img, 0, 0, 0, 48);

        $bold = $this->boldFontPath();
        $reg = $this->regularFontPath();

        // Top Bar Accent & Brand Chip
        imagefilledrectangle($img, 0, 0, $w, 16, $brandCol);
        $this->drawFilledRoundedRect($img, 44, 42, 420, 108, 22, $brandCol);
        $this->drawText($img, 24, 72, 85, $white, $bold, $brandName);

        if ($dateLabel) {
            $this->drawFilledRoundedRect($img, $w - 360, 42, $w - 44, 108, 22, $darkBadge);
            $this->drawTextRight($img, 20, $w - 70, 84, $white, $reg, $dateLabel);
        }

        // Breaking Pill above Headline
        $this->drawFilledRoundedRect($img, 54, 622, 290, 676, 16, $brandCol);
        $this->drawText($img, 22, 82, 658, $white, $bold, 'ব্রেকিং আপডেট');

        // Headline (up to 4 lines)
        $lines = $this->wrapText($headline, 38, $bold, $w - 116, 4);
        foreach ($lines as $i => $line) {
            $this->drawText($img, 38, 58, 742 + ($i * 62), $white, $bold, $line);
        }

        // Bottom Footer Bar
        imagefilledrectangle($img, 0, $h - 76, $w, $h, $brandCol);
        $this->drawText($img, 22, 58, $h - 30, $gold, $bold, 'বিস্তারিত পড়ুন কমেন্টে থাকা লিংকে');
        $this->drawTextRight($img, 22, $w - 58, $h - 30, $slate, $bold, 'atrbd.com');

        return $this->saveCardPng($img, 'news-card');
    }

    /**
     * Render a 1080x1080 HD Photocard for Telegram / WhatsApp Bots with 4 crisp selectable styles
     * ('breaking', 'classic', 'dark', 'quote') and support for either a remote URL or local uploaded image path.
     *
     * @return array{ok: bool, url: string|null, path: string|null, error: string|null}
     */
    public function renderBotPhotocard(
        string $headline,
        ?string $imageUrlOrLocalPath = null,
        string $style = 'breaking',
        string $brandName = 'ATRBD News',
        string $themeHex = '#b91c1c',
        ?string $dateLabel = null,
        string $subtext = ''
    ): array {
        $style = in_array($style, ['breaking', 'classic', 'dark', 'quote'], true) ? $style : 'breaking';
        $dateLabel = $dateLabel ?: now('Asia/Dhaka')->format('d M Y');

        if ($style === 'quote') {
            return $this->renderQuoteCard(
                $headline,
                $subtext,
                'উক্তি ও বিশেষ আপডেট',
                $brandName,
                $themeHex
            );
        }

        if (! $this->hasGd() || ! $this->boldFontPath()) {
            return ['ok' => false, 'url' => null, 'path' => null, 'error' => 'সার্ভারে PHP GD বা বাংলা ফন্ট পাওয়া যায়নি।'];
        }

        $w = 1080;
        $h = 1080;
        $img = imagecreatetruecolor($w, $h);
        imagealphablending($img, true);
        imagesavealpha($img, true);

        [$r, $g, $b] = $this->hexToRgb($themeHex);
        $isClassic = $style === 'classic';
        $isDark = $style === 'dark';

        $bgColor = $isClassic
            ? imagecolorallocate($img, 248, 250, 252)
            : ($isDark ? imagecolorallocate($img, 9, 13, 24) : imagecolorallocate($img, 15, 23, 42));
        imagefill($img, 0, 0, $bgColor);

        $photoY = $isClassic ? 124 : 0;
        $photoHeight = $isClassic ? 540 : 680;
        $photoX = $isClassic ? 44 : 0;
        $photoW = $isClassic ? ($w - 88) : $w;
        $drawnPhoto = false;

        $rawBytes = null;
        if ($imageUrlOrLocalPath) {
            if (is_file($imageUrlOrLocalPath) && is_readable($imageUrlOrLocalPath)) {
                $rawBytes = @file_get_contents($imageUrlOrLocalPath) ?: null;
            } elseif (app(NewsArticleExtractorService::class)->isPublicHttpUrl($imageUrlOrLocalPath)) {
                try {
                    $resp = Http::withOptions(['allow_redirects' => false, 'force_ip_resolve' => 'v4'])
                        ->withHeaders(['User-Agent' => 'ATRBDBot/1.0'])
                        ->timeout(10)
                        ->get($imageUrlOrLocalPath);
                    if ($resp->successful() && strlen($resp->body()) > 512) {
                        $rawBytes = $resp->body();
                    }
                } catch (\Throwable) {
                }
            }
        }

        if (is_string($rawBytes) && strlen($rawBytes) > 256) {
            $src = @imagecreatefromstring($rawBytes);
            if ($src) {
                $sw = imagesx($src);
                $sh = imagesy($src);
                if ($sw > 0 && $sh > 0) {
                    $targetRatio = $photoW / $photoHeight;
                    $srcRatio = $sw / $sh;
                    if ($srcRatio > $targetRatio) {
                        $cropH = $sh;
                        $cropW = (int) round($sh * $targetRatio);
                        $sx = (int) round(($sw - $cropW) / 2);
                        $sy = 0;
                    } else {
                        $cropW = $sw;
                        $cropH = (int) round($sw / $targetRatio);
                        $sx = 0;
                        $sy = (int) round(($sh - $cropH) / 2);
                    }
                    imagecopyresampled($img, $src, $photoX, $photoY, $sx, $sy, $photoW, $photoHeight, $cropW, $cropH);
                    $drawnPhoto = true;
                }
                imagedestroy($src);
            }
        }

        if (! $drawnPhoto) {
            for ($y = $photoY; $y < $photoY + $photoHeight; $y++) {
                $t = ($y - $photoY) / max(1, $photoHeight);
                $c = imagecolorallocate(
                    $img,
                    max(0, min(255, (int) round($r * (1 - $t * 0.55)))),
                    max(0, min(255, (int) round($g * (1 - $t * 0.55)))),
                    max(0, min(255, (int) round($b * (1 - $t * 0.55))))
                );
                imageline($img, $photoX, $y, $photoX + $photoW, $y, $c);
            }
        }

        $brandCol = imagecolorallocate($img, $r, $g, $b);
        $white = imagecolorallocate($img, 255, 255, 255);
        $darkInk = imagecolorallocate($img, 15, 23, 42);
        $gold = imagecolorallocate($img, 250, 204, 21);
        $slate = imagecolorallocate($img, 203, 213, 225);
        $darkBadge = imagecolorallocatealpha($img, 0, 0, 0, 46);
        $bold = $this->boldFontPath();
        $reg = $this->regularFontPath();

        if ($isClassic) {
            // Classic Newspaper Header Bar
            imagefilledrectangle($img, 0, 0, $w, 102, $brandCol);
            $this->drawText($img, 28, 48, 66, $white, $bold, $brandName);
            $this->drawTextRight($img, 21, $w - 48, 64, $gold, $bold, $dateLabel);

            // Headline on crisp white canvas below photo
            $this->drawFilledRoundedRect($img, 48, 692, 260, 738, 14, $brandCol);
            $this->drawText($img, 20, 72, 724, $white, $bold, 'সংবাদ আপডেট');

            $lines = $this->wrapText($headline, 36, $bold, $w - 104, 4);
            foreach ($lines as $i => $line) {
                $this->drawText($img, 36, 52, 796 + ($i * 56), $darkInk, $bold, $line);
            }

            imagefilledrectangle($img, 0, $h - 68, $w, $h, $darkInk);
            $this->drawText($img, 20, 52, $h - 26, $gold, $bold, 'বিস্তারিত পড়ুন কমেন্টে থাকা লিংকে');
            $this->drawTextRight($img, 20, $w - 52, $h - 26, $white, $bold, 'atrbd.com');

            return $this->saveCardPng($img, 'bot-classic');
        }

        // Smooth dark gradient overlay for Breaking / Dark Editorial
        $fadeRgb = $isDark ? [9, 13, 24] : [15, 23, 42];
        for ($y = 450; $y <= 700; $y++) {
            $alpha = (int) round(127 * (1 - (($y - 450) / 250)));
            $fade = imagecolorallocatealpha($img, $fadeRgb[0], $fadeRgb[1], $fadeRgb[2], max(0, min(127, $alpha)));
            imageline($img, 0, $y, $w, $y, $fade);
        }

        $accentCol = $isDark ? $gold : $brandCol;
        imagefilledrectangle($img, 0, 0, $w, 14, $accentCol);

        $pillBg = $isDark ? $darkBadge : $brandCol;
        $this->drawFilledRoundedRect($img, 44, 42, 430, 108, 22, $pillBg);
        $this->drawText($img, 24, 72, 85, $isDark ? $gold : $white, $bold, $brandName);

        $this->drawFilledRoundedRect($img, $w - 350, 42, $w - 44, 108, 22, $darkBadge);
        $this->drawTextRight($img, 20, $w - 70, 84, $white, $reg, $dateLabel);

        // Tag pill
        $tagText = $isDark ? 'বিশেষ প্রতিবেদন' : 'ব্রেকিং নিউজ';
        $this->drawFilledRoundedRect($img, 54, 616, 300, 670, 16, $accentCol);
        $this->drawText($img, 22, 82, 652, $isDark ? $darkInk : $white, $bold, $tagText);

        $lines = $this->wrapText($headline, 38, $bold, $w - 116, 4);
        foreach ($lines as $i => $line) {
            $this->drawText($img, 38, 58, 738 + ($i * 62), $white, $bold, $line);
        }

        imagefilledrectangle($img, 0, $h - 76, $w, $h, $isDark ? imagecolorallocate($img, 18, 26, 46) : $brandCol);
        $this->drawText($img, 22, 58, $h - 30, $gold, $bold, 'বিস্তারিত পড়ুন কমেন্টে থাকা লিংকে');
        $this->drawTextRight($img, 22, $w - 58, $h - 30, $slate, $bold, 'atrbd.com');

        return $this->saveCardPng($img, "bot-{$style}");
    }

    /**
     * Wrap a 1080x1080 PNG card into a 1080x1920 vertical H.264/AAC MP4 Reel using FFmpeg (with optional AI TTS audio & smooth zoompan).
     *
     * @return array{ok: bool, ffmpeg_available: bool, has_audio: bool, url: string|null, path: string|null, error: string|null}
     */
    public function renderReelFromCard(
        string $cardAbsolutePath,
        int $durationSec = 10,
        ?string $voiceoverAbsolutePath = null,
        bool $animateZoom = true
    ): array {
        if (! $this->isFfmpegAvailable()) {
            return [
                'ok' => false,
                'ffmpeg_available' => false,
                'has_audio' => false,
                'url' => null,
                'path' => null,
                'error' => 'সার্ভারে FFmpeg ইনস্টল না থাকায় ফটোকার্ড হিসেবে পোস্ট করা হবে।',
            ];
        }

        if (! is_file($cardAbsolutePath)) {
            return [
                'ok' => false,
                'ffmpeg_available' => true,
                'has_audio' => false,
                'url' => null,
                'path' => null,
                'error' => 'কার্ড ইমেজ পাওয়া যায়নি।',
            ];
        }

        $dir = storage_path('app/public/social-reels');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        $filename = 'reel-'.date('Ymd-His').'-'.bin2hex(random_bytes(3)).'.mp4';
        $outputPath = $dir.DIRECTORY_SEPARATOR.$filename;
        $duration = max(5, min(30, $durationSec));
        $frames = $duration * 30;
        $hasVoice = is_string($voiceoverAbsolutePath) && $voiceoverAbsolutePath !== '' && is_file($voiceoverAbsolutePath);

        // 1080x1920 vertical reel: blurred backdrop + sharp centered card with gentle Ken Burns zoom
        $fgFilter = $animateZoom
            ? "scale=1020:1020:force_original_aspect_ratio=decrease,zoompan=z='min(zoom+0.0007,1.08)':d={$frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1020x1020:fps=30"
            : 'scale=1020:1020:force_original_aspect_ratio=decrease';

        $filter = 'split[bg][fg];'
            .'[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=28:5[bgb];'
            ."[fg]{$fgFilter}[fgs];"
            .'[bgb][fgs]overlay=(W-w)/2:(H-h)/2,format=yuv420p';

        $audioInput = $hasVoice
            ? sprintf('-i %s', escapeshellarg($voiceoverAbsolutePath))
            : '-f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100';

        $cmd = sprintf(
            'ffmpeg -y -loop 1 -i %s %s -t %d -vf %s -c:v libx264 -preset veryfast -r 30 -pix_fmt yuv420p -c:a aac -shortest -movflags +faststart %s 2>&1',
            escapeshellarg($cardAbsolutePath),
            $audioInput,
            $duration,
            escapeshellarg($filter),
            escapeshellarg($outputPath)
        );

        try {
            @shell_exec($cmd);
            if (is_file($outputPath) && filesize($outputPath) > 4096) {
                return [
                    'ok' => true,
                    'ffmpeg_available' => true,
                    'has_audio' => $hasVoice,
                    'url' => '/storage/social-reels/'.$filename,
                    'path' => $outputPath,
                    'error' => null,
                ];
            }

            return [
                'ok' => false,
                'ffmpeg_available' => true,
                'has_audio' => false,
                'url' => null,
                'path' => null,
                'error' => 'FFmpeg ভিডিও রেন্ডার করতে পারেনি।',
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'ffmpeg_available' => true,
                'has_audio' => false,
                'url' => null,
                'path' => null,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Save GD image to storage/app/public/social-cards and return public URL + absolute path.
     *
     * @return array{ok: bool, url: string|null, path: string|null, error: string|null}
     */
    private function saveCardPng(\GdImage $img, string $prefix): array
    {
        $dir = storage_path('app/public/social-cards');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        $filename = $prefix.'-'.date('Ymd-His').'-'.bin2hex(random_bytes(3)).'.png';
        $fullPath = $dir.DIRECTORY_SEPARATOR.$filename;
        $saved = imagepng($img, $fullPath, 6);
        imagedestroy($img);

        if (! $saved || ! is_file($fullPath)) {
            return ['ok' => false, 'url' => null, 'path' => null, 'error' => 'কার্ড PNG সংরক্ষণ ব্যর্থ হয়েছে।'];
        }

        return [
            'ok' => true,
            'url' => '/storage/social-cards/'.$filename,
            'path' => $fullPath,
            'error' => null,
        ];
    }

    /**
     * Reorder Bengali pre-base vowel signs (ি, ে, ৈ, ো, ৌ) so PHP GD FreeType renders clean readable Bangla.
     */
    private function shapeBengaliForGd(string $text): string
    {
        // Split compound two-part vowels first: ো -> ে + া, ৌ -> ে + ৗ
        $text = preg_replace('/([\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}])*)(\x{09CB})/u', "\u{09C7}$1\u{09BE}", $text) ?? $text;
        $text = preg_replace('/([\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}])*)(\x{09CC})/u', "\u{09C7}$1\u{09D7}", $text) ?? $text;
        // Move pre-base vowels (ি, ে, ৈ) visually before the consonant cluster
        $text = preg_replace('/([\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}])*)([\x{09BF}\x{09C7}\x{09C8}])/u', '$2$1', $text) ?? $text;

        return $text;
    }

    /**
     * @return list<string>
     */
    private function wrapText(string $text, float $fontSize, string $fontPath, int $maxWidth, int $maxLines = 4): array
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
            return [10, 107, 10];
        }

        return [
            hexdec(substr($hex, 0, 2)),
            hexdec(substr($hex, 2, 2)),
            hexdec(substr($hex, 4, 2)),
        ];
    }
}
