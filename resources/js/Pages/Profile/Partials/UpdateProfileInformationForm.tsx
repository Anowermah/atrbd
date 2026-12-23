import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { Transition } from '@headlessui/react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';

export default function UpdateProfileInformation({
    mustVerifyEmail,
    status,
    className = '',
}: {
    mustVerifyEmail: boolean;
    status?: string;
    className?: string;
}) {
    const user = usePage().props.auth.user as any;
    const [phoneInput, setPhoneInput] = useState(user.phone || '');
    const [otpInput, setOtpInput] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

    const handleSendOtp = () => {
        setIsSendingOtp(true);
        router.post(
            '/phone/send-otp',
            { phone: phoneInput },
            {
                preserveScroll: true,
                onSuccess: () => setOtpSent(true),
                onFinish: () => setIsSendingOtp(false),
            }
        );
    };

    const handleVerifyOtp = () => {
        setIsVerifyingOtp(true);
        router.post(
            '/phone/verify-otp',
            { otp: otpInput },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOtpSent(false);
                    setOtpInput('');
                },
                onFinish: () => setIsVerifyingOtp(false),
            }
        );
    };

    const { data, setData, patch, errors, processing, recentlySuccessful } =
        useForm({
            name: user.name,
            email: user.email,
        });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        patch(route('profile.update'));
    };

    return (
        <section className={className}>
            <header>
                <h2 className="text-lg font-medium text-gray-900">
                    Profile Information
                </h2>

                <p className="mt-1 text-sm text-gray-600">
                    Update your account's profile information and email address.
                </p>
            </header>

            <form onSubmit={submit} className="mt-6 space-y-6">
                <div>
                    <InputLabel htmlFor="name" value="Name" />

                    <TextInput
                        id="name"
                        className="mt-1 block w-full"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        required
                        isFocused
                        autoComplete="name"
                    />

                    <InputError className="mt-2" message={errors.name} />
                </div>

                <div>
                    <InputLabel htmlFor="email" value="Email" />

                    <TextInput
                        id="email"
                        type="email"
                        className="mt-1 block w-full"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                        autoComplete="username"
                    />

                    <InputError className="mt-2" message={errors.email} />
                </div>

                {mustVerifyEmail && user.email_verified_at === null && (
                    <div>
                        <p className="mt-2 text-sm text-gray-800">
                            Your email address is unverified.
                            <Link
                                href={route('verification.send')}
                                method="post"
                                as="button"
                                className="rounded-md text-sm text-gray-600 underline hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                            >
                                Click here to re-send the verification email.
                            </Link>
                        </p>

                        {status === 'verification-link-sent' && (
                            <div className="mt-2 text-sm font-medium text-green-600">
                                A new verification link has been sent to your
                                email address.
                            </div>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-4">
                    <PrimaryButton disabled={processing}>Save</PrimaryButton>

                    <Transition
                        show={recentlySuccessful}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className="text-sm text-gray-600">
                            Saved.
                        </p>
                    </Transition>
                </div>
            </form>

            {/* Mobile Number & SMS OTP Verification */}
            <div className="mt-8 pt-6 border-t border-gray-200 space-y-4">
                <div>
                    <h3 className="text-base font-bold text-gray-900">
                        মোবাইল নম্বর ভেরিফিকেশন (SMS OTP)
                    </h3>
                    <p className="mt-1 text-xs text-gray-600">
                        আপনার সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর (যেমন: 017XXXXXXXX) যুক্ত করে OTP দিয়ে ভেরিফাই করুন।
                    </p>
                </div>

                {user.phone_verified_at ? (
                    <p className="text-xs font-bold text-emerald-600">
                        ✓ আপনার মোবাইল নম্বর ({user.phone}) ভেরিফাইড। পুনরায় OTP পাঠানোর প্রয়োজন নেই।
                    </p>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center gap-2">
                            <TextInput
                                type="tel"
                                value={phoneInput}
                                onChange={(e) => setPhoneInput(e.target.value)}
                                placeholder="017XXXXXXXX"
                                className="flex-1 min-w-[200px]"
                            />
                            <button
                                type="button"
                                onClick={handleSendOtp}
                                disabled={isSendingOtp || !phoneInput}
                                className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                            >
                                {isSendingOtp ? 'পাঠানো হচ্ছে...' : 'OTP কোড পাঠান'}
                            </button>
                        </div>

                        <p className="text-xs font-semibold text-amber-600">
                            ⚠ মোবাইল নম্বরটি এখনো ভেরিফাইড নয়।
                        </p>

                        {otpSent && (
                            <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200 space-y-2">
                                <label className="block text-xs font-bold text-indigo-900">
                                    আপনার মোবাইলে পাঠানো ৬ ডিজিটের OTP কোডটি লিখুন:
                                </label>
                                <div className="flex items-center gap-2">
                                    <TextInput
                                        type="text"
                                        maxLength={6}
                                        value={otpInput}
                                        onChange={(e) => setOtpInput(e.target.value)}
                                        placeholder="6-digit OTP"
                                        className="w-40 font-mono tracking-widest text-center"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleVerifyOtp}
                                        disabled={isVerifyingOtp || otpInput.length !== 6}
                                        className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                                    >
                                        {isVerifyingOtp ? 'যাচাই হচ্ছে...' : 'ভেরিফাই করুন'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}
