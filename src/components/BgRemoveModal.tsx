import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Hand, Loader2, MousePointer2, Paintbrush, Pipette, Redo2, RefreshCw, RotateCcw, Scissors, Sparkles, Undo2, Wand2, X, ZoomIn, ZoomOut } from 'lucide-react';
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

interface InlineSliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  decimals?: number;
  allowOverflowMax?: boolean;
  onChange: (next: number) => void;
}

const InlineSliderRow: React.FC<InlineSliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  decimals = 0,
  allowOverflowMax = false,
  onChange,
}) => {
  const formatVal = (v: number) => (decimals > 0 ? v.toFixed(decimals) : String(Math.round(v)));
  const [draft, setDraft] = useState(formatVal(value));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(formatVal(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals]);

  const commit = (raw: string) => {
    const parsed = decimals > 0 ? parseFloat(raw) : parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setDraft(formatVal(value));
      return;
    }
    let next = parsed < min ? min : parsed;
    if (!allowOverflowMax && next > max) next = max;
    onChange(next);
    setDraft(formatVal(next));
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '94px 1fr 64px',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <span
        style={{
          fontSize: 12,
          color: 'var(--text-secondary)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
        title={label}
      >
        {label}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => {
          const v = Number(e.target.value);
          onChange(v);
          setDraft(formatVal(v));
        }}
        style={{ width: '100%', minWidth: 0, margin: 0 }}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
        <input
          type="number"
          min={min}
          max={allowOverflowMax ? undefined : max}
          step={step}
          value={draft}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const parsed = decimals > 0 ? parseFloat(raw) : parseInt(raw, 10);
            if (Number.isFinite(parsed) && parsed >= min && (allowOverflowMax || parsed <= max)) {
              onChange(parsed);
            }
          }}
          onBlur={() => {
            focusedRef.current = false;
            commit(draft);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              commit(draft);
              e.currentTarget.blur();
            }
          }}
          className="input"
          style={{ width: unit ? 46 : 62, height: 22, padding: '0 4px', fontSize: 12, textAlign: 'right' }}
        />
        {unit && <span style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 14 }}>{unit}</span>}
      </div>
    </div>
  );
};

interface ManualEraseStroke {
  diameterPx: number;
  sharpness: number; // 0 (softest) .. 100 (hardest)
  points: number[][];
}

