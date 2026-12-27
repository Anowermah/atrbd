import React from 'react';
import { Head } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import PhotoEditor from '@/Components/PhotoEditor';

interface EditorPageProps {
    campaign: any;
}

export default function Editor({ campaign }: EditorPageProps) {
    return (
        <MainLayout>
            <Head title={`Photo Studio | ${campaign.title}`} />
            <h1 className="sr-only">{campaign.title_bn || campaign.title} — ফটো এডিটর স্টুডিও</h1>
            <PhotoEditor campaign={campaign} />
        </MainLayout>
    );
}

