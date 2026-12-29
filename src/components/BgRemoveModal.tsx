import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Hand, Loader2, Paintbrush, Pipette, Redo2, RefreshCw, RotateCcw, Scissors, Sparkles, Undo2, Wand2, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  checkBgRemoveBackend,
  downloadRmbgModel,
  visionAnalyze,
  visionExtract,
  type VisionAnalyzeResult,
} from '../services/tauriBridge';
import { translateBackendMessage, useI18n } from '../i18n';
import { pickRandomPreviewImageKey, previewImageModules } from '../utils/previewImages';
import type { BannerDocument } from '../types/editor';

interface BgRemoveModalProps {
  imageSrc: string;
  canvasBg?: BannerDocument['background'];
  onApply: (newDataUrl: string, mode: 'replace' | 'newLayer') => void;
  onClose: () => void;
  onOpenSettings?: () => void;
}

interface BrushStroke {
  isErase: boolean;
  radiusNormalized: number;
  points: number[][];
}

export const BgRemoveModal: React.FC<BgRemoveModalProps> = ({ imageSrc, canvasBg, onApply, onClose, onOpenSettings }) => {
  const { lang, tr } = useI18n();
  const [showApiKeyPrompt, setShowApiKeyPrompt] = useState(false);
  const [showBirefnetNotice, setShowBirefnetNotice] = useState(false);
  const [backendInfo, setBackendInfo] = useState<{
    backend: string;
    hasVision?: boolean;
    hasOnnx?: boolean;
    hasOnnxFp32?: boolean;
    hasBirefnet?: boolean;
    hasU2net?: boolean;
    hasRembgApi?: boolean;
    onnxAccelerator?: string;
    onnxModelPath?: string;
    message: string;
  } | null>(null);
  const [aiEngine, setAiEngine] = useState<'apple-vision' | 'onnx-local' | 'rembg-api'>('apple-vision');
  const [onnxQuality, setOnnxQuality] = useState<'fast' | 'fp32' | 'birefnet' | 'u2net'>('fast');
  const [rembgType, setRembgType] = useState<'auto' | 'person' | 'product' | 'car' | 'animal'>('auto');
  const [downloadingOnnx, setDownloadingOnnx] = useState(false);
  const autoDownloadRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<VisionAnalyzeResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [threshold, setThreshold] = useState(0.5);
  const [edgeShift, setEdgeShift] = useState(0);
  const [feather, setFeather] = useState(0);
  const [trim, setTrim] = useState(true);
  const [tool, setTool] = useState<'select' | 'pan' | 'eyedropper' | 'quickSelect' | 'erase' | 'restore'>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [spaceHeld, setSpaceHeld] = useState(false);
  const panningRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [brushSize, setBrushSize] = useState(0.03);
  const [brushCursor, setBrushCursor] = useState<{ x: number; y: number; diameter: number } | null>(null);
  const lastBrushRectWidthRef = useRef<number>(640);
  const [strokes, setStrokes] = useState<BrushStroke[]>([]);

  // Chroma/color removal controls (available on all platforms alongside Apple Vision / ONNX)
  const [removeMethod, setRemoveMethod] = useState<'ai' | 'color'>('ai');
  const [chromaColor, setChromaColor] = useState('#FFFFFF');
  const [chromaTolerance, setChromaTolerance] = useState(28);
  const [quickSelTolerance, setQuickSelTolerance] = useState(32);
  const [quickSelCount, setQuickSelCount] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>(imageSrc);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const previewSeqRef = useRef(0);
  const srcPixelsRef = useRef<{ w: number; h: number; data: Uint8ClampedArray } | null>(null);
  const quickMaskRef = useRef<Uint8Array | null>(null);
  const erasedMaskRef = useRef<Uint8Array | null>(null);
  interface ModalSnap {
    analysis: VisionAnalyzeResult | null;
    selectedIds: number[];
    liveMaskReady: boolean;
    previewUrl: string;
    strokes: BrushStroke[];
    erased: Uint8Array | null;
    removeMethod: 'ai' | 'color';
    chromaActive: boolean;
    chromaColor: string;
    chromaTolerance: number;
    threshold: number;
    edgeShift: number;
    feather: number;
  }

  const [chromaActive, setChromaActive] = useState(false);
  const [liveMaskReady, setLiveMaskReady] = useState(false);
  const [liveUpdating, setLiveUpdating] = useState(false);
  const modalPastRef = useRef<ModalSnap[]>([]);
  const modalFutureRef = useRef<ModalSnap[]>([]);
  const [, setHistoryTick] = useState(0);
  const modalStateRef = useRef({
    analysis,
    selectedIds,
    liveMaskReady,
    previewUrl,
    strokes,
    removeMethod,
    chromaActive,
    chromaColor,
    chromaTolerance,
    threshold,
    edgeShift,
    feather,
  });
  modalStateRef.current = {
    analysis,
    selectedIds,
    liveMaskReady,
    previewUrl,
    strokes,
    removeMethod,
    chromaActive,
    chromaColor,
    chromaTolerance,
    threshold,
    edgeShift,
    feather,
  };

  const captureModalSnap = (): ModalSnap => ({
    analysis: modalStateRef.current.analysis,
    selectedIds: [...modalStateRef.current.selectedIds],
    liveMaskReady: modalStateRef.current.liveMaskReady,
    previewUrl: modalStateRef.current.previewUrl,
    strokes: modalStateRef.current.strokes.map((s) => ({ ...s, points: s.points.map((p) => [...p]) })),
    erased: erasedMaskRef.current ? new Uint8Array(erasedMaskRef.current) : null,
    removeMethod: modalStateRef.current.removeMethod,
    chromaActive: modalStateRef.current.chromaActive,
    chromaColor: modalStateRef.current.chromaColor,
    chromaTolerance: modalStateRef.current.chromaTolerance,
    threshold: modalStateRef.current.threshold,
    edgeShift: modalStateRef.current.edgeShift,
    feather: modalStateRef.current.feather,
  });

  const pushModalHistory = (snap?: ModalSnap) => {
    modalPastRef.current = [...modalPastRef.current.slice(-49), snap ?? captureModalSnap()];
    modalFutureRef.current = [];
    setHistoryTick((t) => t + 1);
  };

  const applyModalSnap = (snap: ModalSnap) => {
    previewSeqRef.current += 1;
    setLiveUpdating(false);
    setAnalysis(snap.analysis);
    setSelectedIds(snap.selectedIds);
    setLiveMaskReady(snap.liveMaskReady);
    setPreviewUrl(snap.previewUrl);
    setStrokes(snap.strokes);
    if (snap.erased) {
      erasedMaskRef.current = new Uint8Array(snap.erased);
    } else if (erasedMaskRef.current) {
      erasedMaskRef.current.fill(0);
    }
    setRemoveMethod(snap.removeMethod);
    setChromaActive(snap.chromaActive);
    setChromaColor(snap.chromaColor);
    setChromaTolerance(snap.chromaTolerance);
    setThreshold(snap.threshold);
    setEdgeShift(snap.edgeShift);
    setFeather(snap.feather);
    window.setTimeout(() => renderOverlayCanvas(), 0);
    setHistoryTick((t) => t + 1);
  };

  const doModalUndo = () => {
    const prev = modalPastRef.current.pop();
    if (!prev) return;
    modalFutureRef.current.push(captureModalSnap());
    applyModalSnap(prev);
  };

  const doModalRedo = () => {
    const next = modalFutureRef.current.pop();
    if (!next) return;
    modalPastRef.current.push(captureModalSnap());
    applyModalSnap(next);
  };

  const hasBgRemoved = Boolean(analysis || liveMaskReady || chromaActive || strokes.length > 0);

  const handleResetBgRemove = () => {
    if (!hasBgRemoved || loading) return;
    pushModalHistory();
    previewSeqRef.current += 1;
    setLiveUpdating(false);
    setAnalysis(null);
    setSelectedIds([]);
    setLiveMaskReady(false);
    setChromaActive(false);
    setStrokes([]);
    if (erasedMaskRef.current) erasedMaskRef.current.fill(0);
    if (quickMaskRef.current) quickMaskRef.current.fill(0);
    setQuickSelCount(0);
    setThreshold(0.5);
    setEdgeShift(0);
    setFeather(0);
    setPreviewUrl(imageSrc);
    setError(null);
    window.setTimeout(() => renderOverlayCanvas(), 0);
  };
  const [previewBgMode, setPreviewBgMode] = useState<'canvas' | 'transparent' | 'solid' | 'image'>('transparent');
  const [previewSolidColor, setPreviewSolidColor] = useState('#1f2430');
  const [randomImageKey, setRandomImageKey] = useState<string | null>(null);
  const [randomImageUrl, setRandomImageUrl] = useState<string | null>(null);

  const changePreviewImage = () => {
    const next = pickRandomPreviewImageKey(randomImageKey);
    if (next) setRandomImageKey(next);
  };

  useEffect(() => {
    if (previewBgMode === 'image' && !randomImageKey) {
      const next = pickRandomPreviewImageKey();
      if (next) setRandomImageKey(next);
    }
  }, [previewBgMode, randomImageKey]);

  useEffect(() => {
    if (!randomImageKey) return;
    let cancelled = false;
    previewImageModules[randomImageKey]?.()
      .then((url) => {
        if (!cancelled) setRandomImageUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [randomImageKey]);

  const previewBgStyle = useMemo<React.CSSProperties>(() => {
    if (previewBgMode === 'canvas' && canvasBg) {
      if (canvasBg.mode === 'transparent') return {};
      if (canvasBg.mode === 'gradient') {
        const c1 = canvasBg.color1 ?? '#111827';
        const c2 = canvasBg.color2 ?? '#334155';
        const angle = canvasBg.gradientAngle ?? 135;
        return { backgroundImage: `linear-gradient(${angle}deg, ${c1}, ${c2})` };
      }
      if (canvasBg.mode === 'image' && canvasBg.image?.src) {
        return {
          backgroundImage: `url("${canvasBg.image.src}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: canvasBg.color1 ?? '#000000',
        };
      }
      return { backgroundColor: canvasBg.color1 ?? '#14171f' };
    }
    if (previewBgMode === 'solid') {
      return { backgroundColor: previewSolidColor };
    }
    if (previewBgMode === 'image') {
      return randomImageUrl
        ? {
            backgroundImage: `url("${randomImageUrl}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundColor: '#000000',
          }
        : { backgroundColor: '#000000' };
    }
    return {};
  }, [previewBgMode, canvasBg, previewSolidColor, randomImageUrl]);

  useEffect(() => {
    checkBgRemoveBackend().then((info) => {
      setBackendInfo(info);
      if (!info.hasVision && info.hasOnnx) setAiEngine('onnx-local');
      else setAiEngine('apple-vision');

      // Automatically install ONNX model in background if missing (no manual setup required)
      if (!info.hasOnnx && !autoDownloadRef.current) {
        autoDownloadRef.current = true;
        setDownloadingOnnx(true);
        downloadRmbgModel()
          .then(() => checkBgRemoveBackend())
          .then((updated) => {
            setBackendInfo(updated);
            if (updated.hasOnnx && !updated.hasVision) setAiEngine('onnx-local');
          })
          .catch(() => {
            // Leave manual retry button available if offline
          })
          .finally(() => setDownloadingOnnx(false));
      }
    });
  }, []);

  const hasVision = Boolean(backendInfo?.hasVision ?? backendInfo?.backend === 'apple-vision');
  const hasOnnx = Boolean(backendInfo?.hasOnnx ?? backendInfo?.backend === 'onnx-local');
  const hasOnnxFp32 = Boolean(backendInfo?.hasOnnxFp32);
  const hasBirefnet = Boolean(backendInfo?.hasBirefnet);
  const hasU2net = Boolean(backendInfo?.hasU2net);
  const hasRembgApi = Boolean(backendInfo?.hasRembgApi);
  const isOnnx = aiEngine === 'onnx-local' && (hasOnnx || hasOnnxFp32 || hasBirefnet || hasU2net);
  const isRembgApi = aiEngine === 'rembg-api' && hasRembgApi;
  const isVision = hasVision || hasOnnx || hasOnnxFp32 || hasBirefnet || hasU2net || hasRembgApi;

  const [scanGrid, setScanGrid] = useState({ cols: 16, rows: 16 });
  const [activeScanCells, setActiveScanCells] = useState<Map<number, string>>(() => new Map());
  const [scanOverlayVisible, setScanOverlayVisible] = useState(false);
  const [scanOverlayActive, setScanOverlayActive] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const palette = [
      'rgba(56, 189, 248, 0.55)',
      'rgba(251, 191, 36, 0.5)',
      'rgba(255, 255, 255, 0.52)',
      'rgba(52, 211, 153, 0.5)',
    ];
    if (!loading) {
      setActiveScanCells(new Map());
      setScanOverlayActive(false);
      const t = window.setTimeout(() => setScanOverlayVisible(false), 340);
      return () => window.clearTimeout(t);
    }
    const startMs = performance.now();
    setElapsedMs(0);
    const timerId = window.setInterval(() => {
      setElapsedMs(performance.now() - startMs);
    }, 100);
    const rect = canvasRef.current?.getBoundingClientRect();
    const cellStep = 26;
    const cols = Math.max(8, Math.ceil((rect?.width || 400) / cellStep));
    const rows = Math.max(8, Math.ceil((rect?.height || 400) / cellStep));
    const total = cols * rows;
    setScanGrid({ cols, rows });
    setScanOverlayVisible(true);
    setActiveScanCells(new Map());
    const raf = requestAnimationFrame(() => setScanOverlayActive(true));
    let intervalId: number | undefined;
    const startTimer = window.setTimeout(() => {
      const tick = () => {
        const count = 1 + Math.floor(Math.random() * 20); // 1..20 squares per tick
        const next = new Map<number, string>();
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * total);
          next.set(idx, palette[Math.floor(Math.random() * palette.length)]);
        }
        setActiveScanCells(next);
      };
      tick();
      intervalId = window.setInterval(tick, 180);
    }, 260);
    return () => {
      window.clearInterval(timerId);
      cancelAnimationFrame(raf);
      window.clearTimeout(startTimer);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [loading]);

  const runVisionAnalyze = async () => {
    const beforeSnap = captureModalSnap();
    setLoading(true);
    setError(null);
    setLiveMaskReady(false);
    try {
      const res = await visionAnalyze(imageSrc, undefined, aiEngine, onnxQuality, rembgType);
      pushModalHistory(beforeSnap);
      setAnalysis(res);
      setSelectedIds(res.instanceIds);
      if (aiEngine === 'rembg-api') {
        const sp = srcPixelsRef.current;
        if (sp && res.maskBase64) {
          const bin = atob(res.maskBase64);
          const mw = res.maskWidth;
          const mh = res.maskHeight;
          const c = document.createElement('canvas');
          c.width = sp.w;
          c.height = sp.h;
          const ctx = c.getContext('2d');
          if (ctx) {
            const imgData = ctx.createImageData(sp.w, sp.h);
            const d = imgData.data;
            d.set(sp.data);
            for (let y = 0; y < sp.h; y++) {
              const my = Math.min(mh - 1, Math.floor((y * mh) / sp.h));
              for (let x = 0; x < sp.w; x++) {
                const mx = Math.min(mw - 1, Math.floor((x * mw) / sp.w));
                const mAlpha = bin.charCodeAt(my * mw + mx);
                const idx = (y * sp.w + x) * 4;
                d[idx + 3] = Math.round((d[idx + 3] * mAlpha) / 255);
              }
            }
            ctx.putImageData(imgData, 0, 0);
            setPreviewUrl(c.toDataURL('image/png'));
            setLiveMaskReady(true);
          }
        }
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  // Cache source image pixels once for instant Eyedropper & Quick Selection flood-fill
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const id = ctx.getImageData(0, 0, w, h);
      srcPixelsRef.current = { w, h, data: id.data };
      quickMaskRef.current = new Uint8Array(w * h);
      erasedMaskRef.current = new Uint8Array(w * h);
      setQuickSelCount(0);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Smart color-based removal preview for non-Vision environments (Windows / dev preview)
  const applyChromaRemoval = () => {
    setChromaActive(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const id = ctx.getImageData(0, 0, c.width, c.height);
      const d = id.data;
      const cr = parseInt(chromaColor.slice(1, 3), 16) || 0;
      const cg = parseInt(chromaColor.slice(3, 5), 16) || 0;
      const cb = parseInt(chromaColor.slice(5, 7), 16) || 0;
      const tol = chromaTolerance * 2.2;
      const soft = Math.max(10, feather * 12);
      const erased = erasedMaskRef.current;
      const matchLen = erased && erased.length === c.width * c.height;
      for (let i = 0; i < d.length; i += 4) {
        const pxIdx = i >> 2;
        if (matchLen && erased![pxIdx] === 1) {
          d[i + 3] = 0;
          continue;
        }
        const dist = Math.hypot(d[i] - cr, d[i + 1] - cg, d[i + 2] - cb);
        if (dist < tol) {
          d[i + 3] = 0;
        } else if (dist < tol + soft) {
          d[i + 3] = Math.round(((dist - tol) / soft) * d[i + 3]);
        }
      }
      ctx.putImageData(id, 0, 0);
      // Apply manual erase strokes directly to chroma preview so it looks 100% transparent right away
      const curStrokes = modalStateRef.current.strokes;
      if (curStrokes.some((s) => s.isErase)) {
        ctx.globalCompositeOperation = 'destination-out';
        for (const s of curStrokes) {
          if (!s.isErase) continue;
          ctx.lineWidth = Math.max(2, s.radiusNormalized * c.width * 2);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          s.points.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p[0] * c.width, p[1] * c.height);
            else ctx.lineTo(p[0] * c.width, p[1] * c.height);
          });
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      setPreviewUrl(c.toDataURL('image/png'));
    };
    img.src = imageSrc;
  };

  // Real-time preview when adjusting edge refinement sliders, subject selection, or brush strokes
  useEffect(() => {
    if (removeMethod !== 'ai' || !isVision || !analysis || selectedIds.length === 0) return;
    if (aiEngine === 'rembg-api') return; // Avoid re-billing API on every slider tick
    const seq = ++previewSeqRef.current;
    setLiveUpdating(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await visionExtract({
          imageDataUrl: imageSrc,
          instanceIds: selectedIds,
          threshold,
          edgeShift,
          feather,
          trim: false,
          brushStrokesJson: JSON.stringify(strokes),
          backend: aiEngine,
          onnxQuality,
        });
        if (seq === previewSeqRef.current) {
          setPreviewUrl(res.imageDataUrl);
          setLiveMaskReady(true);
          setError(null);
        }
      } catch (e) {
        if (seq === previewSeqRef.current) {
          setError(String(e));
        }
      } finally {
        if (seq === previewSeqRef.current) {
          setLiveUpdating(false);
        }
      }
    }, 150);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isVision, analysis, imageSrc, selectedIds, threshold, edgeShift, feather, strokes]);

  useEffect(() => {
    if (isVision || !chromaActive) return;
    const timer = window.setTimeout(() => {
      applyChromaRemoval();
    }, 100);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVision, chromaActive, chromaColor, chromaTolerance, feather]);

  // Sample corner background color automatically for chroma fallback
  const autoPickBackgroundColor = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 4;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 4, 4);
      const p = ctx.getImageData(0, 0, 1, 1).data;
      const hex = `#${[p[0], p[1], p[2]].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
      setChromaColor(hex);
    };
    img.src = imageSrc;
  };

  const toggleInstance = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const renderOverlayCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const targetW = Math.max(1, Math.round(rect.width));
    const targetH = Math.max(1, Math.round(rect.height));
    if (c.width !== targetW || c.height !== targetH) {
      c.width = targetW;
      c.height = targetH;
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);

    // Draw Quick Selection highlight overlay
    const qm = quickMaskRef.current;
    const sp = srcPixelsRef.current;
    if (qm && sp && quickSelCount > 0) {
      const off = document.createElement('canvas');
      off.width = sp.w;
      off.height = sp.h;
      const octx = off.getContext('2d');
      if (octx) {
        const out = octx.createImageData(sp.w, sp.h);
        const od = out.data;
        for (let i = 0; i < qm.length; i++) {
          if (qm[i] === 1) {
            const p = i * 4;
            od[p] = 56;
            od[p + 1] = 189;
            od[p + 2] = 248;
            od[p + 3] = 125;
          }
        }
        octx.putImageData(out, 0, 0);
        ctx.drawImage(off, 0, 0, c.width, c.height);
      }
    }

    // Draw manual brush strokes ONLY while actively dragging (once released, the real transparent cutout shows!)
    if (drawingRef.current) {
      const s = strokes[strokes.length - 1];
      if (s) {
        ctx.strokeStyle = s.isErase ? 'rgba(239, 68, 68, 0.55)' : 'rgba(34, 197, 94, 0.55)';
        ctx.lineWidth = Math.max(2, s.radiusNormalized * c.width * 2);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        s.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p[0] * c.width, p[1] * c.height);
          else ctx.lineTo(p[0] * c.width, p[1] * c.height);
        });
        ctx.stroke();
      }
    }
  };

  useEffect(() => {
    renderOverlayCanvas();
  }, [strokes, quickSelCount]);

  const deleteQuickSelection = () => {
    const qm = quickMaskRef.current;
    const em = erasedMaskRef.current;
    if (!qm || !em || quickSelCount === 0) return;
    pushModalHistory();
    for (let i = 0; i < qm.length; i++) {
      if (qm[i] === 1) {
        em[i] = 1;
        qm[i] = 0;
      }
    }
    setQuickSelCount(0);
    applyChromaRemoval();
  };

  const clearQuickSelection = () => {
    if (quickMaskRef.current) quickMaskRef.current.fill(0);
    setQuickSelCount(0);
  };

  const runQuickSelectAt = (nx: number, ny: number, additive: boolean) => {
    const sp = srcPixelsRef.current;
    if (!sp) return;
    const { w, h, data } = sp;
    const sx = Math.min(w - 1, Math.max(0, Math.floor(nx * w)));
    const sy = Math.min(h - 1, Math.max(0, Math.floor(ny * h)));
    const seedIdx = (sy * w + sx) * 4;
    const sr = data[seedIdx];
    const sg = data[seedIdx + 1];
    const sb = data[seedIdx + 2];
    const maxDist = quickSelTolerance * 2.2;

    if (!quickMaskRef.current || quickMaskRef.current.length !== w * h) {
      quickMaskRef.current = new Uint8Array(w * h);
    }
    const qm = quickMaskRef.current;
    if (!additive) qm.fill(0);

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;
    const start = sy * w + sx;
    queue[tail++] = start;
    visited[start] = 1;

    while (head < tail) {
      const idx = queue[head++];
      qm[idx] = 1;
      const x = idx % w;
      const y = (idx - x) / w;
      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x < w - 1 ? idx + 1 : -1,
        y > 0 ? idx - w : -1,
        y < h - 1 ? idx + w : -1,
      ];
      for (const n of neighbors) {
        if (n < 0 || visited[n]) continue;
        const p = n * 4;
        const d = Math.hypot(data[p] - sr, data[p + 1] - sg, data[p + 2] - sb);
        if (d <= maxDist) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }
    let count = 0;
    for (let i = 0; i < qm.length; i++) if (qm[i] === 1) count++;
    setQuickSelCount(count);
  };

  // Capture-phase Undo/Redo scoped strictly to BgRemoveModal so it never leaks to the main canvas
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.isTrusted) {
          (window as unknown as { __artmaruLastUndoTs?: number }).__artmaruLastUndoTs = performance.now();
        }
        if (e.shiftKey) doModalRedo();
        else doModalUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || e.code === 'KeyY')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.isTrusted) {
          (window as unknown as { __artmaruLastUndoTs?: number }).__artmaruLastUndoTs = performance.now();
        }
        doModalRedo();
        return;
      }
      if (e.key === '[' || e.key === ']') {
        if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
          e.preventDefault();
          e.stopPropagation();
          const delta = e.key === '[' ? -0.005 : 0.005;
          setBrushSize((prev) => {
            const next = Math.min(0.1, Math.max(0.01, Number((prev + delta).toFixed(3))));
            setBrushCursor((cur) =>
              cur ? { ...cur, diameter: Math.max(6, next * lastBrushRectWidthRef.current * 2) } : cur
            );
            return next;
          });
          return;
        }
      }
      if (removeMethod === 'color') {
        if ((e.key === 'Delete' || e.key === 'Backspace') && quickSelCount > 0) {
          e.preventDefault();
          e.stopPropagation();
          deleteQuickSelection();
        } else if (e.key === 'Escape' && quickSelCount > 0) {
          e.stopPropagation();
          clearQuickSelection();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [removeMethod, quickSelCount]);

  // Hold Space for temporary pan inside BgRemoveModal
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        setSpaceHeld(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceHeld(false);
        panningRef.current = null;
      }
    };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    return () => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
    };
  }, []);

  const isPanMode = tool === 'pan' || spaceHeld;

  const handleViewportWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.altKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoom((z) => Math.min(5, Math.max(0.5, Number((z * factor).toFixed(2)))));
  };

  const handleViewportMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanMode || e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      panningRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
    }
  };

  const handleViewportMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const p = panningRef.current;
    if (!p) return;
    setPan({
      x: p.origX + (e.clientX - p.startX),
      y: p.origY + (e.clientY - p.startY),
    });
  };

  const handleViewportMouseUp = () => {
    panningRef.current = null;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (tool === 'eyedropper') {
      const sp = srcPixelsRef.current;
      if (!sp) return;
      const px = Math.min(sp.w - 1, Math.max(0, Math.floor(nx * sp.w)));
      const py = Math.min(sp.h - 1, Math.max(0, Math.floor(ny * sp.h)));
      const i = (py * sp.w + px) * 4;
      const hex = `#${sp.data[i].toString(16).padStart(2, '0')}${sp.data[i + 1].toString(16).padStart(2, '0')}${sp.data[i + 2].toString(16).padStart(2, '0')}`.toUpperCase();
      pushModalHistory();
      setChromaColor(hex);
      setTool('select');
      return;
    }

    if (tool === 'quickSelect') {
      runQuickSelectAt(nx, ny, e.shiftKey);
      return;
    }

    if (!analysis || tool !== 'select') return;
    const raw = atob(analysis.maskBase64);
    const px = Math.min(analysis.maskWidth - 1, Math.max(0, Math.floor(nx * analysis.maskWidth)));
    const py = Math.min(analysis.maskHeight - 1, Math.max(0, Math.floor(ny * analysis.maskHeight)));
    const val = raw.charCodeAt(py * analysis.maskWidth + px);
    if (val > 0) toggleInstance(val);
  };

  const handleBrushStart = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPanMode || e.button === 1) return;
    if (tool === 'eyedropper' || tool === 'quickSelect') {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (tool === 'eyedropper') {
        const sp = srcPixelsRef.current;
        if (!sp) return;
        const px = Math.min(sp.w - 1, Math.max(0, Math.floor(nx * sp.w)));
        const py = Math.min(sp.h - 1, Math.max(0, Math.floor(ny * sp.h)));
        const i = (py * sp.w + px) * 4;
        const hex = `#${sp.data[i].toString(16).padStart(2, '0')}${sp.data[i + 1].toString(16).padStart(2, '0')}${sp.data[i + 2].toString(16).padStart(2, '0')}`.toUpperCase();
        pushModalHistory();
        setChromaColor(hex);
        setTool('select');
      } else {
        runQuickSelectAt(nx, ny, e.shiftKey);
      }
      return;
    }
    if (tool === 'select') return;
    pushModalHistory();
    drawingRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setStrokes((prev) => [...prev, { isErase: tool === 'erase', radiusNormalized: brushSize, points: [[nx, ny]] }]);
  };

  const handleBrushMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    lastBrushRectWidthRef.current = rect.width;
    if (tool === 'erase' || tool === 'restore') {
      setBrushCursor({
        x: e.clientX,
        y: e.clientY,
        diameter: Math.max(6, brushSize * rect.width * 2),
      });
    } else if (brushCursor) {
      setBrushCursor(null);
    }
    if (!drawingRef.current || tool === 'select' || tool === 'pan' || tool === 'eyedropper' || tool === 'quickSelect') return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setStrokes((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last) last.points = [...last.points, [nx, ny]];
      return next;
    });
  };

  const applyStrokeToPreview = (stroke: BrushStroke) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      if (stroke.isErase) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        const sp = srcPixelsRef.current;
        if (!sp) return;
        const srcC = document.createElement('canvas');
        srcC.width = sp.w;
        srcC.height = sp.h;
        const sctx = srcC.getContext('2d');
        if (!sctx) return;
        const sid = sctx.createImageData(sp.w, sp.h);
        sid.data.set(sp.data);
        sctx.putImageData(sid, 0, 0);
        ctx.save();
        ctx.beginPath();
        stroke.points.forEach((p, idx) => {
          const x = p[0] * c.width;
          const y = p[1] * c.height;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineWidth = Math.max(2, stroke.radiusNormalized * c.width * 2);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Draw original image masked by stroke via temp canvas
        const maskC = document.createElement('canvas');
        maskC.width = c.width;
        maskC.height = c.height;
        const mctx = maskC.getContext('2d');
        if (!mctx) return;
        mctx.lineWidth = Math.max(2, stroke.radiusNormalized * c.width * 2);
        mctx.lineCap = 'round';
        mctx.lineJoin = 'round';
        mctx.strokeStyle = '#000';
        mctx.beginPath();
        if (stroke.points.length === 1) {
          const x = stroke.points[0][0] * c.width;
          const y = stroke.points[0][1] * c.height;
          mctx.arc(x, y, Math.max(1, stroke.radiusNormalized * c.width), 0, Math.PI * 2);
          mctx.fill();
        } else {
          stroke.points.forEach((p, idx) => {
            if (idx === 0) mctx.moveTo(p[0] * c.width, p[1] * c.height);
            else mctx.lineTo(p[0] * c.width, p[1] * c.height);
          });
          mctx.stroke();
        }
        mctx.globalCompositeOperation = 'source-in';
        mctx.drawImage(srcC, 0, 0, c.width, c.height);
        ctx.drawImage(maskC, 0, 0);
        ctx.restore();
        setPreviewUrl(c.toDataURL('image/png'));
        setLiveMaskReady(true);
        return;
      }
      ctx.lineWidth = Math.max(2, stroke.radiusNormalized * c.width * 2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (stroke.points.length === 1) {
        const x = stroke.points[0][0] * c.width;
        const y = stroke.points[0][1] * c.height;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, stroke.radiusNormalized * c.width), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        stroke.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p[0] * c.width, p[1] * c.height);
          else ctx.lineTo(p[0] * c.width, p[1] * c.height);
        });
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      setPreviewUrl(c.toDataURL('image/png'));
      setLiveMaskReady(true);
    };
    img.src = previewUrl;
  };

  // Live real-time preview when in Smart Color Removal mode
  useEffect(() => {
    if (removeMethod !== 'color' || !chromaActive) return;
    const t = window.setTimeout(() => {
      applyChromaRemoval();
    }, 60);
    return () => window.clearTimeout(t);
  }, [removeMethod, chromaActive, chromaColor, chromaTolerance, feather, imageSrc]);

  const handleApply = async (mode: 'replace' | 'newLayer') => {
    if (removeMethod === 'ai' && isVision && analysis && aiEngine !== 'rembg-api') {
      setLoading(true);
      setError(null);
      try {
        const res = await visionExtract({
          imageDataUrl: imageSrc,
          instanceIds: selectedIds,
          threshold,
          edgeShift,
          feather,
          trim,
          brushStrokesJson: JSON.stringify(strokes),
          backend: aiEngine,
          onnxQuality,
          rembgType,
        });
        onApply(res.imageDataUrl, mode);
        onClose();
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
      return;
    }

    // Apply chroma preview + manual brush strokes
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      if (strokes.some((s) => s.isErase)) {
        ctx.globalCompositeOperation = 'destination-out';
        for (const s of strokes) {
          if (!s.isErase) continue;
          ctx.lineWidth = Math.max(2, s.radiusNormalized * c.width * 2);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          s.points.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p[0] * c.width, p[1] * c.height);
            else ctx.lineTo(p[0] * c.width, p[1] * c.height);
          });
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      onApply(c.toDataURL('image/png'), mode);
      onClose();
    };
    img.src = previewUrl;
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ width: 880, height: 640 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scissors size={16} />
            <span>{tr('배경 제거 · 개체 인식', 'Remove Background · Subject Cutout')}</span>
            {backendInfo && (
              <span className={`badge ${isVision ? 'badge-ok' : 'badge-warn'}`}>
                {isRembgApi
                  ? tr('RemBG.com API · 클라우드 GPU', 'RemBG.com API · Cloud GPU')
                  : isOnnx
                    ? `${
                        onnxQuality === 'u2net'
                          ? 'ONNX (U2Net)'
                          : onnxQuality === 'birefnet'
                            ? 'ONNX (BiRefNet)'
                            : onnxQuality === 'fp32'
                              ? 'ONNX (RMBG FP32)'
                              : 'ONNX (RMBG 경량)'
                      } · ${backendInfo.onnxAccelerator || 'CPU'}`
                    : isVision
                      ? tr('Apple Vision · ANE/GPU', 'Apple Vision · ANE/GPU')
                      : tr('스마트 색상/브러시 · CPU', 'Smart Color / Brush · CPU')}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              disabled={modalPastRef.current.length === 0}
              onClick={doModalUndo}
              title={tr('실행 취소 (⌘/Ctrl+Z)', 'Undo (⌘/Ctrl+Z)')}
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              disabled={modalFutureRef.current.length === 0}
              onClick={doModalRedo}
              title={tr('다시 실행 (⌘/Ctrl+Shift+Z)', 'Redo (⌘/Ctrl+Shift+Z)')}
            >
              <Redo2 size={14} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 270px', gap: 14 }}>
          {/* Preview area */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 400 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, auto)', gap: 4 }}>
                {(
                  [
                    { id: 'canvas', label: tr('캔버스', 'Canvas') },
                    { id: 'solid', label: tr('단색', 'Solid') },
                    { id: 'transparent', label: tr('투명', 'Transparent') },
                    { id: 'image', label: tr('이미지', 'Image') },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`btn btn-sm ${previewBgMode === m.id ? 'btn-active' : ''}`}
                    style={{ padding: '0 10px', fontSize: 12.5 }}
                    onClick={() => setPreviewBgMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {previewBgMode === 'solid' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <input
                    type="color"
                    value={previewSolidColor}
                    onChange={(e) => setPreviewSolidColor(e.target.value)}
                    style={{ width: 24, height: 22, padding: 0, border: '1px solid var(--border)', borderRadius: 4, background: 'transparent', cursor: 'pointer' }}
                  />
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{previewSolidColor.toUpperCase()}</span>
                </label>
              )}
              {previewBgMode === 'image' && (
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {tr('이미지 출처: 픽사베이(Pixabay)', 'Image source: Pixabay')}
                </span>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginLeft: 'auto' }}>
                <button
                  type="button"
                  className={`btn btn-icon btn-sm ${tool === 'pan' ? 'btn-active' : ''}`}
                  style={{ width: 24, height: 24 }}
                  onClick={() => setTool(tool === 'pan' ? 'select' : 'pan')}
                  title={tr('영역 이동 (Space + 드래그)', 'Pan (Space + Drag)')}
                >
                  <Hand size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  style={{ width: 24, height: 24 }}
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z / 1.25).toFixed(2))))}
                  title={tr('축소', 'Zoom Out')}
                >
                  <ZoomOut size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ height: 24, padding: '0 6px', fontSize: 12.5, minWidth: 44 }}
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  title={tr('배율 및 위치 초기화', 'Reset zoom & pan')}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  style={{ width: 24, height: 24 }}
                  onClick={() => setZoom((z) => Math.min(5, Number((z * 1.25).toFixed(2))))}
                  title={tr('확대', 'Zoom In')}
                >
                  <ZoomIn size={12} />
                </button>
              </div>
            </div>

            <div
              className={
                previewBgMode === 'transparent' || (previewBgMode === 'canvas' && canvasBg?.mode === 'transparent')
                  ? 'checker-bg'
                  : undefined
              }
              onWheel={handleViewportWheel}
              onMouseDown={handleViewportMouseDown}
              onMouseMove={handleViewportMouseMove}
              onMouseUp={handleViewportMouseUp}
              onMouseLeave={handleViewportMouseUp}
              style={{
                position: 'relative',
                flex: 1,
                borderRadius: 8,
                border: '1px solid var(--border-strong)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                minHeight: 360,
                cursor: isPanMode ? (panningRef.current ? 'grabbing' : 'grab') : undefined,
                ...previewBgStyle,
              }}
            >
            <div
              onClick={handleCanvasClick}
              style={{
                position: 'relative',
                display: 'inline-flex',
                maxWidth: '100%',
                maxHeight: '100%',
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
                cursor: isPanMode
                  ? panningRef.current
                    ? 'grabbing'
                    : 'grab'
                  : tool === 'erase' || tool === 'restore'
                    ? 'none'
                    : tool === 'select'
                      ? 'pointer'
                      : 'crosshair',
              }}
            >
            <img
              src={isVision && removeMethod === 'ai' ? (liveMaskReady ? previewUrl : imageSrc) : previewUrl}
              alt={tr('배경 제거 대상', 'Subject image')}
              style={{ display: 'block', maxWidth: '100%', maxHeight: 490, width: 'auto', height: 'auto', pointerEvents: 'none' }}
            />
            {scanOverlayVisible && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(10, 14, 22, 0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  pointerEvents: 'none',
                  zIndex: 12,
                  opacity: scanOverlayActive ? 1 : 0,
                  transition: 'opacity 320ms ease',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    gridTemplateColumns: `repeat(${scanGrid.cols}, 1fr)`,
                    gap: 3,
                    padding: 3,
                    alignContent: 'start',
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                >
                  {Array.from({ length: scanGrid.cols * scanGrid.rows }, (_, idx) => {
                    const fill = activeScanCells.get(idx);
                    return (
                      <span
                        key={idx}
                        style={{
                          width: '100%',
                          aspectRatio: '1 / 1',
                          borderRadius: 2,
                          background: fill ?? 'transparent',
                          border: fill ? '1px solid rgba(255,255,255,0.45)' : '1px solid rgba(255,255,255,0.22)',
                          transition: 'background-color 180ms ease, border-color 180ms ease',
                        }}
                      />
                    );
                  })}
                </div>
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    padding: '10px 18px',
                    borderRadius: 10,
                    background: 'rgba(15, 20, 30, 0.82)',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                    color: '#f8fafc',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600 }}>
                    <Loader2 size={14} className="spin" />
                    <span>{tr('AI 모델이 배경을 분석 중입니다…', 'AI model is analyzing the background…')}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'rgba(226, 232, 240, 0.8)' }}>
                    {tr('모델과 시스템 성능에 따라 잠시 시간이 걸릴 수 있습니다', 'This may take a moment depending on model and system specs')}
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 28,
                      fontWeight: 700,
                      fontFamily: 'var(--font-mono)',
                      letterSpacing: '0.04em',
                      color: '#38bdf8',
                      lineHeight: 1.1,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {(() => {
                      const totalTenths = Math.floor(elapsedMs / 100);
                      const tenths = totalTenths % 10;
                      const totalSec = Math.floor(totalTenths / 10);
                      const sec = totalSec % 60;
                      const min = Math.floor(totalSec / 60) % 60;
                      const hr = Math.floor(totalSec / 3600);
                      const pad = (n: number) => String(n).padStart(2, '0');
                      return `${pad(hr)}:${pad(min)}:${pad(sec)}.${tenths}s`;
                    })()}
                  </div>
                </div>
              </div>
            )}
            {analysis && !liveMaskReady && (
              <img
                src={analysis.overlayDataUrl}
                alt={tr('개체 마스크', 'Subject mask')}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  pointerEvents: 'none',
                }}
              />
            )}
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              onMouseDown={handleBrushStart}
              onMouseMove={handleBrushMove}
              onMouseUp={() => {
                if (drawingRef.current) {
                  drawingRef.current = false;
                  const last = modalStateRef.current.strokes[modalStateRef.current.strokes.length - 1];
                  renderOverlayCanvas();
                  if (removeMethod === 'color') {
                    applyChromaRemoval();
                  } else if (last) {
                    applyStrokeToPreview(last);
                  }
                }
              }}
              onMouseLeave={() => {
                setBrushCursor(null);
                if (drawingRef.current) {
                  drawingRef.current = false;
                  const last = modalStateRef.current.strokes[modalStateRef.current.strokes.length - 1];
                  renderOverlayCanvas();
                  if (removeMethod === 'color') {
                    applyChromaRemoval();
                  } else if (last) {
                    applyStrokeToPreview(last);
                  }
                }
              }}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: isPanMode || tool === 'select' ? 'none' : 'auto',
              }}
            />
            </div>
            {liveUpdating && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  right: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 8px',
                  borderRadius: 6,
                  background: 'rgba(15, 18, 24, 0.82)',
                  color: '#ffffff',
                  fontSize: 12.5,
                  pointerEvents: 'none',
                  zIndex: 10,
                }}
              >
                <Loader2 size={12} className="spin" />
                <span>{tr('보정 반영 중…', 'Updating…')}</span>
              </div>
            )}
            {previewBgMode === 'image' && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  position: 'absolute',
                  left: 10,
                  bottom: 10,
                  background: 'rgba(15, 18, 24, 0.78)',
                  color: '#ffffff',
                  border: '1px solid rgba(255,255,255,0.2)',
                  padding: '0 8px',
                  height: 24,
                  fontSize: 12.5,
                  zIndex: 10,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  changePreviewImage();
                }}
                title={tr('다른 이미지 보기', 'Change random image')}
              >
                <RefreshCw size={11} />
                <span>{tr('변경', 'Change')}</span>
              </button>
            )}
            </div>
          </div>

          {/* Right controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
            {backendInfo && (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {translateBackendMessage(backendInfo.message, lang)}
              </div>
            )}
            {error && <div className="badge badge-danger">{error}</div>}

            {isVision && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${removeMethod === 'ai' ? 'btn-active' : ''}`}
                  style={{ fontSize: 12.5, padding: '5px 6px' }}
                  onClick={() => {
                    setRemoveMethod('ai');
                    setChromaActive(false);
                    if (!analysis) setPreviewUrl(imageSrc);
                  }}
                >
                  {tr('AI 개체 인식', 'AI Subject')}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${removeMethod === 'color' ? 'btn-active' : ''}`}
                  style={{ fontSize: 12.5, padding: '5px 6px' }}
                  onClick={() => {
                    if (removeMethod !== 'color' || !chromaActive) {
                      pushModalHistory();
                    }
                    setRemoveMethod('color');
                    applyChromaRemoval();
                  }}
                >
                  {tr('단색 배경 제거', 'Color Key')}
                </button>
              </div>
            )}

            {isVision && removeMethod === 'ai' ? (
              <div className="panel-card">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBottom: 6 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${aiEngine === 'apple-vision' ? 'btn-active' : ''}`}
                    style={{ fontSize: 12.5, padding: '4px 4px' }}
                    disabled={!hasVision}
                    onClick={() => {
                      setAiEngine('apple-vision');
                      setAnalysis(null);
                      setLiveMaskReady(false);
                      setPreviewUrl(imageSrc);
                    }}
                    title={hasVision ? tr('macOS Apple Vision 사용', 'Use Apple Vision') : tr('macOS 전용', 'macOS only')}
                  >
                    Vision
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${aiEngine === 'onnx-local' ? 'btn-active' : ''}`}
                    style={{ fontSize: 12.5, padding: '4px 4px', opacity: hasOnnx ? 1 : 0.5 }}
                    disabled={!hasOnnx}
                    onClick={() => {
                      setAiEngine('onnx-local');
                      setAnalysis(null);
                      setLiveMaskReady(false);
                      setPreviewUrl(imageSrc);
                    }}
                    title={
                      hasOnnx
                        ? tr('로컬 ONNX(rmbg.onnx) AI 모델 사용', 'Use local ONNX rmbg.onnx model')
                        : tr('Models/rmbg.onnx 모델 파일이 필요합니다', 'Requires Models/rmbg.onnx file')
                    }
                  >
                    ONNX
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${aiEngine === 'rembg-api' ? 'btn-active' : ''}`}
                    style={{ fontSize: 12.5, padding: '4px 4px', opacity: hasRembgApi ? 1 : 0.5 }}
                    onClick={() => {
                      if (!hasRembgApi) {
                        setShowApiKeyPrompt(true);
                        return;
                      }
                      setAiEngine('rembg-api');
                      setAnalysis(null);
                      setLiveMaskReady(false);
                      setPreviewUrl(imageSrc);
                    }}
                    title={
                      hasRembgApi
                        ? tr('RemBG.com 클라우드 API 사용', 'Use RemBG.com Cloud API')
                        : tr('환경 설정에서 RemBG API Key를 입력해 주세요', 'Enter RemBG API Key in Settings')
                    }
                  >
                    RemBG API
                  </button>
                </div>
                {aiEngine === 'rembg-api' && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{tr('대상 유형', 'Subject Type')}</span>
                    <select
                      className="input"
                      style={{ width: 130, height: 26, fontSize: 12.5, padding: '0 6px' }}
                      value={rembgType}
                      onChange={(e) => setRembgType(e.target.value as 'auto' | 'person' | 'product' | 'car' | 'animal')}
                    >
                      <option value="auto">{tr('자동 감지', 'Auto')}</option>
                      <option value="person">{tr('인물', 'Person')}</option>
                      <option value="product">{tr('제품', 'Product')}</option>
                      <option value="car">{tr('자동차', 'Car')}</option>
                      <option value="animal">{tr('동물', 'Animal')}</option>
                    </select>
                  </div>
                )}
                {aiEngine === 'onnx-local' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 6 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${onnxQuality === 'fast' ? 'btn-active' : ''}`}
                        style={{ fontSize: 12.5, padding: '4px 3px' }}
                        onClick={() => {
                          setOnnxQuality('fast');
                          setAnalysis(null);
                          setLiveMaskReady(false);
                        }}
                      >
                        {tr('경량', 'Fast')}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${onnxQuality === 'fp32' ? 'btn-active' : ''}`}
                        style={{ fontSize: 12.5, padding: '4px 3px' }}
                        onClick={() => {
                          setOnnxQuality('fp32');
                          setAnalysis(null);
                          setLiveMaskReady(false);
                        }}
                      >
                        {tr('고정밀', 'FP32')}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${onnxQuality === 'u2net' ? 'btn-active' : ''}`}
                        style={{ fontSize: 12.5, padding: '4px 3px' }}
                        onClick={() => {
                          setOnnxQuality('u2net');
                          setAnalysis(null);
                          setLiveMaskReady(false);
                        }}
                      >
                        U2Net
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${onnxQuality === 'birefnet' ? 'btn-active' : ''}`}
                        style={{ fontSize: 12.5, padding: '4px 3px' }}
                        onClick={() => {
                          if (onnxQuality !== 'birefnet') {
                            setShowBirefnetNotice(true);
                          }
                        }}
                      >
                        BiRefNet
                      </button>
                    </div>
                    {((onnxQuality === 'fp32' && !hasOnnxFp32) || (onnxQuality === 'birefnet' && !hasBirefnet) || (onnxQuality === 'u2net' && !hasU2net)) && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ width: '100%', fontSize: 12.5 }}
                        disabled={downloadingOnnx}
                        onClick={async () => {
                          setDownloadingOnnx(true);
                          setError(null);
                          try {
                            await downloadRmbgModel(onnxQuality);
                            const info = await checkBgRemoveBackend();
                            setBackendInfo(info);
                          } catch (e) {
                            setError(String(e));
                          } finally {
                            setDownloadingOnnx(false);
                          }
                        }}
                      >
                        {downloadingOnnx ? <Loader2 size={12} /> : <Sparkles size={12} />}
                        {downloadingOnnx
                          ? tr('모델 다운로드 중...', 'Downloading model...')
                          : onnxQuality === 'u2net'
                            ? tr('U2Net 다운로드 (~176MB)', 'Download U2Net (~176MB)')
                            : onnxQuality === 'birefnet'
                              ? tr('BiRefNet 다운로드 (~224MB)', 'Download BiRefNet (~224MB)')
                              : tr('고정밀 모델 다운로드 (~176MB)', 'Download HQ Model (~176MB)')}
                      </button>
                    )}
                  </div>
                )}
                <button type="button" className="btn btn-primary" disabled={loading} onClick={runVisionAnalyze}>
                  {loading ? <Loader2 size={13} /> : <Sparkles size={13} />}
                  {analysis
                    ? tr('개체 다시 인식', 'Re-detect Subjects')
                    : aiEngine === 'rembg-api'
                      ? tr('RemBG API로 배경 제거', 'Remove Background (RemBG API)')
                      : aiEngine === 'onnx-local'
                        ? tr('ONNX 자동 개체 인식', 'Detect Subjects (ONNX)')
                        : tr('Apple Vision 자동 개체 인식', 'Detect Subjects (Apple Vision)')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 6, width: '100%' }}
                  disabled={loading || !hasBgRemoved}
                  onClick={handleResetBgRemove}
                >
                  <RotateCcw size={12} />
                  {tr('배경제거 취소', 'Reset Background Removal')}
                </button>
                {!hasOnnx && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ marginTop: 6, width: '100%', fontSize: 12.5 }}
                    disabled={downloadingOnnx}
                    onClick={async () => {
                      setDownloadingOnnx(true);
                      setError(null);
                      try {
                        await downloadRmbgModel();
                        const info = await checkBgRemoveBackend();
                        setBackendInfo(info);
                        if (info.hasOnnx) setAiEngine('onnx-local');
                      } catch (e) {
                        setError(String(e));
                      } finally {
                        setDownloadingOnnx(false);
                      }
                    }}
                  >
                    {downloadingOnnx ? <Loader2 size={12} /> : <Sparkles size={12} />}
                    {downloadingOnnx
                      ? tr('ONNX 모델 다운로드 중...', 'Downloading ONNX model...')
                      : tr('ONNX 모델 다운로드 (~44MB)', 'Download ONNX model (~44MB)')}
                  </button>
                )}
                {analysis && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                    {analysis.instanceIds.map((id) => {
                      const active = selectedIds.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleInstance(id)}
                          className={`btn btn-sm ${active ? 'btn-active' : ''}`}
                          style={{ height: 48, width: 48, padding: 3 }}
                          title={tr(`개체 #${id}`, `Subject #${id}`)}
                        >
                          {analysis.thumbnails[String(id)] ? (
                            <img src={analysis.thumbnails[String(id)]} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                          ) : (
                            `#${id}`
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="panel-card">
                <div className="panel-card-title">{tr('배경 색상 스마트 제거', 'Smart Background Color Removal')}</div>
                <div className="field-row">
                  <span className="field-label">{tr('제거 색상', 'Key Color')}</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      type="color"
                      value={chromaColor}
                      onChange={(e) => setChromaColor(e.target.value)}
                      style={{ width: 28, height: 24, border: 'none', padding: 0, cursor: 'pointer' }}
                    />
                    <button
                      type="button"
                      className={`btn btn-sm ${tool === 'eyedropper' ? 'btn-active' : ''}`}
                      onClick={() => setTool(tool === 'eyedropper' ? 'select' : 'eyedropper')}
                      title={tr('미리보기 클릭으로 배경색 검출 (스포이드)', 'Pick key color from preview (Eyedropper)')}
                    >
                      <Pipette size={12} /> {tr('스포이드', 'Pick')}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={autoPickBackgroundColor}>
                      {tr('자동 추출', 'Auto-pick')}
                    </button>
                  </div>
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('색상 허용치', 'Tolerance')}</span>
                    <span className="slider-val">{chromaTolerance}</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={120}
                    value={chromaTolerance}
                    onChange={(e) => setChromaTolerance(Number(e.target.value))}
                  />
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="panel-card-title">{tr('빠른 선택 도구 (Quick Select)', 'Quick Selection Tool')}</div>
                  <button
                    type="button"
                    className={`btn btn-sm ${tool === 'quickSelect' ? 'btn-active' : ''}`}
                    onClick={() => setTool(tool === 'quickSelect' ? 'select' : 'quickSelect')}
                  >
                    <Wand2 size={12} /> {tool === 'quickSelect' ? tr('빠른 선택 사용 중 (Shift+클릭: 추가)', 'Quick Select Active (Shift+Click: Add)') : tr('빠른 선택 시작', 'Start Quick Select')}
                  </button>
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('인식 색상 범위', 'Selection Range')}</span>
                      <span className="slider-val">{quickSelTolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={120}
                      value={quickSelTolerance}
                      onChange={(e) => setQuickSelTolerance(Number(e.target.value))}
                    />
                  </div>
                  {quickSelCount > 0 && (
                    <div className="grid-2">
                      <button type="button" className="btn btn-sm" style={{ color: '#f87171' }} onClick={deleteQuickSelection}>
                        <Eraser size={12} /> {tr('선택 영역 삭제', 'Delete Area')}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={clearQuickSelection}>
                        {tr('선택 해제', 'Clear')}
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    pushModalHistory();
                    applyChromaRemoval();
                  }}
                >
                  <Sparkles size={13} /> {tr('미리보기 적용', 'Preview Cutout')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 6, width: '100%' }}
                  disabled={loading || !hasBgRemoved}
                  onClick={handleResetBgRemove}
                >
                  <RotateCcw size={12} />
                  {tr('배경제거 취소', 'Reset Background Removal')}
                </button>
              </div>
            )}

            <div className="panel-card">
              <div className="panel-card-title">{tr('수동 브러시 보정', 'Manual Brush Touch-up')}</div>
              <div className="grid-3">
                <button type="button" className={`btn btn-sm ${tool === 'select' ? 'btn-active' : ''}`} onClick={() => setTool('select')}>
                  {tr('선택', 'Select')}
                </button>
                <button type="button" className={`btn btn-sm ${tool === 'erase' ? 'btn-active' : ''}`} onClick={() => setTool('erase')}>
                  <Eraser size={12} /> {tr('지우기', 'Erase')}
                </button>
                <button type="button" className={`btn btn-sm ${tool === 'restore' ? 'btn-active' : ''}`} onClick={() => setTool('restore')}>
                  <Paintbrush size={12} /> {tr('복원', 'Restore')}
                </button>
              </div>
              <div className="slider-row">
                <div className="slider-header">
                  <span>{tr('브러시 크기', 'Brush Size')}</span>
                  <span className="slider-val">{Math.round(brushSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={0.1}
                  step={0.005}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                />
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  if (strokes.length > 0) pushModalHistory();
                  setStrokes([]);
                }}
              >
                {tr('브러시 초기화', 'Clear Strokes')}
              </button>
            </div>

            <div className="panel-card">
              <div className="panel-card-title">{tr('경계 세부 보정', 'Edge Refinement')}</div>
              <div className="slider-row">
                <div className="slider-header">
                  <span>{tr('민감도 (임계값)', 'Threshold')}</span>
                  <span className="slider-val">{threshold.toFixed(2)}</span>
                </div>
                <input type="range" min={0.1} max={0.9} step={0.02} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
              </div>
              <div className="slider-row">
                <div className="slider-header">
                  <span>{tr('외곽선 축소/확장', 'Edge Shift')}</span>
                  <span className="slider-val">{edgeShift.toFixed(1)}px</span>
                </div>
                <input type="range" min={-8} max={8} step={0.5} value={edgeShift} onChange={(e) => setEdgeShift(Number(e.target.value))} />
              </div>
              <div className="slider-row">
                <div className="slider-header">
                  <span>{tr('경계 부드럽게 (페더)', 'Feather')}</span>
                  <span className="slider-val">{feather.toFixed(1)}px</span>
                </div>
                <input type="range" min={0} max={8} step={0.5} value={feather} onChange={(e) => setFeather(Number(e.target.value))} />
              </div>
              <label className="field-row" style={{ cursor: 'pointer' }}>
                <span>{tr('여백 자동 자르기', 'Trim Transparency')}</span>
                <input type="checkbox" checked={trim} onChange={(e) => setTrim(e.target.checked)} />
              </label>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {tr('취소', 'Cancel')}
          </button>
          <button type="button" className="btn" disabled={loading} onClick={() => handleApply('newLayer')}>
            {tr('새 레이어로 추출', 'Extract as New Layer')}
          </button>
          <button type="button" className="btn btn-primary" disabled={loading} onClick={() => handleApply('replace')}>
            {tr('현재 레이어에 적용', 'Apply to Layer')}
          </button>
        </div>

        {showApiKeyPrompt && (
          <div
            className="modal-backdrop"
            style={{ zIndex: 1200 }}
            onMouseDown={(e) => {
              e.stopPropagation();
              setShowApiKeyPrompt(false);
            }}
          >
            <div
              className="modal-card"
              style={{ width: 380, height: 'auto' }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <span>{tr('RemBG API Key 필요', 'RemBG API Key Required')}</span>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setShowApiKeyPrompt(false)}
                  title={tr('닫기', 'Close')}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="modal-body" style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {tr(
                  'RemBG API를 사용하려면 환경 설정에서 RemBG API Key를 입력해야 합니다. 지금 설정 화면으로 이동하시겠습니까?',
                  'To use the RemBG API, please enter your RemBG API Key in Settings. Would you like to open Settings now?'
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm" onClick={() => setShowApiKeyPrompt(false)}>
                  {tr('닫기', 'Close')}
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      setShowApiKeyPrompt(false);
                      onOpenSettings();
                    }}
                  >
                    {tr('설정으로 이동', 'Go to Settings')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {showBirefnetNotice && (
          <div
            className="modal-backdrop"
            style={{ zIndex: 1200 }}
            onMouseDown={(e) => {
              e.stopPropagation();
              setShowBirefnetNotice(false);
            }}
          >
            <div
              className="modal-card"
              style={{ width: 390, height: 'auto' }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <span>{tr('BiRefNet 처리 시간 안내', 'BiRefNet Processing Notice')}</span>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setShowBirefnetNotice(false)}
                  title={tr('닫기', 'Close')}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="modal-body" style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {tr(
                  'BiRefNet 모델은 로컬 CPU에서 연산량이 많아 시스템 성능에 따라 배경 제거에 시간이 오래 걸릴 수 있습니다. 계속 사용하시겠습니까?',
                  'BiRefNet is compute-intensive on local CPU and may take a long time depending on your system specs. Do you want to continue?'
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm" onClick={() => setShowBirefnetNotice(false)}>
                  {tr('취소', 'Cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    setOnnxQuality('birefnet');
                    setAnalysis(null);
                    setLiveMaskReady(false);
                    setShowBirefnetNotice(false);
                  }}
                >
                  {tr('확인', 'OK')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {brushCursor && !isPanMode && (tool === 'erase' || tool === 'restore') && (
        <div
          style={{
            position: 'fixed',
            left: brushCursor.x - brushCursor.diameter / 2,
            top: brushCursor.y - brushCursor.diameter / 2,
            width: brushCursor.diameter,
            height: brushCursor.diameter,
            borderRadius: '50%',
            border: tool === 'erase' ? '1.5px solid rgba(255, 80, 80, 0.95)' : '1.5px solid rgba(52, 211, 153, 0.95)',
            boxShadow: '0 0 0 1px rgba(0,0,0,0.5)',
            background: tool === 'erase' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(34, 197, 94, 0.14)',
            pointerEvents: 'none',
            zIndex: 2000,
          }}
        />
      )}
    </div>
  );
};