function stampManualEraseStroke(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stroke: ManualEraseStroke
) {
  if (stroke.points.length === 0) return;
  const d = Math.max(1, stroke.diameterPx);
  const r = d / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.sharpness >= 99 || r <= 1) {
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = d;
    if (stroke.points.length === 1) {
      const x = stroke.points[0][0] * w;
      const y = stroke.points[0][1] * h;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      stroke.points.forEach((p, idx) => {
        const x = p[0] * w;
        const y = p[1] * h;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const innerR = r * Math.max(0, Math.min(0.98, stroke.sharpness / 100));
  const step = Math.max(0.75, Math.min(r * 0.22, 6));
  const stampAt = (x: number, y: number) => {
    const grad = ctx.createRadialGradient(x, y, innerR, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (stroke.points.length === 1) {
    stampAt(stroke.points[0][0] * w, stroke.points[0][1] * h);
  } else {
    for (let i = 1; i < stroke.points.length; i++) {
      const p0 = stroke.points[i - 1];
      const p1 = stroke.points[i];
      const x0 = p0[0] * w;
      const y0 = p0[1] * h;
      const x1 = p1[0] * w;
      const y1 = p1[1] * h;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const count = Math.max(1, Math.ceil(dist / step));
      for (let s = 0; s <= count; s++) {
        const t = s / count;
        stampAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      }
    }
  }
  ctx.restore();
}

function compositeManualEraseOnCtx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  manualStrokes: ManualEraseStroke[]
) {
  for (const s of manualStrokes) {
    stampManualEraseStroke(ctx, w, h, s);
  }
}

function blurBinaryMaskToAlpha(
  mask: Uint8Array,
  w: number,
  h: number,
  featherPx: number
): Uint8Array {
  const len = w * h;
  const out = new Uint8Array(len);
  if (featherPx <= 0) {
    for (let i = 0; i < len; i++) out[i] = mask[i] ? 255 : 0;
    return out;
  }
  const r = Math.max(1, Math.min(20, Math.round(featherPx)));
  const src = new Float32Array(len);
  const tmp = new Float32Array(len);
  for (let i = 0; i < len; i++) src[i] = mask[i] ? 255 : 0;

  const boxBlurPass = (input: Float32Array, output: Float32Array) => {
    const horiz = new Float32Array(len);
    const windowSize = r * 2 + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let x = -r; x <= r; x++) {
        sum += input[row + Math.min(w - 1, Math.max(0, x))];
      }
      for (let x = 0; x < w; x++) {
        horiz[row + x] = sum / windowSize;
        const addIdx = Math.min(w - 1, x + r + 1);
        const remIdx = Math.max(0, x - r);
        sum += input[row + addIdx] - input[row + remIdx];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) {
        sum += horiz[Math.min(h - 1, Math.max(0, y)) * w + x];
      }
      for (let y = 0; y < h; y++) {
        output[y * w + x] = sum / windowSize;
        const addIdx = Math.min(h - 1, y + r + 1);
        const remIdx = Math.max(0, y - r);
        sum += horiz[addIdx * w + x] - horiz[remIdx * w + x];
      }
    }
  };

  boxBlurPass(src, tmp);
  boxBlurPass(tmp, src);
  for (let i = 0; i < len; i++) {
    out[i] = Math.round(Math.min(255, Math.max(0, mask[i] ? Math.max(src[i], 255 - (255 - src[i]) * 0.65) : src[i])));
  }
  return out;
}

function applyAlphaMaskEraseOnCtx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  erasedAlpha: Uint8Array | null
) {
  if (!erasedAlpha || erasedAlpha.length !== w * h) return;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  let changed = false;
  for (let i = 0; i < erasedAlpha.length; i++) {
    const ea = erasedAlpha[i];
    if (ea > 0) {
      const aIdx = i * 4 + 3;
      const curA = d[aIdx];
      if (curA > 0) {
        d[aIdx] = Math.round(curA * (1 - ea / 255));
        changed = true;
      }
    }
  }
  if (changed) ctx.putImageData(imgData, 0, 0);
}

function morphBinaryMask(
  mask: Uint8Array,
  w: number,
  h: number,
  deltaPx: number
): Uint8Array {
  const r = Math.min(30, Math.abs(Math.round(deltaPx)));
  if (r === 0) return mask;
  const isDilate = deltaPx > 0;
  const len = w * h;
  const horiz = new Uint8Array(len);
  const out = new Uint8Array(len);

  // Horizontal pass (O(w*h) sliding window)
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let count = 0;
    for (let x = -r; x <= r; x++) {
      const clampedX = x < 0 ? 0 : x >= w ? w - 1 : x;
      if (isDilate) count += mask[row + clampedX];
      else count += mask[row + clampedX] === 0 ? 1 : 0;
    }
    for (let x = 0; x < w; x++) {
      horiz[row + x] = isDilate ? (count > 0 ? 1 : 0) : (count === 0 ? 1 : 0);
      const addX = Math.min(w - 1, x + r + 1);
      const remX = Math.max(0, x - r);
      if (isDilate) {
        count += mask[row + addX] - mask[row + remX];
      } else {
        count += (mask[row + addX] === 0 ? 1 : 0) - (mask[row + remX] === 0 ? 1 : 0);
      }
    }
  }

  // Vertical pass (O(w*h) sliding window)
  for (let x = 0; x < w; x++) {
    let count = 0;
    for (let y = -r; y <= r; y++) {
      const clampedY = y < 0 ? 0 : y >= h ? h - 1 : y;
      if (isDilate) count += horiz[clampedY * w + x];
      else count += horiz[clampedY * w + x] === 0 ? 1 : 0;
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = isDilate ? (count > 0 ? 1 : 0) : (count === 0 ? 1 : 0);
      const addY = Math.min(h - 1, y + r + 1);
      const remY = Math.max(0, y - r);
      if (isDilate) {
        count += horiz[addY * w + x] - horiz[remY * w + x];
      } else {
        count += (horiz[addY * w + x] === 0 ? 1 : 0) - (horiz[remY * w + x] === 0 ? 1 : 0);
      }
    }
  }
  return out;
}

function buildMaskContours(mask: Uint8Array, w: number, h: number): [number, number][][] {
  const stride = w + 1;
  const adj = new Map<number, number[]>();
  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const k0 = y0 * stride + x0;
    const k1 = y1 * stride + x1;
    let list = adj.get(k0);
    if (!list) {
      list = [];
      adj.set(k0, list);
    }
    list.push(k1);
  };

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (mask[idx] !== 1) continue;
      if (y === 0 || mask[idx - w] !== 1) addEdge(x, y, x + 1, y);
      if (x === w - 1 || mask[idx + 1] !== 1) addEdge(x + 1, y, x + 1, y + 1);
      if (y === h - 1 || mask[idx + w] !== 1) addEdge(x + 1, y + 1, x, y + 1);
      if (x === 0 || mask[idx - 1] !== 1) addEdge(x, y + 1, x, y);
    }
  }

  const paths: [number, number][][] = [];
  for (const [startKey, startList] of adj.entries()) {
    while (startList.length > 0) {
      const path: [number, number][] = [];
      let cur = startKey;
      let next = startList.pop()!;
      const sx = cur % stride;
      const sy = (cur - sx) / stride;
      path.push([sx / w, sy / h]);
      let prevDx = (next % stride) - sx;
      let prevDy = ((next - (next % stride)) / stride) - sy;
      cur = next;

      let safety = 0;
      const maxSteps = w * h * 4;
      while (cur !== startKey && safety++ < maxSteps) {
        const list = adj.get(cur);
        if (!list || list.length === 0) break;
        next = list.pop()!;
        const cx = cur % stride;
        const cy = (cur - cx) / stride;
        const nx = next % stride;
        const ny = (next - nx) / stride;
        const dx = nx - cx;
        const dy = ny - cy;
        if (dx !== prevDx || dy !== prevDy) {
          path.push([cx / w, cy / h]);
          prevDx = dx;
          prevDy = dy;
        }
        cur = next;
      }

      if (path.length >= 2) {
        paths.push(path);
      }
    }
  }
  return paths;
}

