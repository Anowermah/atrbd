import React, { useState, useRef, useEffect, useCallback } from 'react';
import { toast } from '@/Context/ToastContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MainLayout from '@/Layouts/MainLayout';
import { useLanguage } from '@/Context/LanguageContext';
import { removeBackground } from '@imgly/background-removal';
import { saveStudioCutout } from '@/lib/studioStorage';
import { STUDIO_BACKDROP_SCENES, drawStudioSceneBackdrop } from '@/lib/smartAutoCenter';
import {
    Sparkles, Upload, Scissors, Eraser, Paintbrush, Sliders,
    RefreshCw, Download, ArrowRight, CheckCircle2, Undo2,
    Palette, Layers, Search, X, Loader2, Image as ImageIcon,
    ShieldCheck, Zap, Lock, Compass, Check, ZoomIn, ZoomOut,
    Eye, Wand2
} from 'lucide-react';

interface Campaign {
    id: number;
    title: string;
    title_bn?: string;
    slug: string;
    creator_id?: number;
    is_premium?: boolean;
    price?: number | string;
    category?: { id: number; name: string; name_bn?: string; slug: string };
    creator?: { id: number; name: string };
    primary_frame_url?: string;
    frames?: Array<{ id: number; frame_url: string; label?: string | null }>;
    supporters_count?: number;
}

interface Category {
    id: number;
    name: string;
    name_bn?: string;
    slug: string;
    icon?: string;
}

interface BgRemoverProps {
    categories: Category[];
    featuredCampaigns: Campaign[];
    enableAiBgRemoval: boolean;
    bgRemoverProvider?: 'browser' | 'removebg';
}

