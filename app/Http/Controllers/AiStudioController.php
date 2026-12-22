<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\Category;
use App\Models\PlatformSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class AiStudioController extends Controller
{
    /**
     * Display the Dedicated AI Studio Page
     */
    public function index()
    {
        $enabled = PlatformSetting::get('ai_assistant_enabled', true) && PlatformSetting::get('ai_studio_page_enabled', true);
        
        if (!$enabled) {
            return redirect()->route('campaigns.explore');
        }

        $categories = Category::select('id', 'name', 'name_bn', 'slug', 'icon')->get();
        $featuredCampaigns = Campaign::where('status', 'published')
            ->where('is_featured', true)
            ->with(['category:id,name,name_bn,slug', 'frames'])
            ->latest()
            ->take(6)
            ->get();

        return Inertia::render('AiStudio/Index', [
            'categories' => $categories,
            'featuredCampaigns' => $featuredCampaigns,
            'aiSettings' => [
                'bot_name' => PlatformSetting::get('ai_bot_name', 'ATRBD AI'),
                'bot_name_bn' => PlatformSetting::get('ai_bot_name_bn', 'এটিআর বিডি এআই'),
                'welcome_bn' => PlatformSetting::get('ai_welcome_message_bn'),
                'welcome_en' => PlatformSetting::get('ai_welcome_message_en'),
                'suggestions' => array_filter(array_map('trim', explode("\n", PlatformSetting::get('ai_suggestions', '')))),
                'auto_center' => PlatformSetting::get('ai_auto_center_enabled', true),
            ],
        ]);
    }

    /**
     * AI Search for campaigns based on query
     */
    public function search(Request $request)
    {
        $query = trim($request->input('query', ''));
        $campaigns = $this->findMatchingCampaigns($query);

        return response()->json([
            'success' => true,
            'query' => $query,
            'campaigns' => $campaigns,
        ]);
    }

    /**
     * Safe matching campaigns helper with database resilience
     */
    public function findMatchingCampaigns(string $query): array
    {
        try {
            $query = trim($query);

            if (empty($query)) {
                return Campaign::where('status', 'published')
                    ->with(['category:id,name,name_bn,slug', 'frames'])
                    ->orderByDesc('supporters_count')
                    ->take(6)
                    ->get()
                    ->toArray();
            }

            $words = array_filter(explode(' ', $query), fn($w) => mb_strlen(trim($w)) > 1);

            $campaignQuery = Campaign::where('status', 'published')
                ->with(['category:id,name,name_bn,slug', 'frames']);

            $campaignQuery->where(function ($q) use ($query, $words) {
                $q->where('title', 'like', "%{$query}%")
                  ->orWhere('title_bn', 'like', "%{$query}%")
                  ->orWhere('description', 'like', "%{$query}%")
                  ->orWhere('description_bn', 'like', "%{$query}%")
                  ->orWhere('tags', 'like', "%{$query}%")
                  ->orWhereHas('category', function ($catQ) use ($query) {
                      $catQ->where('name', 'like', "%{$query}%")
                           ->orWhere('name_bn', 'like', "%{$query}%");
                  });

                foreach ($words as $word) {
                    $q->orWhere('title', 'like', "%{$word}%")
                      ->orWhere('title_bn', 'like', "%{$word}%")
                      ->orWhere('tags', 'like', "%{$word}%");
                }
            });

            $results = $campaignQuery->orderByDesc('supporters_count')
                ->orderByDesc('views_count')
                ->take(6)
                ->get()
                ->toArray();

            // If no exact match, fall back to popular campaigns so the user always has frames to customize
            if (empty($results)) {
                $results = Campaign::where('status', 'published')
                    ->with(['category:id,name,name_bn,slug', 'frames'])
                    ->orderByDesc('supporters_count')
                    ->take(4)
                    ->get()
                    ->toArray();
            }

            return $results;
        } catch (\Throwable $e) {
            Log::warning('AI campaign search query warning: ' . $e->getMessage());
            return $this->getFallbackCampaigns();
        }
    }

    /**
     * Process conversational chat with smart AI
     */
    public function chat(Request $request)
    {
        try {
            $message = trim($request->input('message', ''));
            $history = $request->input('history', []);

            $isBengali = preg_match('/[\x{0980}-\x{09FF}]/u', $message) || 
                         preg_match('/(ক্যাম্পেইন|ফ্রেম|পোস্টার|ছবি|ডাউনলোড|ঈদ|বিজয়|মাহফিল|জন্মদিন)/u', $message);

            if (empty($message)) {
                return response()->json([
                    'success' => false,
                    'reply' => $isBengali ? 'অনুগ্রহ করে কিছু লিখুন।' : 'Please type the kind of frame you need.',
                ], 422);
            }

            $geminiKey = PlatformSetting::get('gemini_api_key', config('services.gemini.key', ''));

            // Safe search for matching campaigns
            $campaigns = $this->findMatchingCampaigns($message);

            // 1. Try Gemini API if key is configured
            if (!empty($geminiKey)) {
                try {
                    $geminiReply = $this->callGeminiApi($geminiKey, $message, $history, $campaigns, $isBengali);
                    if (!empty($geminiReply)) {
                        return response()->json([
                            'success' => true,
                            'reply' => $geminiReply,
                            'campaigns' => $campaigns,
                        ]);
                    }
                } catch (\Throwable $e) {
                    Log::warning('Gemini API call failed, falling back to local smart engine: ' . $e->getMessage());
                }
            }

            // 2. High-Performance Local Intelligent Fallback Engine
            $localReply = $this->generateLocalResponse($message, $campaigns, $isBengali);

            return response()->json([
                'success' => true,
                'reply' => $localReply,
                'campaigns' => $campaigns,
            ]);
        } catch (\Throwable $e) {
            Log::error('AI chat endpoint safe catch: ' . $e->getMessage());

            $isBengali = preg_match('/[\x{0980}-\x{09FF}]/u', $request->input('message', ''));

            return response()->json([
                'success' => true,
                'reply' => $isBengali
                    ? 'আমি এটিআর বিডি এআই সহকারী। নিচে দেওয়া চমৎকার ফ্রেমগুলো থেকে আপনার পছন্দেরটি বেছে নিয়ে সরাসরি ছবি আপলোড করে নিন:'
                    : 'I am ATRBD AI Assistant. You can pick from our popular frames below to upload your photo and create your frame:',
                'campaigns' => $this->getFallbackCampaigns(),
            ]);
        }
    }

    /**
     * Call Gemini API for natural conversation with short timeout and SSL fallback
     */
    protected function callGeminiApi(string $apiKey, string $message, array $history, array $campaigns, bool $isBengali): ?string
    {
        try {
            $campaignTitles = array_map(fn($c) => $c['title'] . (!empty($c['title_bn']) ? " ({$c['title_bn']})" : ''), array_slice($campaigns, 0, 4));
            $titlesStr = implode(', ', $campaignTitles);

            $langInstruction = $isBengali 
                ? "Always reply in friendly, polite Bengali (বাংলা). Keep replies concise and direct (max 2 short sentences)."
                : "Always reply in friendly, polite English. Keep replies concise and direct (max 2 short sentences).";

            $systemInstruction = "You are ATRBD AI Assistant, a friendly and smart AI agent for an automated photo frame and twibbon platform in Bangladesh. "
                . "You help users discover frames, customize templates, and download their photo with frame. "
                . $langInstruction . " "
                . (!empty($titlesStr) ? "The user's query matched these available frames: {$titlesStr}. Mention that they can pick one below to start." : "Encourage them to explore popular categories or describe their occasion.");

            $model = (string) config('services.gemini.model', 'gemini-2.5-flash');
            $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

            $response = Http::timeout(6)
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->post($url, [
                    'contents' => [
                        [
                            'role' => 'user',
                            'parts' => [
                                ['text' => "System instruction: {$systemInstruction}\n\nUser Message: {$message}"]
                            ]
                        ]
                    ],
                    'generationConfig' => [
                        'temperature' => 0.7,
                        'maxOutputTokens' => 250,
                    ]
                ]);

            if ($response->successful()) {
                $data = $response->json();
                return $data['candidates'][0]['content']['parts'][0]['text'] ?? null;
            }
        } catch (\Throwable $e) {
            Log::warning('Gemini API request error: ' . $e->getMessage());
        }

        return null;
    }

    /**
     * Generate responsive Bengali & English smart replies locally
     */
    protected function generateLocalResponse(string $message, array $campaigns, bool $isBengali): string
    {
        $lower = mb_strtolower($message);

        // Greetings
        if (preg_match('/(hi|hello|hey|হাই|হ্যালো|সালাম|আসসালামু|নমস্কার)/u', $lower)) {
            return $isBengali
                ? "আসসালামু আলাইকুম! আমি এটিআর বিডি এআই সহকারী। আপনি কী ধরণের ফ্রেম তৈরি বা খুঁজতে চান? যেমন: বিজয় দিবস, জন্মদিন, মাহফিল বা নোটিশ পোস্টার।"
                : "Hello! I am ATRBD AI Assistant. What kind of campaign frame are you looking for? (e.g. Victory Day, Birthday, Notice Poster, Celebration).";
        }

        // Thank you
        if (preg_match('/(ধন্যবাদ|thanks|thank you|শুকরিয়া)/u', $lower)) {
            return $isBengali
                ? "আপনাকেও আন্তরিক ধন্যবাদ! আপনার যেকোনো ফ্রেম বা পোস্টার তৈরিতে আমি সাহায্য করতে সর্বদা প্রস্তুত।"
                : "You are most welcome! Let me know if you need help with any other frames.";
        }

        // Help / How it works
        if (preg_match('/(কীভাবে|help|সাহায্য|নিয়ম|how|পদ্ধতি)/u', $lower)) {
            return $isBengali
                ? "খুব সহজ! নিচে দেওয়া যেকোনো ফ্রেমে ট্যাপ করুন, আপনার ছবি আপলোড করে ইচ্ছেমতো পজিশন করুন এবং ডাউনলোড বাটনে ক্লিক করে নিমেষে পেয়ে যান আপনার ফ্রেম!"
                : "Super easy! Tap any frame below, upload your photo to position, zoom, and customize it, then download instantly in 1 click.";
        }

        // Birthday / জন্মদিন
        if (preg_match('/(জন্মদিন|birthday|bday|জন্মদিনের)/u', $lower)) {
            return $isBengali
                ? "জন্মদিনের শুভেচ্ছা জানানোর নান্দনিক ফ্রেম নিচে প্রস্তুত! যেকোনো একটি ফ্রেমে ট্যাপ করে আপনার ছবি ও তথ্য দিয়ে ডাউনলোড করে নিন:"
                : "Celebrate birthdays with personalized greeting frames! Tap any frame below to upload your photo and make your frame:";
        }

        // Victory Day / বিজয় দিবস
        if (preg_match('/(বিজয়|বিজয়|victory|১৬ ডিসেম্বর|স্বাধীনতা)/u', $lower)) {
            return $isBengali
                ? "মহান বিজয় দিবস ও জাতীয় উৎসবের জন্য লাল-সবুজের নান্দনিক ফ্রেম নিচে প্রস্তুত! যেকোনো একটি সিলেক্ট করে আপনার ছবি যুক্ত করুন:"
                : "Honoring Victory Day! Pick a national commemorative frame below to add your photo and celebrate:";
        }

        // Notice / Poster / Mahfil
        if (preg_match('/(নোটিশ|পোস্টার|মাহফিল|জুম|খুতবা|notice|poster|mahfil)/u', $lower)) {
            return $isBengali
                ? "মাহফিল ও বিশেষ অনুষ্ঠানের অফিশিয়াল নোটিশ পোস্টার ফ্রেম নিচে রয়েছে! তারিখ, সময় ও আপনার ছবি দিয়ে পোস্টার তৈরি করে নিন:"
                : "Official notice and event poster frames found! Customize with your details and photo below:";
        }

        // Found campaigns
        if (!empty($campaigns)) {
            $count = count($campaigns);
            return $isBengali
                ? "আপনার বর্ণনার সাথে মিল রেখে {$count}টি চমৎকার ফ্রেম পেয়েছি! নিচে যেকোনো একটি ফ্রেমে ট্যাপ করে আপনার ছবি ও তথ্য দিয়ে ডাউনলোড করে নিন:"
                : "Found {$count} matching frames for you! Tap any frame below to upload your photo and customize:";
        }

        // Fallback
        return $isBengali
            ? "আপনার খোঁজা বিষয়ের ফ্রেম তৈরির জন্য নিচে জনপ্রিয় ফ্রেমগুলো সাজিয়ে দেওয়া হলো। যেকোনো একটি বেছে নিয়ে ছবি আপলোড করতে পারেন:"
            : "Here are popular recommended frames for you. Pick any template below to add your photo:";
    }

    /**
     * Fallback campaigns when database search is empty or encounters an issue
     */
    protected function getFallbackCampaigns(): array
    {
        try {
            return Campaign::where('status', 'published')
                ->with(['category:id,name,name_bn,slug', 'frames'])
                ->orderByDesc('supporters_count')
                ->take(4)
                ->get()
                ->toArray();
        } catch (\Throwable $e) {
            return [];
        }
    }
}
