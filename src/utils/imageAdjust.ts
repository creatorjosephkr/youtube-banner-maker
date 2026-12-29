import type { BasicAdjustments, ChannelLevels, Point } from '../types/editor';
import { clamp } from './color';
import { applyAdjustmentsWithWebGL } from './webglAdjust';

export interface HistogramData {
  rgb: Uint32Array;
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  maxCount: number;
}

export function buildLevelsLut(lvl: ChannelLevels): Uint8Array {
  const lut = new Uint8Array(256);
  const inMin = clamp(lvl.inputBlack, 0, 254);
  const inMax = clamp(lvl.inputWhite, inMin + 1, 255);
  const gamma = clamp(lvl.gamma, 0.1, 4.0);
  const outMin = clamp(lvl.outputBlack, 0, 255);
  const outMax = clamp(lvl.outputWhite, 0, 255);
  const range = Math.max(1, inMax - inMin);
  const invGamma = 1 / gamma;

  for (let i = 0; i < 256; i++) {
    let t = (i - inMin) / range;
    t = clamp(t, 0, 1);
    t = Math.pow(t, invGamma);
    const out = outMin + t * (outMax - outMin);
    lut[i] = clamp(Math.round(out), 0, 255);
  }
  return lut;
}

// Monotone cubic Hermite interpolation (Fritsch-Carlson) for smooth non-overshooting Photoshop-like curves
export function buildCurveLut(rawPoints: Point[]): Uint8Array {
  const pts = [...rawPoints]
    .map((p) => ({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) }))
    .sort((a, b) => a.x - b.x);

  // Deduplicate very close x values
  const clean: Point[] = [];
  for (const p of pts) {
    if (clean.length === 0 || p.x - clean[clean.length - 1].x > 0.004) {
      clean.push(p);
    } else {
      clean[clean.length - 1] = p;
    }
  }

  const lut = new Uint8Array(256);
  if (clean.length === 0) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }
  if (clean.length === 1) {
    const y = clamp(Math.round(clean[0].y * 255), 0, 255);
    lut.fill(y);
    return lut;
  }

  const n = clean.length;
  const xs = clean.map((p) => p.x);
  const ys = clean.map((p) => p.y);
  const dxs: number[] = [];
  const dys: number[] = [];
  const ms: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const dx = Math.max(1e-5, xs[i + 1] - xs[i]);
    const dy = ys[i + 1] - ys[i];
    dxs.push(dx);
    dys.push(dy);
    ms.push(dy / dx);
  }

  const c1s: number[] = [ms[0]];
  for (let i = 0; i < n - 2; i++) {
    const m = ms[i];
    const mNext = ms[i + 1];
    if (m * mNext <= 0) {
      c1s.push(0);
    } else {
      const dx = dxs[i];
      const dxNext = dxs[i + 1];
      const common = dx + dxNext;
      c1s.push((3 * common) / ((common + dxNext) / m + (common + dx) / mNext));
    }
  }
  c1s.push(ms[ms.length - 1]);

  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= xs[0]) {
      lut[i] = clamp(Math.round(ys[0] * 255), 0, 255);
      continue;
    }
    if (x >= xs[n - 1]) {
      lut[i] = clamp(Math.round(ys[n - 1] * 255), 0, 255);
      continue;
    }
    let idx = 0;
    while (idx < n - 2 && x > xs[idx + 1]) idx++;
    const h = dxs[idx];
    const t = (x - xs[idx]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const y = h00 * ys[idx] + h10 * h * c1s[idx] + h01 * ys[idx + 1] + h11 * h * c1s[idx + 1];
    lut[i] = clamp(Math.round(y * 255), 0, 255);
  }
  return lut;
}

export function composeLut(first: Uint8Array, second: Uint8Array): Uint8Array {
  const out = new Uint8Array(256);
  for (let i = 0; i < 256; i++) out[i] = second[first[i]];
  return out;
}

export function identityLut(): Uint8Array {
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) lut[i] = i;
  return lut;
}

export function hasNonDefaultPixelAdjustments(adj: BasicAdjustments): boolean {
  return (
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.saturation !== 0 ||
    adj.hue !== 0 ||
    adj.temperature !== 0 ||
    adj.blur > 0 ||
    adj.vignette > 0 ||
    adj.levels.enabled ||
    adj.curves.enabled
  );
}

export function computeHistogram(imageData: ImageData): HistogramData {
  const rgb = new Uint32Array(256);
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    r[rv]++;
    g[gv]++;
    b[bv]++;
    const lum = Math.min(255, Math.round(0.299 * rv + 0.587 * gv + 0.114 * bv));
    rgb[lum]++;
  }
  let maxCount = 1;
  for (let i = 2; i < 254; i++) {
    if (rgb[i] > maxCount) maxCount = rgb[i];
    if (r[i] > maxCount) maxCount = r[i];
    if (g[i] > maxCount) maxCount = g[i];
    if (b[i] > maxCount) maxCount = b[i];
  }
  return { rgb, r, g, b, maxCount };
}

