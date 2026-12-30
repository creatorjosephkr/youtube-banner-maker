import type { BrushStyle, Point } from '../types/editor';

export interface BrushStyleMeta {
  id: BrushStyle;
  labelKo: string;
  labelEn: string;
}

export const BRUSH_STYLES: BrushStyleMeta[] = [
  { id: 'round', labelKo: '둥근 펜', labelEn: 'Round' },
  { id: 'ink', labelKo: '잉크 붓', labelEn: 'Ink' },
  { id: 'calligraphy', labelKo: '캘리그라피', labelEn: 'Calligraphy' },
  { id: 'marker', labelKo: '마커', labelEn: 'Marker' },
  { id: 'charcoal', labelKo: '목탄', labelEn: 'Charcoal' },
  { id: 'chalk', labelKo: '분필', labelEn: 'Chalk' },
  { id: 'airbrush', labelKo: '에어브러시', labelEn: 'Airbrush' },
  { id: 'dotted', labelKo: '도트', labelEn: 'Dotted' },
  { id: 'scatter', labelKo: '스플래터', labelEn: 'Scatter' },
];

interface PathSample {
  x: number;
  y: number;
  angle: number;
  t: number; // 0..1 normalized position along stroke
  dist: number; // cumulative arc length
}

// Fast deterministic PRNG (Mulberry32) so textured brushes never flicker on redraw
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashPoints(pts: Point[]): number {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(pts.length / 8));
  for (let i = 0; i < pts.length; i += step) {
    h ^= Math.round(pts[i].x * 10);
    h = Math.imul(h, 16777619);
    h ^= Math.round(pts[i].y * 10);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function smoothPoints(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    // Subdivide quadratic corner smoothly
    const mx0 = (p0.x + p1.x) / 2;
    const my0 = (p0.y + p1.y) / 2;
    const mx1 = (p1.x + p2.x) / 2;
    const my1 = (p1.y + p2.y) / 2;
    const steps = 3;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const inv = 1 - t;
      out.push({
        x: inv * inv * mx0 + 2 * inv * t * p1.x + t * t * mx1,
        y: inv * inv * my0 + 2 * inv * t * p1.y + t * t * my1,
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function resamplePath(rawPts: Point[], spacing: number): { samples: PathSample[]; totalLen: number } {
  const step = Math.max(1, spacing);
  if (rawPts.length === 0) return { samples: [], totalLen: 0 };
  if (rawPts.length === 1) {
    return {
      samples: [{ x: rawPts[0].x, y: rawPts[0].y, angle: 0, t: 0, dist: 0 }],
      totalLen: 0,
    };
  }
  const pts = smoothPoints(rawPts);
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 0.001) {
    return {
      samples: [{ x: pts[0].x, y: pts[0].y, angle: 0, t: 0, dist: 0 }],
      totalLen: 0,
    };
  }

  const samples: PathSample[] = [];
  let segIdx = 0;
  let segStartDist = 0;
  const maxSamples = Math.min(2400, Math.max(1, Math.ceil(totalLen / step) + 1));
  const actualStep = totalLen / Math.max(1, maxSamples - 1);

  for (let i = 0; i < maxSamples; i++) {
    const targetDist = Math.min(totalLen, i * actualStep);
    while (segIdx < segLens.length - 1 && segStartDist + segLens[segIdx] < targetDist) {
      segStartDist += segLens[segIdx];
      segIdx++;
    }
    const segLen = segLens[segIdx] || 1;
    const localT = Math.max(0, Math.min(1, (targetDist - segStartDist) / segLen));
    const p0 = pts[segIdx];
    const p1 = pts[segIdx + 1];
    samples.push({
      x: p0.x + (p1.x - p0.x) * localT,
      y: p0.y + (p1.y - p0.y) * localT,
      angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
      t: targetDist / totalLen,
      dist: targetDist,
    });
  }
  return { samples, totalLen };
}

function drawSmoothPolyline(ctx: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, Math.max(0.5, ctx.lineWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

export function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  strokePts: Point[],
  options: {
    style?: BrushStyle;
    strokeWidth: number;
    softness: number;
    paint: string | CanvasGradient | CanvasPattern;
  }
) {
  if (strokePts.length < 1) return;
  const w = Math.max(1, options.strokeWidth);
  const style: BrushStyle = options.style ?? 'round';
  const softness = Math.max(0, Math.min(1, options.softness ?? 0.35));

  ctx.strokeStyle = options.paint;
  ctx.fillStyle = options.paint;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const applySoftness = (mult = 0.45) => {
    if (softness > 0) {
      const blurPx = Math.max(0.8, w * softness * mult);
      ctx.filter = `blur(${blurPx}px)`;
    }
  };

  if (style === 'round') {
    applySoftness(0.45);
    drawSmoothPolyline(ctx, strokePts);
    ctx.filter = 'none';
    return;
  }

  if (style === 'ink') {
    applySoftness(0.28);
    const spacing = Math.max(1.2, w * 0.14);
    const { samples } = resamplePath(strokePts, spacing);
    const rng = createRng(hashPoints(strokePts));
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      // Taper cleanly at start & end, slight organic swell in the body
      const edgeTaper = Math.min(1, s.t / 0.14) * Math.min(1, (1 - s.t) / 0.18);
      const wave = 0.88 + 0.18 * Math.sin(s.t * Math.PI * 5 + rng() * 0.12);
      const r = Math.max(0.6, (w * 0.56) * (0.18 + 0.82 * Math.sqrt(Math.max(0, edgeTaper))) * wave);
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.filter = 'none';
    return;
  }

  if (style === 'calligraphy') {
    applySoftness(0.22);
    const spacing = Math.max(1, w * 0.08);
    const { samples } = resamplePath(strokePts, spacing);
    const nibAngle = -Math.PI / 4;
    const rx = w * 0.65;
    const ry = Math.max(1, w * 0.16);
    for (const s of samples) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(nibAngle);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.filter = 'none';
    return;
  }

  if (style === 'marker') {
    applySoftness(0.22);
    ctx.save();
    ctx.globalAlpha *= 0.58;
    const spacing = Math.max(1.2, w * 0.1);
    const { samples } = resamplePath(strokePts, spacing);
    const nibW = w * 0.34;
    const nibH = w * 1.15;
    const nibAngle = -Math.PI / 7;
    for (const s of samples) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(nibAngle);
      ctx.fillRect(-nibW / 2, -nibH / 2, nibW, nibH);
      ctx.restore();
    }
    ctx.restore();
    ctx.filter = 'none';
    return;
  }

  if (style === 'charcoal') {
    applySoftness(0.25);
    const rng = createRng(hashPoints(strokePts));
    const bristles = Math.max(5, Math.min(11, Math.round(5 + w * 0.1)));
    const { samples } = resamplePath(strokePts, Math.max(2, w * 0.25));
    if (samples.length < 2) {
      ctx.beginPath();
      ctx.arc(strokePts[0].x, strokePts[0].y, w * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.filter = 'none';
      return;
    }
    const baseAlpha = ctx.globalAlpha;
    for (let b = 0; b < bristles; b++) {
      const norm = bristles > 1 ? b / (bristles - 1) - 0.5 : 0;
      const offset = norm * w * 0.85;
      const lineW = Math.max(0.8, (w / bristles) * (1.2 + rng() * 0.9));
      ctx.lineWidth = lineW;
      ctx.globalAlpha = baseAlpha * (0.35 + rng() * 0.55);
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const nx = -Math.sin(s.angle);
        const ny = Math.cos(s.angle);
        const jitter = (rng() - 0.5) * w * 0.14;
        const px = s.x + nx * (offset + jitter);
        const py = s.y + ny * (offset + jitter);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
    ctx.filter = 'none';
    return;
  }

  if (style === 'chalk') {
    const rng = createRng(hashPoints(strokePts));
    const spacing = Math.max(1.8, w * 0.22);
    const { samples } = resamplePath(strokePts, spacing);
    const baseAlpha = ctx.globalAlpha;
    if (softness > 0) {
      ctx.filter = `blur(${Math.max(0.4, w * softness * 0.2)}px)`;
    }
    const dotsPerSample = Math.max(6, Math.min(18, Math.round(6 + w * 0.25)));
    for (const s of samples) {
      for (let d = 0; d < dotsPerSample; d++) {
        const rOff = (rng() - 0.5) * w;
        const tOff = (rng() - 0.5) * spacing * 1.4;
        const nx = -Math.sin(s.angle);
        const ny = Math.cos(s.angle);
        const tx = Math.cos(s.angle);
        const ty = Math.sin(s.angle);
        const px = s.x + nx * rOff + tx * tOff;
        const py = s.y + ny * rOff + ty * tOff;
        const dotSize = Math.max(0.8, w * (0.04 + rng() * 0.1));
        ctx.globalAlpha = baseAlpha * (0.18 + rng() * 0.55);
        ctx.beginPath();
        ctx.arc(px, py, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = baseAlpha;
    ctx.filter = 'none';
    return;
  }

  if (style === 'airbrush') {
    const rng = createRng(hashPoints(strokePts));
    const spacing = Math.max(2, w * 0.22);
    const { samples } = resamplePath(strokePts, spacing);
    const baseAlpha = ctx.globalAlpha;
    const blurPx = Math.max(2, w * (0.28 + softness * 0.45));
    ctx.filter = `blur(${blurPx}px)`;
    ctx.globalAlpha = baseAlpha * 0.22;
    for (const s of samples) {
      const r = w * (0.55 + rng() * 0.2);
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine outer mist particles
    ctx.filter = `blur(${Math.max(0.5, blurPx * 0.2)}px)`;
    for (const s of samples) {
      for (let d = 0; d < 4; d++) {
        const ang = rng() * Math.PI * 2;
        const rad = Math.pow(rng(), 0.7) * w * 0.85;
        ctx.globalAlpha = baseAlpha * (0.1 + rng() * 0.28);
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(ang) * rad, s.y + Math.sin(ang) * rad, Math.max(0.7, w * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = baseAlpha;
    ctx.filter = 'none';
    return;
  }

  if (style === 'dotted') {
    applySoftness(0.32);
    const spacing = Math.max(3, w * 1.65);
    const { samples } = resamplePath(strokePts, spacing);
    const r = Math.max(1, w * 0.5);
    for (const s of samples) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.filter = 'none';
    return;
  }

  if (style === 'scatter') {
    applySoftness(0.2);
    const rng = createRng(hashPoints(strokePts));
    const spacing = Math.max(3, w * 0.55);
    const { samples } = resamplePath(strokePts, spacing);
    const baseAlpha = ctx.globalAlpha;
    for (const s of samples) {
      // Core splatter blob
      const coreR = Math.max(1, w * (0.22 + rng() * 0.26));
      ctx.globalAlpha = baseAlpha * (0.72 + rng() * 0.28);
      ctx.beginPath();
      ctx.arc(s.x + (rng() - 0.5) * w * 0.3, s.y + (rng() - 0.5) * w * 0.3, coreR, 0, Math.PI * 2);
      ctx.fill();
      // Satellite droplets
      const drops = 2 + Math.floor(rng() * 3);
      for (let d = 0; d < drops; d++) {
        const ang = rng() * Math.PI * 2;
        const dist = w * (0.45 + rng() * 1.15);
        const dr = Math.max(0.8, w * (0.05 + rng() * 0.16));
        ctx.globalAlpha = baseAlpha * (0.4 + rng() * 0.55);
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(ang) * dist, s.y + Math.sin(ang) * dist, dr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = baseAlpha;
    ctx.filter = 'none';
  }
}
