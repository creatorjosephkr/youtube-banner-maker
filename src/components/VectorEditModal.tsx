import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PenNode, Point } from '../types/editor';
import {
  buildSvgFromEditableDocument,
  normalizeSvgColor,
  parseSvgToEditableDocument,
  vectorSubPathToSvgD,
  type ParsedSvgDocument,
  type VectorContour,
  type VectorSubPath,
} from '../utils/svgVector';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { EditableNumberInput } from './EditableInputs';
import { useI18n } from '../i18n';

interface VectorEditModalProps {
  open: boolean;
  layerName: string;
  svgSrc: string;
  favoriteColors: string[];
  onAddFavoriteColor: (c: string) => void;
  onRemoveFavoriteColor: (c: string) => void;
  onApply: (newSvgDataUrl: string) => void;
  onClose: () => void;
}

type PreviewBgMode = 'transparent' | 'white' | 'dark';

type DragState =
  | {
      kind: 'anchor';
      subPathId: string;
      contourIdx: number;
      nodeIdx: number;
      startDoc: Point;
      origNode: PenNode;
    }
  | {
      kind: 'handle';
      subPathId: string;
      contourIdx: number;
      nodeIdx: number;
      which: 'in' | 'out';
      origNode: PenNode;
    }
  | {
      kind: 'movePath';
      clickedId: string;
      pendingSingleSelectId?: string;
      startDoc: Point;
      moved: boolean;
      origItems: Array<{ id: string; origContours: VectorContour[] }>;
    }
  | {
      kind: 'boxSelect';
      startDoc: Point;
      curDoc: Point;
      additive: boolean;
      baseIds: string[];
    }
  | {
      kind: 'resizeBox';
      handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
      origBox: { minX: number; minY: number; maxX: number; maxY: number };
      origItems: Array<{ id: string; origContours: VectorContour[]; origStrokeWidth: number }>;
    }
  | {
      kind: 'pan';
      startClient: Point;
      startPan: Point;
    };

