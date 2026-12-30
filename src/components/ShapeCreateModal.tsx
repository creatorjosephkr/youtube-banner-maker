import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Circle, Link2, RefreshCw, Square, Unlink2, X } from 'lucide-react';
import type { BannerDocument, StrokeAlign } from '../types/editor';
import { useI18n } from '../i18n';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { EditableNumberInput } from './EditableInputs';
import { getContrastColorForBackground, parseColor, rgbaToCss } from '../utils/color';
import { pickRandomPreviewImageKey, previewImageModules } from '../utils/previewImages';

type PreviewBgMode = 'canvas' | 'solid' | 'transparent' | 'image';

export interface ShapeCreateValues {
  kind: 'rectangle' | 'ellipse';
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  fillEnabled: boolean;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  strokeAlign: StrokeAlign;
  cornerRadius: number;
  opacity: number;
}

interface ShapeCreateModalProps {
  kind: 'rectangle' | 'ellipse';
  centerX: number;
  centerY: number;
  canvasBg: BannerDocument['background'];
  defaultColor?: string;
  favoriteColors: string[];
  onAddFavoriteColor: (c: string) => void;
  onRemoveFavoriteColor: (c: string) => void;
  onCreate: (values: ShapeCreateValues) => void;
  onClose: () => void;
}