export function computeAutoLevels(hist: Uint32Array, clipPercent = 0.005): { black: number; white: number } {
  let total = 0;
  for (let i = 0; i < 256; i++) total += hist[i];
  if (total === 0) return { black: 0, white: 255 };
  const clipCount = total * clipPercent;
  let acc = 0;
  let black = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= clipCount) {
      black = i;
      break;
    }
  }
  acc = 0;
  let white = 255;
  for (let i = 255; i >= 0; i--) {
    acc += hist[i];
    if (acc >= clipCount) {
      white = i;
      break;
    }
  }
  if (white <= black + 5) return { black: 0, white: 255 };
  return { black, white };
}

function applyBoxBlurRGBA(data: Uint8ClampedArray, w: number, h: number, radius: number) {
  const r = Math.max(1, Math.min(Math.floor(radius), Math.max(w, h) - 1));
  const temp = new Uint8ClampedArray(data.length);
  const div = 2 * r + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let sumA = 0;
    for (let dx = -r; dx <= r; dx++) {
      const sx = dx < 0 ? 0 : dx >= w ? w - 1 : dx;
      const i = row + sx * 4;
      sumR += data[i];
      sumG += data[i + 1];
      sumB += data[i + 2];
      sumA += data[i + 3];
    }
    for (let x = 0; x < w; x++) {
      const oi = row + x * 4;
      temp[oi] = (sumR / div + 0.5) | 0;
      temp[oi + 1] = (sumG / div + 0.5) | 0;
      temp[oi + 2] = (sumB / div + 0.5) | 0;
      temp[oi + 3] = (sumA / div + 0.5) | 0;

      const leftX = x - r < 0 ? 0 : x - r;
      const rightX = x + r + 1 >= w ? w - 1 : x + r + 1;
      const li = row + leftX * 4;
      const ri = row + rightX * 4;
      sumR += data[ri] - data[li];
      sumG += data[ri + 1] - data[li + 1];
      sumB += data[ri + 2] - data[li + 2];
      sumA += data[ri + 3] - data[li + 3];
    }
  }

  // Vertical pass
  const stride = w * 4;
  for (let x = 0; x < w; x++) {
    const col = x * 4;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let sumA = 0;
    for (let dy = -r; dy <= r; dy++) {
      const sy = dy < 0 ? 0 : dy >= h ? h - 1 : dy;
      const i = sy * stride + col;
      sumR += temp[i];
      sumG += temp[i + 1];
      sumB += temp[i + 2];
      sumA += temp[i + 3];
    }
    for (let y = 0; y < h; y++) {
      const oi = y * stride + col;
      data[oi] = (sumR / div + 0.5) | 0;
      data[oi + 1] = (sumG / div + 0.5) | 0;
      data[oi + 2] = (sumB / div + 0.5) | 0;
      data[oi + 3] = (sumA / div + 0.5) | 0;

      const topY = y - r < 0 ? 0 : y - r;
      const botY = y + r + 1 >= h ? h - 1 : y + r + 1;
      const ti = topY * stride + col;
      const bi = botY * stride + col;
      sumR += temp[bi] - temp[ti];
      sumG += temp[bi + 1] - temp[ti + 1];
      sumB += temp[bi + 2] - temp[ti + 2];
      sumA += temp[bi + 3] - temp[ti + 3];
    }
  }
}