function applyManualEraseToDataUrl(
  dataUrl: string,
  manualStrokes: ManualEraseStroke[],
  quickErasedAlpha?: Uint8Array | null
): Promise<string> {
  const hasQuick = Boolean(quickErasedAlpha && quickErasedAlpha.some((v) => v > 0));
  if (manualStrokes.length === 0 && !hasQuick) return Promise.resolve(dataUrl);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0);
      if (manualStrokes.length > 0) {
        compositeManualEraseOnCtx(ctx, c.width, c.height, manualStrokes);
      }
      if (hasQuick && quickErasedAlpha) {
        applyAlphaMaskEraseOnCtx(ctx, c.width, c.height, quickErasedAlpha);
      }
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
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
  const [tool, setTool] = useState<'select' | 'pan' | 'eyedropper' | 'quickSelect' | 'erase' | 'restore' | 'manualEraser'>('select');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  zoomRef.current = zoom;
  panRef.current = pan;
  const [spaceHeld, setSpaceHeld] = useState(false);
  const panningRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [brushSizePx, setBrushSizePx] = useState(16);
  const [brushSizeInput, setBrushSizeInput] = useState('16');
  const [eraserSizePx, setEraserSizePx] = useState(16);
  const [eraserSizeInput, setEraserSizeInput] = useState('16');
  const [eraserSharpness, setEraserSharpness] = useState(80);
  const [eraserQuickTab, setEraserQuickTab] = useState<'eraser' | 'quickSelect'>('eraser');
  const [brushCursor, setBrushCursor] = useState<{ x: number; y: number; diameter: number } | null>(null);
  const lastBrushRectWidthRef = useRef<number>(640);
  const [strokes, setStrokes] = useState<BrushStroke[]>([]);
  const [manualEraseStrokes, setManualEraseStrokes] = useState<ManualEraseStroke[]>([]);
  const activeManualStrokeRef = useRef<ManualEraseStroke | null>(null);
  const lastStrokeEndRef = useRef<{ tool: 'erase' | 'restore' | 'manualEraser'; point: [number, number] } | null>(null);
  const shiftDragOriginRef = useRef<[number, number] | null>(null);

  const commitSizeInput = (
    raw: string,
    setVal: React.Dispatch<React.SetStateAction<number>>,
    setInput: React.Dispatch<React.SetStateAction<string>>,
    fallback: number
  ) => {
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setInput(String(fallback));
      return;
    }
    setVal(parsed);
    setInput(String(parsed));
  };

  const getCursorDiameterPx = (sizePx: number, displayWidth: number) => {
    const imgW = srcPixelsRef.current?.w || displayWidth || 640;
    return Math.max(4, sizePx * (displayWidth / imgW));
  };

  // Chroma/color removal controls (available on all platforms alongside Apple Vision / ONNX)
  const [removeMethod, setRemoveMethod] = useState<'ai' | 'color'>('ai');
  const [chromaColor, setChromaColor] = useState('#FFFFFF');
  const [chromaTolerance, setChromaTolerance] = useState(28);
  const [quickSelTolerance, setQuickSelTolerance] = useState(32);
  const [quickSelExpand, setQuickSelExpand] = useState(0);
  const [quickSelFeather, setQuickSelFeather] = useState(2);
  const [quickSelCount, setQuickSelCount] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>(imageSrc);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const antsCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const previewSeqRef = useRef(0);
  const srcPixelsRef = useRef<{ w: number; h: number; data: Uint8ClampedArray } | null>(null);
  const quickMaskRef = useRef<Uint8Array | null>(null);
  const erasedMaskRef = useRef<Uint8Array | null>(null);
  const quickErasedAlphaRef = useRef<Uint8Array | null>(null);
  const quickContourPathsRef = useRef<[number, number][][]>([]);
  const quickOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const quickSeedsRef = useRef<{ nx: number; ny: number }[]>([]);
  const marchOffsetRef = useRef(0);
  interface ModalSnap {
    analysis: VisionAnalyzeResult | null;
    selectedIds: number[];
    liveMaskReady: boolean;
    previewUrl: string;
    strokes: BrushStroke[];
    manualEraseStrokes: ManualEraseStroke[];
    erased: Uint8Array | null;
    quickErasedAlpha: Uint8Array | null;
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
    manualEraseStrokes,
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
    manualEraseStrokes,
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
    manualEraseStrokes: modalStateRef.current.manualEraseStrokes.map((s) => ({
      ...s,
      points: s.points.map((p) => [...p]),
    })),
    erased: erasedMaskRef.current ? new Uint8Array(erasedMaskRef.current) : null,
    quickErasedAlpha: quickErasedAlphaRef.current ? new Uint8Array(quickErasedAlphaRef.current) : null,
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
    setManualEraseStrokes(snap.manualEraseStrokes);
    lastStrokeEndRef.current = null;
    if (snap.erased) {
      erasedMaskRef.current = new Uint8Array(snap.erased);
    } else if (erasedMaskRef.current) {
      erasedMaskRef.current.fill(0);
    }
    if (snap.quickErasedAlpha) {
      quickErasedAlphaRef.current = new Uint8Array(snap.quickErasedAlpha);
    } else if (quickErasedAlphaRef.current) {
      quickErasedAlphaRef.current.fill(0);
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

  const hasBgRemoved = Boolean(analysis || liveMaskReady || chromaActive || strokes.length > 0 || manualEraseStrokes.length > 0);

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
    setManualEraseStrokes([]);
    lastStrokeEndRef.current = null;
    if (erasedMaskRef.current) erasedMaskRef.current.fill(0);
    if (quickMaskRef.current) quickMaskRef.current.fill(0);
    if (quickErasedAlphaRef.current) quickErasedAlphaRef.current.fill(0);
    quickContourPathsRef.current = [];
    quickOverlayCanvasRef.current = null;
    quickSeedsRef.current = [];
    setQuickSelExpand(0);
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
      quickErasedAlphaRef.current = new Uint8Array(w * h);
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
          ctx.lineWidth = Math.max(1, s.radiusNormalized * c.width * 2);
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
      const curManual = modalStateRef.current.manualEraseStrokes;
      if (curManual.length > 0) {
        compositeManualEraseOnCtx(ctx, c.width, c.height, curManual);
      }
      if (quickErasedAlphaRef.current) {
        applyAlphaMaskEraseOnCtx(ctx, c.width, c.height, quickErasedAlphaRef.current);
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
        const finalUrl = await applyManualEraseToDataUrl(
          res.imageDataUrl,
          modalStateRef.current.manualEraseStrokes,
          quickErasedAlphaRef.current
        );
        if (seq === previewSeqRef.current) {
          setPreviewUrl(finalUrl);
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

    // Draw Quick Selection highlight tint overlay (crisp 1px marching ants + feather halo are drawn on antsCanvasRef)
    if (quickSelCount > 0 && quickOverlayCanvasRef.current) {
      ctx.drawImage(quickOverlayCanvasRef.current, 0, 0, c.width, c.height);
    }

    // Draw manual brush/eraser strokes ONLY while actively dragging (once released, the real transparent cutout shows!)
    if (drawingRef.current) {
      if (activeManualStrokeRef.current) {
        const ms = activeManualStrokeRef.current;
        const imgW = srcPixelsRef.current?.w || c.width || 640;
        const dispDiameter = Math.max(1, ms.diameterPx * (c.width / imgW));
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.lineWidth = dispDiameter;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (ms.points.length === 1) {
          ctx.beginPath();
          ctx.arc(ms.points[0][0] * c.width, ms.points[0][1] * c.height, Math.max(0.5, dispDiameter / 2), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ms.points.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p[0] * c.width, p[1] * c.height);
            else ctx.lineTo(p[0] * c.width, p[1] * c.height);
          });
          ctx.stroke();
        }
      } else {
        const s = strokes[strokes.length - 1];
        if (s) {
          ctx.strokeStyle = s.isErase ? 'rgba(239, 68, 68, 0.55)' : 'rgba(34, 197, 94, 0.55)';
          ctx.fillStyle = s.isErase ? 'rgba(239, 68, 68, 0.55)' : 'rgba(34, 197, 94, 0.55)';
          ctx.lineWidth = Math.max(1, s.radiusNormalized * c.width * 2);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (s.points.length === 1) {
            ctx.beginPath();
            ctx.arc(s.points[0][0] * c.width, s.points[0][1] * c.height, Math.max(0.5, s.radiusNormalized * c.width), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            s.points.forEach((p, idx) => {
              if (idx === 0) ctx.moveTo(p[0] * c.width, p[1] * c.height);
              else ctx.lineTo(p[0] * c.width, p[1] * c.height);
            });
            ctx.stroke();
          }
        }
      }
    }
  };

  const renderAntsCanvas = () => {
    const ac = antsCanvasRef.current;
    const vp = viewportRef.current;
    const wrap = imgWrapRef.current;
    if (!ac || !vp) return;
    const vpRect = vp.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const targetW = Math.max(1, Math.round(vpRect.width * dpr));
    const targetH = Math.max(1, Math.round(vpRect.height * dpr));
    if (ac.width !== targetW || ac.height !== targetH) {
      ac.width = targetW;
      ac.height = targetH;
    }
    const ctx = ac.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ac.width, ac.height);

    const contours = quickContourPathsRef.current;
    if (!wrap || quickSelCount <= 0 || contours.length === 0) return;
    const imgRect = wrap.getBoundingClientRect();
    const ox = imgRect.left - vpRect.left;
    const oy = imgRect.top - vpRect.top;
    const iw = imgRect.width;
    const ih = imgRect.height;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const buildPath = () => {
      ctx.beginPath();
      for (const poly of contours) {
        for (let i = 0; i < poly.length; i++) {
          const sx = ox + poly[i][0] * iw;
          const sy = oy + poly[i][1] * ih;
          const x = Math.round(sx * dpr) / dpr;
          const y = Math.round(sy * dpr) / dpr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
    };

    // Draw soft feather border halo around selection boundary when feather > 0
    if (quickSelFeather > 0) {
      const natW = srcPixelsRef.current?.w || iw || 1;
      const featherScreenPx = Math.max(1.5, quickSelFeather * 2 * (iw / natW));
      ctx.save();
      buildPath();
      ctx.setLineDash([]);
      ctx.lineWidth = featherScreenPx;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.stroke();
      ctx.restore();
    }

    // Crisp 1-physical-pixel marching ants regardless of zoom level or DPR
    ctx.save();
    buildPath();
    ctx.lineWidth = 1 / dpr;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.stroke();

    const dashLen = 4;
    ctx.setLineDash([dashLen, dashLen]);
    ctx.lineDashOffset = -(marchOffsetRef.current % (dashLen * 2));
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.96)';
    ctx.stroke();
    ctx.restore();
  };

  useEffect(() => {
    renderOverlayCanvas();
    renderAntsCanvas();
  }, [strokes, manualEraseStrokes, quickSelCount, quickSelFeather, zoom, pan]);

  // Animate Photoshop-style marching ants while quick selection is active
  useEffect(() => {
    if (quickSelCount <= 0) {
      renderAntsCanvas();
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(100, ts - lastTs);
      lastTs = ts;
      marchOffsetRef.current = (marchOffsetRef.current + dt * 0.025) % 8;
      renderAntsCanvas();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickSelCount, quickSelFeather]);

  const rebuildQuickOverlayCache = () => {
    const qm = quickMaskRef.current;
    const sp = srcPixelsRef.current;
    if (!qm || !sp) {
      quickContourPathsRef.current = [];
      quickOverlayCanvasRef.current = null;
      return;
    }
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
          od[p + 3] = 55;
        }
      }
      octx.putImageData(out, 0, 0);
      quickOverlayCanvasRef.current = off;
    }
    quickContourPathsRef.current = buildMaskContours(qm, sp.w, sp.h);
  };

  const deleteQuickSelection = () => {
    const qm = quickMaskRef.current;
    const sp = srcPixelsRef.current;
    if (!qm || !sp || quickSelCount === 0) return;
    pushModalHistory();
    const feathered = blurBinaryMaskToAlpha(qm, sp.w, sp.h, quickSelFeather);
    if (!quickErasedAlphaRef.current || quickErasedAlphaRef.current.length !== sp.w * sp.h) {
      quickErasedAlphaRef.current = new Uint8Array(sp.w * sp.h);
    }
    const qea = quickErasedAlphaRef.current;
    for (let i = 0; i < qm.length; i++) {
      if (feathered[i] > qea[i]) qea[i] = feathered[i];
      qm[i] = 0;
    }
    quickContourPathsRef.current = [];
    quickOverlayCanvasRef.current = null;
    quickSeedsRef.current = [];
    setQuickSelExpand(0);
    setQuickSelCount(0);
    if (removeMethod === 'color' && chromaActive) {
      applyChromaRemoval();
    } else {
      const targetSrc = isVision && removeMethod === 'ai' ? (liveMaskReady ? previewUrl : imageSrc) : previewUrl;
      applyManualEraseToDataUrl(targetSrc, [], feathered).then((nextUrl) => {
        setPreviewUrl(nextUrl);
        setLiveMaskReady(true);
      });
    }
  };

  const clearQuickSelection = () => {
    if (quickMaskRef.current) quickMaskRef.current.fill(0);
    quickContourPathsRef.current = [];
    quickOverlayCanvasRef.current = null;
    quickSeedsRef.current = [];
    setQuickSelExpand(0);
    setQuickSelCount(0);
  };

  const recomputeQuickSelectFromSeeds = (tolerance: number, expandPx = 0) => {
    const sp = srcPixelsRef.current;
    const seeds = quickSeedsRef.current;
    if (!sp || seeds.length === 0) return;
    const { w, h, data } = sp;
    const maxDist = tolerance * 2.2;

    if (!quickMaskRef.current || quickMaskRef.current.length !== w * h) {
      quickMaskRef.current = new Uint8Array(w * h);
    }
    const qm = quickMaskRef.current;
    qm.fill(0);

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);

    for (const seed of seeds) {
      const sx = Math.min(w - 1, Math.max(0, Math.floor(seed.nx * w)));
      const sy = Math.min(h - 1, Math.max(0, Math.floor(seed.ny * h)));
      const seedIdx = (sy * w + sx) * 4;
      const sr = data[seedIdx];
      const sg = data[seedIdx + 1];
      const sb = data[seedIdx + 2];

      visited.fill(0);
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
    }

    if (expandPx !== 0) {
      const morphed = morphBinaryMask(qm, w, h, expandPx);
      qm.set(morphed);
    }

    let count = 0;
    for (let i = 0; i < qm.length; i++) if (qm[i] === 1) count++;
    if (count > 0) rebuildQuickOverlayCache();
    else {
      quickContourPathsRef.current = [];
      quickOverlayCanvasRef.current = null;
    }
    setQuickSelCount(count);
    renderOverlayCanvas();
    renderAntsCanvas();
  };

  const runQuickSelectAt = (nx: number, ny: number, additive: boolean) => {
    if (!additive) quickSeedsRef.current = [{ nx, ny }];
    else quickSeedsRef.current = [...quickSeedsRef.current, { nx, ny }];
    recomputeQuickSelectFromSeeds(quickSelTolerance, quickSelExpand);
  };

  // Real-time update when sensitivity or expand/contract changes while a quick selection is active
  useEffect(() => {
    if (quickSeedsRef.current.length === 0) return;
    const timer = window.setTimeout(() => {
      recomputeQuickSelectFromSeeds(quickSelTolerance, quickSelExpand);
    }, 30);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickSelTolerance, quickSelExpand]);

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
      const isEditable =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      if (!isEditable) {
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setZoom((z) => {
            const next = Math.min(5, Math.max(0.5, Number((z / 1.15).toFixed(2))));
            zoomRef.current = next;
            return next;
          });
          return;
        }
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setZoom((z) => {
            const next = Math.min(5, Math.max(0.5, Number((z * 1.15).toFixed(2))));
            zoomRef.current = next;
            return next;
          });
          return;
        }
        if (e.key === '0' || e.key === '1') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          zoomRef.current = 1;
          panRef.current = { x: 0, y: 0 };
          setZoom(1);
          setPan({ x: 0, y: 0 });
          return;
        }
      }
      if (e.key === '[' || e.key === ']') {
        if (!isEditable) {
          e.preventDefault();
          e.stopPropagation();
          const delta = e.key === '[' ? -1 : 1;
          if (tool === 'manualEraser') {
            setEraserSizePx((prev) => {
              const next = Math.max(1, prev + delta);
              setEraserSizeInput(String(next));
              setBrushCursor((cur) =>
                cur ? { ...cur, diameter: getCursorDiameterPx(next, lastBrushRectWidthRef.current) } : cur
              );
              return next;
            });
          } else {
            setBrushSizePx((prev) => {
              const next = Math.max(1, prev + delta);
              setBrushSizeInput(String(next));
              setBrushCursor((cur) =>
                cur ? { ...cur, diameter: getCursorDiameterPx(next, lastBrushRectWidthRef.current) } : cur
              );
              return next;
            });
          }
          return;
        }
      }
      if (!isEditable) {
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
  }, [removeMethod, quickSelCount, tool]);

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
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const px = e.clientX - cx;
    const py = e.clientY - cy;
    const prevZ = zoomRef.current;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const nextZ = Math.min(5, Math.max(0.5, Number((prevZ * factor).toFixed(2))));
    if (nextZ === prevZ) return;
    const scaleRatio = nextZ / prevZ;
    const prevPan = panRef.current;
    const nextPan = {
      x: px - (px - prevPan.x) * scaleRatio,
      y: py - (py - prevPan.y) * scaleRatio,
    };
    zoomRef.current = nextZ;
    panRef.current = nextPan;
    setZoom(nextZ);
    setPan(nextPan);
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
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    if (tool === 'eyedropper' || tool === 'quickSelect') {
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
    if (tool !== 'erase' && tool !== 'restore' && tool !== 'manualEraser') return;
    pushModalHistory();

    const prevEnd = lastStrokeEndRef.current;
    const hasShiftAnchor = e.shiftKey && prevEnd && prevEnd.tool === tool;
    const initialPoints: number[][] = hasShiftAnchor ? [prevEnd.point, [nx, ny]] : [[nx, ny]];
    shiftDragOriginRef.current = hasShiftAnchor ? prevEnd.point : [nx, ny];
    drawingRef.current = true;

    if (tool === 'manualEraser') {
      const ms: ManualEraseStroke = {
        diameterPx: Math.max(1, eraserSizePx),
        sharpness: eraserSharpness,
        points: initialPoints,
      };
      activeManualStrokeRef.current = ms;
      setManualEraseStrokes((prev) => [...prev, ms]);
      renderOverlayCanvas();
      return;
    }

    const imgW = srcPixelsRef.current?.w || rect.width || 640;
    const radiusNormalized = Math.max(0.5, brushSizePx / 2) / imgW;
    setStrokes((prev) => [...prev, { isErase: tool === 'erase', radiusNormalized, points: initialPoints }]);
  };

  const handleBrushMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    lastBrushRectWidthRef.current = rect.width;
    if (tool === 'erase' || tool === 'restore' || tool === 'manualEraser') {
      const activePx = tool === 'manualEraser' ? eraserSizePx : brushSizePx;
      setBrushCursor({
        x: e.clientX,
        y: e.clientY,
        diameter: getCursorDiameterPx(activePx, rect.width),
      });
    } else if (brushCursor) {
      setBrushCursor(null);
    }
    if (!drawingRef.current || (tool !== 'erase' && tool !== 'restore' && tool !== 'manualEraser')) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (tool === 'manualEraser') {
      const cur = activeManualStrokeRef.current;
      if (!cur) return;
      if (e.shiftKey && shiftDragOriginRef.current) {
        cur.points = [shiftDragOriginRef.current, [nx, ny]];
      } else {
        cur.points = [...cur.points, [nx, ny]];
      }
      renderOverlayCanvas();
      return;
    }

    setStrokes((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last) {
        if (e.shiftKey && shiftDragOriginRef.current) {
          last.points = [shiftDragOriginRef.current, [nx, ny]];
        } else {
          last.points = [...last.points, [nx, ny]];
        }
      }
      return next;
    });
  };

  const applyManualStrokeToPreview = (stroke: ManualEraseStroke) => {
    applyManualEraseToDataUrl(previewUrl, [stroke]).then((nextUrl) => {
      setPreviewUrl(nextUrl);
      setLiveMaskReady(true);
    });
  };

  const finishActiveStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    shiftDragOriginRef.current = null;
    if (activeManualStrokeRef.current) {
      const ms = activeManualStrokeRef.current;
      activeManualStrokeRef.current = null;
      const lastPt = ms.points[ms.points.length - 1];
      if (lastPt) {
        lastStrokeEndRef.current = { tool: 'manualEraser', point: [lastPt[0], lastPt[1]] };
      }
      setManualEraseStrokes((prev) => {
        const next = [...prev];
        if (next.length > 0) next[next.length - 1] = { ...ms, points: ms.points.map((p) => [...p]) };
        return next;
      });
      renderOverlayCanvas();
      applyManualStrokeToPreview(ms);
      return;
    }
    const last = modalStateRef.current.strokes[modalStateRef.current.strokes.length - 1];
    if (last && last.points.length > 0) {
      const lastPt = last.points[last.points.length - 1];
      lastStrokeEndRef.current = { tool: last.isErase ? 'erase' : 'restore', point: [lastPt[0], lastPt[1]] };
    }
    renderOverlayCanvas();
    if (removeMethod === 'color') {
      applyChromaRemoval();
    } else if (last) {
      applyStrokeToPreview(last);
    }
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
        const finalUrl = await applyManualEraseToDataUrl(
          res.imageDataUrl,
          modalStateRef.current.manualEraseStrokes,
          quickErasedAlphaRef.current
        );
        onApply(finalUrl, mode);
        onClose();
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
      return;
    }

    // Apply chroma preview + manual brush strokes + manual eraser strokes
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
          ctx.lineWidth = Math.max(1, s.radiusNormalized * c.width * 2);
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
      if (modalStateRef.current.manualEraseStrokes.length > 0) {
        compositeManualEraseOnCtx(ctx, c.width, c.height, modalStateRef.current.manualEraseStrokes);
      }
      if (quickErasedAlphaRef.current) {
        applyAlphaMaskEraseOnCtx(ctx, c.width, c.height, quickErasedAlphaRef.current);
      }
      onApply(c.toDataURL('image/png'), mode);
      onClose();
    };
    img.src = previewUrl;
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ width: 960, maxWidth: '96vw', height: 640 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scissors size={16} />
            <span>{tr('이미지 배경 제거', 'Remove Image Background')}</span>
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

        <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 330px', gap: 14 }}>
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
                  className={`btn btn-icon btn-sm ${tool === 'select' ? 'btn-active' : ''}`}
                  style={{ width: 24, height: 24 }}
                  onClick={() => {
                    lastStrokeEndRef.current = null;
                    setTool('select');
                  }}
                  title={tr('선택 도구', 'Select Tool')}
                >
                  <MousePointer2 size={12} />
                </button>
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
              ref={viewportRef}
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
              ref={imgWrapRef}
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
                  : tool === 'erase' || tool === 'restore' || tool === 'manualEraser'
                    ? 'none'
                    : tool === 'select'
                      ? 'default'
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
              onMouseUp={finishActiveStroke}
              onMouseLeave={() => {
                setBrushCursor(null);
                finishActiveStroke();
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
            <canvas
              ref={antsCanvasRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 8,
              }}
            />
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
                <InlineSliderRow
                  label={tr('색상 허용치', 'Tolerance')}
                  value={chromaTolerance}
                  min={5}
                  max={120}
                  step={1}
                  onChange={setChromaTolerance}
                />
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

            <div className="panel-card" style={{ gap: 8 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 4,
                  borderBottom: '1px solid var(--border)',
                  paddingBottom: 6,
                }}
              >
                <button
                  type="button"
                  className={`btn btn-sm ${eraserQuickTab === 'eraser' ? 'btn-active' : ''}`}
                  style={{ fontSize: 12.5, padding: '0 6px' }}
                  onClick={() => {
                    setEraserQuickTab('eraser');
                    lastStrokeEndRef.current = null;
                    setTool('manualEraser');
                  }}
                >
                  <Eraser size={12} /> {tr('지우개', 'Eraser')}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${eraserQuickTab === 'quickSelect' ? 'btn-active' : ''}`}
                  style={{ fontSize: 12.5, padding: '0 6px' }}
                  onClick={() => {
                    setEraserQuickTab('quickSelect');
                    lastStrokeEndRef.current = null;
                    setTool('quickSelect');
                  }}
                >
                  <Wand2 size={12} /> {tr('빠른 선택 도구', 'Quick Select')}
                </button>
              </div>

              {eraserQuickTab === 'eraser' ? (
                <>
                  <InlineSliderRow
                    label={tr('지우개 크기', 'Eraser Size')}
                    value={eraserSizePx}
                    min={1}
                    max={40}
                    step={1}
                    unit="px"
                    allowOverflowMax
                    onChange={(v) => {
                      setEraserSizePx(v);
                      setEraserSizeInput(String(v));
                    }}
                  />
                  <InlineSliderRow
                    label={tr('선명도', 'Sharpness')}
                    value={eraserSharpness}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={setEraserSharpness}
                  />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.35 }}>
                    {tr('Shift+드래그 또는 Shift+클릭으로 직선 지우기', 'Shift+Drag or Shift+Click for straight lines')}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={manualEraseStrokes.length === 0}
                    onClick={() => {
                      if (manualEraseStrokes.length > 0) pushModalHistory();
                      setManualEraseStrokes([]);
                      lastStrokeEndRef.current = null;
                      if (removeMethod === 'color' || chromaActive) {
                        window.setTimeout(() => applyChromaRemoval(), 0);
                      } else if (analysis && selectedIds.length > 0 && isVision && aiEngine !== 'rembg-api') {
                        visionExtract({
                          imageDataUrl: imageSrc,
                          instanceIds: selectedIds,
                          threshold,
                          edgeShift,
                          feather,
                          trim: false,
                          brushStrokesJson: JSON.stringify(strokes),
                          backend: aiEngine,
                          onnxQuality,
                        })
                          .then((res) => applyManualEraseToDataUrl(res.imageDataUrl, [], quickErasedAlphaRef.current))
                          .then((url) => {
                            setPreviewUrl(url);
                            setLiveMaskReady(true);
                          })
                          .catch(() => {});
                      } else {
                        applyManualEraseToDataUrl(imageSrc, [], quickErasedAlphaRef.current).then(setPreviewUrl);
                      }
                    }}
                  >
                    {tr('지우개 초기화', 'Clear Eraser')}
                  </button>
                </>
              ) : (
                <>
                  <InlineSliderRow
                    label={tr('인식 민감도', 'Sensitivity')}
                    value={quickSelTolerance}
                    min={5}
                    max={120}
                    step={1}
                    onChange={setQuickSelTolerance}
                  />
                  <InlineSliderRow
                    label={tr('영역 확장/축소', 'Expand / Contract')}
                    value={quickSelExpand}
                    min={-15}
                    max={15}
                    step={1}
                    unit="px"
                    onChange={setQuickSelExpand}
                  />
                  <InlineSliderRow
                    label={tr('주변 부드럽게', 'Edge Feather')}
                    value={quickSelFeather}
                    min={0}
                    max={10}
                    step={1}
                    unit="px"
                    onChange={setQuickSelFeather}
                  />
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
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.35 }}>
                    {tr('클릭 시 같은 색 영역을 자동 마킹합니다 (Delete: 삭제 · Esc: 해제)', 'Click to mark matching colors (Delete: Erase · Esc: Clear)')}
                  </div>
                </>
              )}
            </div>

            <div className="panel-card">
              <div className="panel-card-title">{tr('수동 브러시 보정', 'Manual Brush Touch-up')}</div>
              <div className="grid-2">
                <button
                  type="button"
                  className={`btn btn-sm ${tool === 'erase' ? 'btn-active' : ''}`}
                  onClick={() => {
                    lastStrokeEndRef.current = null;
                    setTool(tool === 'erase' ? 'select' : 'erase');
                  }}
                >
                  <Eraser size={12} /> {tr('지우기', 'Erase')}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${tool === 'restore' ? 'btn-active' : ''}`}
                  onClick={() => {
                    lastStrokeEndRef.current = null;
                    setTool(tool === 'restore' ? 'select' : 'restore');
                  }}
                >
                  <Paintbrush size={12} /> {tr('복원', 'Restore')}
                </button>
              </div>
              <InlineSliderRow
                label={tr('브러시 크기', 'Brush Size')}
                value={brushSizePx}
                min={1}
                max={40}
                step={1}
                unit="px"
                allowOverflowMax
                onChange={(v) => {
                  setBrushSizePx(v);
                  setBrushSizeInput(String(v));
                }}
              />
              <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.35 }}>
                {tr('Shift+드래그 또는 Shift+클릭으로 직선 영역 지정', 'Shift+Drag or Shift+Click for straight lines')}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  if (strokes.length > 0) pushModalHistory();
                  setStrokes([]);
                  lastStrokeEndRef.current = null;
                }}
              >
                {tr('브러시 초기화', 'Clear Strokes')}
              </button>
            </div>

            <div className="panel-card">
              <div className="panel-card-title">{tr('경계 세부 보정', 'Edge Refinement')}</div>
              <InlineSliderRow
                label={tr('민감도', 'Threshold')}
                value={threshold}
                min={0.1}
                max={0.9}
                step={0.02}
                decimals={2}
                onChange={setThreshold}
              />
              <InlineSliderRow
                label={tr('외곽선 축소/확장', 'Edge Shift')}
                value={edgeShift}
                min={-8}
                max={8}
                step={0.5}
                unit="px"
                decimals={1}
                onChange={setEdgeShift}
              />
              <InlineSliderRow
                label={tr('경계 부드럽게', 'Feather')}
                value={feather}
                min={0}
                max={8}
                step={0.5}
                unit="px"
                decimals={1}
                onChange={setFeather}
              />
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
      {brushCursor && !isPanMode && (tool === 'erase' || tool === 'restore' || tool === 'manualEraser') && (
        <div
          style={{
            position: 'fixed',
            left: brushCursor.x - brushCursor.diameter / 2,
            top: brushCursor.y - brushCursor.diameter / 2,
            width: brushCursor.diameter,
            height: brushCursor.diameter,
            borderRadius: '50%',
            border:
              tool === 'manualEraser'
                ? '1.5px solid rgba(249, 115, 22, 0.95)'
                : tool === 'erase'
                  ? '1.5px solid rgba(255, 80, 80, 0.95)'
                  : '1.5px solid rgba(52, 211, 153, 0.95)',
            boxShadow: '0 0 0 1px rgba(0,0,0,0.5)',
            background:
              tool === 'manualEraser'
                ? 'rgba(249, 115, 22, 0.14)'
                : tool === 'erase'
                  ? 'rgba(239, 68, 68, 0.14)'
                  : 'rgba(34, 197, 94, 0.14)',
            pointerEvents: 'none',
            zIndex: 2000,
          }}
        />
      )}
    </div>
  );
};
