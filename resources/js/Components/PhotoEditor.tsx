import React, { useState, useRef, useEffect, useCallback } from 'react';
import { toast } from '@/Context/ToastContext';
import confetti from 'canvas-confetti';
import { useLanguage } from '@/Context/LanguageContext';
import { 
    Upload, ZoomIn, ZoomOut, RotateCcw, RotateCw, 
    RefreshCw, Download, Sliders, Move, Sparkles, 
    CheckCircle2, Share2, ArrowLeft, Eye, ShieldCheck,
    Type, Copy, Check, MessageCircle, Layers,
    Calendar, Clock, MapPin, User, Award, FileText,
    Palette, Minus, Plus, X, Loader2, Scissors, Undo2, Redo2, Wand2,
    Eraser, Paintbrush, QrCode, AlignLeft, AlignCenter, AlignRight
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, usePage, router } from '@inertiajs/react';
import { DEFAULT_SLOTS_CONFIG, SlotsConfig, getShapeBorderRadius } from './SlotConfigurator';
import AdSlot from './AdSlot';
import { getStudioCutout } from '@/lib/studioStorage';
import { BANGLA_FONT_OPTIONS, getFontStack, drawStyledTextLine, drawDynamicLayoutField, drawCanvasQrBadge } from '@/lib/canvasTextHelpers';
import { detectSmartSubjectPlacement, STUDIO_BACKDROP_SCENES, drawStudioSceneBackdrop } from '@/lib/smartAutoCenter';

interface CampaignProps {
    id: number;
    title: string;
    title_bn?: string;
    slug: string;
    frame_url: string;
    campaign_type: string;
    caption_template?: string;
    slots_config?: any;
    frames?: {
        id: number;
        label?: string | null;
        frame_url: string;
        aspect_ratio?: string;
        slots_config?: any;
    }[];
    category?: {
        name: string;
        name_bn?: string;
    };
    creator?: {
        name: string;
        is_verified?: boolean;
    };
}

interface PhotoEditorProps {
    campaign: CampaignProps;
}

