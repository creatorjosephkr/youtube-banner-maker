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
        </>
      )}
    </div>
  );
};
