<!DOCTYPE html>
<html lang="bn">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $noticeSubject }}</title>
</head>
<body style="margin:0;padding:0;background-color:#f0fdf4;font-family:'Hind Siliguri',Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f0fdf4;padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #bbf7d0;box-shadow:0 12px 32px rgba(10,107,10,0.08);">
                    <!-- Header -->
                    <tr>
                        <td style="background:linear-gradient(135deg,#0a6b0a 0%,#047857 100%);padding:24px 32px;text-align:left;">
                            <table role="presentation" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td style="vertical-align:middle;padding-right:12px;">
                                        <img src="{{ url('/icons/icon-192.png?v=5') }}" alt="{{ $siteName }}" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:10px;border:1px solid rgba(255,255,255,0.28);">
                                    </td>
                                    <td style="vertical-align:middle;">
                                        <div style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.3px;line-height:1.1;">
                                            {{ $siteName }}
                                        </div>
                                        <div style="font-size:12px;color:#d1fae5;margin-top:3px;font-weight:600;">
                                            অফিসিয়াল নোটিশ · atrbd.com
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                        <td style="padding:32px;">
                            <p style="margin:0 0 14px 0;font-size:15px;font-weight:700;color:#0f172a;">
                                প্রিয় {{ $recipientName }},
                            </p>

                            <h1 style="margin:0 0 18px 0;font-size:20px;line-height:1.35;font-weight:800;color:#0a6b0a;">
                                {{ $noticeSubject }}
                            </h1>

                            <div style="font-size:14px;line-height:1.75;color:#334155;white-space:pre-line;">{{ $noticeBody }}</div>

                            @if(!empty($actionText) && !empty($actionUrl))
                                <div style="margin-top:26px;text-align:left;">
                                    <a href="{{ $actionUrl }}" style="display:inline-block;padding:12px 26px;background:linear-gradient(135deg,#0a6b0a 0%,#047857 100%);color:#ffffff;text-decoration:none;border-radius:999px;font-size:13px;font-weight:800;">
                                        {{ $actionText }}
                                    </a>
                                </div>
                            @endif
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 32px;text-align:center;">
                            <p style="margin:0;font-size:12px;color:#64748b;line-height:1.6;">
                                এই মেইলটি <strong>{{ $siteName }}</strong> অ্যাডমিন প্যানেল থেকে পাঠানো হয়েছে।<br>
                                যেকোনো প্রয়োজনে যোগাযোগ করুন:
                                <a href="mailto:{{ $contactEmail }}" style="color:#0a6b0a;font-weight:700;text-decoration:none;">{{ $contactEmail }}</a>
                            </p>
                            <p style="margin:8px 0 0 0;font-size:11px;color:#94a3b8;">
                                © {{ date('Y') }} {{ $siteName }} · <a href="{{ url('/') }}" style="color:#64748b;text-decoration:none;">atrbd.com</a>
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
