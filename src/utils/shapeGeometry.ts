import type { Point } from '../types/editor';

export function clampCenterOffset(ox: number, oy: number, maxRadius = 0.8): { ox: number; oy: number } {
  const len = Math.hypot(ox, oy);
  if (len <= maxRadius || len === 0) return { ox, oy };
  const s = maxRadius / len;
  return { ox: ox * s, oy: oy * s };
}

// Ray from normalized point (ox, oy) inside unit circle in direction (dx, dy)
function rayCircleDistance(ox: number, oy: number, dx: number, dy: number): number {
  const b = 2 * (ox * dx + oy * dy);
  const c = ox * ox + oy * oy - 1;
  const disc = Math.max(0, b * b - 4 * c);
  return (-b + Math.sqrt(disc)) / 2;
}

export function getPolygonVertices(
  x: number,
  y: number,
  width: number,
  height: number,
  sides = 3,
  centerOffsetX = 0,
  centerOffsetY = 0
): Point[] {
  const n = Math.max(3, Math.min(24, Math.round(sides)));
  const rx = width / 2;
  const ry = height / 2;
  const cx = x + rx;
  const cy = y + ry;
  const { ox, oy } = clampCenterOffset(centerOffsetX, centerOffsetY);
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const t = rayCircleDistance(ox, oy, dx, dy);
    pts.push({
      x: cx + (ox + t * dx) * rx,
      y: cy + (oy + t * dy) * ry,
    });
  }
  return pts;
}

export function getStarVertices(
  x: number,
  y: number,
  width: number,
  height: number,
  pointsCount = 5,
  innerRatio = 0.45,
  centerOffsetX = 0,
  centerOffsetY = 0,
  outerRatio = 1
): Point[] {
  const n = Math.max(3, Math.min(24, Math.round(pointsCount)));
  const ir = Math.max(0.1, Math.min(0.95, innerRatio));
  const or = Math.max(0.1, Math.min(2.0, outerRatio));
  const rx = width / 2;
  const ry = height / 2;
  const cx = x + rx;
  const cy = y + ry;
  const { ox, oy } = clampCenterOffset(centerOffsetX, centerOffsetY);
  const pts: Point[] = [];
  const total = n * 2;
  for (let i = 0; i < total; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / total;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tOuter = rayCircleDistance(ox, oy, dx, dy);
    const t = i % 2 === 0 ? tOuter * or : tOuter * ir;
    pts.push({
      x: cx + (ox + t * dx) * rx,
      y: cy + (oy + t * dy) * ry,
    });
  }
  return pts;
}

interface CornerGeometry {
  pStart: Point;
  corner: Point;
  pEnd: Point;
  rounded: boolean;
}

export function getStarCornerRadii(pointsCount: number, outerRadius: number, innerRadius: number): number[] {
  const n = Math.max(3, Math.min(24, Math.round(pointsCount)));
  const out: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    out.push(Math.max(0, i % 2 === 0 ? outerRadius : innerRadius));
  }
  return out;
}

function computeRoundedCorners(pts: Point[], radius: number | number[]): CornerGeometry[] {
  const len = pts.length;
  const out: CornerGeometry[] = [];
  for (let i = 0; i < len; i++) {
    const prev = pts[(i - 1 + len) % len];
    const curr = pts[i];
    const next = pts[(i + 1) % len];
    const rReq = Math.max(0, Array.isArray(radius) ? (radius[i] ?? 0) : radius);
    if (rReq <= 0.01) {
      out.push({ pStart: curr, corner: curr, pEnd: curr, rounded: false });
      continue;
    }
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const d1 = Math.hypot(v1x, v1y);
    const d2 = Math.hypot(v2x, v2y);
    if (d1 < 0.001 || d2 < 0.001) {
      out.push({ pStart: curr, corner: curr, pEnd: curr, rounded: false });
      continue;
    }
    const maxR = Math.min(d1, d2) * 0.48;
    const r = Math.min(rReq, maxR);
    out.push({
      pStart: { x: curr.x + (v1x / d1) * r, y: curr.y + (v1y / d1) * r },
      corner: curr,
      pEnd: { x: curr.x + (v2x / d2) * r, y: curr.y + (v2y / d2) * r },
      rounded: true,
    });
  }
  return out;
}

