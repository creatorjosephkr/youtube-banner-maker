import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Copy, Download, FlipHorizontal, FlipVertical, FolderPlus, Group, ImageMinus, ImagePlus, Layers, PenTool, Trash2, Ungroup, Upload } from 'lucide-react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  SAFE_ZONES,
  isProfileDocument,
  type BannerDocument,
  type CanvasLayer,
  type ClipartItem,
  type GradientEditTarget,
  type MarqueeCombineOp,
  type MarqueeSelection,
  type MarqueeShape,
  type PenNode,
  type Point,
  type SafeZoneOptions,
  type ShapeKind,
  type TextDistortCorners,
  type ToolMode,
} from '../types/editor';
import { clamp, parseColor } from '../utils/color';
import { clampCenterOffset, getPolygonVertices, getRoundedPolygonSvgPath, getStarVertices } from '../utils/shapeGeometry';
import { buildCatmullRomSvgPath, computeLinearGradientEndpoints } from '../utils/gradient';
import { clearTextWarpCache, computeAutoTextBounds, getTextBoxPadding, measureTextLayerSize, renderDocumentToCanvas } from '../utils/canvasRender';
import { ensureFontLoaded, getDocumentFontFamilies } from '../utils/fontLoader';
import { combineMarquee, marqueeBounds, pointInMarquee, pointInPolygon, scaleMarquee, translateMarquee } from '../utils/marquee';
import {
  getTextDistortedCornersDoc,
  getTextDistortedCornersLocal,
  isTextDistorted,
  normalizeDistortCorners,
  type CornerKey,
} from '../utils/perspective';
import { getArrowStampDef } from '../data/arrowStamps';
import { MarqueeUnifiedOverlay } from './MarqueeUnifiedOverlay';
import {
  findClosestSegment,
  isPenTool,
  makeCornerNode,
  nodeHasInHandle,
  nodeHasOutHandle,
  penNodesToSvgPath,
  recomputeCurvatureHandles,
  samplePenPath,
} from '../utils/penPath';
import { useI18n } from '../i18n';

const RULER_SIZE = 24;

interface CanvasViewportProps {
  doc: BannerDocument;
  zoom: number;
  pan: Point;
  activeTool: ToolMode;
  brushColor: string;
  brushSize: number;
  brushStyle?: import('../types/editor').BrushStyle;
  brushSoftness?: number;
  selectedIds: string[];
  safeZone: SafeZoneOptions;
  theme?: 'light' | 'dark';
  onChangeZoomPan: (zoom: number, pan: Point) => void;
  onSelect: (ids: string[]) => void;
  onUpdateLayer: (id: string, patch: Partial<CanvasLayer>, commit?: boolean) => void;
  onUpdateLayers?: (updates: Array<{ id: string; patch: Partial<CanvasLayer> }>, commit?: boolean) => void;
  onCommitHistory: () => void;
  onCreateShape: (kind: ShapeKind, start: Point, end: Point, extraPoints?: Point[]) => void;
  onCreateTextAt: (pt: Point) => string;
  onDropImageFiles: (files: FileList) => void;
  onInsertImage: () => void;
  onCursorMove: (pt: Point) => void;
  viewportSizeRef: React.MutableRefObject<{ w: number; h: number }>;
  onSetAsBackground: (layerId: string) => void;
  onRemoveFromBackground: () => void;
  onSaveImageLayer?: (layerId: string) => void;
  onSaveImageToLibrary?: (layerId: string) => void;
  onOpenVectorEdit?: (layerId: string) => void;
  onDecomposeSvg?: (layerId: string) => void;
  onUpdateBackground: (bg: BannerDocument['background'], commit?: boolean) => void;
  onDuplicateLayer: (layerId: string, offset?: Point) => string | null;
  onDeleteLayer: (layerId: string) => void;
  onMoveLayerOrder?: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onSetClippingMask?: () => void;
  onReleaseClippingMask?: () => void;
  typoPreviewLayers?: CanvasLayer[] | null;
  onConfirmTypoPreview?: () => void;
  onCancelTypoPreview?: () => void;
  radialCenterEdit?: { layerId: string; target: GradientEditTarget } | null;
  rainbowStopsEdit?: { layerId: string; target: GradientEditTarget } | null;
  onRequestShapeCreateModal?: (kind: 'rectangle' | 'ellipse', pt: Point) => void;
  onApplyPathCutout?: (points: Point[], closed?: boolean) => void;
  marquee?: MarqueeSelection | null;
  onChangeMarquee?: (m: MarqueeSelection | null) => void;
  marqueeRadius?: number;
  onCopyMarquee?: () => void;
  onDeleteMarquee?: () => void;
  onDuplicateMarqueeToLayer?: () => void;
  arrowDefaults?: {
    strokeColor: string;
    strokeWidth: number;
    dashed: boolean;
    arrowStart: import('../types/editor').ArrowStartStyle;
    arrowEnd: import('../types/editor').ArrowEndStyle;
  };
  pendingStampId?: string | null;
  onPlaceArrowStamp?: (stampId: string, pt: Point) => void;
  pendingClipart?: ClipartItem | null;
  onPlaceClipart?: (item: ClipartItem, pt: Point) => void;
}

type DragAction =
  | { kind: 'pan'; startClient: Point; startPan: Point }
  | {
      kind: 'move';
      layerId: string;
      startDoc: Point;
      origX: number;
      origY: number;
      origPoints?: Point[];
      origCtrl?: Point;
      altDuplicate?: boolean;
      multiOrig?: Array<{ id: string; x: number; y: number; points?: Point[]; curveControl?: Point }>;
      moved?: boolean;
      pendingSingleSelectId?: string;
    }
  | { kind: 'boxSelect'; startDoc: Point; curDoc: Point; additive: boolean; baseSelectedIds: string[] }
  | { kind: 'resize'; layerId: string; handle: string; startDoc: Point; orig: { x: number; y: number; w: number; h: number }; origFontSize?: number }
  | {
      kind: 'distort';
      layerId: string;
      handle: CornerKey | 'n' | 's';
      startDoc: Point;
      origDistort: TextDistortCorners;
      orig: { x: number; y: number; w: number; h: number; rot: number };
    }
  | { kind: 'rotate'; layerId: string; centerDoc: Point; startAngle: number; origRotation: number }
  | {
      kind: 'radialCenter';
      layerId: string;
      target: GradientEditTarget;
      bounds: { x: number; y: number; w: number; h: number };
      cx: number;
      cy: number;
      rot: number;
    }
  | {
      kind: 'rainbowStop';
      layerId: string;
      target: GradientEditTarget;
      stopId: string;
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      nx: number;
      ny: number;
      perpHalf: number;
      cx: number;
      cy: number;
      rot: number;
    }
  | {
      kind: 'cropEdge';
      layerId: string;
      edge: 'n' | 's' | 'w' | 'e';
      startDoc: Point;
      origBox: { x: number; y: number; w: number; h: number };
      origCrop: { x: number; y: number; w: number; h: number };
    }
  | { kind: 'bgMove'; startDoc: Point; origOffsetX: number; origOffsetY: number }
  | { kind: 'bgResize'; handle: string; startDoc: Point; origScale: number; origOffsetX: number; origOffsetY: number; baseW: number; baseH: number; rot: number }
  | { kind: 'curveCtrl'; layerId: string }
  | { kind: 'shapeCenter'; layerId: string }
  | { kind: 'lineEndpoint'; layerId: string; index: 0 | 1 }
  | { kind: 'polyPoint'; layerId: string; index: number }
  | { kind: 'drawShape'; shapeKind: ShapeKind; startDoc: Point; curDoc: Point; rawDoc: Point }
  | { kind: 'drawFreehand'; strokeKind: 'brush'; points: Point[] }
  | { kind: 'drawLasso'; points: Point[]; combineOp?: MarqueeCombineOp }
  | { kind: 'polyLassoAnchor'; index: number }
  | { kind: 'marqueeAnchor'; index: number }
  | { kind: 'penDrawHandle'; index: number; startDoc: Point }
  | { kind: 'penMoveNode'; index: number }
  | { kind: 'penMoveHandle'; index: number; side: 'in' | 'out'; breakSymmetry: boolean }
  | { kind: 'movePenPath'; startDoc: Point; origNodes: PenNode[] }
  | { kind: 'moveLasso'; startDoc: Point; origPoints: Point[] }
  | { kind: 'drawMarquee'; marqueeKind: 'rect' | 'ellipse'; startDoc: Point; curDoc: Point }
  | { kind: 'moveMarquee'; startDoc: Point; origMarquee: MarqueeSelection }
  | { kind: 'resizeMarquee'; handle: string; startDoc: Point; origMarquee: MarqueeSelection };

function constrainShapePoint(shapeKind: ShapeKind, start: Point, end: Point): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (shapeKind === 'rectangle' || shapeKind === 'ellipse' || shapeKind === 'triangle' || shapeKind === 'star') {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    return {
      x: start.x + (dx >= 0 ? size : -size),
      y: start.y + (dy >= 0 ? size : -size),
    };
  }
  if (shapeKind === 'line' || shapeKind === 'arrow' || shapeKind === 'curvedArrow') {
    const len = Math.hypot(dx, dy);
    const snapped = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    return {
      x: start.x + Math.cos(snapped) * len,
      y: start.y + Math.sin(snapped) * len,
    };
  }
  return end;
}

function chooseTickStep(zoom: number): { major: number; minor: number } {
  const pxPerUnit = zoom;
  const candidates = [20, 50, 100, 200, 250, 500, 1000];
  for (const major of candidates) {
    if (major * pxPerUnit >= 64) {
      return { major, minor: major / 5 };
    }
  }
  return { major: 1000, minor: 200 };
}

