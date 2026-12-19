<?php

namespace App\Http\Controllers;

use App\Models\UserNewsBrand;
use App\Services\BangladeshDailyDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class DailyCardController extends Controller
{
    public function __construct(
        private readonly BangladeshDailyDataService $dailyService
    ) {}

    /**
     * Render 64-district Daily Ready Cards studio.
     */
    public function index(Request $request): Response
    {
        $districtSlug = (string) $request->query('district', 'dhaka');
        $day = $request->query('day', 'today') === 'tomorrow' ? 'tomorrow' : 'today';

        return Inertia::render('DailyCard/Index', [
            'districts' => $this->dailyService->getDistricts(),
            'bundle' => $this->dailyService->getDailyBundle($districtSlug, $day),
        ]);
    }

    /**
     * Fetch updated daily data bundle when user switches district or date.
     */
    public function data(Request $request): JsonResponse
    {
        $districtSlug = (string) $request->query('district', 'dhaka');
        $day = $request->query('day', 'today') === 'tomorrow' ? 'tomorrow' : 'today';

        return response()->json([
            'success' => true,
            'bundle' => $this->dailyService->getDailyBundle($districtSlug, $day),
        ]);
    }

    /**
     * Daily Card Auto-Post Scheduler & Pro Showcase (/daily-card/auto-post).
     */
    public function autoPost(): Response
    {
        $brand = Auth::check() && Schema::hasTable('user_news_brands')
            ? UserNewsBrand::where('user_id', Auth::id())->first()
            : null;

        return Inertia::render('DailyCard/AutoPost', [
            'districts' => $this->dailyService->getDistricts(),
            'brand' => $brand,
        ]);
    }
}
