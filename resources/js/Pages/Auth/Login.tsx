import Checkbox from '@/Components/Checkbox';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import SocialAuthButtons from '@/Components/SocialAuthButtons';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';
import { Mail, Smartphone, Loader2, CheckCircle2, ArrowLeft } from 'lucide-react';

export default function Login({
    status,
    canResetPassword,
}: {
    status?: string;
    canResetPassword: boolean;
}) {
    const { flash, platform_settings } = usePage().props as any;
    const loginNotice = flash?.login_required_notice as string | undefined;
    const smsOtpLoginEnabled = platform_settings?.enable_sms_otp_login !== false;

    const [loginMode, setLoginMode] = useState<'email' | 'otp'>('email');
    const [otpPhone, setOtpPhone] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [otpName, setOtpName] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [otpExistingUser, setOtpExistingUser] = useState(true);
    const [otpLoading, setOtpLoading] = useState(false);
    const [otpMessage, setOtpMessage] = useState('');
    const [otpError, setOtpError] = useState('');

    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    const getCsrf = () =>
        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';

    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setOtpLoading(true);
        setOtpError('');
        setOtpMessage('');
        try {
            const res = await fetch('/auth/otp/send', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({ phone: otpPhone }),
            });
            const json = await res.json();
            if (!res.ok || !json?.ok) {
                setOtpError(json?.message || 'OTP পাঠানো যায়নি। নম্বরটি যাচাই করুন।');
            } else {
                setOtpSent(true);
                setOtpExistingUser(Boolean(json.is_existing_user));
                setOtpMessage(json.message || 'আপনার মোবাইলে OTP পাঠানো হয়েছে।');
            }
        } catch {
            setOtpError('সার্ভারে সংযোগ করা যায়নি। আবার চেষ্টা করুন।');
        } finally {
            setOtpLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setOtpLoading(true);
        setOtpError('');
        try {
            const res = await fetch('/auth/otp/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrf(),
                    Accept: 'application/json',
                },
                body: JSON.stringify({ phone: otpPhone, otp: otpCode, name: otpName }),
            });
            const json = await res.json();
            if (!res.ok || !json?.ok) {
                setOtpError(json?.message || 'OTP যাচাই ব্যর্থ হয়েছে।');
            } else {
                window.location.href = json.redirect || '/dashboard';
            }
        } catch {
            setOtpError('সার্ভারে সংযোগ করা যায়নি। আবার চেষ্টা করুন।');
        } finally {
            setOtpLoading(false);
        }
    };

    return (
        <GuestLayout>
            <Head title="Log in" />

            <div className="text-center mb-6">
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">স্বাগতম ATRBD-তে</h1>
                <p className="text-sm text-gray-500 mt-1">চালিয়ে যেতে আপনার অ্যাকাউন্টে লগইন করুন</p>
            </div>

            {loginNotice && (
                <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold leading-relaxed flex flex-col gap-1">
                    <span>🔒 {loginNotice}</span>
                    <span className="text-[11px] text-amber-700 font-semibold">
                        লগইন করার পর আপনি সরাসরি আগের পেজে ফিরে যাবেন। নতুন হলে{' '}
                        <Link href={route('register')} className="underline font-extrabold text-brand-700">
                            ফ্রি অ্যাকাউন্ট তৈরি করুন
                        </Link>
                        ।
                    </span>
                </div>
            )}

            {status && (
                <div className="mb-4 text-sm font-medium text-green-600">
                    {status}
                </div>
            )}

            {/* Google & Facebook Social Login */}
            <SocialAuthButtons mode="login" />

            {/* Mode Switcher: Email/Password vs Mobile SMS OTP */}
            {smsOtpLoginEnabled && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200/80 mb-5 text-xs font-extrabold">
                    <button
                        type="button"
                        onClick={() => setLoginMode('email')}
                        className={`py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-all ${
                            loginMode === 'email' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Mail className="w-3.5 h-3.5" /> ইমেইল লগইন
                    </button>
                    <button
                        type="button"
                        onClick={() => setLoginMode('otp')}
                        className={`py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 transition-all ${
                            loginMode === 'otp' ? 'bg-white text-brand-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Smartphone className="w-3.5 h-3.5" /> মোবাইল OTP
                    </button>
                </div>
            )}

            {loginMode === 'otp' && smsOtpLoginEnabled ? (
                <div className="space-y-4">
                    {otpMessage && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>{otpMessage}</span>
                        </div>
                    )}
                    {otpError && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                            {otpError}
                        </div>
                    )}

                    {!otpSent ? (
                        <form onSubmit={handleSendOtp} className="space-y-4">
                            <div>
                                <InputLabel htmlFor="otp_phone" value="বাংলাদেশি মোবাইল নম্বর" />
                                <TextInput
                                    id="otp_phone"
                                    type="tel"
                                    value={otpPhone}
                                    onChange={(e) => setOtpPhone(e.target.value)}
                                    placeholder="017XXXXXXXX"
                                    required
                                    className="mt-1 block w-full font-mono"
                                />
                                <p className="text-[11px] text-slate-500 mt-1">
                                    পাসওয়ার্ড ছাড়াই ৬ ডিজিটের SMS OTP দিয়ে লগইন বা নতুন অ্যাকাউন্ট খুলুন।
                                </p>
                            </div>
                            <PrimaryButton className="w-full justify-center py-2.5" disabled={otpLoading}>
                                {otpLoading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                                {otpLoading ? 'OTP পাঠানো হচ্ছে...' : 'SMS OTP পাঠান'}
                            </PrimaryButton>
                        </form>
                    ) : (
                        <form onSubmit={handleVerifyOtp} className="space-y-4">
                            {!otpExistingUser && (
                                <div>
                                    <InputLabel htmlFor="otp_name" value="আপনার নাম (নতুন অ্যাকাউন্টের জন্য)" />
                                    <TextInput
                                        id="otp_name"
                                        type="text"
                                        value={otpName}
                                        onChange={(e) => setOtpName(e.target.value)}
                                        placeholder="আপনার পূর্ণ নাম লিখুন"
                                        className="mt-1 block w-full"
                                    />
                                </div>
                            )}

                            <div>
                                <InputLabel htmlFor="otp_code" value="৬ ডিজিটের OTP কোড" />
                                <TextInput
                                    id="otp_code"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={otpCode}
                                    onChange={(e) => setOtpCode(e.target.value)}
                                    placeholder="123456"
                                    required
                                    className="mt-1 block w-full font-mono text-center tracking-[0.35em] text-base font-black"
                                />
                            </div>

                            <PrimaryButton className="w-full justify-center py-2.5" disabled={otpLoading}>
                                {otpLoading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                                {otpLoading ? 'যাচাই হচ্ছে...' : 'ভেরিফাই ও লগইন করুন'}
                            </PrimaryButton>

                            <button
                                type="button"
                                onClick={() => {
                                    setOtpSent(false);
                                    setOtpCode('');
                                    setOtpError('');
                                }}
                                className="w-full text-center text-xs font-bold text-slate-500 hover:text-brand-700 inline-flex items-center justify-center gap-1"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" /> নম্বর পরিবর্তন করুন
                            </button>
                        </form>
                    )}
                </div>
            ) : (
                <form onSubmit={submit}>
                    <div>
                        <InputLabel htmlFor="email" value="Email" />

                        <TextInput
                            id="email"
                            type="email"
                            name="email"
                            value={data.email}
                            className="mt-1 block w-full"
                            autoComplete="username"
                            isFocused={true}
                            onChange={(e) => setData('email', e.target.value)}
                        />

                        <InputError message={errors.email} className="mt-2" />
                    </div>

                    <div className="mt-4">
                        <InputLabel htmlFor="password" value="Password" />

                        <TextInput
                            id="password"
                            type="password"
                            name="password"
                            value={data.password}
                            className="mt-1 block w-full"
                            autoComplete="current-password"
                            onChange={(e) => setData('password', e.target.value)}
                        />

                        <InputError message={errors.password} className="mt-2" />
                    </div>

                    <div className="mt-4 block">
                        <label className="flex items-center">
                            <Checkbox
                                name="remember"
                                checked={data.remember}
                                onChange={(e) =>
                                    setData(
                                        'remember',
                                        (e.target.checked || false) as false,
                                    )
                                }
                            />
                            <span className="ms-2 text-sm text-gray-600">
                                Remember me
                            </span>
                        </label>
                    </div>

                    <div className="mt-4 flex items-center justify-end">
                        {canResetPassword && (
                            <Link
                                href={route('password.request')}
                                className="rounded-md text-sm text-gray-600 underline hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
                            >
                                Forgot your password?
                            </Link>
                        )}

                        <PrimaryButton className="ms-4" disabled={processing}>
                            Log in
                        </PrimaryButton>
                    </div>

                    <div className="mt-6 text-center text-sm text-gray-500">
                        Don't have an account?{' '}
                        <Link
                            href={route('register')}
                            className="font-semibold text-brand-600 hover:text-brand-500 hover:underline"
                        >
                            Sign up
                        </Link>
                    </div>
                </form>
            )}
        </GuestLayout>
    );
}
