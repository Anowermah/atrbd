<?php

namespace App\Http\Controllers;

use App\Services\SmartSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    public function __construct(
        private readonly SmartSearchService $searchService
    ) {}

    /**
     * Unified global live search across frames, templates, resources, creators, tools, tutorials, and polls.
     */
    public function global(Request $request): JsonResponse
    {
        $query = trim((string) $request->query('q', ''));
        $results = $this->searchService->globalSearch($query);

        return response()->json([
            'success' => true,
            ...$results,
        ]);
    }
}
