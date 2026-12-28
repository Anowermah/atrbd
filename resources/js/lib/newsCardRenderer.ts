import { drawCanvasQrBadge, drawStyledTextLine, getFontStack, parseHighlightSegments } from './canvasTextHelpers';

export interface NewsCardTemplateConfig {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    category: string;
    style_key: string;
    is_premium: boolean;
    is_no_photo: boolean;
    config?: {
        bg?: string;
        accent?: string;
        text?: string;
        layout?: string;
    };
}

export interface NewsCardPayload {
    headline: string;
    subtitle?: string;
    categoryBadge?: string;
    orgName?: string;
    logoImg?: HTMLImageElement | null;
    sponsorAdImg?: HTMLImageElement | null;
    photos?: HTMLImageElement[];
    ratio: '4:5' | '1:1' | '16:9' | '9:16';
    photoEffect?: 'none' | 'blur_backdrop' | 'bw_dramatic';
    fontFamily: string;
    primaryColor?: string;
    highlightColor?: string;
    useBrandColors?: boolean;
    moduleType: 'standard' | 'breaking' | 'quote' | 'obituary' | 'poll' | 'score' | 'talkshow' | 'top10';
    moduleData?: {
        quoteAuthor?: string;
        pollOptionA?: string;
        pollOptionB?: string;
        scoreLeft?: string;
        scoreRight?: string;
        scoreLabel?: string;
        talkshowGuest?: string;
        talkshowTime?: string;
        top10Items?: string;
    };
    showDate?: boolean;
    showWatermark?: boolean;
    watermarkText?: string;
    qrCanvas?: HTMLCanvasElement | null;
}

function drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
): void {
    const imgRatio = img.width / Math.max(1, img.height);
    const boxRatio = dw / Math.max(1, dh);
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (imgRatio > boxRatio) {
        sw = img.height * boxRatio;
        sx = (img.width - sw) / 2;
    } else {
        sh = img.width / boxRatio;
        sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapStyledLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    fontSpec: string,
    maxLines: number = 4,
): string[] {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    ctx.save();
    ctx.font = fontSpec;
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        const plain = test.replace(/\*([^*]+)\*/g, '$1');
        if (ctx.measureText(plain).width > maxWidth && current) {
            lines.push(current);
            current = word;
            if (lines.length >= maxLines - 1) {
                break;
            }
        } else {
            current = test;
        }
    }
    if (current && lines.length < maxLines) {
        lines.push(current);
    }
    ctx.restore();
    return lines;
}

