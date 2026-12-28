<?php

namespace App\Http\Controllers;

use App\Models\CampaignSupporter;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AdminCommunityFeedController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function ($request, $next) {
                $user = Auth::user();
                if (! $user || ! $user->isAdmin()) {
                    abort(403, 'Unauthorized.');
                }
                if (! $user->isSuperAdmin() && ! $user->hasAdminPermission('manage_campaigns')) {
                    abort(403, 'সুপার অ্যাডমিন আপনাকে কমিউনিটি ফিড মডারেশনের এক্সেস দেননি।');
                }

                return $next($request);
            }),
        ];
    }

    public function index(Request $request): Response
    {
        CampaignSupporter::ensureTableExists();
        $hasTable = Schema::hasTable('campaign_supporters');

        $status = (string) $request->query('status', 'all');
        $search = trim((string) $request->query('search', ''));

        $items = [];
        $stats = ['total' => 0, 'published' => 0, 'pending' => 0, 'hidden' => 0, 'featured' => 0];

        if ($hasTable) {
            $base = CampaignSupporter::whereNotNull('photo_url')->where('photo_url', '!=', '');
            $stats = [
                'total' => (clone $base)->count(),
                'published' => (clone $base)->where('status', 'published')->count(),
                'pending' => (clone $base)->where('status', 'pending')->count(),
                'hidden' => (clone $base)->where('status', 'hidden')->count(),
                'featured' => (clone $base)->where('is_featured', true)->count(),
            ];

            $query = CampaignSupporter::with(['campaign:id,title,title_bn,slug', 'user:id,name,email'])
                ->whereNotNull('photo_url')
                ->where('photo_url', '!=', '');

            if ($status === 'featured') {
                $query->where('is_featured', true);
            } elseif (in_array($status, ['published', 'pending', 'hidden'], true)) {
                $query->where('status', $status);
            }

            if ($search !== '') {
                $query->where(function ($q) use ($search) {
                    $q->where('supporter_name', 'like', "%{$search}%")
                        ->orWhereHas('campaign', function ($cq) use ($search) {
                            $cq->where('title', 'like', "%{$search}%")
                                ->orWhere('title_bn', 'like', "%{$search}%");
                        });
                });
            }

            $items = $query
                ->orderByRaw("CASE status WHEN 'pending' THEN 1 WHEN 'published' THEN 2 ELSE 3 END")
                ->orderByDesc('is_featured')
                ->orderByDesc('id')
                ->limit(120)
                ->get()
                ->map(function (CampaignSupporter $s) {
                    $raw = trim((string) $s->photo_url);
                    $url = str_starts_with($raw, 'http') || str_starts_with($raw, '/') ? $raw : '/'.$raw;
                    $name = trim((string) ($s->supporter_name ?? ''));
                    if ($name === '' || strcasecmp($name, 'Anonymous Supporter') === 0) {
                        $name = 'সম্মানিত ব্যবহারকারী';
                    }

                    return [
                        'id' => $s->id,
                        'campaign_id' => $s->campaign_id,
                        'supporter_name' => $name,
                        'photo_url' => $url,
                        'status' => $s->status ?: 'published',
                        'likes_count' => (int) ($s->likes_count ?? 0),
                        'is_featured' => (bool) ($s->is_featured ?? false),
                        'campaign_title' => $s->campaign ? ($s->campaign->title_bn ?: $s->campaign->title) : 'Deleted Campaign',
                        'campaign_slug' => $s->campaign?->slug ?? '',
                        'user_email' => $s->user?->email ?? null,
                        'created_at' => $s->created_at?->setTimezone('Asia/Dhaka')->format('d M Y, h:i A'),
                    ];
                })
                ->values();
        }

        return Inertia::render('Admin/CommunityFeed', [
            'items' => $items,
            'stats' => $stats,
            'filters' => [
                'status' => $status,
                'search' => $search,
            ],
            'feedSettings' => [
                'home_show_community_wall' => (bool) PlatformSetting::get('home_show_community_wall', true),
                'require_showcase_approval' => (bool) PlatformSetting::get('require_showcase_approval', false),
                'home_community_limit' => (int) PlatformSetting::get('home_community_limit', 12),
            ],
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'home_show_community_wall' => ['required', 'boolean'],
            'require_showcase_approval' => ['required', 'boolean'],
            'home_community_limit' => ['required', 'integer', 'min:4', 'max:24'],
        ]);

        PlatformSetting::set('home_show_community_wall', (bool) $validated['home_show_community_wall'], 'boolean');
        PlatformSetting::set('require_showcase_approval', (bool) $validated['require_showcase_approval'], 'boolean');
        PlatformSetting::set('home_community_limit', (int) $validated['home_community_limit'], 'integer');
        PlatformSetting::clearCache();

        return back()->with('success', 'লাইভ কমিউনিটি ফিডের সেটিংস সফলভাবে সংরক্ষিত হয়েছে!');
    }

    public function updateStatus(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:published,pending,hidden'],
        ]);

        $item = CampaignSupporter::findOrFail($id);
        $item->update(['status' => $validated['status']]);

        return back()->with('success', 'ছবিটির স্ট্যাটাস আপডেট করা হয়েছে।');
    }

    public function toggleFeatured(int $id): RedirectResponse
    {
        $item = CampaignSupporter::findOrFail($id);
        $item->update(['is_featured' => ! (bool) $item->is_featured]);

        return back()->with('success', $item->is_featured ? 'ছবিটি কমিউনিটি ফিডে ফিচার করা হয়েছে!' : 'ফিচার স্ট্যাটাস সরানো হয়েছে।');
    }

    public function approveAllPending(): RedirectResponse
    {
        $count = CampaignSupporter::where('status', 'pending')
            ->whereNotNull('photo_url')
            ->where('photo_url', '!=', '')
            ->update(['status' => 'published']);

        return back()->with('success', "{$count}টি পেন্ডিং ছবি একসাথে অনুমোদন করা হয়েছে!");
    }

    /**
     * Bulk publish, hide, feature, or delete selected community photos.
     */
    public function bulkAction(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer'],
            'action' => ['required', 'in:publish,hide,feature,delete'],
        ]);

        $ids = array_values(array_unique(array_map('intval', $validated['ids'])));
        $action = (string) $validated['action'];

        if ($action === 'delete') {
            $items = CampaignSupporter::whereIn('id', $ids)->get();
            foreach ($items as $item) {
                $photoUrl = (string) ($item->photo_url ?? '');
                if (str_starts_with($photoUrl, '/storage/supporters/')) {
                    $rel = ltrim(substr($photoUrl, strlen('/storage/')), '/');
                    @unlink(public_path('storage/'.$rel));
                    @unlink(storage_path('app/public/'.$rel));
                }
                $item->delete();
            }

            return back()->with('success', count($items).'টি ছবি একসাথে ডিলিট করা হয়েছে।');
        }

        if ($action === 'feature') {
            $count = CampaignSupporter::whereIn('id', $ids)->update(['is_featured' => true, 'status' => 'published']);

            return back()->with('success', "{$count}টি ছবি একসাথে ফিচার্ড করা হয়েছে!");
        }

        $status = $action === 'hide' ? 'hidden' : 'published';
        $count = CampaignSupporter::whereIn('id', $ids)->update(['status' => $status]);

        return back()->with('success', "{$count}টি ছবির স্ট্যাটাস আপডেট করা হয়েছে।");
    }

    public function destroy(int $id): RedirectResponse
    {
        $item = CampaignSupporter::findOrFail($id);
        $photoUrl = (string) ($item->photo_url ?? '');

        if (str_starts_with($photoUrl, '/storage/supporters/')) {
            $rel = ltrim(substr($photoUrl, strlen('/storage/')), '/');
            $pubFile = public_path('storage/'.$rel);
            $storageFile = storage_path('app/public/'.$rel);
            if (is_file($pubFile)) {
                @unlink($pubFile);
            }
            if (is_file($storageFile)) {
                @unlink($storageFile);
            }
        }

        $item->delete();

        return back()->with('success', 'ছবিটি কমিউনিটি ফিড থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    }
}
