<?php

namespace App\Http\Controllers;

use App\Models\ExamRoutine;
use App\Services\BangladeshDailyDataService;
use App\Services\PlatformStarterDataService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UtilityToolsController extends Controller
{
    public function __construct(
        private readonly BangladeshDailyDataService $dailyService
    ) {}

    /**
     * All 12 Bangladesh utility tools directory.
     */
    public function index(): Response
    {
        return Inertia::render('Tools/Directory');
    }

    /**
     * Render any individual utility tool cleanly.
     */
    public function show(Request $request, string $slug): Response
    {
        PlatformStarterDataService::ensureExamRoutines();

        $districtSlug = (string) $request->query('district', 'dhaka');
        $bundle = $this->dailyService->getDailyBundle($districtSlug, 'today');

        return Inertia::render('Tools/Suite', [
            'activeTool' => $slug,
            'districts' => $this->dailyService->getDistricts(),
            'bundle' => $bundle,
            'examRoutines' => ExamRoutine::where('is_active', true)->latest()->get(),
        ]);
    }
}
