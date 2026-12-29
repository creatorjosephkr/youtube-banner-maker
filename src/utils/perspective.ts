import type { Point, TextDistortCorners } from '../types/editor';

export type CornerKey = 'nw' | 'ne' | 'se' | 'sw';

const ZERO_CORNERS: TextDistortCorners = {
  nw: { x: 0, y: 0 },
  ne: { x: 0, y: 0 },
  se: { x: 0, y: 0 },
  sw: { x: 0, y: 0 },
};

export function normalizeDistortCorners(distort?: TextDistortCorners | null): TextDistortCorners {
  if (!distort) {
    return {
      nw: { ...ZERO_CORNERS.nw },
      ne: { ...ZERO_CORNERS.ne },
      se: { ...ZERO_CORNERS.se },
      sw: { ...ZERO_CORNERS.sw },
    };
  }
  return {
    nw: { x: distort.nw?.x ?? 0, y: distort.nw?.y ?? 0 },
    ne: { x: distort.ne?.x ?? 0, y: distort.ne?.y ?? 0 },
    se: { x: distort.se?.x ?? 0, y: distort.se?.y ?? 0 },
    sw: { x: distort.sw?.x ?? 0, y: distort.sw?.y ?? 0 },
  };
}

export function isTextDistorted(distort?: TextDistortCorners | null, eps = 1e-4): boolean {
  if (!distort) return false;
  return (
    Math.abs(distort.nw?.x ?? 0) > eps ||
    Math.abs(distort.nw?.y ?? 0) > eps ||
    Math.abs(distort.ne?.x ?? 0) > eps ||
    Math.abs(distort.ne?.y ?? 0) > eps ||
    Math.abs(distort.se?.x ?? 0) > eps ||
    Math.abs(distort.se?.y ?? 0) > eps ||
    Math.abs(distort.sw?.x ?? 0) > eps ||
    Math.abs(distort.sw?.y ?? 0) > eps
  );
}

/**
 * Returns the 4 distorted corners in the layer's local unrotated space (centered at 0,0).
 */
export function getTextDistortedCornersLocal(
  width: number,
  height: number,
  distort?: TextDistortCorners | null
): { nw: Point; ne: Point; se: Point; sw: Point } {
  const d = distort ?? ZERO_CORNERS;
  const hw = width / 2;
  const hh = height / 2;
  return {
    nw: { x: -hw + (d.nw?.x ?? 0) * width, y: -hh + (d.nw?.y ?? 0) * height },
    ne: { x: hw + (d.ne?.x ?? 0) * width, y: -hh + (d.ne?.y ?? 0) * height },
    se: { x: hw + (d.se?.x ?? 0) * width, y: hh + (d.se?.y ?? 0) * height },
    sw: { x: -hw + (d.sw?.x ?? 0) * width, y: hh + (d.sw?.y ?? 0) * height },
  };
}

/**
 * Returns the 4 distorted corners in document space (with layer rotation applied).
 */
export function getTextDistortedCornersDoc(
  layer: { x: number; y: number; width: number; height: number; rotation: number },
  distort?: TextDistortCorners | null
): Point[] {
  const local = getTextDistortedCornersLocal(layer.width, layer.height, distort);
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const rad = ((layer.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [local.nw, local.ne, local.se, local.sw].map((p) => ({
    x: cx + p.x * cos - p.y * sin,
    y: cy + p.x * sin + p.y * cos,
  }));
}

/**
 * Solves an 8x8 linear system using Gaussian elimination with partial pivoting.
 */
function solve8x8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }
    if (maxVal < 1e-10) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = M[row][col] / pivot;
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = M[row][n];
    for (let col = row + 1; col < n; col++) {
      sum -= M[row][col] * x[col];
    }
    x[row] = sum / M[row][row];
  }
  return x;
}

/**
 * Computes the 3x3 projective homography matrix mapping 4 source points to 4 destination points.
 * Returns [h0, h1, h2, h3, h4, h5, h6, h7] with h8 = 1, or null if degenerate.
 */
export function computeHomography(
  src: [Point, Point, Point, Point],
  dst: [Point, Point, Point, Point]
): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }
  return solve8x8(A, b);
}

