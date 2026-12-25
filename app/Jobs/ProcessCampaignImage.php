<?php

namespace App\Jobs;

use App\Models\Campaign;
use App\Models\CampaignSupporter;
use App\Models\GeneratedPhoto;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class ProcessCampaignImage implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public int $campaignId,
        public ?int $supporterId = null,
        public ?string $photoData = null,
        public ?string $supporterName = null,
        public ?int $userId = null,
        public string $mode = 'instant',
        public string $format = 'png',
        public string $quality = 'standard',
    ) {
        $this->onQueue('images');
    }

    public function handle(): void
    {
        $campaign = Campaign::find($this->campaignId);

        if (! $campaign) {
            Log::warning('ProcessCampaignImage: campaign not found', ['campaign_id' => $this->campaignId]);

            return;
        }

        CampaignSupporter::ensureTableExists();

        $supporterName = $this->supporterName ?: 'সম্মানিত ব্যবহারকারী';
        $status = $this->mode === 'approval' ? 'pending' : 'published';

        $supporter = $this->supporterId
            ? CampaignSupporter::find($this->supporterId)
            : null;

        // A binary upload is stored synchronously by the controller and the
        // job receives no photoData for it — keep that photo_url instead of
        // overwriting it with null, and never reset existing likes_count.
        $photoUrl = $this->decodePhotoData() ?: $supporter?->photo_url;

        if ($supporter) {
            $updateFields = [
                'supporter_name' => $supporterName,
                'photo_url' => $photoUrl,
            ];
            if ($supporter->status === null || $supporter->status === '') {
                $updateFields['status'] = $photoUrl ? $status : 'published';
            }
            $supporter->update($updateFields);
        } elseif (Schema::hasTable('campaign_supporters') && $photoUrl) {
            $supporter = CampaignSupporter::create([
                'campaign_id' => $campaign->id,
                'user_id' => $this->userId,
                'supporter_name' => $supporterName,
                'photo_url' => $photoUrl,
                'status' => $status,
                'likes_count' => 0,
            ]);
        }

        if ($this->userId && Schema::hasTable('generated_photos')) {
            GeneratedPhoto::create([
                'user_id' => $this->userId,
                'campaign_id' => $campaign->id,
                'image_url' => $photoUrl ?: $campaign->frame_url,
                'format' => $this->format,
                'quality' => $this->quality,
            ]);
        }

        Log::info('Processed campaign image', [
            'campaign_id' => $campaign->id,
            'supporter_id' => $supporter?->id,
            'has_photo' => (bool) $photoUrl,
        ]);
    }

    private function decodePhotoData(): ?string
    {
        if (! $this->photoData) {
            return null;
        }

        $base64 = (string) $this->photoData;

        if (strlen($base64) > 12 * 1024 * 1024) {
            return null;
        }

        $data = $base64;
        if (str_contains($base64, ';base64,')) {
            [, $data] = explode(';base64,', $base64, 2);
        }
        $data = str_replace(' ', '+', $data);

        $decoded = base64_decode($data, true);
        if ($decoded === false || strlen($decoded) > 8 * 1024 * 1024) {
            return null;
        }

        $imgInfo = @getimagesizefromstring($decoded);
        $mime = is_array($imgInfo) ? ($imgInfo['mime'] ?? '') : '';

        if (! in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true)) {
            return null;
        }

        $ext = match ($mime) {
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };

        $pubDir = public_path('storage/supporters');
        $storageDir = storage_path('app/public/supporters');

        if (! is_dir($pubDir)) {
            @mkdir($pubDir, 0755, true);
        }
        if (! is_dir($storageDir)) {
            @mkdir($storageDir, 0755, true);
        }

        $filename = time().'_'.uniqid().'.'.$ext;
        @file_put_contents($pubDir.'/'.$filename, $decoded);
        @chmod($pubDir.'/'.$filename, 0644);
        @file_put_contents($storageDir.'/'.$filename, $decoded);
        @chmod($storageDir.'/'.$filename, 0644);

        return '/storage/supporters/'.$filename;
    }
}