export default function PhotoEditor({ campaign }: PhotoEditorProps) {
    const { language, t } = useLanguage();
    const { auth, platform_settings } = (usePage?.()?.props || {}) as any;
    const allowGuestDownloads =
        platform_settings?.allow_guest_downloads !== false &&
        !platform_settings?.require_login_full_site &&
        !platform_settings?.require_login_for_tools &&
        !platform_settings?.require_login_frame_editor;
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [fontsLoadedVersion, setFontsLoadedVersion] = useState(0);

    // Trigger clean canvas redraw once custom Bangla web fonts finish loading
    useEffect(() => {
        if (typeof document === 'undefined' || !('fonts' in document)) return;
        let active = true;
        const bump = () => {
            if (active) setFontsLoadedVersion((v) => v + 1);
        };
        document.fonts.ready.then(bump).catch(() => {});
        document.fonts.addEventListener?.('loadingdone', bump);
        return () => {
            active = false;
            document.fonts.removeEventListener?.('loadingdone', bump);
        };
    }, []);

    // Multi-Frame Variations Support
    const allFrames = campaign.frames && campaign.frames.length > 0
        ? campaign.frames
        : [{ id: 0, frame_url: campaign.frame_url }];

    const initialFrameIdx = typeof window !== 'undefined'
        ? parseInt(new URLSearchParams(window.location.search).get('frame') || '0', 10) || 0
        : 0;
    const [activeFrameIndex, setActiveFrameIndex] = useState(
        initialFrameIdx >= 0 && initialFrameIdx < allFrames.length ? initialFrameIdx : 0
    );
    const activeFrame = allFrames[activeFrameIndex];
    const activeFrameUrl = activeFrame?.frame_url || campaign.frame_url;

    // Resolve Dynamic Admin Slots Configuration with Fallback
    const effectiveSlots: SlotsConfig = React.useMemo(() => {
        let conf = activeFrame?.slots_config || campaign.slots_config;
        if (typeof conf === 'string') {
            try {
                conf = JSON.parse(conf);
            } catch (e) {
                conf = null;
            }
        }
        return {
            photo_slot: { ...DEFAULT_SLOTS_CONFIG.photo_slot, ...(conf?.photo_slot || {}) },
            date_slot: { ...DEFAULT_SLOTS_CONFIG.date_slot, ...(conf?.date_slot || {}) },
            time_slot: { ...DEFAULT_SLOTS_CONFIG.time_slot, ...(conf?.time_slot || {}) },
            venue_slot: { ...DEFAULT_SLOTS_CONFIG.venue_slot, ...(conf?.venue_slot || {}) },
            topic_slot: { ...DEFAULT_SLOTS_CONFIG.topic_slot, ...(conf?.topic_slot || {}) },
            badge_slot: { ...DEFAULT_SLOTS_CONFIG.badge_slot, ...(conf?.badge_slot || {}) },
            name_slot: { ...DEFAULT_SLOTS_CONFIG.name_slot, ...(conf?.name_slot || {}) },
        };
    }, [activeFrame, campaign.slots_config]);

    // Watermark Configuration
    const enableWatermark = !!platform_settings?.enable_watermark;
    const watermarkText = platform_settings?.watermark_text || 'ATRBD';
    const watermarkPosition = platform_settings?.watermark_position || 'bottom_right';

    // AI Background Removal & Smart Auto-Center Feature Switches (Super Admin Controlled)
    const enableAiBgRemoval = platform_settings?.enable_ai_bg_removal !== false;
    const aiAutoCenterEnabled = platform_settings?.ai_auto_center_enabled !== false;
    const aiImageGenEnabled = Boolean(platform_settings?.ai_image_generation_enabled);

    // Caption for instant share
    const [captionCopied, setCaptionCopied] = useState(false);
    const pageUrl = typeof window !== 'undefined' ? `${window.location.origin}/campaigns/${campaign.slug}` : '';
    const studioCaption = campaign.caption_template ||
        (language === 'bn'
            ? `আমি "${campaign.title_bn || campaign.title}" ক্যাম্পেইনে অংশ নিয়েছি! আপনিও আপনার ছবি ফ্রেম করুন: ${pageUrl} #ATRBD #Twibbon`
            : `I just framed my photo for "${campaign.title}"! Create yours now at: ${pageUrl} #ATRBD #Campaign #Twibbon`);

    // Images state
    const [userImage, setUserImage] = useState<HTMLImageElement | null>(null);
    const [frameImage, setFrameImage] = useState<HTMLImageElement | null>(null);
    const [frameLoaded, setFrameLoaded] = useState(false);

    // Transform State
    const isEventNotice = campaign.campaign_type === 'event_notice';
    const [zoom, setZoom] = useState(isEventNotice ? (effectiveSlots.photo_slot.zoom || 1) : 1);
    const [position, setPosition] = useState(isEventNotice ? { x: effectiveSlots.photo_slot.x, y: effectiveSlots.photo_slot.y } : { x: 0, y: 0 });
    const [rotation, setRotation] = useState(0);

    // Sync position when frame changes in event_notice mode
    useEffect(() => {
        if (isEventNotice && effectiveSlots.photo_slot) {
            setPosition({ x: effectiveSlots.photo_slot.x, y: effectiveSlots.photo_slot.y });
            if (effectiveSlots.photo_slot.zoom) {
                setZoom(effectiveSlots.photo_slot.zoom);
            }
        }
    }, [activeFrameIndex, isEventNotice, effectiveSlots]);

    // Dragging & Pinch Zoom state
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [pinchStartDist, setPinchStartDist] = useState<number | null>(null);
    const [pinchStartZoom, setPinchStartZoom] = useState<number>(1);

    // Filter adjustments
    const [brightness, setBrightness] = useState(100);
    const [contrast, setContrast] = useState(100);
    const [saturation, setSaturation] = useState(100);
    const [grayscale, setGrayscale] = useState(0);
    const [sepia, setSepia] = useState(0);

    // Undo / Redo History & Magnetic Snap-to-Center Guidelines
    type EditorSnapshot = {
        zoom: number;
        position: { x: number; y: number };
        rotation: number;
        brightness: number;
        contrast: number;
        saturation: number;
        grayscale: number;
        sepia: number;
    };
    const historyPastRef = useRef<EditorSnapshot[]>([]);
    const historyFutureRef = useRef<EditorSnapshot[]>([]);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
    const latestEditorStateRef = useRef<EditorSnapshot>({
        zoom,
        position,
        rotation,
        brightness,
        contrast,
        saturation,
        grayscale,
        sepia,
    });
    latestEditorStateRef.current = { zoom, position, rotation, brightness, contrast, saturation, grayscale, sepia };

    const syncHistoryFlags = useCallback(() => {
        setCanUndo(historyPastRef.current.length > 0);
        setCanRedo(historyFutureRef.current.length > 0);
    }, []);

    const pushEditorSnapshot = useCallback(() => {
        const s = latestEditorStateRef.current;
        const snap: EditorSnapshot = {
            zoom: s.zoom,
            position: { x: s.position.x, y: s.position.y },
            rotation: s.rotation,
            brightness: s.brightness,
            contrast: s.contrast,
            saturation: s.saturation,
            grayscale: s.grayscale,
            sepia: s.sepia,
        };
        const prev = historyPastRef.current[historyPastRef.current.length - 1];
        if (
            prev &&
            prev.zoom === snap.zoom &&
            prev.position.x === snap.position.x &&
            prev.position.y === snap.position.y &&
            prev.rotation === snap.rotation &&
            prev.brightness === snap.brightness &&
            prev.contrast === snap.contrast &&
            prev.saturation === snap.saturation &&
            prev.grayscale === snap.grayscale &&
            prev.sepia === snap.sepia
        ) {
            return;
        }
        historyPastRef.current = [...historyPastRef.current.slice(-29), snap];
        historyFutureRef.current = [];
        syncHistoryFlags();
    }, [syncHistoryFlags]);

    const applyEditorSnapshot = useCallback((snap: EditorSnapshot) => {
        setZoom(snap.zoom);
        setPosition({ x: snap.position.x, y: snap.position.y });
        setRotation(snap.rotation);
        setBrightness(snap.brightness);
        setContrast(snap.contrast);
        setSaturation(snap.saturation);
        setGrayscale(snap.grayscale);
        setSepia(snap.sepia);
    }, []);

    const handleUndo = useCallback(() => {
        if (historyPastRef.current.length === 0) {
            return;
        }
        const s = latestEditorStateRef.current;
        const currentSnap: EditorSnapshot = {
            zoom: s.zoom,
            position: { x: s.position.x, y: s.position.y },
            rotation: s.rotation,
            brightness: s.brightness,
            contrast: s.contrast,
            saturation: s.saturation,
            grayscale: s.grayscale,
            sepia: s.sepia,
        };
        const previous = historyPastRef.current.pop() as EditorSnapshot;
        historyFutureRef.current.push(currentSnap);
        applyEditorSnapshot(previous);
        syncHistoryFlags();
    }, [applyEditorSnapshot, syncHistoryFlags]);

    const handleRedo = useCallback(() => {
        if (historyFutureRef.current.length === 0) {
            return;
        }
        const s = latestEditorStateRef.current;
        const currentSnap: EditorSnapshot = {
            zoom: s.zoom,
            position: { x: s.position.x, y: s.position.y },
            rotation: s.rotation,
            brightness: s.brightness,
            contrast: s.contrast,
            saturation: s.saturation,
            grayscale: s.grayscale,
            sepia: s.sepia,
        };
        const next = historyFutureRef.current.pop() as EditorSnapshot;
        historyPastRef.current.push(currentSnap);
        applyEditorSnapshot(next);
        syncHistoryFlags();
    }, [applyEditorSnapshot, syncHistoryFlags]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const tag = target?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
                return;
            }
            if (!(e.ctrlKey || e.metaKey)) {
                return;
            }
            const key = e.key.toLowerCase();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                handleUndo();
            } else if ((key === 'z' && e.shiftKey) || key === 'y') {
                e.preventDefault();
                handleRedo();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [handleUndo, handleRedo]);

    // Export configurations
    const resolveAspect = (val?: string): '1:1' | '4:5' | '3:4' | '9:16' | '16:9' =>
        val === '4:5' || val === '3:4' || val === '9:16' || val === '16:9' ? val : '1:1';
    const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
    const [exportQuality, setExportQuality] = useState<'standard' | 'high'>('standard');
    const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:5' | '3:4' | '9:16' | '16:9'>(() =>
        resolveAspect(allFrames[0]?.aspect_ratio)
    );
    const [isDownloading, setIsDownloading] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [downloadedImageUrl, setDownloadedImageUrl] = useState<string | null>(null);
    const [shareToGallery, setShareToGallery] = useState(true);
    const [supporterName, setSupporterName] = useState(auth?.user?.name || '');

    useEffect(() => {
        if (activeFrame?.aspect_ratio) {
            setAspectRatio(resolveAspect(activeFrame.aspect_ratio));
        }
    }, [activeFrame?.aspect_ratio]);

    useEffect(() => {
        return () => {
            if (downloadedImageUrl) {
                URL.revokeObjectURL(downloadedImageUrl);
            }
        };
    }, [downloadedImageUrl]);
    const [showcaseSubmittedStatus, setShowcaseSubmittedStatus] = useState<string | null>(null);
    const [isUploadingShowcase, setIsUploadingShowcase] = useState(false);
    const uploadPromiseRef = useRef<Promise<any> | null>(null);

    // AI Background Removal & Replacement States (WASM / Client-side AI)
    const [isRemovingBg, setIsRemovingBg] = useState(false);
    const [bgRemovalProgress, setBgRemovalProgress] = useState(0);
    const [isBgRemoved, setIsBgRemoved] = useState(false);
    const [originalUserImage, setOriginalUserImage] = useState<HTMLImageElement | null>(null);
    const [cutoutImage, setCutoutImage] = useState<HTMLImageElement | null>(null);
    const [processedCutout, setProcessedCutout] = useState<HTMLCanvasElement | HTMLImageElement | null>(null);
    const [bgEdgeFeather, setBgEdgeFeather] = useState(2); // 0 to 8px edge softening / anti-aliasing
    const [bgDeFringe, setBgDeFringe] = useState(true); // Suppress white/bright halo edges
    const [bgMode, setBgMode] = useState<'transparent' | 'color' | 'gradient' | 'blur' | 'scene' | 'custom_image'>('transparent');
    const [bgColor, setBgColor] = useState('#FFFFFF');
    const [bgGradStart, setBgGradStart] = useState('#1E3A8A');
    const [bgGradEnd, setBgGradEnd] = useState('#3B82F6');
    const [bgSceneId, setBgSceneId] = useState<string>(STUDIO_BACKDROP_SCENES[0].id);
    const [bgCustomImage, setBgCustomImage] = useState<HTMLImageElement | null>(null);
    const [backdropPrompt, setBackdropPrompt] = useState('');
    const [backdropLoading, setBackdropLoading] = useState(false);
    const [backdropError, setBackdropError] = useState<string | null>(null);

    // Canva-Style Dynamic Layout Field Values
    const [dynamicFieldValues, setDynamicFieldValues] = useState<Record<string, string>>({});

    // Manual Eraser & Restore Touch-Up Brush States
    const [isBrushActive, setIsBrushActive] = useState(false);
    const [brushMode, setBrushMode] = useState<'erase' | 'restore'>('erase');
    const [brushSize, setBrushSize] = useState(28); // 5 to 80 px
    const [isPainting, setIsPainting] = useState(false);
    const [brushPos, setBrushPos] = useState<{ x: number; y: number } | null>(null);
    const [hasTouchupHistory, setHasTouchupHistory] = useState(false);
    const touchupCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const lastBrushPointRef = useRef<{ x: number; y: number } | null>(null);

    // Initialize Touchup Canvas from current image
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

    // Edge Feathering & De-fringing Pipeline (Smooths harsh cut edges & removes background halos)
    const getFeatheredCutout = useCallback((source: HTMLImageElement | HTMLCanvasElement, feather: number, deFringe: boolean) => {
        const w = (source as HTMLImageElement).naturalWidth || source.width;
        const h = (source as HTMLImageElement).naturalHeight || source.height;
        if (!w || !h) return source;

        const cA = document.createElement('canvas');
        cA.width = w;
        cA.height = h;
        const ctxA = cA.getContext('2d', { willReadFrequently: true });
        if (!ctxA) return source;

        // Draw crisp source cutout
        ctxA.drawImage(source, 0, 0);

        // 1. Noise Suppression & Alpha Cleanup
        if (deFringe || feather > 0) {
            const imgData = ctxA.getImageData(0, 0, w, h);
            const data = imgData.data;
            const totalPx = w * h;

            for (let i = 0; i < totalPx; i++) {
                const aIdx = i * 4 + 3;
                const a = data[aIdx];
                if (a === 0) continue;

                // Eliminate isolated floating background noise pixels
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

        return cA;
    }, []);

    // Stroke execution for Manual Eraser & Restore Brush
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

        const canvasScaleX = canvas.width / rect.width;
        const canvasScaleY = canvas.height / rect.height;
        const canvasX = pointerX * canvasScaleX;
        const canvasY = pointerY * canvasScaleY;

        const centerX = (canvas.width / 2) + position.x;
        const centerY = (canvas.height / 2) + position.y;

        const imageAspect = userImage.width / userImage.height;
        const canvasAspect = canvas.width / canvas.height;
        let drawW = canvas.width;
        let drawH = canvas.height;
        if (imageAspect > canvasAspect) {
            drawH = canvas.height;
            drawW = canvas.height * imageAspect;
        } else {
            drawW = canvas.width;
            drawH = canvas.width / imageAspect;
        }
        drawW *= zoom;
        drawH *= zoom;

        const dx = canvasX - centerX;
        const dy = canvasY - centerY;

        const rad = (-rotation * Math.PI) / 180;
        const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ry = dx * Math.sin(rad) + dy * Math.cos(rad);

        if (rx < -drawW / 2 || rx > drawW / 2 || ry < -drawH / 2 || ry > drawH / 2) {
            lastBrushPointRef.current = null;
            return;
        }

        const normX = (rx + drawW / 2) / drawW;
        const normY = (ry + drawH / 2) / drawH;

        const photoW = tCanvas.width;
        const photoH = tCanvas.height;
        const curX = normX * photoW;
        const curY = normY * photoH;

        // Radius mapped to actual photo resolution
        const radiusOnPhoto = Math.max(3, (brushSize * canvasScaleX * (photoW / drawW)) / 2);

        const prev = lastBrushPointRef.current;
        const dist = prev ? Math.hypot(curX - prev.x, curY - prev.y) : 0;
        const steps = Math.max(1, Math.ceil(dist / Math.max(2, radiusOnPhoto * 0.35)));

        tCtx.save();
        for (let s = 0; s <= steps; s++) {
            const t = steps === 0 ? 0 : s / steps;
            const px = prev ? prev.x + (curX - prev.x) * t : curX;
            const py = prev ? prev.y + (curY - prev.y) * t : curY;

            if (brushMode === 'erase') {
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
                tCtx.drawImage(originalUserImage, 0, 0, photoW, photoH);
                tCtx.restore();
            }
        }
        tCtx.restore();

        lastBrushPointRef.current = { x: curX, y: curY };

        // Process feathering / defringing onto display
        const processed = getFeatheredCutout(tCanvas, bgEdgeFeather, bgDeFringe);
        setProcessedCutout(processed);
        setHasTouchupHistory(true);
    }, [userImage, position, zoom, rotation, brushSize, brushMode, originalUserImage, getFeatheredCutout, bgEdgeFeather, bgDeFringe, cutoutImage, initTouchupCanvas]);

    // Reset touchup brush modifications back to current AI cutout
    const handleResetBrush = useCallback(() => {
        const base = cutoutImage || originalUserImage || userImage;
        if (base) {
            initTouchupCanvas(base);
            const processed = getFeatheredCutout(base, bgEdgeFeather, bgDeFringe);
            setProcessedCutout(processed);
            setHasTouchupHistory(false);
        }
    }, [cutoutImage, originalUserImage, userImage, initTouchupCanvas, getFeatheredCutout, bgEdgeFeather, bgDeFringe]);

    // Recompute processed cutout whenever cutoutImage, feathering or defringe settings change
    useEffect(() => {
        if (cutoutImage && isBgRemoved) {
            const base = touchupCanvasRef.current || cutoutImage;
            const processed = getFeatheredCutout(base, bgEdgeFeather, bgDeFringe);
            setProcessedCutout(processed);
        } else {
            setProcessedCutout(null);
        }
    }, [cutoutImage, isBgRemoved, bgEdgeFeather, bgDeFringe, getFeatheredCutout]);

    // Close modal on Escape key press
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && showSuccessModal) {
                setShowSuccessModal(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showSuccessModal]);

    // Simple vs Pro Editor Mode (keeps default mobile experience clean & uncluttered)
    const [editorMode, setEditorMode] = useState<'simple' | 'pro'>('simple');
    // Tab view for mobile sidebar
    const [activeTab, setActiveTab] = useState<'transform' | 'text' | 'event' | 'filters' | 'export' | 'bg'>(
        isEventNotice ? 'event' : ((campaign.campaign_type === 'custom_text' || campaign.campaign_type === 'greeting_card') ? 'text' : 'transform')
    );

    // Auto-switch to Pro mode if a workflow jumps directly into BG removal or filters
    useEffect(() => {
        if (activeTab === 'bg' || activeTab === 'filters') {
            setEditorMode('pro');
        }
    }, [activeTab]);

    // Revert tab if Super-Admin disables AI background removal
    useEffect(() => {
        if (!enableAiBgRemoval && activeTab === 'bg') {
            setActiveTab(isEventNotice ? 'event' : 'transform');
        }
    }, [enableAiBgRemoval, activeTab, isEventNotice]);

    // Toggle manual brush mode
    const handleToggleBrush = useCallback(() => {
        if (!userImage) return;
        if (!isBrushActive) {
            if (!isBgRemoved) {
                setIsBgRemoved(true);
                setCutoutImage(userImage);
                initTouchupCanvas(userImage);
                const processed = getFeatheredCutout(userImage, bgEdgeFeather, bgDeFringe);
                setProcessedCutout(processed);
            } else if (!touchupCanvasRef.current) {
                const base = cutoutImage || userImage;
                initTouchupCanvas(base);
            }
            setIsBrushActive(true);
            setActiveTab('bg');
        } else {
            setIsBrushActive(false);
        }
    }, [userImage, isBrushActive, isBgRemoved, cutoutImage, initTouchupCanvas, getFeatheredCutout, bgEdgeFeather, bgDeFringe]);

    // Event & Notice Poster Customization States
    const [eventDate, setEventDate] = useState('২১ নভেম্বর ২০২৬, শুক্রবার');
    const [eventTime, setEventTime] = useState('দুপুর ১:৩০ মিনিট');
    const [eventVenue, setEventVenue] = useState('বায়তুল মোকাররম জাতীয় মসজিদ, ঢাকা');
    const [eventTopic, setEventTopic] = useState('বিষয়: জুম\'আর গুরুত্ব ও তাৎপর্য');
    const [speakerTitle, setSpeakerTitle] = useState('খতীব');
    const [speakerName, setSpeakerName] = useState('মাওলানা মুফতি আব্দুল্লাহ');

    // Custom Text & Advanced Customization States
    const [enableText, setEnableText] = useState(
        campaign.campaign_type === 'custom_text' || campaign.campaign_type === 'greeting_card'
    );
    const [primaryText, setPrimaryText] = useState('');
    const [secondaryText, setSecondaryText] = useState('');
    const [textPosition, setTextPosition] = useState<'bottom' | 'top' | 'center' | 'custom'>('bottom');
    const [textXOffset, setTextXOffset] = useState(50);
    const [textYOffset, setTextYOffset] = useState(86);
    const [textZOffset, setTextZOffset] = useState(2);
    const [textZLayer, setTextZLayer] = useState<'above' | 'below'>('above');
    const [textColor, setTextColor] = useState('#FFFFFF');
    const [textShadow, setTextShadow] = useState(true);
    const [textBgStyle, setTextBgStyle] = useState<'dark_pill' | 'gold_ribbon' | 'brand_pill' | 'transparent'>('dark_pill');
    const [textSize, setTextSize] = useState<'sm' | 'md' | 'lg'>('md');
    const [textFontFamily, setTextFontFamily] = useState<string>('Hind Siliguri');
    const [textHighlightColor, setTextHighlightColor] = useState<string>('#FACC15');
    const [textStrokeColor, setTextStrokeColor] = useState<string>('#000000');
    const [textStrokeWidth, setTextStrokeWidth] = useState<number>(0);
    const [textShadowColor, setTextShadowColor] = useState<string>('#000000');
    const [textShadowBlur, setTextShadowBlur] = useState<number>(6);
    const [textRotation, setTextRotation] = useState<number>(0);
    const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center');
    const [dragTarget, setDragTarget] = useState<'photo' | 'text'>('photo');
    const [isDraggingText, setIsDraggingText] = useState<boolean>(false);
    const [textDragOrigin, setTextDragOrigin] = useState<{ startX: number; startY: number; origX: number; origY: number }>({
        startX: 0, startY: 0, origX: 50, origY: 86,
    });
    const [isDemoPreview, setIsDemoPreview] = useState<boolean>(false);

    // Canvas-Embedded QR Code State
    const [enableCanvasQr, setEnableCanvasQr] = useState<boolean>(false);
    const [canvasQrUrl, setCanvasQrUrl] = useState<string>(pageUrl || 'https://atrbd.com');
    const [canvasQrPosition, setCanvasQrPosition] = useState<'bottom_right' | 'bottom_left' | 'top_right' | 'top_left'>('bottom_right');
    const [canvasQrSize, setCanvasQrSize] = useState<number>(0.11);
    const qrCanvasRef = useRef<HTMLDivElement | null>(null);

    // 1. Load Campaign Transparent Frame (supports switching active frame)
    useEffect(() => {
        let isMounted = true;
        setFrameLoaded(false);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = activeFrameUrl;
        img.onload = () => {
            if (isMounted) {
                setFrameImage(img);
                setFrameLoaded(true);
            }
        };
        img.onerror = () => {
            console.warn('CORS or direct overlay load failed, retrying without anonymous crossOrigin...');
            const retryImg = new Image();
            retryImg.onload = () => {
                if (isMounted) {
                    setFrameImage(retryImg);
                    setFrameLoaded(true);
                }
            };
            retryImg.onerror = () => {
                console.error('All attempts to load campaign frame overlay failed.');
            };
            retryImg.src = activeFrameUrl;
        };

        return () => {
            isMounted = false;
        };
    }, [activeFrameUrl]);

    // Read preloaded user photo from AI Studio / Chatbot if passed
    useEffect(() => {
        try {
            const preloaded = sessionStorage.getItem('atrbd_preloaded_photo');
            if (preloaded) {
                const img = new Image();
                img.onload = () => {
                    setUserImage(img);
                    setOriginalUserImage(img);
                    setCutoutImage(null);
                    setIsBgRemoved(false);
                    const savedPos = sessionStorage.getItem('atrbd_preloaded_pos');
                    if (savedPos) {
                        try {
                            const parsed = JSON.parse(savedPos);
                            if (parsed.zoom) setZoom(parsed.zoom);
                            if (parsed.position) setPosition(parsed.position);
                            if (parsed.rotation) setRotation(parsed.rotation);
                        } catch (e) {}
                    }
                    sessionStorage.removeItem('atrbd_preloaded_photo');
                    sessionStorage.removeItem('atrbd_preloaded_pos');
                };
                img.src = preloaded;
            }
        } catch (e) {
            console.error('Failed reading preloaded photo from sessionStorage', e);
        }
    }, []);

    // Read incoming cutout from Standalone Background Remover / Studio
    useEffect(() => {
        const checkStudioImport = async () => {
            const params = new URLSearchParams(window.location.search);
            const fromStudio = params.get('from_studio') === '1';

            if (fromStudio) {
                try {
                    const data = await getStudioCutout();
                    if (data && data.cutoutDataUrl) {
                        const img = new Image();
                        img.crossOrigin = 'anonymous';
                        img.onload = () => {
                            setUserImage(img);
                            setCutoutImage(img);
                            initTouchupCanvas(img);
                            setIsBgRemoved(true);
                            setBgMode('transparent');

                            if (data.originalDataUrl) {
                                const origImg = new Image();
                                origImg.crossOrigin = 'anonymous';
                                origImg.onload = () => setOriginalUserImage(origImg);
                                origImg.src = data.originalDataUrl;
                            } else {
                                setOriginalUserImage(img);
                            }

                            const processed = getFeatheredCutout(img, bgEdgeFeather, bgDeFringe);
                            setProcessedCutout(processed);
                            setActiveTab('bg');
                        };
                        img.src = data.cutoutDataUrl;
                    }
                } catch (err) {
                    console.error('Failed to import photo from studio:', err);
                }
            }
        };

        checkStudioImport();
    }, [initTouchupCanvas, getFeatheredCutout, bgEdgeFeather, bgDeFringe]);

    // Handle User Image File Upload
    const handleFileUpload = (file: File) => {
        if (!file.type.startsWith('image/')) {
            toast.warning('Please select an image file (JPG, PNG, WebP).');
            return;
        }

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
                setBgMode('transparent');
                setBgEdgeFeather(2);
                setBgDeFringe(true);
                // Reset defaults on new image load, then run AI Smart Auto-Center when enabled
                historyPastRef.current = [];
                historyFutureRef.current = [];
                syncHistoryFlags();
                setZoom(isEventNotice ? (effectiveSlots.photo_slot.zoom || 1) : 1);
                setPosition(isEventNotice ? { x: effectiveSlots.photo_slot.x, y: effectiveSlots.photo_slot.y } : { x: 0, y: 0 });
                setRotation(0);
                if (aiAutoCenterEnabled && !isEventNotice) {
                    detectSmartSubjectPlacement(img, frameImage, null).then((placement) => {
                        setPosition({ x: placement.x, y: placement.y });
                        setZoom(placement.zoom);
                    }).catch(() => {});
                }
            };
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
    };

    // Client-side AI Background Removal via WASM / WebAssembly (@imgly/background-removal)
    const handleRemoveBackground = async () => {
        const sourceImage = originalUserImage || userImage;
        if (!sourceImage || isRemovingBg) return;

        setIsRemovingBg(true);
        setBgRemovalProgress(10);

        try {
            // High-Resolution Detail Preservation: Max dimension 2048px (avoids over-shrinking fine hair & edges)
            const maxDim = 2048;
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
            if (!offCtx) throw new Error('Could not create offscreen canvas');
            offCtx.drawImage(sourceImage, 0, 0, srcW, srcH);

            setBgRemovalProgress(25);

            const inputBlob = await new Promise<Blob>((resolve, reject) => {
                offscreen.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('Canvas to blob conversion failed'));
                }, 'image/png');
            });

            setBgRemovalProgress(40);

            // Lazy dynamic import of @imgly/background-removal to keep initial bundle size light
            const { removeBackground } = await import('@imgly/background-removal');

            setBgRemovalProgress(45);

            // Run Client-Side WASM SIMD Neural Network
            // We use 'small' (isnet_quint8, 42MB) which is 4x smaller, 3x faster, low RAM and 100% compatible
            // device: 'cpu' uses WASM SIMD multi-threading (zero WebGPU driver/shader crashes)
            let outputBlob: Blob;
            try {
                outputBlob = await removeBackground(inputBlob, {
                    progress: (key: string, current: number, total: number) => {
                        if (total > 0) {
                            const p = Math.round(45 + (current / total) * 50);
                            setBgRemovalProgress(Math.min(96, p));
                        }
                    },
                    model: 'isnet_quint8',
                    device: 'cpu',
                    output: {
                        format: 'image/png',
                        quality: 1.0,
                    },
                    rescale: true,
                });
            } catch (initialErr) {
                console.warn('Primary WASM SIMD attempt fallback in PhotoEditor...', initialErr);
                outputBlob = await removeBackground(inputBlob, {
                    model: 'isnet_quint8',
                    output: {
                        format: 'image/png',
                        quality: 1.0,
                    },
                    rescale: true,
                });
            }

            setBgRemovalProgress(97);

            const outputUrl = URL.createObjectURL(outputBlob);
            const cutout = new Image();
            cutout.onload = () => {
                if (!originalUserImage) {
                    setOriginalUserImage(sourceImage);
                }
                setCutoutImage(cutout);
                setUserImage(cutout);
                initTouchupCanvas(cutout);
                setIsBgRemoved(true);
                setIsRemovingBg(false);
                setBgRemovalProgress(100);
                setActiveTab('bg');
            };
            cutout.src = outputUrl;
        } catch (error) {
            console.error('AI background removal failed:', error);
            setIsRemovingBg(false);
            setBgRemovalProgress(0);
            toast.error(language === 'bn' 
                ? 'এআই ব্যাকগ্রাউন্ড সরাতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন বা অন্য ছবি আপলোড করুন।'
                : 'AI background removal encountered an issue. Please try again.');
        }
    };

    // Restore Original Photo (Undo Cutout)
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

    // 2. Render Canvas Function
    const renderCanvas = useCallback((targetCanvas: HTMLCanvasElement, scaleMultiplier: number = 1) => {
        const ctx = targetCanvas.getContext('2d');
        if (!ctx) return;

        // Base canvas dimensions based on chosen aspect ratio
        let baseW = 1080;
        let baseH = 1080;

        if (aspectRatio === '4:5') {
            baseW = 1080;
            baseH = 1350;
        } else if (aspectRatio === '3:4') {
            baseW = 1080;
            baseH = 1440;
        } else if (aspectRatio === '9:16') {
            baseW = 1080;
            baseH = 1920;
        } else if (aspectRatio === '16:9') {
            baseW = 1920;
            baseH = 1080;
        }

        const width = baseW * scaleMultiplier;
        const height = baseH * scaleMultiplier;

        targetCanvas.width = width;
        targetCanvas.height = height;

        // Clear canvas
        ctx.clearRect(0, 0, width, height);

        // LAYER 1: Draw User Photo underneath (Hidden during Hold-to-Preview Demo so user sees clean frame)
        if (userImage && !isDemoPreview) {
            ctx.save();

            // Set Image Filters
            ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%)`;

            // Translate to center + user drag offset
            const centerX = (width / 2) + (position.x * scaleMultiplier);
            const centerY = (height / 2) + (position.y * scaleMultiplier);
            ctx.translate(centerX, centerY);

            // Rotate
            ctx.rotate((rotation * Math.PI) / 180);

            // Scale to fit canvas proportionally with user zoom
            const imageAspect = userImage.width / userImage.height;
            const canvasAspect = width / height;

            let drawW = width;
            let drawH = height;

            if (imageAspect > canvasAspect) {
                drawH = height;
                drawW = height * imageAspect;
            } else {
                drawW = width;
                drawH = width / imageAspect;
            }

            drawW *= zoom;
            drawH *= zoom;

            // If AI background removed and mode is not transparent, render customized studio backdrop
            if (isBgRemoved) {
                ctx.save();
                if (bgMode === 'color') {
                    ctx.fillStyle = bgColor;
                    ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
                } else if (bgMode === 'gradient') {
                    const grad = ctx.createLinearGradient(-drawW / 2, -drawH / 2, drawW / 2, drawH / 2);
                    grad.addColorStop(0, bgGradStart);
                    grad.addColorStop(1, bgGradEnd);
                    ctx.fillStyle = grad;
                    ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
                } else if (bgMode === 'blur' && originalUserImage) {
                    ctx.save();
                    ctx.filter = 'blur(18px)';
                    ctx.drawImage(originalUserImage, -drawW / 2, -drawH / 2, drawW, drawH);
                    ctx.restore();
                } else if (bgMode === 'scene') {
                    ctx.save();
                    ctx.translate(-drawW / 2, -drawH / 2);
                    drawStudioSceneBackdrop(ctx, bgSceneId, drawW, drawH);
                    ctx.restore();
                } else if (bgMode === 'custom_image' && bgCustomImage) {
                    ctx.drawImage(bgCustomImage, -drawW / 2, -drawH / 2, drawW, drawH);
                }
                ctx.restore();
            }

            // Draw image centered at origin (using smoothed/feathered cutout when AI background is removed)
            const activePhoto = (isBgRemoved && processedCutout) ? processedCutout : userImage;
            ctx.drawImage(activePhoto, -drawW / 2, -drawH / 2, drawW, drawH);

            ctx.restore();
        } else if (isDemoPreview) {
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(0, 0, width, height);
            const demoGrad = ctx.createRadialGradient(width / 2, height * 0.42, width * 0.05, width / 2, height / 2, width * 0.65);
            demoGrad.addColorStop(0, '#4F46E5');
            demoGrad.addColorStop(1, '#0F172A');
            ctx.fillStyle = demoGrad;
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.arc(width / 2, height * 0.36, width * 0.14, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(width / 2, height * 0.68, width * 0.25, width * 0.18, 0, Math.PI, Math.PI * 2);
            ctx.fill();
        } else {
            // Draw placeholder pattern if no user photo uploaded yet
            ctx.fillStyle = '#F3F4F6';
            ctx.fillRect(0, 0, width, height);

            ctx.fillStyle = '#9CA3AF';
            ctx.font = `${Math.round(24 * scaleMultiplier)}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(t('uploadPhoto'), width / 2, height / 2);
        }

        // LAYER 2 & 3: Custom Text Drawing Function (Supports Fonts, Highlights, Stroke, Shadow, Rotation, Dragging, Z-Layer)
        const drawCustomText = () => {
            if (!enableText || !primaryText.trim()) return;

            ctx.save();
            ctx.filter = 'none';

            const pText = primaryText.trim();
            const sText = secondaryText.trim();

            const sizeMap = {
                sm: { base: width * 0.040, sub: width * 0.026 },
                md: { base: width * 0.052, sub: width * 0.032 },
                lg: { base: width * 0.066, sub: width * 0.040 },
            };
            const currentSize = sizeMap[textSize] || sizeMap.md;
            const baseFontSize = currentSize.base;
            const subFontSize = currentSize.sub;
            const fontStack = getFontStack(textFontFamily);

            let yPos = (textYOffset / 100) * height;
            if (textPosition === 'bottom') yPos = height * 0.86;
            if (textPosition === 'top') yPos = height * 0.14;
            if (textPosition === 'center') yPos = height * 0.50;
            const xPos = (textXOffset / 100) * width;

            ctx.translate(xPos, yPos);
            if (textRotation !== 0) {
                ctx.rotate((textRotation * Math.PI) / 180);
            }

            // Measure plain text without *highlight* markers for pill width
            const cleanPrimary = pText.replace(/\*([^*]+)\*/g, '$1');
            ctx.font = `bold ${Math.round(baseFontSize)}px ${fontStack}`;
            const pMetrics = ctx.measureText(cleanPrimary);
            ctx.font = `500 ${Math.round(subFontSize)}px ${fontStack}`;
            const sMetrics = sText ? ctx.measureText(sText) : { width: 0 };
            const maxTextWidth = Math.max(pMetrics.width, sMetrics.width);

            const pillPaddingX = baseFontSize * 0.95;
            const pillPaddingY = sText ? baseFontSize * 0.55 : baseFontSize * 0.40;
            const pillW = Math.min(width * 0.88, maxTextWidth + pillPaddingX * 2);
            const pillH = sText ? (baseFontSize + subFontSize + pillPaddingY * 2) : (baseFontSize + pillPaddingY * 2);

            if (textBgStyle !== 'transparent') {
                ctx.save();
                const rx = -pillW / 2;
                const ry = -pillH / 2;
                const radius = Math.round(pillH / 2);

                if (textBgStyle === 'dark_pill') {
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                    ctx.lineWidth = Math.max(1, 1.5 * scaleMultiplier);
                } else if (textBgStyle === 'gold_ribbon') {
                    const grad = ctx.createLinearGradient(rx, ry, rx + pillW, ry + pillH);
                    grad.addColorStop(0, '#B45309');
                    grad.addColorStop(0.5, '#F59E0B');
                    grad.addColorStop(1, '#D97706');
                    ctx.fillStyle = grad;
                    ctx.strokeStyle = '#FDE68A';
                    ctx.lineWidth = Math.max(1, 1.5 * scaleMultiplier);
                } else if (textBgStyle === 'brand_pill') {
                    const grad = ctx.createLinearGradient(rx, ry, rx + pillW, ry + pillH);
                    grad.addColorStop(0, '#0a6b0a');
                    grad.addColorStop(1, '#047857');
                    ctx.fillStyle = grad;
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                    ctx.lineWidth = Math.max(1, 1.5 * scaleMultiplier);
                }

                ctx.beginPath();
                if (typeof ctx.roundRect === 'function') {
                    ctx.roundRect(rx, ry, pillW, pillH, radius);
                } else {
                    ctx.rect(rx, ry, pillW, pillH);
                }
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }

            const primaryY = sText ? -(subFontSize * 0.45) : 0;
            const localAlignX = textAlign === 'left' ? -pillW / 2 + pillPaddingX : textAlign === 'right' ? pillW / 2 - pillPaddingX : 0;
            const effectiveBlur = textShadow ? Math.round((textShadowBlur + textZOffset * 1.5) * scaleMultiplier) : 0;

            if (textZOffset > 1) {
                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                ctx.font = `bold ${Math.round(baseFontSize)}px ${fontStack}`;
                ctx.textAlign = textAlign;
                ctx.textBaseline = 'middle';
                const depthSteps = Math.min(4, Math.round(textZOffset));
                for (let d = 1; d <= depthSteps; d++) {
                    ctx.fillText(cleanPrimary, localAlignX, primaryY + (d * scaleMultiplier));
                }
                ctx.restore();
            }

            drawStyledTextLine(ctx, pText, localAlignX, primaryY, {
                fontWeight: 'bold',
                fontSize: baseFontSize,
                fontFamily: textFontFamily,
                color: textColor,
                highlightColor: textHighlightColor,
                strokeColor: textStrokeColor,
                strokeWidth: textStrokeWidth * scaleMultiplier,
                shadowColor: textShadowColor,
                shadowBlur: effectiveBlur,
                shadowOffsetY: Math.round(Math.max(1, textZOffset * 1.2) * scaleMultiplier),
                align: textAlign,
            });

            if (sText) {
                const secondaryY = baseFontSize * 0.7;
                drawStyledTextLine(ctx, sText, localAlignX, secondaryY, {
                    fontWeight: 600,
                    fontSize: subFontSize,
                    fontFamily: textFontFamily,
                    color: textBgStyle === 'gold_ribbon' ? '#FEF3C7' : 'rgba(255, 255, 255, 0.92)',
                    highlightColor: textHighlightColor,
                    strokeColor: textStrokeColor,
                    strokeWidth: Math.max(0, (textStrokeWidth * 0.6) * scaleMultiplier),
                    shadowColor: textShadowColor,
                    shadowBlur: effectiveBlur,
                    shadowOffsetY: Math.round(scaleMultiplier),
                    align: textAlign,
                });
            }

            ctx.restore();
        };

        // If Z-Layer is set to 'below', draw text UNDER the frame
        if (textZLayer === 'below') {
            drawCustomText();
        }

        // LAYER 2: Draw Transparent PNG Frame OVER the user photo
        if (frameImage) {
            ctx.save();
            ctx.filter = 'none'; // Never apply photo filters to the official campaign frame!

            // Compute centered frame drawing preserving frame ratio
            if (aspectRatio === '1:1') {
                ctx.drawImage(frameImage, 0, 0, width, height);
            } else {
                // If portrait or story, center the square frame within the canvas
                const frameSize = Math.min(width, height);
                const fx = (width - frameSize) / 2;
                const fy = (height - frameSize) / 2;
                ctx.drawImage(frameImage, fx, fy, frameSize, frameSize);
            }

            ctx.restore();
        }

        // If Z-Layer is set to 'above' (default), draw text OVER the frame
        if (textZLayer === 'above') {
            drawCustomText();
        }

        // LAYER 3B: Event & Notice Poster Dynamic Typography (Admin Controlled Slots)
        if (campaign.campaign_type === 'event_notice') {
            ctx.save();
            ctx.filter = 'none';

            const drawSlotText = (slot: any, textValue: string, defaults: { fontSize: number; color: string; fontFamily: string; fontWeight: string; shadow: boolean; maxWidth?: number; maxLines: number; shadowBlur: number }) => {
                const raw = textValue.trim();
                if (slot.enabled === false || !raw) return;
                ctx.save();
                ctx.textAlign = slot.align || 'center';
                ctx.textBaseline = 'middle';
                const tx = (slot.x / 100) * width;
                const ty = (slot.y / 100) * height;
                const maxW = ((slot.max_width || defaults.maxWidth || 90) / 100) * width;

                if (slot.shadow ?? defaults.shadow) {
                    ctx.shadowColor = slot.shadow_color || 'rgba(0, 0, 0, 0.75)';
                    ctx.shadowBlur = Math.round((slot.shadow_blur ?? defaults.shadowBlur) * scaleMultiplier);
                    ctx.shadowOffsetX = 0;
                    ctx.shadowOffsetY = Math.round(1.5 * scaleMultiplier);
                }

                const fontSize = Math.round((slot.font_size || defaults.fontSize) * scaleMultiplier);
                const fontStack = getFontStack(slot.font_family || defaults.fontFamily);
                const fontWeight = slot.font_weight || defaults.fontWeight;
                ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
                ctx.fillStyle = slot.color || defaults.color;

                const maxLines = Math.max(1, Math.min(3, Number(slot.max_lines ?? defaults.maxLines)));
                if (maxLines === 1 && !raw.includes('\n')) {
                    ctx.fillText(raw, tx, ty, maxW);
                    ctx.restore();
                    return;
                }

                const paragraphs = raw.split('\n');
                const lines: string[] = [];
                for (const p of paragraphs) {
                    const words = p.trim().split(/\s+/).filter(Boolean);
                    let current = '';
                    for (let i = 0; i < words.length; i++) {
                        const candidate = current ? `${current} ${words[i]}` : words[i];
                        if (ctx.measureText(candidate).width > maxW && current) {
                            lines.push(current);
                            current = words[i];
                        } else {
                            current = candidate;
                        }
                    }
                    if (current) lines.push(current);
                }

                const lineHeight = fontSize * (Number(slot.line_height) || 1.35);
                const displayLines = lines.slice(0, maxLines);
                const startY = ty - ((displayLines.length - 1) * lineHeight) / 2;
                displayLines.forEach((l, i) => ctx.fillText(l, tx, startY + i * lineHeight, maxW));
                ctx.restore();
            };

            drawSlotText(effectiveSlots.date_slot, eventDate, { fontSize: 18, color: '#FFFFFF', fontFamily: 'Hind Siliguri', fontWeight: 'bold', shadow: true, maxLines: 1, shadowBlur: 5 });
            drawSlotText(effectiveSlots.time_slot, eventTime, { fontSize: 15, color: '#FEF3C7', fontFamily: 'Hind Siliguri', fontWeight: '600', shadow: true, maxLines: 1, shadowBlur: 5 });
            drawSlotText(effectiveSlots.venue_slot, eventVenue, { fontSize: 19, color: '#0B2559', fontFamily: 'Hind Siliguri', fontWeight: 'bold', shadow: false, maxWidth: 41, maxLines: 1, shadowBlur: 4 });
            drawSlotText(effectiveSlots.topic_slot, eventTopic, { fontSize: 17, color: '#1E3A8A', fontFamily: 'Hind Siliguri', fontWeight: '600', shadow: false, maxWidth: 41, maxLines: 3, shadowBlur: 4 });
            drawSlotText(effectiveSlots.badge_slot, speakerTitle, { fontSize: 17, color: '#FFFFFF', fontFamily: 'Anek Bangla', fontWeight: '800', shadow: true, maxLines: 1, shadowBlur: 3 });
            drawSlotText(effectiveSlots.name_slot, speakerName, { fontSize: 33, color: '#FFFFFF', fontFamily: 'Hind Siliguri', fontWeight: 'bold', shadow: true, maxWidth: 42, maxLines: 1, shadowBlur: 6 });

            ctx.restore();
        }

        // LAYER 4B: Canvas-Embedded QR Code Overlay
        if (enableCanvasQr && canvasQrUrl.trim()) {
            const qrCanvasEl = qrCanvasRef.current?.querySelector('canvas') as HTMLCanvasElement | null;
            if (qrCanvasEl) {
                drawCanvasQrBadge(ctx, qrCanvasEl, width, height, canvasQrPosition, canvasQrSize);
            }
        }

        // LAYER 4: Attribution Watermark (Admin Controlled Twibbonize Feature)
        if (enableWatermark && watermarkText) {
            ctx.save();
            const wmFontSize = Math.max(11, Math.round(13 * scaleMultiplier));
            ctx.font = `600 ${wmFontSize}px system-ui, -apple-system, sans-serif`;
            const textMetrics = ctx.measureText(watermarkText);
            const wmPaddingX = Math.round(10 * scaleMultiplier);
            const wmPaddingY = Math.round(5 * scaleMultiplier);
            const wmWidth = textMetrics.width + (wmPaddingX * 2);
            const wmHeight = wmFontSize + (wmPaddingY * 2);

            let wmX = width - wmWidth - Math.round(16 * scaleMultiplier);
            let wmY = height - wmHeight - Math.round(16 * scaleMultiplier);

            if (watermarkPosition === 'bottom_left') {
                wmX = Math.round(16 * scaleMultiplier);
            } else if (watermarkPosition === 'top_right') {
                wmY = Math.round(16 * scaleMultiplier);
            }

            // Translucent rounded capsule
            ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(wmX, wmY, wmWidth, wmHeight, Math.round(6 * scaleMultiplier));
            } else {
                ctx.rect(wmX, wmY, wmWidth, wmHeight);
            }
            ctx.fill();

            // Text
            ctx.fillStyle = '#FFFFFF';
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'center';
            ctx.fillText(watermarkText, wmX + (wmWidth / 2), wmY + (wmHeight / 2) + 1);
            ctx.restore();
        }

        // 7. Canva-Style Dynamic Layout Fields Rendering (merges CampaignType field_presets on fallback)
        const rawConfigFields = Array.isArray((campaign as any)?.layout_config?.fields)
            ? (campaign as any).layout_config.fields.filter((f: any) => f.enabled)
            : [];
        const rawTypeDefaults: string[] = Array.isArray((campaign as any)?.campaign_type?.default_fields)
            ? (campaign as any).campaign_type.default_fields.filter((df: string) => df !== 'photo')
            : [];
        const typePresets: Record<string, any> = (campaign as any)?.campaign_type?.field_presets || {};
        const dynamicFields = rawConfigFields.length > 0
            ? rawConfigFields
            : rawTypeDefaults.map((df: string, idx: number) => ({
                id: df,
                enabled: true,
                x: 50,
                y: Math.min(92, 72 + idx * 8),
                fontSize: 34,
                color: '#FFFFFF',
                align: 'center',
                ...(typePresets[df] || {}),
            }));

        if (dynamicFields.length > 0) {
            const canvasW = targetCanvas.width;
            const canvasH = targetCanvas.height;

            dynamicFields.forEach((field: any) => {
                if (!field.enabled) return;
                const textVal = dynamicFieldValues[field.id]?.trim();
                if (!textVal) return;

                drawDynamicLayoutField(ctx, textVal, canvasW, canvasH, field);
            });
        }
    }, [
        userImage, frameImage, zoom, position, rotation, brightness, contrast, 
        saturation, grayscale, sepia, aspectRatio, t,
        enableText, primaryText, secondaryText, textPosition, textXOffset, textYOffset, textZOffset, textZLayer, 
        textColor, textShadow, textBgStyle, textSize,
        textFontFamily, textHighlightColor, textStrokeColor, textStrokeWidth, textShadowColor, textShadowBlur, textRotation, textAlign,
        isDemoPreview, enableCanvasQr, canvasQrUrl, canvasQrPosition, canvasQrSize,
        enableWatermark, watermarkText, watermarkPosition,
        campaign.campaign_type,
        eventDate, eventTime, eventVenue, eventTopic, speakerTitle, speakerName,
        effectiveSlots,
        isBgRemoved, bgMode, bgColor, bgGradStart, bgGradEnd, bgSceneId, bgCustomImage, originalUserImage,
        processedCutout,
        dynamicFieldValues,
        fontsLoadedVersion
    ]);

    // Re-render display canvas whenever adjustments change
    useEffect(() => {
        if (canvasRef.current) {
            renderCanvas(canvasRef.current, 1);
        }
    }, [renderCanvas]);

    // Mouse / Touch Dragging & Manual Brush Tool Handling
    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (isBrushActive && userImage) {
            setIsPainting(true);
            lastBrushPointRef.current = null;
            applyBrushStroke(e.clientX, e.clientY);
            return;
        }
        if (dragTarget === 'text' && enableText && primaryText.trim()) {
            setIsDraggingText(true);
            setTextDragOrigin({ startX: e.clientX, startY: e.clientY, origX: textXOffset, origY: textYOffset });
            return;
        }
        if (!userImage) return;
        pushEditorSnapshot();
        setIsDragging(true);
        setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (isBrushActive) {
            const rect = e.currentTarget.getBoundingClientRect();
            setBrushPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            if (isPainting) {
                applyBrushStroke(e.clientX, e.clientY);
            }
            return;
        }
        if (isDraggingText) {
            const rect = e.currentTarget.getBoundingClientRect();
            const dxPct = ((e.clientX - textDragOrigin.startX) / Math.max(1, rect.width)) * 100;
            const dyPct = ((e.clientY - textDragOrigin.startY) / Math.max(1, rect.height)) * 100;
            let nextX = Math.min(92, Math.max(8, Math.round(textDragOrigin.origX + dxPct)));
            let nextY = Math.min(92, Math.max(8, Math.round(textDragOrigin.origY + dyPct)));
            const snapTx = Math.abs(nextX - 50) <= 2;
            const snapTy = Math.abs(nextY - 50) <= 2;
            if (snapTx) nextX = 50;
            if (snapTy) nextY = 50;
            setSnapGuides({ x: snapTx, y: snapTy });
            setTextPosition('custom');
            setTextXOffset(nextX);
            setTextYOffset(nextY);
            return;
        }
        if (!isDragging) return;
        const centerX = isEventNotice ? effectiveSlots.photo_slot.x : 0;
        const centerY = isEventNotice ? effectiveSlots.photo_slot.y : 0;
        let nextX = e.clientX - dragStart.x;
        let nextY = e.clientY - dragStart.y;
        const snapX = Math.abs(nextX - centerX) <= 10;
        const snapY = Math.abs(nextY - centerY) <= 10;
        if (snapX) nextX = centerX;
        if (snapY) nextY = centerY;
        setSnapGuides({ x: snapX, y: snapY });
        setPosition({
            x: nextX,
            y: nextY,
        });
    };

    const handleMouseUp = () => {
        if (isBrushActive) {
            setIsPainting(false);
            lastBrushPointRef.current = null;
            return;
        }
        setSnapGuides({ x: false, y: false });
        setIsDraggingText(false);
        setIsDragging(false);
    };

    const handleMouseLeave = () => {
        if (isBrushActive) {
            setIsPainting(false);
            setBrushPos(null);
            lastBrushPointRef.current = null;
            return;
        }
        setSnapGuides({ x: false, y: false });
        setIsDraggingText(false);
        setIsDragging(false);
    };

    const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
        if (isBrushActive && userImage && e.touches.length === 1) {
            setIsPainting(true);
            lastBrushPointRef.current = null;
            const touch = e.touches[0];
            applyBrushStroke(touch.clientX, touch.clientY);
            return;
        }
        if (dragTarget === 'text' && enableText && primaryText.trim() && e.touches.length === 1) {
            const touch = e.touches[0];
            setIsDraggingText(true);
            setTextDragOrigin({ startX: touch.clientX, startY: touch.clientY, origX: textXOffset, origY: textYOffset });
            return;
        }
        if (!userImage) return;
        if (e.touches.length === 2) {
            setIsDragging(false);
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            setPinchStartDist(Math.hypot(dx, dy));
            setPinchStartZoom(zoom);
            return;
        }
        if (e.touches.length === 1) {
            pushEditorSnapshot();
            setIsDragging(true);
            const touch = e.touches[0];
            setDragStart({ x: touch.clientX - position.x, y: touch.clientY - position.y });
        }
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
        if (isBrushActive && e.touches.length === 1) {
            const touch = e.touches[0];
            const rect = e.currentTarget.getBoundingClientRect();
            setBrushPos({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });
            if (isPainting) {
                applyBrushStroke(touch.clientX, touch.clientY);
            }
            return;
        }
        if (isDraggingText && e.touches.length === 1) {
            const touch = e.touches[0];
            const rect = e.currentTarget.getBoundingClientRect();
            const dxPct = ((touch.clientX - textDragOrigin.startX) / Math.max(1, rect.width)) * 100;
            const dyPct = ((touch.clientY - textDragOrigin.startY) / Math.max(1, rect.height)) * 100;
            let nextX = Math.min(92, Math.max(8, Math.round(textDragOrigin.origX + dxPct)));
            let nextY = Math.min(92, Math.max(8, Math.round(textDragOrigin.origY + dyPct)));
            const snapTx = Math.abs(nextX - 50) <= 2;
            const snapTy = Math.abs(nextY - 50) <= 2;
            if (snapTx) nextX = 50;
            if (snapTy) nextY = 50;
            setSnapGuides({ x: snapTx, y: snapTy });
            setTextPosition('custom');
            setTextXOffset(nextX);
            setTextYOffset(nextY);
            return;
        }
        if (e.touches.length === 2 && pinchStartDist) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const currentDist = Math.hypot(dx, dy);
            const scaleFactor = currentDist / pinchStartDist;
            const newZoom = Math.min(3, Math.max(0.2, pinchStartZoom * scaleFactor));
            setZoom(newZoom);
            return;
        }
        if (!isDragging || e.touches.length === 0) return;
        const touch = e.touches[0];
        const centerX = isEventNotice ? effectiveSlots.photo_slot.x : 0;
        const centerY = isEventNotice ? effectiveSlots.photo_slot.y : 0;
        let nextX = touch.clientX - dragStart.x;
        let nextY = touch.clientY - dragStart.y;
        const snapX = Math.abs(nextX - centerX) <= 10;
        const snapY = Math.abs(nextY - centerY) <= 10;
        if (snapX) nextX = centerX;
        if (snapY) nextY = centerY;
        setSnapGuides({ x: snapX, y: snapY });
        setPosition({
            x: nextX,
            y: nextY,
        });
    };

    const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
        if (isBrushActive) {
            setIsPainting(false);
            lastBrushPointRef.current = null;
            setBrushPos(null);
            return;
        }
        setSnapGuides({ x: false, y: false });
        setIsDraggingText(false);
        if (e.touches.length < 2) {
            setPinchStartDist(null);
        }
        if (e.touches.length === 0) {
            setIsDragging(false);
        }
    };

    // Reset position & zoom
    const handleResetTransform = () => {
        pushEditorSnapshot();
        setZoom(isEventNotice ? (effectiveSlots.photo_slot.zoom || 1) : 1);
        setPosition(isEventNotice ? { x: effectiveSlots.photo_slot.x, y: effectiveSlots.photo_slot.y } : { x: 0, y: 0 });
        setRotation(0);
    };

    // Reset filters
    const handleResetFilters = () => {
        pushEditorSnapshot();
        setBrightness(100);
        setContrast(100);
        setSaturation(100);
        setGrayscale(0);
        setSepia(0);
    };

    const handleAutoEnhance = () => {
        pushEditorSnapshot();
        setBrightness(105);
        setContrast(108);
        setSaturation(110);
        setGrayscale(0);
        setSepia(0);
    };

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

    // Download & Export Handler
    const handleDownload = () => {
        if (!auth?.user && !allowGuestDownloads) {
            toast.warning(language === 'bn' ? 'ছবি ডাউনলোড করতে অনুগ্রহ করে আগে লগইন করুন।' : 'Please log in to download your framed photo.');
            if (typeof window !== 'undefined') {
                window.location.href = '/login';
            }
            return;
        }
        setIsDownloading(true);

        try {
            // Create offscreen export canvas
            const exportCanvas = document.createElement('canvas');
            const multiplier = exportQuality === 'high' ? 2 : 1;
            renderCanvas(exportCanvas, multiplier);

            const mimeType = exportFormat === 'png' ? 'image/png' : exportFormat === 'webp' ? 'image/webp' : 'image/jpeg';
            const qualityValue = exportFormat === 'png' ? 1.0 : 0.95;

            exportCanvas.toBlob((blob) => {
                if (!blob) {
                    setIsDownloading(false);
                    return;
                }

                const url = URL.createObjectURL(blob);
                setDownloadedImageUrl(url);

                // Auto download file
                const link = document.createElement('a');
                link.download = `atrbd-${campaign.slug}.${exportFormat}`;
                link.href = url;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                // Confetti fireworks (respects prefers-reduced-motion)
                const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                if (!prefersReducedMotion) {
                    confetti({
                        particleCount: 70,
                        spread: 65,
                        origin: { y: 0.6 },
                        colors: ['#0a6b0a', '#047857', '#10B981', '#F59E0B', '#FDE047'],
                    });
                }

                // Generate high quality showcase image (~40-60KB JPEG) for community wall
                let showcaseBase64 = '';
                try {
                    const thumbCanvas = document.createElement('canvas');
                    const maxDim = 800;
                    const scale = Math.min(1, maxDim / Math.max(exportCanvas.width, exportCanvas.height));
                    thumbCanvas.width = Math.round(exportCanvas.width * scale);
                    thumbCanvas.height = Math.round(exportCanvas.height * scale);
                    const tCtx = thumbCanvas.getContext('2d');
                    if (tCtx) {
                        tCtx.drawImage(exportCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
                        showcaseBase64 = thumbCanvas.toDataURL('image/jpeg', 0.85);
                    }
                } catch (e) {
                    console.warn('Showcase thumb generation warning:', e);
                }

                const displayPhotoUrl = showcaseBase64 || url;
                const instantSupporter = {
                    id: 'temp-' + Date.now(),
                    campaign_id: campaign.id,
                    supporter_name: supporterName || (language === 'bn' ? 'সদ্য ফ্রেম তৈরি করেছেন' : 'Recent Supporter'),
                    photo_url: displayPhotoUrl,
                    status: 'published',
                    likes_count: 0,
                    is_featured: false,
                    time_ago: language === 'bn' ? 'এইমাত্র' : 'Just now',
                    created_at: new Date().toISOString(),
                };

                // Synchronously save to sessionStorage & localStorage for zero-lag instant preview
                try {
                    sessionStorage.setItem(`recent_supporter_${campaign.id}`, JSON.stringify(instantSupporter));
                } catch (e) {}
                try {
                    localStorage.setItem(`recent_supporter_${campaign.id}`, JSON.stringify(instantSupporter));
                } catch (e) {}
                try {
                    const existingStr = sessionStorage.getItem(`all_recent_supporters_${campaign.id}`) || '[]';
                    const existingList = JSON.parse(existingStr);
                    const updatedList = [instantSupporter, ...(Array.isArray(existingList) ? existingList : [])].slice(0, 10);
                    sessionStorage.setItem(`all_recent_supporters_${campaign.id}`, JSON.stringify(updatedList));
                } catch (e) {
                    console.warn('Supporter storage write error:', e);
                }

                // Upload framed photo to backend for Community Supporters Showcase (Standard fetch without keepalive limit)
                if (shareToGallery) {
                    setIsUploadingShowcase(true);
                    setShowcaseSubmittedStatus(null);

                    const performUpload = async () => {
                        try {
                            const formData = new FormData();
                            formData.append('share_to_showcase', '1');
                            formData.append('supporter_name', supporterName || '');
                            formData.append('format', exportFormat);
                            formData.append('quality', exportQuality);

                            // Send optimized binary JPEG blob and base64 fallback
                            if (showcaseBase64) {
                                formData.append('framed_photo_base64', showcaseBase64);
                                try {
                                    const byteString = atob(showcaseBase64.split(',')[1]);
                                    const ab = new ArrayBuffer(byteString.length);
                                    const ia = new Uint8Array(ab);
                                    for (let i = 0; i < byteString.length; i++) {
                                        ia[i] = byteString.charCodeAt(i);
                                    }
                                    const b = new Blob([ab], { type: 'image/jpeg' });
                                    formData.append('framed_photo', b, `supporter-${campaign.id}.jpg`);
                                } catch (e) {}
                            } else if (blob) {
                                formData.append('framed_photo', blob, `supporter-${campaign.id}.jpg`);
                            }

                            const res = await fetch(`/campaigns/${campaign.id}/generate`, {
                                method: 'POST',
                                headers: {
                                    'Accept': 'application/json',
                                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as any)?.content || '',
                                },
                                body: formData,
                            });
                            const data = await res.json();
                            if (data?.showcase_status) {
                                setShowcaseSubmittedStatus(data.showcase_status);
                            }
                            if (data?.supporter) {
                                try {
                                    sessionStorage.setItem(`recent_supporter_${campaign.id}`, JSON.stringify(data.supporter));
                                    localStorage.setItem(`recent_supporter_${campaign.id}`, JSON.stringify(data.supporter));

                                    const raw = sessionStorage.getItem(`all_recent_supporters_${campaign.id}`);
                                    if (raw) {
                                        const list = JSON.parse(raw);
                                        if (Array.isArray(list)) {
                                            const replaced = list.map((item: any) => 
                                                item.id === instantSupporter.id ? data.supporter : item
                                            );
                                            sessionStorage.setItem(`all_recent_supporters_${campaign.id}`, JSON.stringify(replaced));
                                        }
                                    }
                                } catch (e) {}
                            }
                            return data;
                        } catch (err) {
                            console.warn('Showcase upload error:', err);
                            setShowcaseSubmittedStatus('error');
                        } finally {
                            setIsUploadingShowcase(false);
                        }
                    };

                    uploadPromiseRef.current = performUpload();
                }

                setIsDownloading(false);
                setShowSuccessModal(true);
            }, mimeType, qualityValue);
        } catch (err) {
            console.error('Export failed:', err);
            setIsDownloading(false);
        }
    };

    const handleGoToCommunityWall = async (e: React.MouseEvent) => {
        e.preventDefault();
        if (uploadPromiseRef.current) {
            try {
                await uploadPromiseRef.current;
            } catch (err) {}
        }
        router.visit(`/campaigns/${campaign.slug}#community-wall`, {
            preserveState: false,
        });
    };

    const handleAutoCenter = () => {
        pushEditorSnapshot();
        if (userImage && aiAutoCenterEnabled) {
            detectSmartSubjectPlacement(
                userImage,
                frameImage,
                isEventNotice ? effectiveSlots.photo_slot : null
            ).then((placement) => {
                setPosition({ x: placement.x, y: placement.y });
                setZoom(placement.zoom);
                setRotation(0);
            }).catch(() => {
                setPosition({ x: 0, y: 0 });
                setZoom(1);
                setRotation(0);
            });
            return;
        }

        if (isEventNotice && effectiveSlots.photo_slot) {
            setPosition({ x: effectiveSlots.photo_slot.x, y: effectiveSlots.photo_slot.y });
            setZoom(effectiveSlots.photo_slot.zoom || 1);
        } else {
            setPosition({ x: 0, y: 0 });
            setZoom(1);
        }
        setRotation(0);
    };

    const campaignTitle = language === 'bn' && campaign.title_bn ? campaign.title_bn : campaign.title;

    const handleNativeShare = async () => {
        const pageUrl = window.location.href;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: campaignTitle,
                    text: studioCaption,
                    url: pageUrl,
                });
                return;
            } catch (err) {
                // share dismissed
            }
        }
        navigator.clipboard.writeText(studioCaption);
        setCaptionCopied(true);
        setTimeout(() => setCaptionCopied(false), 2500);
    };

    const handleWhatsAppShare = () => {
        const pageUrl = window.location.href;
        const text = encodeURIComponent(`${studioCaption}\n\n${pageUrl}`);
        window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    };

    return (
        <div className="min-h-screen bg-[#F8F9FC] py-4 sm:py-8 px-3 sm:px-6 lg:px-8 pb-32 lg:pb-12">
            <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
                {/* Top Bar Header */}
                <div className="flex items-center justify-between gap-3 bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <Link
                            href={`/campaigns/${campaign.slug}`}
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
                            title="Back to Campaign"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div className="min-w-0">
                            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2 py-0.5 rounded-md inline-block">
                                {t('photoEditor')}
                            </span>
                            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 truncate max-w-[180px] sm:max-w-md">
                                {campaignTitle}
                            </h1>
                        </div>
                    </div>

                    {/* Desktop Action Buttons in Header */}
                    <div className="hidden sm:flex items-center gap-2.5">
                        <label className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer transition-all border border-slate-200/70">
                            <Upload className="w-4 h-4 text-purple-600" />
                            <span>{userImage ? (language === 'bn' ? 'ছবি পরিবর্তন' : t('changePhoto')) : (language === 'bn' ? 'ছবি আপলোড করুন' : t('uploadPhoto'))}</span>
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                            />
                        </label>

                        <button
                            onClick={handleDownload}
                            disabled={isDownloading || !userImage}
                            className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white rounded-xl shadow-md transition-all ${
                                !userImage 
                                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none' 
                                    : 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 shadow-emerald-600/25'
                            }`}
                        >
                            <Download className="w-4 h-4" />
                            <span>{isDownloading ? (language === 'bn' ? 'তৈরি হচ্ছে...' : t('processing')) : (language === 'bn' ? 'ডাউনলোড করুন' : t('downloadImage'))}</span>
                        </button>
                    </div>
                </div>

                {/* Multi-Frame Variations Switcher Ribbon */}
                {allFrames.length > 1 && (
                    <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between gap-4 overflow-x-auto w-full max-w-full scrollbar-none [-webkit-overflow-scrolling:touch]">
                        <div className="flex items-center gap-2 shrink-0">
                            <div className="w-7 h-7 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                                <Layers className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-bold text-slate-800">
                                {language === 'bn' ? 'ফ্রেম ভেরিয়েশন নির্বাচন করুন:' : 'Select Frame Variation:'}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {allFrames.map((f, idx) => (
                                <button
                                    key={f.id || idx}
                                    type="button"
                                    onClick={() => setActiveFrameIndex(idx)}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 transition-all ${
                                        activeFrameIndex === idx
                                            ? 'border-purple-600 bg-purple-50 text-purple-700 font-bold shadow-xs scale-102'
                                            : 'border-slate-200 text-slate-600 hover:border-slate-300'
                                    }`}
                                >
                                    <img src={f.frame_url} alt={f.label || `ফ্রেম ভেরিয়েশন ${idx + 1}`} className="w-6 h-6 object-contain" />
                                    <span className="text-xs font-bold">{f.label?.trim() || (language === 'bn' ? `ভেরিয়েশন #${idx + 1}` : `Variation #${idx + 1}`)}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Workspace Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                    {/* LEFT SIDEBAR: Adjustments and controls (On mobile: order-2, below canvas) */}
                    <div className="order-2 lg:order-1 lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-5 w-full">
                        {/* Canva-Style Dynamic Campaign Fields */}
                        {(() => {
                            const configFields = Array.isArray((campaign as any)?.layout_config?.fields)
                                ? (campaign as any).layout_config.fields.filter((f: any) => f.enabled)
                                : [];
                            const typeDefaults: string[] = Array.isArray((campaign as any)?.campaign_type?.default_fields)
                                ? (campaign as any).campaign_type.default_fields.filter((df: string) => df !== 'photo')
                                : [];
                            const typePresets: Record<string, any> = (campaign as any)?.campaign_type?.field_presets || {};
                            const effectiveFields = configFields.length > 0
                                ? configFields
                                : typeDefaults.map((df: string, idx: number) => ({
                                    id: df,
                                    label: df,
                                    labelBn: df,
                                    enabled: true,
                                    x: 50,
                                    y: Math.min(92, 72 + idx * 8),
                                    fontSize: 34,
                                    color: '#FFFFFF',
                                    align: 'center',
                                    ...(typePresets[df] || {}),
                                }));

                            if (effectiveFields.length === 0) return null;

                            return (
                                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-50/80 to-indigo-50/70 border border-purple-200/80 space-y-2.5">
                                    <div className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                                        <Type className="w-3.5 h-3.5 text-purple-600" />
                                        <span>{language === 'bn' ? 'আপনার তথ্য দিন (লাইভ প্রিভিউ)' : 'Your Info (Live Preview)'}</span>
                                    </div>
                                    <div className="space-y-2.5">
                                        {effectiveFields.map((f: any) => {
                                            const maxLines = Math.max(1, Number(f.maxLines ?? 2));
                                            const isMulti = maxLines > 1;
                                            return (
                                                <div key={f.id}>
                                                    <div className="flex items-center justify-between mb-1">
                                                        <label className="block text-[11px] font-bold text-slate-700">
                                                            {language === 'bn' ? (f.labelBn || f.label || f.id) : (f.label || f.labelBn || f.id)}
                                                        </label>
                                                        {isMulti && (
                                                            <span className="text-[9px] font-bold text-purple-700 bg-purple-100/80 px-1.5 py-0.5 rounded-full">
                                                                {language === 'bn' ? `সর্বোচ্চ ${maxLines} লাইন` : `Up to ${maxLines} lines`}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {isMulti ? (
                                                        <textarea
                                                            rows={maxLines >= 3 ? 3 : 2}
                                                            value={dynamicFieldValues[f.id] || ''}
                                                            onChange={(e) =>
                                                                setDynamicFieldValues((prev) => ({
                                                                    ...prev,
                                                                    [f.id]: e.target.value,
                                                                }))
                                                            }
                                                            placeholder={language === 'bn' ? `${f.labelBn || f.label || f.id} লিখুন...` : `Enter ${f.label || f.id}...`}
                                                            className="w-full rounded-xl border-purple-200 bg-white text-xs focus:ring-purple-500 focus:border-purple-500 resize-none"
                                                        />
                                                    ) : (
                                                        <input
                                                            type="text"
                                                            value={dynamicFieldValues[f.id] || ''}
                                                            onChange={(e) =>
                                                                setDynamicFieldValues((prev) => ({
                                                                    ...prev,
                                                                    [f.id]: e.target.value,
                                                                }))
                                                            }
                                                            placeholder={language === 'bn' ? `${f.labelBn || f.label || f.id} লিখুন...` : `Enter ${f.label || f.id}...`}
                                                            className="w-full rounded-xl border-purple-200 bg-white text-xs focus:ring-purple-500 focus:border-purple-500"
                                                        />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Simple / Pro Controls Mode Switch */}
                        <div className="flex items-center justify-between gap-2 pb-1">
                            <span className="text-[11px] font-bold text-slate-500">
                                {editorMode === 'simple'
                                    ? (language === 'bn' ? 'সহজ মোড: দ্রুত ফিট ও ডাউনলোড' : 'Simple: quick fit & download')
                                    : (language === 'bn' ? 'প্রো মোড: সব এডিটিং টুলস চালু' : 'Pro: all tools visible')}
                            </span>
                            <div className="inline-flex p-0.5 bg-slate-100 rounded-xl border border-slate-200/80 text-[11px] font-extrabold shrink-0">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditorMode('simple');
                                        if (activeTab === 'bg' || activeTab === 'filters') {
                                            setActiveTab(isEventNotice ? 'event' : 'transform');
                                        }
                                    }}
                                    className={`px-2.5 py-1 rounded-lg transition-all ${
                                        editorMode === 'simple' ? 'bg-white text-brand-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    {language === 'bn' ? '✨ সহজ' : '✨ Simple'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditorMode('pro')}
                                    className={`px-2.5 py-1 rounded-lg transition-all ${
                                        editorMode === 'pro' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    {language === 'bn' ? '🛠️ প্রো টুলস' : '🛠️ Pro'}
                                </button>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex p-1 bg-slate-100 rounded-xl text-xs font-semibold text-slate-600 gap-1 overflow-x-auto scrollbar-none [-webkit-overflow-scrolling:touch]">
                            {isEventNotice ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('event')}
                                        className={`flex-1 min-w-[70px] py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                            activeTab === 'event' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                        }`}
                                    >
                                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                                        <span className="whitespace-nowrap">{language === 'bn' ? 'পোস্টার তথ্য' : 'Poster Info'}</span>
                                    </button>
                                    {editorMode === 'pro' && enableAiBgRemoval && (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('bg')}
                                            className={`flex-1 min-w-[70px] py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 relative ${
                                                activeTab === 'bg' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                            }`}
                                        >
                                            <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                            <span className="whitespace-nowrap">{language === 'bn' ? 'ব্যাকগ্রাউন্ড' : 'Background'}</span>
                                            {isBgRemoved && (
                                                <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-1.5" />
                                            )}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('transform')}
                                        className={`flex-1 min-w-[65px] py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                            activeTab === 'transform' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                        }`}
                                    >
                                        <Move className="w-3.5 h-3.5 shrink-0" />
                                        <span className="whitespace-nowrap">{language === 'bn' ? 'পজিশন' : 'Position'}</span>
                                    </button>
                                    {editorMode === 'pro' && (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('filters')}
                                            className={`flex-1 min-w-[60px] py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                                activeTab === 'filters' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                            }`}
                                        >
                                            <Sliders className="w-3.5 h-3.5 shrink-0" />
                                            <span className="whitespace-nowrap">{language === 'bn' ? 'ফিল্টার' : 'Filters'}</span>
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('export')}
                                        className={`flex-1 min-w-[65px] py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                                            activeTab === 'export' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                        }`}
                                    >
                                        <Download className="w-3.5 h-3.5 shrink-0" />
                                        <span className="whitespace-nowrap">{language === 'bn' ? 'ডাউনলোড' : 'Export'}</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    {editorMode === 'pro' && enableAiBgRemoval && (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('bg')}
                                            className={`flex-1 min-w-[65px] py-2 rounded-lg transition-all flex items-center justify-center gap-1 relative ${
                                                activeTab === 'bg' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                            }`}
                                        >
                                            <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                            <span>{language === 'bn' ? 'ব্যাকগ্রাউন্ড' : 'Background'}</span>
                                            {isBgRemoved && (
                                                <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-1.5" />
                                            )}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('transform')}
                                        className={`flex-1 min-w-[60px] py-2 rounded-lg transition-all ${
                                            activeTab === 'transform' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                        }`}
                                    >
                                        {language === 'bn' ? 'পজিশন' : 'Position'}
                                    </button>
                                    {(editorMode === 'pro' || campaign.campaign_type === 'custom_text' || campaign.campaign_type === 'greeting_card') && (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('text')}
                                            className={`flex-1 min-w-[65px] py-2 rounded-lg transition-all relative ${
                                                activeTab === 'text' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                            }`}
                                        >
                                            <span>{language === 'bn' ? 'নাম ও লেখা' : 'Text'}</span>
                                            {enableText && primaryText && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 absolute top-1.5 right-1.5" />
                                            )}
                                        </button>
                                    )}
                                    {editorMode === 'pro' && (
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('filters')}
                                            className={`flex-1 min-w-[60px] py-2 rounded-lg transition-all ${
                                                activeTab === 'filters' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                            }`}
                                        >
                                            {language === 'bn' ? 'ফিল্টার' : 'Filters'}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('export')}
                                        className={`flex-1 min-w-[60px] py-2 rounded-lg transition-all ${
                                            activeTab === 'export' ? 'bg-white text-purple-700 shadow-xs font-bold' : 'hover:text-slate-900'
                                        }`}
                                    >
                                        {language === 'bn' ? 'ডাউনলোড' : 'Export'}
                                    </button>
                                </>
                            )}
                        </div>

                        {/* TAB: Event & Notice Poster Customizer */}
                        {activeTab === 'event' && (
                            <div className="space-y-4 animate-in fade-in duration-200">
                                {/* Header / Instructions */}
                                <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                                        <Calendar className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-blue-950">
                                            {language === 'bn' ? 'ইভেন্ট ও নোটিশ পোস্টার স্টুডিও' : 'Event & Notice Poster Studio'}
                                        </h4>
                                        <p className="text-[11px] text-blue-700 leading-relaxed mt-0.5">
                                            {language === 'bn' 
                                                ? 'তারিখ, সময়, স্থান, আলোচ্য বিষয়, পদবি ও নিজের নাম পরিবর্তন করে প্রিমিয়াম পোস্টার তৈরি করুন।'
                                                : 'Update date, time, venue, topic, designation, and name with real-time live preview.'}
                                        </p>
                                    </div>
                                </div>

                                {/* Form Fields */}
                                <div className="space-y-3.5">
                                    {/* 1. Date */}
                                    {effectiveSlots.date_slot.enabled !== false && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                                                <span>{language === 'bn' ? 'তারিখ (Date)' : 'Event Date'}</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={eventDate}
                                                onChange={(e) => setEventDate(e.target.value)}
                                                placeholder="যেমন: ২১ নভেম্বর ২০২৬, শুক্রবার"
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium"
                                            />
                                        </div>
                                    )}

                                    {/* 2. Time */}
                                    {effectiveSlots.time_slot.enabled !== false && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                                <span>{language === 'bn' ? 'সময় (Time)' : 'Event Time'}</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={eventTime}
                                                onChange={(e) => setEventTime(e.target.value)}
                                                placeholder="যেমন: দুপুর ১:৩০ মিনিট"
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium"
                                            />
                                        </div>
                                    )}

                                    {/* 3. Venue */}
                                    {effectiveSlots.venue_slot.enabled !== false && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                                                <span>{language === 'bn' ? 'স্থান / মসজিদ / ভেন্যু' : 'Venue / Mosque / Location'}</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={eventVenue}
                                                onChange={(e) => setEventVenue(e.target.value)}
                                                placeholder="যেমন: বায়তুল মোকাররম জাতীয় মসজিদ, ঢাকা"
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium"
                                            />
                                        </div>
                                    )}

                                    {/* 4. Topic / Notice */}
                                    {effectiveSlots.topic_slot.enabled !== false && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                                                <span>{language === 'bn' ? 'বিষয় / নোটিশ বিবরণ' : 'Topic / Notice Details'}</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={eventTopic}
                                                onChange={(e) => setEventTopic(e.target.value)}
                                                placeholder="যেমন: বিষয়: জুম'আর গুরুত্ব ও তাৎপর্য"
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-medium"
                                            />
                                        </div>
                                    )}

                                    {/* 5. Designation / Badge */}
                                    {effectiveSlots.badge_slot.enabled !== false && (
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                    <Award className="w-3.5 h-3.5 text-amber-500" />
                                                    <span>{language === 'bn' ? 'পদবি (Designation Badge)' : 'Designation Badge'}</span>
                                                </label>
                                                <span className="text-[10px] text-gray-400">ব্যাজ</span>
                                            </div>
                                            <input
                                                type="text"
                                                value={speakerTitle}
                                                onChange={(e) => setSpeakerTitle(e.target.value)}
                                                placeholder="যেমন: খতীব"
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-bold text-amber-700 bg-amber-50/40"
                                                maxLength={25}
                                            />
                                            {/* Quick Badge Suggestions */}
                                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                {['খতীব', 'প্রধান আলোচক', 'বিশেষ মেহমান', 'সভাপতি', 'আমন্ত্রিত অতিথি'].map((b) => (
                                                    <button
                                                        key={b}
                                                        type="button"
                                                        onClick={() => setSpeakerTitle(b)}
                                                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                                                            speakerTitle === b
                                                                ? 'bg-amber-500 text-white shadow-xs'
                                                                : 'bg-gray-100 text-gray-600 hover:bg-amber-100 hover:text-amber-800'
                                                        }`}
                                                    >
                                                        {b}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* 6. Speaker / Your Name */}
                                    {effectiveSlots.name_slot.enabled !== false && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                <User className="w-3.5 h-3.5 text-indigo-600" />
                                                <span>{language === 'bn' ? 'বক্তা বা আপনার নাম (Name)' : 'Speaker / Your Name'}</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={speakerName}
                                                onChange={(e) => setSpeakerName(e.target.value)}
                                                placeholder="যেমন: মাওলানা মুফতি আব্দুল্লাহ"
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-black text-gray-900"
                                                maxLength={40}
                                            />
                                        </div>
                                    )}

                                    {/* Pre-calibrated Admin Typography Badge */}
                                    <div className="pt-2 border-t border-gray-100">
                                        <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 flex items-center gap-2.5 text-blue-900">
                                            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                                            <span className="text-[11px] leading-tight font-medium">
                                                {language === 'bn' 
                                                    ? 'সব লেখার ফন্ট, সাইজ ও কালার ফ্রেমের সাথে শতভাগ নিখুঁতভাবে অ্যাডমিন নির্ধারণ করে দিয়েছেন।' 
                                                    : 'Typography, font size, colors, and layouts are calibrated by the admin.'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 1: Transform & Placement */}
                        {activeTab === 'transform' && (
                            <div className="space-y-6 animate-in fade-in duration-200">
                                {/* Zoom Control */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                                        <span className="flex items-center gap-1.5 font-bold">
                                            <ZoomIn className="w-3.5 h-3.5 text-purple-600" />
                                            <span>{language === 'bn' ? 'জুম ও সাইজ' : t('zoomControls')}</span>
                                        </span>
                                        <span className="text-slate-500 font-mono font-bold text-[11px] bg-slate-100 px-2 py-0.5 rounded">{Math.round(zoom * 100)}%</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setZoom(Math.max(0.2, zoom - 0.1))}
                                            className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 active:scale-95 transition-all shadow-2xs"
                                            title={t('zoomOut')}
                                        >
                                            <Minus className="w-4 h-4" />
                                        </button>
                                        <input
                                            type="range"
                                            min="0.2"
                                            max="3"
                                            step="0.05"
                                            value={zoom}
                                            onChange={(e) => setZoom(parseFloat(e.target.value))}
                                            className="flex-1 accent-purple-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setZoom(Math.min(3, zoom + 0.1))}
                                            className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 active:scale-95 transition-all shadow-2xs"
                                            title={t('zoomIn')}
                                        >
                                            <Plus className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Rotation Control */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                                        <span className="flex items-center gap-1.5 font-bold">
                                            <RotateCw className="w-3.5 h-3.5 text-purple-600" />
                                            <span>{language === 'bn' ? 'ঘোরান (রোটেশন)' : t('rotateControls')}</span>
                                        </span>
                                        <span className="text-slate-500 font-mono font-bold text-[11px] bg-slate-100 px-2 py-0.5 rounded">{rotation}°</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setRotation((prev) => (prev - 90) % 360)}
                                            className="flex-1 py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5 text-purple-600" />
                                            <span>-90°</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setRotation((prev) => (prev + 90) % 360)}
                                            className="flex-1 py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                                        >
                                            <RotateCw className="w-3.5 h-3.5 text-purple-600" />
                                            <span>+90°</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Pan / Direct Dragging Hint + Micro-Pad */}
                                <div className="space-y-2.5 pt-1">
                                    <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-100 text-xs text-purple-900 flex items-start gap-2">
                                        <Move className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                                        <p className="text-[11px] leading-relaxed">
                                            {language === 'bn' 
                                                ? 'সহজ উপায়: ফ্রেমের ওপর সরাসরি আঙুল বা মাউস দিয়ে ড্র্যাগ করে ছবিটি ইচ্ছেমতো বসান।' 
                                                : 'Drag directly on the canvas to place and position your photo smoothly.'}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            onClick={handleAutoCenter}
                                            className="flex-1 py-2 px-3 bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-xs rounded-xl border border-purple-200/80 flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                                        >
                                            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                                            <span>{language === 'bn' ? '🎯 অটো ফিট ও সেন্টার' : 'Auto Fit & Center'}</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleUndo}
                                            disabled={!canUndo}
                                            className="py-2 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-all shrink-0 disabled:opacity-40"
                                            title={language === 'bn' ? 'আগের অবস্থায় ফিরুন (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
                                            aria-label="Undo"
                                        >
                                            <Undo2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleRedo}
                                            disabled={!canRedo}
                                            className="py-2 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-all shrink-0 disabled:opacity-40"
                                            title={language === 'bn' ? 'পুনরায় করুন (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
                                            aria-label="Redo"
                                        >
                                            <Redo2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleResetTransform}
                                            className="py-2 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-all shrink-0"
                                            title="Reset"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                                            <span>{language === 'bn' ? 'রিসেট' : 'Reset'}</span>
                                        </button>
                                    </div>

                                    {/* Fine-tune Photo X & Y Offsets */}
                                    <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-200/70 space-y-2.5">
                                        <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                                            <span>{language === 'bn' ? 'সূক্ষ্ম অবস্থান সামঞ্জস্য (Fine-tune Offsets)' : 'Fine-tune Offsets'}</span>
                                        </div>

                                        {/* Photo X-Offset */}
                                        <div className="space-y-1">
                                            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                                                <span>{language === 'bn' ? 'ডানে / বামে (Fine-tune X-Offset)' : 'Fine-tune X-Offset'}</span>
                                                <span className="font-mono text-purple-700 font-bold">{Math.round(position.x)}px</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="-450"
                                                max="450"
                                                step="2"
                                                value={position.x}
                                                onChange={(e) => setPosition((prev) => ({ ...prev, x: parseInt(e.target.value) }))}
                                                className="w-full accent-purple-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                                            />
                                        </div>

                                        {/* Photo Y-Offset */}
                                        <div className="space-y-1">
                                            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                                                <span>{language === 'bn' ? 'উপরে / নিচে (Fine-tune Y-Offset)' : 'Fine-tune Y-Offset'}</span>
                                                <span className="font-mono text-purple-700 font-bold">{Math.round(position.y)}px</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="-450"
                                                max="450"
                                                step="2"
                                                value={position.y}
                                                onChange={(e) => setPosition((prev) => ({ ...prev, y: parseInt(e.target.value) }))}
                                                className="w-full accent-purple-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: Custom Text & Name Badge */}
                        {activeTab === 'text' && (
                            <div className="space-y-4 animate-in fade-in duration-200">
                                {/* Toggle Custom Text */}
                                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
                                    <div>
                                        <span className="text-xs font-bold text-gray-900 block">
                                            {language === 'bn' ? 'ফ্রেমে নাম বা লেখা যোগ করুন' : 'Add Name / Text to Frame'}
                                        </span>
                                        <span className="text-[10px] text-gray-500">
                                            {language === 'bn' ? 'নিজের নাম বা বার্তা যুক্ত করে ফ্রেম পারসোনালাইজ করুন' : 'Personalize frame with your custom name or message'}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setEnableText(!enableText)}
                                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                                            enableText ? 'bg-brand-500' : 'bg-gray-200'
                                        }`}
                                    >
                                        <span
                                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                                enableText ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                        />
                                    </button>
                                </div>

                                {enableText && (
                                    <div className="space-y-4 pt-1">
                                        {/* Primary Text (Name) */}
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs font-bold text-gray-700 block">
                                                    {language === 'bn' ? 'আপনার নাম বা মূল লেখা' : 'Your Name / Main Text'}
                                                </label>
                                                <span className="text-[10px] text-amber-600 font-semibold">
                                                    {language === 'bn' ? '*শব্দ* লিখলে হাইলাইট হবে' : 'Use *word* to highlight'}
                                                </span>
                                            </div>
                                            <input
                                                type="text"
                                                value={primaryText}
                                                onChange={(e) => setPrimaryText(e.target.value)}
                                                placeholder={language === 'bn' ? 'যেমন: মোহাম্মদ *আনোয়ার*' : 'e.g. John *Doe* / Eid Mubarak'}
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-medium"
                                                maxLength={45}
                                            />
                                        </div>

                                        {/* Font Family & Alignment */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-gray-700 block">
                                                    {language === 'bn' ? 'বাংলা/ইংরেজি ফন্ট' : 'Font Family'}
                                                </label>
                                                <select
                                                    value={textFontFamily}
                                                    onChange={(e) => setTextFontFamily(e.target.value)}
                                                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-gray-200 bg-white font-semibold text-gray-800 focus:ring-2 focus:ring-brand-500"
                                                >
                                                    {BANGLA_FONT_OPTIONS.map((f) => (
                                                        <option key={f.id} value={f.id}>
                                                            {language === 'bn' ? f.labelBn : f.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-bold text-gray-700 block">
                                                    {language === 'bn' ? 'অ্যালাইনমেন্ট' : 'Alignment'}
                                                </label>
                                                <div className="grid grid-cols-3 gap-1">
                                                    {([
                                                        { id: 'left', icon: AlignLeft },
                                                        { id: 'center', icon: AlignCenter },
                                                        { id: 'right', icon: AlignRight },
                                                    ] as const).map((al) => {
                                                        const Icon = al.icon;
                                                        return (
                                                            <button
                                                                key={al.id}
                                                                type="button"
                                                                onClick={() => setTextAlign(al.id)}
                                                                className={`py-1.5 rounded-xl border flex items-center justify-center transition-all ${
                                                                    textAlign === al.id
                                                                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                                                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                                                }`}
                                                            >
                                                                <Icon className="w-3.5 h-3.5" />
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Colors, Stroke, Shadow & Rotation */}
                                        <div className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-3">
                                            <div className="grid grid-cols-2 gap-2.5">
                                                <div className="space-y-1">
                                                    <label className="text-[11px] font-bold text-gray-700 block">
                                                        {language === 'bn' ? 'লেখার রঙ' : 'Text Color'}
                                                    </label>
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="color"
                                                            value={textColor}
                                                            onChange={(e) => setTextColor(e.target.value)}
                                                            className="w-7 h-7 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white"
                                                        />
                                                        {['#FFFFFF', '#0F172A', '#FACC15', '#EF4444'].map((c) => (
                                                            <button
                                                                key={c}
                                                                type="button"
                                                                onClick={() => setTextColor(c)}
                                                                className={`w-5 h-5 rounded-full border ${textColor === c ? 'ring-2 ring-brand-500 border-white' : 'border-gray-300'}`}
                                                                style={{ backgroundColor: c }}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[11px] font-bold text-gray-700 block">
                                                        {language === 'bn' ? 'হাইলাইট (*word*)' : 'Highlight (*word*)'}
                                                    </label>
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="color"
                                                            value={textHighlightColor}
                                                            onChange={(e) => setTextHighlightColor(e.target.value)}
                                                            className="w-7 h-7 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-white"
                                                        />
                                                        {['#FACC15', '#34D399', '#F472B6', '#38BDF8'].map((c) => (
                                                            <button
                                                                key={c}
                                                                type="button"
                                                                onClick={() => setTextHighlightColor(c)}
                                                                className={`w-5 h-5 rounded-full border ${textHighlightColor === c ? 'ring-2 ring-brand-500 border-white' : 'border-gray-300'}`}
                                                                style={{ backgroundColor: c }}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-200/70">
                                                <div className="space-y-1">
                                                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700">
                                                        <span>{language === 'bn' ? 'বর্ডার/স্ট্রোক' : 'Stroke'}</span>
                                                        <div className="flex items-center gap-1">
                                                            <input
                                                                type="color"
                                                                value={textStrokeColor}
                                                                onChange={(e) => setTextStrokeColor(e.target.value)}
                                                                className="w-4 h-4 rounded border border-gray-200 cursor-pointer p-0"
                                                            />
                                                            <span className="font-mono text-purple-700">{textStrokeWidth}px</span>
                                                        </div>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="15"
                                                        step="1"
                                                        value={textStrokeWidth}
                                                        onChange={(e) => setTextStrokeWidth(parseInt(e.target.value, 10))}
                                                        className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700">
                                                        <span>{language === 'bn' ? 'শ্যাডো ব্লার' : 'Shadow'}</span>
                                                        <div className="flex items-center gap-1">
                                                            <input
                                                                type="color"
                                                                value={textShadowColor}
                                                                onChange={(e) => setTextShadowColor(e.target.value)}
                                                                className="w-4 h-4 rounded border border-gray-200 cursor-pointer p-0"
                                                            />
                                                            <span className="font-mono text-purple-700">{textShadowBlur}px</span>
                                                        </div>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        min="0"
                                                        max="20"
                                                        step="1"
                                                        value={textShadowBlur}
                                                        onChange={(e) => {
                                                            const v = parseInt(e.target.value, 10);
                                                            setTextShadowBlur(v);
                                                            setTextShadow(v > 0);
                                                        }}
                                                        className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-1 pt-1 border-t border-slate-200/70">
                                                <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700">
                                                    <span>{language === 'bn' ? 'টেক্সট রোটেশন' : 'Text Rotation'}</span>
                                                    <span className="font-mono text-purple-700 font-bold">{textRotation}°</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="-180"
                                                    max="180"
                                                    step="1"
                                                    value={textRotation}
                                                    onChange={(e) => setTextRotation(parseInt(e.target.value, 10))}
                                                    className="w-full accent-purple-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                                                />
                                            </div>
                                        </div>

                                        {/* Secondary Text (Designation / District / Slogan) */}
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 block">
                                                {language === 'bn' ? 'পদবী / জেলা / বার্তা (ঐচ্ছিক)' : 'Designation / Slogan (Optional)'}
                                            </label>
                                            <input
                                                type="text"
                                                value={secondaryText}
                                                onChange={(e) => setSecondaryText(e.target.value)}
                                                placeholder={language === 'bn' ? 'যেমন: সদস্য, ঢাকা মহানগর' : 'e.g. Supporter, Dhaka'}
                                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-gray-200 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-medium"
                                                maxLength={55}
                                            />
                                        </div>

                                        {/* Ribbon / Badge Style */}
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-gray-700 block">
                                                {language === 'bn' ? 'রিবন বা ব্যাজ স্টাইল' : 'Ribbon / Badge Style'}
                                            </label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {[
                                                    { id: 'dark_pill', label: language === 'bn' ? 'ডার্ক গ্লাস' : 'Dark Glass', dot: 'bg-slate-900' },
                                                    { id: 'gold_ribbon', label: language === 'bn' ? 'গোল্ডেন রিবন' : 'Gold Ribbon', dot: 'bg-amber-500' },
                                                    { id: 'brand_pill', label: language === 'bn' ? 'ভায়োলেট' : 'Violet Brand', dot: 'bg-brand-500' },
                                                    { id: 'transparent', label: language === 'bn' ? 'ক্লিন শ্যাডো' : 'Clean Text', dot: 'bg-gray-300' },
                                                ].map((s) => (
                                                    <button
                                                        key={s.id}
                                                        type="button"
                                                        onClick={() => setTextBgStyle(s.id as any)}
                                                        className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 transition-all ${
                                                            textBgStyle === s.id
                                                                ? 'border-brand-500 bg-brand-50/50 text-brand-700 font-bold shadow-xs'
                                                                : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                                                        }`}
                                                    >
                                                        <span className={`w-3 h-3 rounded-full shrink-0 ${s.dot}`} />
                                                        <span className="truncate">{s.label}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Position Controls: Y-Offset, X-Offset, Z-Offset */}
                                        <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
                                            <div className="flex justify-between items-center text-xs font-bold text-gray-800">
                                                <span className="flex items-center gap-1.5">
                                                    <Move className="w-3.5 h-3.5 text-purple-600" />
                                                    <span>{language === 'bn' ? 'অবস্থান নির্বাচন (Position)' : 'Position & Offsets'}</span>
                                                </span>
                                            </div>

                                            {/* 1. Fine-tune Y-Offset (Vertical) */}
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between items-center text-[11px] font-semibold text-gray-700">
                                                    <span>{language === 'bn' ? 'উল্লম্ব অবস্থান (Fine-tune Y-Offset)' : 'Fine-tune Y-Offset'}</span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => { setTextPosition('top'); setTextYOffset(14); }}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textYOffset <= 25 ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'উপরে' : 'Top'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => { setTextPosition('center'); setTextYOffset(50); }}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textYOffset > 25 && textYOffset < 75 ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'মাঝে' : 'Center'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => { setTextPosition('bottom'); setTextYOffset(86); }}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textYOffset >= 75 ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'নিচে' : 'Bottom'}
                                                        </button>
                                                        <span className="font-mono text-purple-700 font-bold ml-1">{textYOffset}%</span>
                                                    </div>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="8"
                                                    max="92"
                                                    step="1"
                                                    value={textYOffset}
                                                    onChange={(e) => {
                                                        setTextYOffset(parseInt(e.target.value));
                                                        setTextPosition('custom');
                                                    }}
                                                    className="w-full accent-purple-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                                                />
                                            </div>

                                            {/* 2. Fine-tune X-Offset (Horizontal) */}
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between items-center text-[11px] font-semibold text-gray-700">
                                                    <span>{language === 'bn' ? 'অনুভূমিক অবস্থান (Fine-tune X-Offset)' : 'Fine-tune X-Offset'}</span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setTextXOffset(25)}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textXOffset <= 35 ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'বামে' : 'Left'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setTextXOffset(50)}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textXOffset > 35 && textXOffset < 65 ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'মাঝে' : 'Center'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setTextXOffset(75)}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textXOffset >= 65 ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'ডানে' : 'Right'}
                                                        </button>
                                                        <span className="font-mono text-purple-700 font-bold ml-1">{textXOffset}%</span>
                                                    </div>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="10"
                                                    max="90"
                                                    step="1"
                                                    value={textXOffset}
                                                    onChange={(e) => setTextXOffset(parseInt(e.target.value))}
                                                    className="w-full accent-purple-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                                                />
                                            </div>

                                            {/* 3. Fine-tune Z-Offset (Layer & 3D Depth) */}
                                            <div className="space-y-1.5 pt-2 border-t border-slate-200/60">
                                                <div className="flex justify-between items-center text-[11px] font-semibold text-gray-700">
                                                    <span className="flex items-center gap-1">
                                                        <Layers className="w-3.5 h-3.5 text-purple-600" />
                                                        <span>{language === 'bn' ? 'গভীরতা ও স্তর (Fine-tune Z-Offset)' : 'Fine-tune Z-Offset (Depth & Layer)'}</span>
                                                    </span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setTextZLayer('above')}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textZLayer === 'above' ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'উপরে' : 'Top'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setTextZLayer('below')}
                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                                                                textZLayer === 'below' ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {language === 'bn' ? 'নিচে' : 'Back'}
                                                        </button>
                                                        <span className="font-mono text-purple-700 font-bold ml-1">{textZOffset}px</span>
                                                    </div>
                                                </div>
                                                <input
                                                    type="range"
                                                    min="0"
                                                    max="8"
                                                    step="1"
                                                    value={textZOffset}
                                                    onChange={(e) => setTextZOffset(parseInt(e.target.value))}
                                                    className="w-full accent-purple-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                                                />
                                                <div className="flex justify-between text-[10px] text-slate-400">
                                                    <span>{language === 'bn' ? 'ফ্ল্যাট (০px)' : 'Flat (0px)'}</span>
                                                    <span>{language === 'bn' ? '৩ডি পপ-আউট (৮px)' : '3D Pop (8px)'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Text Size */}
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-700 block">
                                                {language === 'bn' ? 'লেখার সাইজ' : 'Font Size'}
                                            </label>
                                            <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
                                                {[
                                                    { id: 'sm', label: language === 'bn' ? 'ছোট' : 'Small' },
                                                    { id: 'md', label: language === 'bn' ? 'মাঝারি' : 'Medium' },
                                                    { id: 'lg', label: language === 'bn' ? 'বড়' : 'Large' },
                                                ].map((sz) => (
                                                    <button
                                                        key={sz.id}
                                                        type="button"
                                                        onClick={() => setTextSize(sz.id as any)}
                                                        className={`py-1.5 rounded-xl border text-center transition-all ${
                                                            textSize === sz.id
                                                                ? 'border-brand-500 bg-brand-50 text-brand-700 font-bold'
                                                                : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                                                        }`}
                                                    >
                                                        {sz.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 3: Image Filters */}
                        {activeTab === 'filters' && (
                            <div className="space-y-4 animate-in fade-in duration-200">
                                <button
                                    type="button"
                                    onClick={handleAutoEnhance}
                                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                                    <span>{language === 'bn' ? '✨ AI অটো-এনহ্যান্স (লাইট ও রঙ)' : '✨ AI Auto-Enhance Light & Color'}</span>
                                </button>

                                {/* Brightness */}
                                <div className="space-y-1">
                                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                                        <span>{t('brightness')}</span>
                                        <span className="text-gray-500">{brightness}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="50"
                                        max="150"
                                        value={brightness}
                                        onChange={(e) => setBrightness(parseInt(e.target.value))}
                                        className="w-full accent-brand-500 cursor-pointer"
                                    />
                                </div>

                                {/* Contrast */}
                                <div className="space-y-1">
                                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                                        <span>{t('contrast')}</span>
                                        <span className="text-gray-500">{contrast}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="50"
                                        max="150"
                                        value={contrast}
                                        onChange={(e) => setContrast(parseInt(e.target.value))}
                                        className="w-full accent-brand-500 cursor-pointer"
                                    />
                                </div>

                                {/* Saturation */}
                                <div className="space-y-1">
                                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                                        <span>{t('saturation')}</span>
                                        <span className="text-gray-500">{saturation}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="200"
                                        value={saturation}
                                        onChange={(e) => setSaturation(parseInt(e.target.value))}
                                        className="w-full accent-brand-500 cursor-pointer"
                                    />
                                </div>

                                {/* Grayscale */}
                                <div className="space-y-1">
                                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                                        <span>{t('grayscale')}</span>
                                        <span className="text-gray-500">{grayscale}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        value={grayscale}
                                        onChange={(e) => setGrayscale(parseInt(e.target.value))}
                                        className="w-full accent-brand-500 cursor-pointer"
                                    />
                                </div>

                                {/* Sepia */}
                                <div className="space-y-1">
                                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                                        <span>{t('sepia')}</span>
                                        <span className="text-gray-500">{sepia}%</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        value={sepia}
                                        onChange={(e) => setSepia(parseInt(e.target.value))}
                                        className="w-full accent-brand-500 cursor-pointer"
                                    />
                                </div>

                                <button
                                    onClick={handleResetFilters}
                                    className="w-full py-2 mt-2 text-xs font-semibold text-gray-600 hover:text-gray-900 border border-gray-200 rounded-xl hover:bg-gray-50 flex items-center justify-center gap-1.5 transition-colors"
                                >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    {t('resetFilters')}
                                </button>
                            </div>
                        )}

                        {/* TAB 3: Export Settings */}
                        {activeTab === 'export' && (
                            <div className="space-y-5 animate-in fade-in duration-200">
                                {/* Aspect Ratio */}
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 block">{t('aspectRatio')}</label>
                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                        {[
                                            { id: '1:1' as const, sub: 'Square' },
                                            { id: '4:5' as const, sub: 'Portrait' },
                                            { id: '3:4' as const, sub: 'Poster' },
                                            { id: '9:16' as const, sub: 'Story' },
                                            { id: '16:9' as const, sub: 'Banner' },
                                        ].map((r) => (
                                            <button
                                                key={r.id}
                                                type="button"
                                                onClick={() => setAspectRatio(r.id)}
                                                className={`p-2 rounded-xl border text-xs font-bold text-center transition-all ${
                                                    aspectRatio === r.id ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                                                }`}
                                            >
                                                <span className="block text-xs">{r.id}</span>
                                                <span className="text-[9.5px] text-gray-500 font-normal">{r.sub}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Format */}
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 block">{t('fileFormat')}</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
                                            <button
                                                key={fmt}
                                                onClick={() => setExportFormat(fmt)}
                                                className={`py-2 rounded-xl border text-xs font-bold uppercase transition-all ${
                                                    exportFormat === fmt ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                                                }`}
                                            >
                                                {fmt}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Quality */}
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-700 block">{t('resolution')}</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => setExportQuality('standard')}
                                            className={`p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                                                exportQuality === 'standard' ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            <span className="block font-bold">Standard</span>
                                            <span className="text-[10px] text-gray-500">1080px (Fast)</span>
                                        </button>
                                        <button
                                            onClick={() => setExportQuality('high')}
                                            className={`p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                                                exportQuality === 'high' ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                                            }`}
                                        >
                                            <span className="block font-bold">Ultra HD 2X</span>
                                            <span className="text-[10px] text-gray-500">2160px (Crisp)</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Community Showcase Opt-In Card */}
                                <div className="p-3.5 bg-gradient-to-br from-purple-50/80 to-indigo-50/80 border border-purple-200/80 rounded-2xl space-y-2.5">
                                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={shareToGallery}
                                            onChange={(e) => setShareToGallery(e.target.checked)}
                                            className="mt-0.5 rounded text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer"
                                        />
                                        <div className="flex-1 text-left">
                                            <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                                <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                                {language === 'bn' ? 'কমিউনিটি ওয়াল-এ ছবি যুক্ত করুন' : 'Showcase on Community Wall'}
                                            </span>
                                            <p className="text-[11px] text-purple-700 leading-snug mt-0.5">
                                                {language === 'bn'
                                                    ? 'আপনার ফ্রেমযুক্ত ছবিটি সাইটের সাম্প্রতিক ব্যবহারকারীদের তালিকায় যুক্ত হবে এবং অন্যদের অংশ নিতে উৎসাহিত করবে।'
                                                    : 'Display your framed photo on the community supporter wall to inspire others!'}
                                            </p>
                                        </div>
                                    </label>

                                    {shareToGallery && (
                                        <div className="pt-2 border-t border-purple-200/60">
                                            <label className="text-[11px] font-semibold text-purple-900 block mb-1">
                                                {language === 'bn' ? 'আপনার নাম (ঐচ্ছিক):' : 'Your Name (Optional):'}
                                            </label>
                                            <input
                                                type="text"
                                                value={supporterName}
                                                onChange={(e) => setSupporterName(e.target.value)}
                                                placeholder={language === 'bn' ? 'যেমন: তানভীর আহমেদ' : 'e.g. Tanvir Ahmed'}
                                                className="w-full px-3 py-1.5 text-xs rounded-xl border border-purple-200 bg-white text-slate-800 focus:ring-2 focus:ring-purple-500 focus:outline-hidden"
                                                maxLength={50}
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Canvas-Embedded QR Code Card */}
                                <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2.5">
                                    <label className="flex items-center justify-between cursor-pointer select-none">
                                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                            <QrCode className="w-3.5 h-3.5 text-brand-600" />
                                            {language === 'bn' ? 'ছবির ভেতরে QR কোড যোগ করুন' : 'Embed QR Code on Image'}
                                        </span>
                                        <input
                                            type="checkbox"
                                            checked={enableCanvasQr}
                                            onChange={(e) => setEnableCanvasQr(e.target.checked)}
                                            className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4 cursor-pointer"
                                        />
                                    </label>
                                    {enableCanvasQr && (
                                        <div className="space-y-2 pt-2 border-t border-slate-200">
                                            <input
                                                type="url"
                                                value={canvasQrUrl}
                                                onChange={(e) => setCanvasQrUrl(e.target.value)}
                                                placeholder="https://..."
                                                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                                            />
                                            <div className="grid grid-cols-2 gap-1.5">
                                                {([
                                                    { id: 'bottom_right', label: language === 'bn' ? 'নিচে ডানে' : 'Bottom Right' },
                                                    { id: 'bottom_left', label: language === 'bn' ? 'নিচে বামে' : 'Bottom Left' },
                                                    { id: 'top_right', label: language === 'bn' ? 'উপরে ডানে' : 'Top Right' },
                                                    { id: 'top_left', label: language === 'bn' ? 'উপরে বামে' : 'Top Left' },
                                                ] as const).map((pos) => (
                                                    <button
                                                        key={pos.id}
                                                        type="button"
                                                        onClick={() => setCanvasQrPosition(pos.id)}
                                                        className={`py-1 px-2 rounded-lg text-[10px] font-bold border ${
                                                            canvasQrPosition === pos.id
                                                                ? 'border-brand-500 bg-brand-50 text-brand-700'
                                                                : 'border-slate-200 bg-white text-slate-600'
                                                        }`}
                                                    >
                                                        {pos.label}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
                                                <span>{language === 'bn' ? 'QR সাইজ' : 'QR Size'}</span>
                                                <input
                                                    type="range"
                                                    min="0.08"
                                                    max="0.18"
                                                    step="0.01"
                                                    value={canvasQrSize}
                                                    onChange={(e) => setCanvasQrSize(parseFloat(e.target.value))}
                                                    className="w-32 accent-brand-600"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* TAB: AI Background Removal & Studio Replacement */}
                        {enableAiBgRemoval && activeTab === 'bg' && (
                            <div className="space-y-4 animate-in fade-in duration-200">
                                {/* AI Removal Action Card */}
                                <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50 via-indigo-50/60 to-purple-50 border border-purple-200/80 shadow-2xs space-y-3">
                                    <div className="flex items-start gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-purple-600/20 mt-0.5">
                                            <Sparkles className="w-5 h-5 text-amber-300" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                                <span>{language === 'bn' ? 'এআই ব্যাকগ্রাউন্ড রিমুভার' : 'AI Background Removal'}</span>
                                                <span className="text-[10px] bg-purple-200/70 text-purple-800 font-extrabold px-1.5 py-0.2 rounded-md">WASM AI</span>
                                            </h4>
                                            <p className="text-[11px] text-purple-700 leading-relaxed mt-0.5">
                                                {language === 'bn'
                                                    ? 'সম্পূর্ণ বিনামূল্যে ও ব্রাউজার-সাইড সুরক্ষিত এআই দিয়ে ১-ক্লিকে ছবির পেছনের অংশ মুছে ফেলুন।'
                                                    : '1-click client-side AI background cutout running securely inside your browser.'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Action Button / Progress Bar */}
                                    {isRemovingBg ? (
                                        <div className="space-y-2 bg-white/90 p-3 rounded-xl border border-purple-200">
                                            <div className="flex items-center justify-between text-xs font-bold text-purple-900">
                                                <span className="flex items-center gap-1.5">
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                                                    <span>{language === 'bn' ? 'এআই ব্যাকগ্রাউন্ড রিমুভ হচ্ছে...' : 'AI processing background...'}</span>
                                                </span>
                                                <span className="font-mono text-purple-600">{bgRemovalProgress}%</span>
                                            </div>
                                            <div className="w-full bg-purple-100 rounded-full h-2 overflow-hidden">
                                                <div 
                                                    className="bg-gradient-to-r from-purple-600 to-indigo-600 h-2 rounded-full transition-all duration-300"
                                                    style={{ width: `${bgRemovalProgress}%` }}
                                                />
                                            </div>
                                            <p className="text-[10px] text-slate-500 text-center">
                                                {language === 'bn' ? 'কয়েক সেকেন্ড অপেক্ষা করুন, ডিভাইস থেকে প্রসেস হচ্ছে...' : 'Processing on-device, please hold on...'}
                                            </p>
                                        </div>
                                    ) : !isBgRemoved ? (
                                        <button
                                            type="button"
                                            onClick={handleRemoveBackground}
                                            disabled={!userImage}
                                            className={`w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md ${
                                                !userImage
                                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                                                    : 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-700 hover:to-indigo-800 text-white shadow-purple-600/25 cursor-pointer'
                                            }`}
                                        >
                                            <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
                                            <span>
                                                {!userImage
                                                    ? (language === 'bn' ? 'প্রথমে ছবি নির্বাচন করুন' : 'Upload photo first')
                                                    : (language === 'bn' ? '✨ ১-ক্লিকে ব্যাকগ্রাউন্ড সরান' : '✨ 1-Click Remove Background')}
                                            </span>
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <div className="flex-1 px-3 py-2 rounded-xl bg-emerald-100/80 border border-emerald-300/80 flex items-center gap-1.5 text-emerald-800 text-xs font-bold">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                                <span className="truncate">{language === 'bn' ? 'ব্যাকগ্রাউন্ড সরানো হয়েছে' : 'Background Removed'}</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleRestoreOriginal}
                                                className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all flex items-center gap-1 shrink-0 active:scale-95 shadow-2xs cursor-pointer"
                                                title={language === 'bn' ? 'মূল ছবিতে ফিরে যান' : 'Restore original photo'}
                                            >
                                                <Undo2 className="w-3.5 h-3.5 text-purple-600" />
                                                <span>{language === 'bn' ? 'রিস্টোর' : 'Restore'}</span>
                                            </button>
                                        </div>
                                    )}

                                    {/* Alternative: Manual brush directly without AI */}
                                    {!isBgRemoved && userImage && (
                                        <div className="pt-2 border-t border-purple-200/60 flex items-center justify-between">
                                            <span className="text-[10px] text-purple-800 font-medium">
                                                {language === 'bn' ? 'অথবা এআই ছাড়া নিজে মুছতে চান?' : 'Or want to erase manually?'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={handleToggleBrush}
                                                className="px-2.5 py-1 rounded-lg bg-white hover:bg-purple-100/70 border border-purple-200 text-purple-700 text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                                            >
                                                <Eraser className="w-3 h-3 text-purple-600" />
                                                <span>{language === 'bn' ? 'ম্যানুয়াল ব্রাশ' : 'Manual Brush'}</span>
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* MANUAL ERASER & RESTORE TOUCH-UP BRUSH */}
                                {isBgRemoved && (
                                    <div className={`p-3.5 rounded-2xl border transition-all space-y-3 ${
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
                                                {/* Mode Selector: Erase vs Restore */}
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
                                                                {language === 'bn' ? 'মুছে যাওয়া অংশ আনুন' : 'Recover original'}
                                                            </div>
                                                        </div>
                                                    </button>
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
                                                    {/* Quick Preset Buttons */}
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

                                                {/* Instructions & Reset Button */}
                                                <div className="p-2 rounded-xl bg-purple-100/60 border border-purple-200/60 text-[10px] text-purple-900 leading-relaxed">
                                                    💡 {language === 'bn'
                                                        ? 'ক্যানভাসে ছবির ওপর আঙুল বা মাউস ড্র্যাগ করে নিখুঁতভাবে মুছুন বা ফেরত আনুন।'
                                                        : 'Drag over the photo on canvas to manually erase or restore details.'}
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
                                                    ? 'এআই কাটআউট থেকে কোনো অবাঞ্ছিত ব্যাকগ্রাউন্ড কণা মুছতে বা জামা-চুলের কোনো অংশ ফেরত আনতে ব্রাশ চালু করুন।'
                                                    : 'Enable brush to touch up leftover background pixels or restore clothing/hair edges.'}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* EDGE SMOOTHING & DE-FRINGE TUNING CONTROLS (Options 1 & 2) */}
                                {isBgRemoved && (
                                    <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-50/80 via-purple-50/50 to-blue-50/70 border border-purple-200/80 shadow-2xs space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                                <Sliders className="w-3.5 h-3.5 text-purple-600" />
                                                <span>{language === 'bn' ? 'বর্ডার স্মুথনেস ও এজ ফিক্স' : 'Edge Smoothing & Defringe'}</span>
                                            </span>
                                            <span className="text-[10px] font-mono font-bold text-purple-700 bg-white px-2 py-0.5 rounded-md border border-purple-200 shadow-2xs">
                                                {bgEdgeFeather}px {bgEdgeFeather === 0 ? (language === 'bn' ? '(শার্প)' : '(Sharp)') : (language === 'bn' ? '(স্মুথ)' : '(Smooth)')}
                                            </span>
                                        </div>

                                        {/* Feathering Slider */}
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between text-[11px] text-slate-700 font-semibold">
                                                <span>{language === 'bn' ? 'কিনারার কোমলতা (Feathering):' : 'Edge Feathering:'}</span>
                                                <span className="text-[10px] text-slate-500 font-normal">{language === 'bn' ? '০px থেকে ৮px' : '0px - 8px'}</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="0"
                                                max="8"
                                                step="1"
                                                value={bgEdgeFeather}
                                                onChange={(e) => setBgEdgeFeather(parseInt(e.target.value))}
                                                className="w-full accent-purple-600 cursor-pointer h-1.5 bg-purple-200/70 rounded-lg"
                                            />
                                            {/* Quick Preset Buttons */}
                                            <div className="grid grid-cols-4 gap-1 pt-0.5">
                                                {[
                                                    { label: language === 'bn' ? 'শার্প (০px)' : 'Sharp', val: 0 },
                                                    { label: language === 'bn' ? 'স্বাভাবিক (২px)' : 'Natural', val: 2 },
                                                    { label: language === 'bn' ? 'সফট (৪px)' : 'Soft', val: 4 },
                                                    { label: language === 'bn' ? 'ব্লেন্ড (৬px)' : 'Blend', val: 6 },
                                                ].map((preset) => (
                                                    <button
                                                        key={preset.val}
                                                        type="button"
                                                        onClick={() => setBgEdgeFeather(preset.val)}
                                                        className={`py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                                            bgEdgeFeather === preset.val
                                                                ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-purple-50'
                                                        }`}
                                                    >
                                                        {preset.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* De-fringe Halo Removal Toggle */}
                                        <label className="flex items-center justify-between pt-2 border-t border-purple-200/60 cursor-pointer select-none">
                                            <div className="flex-1 pr-2">
                                                <span className="text-xs font-bold text-slate-800 block">
                                                    {language === 'bn' ? 'হোয়াইট এজ ও হ্যালো রিমুভ (De-fringe)' : 'Remove Edge Halo (De-fringe)'}
                                                </span>
                                                <span className="text-[10px] text-slate-500 leading-tight block mt-0.5">
                                                    {language === 'bn' 
                                                        ? 'পেছনের আলোর বা ব্যাকগ্রাউন্ডের সাদা ছোপ রিমুভ করে বর্ডার ক্লিন রাখে।'
                                                        : 'Suppresses bright boundary bleeding for clean edges.'}
                                                </span>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={bgDeFringe}
                                                onChange={(e) => setBgDeFringe(e.target.checked)}
                                                className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer shrink-0"
                                            />
                                        </label>
                                    </div>
                                )}

                                {/* Background Style / Mode Selector */}
                                <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
                                    <label className="text-xs font-bold text-gray-800 flex items-center justify-between">
                                        <span className="flex items-center gap-1.5">
                                            <Palette className="w-3.5 h-3.5 text-purple-600" />
                                            <span>{language === 'bn' ? 'ব্যাকগ্রাউন্ডের স্টাইল' : 'Background Backdrop Style'}</span>
                                        </span>
                                        {!isBgRemoved && (
                                            <span className="text-[10px] text-amber-600 font-semibold">
                                                {language === 'bn' ? '(ব্যাকগ্রাউন্ড সরানোর পর কার্যকর)' : '(Active after BG removal)'}
                                            </span>
                                        )}
                                    </label>

                                    {/* Mode Grid */}
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'transparent', label: language === 'bn' ? 'স্বচ্ছ (স্বাভাবিক)' : 'Transparent', desc: language === 'bn' ? 'ফ্রেমের সাথে মিলবে' : 'Blends with frame' },
                                            { id: 'scene', label: language === 'bn' ? 'AI স্টুডিও সিন' : 'AI Studio Scene', desc: language === 'bn' ? '৮টি রেডি স্টুডিও দৃশ্য' : '8 curated backdrops' },
                                            { id: 'color', label: language === 'bn' ? 'সলিড কালার' : 'Studio Color', desc: language === 'bn' ? 'পাসপোর্ট / স্টুডিও' : 'Passport & studio' },
                                            { id: 'gradient', label: language === 'bn' ? 'গ্রেডিয়েন্ট' : 'Gradients', desc: language === 'bn' ? 'ভাইব্র্যান্ট পোস্টার' : 'Vibrant shade' },
                                            { id: 'blur', label: language === 'bn' ? 'বোকেহ ব্লার' : 'Portrait Blur', desc: language === 'bn' ? 'ডিএসএলআর ব্লার' : 'DSLR portrait' },
                                            ...(aiImageGenEnabled
                                                ? [{ id: 'custom_image', label: language === 'bn' ? '✨ AI প্রম্পট সিন' : '✨ AI Prompt BG', desc: language === 'bn' ? 'ক্লাউড AI দিয়ে তৈরি' : 'Custom AI scene' }]
                                                : []),
                                        ].map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => setBgMode(m.id as any)}
                                                className={`p-2.5 rounded-xl border text-left transition-all ${
                                                    bgMode === m.id
                                                        ? 'border-purple-600 bg-purple-50 text-purple-900 font-bold shadow-xs'
                                                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                                }`}
                                            >
                                                <div className="text-xs font-bold">{m.label}</div>
                                                <div className="text-[10px] text-slate-500 font-normal leading-tight mt-0.5">{m.desc}</div>
                                            </button>
                                        ))}
                                    </div>

                                    {/* Sub-controls based on active Mode */}
                                    {bgMode === 'color' && (
                                        <div className="space-y-2 pt-2 border-t border-slate-200/60 animate-in fade-in duration-150">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-bold text-slate-700">
                                                    {language === 'bn' ? 'স্টুডিও কালার নির্বাচন করুন:' : 'Choose Studio Color:'}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[10px] font-mono font-bold text-purple-700">{bgColor}</span>
                                                    <input
                                                        type="color"
                                                        value={bgColor}
                                                        onChange={(e) => setBgColor(e.target.value)}
                                                        className="w-6 h-6 rounded-lg cursor-pointer border border-slate-200 p-0"
                                                        title="Custom Color"
                                                    />
                                                </div>
                                            </div>

                                            {/* Studio Presets Swatches */}
                                            <div className="grid grid-cols-4 gap-1.5">
                                                {[
                                                    { name: language === 'bn' ? 'সাদা' : 'White', hex: '#FFFFFF' },
                                                    { name: language === 'bn' ? 'পাসপোর্ট নীল' : 'Passport Blue', hex: '#38BDF8' },
                                                    { name: language === 'bn' ? 'রয়্যাল নেভি' : 'Royal Navy', hex: '#1E3A8A' },
                                                    { name: language === 'bn' ? 'স্টুডিও গ্রে' : 'Studio Gray', hex: '#E2E8F0' },
                                                    { name: language === 'bn' ? 'ডার্ক স্লেট' : 'Dark Slate', hex: '#0F172A' },
                                                    { name: language === 'bn' ? 'লাল' : 'Crimson', hex: '#DC2626' },
                                                    { name: language === 'bn' ? 'সবুজ' : 'Islamic Green', hex: '#059669' },
                                                    { name: language === 'bn' ? 'গোল্ডেন' : 'Warm Gold', hex: '#D97706' },
                                                ].map((c) => (
                                                    <button
                                                        key={c.hex}
                                                        type="button"
                                                        onClick={() => setBgColor(c.hex)}
                                                        className={`py-1.5 px-1 rounded-xl text-[10px] font-bold border flex items-center justify-center gap-1 transition-all ${
                                                            bgColor.toLowerCase() === c.hex.toLowerCase()
                                                                ? 'border-purple-600 bg-purple-50 text-purple-900 shadow-2xs font-extrabold'
                                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <span 
                                                            className="w-2.5 h-2.5 rounded-full border border-black/10 shrink-0" 
                                                            style={{ backgroundColor: c.hex }} 
                                                        />
                                                        <span className="truncate">{c.name}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {bgMode === 'gradient' && (
                                        <div className="space-y-2 pt-2 border-t border-slate-200/60 animate-in fade-in duration-150">
                                            <span className="text-[11px] font-bold text-slate-700 block">
                                                {language === 'bn' ? 'ভাইব্র্যান্ট গ্রেডিয়েন্ট প্রিসেট:' : 'Vibrant Gradient Presets:'}
                                            </span>
                                            <div className="grid grid-cols-2 gap-2">
                                                {[
                                                    { name: 'Royal Navy', start: '#0F2027', end: '#2C5364' },
                                                    { name: 'Sunset Aura', start: '#F59E0B', end: '#DC2626' },
                                                    { name: 'Violet Studio', start: '#4C1D95', end: '#7C3AED' },
                                                    { name: 'Emerald Glow', start: '#064E3B', end: '#10B981' },
                                                    { name: 'National Red-Green', start: '#006A4E', end: '#DC2626' },
                                                    { name: 'Ocean Cyan', start: '#0369A1', end: '#06B6D4' },
                                                ].map((g) => (
                                                    <button
                                                        key={g.name}
                                                        type="button"
                                                        onClick={() => {
                                                            setBgGradStart(g.start);
                                                            setBgGradEnd(g.end);
                                                        }}
                                                        className={`p-2 rounded-xl border flex items-center gap-2 transition-all ${
                                                            bgGradStart === g.start && bgGradEnd === g.end
                                                                ? 'border-purple-600 ring-2 ring-purple-400 bg-purple-50 text-purple-950 font-bold'
                                                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                                        }`}
                                                    >
                                                        <div 
                                                            className="w-5 h-5 rounded-lg shrink-0 shadow-2xs border border-white/50" 
                                                            style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }} 
                                                        />
                                                        <span className="text-xs truncate font-semibold">{g.name}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {bgMode === 'scene' && (
                                        <div className="space-y-2 pt-2 border-t border-slate-200/60 animate-in fade-in duration-150">
                                            <span className="text-[11px] font-bold text-slate-700 block">
                                                {language === 'bn' ? 'রেডি স্টুডিও সিন বেছে নিন:' : 'Select Studio Backdrop Scene:'}
                                            </span>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                {STUDIO_BACKDROP_SCENES.map((sc) => (
                                                    <button
                                                        key={sc.id}
                                                        type="button"
                                                        onClick={() => setBgSceneId(sc.id)}
                                                        className={`p-2 rounded-xl border flex items-center gap-2 text-left transition-all ${
                                                            bgSceneId === sc.id
                                                                ? 'border-purple-600 ring-2 ring-purple-300 bg-purple-50 text-purple-950 font-bold'
                                                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                                        }`}
                                                    >
                                                        <span className="w-5 h-5 rounded-lg shrink-0 border border-white/40" style={{ background: sc.previewCss }} />
                                                        <span className="text-[11px] truncate">{language === 'bn' ? sc.labelBn : sc.labelEn}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {bgMode === 'custom_image' && aiImageGenEnabled && (
                                        <div className="space-y-2 pt-2 border-t border-slate-200/60 animate-in fade-in duration-150">
                                            <span className="text-[11px] font-bold text-slate-700 block">
                                                {language === 'bn' ? 'পছন্দের ব্যাকগ্রাউন্ড লিখে AI দিয়ে তৈরি করুন:' : 'Describe a custom AI studio backdrop:'}
                                            </span>
                                            <div className="flex gap-1.5">
                                                <input
                                                    type="text"
                                                    value={backdropPrompt}
                                                    onChange={(e) => setBackdropPrompt(e.target.value)}
                                                    placeholder="যেমন: ইসলামিক মসজিদ ও গোল্ডেন বোকেহ..."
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

                                    {bgMode === 'blur' && (
                                        <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-100 text-purple-900 space-y-1 animate-in fade-in duration-150">
                                            <p className="text-xs font-bold flex items-center gap-1.5">
                                                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                                                <span>{language === 'bn' ? 'ডিএসএলআর বোকেহ ব্লার সক্রিয়' : 'DSLR Bokeh Blur Active'}</span>
                                            </p>
                                            <p className="text-[11px] text-purple-700 leading-relaxed">
                                                {language === 'bn'
                                                    ? 'আপনার মূল ব্যাকগ্রাউন্ডটি সাবজেক্টের পেছনে সফট ব্লার হয়ে যাবে, যাতে পোর্ট্রেট লুক ফুটে ওঠে।'
                                                    : 'The original background blurs smoothly behind the cutout for a DSLR portrait aesthetic.'}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* CENTER: Main Canvas Workspace (On mobile: order-1, so it displays FIRST at the top!) */}
                    <div className="order-1 lg:order-2 lg:col-span-8 flex flex-col items-center w-full">
                        <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2 sm:p-6 flex flex-col items-center justify-center relative overflow-hidden">
                            {/* Canvas Container with Checkerboard background */}
                            <div 
                                className={`relative rounded-2xl overflow-hidden shadow-xl max-w-full touch-none select-none border-2 sm:border-4 border-white ${
                                    isBrushActive ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                                }`}
                                style={{
                                    backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                                    backgroundSize: '16px 16px',
                                    backgroundColor: '#F8FAFC',
                                }}
                            >
                                <div className="relative inline-block leading-none">
                                    <canvas
                                        ref={canvasRef}
                                        onMouseDown={handleMouseDown}
                                        onMouseMove={handleMouseMove}
                                        onMouseUp={handleMouseUp}
                                        onMouseLeave={handleMouseLeave}
                                        onTouchStart={handleTouchStart}
                                        onTouchMove={handleTouchMove}
                                        onTouchEnd={handleTouchEnd}
                                        className={`max-h-[380px] sm:max-h-[560px] max-w-full object-contain mx-auto touch-none select-none block ${
                                            isBrushActive ? 'cursor-crosshair' : 'cursor-move'
                                        }`}
                                    />

                                    {/* Snap-to-Center Alignment Guidelines (never exported) */}
                                    {snapGuides.x && (
                                        <div
                                            aria-hidden="true"
                                            className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-emerald-500/90 shadow-[0_0_6px_rgba(16,185,129,0.75)] z-20"
                                        />
                                    )}
                                    {snapGuides.y && (
                                        <div
                                            aria-hidden="true"
                                            className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-emerald-500/90 shadow-[0_0_6px_rgba(16,185,129,0.75)] z-20"
                                        />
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

                                {/* Upload Prompt Overlay if no user photo loaded yet */}
                                {!userImage && (
                                    isEventNotice ? (
                                        <label 
                                            style={{
                                                left: `calc(50% + ${(effectiveSlots.photo_slot.x / 1080) * 100}% - ${(effectiveSlots.photo_slot.width || 40.5) / 2}%)`,
                                                top: `calc(50% + ${(effectiveSlots.photo_slot.y / 1080) * 100}% - ${(effectiveSlots.photo_slot.height || 60) / 2}%)`,
                                                width: `${effectiveSlots.photo_slot.width || 40.5}%`,
                                                height: `${effectiveSlots.photo_slot.height || 60}%`,
                                                borderRadius: getShapeBorderRadius(effectiveSlots.photo_slot.shape, effectiveSlots.photo_slot.border_radius),
                                            }}
                                            className="absolute flex flex-col items-center justify-center p-2.5 sm:p-3 text-center cursor-pointer transition-all hover:bg-blue-50/50 border-2 border-dashed border-blue-400 bg-blue-50/40 backdrop-blur-2xs group shadow-inner overflow-hidden"
                                        >
                                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-1.5 shadow-md group-hover:scale-110 transition-transform">
                                                <Upload className="w-5 h-5" />
                                            </div>
                                            <h4 className="text-xs font-black text-blue-950">
                                                {language === 'bn' ? 'ছবি আপলোড করুন' : 'Upload Photo'}
                                            </h4>
                                            <p className="text-[10px] text-blue-800 mt-0.5 max-w-[130px] leading-tight hidden sm:block">
                                                {language === 'bn' ? (effectiveSlots.photo_slot.hint || 'ছবি নির্বাচন করতে ক্লিক করুন') : 'Click to select photo for cutout'}
                                            </p>
                                            <span className="mt-1.5 sm:mt-2.5 px-3 py-1 bg-blue-600 text-white rounded-xl text-[10px] font-black shadow-xs group-hover:bg-blue-700">
                                                Select Photo
                                            </span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                            />
                                        </label>
                                    ) : (
                                        <label className="absolute inset-0 bg-white/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-all hover:bg-white/60">
                                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center mb-2.5 shadow-xs">
                                                <Upload className="w-7 h-7 sm:w-8 sm:h-8" />
                                            </div>
                                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                                {language === 'bn' ? 'আপনার ছবি আপলোড করুন' : t('uploadPhoto')}
                                            </h3>
                                            <p className="text-[11px] sm:text-xs text-slate-500 max-w-xs mt-1">
                                                {language === 'bn' ? 'এখানে ট্যাপ করে গ্যালারি থেকে ছবি যোগ করুন' : t('dragDropNotice')}
                                            </p>
                                            <span className="mt-3 px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-purple-700">
                                                Select Photo
                                            </span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                            />
                                        </label>
                                    )
                                )}
                            </div>

                            {/* Canvas Helper Instruction & Quick Action Bar */}
                            <div className="w-full mt-3 space-y-2">
                                {userImage ? (
                                    <>
                                        <p className="text-[11px] font-medium text-slate-500 flex items-center justify-center gap-1.5 select-none text-center">
                                            {isBrushActive ? (
                                                <>
                                                    <Eraser className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                                    <span className="text-purple-700 font-bold">
                                                        {language === 'bn'
                                                            ? `ব্রাশ মোড চালু (${brushMode === 'erase' ? '🧹 অতিরিক্ত অংশ মুছতে' : '🖌️ মুছে যাওয়া অংশ ফেরাতে'} ছবির ওপর ড্র্যাগ করুন)`
                                                            : `Brush mode on (${brushMode === 'erase' ? 'Drag on photo to erase leftovers' : 'Drag on photo to restore details'})`}
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <Move className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                                    <span>
                                                        {language === 'bn'
                                                            ? '👆 ফ্রেমের ওপর আঙুল বা মাউস দিয়ে টেনে ছবি ঠিক জায়গায় বসান'
                                                            : 'Drag your photo with touch or mouse to position it nicely'}
                                                    </span>
                                                </>
                                            )}
                                        </p>

                                        {/* Quick Action Toolbar directly under Canvas */}
                                        <div className="p-1.5 sm:p-2 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1.5 scrollbar-none [-webkit-overflow-scrolling:touch] shadow-2xs">
                                            {/* Auto Fit Button */}
                                            <button
                                                type="button"
                                                onClick={handleAutoCenter}
                                                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-purple-700 bg-white hover:bg-purple-50 border border-purple-200/80 rounded-xl transition-all active:scale-95 shadow-2xs shrink-0 whitespace-nowrap"
                                                title="Auto Center & Fit"
                                            >
                                                <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                                <span>{language === 'bn' ? '🎯 অটো ফিট' : 'Auto Fit'}</span>
                                            </button>

                                            {/* AI Background Removal / Studio Button (Controlled by Super-Admin) */}
                                            {enableAiBgRemoval && (
                                                <button
                                                    type="button"
                                                    onClick={isBgRemoved ? () => setActiveTab('bg') : handleRemoveBackground}
                                                    disabled={isRemovingBg}
                                                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all active:scale-95 shadow-2xs shrink-0 whitespace-nowrap cursor-pointer ${
                                                        isBgRemoved
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                                            : 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 text-white hover:opacity-95 shadow-purple-600/20'
                                                    }`}
                                                    title={isBgRemoved ? (language === 'bn' ? 'ব্যাকগ্রাউন্ড এডিটর' : 'Background Studio') : (language === 'bn' ? 'এআই দিয়ে ব্যাকগ্রাউন্ড সরান' : 'Remove BG with AI')}
                                                >
                                                    {isRemovingBg ? (
                                                        <>
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                                            <span>{bgRemovalProgress}% {language === 'bn' ? 'মুছে যাচ্ছে...' : 'Removing...'}</span>
                                                        </>
                                                    ) : isBgRemoved ? (
                                                        <>
                                                            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                                            <span>{language === 'bn' ? '✨ ব্যাকগ্রাউন্ড স্টুডিও' : '✨ BG Studio'}</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
                                                            <span>{language === 'bn' ? '✨ ব্যাকগ্রাউন্ড সরান' : '✨ Remove BG'}</span>
                                                        </>
                                                    )}
                                                </button>
                                            )}

                                            {/* Quick Manual Eraser Brush Shortcut */}
                                            {enableAiBgRemoval && (
                                                <button
                                                    type="button"
                                                    onClick={handleToggleBrush}
                                                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all active:scale-95 shadow-2xs shrink-0 whitespace-nowrap cursor-pointer ${
                                                        isBrushActive
                                                            ? 'bg-purple-600 text-white shadow-purple-600/30 ring-2 ring-purple-400'
                                                            : 'bg-white text-purple-700 border border-purple-200 hover:bg-purple-50'
                                                    }`}
                                                    title={language === 'bn' ? 'ম্যানুয়াল ইরেজার/রিস্টোর ব্রাশ' : 'Manual Eraser & Restore Brush'}
                                                >
                                                    <Eraser className="w-3.5 h-3.5 shrink-0" />
                                                    <span>
                                                        {isBrushActive
                                                            ? (language === 'bn' ? 'ব্রাশ চালু' : 'Brush Active')
                                                            : (language === 'bn' ? '🧹 ম্যানুয়াল ব্রাশ' : '🧹 Eraser Brush')}
                                                    </span>
                                                </button>
                                            )}

                                            {/* Quick Zoom */}
                                            <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200/80 shadow-2xs shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setZoom(Math.max(0.2, zoom - 0.1))}
                                                    className="w-6 h-6 rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center font-bold"
                                                    title={t('zoomOut')}
                                                >
                                                    <Minus className="w-3.5 h-3.5" />
                                                </button>
                                                <span className="text-[11px] font-mono font-bold text-slate-700 px-1">
                                                    {Math.round(zoom * 100)}%
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setZoom(Math.min(3, zoom + 0.1))}
                                                    className="w-6 h-6 rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center font-bold"
                                                    title={t('zoomIn')}
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                </button>
                                            </div>

                                            {/* Quick Rotate */}
                                            <button
                                                type="button"
                                                onClick={() => setRotation((prev) => (prev + 90) % 360)}
                                                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-brand-50 hover:text-brand-700 border border-slate-200/80 rounded-xl transition-all active:scale-95 shadow-2xs shrink-0 whitespace-nowrap"
                                                title={t('rotateControls')}
                                            >
                                                <RotateCw className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                                <span>৯০°</span>
                                            </button>

                                            {/* Change Photo */}
                                            <label className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-brand-50 hover:text-brand-700 border border-slate-200/80 rounded-xl cursor-pointer transition-all active:scale-95 shadow-2xs shrink-0 whitespace-nowrap">
                                                <Upload className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                                <span>{language === 'bn' ? 'ছবি পরিবর্তন' : 'Change Photo'}</span>
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                                />
                                            </label>

                                            {/* Drag Target Switcher when Custom Text enabled */}
                                            {enableText && primaryText.trim() && (
                                                <button
                                                    type="button"
                                                    onClick={() => setDragTarget((prev) => (prev === 'photo' ? 'text' : 'photo'))}
                                                    className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl border transition-all shrink-0 whitespace-nowrap ${
                                                        dragTarget === 'text'
                                                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                                                            : 'bg-white text-slate-700 border-slate-200/80 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    <Move className="w-3.5 h-3.5 shrink-0" />
                                                    <span>
                                                        {dragTarget === 'text'
                                                            ? (language === 'bn' ? 'মুভ: লেখা' : 'Move: Text')
                                                            : (language === 'bn' ? 'মুভ: ছবি' : 'Move: Photo')}
                                                    </span>
                                                </button>
                                            )}

                                            {/* Hold-to-Preview Demo Button */}
                                            <button
                                                type="button"
                                                onMouseDown={() => setIsDemoPreview(true)}
                                                onMouseUp={() => setIsDemoPreview(false)}
                                                onMouseLeave={() => setIsDemoPreview(false)}
                                                onTouchStart={() => setIsDemoPreview(true)}
                                                onTouchEnd={() => setIsDemoPreview(false)}
                                                className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl border transition-all shrink-0 whitespace-nowrap select-none ${
                                                    isDemoPreview
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                                                }`}
                                            >
                                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                                <span>{language === 'bn' ? 'চাপ দিয়ে ডেমো দেখুন' : 'Hold for Demo'}</span>
                                            </button>
                                        </div>

                                        {/* Hidden QR Canvas Source for Canvas Compositing */}
                                        {enableCanvasQr && canvasQrUrl.trim() && (
                                            <div ref={qrCanvasRef} className="hidden" aria-hidden="true">
                                                <QRCodeCanvas value={canvasQrUrl.trim()} size={256} includeMargin />
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="flex items-center justify-center pt-1">
                                        <label className="flex items-center gap-2 px-5 py-2.5 emerald-gradient text-white font-extrabold text-xs rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                                            <Upload className="w-4 h-4" />
                                            <span>{language === 'bn' ? '📷 আপনার ছবি নির্বাচন করুন' : '📷 Select Your Photo'}</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                            />
                                        </label>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* ============================================================== */}
            {/* STICKY MOBILE BOTTOM ACTION DOCK (Always visible at the bottom) */}
            {/* ============================================================== */}
            <div className="block lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 p-2 sm:p-3 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_30px_rgba(0,0,0,0.12)]">
                <div className="max-w-md mx-auto flex items-center gap-1.5 sm:gap-2">
                    {!userImage ? (
                        <label className="w-full flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-3 sm:px-4 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-purple-600/30 transition-all cursor-pointer truncate">
                            <Upload className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5] shrink-0" />
                            <span className="truncate">{language === 'bn' ? '📷 আপনার ছবি নির্বাচন করুন' : '📷 Select Your Photo'}</span>
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                            />
                        </label>
                    ) : (
                        <>
                            <label className="flex items-center justify-center gap-1 py-2.5 sm:py-3 px-2 sm:px-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold text-xs shrink-0 transition-all cursor-pointer border border-slate-200">
                                <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-600 shrink-0" />
                                <span className="whitespace-nowrap">{language === 'bn' ? 'পরিবর্তন' : 'Change'}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                />
                            </label>

                            <button
                                onClick={handleDownload}
                                disabled={isDownloading}
                                className="flex-1 min-w-0 flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 sm:py-3 px-2.5 sm:px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 active:scale-95 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50"
                            >
                                <Download className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5] shrink-0" />
                                <span className="truncate">
                                    {isDownloading 
                                        ? (language === 'bn' ? 'তৈরি হচ্ছে...' : 'Processing...') 
                                        : (language === 'bn' ? '📥 ফ্রেম ডাউনলোড' : '📥 Download Photo')}
                                </span>
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* DOWNLOAD SUCCESS MODAL - Ultra-Polished, Never-clipped, Scrollable & Beautiful */}
            {showSuccessModal && (
                <div 
                    className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-900/80 backdrop-blur-sm p-3 sm:p-6 flex items-end sm:items-center justify-center animate-in fade-in duration-200"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setShowSuccessModal(false);
                    }}
                >
                    <div 
                        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-auto max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200"
                        role="dialog"
                        aria-modal="true"
                    >
                        {/* Modal Header */}
                        <div className="relative pt-5 pb-3 px-5 text-center border-b border-slate-100 bg-gradient-to-b from-emerald-50/70 via-emerald-50/20 to-white shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowSuccessModal(false)}
                                className="absolute top-3.5 right-3.5 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-all active:scale-90"
                                title={language === 'bn' ? 'বন্ধ করুন' : 'Close'}
                            >
                                <X className="w-5 h-5" />
                            </button>

                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-2 shadow-2xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{language === 'bn' ? 'ডাউনলোড সফল হয়েছে' : 'Download Complete'}</span>
                            </div>

                            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                                {language === 'bn' ? '🎉 আপনার ছবি প্রস্তুত!' : t('successTitle')}
                            </h2>
                            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                                {language === 'bn' ? 'কাস্টমাইজড ফ্রেমযুক্ত ছবিটি আপনার ডিভাইসে সংরক্ষিত হয়েছে।' : t('successSubtitle')}
                            </p>
                        </div>

                        {/* Modal Scrollable Body - with generous pb-10 so nothing is ever cut off */}
                        <div className="overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3.5 text-center pb-10">
                            {/* Preview of downloaded photo */}
                            {downloadedImageUrl && (
                                <div className="relative w-36 h-36 sm:w-40 sm:h-40 mx-auto rounded-2xl overflow-hidden border-2 border-violet-100 shadow-md ring-4 ring-violet-50/70 bg-slate-900">
                                    <img src={downloadedImageUrl} alt="Generated Frame" className="w-full h-full object-contain" />
                                    <span className="absolute bottom-1.5 inset-x-2 py-0.5 px-1.5 rounded-lg bg-black/60 backdrop-blur-xs text-[10px] font-bold text-white flex items-center justify-center gap-1">
                                        <Check className="w-2.5 h-2.5 text-emerald-400" /> {language === 'bn' ? 'সংরক্ষিত' : 'Saved'}
                                    </span>
                                </div>
                            )}

                            {/* Community Showcase Status Card & CTA */}
                            {shareToGallery && (
                                <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50/90 via-indigo-50/60 to-purple-50/90 p-3.5 text-left space-y-2.5 shadow-2xs">
                                    <div className="flex items-start gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0 mt-0.5">
                                            {isUploadingShowcase ? (
                                                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                                            ) : (
                                                <Sparkles className="w-4 h-4 fill-purple-500 text-purple-600 animate-pulse" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-bold text-purple-950">
                                                {isUploadingShowcase
                                                    ? (language === 'bn' ? 'কমিউনিটি ওয়ালে ছবি যুক্ত হচ্ছে...' : 'Adding to Community Wall...')
                                                    : showcaseSubmittedStatus === 'pending'
                                                        ? (language === 'bn' ? 'ছবি জমা হয়েছে (অনুমোদনের পর দৃশ্যমান হবে)' : 'Submitted for review')
                                                        : showcaseSubmittedStatus === 'error'
                                                            ? (language === 'bn' ? 'কমিউনিটি ওয়ালে যুক্ত হতে সমস্যা হয়েছে' : 'Upload issue encountered')
                                                            : (language === 'bn' ? 'ধন্যবাদ! আপনার ছবি সফলভাবে কমিউনিটি ওয়ালে যুক্ত হয়েছে।' : 'Featured on Community Wall!')}
                                            </p>
                                            <p className="text-[11px] text-purple-700 mt-0.5">
                                                {language === 'bn' ? 'ক্যাম্পেইনের কমিউনিটি ওয়ালে অন্যান্য সমর্থকদের সাথে আপনার ছবি প্রদর্শিত হচ্ছে।' : 'Your photo is featured alongside other campaign supporters.'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* View on Community Wall Button */}
                                    <button
                                        type="button"
                                        onClick={handleGoToCommunityWall}
                                        disabled={isUploadingShowcase}
                                        className="w-full py-2.5 px-4 text-xs font-black text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-700 hover:to-indigo-800 rounded-xl shadow-md shadow-purple-600/20 flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-70 cursor-pointer"
                                    >
                                        {isUploadingShowcase ? (
                                            <>
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                <span>{language === 'bn' ? 'অপেক্ষা করুন...' : 'Please wait...'}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                                                <span>{language === 'bn' ? '👀 কমিউনিটি ওয়ালে নিজের ছবি দেখুন' : '👀 View on Community Wall'}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            {/* Download Dialog Sponsor Ad Placement */}
                            <div className="w-full">
                                <AdSlot slot="download_success_modal" className="my-1 max-w-sm mx-auto" />
                            </div>

                            {/* 1-Click Social Caption Box & Direct Share */}
                            <div className="p-3 bg-slate-50/90 rounded-2xl border border-slate-200/80 text-left space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                                        <MessageCircle className="w-3.5 h-3.5 text-violet-600" />
                                        <span>{language === 'bn' ? 'পোস্ট করার ক্যাপশন' : 'Share with Caption'}</span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard.writeText(studioCaption);
                                            setCaptionCopied(true);
                                            setTimeout(() => setCaptionCopied(false), 2500);
                                        }}
                                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 ${
                                            captionCopied ? 'bg-green-600 text-white' : 'bg-violet-600 text-white hover:bg-violet-700 shadow-2xs'
                                        }`}
                                    >
                                        {captionCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                        <span>{captionCopied ? (language === 'bn' ? 'কপিকৃত!' : 'Copied!') : (language === 'bn' ? 'কপি' : 'Copy')}</span>
                                    </button>
                                </div>
                                <p className="text-[11px] text-slate-700 font-mono line-clamp-2 select-all bg-white p-2 rounded-xl border border-slate-200/70">
                                    {studioCaption}
                                </p>

                                {/* Share Buttons */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                                    <button
                                        type="button"
                                        onClick={handleNativeShare}
                                        className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white font-bold text-xs shadow-xs active:scale-95 transition-all"
                                    >
                                        <Share2 className="w-3.5 h-3.5" />
                                        <span>{language === 'bn' ? 'শেয়ার' : 'Share'}</span>
                                    </button>
                                    <a
                                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin + `/campaigns/${campaign.slug}` : '')}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl bg-[#1877F2] hover:opacity-95 text-white font-bold text-xs shadow-xs active:scale-95 transition-all"
                                    >
                                        <span>Facebook</span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={handleWhatsAppShare}
                                        className="flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl bg-[#25D366] hover:opacity-95 text-white font-bold text-xs shadow-xs active:scale-95 transition-all"
                                    >
                                        <MessageCircle className="w-3.5 h-3.5" />
                                        <span>WhatsApp</span>
                                    </button>
                                    <a
                                        href={`https://t.me/share/url?url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin + `/campaigns/${campaign.slug}` : '')}&text=${encodeURIComponent(studioCaption)}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl bg-[#0088cc] hover:opacity-95 text-white font-bold text-xs shadow-xs active:scale-95 transition-all"
                                    >
                                        <span>Telegram</span>
                                    </a>
                                </div>
                            </div>

                            {/* Secondary Actions & Bottom Navigation Link */}
                            <div className="space-y-2.5 pt-1">
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={handleDownload}
                                        className="py-2.5 px-3 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>{t('downloadAgain')}</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setShowSuccessModal(false)}
                                        className="py-2.5 px-3 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5"
                                    >
                                        <RefreshCw className="w-3.5 h-3.5" />
                                        <span>{t('createAnother')}</span>
                                    </button>
                                </div>

                                <div className="pt-2 pb-6">
                                    <Link
                                        href={`/campaigns/${campaign.slug}`}
                                        className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline transition-colors py-1.5 px-3.5 rounded-xl hover:bg-brand-50"
                                    >
                                        <span>{language === 'bn' ? '← ক্যাম্পেইন বিস্তারিত পাতায় যান' : '← ' + t('campaignDetails')}</span>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