export function applyAdjustmentsToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  adj: BasicAdjustments,
  maxSide?: number
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  let w = Math.max(1, srcW);
  let h = Math.max(1, srcH);
  if (maxSide && Math.max(w, h) > maxSide) {
    const s = maxSide / Math.max(w, h);
    w = Math.max(1, Math.round(w * s));
    h = Math.max(1, Math.round(h * s));
  }

  const hasLut = adj.levels.enabled || adj.curves.enabled;
  let lutR: Uint8Array | null = null;
  let lutG: Uint8Array | null = null;
  let lutB: Uint8Array | null = null;
  if (hasLut) {
    lutR = identityLut();
    lutG = identityLut();
    lutB = identityLut();
    if (adj.levels.enabled) {
      const m = buildLevelsLut(adj.levels.rgb);
      lutR = composeLut(composeLut(lutR, buildLevelsLut(adj.levels.r)), m);
      lutG = composeLut(composeLut(lutG, buildLevelsLut(adj.levels.g)), m);
      lutB = composeLut(composeLut(lutB, buildLevelsLut(adj.levels.b)), m);
    }
    if (adj.curves.enabled) {
      const m = buildCurveLut(adj.curves.rgb);
      lutR = composeLut(composeLut(lutR, buildCurveLut(adj.curves.r)), m);
      lutG = composeLut(composeLut(lutG, buildCurveLut(adj.curves.g)), m);
      lutB = composeLut(composeLut(lutB, buildCurveLut(adj.curves.b)), m);
    }
  }

  const glResult = applyAdjustmentsWithWebGL(source, adj, srcW, srcH, w, h, lutR, lutG, lutB);
  if (glResult) return glResult;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.drawImage(source, 0, 0, w, h);

  const hasBrightness = adj.brightness !== 0;
  const hasContrast = adj.contrast !== 0;
  const hasSaturation = adj.saturation !== 0;
  const hasHue = adj.hue !== 0;
  const hasTemp = adj.temperature !== 0;
  const hasBlur = adj.blur > 0;

  if (hasBrightness || hasContrast || hasSaturation || hasHue || hasTemp || hasBlur || hasLut) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (hasBrightness || hasContrast || hasSaturation || hasHue || hasTemp || hasLut) {
      const brightMult = clamp(1 + adj.brightness / 100, 0, 3);
      const contrastMult = clamp(1 + adj.contrast / 100, 0, 3);
      const contrastIntercept = 127.5 * (1 - contrastMult);
      const satMult = clamp(1 + adj.saturation / 100, 0, 3);
      const tempShift = adj.temperature * 0.65;

      let m00 = 1, m01 = 0, m02 = 0;
      let m10 = 0, m11 = 1, m12 = 0;
      let m20 = 0, m21 = 0, m22 = 1;
      if (hasHue) {
        const rad = (adj.hue * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        m00 = 0.213 + cos * 0.787 - sin * 0.213;
        m01 = 0.715 - cos * 0.715 - sin * 0.715;
        m02 = 0.072 - cos * 0.072 + sin * 0.928;
        m10 = 0.213 - cos * 0.213 + sin * 0.143;
        m11 = 0.715 + cos * 0.285 + sin * 0.14;
        m12 = 0.072 - cos * 0.072 - sin * 0.283;
        m20 = 0.213 - cos * 0.213 - sin * 0.787;
        m21 = 0.715 - cos * 0.715 + sin * 0.715;
        m22 = 0.072 + cos * 0.928 + sin * 0.072;
      }

      for (let i = 0; i < d.length; i += 4) {
        let rv = d[i];
        let gv = d[i + 1];
        let bv = d[i + 2];

        if (hasBrightness) {
          rv = clamp(rv * brightMult, 0, 255);
          gv = clamp(gv * brightMult, 0, 255);
          bv = clamp(bv * brightMult, 0, 255);
        }
        if (hasContrast) {
          rv = clamp(rv * contrastMult + contrastIntercept, 0, 255);
          gv = clamp(gv * contrastMult + contrastIntercept, 0, 255);
          bv = clamp(bv * contrastMult + contrastIntercept, 0, 255);
        }
        if (hasSaturation) {
          const gray = 0.2126 * rv + 0.7152 * gv + 0.0722 * bv;
          rv = clamp(gray + (rv - gray) * satMult, 0, 255);
          gv = clamp(gray + (gv - gray) * satMult, 0, 255);
          bv = clamp(gray + (bv - gray) * satMult, 0, 255);
        }
        if (hasHue) {
          const nr = rv * m00 + gv * m01 + bv * m02;
          const ng = rv * m10 + gv * m11 + bv * m12;
          const nb = rv * m20 + gv * m21 + bv * m22;
          rv = clamp(nr, 0, 255);
          gv = clamp(ng, 0, 255);
          bv = clamp(nb, 0, 255);
        }
        if (hasTemp) {
          rv = clamp(rv + tempShift, 0, 255);
          bv = clamp(bv - tempShift, 0, 255);
        }

        const ri = clamp(Math.round(rv), 0, 255);
        const gi = clamp(Math.round(gv), 0, 255);
        const bi = clamp(Math.round(bv), 0, 255);

        if (lutR && lutG && lutB) {
          d[i] = lutR[ri];
          d[i + 1] = lutG[gi];
          d[i + 2] = lutB[bi];
        } else {
          d[i] = ri;
          d[i + 1] = gi;
          d[i + 2] = bi;
        }
      }
    }

    if (hasBlur) {
      const radius = Math.max(1, Math.round(adj.blur));
      applyBoxBlurRGBA(d, w, h, radius);
      applyBoxBlurRGBA(d, w, h, radius);
      applyBoxBlurRGBA(d, w, h, radius);
    }

    ctx.putImageData(imgData, 0, 0);
  }

  if (adj.vignette > 0) {
    const grad = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.25,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${clamp(adj.vignette / 100, 0, 0.92)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  return canvas;
}
