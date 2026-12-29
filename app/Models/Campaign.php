<?php

namespace App\Models;

use App\Http\Controllers\SitemapController;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class Campaign extends Model
{
    use HasFactory;

    protected static function booted(): void
    {
        static::saved(function (): void {
            SitemapController::clearCache();
            Cache::forget('home:payload:v1');
            Cache::forget('active_campaigns_pool_v2');
        });
        static::deleted(function (): void {
            SitemapController::clearCache();
            Cache::forget('home:payload:v1');
            Cache::forget('active_campaigns_pool_v2');
        });
    }

    protected $fillable = [
        'creator_id',
        'category_id',
        'title',
        'title_bn',
        'slug',
        'description',
        'description_bn',
        'campaign_type',
        'frame_url',
        'thumbnail_url',
        'og_image_url',
        'background_url',
        'status',
        'visibility',
        'is_featured',
        'is_trending',
        'is_pinned',
        'supporters_count',
        'views_count',
        'start_date',
        'end_date',
        'tags',
        'caption_template',
        'action_link_url',
        'action_link_text',
        'slots_config',
        'campaign_type_id',
        'layout_config',
        'enable_showcase',
        'showcase_mode',
        'is_premium',
        'price',
        'is_editors_choice',
    ];

    protected $casts = [
        'is_featured' => 'boolean',
        'is_trending' => 'boolean',
        'is_pinned' => 'boolean',
        'enable_showcase' => 'boolean',
        'is_premium' => 'boolean',
        'is_editors_choice' => 'boolean',
        'price' => 'decimal:2',
        'supporters_count' => 'integer',
        'views_count' => 'integer',
        'start_date' => 'date',
        'end_date' => 'date',
        'slots_config' => 'array',
        'layout_config' => 'array',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creator_id');
    }

    public function campaignType(): BelongsTo
    {
        return $this->belongsTo(CampaignType::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function frames(): HasMany
    {
        return $this->hasMany(CampaignFrame::class);
    }

    public function primaryFrame()
    {
        return $this->hasOne(CampaignFrame::class)->oldestOfMany();
    }

    public function supporters(): HasMany
    {
        return $this->hasMany(CampaignSupporter::class);
    }

    public function showcaseSupporters(): HasMany
    {
        return $this->hasMany(CampaignSupporter::class)
            ->where('status', 'published')
            ->whereNotNull('photo_url')
            ->where('photo_url', '!=', '')
            ->latest();
    }

    public function generatedPhotos(): HasMany
    {
        return $this->hasMany(GeneratedPhoto::class);
    }

    public function galleryPosts(): HasMany
    {
        return $this->hasMany(GalleryPost::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(Report::class);
    }

    public function isSavedBy(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return SavedCampaign::where('user_id', $user->id)
            ->where('campaign_id', $this->id)
            ->exists();
    }
}
