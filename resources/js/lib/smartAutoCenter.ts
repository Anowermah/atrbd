/**
 * Client-Side Smart Subject & Frame Hole Auto-Centering + Procedural Studio Backdrop Scenes
 */

export interface SmartPlacement {
    x: number; // offset in 1080px reference frame
    y: number;
    zoom: number;
    method: 'face-api' | 'saliency' | 'fallback';
}

export interface TransparentBounds {
    cx: number; // normalized 0..1 center X
    cy: number; // normalized 0..1 center Y
    w: number;  // normalized 0..1 width
    h: number;  // normalized 0..1 height
}

/**
 * Scan transparent region (alpha < 96) inside a campaign PNG frame to locate the photo hole.
 */
export function findFrameTransparentBounds(frameImg?: HTMLImageElement | null): TransparentBounds | null {
    if (!frameImg || !frameImg.width || !frameImg.height) {
        return null;
    }

    try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            return null;
        }
        ctx.drawImage(frameImg, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let minX = size;
        let maxX = -1;
        let minY = size;
        let maxY = -1;
        let sumX = 0;
        let sumY = 0;
        let count = 0;

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const alpha = data[(y * size + x) * 4 + 3];
                if (alpha < 96) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                    sumX += x;
                    sumY += y;
                    count++;
                }
            }
        }

        if (count < 24 || maxX <= minX || maxY <= minY) {
            return null;
        }

        return {
            cx: sumX / count / size,
            cy: sumY / count / size,
            w: (maxX - minX + 1) / size,
            h: (maxY - minY + 1) / size,
        };
    } catch {
        // Cross-origin frame images may taint pixel reads; ignore cleanly
        return null;
    }
}

/**
 * Detect face / portrait foreground center on user image and align cleanly into target frame.
 */
export async function detectSmartSubjectPlacement(
    userImg: HTMLImageElement,
    frameImg?: HTMLImageElement | null,
    explicitSlot?: { x?: number; y?: number; width?: number; height?: number } | null
): Promise<SmartPlacement> {
    const hole = findFrameTransparentBounds(frameImg);
    const targetCx = explicitSlot && typeof explicitSlot.x === 'number'
        ? 0.5 + explicitSlot.x / 1080
        : (hole ? hole.cx : 0.5);
    const targetCy = explicitSlot && typeof explicitSlot.y === 'number'
        ? 0.5 + explicitSlot.y / 1080
        : (hole ? hole.cy : 0.5);

    const holeScale = hole ? Math.max(0.85, Math.min(1.45, Math.max(hole.w, hole.h) * 1.15)) : 1.05;

    // 1. Native Shape Detection FaceDetector API when available in modern Chromium browsers
    const FaceDetectorCtor = typeof window !== 'undefined' ? (window as any).FaceDetector : undefined;
    if (typeof FaceDetectorCtor === 'function') {
        try {
            const detector = new FaceDetectorCtor({ fastMode: true, maxDetectedFaces: 2 });
            const faces = await detector.detect(userImg);
            if (Array.isArray(faces) && faces.length > 0 && faces[0]?.boundingBox) {
                const box = faces[0].boundingBox;
                const imgW = Math.max(1, userImg.naturalWidth || userImg.width);
                const imgH = Math.max(1, userImg.naturalHeight || userImg.height);
                const faceCx = (box.x + box.width * 0.5) / imgW;
                const faceCy = (box.y + box.height * 0.45) / imgH;
                const faceRatio = Math.max(box.width / imgW, box.height / imgH);
                const smartZoom = Math.max(0.95, Math.min(1.85, (0.38 / Math.max(0.16, faceRatio)) * holeScale * 0.72));

                return {
                    x: Math.round((targetCx - faceCx) * 1080 * 0.55),
                    y: Math.round((targetCy - faceCy) * 1080 * 0.55),
                    zoom: Number(smartZoom.toFixed(2)),
                    method: 'face-api',
                };
            }
        } catch {
            // Fall through to canvas saliency detector
        }
    }

    // 2. Canvas Foreground Contrast + Skin-Tone Saliency Centroid Fallback
    try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
            ctx.drawImage(userImg, 0, 0, size, size);
            const data = ctx.getImageData(0, 0, size, size).data;

            // Sample outer border pixels as approximate background reference
            let bgR = 0;
            let bgG = 0;
            let bgB = 0;
            let bgCount = 0;
            for (let i = 0; i < size; i++) {
                const top = i * 4;
                const bot = ((size - 1) * size + i) * 4;
                bgR += data[top] + data[bot];
                bgG += data[top + 1] + data[bot + 1];
                bgB += data[top + 2] + data[bot + 2];
                bgCount += 2;
            }
            bgR /= bgCount;
            bgG /= bgCount;
            bgB /= bgCount;

            let weightedX = 0;
            let weightedY = 0;
            let weightTotal = 0;

            for (let y = 4; y < size - 4; y++) {
                for (let x = 4; x < size - 4; x++) {
                    const idx = (y * size + x) * 4;
                    const a = data[idx + 3];
                    if (a < 32) continue;

                    const r = data[idx];
                    const g = data[idx + 1];
                    const b = data[idx + 2];

                    const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
                    const isSkin = r > 90 && g > 40 && b > 20 && r > g && r > b && (r - g) > 12;
                    // Favor upper-middle subject (portrait faces sit slightly above center)
                    const centerBias = 1.25 - (Math.abs(x / size - 0.5) + Math.abs(y / size - 0.42)) * 0.5;
                    const w = (diff > 55 ? diff / 90 : 0.15) * (isSkin ? 1.8 : 1.0) * Math.max(0.3, centerBias);

                    weightedX += (x / size) * w;
                    weightedY += (y / size) * w;
                    weightTotal += w;
                }
            }

            if (weightTotal > 0) {
                const subjCx = weightedX / weightTotal;
                const subjCy = weightedY / weightTotal;

                return {
                    x: Math.round((targetCx - subjCx) * 1080 * 0.55),
                    y: Math.round((targetCy - subjCy) * 1080 * 0.55),
                    zoom: Number(Math.max(1.0, Math.min(1.45, holeScale)).toFixed(2)),
                    method: 'saliency',
                };
            }
        }
    } catch {
        // Ignore cross-origin errors
    }

    return {
        x: Math.round((targetCx - 0.5) * 1080 * 0.5),
        y: Math.round((targetCy - 0.5) * 1080 * 0.5),
        zoom: Number(Math.max(1.0, Math.min(1.3, holeScale)).toFixed(2)),
        method: 'fallback',
    };
}