export function traceRoundedPolygonPath(ctx: CanvasRenderingContext2D, pts: Point[], radius: number | number[] = 0): void {
  if (pts.length < 3) return;
  const corners = computeRoundedCorners(pts, radius);
  ctx.beginPath();
  ctx.moveTo(corners[0].pStart.x, corners[0].pStart.y);
  for (const c of corners) {
    if (c.rounded) {
      ctx.lineTo(c.pStart.x, c.pStart.y);
      ctx.quadraticCurveTo(c.corner.x, c.corner.y, c.pEnd.x, c.pEnd.y);
    } else {
      ctx.lineTo(c.corner.x, c.corner.y);
    }
  }
  ctx.closePath();
}

export function getRoundedPolygonSvgPath(pts: Point[], radius: number | number[] = 0): string {
  if (pts.length < 3) return '';
  const corners = computeRoundedCorners(pts, radius);
  const parts: string[] = [`M ${corners[0].pStart.x} ${corners[0].pStart.y}`];
  for (const c of corners) {
    if (c.rounded) {
      parts.push(`L ${c.pStart.x} ${c.pStart.y} Q ${c.corner.x} ${c.corner.y} ${c.pEnd.x} ${c.pEnd.y}`);
    } else {
      parts.push(`L ${c.corner.x} ${c.corner.y}`);
    }
  }
  parts.push('Z');
  return parts.join(' ');
}

