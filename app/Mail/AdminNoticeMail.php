<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AdminNoticeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $noticeSubject,
        public string $noticeBody,
        public string $recipientName = 'সম্মানিত ব্যবহারকারী',
        public ?string $actionText = null,
        public ?string $actionUrl = null,
        public string $siteName = 'ATRBD',
        public string $contactEmail = 'info@atrbd.com',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->noticeSubject,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.admin-notice',
        );
    }
}
