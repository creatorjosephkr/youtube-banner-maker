import type { MarqueeCombineOp, MarqueeSelection, MarqueeShape, Point } from '../types/editor';

export function pointInPolygon(pt: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = (yi > pt.y) !== (yj > pt.y) && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function shapeBounds(s: MarqueeShape): { x: number; y: number; w: number; h: number } {
  if (s.kind === 'polygon') {
    if (s.points.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: Math.max(0, maxX - minX), h: Math.max(0, maxY - minY) };
  }
  return { x: s.x, y: s.y, w: s.w, h: s.h };
}

export function marqueeBounds(m: MarqueeSelection): { x: number; y: number; w: number; h: number } {
  const base = shapeBounds(m);
  if (!m.ops || m.ops.length === 0) return base;
  let minX = base.x;
  let minY = base.y;
  let maxX = base.x + base.w;
  let maxY = base.y + base.h;
  for (const item of m.ops) {
    if (item.op !== 'add') continue;
    const b = shapeBounds(item.shape);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  return { x: minX, y: minY, w: Math.max(0, maxX - minX), h: Math.max(0, maxY - minY) };
}

function pointInShape(pt: Point, s: MarqueeShape): boolean {
  if (s.kind === 'rect') {
    return pt.x >= s.x && pt.x <= s.x + s.w && pt.y >= s.y && pt.y <= s.y + s.h;
  }
  if (s.kind === 'ellipse') {
    const rx = s.w / 2;
    const ry = s.h / 2;
    if (rx <= 0 || ry <= 0) return false;
    const dx = pt.x - (s.x + rx);
    const dy = pt.y - (s.y + ry);
    return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
  }
  return pointInPolygon(pt, s.points);
}

export function pointInMarquee(pt: Point, m: MarqueeSelection): boolean {
  let inside = pointInShape(pt, m);
  if (m.ops) {
    for (const item of m.ops) {
      if (item.op === 'add' && pointInShape(pt, item.shape)) inside = true;
      else if (item.op === 'subtract' && pointInShape(pt, item.shape)) inside = false;
    }
  }
  return inside;
}

function translateShape(s: MarqueeShape, dx: number, dy: number): MarqueeShape {
  if (s.kind === 'polygon') {
    return { ...s, points: s.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
  }
  return { ...s, x: s.x + dx, y: s.y + dy };
}

export function translateMarquee(m: MarqueeSelection, dx: number, dy: number): MarqueeSelection {
  const base = translateShape(m, dx, dy);
  if (!m.ops || m.ops.length === 0) return base;
  return {
    ...base,
    ops: m.ops.map((item) => ({ ...item, shape: translateShape(item.shape, dx, dy) })),
  };
}

function scaleShape(s: MarqueeShape, b: { x: number; y: number; w: number; h: number }, left: number, top: number, sx: number, sy: number): MarqueeShape {
  if (s.kind === 'polygon') {
    return {
      kind: 'polygon',
      points: s.points.map((p) => ({
        x: left + (p.x - b.x) * sx,
        y: top + (p.y - b.y) * sy,
      })),
    };
  }
  return {
    ...s,
    x: left + (s.x - b.x) * sx,
    y: top + (s.y - b.y) * sy,
    w: Math.max(1, s.w * sx),
    h: Math.max(1, s.h * sy),
  };
}

export function scaleMarquee(m: MarqueeSelection, origBounds: { x: number; y: number; w: number; h: number }, left: number, top: number, nw: number, nh: number): MarqueeSelection {
  const sx = origBounds.w > 0 ? nw / origBounds.w : 1;
  const sy = origBounds.h > 0 ? nh / origBounds.h : 1;
  const base = scaleShape(m, origBounds, left, top, sx, sy);
  if (!m.ops || m.ops.length === 0) return base;
  return {
    ...base,
    ops: m.ops.map((item) => ({
      ...item,
      shape: scaleShape(item.shape, origBounds, left, top, sx, sy),
    })),
  };
}

export function combineMarquee(existing: MarqueeSelection | null, shape: MarqueeShape, op: MarqueeCombineOp): MarqueeSelection {
  if (!existing) return shape;
  return {
    ...existing,
    ops: [...(existing.ops ?? []), { op, shape }],
  };
}

function traceShapePath(ctx: CanvasRenderingContext2D, s: MarqueeShape): void {
  ctx.beginPath();
  if (s.kind === 'rect') {
    const r = Math.max(0, Math.min(s.radius, s.w / 2, s.h / 2));
    if (r > 0) {
      ctx.moveTo(s.x + r, s.y);
      ctx.lineTo(s.x + s.w - r, s.y);
      ctx.quadraticCurveTo(s.x + s.w, s.y, s.x + s.w, s.y + r);
      ctx.lineTo(s.x + s.w, s.y + s.h - r);
      ctx.quadraticCurveTo(s.x + s.w, s.y + s.h, s.x + s.w - r, s.y + s.h);
      ctx.lineTo(s.x + r, s.y + s.h);
      ctx.quadraticCurveTo(s.x, s.y + s.h, s.x, s.y + s.h - r);
      ctx.lineTo(s.x, s.y + r);
      ctx.quadraticCurveTo(s.x, s.y, s.x + r, s.y);
    } else {
      ctx.rect(s.x, s.y, s.w, s.h);
    }
    ctx.closePath();
    return;
  }
  if (s.kind === 'ellipse') {
    ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.max(0.5, s.w / 2), Math.max(0.5, s.h / 2), 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  s.points.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
}

export function traceMarqueePath(ctx: CanvasRenderingContext2D, m: MarqueeSelection): void {
  traceShapePath(ctx, m);
}

/**
 * Renders the boolean-combined marquee selection (base + add - subtract) as an alpha mask
 * in the transformed document coordinate space on `ctx`.
 */
export function fillMarqueeMask(ctx: CanvasRenderingContext2D, m: MarqueeSelection): void {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000000';
  traceShapePath(ctx, m);
  ctx.fill();
  if (m.ops) {
    for (const item of m.ops) {
      ctx.globalCompositeOperation = item.op === 'add' ? 'source-over' : 'destination-out';
      traceShapePath(ctx, item.shape);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}
