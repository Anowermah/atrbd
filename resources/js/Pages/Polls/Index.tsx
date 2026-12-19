import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { BarChart3, CheckCircle2 } from 'lucide-react';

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

export default function PollsIndex({ polls: initialPolls }: { polls: PollItem[] }) {
    const [polls, setPolls] = useState<PollItem[]>(initialPolls);
    const [msg, setMsg] = useState('');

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
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
                    <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                        <BarChart3 className="w-6 h-6 text-brand-600" />
                        <span>পাবলিক পোল ও জনমত জরিপ</span>
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">আপনার মতামত দিন এবং রিয়েল-টাইম শতাংশ ফলাফল দেখুন।</p>
                </div>

                {msg && (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold">{msg}</div>
                )}

                <div className="space-y-5">
                    {polls.map((poll) => (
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
                    ))}
                </div>
            </div>
        </MainLayout>
    );
}
