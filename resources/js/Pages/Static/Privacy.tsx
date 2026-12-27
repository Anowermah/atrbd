import React from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';

interface ContactInfo {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
}

export default function Privacy({ customContent, contactInfo }: { customContent?: string; contactInfo?: ContactInfo }) {
    const businessName = contactInfo?.name || 'ATRBD';
    const email = contactInfo?.email || 'info@atrbd.com';
    const phone = contactInfo?.phone || '+880 1777-028791';
    const address =
        contactInfo?.address ||
        'শিলন্দা, শিয়ালকোল, সিরাজগঞ্জ (Shilonda, Shialkol, Sirajganj, Bangladesh)';

    return (
        <MainLayout>
            <Head title="Privacy Policy" />

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
                <div className="space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-3 py-1 rounded-full">
                        Privacy & Security
                    </span>
                    <h1 className="text-3xl font-black text-gray-900 tracking-tight">Privacy Policy — {businessName}</h1>
                    <p className="text-xs text-gray-400">Last updated: December 2026 · Official Domain: https://atrbd.com</p>
                </div>

                <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 sm:p-10 space-y-6 text-sm text-gray-600 leading-relaxed">
                    {customContent ? (
                        <div className="whitespace-pre-wrap leading-relaxed">{customContent}</div>
                    ) : (
                        <>
                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-gray-900">1. Client-Side Image Processing</h2>
                                <p>
                                    {businessName} prioritizes user privacy. When you upload photos to customize campaign frames, image compositing, zooming, and adjustments occur locally within your browser using HTML5 Canvas. We do not automatically store your personal photos on our servers unless you explicitly opt-in to publish them to a public supporter gallery.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-gray-900">2. Information We Collect</h2>
                                <p>
                                    For registered accounts, we collect standard credentials such as your name, email address, phone number (when voluntarily verified), and profile details. For campaign creators, uploaded frame assets are hosted securely so supporters can access them.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-gray-900">3. Facebook / Meta & Social Media Integration</h2>
                                <p>
                                    When you voluntarily connect a Facebook Page or Instagram Business account through Meta OAuth in our Social Automation Studio, {businessName} requests only the permissions strictly required to publish scheduled photo cards, captions, and Reels on pages you manage. We never sell or share your Meta access tokens or page data with any third party.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-gray-900">4. User Data Deletion Instructions</h2>
                                <p>
                                    You may disconnect your Facebook Page or delete your {businessName} account at any time directly from your account dashboard (<code>/social-automation</code> or <code>/profile</code>). To request complete manual deletion of all associated data, email us at{' '}
                                    <a href={`mailto:${email}`} className="text-brand-600 font-bold hover:underline">{email}</a>{' '}
                                    with the subject &ldquo;Data Deletion Request&rdquo;, and we will permanently erase your records within 7 business days.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-gray-900">5. Cookies & Session Storage</h2>
                                <p>
                                    We use secure session cookies to remember your authenticated session and language preferences (Bengali/English). We do not sell user data to third-party ad brokers.
                                </p>
                            </section>

                            <section className="pt-4 border-t border-gray-100 space-y-1.5 text-xs">
                                <h2 className="text-base font-bold text-gray-900">6. Official Business Contact</h2>
                                <p><strong>Business Name:</strong> {businessName}</p>
                                <p><strong>Address:</strong> {address}</p>
                                <p><strong>Phone:</strong> <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="text-brand-600 hover:underline">{phone}</a></p>
                                <p><strong>Email:</strong> <a href={`mailto:${email}`} className="text-brand-600 hover:underline">{email}</a></p>
                                <p><strong>Website:</strong> <a href="https://atrbd.com" className="text-brand-600 hover:underline">https://atrbd.com</a></p>
                            </section>
                        </>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
