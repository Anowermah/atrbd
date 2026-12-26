<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Services\SmartSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BackgroundRemoverController extends Controller
{
    /**
     * Display the Standalone AI Background Remover & Photo Studio Page
     */
    public function index(): Response|RedirectResponse
    {
        $enabled = (bool) PlatformSetting::get('enable_ai_bg_removal', true);

        if (! $enabled) {
            return redirect()->route('campaigns.explore');
        }

        $categories = Category::select('id', 'name', 'name_bn', 'slug', 'icon')->get();

        $featuredCampaigns = Campaign::where('status', 'published')
            ->where('visibility', 'public')
            ->with(['category:id,name,name_bn,slug', 'creator:id,name', 'frames'])
            ->orderByDesc('supporters_count')
            ->orderByDesc('views_count')
            ->take(16)
            ->get();

        return Inertia::render('Tools/BgRemover', [
            'categories' => $categories,
            'featuredCampaigns' => $featuredCampaigns,
            'enableAiBgRemoval' => $enabled,
        ]);
    }

    /**
     * Quick search API endpoint for Frame Selection Modal
     */
    public function searchFrames(Request $request): JsonResponse
    {
        $query = trim((string) $request->input('query', ''));
        $categoryId = $request->input('category_id');

        $campaigns = app(SmartSearchService::class)->findMatchingCampaigns(
            $query,
            24,
            ! empty($categoryId) ? (int) $categoryId : null
        );

        return response()->json([
            'success' => true,
            'campaigns' => $campaigns,
        ]);
    }
}
