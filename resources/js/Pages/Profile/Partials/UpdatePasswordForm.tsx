import InputError from '@/Components/InputError';
import { Transition } from '@headlessui/react';
import { useForm } from '@inertiajs/react';
import { FormEventHandler, useRef } from 'react';
import { CheckCircle2, KeyRound } from 'lucide-react';

export default function UpdatePasswordForm({
    className = '',
}: {
    className?: string;
}) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    const {
        data,
        setData,
        errors,
        put,
        reset,
        processing,
        recentlySuccessful,
    } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const updatePassword: FormEventHandler = (e) => {
        e.preventDefault();

        put('/password', {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (errs) => {
                if (errs.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }

                if (errs.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <section className={className}>
            <header>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-brand-600" />
                    <span>পাসওয়ার্ড পরিবর্তন করুন</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                    অ্যাকাউন্টের নিরাপত্তার জন্য কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।
                </p>
            </header>

            <form onSubmit={updatePassword} className="mt-5 space-y-4">
                <div>
                    <label htmlFor="current_password" className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        বর্তমান পাসওয়ার্ড
                    </label>
                    <input
                        id="current_password"
                        ref={currentPasswordInput}
                        value={data.current_password}
                        onChange={(e) => setData('current_password', e.target.value)}
                        type="password"
                        className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                        autoComplete="current-password"
                        placeholder="আপনার বর্তমান পাসওয়ার্ড লিখুন"
                    />
                    <InputError message={errors.current_password} className="mt-1.5" />
                </div>

                <div>
                    <label htmlFor="password" className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        নতুন পাসওয়ার্ড
                    </label>
                    <input
                        id="password"
                        ref={passwordInput}
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        type="password"
                        className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                        autoComplete="new-password"
                        placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)"
                    />
                    <InputError message={errors.password} className="mt-1.5" />
                </div>

                <div>
                    <label htmlFor="password_confirmation" className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        নতুন পাসওয়ার্ড নিশ্চিত করুন
                    </label>
                    <input
                        id="password_confirmation"
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        type="password"
                        className="w-full rounded-2xl border-slate-200 focus:border-brand-600 focus:ring-brand-600 text-sm font-semibold"
                        autoComplete="new-password"
                        placeholder="নতুন পাসওয়ার্ড আবার লিখুন"
                    />
                    <InputError message={errors.password_confirmation} className="mt-1.5" />
                </div>

                <div className="flex items-center gap-3 pt-1">
                    <button
                        type="submit"
                        disabled={processing}
                        className="px-6 py-2.5 rounded-full emerald-gradient text-white text-xs font-extrabold shadow-sm hover:opacity-95 disabled:opacity-50"
                    >
                        {processing ? 'সেভ হচ্ছে...' : 'পাসওয়ার্ড আপডেট করুন'}
                    </button>

                    <Transition
                        show={recentlySuccessful}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className="text-xs font-extrabold text-brand-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" /> সফলভাবে পরিবর্তিত হয়েছে
                        </p>
                    </Transition>
                </div>
            </form>
        </section>
    );
}
