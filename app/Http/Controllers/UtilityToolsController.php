<?php

namespace App\Http\Controllers;

use App\Models\ExamRoutine;
use App\Models\PlatformSetting;
use App\Services\BangladeshDailyDataService;
use App\Services\PlatformStarterDataService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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
    public function index(): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('utility_tools_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'ইউটিলিটি টুলস বর্তমানে বন্ধ রয়েছে।');
        }

        return Inertia::render('Tools/Directory');
    }

    /**
     * Render any individual utility tool cleanly.
     */
    public function show(Request $request, string $slug): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('utility_tools_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'ইউটিলিটি টুলস বর্তমানে বন্ধ রয়েছে।');
        }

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
