<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\RedirectResponse;

class MediaThumbnailController extends Controller
{
    private const ALLOWED_DIRS = ['frames', 'supporters', 'advertisements', 'resources'];

    private const ALLOWED_WIDTHS = [240, 360, 480, 640];

    /**
     * Resolve a fast WebP thumbnail URL for a local /storage/* asset.
     * Returns direct static /storage/thumbs/{key}.webp when already cached (zero PHP overhead!),
     * otherwise returns /media/thumb?src=...&w=... to generate & cache it once.
     */
    public static function url(?string $rawUrl, int $width = 480): ?string
    {
        if (! $rawUrl || trim($rawUrl) === '') {
            return $rawUrl;
        }

        $clean = trim($rawUrl);
        if (str_starts_with($clean, 'http://') || str_starts_with($clean, 'https://')) {
            return $clean;
        }

        $normalized = str_starts_with($clean, '/') ? $clean : '/'.$clean;
        if (! str_starts_with($normalized, '/storage/')) {
            return $normalized;
        }

        $rel = ltrim(substr($normalized, strlen('/storage/')), '/');
        if ($rel === '' || str_contains($rel, '..')) {
            return $normalized;
        }

        $folder = explode('/', $rel)[0] ?? '';
        $ext = strtolower(pathinfo($rel, PATHINFO_EXTENSION));
        if (! in_array($folder, self::ALLOWED_DIRS, true) || ! in_array($ext, ['png', 'jpg', 'jpeg', 'webp'], true)) {
            return $normalized;
        }

        $w = self::normalizeWidth($width);
        $sourcePath = self::findSourceFile($rel);
        if (! $sourcePath) {
            return $normalized;
        }

        // Skip tiny images (< 60 KB) — already super fast!
        $size = (int) (@filesize($sourcePath) ?: 0);
        if ($size > 0 && $size < 61440) {
            return $normalized;
        }

        $mtime = (int) (@filemtime($sourcePath) ?: 0);
        $cacheKey = md5($rel.'|'.$w.'|'.$mtime).'.webp';
        $pubThumb = public_path('storage/thumbs/'.$cacheKey);
        $storageThumb = storage_path('app/public/thumbs/'.$cacheKey);

        if (is_file($pubThumb) || is_file($storageThumb)) {
            return '/storage/thumbs/'.$cacheKey;
        }

        return '/media/thumb?src='.urlencode($normalized).'&w='.$w;
    }

    /**
     * Generate (once) and serve a cached WebP thumbnail for any allowed local /storage/* image.
     */
    public function show(Request $request): BinaryFileResponse|RedirectResponse
    {
        $rawSrc = trim((string) $request->query('src', ''));
        $w = self::normalizeWidth((int) $request->query('w', 480));

        if (! str_starts_with($rawSrc, '/storage/')) {
            abort(404);
        }

        $rel = ltrim(substr($rawSrc, strlen('/storage/')), '/');
        if ($rel === '' || str_contains($rel, '..') || str_contains($rel, "\0")) {
            abort(404);
        }

        $folder = explode('/', $rel)[0] ?? '';
        $ext = strtolower(pathinfo($rel, PATHINFO_EXTENSION));
        if (! in_array($folder, self::ALLOWED_DIRS, true) || ! in_array($ext, ['png', 'jpg', 'jpeg', 'webp'], true)) {
            abort(404);
        }

        $sourcePath = self::findSourceFile($rel);
        if (! $sourcePath) {
            abort(404);
        }

        $mtime = (int) (@filemtime($sourcePath) ?: 0);
        $cacheKey = md5($rel.'|'.$w.'|'.$mtime).'.webp';
        $storageDir = storage_path('app/public/thumbs');
        $pubDir = public_path('storage/thumbs');
        $storageThumb = $storageDir.DIRECTORY_SEPARATOR.$cacheKey;
        $pubThumb = $pubDir.DIRECTORY_SEPARATOR.$cacheKey;

        if (! is_file($storageThumb) && ! is_file($pubThumb)) {
            $generated = self::generateWebp($sourcePath, $storageDir, $pubDir, $cacheKey, $w);
            if (! $generated) {
                return response()->file($sourcePath, [
                    'Cache-Control' => 'public, max-age=604800',
                ]);
            }
        }

        $servePath = is_file($pubThumb) ? $pubThumb : $storageThumb;

        return response()->file($servePath, [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'public, max-age=2592000, immutable',
        ]);
    }

