export interface FontOption {
    id: string;
    label: string;
    labelBn: string;
    stack: string;
}

export const BANGLA_FONT_OPTIONS: FontOption[] = [
    { id: 'Bornomala', label: 'Bornomala (Premium)', labelBn: 'বর্ণমালা (প্রিমিয়াম বাংলা ★)', stack: '"Bornomala", "Hind Siliguri", "Noto Sans Bengali", sans-serif' },
    { id: 'Hind Siliguri', label: 'Hind Siliguri', labelBn: 'হিন্দ শিলিগুড়ি (আধুনিক)', stack: '"Hind Siliguri", "Noto Sans Bengali", sans-serif' },
    { id: 'Noto Sans Bengali', label: 'Noto Sans Bengali', labelBn: 'নোটো স্যান্স বাংলা', stack: '"Noto Sans Bengali", "Hind Siliguri", sans-serif' },
    { id: 'Noto Serif Bengali', label: 'Noto Serif Bengali', labelBn: 'নোটো সেরিফ (সংবাদপত্র)', stack: '"Noto Serif Bengali", "Tiro Bangla", serif' },
    { id: 'Anek Bangla', label: 'Anek Bangla', labelBn: 'অনেক বাংলা (বোল্ড)', stack: '"Anek Bangla", "Hind Siliguri", sans-serif' },
    { id: 'Tiro Bangla', label: 'Tiro Bangla', labelBn: 'তিরো বাংলা (ক্লাসিক)', stack: '"Tiro Bangla", "Noto Serif Bengali", serif' },
    { id: 'Baloo Da 2', label: 'Baloo Da 2', labelBn: 'বালু দা ২ (উৎসব)', stack: '"Baloo Da 2", "Hind Siliguri", sans-serif' },
    { id: 'Galada', label: 'Galada', labelBn: 'গালাদা (হাতের লেখা)', stack: '"Galada", "Noto Serif Bengali", cursive' },
    { id: 'Mina', label: 'Mina', labelBn: 'মিনা (জ্যামিতিক)', stack: '"Mina", "Hind Siliguri", sans-serif' },
    { id: 'Atma', label: 'Atma', labelBn: 'আত্মা (ক্রিয়েটিভ)', stack: '"Atma", "Baloo Da 2", cursive' },
    { id: 'Inter', label: 'Inter (English)', labelBn: 'ইন্টার (ইংরেজি)', stack: '"Inter", "Hind Siliguri", sans-serif' },
];

export function getFontStack(fontId?: string): string {
    const found = BANGLA_FONT_OPTIONS.find((f) => f.id === fontId);
    return found ? found.stack : BANGLA_FONT_OPTIONS[0].stack;
}

export interface TextSegment {
    text: string;
    highlighted: boolean;
}

export function parseHighlightSegments(input: string): TextSegment[] {
    if (!input || !input.includes('*')) {
        return [{ text: input, highlighted: false }];
    }
    const parts = input.split(/(\*[^*]+\*)/g).filter(Boolean);
    return parts.map((part) => {
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return { text: part.slice(1, -1), highlighted: true };
        }
        return { text: part, highlighted: false };
    });
}

export interface StyledLineOptions {
    fontWeight?: string | number;
    fontSize: number;
    fontFamily?: string;
    color: string;
    highlightColor?: string;
    strokeColor?: string;
    strokeWidth?: number;
    shadowColor?: string;
    shadowBlur?: number;
    shadowOffsetY?: number;
    align?: CanvasTextAlign;
}

export function drawStyledTextLine(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    opts: StyledLineOptions,
): void {
    const stack = getFontStack(opts.fontFamily);
    ctx.save();
    ctx.font = `${opts.fontWeight ?? 'bold'} ${Math.round(opts.fontSize)}px ${stack}`;
    ctx.textBaseline = 'middle';

    const segments = parseHighlightSegments(text);
    const totalWidth = segments.reduce((sum, seg) => sum + ctx.measureText(seg.text).width, 0);

    let cursorX = x;
    const align = opts.align || 'center';
    if (align === 'center') {
        cursorX = x - totalWidth / 2;
    } else if (align === 'right') {
        cursorX = x - totalWidth;
    }

    ctx.textAlign = 'left';

    if ((opts.shadowBlur ?? 0) > 0) {
        ctx.shadowColor = opts.shadowColor || 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = opts.shadowBlur ?? 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = opts.shadowOffsetY ?? 2;
    }

    for (const seg of segments) {
        const segW = ctx.measureText(seg.text).width;
        if ((opts.strokeWidth ?? 0) > 0) {
            ctx.save();
            ctx.lineJoin = 'round';
            ctx.miterLimit = 2;
            ctx.strokeStyle = opts.strokeColor || '#000000';
            ctx.lineWidth = (opts.strokeWidth ?? 0) * 2;
            ctx.strokeText(seg.text, cursorX, y);
            ctx.restore();
        }
        ctx.fillStyle = seg.highlighted ? (opts.highlightColor || '#FACC15') : opts.color;
        ctx.fillText(seg.text, cursorX, y);
        cursorX += segW;
    }

    ctx.restore();
}