function projectPoint(H: number[], x: number, y: number): Point | null {
  const denom = H[6] * x + H[7] * y + 1;
  if (Math.abs(denom) < 0.02 || denom <= 0) return null;
  return {
    x: (H[0] * x + H[1] * y + H[2]) / denom,
    y: (H[3] * x + H[4] * y + H[5]) / denom,
  };
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const det = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
  if (Math.abs(det) < 1e-6) return;

  // Slightly expand the clip triangle outward from its centroid to eliminate hairline seams
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const expand = 0.65;
  const ex = (x: number, y: number): [number, number] => {
    const vx = x - cx;
    const vy = y - cy;
    const len = Math.hypot(vx, vy);
    if (len < 1e-4) return [x, y];
    return [x + (vx / len) * expand, y + (vy / len) * expand];
  };
  const [c0x, c0y] = ex(dx0, dy0);
  const [c1x, c1y] = ex(dx1, dy1);
  const [c2x, c2y] = ex(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c0x, c0y);
  ctx.lineTo(c1x, c1y);
  ctx.lineTo(c2x, c2y);
  ctx.closePath();
  ctx.clip();

  const a = ((dx1 - dx0) * (sy2 - sy0) - (dx2 - dx0) * (sy1 - sy0)) / det;
  const b = ((dy1 - dy0) * (sy2 - sy0) - (dy2 - dy0) * (sy1 - sy0)) / det;
  const c = ((dx2 - dx0) * (sx1 - sx0) - (dx1 - dx0) * (sx2 - sx0)) / det;
  const d = ((dy2 - dy0) * (sx1 - sx0) - (dy1 - dy0) * (sx2 - sx0)) / det;
  const e = dx0 - a * sx0 - c * sy0;
  const f = dy0 - b * sx0 - d * sy0;

  ctx.transform(a, b, c, d, e, f);
  const minSx = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)) - 1);
  const minSy = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)) - 1);
  const maxSx = Math.min(img.width, Math.ceil(Math.max(sx0, sx1, sx2)) + 1);
  const maxSy = Math.min(img.height, Math.ceil(Math.max(sy0, sy1, sy2)) + 1);
  const sw = maxSx - minSx;
  const sh = maxSy - minSy;
  if (sw > 0 && sh > 0) {
    ctx.drawImage(img, minSx, minSy, sw, sh, minSx, minSy, sw, sh);
  }
  ctx.restore();
}

export function computePerspectiveWarpBounds(
  srcW: number,
  srcH: number,
  srcRect: { x: number; y: number; w: number; h: number },
  dstQuad: [Point, Point, Point, Point]
): { minX: number; minY: number; width: number; height: number } | null {
  const srcCorners: [Point, Point, Point, Point] = [
    { x: srcRect.x, y: srcRect.y },
    { x: srcRect.x + srcRect.w, y: srcRect.y },
    { x: srcRect.x + srcRect.w, y: srcRect.y + srcRect.h },
    { x: srcRect.x, y: srcRect.y + srcRect.h },
  ];
  const H = computeHomography(srcCorners, dstQuad);
  if (!H) return null;

  const fullCorners: Point[] = [];
  for (const [x, y] of [
    [0, 0],
    [srcW, 0],
    [srcW, srcH],
    [0, srcH],
  ]) {
    const p = projectPoint(H, x, y);
    if (!p) return null;
    fullCorners.push(p);
  }

  const margin = 4;
  const minX = Math.floor(Math.min(...fullCorners.map((p) => p.x)) - margin);
  const minY = Math.floor(Math.min(...fullCorners.map((p) => p.y)) - margin);
  const maxX = Math.ceil(Math.max(...fullCorners.map((p) => p.x)) + margin);
  const maxY = Math.ceil(Math.max(...fullCorners.map((p) => p.y)) + margin);
  const width = maxX - minX;
  const height = maxY - minY;
  if (width <= 0 || height <= 0 || !Number.isFinite(width) || !Number.isFinite(height)) {
    return null;
  }
  return { minX, minY, width, height };
}

/**
 * Renders `srcCanvas` onto `ctx` through a perspective homography mapping
 * `srcRect` (the layer's unpadded base box inside `srcCanvas`) to `dstQuad` ([nw, ne, se, sw]).
 */
export function drawPerspectiveWarpedCanvas(
  ctx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  srcRect: { x: number; y: number; w: number; h: number },
  dstQuad: [Point, Point, Point, Point],
  gridSize = 18
): boolean {
  const srcCorners: [Point, Point, Point, Point] = [
    { x: srcRect.x, y: srcRect.y },
    { x: srcRect.x + srcRect.w, y: srcRect.y },
    { x: srcRect.x + srcRect.w, y: srcRect.y + srcRect.h },
    { x: srcRect.x, y: srcRect.y + srcRect.h },
  ];
  const H = computeHomography(srcCorners, dstQuad);
  if (!H) return false;

  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const cols = gridSize;
  const rows = gridSize;

  // Build projected grid points across the full offscreen canvas (including shadow/stroke padding)
  const grid: Array<Array<Point | null>> = new Array(rows + 1);
  for (let r = 0; r <= rows; r++) {
    const sy = (r / rows) * h;
    const rowPts: Array<Point | null> = new Array(cols + 1);
    for (let c = 0; c <= cols; c++) {
      const sx = (c / cols) * w;
      rowPts[c] = projectPoint(H, sx, sy);
    }
    grid[r] = rowPts;
  }

  for (let r = 0; r < rows; r++) {
    const sy0 = (r / rows) * h;
    const sy1 = ((r + 1) / rows) * h;
    for (let c = 0; c < cols; c++) {
      const p00 = grid[r][c];
      const p10 = grid[r][c + 1];
      const p11 = grid[r + 1][c + 1];
      const p01 = grid[r + 1][c];
      if (!p00 || !p10 || !p11 || !p01) continue;

      const sx0 = (c / cols) * w;
      const sx1 = ((c + 1) / cols) * w;

      drawTexturedTriangle(ctx, srcCanvas, sx0, sy0, sx1, sy0, sx1, sy1, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y);
      drawTexturedTriangle(ctx, srcCanvas, sx0, sy0, sx1, sy1, sx0, sy1, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y);
    }
  }

  return true;
}
