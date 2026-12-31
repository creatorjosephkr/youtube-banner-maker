import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Pipette, Plus, Trash2 } from 'lucide-react';
import { clamp, colorsApproxEqual, hsvToRgb, parseColor, rgbaToCss, rgbaToHex, rgbToHsv } from '../utils/color';
import { EditableNumberInput, EditableTextInput } from './EditableInputs';
import { useI18n } from '../i18n';

interface ColorPickerButtonProps {
  color: string;
  onChange: (color: string) => void;
  favorites: string[];
  onAddFavorite: (color: string) => void;
  onRemoveFavorite: (color: string) => void;
  supportsAlpha?: boolean;
  showHex?: boolean;
  title?: string;
  onOpenChange?: (open: boolean) => void;
  anchorToBottomRef?: React.RefObject<HTMLElement | null>;
}

export const ColorPickerButton: React.FC<ColorPickerButtonProps> = ({
  color,
  onChange,
  favorites,
  onAddFavorite,
  onRemoveFavorite,
  supportsAlpha = true,
  showHex = true,
  title,
  onOpenChange,
  anchorToBottomRef,
}) => {
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef(false);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (openRef.current !== open) {
      openRef.current = open;
      onOpenChangeRef.current?.(open);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (openRef.current) {
        openRef.current = false;
        onOpenChangeRef.current?.(false);
      }
    };
  }, []);

  const toggle = () => {
    if (!open) {
      if (anchorToBottomRef?.current) {
        const aRect = anchorToBottomRef.current.getBoundingClientRect();
        const left = clamp(aRect.right - 278, 8, Math.max(8, window.innerWidth - 284));
        const top = clamp(aRect.bottom - 470, 8, Math.max(8, window.innerHeight - 470));
        setPos({ top, left });
      } else if (btnRef.current) {
        const rect = btnRef.current.getBoundingClientRect();
        const left = clamp(rect.right - 276, 8, window.innerWidth - 284);
        const top = clamp(rect.bottom + 6, 8, window.innerHeight - 470);
        setPos({ top, left });
      }
    }
    setOpen((o) => !o);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="btn btn-sm"
        onClick={toggle}
        title={title || tr('색상 선택', 'Pick Color')}
        style={{ gap: 6, padding: '0 6px' }}
      >
        <span
          className="checker-bg"
          style={{
            width: 18,
            height: 16,
            borderRadius: 3,
            border: '1px solid var(--border-strong)',
            overflow: 'hidden',
            display: 'inline-block',
            position: 'relative',
          }}
        >
          <span style={{ position: 'absolute', inset: 0, background: color }} />
        </span>
        {showHex && (
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
            {rgbaToHex(parseColor(color), false)}
          </span>
        )}
      </button>

      {open && (
        <PhotoshopColorPickerPopover
          initialColor={color}
          position={pos}
          supportsAlpha={supportsAlpha}
          favorites={favorites}
          onChange={onChange}
          onAddFavorite={onAddFavorite}
          onRemoveFavorite={onRemoveFavorite}
          onClose={() => setOpen(false)}
          anchorToBottomRef={anchorToBottomRef}
        />
      )}
    </>
  );
};

interface PopoverProps {
  initialColor: string;
  position: { top: number; left: number };
  supportsAlpha: boolean;
  favorites: string[];
  onChange: (color: string) => void;
  onAddFavorite: (color: string) => void;
  onRemoveFavorite: (color: string) => void;
  onClose: () => void;
  anchorToBottomRef?: React.RefObject<HTMLElement | null>;
}

