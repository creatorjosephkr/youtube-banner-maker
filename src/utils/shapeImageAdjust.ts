import { defaultShapeImageAdjustments, type ShapeImageAdjustments } from '../types/editor';
import { clamp } from './color';

export interface PhotoColorPreset {
  id: string;
  name: string;
  /** Subtle tint applied in pixel pass: [shadowR, shadowG, shadowB, highlightR, highlightG, highlightB] */
  tint?: [number, number, number, number, number, number];
  /** Default adjustments when selecting this preset */
  values: Partial<ShapeImageAdjustments>;
  swatch: string;
}

export const PHOTO_COLOR_PRESETS: PhotoColorPreset[] = [
  {
    id: 'none',
    name: '원본',
    swatch: 'linear-gradient(135deg, #6b7280, #d1d5db)',
    values: { colorMode: 'color', shadows: 0, highlights: 0, brightness: 0, saturation: 0, sharpness: 0 },
  },
  {
    id: 'vivid',
    name: '선명함',
    swatch: 'linear-gradient(135deg, #ef4444, #3b82f6)',
    values: { colorMode: 'color', shadows: -8, highlights: 10, brightness: 4, saturation: 28, sharpness: 25 },
  },
  {
    id: 'warm-film',
    name: '따뜻한 필름',
    swatch: 'linear-gradient(135deg, #92400e, #fcd34d)',
    tint: [14, 6, -12, 18, 8, -14],
    values: { colorMode: 'color', shadows: 14, highlights: -6, brightness: 5, saturation: 6, sharpness: 10 },
  },
  {
    id: 'cool-airy',
    name: '차가운 공기감',
    swatch: 'linear-gradient(135deg, #0284c7, #e0f2fe)',
    tint: [-8, 4, 16, -6, 6, 14],
    values: { colorMode: 'color', shadows: 10, highlights: 12, brightness: 8, saturation: -8, sharpness: 12 },
  },
  {
    id: 'vintage',
    name: '빈티지',
    swatch: 'linear-gradient(135deg, #57534e, #d6b88d)',
    tint: [18, 12, -8, 14, 6, -16],
    values: { colorMode: 'color', shadows: 24, highlights: -14, brightness: 2, saturation: -26, sharpness: 0 },
  },
  {
    id: 'cinematic',
    name: '시네마',
    swatch: 'linear-gradient(135deg, #0f766e, #ea580c)',
    tint: [-16, 10, 18, 22, 8, -14],
    values: { colorMode: 'color', shadows: -12, highlights: 6, brightness: -2, saturation: 12, sharpness: 22 },
  },
  {
    id: 'pastel',
    name: '소프트 파스텔',
    swatch: 'linear-gradient(135deg, #f9a8d4, #bae6fd)',
    tint: [10, 8, 12, 8, 6, 4],
    values: { colorMode: 'color', shadows: 26, highlights: -4, brightness: 12, saturation: -14, sharpness: 0 },
  },
  {
    id: 'dramatic',
    name: '드라마틱',
    swatch: 'linear-gradient(135deg, #18181b, #a1a1aa)',
    values: { colorMode: 'color', shadows: -28, highlights: 22, brightness: -4, saturation: 10, sharpness: 35 },
  },
  {
    id: 'mono-film',
    name: '흑백 필름',
    swatch: 'linear-gradient(135deg, #111111, #e5e5e5)',
    values: { colorMode: 'bw', shadows: 8, highlights: 12, brightness: 2, saturation: 0, sharpness: 20 },
  },
];

export function hasShapeImageAdjustments(adj?: ShapeImageAdjustments | null): boolean {
  if (!adj) return false;
  return (
    adj.colorMode === 'bw' ||
    adj.shadows !== 0 ||
    adj.highlights !== 0 ||
    adj.brightness !== 0 ||
    adj.saturation !== 0 ||
    adj.sharpness > 0 ||
    (adj.presetId !== undefined && adj.presetId !== 'none')
  );
}

export function processShapeImageToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  rawAdj?: ShapeImageAdjustments | null,
  maxSide = 2560
): HTMLCanvasElement {
  const adj: ShapeImageAdjustments = rawAdj ?? defaultShapeImageAdjustments();
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  let w = Math.max(1, srcW);
  let h = Math.max(1, srcH);
  if (Math.max(w, h) > maxSide) {
    const s = maxSide / Math.max(w, h);
    w = Math.max(1, Math.round(w * s));
    h = Math.max(1, Math.round(h * s));
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(source, 0, 0, w, h);

  if (!hasShapeImageAdjustments(adj)) return canvas;

  const preset = PHOTO_COLOR_PRESETS.find((p) => p.id === adj.presetId);
  const tint = preset?.tint;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const brightShift = adj.brightness * 1.15;
  const satMult = adj.colorMode === 'bw' ? 0 : clamp(1 + adj.saturation / 100, 0, 2.5);
  const shadowGain = adj.shadows * 0.65;
  const highlightGain = adj.highlights * 0.65;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const sw = (1 - lum) * (1 - lum);
    const hw = lum * lum;
    const toneDelta = brightShift + shadowGain * sw + highlightGain * hw;

    r += toneDelta;
    g += toneDelta;
    b += toneDelta;

    if (tint) {
      r += tint[0] * sw + tint[3] * hw;
      g += tint[1] * sw + tint[4] * hw;
      b += tint[2] * sw + tint[5] * hw;
    }

    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * satMult;
    g = gray + (g - gray) * satMult;
    b = gray + (b - gray) * satMult;

    d[i] = clamp(Math.round(r), 0, 255);
    d[i + 1] = clamp(Math.round(g), 0, 255);
    d[i + 2] = clamp(Math.round(b), 0, 255);
  }

  // Real 3x3 unsharp-mask sharpen pass
  if (adj.sharpness > 0) {
    const src = new Uint8ClampedArray(d);
    const k = (adj.sharpness / 100) * 1.2;
    const rowStride = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * rowStride + x * 4;
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avg =
            (src[idx - rowStride + c] +
              src[idx + rowStride + c] +
              src[idx - 4 + c] +
              src[idx + 4 + c]) *
            0.25;
          d[idx + c] = clamp(Math.round(center + (center - avg) * k * 2.2), 0, 255);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}
