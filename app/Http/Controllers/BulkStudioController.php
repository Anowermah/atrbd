<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class BulkStudioController extends Controller
{
    public function index(): Response|RedirectResponse
    {
        $enabled = (bool) PlatformSetting::get('bulk_studio_enabled', true);
        $user = Auth::user();
        $isAdmin = (bool) $user?->isAdmin();

        if (! $enabled && ! $isAdmin) {
            return redirect()->route('campaigns.explore')
                ->with('error', 'বাল্ক সার্টিফিকেট ও ফ্রেম স্টুডিও বর্তমানে বন্ধ রয়েছে।');
        }

        $requirePro = (bool) PlatformSetting::get('bulk_studio_require_pro', false);
        $isPro = $isAdmin || (bool) ($user && method_exists($user, 'hasActiveProSubscription') && $user->hasActiveProSubscription());

        $frames = Campaign::query()
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where(function ($q): void {
                $q->where('is_premium', false)->orWhereNull('is_premium');
            })
            ->with('frames:id,campaign_id,frame_url,is_primary')
            ->latest('id')
            ->limit(24)
            ->get(['id', 'title', 'title_bn', 'slug', 'frame_url'])
            ->map(function (Campaign $c): array {
                $primary = $c->frames->firstWhere('is_primary', true) ?? $c->frames->first();

                return [
                    'id' => $c->id,
                    'title' => $c->title_bn ?: $c->title,
                    'slug' => $c->slug,
                    'frame_url' => $primary?->frame_url ?: $c->frame_url,
                ];
            })
            ->filter(fn (array $f): bool => ! empty($f['frame_url']))
            ->values()
            ->all();

        return Inertia::render('Tools/BulkStudio', [
            'frames' => $frames,
            'maxRows' => max(5, min(500, (int) PlatformSetting::get('bulk_studio_max_rows', 100))),
            'allowCustomBg' => (bool) PlatformSetting::get('bulk_studio_allow_custom_bg', true),
            'requirePro' => $requirePro,
            'canUseBulk' => ! $requirePro || $isPro,
        ]);
    }
}