export interface StudioScenePreset {
    id: string;
    labelBn: string;
    labelEn: string;
    previewCss: string;
}

export const STUDIO_BACKDROP_SCENES: StudioScenePreset[] = [
    {
        id: 'islamic_arch',
        labelBn: 'ইসলামিক গোল্ডেন',
        labelEn: 'Islamic Golden',
        previewCss: 'linear-gradient(135deg, #064e3b 0%, #022c22 65%, #b45309 100%)',
    },
    {
        id: 'victory_bokeh',
        labelBn: 'লাল-সবুজ বিজয়',
        labelEn: 'Victory Bokeh',
        previewCss: 'linear-gradient(135deg, #006a4e 0%, #064e3b 55%, #b91c1c 100%)',
    },
    {
        id: 'corporate_studio',
        labelBn: 'কর্পোরেট অফিস',
        labelEn: 'Corporate Blur',
        previewCss: 'linear-gradient(135deg, #1e293b 0%, #334155 55%, #0ea5e9 100%)',
    },
    {
        id: 'stage_spotlight',
        labelBn: 'স্টেজ স্পটলাইট',
        labelEn: 'Stage Light',
        previewCss: 'linear-gradient(135deg, #311042 0%, #6d28d9 60%, #f59e0b 100%)',
    },
    {
        id: 'graduation_campus',
        labelBn: 'ক্যাম্পাস বোকেহ',
        labelEn: 'Campus Bokeh',
        previewCss: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 65%, #fde047 100%)',
    },
    {
        id: 'rose_garden',
        labelBn: 'ফ্লোরাল গার্ডেন',
        labelEn: 'Floral Glow',
        previewCss: 'linear-gradient(135deg, #881337 0%, #be123c 55%, #fda4af 100%)',
    },
    {
        id: 'luna_gold',
        labelBn: 'রয়েল গোল্ড',
        labelEn: 'Royal Gold',
        previewCss: 'linear-gradient(135deg, #18181b 0%, #451a03 55%, #eab308 100%)',
    },
    {
        id: 'minimal_soft',
        labelBn: 'সফট স্টুডিও',
        labelEn: 'Soft Studio',
        previewCss: 'linear-gradient(135deg, #e2e8f0 0%, #f8fafc 55%, #cbd5e1 100%)',
    },
];