export const CanvasViewport: React.FC<CanvasViewportProps> = ({
  doc,
  zoom,
  pan,
  activeTool,
  brushColor,
  brushSize,
  brushStyle = 'round',
  brushSoftness = 0.35,
  selectedIds,
  safeZone,
  onChangeZoomPan,
  onSelect,
  onUpdateLayer,
  onUpdateLayers,
  onCommitHistory,
  onCreateShape,
  onCreateTextAt,
  onDropImageFiles,
  onInsertImage,
  onCursorMove,
  viewportSizeRef,
  onSetAsBackground,
  onRemoveFromBackground,
  onSaveImageLayer,
  onSaveImageToLibrary,
  onOpenVectorEdit,
  onDecomposeSvg,
  onUpdateBackground,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayerOrder,
  onGroupSelected,
  onUngroupSelected,
  onSetClippingMask,
  onReleaseClippingMask,
  typoPreviewLayers = null,
  onConfirmTypoPreview,
  onCancelTypoPreview,
  radialCenterEdit = null,
  rainbowStopsEdit = null,
  onRequestShapeCreateModal,
  arrowDefaults,
  onApplyPathCutout,
  marquee = null,
  onChangeMarquee,
  marqueeRadius = 0,
  onCopyMarquee,
  onDeleteMarquee,
  onDuplicateMarqueeToLayer,
  pendingStampId = null,
  onPlaceArrowStamp,
  pendingClipart = null,
  onPlaceClipart,
  theme = 'dark',
}) => {
  const { tr } = useI18n();
  const docWidth = doc.width || CANVAS_WIDTH;
  const docHeight = doc.height || CANVAS_HEIGHT;
  const isProfile = isProfileDocument(doc);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const topRulerRef = useRef<HTMLCanvasElement>(null);
  const leftRulerRef = useRef<HTMLCanvasElement>(null);

  const [stageSize, setStageSize] = useState({ w: 1120, h: 630 });
  const [spaceDown, setSpaceDown] = useState(false);
  const [bgModDown, setBgModDown] = useState(false);
  const [altDown, setAltDown] = useState(false);
  const [shiftDown, setShiftDown] = useState(false);
  const [pointerScreen, setPointerScreen] = useState<Point | null>(null);
  const [drag, setDrag] = useState<DragAction | null>(null);
  const [hoverRotate, setHoverRotate] = useState(false);
  const [polyPoints, setPolyPoints] = useState<Point[]>([]);
  const [penNodes, setPenNodes] = useState<PenNode[]>([]);
  const [penClosed, setPenClosed] = useState(false);
  const [penFinished, setPenFinished] = useState(false);
  const penPastRef = useRef<{ nodes: PenNode[]; closed: boolean }[]>([]);
  const penFutureRef = useRef<{ nodes: PenNode[]; closed: boolean }[]>([]);
  const pushPenHistory = useCallback(() => {
    penPastRef.current = [...penPastRef.current.slice(-49), { nodes: penNodes.map((n) => ({ ...n })), closed: penClosed }];
    penFutureRef.current = [];
  }, [penNodes, penClosed]);
  const clearPenHistory = useCallback(() => {
    penPastRef.current = [];
    penFutureRef.current = [];
  }, []);
  const [polyLassoPoints, setPolyLassoPoints] = useState<Point[]>([]);
  const [polyLassoClosed, setPolyLassoClosed] = useState(false);
  const [lassoKind, setLassoKind] = useState<'freehand' | 'polygonal'>('polygonal');
  const [pendingArrow, setPendingArrow] = useState<{ kind: 'arrow' | 'curvedArrow'; startDoc: Point; curDoc: Point; rawDoc: Point } | null>(null);
  const [hoverDoc, setHoverDoc] = useState<Point | null>(null);
  const hoverDocRef = useRef<Point | null>(null);
  const rulerRafRef = useRef<number | null>(null);
  const [snapLines, setSnapLines] = useState<{ x?: number; y?: number }>({});
  const [guideDarkText, setGuideDarkText] = useState(false);

  // Switch safe-zone lines/labels to dark ink ONLY on genuinely bright/white backgrounds (>168),
  // keeping crisp white on blue skies, mid-tones, and dark photos.
  useEffect(() => {
    const bg = doc.background;
    const lum = (hex: string) => {
      const c = parseColor(hex);
      return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    };
    if (bg.mode === 'transparent') {
      setGuideDarkText(true);
      return;
    }

    if (bg.mode === 'solid') {
      setGuideDarkText(lum(bg.color1 ?? '#000000') > 168);
      return;
    }

    if (bg.mode === 'gradient') {
      setGuideDarkText((lum(bg.color1 ?? '#000000') + lum(bg.color2 ?? '#000000')) / 2 > 168);
      return;
    }

    if (bg.mode === 'image' && bg.image?.src) {
      let cancelled = false;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        try {
          const c = document.createElement('canvas');
          c.width = 32;
          c.height = 18;
          const ctx = c.getContext('2d');
          if (!ctx) return;
          ctx.fillStyle = bg.image?.bgColor ?? '#000000';
          ctx.fillRect(0, 0, 32, 18);
          ctx.globalAlpha = bg.image?.opacity ?? 1;
          ctx.drawImage(img, 0, 0, 32, 18);
          // Sample the central horizontal safe-zone band (rows 6..11 of 18)
          const data = ctx.getImageData(0, 6, 32, 6).data;
          let sum = 0;
          const count = data.length / 4;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          }
          setGuideDarkText(sum / Math.max(1, count) > 168);
        } catch {
          setGuideDarkText(false);
        }
      };
      img.src = bg.image.src;
      return () => {
        cancelled = true;
      };
    }
    setGuideDarkText(lum(bg.color1 ?? '#000000') > 168);
  }, [doc.background]);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const inlineEditOrigRef = useRef<(CanvasLayer & { type: 'text' }) | null>(null);
  const inlineEditDirtyRef = useRef(false);
  const inlineEditSelectAllRef = useRef(false);
  const inlinePasteRef = useRef(false);
  const [renderTick, setRenderTick] = useState(0);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; layerId: string | null } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const onDown = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  const selectedLayer = doc.layers.find((l) => l.id === selectedIds[0]);

  useEffect(() => {
    const updateSize = () => {
      if (stageRef.current) {
        const w = stageRef.current.clientWidth;
        const h = stageRef.current.clientHeight;
        setStageSize({ w, h });
        viewportSizeRef.current = { w, h };
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [viewportSizeRef]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) setBgModDown(true);
      if (e.altKey) setAltDown(true);
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.code === 'Space') {
        setSpaceDown(true);
        e.preventDefault();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && polyLassoPoints.length >= 3) {
        e.preventDefault();
        onChangeMarquee?.({ kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) });
        setPolyLassoPoints([]);
        setPolyLassoClosed(false);
        setHoverDoc(null);
      } else if ((e.metaKey || e.ctrlKey) && !e.altKey && e.code === 'KeyJ' && marquee) {
        e.preventDefault();
        onDuplicateMarqueeToLayer?.();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && marquee) {
        e.preventDefault();
        onCopyMarquee?.();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && marquee) {
        e.preventDefault();
        onDeleteMarquee?.();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && (isPenTool(activeTool) || penNodes.length > 0)) {
        const wantRedo = e.shiftKey;
        if (wantRedo && penFutureRef.current.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          const next = penFutureRef.current.pop()!;
          penPastRef.current.push({ nodes: penNodes.map((n) => ({ ...n })), closed: penClosed });
          setPenNodes(next.nodes);
          setPenClosed(next.closed);
          return;
        }
        if (!wantRedo && penPastRef.current.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          const prev = penPastRef.current.pop()!;
          penFutureRef.current.push({ nodes: penNodes.map((n) => ({ ...n })), closed: penClosed });
          setPenNodes(prev.nodes);
          setPenClosed(prev.closed);
          return;
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && (isPenTool(activeTool) || penNodes.length > 0) && penFutureRef.current.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        const next = penFutureRef.current.pop()!;
        penPastRef.current.push({ nodes: penNodes.map((n) => ({ ...n })), closed: penClosed });
        setPenNodes(next.nodes);
        setPenClosed(next.closed);
        return;
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && penNodes.length > 0 && !penClosed) {
        e.preventDefault();
        e.stopPropagation();
        pushPenHistory();
        setPenNodes((prev) => prev.slice(0, -1));
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && marquee) {
        e.preventDefault();
        onChangeMarquee?.(null);
      } else if (e.key === 'Escape' && marquee) {
        onChangeMarquee?.(null);
      } else if (e.key === 'Enter' && polyPoints.length >= 2) {
        onCreateShape('polyline', polyPoints[0], polyPoints[polyPoints.length - 1], polyPoints);
        setPolyPoints([]);
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && penNodes.length >= 3) {
        e.preventDefault();
        const sampled = samplePenPath(penNodes, penClosed);
        onChangeMarquee?.({ kind: 'polygon', points: sampled });
        setPenNodes([]);
        setPenClosed(false);
        clearPenHistory();
        setHoverDoc(null);
      } else if (e.key === 'Enter' && penNodes.length >= 2) {
        if (penClosed && penNodes.length >= 3) {
          const sampled = samplePenPath(penNodes, true);
          onApplyPathCutout?.(sampled, true);
          setPenNodes([]);
          setPenClosed(false);
          setPenFinished(false);
          clearPenHistory();
          setHoverDoc(null);
        } else {
          // Finish open pen path WITHOUT applying line/stroke shape properties
          setPenFinished(true);
          setHoverDoc(null);
        }
      } else if (e.key === 'Enter' && polyLassoPoints.length >= 3) {
        onChangeMarquee?.(
          marquee && (e.shiftKey || e.altKey)
            ? combineMarquee(
                marquee,
                { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) },
                e.shiftKey ? 'add' : 'subtract'
              )
            : { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) }
        );
        setPolyLassoPoints([]);
        setPolyLassoClosed(false);
        setHoverDoc(null);
      } else if (e.key === 'Escape' && polyPoints.length > 0) {
        setPolyPoints([]);
      } else if (e.key === 'Escape' && penNodes.length > 0) {
        setPenNodes([]);
        setPenClosed(false);
        setPenFinished(false);
        clearPenHistory();
        setHoverDoc(null);
      } else if (e.key === 'Escape' && polyLassoPoints.length > 0) {
        setPolyLassoPoints([]);
        setPolyLassoClosed(false);
      } else if (e.key === 'Escape' && pendingArrow) {
        setPendingArrow(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
      if (!e.metaKey && !e.ctrlKey) setBgModDown(false);
      if (!e.altKey) setAltDown(false);
    };
    const onShiftChange = (e: KeyboardEvent) => {
      if (e.key !== 'Shift') return;
      const shiftHeld = e.type === 'keydown';
      setShiftDown(shiftHeld);
      setDrag((prev) => {
        if (!prev || prev.kind !== 'drawShape') return prev;
        return {
          ...prev,
          curDoc: shiftHeld
            ? constrainShapePoint(prev.shapeKind, prev.startDoc, prev.rawDoc)
            : prev.rawDoc,
        };
      });
      setPendingArrow((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          curDoc: shiftHeld
            ? constrainShapePoint(prev.kind, prev.startDoc, prev.rawDoc)
            : prev.rawDoc,
        };
      });
    };
    const onBlur = () => {
      setSpaceDown(false);
      setBgModDown(false);
      setAltDown(false);
      setShiftDown(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keydown', onShiftChange);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('keyup', onShiftChange);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keydown', onShiftChange);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('keyup', onShiftChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeTool, polyPoints, penNodes, penClosed, polyLassoPoints, polyLassoClosed, pendingArrow, marquee, onCreateShape, onApplyPathCutout, onChangeMarquee, onDuplicateMarqueeToLayer, onCopyMarquee, onDeleteMarquee, pushPenHistory, clearPenHistory]);

  useEffect(() => {
    if (activeTool !== 'arrow' && activeTool !== 'curvedArrow') {
      setPendingArrow(null);
    }
    if (!isPenTool(activeTool) && !penClosed && !penFinished) {
      // Keep pen path across all 6 pen tools; clear unclosed path only when leaving pen tools
      setPenNodes([]);
      setPenClosed(false);
      setPenFinished(false);
    }
    if (activeTool !== 'polygonalLasso' && !polyLassoClosed) {
      setPolyLassoPoints([]);
      setPolyLassoClosed(false);
    }
  }, [activeTool, polyLassoClosed, penClosed, penFinished]);

  const fastDistortLayerId = drag?.kind === 'distort' ? drag.layerId : null;

  // Render 2560x1440 document (coalesced per vsync without starving rapid drags)
  const renderPayloadRef = useRef({ doc, inlineEditId, typoPreviewLayers, fastDistortLayerId });
  renderPayloadRef.current = { doc, inlineEditId, typoPreviewLayers, fastDistortLayerId };
  const renderRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (renderRafRef.current !== null) return;
    renderRafRef.current = requestAnimationFrame(() => {
      renderRafRef.current = null;
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const { doc: curDoc, inlineEditId: curInlineId, typoPreviewLayers: curTypo, fastDistortLayerId: curFastId } =
        renderPayloadRef.current;
      const baseLayers = curInlineId
        ? curDoc.layers.filter((l) => l.id !== curInlineId)
        : curDoc.layers;
      const renderDoc =
        curTypo && curTypo.length > 0
          ? { ...curDoc, layers: [...baseLayers, ...curTypo] }
          : { ...curDoc, layers: baseLayers };
      renderDocumentToCanvas(ctx, renderDoc, {
        includeChecker: true,
        onAssetLoad: () => setRenderTick((t) => t + 1),
        fastDistortLayerId: curFastId,
      });
    });
  }, [doc, renderTick, inlineEditId, typoPreviewLayers, fastDistortLayerId]);

  useEffect(() => {
    return () => {
      if (renderRafRef.current !== null) {
        cancelAnimationFrame(renderRafRef.current);
        renderRafRef.current = null;
      }
    };
  }, []);

  const docFontKey = useMemo(() => {
    const docForFonts =
      typoPreviewLayers && typoPreviewLayers.length > 0
        ? { ...doc, layers: [...doc.layers, ...typoPreviewLayers] }
        : doc;
    return getDocumentFontFamilies(docForFonts).sort().join('\0');
  }, [doc, typoPreviewLayers]);

  // Lazily load only the fonts used by the active document and re-render once ready
  useEffect(() => {
    if (!docFontKey) return;
    let active = true;
    const families = docFontKey.split('\0').filter(Boolean);
    Promise.all(families.map((fam) => ensureFontLoaded(fam))).then((results) => {
      if (active && results.some(Boolean)) {
        clearTextWarpCache();
        setRenderTick((t) => t + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [docFontKey]);

  // Draw top horizontal & left vertical pixel rulers with live dashed cursor indicator
  const drawRulers = useCallback(() => {
    if (!safeZone.showRulers) return;
    const dpr = window.devicePixelRatio || 1;
    const { major, minor } = chooseTickStep(zoom);
    const curHover = hoverDocRef.current;

    const docToScreenX = (dx: number) => stageSize.w / 2 + pan.x + (dx - docWidth / 2) * zoom;
    const docToScreenY = (dy: number) => stageSize.h / 2 + pan.y + (dy - docHeight / 2) * zoom;

    const minDocX = (0 - stageSize.w / 2 - pan.x) / zoom + docWidth / 2;
    const maxDocX = (stageSize.w - stageSize.w / 2 - pan.x) / zoom + docWidth / 2;
    const minDocY = (0 - stageSize.h / 2 - pan.y) / zoom + docHeight / 2;
    const maxDocY = (stageSize.h - stageSize.h / 2 - pan.y) / zoom + docHeight / 2;

    const rootStyle = getComputedStyle(document.documentElement);
    const isLight = theme === 'light';
    const rulerBg = rootStyle.getPropertyValue('--ruler-bg').trim() || (isLight ? '#f4f4f6' : '#18181d');
    const rulerText = rootStyle.getPropertyValue('--ruler-text').trim() || (isLight ? '#52525c' : '#9494a3');
    const rulerTick = rootStyle.getPropertyValue('--ruler-tick').trim() || (isLight ? 'rgba(0,0,0,0.32)' : 'rgba(255,255,255,0.35)');
    const rulerSpan = rootStyle.getPropertyValue('--ruler-span').trim() || (isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)');
    const rulerBorder = rootStyle.getPropertyValue('--ruler-border').trim() || (isLight ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.14)');

    // Horizontal ruler
    const tc = topRulerRef.current;
    if (tc) {
      const targetW = Math.max(1, Math.round(stageSize.w * dpr));
      const targetH = Math.round(RULER_SIZE * dpr);
      if (tc.width !== targetW || tc.height !== targetH) {
        tc.width = targetW;
        tc.height = targetH;
      }
      const ctx = tc.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = rulerBg;
        ctx.fillRect(0, 0, stageSize.w, RULER_SIZE);

        // Highlight canvas span (0..2560)
        const sx0 = Math.max(0, docToScreenX(0));
        const sx1 = Math.min(stageSize.w, docToScreenX(docWidth));
        ctx.fillStyle = rulerSpan;
        ctx.fillRect(sx0, 0, Math.max(0, sx1 - sx0), RULER_SIZE);

        const startX = Math.floor(minDocX / minor) * minor;
        ctx.strokeStyle = rulerTick;
        ctx.fillStyle = rulerText;
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 1;

        for (let dx = startX; dx <= maxDocX + minor; dx += minor) {
          const sx = Math.round(docToScreenX(dx)) + 0.5;
          if (sx < 0 || sx > stageSize.w) continue;
          const isMajor = Math.abs(Math.round(dx) % major) < 0.01;
          ctx.beginPath();
          ctx.moveTo(sx, isMajor ? 8 : 17);
          ctx.lineTo(sx, RULER_SIZE);
          ctx.stroke();
          if (isMajor) {
            ctx.fillText(String(Math.round(dx)), sx + 3, 2);
          }
        }

        // Bottom border
        ctx.strokeStyle = rulerBorder;
        ctx.beginPath();
        ctx.moveTo(0, RULER_SIZE - 0.5);
        ctx.lineTo(stageSize.w, RULER_SIZE - 0.5);
        ctx.stroke();

        // Dashed mouse X marker on ruler
        if (curHover) {
          const mx = Math.round(docToScreenX(curHover.x)) + 0.5;
          if (mx >= 0 && mx <= stageSize.w) {
            ctx.save();
            ctx.strokeStyle = '#ff4b4b';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 2]);
            ctx.beginPath();
            ctx.moveTo(mx, 0);
            ctx.lineTo(mx, RULER_SIZE);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#e62e2d';
            ctx.beginPath();
            ctx.moveTo(mx - 4, RULER_SIZE);
            ctx.lineTo(mx + 4, RULER_SIZE);
            ctx.lineTo(mx, RULER_SIZE - 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    // Vertical ruler
    const lc = leftRulerRef.current;
    if (lc) {
      const targetW = Math.round(RULER_SIZE * dpr);
      const targetH = Math.max(1, Math.round(stageSize.h * dpr));
      if (lc.width !== targetW || lc.height !== targetH) {
        lc.width = targetW;
        lc.height = targetH;
      }
      const ctx = lc.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = rulerBg;
        ctx.fillRect(0, 0, RULER_SIZE, stageSize.h);

        // Highlight canvas span (0..1440)
        const sy0 = Math.max(0, docToScreenY(0));
        const sy1 = Math.min(stageSize.h, docToScreenY(docHeight));
        ctx.fillStyle = rulerSpan;
        ctx.fillRect(0, sy0, RULER_SIZE, Math.max(0, sy1 - sy0));

        const startY = Math.floor(minDocY / minor) * minor;
        ctx.strokeStyle = rulerTick;
        ctx.fillStyle = rulerText;
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.lineWidth = 1;

        for (let dy = startY; dy <= maxDocY + minor; dy += minor) {
          const sy = Math.round(docToScreenY(dy)) + 0.5;
          if (sy < 0 || sy > stageSize.h) continue;
          const isMajor = Math.abs(Math.round(dy) % major) < 0.01;
          ctx.beginPath();
          ctx.moveTo(isMajor ? 8 : 17, sy);
          ctx.lineTo(RULER_SIZE, sy);
          ctx.stroke();
          if (isMajor) {
            ctx.save();
            ctx.translate(10, sy + 3);
            ctx.rotate(-Math.PI / 2);
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(Math.round(dy)), 0, -2);
            ctx.restore();
          }
        }

        // Right border
        ctx.strokeStyle = rulerBorder;
        ctx.beginPath();
        ctx.moveTo(RULER_SIZE - 0.5, 0);
        ctx.lineTo(RULER_SIZE - 0.5, stageSize.h);
        ctx.stroke();

        // Dashed mouse Y marker on ruler
        if (curHover) {
          const my = Math.round(docToScreenY(curHover.y)) + 0.5;
          if (my >= 0 && my <= stageSize.h) {
            ctx.save();
            ctx.strokeStyle = '#ff4b4b';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 2]);
            ctx.beginPath();
            ctx.moveTo(0, my);
            ctx.lineTo(RULER_SIZE, my);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#e62e2d';
            ctx.beginPath();
            ctx.moveTo(RULER_SIZE, my - 4);
            ctx.lineTo(RULER_SIZE, my + 4);
            ctx.lineTo(RULER_SIZE - 5, my);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }
  }, [safeZone.showRulers, stageSize, zoom, pan, theme, docWidth, docHeight]);

  useEffect(() => {
    drawRulers();
  }, [drawRulers]);

  const scheduleRulerDraw = useCallback(() => {
    if (!safeZone.showRulers || rulerRafRef.current !== null) return;
    rulerRafRef.current = window.requestAnimationFrame(() => {
      rulerRafRef.current = null;
      drawRulers();
    });
  }, [safeZone.showRulers, drawRulers]);

  useEffect(() => {
    return () => {
      if (rulerRafRef.current !== null) {
        window.cancelAnimationFrame(rulerRafRef.current);
      }
    };
  }, []);

  const screenToDoc = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const cx = clientX - rect.left - rect.width / 2 - pan.x;
      const cy = clientY - rect.top - rect.height / 2 - pan.y;
      return {
        x: cx / zoom + docWidth / 2,
        y: cy / zoom + docHeight / 2,
      };
    },
    [zoom, pan, docWidth, docHeight]
  );

  const getVisualRotation = (l: CanvasLayer): number => {
    if (
      l.type === 'shape' &&
      l.props.kind !== 'rectangle' &&
      l.props.kind !== 'ellipse' &&
      l.props.kind !== 'triangle' &&
      l.props.kind !== 'star'
    ) {
      return 0;
    }
    return l.rotation || 0;
  };

  const hitTestLayer = (pt: Point): CanvasLayer | null => {
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const l = doc.layers[i];
      if (!l.visible || l.locked) continue;
      if (l.type === 'text' && isTextDistorted(l.props.distort)) {
        const quad = getTextDistortedCornersDoc(l, l.props.distort);
        if (pointInPolygon(pt, quad)) return l;
        continue;
      }
      const strokePad =
        l.type === 'shape' && l.props.strokeWidth > 0
          ? l.props.kind === 'rectangle' ||
            l.props.kind === 'ellipse' ||
            l.props.kind === 'triangle' ||
            l.props.kind === 'star'
            ? l.props.strokeAlign === 'inside'
              ? 0
              : l.props.strokeAlign === 'outside'
                ? l.props.strokeWidth
                : l.props.strokeWidth / 2
            : l.props.kind === 'arrow' || l.props.kind === 'curvedArrow'
              ? Math.max(l.props.strokeWidth / 2, l.props.strokeWidth * 1.05)
              : l.props.strokeWidth / 2
          : 0;
      const rot = getVisualRotation(l);
      if (rot === 0) {
        if (
          pt.x >= l.x - strokePad &&
          pt.x <= l.x + l.width + strokePad &&
          pt.y >= l.y - strokePad &&
          pt.y <= l.y + l.height + strokePad
        ) {
          return l;
        }
      } else {
        const cx = l.x + l.width / 2;
        const cy = l.y + l.height / 2;
        const rad = (-rot * Math.PI) / 180;
        const dx = pt.x - cx;
        const dy = pt.y - cy;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        if (Math.abs(lx) <= l.width / 2 + strokePad && Math.abs(ly) <= l.height / 2 + strokePad) {
          return l;
        }
      }
    }
    return null;
  };

  // Option(Alt) + Mouse Wheel free zoom anchored to cursor; disable touch/wheel panning
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if ((e.altKey || e.ctrlKey) && !e.metaKey) {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const mx = e.clientX - rect.left - rect.width / 2;
      const my = e.clientY - rect.top - rect.height / 2;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const nextZoom = clamp(zoom * factor, 0.1, 6);
      const scale = nextZoom / zoom;
      onChangeZoomPan(nextZoom, {
        x: mx - (mx - pan.x) * scale,
        y: my - (my - pan.y) * scale,
      });
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    setContextMenu(null);
    if (inlineEditId) return;
    const pt = screenToDoc(e.clientX, e.clientY);

    if (activeTool === 'hand' || spaceDown || e.button === 1) {
      setDrag({ kind: 'pan', startClient: { x: e.clientX, y: e.clientY }, startPan: pan });
      return;
    }


    const hitPre = hitTestLayer(pt);

    // Cmd/Ctrl + drag on empty canvas moves background image when present (clicking an object prioritizes multi-select)
    if ((e.metaKey || e.ctrlKey) && doc.background.image?.src && !hitPre && !isPenTool(activeTool)) {
      setBgModDown(true);
      onCommitHistory();
      setDrag({
        kind: 'bgMove',
        startDoc: pt,
        origOffsetX: doc.background.image.offsetX ?? 0,
        origOffsetY: doc.background.image.offsetY ?? 0,
      });
      return;
    }


    if (activeTool === 'text') {
      e.preventDefault();
      const newId = onCreateTextAt(pt);
      if (newId) {
        inlineEditOrigRef.current = null;
        inlineEditDirtyRef.current = false;
        inlineEditSelectAllRef.current = true;
        setInlineEditId(newId);
      }
      return;
    }


    if (activeTool === 'brush') {
      setDrag({ kind: 'drawFreehand', strokeKind: activeTool, points: [pt] });
      return;
    }


    if (activeTool === 'marqueeRect' || activeTool === 'marqueeEllipse') {
      if (marquee && pointInMarquee(pt, marquee)) {
        setDrag({ kind: 'moveMarquee', startDoc: pt, origMarquee: marquee });
        return;
      }
      setPolyLassoPoints([]);
      setPolyLassoClosed(false);
      setDrag({
        kind: 'drawMarquee',
        marqueeKind: activeTool === 'marqueeRect' ? 'rect' : 'ellipse',
        startDoc: pt,
        curDoc: pt,
      });
      return;
    }


    if (activeTool === 'lasso') {
      const existingBase: MarqueeSelection | null =
        marquee ?? (polyLassoClosed && polyLassoPoints.length >= 3 ? { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) } : null);
      const combineOp: MarqueeCombineOp | undefined =
        existingBase && e.shiftKey ? 'add' : existingBase && e.altKey ? 'subtract' : undefined;
      if (combineOp && !marquee && existingBase) {
        onChangeMarquee?.(existingBase);
      }
      setPolyLassoPoints([]);
      setPolyLassoClosed(false);
      setLassoKind('freehand');
      setDrag({ kind: 'drawLasso', points: [pt], combineOp });
      return;
    }


    if (activeTool === 'polygonalLasso') {
      if (polyLassoClosed) {
        if (polyLassoPoints.length >= 3 && pointInPolygon(pt, polyLassoPoints)) {
          setDrag({ kind: 'moveLasso', startDoc: pt, origPoints: polyLassoPoints.map((p) => ({ ...p })) });
        }
        return;
      }
      setLassoKind('polygonal');
      const closeRadius = 16 / Math.max(0.25, zoom);
      if (polyLassoPoints.length >= 3) {
        const first = polyLassoPoints[0];
        if (Math.hypot(pt.x - first.x, pt.y - first.y) <= closeRadius || e.detail === 2) {
          setLassoKind('polygonal');
          onChangeMarquee?.(
            marquee && (e.shiftKey || e.altKey)
              ? combineMarquee(
                  marquee,
                  { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) },
                  e.shiftKey ? 'add' : 'subtract'
                )
              : { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) }
          );
          setPolyLassoPoints([]);
          setPolyLassoClosed(false);
          setHoverDoc(null);
          return;
        }
      }
      setPolyLassoPoints((prev) => [...prev, pt]);
      setHoverDoc(pt);
      return;
    }


    if (activeTool === 'pen') {
      // Auto-insert anchor when clicking directly on an existing path segment
      if (penNodes.length >= 2) {
        const closest = findClosestSegment(pt, penNodes, penClosed);
        if (closest && closest.dist <= 18 / Math.max(0.25, zoom)) {
          pushPenHistory();
          setPenNodes((prev) => {
            const next = [...prev];
            const newNode = makeCornerNode(closest.point.x, closest.point.y);
            next.splice(closest.segIndex + 1, 0, newNode);
            return next;
          });
          return;
        }
      }
      if (penClosed || penFinished) return;
      pushPenHistory();
      const newIndex = penNodes.length;
      setPenNodes((prev) => [...prev, makeCornerNode(pt.x, pt.y)]);
      setDrag({ kind: 'penDrawHandle', index: newIndex, startDoc: pt });
      setHoverDoc(pt);
      return;
    }


    if (activeTool === 'penAddAnchor') {
      const closest = findClosestSegment(pt, penNodes, penClosed);
      if (closest && closest.dist <= 22 / Math.max(0.25, zoom)) {
        pushPenHistory();
        setPenNodes((prev) => {
          const next = [...prev];
          const newNode = makeCornerNode(closest.point.x, closest.point.y);
          next.splice(closest.segIndex + 1, 0, newNode);
          return recomputeCurvatureHandles(next, penClosed);
        });
      }
      return;
    }


    if (activeTool === 'penDeleteAnchor') {
      const hitRadius = 16 / Math.max(0.25, zoom);
      const idx = penNodes.findIndex((n) => Math.hypot(pt.x - n.x, pt.y - n.y) <= hitRadius);
      if (idx >= 0) {
        pushPenHistory();
        setPenNodes((prev) => {
          const next = prev.filter((_, i) => i !== idx);
          if (next.length < 3) setPenClosed(false);
          return next;
        });
      }
      return;
    }


    if (activeTool === 'penConvertPoint') {
      const hitRadius = 16 / Math.max(0.25, zoom);
      const idx = penNodes.findIndex((n) => Math.hypot(pt.x - n.x, pt.y - n.y) <= hitRadius);
      if (idx >= 0) {
        pushPenHistory();
        setDrag({ kind: 'penDrawHandle', index: idx, startDoc: pt });
      }
      return;
    }


    if (activeTool === 'polyline') {
      if (e.detail === 2 && polyPoints.length >= 1) {
        const finalPts = polyPoints.length >= 2 ? polyPoints : [...polyPoints, pt];
        onCreateShape('polyline', finalPts[0], finalPts[finalPts.length - 1], finalPts);
        setPolyPoints([]);
        setHoverDoc(null);
      } else {
        setPolyPoints((prev) => [...prev, pt]);
        setHoverDoc(pt);
      }
      return;
    }


    if (pendingClipart && onPlaceClipart) {
      e.preventDefault();
      onPlaceClipart(pendingClipart, pt);
      return;
    }


    if (pendingStampId && onPlaceArrowStamp) {
      e.preventDefault();
      onPlaceArrowStamp(pendingStampId, pt);
      return;
    }


    if ((activeTool === 'arrow' || activeTool === 'curvedArrow') && pendingArrow) {
      const endPt = e.shiftKey ? constrainShapePoint(pendingArrow.kind, pendingArrow.startDoc, pt) : pt;
      const dist = Math.hypot(endPt.x - pendingArrow.startDoc.x, endPt.y - pendingArrow.startDoc.y);
      if (dist > 8) {
        onCreateShape(pendingArrow.kind, pendingArrow.startDoc, endPt);
      }
      setPendingArrow(null);
      setHoverDoc(null);
      return;
    }


    if (
      activeTool === 'rectangle' ||
      activeTool === 'ellipse' ||
      activeTool === 'triangle' ||
      activeTool === 'star' ||
      activeTool === 'line' ||
      activeTool === 'arrow' ||
      activeTool === 'curvedArrow'
    ) {
      setDrag({ kind: 'drawShape', shapeKind: activeTool, startDoc: pt, curDoc: pt, rawDoc: pt });
      return;
    }


    if (activeTool === 'select' && penNodes.length >= 2) {
      const hitSeg = findClosestSegment(pt, penNodes, penClosed);
      const hitInside = penClosed && penNodes.length >= 3 && pointInPolygon(pt, samplePenPath(penNodes, true));
      if (hitInside || (hitSeg && hitSeg.dist <= 20 / Math.max(0.25, zoom))) {
        pushPenHistory();
        setDrag({ kind: 'movePenPath', startDoc: pt, origNodes: penNodes.map((n) => ({ ...n })) });
        return;
      }
    }

    if (activeTool === 'select' && marquee && pointInMarquee(pt, marquee)) {
      setDrag({ kind: 'moveMarquee', startDoc: pt, origMarquee: marquee });
      return;
    }


    if (activeTool === 'select' && polyLassoClosed && polyLassoPoints.length >= 3 && pointInPolygon(pt, polyLassoPoints)) {
      setDrag({ kind: 'moveLasso', startDoc: pt, origPoints: polyLassoPoints.map((p) => ({ ...p })) });
      return;
    }


    const hit = hitPre;
    if (hit) {
      if (activeTool === 'select' && marquee) {
        onChangeMarquee?.(null);
      }
      const isMultiKey = e.shiftKey || e.metaKey || e.ctrlKey;
      const groupMembers = hit.groupId
        ? [hit.id, ...doc.layers.filter((l) => l.groupId === hit.groupId && l.id !== hit.id).map((l) => l.id)]
        : [hit.id];
      let nextSelectedIds: string[];
      let pendingSingleSelectId: string | undefined;

      if (isMultiKey) {
        if (selectedIds.includes(hit.id)) {
          onSelect(selectedIds.filter((id) => !groupMembers.includes(id)));
          return;
        }
        nextSelectedIds = Array.from(new Set([...selectedIds, ...groupMembers]));
        onSelect(nextSelectedIds);
      } else if (selectedIds.includes(hit.id) && selectedIds.length > 1) {
        if (hit.groupId) {
          nextSelectedIds = [hit.id, ...selectedIds.filter((id) => id !== hit.id)];
          onSelect(nextSelectedIds);
        } else {
          nextSelectedIds = selectedIds;
          pendingSingleSelectId = hit.id;
        }
      } else {
        nextSelectedIds = groupMembers;
        onSelect(nextSelectedIds);
      }

      const isAltDup = e.altKey && !e.metaKey && !e.ctrlKey && nextSelectedIds.length === 1;
      if (!isAltDup) {
        onCommitHistory();
      }
      const multiOrig =
        nextSelectedIds.length > 1
          ? doc.layers
              .filter((l) => nextSelectedIds.includes(l.id) && !l.locked)
              .map((l) => ({
                id: l.id,
                x: l.x,
                y: l.y,
                points: l.type === 'shape' && l.props.points ? l.props.points.map((p) => ({ ...p })) : undefined,
                curveControl: l.type === 'shape' && l.props.curveControl ? { ...l.props.curveControl } : undefined,
              }))
          : undefined;

      setDrag({
        kind: 'move',
        layerId: hit.id,
        startDoc: pt,
        origX: hit.x,
        origY: hit.y,
        origPoints: hit.type === 'shape' && hit.props.points ? hit.props.points.map((p) => ({ ...p })) : undefined,
        origCtrl: hit.type === 'shape' && hit.props.curveControl ? { ...hit.props.curveControl } : undefined,
        altDuplicate: isAltDup,
        multiOrig,
        moved: false,
        pendingSingleSelectId,
      });
    } else {
      if (activeTool === 'select' && marquee) {
        onChangeMarquee?.(null);
      }
      if (activeTool === 'select') {
        const additive = e.shiftKey || e.metaKey || e.ctrlKey;
        if (!additive) {
          onSelect([]);
        }
        setDrag({
          kind: 'boxSelect',
          startDoc: pt,
          curDoc: pt,
          additive,
          baseSelectedIds: additive ? selectedIds : [],
        });
      } else {
        onSelect([]);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const pt = screenToDoc(e.clientX, e.clientY);
    const overUi = !drag && Boolean((e.target as HTMLElement | null)?.closest('button, input, textarea, .context-menu'));
    setPointerScreen(overUi ? null : { x: e.clientX, y: e.clientY });
    if (e.altKey !== altDown) setAltDown(e.altKey);
    if (e.shiftKey !== shiftDown) setShiftDown(e.shiftKey);
    const modHeld = e.metaKey || e.ctrlKey;
    if (modHeld !== bgModDown) setBgModDown(modHeld);
    hoverDocRef.current = pt;
    scheduleRulerDraw();
    if (polyPoints.length > 0 || (penNodes.length > 0 && !penClosed && !penFinished) || (polyLassoPoints.length > 0 && !polyLassoClosed)) setHoverDoc(pt);
    if (pendingArrow) {
      const nextPt = e.shiftKey ? constrainShapePoint(pendingArrow.kind, pendingArrow.startDoc, pt) : pt;
      setPendingArrow({ ...pendingArrow, curDoc: nextPt, rawDoc: pt });
      setHoverDoc(nextPt);
    }
    onCursorMove(pt);

    if (!drag) return;

    if (drag.kind === 'pan') {
      onChangeZoomPan(zoom, {
        x: drag.startPan.x + (e.clientX - drag.startClient.x),
        y: drag.startPan.y + (e.clientY - drag.startClient.y),
      });
      return;
    }


    if (drag.kind === 'bgMove') {
      const bgImg = doc.background.image;
      if (!bgImg) return;
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      onUpdateBackground(
        {
          ...doc.background,
          image: {
            ...bgImg,
            offsetX: Math.round(drag.origOffsetX + dx),
            offsetY: Math.round(drag.origOffsetY + dy),
          },
        },
        false
      );
      return;
    }


    if (drag.kind === 'bgResize') {
      const bgImg = doc.background.image;
      if (!bgImg) return;
      const rad = (drag.rot * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      const du = dx * cos + dy * sin;
      const dv = -dx * sin + dy * cos;

      const dirX = drag.handle.includes('e') ? 1 : drag.handle.includes('w') ? -1 : 0;
      const dirY = drag.handle.includes('s') ? 1 : drag.handle.includes('n') ? -1 : 0;
      const origW = drag.baseW * drag.origScale;
      const origH = drag.baseH * drag.origScale;

      let nextScale = drag.origScale;
      if (dirX !== 0 && dirY === 0) {
        nextScale = clamp((origW + dirX * du) / drag.baseW, 0.2, 4);
      } else if (dirY !== 0 && dirX === 0) {
        nextScale = clamp((origH + dirY * dv) / drag.baseH, 0.2, 4);
      } else if (dirX !== 0 && dirY !== 0) {
        const sx = (origW + dirX * du) / drag.baseW;
        const sy = (origH + dirY * dv) / drag.baseH;
        nextScale = clamp(Math.abs((dirX * du) / origW) >= Math.abs((dirY * dv) / origH) ? sx : sy, 0.2, 4);
      }

      const nextW = drag.baseW * nextScale;
      const nextH = drag.baseH * nextScale;
      const localShiftX = (dirX * (nextW - origW)) / 2;
      const localShiftY = (dirY * (nextH - origH)) / 2;
      const nextOffsetX = drag.origOffsetX + (localShiftX * cos - localShiftY * sin);
      const nextOffsetY = drag.origOffsetY + (localShiftX * sin + localShiftY * cos);

      onUpdateBackground(
        {
          ...doc.background,
          image: {
            ...bgImg,
            scale: nextScale,
            offsetX: Math.round(nextOffsetX),
            offsetY: Math.round(nextOffsetY),
          },
        },
        false
      );
      return;
    }


    if (drag.kind === 'drawFreehand') {
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) {
        setDrag({ ...drag, points: [...drag.points, pt] });
      }
      return;
    }


    if (drag.kind === 'drawMarquee') {
      const nextPt = e.shiftKey
        ? constrainShapePoint(drag.marqueeKind === 'rect' ? 'rectangle' : 'ellipse', drag.startDoc, pt)
        : pt;
      setDrag({ ...drag, curDoc: nextPt });
      return;
    }


    if (drag.kind === 'moveMarquee') {
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      onChangeMarquee?.(translateMarquee(drag.origMarquee, dx, dy));
      return;
    }


    if (drag.kind === 'resizeMarquee') {
      const b = marqueeBounds(drag.origMarquee);
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      let left = b.x;
      let top = b.y;
      let right = b.x + b.w;
      let bottom = b.y + b.h;
      const h = drag.handle;
      if (h.includes('w')) left += dx;
      if (h.includes('e')) right += dx;
      if (h.includes('n')) top += dy;
      if (h.includes('s')) bottom += dy;

      const minSize = 6;
      if (right - left < minSize) {
        if (h.includes('w')) left = right - minSize;
        else right = left + minSize;
      }
      if (bottom - top < minSize) {
        if (h.includes('n')) top = bottom - minSize;
        else bottom = top + minSize;
      }

      if (e.shiftKey && (h === 'nw' || h === 'ne' || h === 'sw' || h === 'se') && b.w > 0 && b.h > 0) {
        const aspect = b.w / b.h;
        let nw = right - left;
        let nh = bottom - top;
        if (nw / nh > aspect) nw = nh * aspect;
        else nh = nw / aspect;
        if (h.includes('w')) left = right - nw;
        else right = left + nw;
        if (h.includes('n')) top = bottom - nh;
        else bottom = top + nh;
      }

      const nw = right - left;
      const nh = bottom - top;
      onChangeMarquee?.(scaleMarquee(drag.origMarquee, b, left, top, nw, nh));
      return;
    }


    if (drag.kind === 'drawLasso') {
      const last = drag.points[drag.points.length - 1];
      const nextOp: MarqueeCombineOp | undefined =
        marquee && e.shiftKey ? 'add' : marquee && e.altKey ? 'subtract' : drag.combineOp;
      const points = !last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 4 ? [...drag.points, pt] : drag.points;
      if (points !== drag.points || nextOp !== drag.combineOp) {
        setDrag({ ...drag, points, combineOp: nextOp });
      }
      return;
    }


    if (drag.kind === 'polyLassoAnchor') {
      setPolyLassoPoints((prev) => prev.map((p, i) => (i === drag.index ? pt : p)));
      return;
    }


    if (drag.kind === 'penDrawHandle') {
      const dist = Math.hypot(pt.x - drag.startDoc.x, pt.y - drag.startDoc.y);
      if (dist > 3) {
        setPenNodes((prev) =>
          prev.map((n, i) => {
            if (i !== drag.index) return n;
            const dx = pt.x - n.x;
            const dy = pt.y - n.y;
            return { ...n, outX: pt.x, outY: pt.y, inX: n.x - dx, inY: n.y - dy, smooth: true };
          })
        );
      }
      return;
    }


    if (drag.kind === 'penMoveNode') {
      setPenNodes((prev) =>
        prev.map((n, i) => {
          if (i !== drag.index) return n;
          const dx = pt.x - n.x;
          const dy = pt.y - n.y;
          return { ...n, x: pt.x, y: pt.y, inX: n.inX + dx, inY: n.inY + dy, outX: n.outX + dx, outY: n.outY + dy };
        })
      );
      return;
    }


    if (drag.kind === 'penMoveHandle') {
      setPenNodes((prev) =>
        prev.map((n, i) => {
          if (i !== drag.index) return n;
          const dx = pt.x - n.x;
          const dy = pt.y - n.y;
          if (drag.side === 'out') {
            return drag.breakSymmetry || !n.smooth
              ? { ...n, outX: pt.x, outY: pt.y, smooth: false }
              : { ...n, outX: pt.x, outY: pt.y, inX: n.x - dx, inY: n.y - dy };
          }
          return drag.breakSymmetry || !n.smooth
            ? { ...n, inX: pt.x, inY: pt.y, smooth: false }
            : { ...n, inX: pt.x, inY: pt.y, outX: n.x - dx, outY: n.y - dy };
        })
      );
      return;
    }


    if (drag.kind === 'movePenPath') {
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      setPenNodes(
        drag.origNodes.map((n) => ({
          ...n,
          x: n.x + dx,
          y: n.y + dy,
          inX: n.inX + dx,
          inY: n.inY + dy,
          outX: n.outX + dx,
          outY: n.outY + dy,
        }))
      );
      return;
    }


    if (drag.kind === 'marqueeAnchor' && marquee && marquee.kind === 'polygon') {
      onChangeMarquee?.({
        ...marquee,
        points: marquee.points.map((p, i) => (i === drag.index ? pt : p)),
      });
      return;
    }


    if (drag.kind === 'moveLasso') {
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      setPolyLassoPoints(drag.origPoints.map((p) => ({ x: p.x + dx, y: p.y + dy })));
      return;
    }


    if (drag.kind === 'drawShape') {
      const nextPt = e.shiftKey
        ? constrainShapePoint(drag.shapeKind, drag.startDoc, pt)
        : pt;
      setDrag({ ...drag, curDoc: nextPt, rawDoc: pt });
      return;
    }


    if (drag.kind === 'curveCtrl') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (layer && layer.type === 'shape') {
        onUpdateLayer(layer.id, { props: { ...layer.props, curveControl: pt } });
      }
      return;
    }

    if (drag.kind === 'shapeCenter') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (layer && layer.type === 'shape' && (layer.props.kind === 'triangle' || layer.props.kind === 'star' || layer.props.kind === 'ellipse')) {
        const cx = layer.x + layer.width / 2;
        const cy = layer.y + layer.height / 2;
        const rad = (-layer.rotation * Math.PI) / 180;
        const dx = pt.x - cx;
        const dy = pt.y - cy;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        const rx = Math.max(1, layer.width / 2);
        const ry = Math.max(1, layer.height / 2);
        const ir = layer.props.kind === 'ellipse' ? (layer.props.arcInnerRatio ?? 0) : 0;
        const scale = ir > 0.001 ? 1 / Math.max(0.05, 1 - ir) : 1;
        const { ox, oy } = clampCenterOffset((lx / rx) * scale, (ly / ry) * scale);
        onUpdateLayer(layer.id, {
          props: {
            ...layer.props,
            centerOffsetX: Number(ox.toFixed(3)),
            centerOffsetY: Number(oy.toFixed(3)),
          },
        });
      }
      return;
    }


    if (drag.kind === 'polyPoint') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (layer && layer.type === 'shape' && layer.props.points && layer.props.points.length >= 2) {
        const nextPoints = layer.props.points.map((p, idx) => (idx === drag.index ? pt : p));
        const xs = nextPoints.map((p) => p.x);
        const ys = nextPoints.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        onUpdateLayer(layer.id, {
          x: minX,
          y: minY,
          width: Math.max(4, maxX - minX),
          height: Math.max(4, maxY - minY),
          props: { ...layer.props, points: nextPoints },
        });
      }
      return;
    }


    if (drag.kind === 'lineEndpoint') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (layer && layer.type === 'shape' && layer.props.points && layer.props.points.length >= 2) {
        const anchor = layer.props.points[drag.index === 0 ? 1 : 0];
        const nextPt = e.shiftKey ? constrainShapePoint(layer.props.kind, anchor, pt) : pt;
        const nextPoints = layer.props.points.map((p, idx) => (idx === drag.index ? nextPt : p));
        const xs = nextPoints.map((p) => p.x);
        const ys = nextPoints.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const w = Math.max(20, Math.max(...xs) - minX);
        const h = Math.max(20, Math.max(...ys) - minY);
        onUpdateLayer(layer.id, {
          x: minX,
          y: minY,
          width: w,
          height: h,
          props: {
            ...layer.props,
            points: nextPoints,
          },
        });
      }
      return;
    }


    if (drag.kind === 'boxSelect') {
      const minX = Math.min(drag.startDoc.x, pt.x);
      const maxX = Math.max(drag.startDoc.x, pt.x);
      const minY = Math.min(drag.startDoc.y, pt.y);
      const maxY = Math.max(drag.startDoc.y, pt.y);
      setDrag({ ...drag, curDoc: pt });
      if (maxX - minX >= 3 || maxY - minY >= 3) {
        const hitIds = doc.layers
          .filter((l) => {
            if (!l.visible || l.locked) return false;
            return l.x + l.width >= minX && l.x <= maxX && l.y + l.height >= minY && l.y <= maxY;
          })
          .map((l) => l.id);
        const nextIds = drag.additive
          ? Array.from(new Set([...drag.baseSelectedIds, ...hitIds]))
          : hitIds;
        onSelect(nextIds);
      }
      return;
    }


    if (drag.kind === 'move') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (!layer) return;
      let dx = pt.x - drag.startDoc.x;
      let dy = pt.y - drag.startDoc.y;
      const lockAxis = e.shiftKey ? (Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y') : null;
      if (lockAxis === 'x') dy = 0;
      if (lockAxis === 'y') dx = 0;
      if (!drag.moved && Math.hypot(dx, dy) >= 2) {
        setDrag({ ...drag, moved: true });
      }

      if (drag.multiOrig && drag.multiOrig.length > 1) {
        const updates: Array<{ id: string; patch: Partial<CanvasLayer> }> = [];
        for (const orig of drag.multiOrig) {
          const item = doc.layers.find((l) => l.id === orig.id);
          if (!item) continue;
          const nx = orig.x + dx;
          const ny = orig.y + dy;
          if (item.type === 'shape' && orig.points) {
            updates.push({
              id: orig.id,
              patch: {
                x: nx,
                y: ny,
                props: {
                  ...item.props,
                  points: orig.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
                  curveControl: orig.curveControl
                    ? { x: orig.curveControl.x + dx, y: orig.curveControl.y + dy }
                    : undefined,
                },
              },
            });
          } else {
            updates.push({ id: orig.id, patch: { x: nx, y: ny } });
          }
        }
        if (onUpdateLayers) {
          onUpdateLayers(updates);
        } else {
          for (const u of updates) onUpdateLayer(u.id, u.patch);
        }
        return;
      }

      let targetId = layer.id;
      if (drag.altDuplicate) {
        if (Math.hypot(dx, dy) < 2) return;
        const copyId = onDuplicateLayer(layer.id, { x: 0, y: 0 });
        if (!copyId) return;
        targetId = copyId;
        setDrag({ ...drag, layerId: copyId, altDuplicate: false });
      }

      let nx = drag.origX + dx;
      let ny = drag.origY + dy;

      const snaps: { x?: number; y?: number } = {};
      if (safeZone.snapEnabled && !e.altKey && !e.metaKey && !e.ctrlKey) {
        const tol = 12 / Math.max(0.25, zoom);
        const snapTargetsX = isProfile
          ? [docWidth / 2, 0, docWidth]
          : [docWidth / 2, SAFE_ZONES.allDevices.x, SAFE_ZONES.allDevices.x + SAFE_ZONES.allDevices.width];
        const snapTargetsY = isProfile
          ? [docHeight / 2, 0, docHeight]
          : [docHeight / 2, SAFE_ZONES.allDevices.y, SAFE_ZONES.allDevices.y + SAFE_ZONES.allDevices.height];
        if (lockAxis !== 'y') {
          for (const tx of snapTargetsX) {
            if (Math.abs(nx + layer.width / 2 - tx) < tol) {
              nx = tx - layer.width / 2;
              snaps.x = tx;
              break;
            } else if (Math.abs(nx - tx) < tol) {
              nx = tx;
              snaps.x = tx;
              break;
            } else if (Math.abs(nx + layer.width - tx) < tol) {
              nx = tx - layer.width;
              snaps.x = tx;
              break;
            }
          }
        }
        if (lockAxis !== 'x') {
          for (const ty of snapTargetsY) {
            if (Math.abs(ny + layer.height / 2 - ty) < tol) {
              ny = ty - layer.height / 2;
              snaps.y = ty;
              break;
            } else if (Math.abs(ny - ty) < tol) {
              ny = ty;
              snaps.y = ty;
              break;
            } else if (Math.abs(ny + layer.height - ty) < tol) {
              ny = ty - layer.height;
              snaps.y = ty;
              break;
            }
          }
        }
      }
      setSnapLines(snaps);

      if (layer.type === 'shape' && drag.origPoints) {
        const adx = nx - drag.origX;
        const ady = ny - drag.origY;
        const movedPts = drag.origPoints.map((p) => ({ x: p.x + adx, y: p.y + ady }));
        const movedCtrl = drag.origCtrl ? { x: drag.origCtrl.x + adx, y: drag.origCtrl.y + ady } : undefined;
        onUpdateLayer(targetId, {
          x: nx,
          y: ny,
          props: { ...layer.props, points: movedPts, curveControl: movedCtrl },
        });
      } else {
        onUpdateLayer(targetId, { x: nx, y: ny });
      }
      return;
    }


    if (drag.kind === 'cropEdge') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (!layer || layer.type !== 'image') return;
      const rot = getVisualRotation(layer);
      const rad = (rot * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      const du = dx * cos + dy * sin;
      const dv = -dx * sin + dy * cos;

      const { origBox, origCrop } = drag;
      const fullW = origBox.w / Math.max(0.01, origCrop.w);
      const fullH = origBox.h / Math.max(0.01, origCrop.h);
      const minFrac = 0.05;

      let nxCrop = origCrop.x;
      let nyCrop = origCrop.y;
      let nwCrop = origCrop.w;
      let nhCrop = origCrop.h;
      let localShiftX = 0;
      let localShiftY = 0;

      if (drag.edge === 'w') {
        const deltaFrac = clamp(du / fullW, -origCrop.x, origCrop.w - minFrac);
        nxCrop = origCrop.x + deltaFrac;
        nwCrop = origCrop.w - deltaFrac;
        localShiftX = (deltaFrac * fullW) / 2;
      } else if (drag.edge === 'e') {
        const deltaFrac = clamp(du / fullW, -(origCrop.w - minFrac), 1 - origCrop.x - origCrop.w);
        nwCrop = origCrop.w + deltaFrac;
        localShiftX = (deltaFrac * fullW) / 2;
      } else if (drag.edge === 'n') {
        const deltaFrac = clamp(dv / fullH, -origCrop.y, origCrop.h - minFrac);
        nyCrop = origCrop.y + deltaFrac;
        nhCrop = origCrop.h - deltaFrac;
        localShiftY = (deltaFrac * fullH) / 2;
      } else if (drag.edge === 's') {
        const deltaFrac = clamp(dv / fullH, -(origCrop.h - minFrac), 1 - origCrop.y - origCrop.h);
        nhCrop = origCrop.h + deltaFrac;
        localShiftY = (deltaFrac * fullH) / 2;
      }

      const nextW = Math.max(20, nwCrop * fullW);
      const nextH = Math.max(20, nhCrop * fullH);
      const origCx = origBox.x + origBox.w / 2;
      const origCy = origBox.y + origBox.h / 2;
      const newCx = origCx + localShiftX * cos - localShiftY * sin;
      const newCy = origCy + localShiftX * sin + localShiftY * cos;

      onUpdateLayer(layer.id, {
        x: newCx - nextW / 2,
        y: newCy - nextH / 2,
        width: nextW,
        height: nextH,
        props: {
          ...layer.props,
          crop: { x: nxCrop, y: nyCrop, w: nwCrop, h: nhCrop },
        },
      });
      return;
    }


    if (drag.kind === 'rotate') {
      const curAngle = Math.atan2(pt.y - drag.centerDoc.y, pt.x - drag.centerDoc.x);
      const deltaDeg = ((curAngle - drag.startAngle) * 180) / Math.PI;
      let nextRot = drag.origRotation + deltaDeg;
      if (e.shiftKey) {
        nextRot = Math.round(nextRot / 45) * 45;
      }
      nextRot = ((((nextRot + 180) % 360) + 360) % 360) - 180;
      onUpdateLayer(drag.layerId, { rotation: Math.round(nextRot) });
      return;
    }


    if (drag.kind === 'radialCenter') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (!layer) return;
      const rad = (-drag.rot * Math.PI) / 180;
      const dx = pt.x - drag.cx;
      const dy = pt.y - drag.cy;
      const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
      const localY = dx * Math.sin(rad) + dy * Math.cos(rad);
      const nextCX = clamp((localX - drag.bounds.x) / Math.max(1, drag.bounds.w), -0.5, 1.5);
      const nextCY = clamp((localY - drag.bounds.y) / Math.max(1, drag.bounds.h), -0.5, 1.5);

      if (layer.type === 'shape') {
        const key = drag.target === 'fill' ? 'fillGradient' : 'strokeGradient';
        const curGrad = layer.props[key];
        if (!curGrad) return;
        onUpdateLayer(layer.id, {
          props: {
            ...layer.props,
            [key]: { ...curGrad, centerX: nextCX, centerY: nextCY },
          },
        });
      } else if (layer.type === 'text') {
        if (drag.target === 'stroke-1' || drag.target === 'stroke-2') {
          const extraIdx = drag.target === 'stroke-1' ? 0 : 1;
          const extras = [...(layer.props.style.extraStrokes ?? [])];
          const item = extras[extraIdx];
          if (!item?.gradient) return;
          extras[extraIdx] = { ...item, gradient: { ...item.gradient, centerX: nextCX, centerY: nextCY } };
          onUpdateLayer(layer.id, {
            props: {
              ...layer.props,
              style: { ...layer.props.style, extraStrokes: extras },
            },
          });
        } else {
          const key = drag.target === 'fill' ? 'fillGradient' : 'strokeGradient';
          const curGrad = layer.props.style[key];
          if (!curGrad) return;
          onUpdateLayer(layer.id, {
            props: {
              ...layer.props,
              style: {
                ...layer.props.style,
                [key]: { ...curGrad, centerX: nextCX, centerY: nextCY },
              },
            },
          });
        }
      }
      return;
    }

    if (drag.kind === 'rainbowStop') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (!layer) return;
      const rad = (-drag.rot * Math.PI) / 180;
      const dx = pt.x - drag.cx;
      const dy = pt.y - drag.cy;
      const localX = dx * Math.cos(rad) - dy * Math.sin(rad);
      const localY = dx * Math.sin(rad) + dy * Math.cos(rad);
      const vx = drag.x1 - drag.x0;
      const vy = drag.y1 - drag.y0;
      const lenSq = vx * vx + vy * vy;
      const t = lenSq > 1e-6 ? clamp(((localX - drag.x0) * vx + (localY - drag.y0) * vy) / lenSq, 0, 1) : 0.5;
      const nextPos = Math.round(t * 100);
      const perpDist = (localX - drag.x0) * drag.nx + (localY - drag.y0) * drag.ny;
      let nextOffset = clamp(perpDist / Math.max(1, drag.perpHalf), -1.2, 1.2);
      // Gentle snap to straight line when very close to 0
      if (Math.abs(nextOffset) < 0.04) nextOffset = 0;
      nextOffset = Math.round(nextOffset * 100) / 100;

      if (layer.type === 'shape') {
        const key = drag.target === 'fill' ? 'fillGradient' : 'strokeGradient';
        const curGrad = layer.props[key];
        if (!curGrad) return;
        const nextStops = curGrad.stops.map((s) =>
          s.id === drag.stopId ? { ...s, position: nextPos, offset: nextOffset } : s
        );
        onUpdateLayer(layer.id, {
          props: {
            ...layer.props,
            [key]: { ...curGrad, stops: nextStops },
          },
        });
      } else if (layer.type === 'text') {
        if (drag.target === 'stroke-1' || drag.target === 'stroke-2') {
          const extraIdx = drag.target === 'stroke-1' ? 0 : 1;
          const extras = [...(layer.props.style.extraStrokes ?? [])];
          const item = extras[extraIdx];
          if (!item?.gradient) return;
          const nextStops = item.gradient.stops.map((s) =>
            s.id === drag.stopId ? { ...s, position: nextPos, offset: nextOffset } : s
          );
          extras[extraIdx] = { ...item, gradient: { ...item.gradient, stops: nextStops } };
          onUpdateLayer(layer.id, {
            props: {
              ...layer.props,
              style: { ...layer.props.style, extraStrokes: extras },
            },
          });
        } else {
          const key = drag.target === 'fill' ? 'fillGradient' : 'strokeGradient';
          const curGrad = layer.props.style[key];
          if (!curGrad) return;
          const nextStops = curGrad.stops.map((s) =>
            s.id === drag.stopId ? { ...s, position: nextPos, offset: nextOffset } : s
          );
          onUpdateLayer(layer.id, {
            props: {
              ...layer.props,
              style: {
                ...layer.props.style,
                [key]: { ...curGrad, stops: nextStops },
              },
            },
          });
        }
      }
      return;
    }


    if (drag.kind === 'distort') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (!layer || layer.type !== 'text') return;
      const origW = Math.max(1, drag.orig.w);
      const origH = Math.max(1, drag.orig.h);
      const rad = (-drag.orig.rot * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      if (drag.handle === 'n' || drag.handle === 's') {
        const dx = pt.x - drag.startDoc.x;
        const dy = pt.y - drag.startDoc.y;
        const du = dx * cos - dy * sin;
        const deltaX = du / origW;
        const nextDistort: TextDistortCorners =
          drag.handle === 'n'
            ? {
                ...drag.origDistort,
                nw: { ...drag.origDistort.nw, x: drag.origDistort.nw.x + deltaX },
                ne: { ...drag.origDistort.ne, x: drag.origDistort.ne.x + deltaX },
              }
            : {
                ...drag.origDistort,
                sw: { ...drag.origDistort.sw, x: drag.origDistort.sw.x + deltaX },
                se: { ...drag.origDistort.se, x: drag.origDistort.se.x + deltaX },
              };
        onUpdateLayer(layer.id, {
          props: {
            ...layer.props,
            distort: nextDistort,
          },
        });
        return;
      }

      const cx = drag.orig.x + origW / 2;
      const cy = drag.orig.y + origH / 2;
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const baseX = drag.handle.includes('e') ? origW / 2 : -origW / 2;
      const baseY = drag.handle.includes('s') ? origH / 2 : -origH / 2;
      const nextCorner = {
        x: (lx - baseX) / origW,
        y: (ly - baseY) / origH,
      };
      onUpdateLayer(layer.id, {
        props: {
          ...layer.props,
          distort: {
            ...drag.origDistort,
            [drag.handle]: nextCorner,
          },
        },
      });
      return;
    }


    if (drag.kind === 'resize') {
      const layer = doc.layers.find((l) => l.id === drag.layerId);
      if (!layer) return;
      const rot = getVisualRotation(layer);
      const rad = (rot * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      // Project drag delta into layer's local rotated coordinate space
      const du = dx * cos + dy * sin;
      const dv = -dx * sin + dy * cos;

      const dirX = drag.handle.includes('e') ? 1 : drag.handle.includes('w') ? -1 : 0;
      const dirY = drag.handle.includes('s') ? 1 : drag.handle.includes('n') ? -1 : 0;

      if (layer.type === 'text' && drag.origFontSize) {
        const origW = Math.max(1, drag.orig.w);
        const origH = Math.max(1, drag.orig.h);

        // Horizontal side handles (e / w) resize text box width and dynamically reflow wrapped text
        if (dirX !== 0 && dirY === 0) {
          const nextW = Math.max(120, Math.round(origW + dirX * du));
          const wrapped = measureTextLayerSize(layer.props.text, layer.props.style, { maxWidth: nextW });
          const nextH = wrapped.height;
          const localShiftX = (dirX * (nextW - drag.orig.w)) / 2;
          const localShiftY = (nextH - drag.orig.h) / 2;
          const origCx = drag.orig.x + drag.orig.w / 2;
          const origCy = drag.orig.y + drag.orig.h / 2;
          const newCx = origCx + localShiftX * cos - localShiftY * sin;
          const newCy = origCy + localShiftX * sin + localShiftY * cos;

          onUpdateLayer(layer.id, {
            x: newCx - nextW / 2,
            y: newCy - nextH / 2,
            width: nextW,
            height: nextH,
            props: {
              ...layer.props,
              autoWrap: true,
            },
          });
          return;
        }

        let rawScale = 1;
        if (dirY !== 0 && dirX === 0) {
          rawScale = (origH + dirY * dv) / origH;
        } else {
          const sx = (origW + dirX * du) / origW;
          const sy = (origH + dirY * dv) / origH;
          rawScale = Math.abs((dirX * du) / origW) >= Math.abs((dirY * dv) / origH) ? sx : sy;
        }
        const nextFontSize = clamp(Math.round(drag.origFontSize * Math.max(0.05, rawScale)), 12, 600);
        const scale = nextFontSize / Math.max(1, drag.origFontSize);
        const w = Math.max(24, origW * scale);
        const nextStyle = { ...layer.props.style, fontSize: nextFontSize };
        const h = layer.props.autoWrap
          ? measureTextLayerSize(layer.props.text, nextStyle, { maxWidth: w }).height
          : Math.max(24, origH * scale);

        const localShiftX = (dirX * (w - drag.orig.w)) / 2;
        const localShiftY = (dirY * (h - drag.orig.h)) / 2;
        const origCx = drag.orig.x + drag.orig.w / 2;
        const origCy = drag.orig.y + drag.orig.h / 2;
        const newCx = origCx + localShiftX * cos - localShiftY * sin;
        const newCy = origCy + localShiftX * sin + localShiftY * cos;

        onUpdateLayer(layer.id, {
          x: newCx - w / 2,
          y: newCy - h / 2,
          width: w,
          height: h,
          props: {
            ...layer.props,
            style: nextStyle,
          },
        });
        return;
      }

      let w = Math.max(24, drag.orig.w + dirX * du);
      let h = Math.max(24, drag.orig.h + dirY * dv);
      const ratio = drag.orig.w / Math.max(1, drag.orig.h);

      if (layer.type === 'image' && !(e.metaKey || e.ctrlKey)) {
        const origW = Math.max(1, drag.orig.w);
        const origH = Math.max(1, drag.orig.h);
        const minScale = Math.max(24 / origW, 24 / origH);
        let rawScale = 1;
        if (dirX !== 0 && dirY !== 0) {
          const diagLen = Math.hypot(origW, origH);
          const ux = (dirX * origW) / diagLen;
          const uy = (dirY * origH) / diagLen;
          const proj = (du * ux + dv * uy) * 2;
          rawScale = (diagLen + proj) / diagLen;
        } else if (dirX !== 0) {
          rawScale = (origW + dirX * du * 2) / origW;
        } else if (dirY !== 0) {
          rawScale = (origH + dirY * dv * 2) / origH;
        }
        const scale = Math.max(minScale, rawScale);
        w = origW * scale;
        h = origH * scale;
      } else if (layer.type === 'image' && (e.metaKey || e.ctrlKey)) {
        w = Math.max(24, drag.orig.w + dirX * du * 2);
        h = Math.max(24, drag.orig.h + dirY * dv * 2);
      } else if (layer.type === 'clipart' && drag.handle.length === 2 && !e.shiftKey) {
        const origW = Math.max(1, drag.orig.w);
        const origH = Math.max(1, drag.orig.h);
        const diagLen = Math.hypot(origW, origH);
        const ux = (dirX * origW) / diagLen;
        const uy = (dirY * origH) / diagLen;
        const proj = du * ux + dv * uy;
        const rawScale = (diagLen + proj) / diagLen;
        const minScale = Math.max(24 / origW, 24 / origH);
        const scale = Math.max(minScale, rawScale);
        w = origW * scale;
        h = origH * scale;
      } else if (layer.type === 'shape' && e.shiftKey) {
        if (layer.props.kind === 'rectangle' || layer.props.kind === 'ellipse') {
          if (dirX !== 0 && dirY === 0) {
            h = w;
          } else if (dirY !== 0 && dirX === 0) {
            w = h;
          } else {
            const side = Math.max(w, h);
            w = side;
            h = side;
          }
        } else if (
          layer.props.kind === 'line' ||
          layer.props.kind === 'arrow' ||
          layer.props.kind === 'curvedArrow'
        ) {
          const angle = Math.atan2(h, w);
          const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
          if (snapped === 0) {
            h = 24;
          } else if (Math.abs(snapped - Math.PI / 2) < 0.01) {
            w = 24;
          } else {
            const side = Math.max(w, h);
            w = side;
            h = side;
          }
        } else if (drag.handle.length === 2) {
          h = Math.max(24, w / ratio);
        }
      }

      const localShiftX = layer.type === 'image' ? 0 : (dirX * (w - drag.orig.w)) / 2;
      const localShiftY = layer.type === 'image' ? 0 : (dirY * (h - drag.orig.h)) / 2;
      const origCx = drag.orig.x + drag.orig.w / 2;
      const origCy = drag.orig.y + drag.orig.h / 2;
      const newCx = origCx + localShiftX * cos - localShiftY * sin;
      const newCy = origCy + localShiftX * sin + localShiftY * cos;

      onUpdateLayer(layer.id, {
        x: newCx - w / 2,
        y: newCy - h / 2,
        width: w,
        height: h,
      });
    }
  };

  const handleMouseUp = () => {
    if (drag?.kind === 'move' && !drag.moved && drag.pendingSingleSelectId) {
      onSelect([drag.pendingSingleSelectId]);
    } else if (drag?.kind === 'boxSelect') {
      const dist = Math.hypot(drag.curDoc.x - drag.startDoc.x, drag.curDoc.y - drag.startDoc.y);
      if (dist <= 3 && !drag.additive) {
        onSelect([]);
      }
    } else if (drag?.kind === 'drawShape') {
      const dist = Math.hypot(drag.curDoc.x - drag.startDoc.x, drag.curDoc.y - drag.startDoc.y);
      if (dist > 8) {
        onCreateShape(drag.shapeKind, drag.startDoc, drag.curDoc);
      } else {
        const hit = hitTestLayer(drag.startDoc);
        if (hit && hit.type === 'shape') {
          onSelect([hit.id]);
        } else if (drag.shapeKind === 'arrow' || drag.shapeKind === 'curvedArrow') {
          setPendingArrow({
            kind: drag.shapeKind,
            startDoc: drag.startDoc,
            curDoc: drag.startDoc,
            rawDoc: drag.startDoc,
          });
          setHoverDoc(drag.startDoc);
        } else if (drag.shapeKind === 'rectangle' || drag.shapeKind === 'ellipse') {
          onRequestShapeCreateModal?.(drag.shapeKind, drag.startDoc);
        } else {
          onSelect([]);
        }
      }
    } else if (drag?.kind === 'drawFreehand' && drag.points.length >= 1) {
      onCreateShape(drag.strokeKind, drag.points[0], drag.points[drag.points.length - 1], drag.points);
    } else if (drag?.kind === 'drawMarquee') {
      const x = Math.min(drag.startDoc.x, drag.curDoc.x);
      const y = Math.min(drag.startDoc.y, drag.curDoc.y);
      const w = Math.abs(drag.curDoc.x - drag.startDoc.x);
      const h = Math.abs(drag.curDoc.y - drag.startDoc.y);
      if (w >= 4 && h >= 4) {
        if (drag.marqueeKind === 'rect') {
          onChangeMarquee?.({ kind: 'rect', x, y, w, h, radius: marqueeRadius });
        } else {
          onChangeMarquee?.({ kind: 'ellipse', x, y, w, h });
        }
      } else if (marquee) {
        onChangeMarquee?.(null);
      }
    } else if (drag?.kind === 'penDrawHandle' && activeTool === 'penConvertPoint') {
      const n = penNodes[drag.index];
      if (n && Math.hypot(n.outX - n.x, n.outY - n.y) <= 3 && Math.hypot(n.inX - n.x, n.inY - n.y) <= 3) {
        // Click converted node to sharp corner
        setPenNodes((prev) =>
          prev.map((item, i) => (i === drag.index ? makeCornerNode(item.x, item.y) : item))
        );
      }
    } else if (drag?.kind === 'drawLasso') {
      if (drag.points.length >= 3) {
        if (drag.combineOp && marquee) {
          onChangeMarquee?.(combineMarquee(marquee, { kind: 'polygon', points: drag.points }, drag.combineOp));
        } else {
          onChangeMarquee?.({ kind: 'polygon', points: drag.points });
        }
        setPolyLassoPoints([]);
        setPolyLassoClosed(false);
      } else if (marquee && !drag.combineOp) {
        onChangeMarquee?.(null);
      }
    }
    setDrag(null);
    setSnapLines({});
  };

  const startResize = (e: React.MouseEvent, handle: string) => {
    e.stopPropagation();
    if (!selectedLayer || selectedLayer.locked) return;
    const isDistortHandle =
      handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw' || handle === 'n' || handle === 's';
    if (selectedLayer.type === 'text' && (e.metaKey || e.ctrlKey) && isDistortHandle) {
      onCommitHistory();
      setDrag({
        kind: 'distort',
        layerId: selectedLayer.id,
        handle: handle as CornerKey | 'n' | 's',
        startDoc: screenToDoc(e.clientX, e.clientY),
        origDistort: normalizeDistortCorners(selectedLayer.props.distort),
        orig: {
          x: selectedLayer.x,
          y: selectedLayer.y,
          w: selectedLayer.width,
          h: selectedLayer.height,
          rot: selectedLayer.rotation || 0,
        },
      });
      return;
    }

    onCommitHistory();
    setDrag({
      kind: 'resize',
      layerId: selectedLayer.id,
      handle,
      startDoc: screenToDoc(e.clientX, e.clientY),
      orig: {
        x: selectedLayer.x,
        y: selectedLayer.y,
        w: selectedLayer.width,
        h: selectedLayer.height,
      },
      origFontSize: selectedLayer.type === 'text' ? selectedLayer.props.style.fontSize : undefined,
    });
  };

  const startRotate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedLayer || selectedLayer.locked || (selectedLayer.type !== 'shape' && selectedLayer.type !== 'text')) return;
    const pt = screenToDoc(e.clientX, e.clientY);
    const centerDoc = {
      x: selectedLayer.x + selectedLayer.width / 2,
      y: selectedLayer.y + selectedLayer.height / 2,
    };
    onCommitHistory();
    setDrag({
      kind: 'rotate',
      layerId: selectedLayer.id,
      centerDoc,
      startAngle: Math.atan2(pt.y - centerDoc.y, pt.x - centerDoc.x),
      origRotation: selectedLayer.rotation || 0,
    });
  };

  const bgImg = doc.background.image;
  const bgEditActive =
    Boolean(bgImg?.src) &&
    !isPenTool(activeTool) &&
    (drag?.kind === 'bgMove' ||
      drag?.kind === 'bgResize' ||
      (bgModDown && !drag && selectedLayer?.type !== 'text'));

  const getBgBox = () => {
    if (!bgImg?.src) return null;
    const crop = bgImg.crop ?? { x: 0, y: 0, w: 1, h: 1 };
    const effW = Math.max(1, bgImg.naturalWidth * crop.w);
    const effH = Math.max(1, bgImg.naturalHeight * crop.h);
    const coverScale = Math.max(docWidth / effW, docHeight / effH);
    const baseW = effW * coverScale;
    const baseH = effH * coverScale;
    const scale = Math.max(0.1, bgImg.scale ?? 1);
    const w = baseW * scale;
    const h = baseH * scale;
    const cx = docWidth / 2 + (bgImg.offsetX ?? 0);
    const cy = docHeight / 2 + (bgImg.offsetY ?? 0);
    return { x: cx - w / 2, y: cy - h / 2, w, h, baseW, baseH, rot: bgImg.rotation ?? 0 };
  };

  const startBgResize = (e: React.MouseEvent, handle: string) => {
    e.stopPropagation();
    const box = getBgBox();
    if (!bgImg || !box) return;
    onCommitHistory();
    setDrag({
      kind: 'bgResize',
      handle,
      startDoc: screenToDoc(e.clientX, e.clientY),
      origScale: bgImg.scale ?? 1,
      origOffsetX: bgImg.offsetX ?? 0,
      origOffsetY: bgImg.offsetY ?? 0,
      baseW: box.baseW,
      baseH: box.baseH,
      rot: box.rot,
    });
  };

  const useDirectSelectCursor =
    isPenTool(activeTool) && bgModDown && !altDown && !spaceDown;
  const useConvertPointCursor =
    activeTool === 'penConvertPoint' || (isPenTool(activeTool) && altDown);
  const usePenNibCursor =
    isPenTool(activeTool) && !useConvertPointCursor && !useDirectSelectCursor && !spaceDown && !bgEditActive;
  const useBrushCursor =
    activeTool === 'brush' && !spaceDown && !bgEditActive && !contextMenu && !inlineEditId;
  const useRotateCursor =
    !spaceDown &&
    !bgEditActive &&
    !contextMenu &&
    !inlineEditId &&
    (drag?.kind === 'rotate' ||
      (hoverRotate &&
        (selectedLayer?.type === 'shape' || selectedLayer?.type === 'text') &&
        !selectedLayer.locked));

  const cursor =
    activeTool === 'hand' || spaceDown
      ? drag?.kind === 'pan'
        ? 'grabbing'
        : 'grab'
      : bgEditActive && !isPenTool(activeTool)
        ? drag?.kind === 'bgMove'
          ? 'grabbing'
          : 'move'
        : useConvertPointCursor || useDirectSelectCursor || usePenNibCursor || useBrushCursor || useRotateCursor
          ? 'none'
          : activeTool === 'text'
            ? 'text'
            : activeTool === 'select'
              ? altDown
                ? 'copy'
                : 'default'
              : 'crosshair';

  const handleStyle = (top: string, left: string, cur: string, borderColor = '#e62e2d'): React.CSSProperties => ({
    position: 'absolute',
    top,
    left,
    width: Math.max(8, 10 / Math.max(0.4, zoom)),
    height: Math.max(8, 10 / Math.max(0.4, zoom)),
    transform: 'translate(-50%, -50%)',
    background: '#ffffff',
    border: `${Math.max(1, 1.5 / Math.max(0.4, zoom))}px solid ${borderColor}`,
    borderRadius: 2,
    cursor: cur,
    zIndex: 25,
  });

  // Always crisp 1px guide line & minimum readable 11px label on screen
  const px1 = 1 / Math.max(0.08, zoom);
  const labelSize = 11 / Math.max(0.08, zoom);

  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'grid',
        gridTemplateColumns: safeZone.showRulers ? `${RULER_SIZE}px minmax(0, 1fr)` : 'minmax(0, 1fr)',
        gridTemplateRows: safeZone.showRulers ? `${RULER_SIZE}px minmax(0, 1fr)` : 'minmax(0, 1fr)',
        background: 'var(--bg-canvas-stage)',
        overflow: 'hidden',
      }}
    >
      {/* Top-left ruler corner */}
      {safeZone.showRulers && (
        <div
          style={{
            background: 'var(--ruler-bg)',
            borderRight: '1px solid var(--ruler-border)',
            borderBottom: '1px solid var(--ruler-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12.5,
            color: 'var(--ruler-text)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          px
        </div>
      )}

      {/* Horizontal top pixel ruler (isolated box so canvas bitmap never blocks shrinking) */}
      {safeZone.showRulers && (
        <div style={{ position: 'relative', minWidth: 0, height: RULER_SIZE, overflow: 'hidden', background: 'var(--ruler-bg)' }}>
          <canvas
            ref={topRulerRef}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
          />
        </div>
      )}

      {/* Vertical left pixel ruler (isolated box so canvas bitmap never blocks shrinking) */}
      {safeZone.showRulers && (
        <div style={{ position: 'relative', width: RULER_SIZE, minHeight: 0, overflow: 'hidden', background: 'var(--ruler-bg)' }}>
          <canvas
            ref={leftRulerRef}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
          />
        </div>
      )}

      {/* Main 16:9 canvas stage */}
      <div
        ref={stageRef}
        className="canvas-region"
        style={{ cursor, width: '100%', height: '100%' }}
        onScroll={(e) => {
          if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0;
          if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseEnter={(e) => {
          const overUi = Boolean((e.target as HTMLElement | null)?.closest('button, input, textarea, .context-menu'));
          setPointerScreen(overUi ? null : { x: e.clientX, y: e.clientY });
        }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          handleMouseUp();
          setPointerScreen(null);
          setHoverRotate(false);
          hoverDocRef.current = null;
          scheduleRulerDraw();
          if (polyPoints.length > 0) setHoverDoc(null);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) onDropImageFiles(e.dataTransfer.files);
        }}
        onDoubleClick={(e) => {
          if (inlineEditId || activeTool === 'polyline') return;
          const pt = screenToDoc(e.clientX, e.clientY);
          const hit = hitTestLayer(pt);
          if (hit && hit.type === 'text') {
            inlineEditOrigRef.current = hit;
            inlineEditDirtyRef.current = false;
            inlineEditSelectAllRef.current = false;
            setInlineEditId(hit.id);
          } else if (
            hit &&
            (hit.type === 'image' || hit.type === 'clipart') &&
            hit.props.src.startsWith('data:image/svg+xml') &&
            onOpenVectorEdit
          ) {
            onOpenVectorEdit(hit.id);
          } else if (!hit) {
            onInsertImage();
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const pt = screenToDoc(e.clientX, e.clientY);
          const hit = hitTestLayer(pt);
          if (hit) {
            if (!selectedIds.includes(hit.id)) {
              const groupMembers = hit.groupId
                ? [hit.id, ...doc.layers.filter((l) => l.groupId === hit.groupId && l.id !== hit.id).map((l) => l.id)]
                : [hit.id];
              onSelect(groupMembers);
            }
            setContextMenu({
              x: Math.min(e.clientX, window.innerWidth - 190),
              y: Math.min(e.clientY, window.innerHeight - 400),
              layerId: hit.id,
            });
          } else {
            setContextMenu({
              x: Math.min(e.clientX, window.innerWidth - 190),
              y: Math.min(e.clientY, window.innerHeight - 110),
              layerId: null,
            });
          }
        }}
      >
        {/* Transformed 2560x1440 Artboard (pinned to center independent of off-canvas elements) */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: docWidth,
            height: docHeight,
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
            flexShrink: 0,
          }}
        >
          <canvas
            ref={canvasRef}
            data-main-canvas="true"
            width={docWidth}
            height={docHeight}
            style={{ width: docWidth, height: docHeight, display: 'block' }}
          />

          {/* Device Preview Mask */}
          {!isProfile && safeZone.previewDevice !== 'none' && (
            <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <defs>
                <mask id="artmaru-device-mask">
                  <rect x={0} y={0} width={docWidth} height={docHeight} fill="white" />
                  {safeZone.previewDevice === 'mobile' && (
                    <rect x={SAFE_ZONES.allDevices.x} y={SAFE_ZONES.allDevices.y} width={SAFE_ZONES.allDevices.width} height={SAFE_ZONES.allDevices.height} fill="black" />
                  )}
                  {safeZone.previewDevice === 'desktop' && (
                    <rect x={SAFE_ZONES.desktop.x} y={SAFE_ZONES.desktop.y} width={SAFE_ZONES.desktop.width} height={SAFE_ZONES.desktop.height} fill="black" />
                  )}
                  {safeZone.previewDevice === 'tv' && (
                    <rect x={0} y={0} width={docWidth} height={docHeight} fill="black" />
                  )}
                </mask>
              </defs>
              <rect x={0} y={0} width={docWidth} height={docHeight} fill="rgba(0,0,0,0.78)" mask="url(#artmaru-device-mask)" />
            </svg>
          )}

          {/* Safe Zone Guides Overlay (white on dark/blue/mid backgrounds, dark on bright/white backgrounds) */}
          {safeZone.enabled && isProfile && (() => {
            const useShadow = Boolean(safeZone.guideShadow);
            const fg = guideDarkText ? '#0F172A' : '#FFFFFF';
            const fgSoft = guideDarkText ? 'rgba(15,23,42,0.5)' : 'rgba(255,255,255,0.5)';
            const halo = useShadow ? (guideDarkText ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)') : 'none';
            const shadow = useShadow
              ? guideDarkText
                ? 'drop-shadow(0 0 1.5px rgba(255,255,255,0.9))'
                : 'drop-shadow(0 0 1.5px rgba(0,0,0,0.85)) drop-shadow(0 1px 2px rgba(0,0,0,0.6))'
              : 'none';
            const cx = docWidth / 2;
            const cy = docHeight / 2;
            const r = Math.min(docWidth, docHeight) / 2;
            return (
              <svg
                viewBox={`0 0 ${docWidth} ${docHeight}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  opacity: safeZone.guideOpacity ?? 0.75,
                  filter: shadow,
                }}
              >
                <defs>
                  <mask id="artmaru-profile-circle-mask">
                    <rect x={0} y={0} width={docWidth} height={docHeight} fill="white" />
                    <circle cx={cx} cy={cy} r={r} fill="black" />
                  </mask>
                </defs>
                {/* Dim cropped corner areas outside the circular YouTube profile frame */}
                <rect
                  x={0}
                  y={0}
                  width={docWidth}
                  height={docHeight}
                  fill="rgba(0,0,0,0.48)"
                  mask="url(#artmaru-profile-circle-mask)"
                />
                {/* Outer square border */}
                <rect
                  x={0}
                  y={0}
                  width={docWidth}
                  height={docHeight}
                  fill="none"
                  stroke={fgSoft}
                  strokeWidth={px1}
                  strokeDasharray={`${6 * px1} ${4 * px1}`}
                />
                {/* Circular safe zone outline */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r - px1 * 0.6}
                  fill="none"
                  stroke={fg}
                  strokeWidth={px1 * 1.6}
                />
                {/* Inner subtle padding guide (90%) */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={r * 0.9}
                  fill="none"
                  stroke={fgSoft}
                  strokeWidth={px1}
                  strokeDasharray={`${5 * px1} ${4 * px1}`}
                />
                {/* Center crosshairs */}
                <line x1={cx} y1={cy - 14 * px1} x2={cx} y2={cy + 14 * px1} stroke={fgSoft} strokeWidth={px1} />
                <line x1={cx - 14 * px1} y1={cy} x2={cx + 14 * px1} y2={cy} stroke={fgSoft} strokeWidth={px1} />
                <text
                  x={8 * px1}
                  y={15 * px1}
                  fill={fg}
                  stroke={halo}
                  strokeWidth={px1 * 2.2}
                  style={{ paintOrder: 'stroke' }}
                  fontSize={labelSize}
                  fontWeight={700}
                >
                  {tr(`정원 안전 영역 (${docWidth}×${docHeight})`, `Circle Safe Zone (${docWidth}×${docHeight})`)}
                </text>
              </svg>
            );
          })()}

          {safeZone.enabled && !isProfile && (() => {
            const useShadow = Boolean(safeZone.guideShadow);
            const fg = guideDarkText ? '#0F172A' : '#FFFFFF';
            const fgSoft = guideDarkText ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.9)';
            const halo = useShadow ? (guideDarkText ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)') : 'none';
            const shadow = useShadow
              ? guideDarkText
                ? 'drop-shadow(0 0 1.5px rgba(255,255,255,0.9))'
                : 'drop-shadow(0 0 1.5px rgba(0,0,0,0.85)) drop-shadow(0 1px 2px rgba(0,0,0,0.6))'
              : 'none';
            return (
              <svg
                viewBox={`0 0 ${docWidth} ${docHeight}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  opacity: safeZone.guideOpacity ?? 0.5,
                  filter: shadow,
                }}
              >
                {safeZone.showTv && (
                  <>
                    <rect
                      x={0}
                      y={0}
                      width={docWidth}
                      height={docHeight}
                      fill="none"
                      stroke={fgSoft}
                      strokeWidth={px1}
                      strokeDasharray={`${6 * px1} ${4 * px1}`}
                    />
                    <text
                      x={8 * px1}
                      y={15 * px1}
                      fill={fg}
                      stroke={halo}
                      strokeWidth={px1 * 2.2}
                      style={{ paintOrder: 'stroke' }}
                      fontSize={labelSize}
                      fontWeight={600}
                    >
                      TV (2560×1440)
                    </text>
                  </>
                )}
                {safeZone.showDesktop && (
                  <>
                    <rect
                      x={SAFE_ZONES.desktop.x}
                      y={SAFE_ZONES.desktop.y}
                      width={SAFE_ZONES.desktop.width}
                      height={SAFE_ZONES.desktop.height}
                      fill="none"
                      stroke={fg}
                      strokeWidth={px1}
                    />
                    <text
                      x={8 * px1}
                      y={SAFE_ZONES.desktop.y + 14 * px1}
                      fill={fg}
                      stroke={halo}
                      strokeWidth={px1 * 2.2}
                      style={{ paintOrder: 'stroke' }}
                      fontSize={labelSize}
                      fontWeight={600}
                    >
                      {tr('데스크톱 (2560×423)', 'Desktop (2560×423)')}
                    </text>
                  </>
                )}
                {safeZone.showTablet && (
                  <rect
                    x={SAFE_ZONES.tablet.x}
                    y={SAFE_ZONES.tablet.y}
                    width={SAFE_ZONES.tablet.width}
                    height={SAFE_ZONES.tablet.height}
                    fill="none"
                    stroke={fgSoft}
                    strokeWidth={px1}
                    strokeDasharray={`${5 * px1} ${4 * px1}`}
                  />
                )}
                {safeZone.showAllDevices && (
                  <>
                    <rect
                      x={SAFE_ZONES.allDevices.x}
                      y={SAFE_ZONES.allDevices.y}
                      width={SAFE_ZONES.allDevices.width}
                      height={SAFE_ZONES.allDevices.height}
                      fill="none"
                      stroke={fg}
                      strokeWidth={px1 * 1.3}
                    />
                    <text
                      x={SAFE_ZONES.allDevices.x + 8 * px1}
                      y={SAFE_ZONES.allDevices.y + 14 * px1}
                      fill={fg}
                      stroke={halo}
                      strokeWidth={px1 * 2.2}
                      style={{ paintOrder: 'stroke' }}
                      fontSize={labelSize}
                      fontWeight={700}
                    >
                      {tr('모든 기기 안전영역 (1546×423)', 'All Devices Safe Zone (1546×423)')}
                    </text>
                  </>
                )}
                {safeZone.showDesktopLinks && (
                  <rect
                    x={SAFE_ZONES.desktopLinks.x}
                    y={SAFE_ZONES.desktopLinks.y}
                    width={SAFE_ZONES.desktopLinks.width}
                    height={SAFE_ZONES.desktopLinks.height}
                    rx={6}
                    fill="none"
                    stroke={fg}
                    strokeWidth={px1}
                    strokeDasharray={`${5 * px1} ${3 * px1}`}
                  />
                )}
              </svg>
            );
          })()}

          {/* Smart Snap Lines */}
          {(snapLines.x !== undefined || snapLines.y !== undefined) && (
            <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {snapLines.x !== undefined && <line x1={snapLines.x} y1={0} x2={snapLines.x} y2={docHeight} stroke="#ff4241" strokeWidth={px1} />}
              {snapLines.y !== undefined && <line x1={0} y1={snapLines.y} x2={docWidth} y2={snapLines.y} stroke="#ff4241" strokeWidth={px1} />}
            </svg>
          )}

          {/* Live freehand brush preview */}
          {drag?.kind === 'drawFreehand' && drag.points.length > 0 && (
            <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <polyline
                points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={brushColor}
                strokeWidth={brushStyle === 'calligraphy' ? Math.max(2, brushSize * 0.7) : brushSize}
                strokeLinecap={brushStyle === 'marker' || brushStyle === 'calligraphy' ? 'square' : 'round'}
                strokeLinejoin="round"
                strokeDasharray={brushStyle === 'dotted' ? `0.1 ${Math.max(3, brushSize * 1.65)}` : undefined}
                opacity={
                  brushStyle === 'marker'
                    ? 0.58
                    : brushStyle === 'airbrush'
                      ? 0.42
                      : brushStyle === 'chalk' || brushStyle === 'charcoal'
                        ? 0.68
                        : 0.85
                }
                style={
                  brushStyle === 'airbrush' || brushSoftness > 0.4
                    ? { filter: `blur(${Math.max(1, brushSize * (brushStyle === 'airbrush' ? 0.32 : brushSoftness * 0.25))}px)` }
                    : undefined
                }
              />
            </svg>
          )}

          {/* Live shape draw preview */}
          {drag?.kind === 'drawShape' && (
            <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {drag.shapeKind === 'rectangle' && (
                <rect
                  x={Math.min(drag.startDoc.x, drag.curDoc.x)}
                  y={Math.min(drag.startDoc.y, drag.curDoc.y)}
                  width={Math.abs(drag.curDoc.x - drag.startDoc.x)}
                  height={Math.abs(drag.curDoc.y - drag.startDoc.y)}
                  fill="rgba(230,46,45,0.2)"
                  stroke="#e62e2d"
                  strokeWidth={px1 * 1.5}
                />
              )}
              {drag.shapeKind === 'ellipse' && (
                <ellipse
                  cx={(drag.startDoc.x + drag.curDoc.x) / 2}
                  cy={(drag.startDoc.y + drag.curDoc.y) / 2}
                  rx={Math.abs(drag.curDoc.x - drag.startDoc.x) / 2}
                  ry={Math.abs(drag.curDoc.y - drag.startDoc.y) / 2}
                  fill="rgba(230,46,45,0.2)"
                  stroke="#e62e2d"
                  strokeWidth={px1 * 1.5}
                />
              )}
              {drag.shapeKind === 'triangle' && (() => {
                const x = Math.min(drag.startDoc.x, drag.curDoc.x);
                const y = Math.min(drag.startDoc.y, drag.curDoc.y);
                const w = Math.max(2, Math.abs(drag.curDoc.x - drag.startDoc.x));
                const h = Math.max(2, Math.abs(drag.curDoc.y - drag.startDoc.y));
                const d = getRoundedPolygonSvgPath(getPolygonVertices(x, y, w, h, 3, 0, 0), 0);
                return <path d={d} fill="rgba(230,46,45,0.2)" stroke="#e62e2d" strokeWidth={px1 * 1.5} />;
              })()}
              {drag.shapeKind === 'star' && (() => {
                const x = Math.min(drag.startDoc.x, drag.curDoc.x);
                const y = Math.min(drag.startDoc.y, drag.curDoc.y);
                const w = Math.max(2, Math.abs(drag.curDoc.x - drag.startDoc.x));
                const h = Math.max(2, Math.abs(drag.curDoc.y - drag.startDoc.y));
                const d = getRoundedPolygonSvgPath(getStarVertices(x, y, w, h, 5, 0.45, 0, 0), 0);
                return <path d={d} fill="rgba(230,46,45,0.2)" stroke="#e62e2d" strokeWidth={px1 * 1.5} />;
              })()}
              {drag.shapeKind === 'line' && (
                <line
                  x1={drag.startDoc.x}
                  y1={drag.startDoc.y}
                  x2={drag.curDoc.x}
                  y2={drag.curDoc.y}
                  stroke="#e62e2d"
                  strokeWidth={px1 * 2}
                  strokeDasharray={`${8 * px1} ${5 * px1}`}
                />
              )}
              {(drag.shapeKind === 'arrow' || drag.shapeKind === 'curvedArrow') && (() => {
                const p0 = drag.startDoc;
                const p1 = drag.curDoc;
                const opts = arrowDefaults ?? {
                  strokeColor: guideDarkText ? '#000000' : '#FFFFFF',
                  strokeWidth: 10,
                  dashed: false,
                  arrowStart: 'round' as const,
                  arrowEnd: 'triangle' as const,
                };
                const lw = Math.max(1, opts.strokeWidth);
                const headSize = Math.max(20, lw * 4.2);
                const isCurved = drag.shapeKind === 'curvedArrow';
                const cp = isCurved
                  ? {
                      x: (p0.x + p1.x) / 2,
                      y: (p0.y + p1.y) / 2 - Math.min(200, Math.hypot(p1.x - p0.x, p1.y - p0.y) * 0.35),
                    }
                  : null;
                const refPt = cp ?? p0;
                const angle = Math.atan2(p1.y - refPt.y, p1.x - refPt.x);
                const segLen = Math.hypot(p1.x - refPt.x, p1.y - refPt.y);
                const rawPull =
                  opts.arrowEnd === 'triangle'
                    ? headSize * 0.72
                    : opts.arrowEnd === 'open' || opts.arrowEnd === 'openHalfTop' || opts.arrowEnd === 'openHalfBottom'
                      ? Math.max(lw * 0.65, 2)
                      : opts.arrowEnd === 'diamond'
                        ? headSize * 0.55
                        : opts.arrowEnd === 'dot'
                          ? headSize * 0.35
                          : 0;
                const pull = Math.min(rawPull, Math.max(0, segLen - 1));
                const endStroke = pull > 0 ? { x: p1.x - Math.cos(angle) * pull, y: p1.y - Math.sin(angle) * pull } : p1;
                const deg = (angle * 180) / Math.PI;
                const dash = opts.dashed ? `${lw * 2.5} ${lw * 1.5}` : undefined;
                return (
                  <g>
                    {isCurved && cp ? (
                      <path
                        d={`M ${p0.x} ${p0.y} Q ${cp.x} ${cp.y} ${endStroke.x} ${endStroke.y}`}
                        fill="none"
                        stroke={opts.strokeColor}
                        strokeWidth={lw}
                        strokeLinecap="butt"
                        strokeLinejoin="round"
                        strokeDasharray={dash}
                      />
                    ) : (
                      <line
                        x1={p0.x}
                        y1={p0.y}
                        x2={endStroke.x}
                        y2={endStroke.y}
                        stroke={opts.strokeColor}
                        strokeWidth={lw}
                        strokeLinecap="butt"
                        strokeDasharray={dash}
                      />
                    )}
                    {opts.arrowStart === 'dot' && (
                      <circle cx={p0.x} cy={p0.y} r={Math.max(6, lw * 1.4)} fill={opts.strokeColor} />
                    )}
                    <g transform={`translate(${p1.x} ${p1.y}) rotate(${deg})`}>
                      {opts.arrowEnd === 'triangle' && (
                        <polygon points={`0,0 ${-headSize},${-headSize * 0.52} ${-headSize * 0.78},0 ${-headSize},${headSize * 0.52}`} fill={opts.strokeColor} />
                      )}
                      {opts.arrowEnd === 'open' && (
                        <polyline points={`${-headSize * 0.9},${-headSize * 0.5} 0,0 ${-headSize * 0.9},${headSize * 0.5}`} fill="none" stroke={opts.strokeColor} strokeWidth={lw} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {opts.arrowEnd === 'openHalfTop' && (
                        <polyline points={`${-headSize * 0.9},${-headSize * 0.52} 0,0`} fill="none" stroke={opts.strokeColor} strokeWidth={lw} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {opts.arrowEnd === 'openHalfBottom' && (
                        <polyline points={`${-headSize * 0.9},${headSize * 0.52} 0,0`} fill="none" stroke={opts.strokeColor} strokeWidth={lw} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {opts.arrowEnd === 'diamond' && (
                        <polygon points={`0,0 ${-headSize * 0.55},${-headSize * 0.42} ${-headSize * 1.1},0 ${-headSize * 0.55},${headSize * 0.42}`} fill={opts.strokeColor} />
                      )}
                      {opts.arrowEnd === 'dot' && (
                        <circle cx={-headSize * 0.35} cy={0} r={headSize * 0.35} fill={opts.strokeColor} />
                      )}
                    </g>
                  </g>
                );
              })()}
            </svg>
          )}

          {/* Active Click-to-click Arrow preview */}
          {pendingArrow && (() => {
            const p0 = pendingArrow.startDoc;
            const p1 = pendingArrow.curDoc;
            const opts = arrowDefaults ?? {
              strokeColor: guideDarkText ? '#000000' : '#FFFFFF',
              strokeWidth: 10,
              dashed: false,
              arrowStart: 'round' as const,
              arrowEnd: 'triangle' as const,
            };
            const lw = Math.max(1, opts.strokeWidth);
            const headSize = Math.max(20, lw * 4.2);
            const isCurved = pendingArrow.kind === 'curvedArrow';
            const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            const cp = isCurved ? { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 - Math.min(200, dist * 0.35) } : null;
            const refPt = cp ?? p0;
            const angle = Math.atan2(p1.y - refPt.y, p1.x - refPt.x);
            const segLen = Math.hypot(p1.x - refPt.x, p1.y - refPt.y);
            const rawPull =
              opts.arrowEnd === 'triangle'
                ? headSize * 0.72
                : opts.arrowEnd === 'open' || opts.arrowEnd === 'openHalfTop' || opts.arrowEnd === 'openHalfBottom'
                  ? Math.max(lw * 0.65, 2)
                  : opts.arrowEnd === 'diamond'
                    ? headSize * 0.55
                    : opts.arrowEnd === 'dot'
                      ? headSize * 0.35
                      : 0;
            const pull = Math.min(rawPull, Math.max(0, segLen - 1));
            const endStroke = pull > 0 ? { x: p1.x - Math.cos(angle) * pull, y: p1.y - Math.sin(angle) * pull } : p1;
            const deg = (angle * 180) / Math.PI;
            const dash = opts.dashed ? `${lw * 2.5} ${lw * 1.5}` : undefined;
            return (
              <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                {dist > 4 && (
                  <>
                    {isCurved && cp ? (
                      <path
                        d={`M ${p0.x} ${p0.y} Q ${cp.x} ${cp.y} ${endStroke.x} ${endStroke.y}`}
                        fill="none"
                        stroke={opts.strokeColor}
                        strokeWidth={lw}
                        strokeLinecap="butt"
                        strokeLinejoin="round"
                        strokeDasharray={dash}
                      />
                    ) : (
                      <line
                        x1={p0.x}
                        y1={p0.y}
                        x2={endStroke.x}
                        y2={endStroke.y}
                        stroke={opts.strokeColor}
                        strokeWidth={lw}
                        strokeLinecap="butt"
                        strokeDasharray={dash}
                      />
                    )}
                    {opts.arrowStart === 'dot' && (
                      <circle cx={p0.x} cy={p0.y} r={Math.max(6, lw * 1.4)} fill={opts.strokeColor} />
                    )}
                    <g transform={`translate(${p1.x} ${p1.y}) rotate(${deg})`}>
                      {opts.arrowEnd === 'triangle' && (
                        <polygon points={`0,0 ${-headSize},${-headSize * 0.52} ${-headSize * 0.78},0 ${-headSize},${headSize * 0.52}`} fill={opts.strokeColor} />
                      )}
                      {opts.arrowEnd === 'open' && (
                        <polyline points={`${-headSize * 0.9},${-headSize * 0.5} 0,0 ${-headSize * 0.9},${headSize * 0.5}`} fill="none" stroke={opts.strokeColor} strokeWidth={lw} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {opts.arrowEnd === 'openHalfTop' && (
                        <polyline points={`${-headSize * 0.9},${-headSize * 0.52} 0,0`} fill="none" stroke={opts.strokeColor} strokeWidth={lw} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {opts.arrowEnd === 'openHalfBottom' && (
                        <polyline points={`${-headSize * 0.9},${headSize * 0.52} 0,0`} fill="none" stroke={opts.strokeColor} strokeWidth={lw} strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {opts.arrowEnd === 'diamond' && (
                        <polygon points={`0,0 ${-headSize * 0.55},${-headSize * 0.42} ${-headSize * 1.1},0 ${-headSize * 0.55},${headSize * 0.42}`} fill={opts.strokeColor} />
                      )}
                      {opts.arrowEnd === 'dot' && (
                        <circle cx={-headSize * 0.35} cy={0} r={headSize * 0.35} fill={opts.strokeColor} />
                      )}
                    </g>
                  </>
                )}
                <circle cx={p0.x} cy={p0.y} r={px1 * 4.5} fill="#ffffff" stroke="#e62e2d" strokeWidth={px1 * 2} />
              </svg>
            );
          })()}

          {/* Active Marquee drag preview */}
          {drag?.kind === 'drawMarquee' && (() => {
            const x = Math.min(drag.startDoc.x, drag.curDoc.x);
            const y = Math.min(drag.startDoc.y, drag.curDoc.y);
            const w = Math.abs(drag.curDoc.x - drag.startDoc.x);
            const h = Math.abs(drag.curDoc.y - drag.startDoc.y);
            if (w < 1 || h < 1) return null;
            return (
              <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 31 }}>
                {drag.marqueeKind === 'rect' ? (
                  <>
                    <rect x={x} y={y} width={w} height={h} rx={Math.min(marqueeRadius, w / 2, h / 2)} ry={Math.min(marqueeRadius, w / 2, h / 2)} fill="rgba(56, 189, 248, 0.12)" stroke="#0f172a" strokeWidth={px1 * 2} />
                    <rect x={x} y={y} width={w} height={h} rx={Math.min(marqueeRadius, w / 2, h / 2)} ry={Math.min(marqueeRadius, w / 2, h / 2)} fill="none" stroke="#ffffff" strokeWidth={px1 * 1.6} strokeDasharray={`${6 * px1} ${4 * px1}`} className="marquee-ants" />
                  </>
                ) : (
                  <>
                    <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="rgba(56, 189, 248, 0.12)" stroke="#0f172a" strokeWidth={px1 * 2} />
                    <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="none" stroke="#ffffff" strokeWidth={px1 * 1.6} strokeDasharray={`${6 * px1} ${4 * px1}`} className="marquee-ants" />
                  </>
                )}
              </svg>
            );
          })()}

          {/* Active Marking (Marquee) selection with marching ants & resize handles */}
          {marquee && (() => {
            const canMove =
              activeTool === 'select' ||
              activeTool === 'marqueeRect' ||
              activeTool === 'marqueeEllipse' ||
              activeTool === 'lasso' ||
              activeTool === 'polygonalLasso';
            const mb = marqueeBounds(marquee);
            const moveProps = {
              style: { pointerEvents: (canMove ? 'auto' : 'none') as React.CSSProperties['pointerEvents'], cursor: canMove ? 'move' : 'default' },
              onMouseDown: (e: React.MouseEvent) => {
                if (!canMove) return;
                e.stopPropagation();
                const pt = screenToDoc(e.clientX, e.clientY);
                setDrag({ kind: 'moveMarquee', startDoc: pt, origMarquee: marquee });
              },
            };
            const handleDefs: { key: string; x: number; y: number; cursor: string }[] = [
              { key: 'nw', x: mb.x, y: mb.y, cursor: 'nwse-resize' },
              { key: 'n', x: mb.x + mb.w / 2, y: mb.y, cursor: 'ns-resize' },
              { key: 'ne', x: mb.x + mb.w, y: mb.y, cursor: 'nesw-resize' },
              { key: 'e', x: mb.x + mb.w, y: mb.y + mb.h / 2, cursor: 'ew-resize' },
              { key: 'se', x: mb.x + mb.w, y: mb.y + mb.h, cursor: 'nwse-resize' },
              { key: 's', x: mb.x + mb.w / 2, y: mb.y + mb.h, cursor: 'ns-resize' },
              { key: 'sw', x: mb.x, y: mb.y + mb.h, cursor: 'nesw-resize' },
              { key: 'w', x: mb.x, y: mb.y + mb.h / 2, cursor: 'ew-resize' },
            ];
            const renderSvgShape = (s: MarqueeShape, key: string, props: React.SVGProps<SVGElement>) => {
              if (s.kind === 'rect') {
                const rx = Math.min(s.radius, s.w / 2, s.h / 2);
                return <rect key={key} x={s.x} y={s.y} width={s.w} height={s.h} rx={rx} ry={rx} {...(props as React.SVGProps<SVGRectElement>)} />;
              }
              if (s.kind === 'ellipse') {
                return <ellipse key={key} cx={s.x + s.w / 2} cy={s.y + s.h / 2} rx={s.w / 2} ry={s.h / 2} {...(props as React.SVGProps<SVGEllipseElement>)} />;
              }
              return <polygon key={key} points={s.points.map((p) => `${p.x},${p.y}`).join(' ')} {...(props as React.SVGProps<SVGPolygonElement>)} />;
            };
            const hasOps = Boolean(marquee.ops && marquee.ops.length > 0);
            return (
              <>
                {hasOps ? (
                  <>
                    <MarqueeUnifiedOverlay marquee={marquee} />
                    <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 32 }}>
                      {renderSvgShape(marquee, 'hit-base', { fill: 'transparent', stroke: 'none', ...moveProps })}
                      {marquee.ops!.map((item, i) =>
                        item.op === 'add'
                          ? renderSvgShape(item.shape, `hit-op-${i}`, { fill: 'transparent', stroke: 'none', ...moveProps })
                          : null
                      )}
                    </svg>
                  </>
                ) : (
                  <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 31 }}>
                    {renderSvgShape(marquee, 'single-hit', { fill: 'rgba(56, 189, 248, 0.08)', stroke: '#0f172a', strokeWidth: px1 * 2.2, ...moveProps })}
                    {renderSvgShape(marquee, 'single-ants', { fill: 'none', stroke: '#ffffff', strokeWidth: px1 * 1.6, strokeDasharray: `${6 * px1} ${4 * px1}`, className: 'marquee-ants', style: { pointerEvents: 'none' } })}
                  </svg>
                )}
                {canMove &&
                  !(marquee.kind === 'polygon' && lassoKind === 'freehand') &&
                  handleDefs.map((hd) => (
                    <div
                      key={hd.key}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = screenToDoc(e.clientX, e.clientY);
                        setDrag({ kind: 'resizeMarquee', handle: hd.key, startDoc: pt, origMarquee: marquee });
                      }}
                      style={{
                        position: 'absolute',
                        left: hd.x - px1 * 5,
                        top: hd.y - px1 * 5,
                        width: px1 * 10,
                        height: px1 * 10,
                        background: '#ffffff',
                        border: `${px1 * 1.8}px solid #0284c7`,
                        borderRadius: px1 * 2,
                        cursor: hd.cursor,
                        pointerEvents: 'auto',
                        zIndex: 36,
                        boxSizing: 'border-box',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
                      }}
                    />
                  ))}
                {canMove &&
                  !hasOps &&
                  marquee.kind === 'polygon' &&
                  lassoKind === 'polygonal' &&
                  marquee.points.length <= 60 &&
                  marquee.points.map((p, idx) => (
                    <div
                      key={`ma-${idx}`}
                      title={tr('앵커 드래그로 영역 조절', 'Drag anchor to adjust')}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDrag({ kind: 'marqueeAnchor', index: idx });
                      }}
                      style={{
                        position: 'absolute',
                        left: p.x - px1 * 5,
                        top: p.y - px1 * 5,
                        width: px1 * 10,
                        height: px1 * 10,
                        borderRadius: '50%',
                        background: '#ffffff',
                        border: `${px1 * 1.8}px solid #f59e0b`,
                        cursor: 'move',
                        pointerEvents: 'auto',
                        zIndex: 37,
                        boxSizing: 'border-box',
                      }}
                    />
                  ))}
              </>
            );
          })()}

          {/* Active Lasso preview */}
          {drag?.kind === 'drawLasso' && drag.points.length >= 2 && (
            <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 32 }}>
              <polygon
                points={drag.points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill={
                  drag.combineOp === 'add'
                    ? 'rgba(34, 197, 94, 0.16)'
                    : drag.combineOp === 'subtract'
                      ? 'rgba(239, 68, 68, 0.16)'
                      : 'rgba(56, 189, 248, 0.14)'
                }
                stroke={drag.combineOp === 'add' ? '#22c55e' : drag.combineOp === 'subtract' ? '#ef4444' : '#38bdf8'}
                strokeWidth={px1 * 2}
                strokeDasharray={`${6 * px1} ${4 * px1}`}
              />
            </svg>
          )}

          {/* Active Freehand/Polygonal Lasso selection preview */}
          {polyLassoPoints.length > 0 && (() => {
            const isFreehand = lassoKind === 'freehand';
            const strokeColor = isFreehand ? '#38bdf8' : '#f59e0b';
            const fillColor = isFreehand ? 'rgba(56, 189, 248, 0.14)' : 'rgba(245, 158, 11, 0.14)';
            const canMoveLasso = polyLassoClosed && (activeTool === 'select' || activeTool === 'lasso' || activeTool === 'polygonalLasso');
            return (
              <>
                <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 30 }}>
                  {polyLassoClosed ? (
                    <polygon
                      points={polyLassoPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={px1 * 2}
                      strokeDasharray={`${6 * px1} ${4 * px1}`}
                      style={{
                        pointerEvents: canMoveLasso ? 'auto' : 'none',
                        cursor: canMoveLasso ? 'move' : 'default',
                      }}
                      onMouseDown={(e) => {
                        if (!canMoveLasso) return;
                        e.stopPropagation();
                        const pt = screenToDoc(e.clientX, e.clientY);
                        setDrag({ kind: 'moveLasso', startDoc: pt, origPoints: polyLassoPoints.map((p) => ({ ...p })) });
                      }}
                    />
                  ) : (
                    <polyline
                      points={(hoverDoc ? [...polyLassoPoints, hoverDoc] : polyLassoPoints).map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={px1 * 2}
                      strokeDasharray={`${6 * px1} ${4 * px1}`}
                    />
                  )}
                  {!polyLassoClosed &&
                    !isFreehand &&
                    polyLassoPoints.length >= 3 &&
                    hoverDoc &&
                    Math.hypot(hoverDoc.x - polyLassoPoints[0].x, hoverDoc.y - polyLassoPoints[0].y) <= 16 / Math.max(0.25, zoom) && (
                      <circle cx={polyLassoPoints[0].x} cy={polyLassoPoints[0].y} r={px1 * 8} fill="rgba(245,158,11,0.28)" stroke="#f59e0b" strokeWidth={px1 * 2} />
                    )}
                </svg>
                {!isFreehand &&
                  polyLassoPoints.map((p, idx) => (
                    <div
                      key={idx}
                      title={tr('앵커 드래그로 영역 조절', 'Drag anchor to adjust')}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        if (!polyLassoClosed && idx === 0 && polyLassoPoints.length >= 3) {
                          onChangeMarquee?.(
                            marquee && (e.shiftKey || e.altKey)
                              ? combineMarquee(
                                  marquee,
                                  { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) },
                                  e.shiftKey ? 'add' : 'subtract'
                                )
                              : { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) }
                          );
                          setPolyLassoPoints([]);
                          setPolyLassoClosed(false);
                          setHoverDoc(null);
                          return;
                        }
                        setDrag({ kind: 'polyLassoAnchor', index: idx });
                      }}
                      style={{
                        position: 'absolute',
                        left: p.x - px1 * 5.5,
                        top: p.y - px1 * 5.5,
                        width: px1 * 11,
                        height: px1 * 11,
                        borderRadius: '50%',
                        background: '#ffffff',
                        border: `${px1 * 2}px solid #f59e0b`,
                        cursor: 'move',
                        pointerEvents: 'auto',
                        zIndex: 35,
                        boxSizing: 'border-box',
                      }}
                    />
                  ))}
              </>
            );
          })()}

          {/* Active Pen tool Bézier path preview with editable anchors & handles */}
          {penNodes.length > 0 && (
            <>
              <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 30 }}>
                <path
                  d={penNodesToSvgPath(penNodes, penClosed, !penClosed && !penFinished && activeTool === 'pen' ? hoverDoc : null)}
                  fill={penClosed ? 'rgba(56, 189, 248, 0.12)' : 'none'}
                  stroke="#38bdf8"
                  strokeWidth={px1 * 2}
                />
                {activeTool === 'select' && penNodes.length >= 2 && (
                  <path
                    d={penNodesToSvgPath(penNodes, penClosed)}
                    fill={penClosed ? 'transparent' : 'none'}
                    stroke="transparent"
                    strokeWidth={Math.max(18 * px1, 14)}
                    style={{ pointerEvents: 'auto', cursor: 'move' }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const pt = screenToDoc(e.clientX, e.clientY);
                      pushPenHistory();
                      setDrag({ kind: 'movePenPath', startDoc: pt, origNodes: penNodes.map((n) => ({ ...n })) });
                    }}
                  />
                )}
                {!penClosed &&
                  penNodes.length >= 3 &&
                  hoverDoc &&
                  Math.hypot(hoverDoc.x - penNodes[0].x, hoverDoc.y - penNodes[0].y) <= 16 / Math.max(0.25, zoom) && (
                    <circle cx={penNodes[0].x} cy={penNodes[0].y} r={px1 * 8} fill="rgba(56,189,248,0.28)" stroke="#38bdf8" strokeWidth={px1 * 2} />
                  )}
                {penNodes.map((n, idx) => (
                  <React.Fragment key={`hl-${idx}`}>
                    {nodeHasInHandle(n) && (
                      <line x1={n.x} y1={n.y} x2={n.inX} y2={n.inY} stroke="#0ea5e9" strokeWidth={px1 * 1.4} />
                    )}
                    {nodeHasOutHandle(n) && (
                      <line x1={n.x} y1={n.y} x2={n.outX} y2={n.outY} stroke="#0ea5e9" strokeWidth={px1 * 1.4} />
                    )}
                  </React.Fragment>
                ))}
              </svg>
              {penNodes.map((n, idx) => (
                <React.Fragment key={`pn-${idx}`}>
                  {nodeHasInHandle(n) && (
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        pushPenHistory();
                        setDrag({ kind: 'penMoveHandle', index: idx, side: 'in', breakSymmetry: activeTool === 'penConvertPoint' || e.altKey });
                      }}
                      style={{
                        position: 'absolute',
                        left: n.inX - px1 * 4,
                        top: n.inY - px1 * 4,
                        width: px1 * 8,
                        height: px1 * 8,
                        borderRadius: '50%',
                        background: '#38bdf8',
                        border: `${px1 * 1.2}px solid #ffffff`,
                        cursor: 'crosshair',
                        pointerEvents: 'auto',
                        zIndex: 35,
                        boxSizing: 'border-box',
                      }}
                    />
                  )}
                  {nodeHasOutHandle(n) && (
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        pushPenHistory();
                        setDrag({ kind: 'penMoveHandle', index: idx, side: 'out', breakSymmetry: activeTool === 'penConvertPoint' || e.altKey });
                      }}
                      style={{
                        position: 'absolute',
                        left: n.outX - px1 * 4,
                        top: n.outY - px1 * 4,
                        width: px1 * 8,
                        height: px1 * 8,
                        borderRadius: '50%',
                        background: '#38bdf8',
                        border: `${px1 * 1.2}px solid #ffffff`,
                        cursor: 'crosshair',
                        pointerEvents: 'auto',
                        zIndex: 35,
                        boxSizing: 'border-box',
                      }}
                    />
                  )}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      if (e.metaKey || e.ctrlKey) {
                        pushPenHistory();
                        setDrag({ kind: 'penMoveNode', index: idx });
                        return;
                      }
                      if (activeTool === 'penDeleteAnchor') {
                        pushPenHistory();
                        setPenNodes((prev) => {
                          const next = prev.filter((_, i) => i !== idx);
                          if (next.length < 3) setPenClosed(false);
                          return next;
                        });
                        return;
                      }
                      if (activeTool === 'penConvertPoint' || (e.altKey && activeTool === 'pen')) {
                        pushPenHistory();
                        setDrag({ kind: 'penDrawHandle', index: idx, startDoc: screenToDoc(e.clientX, e.clientY) });
                        return;
                      }
                      if (!penClosed && idx === 0 && penNodes.length >= 3 && activeTool === 'pen') {
                        pushPenHistory();
                        setPenClosed(true);
                        setHoverDoc(null);
                        return;
                      }
                      // Auto-delete anchor when clicking an existing anchor with the Pen tool
                      if (activeTool === 'pen') {
                        pushPenHistory();
                        setPenNodes((prev) => {
                          const next = prev.filter((_, i) => i !== idx);
                          if (next.length < 3) setPenClosed(false);
                          return next;
                        });
                        return;
                      }
                      pushPenHistory();
                      setDrag({ kind: 'penMoveNode', index: idx });
                    }}
                    style={{
                      position: 'absolute',
                      left: n.x - px1 * (idx === 0 ? 5.5 : 4.5),
                      top: n.y - px1 * (idx === 0 ? 5.5 : 4.5),
                      width: px1 * (idx === 0 ? 11 : 9),
                      height: px1 * (idx === 0 ? 11 : 9),
                      borderRadius: n.smooth ? '50%' : px1 * 1.5,
                      background: '#ffffff',
                      border: `${px1 * 1.8}px solid #0284c7`,
                      cursor: useConvertPointCursor || useDirectSelectCursor || usePenNibCursor
                        ? 'none'
                        : activeTool === 'penDeleteAnchor'
                          ? 'not-allowed'
                          : 'move',
                      pointerEvents: 'auto',
                      zIndex: 36,
                      boxSizing: 'border-box',
                    }}
                  />
                </React.Fragment>
              ))}
            </>
          )}

          {/* Active Polyline preview */}
          {polyPoints.length > 0 && hoverDoc && (
            <svg viewBox={`0 0 ${docWidth} ${docHeight}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <polyline
                points={[...polyPoints, hoverDoc].map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#e62e2d"
                strokeWidth={px1 * 2}
                strokeDasharray={`${8 * px1} ${5 * px1}`}
              />
            </svg>
          )}

          {/* Background Image Direct Transform Box (Cmd/Ctrl held) */}
          {bgEditActive && (() => {
            const box = getBgBox();
            if (!box) return null;
            return (
              <div
                style={{
                  position: 'absolute',
                  left: box.x,
                  top: box.y,
                  width: box.w,
                  height: box.h,
                  transform: box.rot !== 0 ? `rotate(${box.rot}deg)` : undefined,
                  transformOrigin: 'center center',
                  border: `${px1 * 1.8}px dashed #38bdf8`,
                  boxShadow: `0 0 0 ${px1}px rgba(0,0,0,0.45)`,
                  pointerEvents: 'none',
                  zIndex: 35,
                }}
              >
                <div style={{ ...handleStyle('0%', '0%', 'nwse-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'nw')} />
                <div style={{ ...handleStyle('0%', '50%', 'ns-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'n')} />
                <div style={{ ...handleStyle('0%', '100%', 'nesw-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'ne')} />
                <div style={{ ...handleStyle('50%', '0%', 'ew-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'w')} />
                <div style={{ ...handleStyle('50%', '100%', 'ew-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'e')} />
                <div style={{ ...handleStyle('100%', '0%', 'nesw-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'sw')} />
                <div style={{ ...handleStyle('100%', '50%', 'ns-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 's')} />
                <div style={{ ...handleStyle('100%', '100%', 'nwse-resize', '#0284c7'), pointerEvents: 'auto' }} onMouseDown={(e) => startBgResize(e, 'se')} />
              </div>
            );
          })()}

          {/* Rubber-band Box Selection overlay */}
          {drag?.kind === 'boxSelect' && (() => {
            const x = Math.min(drag.startDoc.x, drag.curDoc.x);
            const y = Math.min(drag.startDoc.y, drag.curDoc.y);
            const w = Math.abs(drag.curDoc.x - drag.startDoc.x);
            const h = Math.abs(drag.curDoc.y - drag.startDoc.y);
            if (w < 2 && h < 2) return null;
            return (
              <div
                style={{
                  position: 'absolute',
                  left: x,
                  top: y,
                  width: w,
                  height: h,
                  border: `${px1 * 1.5}px solid #3b82f6`,
                  background: 'rgba(59, 130, 246, 0.14)',
                  pointerEvents: 'none',
                  zIndex: 45,
                  boxSizing: 'border-box',
                }}
              />
            );
          })()}

          {/* Temporary Typography Preview Floating Action */}
          {typoPreviewLayers && typoPreviewLayers.length > 0 && (() => {
            const minX = Math.min(...typoPreviewLayers.map((l) => l.x));
            const minY = Math.min(...typoPreviewLayers.map((l) => l.y));
            const maxX = Math.max(...typoPreviewLayers.map((l) => l.x + l.width));
            const maxY = Math.max(...typoPreviewLayers.map((l) => l.y + l.height));
            const inv = 1 / Math.max(zoom, 0.1);
            return (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: minX - 12,
                    top: minY - 12,
                    width: maxX - minX + 24,
                    height: maxY - minY + 24,
                    border: `${inv * 1.5}px dashed rgba(245, 158, 11, 0.85)`,
                    borderRadius: inv * 8,
                    pointerEvents: 'none',
                    zIndex: 55,
                    boxSizing: 'border-box',
                  }}
                />
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    left: (minX + maxX) / 2,
                    top: minY - inv * 20,
                    transform: `translate(-50%, -100%) scale(${inv})`,
                    transformOrigin: 'center bottom',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    zIndex: 65,
                    pointerEvents: 'auto',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{
                      padding: '6px 14px',
                      fontSize: 13,
                      fontWeight: 700,
                      borderRadius: 999,
                      boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onConfirmTypoPreview?.();
                    }}
                  >
                    {tr('타이포그래피 사용하기', 'Use Typography')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    title={tr('미리보기 취소 (Esc)', 'Cancel Preview (Esc)')}
                    style={{
                      padding: '6px 10px',
                      fontSize: 13,
                      borderRadius: 999,
                      background: 'rgba(24,24,27,0.9)',
                      color: '#FFFFFF',
                      border: '1px solid rgba(255,255,255,0.2)',
                      boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCancelTypoPreview?.();
                    }}
                  >
                    {tr('취소', 'Cancel')}
                  </button>
                </div>
              </>
            );
          })()}

          {/* Multi-Selection Outlines & Group Bounding Box */}
          {selectedIds.length > 1 && !inlineEditId && drag?.kind !== 'bgMove' && drag?.kind !== 'bgResize' && (() => {
            const selectedLayers = doc.layers.filter((l) => selectedIds.includes(l.id) && l.visible);
            if (selectedLayers.length <= 1) return null;
            const minX = Math.min(...selectedLayers.map((l) => l.x));
            const minY = Math.min(...selectedLayers.map((l) => l.y));
            const maxX = Math.max(...selectedLayers.map((l) => l.x + l.width));
            const maxY = Math.max(...selectedLayers.map((l) => l.y + l.height));
            return (
              <>
                {selectedLayers.map((l) => {
                  const r = getVisualRotation(l);
                  return (
                    <div
                      key={l.id}
                      style={{
                        position: 'absolute',
                        left: l.x,
                        top: l.y,
                        width: l.width,
                        height: l.height,
                        transform: r !== 0 ? `rotate(${r}deg)` : undefined,
                        transformOrigin: 'center center',
                        border: `${px1 * 1.5}px solid #e62e2d`,
                        pointerEvents: 'none',
                        zIndex: 20,
                        boxSizing: 'border-box',
                      }}
                    />
                  );
                })}
                <div
                  style={{
                    position: 'absolute',
                    left: minX,
                    top: minY,
                    width: Math.max(1, maxX - minX),
                    height: Math.max(1, maxY - minY),
                    border: `${px1 * 1.5}px dashed #3b82f6`,
                    pointerEvents: 'none',
                    zIndex: 21,
                    boxSizing: 'border-box',
                  }}
                />
              </>
            );
          })()}

          {/* Selected Layer Bounding Box & Handles (rotates with layer) */}
          {selectedIds.length === 1 && selectedLayer && selectedLayer.visible && !inlineEditId && drag?.kind !== 'bgMove' && drag?.kind !== 'bgResize' && (() => {
            const isLineShape =
              selectedLayer.type === 'shape' &&
              (selectedLayer.props.kind === 'line' ||
                selectedLayer.props.kind === 'arrow' ||
                selectedLayer.props.kind === 'curvedArrow') &&
              selectedLayer.props.points &&
              selectedLayer.props.points.length >= 2;

            if (isLineShape && selectedLayer.type === 'shape' && selectedLayer.props.points) {
              const p0 = selectedLayer.props.points[0];
              const p1 = selectedLayer.props.points[1];
              const epSize = 11 * px1;
              const epStyle = (p: Point): React.CSSProperties => ({
                position: 'absolute',
                left: p.x - epSize / 2,
                top: p.y - epSize / 2,
                width: epSize,
                height: epSize,
                borderRadius: '50%',
                background: '#ffffff',
                border: `${px1 * 2}px solid #e62e2d`,
                cursor: 'move',
                pointerEvents: 'auto',
                zIndex: 25,
                boxSizing: 'border-box',
              });
              return (
                <>
                  <svg
                    viewBox={`0 0 ${docWidth} ${docHeight}`}
                    style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 20 }}
                  >
                    <line
                      x1={p0.x}
                      y1={p0.y}
                      x2={p1.x}
                      y2={p1.y}
                      stroke="#e62e2d"
                      strokeWidth={px1 * 1.2}
                      strokeDasharray={`${5 * px1} ${4 * px1}`}
                      opacity={0.75}
                    />
                  </svg>
                  {!selectedLayer.locked && (
                    <>
                      <div
                        style={epStyle(p0)}
                        title="시작점 드래그 (Shift: 수평/수직/45°)"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onCommitHistory();
                          setDrag({ kind: 'lineEndpoint', layerId: selectedLayer.id, index: 0 });
                        }}
                      />
                      <div
                        style={epStyle(p1)}
                        title="끝점 드래그 (Shift: 수평/수직/45°)"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onCommitHistory();
                          setDrag({ kind: 'lineEndpoint', layerId: selectedLayer.id, index: 1 });
                        }}
                      />
                    </>
                  )}
                </>
              );
            }

            const rot = getVisualRotation(selectedLayer);
            const isCropMode = activeTool === 'crop' && selectedLayer.type === 'image';

            if (isCropMode) {
              const barLen = 30 * px1;
              const barThick = 6 * px1;
              const startCrop = (e: React.MouseEvent, edge: 'n' | 's' | 'w' | 'e') => {
                e.stopPropagation();
                if (selectedLayer.locked || selectedLayer.type !== 'image') return;
                onCommitHistory();
                setDrag({
                  kind: 'cropEdge',
                  layerId: selectedLayer.id,
                  edge,
                  startDoc: screenToDoc(e.clientX, e.clientY),
                  origBox: {
                    x: selectedLayer.x,
                    y: selectedLayer.y,
                    w: selectedLayer.width,
                    h: selectedLayer.height,
                  },
                  origCrop: { ...selectedLayer.props.crop },
                });
              };
              const barBase: React.CSSProperties = {
                position: 'absolute',
                background: '#f59e0b',
                border: `${px1 * 1.2}px solid #ffffff`,
                borderRadius: 99,
                boxShadow: `0 1px ${4 * px1}px rgba(0,0,0,0.45)`,
                pointerEvents: 'auto',
                boxSizing: 'border-box',
              };
              return (
                <div
                  style={{
                    position: 'absolute',
                    left: selectedLayer.x,
                    top: selectedLayer.y,
                    width: selectedLayer.width,
                    height: selectedLayer.height,
                    transform: rot !== 0 ? `rotate(${rot}deg)` : undefined,
                    transformOrigin: 'center center',
                    border: `${px1 * 2}px dashed #f59e0b`,
                    pointerEvents: 'none',
                    zIndex: 25,
                  }}
                >
                  {!selectedLayer.locked && (
                    <>
                      <div
                        style={{ ...barBase, left: '50%', top: -barThick / 2, width: barLen, height: barThick, marginLeft: -barLen / 2, cursor: 'ns-resize' }}
                        title={tr('위쪽 자르기', 'Crop Top')}
                        onMouseDown={(e) => startCrop(e, 'n')}
                      />
                      <div
                        style={{ ...barBase, left: '50%', bottom: -barThick / 2, width: barLen, height: barThick, marginLeft: -barLen / 2, cursor: 'ns-resize' }}
                        title={tr('아래쪽 자르기', 'Crop Bottom')}
                        onMouseDown={(e) => startCrop(e, 's')}
                      />
                      <div
                        style={{ ...barBase, top: '50%', left: -barThick / 2, width: barThick, height: barLen, marginTop: -barLen / 2, cursor: 'ew-resize' }}
                        title={tr('왼쪽 자르기', 'Crop Left')}
                        onMouseDown={(e) => startCrop(e, 'w')}
                      />
                      <div
                        style={{ ...barBase, top: '50%', right: -barThick / 2, width: barThick, height: barLen, marginTop: -barLen / 2, cursor: 'ew-resize' }}
                        title={tr('오른쪽 자르기', 'Crop Right')}
                        onMouseDown={(e) => startCrop(e, 'e')}
                      />
                    </>
                  )}
                </div>
              );
            }

            const isTextLayer = selectedLayer.type === 'text';
            const textDistort = isTextLayer ? selectedLayer.props.distort : null;
            const distorted = isTextLayer && isTextDistorted(textDistort);
            const distortCornersLocal = distorted
              ? getTextDistortedCornersLocal(selectedLayer.width, selectedLayer.height, textDistort)
              : null;
            const cornerToPct = (p: Point) => ({
              left: `${((p.x + selectedLayer.width / 2) / Math.max(1, selectedLayer.width)) * 100}%`,
              top: `${((p.y + selectedLayer.height / 2) / Math.max(1, selectedLayer.height)) * 100}%`,
            });
            const cornerTitle = isTextLayer
              ? tr('드래그: 크기 조절 / Cmd(Ctrl)+드래그: 자유 조절', 'Drag: resize / Cmd(Ctrl)+Drag: free distort')
              : undefined;
            const edgeSkewTitle = isTextLayer
              ? tr('드래그: 크기 조절 / Cmd(Ctrl)+좌우 드래그: 기울기 조절', 'Drag: resize / Cmd(Ctrl)+Drag L/R: skew')
              : undefined;
            const overlayZ = isTextLayer && (bgModDown || drag?.kind === 'distort') ? 40 : 20;

            return (
              <div
                style={{
                  position: 'absolute',
                  left: selectedLayer.x,
                  top: selectedLayer.y,
                  width: selectedLayer.width,
                  height: selectedLayer.height,
                  transform: rot !== 0 ? `rotate(${rot}deg)` : undefined,
                  transformOrigin: 'center center',
                  border: distorted ? 'none' : `${px1 * 1.5}px solid #e62e2d`,
                  pointerEvents: 'none',
                  zIndex: overlayZ,
                }}
              >
                {distortCornersLocal && (
                  <svg
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      overflow: 'visible',
                      pointerEvents: 'none',
                    }}
                  >
                    <polygon
                      points={[
                        distortCornersLocal.nw,
                        distortCornersLocal.ne,
                        distortCornersLocal.se,
                        distortCornersLocal.sw,
                      ]
                        .map((p) => `${p.x + selectedLayer.width / 2},${p.y + selectedLayer.height / 2}`)
                        .join(' ')}
                      fill="none"
                      stroke="#e62e2d"
                      strokeWidth={px1 * 1.5}
                    />
                  </svg>
                )}
                {!selectedLayer.locked && (
                  <>
                    {(selectedLayer.type === 'shape' || selectedLayer.type === 'text') && (() => {
                      const zoneSize = Math.max(22, 28 / Math.max(0.4, zoom));
                      const offset = Math.max(12, 16 / Math.max(0.4, zoom));
                      const rotZoneBase: React.CSSProperties = {
                        position: 'absolute',
                        width: zoneSize,
                        height: zoneSize,
                        transform: 'translate(-50%, -50%)',
                        cursor: 'none',
                        pointerEvents: 'auto',
                        zIndex: 22,
                      };
                      const corners: { key: string; top: string; left: string; mt: number; ml: number }[] = distortCornersLocal
                        ? (['nw', 'ne', 'se', 'sw'] as const).map((key) => {
                            const p = distortCornersLocal[key];
                            const pct = cornerToPct(p);
                            const len = Math.hypot(p.x, p.y) || 1;
                            const dist = offset * Math.SQRT2;
                            return {
                              key,
                              top: pct.top,
                              left: pct.left,
                              mt: (p.y / len) * dist,
                              ml: (p.x / len) * dist,
                            };
                          })
                        : [
                            { key: 'nw', top: '0%', left: '0%', mt: -offset, ml: -offset },
                            { key: 'ne', top: '0%', left: '100%', mt: -offset, ml: offset },
                            { key: 'se', top: '100%', left: '100%', mt: offset, ml: offset },
                            { key: 'sw', top: '100%', left: '0%', mt: offset, ml: -offset },
                          ];
                      return corners.map((c) => (
                        <div
                          key={`rot-${c.key}`}
                          style={{
                            ...rotZoneBase,
                            top: c.top,
                            left: c.left,
                            marginTop: c.mt,
                            marginLeft: c.ml,
                          }}
                          title={tr('드래그해 회전 (Shift: 45° 단위)', 'Drag to rotate (Shift: 45° snap)')}
                          onMouseEnter={() => setHoverRotate(true)}
                          onMouseLeave={() => setHoverRotate(false)}
                          onMouseDown={startRotate}
                        />
                      ));
                    })()}
                    {distortCornersLocal ? (() => {
                      const nw = cornerToPct(distortCornersLocal.nw);
                      const ne = cornerToPct(distortCornersLocal.ne);
                      const se = cornerToPct(distortCornersLocal.se);
                      const sw = cornerToPct(distortCornersLocal.sw);
                      const mid = (a: Point, b: Point) => cornerToPct({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
                      const n = mid(distortCornersLocal.nw, distortCornersLocal.ne);
                      const s = mid(distortCornersLocal.sw, distortCornersLocal.se);
                      const w = mid(distortCornersLocal.nw, distortCornersLocal.sw);
                      const e = mid(distortCornersLocal.ne, distortCornersLocal.se);
                      return (
                        <>
                          <div style={{ ...handleStyle(nw.top, nw.left, bgModDown ? 'move' : 'nwse-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(ev) => startResize(ev, 'nw')} />
                          <div style={{ ...handleStyle(n.top, n.left, bgModDown ? 'ew-resize' : 'ns-resize'), pointerEvents: 'auto' }} title={edgeSkewTitle} onMouseDown={(ev) => startResize(ev, 'n')} />
                          <div style={{ ...handleStyle(ne.top, ne.left, bgModDown ? 'move' : 'nesw-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(ev) => startResize(ev, 'ne')} />
                          <div style={{ ...handleStyle(w.top, w.left, 'ew-resize'), pointerEvents: 'auto' }} title={isTextLayer ? tr('드래그: 텍스트 폭 조절 (자동 줄바꿈)', 'Drag: resize text width (auto wrap)') : undefined} onMouseDown={(ev) => startResize(ev, 'w')} />
                          <div style={{ ...handleStyle(e.top, e.left, 'ew-resize'), pointerEvents: 'auto' }} title={isTextLayer ? tr('드래그: 텍스트 폭 조절 (자동 줄바꿈)', 'Drag: resize text width (auto wrap)') : undefined} onMouseDown={(ev) => startResize(ev, 'e')} />
                          <div style={{ ...handleStyle(sw.top, sw.left, bgModDown ? 'move' : 'nesw-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(ev) => startResize(ev, 'sw')} />
                          <div style={{ ...handleStyle(s.top, s.left, bgModDown ? 'ew-resize' : 'ns-resize'), pointerEvents: 'auto' }} title={edgeSkewTitle} onMouseDown={(ev) => startResize(ev, 's')} />
                          <div style={{ ...handleStyle(se.top, se.left, bgModDown ? 'move' : 'nwse-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(ev) => startResize(ev, 'se')} />
                        </>
                      );
                    })() : (
                      <>
                        <div style={{ ...handleStyle('0%', '0%', isTextLayer && bgModDown ? 'move' : 'nwse-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(e) => startResize(e, 'nw')} />
                        <div style={{ ...handleStyle('0%', '50%', isTextLayer && bgModDown ? 'ew-resize' : 'ns-resize'), pointerEvents: 'auto' }} title={edgeSkewTitle} onMouseDown={(e) => startResize(e, 'n')} />
                        <div style={{ ...handleStyle('0%', '100%', isTextLayer && bgModDown ? 'move' : 'nesw-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(e) => startResize(e, 'ne')} />
                        <div style={{ ...handleStyle('50%', '0%', 'ew-resize'), pointerEvents: 'auto' }} title={isTextLayer ? tr('드래그: 텍스트 폭 조절 (자동 줄바꿈)', 'Drag: resize text width (auto wrap)') : undefined} onMouseDown={(e) => startResize(e, 'w')} />
                        <div style={{ ...handleStyle('50%', '100%', 'ew-resize'), pointerEvents: 'auto' }} title={isTextLayer ? tr('드래그: 텍스트 폭 조절 (자동 줄바꿈)', 'Drag: resize text width (auto wrap)') : undefined} onMouseDown={(e) => startResize(e, 'e')} />
                        <div style={{ ...handleStyle('100%', '0%', isTextLayer && bgModDown ? 'move' : 'nesw-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(e) => startResize(e, 'sw')} />
                        <div style={{ ...handleStyle('100%', '50%', isTextLayer && bgModDown ? 'ew-resize' : 'ns-resize'), pointerEvents: 'auto' }} title={edgeSkewTitle} onMouseDown={(e) => startResize(e, 's')} />
                        <div style={{ ...handleStyle('100%', '100%', isTextLayer && bgModDown ? 'move' : 'nwse-resize'), pointerEvents: 'auto' }} title={cornerTitle} onMouseDown={(e) => startResize(e, 'se')} />
                      </>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {/* Radial Gradient Center Handle (circle with crosshair) */}
          {radialCenterEdit &&
            selectedLayer &&
            !selectedLayer.locked &&
            selectedLayer.id === radialCenterEdit.layerId &&
            (() => {
              const grad =
                selectedLayer.type === 'shape'
                  ? radialCenterEdit.target === 'fill'
                    ? selectedLayer.props.fillGradient
                    : selectedLayer.props.strokeGradient
                  : selectedLayer.type === 'text'
                    ? radialCenterEdit.target === 'fill'
                      ? selectedLayer.props.style.fillGradient
                      : radialCenterEdit.target === 'stroke'
                        ? selectedLayer.props.style.strokeGradient
                        : radialCenterEdit.target === 'stroke-1'
                          ? selectedLayer.props.style.extraStrokes?.[0]?.gradient
                          : selectedLayer.props.style.extraStrokes?.[1]?.gradient
                    : undefined;
              if (!grad?.enabled || grad.type !== 'radial') return null;

              let cx = selectedLayer.x + selectedLayer.width / 2;
              let cy = selectedLayer.y + selectedLayer.height / 2;
              let rot = selectedLayer.rotation || 0;
              let bounds = {
                x: -selectedLayer.width / 2,
                y: -selectedLayer.height / 2,
                w: Math.max(1, selectedLayer.width),
                h: Math.max(1, selectedLayer.height),
              };

              if (
                selectedLayer.type === 'shape' &&
                (selectedLayer.props.kind === 'line' ||
                  selectedLayer.props.kind === 'polyline' ||
                  selectedLayer.props.kind === 'arrow' ||
                  selectedLayer.props.kind === 'curvedArrow' ||
                  selectedLayer.props.kind === 'brush')
              ) {
                const pts = selectedLayer.props.points ?? [];
                const allPts =
                  selectedLayer.props.kind === 'curvedArrow' && selectedLayer.props.curveControl
                    ? [...pts, selectedLayer.props.curveControl]
                    : pts;
                if (allPts.length > 0) {
                  let minX = Infinity,
                    maxX = -Infinity,
                    minY = Infinity,
                    maxY = -Infinity;
                  for (const p of allPts) {
                    if (p.x < minX) minX = p.x;
                    if (p.x > maxX) maxX = p.x;
                    if (p.y < minY) minY = p.y;
                    if (p.y > maxY) maxY = p.y;
                  }
                  cx = 0;
                  cy = 0;
                  rot = 0;
                  bounds = {
                    x: minX,
                    y: minY,
                    w: Math.max(1, maxX - minX),
                    h: Math.max(1, maxY - minY),
                  };
                }
              }

              const localX = bounds.x + bounds.w * (grad.centerX ?? 0.5);
              const localY = bounds.y + bounds.h * (grad.centerY ?? 0.5);
              const rad = (rot * Math.PI) / 180;
              const docX = cx + localX * Math.cos(rad) - localY * Math.sin(rad);
              const docY = cy + localX * Math.sin(rad) + localY * Math.cos(rad);
              const handlePx = Math.max(24, 30 / Math.max(0.35, zoom));

              return (
                <div
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onCommitHistory();
                    setDrag({
                      kind: 'radialCenter',
                      layerId: selectedLayer.id,
                      target: radialCenterEdit.target,
                      bounds,
                      cx,
                      cy,
                      rot,
                    });
                  }}
                  title={tr('드래그해 원형 그라데이션 중심점 이동', 'Drag to move radial gradient center')}
                  style={{
                    position: 'absolute',
                    left: docX,
                    top: docY,
                    width: handlePx,
                    height: handlePx,
                    transform: 'translate(-50%, -50%)',
                    cursor: drag?.kind === 'radialCenter' ? 'grabbing' : 'move',
                    pointerEvents: 'auto',
                    zIndex: 45,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg
                    width={handlePx}
                    height={handlePx}
                    viewBox="0 0 28 28"
                    fill="none"
                    style={{ display: 'block', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.65))' }}
                  >
                    <circle cx="14" cy="14" r="10.5" stroke="#0f172a" strokeWidth="3.5" fill="rgba(255,255,255,0.16)" />
                    <circle cx="14" cy="14" r="10.5" stroke="#ffffff" strokeWidth="1.8" />
                    <line x1="14" y1="6.5" x2="14" y2="21.5" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
                    <line x1="6.5" y1="14" x2="21.5" y2="14" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
                    <line x1="14" y1="6.5" x2="14" y2="21.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
                    <line x1="6.5" y1="14" x2="21.5" y2="14" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="14" cy="14" r="2.2" fill="#e62e2d" stroke="#ffffff" strokeWidth="0.9" />
                  </svg>
                </div>
              );
            })()}

          {/* Rainbow Gradient On-Canvas Stop Handles */}
          {rainbowStopsEdit &&
            selectedLayer &&
            !selectedLayer.locked &&
            selectedLayer.id === rainbowStopsEdit.layerId &&
            (() => {
              const grad =
                selectedLayer.type === 'shape'
                  ? rainbowStopsEdit.target === 'fill'
                    ? selectedLayer.props.fillGradient
                    : selectedLayer.props.strokeGradient
                  : selectedLayer.type === 'text'
                    ? rainbowStopsEdit.target === 'fill'
                      ? selectedLayer.props.style.fillGradient
                      : rainbowStopsEdit.target === 'stroke'
                        ? selectedLayer.props.style.strokeGradient
                        : rainbowStopsEdit.target === 'stroke-1'
                          ? selectedLayer.props.style.extraStrokes?.[0]?.gradient
                          : selectedLayer.props.style.extraStrokes?.[1]?.gradient
                    : undefined;
              if (!grad?.enabled || grad.type !== 'rainbow' || !grad.stops?.length) return null;

              let cx = selectedLayer.x + selectedLayer.width / 2;
              let cy = selectedLayer.y + selectedLayer.height / 2;
              let rot = selectedLayer.rotation || 0;
              let bounds = {
                x: -selectedLayer.width / 2,
                y: -selectedLayer.height / 2,
                w: Math.max(1, selectedLayer.width),
                h: Math.max(1, selectedLayer.height),
              };

              if (
                selectedLayer.type === 'shape' &&
                (selectedLayer.props.kind === 'line' ||
                  selectedLayer.props.kind === 'polyline' ||
                  selectedLayer.props.kind === 'arrow' ||
                  selectedLayer.props.kind === 'curvedArrow' ||
                  selectedLayer.props.kind === 'brush')
              ) {
                const pts = selectedLayer.props.points ?? [];
                const allPts =
                  selectedLayer.props.kind === 'curvedArrow' && selectedLayer.props.curveControl
                    ? [...pts, selectedLayer.props.curveControl]
                    : pts;
                if (allPts.length > 0) {
                  let minX = Infinity,
                    maxX = -Infinity,
                    minY = Infinity,
                    maxY = -Infinity;
                  for (const p of allPts) {
                    if (p.x < minX) minX = p.x;
                    if (p.x > maxX) maxX = p.x;
                    if (p.y < minY) minY = p.y;
                    if (p.y > maxY) maxY = p.y;
                  }
                  cx = 0;
                  cy = 0;
                  rot = 0;
                  bounds = {
                    x: minX,
                    y: minY,
                    w: Math.max(1, maxX - minX),
                    h: Math.max(1, maxY - minY),
                  };
                }
              }

              const { x0, y0, x1, y1, nx, ny, perpHalf } = computeLinearGradientEndpoints(grad.angle ?? 90, bounds);
              const rad = (rot * Math.PI) / 180;
              const cos = Math.cos(rad);
              const sin = Math.sin(rad);
              const toDoc = (lx: number, ly: number) => ({
                x: cx + lx * cos - ly * sin,
                y: cy + lx * sin + ly * cos,
              });
              const handlePx = Math.max(18, 22 / Math.max(0.35, zoom));

              const stopDocPoints = grad.stops.map((stop, idx) => {
                const t = clamp((stop.position ?? 0) / 100, 0, 1);
                const off = stop.offset ?? 0;
                const lx = x0 + (x1 - x0) * t + nx * (off * perpHalf);
                const ly = y0 + (y1 - y0) * t + ny * (off * perpHalf);
                return { stop, idx, dp: toDoc(lx, ly) };
              });
              const sortedCurvePts = [...stopDocPoints]
                .sort((a, b) => (a.stop.position ?? 0) - (b.stop.position ?? 0))
                .map((item) => item.dp);
              const curvePathD = buildCatmullRomSvgPath(sortedCurvePts);

              return (
                <>
                  <svg
                    width={docWidth}
                    height={docHeight}
                    viewBox={`0 0 ${docWidth} ${docHeight}`}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      overflow: 'visible',
                      pointerEvents: 'none',
                      zIndex: 44,
                    }}
                  >
                    <path
                      d={curvePathD}
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth={px1 * 3.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={curvePathD}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={px1 * 1.8}
                      strokeDasharray={`${px1 * 6} ${px1 * 4}`}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {stopDocPoints.map(({ stop, idx, dp }) => {
                    const isDraggingThis = drag?.kind === 'rainbowStop' && drag.stopId === stop.id;
                    return (
                      <div
                        key={`rb-stop-${stop.id}`}
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onCommitHistory();
                          setDrag({
                            kind: 'rainbowStop',
                            layerId: selectedLayer.id,
                            target: rainbowStopsEdit.target,
                            stopId: stop.id,
                            x0,
                            y0,
                            x1,
                            y1,
                            nx,
                            ny,
                            perpHalf,
                            cx,
                            cy,
                            rot,
                          });
                        }}
                        title={tr(
                          `색상 #${idx + 1} (${Math.round(stop.position ?? 0)}%) - 좌우/상하 드래그해 간격·곡선 조절`,
                          `Stop #${idx + 1} (${Math.round(stop.position ?? 0)}%) - Drag to adjust position & curve`
                        )}
                        style={{
                          position: 'absolute',
                          left: dp.x,
                          top: dp.y,
                          width: handlePx,
                          height: handlePx,
                          transform: 'translate(-50%, -50%)',
                          borderRadius: '50%',
                          background: stop.color,
                          border: `${px1 * 2.4}px solid #ffffff`,
                          boxShadow: `0 0 0 ${px1 * 1.4}px #0f172a, 0 ${px1 * 2}px ${px1 * 6}px rgba(0,0,0,0.55)`,
                          cursor: isDraggingThis ? 'grabbing' : 'grab',
                          pointerEvents: 'auto',
                          zIndex: isDraggingThis ? 47 : 46,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: Math.max(10, 11 / Math.max(0.45, zoom)),
                          fontWeight: 700,
                          color: '#ffffff',
                          textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                          userSelect: 'none',
                        }}
                      >
                        {idx + 1}
                      </div>
                    );
                  })}
                </>
              );
            })()}

          {/* Triangle / Star / Arc Ellipse Draggable Center Point Handle (for distortion) */}
          {selectedLayer &&
            selectedLayer.type === 'shape' &&
            !selectedLayer.locked &&
            (selectedLayer.props.kind === 'triangle' ||
              selectedLayer.props.kind === 'star' ||
              (selectedLayer.props.kind === 'ellipse' &&
                ((selectedLayer.props.arcSweepAngle ?? 360) < 359.99 ||
                  (selectedLayer.props.arcInnerRatio ?? 0) > 0.001))) && (() => {
              const cx = selectedLayer.x + selectedLayer.width / 2;
              const cy = selectedLayer.y + selectedLayer.height / 2;
              const ir = selectedLayer.props.kind === 'ellipse' ? (selectedLayer.props.arcInnerRatio ?? 0) : 0;
              const factor = ir > 0.001 ? 1 - ir : 1;
              const lx = (selectedLayer.props.centerOffsetX ?? 0) * (selectedLayer.width / 2) * factor;
              const ly = (selectedLayer.props.centerOffsetY ?? 0) * (selectedLayer.height / 2) * factor;
              const rad = (selectedLayer.rotation * Math.PI) / 180;
              const hx = cx + lx * Math.cos(rad) - ly * Math.sin(rad);
              const hy = cy + lx * Math.sin(rad) + ly * Math.cos(rad);
              const handleSize = Math.max(12, 16 / Math.max(0.4, zoom));
              return (
                <div
                  title={tr('드래그: 중심점 이동 (왜곡) · 더블클릭: 초기화', 'Drag: move center (distort) · Double-click: reset')}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onCommitHistory();
                    setDrag({ kind: 'shapeCenter', layerId: selectedLayer.id });
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onCommitHistory();
                    onUpdateLayer(selectedLayer.id, {
                      props: { ...selectedLayer.props, centerOffsetX: 0, centerOffsetY: 0 },
                    }, true);
                  }}
                  style={{
                    position: 'absolute',
                    left: hx,
                    top: hy,
                    width: handleSize,
                    height: handleSize,
                    transform: 'translate(-50%, -50%) rotate(45deg)',
                    borderRadius: 2,
                    background: '#38bdf8',
                    border: `${px1 * 1.6}px solid #0f172a`,
                    boxShadow: '0 0 0 1px rgba(255,255,255,0.85), 0 2px 6px rgba(0,0,0,0.45)',
                    cursor: 'move',
                    zIndex: 35,
                  }}
                />
              );
            })()}

          {/* Curved Arrow Control Handle */}
          {selectedLayer &&
            selectedLayer.type === 'shape' &&
            selectedLayer.props.kind === 'curvedArrow' &&
            selectedLayer.props.points &&
            selectedLayer.props.points.length >= 2 && (
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  onCommitHistory();
                  setDrag({ kind: 'curveCtrl', layerId: selectedLayer.id });
                }}
                style={{
                  position: 'absolute',
                  left:
                    selectedLayer.props.curveControl?.x ??
                    (selectedLayer.props.points[0].x + selectedLayer.props.points[1].x) / 2,
                  top:
                    selectedLayer.props.curveControl?.y ??
                    (selectedLayer.props.points[0].y + selectedLayer.props.points[1].y) / 2 - 120,
                  width: Math.max(12, 16 / Math.max(0.4, zoom)),
                  height: Math.max(12, 16 / Math.max(0.4, zoom)),
                  transform: 'translate(-50%, -50%)',
                  borderRadius: '50%',
                  background: '#ffd400',
                  border: `${px1 * 1.5}px solid #111`,
                  cursor: 'move',
                  zIndex: 30,
                }}
                title={tr('드래그하여 곡선 곡률 조절', 'Drag to adjust curve')}
              />
            )}

          {/* Inline text editor */}
          {inlineEditId && (() => {
            const l = doc.layers.find((x) => x.id === inlineEditId);
            if (!l || l.type !== 'text') return null;
            const { padX, padY } = getTextBoxPadding(l.props.style);
            return (
              <textarea
                key={l.id}
                autoFocus
                ref={(el) => {
                  if (el && inlineEditSelectAllRef.current) {
                    inlineEditSelectAllRef.current = false;
                    el.focus({ preventScroll: true });
                    el.select();
                  }
                }}
                value={l.props.text}
                onMouseDown={(e) => e.stopPropagation()}
                onPaste={() => {
                  inlinePasteRef.current = true;
                }}
                onChange={(e) => {
                  const nextText = e.target.value;
                  const isPaste = inlinePasteRef.current;
                  inlinePasteRef.current = false;
                  if (!inlineEditDirtyRef.current) {
                    onCommitHistory();
                    inlineEditDirtyRef.current = true;
                  }
                  const bounds = computeAutoTextBounds(l, nextText, l.props.style, {
                    shrinkWidth: true,
                    clampToCanvas: true,
                    isPaste,
                  });
                  onUpdateLayer(
                    l.id,
                    {
                      x: bounds.x,
                      y: bounds.y,
                      width: bounds.width,
                      height: bounds.height,
                      props: {
                        ...l.props,
                        text: nextText,
                        ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}),
                      },
                    },
                    false
                  );
                }}
                onBlur={() => {
                  inlineEditOrigRef.current = null;
                  inlineEditDirtyRef.current = false;
                  setInlineEditId(null);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    if (inlineEditOrigRef.current && inlineEditDirtyRef.current) {
                      const orig = inlineEditOrigRef.current;
                      onUpdateLayer(
                        l.id,
                        { x: orig.x, y: orig.y, width: orig.width, height: orig.height, props: orig.props },
                        false
                      );
                    }
                    inlineEditOrigRef.current = null;
                    inlineEditDirtyRef.current = false;
                    setInlineEditId(null);
                  } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
                style={{
                  position: 'absolute',
                  left: l.x,
                  top: l.y,
                  width: l.width,
                  height: l.height,
                  transform: l.rotation ? `rotate(${l.rotation}deg)` : undefined,
                  transformOrigin: 'center center',
                  background: 'rgba(0,0,0,0.32)',
                  color: l.props.style.color || '#ffffff',
                  border: `${px1 * 1.5}px solid #e62e2d`,
                  fontFamily: `"${l.props.style.fontFamily}", "Noto Sans KR", sans-serif`,
                  fontSize: l.props.style.fontSize,
                  fontWeight: l.props.style.fontWeight,
                  fontStyle: l.props.style.italic ? 'italic' : 'normal',
                  lineHeight: l.props.style.lineHeight || 1.2,
                  letterSpacing: `${l.props.style.letterSpacing}px`,
                  textAlign: l.props.style.align,
                  textAlignLast: l.props.style.align === 'justify' ? 'justify' : undefined,
                  whiteSpace: l.props.autoWrap ? 'pre-wrap' : 'pre',
                  overflowWrap: l.props.autoWrap ? 'break-word' : undefined,
                  overflow: 'hidden',
                  boxSizing: 'border-box',
                  padding: `${padY / 2}px ${padX / 2}px`,
                  resize: 'none',
                  outline: 'none',
                  zIndex: 40,
                }}
              />
            );
          })()}
        </div>

        {/* Floating Apply/Cancel bar after closing a Polygonal Lasso */}
        {polyLassoClosed && polyLassoPoints.length >= 3 && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 18,
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 10px',
              borderRadius: 10,
              background: 'rgba(18, 20, 26, 0.9)',
              border: '1px solid rgba(255,255,255,0.18)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 65,
            }}
          >
            <span style={{ fontSize: 12.5, color: '#e2e8f0', fontWeight: 500 }}>
              {lassoKind === 'freehand'
                ? tr('선택 도구로 영역을 이동한 뒤 적용하세요', 'Move the selection with Select tool, then apply')
                : tr('영역·앵커를 드래그해 조절 후 적용하세요', 'Drag area or anchors to adjust, then apply')}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPolyLassoPoints([]);
                setPolyLassoClosed(false);
              }}
            >
              {tr('취소', 'Cancel')}
            </button>
            {marquee && (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ color: '#4ade80' }}
                  onClick={() => {
                    onChangeMarquee?.(combineMarquee(marquee, { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) }, 'add'));
                    setPolyLassoPoints([]);
                    setPolyLassoClosed(false);
                    setHoverDoc(null);
                  }}
                >
                  {tr('+ 더하기', '+ Add')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ color: '#f87171' }}
                  onClick={() => {
                    onChangeMarquee?.(combineMarquee(marquee, { kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) }, 'subtract'));
                    setPolyLassoPoints([]);
                    setPolyLassoClosed(false);
                    setHoverDoc(null);
                  }}
                >
                  {tr('− 빼기', '− Sub')}
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onChangeMarquee?.({ kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) });
                setPolyLassoPoints([]);
                setPolyLassoClosed(false);
                setHoverDoc(null);
              }}
            >
              {tr('완료 (Enter)', 'Done (Enter)')}
            </button>
          </div>
        )}

        {/* Floating Rotate arrow cursor overlay when hovering/dragging shape rotation corners */}
        {useRotateCursor && pointerScreen && (
          <svg
            width={22}
            height={22}
            viewBox="0 0 24 24"
            fill="none"
            style={{
              position: 'fixed',
              left: pointerScreen.x,
              top: pointerScreen.y,
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              zIndex: 965,
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.55))',
            }}
          >
            <path
              d="M4.5 12a7.5 7.5 0 0 1 13.1-5L19.5 9M19.5 4.5V9H15M19.5 12a7.5 7.5 0 0 1-13.1 5L4.5 15M4.5 19.5V15H9"
              stroke="#0f172a"
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M4.5 12a7.5 7.5 0 0 1 13.1-5L19.5 9M19.5 4.5V9H15M19.5 12a7.5 7.5 0 0 1-13.1 5L4.5 15M4.5 19.5V15H9"
              stroke="#ffffff"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Floating ghost preview when placing a clipart */}
        {pendingClipart && pointerScreen && !spaceDown && !bgEditActive && (() => {
          const previewSize = Math.max(32, 220 * zoom);
          return (
            <img
              src={pendingClipart.src}
              alt=""
              style={{
                position: 'fixed',
                left: pointerScreen.x,
                top: pointerScreen.y,
                width: previewSize,
                height: previewSize,
                objectFit: 'contain',
                transform: 'translate(-50%, -50%)',
                opacity: 0.72,
                filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.45))',
                pointerEvents: 'none',
                zIndex: 960,
              }}
            />
          );
        })()}

        {/* Floating ghost preview when placing an arrow stamp */}
        {pendingStampId && pointerScreen && !spaceDown && !bgEditActive && (() => {
          const def = getArrowStampDef(pendingStampId);
          const previewSize = Math.max(24, 180 * 0.9 * zoom);
          return (
            <svg
              viewBox="0 0 24 24"
              width={previewSize}
              height={previewSize}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                position: 'fixed',
                left: pointerScreen.x,
                top: pointerScreen.y,
                transform: 'translate(-50%, -50%)',
                opacity: 0.72,
                filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.55))',
                pointerEvents: 'none',
                zIndex: 960,
              }}
            >
              {def.circle && <circle cx={def.circle.cx} cy={def.circle.cy} r={def.circle.r} />}
              {def.rect && (
                <rect
                  x={def.rect.x}
                  y={def.rect.y}
                  width={def.rect.width}
                  height={def.rect.height}
                  rx={def.rect.rx}
                />
              )}
              {def.paths.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </svg>
          );
        })()}

        {/* Floating Brush circular cursor scaled to brushSize * zoom */}
        {useBrushCursor && pointerScreen && (() => {
          const diameter = Math.max(4, Math.max(1, brushSize) * zoom);
          const c = parseColor(brushColor);
          const isSmall = diameter < 10;
          return (
            <div
              style={{
                position: 'fixed',
                left: pointerScreen.x,
                top: pointerScreen.y,
                width: diameter,
                height: diameter,
                transform: 'translate(-50%, -50%)',
                borderRadius: '50%',
                border: isSmall ? '1px solid rgba(255, 255, 255, 0.95)' : '1.5px solid rgba(255, 255, 255, 0.95)',
                boxShadow: isSmall
                  ? '0 0 0 1px rgba(0, 0, 0, 0.75)'
                  : '0 0 0 1px rgba(0, 0, 0, 0.75), inset 0 0 0 1px rgba(0, 0, 0, 0.35)',
                background: `rgba(${c.r}, ${c.g}, ${c.b}, 0.16)`,
                boxSizing: 'border-box',
                pointerEvents: 'none',
                zIndex: 960,
              }}
            />
          );
        })()}

        {/* Floating Pen nib cursor overlay for all Pen tools — immune to WKWebView SVG cursor bugs */}
        {usePenNibCursor && pointerScreen && (
          <svg
            width={28}
            height={28}
            viewBox="0 0 28 28"
            style={{
              position: 'fixed',
              left: pointerScreen.x - 2,
              top: pointerScreen.y - 2,
              pointerEvents: 'none',
              zIndex: 960,
              overflow: 'visible',
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.45))',
            }}
          >
            {/* Pen nib tip anchored at (2, 2) */}
            <path
              d="M2 2 L14 6 L20 14 L14 20 L6 14 Z"
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            <line x1={2} y1={2} x2={11} y2={11} stroke="#ffffff" strokeWidth={1.2} />
            <circle cx={12} cy={12} r={2} fill="#ffffff" />
            <rect
              x={15}
              y={15}
              width={6}
              height={3.2}
              rx={0.6}
              transform="rotate(45 18 16.6)"
              fill="#0f172a"
              stroke="#ffffff"
              strokeWidth={1.2}
            />
            {activeTool === 'penAddAnchor' && (
              <g transform="translate(18, 2)">
                <circle cx={4} cy={4} r={5} fill="#16a34a" stroke="#ffffff" strokeWidth={1.2} />
                <path d="M4 1.6 V6.4 M1.6 4 H6.4" stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
              </g>
            )}
            {activeTool === 'penDeleteAnchor' && (
              <g transform="translate(18, 2)">
                <circle cx={4} cy={4} r={5} fill="#dc2626" stroke="#ffffff" strokeWidth={1.2} />
                <path d="M1.6 4 H6.4" stroke="#ffffff" strokeWidth={1.5} strokeLinecap="round" />
              </g>
            )}
          </svg>
        )}

        {/* Floating Direct Select Tool (white arrow) cursor overlay for Pen + Cmd/Ctrl */}
        {useDirectSelectCursor && pointerScreen && (
          <svg
            width={24}
            height={24}
            viewBox="0 0 24 24"
            style={{
              position: 'fixed',
              left: pointerScreen.x - 4,
              top: pointerScreen.y - 2,
              pointerEvents: 'none',
              zIndex: 960,
              overflow: 'visible',
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.45))',
            }}
          >
            <path
              d="M4 2 L4 19 L8.6 14.8 L12.2 21.2 L14.8 19.8 L11.2 13.5 L17.2 13.5 Z"
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Floating Convert Point Tool (∧) cursor overlay — immune to WKWebView SVG cursor bugs */}
        {useConvertPointCursor && pointerScreen && (
          <svg
            width={24}
            height={24}
            viewBox="0 0 24 24"
            style={{
              position: 'fixed',
              left: pointerScreen.x - 10,
              top: pointerScreen.y - 4,
              pointerEvents: 'none',
              zIndex: 960,
              overflow: 'visible',
            }}
          >
            <path
              d="M5 20 L10 4 L18 19"
              fill="none"
              stroke="#ffffff"
              strokeWidth={4.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M5 20 L10 4 L18 19"
              fill="none"
              stroke="#0f172a"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Floating + / - badge next to cursor during Lasso add/subtract */}
        {pointerScreen &&
          (activeTool === 'lasso' || activeTool === 'polygonalLasso') &&
          (() => {
            const hasBase = Boolean(marquee) || (polyLassoClosed && polyLassoPoints.length >= 3);
            const activeOp: MarqueeCombineOp | undefined =
              drag?.kind === 'drawLasso' && drag.combineOp
                ? drag.combineOp
                : hasBase && shiftDown
                  ? 'add'
                  : hasBase && altDown
                    ? 'subtract'
                    : undefined;
            if (!activeOp) return null;
            const isAdd = activeOp === 'add';
            return (
              <div
                style={{
                  position: 'fixed',
                  left: pointerScreen.x + 14,
                  top: pointerScreen.y + 14,
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: isAdd ? '#16a34a' : '#dc2626',
                  color: '#ffffff',
                  fontSize: 14,
                  fontWeight: 800,
                  lineHeight: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
                  border: '1.5px solid #ffffff',
                  pointerEvents: 'none',
                  zIndex: 950,
                }}
              >
                {isAdd ? '+' : '−'}
              </div>
            );
          })()}

        {/* Floating action bar for active Marquee selection */}
        {marquee && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 18,
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 10,
              background: 'rgba(18, 20, 26, 0.92)',
              border: '1px solid rgba(255,255,255,0.18)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 66,
            }}
          >
            <span style={{ fontSize: 12.5, color: '#93c5fd', fontWeight: 600, marginRight: 2 }}>
              {tr('마킹 영역', 'Marquee')}
            </span>
            <button type="button" className="btn btn-sm" onClick={() => onCopyMarquee?.()}>
              {tr('복사 (⌘C)', 'Copy (⌘C)')}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onDuplicateMarqueeToLayer?.()}>
              {tr('새 레이어 복제 (⌘J)', 'Duplicate Layer (⌘J)')}
            </button>
            <button type="button" className="btn btn-sm" style={{ color: '#f87171' }} onClick={() => onDeleteMarquee?.()}>
              {tr('삭제 (Del)', 'Delete')}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onChangeMarquee?.(null)}>
              {tr('해제', 'Clear')}
            </button>
          </div>
        )}

        {/* Floating action bar for active Pen path */}
        {penNodes.length >= 3 && !marquee && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 18,
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              borderRadius: 10,
              background: 'rgba(18, 20, 26, 0.92)',
              border: '1px solid rgba(255,255,255,0.18)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              zIndex: 66,
            }}
          >
            <span style={{ fontSize: 12.5, color: '#7dd3fc', fontWeight: 600, marginRight: 2 }}>
              {tr('펜 경로', 'Pen Path')}
            </span>
            {!penClosed && penNodes.length >= 3 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  pushPenHistory();
                  setPenClosed(true);
                  setPenFinished(false);
                  setHoverDoc(null);
                }}
              >
                {tr('경로 닫기', 'Close Path')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onChangeMarquee?.({ kind: 'polygon', points: samplePenPath(penNodes, penClosed) });
                setPenNodes([]);
                setPenClosed(false);
                setPenFinished(false);
                clearPenHistory();
                setHoverDoc(null);
              }}
            >
              {tr('마킹 전환 (⌘Enter)', 'To Marquee (⌘Enter)')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const sampled = samplePenPath(penNodes, penClosed);
                if (sampled.length >= 2) {
                  onCreateShape(
                    'polyline',
                    sampled[0],
                    sampled[sampled.length - 1],
                    penClosed ? [...sampled, sampled[0]] : sampled
                  );
                }
                setPenNodes([]);
                setPenClosed(false);
                setPenFinished(false);
                clearPenHistory();
                setHoverDoc(null);
              }}
            >
              {tr('도형으로 변환', 'Convert to Shape')}
            </button>
            {penClosed ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onApplyPathCutout?.(samplePenPath(penNodes, true), true);
                  setPenNodes([]);
                  setPenClosed(false);
                  setPenFinished(false);
                  clearPenHistory();
                  setHoverDoc(null);
                }}
              >
                {tr('적용 (Enter)', 'Apply (Enter)')}
              </button>
            ) : !penFinished ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPenFinished(true);
                  setHoverDoc(null);
                }}
              >
                {tr('완료 (Enter)', 'Done (Enter)')}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPenNodes([]);
                setPenClosed(false);
                setPenFinished(false);
                clearPenHistory();
                setHoverDoc(null);
              }}
            >
              {tr('취소', 'Cancel')}
            </button>
          </div>
        )}

        {/* Floating hint tooltip while drawing polyline, pen path, polygonal lasso, or click-to-click arrow */}
        {(polyPoints.length > 0 || (penNodes.length > 0 && !penClosed && !penFinished) || (polyLassoPoints.length > 0 && !polyLassoClosed) || pendingArrow) && hoverDoc && (() => {
          const sx = stageSize.w / 2 + pan.x + (hoverDoc.x - docWidth / 2) * zoom;
          const sy = stageSize.h / 2 + pan.y + (hoverDoc.y - docHeight / 2) * zoom;
          return (
            <div
              style={{
                position: 'absolute',
                left: sx + 16,
                top: sy + 16,
                padding: '4px 8px',
                borderRadius: 6,
                background: 'rgba(18, 20, 26, 0.88)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                fontSize: 12.5,
                fontWeight: 600,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                zIndex: 60,
              }}
            >
              {pendingArrow
                ? tr('끝점 클릭 (Esc: 취소)', 'Click end point (Esc: cancel)')
                : penNodes.length > 0 && !penClosed
                  ? penNodes.length >= 3
                    ? tr('시작점/더블클릭으로 닫기 (Esc: 취소)', 'Click start / double-click to close (Esc: cancel)')
                    : tr('클릭: 각 / 드래그: 곡선 핸들 (Esc: 취소)', 'Click: corner / Drag: curve handle (Esc: cancel)')
                  : polyLassoPoints.length > 0 && !polyLassoClosed
                    ? polyLassoPoints.length >= 3
                      ? tr('시작점/더블클릭으로 닫기 (닫은 후 앵커 조절)', 'Close at start / double-click (then drag anchors)')
                      : tr('점을 계속 찍으세요 (Esc: 취소)', 'Click to add points (Esc: cancel)')
                    : tr('완료: 더블클릭', 'Done: Double-click')}
            </div>
          );
        })()}

        {/* Right-click Context Menu */}
        {contextMenu && (() => {
          const targetLayer = contextMenu.layerId ? doc.layers.find((l) => l.id === contextMenu.layerId) ?? null : null;
          const hasBgImg = Boolean(doc.background.image?.src);
          const showSetBg = targetLayer?.type === 'image';
          const hasClosedLasso = polyLassoClosed && polyLassoPoints.length >= 3;
          const canGroup = selectedIds.length >= 2 && Boolean(onGroupSelected);
          const canUngroup =
            Boolean(onUngroupSelected) &&
            doc.layers.some((l) => selectedIds.includes(l.id) && Boolean(l.groupId));
          const canSetClipMask = selectedIds.length >= 2 && Boolean(onSetClippingMask);
          const canReleaseClipMask =
            Boolean(onReleaseClippingMask) &&
            doc.layers.some((l) => selectedIds.includes(l.id) && (Boolean(l.clipMaskId) || Boolean(l.isClipMaskBase)));
          return (
            <div
              ref={contextMenuRef}
              className="context-menu"
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {(canGroup || canUngroup || canSetClipMask || canReleaseClipMask) && (
                <>
                  {canGroup && (
                    <button
                      type="button"
                      className="context-menu-item"
                      onClick={() => {
                        onGroupSelected?.();
                        setContextMenu(null);
                      }}
                    >
                      <Group size={13} /> {tr('그룹으로 묶기 (⌘G)', 'Group (⌘G)')}
                    </button>
                  )}
                  {canUngroup && (
                    <button
                      type="button"
                      className="context-menu-item"
                      onClick={() => {
                        onUngroupSelected?.();
                        setContextMenu(null);
                      }}
                    >
                      <Ungroup size={13} /> {tr('그룹 해제', 'Ungroup')}
                    </button>
                  )}
                  {canSetClipMask && (
                    <button
                      type="button"
                      className="context-menu-item"
                      onClick={() => {
                        onSetClippingMask?.();
                        setContextMenu(null);
                      }}
                    >
                      <Layers size={13} /> {tr('클리핑 마스크 설정', 'Set Clipping Mask')}
                    </button>
                  )}
                  {canReleaseClipMask && (
                    <button
                      type="button"
                      className="context-menu-item"
                      onClick={() => {
                        onReleaseClippingMask?.();
                        setContextMenu(null);
                      }}
                    >
                      <Layers size={13} /> {tr('클리핑 마스크 해제', 'Release Clipping Mask')}
                    </button>
                  )}
                  <div className="context-menu-divider" />
                </>
              )}
              {penNodes.length >= 2 && (
                <>
                  {penNodes.length >= 3 && (
                    <button
                      type="button"
                      className="context-menu-item"
                      onClick={() => {
                        onChangeMarquee?.({ kind: 'polygon', points: samplePenPath(penNodes, penClosed) });
                        setPenNodes([]);
                        setPenClosed(false);
                        setPenFinished(false);
                        clearPenHistory();
                        setHoverDoc(null);
                        setContextMenu(null);
                      }}
                    >
                      <Copy size={13} /> {tr('마킹 영역으로 전환 (⌘Enter)', 'Convert to Marquee (⌘Enter)')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      const sampled = samplePenPath(penNodes, penClosed);
                      if (sampled.length >= 2) {
                        onCreateShape(
                          'polyline',
                          sampled[0],
                          sampled[sampled.length - 1],
                          penClosed ? [...sampled, sampled[0]] : sampled
                        );
                      }
                      setPenNodes([]);
                      setPenClosed(false);
                      setPenFinished(false);
                      clearPenHistory();
                      setHoverDoc(null);
                      setContextMenu(null);
                    }}
                  >
                    <ImagePlus size={13} /> {tr('도형으로 변환', 'Convert to Shape')}
                  </button>
                  <div className="context-menu-divider" />
                </>
              )}
              {hasClosedLasso && (
                <>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onChangeMarquee?.({ kind: 'polygon', points: polyLassoPoints.map((p) => ({ ...p })) });
                      setPolyLassoPoints([]);
                      setPolyLassoClosed(false);
                      setHoverDoc(null);
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={13} /> {tr('마킹 영역으로 전환 (⌘Enter)', 'Convert to Marquee (⌘Enter)')}
                  </button>
                  <div className="context-menu-divider" />
                </>
              )}
              {marquee && (
                <>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onCopyMarquee?.();
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={13} /> {tr('마킹 영역 복사 (⌘C)', 'Copy Marquee (⌘C)')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onDuplicateMarqueeToLayer?.();
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={13} /> {tr('새 레이어로 복제 (⌘J)', 'Duplicate to New Layer (⌘J)')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item danger"
                    onClick={() => {
                      onDeleteMarquee?.();
                      setContextMenu(null);
                    }}
                  >
                    <Trash2 size={13} /> {tr('마킹 영역 삭제', 'Delete Marquee Area')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onChangeMarquee?.(null);
                      setContextMenu(null);
                    }}
                  >
                    {tr('마킹 해제 (Esc)', 'Deselect Marquee (Esc)')}
                  </button>
                  <div className="context-menu-divider" />
                </>
              )}
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  setContextMenu(null);
                  onInsertImage();
                }}
              >
                <Upload size={13} /> {tr('이미지 불러오기', 'Import Image')}
              </button>
              {(showSetBg || hasBgImg) && <div className="context-menu-divider" />}
              {targetLayer && (targetLayer.type === 'image' || targetLayer.type === 'clipart') && targetLayer.props.src.startsWith('data:image/svg+xml') && (
                <>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onOpenVectorEdit?.(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <PenTool size={13} /> {tr('벡터 패스 · 색상 편집', 'Edit Vector Paths & Colors')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onDecomposeSvg?.(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <Ungroup size={13} /> {tr('SVG 요소별 레이어 분해', 'Split SVG to Layers')}
                  </button>
                  <div className="context-menu-divider" />
                </>
              )}
              {targetLayer?.type === 'image' && (
                <>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onCommitHistory();
                      onUpdateLayer(
                        targetLayer.id,
                        { props: { ...targetLayer.props, flipX: !targetLayer.props.flipX } },
                        true
                      );
                      setContextMenu(null);
                    }}
                  >
                    <FlipHorizontal size={13} /> {tr('좌우 반전', 'Flip Horizontal')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onCommitHistory();
                      onUpdateLayer(
                        targetLayer.id,
                        { props: { ...targetLayer.props, flipY: !targetLayer.props.flipY } },
                        true
                      );
                      setContextMenu(null);
                    }}
                  >
                    <FlipVertical size={13} /> {tr('상하 반전', 'Flip Vertical')}
                  </button>
                  <div className="context-menu-divider" />
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onSaveImageLayer?.(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <Download size={13} /> {tr('이미지 저장하기', 'Save Image')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onSaveImageToLibrary?.(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <FolderPlus size={13} /> {tr('이미지 보관함에 저장', 'Save to Image Library')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onSetAsBackground(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <ImagePlus size={13} /> {tr('배경으로 넣기', 'Set as Background')}
                  </button>
                </>
              )}
              {hasBgImg && (
                <button
                  type="button"
                  className="context-menu-item"
                  onClick={() => {
                    onRemoveFromBackground();
                    setContextMenu(null);
                  }}
                >
                  <ImageMinus size={13} /> {tr('배경에서 빼기', 'Detach from Background')}
                </button>
              )}
              {targetLayer && onMoveLayerOrder && (() => {
                const layerIdx = doc.layers.findIndex((l) => l.id === targetLayer.id);
                const isTop = layerIdx >= doc.layers.length - 1;
                const isBottom = layerIdx <= 0;
                return (
                  <>
                    <div className="context-menu-divider" />
                    <button
                      type="button"
                      className="context-menu-item"
                      disabled={isTop}
                      style={isTop ? { opacity: 0.4, cursor: 'default' } : undefined}
                      onClick={() => {
                        onMoveLayerOrder(targetLayer.id, 'top');
                        setContextMenu(null);
                      }}
                    >
                      <ArrowUpToLine size={13} /> {tr('맨 위로', 'Bring to Front')}
                    </button>
                    <button
                      type="button"
                      className="context-menu-item"
                      disabled={isTop}
                      style={isTop ? { opacity: 0.4, cursor: 'default' } : undefined}
                      onClick={() => {
                        onMoveLayerOrder(targetLayer.id, 'up');
                        setContextMenu(null);
                      }}
                    >
                      <ArrowUp size={13} /> {tr('위로', 'Bring Forward')}
                    </button>
                    <button
                      type="button"
                      className="context-menu-item"
                      disabled={isBottom}
                      style={isBottom ? { opacity: 0.4, cursor: 'default' } : undefined}
                      onClick={() => {
                        onMoveLayerOrder(targetLayer.id, 'down');
                        setContextMenu(null);
                      }}
                    >
                      <ArrowDown size={13} /> {tr('아래로', 'Send Backward')}
                    </button>
                    <button
                      type="button"
                      className="context-menu-item"
                      disabled={isBottom}
                      style={isBottom ? { opacity: 0.4, cursor: 'default' } : undefined}
                      onClick={() => {
                        onMoveLayerOrder(targetLayer.id, 'bottom');
                        setContextMenu(null);
                      }}
                    >
                      <ArrowDownToLine size={13} /> {tr('맨 아래로', 'Send to Back')}
                    </button>
                  </>
                );
              })()}
              {targetLayer && <div className="context-menu-divider" />}
              {targetLayer && (
                <>
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onDuplicateLayer(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={13} /> {tr('복제', 'Duplicate')}
                  </button>
                  <button
                    type="button"
                    className="context-menu-item danger"
                    onClick={() => {
                      onDeleteLayer(targetLayer.id);
                      setContextMenu(null);
                    }}
                  >
                    <Trash2 size={13} /> {tr('삭제', 'Delete')}
                  </button>
                </>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