export const VectorEditModal: React.FC<VectorEditModalProps> = ({
  open,
  layerName,
  svgSrc,
  favoriteColors,
  onAddFavoriteColor,
  onRemoveFavoriteColor,
  onApply,
  onClose,
}) => {
  const { tr } = useI18n();
  const [docState, setDocState] = useState<ParsedSvgDocument | null>(null);
  const [past, setPast] = useState<ParsedSvgDocument[]>([]);
  const [future, setFuture] = useState<ParsedSvgDocument[]>([]);
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [nodeEditId, setNodeEditId] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<{ contourIdx: number; nodeIdx: number } | null>(null);
  const selectedSubId = selectedSubIds.length === 1 ? selectedSubIds[0] : null;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [drag, setDrag] = useState<DragState | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [bgMode, setBgMode] = useState<PreviewBgMode>('white');
  const [openPickerIds, setOpenPickerIds] = useState<string[]>([]);
  const isColorPickerOpen = openPickerIds.length > 0;
  const handlePickerOpenChange = useCallback((id: string, isOpen: boolean) => {
    setOpenPickerIds((prev) =>
      isOpen ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
    );
  }, []);
  const [colorSlots, setColorSlots] = useState<
    Array<{ id: string; color: string; count: number; targets: Array<{ subId: string; fill: boolean; stroke: boolean }> }>
  >([]);
  const stageFrameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const modalFooterRef = useRef<HTMLDivElement>(null);
  const [stageBox, setStageBox] = useState<{ w: number; h: number }>({ w: 960, h: 540 });
  const colorHistoryPushedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const updateBox = () => {
      const el = stageFrameRef.current;
      if (!el) return;
      const availW = Math.max(160, el.clientWidth - 16);
      const availH = Math.max(90, el.clientHeight - 16);
      let w = availW;
      let h = (w * 9) / 16;
      if (h > availH) {
        h = availH;
        w = (h * 16) / 9;
      }
      setStageBox({ w: Math.round(w), h: Math.round(h) });
    };
    updateBox();
    const ro = new ResizeObserver(updateBox);
    if (stageFrameRef.current) ro.observe(stageFrameRef.current);
    window.addEventListener('resize', updateBox);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateBox);
    };
  }, [open]);

  const fitToStage = useCallback((parsed: ParsedSvgDocument) => {
    const el = stageRef.current;
    const sw = el?.clientWidth || 760;
    const sh = el?.clientHeight || 540;
    const next = Math.min((sw - 80) / Math.max(1, parsed.viewBox.w), (sh - 80) / Math.max(1, parsed.viewBox.h));
    setZoom(Math.max(0.05, Math.min(20, next)));
    setPan({ x: 0, y: 0 });
  }, []);

  const buildColorSlots = useCallback((parsed: ParsedSvgDocument) => {
    const map = new Map<string, Array<{ subId: string; fill: boolean; stroke: boolean }>>();
    for (const sp of parsed.subPaths) {
      const f = normalizeSvgColor(sp.fill);
      const s = sp.strokeWidth > 0 ? normalizeSvgColor(sp.stroke) : null;
      if (f) {
        const list = map.get(f) ?? [];
        list.push({ subId: sp.id, fill: true, stroke: false });
        map.set(f, list);
      }
      if (s) {
        const list = map.get(s) ?? [];
        list.push({ subId: sp.id, fill: false, stroke: true });
        map.set(s, list);
      }
    }
    return Array.from(map.entries())
      .map(([color, targets], idx) => ({ id: `slot-${idx}-${color}`, color, count: targets.length, targets }))
      .sort((a, b) => b.count - a.count);
  }, []);

  useEffect(() => {
    if (!open) return;
    setBgMode('white');
    setOpenPickerIds([]);
    const parsed = parseSvgToEditableDocument(svgSrc);
    setDocState(parsed);
    setColorSlots(parsed ? buildColorSlots(parsed) : []);
    colorHistoryPushedRef.current = null;
    setPast([]);
    setFuture([]);
    setSelectedSubIds([]);
    setNodeEditId(null);
    setSelectedNode(null);
    setDrag(null);
    if (parsed) {
      requestAnimationFrame(() => fitToStage(parsed));
    }
  }, [open, svgSrc, fitToStage, buildColorSlots]);

  const pushHistory = useCallback((snapshot: ParsedSvgDocument) => {
    setPast((p) => [...p.slice(-39), JSON.parse(JSON.stringify(snapshot)) as ParsedSvgDocument]);
    setFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    if (!docState || past.length === 0) return;
    const prev = past[past.length - 1];
    setFuture((f) => [JSON.parse(JSON.stringify(docState)) as ParsedSvgDocument, ...f.slice(0, 39)]);
    setPast((p) => p.slice(0, -1));
    setDocState(prev);
    colorHistoryPushedRef.current = null;
    setColorSlots(buildColorSlots(prev));
    setSelectedSubIds((ids) => {
      const kept = ids.filter((id) => prev.subPaths.some((s) => s.id === id));
      if (kept.length !== 1) setSelectedNode(null);
      return kept;
    });
  }, [docState, past, buildColorSlots]);

  const handleRedo = useCallback(() => {
    if (!docState || future.length === 0) return;
    const next = future[0];
    setPast((p) => [...p.slice(-39), JSON.parse(JSON.stringify(docState)) as ParsedSvgDocument]);
    setFuture((f) => f.slice(1));
    setDocState(next);
    colorHistoryPushedRef.current = null;
    setColorSlots(buildColorSlots(next));
    setSelectedSubIds((ids) => {
      const kept = ids.filter((id) => next.subPaths.some((s) => s.id === id));
      if (kept.length !== 1) setSelectedNode(null);
      return kept;
    });
  }, [docState, future, buildColorSlots]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.code === 'Space' && !isInput) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setSpaceDown(true);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (nodeEditId) {
          setNodeEditId(null);
          setSelectedNode(null);
        } else {
          onClose();
        }
        return;
      }
      if (isInput) return;

      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (e.key.toLowerCase() === 'y' || e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (docState) {
          setSelectedSubIds(docState.subPaths.map((s) => s.id));
          setSelectedNode(null);
        }
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setZoom((z) => Math.max(0.05, z / 1.15));
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setZoom((z) => Math.min(20, z * 1.15));
      } else if (e.key === '0') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (docState) fitToStage(docState);
      } else if (e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setZoom(1);
        setPan({ x: 0, y: 0 });
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (selectedSubIds.length === 0 || !docState) return;
        if (selectedSubIds.length === 1 && selectedNode) {
          const onlyId = selectedSubIds[0];
          const sp = docState.subPaths.find((s) => s.id === onlyId);
          const activeContour = sp?.contours[selectedNode.contourIdx];
          if (sp && activeContour && activeContour.nodes.length > 2) {
            pushHistory(docState);
            const nextContours = sp.contours.map((c, ci) =>
              ci === selectedNode.contourIdx
                ? { ...c, nodes: c.nodes.filter((_, ni) => ni !== selectedNode.nodeIdx) }
                : c
            );
            setDocState((prev) =>
              prev
                ? { ...prev, subPaths: prev.subPaths.map((s) => (s.id === onlyId ? { ...s, contours: nextContours } : s)) }
                : prev
            );
            setSelectedNode(null);
            return;
          }
        }
        pushHistory(docState);
        const delSet = new Set(selectedSubIds);
        setDocState({ ...docState, subPaths: docState.subPaths.filter((s) => !delSet.has(s.id)) });
        setSelectedSubIds([]);
        setSelectedNode(null);
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && selectedSubIds.length > 0 && docState) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const scaleStep = step / Math.max(0.25, zoom);
        const sdx = dx === 0 ? 0 : Math.sign(dx) * scaleStep;
        const sdy = dy === 0 ? 0 : Math.sign(dy) * scaleStep;
        const shiftNode = (o: PenNode): PenNode => ({
          ...o,
          x: o.x + sdx,
          y: o.y + sdy,
          inX: o.inX + sdx,
          inY: o.inY + sdy,
          outX: o.outX + sdx,
          outY: o.outY + sdy,
        });
        const selSet = new Set(selectedSubIds);
        setDocState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            subPaths: prev.subPaths.map((sp) => {
              if (!selSet.has(sp.id)) return sp;
              if (
                selectedSubIds.length === 1 &&
                selectedNode &&
                sp.contours[selectedNode.contourIdx]?.nodes[selectedNode.nodeIdx]
              ) {
                return {
                  ...sp,
                  contours: sp.contours.map((c, ci) =>
                    ci === selectedNode.contourIdx
                      ? { ...c, nodes: c.nodes.map((o, ni) => (ni === selectedNode.nodeIdx ? shiftNode(o) : o)) }
                      : c
                  ),
                };
              }
              return {
                ...sp,
                contours: sp.contours.map((c) => ({ ...c, nodes: c.nodes.map(shiftNode) })),
              };
            }),
          };
        });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    const onBlur = () => setSpaceDown(false);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [open, onClose, handleUndo, handleRedo, docState, fitToStage, selectedSubIds, selectedNode, nodeEditId, pushHistory, zoom]);

  const selectedSubs = useMemo(
    () => (docState ? docState.subPaths.filter((s) => selectedSubIds.includes(s.id)) : []),
    [docState, selectedSubIds]
  );

  const selectedSub = useMemo(
    () => (selectedSubIds.length === 1 ? docState?.subPaths.find((s) => s.id === selectedSubIds[0]) ?? null : null),
    [docState, selectedSubIds]
  );

  const primarySelectedSub = selectedSubs[0] ?? null;

  const updateSelectedSubPaths = useCallback(
    (patch: Partial<VectorSubPath>, commit = false) => {
      if (selectedSubIds.length === 0) return;
      const selSet = new Set(selectedSubIds);
      setDocState((prev) => {
        if (!prev) return prev;
        if (commit) pushHistory(prev);
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => (selSet.has(sp.id) ? { ...sp, ...patch } : sp)),
        };
      });
    },
    [selectedSubIds, pushHistory]
  );

  const uniqueColors = useMemo(() => {
    if (!docState) return [];
    const map = new Map<string, number>();
    for (const sp of docState.subPaths) {
      const f = normalizeSvgColor(sp.fill);
      if (f) map.set(f, (map.get(f) ?? 0) + 1);
      const s = normalizeSvgColor(sp.stroke);
      if (s && sp.strokeWidth > 0) map.set(s, (map.get(s) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([color, count]) => ({ color, count }))
      .sort((a, b) => b.count - a.count);
  }, [docState]);

  const clientToSvg = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || !docState) return { x: 0, y: 0 };
      const { viewBox } = docState;
      const sx = clientX - rect.left - rect.width / 2 - pan.x;
      const sy = clientY - rect.top - rect.height / 2 - pan.y;
      return {
        x: sx / zoom + viewBox.x + viewBox.w / 2,
        y: sy / zoom + viewBox.y + viewBox.h / 2,
      };
    },
    [docState, pan, zoom]
  );

  const updateSubPath = useCallback(
    (id: string, patch: Partial<VectorSubPath>, commit = false) => {
      setDocState((prev) => {
        if (!prev) return prev;
        if (commit) pushHistory(prev);
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => (sp.id === id ? { ...sp, ...patch } : sp)),
        };
      });
    },
    [pushHistory]
  );

  const handleGlobalSlotColor = useCallback(
    (slotId: string, toColor: string) => {
      const toHex = normalizeSvgColor(toColor);
      if (!toHex) return;
      const slot = colorSlots.find((s) => s.id === slotId);
      if (!slot) return;

      setDocState((prev) => {
        if (!prev) return prev;
        if (colorHistoryPushedRef.current !== slotId) {
          pushHistory(prev);
          colorHistoryPushedRef.current = slotId;
        }
        const fillIds = new Set(slot.targets.filter((t) => t.fill).map((t) => t.subId));
        const strokeIds = new Set(slot.targets.filter((t) => t.stroke).map((t) => t.subId));
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => ({
            ...sp,
            fill: fillIds.has(sp.id) ? toHex : sp.fill,
            stroke: strokeIds.has(sp.id) ? toHex : sp.stroke,
          })),
        };
      });
      setColorSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, color: toHex } : s)));
    },
    [colorSlots, pushHistory]
  );

  // Unused memo kept removed safely
  void uniqueColors;

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!drag || !docState) return;
    if (drag.kind === 'pan') {
      setPan({
        x: drag.startPan.x + (e.clientX - drag.startClient.x),
        y: drag.startPan.y + (e.clientY - drag.startClient.y),
      });
      return;
    }
    const pt = clientToSvg(e.clientX, e.clientY);
    if (drag.kind === 'anchor') {
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      setDocState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => {
            if (sp.id !== drag.subPathId) return sp;
            const o = drag.origNode;
            return {
              ...sp,
              contours: sp.contours.map((c, ci) =>
                ci === drag.contourIdx
                  ? {
                      ...c,
                      nodes: c.nodes.map((n, ni) =>
                        ni === drag.nodeIdx
                          ? {
                              ...o,
                              x: o.x + dx,
                              y: o.y + dy,
                              inX: o.inX + dx,
                              inY: o.inY + dy,
                              outX: o.outX + dx,
                              outY: o.outY + dy,
                            }
                          : n
                      ),
                    }
                  : c
              ),
            };
          }),
        };
      });
    } else if (drag.kind === 'handle') {
      setDocState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => {
            if (sp.id !== drag.subPathId) return sp;
            return {
              ...sp,
              contours: sp.contours.map((c, ci) => {
                if (ci !== drag.contourIdx) return c;
                const nodes = [...c.nodes];
                const cur = { ...nodes[drag.nodeIdx] };
                const breakSmooth = e.altKey;
                if (drag.which === 'out') {
                  cur.outX = pt.x;
                  cur.outY = pt.y;
                  if (!breakSmooth && cur.smooth) {
                    const vx = pt.x - cur.x;
                    const vy = pt.y - cur.y;
                    const inLen = Math.hypot(cur.inX - cur.x, cur.inY - cur.y);
                    const outLen = Math.hypot(vx, vy) || 1;
                    cur.inX = cur.x - (vx / outLen) * inLen;
                    cur.inY = cur.y - (vy / outLen) * inLen;
                  } else if (breakSmooth) {
                    cur.smooth = false;
                  }
                } else {
                  cur.inX = pt.x;
                  cur.inY = pt.y;
                  if (!breakSmooth && cur.smooth) {
                    const vx = pt.x - cur.x;
                    const vy = pt.y - cur.y;
                    const outLen = Math.hypot(cur.outX - cur.x, cur.outY - cur.y);
                    const inLen = Math.hypot(vx, vy) || 1;
                    cur.outX = cur.x - (vx / inLen) * outLen;
                    cur.outY = cur.y - (vy / inLen) * outLen;
                  } else if (breakSmooth) {
                    cur.smooth = false;
                  }
                }
                nodes[drag.nodeIdx] = cur;
                return { ...c, nodes };
              }),
            };
          }),
        };
      });
    } else if (drag.kind === 'resizeBox') {
      const { origBox, handle, origItems } = drag;
      const origW = Math.max(1e-4, origBox.maxX - origBox.minX);
      const origH = Math.max(1e-4, origBox.maxY - origBox.minY);
      const minDim = Math.max(2, 4 * inv);

      let minX = origBox.minX;
      let maxX = origBox.maxX;
      let minY = origBox.minY;
      let maxY = origBox.maxY;

      if (handle.includes('w')) minX = Math.min(origBox.maxX - minDim, pt.x);
      if (handle.includes('e')) maxX = Math.max(origBox.minX + minDim, pt.x);
      if (handle.includes('n')) minY = Math.min(origBox.maxY - minDim, pt.y);
      if (handle.includes('s')) maxY = Math.max(origBox.minY + minDim, pt.y);

      const isCorner = handle.length === 2;
      if (isCorner && !e.shiftKey) {
        const sx = (maxX - minX) / origW;
        const sy = (maxY - minY) / origH;
        const uniform = Math.max(minDim / origW, minDim / origH, Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy);
        const nextW = origW * uniform;
        const nextH = origH * uniform;
        if (handle.includes('w')) minX = origBox.maxX - nextW;
        else maxX = origBox.minX + nextW;
        if (handle.includes('n')) minY = origBox.maxY - nextH;
        else maxY = origBox.minY + nextH;
      }

      const scaleX = (maxX - minX) / origW;
      const scaleY = (maxY - minY) / origH;
      const avgScale = (scaleX + scaleY) * 0.5;
      const mapPtX = (x: number) => minX + (x - origBox.minX) * scaleX;
      const mapPtY = (y: number) => minY + (y - origBox.minY) * scaleY;
      const origMap = new Map(origItems.map((it) => [it.id, it]));

      setDocState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => {
            const orig = origMap.get(sp.id);
            if (!orig) return sp;
            return {
              ...sp,
              strokeWidth: orig.origStrokeWidth > 0 ? Math.max(0.25, orig.origStrokeWidth * avgScale) : 0,
              contours: orig.origContours.map((c) => ({
                ...c,
                nodes: c.nodes.map((o) => ({
                  ...o,
                  x: mapPtX(o.x),
                  y: mapPtY(o.y),
                  inX: mapPtX(o.inX),
                  inY: mapPtY(o.inY),
                  outX: mapPtX(o.outX),
                  outY: mapPtY(o.outY),
                })),
              })),
            };
          }),
        };
      });
    } else if (drag.kind === 'boxSelect') {
      setDrag({ ...drag, curDoc: pt });
    } else if (drag.kind === 'movePath') {
      const dx = pt.x - drag.startDoc.x;
      const dy = pt.y - drag.startDoc.y;
      const moved = drag.moved || Math.hypot(dx, dy) > 2 / Math.max(0.2, zoom);
      if (!moved) return;
      const origMap = new Map(drag.origItems.map((it) => [it.id, it.origContours]));
      if (!drag.moved) {
        setDrag({ ...drag, moved: true });
      }
      setDocState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          subPaths: prev.subPaths.map((sp) => {
            const origContours = origMap.get(sp.id);
            if (!origContours) return sp;
            return {
              ...sp,
              contours: origContours.map((c) => ({
                ...c,
                nodes: c.nodes.map((o) => ({
                  ...o,
                  x: o.x + dx,
                  y: o.y + dy,
                  inX: o.inX + dx,
                  inY: o.inY + dy,
                  outX: o.outX + dx,
                  outY: o.outY + dy,
                })),
              })),
            };
          }),
        };
      });
    }
  };

  const getSubPathBounds = (sp: VectorSubPath) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of sp.contours) {
      for (const n of c.nodes) {
        minX = Math.min(minX, n.x, n.inX, n.outX);
        minY = Math.min(minY, n.y, n.inY, n.outY);
        maxX = Math.max(maxX, n.x, n.inX, n.outX);
        maxY = Math.max(maxY, n.y, n.inY, n.outY);
      }
    }
    return { minX, minY, maxX, maxY };
  };

  const getSelectionBounds = (subs: VectorSubPath[]) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const sp of subs) {
      const b = getSubPathBounds(sp);
      minX = Math.min(minX, b.minX);
      minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX);
      maxY = Math.max(maxY, b.maxY);
    }
    if (!Number.isFinite(minX)) return null;
    return { minX, minY, maxX, maxY };
  };

  const handleStageMouseUp = () => {
    if (drag?.kind === 'movePath' && !drag.moved && drag.pendingSingleSelectId) {
      setSelectedSubIds([drag.pendingSingleSelectId]);
      setNodeEditId(null);
      setSelectedNode(null);
    } else if (drag?.kind === 'boxSelect' && docState) {
      const dist = Math.hypot(drag.curDoc.x - drag.startDoc.x, drag.curDoc.y - drag.startDoc.y);
      if (dist > 3 / Math.max(0.2, zoom)) {
        const bx1 = Math.min(drag.startDoc.x, drag.curDoc.x);
        const by1 = Math.min(drag.startDoc.y, drag.curDoc.y);
        const bx2 = Math.max(drag.startDoc.x, drag.curDoc.x);
        const by2 = Math.max(drag.startDoc.y, drag.curDoc.y);
        const hitIds = docState.subPaths
          .filter((sp) => {
            const b = getSubPathBounds(sp);
            return b.maxX >= bx1 && b.minX <= bx2 && b.maxY >= by1 && b.minY <= by2;
          })
          .map((sp) => sp.id);
        if (drag.additive) {
          setSelectedSubIds(Array.from(new Set([...drag.baseIds, ...hitIds])));
        } else {
          setSelectedSubIds(hitIds);
        }
        setNodeEditId(null);
        setSelectedNode(null);
      } else if (!drag.additive) {
        setSelectedSubIds([]);
        setNodeEditId(null);
        setSelectedNode(null);
      }
    }
    setDrag(null);
  };

  const toggleSelectedNodeSmooth = () => {
    if (!selectedSub || !selectedNode || !docState) return;
    const contour = selectedSub.contours[selectedNode.contourIdx];
    const node = contour?.nodes[selectedNode.nodeIdx];
    if (!contour || !node) return;
    pushHistory(docState);
    const nextNodes = [...contour.nodes];
    if (node.smooth || Math.hypot(node.inX - node.x, node.inY - node.y) > 0.5 || Math.hypot(node.outX - node.x, node.outY - node.y) > 0.5) {
      nextNodes[selectedNode.nodeIdx] = {
        ...node,
        inX: node.x,
        inY: node.y,
        outX: node.x,
        outY: node.y,
        smooth: false,
      };
    } else {
      const n = nextNodes.length;
      const prev = nextNodes[(selectedNode.nodeIdx - 1 + n) % n];
      const next = nextNodes[(selectedNode.nodeIdx + 1) % n];
      const tx = (next.x - prev.x) / 6;
      const ty = (next.y - prev.y) / 6;
      nextNodes[selectedNode.nodeIdx] = {
        ...node,
        inX: node.x - tx,
        inY: node.y - ty,
        outX: node.x + tx,
        outY: node.y + ty,
        smooth: true,
      };
    }
    const nextContours = selectedSub.contours.map((c, ci) =>
      ci === selectedNode.contourIdx ? { ...c, nodes: nextNodes } : c
    );
    updateSubPath(selectedSub.id, { contours: nextContours });
  };

  const deleteSelectedNode = () => {
    if (!selectedSub || !selectedNode || !docState) return;
    const contour = selectedSub.contours[selectedNode.contourIdx];
    if (!contour || contour.nodes.length <= 2) return;
    pushHistory(docState);
    const nextContours = selectedSub.contours.map((c, ci) =>
      ci === selectedNode.contourIdx
        ? { ...c, nodes: c.nodes.filter((_, ni) => ni !== selectedNode.nodeIdx) }
        : c
    );
    updateSubPath(selectedSub.id, { contours: nextContours });
    setSelectedNode(null);
  };

  const subdivideAfterSelectedNode = () => {
    if (!selectedSub || !docState) return;
    const contourIdx = selectedNode?.contourIdx ?? 0;
    const contour = selectedSub.contours[contourIdx];
    if (!contour || contour.nodes.length < 2) return;
    const idx = selectedNode?.nodeIdx ?? 0;
    const n = contour.nodes.length;
    const a = contour.nodes[idx];
    const b = contour.nodes[(idx + 1) % n];
    const x01 = (a.x + a.outX) / 2;
    const y01 = (a.y + a.outY) / 2;
    const x12 = (a.outX + b.inX) / 2;
    const y12 = (a.outY + b.inY) / 2;
    const x23 = (b.inX + b.x) / 2;
    const y23 = (b.inY + b.y) / 2;
    const x012 = (x01 + x12) / 2;
    const y012 = (y01 + y12) / 2;
    const x123 = (x12 + x23) / 2;
    const y123 = (y12 + y23) / 2;
    const mx = (x012 + x123) / 2;
    const my = (y012 + y123) / 2;

    pushHistory(docState);
    const nextNodes = [...contour.nodes];
    nextNodes[idx] = { ...a, outX: x01, outY: y01 };
    nextNodes[(idx + 1) % n] = { ...b, inX: x23, inY: y23 };
    const inserted: PenNode = { x: mx, y: my, inX: x012, inY: y012, outX: x123, outY: y123, smooth: true };
    nextNodes.splice(idx + 1, 0, inserted);
    const nextContours = selectedSub.contours.map((c, ci) =>
      ci === contourIdx ? { ...c, nodes: nextNodes } : c
    );
    updateSubPath(selectedSub.id, { contours: nextContours });
    setSelectedNode({ contourIdx, nodeIdx: idx + 1 });
  };

  const deleteSelectedSubPaths = () => {
    if (selectedSubIds.length === 0 || !docState) return;
    pushHistory(docState);
    const delSet = new Set(selectedSubIds);
    const next = docState.subPaths.filter((s) => !delSet.has(s.id));
    setDocState({ ...docState, subPaths: next });
    setSelectedSubIds([]);
    setNodeEditId(null);
    setSelectedNode(null);
  };

  if (!open) return null;

  const inv = 1 / Math.max(0.05, zoom);

  return (
    <div className="modal-backdrop" style={{ zIndex: 1300 }} onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width: '96vw', maxWidth: 1360, height: '86vh', maxHeight: 860, display: 'flex', flexDirection: 'column' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontWeight: 700 }}>{tr('벡터 패스 · 색상 편집', 'Vector Path & Color Editor')}</span>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{layerName}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className="btn btn-icon btn-sm" disabled={past.length === 0} title={tr('실행 취소 (⌘Z)', 'Undo')} onClick={handleUndo}>
              <Undo2 size={14} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" disabled={future.length === 0} title={tr('다시 실행 (⌘⇧Z)', 'Redo')} onClick={handleRedo}>
              <Redo2 size={14} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
          {/* Interactive Vector Canvas */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* Preview Background Selector Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--bg-panel)',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600, marginRight: 2 }}>
                {tr('배경', 'Background')}
              </span>
              <button
                type="button"
                className={`btn btn-sm ${bgMode === 'white' ? 'btn-active' : ''}`}
                style={{ height: 24, fontSize: 11.5, gap: 5, padding: '0 8px' }}
                onClick={() => setBgMode('white')}
              >
                <span style={{ width: 11, height: 11, borderRadius: 2, background: '#FFFFFF', border: '1px solid var(--border-strong)' }} />
                {tr('흰색', 'White')}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bgMode === 'transparent' ? 'btn-active' : ''}`}
                style={{ height: 24, fontSize: 11.5, gap: 5, padding: '0 8px' }}
                onClick={() => setBgMode('transparent')}
              >
                <span className="checker-bg" style={{ width: 11, height: 11, borderRadius: 2, border: '1px solid var(--border-strong)' }} />
                {tr('투명', 'Transparent')}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bgMode === 'dark' ? 'btn-active' : ''}`}
                style={{ height: 24, fontSize: 11.5, gap: 5, padding: '0 8px' }}
                onClick={() => setBgMode('dark')}
              >
                <span style={{ width: 11, height: 11, borderRadius: 2, background: '#333333', border: '1px solid var(--border-strong)' }} />
                {tr('진한회색', 'Dark Gray')}
              </button>
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  style={{ width: 24, height: 24 }}
                  title={tr('축소 (-)', 'Zoom out (-)')}
                  onClick={() => setZoom((z) => Math.max(0.05, z / 1.15))}
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', minWidth: 44, padding: '0 6px', height: 24 }}
                  title={tr('100% 보기 (1) / Option(Alt)+휠 자유 확대·축소', 'View 100% (1) / Option(Alt)+Scroll to zoom')}
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  style={{ width: 24, height: 24 }}
                  title={tr('확대 (+ / =)', 'Zoom in (+ / =)')}
                  onClick={() => setZoom((z) => Math.min(20, z * 1.15))}
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ height: 24, fontSize: 11.5, padding: '0 8px' }}
                  title={tr('화면에 맞춤 (0)', 'Fit to Screen (0)')}
                  onClick={() => docState && fitToStage(docState)}
                >
                  {tr('맞춤', 'Fit')}
                </button>
              </div>
            </div>

            <div
              ref={stageFrameRef}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg-canvas-stage)',
                overflow: 'hidden',
              }}
            >
            <div
              ref={stageRef}
              onMouseMove={handleMouseMove}
              onMouseUp={handleStageMouseUp}
              onMouseLeave={handleStageMouseUp}
              onWheel={(e) => {
                e.preventDefault();
                // Match main canvas: Option(Alt)+Wheel (or Ctrl+Wheel) zooms anchored to cursor; plain wheel does nothing
                if ((e.altKey || e.ctrlKey) && !e.metaKey) {
                  const rect = stageRef.current?.getBoundingClientRect();
                  if (!rect) return;
                  const mx = e.clientX - rect.left - rect.width / 2;
                  const my = e.clientY - rect.top - rect.height / 2;
                  const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
                  const nextZoom = Math.max(0.05, Math.min(20, zoom * factor));
                  const scale = nextZoom / zoom;
                  setZoom(nextZoom);
                  setPan({
                    x: mx - (mx - pan.x) * scale,
                    y: my - (my - pan.y) * scale,
                  });
                }
              }}
              onMouseDown={(e) => {
                if (spaceDown || e.button === 1) {
                  e.preventDefault();
                  setDrag({ kind: 'pan', startClient: { x: e.clientX, y: e.clientY }, startPan: pan });
                  return;
                }
                if (e.button === 0 && docState) {
                  const pt = clientToSvg(e.clientX, e.clientY);
                  const additive = e.shiftKey || e.metaKey || e.ctrlKey;
                  setDrag({
                    kind: 'boxSelect',
                    startDoc: pt,
                    curDoc: pt,
                    additive,
                    baseIds: selectedSubIds,
                  });
                }
              }}
              style={{
                width: stageBox.w,
                height: stageBox.h,
                flexShrink: 0,
                position: 'relative',
                overflow: 'clip',
                boxShadow: '0 8px 30px rgba(0,0,0,0.35)',
                ...(bgMode === 'white'
                  ? { backgroundColor: '#FFFFFF' }
                  : bgMode === 'dark'
                    ? { backgroundColor: '#333333' }
                    : {
                        backgroundImage:
                          'linear-gradient(45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.16) 75%)',
                        backgroundSize: '20px 20px',
                        backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                        backgroundColor: 'var(--bg-canvas-stage)',
                      }),
                cursor: drag?.kind === 'pan' ? 'grabbing' : spaceDown ? 'grab' : 'default',
              }}
            >
            {!docState || docState.subPaths.length === 0 ? (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
                {tr('편집할 수 있는 벡터 패스(<path>, 도형)를 찾지 못했습니다.', 'No editable vector paths found in this SVG.')}
              </div>
            ) : (
              <svg
                viewBox={`${docState.viewBox.x} ${docState.viewBox.y} ${docState.viewBox.w} ${docState.viewBox.h}`}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: docState.viewBox.w,
                  height: docState.viewBox.h,
                  transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  overflow: 'visible',
                  pointerEvents: spaceDown ? 'none' : undefined,
                }}
              >
                <rect
                  x={docState.viewBox.x}
                  y={docState.viewBox.y}
                  width={docState.viewBox.w}
                  height={docState.viewBox.h}
                  fill="none"
                  stroke="rgba(56,189,248,0.45)"
                  strokeWidth={inv}
                  strokeDasharray={`${5 * inv} ${4 * inv}`}
                  pointerEvents="none"
                />

                {/* Transparent hit-area covering the entire selection bounding box so dragging gaps/holes moves the selection */}
                {selectedSubs.length > 0 && !nodeEditId && !spaceDown && (() => {
                  const box = getSelectionBounds(selectedSubs);
                  if (!box) return null;
                  return (
                    <rect
                      x={box.minX}
                      y={box.minY}
                      width={Math.max(0.5, box.maxX - box.minX)}
                      height={Math.max(0.5, box.maxY - box.minY)}
                      fill="rgba(2, 132, 199, 0.001)"
                      style={{ cursor: 'move' }}
                      onMouseDown={(e) => {
                        if (spaceDown || e.button === 1) return;
                        if (e.shiftKey || e.metaKey || e.ctrlKey) return;
                        e.stopPropagation();
                        setSelectedNode(null);
                        pushHistory(docState);
                        const origItems = selectedSubs.map((item) => ({
                          id: item.id,
                          origContours: item.contours.map((c) => ({
                            closed: c.closed,
                            nodes: c.nodes.map((n) => ({ ...n })),
                          })),
                        }));
                        setDrag({
                          kind: 'movePath',
                          clickedId: selectedSubs[0].id,
                          startDoc: clientToSvg(e.clientX, e.clientY),
                          moved: false,
                          origItems,
                        });
                      }}
                    />
                  );
                })()}

                {docState.subPaths.map((sp) => {
                  const isSel = selectedSubIds.includes(sp.id);
                  const d = vectorSubPathToSvgD(sp);
                  return (
                    <g key={sp.id}>
                      <path
                        d={d}
                        fill={sp.fill}
                        fillOpacity={sp.fillOpacity}
                        fillRule={sp.fillRule}
                        stroke={sp.stroke !== 'none' && sp.strokeWidth > 0 ? sp.stroke : 'none'}
                        strokeWidth={sp.strokeWidth}
                        strokeOpacity={sp.strokeOpacity}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ cursor: 'move' }}
                        onMouseDown={(e) => {
                          if (spaceDown || e.button === 1) return;
                          e.stopPropagation();
                          const additive = e.shiftKey || e.metaKey || e.ctrlKey;
                          if (additive) {
                            const exists = selectedSubIds.includes(sp.id);
                            setSelectedSubIds((prev) =>
                              exists ? prev.filter((id) => id !== sp.id) : [...prev, sp.id]
                            );
                            setNodeEditId(null);
                            setSelectedNode(null);
                            return;
                          }
                          const alreadySelected = selectedSubIds.includes(sp.id);
                          const moveIds = alreadySelected ? selectedSubIds : [sp.id];
                          if (!alreadySelected) {
                            setSelectedSubIds([sp.id]);
                            setNodeEditId(null);
                          } else if (selectedSubIds.length > 1) {
                            setNodeEditId(null);
                          }
                          setSelectedNode(null);
                          pushHistory(docState);
                          const origItems = docState.subPaths
                            .filter((item) => moveIds.includes(item.id))
                            .map((item) => ({
                              id: item.id,
                              origContours: item.contours.map((c) => ({
                                closed: c.closed,
                                nodes: c.nodes.map((n) => ({ ...n })),
                              })),
                            }));
                          setDrag({
                            kind: 'movePath',
                            clickedId: sp.id,
                            pendingSingleSelectId: alreadySelected && selectedSubIds.length > 1 ? sp.id : undefined,
                            startDoc: clientToSvg(e.clientX, e.clientY),
                            moved: false,
                            origItems,
                          });
                        }}
                        onDoubleClick={(e) => {
                          if (spaceDown) return;
                          e.stopPropagation();
                          setSelectedSubIds([sp.id]);
                          setNodeEditId(sp.id);
                          setSelectedNode(null);
                        }}
                      />
                      {isSel && nodeEditId === sp.id && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth={1.6 * inv}
                          pointerEvents="none"
                        />
                      )}
                    </g>
                  );
                })}

                {drag?.kind === 'boxSelect' && (
                  <rect
                    x={Math.min(drag.startDoc.x, drag.curDoc.x)}
                    y={Math.min(drag.startDoc.y, drag.curDoc.y)}
                    width={Math.abs(drag.curDoc.x - drag.startDoc.x)}
                    height={Math.abs(drag.curDoc.y - drag.startDoc.y)}
                    fill="rgba(56, 189, 248, 0.14)"
                    stroke="#38bdf8"
                    strokeWidth={1.4 * inv}
                    strokeDasharray={`${5 * inv} ${3 * inv}`}
                    pointerEvents="none"
                  />
                )}

                {/* Combined Bounding Box + 8 Resize Handles (normal select mode, single or multi-select) */}
                {selectedSubs.length > 0 && !nodeEditId && (() => {
                  const box = getSelectionBounds(selectedSubs);
                  if (!box) return null;
                  const bx = box.minX;
                  const by = box.minY;
                  const bw = Math.max(0.5, box.maxX - box.minX);
                  const bh = Math.max(0.5, box.maxY - box.minY);
                  const midX = bx + bw / 2;
                  const midY = by + bh / 2;
                  const hs = 8 * inv;
                  const handles: Array<{ key: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'; x: number; y: number; cursor: string }> = [
                    { key: 'nw', x: bx, y: by, cursor: 'nwse-resize' },
                    { key: 'n', x: midX, y: by, cursor: 'ns-resize' },
                    { key: 'ne', x: bx + bw, y: by, cursor: 'nesw-resize' },
                    { key: 'e', x: bx + bw, y: midY, cursor: 'ew-resize' },
                    { key: 'se', x: bx + bw, y: by + bh, cursor: 'nwse-resize' },
                    { key: 's', x: midX, y: by + bh, cursor: 'ns-resize' },
                    { key: 'sw', x: bx, y: by + bh, cursor: 'nesw-resize' },
                    { key: 'w', x: bx, y: midY, cursor: 'ew-resize' },
                  ];
                  return (
                    <g>
                      <rect
                        x={bx}
                        y={by}
                        width={bw}
                        height={bh}
                        fill="none"
                        stroke="#0284c7"
                        strokeWidth={1.6 * inv}
                        pointerEvents="none"
                      />
                      {handles.map((h) => (
                        <rect
                          key={h.key}
                          x={h.x - hs / 2}
                          y={h.y - hs / 2}
                          width={hs}
                          height={hs}
                          rx={1.5 * inv}
                          fill="#ffffff"
                          stroke="#0284c7"
                          strokeWidth={1.6 * inv}
                          style={{ cursor: h.cursor }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            pushHistory(docState);
                            setDrag({
                              kind: 'resizeBox',
                              handle: h.key,
                              origBox: { ...box },
                              origItems: selectedSubs.map((item) => ({
                                id: item.id,
                                origStrokeWidth: item.strokeWidth,
                                origContours: item.contours.map((c) => ({
                                  closed: c.closed,
                                  nodes: c.nodes.map((n) => ({ ...n })),
                                })),
                              })),
                            });
                          }}
                        />
                      ))}
                    </g>
                  );
                })()}

                {/* Interactive anchor points & bezier handles (only in double-click vertex edit mode) */}
                {selectedSub && nodeEditId === selectedSub.id &&
                  selectedSub.contours.map((contour, contourIdx) =>
                    contour.nodes.map((n, nodeIdx) => {
                      const isNodeSel =
                        selectedNode?.contourIdx === contourIdx && selectedNode?.nodeIdx === nodeIdx;
                      const hasIn = Math.hypot(n.inX - n.x, n.inY - n.y) > inv * 1.5;
                      const hasOut = Math.hypot(n.outX - n.x, n.outY - n.y) > inv * 1.5;
                      return (
                        <g key={`${selectedSub.id}-c${contourIdx}-n${nodeIdx}`}>
                          {hasIn && (
                            <>
                              <line x1={n.x} y1={n.y} x2={n.inX} y2={n.inY} stroke="#f59e0b" strokeWidth={1.2 * inv} pointerEvents="none" />
                              <circle
                                cx={n.inX}
                                cy={n.inY}
                                r={3.8 * inv}
                                fill="#f59e0b"
                                stroke="#0f172a"
                                strokeWidth={inv}
                                style={{ cursor: 'pointer' }}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedNode({ contourIdx, nodeIdx });
                                  pushHistory(docState);
                                  setDrag({ kind: 'handle', subPathId: selectedSub.id, contourIdx, nodeIdx, which: 'in', origNode: { ...n } });
                                }}
                              />
                            </>
                          )}
                          {hasOut && (
                            <>
                              <line x1={n.x} y1={n.y} x2={n.outX} y2={n.outY} stroke="#f59e0b" strokeWidth={1.2 * inv} pointerEvents="none" />
                              <circle
                                cx={n.outX}
                                cy={n.outY}
                                r={3.8 * inv}
                                fill="#f59e0b"
                                stroke="#0f172a"
                                strokeWidth={inv}
                                style={{ cursor: 'pointer' }}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedNode({ contourIdx, nodeIdx });
                                  pushHistory(docState);
                                  setDrag({ kind: 'handle', subPathId: selectedSub.id, contourIdx, nodeIdx, which: 'out', origNode: { ...n } });
                                }}
                              />
                            </>
                          )}
                          <rect
                            x={n.x - 4.2 * inv}
                            y={n.y - 4.2 * inv}
                            width={8.4 * inv}
                            height={8.4 * inv}
                            rx={n.smooth ? 4.2 * inv : 0}
                            fill={isNodeSel ? '#ef4444' : '#ffffff'}
                            stroke="#0284c7"
                            strokeWidth={1.6 * inv}
                            style={{ cursor: 'move' }}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedNode({ contourIdx, nodeIdx });
                              pushHistory(docState);
                              setDrag({
                                kind: 'anchor',
                                subPathId: selectedSub.id,
                                contourIdx,
                                nodeIdx,
                                startDoc: clientToSvg(e.clientX, e.clientY),
                                origNode: { ...n },
                              });
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setSelectedNode({ contourIdx, nodeIdx });
                              toggleSelectedNodeSmooth();
                            }}
                          />
                        </g>
                      );
                    })
                  )}
              </svg>
            )}
            </div>
            </div>
          </div>

          {/* Right Inspector Panel */}
          <div
            style={{
              width: 280,
              flexShrink: 0,
              borderLeft: '1px solid var(--border)',
              background: 'var(--bg-panel)',
              padding: 12,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {/* Global Color Palette (stable slot keys so dragging never unmounts the color picker) */}
            {colorSlots.length > 0 && (
              <div className="panel-card">
                <div className="panel-card-title">{tr('전체 색상 일괄 변경', 'Global Colors')}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {colorSlots.map((slot) => (
                    <div key={slot.id} className="field-row" style={{ gap: 8 }}>
                      <ColorPickerButton
                        color={slot.color}
                        onChange={(c) => handleGlobalSlotColor(slot.id, c)}
                        favorites={favoriteColors}
                        onAddFavorite={onAddFavoriteColor}
                        onRemoveFavorite={onRemoveFavoriteColor}
                        onOpenChange={(isOpen) => handlePickerOpenChange(slot.id, isOpen)}
                        anchorToBottomRef={modalFooterRef}
                      />
                      <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', flex: 1 }}>
                        {slot.color.toUpperCase()}
                      </span>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>×{slot.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Node & Shared Property Editing Tools */}
            {primarySelectedSub && (
              <div className="panel-card">
                <div className="panel-card-title">
                  <span>
                    {selectedSubs.length > 1
                      ? tr(`선택 패스 편집 (${selectedSubs.length}개)`, `Selected Paths (${selectedSubs.length})`)
                      : tr('선택 패스 편집', 'Selected Path')}
                  </span>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 22, height: 22, color: 'var(--accent-text)' }}
                    title={selectedSubs.length > 1 ? tr('선택 패스 모두 삭제', 'Delete selected paths') : tr('이 패스 삭제', 'Delete path')}
                    onClick={deleteSelectedSubPaths}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                {selectedSub && (
                  <div className="grid-2" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${nodeEditId === selectedSub.id ? 'btn-active' : ''}`}
                      style={{ gridColumn: '1 / -1' }}
                      onClick={() => {
                        if (nodeEditId === selectedSub.id) {
                          setNodeEditId(null);
                          setSelectedNode(null);
                        } else {
                          setNodeEditId(selectedSub.id);
                          setSelectedNode(null);
                        }
                      }}
                    >
                      {nodeEditId === selectedSub.id
                        ? tr('꼭지점 편집 종료 (Esc)', 'Done Editing Nodes (Esc)')
                        : tr('꼭지점 편집 (더블클릭)', 'Edit Vertices (Double-click)')}
                    </button>
                    {nodeEditId === selectedSub.id && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={selectedNode === null}
                          onClick={toggleSelectedNodeSmooth}
                        >
                          <RotateCcw size={12} /> {tr('직선/곡선', 'Corner/Curve')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={subdivideAfterSelectedNode}
                        >
                          <Plus size={12} /> {tr('점 추가', 'Add Node')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={selectedNode === null || (selectedSub.contours[selectedNode.contourIdx]?.nodes.length ?? 0) <= 2}
                          onClick={deleteSelectedNode}
                        >
                          <Minus size={12} /> {tr('점 삭제', 'Delete Node')}
                        </button>
                      </>
                    )}
                  </div>
                )}

                <div className="field-row" style={{ marginTop: 4 }}>
                  <span className="field-label">{tr('채우기', 'Fill')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={selectedSubs.some((s) => s.fill !== 'none')}
                      onChange={(e) =>
                        updateSelectedSubPaths(
                          {
                            fill: e.target.checked
                              ? (primarySelectedSub.fill === 'none' ? '#000000' : primarySelectedSub.fill)
                              : 'none',
                          },
                          true
                        )
                      }
                    />
                    {selectedSubs.some((s) => s.fill !== 'none') && (
                      <ColorPickerButton
                        color={primarySelectedSub.fill !== 'none' ? primarySelectedSub.fill : '#000000'}
                        onChange={(c) => updateSelectedSubPaths({ fill: c })}
                        favorites={favoriteColors}
                        onAddFavorite={onAddFavoriteColor}
                        onRemoveFavorite={onRemoveFavoriteColor}
                        onOpenChange={(isOpen) => handlePickerOpenChange('path-fill', isOpen)}
                        anchorToBottomRef={modalFooterRef}
                      />
                    )}
                  </div>
                </div>

                <div className="field-row">
                  <span className="field-label">{tr('선 색상', 'Stroke')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={selectedSubs.some((s) => s.stroke !== 'none' && s.strokeWidth > 0)}
                      onChange={(e) =>
                        updateSelectedSubPaths(
                          e.target.checked
                            ? {
                                stroke: primarySelectedSub.stroke === 'none' ? '#000000' : primarySelectedSub.stroke,
                                strokeWidth: Math.max(1, primarySelectedSub.strokeWidth || 2),
                              }
                            : { stroke: 'none', strokeWidth: 0 },
                          true
                        )
                      }
                    />
                    {selectedSubs.some((s) => s.stroke !== 'none' && s.strokeWidth > 0) && (
                      <ColorPickerButton
                        color={primarySelectedSub.stroke !== 'none' ? primarySelectedSub.stroke : '#000000'}
                        onChange={(c) =>
                          updateSelectedSubPaths({
                            stroke: c,
                            strokeWidth: Math.max(1, primarySelectedSub.strokeWidth || 2),
                          })
                        }
                        favorites={favoriteColors}
                        onAddFavorite={onAddFavoriteColor}
                        onRemoveFavorite={onRemoveFavoriteColor}
                        onOpenChange={(isOpen) => handlePickerOpenChange('path-stroke', isOpen)}
                        anchorToBottomRef={modalFooterRef}
                      />
                    )}
                  </div>
                </div>

                {selectedSubs.some((s) => s.stroke !== 'none' && s.strokeWidth > 0) && (
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('선 두께', 'Stroke Width')}</span>
                      <EditableNumberInput
                        value={Number((primarySelectedSub.strokeWidth || 1).toFixed(1))}
                        min={0.5}
                        max={80}
                        allowFloat
                        style={{ width: 52, padding: '2px 4px', fontSize: 12 }}
                        onCommit={(val) => updateSelectedSubPaths({ strokeWidth: val }, true)}
                      />
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={40}
                      step={0.5}
                      value={Math.min(40, primarySelectedSub.strokeWidth || 1)}
                      onChange={(e) => updateSelectedSubPaths({ strokeWidth: Number(e.target.value) })}
                    />
                  </div>
                )}

                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {selectedSubs.length > 1
                    ? tr(
                        '함께 선택된 패스는 드래그/방향키로 동시 이동하며, 채우기·선·삭제가 일괄 적용됩니다.',
                        'Selected paths move together and share fill, stroke, and delete actions.'
                      )
                    : tr(
                        '팁: 드래그 영역 선택, Shift/⌘ 클릭 중복 선택, 앵커/곡선 핸들 드래그(Alt: 대칭 해제)',
                        'Tip: Box drag to select, Shift/⌘-click multi-select, drag anchors/handles (Alt: break symmetry)'
                      )}
                </div>
              </div>
            )}

            {/* Path List */}
            {docState && docState.subPaths.length > 0 && (
              <div className="panel-card" style={{ gap: 4 }}>
                <div className="panel-card-title">{tr(`패스 목록 (${docState.subPaths.length})`, `Paths (${docState.subPaths.length})`)}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 200, overflowY: 'auto' }}>
                  {docState.subPaths.map((sp, i) => {
                    const active = selectedSubIds.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-active' : ''}`}
                        style={{ justifyContent: 'flex-start', gap: 6, fontSize: 12 }}
                        onClick={(e) => {
                          const additive = e.shiftKey || e.metaKey || e.ctrlKey;
                          if (additive) {
                            setSelectedSubIds((prev) =>
                              prev.includes(sp.id) ? prev.filter((id) => id !== sp.id) : [...prev, sp.id]
                            );
                          } else {
                            setSelectedSubIds([sp.id]);
                          }
                          setNodeEditId(null);
                          setSelectedNode(null);
                        }}
                      >
                        <span
                          style={{
                            width: 11,
                            height: 11,
                            borderRadius: 2,
                            background: sp.fill !== 'none' ? sp.fill : 'transparent',
                            border: `1.5px solid ${sp.stroke !== 'none' ? sp.stroke : 'var(--border-strong)'}`,
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          #{i + 1} {sp.label} ({sp.contours.reduce((sum, c) => sum + c.nodes.length, 0)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div ref={modalFooterRef} className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {tr('Option(Alt)+휠: 확대/축소 · Space+드래그: 이동 · 0: 맞춤 · 1: 100%', 'Option(Alt)+Scroll: Zoom · Space+Drag: Pan · 0: Fit · 1: 100%')}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn"
              disabled={isColorPickerOpen}
              onClick={() => {
                if (isColorPickerOpen) return;
                onClose();
              }}
            >
              {tr('취소', 'Cancel')}
            </button>
            <button
              type="button"
              className={isColorPickerOpen ? 'btn' : 'btn btn-primary'}
              disabled={isColorPickerOpen || !docState || docState.subPaths.length === 0}
              onClick={() => {
                if (!docState || isColorPickerOpen) return;
                onApply(buildSvgFromEditableDocument(docState));
              }}
            >
              {tr('적용', 'Apply')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