export default function BgRemover({
    categories = [],
    featuredCampaigns = [],
    enableAiBgRemoval = true,
    bgRemoverProvider = 'browser',
}: BgRemoverProps) {
    const { language, t } = useLanguage();
    const { auth, platform_settings } = usePage().props as any;
    const aiImageGenEnabled = Boolean(platform_settings?.ai_image_generation_enabled);
    const currentUser = auth?.user;
    const isAdminUser = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
    const purchasedCampaignIds: number[] = Array.isArray(currentUser?.purchased_campaign_ids) ? currentUser.purchased_campaign_ids : [];

    const hasCampaignAccess = (camp: Campaign): boolean => {
        const isPaid = Boolean(camp.is_premium) || Number(camp.price || 0) > 0;
        if (!isPaid) return true;
        if (!currentUser) return false;
        if (isAdminUser || Number(currentUser.id) === Number(camp.creator_id || camp.creator?.id)) return true;
        return purchasedCampaignIds.includes(camp.id);
    };

    // Image & Processing States
    const [userImage, setUserImage] = useState<HTMLImageElement | null>(null);
    const [originalUserImage, setOriginalUserImage] = useState<HTMLImageElement | null>(null);
    const [cutoutImage, setCutoutImage] = useState<HTMLImageElement | null>(null);
    const [processedCutout, setProcessedCutout] = useState<HTMLCanvasElement | HTMLImageElement | null>(null);
    const [isBgRemoved, setIsBgRemoved] = useState(false);
    const [isRemovingBg, setIsRemovingBg] = useState(false);
    const [bgRemovalProgress, setBgRemovalProgress] = useState(0);

    // AI Quality Engine Mode ('ultra': isnet_fp16 studio quality, 'fast': isnet_quint8)
    const [aiQualityMode, setAiQualityMode] = useState<'fast' | 'ultra'>('ultra');

    // Edge Smoothing, Defringe & Studio Polish
    const [bgEdgeFeather, setBgEdgeFeather] = useState(2);
    const [bgDeFringe, setBgDeFringe] = useState(true);
    const [autoEnhance, setAutoEnhance] = useState(true);

    // Zoom & View Comparison States
    const [zoomScale, setZoomScale] = useState<number>(1);
    const [isComparingOriginal, setIsComparingOriginal] = useState(false);

    // Backdrop Mode
    const [bgMode, setBgMode] = useState<'transparent' | 'color' | 'gradient' | 'blur' | 'scene' | 'custom_image'>('transparent');
    const [bgColor, setBgColor] = useState('#FFFFFF');
    const [bgGradStart, setBgGradStart] = useState('#4F46E5');
    const [bgGradEnd, setBgGradEnd] = useState('#9333EA');
    const [bgSceneId, setBgSceneId] = useState<string>(STUDIO_BACKDROP_SCENES[0].id);
    const [bgCustomImage, setBgCustomImage] = useState<HTMLImageElement | null>(null);
    const [backdropPrompt, setBackdropPrompt] = useState('');
    const [backdropLoading, setBackdropLoading] = useState(false);
    const [backdropError, setBackdropError] = useState<string | null>(null);

    // Manual Touchup Brush States
    const [isBrushActive, setIsBrushActive] = useState(false);
    const [brushMode, setBrushMode] = useState<'erase' | 'restore'>('erase');
    const [brushHardness, setBrushHardness] = useState<'soft' | 'hard'>('soft');
    const [brushSize, setBrushSize] = useState(28);
    const [isPainting, setIsPainting] = useState(false);
    const [brushPos, setBrushPos] = useState<{ x: number; y: number } | null>(null);
    const [hasTouchupHistory, setHasTouchupHistory] = useState(false);
    const touchupCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const lastBrushPointRef = useRef<{ x: number; y: number } | null>(null);

    // Display Canvas Ref
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Frame Picker Modal States
    const [isFramePickerOpen, setIsFramePickerOpen] = useState(false);
    const [frameSearchQuery, setFrameSearchQuery] = useState('');
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [campaignList, setCampaignList] = useState<Campaign[]>(featuredCampaigns);
    const [isSearchingFrames, setIsSearchingFrames] = useState(false);
    const [isTransferringToFrame, setIsTransferringToFrame] = useState(false);

    // Drag-over hover state for dropzone
    const [isDraggingFile, setIsDraggingFile] = useState(false);

    // Initialize Touchup Canvas
    const initTouchupCanvas = useCallback((source: HTMLImageElement | HTMLCanvasElement) => {
        const w = (source as HTMLImageElement).naturalWidth || source.width;
        const h = (source as HTMLImageElement).naturalHeight || source.height;
        if (!w || !h) return;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (ctx) {
            ctx.drawImage(source, 0, 0);
        }
        touchupCanvasRef.current = c;
    }, []);

    // Advanced Edge Smoothing, Chroma De-fringing & Studio Polish Pipeline
    const getFeatheredCutout = useCallback((
        source: HTMLImageElement | HTMLCanvasElement, 
        feather: number, 
        deFringe: boolean,
        enhance: boolean = false
    ) => {
        const w = (source as HTMLImageElement).naturalWidth || source.width;
        const h = (source as HTMLImageElement).naturalHeight || source.height;
        if (!w || !h) return source;

        const cA = document.createElement('canvas');
        cA.width = w;
        cA.height = h;
        const ctxA = cA.getContext('2d', { willReadFrequently: true });
        if (!ctxA) return source;

        ctxA.drawImage(source, 0, 0);

        // 1. Noise Suppression & Alpha Cleanup (removes isolated background artifacts & stray floating noise)
        if (deFringe || feather > 0) {
            const imgData = ctxA.getImageData(0, 0, w, h);
            const data = imgData.data;
            const totalPx = w * h;

            for (let i = 0; i < totalPx; i++) {
                const aIdx = i * 4 + 3;
                const a = data[aIdx];
                if (a === 0) continue;

                // Filter floating background dust & noise (< 12 alpha)
                if (a < 12) {
                    data[aIdx] = 0;
                } else if (a > 248) {
                    data[aIdx] = 255;
                }
            }
            ctxA.putImageData(imgData, 0, 0);
        }

        // 2. Sub-pixel Edge De-fringing (Neutralize White/Green/Dark Background Halos)
        if (deFringe) {
            const bleedCanvas = document.createElement('canvas');
            bleedCanvas.width = w;
            bleedCanvas.height = h;
            const bleedCtx = bleedCanvas.getContext('2d');
            if (bleedCtx) {
                bleedCtx.filter = 'blur(1.5px)';
                bleedCtx.drawImage(cA, 0, 0);
                bleedCtx.globalCompositeOperation = 'destination-in';
                bleedCtx.drawImage(cA, 0, 0);

                ctxA.save();
                ctxA.globalCompositeOperation = 'source-atop';
                ctxA.filter = 'contrast(102%) brightness(99%)';
                ctxA.drawImage(bleedCanvas, 0, 0);
                ctxA.restore();
            }
        }

        // 3. Sub-Pixel Anti-Aliasing & Edge Feathering
        if (feather > 0) {
            const blurRadius = Math.min(6, feather);
            const mask = document.createElement('canvas');
            mask.width = w;
            mask.height = h;
            const mCtx = mask.getContext('2d');
            if (mCtx) {
                mCtx.drawImage(cA, 0, 0);
                mCtx.globalCompositeOperation = 'source-in';
                mCtx.fillStyle = '#FFFFFF';
                mCtx.fillRect(0, 0, w, h);

                const blurredMask = document.createElement('canvas');
                blurredMask.width = w;
                blurredMask.height = h;
                const bmCtx = blurredMask.getContext('2d');
                if (bmCtx) {
                    bmCtx.filter = `blur(${blurRadius}px)`;
                    bmCtx.drawImage(mask, 0, 0);

                    ctxA.globalCompositeOperation = 'destination-in';
                    ctxA.drawImage(blurredMask, 0, 0);
                    ctxA.globalCompositeOperation = 'source-over';
                }
            }
        }

        // 4. Studio Polish (Contrast / Vibrance optimization)
        if (enhance) {
            const enhCanvas = document.createElement('canvas');
            enhCanvas.width = w;
            enhCanvas.height = h;
            const enhCtx = enhCanvas.getContext('2d');
            if (enhCtx) {
                enhCtx.filter = 'contrast(104%) saturate(106%)';
                enhCtx.drawImage(cA, 0, 0);
                enhCtx.globalCompositeOperation = 'destination-in';
                enhCtx.drawImage(cA, 0, 0);
                return enhCanvas;
            }
        }

        return cA;
    }, []);

    // Apply Brush Stroke on Touchup Canvas with Precision Coordinate Mapping
    const applyBrushStroke = useCallback((clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas || !userImage) return;

        if (!touchupCanvasRef.current) {
            const base = cutoutImage || userImage;
            initTouchupCanvas(base);
        }
        const tCanvas = touchupCanvasRef.current;
        if (!tCanvas) return;
        const tCtx = tCanvas.getContext('2d');
        if (!tCtx) return;

        const rect = canvas.getBoundingClientRect();
        const pointerX = clientX - rect.left;
        const pointerY = clientY - rect.top;
        setBrushPos({ x: pointerX, y: pointerY });

        // Accurate scale mapping from on-screen CSS pixels to high-res photo coordinates
        const curX = (pointerX / rect.width) * tCanvas.width;
        const curY = (pointerY / rect.height) * tCanvas.height;
        const radiusOnPhoto = Math.max(2, ((brushSize / 2) / rect.width) * tCanvas.width);

        const prev = lastBrushPointRef.current;
        const dist = prev ? Math.hypot(curX - prev.x, curY - prev.y) : 0;
        const steps = Math.max(1, Math.ceil(dist / Math.max(2, radiusOnPhoto * 0.35)));

        tCtx.save();
        for (let s = 0; s <= steps; s++) {
            const t = steps === 0 ? 0 : s / steps;
            const px = prev ? prev.x + (curX - prev.x) * t : curX;
            const py = prev ? prev.y + (curY - prev.y) * t : curY;

            if (brushMode === 'erase') {
                if (brushHardness === 'soft') {
                    const grad = tCtx.createRadialGradient(px, py, 0, px, py, radiusOnPhoto);
                    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
                    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.8)');
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    tCtx.fillStyle = grad;
                }
                tCtx.globalCompositeOperation = 'destination-out';
                tCtx.beginPath();
                tCtx.arc(px, py, radiusOnPhoto, 0, Math.PI * 2);
                tCtx.fill();
            } else if (brushMode === 'restore' && originalUserImage) {
                tCtx.globalCompositeOperation = 'source-over';
                tCtx.save();
                tCtx.beginPath();
                tCtx.arc(px, py, radiusOnPhoto, 0, Math.PI * 2);
                tCtx.clip();
                tCtx.drawImage(originalUserImage, 0, 0, tCanvas.width, tCanvas.height);
                tCtx.restore();
            }
        }
        tCtx.restore();

        lastBrushPointRef.current = { x: curX, y: curY };

        const processed = getFeatheredCutout(tCanvas, bgEdgeFeather, bgDeFringe, autoEnhance);
        setProcessedCutout(processed);
        setHasTouchupHistory(true);
    }, [userImage, brushSize, brushMode, brushHardness, originalUserImage, getFeatheredCutout, bgEdgeFeather, bgDeFringe, autoEnhance, cutoutImage, initTouchupCanvas]);

    // Handle Reset Touchup Brush
    const handleResetBrush = useCallback(() => {
        const base = cutoutImage || originalUserImage || userImage;
        if (base) {
            initTouchupCanvas(base);
            const processed = getFeatheredCutout(base, bgEdgeFeather, bgDeFringe, autoEnhance);
            setProcessedCutout(processed);
            setHasTouchupHistory(false);
        }
    }, [cutoutImage, originalUserImage, userImage, initTouchupCanvas, getFeatheredCutout, bgEdgeFeather, bgDeFringe, autoEnhance]);

    // Toggle Brush
    const handleToggleBrush = useCallback(() => {
        if (!userImage) return;
        if (!isBrushActive) {
            if (!isBgRemoved) {
                setIsBgRemoved(true);
                setCutoutImage(userImage);
                initTouchupCanvas(userImage);
                const processed = getFeatheredCutout(userImage, bgEdgeFeather, bgDeFringe, autoEnhance);
                setProcessedCutout(processed);
            } else if (!touchupCanvasRef.current) {
                const base = cutoutImage || userImage;
                initTouchupCanvas(base);
            }
            setIsBrushActive(true);
        } else {
            setIsBrushActive(false);
        }
    }, [userImage, isBrushActive, isBgRemoved, cutoutImage, initTouchupCanvas, getFeatheredCutout, bgEdgeFeather, bgDeFringe, autoEnhance]);

    // File Upload Handler
    const handleFileUpload = (file: File) => {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                setUserImage(img);
                setOriginalUserImage(img);
                setCutoutImage(null);
                setProcessedCutout(null);
                touchupCanvasRef.current = null;
                setHasTouchupHistory(false);
                setIsBrushActive(false);
                setIsBgRemoved(false);
                setBgRemovalProgress(0);
                setIsRemovingBg(false);
            };
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
    };

    // AI Background Removal Action
    const handleRemoveBackground = async () => {
        const sourceImage = originalUserImage || userImage;
        if (!sourceImage || isRemovingBg) return;

        setIsRemovingBg(true);
        setBgRemovalProgress(10);

        try {
            // High-Resolution Detail Preservation: Max dimension 1920px (prevents OOM on mobile, ultra-sharp edges)
            const maxDim = 1920;
            let srcW = sourceImage.naturalWidth || sourceImage.width;
            let srcH = sourceImage.naturalHeight || sourceImage.height;
            if (srcW > maxDim || srcH > maxDim) {
                if (srcW > srcH) {
                    srcH = Math.round((srcH * maxDim) / srcW);
                    srcW = maxDim;
                } else {
                    srcW = Math.round((srcW * maxDim) / srcH);
                    srcH = maxDim;
                }
            }

            const offscreen = document.createElement('canvas');
            offscreen.width = srcW;
            offscreen.height = srcH;
            const offCtx = offscreen.getContext('2d');
            if (!offCtx) throw new Error('Could not create offscreen canvas context');
            offCtx.drawImage(sourceImage, 0, 0, srcW, srcH);

            setBgRemovalProgress(25);

            // Convert canvas into an explicit PNG Blob (ensures valid ImageSource for @imgly/background-removal)
            const inputBlob = await new Promise<Blob>((resolve, reject) => {
                offscreen.toBlob((b) => {
                    if (b) resolve(b);
                    else reject(new Error('Canvas to blob conversion failed'));
                }, 'image/png');
            });

            setBgRemovalProgress(40);

            // Optional Super Admin Cloud remove.bg API (with instant fallback to on-device AI)
            let outputBlob: Blob | null = null;
            if (bgRemoverProvider === 'removebg') {
                try {
                    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
                    const fd = new FormData();
                    fd.append('image', inputBlob, 'photo.png');
                    const cloudRes = await fetch('/background-remover/cloud', {
                        method: 'POST',
                        headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                        body: fd,
                    });
                    if (cloudRes.ok) {
                        const cloudJson = await cloudRes.json();
                        if (cloudJson?.ok && typeof cloudJson.image_data_url === 'string') {
                            const dataRes = await fetch(cloudJson.image_data_url);
                            outputBlob = await dataRes.blob();
                            setBgRemovalProgress(95);
                        }
                    }
                } catch {
                    outputBlob = null;
                }
            }

            // AI Precision Selection: Ultra HD Pro uses 'isnet_fp16' (84MB), Fast uses 'isnet_quint8' (42MB)
            const targetModel = aiQualityMode === 'ultra' ? 'isnet_fp16' : 'isnet_quint8';
            if (!outputBlob) {
                try {
                    outputBlob = await removeBackground(inputBlob, {
                        model: targetModel,
                        device: 'cpu',
                        output: {
                            format: 'image/png',
                            quality: 1.0,
                        },
                        rescale: true,
                        progress: (key: string, current: number, total: number) => {
                            if (total > 0) {
                                const pct = Math.round(40 + (current / total) * 55);
                                setBgRemovalProgress(Math.min(97, pct));
                            }
                    },
                });
                } catch (initialErr) {
                    console.warn('Primary WASM SIMD run fallback to small model...', initialErr);
                    outputBlob = await removeBackground(inputBlob, {
                        model: 'isnet_quint8',
                        output: {
                            format: 'image/png',
                            quality: 1.0,
                        },
                        rescale: true,
                    });
                }
            }

            setBgRemovalProgress(98);

            const cutoutUrl = URL.createObjectURL(outputBlob);
            const cutout = new Image();
            cutout.onload = () => {
                setCutoutImage(cutout);
                setUserImage(cutout);
                initTouchupCanvas(cutout);
                setIsBgRemoved(true);
                setIsRemovingBg(false);
                setBgRemovalProgress(100);
            };
            cutout.onerror = () => {
                setIsRemovingBg(false);
                setBgRemovalProgress(0);
                toast.error(language === 'bn' ? 'কাটআউট ছবি লোড করতে ব্যর্থ হয়েছে।' : 'Failed to load cutout image.');
            };
            cutout.src = cutoutUrl;
        } catch (error) {
            console.error('AI background removal error:', error);
            setIsRemovingBg(false);
            setBgRemovalProgress(0);
            toast.error(language === 'bn' 
                ? 'ব্যাকগ্রাউন্ড রিমুভ করতে সমস্যা হয়েছে। অনুগ্রহ করে ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।' 
                : 'Background removal failed. Please check your connection and try again.');
        }
    };

    // Restore Original Photo
    const handleRestoreOriginal = () => {
        if (originalUserImage) {
            setUserImage(originalUserImage);
            setCutoutImage(null);
            setProcessedCutout(null);
            touchupCanvasRef.current = null;
            setHasTouchupHistory(false);
            setIsBrushActive(false);
            setIsBgRemoved(false);
            setBgMode('transparent');
        }
    };

    // Recompute processed cutout whenever cutoutImage, feathering, defringe or autoEnhance changes
    useEffect(() => {
        if (cutoutImage && isBgRemoved) {
            const base = touchupCanvasRef.current || cutoutImage;
            const processed = getFeatheredCutout(base, bgEdgeFeather, bgDeFringe, autoEnhance);
            setProcessedCutout(processed);
        } else {
            setProcessedCutout(null);
        }
    }, [cutoutImage, isBgRemoved, bgEdgeFeather, bgDeFringe, autoEnhance, getFeatheredCutout]);

    // Render Canvas Display
    const renderCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas || !userImage) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const photoW = userImage.naturalWidth || userImage.width;
        const photoH = userImage.naturalHeight || userImage.height;

        canvas.width = photoW;
        canvas.height = photoH;

        ctx.clearRect(0, 0, photoW, photoH);

        // Before/After comparison mode: Show original photo
        if (isComparingOriginal && originalUserImage) {
            ctx.drawImage(originalUserImage, 0, 0, photoW, photoH);
            return;
        }

        // Render Backdrop if AI background removed
        if (isBgRemoved) {
            ctx.save();
            if (bgMode === 'color') {
                ctx.fillStyle = bgColor;
                ctx.fillRect(0, 0, photoW, photoH);
            } else if (bgMode === 'gradient') {
                const grad = ctx.createLinearGradient(0, 0, photoW, photoH);
                grad.addColorStop(0, bgGradStart);
                grad.addColorStop(1, bgGradEnd);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, photoW, photoH);
            } else if (bgMode === 'blur' && originalUserImage) {
                ctx.save();
                ctx.filter = 'blur(20px)';
                ctx.drawImage(originalUserImage, -20, -20, photoW + 40, photoH + 40);
                ctx.restore();
            } else if (bgMode === 'scene') {
                drawStudioSceneBackdrop(ctx, bgSceneId, photoW, photoH);
            } else if (bgMode === 'custom_image' && bgCustomImage) {
                ctx.drawImage(bgCustomImage, 0, 0, photoW, photoH);
            }
            ctx.restore();
        }

        // Draw Cutout / User Photo
        const activePhoto = (isBgRemoved && processedCutout) ? processedCutout : userImage;
        ctx.drawImage(activePhoto, 0, 0, photoW, photoH);
    }, [userImage, isBgRemoved, processedCutout, bgMode, bgColor, bgGradStart, bgGradEnd, bgSceneId, bgCustomImage, originalUserImage, isComparingOriginal]);

    const handleGenerateAiBackdrop = async () => {
        if (!backdropPrompt.trim() || backdropLoading) return;
        setBackdropLoading(true);
        setBackdropError(null);
        try {
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/api/ai/backdrop', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: JSON.stringify({ prompt: backdropPrompt }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success || !data?.url) {
                setBackdropError(data?.message || 'AI ব্যাকড্রপ তৈরি করা যায়নি।');
                return;
            }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                setBgCustomImage(img);
                setBgMode('custom_image');
            };
            img.src = data.url;
        } catch {
            setBackdropError('নেটওয়ার্ক সমস্যা হয়েছে।');
        } finally {
            setBackdropLoading(false);
        }
    };

    useEffect(() => {
        renderCanvas();
    }, [renderCanvas]);

    // Canvas Pointer Event Handlers
    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!userImage || !isBrushActive) return;
        setIsPainting(true);
        lastBrushPointRef.current = null;
        applyBrushStroke(e.clientX, e.clientY);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isBrushActive) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setBrushPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        if (isPainting) {
            applyBrushStroke(e.clientX, e.clientY);
        }
    };

    const handleMouseUp = () => {
        if (isBrushActive) {
            setIsPainting(false);
            lastBrushPointRef.current = null;
        }
    };

    const handleMouseLeave = () => {
        if (isBrushActive) {
            setIsPainting(false);
            setBrushPos(null);
            lastBrushPointRef.current = null;
        }
    };

    const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
        if (!userImage || !isBrushActive || e.touches.length !== 1) return;
        setIsPainting(true);
        lastBrushPointRef.current = null;
        const touch = e.touches[0];
        const rect = e.currentTarget.getBoundingClientRect();
        setBrushPos({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
        applyBrushStroke(touch.clientX, touch.clientY);
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
        if (!isBrushActive || e.touches.length !== 1) return;
        const touch = e.touches[0];
        const rect = e.currentTarget.getBoundingClientRect();
        setBrushPos({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
        if (isPainting) {
            applyBrushStroke(touch.clientX, touch.clientY);
        }
    };

    const handleTouchEnd = () => {
        if (isBrushActive) {
            setIsPainting(false);
            lastBrushPointRef.current = null;
            setBrushPos(null);
        }
    };

    // Download Clean Cutout
    const handleDownload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const link = document.createElement('a');
        link.download = `atrbd-cutout-${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();
    };

    // Open Frame Picker Modal
    const handleOpenFramePicker = () => {
        setIsFramePickerOpen(true);
    };

    // Debounced Frame Search
    useEffect(() => {
        const timer = setTimeout(async () => {
            if (!isFramePickerOpen) return;
            setIsSearchingFrames(true);
            try {
                const params = new URLSearchParams();
                if (frameSearchQuery) params.append('query', frameSearchQuery);
                if (selectedCategoryId) params.append('category_id', String(selectedCategoryId));

                const res = await fetch(`/api/tools/frames-search?${params.toString()}`);
                const data = await res.json();
                if (data.success && data.campaigns) {
                    setCampaignList(data.campaigns);
                }
            } catch (err) {
                console.error('Frame search error:', err);
            } finally {
                setIsSearchingFrames(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [frameSearchQuery, selectedCategoryId, isFramePickerOpen]);

    // Transfer Cutout to Selected Campaign Frame
    const handleSelectCampaignFrame = async (campaign: Campaign) => {
        if (isTransferringToFrame) return;
        setIsTransferringToFrame(true);

        try {
            // Render clean cutout (without backdrop color/gradient/blur) onto a temporary canvas
            const tempCanvas = document.createElement('canvas');
            const activePhoto = (isBgRemoved && processedCutout) ? processedCutout : userImage;
            if (!activePhoto) return;

            const w = (activePhoto as HTMLImageElement).naturalWidth || activePhoto.width;
            const h = (activePhoto as HTMLImageElement).naturalHeight || activePhoto.height;
            tempCanvas.width = w;
            tempCanvas.height = h;

            const ctx = tempCanvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(activePhoto, 0, 0);
            }

            const cutoutDataUrl = tempCanvas.toDataURL('image/png', 1.0);
            let originalDataUrl: string | undefined = undefined;
            if (originalUserImage) {
                const origCanvas = document.createElement('canvas');
                origCanvas.width = originalUserImage.naturalWidth || originalUserImage.width;
                origCanvas.height = originalUserImage.naturalHeight || originalUserImage.height;
                const oCtx = origCanvas.getContext('2d');
                if (oCtx) {
                    oCtx.drawImage(originalUserImage, 0, 0);
                    originalDataUrl = origCanvas.toDataURL('image/png', 0.95);
                }
            }

            // Save to IndexedDB client storage
            await saveStudioCutout({
                cutoutDataUrl,
                originalDataUrl,
            });

            if (!hasCampaignAccess(campaign)) {
                router.visit(`/campaigns/${campaign.slug}`);
                return;
            }

            // Redirect to Campaign Editor with studio flag
            router.visit(`/campaigns/${campaign.slug}/editor?from_studio=1`);
        } catch (err) {
            console.error('Failed to transfer cutout to campaign frame:', err);
            setIsTransferringToFrame(false);
            toast.error(language === 'bn' ? 'ফ্রেমে ট্রান্সফার করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' : 'Failed to transfer photo to frame. Please try again.');
        }
    };

    return (
        <MainLayout>
            <Head>
                <title>{language === 'bn' ? 'এআই ব্যাকগ্রাউন্ড রিমুভার ও ফটো স্টুডিও - ATRBD' : 'Free AI Background Remover & Photo Studio - ATRBD'}</title>
                <meta name="description" content="১-ক্লিকে বিনামূল্যে যেকোনো ছবির ব্যাকগ্রাউন্ড সরান, ইরেজার দিয়ে নিখুঁত করুন এবং সরাসরি আকর্ষণীয় ফ্রেমে যুক্ত করুন।" />
            </Head>

            <div className="min-h-screen bg-slate-50/60 pb-20 pt-4 sm:pt-8">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
                    
                    {/* Header Banner */}
                    <div className="text-center space-y-2 sm:space-y-3 max-w-2xl mx-auto">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-purple-100 to-indigo-100 border border-purple-200/80 text-purple-800 text-xs font-bold shadow-2xs">
                            <Sparkles className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
                            <span>{language === 'bn' ? 'স্মার্ট ক্লায়েন্ট এআই ও ম্যানুয়াল টাচ-আপ' : 'Client-Side AI & Touch-up Brush'}</span>
                        </div>
                        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
                            {language === 'bn' ? 'এআই ফটো ব্যাকগ্রাউন্ড রিমুভার' : 'AI Background Remover Studio'}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {language === 'bn'
                                ? '১-ক্লিকে ছবির ব্যাকগ্রাউন্ড সরান, ব্রাশ দিয়ে নিখুঁত করুন এবং এরপর পছন্দের যেকোনো ফ্রেমে যুক্ত করুন!'
                                : 'Remove photo backgrounds with 1 click, fine-tune with eraser brush, and place directly into campaign frames!'}
                        </p>
                    </div>

                    {/* MAIN WORKSPACE */}
                    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-3 sm:p-8">
                        {!userImage ? (
                            /* DRAG & DROP UPLOAD BOX */
                            <div
                                onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
                                onDragLeave={() => setIsDraggingFile(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDraggingFile(false);
                                    if (e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0]);
                                }}
                                className={`border-2 border-dashed rounded-3xl p-8 sm:p-16 text-center transition-all ${
                                    isDraggingFile
                                        ? 'border-purple-600 bg-purple-50/70 scale-[1.01]'
                                        : 'border-slate-300 hover:border-purple-400 bg-slate-50/50 hover:bg-purple-50/20'
                                }`}
                            >
                                <div className="max-w-md mx-auto space-y-4">
                                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-purple-600/25">
                                        <Upload className="w-8 h-8 sm:w-10 sm:h-10" />
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="text-base sm:text-xl font-bold text-slate-900">
                                            {language === 'bn' ? 'আপনার ছবি আপলোড করুন' : 'Upload your photo'}
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            {language === 'bn' ? 'ছবি টেনে এনে ড্রপ করুন অথবা ফাইল সিলেক্ট করুন (PNG, JPG, WEBP)' : 'Drag and drop an image or click browse'}
                                        </p>
                                    </div>
                                    <div>
                                        <label className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-600/25 cursor-pointer active:scale-95 transition-all">
                                            <Upload className="w-4 h-4" />
                                            <span>{language === 'bn' ? 'ছবি নির্বাচন করুন' : 'Select Photo'}</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                            />
                                        </label>
                                    </div>
                                    <div className="pt-4 flex items-center justify-center gap-4 text-[11px] text-slate-500 font-medium">
                                        <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {language === 'bn' ? '১০০% নিরাপদ' : '100% Private'}</span>
                                        <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-500" /> {language === 'bn' ? 'দ্রুত WASM এআই' : 'Fast On-device'}</span>
                                        <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-purple-600" /> {language === 'bn' ? 'হাই রেজোলিউশন' : 'HD Quality'}</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* EDITING STUDIO WORKSPACE */
                            <div className="space-y-6">
                                {/* Top Control Strip */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                                    <div className="flex items-center gap-2">
                                        <label className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs">
                                            <Upload className="w-3.5 h-3.5 text-purple-600" />
                                            <span>{language === 'bn' ? 'নতুন ছবি' : 'New Photo'}</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                            />
                                        </label>
                                        {isBgRemoved && (
                                            <button
                                                type="button"
                                                onClick={handleRestoreOriginal}
                                                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
                                            >
                                                <Undo2 className="w-3.5 h-3.5 text-purple-600" />
                                                <span>{language === 'bn' ? 'মূল ছবি' : 'Original'}</span>
                                            </button>
                                        )}
                                        {isBgRemoved && (
                                            <button
                                                type="button"
                                                onClick={() => setIsComparingOriginal(!isComparingOriginal)}
                                                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs ${
                                                    isComparingOriginal
                                                        ? 'bg-amber-500 text-white border-amber-500 shadow-amber-500/25'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                                }`}
                                                title="Hold or toggle to compare with original photo"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                <span>{isComparingOriginal ? (language === 'bn' ? 'আসল ছবি' : 'Original') : (language === 'bn' ? 'আসল ছবি দেখুন' : 'Compare')}</span>
                                            </button>
                                        )}
                                        {/* Precision Zoom Controls */}
                                        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-0.5 shadow-2xs text-[11px] font-bold">
                                            {[
                                                { scale: 1, label: '1x' },
                                                { scale: 1.5, label: '1.5x' },
                                                { scale: 2, label: '2x' },
                                            ].map((z) => (
                                                <button
                                                    key={z.scale}
                                                    type="button"
                                                    onClick={() => setZoomScale(z.scale)}
                                                    className={`px-2 py-0.5 rounded-lg transition-all ${
                                                        zoomScale === z.scale
                                                            ? 'bg-purple-600 text-white font-extrabold shadow-2xs'
                                                            : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                                >
                                                    {z.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Action Buttons Right Side */}
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={handleDownload}
                                            className="px-4 py-2 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-purple-700 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95 cursor-pointer"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>{language === 'bn' ? 'PNG ডাউনলোড' : 'Download PNG'}</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleOpenFramePicker}
                                            className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-700 hover:to-indigo-800 text-white text-xs font-extrabold transition-all flex items-center gap-2 shadow-md shadow-purple-600/25 active:scale-95 cursor-pointer animate-pulse"
                                        >
                                            <Compass className="w-4 h-4 text-amber-300 fill-amber-300" />
                                            <span>{language === 'bn' ? '🎯 ফ্রেমে যুক্ত করুন' : '🎯 Apply to Frame'}</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Studio Canvas + Control Panels Grid */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                                    
                                    {/* LEFT: Canvas Display (lg:col-span-8) */}
                                    <div className="lg:col-span-8 flex flex-col items-center">
                                        <div 
                                            className={`relative rounded-3xl shadow-xl max-w-full touch-none select-none border-4 border-slate-100 flex items-center justify-center p-2 sm:p-4 overflow-auto ${
                                                isBrushActive ? 'cursor-crosshair' : 'cursor-default'
                                            }`}
                                            style={{
                                                backgroundImage: 'radial-gradient(#cbd5e1 1.5px, transparent 1.5px)',
                                                backgroundSize: '16px 16px',
                                                backgroundColor: '#F8FAFC',
                                                minHeight: '340px',
                                                maxHeight: '620px',
                                            }}
                                        >
                                            <div 
                                                className="relative inline-block leading-none max-w-full transition-transform duration-200"
                                                style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
                                            >
                                                <canvas
                                                    ref={canvasRef}
                                                    onMouseDown={handleMouseDown}
                                                    onMouseMove={handleMouseMove}
                                                    onMouseUp={handleMouseUp}
                                                    onMouseLeave={handleMouseLeave}
                                                    onTouchStart={handleTouchStart}
                                                    onTouchMove={handleTouchMove}
                                                    onTouchEnd={handleTouchEnd}
                                                    className={`max-h-[440px] sm:max-h-[560px] max-w-full object-contain mx-auto touch-none select-none block rounded-2xl ${
                                                        isBrushActive ? 'cursor-crosshair' : ''
                                                    }`}
                                                />

                                                {/* Comparing Badge */}
                                                {isComparingOriginal && (
                                                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-amber-500/90 backdrop-blur-md text-white text-[11px] font-extrabold flex items-center gap-1.5 shadow-md pointer-events-none z-20">
                                                        <Eye className="w-3.5 h-3.5 text-white" />
                                                        <span>{language === 'bn' ? 'আসল ছবি' : 'Original Photo'}</span>
                                                    </div>
                                                )}

                                                {/* Floating Brush Ring Cursor */}
                                                {isBrushActive && brushPos && (
                                                    <div
                                                        className="pointer-events-none absolute rounded-full border-2 border-purple-500 bg-purple-500/20 -translate-x-1/2 -translate-y-1/2 z-30 transition-none shadow-xs"
                                                        style={{
                                                            left: `${brushPos.x}px`,
                                                            top: `${brushPos.y}px`,
                                                            width: `${brushSize}px`,
                                                            height: `${brushSize}px`,
                                                        }}
                                                    />
                                                )}
                                            </div>
                                        </div>

                                        {/* Helper instructions underneath canvas */}
                                        <p className="text-[11px] font-medium text-slate-500 mt-2 text-center">
                                            {isBrushActive ? (
                                                <span className="text-purple-700 font-bold">
                                                    {language === 'bn'
                                                        ? `🖌️ ব্রাশ সক্রিয়: ${brushMode === 'erase' ? 'অবাঞ্ছিত ব্যাকগ্রাউন্ড মুছতে' : 'মুছে যাওয়া অংশ ফেরত আনতে'} ছবির ওপর ড্র্যাগ করুন`
                                                        : `Brush Active: Drag on photo to ${brushMode === 'erase' ? 'erase leftovers' : 'restore details'}`}
                                                </span>
                                            ) : (
                                                <span>
                                                    {language === 'bn' ? 'ছবি নিখুঁত করতে ডানপাশের ব্রাশ ও এআই টুল ব্যবহার করুন' : 'Use the tools on the right to edit and perfect your cutout'}
                                                </span>
                                            )}
                                        </p>
                                    </div>

                                    {/* RIGHT: Tool Controls (lg:col-span-4) */}
                                    <div className="lg:col-span-4 space-y-4">
                                        
                                        {/* 1. AI Removal Card */}
                                        <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50 via-indigo-50/60 to-purple-50 border border-purple-200/80 shadow-2xs space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                                    <Sparkles className="w-4 h-4 text-purple-600" />
                                                    <span>{language === 'bn' ? 'এআই ব্যাকগ্রাউন্ড রিমুভার' : 'AI Background Removal'}</span>
                                                </h4>
                                                <span className="text-[10px] font-extrabold bg-purple-200/80 text-purple-900 px-1.5 py-0.5 rounded">WASM SIMD</span>
                                            </div>

                                            {/* AI Model Quality Mode Selector */}
                                            <div className="space-y-1.5 pt-0.5">
                                                <div className="flex items-center justify-between text-[11px] text-purple-950 font-bold">
                                                    <span>{language === 'bn' ? 'এআই কোয়ালিটি মোড:' : 'Precision Mode:'}</span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/80 rounded-xl border border-purple-200/80">
                                                    <button
                                                        type="button"
                                                        onClick={() => setAiQualityMode('fast')}
                                                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
                                                            aiQualityMode === 'fast'
                                                                ? 'bg-purple-600 text-white shadow-2xs'
                                                                : 'text-purple-800 hover:bg-purple-100/60'
                                                        }`}
                                                    >
                                                        <Zap className="w-3 h-3" />
                                                        <span>{language === 'bn' ? 'ফাস্ট মোড' : 'Fast (1-2s)'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setAiQualityMode('ultra')}
                                                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
                                                            aiQualityMode === 'ultra'
                                                                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-2xs font-extrabold'
                                                                : 'text-purple-800 hover:bg-purple-100/60'
                                                        }`}
                                                    >
                                                        <Sparkles className="w-3 h-3 text-amber-300 fill-amber-300" />
                                                        <span>{language === 'bn' ? '💎 আল্ট্রা-এইচডি প্রো' : '💎 Ultra HD Pro'}</span>
                                                    </button>
                                                </div>
                                                <p className="text-[10px] text-purple-700/80 leading-tight">
                                                    {aiQualityMode === 'ultra'
                                                        ? (language === 'bn' ? '✨ ফুল ১৬-বিট নিউরাল মডেল: চুল ও সূক্ষ্ম অবয়ব নিখুঁতভাবে কাটে।' : '✨ 16-bit Float Neural Model: Studio precision on fine hair.')
                                                        : (language === 'bn' ? '⚡ দ্রুততম কোয়ান্টাইজড মডেল: কম ডাটা ও মেমরিতে নিমেষেই প্রসেস করে।' : '⚡ Fast Quantized Model: Low data & instant results.')}
                                                </p>
                                            </div>

                                            {isRemovingBg ? (
                                                <div className="space-y-2 bg-white/90 p-3 rounded-xl border border-purple-200">
                                                    <div className="flex items-center justify-between text-xs font-bold text-purple-900">
                                                        <span className="flex items-center gap-1.5">
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                                                            <span>{language === 'bn' ? 'এআই দিয়ে ব্যাকগ্রাউন্ড কাটা হচ্ছে...' : 'Processing background...'}</span>
                                                        </span>
                                                        <span className="font-mono text-purple-600">{bgRemovalProgress}%</span>
                                                    </div>
                                                    <div className="w-full bg-purple-100 rounded-full h-2 overflow-hidden">
                                                        <div 
                                                            className="bg-gradient-to-r from-purple-600 to-indigo-600 h-2 rounded-full transition-all duration-300"
                                                            style={{ width: `${bgRemovalProgress}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ) : !isBgRemoved ? (
                                                <button
                                                    type="button"
                                                    onClick={handleRemoveBackground}
                                                    className="w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-700 hover:to-indigo-800 text-white shadow-md shadow-purple-600/25 active:scale-95 transition-all cursor-pointer"
                                                >
                                                    <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
                                                    <span>{language === 'bn' ? '✨ ১-ক্লিকে ব্যাকগ্রাউন্ড সরান' : '✨ 1-Click Remove BG'}</span>
                                                </button>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 px-3 py-2 rounded-xl bg-emerald-100/80 border border-emerald-300/80 flex items-center gap-1.5 text-emerald-800 text-xs font-bold">
                                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                                        <span className="truncate">{language === 'bn' ? 'ব্যাকগ্রাউন্ড সফলভাবে সরানো হয়েছে' : 'Background Removed'}</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* 2. Manual Eraser & Restore Touch-Up Brush */}
                                        <div className={`p-4 rounded-2xl border transition-all space-y-3 ${
                                            isBrushActive
                                                ? 'bg-gradient-to-br from-purple-50 via-indigo-50/70 to-fuchsia-50/60 border-purple-400 shadow-sm ring-2 ring-purple-300/60'
                                                : 'bg-white border-slate-200/90 shadow-2xs'
                                        }`}>
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                                    <Eraser className="w-3.5 h-3.5 text-purple-600" />
                                                    <span>{language === 'bn' ? 'ম্যানুয়াল টাচ-আপ ব্রাশ' : 'Manual Touch-up Brush'}</span>
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={handleToggleBrush}
                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                                        isBrushActive
                                                            ? 'bg-purple-600 text-white shadow-xs'
                                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    <span>{isBrushActive ? (language === 'bn' ? '✓ ব্রাশ চালু' : '✓ Brush Active') : (language === 'bn' ? 'ব্রাশ চালু করুন' : 'Enable Brush')}</span>
                                                </button>
                                            </div>

                                            {isBrushActive ? (
                                                <div className="space-y-3 pt-1 border-t border-purple-100">
                                                    {/* Mode Selector */}
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setBrushMode('erase')}
                                                            className={`p-2 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                                                                brushMode === 'erase'
                                                                    ? 'bg-purple-600 text-white border-purple-600 shadow-2xs font-bold'
                                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                                                            }`}
                                                        >
                                                            <Eraser className="w-4 h-4 shrink-0" />
                                                            <div className="text-left">
                                                                <div className="text-xs leading-none font-bold">
                                                                    {language === 'bn' ? 'ইরেজার (মুছুন)' : 'Erase'}
                                                                </div>
                                                                <div className={`text-[9px] mt-0.5 leading-tight ${brushMode === 'erase' ? 'text-purple-100' : 'text-slate-400'}`}>
                                                                    {language === 'bn' ? 'অবাঞ্ছিত অংশ মুছুন' : 'Remove leftovers'}
                                                                </div>
                                                            </div>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => setBrushMode('restore')}
                                                            className={`p-2 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                                                                brushMode === 'restore'
                                                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs font-bold'
                                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                                                            }`}
                                                        >
                                                            <Paintbrush className="w-4 h-4 shrink-0" />
                                                            <div className="text-left">
                                                                <div className="text-xs leading-none font-bold">
                                                                    {language === 'bn' ? 'রিস্টোর (ফেরান)' : 'Restore'}
                                                                </div>
                                                                <div className={`text-[9px] mt-0.5 leading-tight ${brushMode === 'restore' ? 'text-indigo-100' : 'text-slate-400'}`}>
                                                                    {language === 'bn' ? 'মুছে যাওয়া অংশ আনুন' : 'Recover details'}
                                                                </div>
                                                            </div>
                                                        </button>
                                                    </div>

                                                    {/* Brush Style (Soft feather vs Hard edge) */}
                                                    <div className="space-y-1">
                                                        <span className="text-[11px] font-bold text-slate-700">{language === 'bn' ? 'ব্রাশের ধরণ (Style):' : 'Brush Style:'}</span>
                                                        <div className="grid grid-cols-2 gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => setBrushHardness('soft')}
                                                                className={`py-1 px-2 rounded-lg text-[10px] font-bold border transition-all ${
                                                                    brushHardness === 'soft'
                                                                        ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                                                }`}
                                                            >
                                                                💧 {language === 'bn' ? 'সফট (চুল ও স্কিন)' : 'Soft Feather'}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setBrushHardness('hard')}
                                                                className={`py-1 px-2 rounded-lg text-[10px] font-bold border transition-all ${
                                                                    brushHardness === 'hard'
                                                                        ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                                                }`}
                                                            >
                                                                🎯 {language === 'bn' ? 'হার্ড (পোশাক ও বর্ডার)' : 'Solid Edge'}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Brush Size Slider */}
                                                    <div className="space-y-1.5">
                                                        <div className="flex items-center justify-between text-[11px] text-slate-700 font-semibold">
                                                            <span>{language === 'bn' ? 'ব্রাশের আকার (Size):' : 'Brush Size:'}</span>
                                                            <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-100/70 px-1.5 py-0.5 rounded">
                                                                {brushSize}px
                                                            </span>
                                                        </div>
                                                        <input
                                                            type="range"
                                                            min="5"
                                                            max="80"
                                                            step="1"
                                                            value={brushSize}
                                                            onChange={(e) => setBrushSize(parseInt(e.target.value))}
                                                            className="w-full accent-purple-600 cursor-pointer h-1.5 bg-purple-200/70 rounded-lg"
                                                        />
                                                        <div className="grid grid-cols-4 gap-1 pt-0.5">
                                                            {[
                                                                { label: language === 'bn' ? '১০px' : '10px', val: 10 },
                                                                { label: language === 'bn' ? '২০px' : '20px', val: 20 },
                                                                { label: language === 'bn' ? '৩৫px' : '35px', val: 35 },
                                                                { label: language === 'bn' ? '৫০px' : '50px', val: 50 },
                                                            ].map((preset) => (
                                                                <button
                                                                    key={preset.val}
                                                                    type="button"
                                                                    onClick={() => setBrushSize(preset.val)}
                                                                    className={`py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                                                        brushSize === preset.val
                                                                            ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-purple-50'
                                                                    }`}
                                                                >
                                                                    {preset.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    {hasTouchupHistory && (
                                                        <button
                                                            type="button"
                                                            onClick={handleResetBrush}
                                                            className="w-full py-1.5 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                                                        >
                                                            <Undo2 className="w-3.5 h-3.5" />
                                                            <span>{language === 'bn' ? 'ব্রাশ টাচ-আপ রিসেট করুন' : 'Reset Brush Touch-up'}</span>
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <p className="text-[10px] text-slate-500 leading-tight">
                                                    {language === 'bn'
                                                        ? 'অবাঞ্ছিত ব্যাকগ্রাউন্ড কণা মুছতে বা জামা-চুলের কোনো অংশ ফেরত আনতে ব্রাশ চালু করুন।'
                                                        : 'Enable brush to touch up leftover background pixels or restore clothing/hair edges.'}
                                                </p>
                                            )}
                                        </div>

                                        {/* 3. Edge Smoothing & Defringe */}
                                        {isBgRemoved && (
                                            <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/80 via-purple-50/50 to-blue-50/70 border border-purple-200/80 shadow-2xs space-y-3">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                                        <Sliders className="w-3.5 h-3.5 text-purple-600" />
                                                        <span>{language === 'bn' ? 'বর্ডার স্মুথনেস ও এজ ফিক্স' : 'Edge Smoothing'}</span>
                                                    </span>
                                                    <span className="text-[10px] font-mono font-bold text-purple-700 bg-white px-2 py-0.5 rounded-md border border-purple-200 shadow-2xs">
                                                        {bgEdgeFeather}px {bgEdgeFeather === 0 ? '(Sharp)' : '(Smooth)'}
                                                    </span>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="8"
                                                        step="1"
                                                        value={bgEdgeFeather}
                                                        onChange={(e) => setBgEdgeFeather(parseInt(e.target.value))}
                                                        className="w-full accent-purple-600 cursor-pointer h-1.5 bg-purple-200/70 rounded-lg"
                                                    />
                                                </div>

                                                <label className="flex items-center justify-between pt-1 border-t border-purple-200/60 cursor-pointer select-none">
                                                    <span className="text-[11px] font-bold text-slate-800">
                                                        {language === 'bn' ? 'হোয়াইট এজ ও হ্যালো রিমুভ (De-fringe)' : 'Edge Halo Removal'}
                                                    </span>
                                                    <input
                                                        type="checkbox"
                                                        checked={bgDeFringe}
                                                        onChange={(e) => setBgDeFringe(e.target.checked)}
                                                        className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer"
                                                    />
                                                </label>

                                                <label className="flex items-center justify-between pt-1 border-t border-purple-200/60 cursor-pointer select-none">
                                                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                                                        <Wand2 className="w-3 h-3 text-purple-600" />
                                                        <span>{language === 'bn' ? 'স্টুডিও পপ ও শার্পনেস (Studio Polish)' : 'Studio Color Polish'}</span>
                                                    </span>
                                                    <input
                                                        type="checkbox"
                                                        checked={autoEnhance}
                                                        onChange={(e) => setAutoEnhance(e.target.checked)}
                                                        className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer"
                                                    />
                                                </label>
                                            </div>
                                        )}

                                        {/* 4. Backdrop Style Selector */}
                                        <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                                            <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                                                <Palette className="w-3.5 h-3.5 text-purple-600" />
                                                <span>{language === 'bn' ? 'ব্যাকগ্রাউন্ডের স্টাইল' : 'Backdrop Style'}</span>
                                            </label>

                                            <div className="grid grid-cols-2 gap-2">
                                                {[
                                                    { id: 'transparent', label: language === 'bn' ? 'স্বচ্ছ (PNG)' : 'Transparent' },
                                                    { id: 'scene', label: language === 'bn' ? 'AI স্টুডিও সিন' : 'AI Studio Scene' },
                                                    { id: 'color', label: language === 'bn' ? 'সলিড কালার' : 'Solid Color' },
                                                    { id: 'gradient', label: language === 'bn' ? 'গ্রেডিয়েন্ট' : 'Gradient' },
                                                    { id: 'blur', label: language === 'bn' ? 'বোকেহ ব্লার' : 'Portrait Blur' },
                                                    ...(aiImageGenEnabled
                                                        ? [{ id: 'custom_image', label: language === 'bn' ? '✨ AI প্রম্পট সিন' : '✨ AI Prompt BG' }]
                                                        : []),
                                                ].map((m) => (
                                                    <button
                                                        key={m.id}
                                                        type="button"
                                                        onClick={() => setBgMode(m.id as any)}
                                                        className={`p-2 rounded-xl border text-center transition-all ${
                                                            bgMode === m.id
                                                                ? 'border-purple-600 bg-purple-50 text-purple-900 font-bold shadow-2xs'
                                                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                                        }`}
                                                    >
                                                        <span className="text-xs">{m.label}</span>
                                                    </button>
                                                ))}
                                            </div>

                                            {bgMode === 'scene' && (
                                                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200">
                                                    {STUDIO_BACKDROP_SCENES.map((sc) => (
                                                        <button
                                                            key={sc.id}
                                                            type="button"
                                                            onClick={() => setBgSceneId(sc.id)}
                                                            className={`p-2 rounded-xl border flex items-center gap-2 text-left text-[11px] transition-all ${
                                                                bgSceneId === sc.id
                                                                    ? 'border-purple-600 bg-purple-50 text-purple-900 font-bold'
                                                                    : 'border-slate-200 bg-white text-slate-700'
                                                            }`}
                                                        >
                                                            <span className="w-4 h-4 rounded shrink-0" style={{ background: sc.previewCss }} />
                                                            <span className="truncate">{language === 'bn' ? sc.labelBn : sc.labelEn}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}

                                            {bgMode === 'custom_image' && aiImageGenEnabled && (
                                                <div className="space-y-2 pt-2 border-t border-slate-200">
                                                    <div className="flex gap-1.5">
                                                        <input
                                                            type="text"
                                                            value={backdropPrompt}
                                                            onChange={(e) => setBackdropPrompt(e.target.value)}
                                                            placeholder="ব্যাকগ্রাউন্ডের বিবরণ লিখুন..."
                                                            className="flex-1 rounded-xl border-slate-200 text-xs bg-white"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={handleGenerateAiBackdrop}
                                                            disabled={backdropLoading || !backdropPrompt.trim()}
                                                            className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold disabled:opacity-50"
                                                        >
                                                            {backdropLoading ? '...' : 'তৈরি'}
                                                        </button>
                                                    </div>
                                                    {backdropError && <p className="text-[10px] font-bold text-rose-600">{backdropError}</p>}
                                                </div>
                                            )}

                                            {bgMode === 'color' && (
                                                <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                                                    <span className="text-xs text-slate-600">{language === 'bn' ? 'রং নির্বাচন:' : 'Color:'}</span>
                                                    <input
                                                        type="color"
                                                        value={bgColor}
                                                        onChange={(e) => setBgColor(e.target.value)}
                                                        className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300 p-0.5"
                                                    />
                                                    <div className="flex gap-1">
                                                        {['#FFFFFF', '#3B82F6', '#EF4444', '#10B981', '#0F172A'].map((c) => (
                                                            <button
                                                                key={c}
                                                                type="button"
                                                                onClick={() => setBgColor(c)}
                                                                className="w-5 h-5 rounded-full border border-slate-300 shadow-2xs"
                                                                style={{ backgroundColor: c }}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Big CTA to Use in Frame */}
                                        <button
                                            type="button"
                                            onClick={handleOpenFramePicker}
                                            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-700 hover:to-indigo-800 text-white font-extrabold text-sm shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer"
                                        >
                                            <Compass className="w-5 h-5 text-amber-300 fill-amber-300" />
                                            <span>{language === 'bn' ? '🎯 এই ছবি ১টি ফ্রেমে যুক্ত করুন' : '🎯 Apply to a Campaign Frame'}</span>
                                            <ArrowRight className="w-4 h-4 ml-1" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* How It Works & Benefits Section */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 pt-4">
                        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
                            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                                ১
                            </div>
                            <h4 className="text-sm font-bold text-slate-900">
                                {language === 'bn' ? 'ছবি আপলোড ও এআই কাটআউট' : 'Upload & 1-Click Cutout'}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                {language === 'bn'
                                    ? 'আপনার যেকোনো ছবি আপলোড করুন। ব্রাউজারের ভেতর চলা আধুনিক নিউরাল নেটওয়ার্ক নিমেষেই ব্যাকগ্রাউন্ড মুছে ফেলে।'
                                    : 'Upload any portrait or selfie. Client-side neural models erase backgrounds automatically in seconds.'}
                            </p>
                        </div>

                        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
                            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-black">
                                ২
                            </div>
                            <h4 className="text-sm font-bold text-slate-900">
                                {language === 'bn' ? 'ব্রাশ দিয়ে নিখুঁত টাচ-আপ' : 'Fine-Tune with Brush'}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                {language === 'bn'
                                    ? 'ইরেজার ও রিস্টোর ব্রাশ দিয়ে অবশিষ্টাংশ মুছুন অথবা চুলের ধার ও জামার কোনো অংশ ভুল করে মুছে গেলে ফিরিয়ে আনুন।'
                                    : 'Use eraser and restore brushes to touch up edges, hair, and clothing with pixel accuracy.'}
                            </p>
                        </div>

                        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
                            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                                ৩
                            </div>
                            <h4 className="text-sm font-bold text-slate-900">
                                {language === 'bn' ? 'ক্যাম্পেইন ফ্রেমে বসান বা সেভ করুন' : 'Apply to Frame or Save'}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                {language === 'bn'
                                    ? 'প্রস্তুত কাটআউটটি সরাসরি সেভ করুন অথবা আমাদের হাজারো ট্রেন্ডিং ক্যাম্পেইন ফ্রেমের যেকোনোটিতে এক ক্লিকে বসিয়ে নিন।'
                                    : 'Download transparent PNG directly or export straight into trending campaign frames in 1 click.'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ============================================================== */}
            {/* FRAME SELECTION MODAL                                          */}
            {/* ============================================================== */}
            {isFramePickerOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div 
                        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50">
                            <div>
                                <h3 className="text-sm sm:text-lg font-black text-slate-900 flex items-center gap-2">
                                    <Compass className="w-5 h-5 text-purple-600" />
                                    <span>{language === 'bn' ? 'একটি ক্যাম্পেইন ফ্রেম বেছে নিন' : 'Choose a Campaign Frame'}</span>
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {language === 'bn' ? 'যে ফ্রেমে ক্লিক করবেন, আপনার ব্যাকগ্রাউন্ড রিমুভ করা ছবিটি সরাসরি সেখানে যুক্ত হয়ে যাবে!' : 'Click any frame to instantly place your cutout photo into it!'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsFramePickerOpen(false)}
                                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Search & Filter Strip */}
                        <div className="p-3 sm:p-4 border-b border-slate-100 bg-white space-y-3 shrink-0">
                            {/* Search Input */}
                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={frameSearchQuery}
                                    onChange={(e) => setFrameSearchQuery(e.target.value)}
                                    placeholder={language === 'bn' ? 'ক্যাম্পেইনের নাম লিখে ফ্রেম খুঁজুন...' : 'Search campaign frames by title or topic...'}
                                    className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
                                />
                                {frameSearchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setFrameSearchQuery('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* Category Pills */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCategoryId(null)}
                                    className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition-all ${
                                        selectedCategoryId === null
                                            ? 'bg-purple-600 text-white shadow-2xs'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                >
                                    {language === 'bn' ? 'সব ফ্রেম' : 'All Frames'}
                                </button>
                                {categories.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setSelectedCategoryId(cat.id)}
                                        className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition-all ${
                                            selectedCategoryId === cat.id
                                                ? 'bg-purple-600 text-white shadow-2xs'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {language === 'bn' ? (cat.name_bn || cat.name) : cat.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Campaign Frames Grid */}
                        <div className="p-3 sm:p-5 overflow-y-auto flex-1 bg-slate-50/50">
                            {isSearchingFrames ? (
                                <div className="py-16 text-center">
                                    <Loader2 className="w-8 h-8 text-purple-600 animate-spin mx-auto mb-2" />
                                    <p className="text-xs text-slate-500">{language === 'bn' ? 'ফ্রেম খোঁজা হচ্ছে...' : 'Finding frames...'}</p>
                                </div>
                            ) : campaignList.length === 0 ? (
                                <div className="py-16 text-center space-y-2">
                                    <Compass className="w-10 h-10 text-slate-300 mx-auto" />
                                    <p className="text-sm font-bold text-slate-700">
                                        {language === 'bn' ? 'কোনো ফ্রেম পাওয়া যায়নি' : 'No frames found'}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {language === 'bn' ? 'অন্য কোনো নাম লিখে সার্চ করুন' : 'Try searching with another keyword'}
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                                    {campaignList.map((camp) => {
                                        const frameImg = camp.primary_frame_url || camp.frames?.[0]?.frame_url;
                                        return (
                                            <div
                                                key={camp.id}
                                                onClick={() => handleSelectCampaignFrame(camp)}
                                                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-purple-400 transition-all cursor-pointer flex flex-col active:scale-98"
                                            >
                                                {/* Frame Preview Area */}
                                                <div 
                                                    className="aspect-square relative flex items-center justify-center p-3 border-b border-slate-100"
                                                    style={{
                                                        backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                                                        backgroundSize: '12px 12px',
                                                        backgroundColor: '#F8FAFC',
                                                    }}
                                                >
                                                    {frameImg ? (
                                                        <img
                                                            src={frameImg}
                                                            alt={camp.title}
                                                            className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform"
                                                        />
                                                    ) : (
                                                        <ImageIcon className="w-8 h-8 text-slate-300" />
                                                    )}

                                                    {camp.category && (
                                                        <span className="absolute top-2 left-2 bg-white/90 backdrop-blur-xs px-2 py-0.5 rounded-md text-[9px] font-extrabold text-purple-700 shadow-2xs border border-purple-100">
                                                            {language === 'bn' ? (camp.category.name_bn || camp.category.name) : camp.category.name}
                                                        </span>
                                                    )}
                                                    {(camp.is_premium || Number(camp.price || 0) > 0) && !hasCampaignAccess(camp) && (
                                                        <span className="absolute top-2 right-2 bg-amber-400 text-slate-950 px-2 py-0.5 rounded-md text-[9px] font-black shadow-2xs inline-flex items-center gap-0.5">
                                                            <Lock className="w-2.5 h-2.5" /> PRO · ৳{Math.round(Number(camp.price || 30))}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Details */}
                                                <div className="p-2.5 flex-1 flex flex-col justify-between">
                                                    <h4 className="text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-purple-600 transition-colors">
                                                        {language === 'bn' ? (camp.title_bn || camp.title) : camp.title}
                                                    </h4>
                                                    <div className="mt-2 flex items-center justify-between text-[10px]">
                                                        <span className="text-slate-500">
                                                            {camp.creator?.name || 'ATRBD'}
                                                        </span>
                                                        <span className="font-bold text-purple-600 flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                                                            <span>
                                                                {(camp.is_premium || Number(camp.price || 0) > 0) && !hasCampaignAccess(camp)
                                                                    ? (language === 'bn' ? 'কিনে ব্যবহার করুন' : 'Unlock PRO')
                                                                    : (language === 'bn' ? 'বসান' : 'Apply')}
                                                            </span>
                                                            <ArrowRight className="w-3 h-3" />
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-3 sm:p-4 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
                            <span className="text-[11px] text-slate-500">
                                {language === 'bn' ? '💡 যেকোনো ফ্রেমে ক্লিক করলে ছবিটি স্বয়ংক্রিয়ভাবে কাটআউট সহ ফ্রেমে চলে যাবে।' : '💡 Clicking a frame opens the editor with your cutout ready.'}
                            </span>
                            <button
                                type="button"
                                onClick={() => setIsFramePickerOpen(false)}
                                className="px-4 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                            >
                                {language === 'bn' ? 'বন্ধ করুন' : 'Cancel'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}
