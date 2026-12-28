import React from 'react';

interface ErrorBoundaryState {
    hasError: boolean;
    message: string;
}

export default class AppErrorBoundary extends React.Component<
    { children: React.ReactNode },
    ErrorBoundaryState
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return {
            hasError: true,
            message: error?.message || 'Unexpected rendering error',
        };
    }

    componentDidCatch(error: Error): void {
        if (typeof console !== 'undefined') {
            console.error('[ATRBD UI ErrorBoundary]', error);
        }
    }

    render(): React.ReactNode {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <div className="min-h-screen flex items-center justify-center bg-emerald-50/50 p-4">
                <div className="max-w-md w-full bg-white rounded-3xl border border-emerald-200 shadow-xl p-6 text-center space-y-4">
                    <h1 className="text-lg font-black text-slate-900">পেজটি লোড করতে সমস্যা হয়েছে</h1>
                    <p className="text-xs text-slate-600 leading-relaxed">
                        একটি অস্থায়ী UI এরর হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন অথবা হোমপেজে ফিরে যান।
                    </p>
                    {this.state.message && (
                        <pre className="text-[10px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-left overflow-x-auto whitespace-pre-wrap">
                            {this.state.message}
                        </pre>
                    )}
                    <div className="flex items-center justify-center gap-2 pt-1">
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="px-5 py-2 rounded-full emerald-gradient text-white text-xs font-extrabold"
                        >
                            রিলোড করুন
                        </button>
                        <a
                            href="/"
                            className="px-5 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold"
                        >
                            হোমপেজ
                        </a>
                    </div>
                </div>
            </div>
        );
    }
}