    /**
     * Generate a resized transparency-preserving WebP thumbnail without modifying the original HD file.
     */
    public static function generateWebp(string $sourcePath, string $storageDir, string $pubDir, string $cacheKey, int $maxWidth): bool
    {
        if (! function_exists('imagecreatetruecolor') || ! function_exists('imagewebp')) {
            return false;
        }

        $info = @getimagesize($sourcePath);
        if (! is_array($info) || empty($info[0]) || empty($info[1])) {
            return false;
        }

        $sw = (int) $info[0];
        $sh = (int) $info[1];
        $mime = (string) ($info['mime'] ?? '');

        // Guard against OOM on massive uploaded PNGs (e.g., 8192x8192 print-res frames!)
        $pixels = $sw * $sh;
        if (PHP_SAPI !== 'cli' && $pixels > 20000000) {
            return false;
        }
        $neededBytes = ($pixels * 8) + (32 * 1048576);
        $currentLimit = self::parseIniBytes((string) ini_get('memory_limit'));
        if ($currentLimit > 0 && $neededBytes > $currentLimit) {
            $maxRaise = PHP_SAPI === 'cli' ? 1073741824 : 268435456;
            if ($neededBytes <= $maxRaise) {
                @ini_set('memory_limit', (string) ceil($neededBytes / 1048576).'M');
                $currentLimit = self::parseIniBytes((string) ini_get('memory_limit'));
            }
            if ($currentLimit > 0 && $neededBytes > $currentLimit) {
                return false;
            }
        }

        if (! is_dir($storageDir)) {
            @mkdir($storageDir, 0755, true);
        }
        if (! is_dir($pubDir)) {
            @mkdir($pubDir, 0755, true);
        }

        // Load directly from disk by MIME (avoids doubling RAM with file_get_contents + imagecreatefromstring)
        $src = match ($mime) {
            'image/png' => function_exists('imagecreatefrompng') ? @imagecreatefrompng($sourcePath) : null,
            'image/jpeg' => function_exists('imagecreatefromjpeg') ? @imagecreatefromjpeg($sourcePath) : null,
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($sourcePath) : null,
            default => null,
        };
        if (! $src) {
            return false;
        }

        $targetW = min($maxWidth, $sw);
        $targetH = max(1, (int) round(($sh / $sw) * $targetW));

        $dst = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        $transparent = imagecolorallocatealpha($dst, 0, 0, 0, 127);
        imagefilledrectangle($dst, 0, 0, $targetW, $targetH, $transparent);

        imagecopyresampled($dst, $src, 0, 0, 0, 0, $targetW, $targetH, $sw, $sh);
        imagedestroy($src);

        $storageOut = $storageDir.DIRECTORY_SEPARATOR.$cacheKey;
        $ok = @imagewebp($dst, $storageOut, 78);
        imagedestroy($dst);

        if ($ok && is_file($storageOut)) {
            @chmod($storageOut, 0644);
            @copy($storageOut, $pubDir.DIRECTORY_SEPARATOR.$cacheKey);
            @chmod($pubDir.DIRECTORY_SEPARATOR.$cacheKey, 0644);

            return true;
        }

        return false;
    }

    private static function parseIniBytes(string $val): int
    {
        $val = trim($val);
        if ($val === '' || $val === '-1') {
            return -1;
        }
        $unit = strtolower(substr($val, -1));
        $num = (int) $val;

        return match ($unit) {
            'g' => $num * 1073741824,
            'm' => $num * 1048576,
            'k' => $num * 1024,
            default => $num,
        };
    }

    /**
     * Find original local storage file cleanly.
     */
    private static function findSourceFile(string $rel): ?string
    {
        $a = storage_path('app/public/'.$rel);
        if (is_file($a)) {
            return $a;
        }
        $b = public_path('storage/'.$rel);
        if (is_file($b)) {
            return $b;
        }

        return null;
    }

    private static function normalizeWidth(int $width): int
    {
        foreach (self::ALLOWED_WIDTHS as $w) {
            if ($width <= $w) {
                return $w;
            }
        }

        return 640;
    }
}
