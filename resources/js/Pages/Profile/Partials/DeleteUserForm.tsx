import InputError from '@/Components/InputError';
import Modal from '@/Components/Modal';
import { useForm } from '@inertiajs/react';
import { FormEventHandler, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

export default function DeleteUserForm({
    className = '',
}: {
    className?: string;
}) {
    const [confirmingUserDeletion, setConfirmingUserDeletion] = useState(false);
    const passwordInput = useRef<HTMLInputElement>(null);

    const {
        data,
        setData,
        delete: destroy,
        processing,
        reset,
        errors,
        clearErrors,
    } = useForm({
        password: '',
    });

    const confirmUserDeletion = () => {
        setConfirmingUserDeletion(true);
    };

    const deleteUser: FormEventHandler = (e) => {
        e.preventDefault();

        destroy('/profile', {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        setConfirmingUserDeletion(false);
        clearErrors();
        reset();
    };

    return (
        <section className={`space-y-4 ${className}`}>
            <header>
                <h2 className="text-base font-black text-slate-900">
                    অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলুন
                </h2>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    অ্যাকাউন্ট ডিলিট করলে আপনার তৈরি ফ্রেম, ডেটা ও ওয়ালেট ইতিহাস স্থায়ীভাবে মুছে যাবে। ডিলিট করার আগে প্রয়োজনীয় ফাইল ডাউনলোড করে রাখুন।
                </p>
            </header>

            <button
                type="button"
                onClick={confirmUserDeletion}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs"
            >
                <Trash2 className="w-3.5 h-3.5" />
                <span>অ্যাকাউন্ট ডিলিট করুন</span>
            </button>

            <Modal show={confirmingUserDeletion} onClose={closeModal}>
                <form onSubmit={deleteUser} className="p-6 space-y-4">
                    <h2 className="text-base font-black text-slate-900">
                        আপনি কি নিশ্চিতভাবে অ্যাকাউন্টটি ডিলিট করতে চান?
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                        এটি স্থায়ী অ্যাকশন — একবার ডিলিট হলে আর ফিরিয়ে আনা যাবে না। নিশ্চিত করতে আপনার বর্তমান পাসওয়ার্ড দিন।
                    </p>

                    <div>
                        <label htmlFor="delete_account_password" className="sr-only">
                            পাসওয়ার্ড
                        </label>
                        <input
                            id="delete_account_password"
                            type="password"
                            name="password"
                            ref={passwordInput}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full rounded-2xl border-slate-200 focus:border-rose-500 focus:ring-rose-500 text-sm font-semibold"
                            autoFocus
                            placeholder="আপনার বর্তমান পাসওয়ার্ড লিখুন"
                        />
                        <InputError message={errors.password} className="mt-1.5" />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                        <button
                            type="button"
                            onClick={closeModal}
                            className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold"
                        >
                            বাতিল
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold disabled:opacity-50"
                        >
                            {processing ? 'ডিলিট হচ্ছে...' : 'স্থায়ীভাবে ডিলিট করুন'}
                        </button>
                    </div>
                </form>
            </Modal>
        </section>
    );
}