/**
 * Render an off-network 1080p-grade procedural photography backdrop onto Canvas 2D.
 */
export function drawStudioSceneBackdrop(
    ctx: CanvasRenderingContext2D,
    sceneId: string,
    w: number,
    h: number
): void {
    const palettes: Record<string, { bg1: string; bg2: string; orb1: string; orb2: string; accent: string }> = {
        islamic_arch: { bg1: '#022c22', bg2: '#064e3b', orb1: 'rgba(245,158,11,0.34)', orb2: 'rgba(16,185,129,0.28)', accent: 'rgba(253,224,71,0.35)' },
        victory_bokeh: { bg1: '#022c22', bg2: '#006a4e', orb1: 'rgba(220,38,38,0.48)', orb2: 'rgba(250,204,21,0.22)', accent: 'rgba(244,42,65,0.45)' },
        corporate_studio: { bg1: '#0f172a', bg2: '#1e293b', orb1: 'rgba(56,189,248,0.32)', orb2: 'rgba(148,163,184,0.26)', accent: 'rgba(186,230,253,0.25)' },
        stage_spotlight: { bg1: '#1e1b4b', bg2: '#4c1d95', orb1: 'rgba(251,191,36,0.35)', orb2: 'rgba(236,72,153,0.3)', accent: 'rgba(255,255,255,0.22)' },
        graduation_campus: { bg1: '#0f172a', bg2: '#1e40af', orb1: 'rgba(250,204,21,0.34)', orb2: 'rgba(96,165,250,0.32)', accent: 'rgba(254,240,138,0.3)' },
        rose_garden: { bg1: '#4c0519', bg2: '#9f1239', orb1: 'rgba(253,164,175,0.42)', orb2: 'rgba(251,113,133,0.28)', accent: 'rgba(255,228,230,0.3)' },
        luna_gold: { bg1: '#09090b', bg2: '#422006', orb1: 'rgba(250,204,21,0.36)', orb2: 'rgba(217,119,6,0.28)', accent: 'rgba(254,240,138,0.38)' },
        minimal_soft: { bg1: '#cbd5e1', bg2: '#f8fafc', orb1: 'rgba(255,255,255,0.8)', orb2: 'rgba(148,163,184,0.25)', accent: 'rgba(255,255,255,0.65)' },
    };

    const p = palettes[sceneId] || palettes.corporate_studio;
    ctx.save();

    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, p.bg1);
    baseGrad.addColorStop(1, p.bg2);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft studio key spotlight behind subject
    const keyLight = ctx.createRadialGradient(w * 0.5, h * 0.36, w * 0.04, w * 0.5, h * 0.42, w * 0.65);
    keyLight.addColorStop(0, p.orb1);
    keyLight.addColorStop(0.55, p.orb2);
    keyLight.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric arch / motif for Islamic / Stage scenes
    if (sceneId === 'islamic_arch' || sceneId === 'luna_gold') {
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = Math.max(2, w * 0.004);
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.42, w * 0.34, Math.PI, 0);
        ctx.lineTo(w * 0.84, h * 0.96);
        ctx.moveTo(w * 0.16, h * 0.42);
        ctx.lineTo(w * 0.16, h * 0.96);
        ctx.stroke();
    }

    // Soft DSLR bokeh circles
    const bokehSpots = [
        [0.16, 0.22, 0.08],
        [0.82, 0.2, 0.11],
        [0.24, 0.72, 0.09],
        [0.78, 0.68, 0.07],
        [0.52, 0.15, 0.06],
    ];
    for (const [bx, by, br] of bokehSpots) {
        const rg = ctx.createRadialGradient(w * bx, h * by, 0, w * bx, h * by, w * br);
        rg.addColorStop(0, p.accent);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(w * bx, h * by, w * br, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}