export const ShapeCreateModal: React.FC<ShapeCreateModalProps> = ({
  kind,
  centerX,
  centerY,
  canvasBg,
  defaultColor,
  favoriteColors,
  onAddFavoriteColor,
  onRemoveFavoriteColor,
  onCreate,
  onClose,
}) => {
  const { tr } = useI18n();
  const initialColor = defaultColor ?? getContrastColorForBackground(canvasBg);
  const [width, setWidth] = useState(260);
  const [height, setHeight] = useState(kind === 'ellipse' ? 260 : 180);
  const [lockRatio, setLockRatio] = useState(kind === 'ellipse');
  const [ratio, setRatio] = useState(kind === 'ellipse' ? 1 : 260 / 180);
  const [fillEnabled, setFillEnabled] = useState(true);
  const [fillColor, setFillColor] = useState(initialColor);
  const [fillOpacity, setFillOpacity] = useState(100);
  const [strokeEnabled, setStrokeEnabled] = useState(false);
  const [strokeColor, setStrokeColor] = useState(initialColor);
  const [strokeWidth, setStrokeWidth] = useState(1);
  const [strokeOpacity, setStrokeOpacity] = useState(100);
  const [strokeAlign, setStrokeAlign] = useState<StrokeAlign>('center');
  const [cornerRadius, setCornerRadius] = useState(0);

  const [bgMode, setBgMode] = useState<PreviewBgMode>('canvas');
  const [solidBgColor, setSolidBgColor] = useState('#1f2430');
  const [randomImageKey, setRandomImageKey] = useState<string | null>(null);
  const [randomImageUrl, setRandomImageUrl] = useState<string | null>(null);

  const pickRandomImage = useCallback((excludeKey?: string | null) => {
    const nextKey = pickRandomPreviewImageKey(excludeKey);
    if (nextKey) setRandomImageKey(nextKey);
  }, []);

  useEffect(() => {
    if (bgMode === 'image' && !randomImageKey) {
      pickRandomImage();
    }
  }, [bgMode, randomImageKey, pickRandomImage]);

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
    if (bgMode === 'transparent') {
      return {
        backgroundImage:
          'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        backgroundColor: '#f1f5f9',
      };
    }
    if (bgMode === 'solid') {
      return { backgroundColor: solidBgColor };
    }
    if (bgMode === 'image') {
      return randomImageUrl
        ? {
            backgroundImage: `url("${randomImageUrl}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundColor: '#000000',
          }
        : { backgroundColor: '#000000' };
    }
    // 'canvas'
    if (canvasBg.mode === 'transparent') {
      return {
        backgroundImage:
          'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        backgroundColor: '#f1f5f9',
      };
    }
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
  }, [bgMode, solidBgColor, randomImageUrl, canvasBg]);

  // Scale preview shape cleanly inside wider 16:9 preview box (~496x279)
  const maxPrevW = 420;
  const maxPrevH = 228;
  const safeW = Math.max(20, width);
  const safeH = Math.max(20, height);
  const scale = Math.min(maxPrevW / safeW, maxPrevH / safeH, 1.4);
  const prevW = Math.max(12, safeW * scale);
  const prevH = Math.max(12, safeH * scale);
  const prevStrokeW = strokeEnabled ? strokeWidth * scale : 0;
  const prevRadius = Math.min(cornerRadius * scale, Math.min(prevW, prevH) / 2);

  const applyOpacityToColor = (color: string, pct: number) => {
    const a = Math.max(0, Math.min(1, pct / 100));
    if (a >= 1) return color;
    const rgba = parseColor(color);
    return rgbaToCss({ ...rgba, a });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      kind,
      centerX,
      centerY,
      width: Math.max(20, Math.round(width)),
      height: Math.max(20, Math.round(height)),
      fillEnabled,
      fillColor: applyOpacityToColor(fillColor, fillOpacity),
      strokeColor: applyOpacityToColor(strokeColor, strokeOpacity),
      strokeWidth: strokeEnabled ? Math.max(0, Math.round(strokeWidth)) : 0,
      strokeAlign,
      cornerRadius: Math.max(0, Math.round(cornerRadius)),
      opacity: 1,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal-card"
        style={{ width: 860, maxWidth: '95vw' }}
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {kind === 'rectangle' ? <Square size={15} color="var(--accent)" /> : <Circle size={15} color="var(--accent)" />}
            <span>
              {kind === 'rectangle'
                ? tr('사각형 만들기', 'Create Rectangle')
                : tr('원 만들기', 'Create Circle / Ellipse')}
            </span>
          </div>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={14} />
          </button>
        </div>

        <div
          className="modal-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 316px',
            gap: 18,
            alignItems: 'start',
            minHeight: 412,
          }}
        >
          {/* Left: Live Shape Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
              {(
                [
                  { id: 'canvas', label: tr('캔버스', 'Canvas') },
                  { id: 'solid', label: tr('단색', 'Solid') },
                  { id: 'transparent', label: tr('투명', 'Alpha') },
                  { id: 'image', label: tr('이미지', 'Image') },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`btn btn-sm ${bgMode === m.id ? 'btn-active' : ''}`}
                  style={{ padding: '0 4px', fontSize: 12.5 }}
                  onClick={() => setBgMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div
              style={{
                width: '100%',
                aspectRatio: '16 / 9',
                borderRadius: 10,
                border: '1px solid var(--border)',
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                ...previewBgStyle,
              }}
            >
              <svg
                width={prevW + prevStrokeW * 2 + 8}
                height={prevH + prevStrokeW * 2 + 8}
                viewBox={`0 0 ${prevW + prevStrokeW * 2 + 8} ${prevH + prevStrokeW * 2 + 8}`}
                style={{ overflow: 'visible' }}
              >
                {(() => {
                  const baseX = prevStrokeW + 4;
                  const baseY = prevStrokeW + 4;
                  const delta =
                    strokeEnabled && strokeWidth > 0
                      ? strokeAlign === 'inside'
                        ? -prevStrokeW / 2
                        : strokeAlign === 'outside'
                          ? prevStrokeW / 2
                          : 0
                      : 0;
                  const strokeW = Math.max(0, prevW + delta * 2);
                  const strokeH = Math.max(0, prevH + delta * 2);
                  const strokeR = prevRadius > 0 ? Math.max(0, prevRadius + delta) : 0;
                  return kind === 'rectangle' ? (
                    <>
                      <rect
                        x={baseX}
                        y={baseY}
                        width={prevW}
                        height={prevH}
                        rx={prevRadius}
                        ry={prevRadius}
                        fill={fillEnabled ? fillColor : 'none'}
                        fillOpacity={fillOpacity / 100}
                      />
                      {strokeEnabled && strokeWidth > 0 && (
                        <rect
                          x={baseX - delta}
                          y={baseY - delta}
                          width={strokeW}
                          height={strokeH}
                          rx={strokeR}
                          ry={strokeR}
                          fill="none"
                          stroke={strokeColor}
                          strokeOpacity={strokeOpacity / 100}
                          strokeWidth={prevStrokeW}
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <ellipse
                        cx={baseX + prevW / 2}
                        cy={baseY + prevH / 2}
                        rx={prevW / 2}
                        ry={prevH / 2}
                        fill={fillEnabled ? fillColor : 'none'}
                        fillOpacity={fillOpacity / 100}
                      />
                      {strokeEnabled && strokeWidth > 0 && (
                        <ellipse
                          cx={baseX + prevW / 2}
                          cy={baseY + prevH / 2}
                          rx={Math.max(0, prevW / 2 + delta)}
                          ry={Math.max(0, prevH / 2 + delta)}
                          fill="none"
                          stroke={strokeColor}
                          strokeOpacity={strokeOpacity / 100}
                          strokeWidth={prevStrokeW}
                        />
                      )}
                    </>
                  );
                })()}
              </svg>

              {bgMode === 'image' && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    position: 'absolute',
                    left: 8,
                    bottom: 8,
                    background: 'rgba(15, 18, 24, 0.78)',
                    color: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.2)',
                    padding: '0 8px',
                    height: 24,
                    fontSize: 12.5,
                  }}
                  onClick={() => pickRandomImage(randomImageKey)}
                  title={tr('다른 이미지 보기', 'Change random image')}
                >
                  <RefreshCw size={11} />
                  <span>{tr('변경', 'Change')}</span>
                </button>
              )}
            </div>

            {bgMode === 'solid' && (
              <div className="field-row" style={{ fontSize: 12.5 }}>
                <span className="field-label">{tr('미리보기 배경색', 'Preview BG')}</span>
                <ColorPickerButton
                  color={solidBgColor}
                  onChange={setSolidBgColor}
                  favorites={favoriteColors}
                  onAddFavorite={onAddFavoriteColor}
                  onRemoveFavorite={onRemoveFavoriteColor}
                />
              </div>
            )}

            {bgMode === 'image' && (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'right' }}>
                {tr('이미지 출처: 픽사베이(Pixabay)', 'Image source: Pixabay')}
              </div>
            )}

            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', fontFamily: 'var(--font-mono)' }}>
              {Math.round(width)} × {Math.round(height)} px
            </div>
          </div>

          {/* Right: Shape Properties */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', alignItems: 'center', gap: 6 }}>
              <div className="field-row" style={{ gap: 6 }}>
                <span className="field-label">{tr('너비', 'Width')}</span>
                <EditableNumberInput
                  value={width}
                  min={20}
                  max={2560}
                  style={{ width: 72 }}
                  onCommit={(val) => {
                    const nextW = Math.max(20, Math.round(val));
                    setWidth(nextW);
                    if (lockRatio) {
                      setHeight(Math.max(20, Math.min(1440, Math.round(nextW / Math.max(0.05, ratio)))));
                    } else {
                      setRatio(nextW / Math.max(1, height));
                    }
                  }}
                />
              </div>
              <button
                type="button"
                className={`btn btn-icon btn-sm ${lockRatio ? 'btn-active' : ''}`}
                style={{ width: 26, height: 26, padding: 0 }}
                title={lockRatio ? tr('가로:세로 비율 유지 해제', 'Unlock aspect ratio') : tr('가로:세로 비율 유지', 'Lock aspect ratio')}
                onClick={() => {
                  if (!lockRatio) setRatio(width / Math.max(1, height));
                  setLockRatio((v) => !v);
                }}
              >
                {lockRatio ? <Link2 size={13} /> : <Unlink2 size={13} />}
              </button>
              <div className="field-row" style={{ gap: 6 }}>
                <span className="field-label">{tr('높이', 'Height')}</span>
                <EditableNumberInput
                  value={height}
                  min={20}
                  max={1440}
                  style={{ width: 72 }}
                  onCommit={(val) => {
                    const nextH = Math.max(20, Math.round(val));
                    setHeight(nextH);
                    if (lockRatio) {
                      setWidth(Math.max(20, Math.min(2560, Math.round(nextH * ratio))));
                    } else {
                      setRatio(width / Math.max(1, nextH));
                    }
                  }}
                />
              </div>
            </div>

            <label className="field-row" style={{ cursor: 'pointer' }}>
              <span>{kind === 'rectangle' ? tr('정사각형 비율 고정', 'Lock Square (1:1)') : tr('정원 비율 고정', 'Lock Circle (1:1)')}</span>
              <input
                type="checkbox"
                checked={lockRatio && Math.abs(width - height) <= 1}
                onChange={(e) => {
                  if (e.target.checked) {
                    setHeight(width);
                    setRatio(1);
                    setLockRatio(true);
                  } else {
                    setLockRatio(false);
                  }
                }}
              />
            </label>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label className="field-row" style={{ cursor: 'pointer' }}>
                <span>{tr('채우기', 'Fill')}</span>
                <input
                  type="checkbox"
                  checked={fillEnabled}
                  onChange={(e) => setFillEnabled(e.target.checked)}
                />
              </label>

              {fillEnabled && (
                <>
                  <div className="field-row">
                    <span className="field-label">{tr('채우기 색', 'Fill Color')}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ColorPickerButton
                        color={fillColor}
                        onChange={setFillColor}
                        favorites={favoriteColors}
                        onAddFavorite={onAddFavoriteColor}
                        onRemoveFavorite={onRemoveFavoriteColor}
                        showHex={false}
                      />
                      <input
                        type="text"
                        className="input"
                        value={fillColor.toUpperCase()}
                        onChange={(e) => setFillColor(e.target.value)}
                        style={{ width: 78, padding: '2px 6px', fontSize: 12.5, fontFamily: 'var(--font-mono)' }}
                        aria-label={tr('채우기 색 코드', 'Fill color hex')}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr) 56px', alignItems: 'center', gap: 8 }}>
                    <span className="field-label" style={{ whiteSpace: 'nowrap' }}>{tr('면 투명도', 'Fill Opacity')}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={fillOpacity}
                      onChange={(e) => setFillOpacity(Number(e.target.value))}
                    />
                    <EditableNumberInput
                      value={fillOpacity}
                      min={0}
                      max={100}
                      style={{ width: '100%', padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={setFillOpacity}
                    />
                  </div>
                </>
              )}

              <label className="field-row" style={{ cursor: 'pointer', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                <span>{tr('선', 'Stroke')}</span>
                <input
                  type="checkbox"
                  checked={strokeEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setStrokeEnabled(checked);
                    if (checked && strokeWidth <= 0) setStrokeWidth(1);
                  }}
                />
              </label>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  opacity: strokeEnabled ? 1 : 0.45,
                  transition: 'opacity 120ms ease',
                }}
              >
                <div className="field-row">
                  <span className="field-label">{tr('선 색', 'Stroke Color')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ColorPickerButton
                      color={strokeColor}
                      onChange={(c) => {
                        setStrokeColor(c);
                        if (!strokeEnabled) {
                          setStrokeEnabled(true);
                          if (strokeWidth <= 0) setStrokeWidth(1);
                        }
                      }}
                      favorites={favoriteColors}
                      onAddFavorite={onAddFavoriteColor}
                      onRemoveFavorite={onRemoveFavoriteColor}
                      showHex={false}
                    />
                    <input
                      type="text"
                      className="input"
                      value={strokeColor.toUpperCase()}
                      onChange={(e) => {
                        setStrokeColor(e.target.value);
                        if (!strokeEnabled) {
                          setStrokeEnabled(true);
                          if (strokeWidth <= 0) setStrokeWidth(1);
                        }
                      }}
                      style={{ width: 78, padding: '2px 6px', fontSize: 12.5, fontFamily: 'var(--font-mono)' }}
                      aria-label={tr('선 색 코드', 'Stroke color hex')}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr) 56px', alignItems: 'center', gap: 8 }}>
                  <span className="field-label" style={{ whiteSpace: 'nowrap' }}>{tr('선 두께', 'Stroke Width')}</span>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    value={strokeWidth}
                    onChange={(e) => {
                      setStrokeWidth(Number(e.target.value));
                      if (!strokeEnabled) setStrokeEnabled(true);
                    }}
                  />
                  <EditableNumberInput
                    value={strokeWidth}
                    min={1}
                    max={40}
                    style={{ width: '100%', padding: '2px 4px', fontSize: 12.5 }}
                    onCommit={(val) => {
                      setStrokeWidth(val);
                      if (!strokeEnabled) setStrokeEnabled(true);
                    }}
                  />
                </div>

                <div className="field-row">
                  <span className="field-label">{tr('선 위치', 'Position')}</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, width: 156 }}>
                    {(
                      [
                        { id: 'inside', label: tr('내부', 'In') },
                        { id: 'center', label: tr('중간', 'Mid') },
                        { id: 'outside', label: tr('외부', 'Out') },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        className={`btn btn-sm ${strokeAlign === pos.id ? 'btn-active' : ''}`}
                        style={{ padding: '0 4px', fontSize: 12.5, height: 24 }}
                        onClick={() => {
                          setStrokeAlign(pos.id);
                          if (!strokeEnabled) {
                            setStrokeEnabled(true);
                            if (strokeWidth <= 0) setStrokeWidth(1);
                          }
                        }}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr) 56px', alignItems: 'center', gap: 8 }}>
                  <span className="field-label" style={{ whiteSpace: 'nowrap' }}>{tr('선 투명도', 'Stroke Opacity')}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={strokeOpacity}
                    onChange={(e) => {
                      setStrokeOpacity(Number(e.target.value));
                      if (!strokeEnabled) setStrokeEnabled(true);
                    }}
                  />
                  <EditableNumberInput
                    value={strokeOpacity}
                    min={0}
                    max={100}
                    style={{ width: '100%', padding: '2px 4px', fontSize: 12.5 }}
                    onCommit={(val) => {
                      setStrokeOpacity(val);
                      if (!strokeEnabled) setStrokeEnabled(true);
                    }}
                  />
                </div>
              </div>

              {kind === 'rectangle' && (
                <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr) 56px', alignItems: 'center', gap: 8 }}>
                  <span className="field-label" style={{ whiteSpace: 'nowrap' }}>{tr('모서리 둥글기', 'Radius')}</span>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={cornerRadius}
                    onChange={(e) => setCornerRadius(Number(e.target.value))}
                  />
                  <EditableNumberInput
                    value={cornerRadius}
                    min={0}
                    max={200}
                    style={{ width: '100%', padding: '2px 4px', fontSize: 12.5 }}
                    onCommit={setCornerRadius}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={onClose}>
            {tr('취소', 'Cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            {tr('생성', 'Create')}
          </button>
        </div>
      </form>
    </div>
  );
};
