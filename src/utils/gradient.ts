import type { GradientConfig, GradientKind, GradientStop, TextStyleConfig } from '../types/editor';
import { clamp, parseColor, rgbaToCss, rgbaToHex } from './color';

let stopUidCounter = 1;
export function nextStopId(): string {
  return `gs_${Date.now().toString(36)}_${(stopUidCounter++).toString(36)}`;
}

export function createRainbowStops(): GradientStop[] {
  return [
    { id: 'rb_0', color: '#FF3B30', opacity: 1, position: 0 },
    { id: 'rb_1', color: '#FFCC00', opacity: 1, position: 50 },
    { id: 'rb_2', color: '#007AFF', opacity: 1, position: 100 },
  ];
}

export function createDefaultGradient(
  baseColor: string,
  kind: GradientKind = 'linear',
  baseOpacity = 1,
  endColor = '#FFD400',
  angle = 90
): GradientConfig {
  const startHex = rgbaToHex(parseColor(baseColor || '#FFFFFF'), false);
  const endHex = rgbaToHex(parseColor(endColor || '#FFD400'), false);
  const op = clamp(baseOpacity, 0, 1);

  if (kind === 'rainbow') {
    return {
      enabled: true,
      type: 'rainbow',
      angle,
      stops: createRainbowStops(),
    };
  }

  return {
    enabled: true,
    type: kind,
    angle,
    stops: [
      { id: 'st_0', color: startHex, opacity: op, position: 0 },
      { id: 'st_1', color: endHex, opacity: op, position: 100 },
    ],
  };
}

export function resolveTextFillGradient(style: TextStyleConfig): GradientConfig | null {
  if (style.fillGradient) {
    return style.fillGradient.enabled ? style.fillGradient : null;
  }
  if (style.useGradient) {
    const parsedStart = parseColor(style.color || '#FFFFFF');
    const op = style.colorOpacity !== undefined ? clamp(style.colorOpacity, 0, 1) : clamp(parsedStart.a, 0, 1);
    return {
      enabled: true,
      type: 'linear',
      angle: style.gradientAngle ?? 90,
      stops: [
        { id: 'legacy_0', color: rgbaToHex(parsedStart, false), opacity: op, position: 0 },
        { id: 'legacy_1', color: style.gradientColorEnd || '#FFD400', opacity: op, position: 100 },
      ],
    };
  }
  return null;
}

export function getNormalizedTextFillGradientForEditor(style: TextStyleConfig): GradientConfig | undefined {
  if (style.fillGradient) return style.fillGradient;
  if (style.useGradient) {
    return resolveTextFillGradient(style) ?? undefined;
  }
  return undefined;
}

function getSortedStops(stops: GradientStop[]): GradientStop[] {
  if (!stops || stops.length === 0) {
    return [
      { id: 'fb_0', color: '#FFFFFF', opacity: 1, position: 0 },
      { id: 'fb_1', color: '#FFD400', opacity: 1, position: 100 },
    ];
  }
  return [...stops].sort((a, b) => a.position - b.position);
}

export function computeLinearGradientEndpoints(
  angle: number,
  bounds: { x: number; y: number; w: number; h: number }
): { x0: number; y0: number; x1: number; y1: number; nx: number; ny: number; perpHalf: number } {
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const w = Math.max(1, bounds.w);
  const h = Math.max(1, bounds.h);
  const rad = (((angle ?? 90) - 90) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const span = Math.abs(cos) + Math.abs(sin);
  const gx = cos / (w * span);
  const gy = sin / (h * span);
  const gLenSq = gx * gx + gy * gy;
  const dx = gLenSq > 1e-12 ? gx / (2 * gLenSq) : w / 2;
  const dy = gLenSq > 1e-12 ? gy / (2 * gLenSq) : 0;
  const x0 = cx - dx;
  const y0 = cy - dy;
  const x1 = cx + dx;
  const y1 = cy + dy;
  const vx = x1 - x0;
  const vy = y1 - y0;
  const axisLen = Math.max(1, Math.hypot(vx, vy));
  const nx = -vy / axisLen;
  const ny = vx / axisLen;
  // Perpendicular span across the bounding box along (nx, ny)
  const perpHalf = Math.max(20, (Math.abs(w * nx) + Math.abs(h * ny)) / 2);
  return { x0, y0, x1, y1, nx, ny, perpHalf };
}

export function catmullRomSample(
  pts: Array<{ x: number; y: number }>,
  stepsPerSeg = 14
): Array<{ x: number; y: number; t: number }> {
  if (pts.length === 0) return [];
  if (pts.length === 1) return [{ x: pts[0].x, y: pts[0].y, t: 0 }];
  const out: Array<{ x: number; y: number; t: number }> = [];
  const segCount = pts.length - 1;
  for (let i = 0; i < segCount; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const steps = i === segCount - 1 ? stepsPerSeg : stepsPerSeg;
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const u2 = u * u;
      const u3 = u2 * u;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * u +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * u +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);
      out.push({ x, y, t: (i + u) / segCount });
    }
  }
  out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y, t: 1 });
  return out;
}

