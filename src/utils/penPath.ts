import type { PenNode, Point } from '../types/editor';

export function makeCornerNode(x: number, y: number): PenNode {
  return { x, y, inX: x, inY: y, outX: x, outY: y, smooth: false };
}

export function nodeHasOutHandle(n: PenNode): boolean {
  return Math.hypot(n.outX - n.x, n.outY - n.y) > 1;
}

export function nodeHasInHandle(n: PenNode): boolean {
  return Math.hypot(n.inX - n.x, n.inY - n.y) > 1;
}

export function penNodesToSvgPath(nodes: PenNode[], closed: boolean, hoverPt?: Point | null): string {
  if (nodes.length === 0) return '';
  let d = `M ${nodes[0].x} ${nodes[0].y}`;
  const segCount = closed ? nodes.length : nodes.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    d += ` C ${a.outX} ${a.outY}, ${b.inX} ${b.inY}, ${b.x} ${b.y}`;
  }
  if (!closed && hoverPt) {
    const last = nodes[nodes.length - 1];
    d += ` C ${last.outX} ${last.outY}, ${hoverPt.x} ${hoverPt.y}, ${hoverPt.x} ${hoverPt.y}`;
  }
  if (closed) d += ' Z';
  return d;
}

function cubicPoint(a: PenNode, b: PenNode, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: mt3 * a.x + 3 * mt2 * t * a.outX + 3 * mt * t2 * b.inX + t3 * b.x,
    y: mt3 * a.y + 3 * mt2 * t * a.outY + 3 * mt * t2 * b.inY + t3 * b.y,
  };
}

export function samplePenPath(nodes: PenNode[], closed: boolean, stepsPerSeg = 14): Point[] {
  if (nodes.length === 0) return [];
  if (nodes.length === 1) return [{ x: nodes[0].x, y: nodes[0].y }];
  const pts: Point[] = [];
  const segCount = closed ? nodes.length : nodes.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const isLine = !nodeHasOutHandle(a) && !nodeHasInHandle(b);
    if (isLine) {
      pts.push({ x: a.x, y: a.y });
    } else {
      for (let s = 0; s < stepsPerSeg; s++) {
        pts.push(cubicPoint(a, b, s / stepsPerSeg));
      }
    }
  }
  if (!closed) {
    const last = nodes[nodes.length - 1];
    pts.push({ x: last.x, y: last.y });
  }
  return pts;
}

export function recomputeCurvatureHandles(nodes: PenNode[], closed: boolean): PenNode[] {
  const n = nodes.length;
  if (n < 2) return nodes;
  return nodes.map((cur, i) => {
    const prev = i > 0 ? nodes[i - 1] : closed ? nodes[n - 1] : cur;
    const next = i < n - 1 ? nodes[i + 1] : closed ? nodes[0] : cur;
    const tx = (next.x - prev.x) / 6;
    const ty = (next.y - prev.y) / 6;
    return {
      ...cur,
      inX: i === 0 && !closed ? cur.x : cur.x - tx,
      inY: i === 0 && !closed ? cur.y : cur.y - ty,
      outX: i === n - 1 && !closed ? cur.x : cur.x + tx,
      outY: i === n - 1 && !closed ? cur.y : cur.y + ty,
      smooth: true,
    };
  });
}

function perpDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdp(points: Point[], eps: number): Point[] {
  if (points.length <= 2) return points;
  let maxD = 0;
  let idx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDist(points[i], first, last);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps) {
    const left = rdp(points.slice(0, idx + 1), eps);
    const right = rdp(points.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

export function simplifyFreehandToNodes(points: Point[], epsilon = 10): { nodes: PenNode[]; closed: boolean } {
  if (points.length < 3) {
    return { nodes: points.map((p) => makeCornerNode(p.x, p.y)), closed: false };
  }
  const closed = Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y) < 36;
  const simplified = rdp(points, epsilon);
  const trimmed = closed && simplified.length > 3 ? simplified.slice(0, -1) : simplified;
  const rawNodes = trimmed.map((p) => makeCornerNode(p.x, p.y));
  return { nodes: recomputeCurvatureHandles(rawNodes, closed), closed };
}

export function findClosestSegment(
  pt: Point,
  nodes: PenNode[],
  closed: boolean
): { segIndex: number; t: number; point: Point; dist: number } | null {
  const segCount = closed ? nodes.length : nodes.length - 1;
  if (segCount <= 0) return null;
  let best: { segIndex: number; t: number; point: Point; dist: number } | null = null;
  const samples = 20;
  for (let i = 0; i < segCount; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    for (let s = 1; s < samples; s++) {
      const t = s / samples;
      const p = cubicPoint(a, b, t);
      const dist = Math.hypot(pt.x - p.x, pt.y - p.y);
      if (!best || dist < best.dist) {
        best = { segIndex: i, t, point: p, dist };
      }
    }
  }
  return best;
}

export function isPenTool(tool: string): boolean {
  return (
    tool === 'pen' ||
    tool === 'penAddAnchor' ||
    tool === 'penDeleteAnchor' ||
    tool === 'penConvertPoint'
  );
}
