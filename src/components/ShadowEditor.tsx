import React from 'react';
import type { ShadowStyle } from '../types/editor';
import { parseColor, rgbaToHex } from '../utils/color';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { EditableNumberInput } from './EditableInputs';
import { useI18n } from '../i18n';

interface ShadowEditorProps {
  title?: string;
  shadow: ShadowStyle;
  onChange: (next: ShadowStyle, commit?: boolean) => void;
  favorites: string[];
  onAddFavorite: (c: string) => void;
  onRemoveFavorite: (c: string) => void;
}

export const ShadowEditor: React.FC<ShadowEditorProps> = ({
  title,
  shadow,
  onChange,
  favorites,
  onAddFavorite,
  onRemoveFavorite,
}) => {
  const { tr } = useI18n();
  const isDirectional = shadow.mode === 'directional';
  const parsedColor = parseColor(shadow.color || '#000000');
  const colorHex = rgbaToHex({ r: parsedColor.r, g: parsedColor.g, b: parsedColor.b, a: 1 }, false);
  const curOpacity = isDirectional
    ? (shadow.directionalOpacity ?? shadow.opacity ?? parsedColor.a)
    : (shadow.ambientOpacity ?? shadow.opacity ?? parsedColor.a);
  const curBlur = isDirectional
    ? (shadow.directionalBlur ?? shadow.blur ?? 8)
    : (shadow.ambientBlur ?? shadow.blur ?? 12);
  const curSpread = isDirectional
    ? (shadow.directionalSpread ?? shadow.spread ?? 0)
    : (shadow.ambientSpread ?? shadow.spread ?? 0);

  const setOpacity = (v: number, commit = false) => {
    const clamped = Math.max(0, Math.min(1, v));
    onChange(
      isDirectional
        ? { ...shadow, opacity: clamped, directionalOpacity: clamped }
        : { ...shadow, opacity: clamped, ambientOpacity: clamped },
      commit
    );
  };

  const setBlur = (v: number, commit = false) => {
    const clamped = Math.max(0, Math.min(60, v));
    onChange(
      isDirectional
        ? { ...shadow, blur: clamped, directionalBlur: clamped }
        : { ...shadow, blur: clamped, ambientBlur: clamped },
      commit
    );
  };

  const setSpread = (v: number, commit = false) => {
    const clamped = Math.max(0, Math.min(60, v));
    onChange(
      isDirectional
        ? { ...shadow, spread: clamped, directionalSpread: clamped }
        : { ...shadow, spread: clamped, ambientSpread: clamped },
      commit
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label className="field-row" style={{ cursor: 'pointer' }}>
        <span>{title ?? tr('그림자', 'Shadow')}</span>
        <input
          type="checkbox"
          checked={shadow.enabled}
          onChange={(e) => onChange({ ...shadow, enabled: e.target.checked }, true)}
        />
      </label>

      {shadow.enabled && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
            <button
              type="button"
              className={`btn btn-sm ${isDirectional ? 'btn-active' : ''}`}
              style={{ fontSize: 12.5, padding: '4px 6px' }}
              onClick={() =>
                onChange(
                  {
                    ...shadow,
                    mode: 'directional',
                    opacity: shadow.directionalOpacity ?? shadow.opacity ?? 0.35,
                    blur: shadow.directionalBlur ?? shadow.blur ?? 8,
                    spread: shadow.directionalSpread ?? shadow.spread ?? 0,
                  },
                  true
                )
              }
            >
              {tr('일반 그림자', 'Directional')}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!isDirectional ? 'btn-active' : ''}`}
              style={{ fontSize: 12.5, padding: '4px 6px' }}
              onClick={() =>
                onChange(
                  {
                    ...shadow,
                    mode: 'ambient',
                    opacity: shadow.ambientOpacity ?? shadow.opacity ?? 0.25,
                    blur: shadow.ambientBlur ?? shadow.blur ?? 12,
                    spread: shadow.ambientSpread ?? shadow.spread ?? 0,
                  },
                  true
                )
              }
            >
              {tr('네 방향 퍼짐', 'Spread')}
            </button>
          </div>

          <div className="field-row">
            <span className="field-label">{tr('그림자 색', 'Shadow Color')}</span>
            <ColorPickerButton
              color={colorHex}
              onChange={(c) =>
                onChange(
                  {
                    ...shadow,
                    color: c,
                    opacity: curOpacity,
                    ...(isDirectional ? { directionalOpacity: curOpacity } : { ambientOpacity: curOpacity }),
                  },
                  false
                )
              }
              favorites={favorites}
              onAddFavorite={onAddFavorite}
              onRemoveFavorite={onRemoveFavorite}
            />
          </div>

          <div className="slider-row">
            <div className="slider-header">
              <span>{tr('그림자 투명도', 'Shadow Opacity')}</span>
              <EditableNumberInput
                value={Math.round(curOpacity * 100)}
                min={0}
                max={100}
                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                onCommit={(val) => setOpacity(val / 100, true)}
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(curOpacity * 100)}
              onChange={(e) => setOpacity(Number(e.target.value) / 100, false)}
            />
          </div>

          <div className="slider-row">
            <div className="slider-header">
              <span>{tr('크기', 'Size')}</span>
              <EditableNumberInput
                value={Math.round(curSpread)}
                min={0}
                max={60}
                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                onCommit={(val) => setSpread(val, true)}
              />
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={Math.round(curSpread)}
              onChange={(e) => setSpread(Number(e.target.value), false)}
            />
          </div>

          <div className="slider-row">
            <div className="slider-header">
              <span>{tr('블러', 'Blur')}</span>
              <EditableNumberInput
                value={Math.round(curBlur)}
                min={0}
                max={60}
                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                onCommit={(val) => setBlur(val, true)}
              />
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={Math.round(curBlur)}
              onChange={(e) => setBlur(Number(e.target.value), false)}
            />
          </div>

          {isDirectional && (
            <>
              <div className="slider-row">
                <div className="slider-header">
                  <span>{tr('거리', 'Distance')}</span>
                  <EditableNumberInput
                    value={Math.round(shadow.distance)}
                    min={0}
                    max={60}
                    style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                    onCommit={(val) => onChange({ ...shadow, distance: Math.max(0, Math.min(60, val)) }, true)}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={Math.round(shadow.distance)}
                  onChange={(e) => onChange({ ...shadow, distance: Number(e.target.value) }, false)}
                />
              </div>

              <div className="slider-row">
                <div className="slider-header">
                  <span>{tr('각도 (°)', 'Angle (°)')}</span>
                  <EditableNumberInput
                    value={Math.round(shadow.angle)}
                    min={0}
                    max={360}
                    style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                    onCommit={(val) => onChange({ ...shadow, angle: ((val % 360) + 360) % 360 }, true)}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={Math.round(shadow.angle)}
                  onChange={(e) => onChange({ ...shadow, angle: Number(e.target.value) }, false)}
                />
              </div>
            </>
          )}

          {/* Z-axis Tilt Controls (Directional shadow only) */}
          {isDirectional && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 6, marginTop: 2, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className="field-row" style={{ cursor: 'pointer' }}>
              <span>{tr('원근감 설정', 'Perspective Settings')}</span>
              <input
                type="checkbox"
                checked={Boolean(shadow.tiltEnabled)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onChange(
                    {
                      ...shadow,
                      tiltEnabled: checked,
                      tiltX: shadow.tiltX ?? 0,
                      tiltY: shadow.tiltY ?? (checked ? 45 : 0),
                      tiltScale: shadow.tiltScale ?? 1,
                      tiltGradientEnabled: shadow.tiltGradientEnabled ?? true,
                      tiltGradientStart: shadow.tiltGradientStart ?? 100,
                      tiltGradientEnd: shadow.tiltGradientEnd ?? 0,
                      tiltBlurFalloff: shadow.tiltBlurFalloff ?? 18,
                      tiltPivotX: shadow.tiltPivotX ?? 50,
                      tiltPivotY: shadow.tiltPivotY ?? 100,
                      tiltOffsetX: shadow.tiltOffsetX ?? 0,
                      tiltOffsetY: shadow.tiltOffsetY ?? 0,
                      tiltSpreadStart: shadow.tiltSpreadStart ?? 1,
                      tiltSpread: shadow.tiltSpread ?? 1,
                    },
                    true
                  );
                }}
              />
            </label>

            {shadow.tiltEnabled && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${(shadow.tiltY ?? 0) > 15 && Math.abs(shadow.tiltX ?? 0) < 10 ? 'btn-active' : ''}`}
                    style={{ fontSize: 11.5, padding: '3px 4px' }}
                    onClick={() => onChange({ ...shadow, tiltX: 0, tiltY: 50 }, true)}
                  >
                    {tr('뒤로', 'Back')}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${(shadow.tiltY ?? 0) < -15 && Math.abs(shadow.tiltX ?? 0) < 10 ? 'btn-active' : ''}`}
                    style={{ fontSize: 11.5, padding: '3px 4px' }}
                    onClick={() => onChange({ ...shadow, tiltX: 0, tiltY: -50 }, true)}
                  >
                    {tr('앞으로', 'Front')}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${(shadow.tiltX ?? 0) < -15 ? 'btn-active' : ''}`}
                    style={{ fontSize: 11.5, padding: '3px 4px' }}
                    onClick={() => onChange({ ...shadow, tiltX: -45, tiltY: shadow.tiltY ? shadow.tiltY : 45 }, true)}
                  >
                    {tr('좌측', 'Left')}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${(shadow.tiltX ?? 0) > 15 ? 'btn-active' : ''}`}
                    style={{ fontSize: 11.5, padding: '3px 4px' }}
                    onClick={() => onChange({ ...shadow, tiltX: 45, tiltY: shadow.tiltY ? shadow.tiltY : 45 }, true)}
                  >
                    {tr('우측', 'Right')}
                  </button>
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('앞/뒤 기울기', 'Front / Back')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltY ?? 0)}
                      min={-80}
                      max={80}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltY: Math.max(-80, Math.min(80, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    value={Math.round(shadow.tiltY ?? 0)}
                    onChange={(e) => onChange({ ...shadow, tiltY: Number(e.target.value) }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('좌/우 기울기', 'Left / Right')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltX ?? 0)}
                      min={-80}
                      max={80}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltX: Math.max(-80, Math.min(80, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    value={Math.round(shadow.tiltX ?? 0)}
                    onChange={(e) => onChange({ ...shadow, tiltX: Number(e.target.value) }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('그림자 길이 (%)', 'Shadow Length (%)')}</span>
                    <EditableNumberInput
                      value={Math.round((shadow.tiltScale ?? 1) * 100)}
                      min={10}
                      max={400}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltScale: Math.max(0.1, Math.min(4, val / 100)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={400}
                    value={Math.round((shadow.tiltScale ?? 1) * 100)}
                    onChange={(e) => onChange({ ...shadow, tiltScale: Number(e.target.value) / 100 }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('원근감 시작 (%)', 'Perspective Start (%)')}</span>
                    <EditableNumberInput
                      value={Math.round((shadow.tiltSpreadStart ?? 1) * 100)}
                      min={20}
                      max={300}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltSpreadStart: Math.max(0.2, Math.min(3, val / 100)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={300}
                    value={Math.round((shadow.tiltSpreadStart ?? 1) * 100)}
                    onChange={(e) => onChange({ ...shadow, tiltSpreadStart: Number(e.target.value) / 100 }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('원근감 끝 (%)', 'Perspective End (%)')}</span>
                    <EditableNumberInput
                      value={Math.round((shadow.tiltSpread ?? 1) * 100)}
                      min={20}
                      max={300}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltSpread: Math.max(0.2, Math.min(3, val / 100)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={300}
                    value={Math.round((shadow.tiltSpread ?? 1) * 100)}
                    onChange={(e) => onChange({ ...shadow, tiltSpread: Number(e.target.value) / 100 }, false)}
                  />
                </div>

                {/* Pivot (center point) selector */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="field-label">{tr('중심점', 'Pivot')}</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 18px)', gap: 2 }}>
                    {[
                      [0, 0], [50, 0], [100, 0],
                      [0, 50], [50, 50], [100, 50],
                      [0, 100], [50, 100], [100, 100],
                    ].map(([px, py]) => {
                      const active =
                        Math.round(shadow.tiltPivotX ?? 50) === px &&
                        Math.round(shadow.tiltPivotY ?? 100) === py;
                      return (
                        <button
                          key={`${px}-${py}`}
                          type="button"
                          onClick={() => onChange({ ...shadow, tiltPivotX: px, tiltPivotY: py }, true)}
                          title={`${px}%, ${py}%`}
                          style={{
                            width: 18,
                            height: 18,
                            padding: 0,
                            borderRadius: 3,
                            border: active ? '1.5px solid var(--accent)' : '1px solid var(--border-strong)',
                            background: active ? 'var(--accent)' : 'var(--bg-input)',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('중심점 X (%)', 'Pivot X (%)')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltPivotX ?? 50)}
                      min={0}
                      max={100}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltPivotX: Math.max(0, Math.min(100, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(shadow.tiltPivotX ?? 50)}
                    onChange={(e) => onChange({ ...shadow, tiltPivotX: Number(e.target.value) }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('중심점 Y (%)', 'Pivot Y (%)')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltPivotY ?? 100)}
                      min={0}
                      max={100}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltPivotY: Math.max(0, Math.min(100, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(shadow.tiltPivotY ?? 100)}
                    onChange={(e) => onChange({ ...shadow, tiltPivotY: Number(e.target.value) }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('위치 X (px)', 'Offset X (px)')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltOffsetX ?? 0)}
                      min={-300}
                      max={300}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltOffsetX: Math.max(-300, Math.min(300, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={-300}
                    max={300}
                    value={Math.round(shadow.tiltOffsetX ?? 0)}
                    onChange={(e) => onChange({ ...shadow, tiltOffsetX: Number(e.target.value) }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('위치 Y (px)', 'Offset Y (px)')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltOffsetY ?? 0)}
                      min={-300}
                      max={300}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltOffsetY: Math.max(-300, Math.min(300, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={-300}
                    max={300}
                    value={Math.round(shadow.tiltOffsetY ?? 0)}
                    onChange={(e) => onChange({ ...shadow, tiltOffsetY: Number(e.target.value) }, false)}
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('거리별 흐림', 'Distance Blur')}</span>
                    <EditableNumberInput
                      value={Math.round(shadow.tiltBlurFalloff ?? 18)}
                      min={0}
                      max={60}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChange({ ...shadow, tiltBlurFalloff: Math.max(0, Math.min(60, val)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={Math.round(shadow.tiltBlurFalloff ?? 18)}
                    onChange={(e) => onChange({ ...shadow, tiltBlurFalloff: Number(e.target.value) }, false)}
                  />
                </div>

                <label className="field-row" style={{ cursor: 'pointer', marginTop: 2 }}>
                  <span>{tr('선형 그라데이션', 'Linear Gradient')}</span>
                  <input
                    type="checkbox"
                    checked={shadow.tiltGradientEnabled ?? true}
                    onChange={(e) => onChange({ ...shadow, tiltGradientEnabled: e.target.checked }, true)}
                  />
                </label>

                {(shadow.tiltGradientEnabled ?? true) && (
                  <>
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('시작 투명도 (%)', 'Start Opacity (%)')}</span>
                        <EditableNumberInput
                          value={Math.round(shadow.tiltGradientStart ?? 100)}
                          min={0}
                          max={100}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => onChange({ ...shadow, tiltGradientStart: Math.max(0, Math.min(100, val)) }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(shadow.tiltGradientStart ?? 100)}
                        onChange={(e) => onChange({ ...shadow, tiltGradientStart: Number(e.target.value) }, false)}
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('끝 투명도 (%)', 'End Opacity (%)')}</span>
                        <EditableNumberInput
                          value={Math.round(shadow.tiltGradientEnd ?? 0)}
                          min={0}
                          max={100}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => onChange({ ...shadow, tiltGradientEnd: Math.max(0, Math.min(100, val)) }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(shadow.tiltGradientEnd ?? 0)}
                        onChange={(e) => onChange({ ...shadow, tiltGradientEnd: Number(e.target.value) }, false)}
                      />
                    </div>

                    <div className="field-row">
                      <span className="field-label">{tr('끝 색상', 'End Color')}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <ColorPickerButton
                          color={shadow.tiltGradientColorEnd || colorHex}
                          onChange={(c) => onChange({ ...shadow, tiltGradientColorEnd: c }, false)}
                          favorites={favorites}
                          onAddFavorite={onAddFavorite}
                          onRemoveFavorite={onRemoveFavorite}
                        />
                        {shadow.tiltGradientColorEnd && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '0 6px', fontSize: 11.5 }}
                            onClick={() => onChange({ ...shadow, tiltGradientColorEnd: undefined }, true)}
                          >
                            {tr('초기화', 'Reset')}
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          )}
        </>
      )}
    </div>
  );
};
