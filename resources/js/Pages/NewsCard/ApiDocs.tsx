import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { ArrowLeft, Check, CheckCircle2, Code2, Copy, Download, ShieldCheck, Terminal, Zap } from 'lucide-react';

interface ApiDocsProps {
    webhookUrl?: string;
    appUrl?: string;
    wpPluginEnabled?: boolean;
    hasPortalKey?: boolean;
}

export default function ApiDocs({
    webhookUrl = 'https://atrbd.com/api/v1/news-card/webhook',
    appUrl = 'https://atrbd.com',
    wpPluginEnabled = true,
    hasPortalKey = false,
}: ApiDocsProps) {
    const [lang, setLang] = useState<'curl' | 'php' | 'js' | 'test'>('curl');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const snippets: Record<typeof lang, string> = {
        curl: `curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -H "X-API-Key: atr_YOUR_PORTAL_API_KEY" \\
  -d '{
    "title": "ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬",
    "url": "https://yoursite.com/news/123",
    "image_url": "https://yoursite.com/uploads/photo.jpg"
  }'`,
        php: `<?php
$ch = curl_init('${webhookUrl}');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Accept: application/json',
        'X-API-Key: atr_YOUR_PORTAL_API_KEY',
    ],
    CURLOPT_POSTFIELDS => json_encode([
        'title' => 'ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬',
        'url' => 'https://yoursite.com/news/123',
        'image_url' => 'https://yoursite.com/uploads/photo.jpg',
    ], JSON_UNESCAPED_UNICODE),
]);
$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);`,
        js: `const res = await fetch('${webhookUrl}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-API-Key': 'atr_YOUR_PORTAL_API_KEY',
  },
  body: JSON.stringify({
    title: 'ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬',
    url: 'https://yoursite.com/news/123',
    image_url: 'https://yoursite.com/uploads/photo.jpg',
  }),
});
const data = await res.json();
console.log(data.card_image_url);`,
        test: `curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -H "X-API-Key: atr_YOUR_PORTAL_API_KEY" \\
  -d '{ "test": true }'`,
    };

    const sampleResponse = `{
  "success": true,
  "status": "posted",
  "card_rendered": true,
  "card_image_url": "${appUrl}/storage/social_cards/card_example.png",
  "fb_post_id": "1234567890_987654321",
  "message": "Webhook received & branded HD card generated.",
  "log": {
    "id": 42,
    "article_url": "https://yoursite.com/news/123",
    "article_title": "ঢাকায় শুরু হলো প্রযুক্তি মেলা ২০২৬",
    "status": "posted",
    "message": "Webhook received & branded HD card generated."
  }
}`;

    const copyText = async (key: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 1800);
        } catch {
            // clipboard blocked
        }
    };

    return (
        <MainLayout>
            <Head title="WordPress প্লাগইন ও Developer REST API ডকুমেন্টেশন — ATRBD" />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
                <Link
                    href="/news-card/automation"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-brand-700"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span>নিউজ পাইলট ড্যাশবোর্ডে ফিরুন</span>
                </Link>

                {/* Hero & WordPress Plugin Card */}
                <div className="rounded-3xl emerald-gradient text-white p-6 sm:p-8 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2 max-w-2xl">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold">
                            <Code2 className="w-3.5 h-3.5" />
                            <span>v1.1.0 · Gutenberg Safe · CSRF Exempt</span>
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            WordPress প্লাগইন ও REST Webhook API
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                            WordPress, Laravel বা যেকোনো কাস্টম নিউজ পোর্টাল থেকে নতুন পোস্ট প্রকাশের সাথে সাথে অটোমেটিক HD বাংলা ফটোকার্ড তৈরি ও Facebook পেজে অটো-পোস্ট (ফার্স্ট কমেন্টে লিংকসহ) চালু করুন।
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
                        {wpPluginEnabled && (
                            <a
                                href="/news-card/wordpress-plugin/download"
                                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-brand-700 hover:bg-emerald-50 text-xs font-black shadow-md transition-all"
                            >
                                <Download className="w-4 h-4" />
                                <span>WordPress প্লাগইন (.zip)</span>
                            </a>
                        )}
                        <Link
                            href="/news-card/automation"
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold transition-all"
                        >
                            <Zap className="w-4 h-4" />
                            <span>{hasPortalKey ? 'API Key দেখুন' : 'API Key তৈরি করুন'}</span>
                        </Link>
                    </div>
                </div>

                {/* WordPress 3-Step Setup */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-emerald-100 dark:border-slate-800 p-6 shadow-xs space-y-4">
                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <span>WordPress সেটআপ গাইড (৩ ধাপ)</span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1">
                            <p className="font-black text-brand-700 dark:text-emerald-400">ধাপ ১ · প্লাগইন আপলোড</p>
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                ZIP ডাউনলোড করে WordPress Admin → Plugins → Add New → Upload Plugin থেকে ইনস্টল ও অ্যাক্টিভেট করুন।
                            </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1">
                            <p className="font-black text-brand-700 dark:text-emerald-400">ধাপ ২ · API Key বসান</p>
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                Settings → ATRBD Photocard-এ গিয়ে নিউজ পাইলট থেকে পাওয়া আপনার `atr_...` API Key ও Endpoint সেভ করুন।
                            </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-1">
                            <p className="font-black text-brand-700 dark:text-emerald-400">ধাপ ৩ · Test Connection</p>
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                “Test Connection to ATRBD” বাটনে ক্লিক করে সংযোগ নিশ্চিত করুন। v1.1 Gutenberg Featured Image সেভ হওয়ার পরে ফায়ার হয়।
                            </p>
                        </div>
                    </div>
                </div>

                {/* Endpoint & Code Examples */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-black">POST</span>
                            <code className="text-xs sm:text-sm font-bold text-slate-900 dark:text-emerald-300 truncate">{webhookUrl}</code>
                        </div>
                        <button
                            type="button"
                            onClick={() => copyText('endpoint', webhookUrl)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-xs font-bold text-slate-700 dark:text-slate-200"
                        >
                            {copiedKey === 'endpoint' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedKey === 'endpoint' ? 'কপি হয়েছে' : 'URL কপি'}</span>
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 p-1 gap-1">
                            {([
                                ['curl', 'cURL'],
                                ['php', 'PHP'],
                                ['js', 'JavaScript'],
                                ['test', 'Test Ping'],
                            ] as const).map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setLang(key)}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold transition-all ${
                                        lang === key ? 'emerald-gradient text-white shadow-2xs' : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={() => copyText('snippet', snippets[lang])}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                        >
                            {copiedKey === 'snippet' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedKey === 'snippet' ? 'কপি হয়েছে' : 'কোড কপি'}</span>
                        </button>
                    </div>

                    <pre className="p-4 rounded-2xl bg-slate-950 text-emerald-300 text-xs overflow-x-auto leading-relaxed">
                        {snippets[lang]}
                    </pre>

                    <div className="space-y-2">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Terminal className="w-4 h-4 text-brand-600" />
                            <span>নমুনা JSON রেসপন্স (200 OK)</span>
                        </h3>
                        <pre className="p-4 rounded-2xl bg-slate-900 text-sky-200 text-xs overflow-x-auto leading-relaxed">
                            {sampleResponse}
                        </pre>
                    </div>

                    <div className="overflow-x-auto">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-brand-600" />
                            <span>HTTP স্ট্যাটাস কোড ও নিরাপত্তা</span>
                        </h3>
                        <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                <tr>
                                    <th className="p-2.5 font-extrabold">কোড</th>
                                    <th className="p-2.5 font-extrabold">অর্থ</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                                <tr><td className="p-2.5 font-mono font-bold text-emerald-700">200</td><td className="p-2.5">সফল — কার্ড তৈরি হয়েছে (অথবা <code>test: true</code> সংযোগ নিশ্চিত হয়েছে)।</td></tr>
                                <tr><td className="p-2.5 font-mono font-bold text-rose-700">401</td><td className="p-2.5"><code>X-API-Key</code> ফাঁকা, ভুল বা নিষ্ক্রিয়।</td></tr>
                                <tr><td className="p-2.5 font-mono font-bold text-amber-700">422</td><td className="p-2.5">প্রয়োজনীয় ফিল্ড (<code>title</code> বা বৈধ <code>url</code>) অনুপস্থিত।</td></tr>
                                <tr><td className="p-2.5 font-mono font-bold text-amber-700">429</td><td className="p-2.5">রেট লিমিট অতিক্রান্ত (মিনিটে সর্বোচ্চ ৬০টি রিকোয়েস্ট)।</td></tr>
                                <tr><td className="p-2.5 font-mono font-bold text-slate-700 dark:text-slate-300">503</td><td className="p-2.5">প্ল্যাটফর্ম রক্ষণাবেক্ষণ মোডে রয়েছে।</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Other Public Read-Only APIs */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-3">
                    <h2 className="text-base font-black text-slate-900 dark:text-white">অন্যান্য পাবলিক API এন্ডপয়েন্ট (GET)</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {[
                            { path: '/api/daily-card/data?district=dhaka', desc: '৬৪ জেলার তারিখ, নামাজ ও আবহাওয়ার ডেটা' },
                            { path: '/api/search/global?q=eid', desc: 'ফ্রেম, রিসোর্স ও ক্রিয়েটর গ্লোবাল সার্চ' },
                            { path: '/api/tools/frames-search?q=eid', desc: 'BG রিমুভারের জন্য ফ্রেম তালিকা' },
                            { path: '/monitor/feed', desc: 'নিউজরুম লাইভ ব্রেকিং নিউজ ফিড' },
                        ].map((ep) => (
                            <div key={ep.path} className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3">
                                <code className="text-[11px] font-bold text-brand-700 dark:text-emerald-400 break-all">GET {ep.path}</code>
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">{ep.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
