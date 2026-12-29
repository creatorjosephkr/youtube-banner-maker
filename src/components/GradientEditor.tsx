import React, { useRef } from 'react';
import { Crosshair, MoveHorizontal, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { GradientConfig, GradientKind, GradientStop } from '../types/editor';
import { buildCssGradient, createDefaultGradient, createRainbowStops, nextStopId } from '../utils/gradient';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { EditableNumberInput } from './EditableInputs';
import { useI18n } from '../i18n';

interface GradientEditorProps {
  label?: string;
  gradient?: GradientConfig;
  baseColor: string;
  baseOpacity?: number;
  defaultEndColor?: string;
  onChange: (next: GradientConfig, commit?: boolean) => void;
  favorites: string[];
  onAddFavorite: (color: string) => void;
  onRemoveFavorite: (color: string) => void;
  radialCenterActive?: boolean;
  onToggleRadialCenter?: () => void;
  rainbowStopsActive?: boolean;
  onToggleRainbowStops?: () => void;
  onActivateRainbowStops?: () => void;
}

export const GradientEditor: React.FC<GradientEditorProps> = ({
  label,
  gradient,
  baseColor,
  baseOpacity = 1,
  defaultEndColor = '#FFD400',
  onChange,
  favorites,
  onAddFavorite,
  onRemoveFavorite,
  radialCenterActive = false,
  onToggleRadialCenter,
  rainbowStopsActive = false,
  onToggleRainbowStops,
  onActivateRainbowStops,
}) => {
  const { tr } = useI18n();
  const enabled = Boolean(gradient?.enabled);
  const dialRef = useRef<HTMLDivElement>(null);

  const clampAngle = (deg: number) => Math.max(0, Math.min(360, Math.round(deg)));

  const startDialDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = dialRef.current;
    if (!el || !activeConfig) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const computeDeg = (clientX: number, clientY: number) => {
      // 0° = top (12 o'clock), 90° = right (3 o'clock), 180° = bottom, 270° = left
      const rad = Math.atan2(clientY - cy, clientX - cx);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      if (deg < 0) deg += 360;
      if (deg >= 360) deg -= 360;
      return deg;
    };

    let lastDeg = computeDeg(e.clientX, e.clientY);
    onChange({ ...activeConfig, angle: lastDeg }, false);

    const onMove = (ev: MouseEvent) => {
      const nextDeg = computeDeg(ev.clientX, ev.clientY);
      if (nextDeg === lastDeg) return;
      lastDeg = nextDeg;
      onChange({ ...activeConfig, angle: lastDeg }, false);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      onChange({ ...activeConfig, angle: lastDeg }, true);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const ensureConfig = (): GradientConfig => {
    if (gradient && gradient.stops && gradient.stops.length >= 2) {
      return gradient;
    }
    return createDefaultGradient(baseColor, 'linear', baseOpacity, defaultEndColor, 90);
  };

  const handleToggle = (checked: boolean) => {
    if (checked) {
      const base = ensureConfig();
      onChange({ ...base, enabled: true }, true);
    } else {
      const base = ensureConfig();
      onChange({ ...base, enabled: false }, true);
    }
  };

  const handleTypeChange = (nextType: GradientKind) => {
    const cur = ensureConfig();
    if (cur.type === nextType) return;

    if (nextType === 'rainbow') {
      const stops: GradientStop[] =
        cur.stops.length >= 3
          ? cur.stops
          : createRainbowStops();
      onChange({ ...cur, enabled: true, type: 'rainbow', angle: 90, stops }, true);
      onActivateRainbowStops?.();
    } else {
      const first = cur.stops[0] ?? { id: 'st_0', color: baseColor || '#FFFFFF', opacity: baseOpacity, position: 0 };
      const last = cur.stops[cur.stops.length - 1] ?? {
        id: 'st_1',
        color: defaultEndColor,
        opacity: baseOpacity,
        position: 100,
      };
      onChange(
        {
          ...cur,
          enabled: true,
          type: nextType,
          stops: [
            { ...first, position: 0 },
            { ...last, position: 100 },
          ],
        },
        true
      );
    }
  };

  const updateStop = (index: number, patch: Partial<GradientStop>, commit = false) => {
    const cur = ensureConfig();
    const nextStops = cur.stops.map((s, idx) => (idx === index ? { ...s, ...patch } : s));
    onChange({ ...cur, stops: nextStops }, commit);
  };

  const addRainbowStop = () => {
    const cur = ensureConfig();
    const sorted = [...cur.stops].sort((a, b) => a.position - b.position);
    // Find largest gap between consecutive stops to place the new stop neatly
    let bestPos = 50;
    let bestGap = -1;
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].position - sorted[i].position;
      if (gap > bestGap) {
        bestGap = gap;
        bestPos = Math.round((sorted[i].position + sorted[i + 1].position) / 2);
      }
    }
    const palette = ['#FF2D55', '#FF9500', '#FFCC00', '#34C759', '#00C7BE', '#007AFF', '#5856D6', '#AF52DE'];
    const color = palette[cur.stops.length % palette.length];
    const nextStops = [...cur.stops, { id: nextStopId(), color, opacity: 1, position: bestPos }];
    onChange({ ...cur, stops: nextStops }, true);
  };

  const removeRainbowStop = (index: number) => {
    const cur = ensureConfig();
    if (cur.stops.length <= 3) return;
    const nextStops = cur.stops.filter((_, idx) => idx !== index);
    onChange({ ...cur, stops: nextStops }, true);
  };

  const distributeStopsEvenly = () => {
    const cur = ensureConfig();
    const count = cur.stops.length;
    if (count < 2) return;
    const nextStops = cur.stops.map((s, i) => ({
      ...s,
      position: Math.round((i / (count - 1)) * 100),
      offset: 0,
    }));
    onChange({ ...cur, stops: nextStops }, true);
  };

  const activeConfig = enabled ? ensureConfig() : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label className="field-row" style={{ cursor: 'pointer' }}>
        <span>{label || tr('그라데이션', 'Gradient')}</span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => handleToggle(e.target.checked)}
        />
      </label>

      {activeConfig && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: '7px 8px',
            borderRadius: 6,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
          }}
        >
          {/* Live gradient preview bar */}
          <div
            className="checker-bg"
            style={{
              height: 18,
              borderRadius: 4,
              border: '1px solid var(--border-strong)',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <div style={{ position: 'absolute', inset: 0, background: buildCssGradient(activeConfig) }} />
          </div>

          {/* Gradient type selector */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            {(
              [
                { id: 'linear', label: tr('선형', 'Linear') },
                { id: 'radial', label: tr('원형', 'Radial') },
                { id: 'rainbow', label: tr('레인보우', 'Rainbow') },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`btn btn-sm ${activeConfig.type === opt.id ? 'btn-active' : ''}`}
                style={{ padding: '0 4px', fontSize: 12, height: 24 }}
                onClick={() => handleTypeChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Radial center move button */}
          {activeConfig.type === 'radial' && onToggleRadialCenter && (() => {
            const cx = activeConfig.centerX ?? 0.5;
            const cy = activeConfig.centerY ?? 0.5;
            const isMoved = Math.abs(cx - 0.5) > 0.005 || Math.abs(cy - 0.5) > 0.005;
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${radialCenterActive ? 'btn-active' : ''}`}
                  style={{ flex: 1, height: 26, fontSize: 12, gap: 5 }}
                  onClick={onToggleRadialCenter}
                >
                  <Crosshair size={13} />
                  {tr('중심점 이동', 'Move Center')}
                </button>
                {isMoved && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ height: 26, padding: '0 7px', fontSize: 11.5, gap: 3 }}
                    title={tr('중심점을 정중앙으로 초기화', 'Reset center to middle')}
                    onClick={() => onChange({ ...activeConfig, centerX: 0.5, centerY: 0.5 }, true)}
                  >
                    <RotateCcw size={11} />
                    {tr('중앙', 'Reset')}
                  </button>
                )}
              </div>
            );
          })()}

          {/* Angle control (Linear & Rainbow): free 0°–360° in 1° steps */}
          {activeConfig.type !== 'radial' && (() => {
            const curAngle = clampAngle(activeConfig.angle ?? 90);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{tr('각도 (°)', 'Angle (°)')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <div
                      ref={dialRef}
                      onMouseDown={startDialDrag}
                      title={tr('드래그해 0°~360° 자유 회전 (1° 단위)', 'Drag to set angle 0°–360° (1° step)')}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        border: '1.5px solid var(--border-strong)',
                        background: 'var(--bg-panel)',
                        position: 'relative',
                        cursor: 'grab',
                        flexShrink: 0,
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '50%',
                          width: 2,
                          height: 9,
                          background: 'var(--accent)',
                          borderRadius: 1,
                          transformOrigin: '50% 100%',
                          transform: `translate(-50%, -100%) rotate(${curAngle}deg)`,
                          pointerEvents: 'none',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '50%',
                          width: 4,
                          height: 4,
                          borderRadius: '50%',
                          background: 'var(--text-primary)',
                          transform: 'translate(-50%, -50%)',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ width: 20, height: 22, padding: 0, fontSize: 13 }}
                      title="-1°"
                      onClick={() => onChange({ ...activeConfig, angle: clampAngle(curAngle - 1) }, true)}
                    >
                      −
                    </button>
                    <EditableNumberInput
                      value={curAngle}
                      min={0}
                      max={360}
                      step={1}
                      style={{ width: 46, padding: '2px 4px', fontSize: 12.5, textAlign: 'center' }}
                      onCommit={(val) => onChange({ ...activeConfig, angle: clampAngle(val) }, true)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ width: 20, height: 22, padding: 0, fontSize: 13 }}
                      title="+1°"
                      onClick={() => onChange({ ...activeConfig, angle: clampAngle(curAngle + 1) }, true)}
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  style={{ width: '100%' }}
                  value={curAngle}
                  onChange={(e) => onChange({ ...activeConfig, angle: clampAngle(Number(e.target.value)) }, false)}
                  onMouseUp={(e) =>
                    onChange({ ...activeConfig, angle: clampAngle(Number(e.currentTarget.value)) }, true)
                  }
                />
              </div>
            );
          })()}

          {/* Stops controls */}
          {activeConfig.type !== 'rainbow' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activeConfig.stops.slice(0, 2).map((stop, idx) => (
                <div
                  key={stop.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    padding: '5px 6px',
                    borderRadius: 5,
                    background: 'var(--bg-panel)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="field-row">
                    <span className="field-label" style={{ fontSize: 12 }}>
                      {idx === 0 ? tr('색상 1', 'Color 1') : tr('색상 2', 'Color 2')}
                    </span>
                    <ColorPickerButton
                      color={stop.color}
                      onChange={(c) => updateStop(idx, { color: c }, false)}
                      favorites={favorites}
                      onAddFavorite={onAddFavorite}
                      onRemoveFavorite={onRemoveFavorite}
                      supportsAlpha={false}
                    />
                  </div>
                  <div className="slider-row">
                    <div className="slider-header" style={{ fontSize: 11.5 }}>
                      <span>{tr('투명도', 'Opacity')}</span>
                      <EditableNumberInput
                        value={Math.round((stop.opacity ?? 1) * 100)}
                        min={0}
                        max={100}
                        style={{ width: 48, padding: '1px 4px', fontSize: 12 }}
                        onCommit={(val) => updateStop(idx, { opacity: Math.max(0, Math.min(1, val / 100)) }, true)}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((stop.opacity ?? 1) * 100)}
                      onChange={(e) => updateStop(idx, { opacity: Number(e.target.value) / 100 }, false)}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {onToggleRainbowStops && (
                <button
                  type="button"
                  className={`btn btn-sm ${rainbowStopsActive ? 'btn-active' : ''}`}
                  style={{ width: '100%', height: 26, fontSize: 12, gap: 5 }}
                  onClick={onToggleRainbowStops}
                >
                  <MoveHorizontal size={13} />
                  {tr('캔버스에서 간격 조절', 'Adjust Stops on Canvas')}
                </button>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {tr(`색상 (${activeConfig.stops.length}색)`, `Colors (${activeConfig.stops.length})`)}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ height: 22, padding: '0 6px', fontSize: 11.5 }}
                    onClick={distributeStopsEvenly}
                    title={tr('모든 색상 간격을 균등하게 배치', 'Distribute stop positions evenly')}
                  >
                    {tr('균등 간격', 'Even')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{ height: 22, padding: '0 6px', fontSize: 11.5 }}
                    onClick={addRainbowStop}
                  >
                    <Plus size={11} /> {tr('추가', 'Add')}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 260, overflowY: 'auto', paddingRight: 2 }}>
                {activeConfig.stops.map((stop, idx) => (
                  <div
                    key={stop.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      padding: '5px 6px',
                      borderRadius: 5,
                      background: 'var(--bg-panel)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div className="field-row" style={{ gap: 4 }}>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)', minWidth: 22 }}>#{idx + 1}</span>
                      <ColorPickerButton
                        color={stop.color}
                        onChange={(c) => updateStop(idx, { color: c }, false)}
                        favorites={favorites}
                        onAddFavorite={onAddFavorite}
                        onRemoveFavorite={onRemoveFavorite}
                        supportsAlpha={false}
                      />
                      <span
                        style={{
                          fontSize: 11.5,
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-muted)',
                          marginLeft: 'auto',
                        }}
                      >
                        {Math.round(stop.position ?? 0)}%
                      </span>
                      {activeConfig.stops.length > 3 && (
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          style={{ width: 22, height: 22, padding: 0, color: 'var(--accent-text)' }}
                          title={tr('색상 삭제', 'Remove stop')}
                          onClick={() => removeRainbowStop(idx)}
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                    <div className="slider-row">
                      <div className="slider-header" style={{ fontSize: 11.5 }}>
                        <span>{tr('투명도 (%)', 'Opacity (%)')}</span>
                        <EditableNumberInput
                          value={Math.round((stop.opacity ?? 1) * 100)}
                          min={0}
                          max={100}
                          style={{ width: 48, padding: '1px 4px', fontSize: 12 }}
                          onCommit={(val) => updateStop(idx, { opacity: Math.max(0, Math.min(1, val / 100)) }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round((stop.opacity ?? 1) * 100)}
                        onChange={(e) => updateStop(idx, { opacity: Number(e.target.value) / 100 }, false)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
