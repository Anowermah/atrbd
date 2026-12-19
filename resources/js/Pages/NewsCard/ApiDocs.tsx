import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { Code2, ArrowLeft } from 'lucide-react';

export default function ApiDocs() {
    return (
        <MainLayout>
            <Head title="News Pilot Developer API Docs" />
            <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
                <Link href="/news-card/automation" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <ArrowLeft className="w-4 h-4" /> নিউজ পাইলট ড্যাশবোর্ডে ফিরুন
                </Link>
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs">
                    <div className="flex items-center gap-2.5">
                        <Code2 className="w-6 h-6 text-brand-600" />
                        <h1 className="text-2xl font-extrabold text-slate-900">News Pilot Webhook & Developer API</h1>
                    </div>
                    <p className="text-sm text-slate-600">
                        WordPress, Laravel বা যেকোনো কাস্টম পোর্টাল থেকে নতুন আর্টিকেল প্রকাশের সাথে সাথে নিচের এন্ডপয়েন্টে POST রিকোয়েস্ট পাঠিয়ে অটোমেটিক নিউজ কার্ড ও Facebook পোস্ট ট্রিগার করতে পারেন।
                    </p>
                    <pre className="p-4 rounded-2xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto">{`POST /api/v1/news-card/webhook
Headers:
  X-API-Key: <YOUR_PORTAL_API_KEY>
  Content-Type: application/json

Body:
{
  "title": "আপনার নিউজের শিরোনাম",
  "url": "https://yoursite.com/news/123",
  "image_url": "https://yoursite.com/uploads/photo.jpg"
}`}</pre>
                </div>
            </div>
        </MainLayout>
    );
}
