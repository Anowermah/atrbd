import React from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { MailCheck, Send, LogOut, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function VerifyEmail({ status }: { status?: string }) {
    const { auth, flash } = usePage().props as any;
    const { post, processing } = useForm({});

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('verification.send'));
    };

    return (
        <MainLayout>
            <Head title="ইমেইল ভেরিফিকেশন | ATRBD" />

            <div className="max-w-lg mx-auto px-4 py-12 sm:py-16">
                <div className="bg-white rounded-[24px] border border-emerald-100 shadow-card p-6 sm:p-8 text-center space-y-5">
                    <div className="w-16 h-16 mx-auto rounded-2xl emerald-gradient text-white flex items-center justify-center shadow-md">
                        <MailCheck className="w-8 h-8" />
                    </div>

                    <div className="space-y-2">
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900">আপনার ইমেইল ভেরিফাই করুন</h1>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            আমরা আপনার ইমেইল (<span className="font-extrabold text-brand-700">{auth?.user?.email}</span>)-এ একটি ভেরিফিকেশন লিংক পাঠিয়েছি। ইনবক্স বা স্প্যাম ফোল্ডার চেক করে লিংকটিতে ক্লিক করুন।
                        </p>
                    </div>

                    {(status === 'verification-link-sent' || flash?.success) && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-brand-600" />
                            <span>{flash?.success || 'আপনার ইমেইলে নতুন ভেরিফিকেশন লিংক পাঠানো হয়েছে!'}</span>
                        </div>
                    )}

                    {flash?.error && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{flash.error}</span>
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-3 pt-1">
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-3 rounded-full emerald-gradient text-white text-xs sm:text-sm font-extrabold shadow-md hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-all"
                        >
                            <Send className="w-4 h-4" />
                            <span>{processing ? 'পাঠানো হচ্ছে...' : 'পুনরায় ভেরিফিকেশন ইমেইল পাঠান'}</span>
                        </button>

                        <div className="flex items-center justify-between pt-2 text-xs font-bold">
                            <Link href="/dashboard" className="text-brand-700 hover:underline">
                                ড্যাশবোর্ডে ফিরে যান
                            </Link>
                            <Link
                                href={route('logout')}
                                method="post"
                                as="button"
                                className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600"
                            >
                                <LogOut className="w-3.5 h-3.5" /> লগআউট
                            </Link>
                        </div>
                    </form>
                </div>
            </div>
        </MainLayout>
    );
}