const PhotoshopColorPickerPopover: React.FC<PopoverProps> = ({
  initialColor,
  position,
  supportsAlpha,
  favorites,
  onChange,
  onAddFavorite,
  onRemoveFavorite,
  onClose,
  anchorToBottomRef,
}) => {
  const { tr } = useI18n();
  const originalColorRef = useRef(initialColor);
  const initRgba = parseColor(initialColor);
  const initHsv = rgbToHsv(initRgba.r, initRgba.g, initRgba.b);

  const [hue, setHue] = useState(initHsv.h);
  const [sat, setSat] = useState(initHsv.s);
  const [val, setVal] = useState(initHsv.v);
  const [alpha, setAlpha] = useState(supportsAlpha ? initRgba.a : 1);
  const [hexInput, setHexInput] = useState(rgbaToHex(initRgba, false));
  const [copied, setCopied] = useState(false);
  const [pickingCanvas, setPickingCanvas] = useState(false);
  const [pickPreview, setPickPreview] = useState<{ x: number; y: number; hex: string } | null>(null);
  const [popPos, setPopPos] = useState<{ top: number; left: number }>(position);
  const [draggingWin, setDraggingWin] = useState(false);

  const popRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const alphaRef = useRef<HTMLDivElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const anchor = anchorToBottomRef?.current;
    const pop = popRef.current;
    if (!anchor || !pop) return;
    const aRect = anchor.getBoundingClientRect();
    const pRect = pop.getBoundingClientRect();
    const left = clamp(aRect.right - pRect.width - 2, 8, Math.max(8, window.innerWidth - pRect.width - 8));
    const top = clamp(aRect.bottom - pRect.height - 2, 8, Math.max(8, window.innerHeight - pRect.height - 8));
    setPopPos({ left: Math.round(left), top: Math.round(top) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startWindowDrag = (
    onMove: (ev: MouseEvent) => void,
    onEnd?: () => void
  ) => {
    dragCleanupRef.current?.();
    let ended = false;
    const endDrag = () => {
      if (ended) return;
      ended = true;
      window.removeEventListener('mousemove', moveHandler, true);
      window.removeEventListener('mouseup', endDrag, true);
      window.removeEventListener('pointerup', endDrag, true);
      window.removeEventListener('blur', endDrag);
      if (dragCleanupRef.current === endDrag) {
        dragCleanupRef.current = null;
      }
      onEnd?.();
    };
    const moveHandler = (ev: MouseEvent) => {
      if (ev.buttons === 0) {
        endDrag();
        return;
      }
      onMove(ev);
    };
    dragCleanupRef.current = endDrag;
    window.addEventListener('mousemove', moveHandler, true);
    window.addEventListener('mouseup', endDrag, true);
    window.addEventListener('pointerup', endDrag, true);
    window.addEventListener('blur', endDrag);
  };

  const handleCancel = () => {
    dragCleanupRef.current?.();
    onChange(originalColorRef.current);
    onClose();
  };

  const rgb = hsvToRgb(hue, sat, val);
  const currentCss = rgbaToCss({ ...rgb, a: alpha });
  const currentHex = rgbaToHex({ ...rgb, a: alpha }, false);
  const isFav = favorites.some((f) => colorsApproxEqual(f, currentCss));

  useEffect(() => {
    if (pickingCanvas) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [onClose, pickingCanvas]);

  useEffect(() => {
    if (!pickingCanvas) {
      setPickPreview(null);
      return;
    }

    const sampleAtClient = (clientX: number, clientY: number): string | null => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-main-canvas="true"]');
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const px = clamp(Math.floor(((clientX - rect.left) / rect.width) * canvas.width), 0, canvas.width - 1);
      const py = clamp(Math.floor(((clientY - rect.top) / rect.height) * canvas.height), 0, canvas.height - 1);
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      try {
        const data = ctx.getImageData(px, py, 1, 1).data;
        return rgbaToHex({ r: data[0], g: data[1], b: data[2], a: 1 }, false);
      } catch {
        return null;
      }
    };

    const prevCursor = document.body.style.cursor;
    document.body.style.cursor = 'crosshair';

    const onMove = (e: MouseEvent) => {
      const hex = sampleAtClient(e.clientX, e.clientY);
      if (hex) {
        setPickPreview({ x: e.clientX, y: e.clientY, hex });
      } else {
        setPickPreview(null);
      }
    };

    const onDown = (e: MouseEvent) => {
      // Allow clicking the pipette button inside the popover to toggle off
      if (popRef.current && popRef.current.contains(e.target as Node)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.button === 0) {
        const hex = sampleAtClient(e.clientX, e.clientY);
        if (hex) {
          applyHex(hex);
        }
      }
      setPickingCanvas(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setPickingCanvas(false);
      }
    };

    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('mousedown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.cursor = prevCursor;
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [pickingCanvas, alpha]);

  const emit = (h: number, s: number, v: number, a: number) => {
    const c = hsvToRgb(h, s, v);
    const css = rgbaToCss({ ...c, a: supportsAlpha ? a : 1 });
    setHexInput(rgbaToHex({ ...c, a }, false));
    onChange(css);
  };

  const handleSvDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const update = (ev: MouseEvent) => {
      const rect = svRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ns = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
      const nv = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1);
      setSat(ns);
      setVal(nv);
      emit(hue, ns, nv, alpha);
    };
    update(e.nativeEvent);
    startWindowDrag(update);
  };

  const handleHueDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const update = (ev: MouseEvent) => {
      const rect = hueRef.current?.getBoundingClientRect();
      if (!rect) return;
      const nh = clamp((ev.clientY - rect.top) / rect.height, 0, 1) * 360;
      setHue(nh);
      emit(nh, sat, val, alpha);
    };
    update(e.nativeEvent);
    startWindowDrag(update);
  };

  const handleAlphaDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const update = (ev: MouseEvent) => {
      const rect = alphaRef.current?.getBoundingClientRect();
      if (!rect) return;
      const na = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
      setAlpha(na);
      emit(hue, sat, val, na);
    };
    update(e.nativeEvent);
    startWindowDrag(update);
  };

  const applyHex = (raw: string) => {
    setHexInput(raw);
    const clean = raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) {
      const c = parseColor(clean);
      const nhsv = rgbToHsv(c.r, c.g, c.b);
      setHue(nhsv.h);
      setSat(nhsv.s);
      setVal(nhsv.v);
      onChange(rgbaToCss({ ...c, a: alpha }));
    }
  };

  const applyRgb = (channel: 'r' | 'g' | 'b', v: number) => {
    const next = { ...rgb, [channel]: clamp(Math.round(v) || 0, 0, 255) };
    const nhsv = rgbToHsv(next.r, next.g, next.b);
    setHue(nhsv.h);
    setSat(nhsv.s);
    setVal(nhsv.v);
    emit(nhsv.h, nhsv.s, nhsv.v, alpha);
  };

  const handleEyedropper = async () => {
    const mainCanvas = document.querySelector<HTMLCanvasElement>('canvas[data-main-canvas="true"]');
    if (mainCanvas) {
      setPickingCanvas((prev) => !prev);
      return;
    }
    if ('EyeDropper' in window) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const dropper = new (window as any).EyeDropper();
        const result = await dropper.open();
        if (result?.sRGBHex) applyHex(result.sRGBHex);
      } catch {
        // canceled
      }
    }
  };

  const copyHex = () => {
    navigator.clipboard?.writeText(currentHex);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const handleHeaderDrag = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origLeft = popPos.left;
    const origTop = popPos.top;
    const rect = popRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 276;
    const h = rect?.height ?? 400;
    setDraggingWin(true);

    const onMove = (ev: MouseEvent) => {
      const nextLeft = clamp(origLeft + (ev.clientX - startX), 8, Math.max(8, window.innerWidth - w - 8));
      const nextTop = clamp(origTop + (ev.clientY - startY), 8, Math.max(8, window.innerHeight - Math.min(h, 60) - 8));
      setPopPos({ left: Math.round(nextLeft), top: Math.round(nextTop) });
    };
    startWindowDrag(onMove, () => setDraggingWin(false));
  };

  return (
    <>
    {createPortal(
    <div
      ref={popRef}
      className="cp-popover"
      style={{ top: popPos.top, left: popPos.left }}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        onMouseDown={handleHeaderDrag}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: draggingWin ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="checker-bg" style={{ width: 42, height: 22, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border-strong)', position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, background: currentCss }} />
          </div>
          <span style={{ fontSize: 13, fontWeight: 700 }}>{tr('색상 선택', 'Color Picker')}</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`btn btn-icon btn-sm ${pickingCanvas ? 'btn-active' : ''}`}
            onClick={handleEyedropper}
            title={tr('캔버스에서 색상 추출 (스포이드)', 'Pick color from canvas (Eyedropper)')}
          >
            <Pipette size={13} />
          </button>
          <button type="button" className="btn btn-icon btn-sm" onClick={copyHex} title={tr('HEX 복사', 'Copy HEX')}>
            <Copy size={13} />
          </button>
        </div>
      </div>

      {pickingCanvas && (
        <div
          style={{
            fontSize: 12,
            color: 'var(--accent-text)',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: 5,
            padding: '4px 7px',
            textAlign: 'center',
          }}
        >
          {tr('캔버스에서 원하는 색상을 클릭하세요 (Esc: 취소)', 'Click any color on the canvas (Esc: cancel)')}
        </div>
      )}

      {copied && <div style={{ fontSize: 12.5, color: 'var(--ok)', textAlign: 'right' }}>{tr('HEX 복사됨', 'HEX Copied')}</div>}

      {/* Saturation/Value square + Hue slider */}
      <div style={{ display: 'flex', gap: 8 }}>
        <div
          ref={svRef}
          onMouseDown={handleSvDrag}
          style={{
            flex: 1,
            height: 168,
            position: 'relative',
            borderRadius: 6,
            cursor: 'crosshair',
            backgroundColor: `hsl(${hue}, 100%, 50%)`,
            backgroundImage:
              'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: `${sat * 100}%`,
              top: `${(1 - val) * 100}%`,
              width: 14,
              height: 14,
              marginLeft: -7,
              marginTop: -7,
              borderRadius: '50%',
              border: '2px solid #fff',
              boxShadow: '0 0 0 1px rgba(0,0,0,0.75)',
              pointerEvents: 'none',
            }}
          />
        </div>
        <div
          ref={hueRef}
          onMouseDown={handleHueDrag}
          style={{
            width: 20,
            height: 168,
            borderRadius: 6,
            position: 'relative',
            cursor: 'ns-resize',
            background:
              'linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: -2,
              right: -2,
              top: `${(hue / 360) * 100}%`,
              height: 5,
              marginTop: -2.5,
              background: '#fff',
              border: '1px solid #000',
              borderRadius: 2,
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>

      {/* Alpha bar */}
      {supportsAlpha && (
        <div
          ref={alphaRef}
          className="checker-bg"
          onMouseDown={handleAlphaDrag}
          style={{
            height: 16,
            borderRadius: 5,
            position: 'relative',
            cursor: 'ew-resize',
            border: '1px solid var(--border-strong)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(to right, rgba(${rgb.r},${rgb.g},${rgb.b},0), rgb(${rgb.r},${rgb.g},${rgb.b}))`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: -1,
              bottom: -1,
              left: `${alpha * 100}%`,
              width: 6,
              marginLeft: -3,
              background: '#fff',
              border: '1px solid #000',
              borderRadius: 2,
              pointerEvents: 'none',
            }}
          />
        </div>
      )}

      {/* HEX & RGB inputs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr 1fr', gap: 5 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12.5, color: 'var(--text-secondary)' }}>
          HEX
          <EditableTextInput
            className="input"
            style={{ fontFamily: 'var(--font-mono)', padding: '3px 6px' }}
            value={hexInput}
            onCommit={(val) => applyHex(val)}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12.5, color: 'var(--text-secondary)' }}>
          R
          <EditableNumberInput
            className="input"
            min={0}
            max={255}
            style={{ fontFamily: 'var(--font-mono)', padding: '3px 4px', width: '100%' }}
            value={rgb.r}
            onCommit={(val) => applyRgb('r', val)}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12.5, color: 'var(--text-secondary)' }}>
          G
          <EditableNumberInput
            className="input"
            min={0}
            max={255}
            style={{ fontFamily: 'var(--font-mono)', padding: '3px 4px', width: '100%' }}
            value={rgb.g}
            onCommit={(val) => applyRgb('g', val)}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12.5, color: 'var(--text-secondary)' }}>
          B
          <EditableNumberInput
            className="input"
            min={0}
            max={255}
            style={{ fontFamily: 'var(--font-mono)', padding: '3px 4px', width: '100%' }}
            value={rgb.b}
            onCommit={(val) => applyRgb('b', val)}
          />
        </label>
      </div>

      {/* User registered favorite colors */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{tr('사용자 색상', 'Saved Colors')} ({favorites.length})</span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isFav}
            onClick={() => onAddFavorite(currentCss)}
          >
            <Plus size={12} /> {tr('색상 등록', 'Save Color')}
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {favorites.map((fav, idx) => (
            <div key={`${fav}-${idx}`} style={{ position: 'relative' }} className="fav-swatch">
              <button
                type="button"
                className="checker-bg"
                title={`${fav} (${tr('우클릭 삭제', 'Right-click to remove')})`}
                onClick={() => {
                  const c = parseColor(fav);
                  const nh = rgbToHsv(c.r, c.g, c.b);
                  setHue(nh.h);
                  setSat(nh.s);
                  setVal(nh.v);
                  setAlpha(supportsAlpha ? c.a : 1);
                  setHexInput(rgbaToHex(c, false));
                  onChange(fav);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onRemoveFavorite(fav);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 5,
                  border: colorsApproxEqual(fav, currentCss)
                    ? '2px solid var(--accent)'
                    : '1px solid var(--border-strong)',
                  padding: 0,
                  cursor: 'pointer',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <span style={{ position: 'absolute', inset: 0, background: fav }} />
              </button>
            </div>
          ))}
          {favorites.length > 0 && (
            <button
              type="button"
              className="btn btn-icon btn-sm"
              style={{ width: 24, height: 24 }}
              title={tr('현재 선택된 사용자 색상 삭제', 'Delete selected saved color')}
              disabled={!isFav}
              onClick={() => onRemoveFavorite(currentCss)}
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 6,
          borderTop: '1px solid var(--border)',
          paddingTop: 8,
        }}
      >
        <button
          type="button"
          className="btn btn-sm"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleCancel();
          }}
        >
          {tr('취소', 'Cancel')}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            dragCleanupRef.current?.();
            onClose();
          }}
        >
          {tr('적용하고 닫기', 'Apply & Close')}
        </button>
      </div>
    </div>,
    document.body
    )}
    {pickingCanvas &&
      pickPreview &&
      createPortal(
        <div
          style={{
            position: 'fixed',
            left: pickPreview.x + 18,
            top: pickPreview.y + 18,
            zIndex: 9999,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 8px 4px 5px',
            borderRadius: 999,
            background: 'rgba(15, 17, 23, 0.92)',
            border: '1px solid rgba(255,255,255,0.22)',
            boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
            color: '#ffffff',
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
          }}
        >
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: pickPreview.hex,
              border: '1.5px solid #ffffff',
              display: 'inline-block',
              flexShrink: 0,
            }}
          />
          <span>{pickPreview.hex}</span>
        </div>,
        document.body
      )}
    </>
  );
};
