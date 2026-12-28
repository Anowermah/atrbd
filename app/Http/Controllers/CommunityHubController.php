<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\CreatorFollow;
use App\Models\DesignResource;
use App\Models\PlatformSetting;
use App\Models\Poll;
use App\Models\PollVote;
use App\Models\PurchasedItem;
use App\Models\TutorialVideo;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\GamificationService;
use App\Services\PaymentGatewayManager;
use App\Services\PlatformStarterDataService;
use App\Services\SeoMetaService;
use App\Services\SmartSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class CommunityHubController extends Controller
{
    /**
     * Design Resources Hub (Calligraphy, Icon, Logo, PSD, Typography, Vector).
     */
    public function resources(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('design_resources_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'ডিজাইন রিসোর্স হাব বর্তমানে বন্ধ রয়েছে।');
        }

        PlatformStarterDataService::ensureResources();

        $search = trim((string) ($request->query('search') ?: $request->query('q', '')));
        $category = (string) $request->query('category', 'all');
        $tier = (string) $request->query('tier', 'all');
        $sort = (string) $request->query('sort', 'newest');

        $query = DesignResource::with('creator:id,name,username,is_verified')
            ->where('status', 'published');

        if ($search !== '') {
            $terms = app(SmartSearchService::class)->expandQuery($search)['allTerms'];
            $query->where(function ($q) use ($terms): void {
                foreach ($terms as $t) {
                    $q->orWhere('title', 'like', "%{$t}%")
                        ->orWhere('title_bn', 'like', "%{$t}%")
                        ->orWhere('slug', 'like', "%{$t}%")
                        ->orWhere('category', 'like', "%{$t}%")
                        ->orWhere('description', 'like', "%{$t}%")
                        ->orWhere('file_format', 'like', "%{$t}%")
                        ->orWhereHas('creator', function ($cq) use ($t): void {
                            $cq->where('name', 'like', "%{$t}%")
                                ->orWhere('username', 'like', "%{$t}%");
                        });
                }
            });
        }

        if ($category !== 'all' && $category !== '') {
            $query->where('category', $category);
        }

        if ($tier === 'free') {
            $query->where('is_premium', false);
        } elseif ($tier === 'pro') {
            $query->where('is_premium', true);
        }

        if ($sort === 'downloads') {
            $query->orderByDesc('downloads_count');
        } elseif ($sort === 'popular') {
            $query->orderByDesc('downloads_count')->latest();
        } else {
            $query->latest();
        }

        $purchasedIds = [];
        if (Auth::check() && Schema::hasTable('purchased_items')) {
            $purchasedIds = PurchasedItem::where('user_id', Auth::id())
                ->where('purchasable_type', DesignResource::class)
                ->pluck('purchasable_id')
                ->map(fn ($id) => (int) $id)
                ->all();
        }

        $gw = app(PaymentGatewayManager::class);
        $enabledGateways = [
            'bkash' => $gw->isGatewayEnabled('bkash'),
            'nagad' => $gw->isGatewayEnabled('nagad'),
            'rocket' => $gw->isGatewayEnabled('rocket'),
            'sslcommerz' => $gw->isGatewayEnabled('sslcommerz'),
            'wallet' => $gw->isGatewayEnabled('wallet'),
        ];

        $user = Auth::user();

        return Inertia::render('Resources/Index', [
            'resources' => $query->paginate(12)->withQueryString(),
            'purchasedResourceIds' => $purchasedIds,
            'enabledGateways' => $enabledGateways,
            'canUploadResources' => $user ? $user->hasCreatorPermission('upload_resources') : false,
            'canSellPaid' => $user ? $user->hasCreatorPermission('sell_paid_designs') : false,
            'filters' => [
                'search' => $search,
                'category' => $category,
                'tier' => $tier,
                'sort' => $sort,
            ],
        ]);
    }

    /**
     * Upload a new design resource (permission-checked, safe MIME whitelist, optional preview & approval flow).
     */
    public function storeResource(Request $request): RedirectResponse
    {
        $user = Auth::user();
        if (! $user || ! $user->hasCreatorPermission('upload_resources')) {
            return back()->with('error', 'সুপার অ্যাডমিন আপনার জন্য ডিজাইন রিসোর্স আপলোডের অনুমতি বন্ধ রেখেছেন।');
        }

        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'title_bn' => 'nullable|string|max:200',
            'category' => 'required|in:calligraphy,icon,logo,psd,typography,vector',
            'resource_file' => 'required|file|max:25600',
            'preview_file' => 'nullable|image|mimes:png,jpg,jpeg,webp|max:5120',
            'is_premium' => 'boolean',
            'price' => 'nullable|numeric|min:0|max:50000',
        ]);

        $file = $request->file('resource_file');
        $ext = strtolower((string) $file->getClientOriginalExtension());
        $allowedExt = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'psd', 'ai', 'eps', 'pdf', 'zip'];
        if (! in_array($ext, $allowedExt, true)) {
            return back()->with('error', 'অনুমোদিত ফাইল ফরম্যাট: PNG, JPG, WEBP, SVG, PSD, AI, EPS, PDF, ZIP (সর্বোচ্চ 25MB)।');
        }

        $safeSlug = SeoMetaService::slugify($validated['title'], 'design');
        $filename = time().'_res_'.$safeSlug.'.'.$ext;

        $dir = storage_path('app/public/resources');
        $pubDir = public_path('storage/resources');
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        if (! is_dir($pubDir)) {
            @mkdir($pubDir, 0755, true);
        }

        if ($ext === 'svg') {
            $rawSvg = (string) file_get_contents($file->getRealPath());
            $sanitizedSvg = self::sanitizeSvgContent($rawSvg);
            file_put_contents($dir.'/'.$filename, $sanitizedSvg);
        } else {
            $file->storeAs('resources', $filename, 'public');
        }

        $stored = $dir.'/'.$filename;
        if (file_exists($stored)) {
            @copy($stored, $pubDir.'/'.$filename);
            @chmod($pubDir.'/'.$filename, 0644);
        }

        // Optional cover/preview image for PSD, AI, EPS, PDF, ZIP files
        $previewUrl = in_array($ext, ['png', 'jpg', 'jpeg', 'webp', 'svg'], true)
            ? '/storage/resources/'.$filename
            : '/storage/frames/bangladesh-independence.png';

        if ($request->hasFile('preview_file') && $request->file('preview_file')->isValid()) {
            $previewFile = $request->file('preview_file');
            $prevExt = strtolower((string) ($previewFile->guessExtension() ?: $previewFile->getClientOriginalExtension() ?: 'png'));
            $prevName = time().'_prev_'.$safeSlug.'.'.$prevExt;
            $previewFile->storeAs('resources', $prevName, 'public');
            $storedPrev = storage_path('app/public/resources/'.$prevName);
            if (file_exists($storedPrev)) {
                @copy($storedPrev, $pubDir.'/'.$prevName);
                @chmod($pubDir.'/'.$prevName, 0644);
            }
            $previewUrl = '/storage/resources/'.$prevName;
        }

        $wantsPremium = $request->boolean('is_premium') && $user->hasCreatorPermission('sell_paid_designs');
        $price = $wantsPremium ? max(10.0, round((float) ($validated['price'] ?? 30), 2)) : 0.0;

        $requireApproval = (bool) PlatformSetting::get('require_resource_approval', true);
        $status = ($requireApproval && ! $user->isAdmin() && ! $user->hasCreatorPermission('auto_publish'))
            ? 'pending'
            : 'published';

        DesignResource::create([
            'user_id' => $user->id,
            'title' => $validated['title'],
            'title_bn' => $validated['title_bn'] ?? null,
            'slug' => $safeSlug.'-'.time(),
            'category' => $validated['category'],
            'file_url' => '/storage/resources/'.$filename,
            'preview_url' => $previewUrl,
            'file_format' => strtoupper($ext),
            'file_size_kb' => (int) ceil($file->getSize() / 1024),
            'is_premium' => $wantsPremium,
            'price' => $price,
            'status' => $status,
        ]);

        return back()->with(
            'success',
            $status === 'pending'
                ? 'ডিজাইন রিসোর্সটি জমা হয়েছে! অ্যাডমিন অনুমোদনের পর /design-resources-এ প্রকাশিত হবে।'
                : 'ডিজাইন রিসোর্স সফলভাবে প্রকাশিত হয়েছে!'
        );
    }

    /**
     * Download a design resource (enforces paid checkout lock for PRO resources).
     */
    public function downloadResource(int $id): BinaryFileResponse|RedirectResponse
    {
        $resource = DesignResource::findOrFail($id);
        $user = Auth::user();

        if ($resource->status !== 'published' && (! $user || (! $user->isAdmin() && (int) $user->id !== (int) $resource->user_id))) {
            abort(403, 'এই রিসোর্সটি এখনো অনুমোদিত হয়নি।');
        }

        if ($resource->is_premium && (float) $resource->price > 0) {
            if (! $user) {
                return redirect()->route('login')->with('error', 'এই প্রিমিয়াম ডিজাইনটি কিনতে বা ডাউনলোড করতে আগে লগইন করুন।');
            }

            $isOwnerOrAdmin = $user->isAdmin() || (int) $user->id === (int) $resource->user_id;
            $hasPurchased = ! $isOwnerOrAdmin && Schema::hasTable('purchased_items')
                ? PurchasedItem::where('user_id', $user->id)
                    ->where('purchasable_type', DesignResource::class)
                    ->where('purchasable_id', $resource->id)
                    ->exists()
                : false;

            if (! $isOwnerOrAdmin && ! $hasPurchased) {
                return redirect()->route('resources.index')
                    ->with('error', 'এটি একটি প্রিমিয়াম ডিজাইন (৳'.number_format((float) $resource->price, 0).')। ডাউনলোড করতে আগে কিনুন বাটনে ক্লিক করে পেমেন্ট সম্পন্ন করুন।');
            }
        }

        $resource->increment('downloads_count');

        $rel = ltrim(str_replace('/storage/', '', $resource->file_url), '/');
        $path = storage_path('app/public/'.$rel);
        if (! file_exists($path)) {
            $path = public_path(ltrim($resource->file_url, '/'));
        }

        if (file_exists($path)) {
            return response()->download($path);
        }

        return back()->with('error', 'ফাইলটি পাওয়া যায়নি।');
    }

    /**
     * Clean SEO Landing Page for an individual Design Resource (/design-resources/{slug}).
     */
    public function showResource(string $slug): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('design_resources_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'ডিজাইন রিসোর্স হাব বর্তমানে বন্ধ রয়েছে।');
        }

        $resource = DesignResource::with('creator:id,name,username,is_verified')
            ->where('slug', $slug)
            ->firstOrFail();

        $user = Auth::user();
        $isOwnerOrAdmin = $user && ($user->isAdmin() || (int) $user->id === (int) $resource->user_id);
        if ($resource->status !== 'published' && ! $isOwnerOrAdmin) {
            abort(404);
        }

        $hasPurchased = false;
        if ($user && Schema::hasTable('purchased_items')) {
            $hasPurchased = $isOwnerOrAdmin || PurchasedItem::where('user_id', $user->id)
                ->where('purchasable_type', DesignResource::class)
                ->where('purchasable_id', $resource->id)
                ->exists();
        }

        $relatedResources = DesignResource::with('creator:id,name,username,is_verified')
            ->where('status', 'published')
            ->where('category', $resource->category)
            ->where('id', '!=', $resource->id)
            ->orderByDesc('downloads_count')
            ->take(4)
            ->get();

        $gw = app(PaymentGatewayManager::class);
        $enabledGateways = [
            'bkash' => $gw->isGatewayEnabled('bkash'),
            'nagad' => $gw->isGatewayEnabled('nagad'),
            'rocket' => $gw->isGatewayEnabled('rocket'),
            'sslcommerz' => $gw->isGatewayEnabled('sslcommerz'),
            'wallet' => $gw->isGatewayEnabled('wallet'),
        ];

        return Inertia::render('Resources/Show', [
            'resource' => $resource,
            'relatedResources' => $relatedResources,
            'hasPurchased' => $hasPurchased,
            'enabledGateways' => $enabledGateways,
        ]);
    }

    /**
     * Creators Leaderboard with follower, portfolio & supporter metrics.
     */
    public function creators(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $followedIds = Auth::check() && Schema::hasTable('creator_follows')
            ? CreatorFollow::where('follower_id', Auth::id())->pluck('creator_id')->all()
            : [];

        $creatorsQuery = User::query()
            ->whereIn('role', ['creator', 'admin', 'super_admin'])
            ->where('status', 'active');

        if ($search !== '') {
            $terms = app(SmartSearchService::class)->expandQuery($search)['allTerms'];
            $creatorsQuery->where(function ($q) use ($terms): void {
                foreach ($terms as $t) {
                    $q->orWhere('name', 'like', "%{$t}%")
                        ->orWhere('username', 'like', "%{$t}%")
                        ->orWhere('bio', 'like', "%{$t}%");
                }
            });
        }

        $creators = $creatorsQuery
            ->withCount('campaigns')
            ->get()
            ->map(function (User $u) use ($followedIds) {
                $followers = Schema::hasTable('creator_follows')
                    ? CreatorFollow::where('creator_id', $u->id)->count()
                    : 0;
                $totalSupporters = Campaign::where('creator_id', $u->id)->sum('supporters_count');

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'username' => $u->username,
                    'avatar_url' => $u->avatar_url,
                    'bio' => $u->bio,
                    'is_verified' => (bool) $u->is_verified,
                    'campaigns_count' => (int) $u->campaigns_count,
                    'supporters_sum' => (int) $totalSupporters,
                    'followers_count' => $followers,
                    'is_following' => in_array($u->id, $followedIds, true),
                ];
            })
            ->sortByDesc('supporters_sum')
            ->values();

        $xpLeaderboard = app(GamificationService::class)->leaderboard(30);

        return Inertia::render('Creators/Index', [
            'creators' => $creators,
            'xpLeaderboard' => $xpLeaderboard,
            'search' => $search,
        ]);
    }

    /**
     * Follow or unfollow a creator.
     */
    public function toggleFollow(int $creatorId): JsonResponse
    {
        if (! Auth::check()) {
            return response()->json(['success' => false, 'message' => 'Login required'], 401);
        }

        $existing = CreatorFollow::where('follower_id', Auth::id())
            ->where('creator_id', $creatorId)
            ->first();

        if ($existing) {
            $existing->delete();
            $following = false;
        } else {
            CreatorFollow::create([
                'follower_id' => Auth::id(),
                'creator_id' => $creatorId,
            ]);
            $following = true;

            if ((int) $creatorId !== (int) Auth::id()) {
                $creator = User::find($creatorId);
                if ($creator) {
                    $followerName = Auth::user()->name ?? 'একজন ব্যবহারকারী';
                    UserNotification::notifyUser(
                        $creator->id,
                        'নতুন ফলোয়ার!',
                        "{$followerName} আপনাকে ফলো করেছেন।",
                        'profile',
                        $creator->username ? '/@'.$creator->username : '/creators'
                    );

                    $totalFollowers = CreatorFollow::where('creator_id', $creator->id)->count();
                    $gamification = app(GamificationService::class);
                    foreach ([10 => 40, 50 => 90, 100 => 150] as $milestone => $xp) {
                        if ($totalFollowers >= $milestone) {
                            $gamification->awardEvent(
                                $creator,
                                "follower_{$milestone}",
                                $xp,
                                "{$milestone} জন ফলোয়ার মাইলস্টোন অর্জন!",
                                "follower_{$milestone}",
                                "follower_{$milestone}"
                            );
                        }
                    }
                }
            }
        }

        return response()->json([
            'success' => true,
            'following' => $following,
            'followers_count' => CreatorFollow::where('creator_id', $creatorId)->count(),
        ]);
    }

    /**
     * Public Opinion Polls page.
     */
    public function polls(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('polls_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'পাবলিক পোল ফিচারটি বর্তমানে বন্ধ রয়েছে।');
        }

        PlatformStarterDataService::ensurePolls();

        $search = trim((string) $request->query('search', ''));
        $voterHash = $this->resolveVoterHash();
        $votedPollMap = Schema::hasTable('poll_votes')
            ? PollVote::where('voter_hash', $voterHash)->pluck('option_index', 'poll_id')->all()
            : [];

        $pollsQuery = Poll::where('is_active', true);
        if ($search !== '') {
            $terms = app(SmartSearchService::class)->expandQuery($search)['allTerms'];
            $pollsQuery->where(function ($q) use ($terms): void {
                foreach ($terms as $t) {
                    $q->orWhere('question', 'like', "%{$t}%")
                        ->orWhere('question_bn', 'like', "%{$t}%")
                        ->orWhere('category', 'like', "%{$t}%");
                }
            });
        }

        $polls = $pollsQuery->latest()->get()->map(function (Poll $poll) use ($votedPollMap) {
            return array_merge($poll->toArray(), [
                'user_voted_index' => $votedPollMap[$poll->id] ?? null,
            ]);
        });

        return Inertia::render('Polls/Index', [
            'polls' => $polls,
            'search' => $search,
        ]);
    }

    /**
     * Cast a vote on a public poll.
     */
    public function votePoll(Request $request, int $id): JsonResponse
    {
        $poll = Poll::where('is_active', true)->findOrFail($id);
        $validated = $request->validate([
            'option_index' => 'required|integer|min:0',
        ]);

        $options = $poll->options;
        $idx = (int) $validated['option_index'];
        if (! isset($options[$idx])) {
            return response()->json(['success' => false, 'message' => 'Invalid option'], 422);
        }

        $voterHash = $this->resolveVoterHash();
        $already = PollVote::where('poll_id', $poll->id)->where('voter_hash', $voterHash)->exists();
        if ($already) {
            return response()->json(['success' => false, 'message' => 'আপনি ইতিমধ্যেই এই পোলে ভোট দিয়েছেন!'], 409);
        }

        PollVote::create([
            'poll_id' => $poll->id,
            'user_id' => Auth::id(),
            'voter_hash' => $voterHash,
            'option_index' => $idx,
        ]);

        $options[$idx]['votes'] = (int) ($options[$idx]['votes'] ?? 0) + 1;
        $poll->update([
            'options' => $options,
            'total_votes' => (int) $poll->total_votes + 1,
        ]);

        return response()->json([
            'success' => true,
            'poll' => array_merge($poll->fresh()->toArray(), ['user_voted_index' => $idx]),
        ]);
    }

    /**
     * Tutorial Videos archive page.
     */
    public function tutorials(Request $request): Response|RedirectResponse
    {
        if (! (bool) PlatformSetting::get('tutorials_enabled', true) && ! Auth::user()?->isAdmin()) {
            return redirect()->route('home')->with('error', 'টিউটোরিয়াল সেকশন বর্তমানে বন্ধ রয়েছে।');
        }

        PlatformStarterDataService::ensureTutorials();

        $search = trim((string) $request->query('search', ''));
        $query = TutorialVideo::where('is_active', true)->orderBy('sort_order');

        if ($search !== '') {
            $terms = app(SmartSearchService::class)->expandQuery($search)['allTerms'];
            $query->where(function ($q) use ($terms): void {
                foreach ($terms as $t) {
                    $q->orWhere('title', 'like', "%{$t}%")
                        ->orWhere('title_bn', 'like', "%{$t}%")
                        ->orWhere('category', 'like', "%{$t}%");
                }
            });
        }

        return Inertia::render('Tutorials/Index', [
            'videos' => $query->get(),
            'search' => $search,
        ]);
    }

    private function resolveVoterHash(): string
    {
        if (Auth::check()) {
            return hash('sha256', 'user_'.Auth::id());
        }

        return hash('sha256', 'ip_'.request()->ip().'_'.(string) request()->userAgent());
    }

    /**
     * Strip dangerous active elements and event handlers from uploaded SVG files.
     */
    private static function sanitizeSvgContent(string $svg): string
    {
        $cleaned = preg_replace('/<\?xml-stylesheet[^>]*\?>/i', '', $svg) ?? $svg;
        $cleaned = preg_replace('/<(script|foreignObject|iframe|object|embed|applet)\b[^>]*>.*?<\/\1>/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/<(script|foreignObject|iframe|object|embed|applet)\b[^>]*\/?>/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/\son[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/(href|xlink:href|src)\s*=\s*(["\'])\s*(?:javascript|vbscript|data:text\/html)[^"\']*\2/is', '$1=""', $cleaned) ?? $cleaned;

        return $cleaned;
    }
}
