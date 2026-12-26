import React, { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { BarChart3, CheckCircle2, Search } from 'lucide-react';

interface PollOption {
    label: string;
    votes: number;
}

interface PollItem {
    id: number;
    question: string;
    question_bn?: string;
    category: string;
    options: PollOption[];
    total_votes: number;
    user_voted_index: number | null;
}

export default function PollsIndex({ polls: initialPolls, search = '' }: { polls: PollItem[]; search?: string }) {
    const [polls, setPolls] = useState<PollItem[]>(initialPolls);
    const [searchQuery, setSearchQuery] = useState(search);
    const [msg, setMsg] = useState('');

    const visiblePolls = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return polls;
        return polls.filter(
            (p) =>
                (p.question || '').toLowerCase().includes(q) ||
                (p.question_bn || '').toLowerCase().includes(q) ||
                (p.category || '').toLowerCase().includes(q)
        );
    }, [polls, searchQuery]);

    const vote = async (pollId: number, optionIndex: number) => {
        const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
        const resp = await fetch(`/polls/${pollId}/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrf,
                Accept: 'application/json',
            },
            body: JSON.stringify({ option_index: optionIndex }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.success) {
            setMsg(data.message || 'ভোট দিতে সমস্যা হয়েছে');
            return;
        }
        setPolls((prev) => prev.map((p) => (p.id === pollId ? data.poll : p)));
        setMsg('আপনার ভোট গ্রহণ করা হয়েছে!');
    };

    return (
        <MainLayout>
            <Head title="জনমত জরিপ ও পোল" />
            <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                            <BarChart3 className="w-6 h-6 text-brand-600" />
                            <span>পাবলিক পোল ও জনমত জরিপ</span>
                        </h1>
                        <p className="text-xs text-slate-500 mt-1">আপনার মতামত দিন এবং রিয়েল-টাইম শতাংশ ফলাফল দেখুন।</p>
                    </div>
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="পোল খুঁজুন..."
                            className="pl-8 pr-3 py-2 rounded-xl border-slate-200 text-xs font-semibold w-52 focus:border-brand-500 focus:ring-brand-500"
                        />
                    </div>
                </div>

                {msg && (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold">{msg}</div>
                )}

                <div className="space-y-5">
                    {visiblePolls.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-bold text-slate-500">
                            এই বিষয়ে কোনো পোল খুঁজে পাওয়া যায়নি।
                        </div>
                    ) : (
                        visiblePolls.map((poll) => (
                        <div key={poll.id} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                            <div className="flex items-start justify-between gap-3">
                                <h2 className="text-base font-extrabold text-slate-900">{poll.question_bn || poll.question}</h2>
                                <span className="text-xs font-bold text-slate-500 shrink-0">{poll.total_votes} ভোট</span>
                            </div>

                            <div className="space-y-2.5">
                                {poll.options.map((opt, idx) => {
                                    const pct = poll.total_votes > 0 ? Math.round((opt.votes / poll.total_votes) * 100) : 0;
                                    const isChosen = poll.user_voted_index === idx;
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={poll.user_voted_index !== null}
                                            onClick={() => vote(poll.id, idx)}
                                            className={`w-full text-left p-3 rounded-xl border relative overflow-hidden transition-all ${
                                                isChosen ? 'border-brand-600 ring-1 ring-brand-500' : 'border-slate-200 hover:border-brand-300'
                                            }`}
                                        >
                                            <div
                                                className="absolute inset-y-0 left-0 bg-brand-50 transition-all duration-500"
                                                style={{ width: `${pct}%` }}
                                            />
                                            <div className="relative z-10 flex items-center justify-between text-xs font-bold text-slate-800">
                                                <span className="flex items-center gap-1.5">
                                                    {isChosen && <CheckCircle2 className="w-4 h-4 text-brand-600" />}
                                                    {opt.label}
                                                </span>
                                                <span className="font-mono">{pct}% ({opt.votes})</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )))}
                </div>
            </div>
        </MainLayout>
    );
}
