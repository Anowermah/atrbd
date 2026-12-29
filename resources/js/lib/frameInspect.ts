export interface FrameInspectionResult {
    width: number;
    height: number;
    hasTransparency: boolean;
    transparentRatio: number;
    aspectHint: '1:1' | '4:5' | '3:4' | '9:16' | '16:9' | 'other';
    warnings: string[];
}

export async function inspectFrameImage(file: File, language: 'bn' | 'en' = 'bn'): Promise<FrameInspectionResult> {
    const isBn = language === 'bn';
    const objectUrl = URL.createObjectURL(file);

    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Image load failed'));
            el.src = objectUrl;
        });

        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const ratio = height > 0 ? width / height : 1;

        let aspectHint: FrameInspectionResult['aspectHint'] = 'other';
        if (Math.abs(ratio - 1) <= 0.06) {
            aspectHint = '1:1';
        } else if (Math.abs(ratio - 0.8) <= 0.03) {
            aspectHint = '4:5';
        } else if (Math.abs(ratio - 0.75) <= 0.04) {
            aspectHint = '3:4';
        } else if (Math.abs(ratio - 9 / 16) <= 0.06) {
            aspectHint = '9:16';
        } else if (Math.abs(ratio - 16 / 9) <= 0.08) {
            aspectHint = '16:9';
        }

        // Sample transparency on a lightweight offscreen canvas
        const maxSample = 200;
        const scale = Math.min(1, maxSample / Math.max(width, height, 1));
        const sw = Math.max(1, Math.round(width * scale));
        const sh = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        let transparentPixels = 0;
        const totalPixels = sw * sh;
        if (ctx) {
            ctx.drawImage(img, 0, 0, sw, sh);
            const data = ctx.getImageData(0, 0, sw, sh).data;
            for (let i = 3; i < data.length; i += 4) {
                if (data[i] < 240) {
                    transparentPixels++;
                }
            }
        }

        const transparentRatio = totalPixels > 0 ? transparentPixels / totalPixels : 0;
        const hasTransparency = transparentRatio >= 0.02;

        const warnings: string[] = [];
        if (!hasTransparency) {
            warnings.push(
                isBn
                    ? 'এই ফ্রেমে কোনো স্বচ্ছ (Transparent) অংশ পাওয়া যায়নি! ফটো ফ্রেমে ব্যবহারকারীর ছবি দেখা যেতে PNG/WebP ফাইলের মাঝের অংশ স্বচ্ছ রাখতে হবে।'
                    : 'No transparent cutout detected! Make sure the photo area in your PNG/WebP frame is transparent.'
            );
        }
        if (width < 600 || height < 600) {
            warnings.push(
                isBn
                    ? `রেজোলিউশন কম (${width}×${height}px)। ভালো কোয়ালিটির জন্য কমপক্ষে ১০৮০×১০৮০px ব্যবহার করুন।`
                    : `Low resolution (${width}×${height}px). Use at least 1080×1080px for crisp HD exports.`
            );
        }

        return {
            width,
            height,
            hasTransparency,
            transparentRatio,
            aspectHint,
            warnings,
        };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export function slugifyCampaignTitle(input: string): string {
    const ascii = input
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .trim()
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');

    if (ascii.length >= 3) {
        return ascii.slice(0, 80);
    }

    // Bangla / non-ASCII titles get a clean unique fallback slug
    const stamp = Date.now().toString(36).slice(-5);
    return `frame-${stamp}`;
}
