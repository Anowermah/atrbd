<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Services\SmartSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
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

        $bgProvider = (string) PlatformSetting::get('bg_remover_provider', 'browser');
        $hasCloudKey = trim((string) PlatformSetting::get('removebg_api_key', '')) !== '';

        return Inertia::render('Tools/BgRemover', [
            'categories' => $categories,
            'featuredCampaigns' => $featuredCampaigns,
            'enableAiBgRemoval' => $enabled,
            'bgRemoverProvider' => ($bgProvider === 'removebg' && $hasCloudKey) ? 'removebg' : 'browser',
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

    /**
     * Optional Cloud AI Background Removal endpoint (remove.bg API) controlled by Super Admin.
     */
    public function cloudRemove(Request $request): JsonResponse
    {
        if (! (bool) PlatformSetting::get('enable_ai_bg_removal', true) && ! Auth::user()?->isAdmin()) {
            return response()->json(['ok' => false, 'message' => 'AI ব্যাকগ্রাউন্ড রিমুভার বর্তমানে বন্ধ রয়েছে।'], 403);
        }

        $provider = (string) PlatformSetting::get('bg_remover_provider', 'browser');
        $apiKey = trim((string) PlatformSetting::get('removebg_api_key', ''));

        if ($provider !== 'removebg' || $apiKey === '') {
            return response()->json([
                'ok' => false,
                'fallback' => 'browser',
                'message' => 'ক্লাউড remove.bg API সেট করা নেই—ব্রাউজার অন-ডিভাইস AI ইঞ্জিন ব্যবহার করুন।',
            ], 422);
        }

        $request->validate([
            'image' => ['required', 'image', 'max:10240'],
        ]);

        try {
            $file = $request->file('image');
            $resp = Http::withOptions(['force_ip_resolve' => 'v4'])
                ->withHeaders(['X-Api-Key' => $apiKey])
                ->timeout(30)
                ->attach('image_file', file_get_contents($file->getRealPath()), $file->getClientOriginalName())
                ->post('https://api.remove.bg/v1.0/removebg', [
                    'size' => 'auto',
                    'format' => 'png',
                ]);

            if ($resp->successful() && strlen($resp->body()) > 512) {
                $base64 = 'data:image/png;base64,'.base64_encode($resp->body());

                return response()->json([
                    'ok' => true,
                    'data_url' => $base64,
                    'provider' => 'removebg',
                ]);
            }

            return response()->json([
                'ok' => false,
                'fallback' => 'browser',
                'message' => 'remove.bg ত্রুটি: '.(string) ($resp->json('errors.0.title') ?: 'HTTP '.$resp->status()),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'ok' => false,
                'fallback' => 'browser',
                'message' => 'ক্লাউড সংযোগ ত্রুটি: '.$e->getMessage(),
            ], 500);
        }
    }
}
