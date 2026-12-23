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
