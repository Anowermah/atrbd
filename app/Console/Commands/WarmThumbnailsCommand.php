<?php

namespace App\Console\Commands;

use App\Http\Controllers\MediaThumbnailController;
use Illuminate\Console\Command;

class WarmThumbnailsCommand extends Command
{
    protected $signature = 'media:warm-thumbs {--width=480 : Target thumbnail width}';

    protected $description = 'Pre-generate lightweight WebP thumbnails in storage/app/public/thumbs without modifying originals';

    public function handle(): int
    {
        $width = max(240, min(640, (int) $this->option('width')));
        $storageDir = storage_path('app/public/thumbs');
        $pubDir = public_path('storage/thumbs');
        $dirs = ['frames', 'supporters', 'advertisements'];
        $generated = 0;
        $skipped = 0;
        $savedBytes = 0;

        foreach ($dirs as $folder) {
            $dir = storage_path('app/public/'.$folder);
            if (! is_dir($dir)) {
                continue;
            }

            foreach (scandir($dir) ?: [] as $file) {
                if ($file === '.' || $file === '..') {
                    continue;
                }
                $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
                if (! in_array($ext, ['png', 'jpg', 'jpeg', 'webp'], true)) {
                    continue;
                }
                $full = $dir.DIRECTORY_SEPARATOR.$file;
                if (! is_file($full)) {
                    continue;
                }
                $origSize = (int) (@filesize($full) ?: 0);
                if ($origSize < 61440) {
                    $skipped++;

                    continue;
                }

                $rel = "{$folder}/{$file}";
                $mtime = (int) (@filemtime($full) ?: 0);
                $cacheKey = md5($rel.'|'.$width.'|'.$mtime).'.webp';
                $thumbPath = $storageDir.DIRECTORY_SEPARATOR.$cacheKey;
                if (is_file($thumbPath)) {
                    $skipped++;

                    continue;
                }

                if (MediaThumbnailController::generateWebp($full, $storageDir, $pubDir, $cacheKey, $width)) {
                    $thumbSize = (int) (@filesize($thumbPath) ?: 0);
                    $savedBytes += max(0, $origSize - $thumbSize);
                    $generated++;
                }
            }
        }

        $savedMb = round($savedBytes / 1048576, 2);
        $this->info("Thumbnails ready: {$generated} generated, {$skipped} skipped, saved ~{$savedMb} MB per full pass.");

        return self::SUCCESS;
    }
}