export function traceEllipseArcPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAngleDeg = 0,
  sweepAngleDeg = 360,
  innerRatio = 0,
  cornerRadius = 0,
  centerOffsetX = 0,
  centerOffsetY = 0
): void {
  const safeRx = Math.max(1, rx);
  const safeRy = Math.max(1, ry);
  const sweep = Math.max(1, Math.min(360, sweepAngleDeg));
  const ir = Math.max(0, Math.min(0.95, innerRatio));
  const isFull = sweep >= 359.99;
  const { ox, oy } = clampCenterOffset(centerOffsetX, centerOffsetY);
  const arcCx = cx + ox * safeRx;
  const arcCy = cy + oy * safeRy;
  const inCx = cx + ox * safeRx * (1 - ir);
  const inCy = cy + oy * safeRy * (1 - ir);

  ctx.beginPath();
  if (isFull && ir <= 0.001) {
    ctx.ellipse(cx, cy, safeRx, safeRy, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  if (isFull && ir > 0.001) {
    ctx.ellipse(cx, cy, safeRx, safeRy, 0, 0, Math.PI * 2, false);
    const inRx = Math.max(0.5, safeRx * ir);
    const inRy = Math.max(0.5, safeRy * ir);
    ctx.moveTo(inCx + inRx, inCy);
    ctx.ellipse(inCx, inCy, inRx, inRy, 0, 0, Math.PI * 2, true);
    ctx.closePath();
    return;
  }

  const startRad = ((startAngleDeg - 90) * Math.PI) / 180;
  const sweepRad = (sweep * Math.PI) / 180;
  const endRad = startRad + sweepRad;
  const ptOnEllipse = (a: number, ecx: number, ecy: number, erx: number, ery: number): Point => ({
    x: ecx + Math.cos(a) * erx,
    y: ecy + Math.sin(a) * ery,
  });

  if (cornerRadius <= 0.01) {
    if (ir <= 0.001) {
      ctx.moveTo(arcCx, arcCy);
      ctx.ellipse(cx, cy, safeRx, safeRy, 0, startRad, endRad, false);
      ctx.closePath();
      return;
    }
    const inRx = Math.max(0.5, safeRx * ir);
    const inRy = Math.max(0.5, safeRy * ir);
    ctx.ellipse(cx, cy, safeRx, safeRy, 0, startRad, endRad, false);
    ctx.ellipse(inCx, inCy, inRx, inRy, 0, endRad, startRad, true);
    ctx.closePath();
    return;
  }

  const lerpPt = (a: Point, b: Point, t: number): Point => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const avgOuterR = (safeRx + safeRy) / 2;
  const outerArcLen = avgOuterR * sweepRad;

  if (ir <= 0.001) {
    const pStart = ptOnEllipse(startRad, cx, cy, safeRx, safeRy);
    const pEnd = ptOnEllipse(endRad, cx, cy, safeRx, safeRy);
    const center: Point = { x: arcCx, y: arcCy };
    const startEdgeLen = Math.hypot(pStart.x - arcCx, pStart.y - arcCy);
    const endEdgeLen = Math.hypot(pEnd.x - arcCx, pEnd.y - arcCy);
    const maxEdge = Math.min(startEdgeLen, endEdgeLen) * 0.45;
    const maxArc = outerArcLen * 0.45;
    const r = Math.min(cornerRadius, maxEdge, maxArc);
    const dTheta = Math.min(sweepRad * 0.45, r / Math.max(1, avgOuterR));

    const cFromEnd = lerpPt(center, pEnd, r / Math.max(1, endEdgeLen));
    const cToStart = lerpPt(center, pStart, r / Math.max(1, startEdgeLen));
    const sFromCenter = lerpPt(pStart, center, r / Math.max(1, startEdgeLen));
    const eToCenter = lerpPt(pEnd, center, r / Math.max(1, endEdgeLen));
    const sOnArc = ptOnEllipse(startRad + dTheta, cx, cy, safeRx, safeRy);

    ctx.moveTo(cToStart.x, cToStart.y);
    ctx.lineTo(sFromCenter.x, sFromCenter.y);
    ctx.quadraticCurveTo(pStart.x, pStart.y, sOnArc.x, sOnArc.y);
    ctx.ellipse(cx, cy, safeRx, safeRy, 0, startRad + dTheta, endRad - dTheta, false);
    ctx.quadraticCurveTo(pEnd.x, pEnd.y, eToCenter.x, eToCenter.y);
    ctx.lineTo(cFromEnd.x, cFromEnd.y);
    ctx.quadraticCurveTo(arcCx, arcCy, cToStart.x, cToStart.y);
    ctx.closePath();
    return;
  }

  const inRx = Math.max(0.5, safeRx * ir);
  const inRy = Math.max(0.5, safeRy * ir);
  const avgInnerR = (inRx + inRy) / 2;
  const innerArcLen = avgInnerR * sweepRad;

  const pStartOut = ptOnEllipse(startRad, cx, cy, safeRx, safeRy);
  const pEndOut = ptOnEllipse(endRad, cx, cy, safeRx, safeRy);
  const pStartIn = ptOnEllipse(startRad, inCx, inCy, inRx, inRy);
  const pEndIn = ptOnEllipse(endRad, inCx, inCy, inRx, inRy);
  const startEdgeLen = Math.hypot(pStartOut.x - pStartIn.x, pStartOut.y - pStartIn.y);
  const endEdgeLen = Math.hypot(pEndOut.x - pEndIn.x, pEndOut.y - pEndIn.y);

  const rOut = Math.min(cornerRadius, Math.min(startEdgeLen, endEdgeLen) * 0.48, outerArcLen * 0.45);
  const rIn = Math.min(cornerRadius, Math.min(startEdgeLen, endEdgeLen) * 0.48, innerArcLen * 0.45);
  const dThetaOut = Math.min(sweepRad * 0.45, rOut / Math.max(1, avgOuterR));
  const dThetaIn = Math.min(sweepRad * 0.45, rIn / Math.max(1, avgInnerR));

  const sInToOut = lerpPt(pStartIn, pStartOut, rIn / Math.max(1, startEdgeLen));
  const sOutFromIn = lerpPt(pStartOut, pStartIn, rOut / Math.max(1, startEdgeLen));
  const eOutToIn = lerpPt(pEndOut, pEndIn, rOut / Math.max(1, endEdgeLen));
  const eInFromOut = lerpPt(pEndIn, pEndOut, rIn / Math.max(1, endEdgeLen));
  const sOnOuter = ptOnEllipse(startRad + dThetaOut, cx, cy, safeRx, safeRy);
  const eOnInner = ptOnEllipse(endRad - dThetaIn, inCx, inCy, inRx, inRy);

  ctx.moveTo(sInToOut.x, sInToOut.y);
  ctx.lineTo(sOutFromIn.x, sOutFromIn.y);
  ctx.quadraticCurveTo(pStartOut.x, pStartOut.y, sOnOuter.x, sOnOuter.y);
  ctx.ellipse(cx, cy, safeRx, safeRy, 0, startRad + dThetaOut, endRad - dThetaOut, false);
  ctx.quadraticCurveTo(pEndOut.x, pEndOut.y, eOutToIn.x, eOutToIn.y);
  ctx.lineTo(eInFromOut.x, eInFromOut.y);
  ctx.quadraticCurveTo(pEndIn.x, pEndIn.y, eOnInner.x, eOnInner.y);
  ctx.ellipse(inCx, inCy, inRx, inRy, 0, endRad - dThetaIn, startRad + dThetaIn, true);
  ctx.quadraticCurveTo(pStartIn.x, pStartIn.y, sInToOut.x, sInToOut.y);
  ctx.closePath();
}
