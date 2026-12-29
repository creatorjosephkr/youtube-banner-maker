import React, { useEffect, useRef, useState } from 'react';
import { Copy, Pipette, Plus, Trash2, X } from 'lucide-react';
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
}) => {
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });
  const btnRef = useRef<HTMLButtonElement>(null);

  const toggle = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const left = clamp(rect.right - 276, 8, window.innerWidth - 284);
      const top = clamp(rect.bottom + 6, 8, window.innerHeight - 430);
      setPos({ top, left });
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
}) => {
  const { tr } = useI18n();
  const initRgba = parseColor(initialColor);
  const initHsv = rgbToHsv(initRgba.r, initRgba.g, initRgba.b);

  const [hue, setHue] = useState(initHsv.h);
  const [sat, setSat] = useState(initHsv.s);
  const [val, setVal] = useState(initHsv.v);
  const [alpha, setAlpha] = useState(supportsAlpha ? initRgba.a : 1);
  const [hexInput, setHexInput] = useState(rgbaToHex(initRgba, false));
  const [copied, setCopied] = useState(false);

  const popRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const alphaRef = useRef<HTMLDivElement>(null);

  const rgb = hsvToRgb(hue, sat, val);
  const currentCss = rgbaToCss({ ...rgb, a: alpha });
  const currentHex = rgbaToHex({ ...rgb, a: alpha }, false);
  const isFav = favorites.some((f) => colorsApproxEqual(f, currentCss));

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [onClose]);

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
    const up = () => {
      window.removeEventListener('mousemove', update);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', update);
    window.addEventListener('mouseup', up);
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
    const up = () => {
      window.removeEventListener('mousemove', update);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', update);
    window.addEventListener('mouseup', up);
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
    const up = () => {
      window.removeEventListener('mousemove', update);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', update);
    window.addEventListener('mouseup', up);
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

  return (
    <div ref={popRef} className="cp-popover" style={{ top: position.top, left: position.left }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="checker-bg" style={{ width: 42, height: 22, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border-strong)', position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, background: currentCss }} />
          </div>
          <span style={{ fontSize: 13, fontWeight: 700 }}>{tr('컬러 피커', 'Color Picker')}</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {'EyeDropper' in window && (
            <button type="button" className="btn btn-icon btn-sm" onClick={handleEyedropper} title={tr('화면 스포이드', 'Eyedropper')}>
              <Pipette size={13} />
            </button>
          )}
          <button type="button" className="btn btn-icon btn-sm" onClick={copyHex} title={tr('HEX 복사', 'Copy HEX')}>
            <Copy size={13} />
          </button>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={13} />
          </button>
        </div>
      </div>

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
    </div>
  );
};