export function buildCatmullRomSvgPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const curvedGradCache = new Map<string, HTMLCanvasElement>();
const MAX_CURVED_CACHE = 24;

function sampleColorAtStopT(
  stops: Array<{ r: number; g: number; b: number; a: number; pos: number }>,
  pos01: number
): [number, number, number, number] {
  if (pos01 <= stops[0].pos) return [stops[0].r, stops[0].g, stops[0].b, stops[0].a];
  const last = stops[stops.length - 1];
  if (pos01 >= last.pos) return [last.r, last.g, last.b, last.a];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (pos01 >= a.pos && pos01 <= b.pos) {
      const span = b.pos - a.pos;
      const f = span > 1e-6 ? (pos01 - a.pos) / span : 0;
      return [
        a.r + (b.r - a.r) * f,
        a.g + (b.g - a.g) * f,
        a.b + (b.b - a.b) * f,
        a.a + (b.a - a.a) * f,
      ];
    }
  }
  return [last.r, last.g, last.b, last.a];
}

function buildCurvedRainbowPattern(
  ctx: CanvasRenderingContext2D,
  grad: GradientConfig,
  bounds: { x: number; y: number; w: number; h: number },
  globalOpacity: number
): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const sorted = getSortedStops(grad.stops);
  const w = Math.max(1, bounds.w);
  const h = Math.max(1, bounds.h);
  const mult = clamp(globalOpacity, 0, 1);

  const key = `${Math.round(w)}x${Math.round(h)}|${Math.round(grad.angle ?? 90)}|${mult.toFixed(2)}|${sorted
    .map((s) => `${s.color}:${(s.opacity ?? 1).toFixed(2)}:${Math.round(s.position)}:${(s.offset ?? 0).toFixed(2)}`)
    .join(';')}`;

  const padX = w * 0.2;
  const padY = h * 0.2;
  const fullW = w + padX * 2;
  const fullH = h + padY * 2;
  const size = 96;

  let off = curvedGradCache.get(key);
  if (!off) {
    off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return null;

    const { x0, y0, x1, y1, nx, ny, perpHalf } = computeLinearGradientEndpoints(grad.angle ?? 90, bounds);
    const vx = x1 - x0;
    const vy = y1 - y0;

    const parsedStops = sorted.map((s) => {
      const p = parseColor(s.color || '#FFFFFF');
      return {
        r: p.r,
        g: p.g,
        b: p.b,
        a: clamp((s.opacity ?? 1) * mult, 0, 1),
        pos: clamp((s.position ?? 0) / 100, 0, 1),
        offset: s.offset ?? 0,
      };
    });

    const ctrlPts = parsedStops.map((s) => ({
      x: x0 + vx * s.pos + nx * (s.offset * perpHalf),
      y: y0 + vy * s.pos + ny * (s.offset * perpHalf),
    }));

    const segs = catmullRomSample(ctrlPts, 12);
    const segColors = segs.map((pt) => {
      // Map spline parameter t -> stop position along the sorted stops
      const idxF = pt.t * (parsedStops.length - 1);
      const i0 = Math.min(parsedStops.length - 1, Math.floor(idxF));
      const i1 = Math.min(parsedStops.length - 1, i0 + 1);
      const f = idxF - i0;
      const stopPos = parsedStops[i0].pos + (parsedStops[i1].pos - parsedStops[i0].pos) * f;
      return sampleColorAtStopT(parsedStops, stopPos);
    });

    const imgData = octx.createImageData(size, size);
    const data = imgData.data;
    const segCount = segs.length - 1;

    for (let py = 0; py < size; py++) {
      const ly = bounds.y - padY + ((py + 0.5) / size) * fullH;
      for (let px = 0; px < size; px++) {
        const lx = bounds.x - padX + ((px + 0.5) / size) * fullW;

        let bestDistSq = Infinity;
        let bestIdx = 0;
        let bestFrac = 0;

        for (let i = 0; i < segCount; i++) {
          const ax = segs[i].x;
          const ay = segs[i].y;
          const bx = segs[i + 1].x;
          const by = segs[i + 1].y;
          const abx = bx - ax;
          const aby = by - ay;
          const abLenSq = abx * abx + aby * aby;
          const frac = abLenSq > 1e-6 ? clamp(((lx - ax) * abx + (ly - ay) * aby) / abLenSq, 0, 1) : 0;
          const dx = lx - (ax + abx * frac);
          const dy = ly - (ay + aby * frac);
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
            bestFrac = frac;
          }
        }

        const c0 = segColors[bestIdx];
        const c1 = segColors[bestIdx + 1];
        const idx = (py * size + px) * 4;
        data[idx] = Math.round(c0[0] + (c1[0] - c0[0]) * bestFrac);
        data[idx + 1] = Math.round(c0[1] + (c1[1] - c0[1]) * bestFrac);
        data[idx + 2] = Math.round(c0[2] + (c1[2] - c0[2]) * bestFrac);
        data[idx + 3] = Math.round((c0[3] + (c1[3] - c0[3]) * bestFrac) * 255);
      }
    }

    octx.putImageData(imgData, 0, 0);
    if (curvedGradCache.size >= MAX_CURVED_CACHE) {
      const oldest = curvedGradCache.keys().next().value;
      if (oldest !== undefined) curvedGradCache.delete(oldest);
    }
    curvedGradCache.set(key, off);
  }

  const pattern = ctx.createPattern(off, 'no-repeat');
  if (pattern && typeof DOMMatrix !== 'undefined' && pattern.setTransform) {
    pattern.setTransform(
      new DOMMatrix().translate(bounds.x - padX, bounds.y - padY).scale(fullW / size, fullH / size)
    );
  }
  return pattern;
}

