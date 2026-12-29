import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import {
  defaultChannelLevels,
  type BasicAdjustments,
  type ChannelLevels,
  type Point,
} from '../types/editor';
import { clamp } from '../utils/color';
import {
  buildCurveLut,
  computeAutoLevels,
  computeHistogram,
  type HistogramData,
} from '../utils/imageAdjust';
import { useI18n } from '../i18n';
import { EditableNumberInput } from './EditableInputs';

interface LevelsCurvesPanelProps {
  imageSrc: string;
  adjustments: BasicAdjustments;
  onChange: (next: BasicAdjustments) => void;
}

type Channel = 'rgb' | 'r' | 'g' | 'b';

const CURVE_PRESETS: { id: string; nameKo: string; nameEn: string; points: Point[] }[] = [
  { id: 'default', nameKo: '기본', nameEn: 'Default', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
  { id: 's-curve', nameKo: 'S-커브 대비', nameEn: 'S-Curve Contrast', points: [{ x: 0, y: 0 }, { x: 0.25, y: 0.18 }, { x: 0.75, y: 0.84 }, { x: 1, y: 1 }] },
  { id: 'fade', nameKo: '페이드 매트', nameEn: 'Fade Matte', points: [{ x: 0, y: 0.1 }, { x: 0.5, y: 0.52 }, { x: 1, y: 0.94 }] },
  { id: 'bright', nameKo: '밝게', nameEn: 'Brighten', points: [{ x: 0, y: 0 }, { x: 0.45, y: 0.62 }, { x: 1, y: 1 }] },
  { id: 'dark', nameKo: '어둡게', nameEn: 'Darken', points: [{ x: 0, y: 0 }, { x: 0.55, y: 0.38 }, { x: 1, y: 1 }] },
];

export const LevelsCurvesPanel: React.FC<LevelsCurvesPanelProps> = ({
  imageSrc,
  adjustments,
  onChange,
}) => {
  const { tr } = useI18n();
  const [channel, setChannel] = useState<Channel>('rgb');
  const [hist, setHist] = useState<HistogramData | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const curveCanvasRef = useRef<HTMLCanvasElement>(null);
  const histCanvasRef = useRef<HTMLCanvasElement>(null);

  // Compute histogram from source image (downsampled for speed)
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      const c = document.createElement('canvas');
      const maxSide = 256;
      const s = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      c.width = Math.max(1, Math.round((img.naturalWidth || 1) * s));
      c.height = Math.max(1, Math.round((img.naturalHeight || 1) * s));
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      setHist(computeHistogram(data));
    };
    img.src = imageSrc;
    return () => {
      active = false;
    };
  }, [imageSrc]);

  const channelColor = useMemo(() => {
    if (channel === 'r') return '#ff5c5c';
    if (channel === 'g') return '#4ade80';
    if (channel === 'b') return '#60a5fa';
    return '#e5e7eb';
  }, [channel]);

  // Draw Levels histogram
  useEffect(() => {
    const c = histCanvasRef.current;
    if (!c || !hist) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, w, h);
    const arr = hist[channel];
    ctx.fillStyle = channelColor;
    ctx.globalAlpha = 0.85;
    for (let x = 0; x < 256; x++) {
      const val = arr[x] / Math.max(1, hist.maxCount);
      const bh = Math.min(h, Math.sqrt(val) * h);
      ctx.fillRect((x / 255) * w, h - bh, w / 255 + 0.5, bh);
    }
    ctx.globalAlpha = 1;
    // Draw input black/white markers
    const lvl = adjustments.levels[channel];
    ctx.strokeStyle = '#ff4241';
    ctx.lineWidth = 1.5;
    const bx = (lvl.inputBlack / 255) * w;
    const wx = (lvl.inputWhite / 255) * w;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx, h);
    ctx.moveTo(wx, 0);
    ctx.lineTo(wx, h);
    ctx.stroke();
  }, [hist, channel, channelColor, adjustments.levels]);

  // Draw Curves editor
  useEffect(() => {
    const c = curveCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, 0, w, h);

    // Histogram background
    if (hist) {
      const arr = hist[channel];
      ctx.fillStyle = channelColor;
      ctx.globalAlpha = 0.22;
      for (let x = 0; x < 256; x++) {
        const bh = Math.min(h, Math.sqrt(arr[x] / Math.max(1, hist.maxCount)) * h);
        ctx.fillRect((x / 255) * w, h - bh, w / 255 + 0.5, bh);
      }
      ctx.globalAlpha = 1;
    }

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 4, 0);
      ctx.lineTo((w * i) / 4, h);
      ctx.moveTo(0, (h * i) / 4);
      ctx.lineTo(w, (h * i) / 4);
      ctx.stroke();
    }

    // Diagonal identity line
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active curve LUT line
    const pts = adjustments.curves[channel];
    const lut = buildCurveLut(pts);
    ctx.strokeStyle = channelColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * w;
      const y = (1 - lut[i] / 255) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Control points
    pts.forEach((p, idx) => {
      const px = p.x * w;
      const py = (1 - p.y) * h;
      ctx.beginPath();
      ctx.arc(px, py, idx === dragIdx ? 6 : 5, 0, Math.PI * 2);
      ctx.fillStyle = idx === dragIdx ? '#ff4241' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#000000';
      ctx.stroke();
    });
  }, [hist, channel, channelColor, adjustments.curves, dragIdx]);

  const updateChannelLevels = (patch: Partial<ChannelLevels>) => {
    onChange({
      ...adjustments,
      levels: {
        ...adjustments.levels,
        enabled: true,
        [channel]: { ...adjustments.levels[channel], ...patch },
      },
    });
  };

  const handleAutoLevels = () => {
    if (!hist) return;
    const { black, white } = computeAutoLevels(hist[channel]);
    updateChannelLevels({ inputBlack: black, inputWhite: white, gamma: 1 });
  };

  const handleCurvePointerDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    const pts = [...adjustments.curves[channel]];
    const hitIdx = pts.findIndex((p) => Math.hypot(p.x - nx, p.y - ny) < 0.055);
    if (hitIdx >= 0) {
      setDragIdx(hitIdx);
      return;
    }
    // Add new point
    pts.push({ x: nx, y: ny });
    pts.sort((a, b) => a.x - b.x);
    const newIdx = pts.findIndex((p) => p.x === nx && p.y === ny);
    setDragIdx(newIdx);
    onChange({
      ...adjustments,
      curves: { ...adjustments.curves, enabled: true, [channel]: pts },
    });
  };

  const handleCurvePointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragIdx === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    const pts = [...adjustments.curves[channel]];
    if (!pts[dragIdx]) return;
    const isFirst = dragIdx === 0;
    const isLast = dragIdx === pts.length - 1;
    const minX = isFirst ? 0 : pts[dragIdx - 1].x + 0.02;
    const maxX = isLast ? 1 : pts[dragIdx + 1].x - 0.02;
    pts[dragIdx] = { x: clamp(nx, minX, maxX), y: ny };
    onChange({
      ...adjustments,
      curves: { ...adjustments.curves, enabled: true, [channel]: pts },
    });
  };

  const handleCurveDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
    const pts = [...adjustments.curves[channel]];
    if (pts.length <= 2) return;
    const hitIdx = pts.findIndex((p) => Math.hypot(p.x - nx, p.y - ny) < 0.06);
    if (hitIdx > 0 && hitIdx < pts.length - 1) {
      pts.splice(hitIdx, 1);
      onChange({
        ...adjustments,
        curves: { ...adjustments.curves, enabled: true, [channel]: pts },
      });
    }
  };

  const lvl = adjustments.levels[channel];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Channel selector */}
      <div className="grid-4">
        {(['rgb', 'r', 'g', 'b'] as Channel[]).map((ch) => (
          <button
            key={ch}
            type="button"
            className={`btn btn-sm ${channel === ch ? 'btn-active' : ''}`}
            onClick={() => setChannel(ch)}
          >
            {ch.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Levels Card */}
      <div className="panel-card">
        <div className="panel-card-title">
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={adjustments.levels.enabled}
              onChange={(e) =>
                onChange({ ...adjustments, levels: { ...adjustments.levels, enabled: e.target.checked } })
              }
            />
            <span>{tr('레벨 (Levels)', 'Levels')}</span>
          </label>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" className="btn btn-sm" style={{ height: 22, padding: '0 6px' }} onClick={handleAutoLevels} title={tr('자동 레벨', 'Auto Levels')}>
              <Sparkles size={11} /> {tr('자동', 'Auto')}
            </button>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              style={{ width: 22, height: 22 }}
              title={tr('현재 채널 리셋', 'Reset channel')}
              onClick={() => updateChannelLevels(defaultChannelLevels())}
            >
              <RotateCcw size={11} />
            </button>
          </div>
        </div>

        <canvas
          ref={histCanvasRef}
          width={256}
          height={72}
          style={{ width: '100%', height: 72, borderRadius: 5, border: '1px solid var(--border)' }}
        />

        <div className="slider-row">
          <div className="slider-header">
            <span>{tr('입력 블랙', 'Input Black')}</span>
            <EditableNumberInput
              value={lvl.inputBlack}
              min={0}
              max={250}
              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
              onCommit={(val) => updateChannelLevels({ inputBlack: Math.min(val, lvl.inputWhite - 2) })}
            />
          </div>
          <input
            type="range"
            min={0}
            max={250}
            value={lvl.inputBlack}
            onChange={(e) =>
              updateChannelLevels({ inputBlack: Math.min(Number(e.target.value), lvl.inputWhite - 2) })
            }
          />
        </div>
        <div className="slider-row">
          <div className="slider-header">
            <span>{tr('감마 (중간 톤)', 'Gamma (Midtones)')}</span>
            <EditableNumberInput
              value={Number(lvl.gamma.toFixed(2))}
              min={0.2}
              max={3.0}
              allowFloat
              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
              onCommit={(val) => updateChannelLevels({ gamma: val })}
            />
          </div>
          <input
            type="range"
            min={0.2}
            max={3.0}
            step={0.05}
            value={lvl.gamma}
            onChange={(e) => updateChannelLevels({ gamma: Number(e.target.value) })}
          />
        </div>
        <div className="slider-row">
          <div className="slider-header">
            <span>{tr('입력 화이트', 'Input White')}</span>
            <EditableNumberInput
              value={lvl.inputWhite}
              min={5}
              max={255}
              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
              onCommit={(val) => updateChannelLevels({ inputWhite: Math.max(val, lvl.inputBlack + 2) })}
            />
          </div>
          <input
            type="range"
            min={5}
            max={255}
            value={lvl.inputWhite}
            onChange={(e) =>
              updateChannelLevels({ inputWhite: Math.max(Number(e.target.value), lvl.inputBlack + 2) })
            }
          />
        </div>
        <div className="grid-2">
          <div className="slider-row">
            <div className="slider-header">
              <span>{tr('출력 블랙', 'Output Black')}</span>
              <EditableNumberInput
                value={lvl.outputBlack}
                min={0}
                max={255}
                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                onCommit={(val) => updateChannelLevels({ outputBlack: val })}
              />
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={lvl.outputBlack}
              onChange={(e) => updateChannelLevels({ outputBlack: Number(e.target.value) })}
            />
          </div>
          <div className="slider-row">
            <div className="slider-header">
              <span>{tr('출력 화이트', 'Output White')}</span>
              <EditableNumberInput
                value={lvl.outputWhite}
                min={0}
                max={255}
                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                onCommit={(val) => updateChannelLevels({ outputWhite: val })}
              />
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={lvl.outputWhite}
              onChange={(e) => updateChannelLevels({ outputWhite: Number(e.target.value) })}
            />
          </div>
        </div>
      </div>

      {/* Curves Card */}
      <div className="panel-card">
        <div className="panel-card-title">
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={adjustments.curves.enabled}
              onChange={(e) =>
                onChange({ ...adjustments, curves: { ...adjustments.curves, enabled: e.target.checked } })
              }
            />
            <span>{tr('커브 (Curves)', 'Curves')}</span>
          </label>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            style={{ width: 22, height: 22 }}
            title={tr('커브 리셋', 'Reset curves')}
            onClick={() =>
              onChange({
                ...adjustments,
                curves: { ...adjustments.curves, [channel]: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
              })
            }
          >
            <RotateCcw size={11} />
          </button>
        </div>

        <canvas
          ref={curveCanvasRef}
          width={256}
          height={180}
          onMouseDown={handleCurvePointerDown}
          onMouseMove={handleCurvePointerMove}
          onMouseUp={() => setDragIdx(null)}
          onMouseLeave={() => setDragIdx(null)}
          onDoubleClick={handleCurveDoubleClick}
          style={{
            width: '100%',
            height: 180,
            borderRadius: 6,
            border: '1px solid var(--border-strong)',
            cursor: 'crosshair',
          }}
        />
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
          {tr('클릭: 제어점 추가 · 드래그: 곡률 조절 · 더블클릭: 점 삭제', 'Click: add point · Drag: adjust · Double-click: delete')}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {CURVE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="btn btn-sm"
              style={{ height: 23, padding: '0 7px' }}
              onClick={() =>
                onChange({
                  ...adjustments,
                  curves: { ...adjustments.curves, enabled: p.id !== 'default', [channel]: p.points.map((pt) => ({ ...pt })) },
                })
              }
            >
              {tr(p.nameKo, p.nameEn)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