export function renderNewsCardToCanvas(
    canvas: HTMLCanvasElement,
    template: NewsCardTemplateConfig,
    payload: NewsCardPayload,
): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = payload.ratio === '16:9' ? 1280 : 1080;
    const height =
        payload.ratio === '4:5'
            ? 1350
            : payload.ratio === '16:9'
              ? 720
              : payload.ratio === '9:16'
                ? 1920
                : 1080;
    canvas.width = width;
    canvas.height = height;

    const tplBg = template.config?.bg || '#FFFFFF';
    const accent = payload.useBrandColors && payload.primaryColor ? payload.primaryColor : (template.config?.accent || '#D32F2F');
    const highlight = payload.highlightColor || '#FACC15';
    const textColor = template.config?.text || '#0F172A';
    const layout = template.config?.layout || 'top_image_bottom_headline';
    const fontFamily = payload.fontFamily || 'Hind Siliguri';
    const fontStack = getFontStack(fontFamily);

    // 1. Base Background
    ctx.fillStyle = tplBg;
    ctx.fillRect(0, 0, width, height);

    const photos = payload.photos || [];
    const isTop10 = payload.moduleType === 'top10';
    const isNoPhoto = isTop10 || template.is_no_photo || photos.length === 0;
    const isDarkTheme = tplBg.toLowerCase() !== '#ffffff' && tplBg.toLowerCase() !== '#faf8f5' && tplBg.toLowerCase() !== '#fffbeb';

    // 2. Photo Zone (Single or Multi-Photo up to 4)
    if (!isNoPhoto) {
        const isFullBleed = layout.includes('full_bleed') || layout.includes('split_overlay') || layout.includes('dark_glass') || payload.ratio === '16:9';
        const photoH = payload.ratio === '16:9'
            ? height
            : isFullBleed
              ? Math.round(height * 0.66)
              : Math.round(height * 0.50);
        const padX = isFullBleed ? 0 : 44;
        const padY = isFullBleed ? 0 : 110;
        const boxW = width - padX * 2;
        const boxH = photoH;

        ctx.save();
        if (!isFullBleed && typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(padX, padY, boxW, boxH, 24);
            ctx.clip();
        }

        const effect = payload.photoEffect || 'none';
        if (effect === 'bw_dramatic') {
            ctx.filter = 'grayscale(100%) contrast(118%)';
        }

        if (photos.length === 1) {
            if (effect === 'blur_backdrop') {
                ctx.save();
                ctx.filter = 'blur(18px) brightness(0.65)';
                drawCoverImage(ctx, photos[0], padX - 24, padY - 24, boxW + 48, boxH + 48);
                ctx.restore();
                // Draw sharp centered foreground photo with soft shadow
                const fgScale = Math.min((boxW * 0.84) / Math.max(1, photos[0].width), (boxH * 0.88) / Math.max(1, photos[0].height));
                const fgW = photos[0].width * fgScale;
                const fgH = photos[0].height * fgScale;
                const fgX = padX + (boxW - fgW) / 2;
                const fgY = padY + (boxH - fgH) / 2;
                ctx.save();
                ctx.shadowColor = 'rgba(0,0,0,0.45)';
                ctx.shadowBlur = 24;
                if (typeof ctx.roundRect === 'function') {
                    ctx.beginPath();
                    ctx.roundRect(fgX, fgY, fgW, fgH, 22);
                    ctx.clip();
                }
                ctx.drawImage(photos[0], fgX, fgY, fgW, fgH);
                ctx.restore();
            } else {
                drawCoverImage(ctx, photos[0], padX, padY, boxW, boxH);
            }
        } else if (photos.length === 2) {
            const halfW = (boxW - 8) / 2;
            drawCoverImage(ctx, photos[0], padX, padY, halfW, boxH);
            drawCoverImage(ctx, photos[1], padX + halfW + 8, padY, halfW, boxH);
        } else if (photos.length === 3) {
            const leftW = Math.round(boxW * 0.56);
            const rightW = boxW - leftW - 8;
            const halfH = (boxH - 8) / 2;
            drawCoverImage(ctx, photos[0], padX, padY, leftW, boxH);
            drawCoverImage(ctx, photos[1], padX + leftW + 8, padY, rightW, halfH);
            drawCoverImage(ctx, photos[2], padX + leftW + 8, padY + halfH + 8, rightW, halfH);
        } else {
            const halfW = (boxW - 8) / 2;
            const halfH = (boxH - 8) / 2;
            drawCoverImage(ctx, photos[0], padX, padY, halfW, halfH);
            drawCoverImage(ctx, photos[1], padX + halfW + 8, padY, halfW, halfH);
            drawCoverImage(ctx, photos[2], padX, padY + halfH + 8, halfW, halfH);
            drawCoverImage(ctx, photos[3], padX + halfW + 8, padY + halfH + 8, halfW, halfH);
        }
        ctx.restore();

        if (isFullBleed) {
            const grad = ctx.createLinearGradient(0, Math.round(height * 0.30), 0, height);
            grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
            grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.85)');
            grad.addColorStop(1, tplBg);
            ctx.fillStyle = grad;
            ctx.fillRect(0, Math.round(height * 0.30), width, height);
        }
    } else {
        // Decorative typography border for No-Photo cards
        ctx.save();
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, 18);
        ctx.fillRect(0, height - 18, width, 18);
        ctx.globalAlpha = 0.08;
        ctx.beginPath();
        ctx.arc(width - 100, 140, 220, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 3. Top Header Bar (Org Name / Logo + Category / Breaking Badge + Date)
    ctx.save();
    const headerY = 58;
    if (payload.logoImg) {
        const logoH = 54;
        const logoW = Math.min(180, (payload.logoImg.width / Math.max(1, payload.logoImg.height)) * logoH);
        ctx.drawImage(payload.logoImg, 48, headerY - logoH / 2, logoW, logoH);
    }
    const orgX = payload.logoImg ? 130 : 48;
    if (payload.orgName?.trim() && !payload.logoImg) {
        ctx.fillStyle = isDarkTheme ? '#FFFFFF' : '#0F172A';
        ctx.font = `800 32px ${fontStack}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(payload.orgName.trim(), orgX, headerY);
    }

    // Category or Breaking Badge
    const badgeLabel = payload.moduleType === 'breaking'
        ? '🔴 ব্রেকিং নিউজ'
        : payload.moduleType === 'obituary'
            ? '🕯️ শোক সংবাদ'
            : payload.moduleType === 'top10'
                ? '📰 রাতের সেরা শিরোনাম'
                : (payload.categoryBadge?.trim() || 'সংবাদ');

    ctx.font = `800 24px ${fontStack}`;
    const badgeW = Math.min(340, ctx.measureText(badgeLabel).width + 44);
    const badgeX = width - badgeW - 44;
    ctx.fillStyle = payload.moduleType === 'obituary' ? '#27272A' : accent;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(badgeX, headerY - 24, badgeW, 48, 24);
    } else {
        ctx.rect(badgeX, headerY - 24, badgeW, 48);
    }
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, badgeX + badgeW / 2, headerY + 1);
    ctx.restore();

    // 4. Headline & Module Content Block
    if (isTop10) {
        const topTitleY = 148;
        drawStyledTextLine(ctx, payload.headline || 'আজকের সেরা *১০টি* শিরোনাম', width / 2, topTitleY, {
            fontWeight: 800,
            fontSize: payload.ratio === '16:9' ? 40 : 48,
            fontFamily,
            color: textColor,
            highlightColor: highlight,
            align: 'center',
        });

        const rawItems = (payload.moduleData?.top10Items || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, payload.ratio === '16:9' ? 5 : 10);
        const list = rawItems.length > 0
            ? rawItems
            : [
                'সারা দেশে ডিজিটাল সেবা সম্প্রসারণে নতুন উদ্যোগ',
                'আবহাওয়া অধিদপ্তরের আগামী ২৪ ঘণ্টার পূর্বাভাস',
                'জাতীয় ক্রিকেট দলের নতুন সিরিজের সূচি ঘোষণা',
                'শিক্ষাপ্রতিষ্ঠানে প্রযুক্তি ল্যাব স্থাপনের ঘোষণা',
                'রাজধানীতে যানজট নিরসনে নতুন ট্রাফিক পরিকল্পনা',
            ];

        const availH = height - 290;
        const rowH = Math.min(92, Math.floor(availH / Math.max(1, list.length)));
        const bnNums = ['১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '১০'];
        const listFontSize = rowH < 64 ? 22 : 26;

        list.forEach((item, idx) => {
            const ry = 200 + idx * rowH;
            ctx.save();
            ctx.fillStyle = isDarkTheme ? 'rgba(255,255,255,0.09)' : '#F8FAFC';
            ctx.strokeStyle = isDarkTheme ? 'rgba(255,255,255,0.16)' : '#E2E8F0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(52, ry, width - 104, rowH - 12, 16);
            } else {
                ctx.rect(52, ry, width - 104, rowH - 12);
            }
            ctx.fill();
            ctx.stroke();

            // Number pill
            ctx.fillStyle = accent;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(66, ry + 8, 48, rowH - 28, 12);
            } else {
                ctx.rect(66, ry + 8, 48, rowH - 28);
            }
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 ${listFontSize}px ${fontStack}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(bnNums[idx] || String(idx + 1), 90, ry + (rowH - 12) / 2 + 1);

            ctx.fillStyle = isDarkTheme ? '#FFFFFF' : '#0F172A';
            ctx.font = `700 ${listFontSize}px ${fontStack}`;
            ctx.textAlign = 'left';
            const maxChars = payload.ratio === '16:9' ? 68 : 48;
            const clipped = item.length > maxChars ? `${item.slice(0, maxChars - 1)}…` : item;
            ctx.fillText(clipped, 130, ry + (rowH - 12) / 2 + 1);
            ctx.restore();
        });
    } else {
    const textStartY = isNoPhoto
        ? Math.round(height * 0.28)
        : payload.ratio === '16:9'
          ? Math.round(height * 0.56)
          : (layout.includes('full_bleed') || layout.includes('split_overlay') || layout.includes('dark_glass')
            ? Math.round(height * 0.60)
            : Math.round(height * 0.65));

    const headlineFontSize = payload.ratio === '16:9' ? 46 : (isNoPhoto ? 64 : 54);
    const lineHeight = Math.round(headlineFontSize * 1.32);
    const headlineLines = wrapStyledLines(
        ctx,
        payload.headline || 'শিরোনাম লিখুন...',
        width - 110,
        `800 ${headlineFontSize}px ${fontStack}`,
        4,
    );

    if (payload.moduleType === 'quote') {
        ctx.save();
        ctx.fillStyle = accent;
        ctx.font = `900 110px Georgia, serif`;
        ctx.fillText('“', 44, textStartY - 30);
        ctx.restore();
    }

    headlineLines.forEach((line, i) => {
        drawStyledTextLine(ctx, line, width / 2, textStartY + i * lineHeight, {
            fontWeight: 800,
            fontSize: headlineFontSize,
            fontFamily,
            color: textColor,
            highlightColor: highlight,
            shadowColor: isDarkTheme ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.08)',
            shadowBlur: isDarkTheme ? 8 : 0,
            align: 'center',
        });
    });

    const afterHeadlineY = textStartY + headlineLines.length * lineHeight + 18;

    // Subtitle / Quote Author / Talkshow Guest
    const subText = payload.moduleType === 'quote' && payload.moduleData?.quoteAuthor
        ? `— ${payload.moduleData.quoteAuthor}`
        : payload.moduleType === 'talkshow' && payload.moduleData?.talkshowGuest
            ? `অতিথি: ${payload.moduleData.talkshowGuest} ${payload.moduleData?.talkshowTime ? `· ${payload.moduleData.talkshowTime}` : ''}`
            : (payload.subtitle || '');

    if (subText.trim()) {
        const subLines = wrapStyledLines(ctx, subText, width - 140, `600 30px ${fontStack}`, 2);
        subLines.forEach((line, idx) => {
            drawStyledTextLine(ctx, line, width / 2, afterHeadlineY + idx * 42, {
                fontWeight: 600,
                fontSize: 30,
                fontFamily,
                color: isDarkTheme ? 'rgba(255,255,255,0.86)' : '#475569',
                highlightColor: highlight,
                align: 'center',
            });
        });
    }

    // Specialized Module Boxes (Poll / Score)
    const moduleY = height - 185;
    if (payload.moduleType === 'poll') {
        const optA = payload.moduleData?.pollOptionA || '👍 হ্যাঁ / সমর্থন';
        const optB = payload.moduleData?.pollOptionB || '👎 না / ভিন্নমত';
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(60, moduleY, 455, 76, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.strokeStyle = '#EF4444';
        ctx.beginPath();
        ctx.roundRect(565, moduleY, 455, 76, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isDarkTheme ? '#FFFFFF' : '#0F172A';
        ctx.font = `700 28px ${fontStack}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(optA, 287, moduleY + 38);
        ctx.fillText(optB, 792, moduleY + 38);
        ctx.restore();
    } else if (payload.moduleType === 'score') {
        const left = payload.moduleData?.scoreLeft || 'দল ক: ২';
        const right = payload.moduleData?.scoreRight || 'দল খ: ১';
        ctx.save();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(140, moduleY, 800, 78, 20);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = `800 32px ${fontStack}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${left}   VS   ${right}`, width / 2, moduleY + 39);
        ctx.restore();
    }
    }

    // 5. Footer Strip (Date + Org Domain) or Sponsor Ad Banner
    const footerY = payload.sponsorAdImg ? height - 180 : height - 78;
    ctx.save();
    ctx.fillStyle = isDarkTheme ? 'rgba(255,255,255,0.12)' : '#F1F5F9';
    ctx.fillRect(0, footerY, width, 78);
    ctx.fillStyle = isDarkTheme ? '#E2E8F0' : '#334155';
    ctx.font = `600 24px ${fontStack}`;
    ctx.textBaseline = 'middle';
    const dateStr = payload.showDate !== false
        ? new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })
        : '';
    ctx.textAlign = 'left';
    ctx.fillText(dateStr, 44, footerY + 39);

    ctx.textAlign = 'right';
    ctx.fillText(payload.orgName?.trim() || 'ATRBD News Studio', width - (payload.qrCanvas ? 190 : 44), footerY + 39);
    ctx.restore();

    if (payload.sponsorAdImg) {
        ctx.save();
        ctx.drawImage(payload.sponsorAdImg, 0, height - 102, width, 102);
        ctx.restore();
    }

    // 6. Optional QR Code Badge
    if (payload.qrCanvas) {
        drawCanvasQrBadge(ctx, payload.qrCanvas, width, height, 'bottom_right', 0.105);
    }

    // 7. Optional Free-tier Watermark (removable with PRO)
    if (payload.showWatermark) {
        const wmText = (payload.watermarkText || 'atrbd.com').trim();
        ctx.save();
        ctx.font = `700 22px ${fontStack}`;
        const tw = ctx.measureText(wmText).width;
        const bw = tw + 32;
        const bh = 38;
        const bx = width - bw - 26;
        const by = 24;
        ctx.fillStyle = 'rgba(15,23,42,0.58)';
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 19);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wmText, bx + bw / 2, by + bh / 2 + 1);
        ctx.restore();
    }
}