export function buildCanvasGradient(
  ctx: CanvasRenderingContext2D,
  grad: GradientConfig,
  bounds: { x: number; y: number; w: number; h: number },
  globalOpacity = 1
): CanvasGradient | CanvasPattern {
  const w = Math.max(1, bounds.w);
  const h = Math.max(1, bounds.h);

  if (grad.type === 'rainbow' && grad.stops.some((s) => Math.abs(s.offset ?? 0) > 0.005)) {
    const curved = buildCurvedRainbowPattern(ctx, grad, bounds, globalOpacity);
    if (curved) return curved;
  }

  let canvasGrad: CanvasGradient;
  if (grad.type === 'radial') {
    const cnx = grad.centerX ?? 0.5;
    const cny = grad.centerY ?? 0.5;
    const gx = bounds.x + w * cnx;
    const gy = bounds.y + h * cny;
    const d1 = Math.hypot(gx - bounds.x, gy - bounds.y);
    const d2 = Math.hypot(gx - (bounds.x + w), gy - bounds.y);
    const d3 = Math.hypot(gx - bounds.x, gy - (bounds.y + h));
    const d4 = Math.hypot(gx - (bounds.x + w), gy - (bounds.y + h));
    const radius = Math.max(1, d1, d2, d3, d4);
    canvasGrad = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
  } else {
    const { x0, y0, x1, y1 } = computeLinearGradientEndpoints(grad.angle ?? 90, bounds);
    canvasGrad = ctx.createLinearGradient(x0, y0, x1, y1);
  }

  const sorted = getSortedStops(grad.stops);
  const mult = clamp(globalOpacity, 0, 1);
  for (const stop of sorted) {
    const pos = clamp((stop.position ?? 0) / 100, 0, 1);
    const parsed = parseColor(stop.color || '#FFFFFF');
    const alpha = clamp((stop.opacity ?? 1) * mult, 0, 1);
    canvasGrad.addColorStop(pos, rgbaToCss({ r: parsed.r, g: parsed.g, b: parsed.b, a: alpha }));
  }

  return canvasGrad;
}

export function buildCssGradient(grad: GradientConfig): string {
  const sorted = getSortedStops(grad.stops);
  const stopsCss = sorted
    .map((stop) => {
      const parsed = parseColor(stop.color || '#FFFFFF');
      const alpha = clamp(stop.opacity ?? 1, 0, 1);
      const pos = clamp(stop.position ?? 0, 0, 100);
      return `${rgbaToCss({ r: parsed.r, g: parsed.g, b: parsed.b, a: alpha })} ${pos}%`;
    })
    .join(', ');

  if (grad.type === 'radial') {
    const px = Math.round((grad.centerX ?? 0.5) * 100);
    const py = Math.round((grad.centerY ?? 0.5) * 100);
    return `radial-gradient(circle at ${px}% ${py}%, ${stopsCss})`;
  }
  return `linear-gradient(${grad.angle ?? 90}deg, ${stopsCss})`;
}