export interface DynamicFieldRenderConfig {
    id: string;
    x?: number;
    y?: number;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string | number;
    color?: string;
    align?: 'left' | 'center' | 'right';
    shadowEnabled?: boolean;
    shadowColor?: string;
    shadowBlur?: number;
    maxWidth?: number;
    maxLines?: number;
    lineHeight?: number;
}

/**
 * Wrap text into lines fitting within maxWidthPx and capped at maxLines.
 */
export function wrapCanvasTextLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidthPx: number,
    maxLines: number = 2,
): string[] {
    const safeMaxWidth = Math.max(40, maxWidthPx);
    const safeMaxLines = Math.max(1, Math.min(5, Math.round(maxLines)));
    const paragraphs = text.split(/\r?\n/);
    const lines: string[] = [];

    for (const para of paragraphs) {
        const trimmed = para.trim();
        if (!trimmed) continue;

        if (safeMaxLines === 1) {
            lines.push(trimmed);
            break;
        }

        const words = trimmed.split(/\s+/);
        let current = '';

        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const testLine = current ? `${current} ${word}` : word;
            if (ctx.measureText(testLine).width <= safeMaxWidth || !current) {
                current = testLine;
            } else {
                if (lines.length + 1 >= safeMaxLines) {
                    // Keep remaining words on the last allowed line; fillText maxWidthPx will neatly fit it
                    current = `${current} ${words.slice(i).join(' ')}`;
                    break;
                }
                lines.push(current);
                current = word;
            }
        }

        if (current) {
            lines.push(current);
        }
        if (lines.length >= safeMaxLines) {
            break;
        }
    }

    return lines.slice(0, safeMaxLines);
}

/**
 * Render a dynamic campaign layout field onto a canvas with custom font,
 * shadow color/blur, alignment, max text area width, and multi-line wrapping.
 */
export function drawDynamicLayoutField(
    ctx: CanvasRenderingContext2D,
    text: string,
    canvasWidth: number,
    canvasHeight: number,
    field: DynamicFieldRenderConfig,
): void {
    const cleaned = text.trim();
    if (!cleaned) return;

    const scaleFactor = canvasWidth / 1080;
    const fontSizePx = Math.max(12, Math.round((field.fontSize || 36) * scaleFactor));
    const fontWeight = field.fontWeight || 'bold';
    const stack = getFontStack(field.fontFamily || 'Hind Siliguri');

    ctx.save();
    ctx.font = `${fontWeight} ${fontSizePx}px ${stack}`;
    ctx.fillStyle = field.color || '#FFFFFF';
    ctx.textAlign = field.align || 'center';
    ctx.textBaseline = 'middle';

    const shadowEnabled = field.shadowEnabled !== false;
    if (shadowEnabled) {
        const blur = Math.max(0, Math.round((field.shadowBlur ?? 6) * scaleFactor));
        ctx.shadowColor = field.shadowColor || 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = blur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = blur > 0 ? Math.round(Math.max(1, blur * 0.35)) : 0;
    } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
    }

    const maxWidthPct = Math.max(20, Math.min(96, Number(field.maxWidth ?? 82)));
    const maxWidthPx = (maxWidthPct / 100) * canvasWidth;
    const maxLines = Math.max(1, Math.min(4, Number(field.maxLines ?? 2)));
    const lineHeightFactor = Math.max(1.0, Math.min(1.8, Number(field.lineHeight ?? 1.25)));
    const lineHeightPx = fontSizePx * lineHeightFactor;

    const lines = wrapCanvasTextLines(ctx, cleaned, maxWidthPx, maxLines);
    const posX = ((field.x ?? 50) / 100) * canvasWidth;
    const posY = ((field.y ?? 85) / 100) * canvasHeight;
    const startY = posY - ((lines.length - 1) * lineHeightPx) / 2;

    lines.forEach((line, idx) => {
        ctx.fillText(line, posX, startY + idx * lineHeightPx, maxWidthPx);
    });

    ctx.restore();
}

export function drawCanvasQrBadge(
    ctx: CanvasRenderingContext2D,
    qrCanvas: HTMLCanvasElement | null,
    canvasWidth: number,
    canvasHeight: number,
    position: 'bottom_right' | 'bottom_left' | 'top_right' | 'top_left' = 'bottom_right',
    sizeRatio: number = 0.11,
): void {
    if (!qrCanvas) return;
    const scale = canvasWidth / 1080;
    const qrSize = Math.round(canvasWidth * sizeRatio);
    const pad = Math.round(10 * scale);
    const boxSize = qrSize + pad * 2;
    const margin = Math.round(22 * scale);

    let x = canvasWidth - boxSize - margin;
    let y = canvasHeight - boxSize - margin;

    if (position === 'bottom_left') {
        x = margin;
    } else if (position === 'top_right') {
        y = margin;
    } else if (position === 'top_left') {
        x = margin;
        y = margin;
    }

    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
    ctx.shadowBlur = Math.round(12 * scale);
    ctx.shadowOffsetY = Math.round(4 * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, boxSize, boxSize, Math.round(14 * scale));
    } else {
        ctx.rect(x, y, boxSize, boxSize);
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.drawImage(qrCanvas, x + pad, y + pad, qrSize, qrSize);
    ctx.restore();
}
