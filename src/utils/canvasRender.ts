import {
  CANVAS_WIDTH,
  type BannerDocument,
  type CanvasLayer,
  type ClipartLayerProps,
  type GradientConfig,
  type ImageLayerProps,
  type Point,
  type ShadowStyle,
  type ShapeLayerProps,
  type TextLayerProps,
  type TextStyleConfig,
} from '../types/editor';
import { applyAdjustmentsToCanvas, hasNonDefaultPixelAdjustments } from './imageAdjust';
import { hasShapeImageAdjustments, processShapeImageToCanvas } from './shapeImageAdjust';
import { clamp, parseColor, rgbaToCss, rgbaToHex } from './color';
import { drawBrushStroke } from './brush';
import { getPolygonVertices, getStarCornerRadii, getStarVertices, traceEllipseArcPath, traceRoundedPolygonPath } from './shapeGeometry';
import { getArrowStampDef } from '../data/arrowStamps';
import {
  computePerspectiveWarpBounds,
  drawPerspectiveWarpedCanvas,
  getTextDistortedCornersLocal,
  isTextDistorted,
} from './perspective';
import { buildCanvasGradient, resolveTextFillGradient } from './gradient';
import { isFontLoaded } from './fontLoader';

const imageCache = new Map<string, HTMLImageElement>();
const adjustedCache = new Map<string, { key: string; canvas: HTMLCanvasElement }>();
let checkerTileCanvas: HTMLCanvasElement | null = null;

function getCheckerTile(): HTMLCanvasElement {
  if (!checkerTileCanvas) {
    const tile = document.createElement('canvas');
    tile.width = 64;
    tile.height = 64;
    const tctx = tile.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#26262c';
      tctx.fillRect(0, 0, 64, 64);
      tctx.fillStyle = '#32323a';
      tctx.fillRect(0, 0, 32, 32);
      tctx.fillRect(32, 32, 32, 32);
    }
    checkerTileCanvas = tile;
  }
  return checkerTileCanvas;
}

const svgNormalizedCache = new Map<string, string>();

function parseSvgLength(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const m = trimmed.match(/^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*(px|pt|pc|mm|cm|in)?$/i);
  if (!m) return null;
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = (m[2] || 'px').toLowerCase();
  const mult =
    unit === 'pt'
      ? 96 / 72
      : unit === 'pc'
        ? 16
        : unit === 'mm'
          ? 96 / 25.4
          : unit === 'cm'
            ? 96 / 2.54
            : unit === 'in'
              ? 96
              : 1;
  return val * mult;
}

export function normalizeSvgDataUrl(dataUrl: string): string {
  if (!dataUrl.startsWith('data:image/svg+xml')) return dataUrl;
  const cached = svgNormalizedCache.get(dataUrl);
  if (cached) return cached;
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') return dataUrl;

  try {
    let svgText = '';
    if (dataUrl.includes(';base64,')) {
      const b64 = dataUrl.split(';base64,')[1] || '';
      const bin = atob(b64.replace(/\s+/g, ''));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      svgText = new TextDecoder('utf-8').decode(bytes);
    } else {
      const comma = dataUrl.indexOf(',');
      if (comma < 0) return dataUrl;
      svgText = decodeURIComponent(dataUrl.slice(comma + 1));
    }

    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    if (doc.querySelector('parsererror')) return dataUrl;
    const svg = doc.documentElement;
    if (!svg || svg.tagName.toLowerCase() !== 'svg') return dataUrl;

    if (!svg.getAttribute('xmlns')) {
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }

    let vbW: number | null = null;
    let vbH: number | null = null;
    const vbAttr = svg.getAttribute('viewBox');
    if (vbAttr) {
      const parts = vbAttr.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
        vbW = parts[2];
        vbH = parts[3];
      }
    }

    const attrW = parseSvgLength(svg.getAttribute('width'));
    const attrH = parseSvgLength(svg.getAttribute('height'));

    if (vbW === null || vbH === null) {
      if (attrW && attrH) {
        vbW = attrW;
        vbH = attrH;
        svg.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
      } else {
        return dataUrl;
      }
    }

    const maxSide = Math.max(vbW, vbH);
    const scale = maxSide < 1024 ? 1024 / maxSide : maxSide > 2048 ? 2048 / maxSide : 1;
    const outW = Number((vbW * scale).toFixed(2));
    const outH = Number((vbH * scale).toFixed(2));
    svg.setAttribute('width', String(outW));
    svg.setAttribute('height', String(outH));

    const par = svg.getAttribute('preserveAspectRatio');
    if (!par || par.toLowerCase().includes('slice')) {
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    }

    const serialized = new XMLSerializer().serializeToString(svg);
    const utf8Bytes = new TextEncoder().encode(serialized);
    let bin = '';
    for (let i = 0; i < utf8Bytes.length; i += 0x8000) {
      bin += String.fromCharCode(...utf8Bytes.subarray(i, i + 0x8000));
    }
    const normalized = `data:image/svg+xml;base64,${btoa(bin)}`;
    svgNormalizedCache.set(dataUrl, normalized);
    return normalized;
  } catch {
    return dataUrl;
  }
}

export function getLoadedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(src);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing;
    if (onLoad) existing.addEventListener('load', onLoad, { once: true });
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    onLoad?.();
  };
  img.src = src.startsWith('data:image/svg+xml') ? normalizeSvgDataUrl(src) : src;
  imageCache.set(src, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function clearAdjustedCache(layerId?: string) {
  if (layerId) adjustedCache.delete(layerId);
  else adjustedCache.clear();
}

const MAX_TEXT_WARP_CACHE = 24;
const textSrcCache = new Map<string, { key: string; canvas: HTMLCanvasElement; padX: number; padY: number }>();
const textWarpResultCache = new Map<
  string,
  { key: string; canvas: HTMLCanvasElement; offsetX: number; offsetY: number }
>();

export function clearTextWarpCache(layerId?: string) {
  if (layerId) {
    textSrcCache.delete(layerId);
    textWarpResultCache.delete(layerId);
  } else {
    textSrcCache.clear();
    textWarpResultCache.clear();
  }
}

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T) {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= MAX_TEXT_WARP_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

let shadowSilCanvas: HTMLCanvasElement | null = null;
let shadowOutCanvas: HTMLCanvasElement | null = null;
let shadowMaskCanvas: HTMLCanvasElement | null = null;
let shadowTiltCanvas: HTMLCanvasElement | null = null;
let shadowSliceCanvas: HTMLCanvasElement | null = null;
let shadowPerspCanvas: HTMLCanvasElement | null = null;
let shadowWarpCanvas: HTMLCanvasElement | null = null;
let textStrokeCanvas: HTMLCanvasElement | null = null;

function ensureShadowCanvas(ref: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  const c = ref ?? document.createElement('canvas');
  const cw = Math.min(8192, Math.max(1, Math.ceil(w)));
  const ch = Math.min(8192, Math.max(1, Math.ceil(h)));
  if (c.width !== cw) c.width = cw;
  if (c.height !== ch) c.height = ch;
  return c;
}

function getShadowSpread(shadow: ShadowStyle): number {
  if (!shadow.enabled) return 0;
  return shadow.mode === 'ambient'
    ? (shadow.ambientSpread ?? shadow.spread ?? 0)
    : (shadow.directionalSpread ?? shadow.spread ?? 0);
}

interface ShadowRenderParams {
  rgbaColor: string;
  r?: number;
  g?: number;
  b?: number;
  alpha?: number;
  blur: number;
  localDx: number;
  localDy: number;
  spread: number;
  tiltEnabled?: boolean;
  tiltX?: number;
  tiltY?: number;
  tiltScale?: number;
  tiltGradientEnabled?: boolean;
  tiltGradientStart?: number;
  tiltGradientEnd?: number;
  tiltGradientColorEnd?: string;
  tiltBlurFalloff?: number;
  tiltPivotX?: number;
  tiltPivotY?: number;
  tiltOffsetX?: number;
  tiltOffsetY?: number;
  tiltSpreadStart?: number;
  tiltSpread?: number;
}

function resolveShadowParams(
  shadow: ShadowStyle,
  rotationDeg = 0,
  flipX = false,
  flipY = false
): ShadowRenderParams | null {
  if (!shadow.enabled) return null;
  const parsed = parseColor(shadow.color);
  const explicitOpacity =
    shadow.mode === 'ambient'
      ? (shadow.ambientOpacity ?? shadow.opacity)
      : (shadow.directionalOpacity ?? shadow.opacity);
  const finalAlpha = clamp(explicitOpacity !== undefined ? explicitOpacity : parsed.a, 0, 1);
  if (finalAlpha <= 0) return null;

  const activeBlur =
    shadow.mode === 'ambient'
      ? (shadow.ambientBlur ?? shadow.blur ?? 10)
      : (shadow.directionalBlur ?? shadow.blur ?? 8);
  const spread = Math.max(0, getShadowSpread(shadow));
  const rad = (shadow.angle * Math.PI) / 180;
  const ox = shadow.mode === 'ambient' ? 0 : Math.cos(rad) * shadow.distance;
  const oy = shadow.mode === 'ambient' ? 0 : Math.sin(rad) * shadow.distance;

  const rotRad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  const localDx = (ox * cos + oy * sin) * (flipX ? -1 : 1);
  const localDy = (-ox * sin + oy * cos) * (flipY ? -1 : 1);

  return {
    rgbaColor: rgbaToCss({ r: parsed.r, g: parsed.g, b: parsed.b, a: finalAlpha }),
    r: parsed.r,
    g: parsed.g,
    b: parsed.b,
    alpha: finalAlpha,
    blur: Math.max(0, activeBlur),
    localDx,
    localDy,
    spread,
    tiltEnabled: shadow.mode === 'directional' && Boolean(shadow.tiltEnabled),
    tiltX: shadow.tiltX ?? 0,
    tiltY: shadow.tiltY ?? 0,
    tiltScale: clamp(shadow.tiltScale ?? 1, 0.1, 4.0),
    tiltGradientEnabled: shadow.tiltGradientEnabled ?? true,
    tiltGradientStart: clamp(shadow.tiltGradientStart ?? 100, 0, 100),
    tiltGradientEnd: clamp(shadow.tiltGradientEnd ?? 0, 0, 100),
    tiltGradientColorEnd: shadow.tiltGradientColorEnd,
    tiltBlurFalloff: Math.max(0, Math.min(60, shadow.tiltBlurFalloff ?? 0)),
    tiltPivotX: clamp(shadow.tiltPivotX ?? 50, 0, 100),
    tiltPivotY: clamp(shadow.tiltPivotY ?? 100, 0, 100),
    tiltOffsetX: shadow.tiltOffsetX ?? 0,
    tiltOffsetY: shadow.tiltOffsetY ?? 0,
    tiltSpreadStart: clamp(shadow.tiltSpreadStart ?? 1, 0.2, 3.0),
    tiltSpread: clamp(shadow.tiltSpread ?? 1, 0.2, 3.0),
  };
}

/**
 * Renders a drop shadow onto `ctx` (in the element's current local coordinate space)
 * while knocking out (erasing) the shadow underneath the element's own silhouette so
 * semi-transparent elements are never darkened by their own shadow.
 */
function drawKnockedOutShadow(
  ctx: CanvasRenderingContext2D,
  contentW: number,
  contentH: number,
  params: ShadowRenderParams,
  drawCaster: (sctx: CanvasRenderingContext2D) => void,
  drawKnockout?: (mctx: CanvasRenderingContext2D) => void,
  centerX = 0,
  centerY = 0
) {
  if (typeof document === 'undefined') return;
  const spread = Math.max(0, params.spread);
  const blur = Math.max(0, params.blur);
  const margin = Math.ceil(spread + blur * 2 + 24);
  const offW = Math.min(4096, Math.max(1, Math.ceil(contentW + margin * 2)));
  const offH = Math.min(4096, Math.max(1, Math.ceil(contentH + margin * 2)));

  shadowSilCanvas = ensureShadowCanvas(shadowSilCanvas, offW, offH);
  shadowOutCanvas = ensureShadowCanvas(shadowOutCanvas, offW * 2, offH);
  const sctx = shadowSilCanvas.getContext('2d');
  const octx = shadowOutCanvas.getContext('2d');
  if (!sctx || !octx) return;

  // 1. Render solid caster silhouette centered at (offW/2, offH/2)
  sctx.clearRect(0, 0, offW, offH);
  sctx.save();
  sctx.translate(offW / 2 - centerX, offH / 2 - centerY);
  drawCaster(sctx);
  sctx.restore();

  // Z-axis tilted shadow path (supports front/back/left/right tilt, linear gradient, progressive distance blur)
  const tiltX = params.tiltX ?? 0;
  const tiltY = params.tiltY ?? 0;
  const tiltScale = params.tiltScale ?? 1;
  if (params.tiltEnabled && (Math.abs(tiltX) > 0.1 || Math.abs(tiltY) > 0.1)) {
    const normX = clamp(tiltX / 80, -1, 1);
    const normY = clamp(tiltY / 80, -1, 1);
    const baseScaleY =
      Math.abs(tiltY) < 1
        ? 0.65
        : (normY >= 0 ? 1 : -1) * Math.max(0.2, Math.abs(normY) * 1.15);
    const baseSkewX = -normX * 1.65;
    const scaleY = baseScaleY * tiltScale;
    const skewX = baseSkewX * tiltScale;
    const tiltSpreadStart = clamp(params.tiltSpreadStart ?? 1, 0.2, 3.0);
    const tiltSpreadEnd = clamp(params.tiltSpread ?? 1, 0.2, 3.0);
    const pivotX = clamp((params.tiltPivotX ?? 50) / 100, 0, 1);
    const pivotY = clamp((params.tiltPivotY ?? 100) / 100, 0, 1);
    const tiltOffsetX = params.tiltOffsetX ?? 0;
    const tiltOffsetY = params.tiltOffsetY ?? 0;
    const drawDx = params.localDx + tiltOffsetX;
    const drawDy = params.localDy + tiltOffsetY;

    const distUp = contentH * pivotY;
    const distDown = contentH * (1 - pivotY);
    const castDist = distUp >= distDown ? distUp : -distDown;
    const castVecX = -castDist * skewX;
    const castVecY = -castDist * scaleY;
    const castLen = Math.max(1, Math.hypot(castVecX, castVecY));
    const castAngle = Math.atan2(castVecY, castVecX) - Math.PI / 2;
    const needsPerspective =
      Math.abs(tiltSpreadStart - 1) >= 0.01 || Math.abs(tiltSpreadEnd - 1) >= 0.01;

    const falloff = Math.max(0, params.tiltBlurFalloff ?? 0);
    const maxBlur = blur + falloff;
    const projectedH = Math.max(1, Math.abs(contentH * scaleY));
    const skewReach = Math.abs(skewX * contentH);
    const maxDim = Math.max(contentW, contentH);
    const spreadReach = Math.max(0, (Math.max(tiltSpreadStart, tiltSpreadEnd) - 1) * maxDim * 0.65);
    const diagReach = Math.ceil(castLen + maxDim * 0.65);
    const padX = Math.ceil(spread + maxBlur * 2.2 + (needsPerspective ? Math.max(skewReach, diagReach * 0.75) : skewReach) + spreadReach + 48);
    const padY = Math.ceil(spread + maxBlur * 2.2 + (needsPerspective ? Math.max(projectedH, diagReach) : projectedH) + 48);
    const tiltW = Math.min(4096, Math.max(1, Math.ceil(contentW + padX * 2)));
    const tiltH = Math.min(4096, Math.max(1, Math.ceil(contentH + padY * 2)));
    const anchorX = tiltW / 2;
    const anchorY = tiltH / 2;

    shadowTiltCanvas = ensureShadowCanvas(shadowTiltCanvas, tiltW, tiltH);
    const tctx = shadowTiltCanvas.getContext('2d');
    if (!tctx) return;
    tctx.clearRect(0, 0, tiltW, tiltH);

    // Solid silhouette coordinates of object hinge (default bottom-center: pivotX=0.5, pivotY=1.0)
    const silHingeX = offW / 2 - contentW / 2 + contentW * pivotX;
    const silHingeY = offH / 2 - contentH / 2 + contentH * pivotY;
    const localPivotX = centerX - contentW / 2 + contentW * pivotX;
    const localPivotY = centerY - contentH / 2 + contentH * pivotY;

    // Pre-render the tilted silhouette aligned to +Y, then warp into a single seamless solid silhouette (NO blur per strip!)
    if (needsPerspective) {
      shadowPerspCanvas = ensureShadowCanvas(shadowPerspCanvas, tiltW, tiltH);
      shadowWarpCanvas = ensureShadowCanvas(shadowWarpCanvas, tiltW, tiltH);
      const pctx = shadowPerspCanvas.getContext('2d');
      const wctx = shadowWarpCanvas.getContext('2d');
      if (pctx && wctx) {
        pctx.clearRect(0, 0, tiltW, tiltH);
        pctx.save();
        pctx.translate(anchorX, anchorY);
        pctx.rotate(-castAngle);
        pctx.transform(1, 0, skewX, scaleY, 0, 0);
        pctx.drawImage(shadowSilCanvas!, -silHingeX, -silHingeY);
        pctx.restore();

        wctx.clearRect(0, 0, tiltW, tiltH);
        wctx.save();
        wctx.translate(anchorX, anchorY);
        wctx.rotate(castAngle);
        const stripStep = castLen > 1400 ? 2 : 1;
        const yMin = Math.max(0, Math.floor(anchorY - maxDim));
        const yMax = Math.min(tiltH, Math.ceil(anchorY + castLen + maxDim));
        for (let sy = yMin; sy < yMax; sy += stripStep) {
          const sh = Math.min(stripStep, yMax - sy);
          const relY = sy + sh * 0.5 - anchorY;
          const t = clamp(relY / castLen, 0, 1);
          const rowScaleX = tiltSpreadStart + (tiltSpreadEnd - tiltSpreadStart) * t;
          const rowDrawW = tiltW * rowScaleX;
          wctx.drawImage(
            shadowPerspCanvas,
            0,
            sy,
            tiltW,
            sh,
            -anchorX * rowScaleX,
            sy - anchorY,
            rowDrawW,
            sh + 0.5
          );
        }
        wctx.restore();
      }
    }

    const drawTiltedWithBlur = (targetCtx: CanvasRenderingContext2D, blurRadius: number, colorCss: string) => {
      targetCtx.save();
      targetCtx.shadowColor = colorCss;
      targetCtx.shadowBlur = blurRadius;
      targetCtx.shadowOffsetX = tiltW * 2;
      targetCtx.shadowOffsetY = 0;

      if (!needsPerspective || !shadowWarpCanvas) {
        targetCtx.translate(anchorX - tiltW * 2, anchorY);
        targetCtx.transform(1, 0, skewX, scaleY, 0, 0);
        targetCtx.drawImage(shadowSilCanvas!, -silHingeX, -silHingeY);
      } else {
        targetCtx.drawImage(shadowWarpCanvas, -tiltW * 2, 0);
      }
      targetCtx.restore();
    };

    const baseR = params.r ?? 0;
    const baseG = params.g ?? 0;
    const baseB = params.b ?? 0;
    const baseAlpha = params.alpha ?? 1;
    const solidColor = rgbaToCss({ r: baseR, g: baseG, b: baseB, a: 1 });
    const xStart = anchorX;
    const xEnd = anchorX + castVecX;
    const yStart = anchorY;
    const yEnd = anchorY + castVecY;

    if (falloff <= 0.5) {
      drawTiltedWithBlur(tctx, blur, solidColor);
    } else {
      // Composite 6 smoothly overlapping blur bands along the cast direction (t = 0 near -> t = 1 far)
      const steps = 6;
      shadowSliceCanvas = ensureShadowCanvas(shadowSliceCanvas, tiltW, tiltH);
      const slctx = shadowSliceCanvas.getContext('2d');
      if (slctx) {
        const dxSpan = xEnd - xStart;
        const dySpan = yEnd - yStart;
        for (let i = 0; i < steps; i++) {
          const t = i / (steps - 1);
          const bandBlur = blur + falloff * t * t;
          slctx.clearRect(0, 0, tiltW, tiltH);
          drawTiltedWithBlur(slctx, bandBlur, solidColor);

          // Linear band mask peaking at t with smooth fade into neighbor bands along the cast vector
          const t0 = Math.max(0, (i - 1) / (steps - 1));
          const t1 = Math.min(1, (i + 1) / (steps - 1));
          const gx0 = xStart + dxSpan * t0;
          const gy0 = yStart + dySpan * t0;
          const gx1 = xStart + dxSpan * t1;
          const gy1 = yStart + dySpan * t1;
          const grad = slctx.createLinearGradient(gx0, gy0, gx1, gy1);
          const peakPos = t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 0.5;
          if (i === 0) {
            grad.addColorStop(0, 'rgba(0,0,0,1)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
          } else if (i === steps - 1) {
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, 'rgba(0,0,0,1)');
          } else {
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(peakPos, 'rgba(0,0,0,1)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
          }
          slctx.save();
          slctx.globalCompositeOperation = 'destination-in';
          slctx.fillStyle = grad;
          slctx.fillRect(0, 0, tiltW, tiltH);
          slctx.restore();

          tctx.save();
          tctx.globalCompositeOperation = 'lighter';
          tctx.drawImage(shadowSliceCanvas, 0, 0);
          tctx.restore();
        }
      } else {
        drawTiltedWithBlur(tctx, blur + falloff * 0.5, solidColor);
      }
    }

    // Apply linear gradient fade / color shift along the cast direction
    if (params.tiltGradientEnabled) {
      const startA = clamp(((params.tiltGradientStart ?? 100) / 100) * baseAlpha, 0, 1);
      const endA = clamp(((params.tiltGradientEnd ?? 0) / 100) * baseAlpha, 0, 1);
      const g = tctx.createLinearGradient(xStart, yStart, xEnd, yEnd);
      if (params.tiltGradientColorEnd) {
        const endC = parseColor(params.tiltGradientColorEnd);
        g.addColorStop(0, rgbaToCss({ r: baseR, g: baseG, b: baseB, a: startA }));
        g.addColorStop(1, rgbaToCss({ r: endC.r, g: endC.g, b: endC.b, a: endA }));
        tctx.save();
        tctx.globalCompositeOperation = 'source-in';
        tctx.fillStyle = g;
        tctx.fillRect(0, 0, tiltW, tiltH);
        tctx.restore();
      } else {
        g.addColorStop(0, `rgba(0,0,0,${startA})`);
        g.addColorStop(1, `rgba(0,0,0,${endA})`);
        tctx.save();
        tctx.globalCompositeOperation = 'destination-in';
        tctx.fillStyle = g;
        tctx.fillRect(0, 0, tiltW, tiltH);
        tctx.restore();
      }
    } else if (baseAlpha < 1) {
      tctx.save();
      tctx.globalCompositeOperation = 'destination-in';
      tctx.fillStyle = `rgba(0,0,0,${baseAlpha})`;
      tctx.fillRect(0, 0, tiltW, tiltH);
      tctx.restore();
    }

    // Knock out object's own footprint so semi-transparent objects aren't darkened
    let maskCanvas: HTMLCanvasElement = shadowSilCanvas;
    if (drawKnockout) {
      shadowMaskCanvas = ensureShadowCanvas(shadowMaskCanvas, offW, offH);
      const mctx = shadowMaskCanvas.getContext('2d');
      if (mctx) {
        mctx.clearRect(0, 0, offW, offH);
        mctx.save();
        mctx.translate(offW / 2 - centerX, offH / 2 - centerY);
        drawKnockout(mctx);
        mctx.restore();
        maskCanvas = shadowMaskCanvas;
      }
    }
    tctx.save();
    tctx.globalCompositeOperation = 'destination-out';
    tctx.drawImage(maskCanvas, anchorX - silHingeX - drawDx, anchorY - silHingeY - drawDy);
    tctx.restore();

    ctx.drawImage(
      shadowTiltCanvas,
      0,
      0,
      tiltW,
      tiltH,
      localPivotX - anchorX + drawDx,
      localPivotY - anchorY + drawDy,
      tiltW,
      tiltH
    );
    return;
  }

  // 2. Cast pure native shadowBlur into right half [offW, 2*offW] (WebKit-safe, no culling)
  octx.clearRect(0, 0, offW * 2, offH);
  octx.save();
  octx.shadowColor = params.rgbaColor;
  octx.shadowBlur = blur;
  octx.shadowOffsetX = offW;
  octx.shadowOffsetY = 0;
  octx.drawImage(shadowSilCanvas, 0, 0);
  octx.restore();

  // 3. Build knockout mask (reuse caster canvas when no separate mask is needed)
  let maskCanvas: HTMLCanvasElement = shadowSilCanvas;
  if (drawKnockout) {
    shadowMaskCanvas = ensureShadowCanvas(shadowMaskCanvas, offW, offH);
    const mctx = shadowMaskCanvas.getContext('2d');
    if (mctx) {
      mctx.clearRect(0, 0, offW, offH);
      mctx.save();
      mctx.translate(offW / 2 - centerX, offH / 2 - centerY);
      drawKnockout(mctx);
      mctx.restore();
      maskCanvas = shadowMaskCanvas;
    }
  }

  // 4. Knock out the element's own footprint from the right-half shadow
  octx.save();
  octx.beginPath();
  octx.rect(offW, 0, offW, offH);
  octx.clip();
  octx.globalCompositeOperation = 'destination-out';
  octx.drawImage(maskCanvas, offW - params.localDx, -params.localDy);
  octx.restore();

  // 5. Composite knocked-out shadow onto main canvas
  ctx.drawImage(
    shadowOutCanvas,
    offW,
    0,
    offW,
    offH,
    centerX - offW / 2 + params.localDx,
    centerY - offH / 2 + params.localDy,
    offW,
    offH
  );
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  doc: BannerDocument,
  includeChecker = false,
  onAssetLoad?: () => void
) {
  const { width, height, background } = doc;
  ctx.clearRect(0, 0, width, height);
  if (background.mode === 'transparent' || (background.mode === 'image' && !background.image?.src)) {
    if (includeChecker) {
      const pattern = ctx.createPattern(getCheckerTile(), 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
      }
    }
  } else if (background.mode === 'solid') {
    ctx.fillStyle = background.color1;
    ctx.fillRect(0, 0, width, height);
  } else if (background.mode === 'image') {
    ctx.fillStyle = background.image?.bgColor || '#000000';
    ctx.fillRect(0, 0, width, height);
  } else {
    const rad = ((background.gradientAngle - 90) * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const len = Math.hypot(width, height) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len
    );
    grad.addColorStop(0, background.color1);
    grad.addColorStop(1, background.color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  const bgImg = background.image;
  if (bgImg?.src) {
    const img = getLoadedImage(bgImg.src, onAssetLoad);
    if (img) {
      let source: HTMLImageElement | HTMLCanvasElement = img;
      const hasBasicAdj = Boolean(bgImg.adjustments && hasNonDefaultPixelAdjustments(bgImg.adjustments));
      const hasPhotoAdj = hasShapeImageAdjustments(bgImg.photoAdjustments);
      if (hasBasicAdj || hasPhotoAdj) {
        const key =
          (hasBasicAdj ? JSON.stringify(bgImg.adjustments) : '') +
          '|' +
          (hasPhotoAdj ? JSON.stringify(bgImg.photoAdjustments) : '') +
          '|' +
          bgImg.src.length +
          '|' +
          bgImg.src.slice(-24);
        const cached = adjustedCache.get('__canvas_bg__');
        if (cached && cached.key === key) {
          source = cached.canvas;
        } else {
          let processed: HTMLImageElement | HTMLCanvasElement = img;
          if (hasBasicAdj && bgImg.adjustments) {
            processed = applyAdjustmentsToCanvas(img, bgImg.adjustments, 2560);
          }
          if (hasPhotoAdj) {
            processed = processShapeImageToCanvas(processed, bgImg.photoAdjustments, 2560);
          }
          if (processed instanceof HTMLCanvasElement) {
            adjustedCache.set('__canvas_bg__', { key, canvas: processed });
          }
          source = processed;
        }
      }

      const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
      const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
      const crop = bgImg.crop ?? { x: 0, y: 0, w: 1, h: 1 };
      const sx = crop.x * srcW;
      const sy = crop.y * srcH;
      const sw = Math.max(1, crop.w * srcW);
      const sh = Math.max(1, crop.h * srcH);

      const coverScale = Math.max(width / sw, height / sh);
      const scale = Math.max(0.1, bgImg.scale ?? 1);
      const drawW = sw * coverScale * scale;
      const drawH = sh * coverScale * scale;
      const cx = width / 2 + (bgImg.offsetX ?? 0);
      const cy = height / 2 + (bgImg.offsetY ?? 0);
      const rotRad = ((bgImg.rotation ?? 0) * Math.PI) / 180;

      const isFullBgCrop = crop.x <= 0.001 && crop.y <= 0.001 && crop.w >= 0.999 && crop.h >= 0.999;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      ctx.globalAlpha = Math.max(0, Math.min(1, bgImg.opacity ?? 1));
      ctx.translate(cx, cy);
      if (rotRad !== 0) ctx.rotate(rotRad);
      ctx.scale(bgImg.flipX ? -1 : 1, bgImg.flipY ? -1 : 1);
      if (isFullBgCrop) {
        ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.drawImage(source, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
      }
      ctx.restore();
    }
  }
}

function drawImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: CanvasLayer & { type: 'image' },
  onAssetLoad?: () => void
) {
  const props: ImageLayerProps = layer.props;
  const img = getLoadedImage(props.src, onAssetLoad);
  if (!img) return;

  let source: HTMLImageElement | HTMLCanvasElement = img;
  if (hasNonDefaultPixelAdjustments(props.adjustments)) {
    const key = JSON.stringify(props.adjustments) + '|' + props.src.length + '|' + props.src.slice(-24);
    const cached = adjustedCache.get(layer.id);
    if (cached && cached.key === key) {
      source = cached.canvas;
    } else {
      const processed = applyAdjustmentsToCanvas(img, props.adjustments, 2560);
      adjustedCache.set(layer.id, { key, canvas: processed });
      source = processed;
    }
  }

  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const sx = props.crop.x * srcW;
  const sy = props.crop.y * srcH;
  const sw = Math.max(1, props.crop.w * srcW);
  const sh = Math.max(1, props.crop.h * srcH);

  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.scale(props.flipX ? -1 : 1, props.flipY ? -1 : 1);

  const dx = -layer.width / 2;
  const dy = -layer.height / 2;

  const isFullCrop =
    props.crop.x <= 0.001 &&
    props.crop.y <= 0.001 &&
    props.crop.w >= 0.999 &&
    props.crop.h >= 0.999;
  const drawSourceTo = (target: CanvasRenderingContext2D, tx: number, ty: number) => {
    // Use 5-arg drawImage when uncropped to avoid WebKit/WKWebView SVG source-rect clipping bugs
    if (isFullCrop) {
      target.drawImage(source, tx, ty, layer.width, layer.height);
    } else {
      target.drawImage(source, sx, sy, sw, sh, tx, ty, layer.width, layer.height);
    }
  };

  const shadowParams = resolveShadowParams(props.shadow, layer.rotation, props.flipX, props.flipY);
  if (shadowParams) {
    const drawImageClipped = (target: CanvasRenderingContext2D, ox = 0, oy = 0) => {
      target.save();
      if (props.border.radius > 0) {
        roundRectPath(target, dx + ox, dy + oy, layer.width, layer.height, props.border.radius);
        target.clip();
      }
      drawSourceTo(target, dx + ox, dy + oy);
      target.restore();
    };
    const drawKnockout = (mctx: CanvasRenderingContext2D) => {
      drawImageClipped(mctx);
      if (props.border.enabled && props.border.width > 0) {
        mctx.save();
        mctx.strokeStyle = '#000000';
        mctx.lineWidth = props.border.width;
        if (props.border.dashed) mctx.setLineDash([props.border.width * 2.5, props.border.width * 1.5]);
        roundRectPath(mctx, dx, dy, layer.width, layer.height, props.border.radius);
        mctx.stroke();
        mctx.restore();
      }
    };
    const hasSpread = shadowParams.spread > 0.5;
    drawKnockedOutShadow(
      ctx,
      layer.width + (props.border.enabled ? props.border.width * 2 : 0),
      layer.height + (props.border.enabled ? props.border.width * 2 : 0),
      shadowParams,
      (sctx) => {
        if (hasSpread) {
          const steps = 12;
          for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            drawImageClipped(sctx, Math.cos(a) * shadowParams.spread, Math.sin(a) * shadowParams.spread);
          }
        }
        drawImageClipped(sctx);
      },
      hasSpread || (props.border.enabled && props.border.width > 0) ? drawKnockout : undefined
    );
  }

  ctx.save();
  if (props.border.radius > 0) {
    roundRectPath(ctx, dx, dy, layer.width, layer.height, props.border.radius);
    ctx.clip();
  }
  drawSourceTo(ctx, dx, dy);
  ctx.restore();

  if (props.border.enabled && props.border.width > 0) {
    ctx.save();
    ctx.strokeStyle = props.border.color;
    ctx.lineWidth = props.border.width;
    if (props.border.dashed) ctx.setLineDash([props.border.width * 2.5, props.border.width * 1.5]);
    roundRectPath(ctx, dx, dy, layer.width, layer.height, props.border.radius);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function getLineDashPattern(style: NonNullable<ShapeLayerProps['lineStyle']>, lineW: number): number[] {
  switch (style) {
    case 'dashed':
      return [lineW * 2.8, lineW * 1.6];
    case 'dotted':
      return [0.1, Math.max(lineW * 1.85, 3)];
    case 'dashDot':
      return [lineW * 3, lineW * 1.4, 0.1, lineW * 1.4];
    default:
      return [];
  }
}

function sampleQuadraticPoints(p0: Point, cp: Point, p1: Point, segments = 32): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const inv = 1 - t;
    out.push({
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y,
    });
  }
  return out;
}

function arrowHeadPullback(style: ShapeLayerProps['arrowEnd'] | ShapeLayerProps['arrowStart'], size: number, lineWidth: number): number {
  switch (style) {
    case 'triangle':
      return size * 0.72;
    case 'open':
    case 'openHalfTop':
    case 'openHalfBottom':
      return Math.max(lineWidth * 0.65, 2);
    case 'diamond':
      return size * 0.55;
    case 'dot':
      return size * 0.35;
    default:
      return 0;
  }
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  angle: number,
  style: ShapeLayerProps['arrowEnd'],
  size: number,
  color: string | CanvasGradient | CanvasPattern,
  lineWidth: number
) {
  if (style === 'none') return;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tx = (lx: number, ly: number) => tip.x + lx * cos - ly * sin;
  const ty = (lx: number, ly: number) => tip.y + lx * sin + ly * cos;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(tx(0, 0), ty(0, 0));
    ctx.lineTo(tx(-size, -size * 0.52), ty(-size, -size * 0.52));
    ctx.lineTo(tx(-size * 0.78, 0), ty(-size * 0.78, 0));
    ctx.lineTo(tx(-size, size * 0.52), ty(-size, size * 0.52));
    ctx.closePath();
    ctx.fill();
  } else if (style === 'open') {
    ctx.beginPath();
    ctx.moveTo(tx(-size * 0.9, -size * 0.5), ty(-size * 0.9, -size * 0.5));
    ctx.lineTo(tx(0, 0), ty(0, 0));
    ctx.lineTo(tx(-size * 0.9, size * 0.5), ty(-size * 0.9, size * 0.5));
    ctx.stroke();
  } else if (style === 'openHalfTop') {
    ctx.beginPath();
    ctx.moveTo(tx(-size * 0.9, -size * 0.52), ty(-size * 0.9, -size * 0.52));
    ctx.lineTo(tx(0, 0), ty(0, 0));
    ctx.stroke();
  } else if (style === 'openHalfBottom') {
    ctx.beginPath();
    ctx.moveTo(tx(-size * 0.9, size * 0.52), ty(-size * 0.9, size * 0.52));
    ctx.lineTo(tx(0, 0), ty(0, 0));
    ctx.stroke();
  } else if (style === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(tx(0, 0), ty(0, 0));
    ctx.lineTo(tx(-size * 0.55, -size * 0.42), ty(-size * 0.55, -size * 0.42));
    ctx.lineTo(tx(-size * 1.1, 0), ty(-size * 1.1, 0));
    ctx.lineTo(tx(-size * 0.55, size * 0.42), ty(-size * 0.55, size * 0.42));
    ctx.closePath();
    ctx.fill();
  } else if (style === 'dot') {
    ctx.beginPath();
    ctx.arc(tx(-size * 0.35, 0), ty(-size * 0.35, 0), size * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShapeLayer(
  ctx: CanvasRenderingContext2D,
  layer: CanvasLayer & { type: 'shape' },
  onAssetLoad?: () => void
) {
  const props = layer.props;
  ctx.save();

  if (props.kind === 'rectangle' || props.kind === 'ellipse' || props.kind === 'triangle' || props.kind === 'star') {
    ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    const dx = -layer.width / 2;
    const dy = -layer.height / 2;

    const defineShapePathOn = (target: CanvasRenderingContext2D, expand = 0) => {
      if (props.kind === 'rectangle') {
        const r = props.cornerRadius > 0 ? Math.max(0, props.cornerRadius + expand) : 0;
        roundRectPath(target, dx - expand, dy - expand, layer.width + expand * 2, layer.height + expand * 2, r);
      } else if (props.kind === 'ellipse') {
        const sweep = props.arcSweepAngle ?? 360;
        const ir = props.arcInnerRatio ?? 0;
        traceEllipseArcPath(
          target,
          0,
          0,
          Math.max(1, layer.width / 2 + expand),
          Math.max(1, layer.height / 2 + expand),
          props.arcStartAngle ?? 0,
          sweep,
          ir,
          props.cornerRadius > 0 ? props.cornerRadius + expand * 0.5 : 0,
          props.centerOffsetX ?? 0,
          props.centerOffsetY ?? 0
        );
      } else if (props.kind === 'triangle') {
        const pts = getPolygonVertices(
          dx - expand,
          dy - expand,
          Math.max(2, layer.width + expand * 2),
          Math.max(2, layer.height + expand * 2),
          props.sides ?? 3,
          props.centerOffsetX ?? 0,
          props.centerOffsetY ?? 0
        );
        traceRoundedPolygonPath(target, pts, props.cornerRadius > 0 ? props.cornerRadius + expand * 0.5 : 0);
      } else {
        const sides = props.sides ?? 5;
        const pts = getStarVertices(
          dx - expand,
          dy - expand,
          Math.max(2, layer.width + expand * 2),
          Math.max(2, layer.height + expand * 2),
          sides,
          props.starInnerRatio ?? 0.45,
          props.centerOffsetX ?? 0,
          props.centerOffsetY ?? 0,
          props.starOuterRatio ?? 1
        );
        const outerR = props.cornerRadius > 0 ? props.cornerRadius + expand * 0.5 : 0;
        const innerBase = props.starInnerRadius ?? 0;
        const innerR = innerBase > 0 ? innerBase + expand * 0.5 : 0;
        traceRoundedPolygonPath(target, pts, getStarCornerRadii(sides, outerR, innerR));
      }
    };
    const defineShapePath = () => defineShapePathOn(ctx, 0);

    const strokeShapeOn = (target: CanvasRenderingContext2D, strokeColor: string, extraWidth = 0) => {
      if (props.strokeWidth <= 0) return;
      target.save();
      target.strokeStyle = strokeColor;
      const align = props.strokeAlign ?? 'center';
      const w = props.strokeWidth + extraWidth;
      if (align === 'inside') {
        defineShapePathOn(target, 0);
        target.clip();
        defineShapePathOn(target, 0);
        target.lineWidth = w * 2;
        if (props.dashed) target.setLineDash([props.strokeWidth * 2.5, props.strokeWidth * 1.5]);
        target.stroke();
      } else if (align === 'outside') {
        const half = w / 2;
        defineShapePathOn(target, half);
        target.lineWidth = w;
        if (props.dashed) target.setLineDash([props.strokeWidth * 2.5, props.strokeWidth * 1.5]);
        target.stroke();
      } else {
        defineShapePathOn(target, 0);
        target.lineWidth = w;
        if (props.dashed) target.setLineDash([props.strokeWidth * 2.5, props.strokeWidth * 1.5]);
        target.stroke();
      }
      target.restore();
    };

    const shadowParams = resolveShadowParams(props.shadow, layer.rotation);
    const hasBodyFill = props.fillEnabled || Boolean(props.imageFill?.src);
    if (shadowParams && (hasBodyFill || props.strokeWidth > 0)) {
      const strokePad = props.strokeWidth > 0 ? props.strokeWidth * 2 : 0;
      drawKnockedOutShadow(
        ctx,
        layer.width + strokePad,
        layer.height + strokePad,
        shadowParams,
        (sctx) => {
          sctx.fillStyle = '#000000';
          if (hasBodyFill) {
            defineShapePathOn(sctx, shadowParams.spread);
            sctx.fill();
            if (props.strokeWidth > 0 && (props.strokeAlign ?? 'center') !== 'inside') {
              strokeShapeOn(sctx, '#000000', shadowParams.spread * 2);
            }
          } else {
            strokeShapeOn(sctx, '#000000', shadowParams.spread * 2);
          }
        },
        (mctx) => {
          mctx.fillStyle = '#000000';
          if (hasBodyFill) {
            defineShapePathOn(mctx, 0);
            mctx.fill();
          }
          if (props.strokeWidth > 0) {
            strokeShapeOn(mctx, '#000000', 0);
          }
        }
      );
    }

    if (props.fillEnabled) {
      ctx.save();
      ctx.globalAlpha *= props.fillOpacity ?? 1;
      defineShapePath();
      ctx.fillStyle = props.fillGradient?.enabled
        ? buildCanvasGradient(ctx, props.fillGradient, { x: dx, y: dy, w: layer.width, h: layer.height })
        : props.fillColor;
      ctx.fill();
      ctx.restore();
    }

    if (props.imageFill?.src) {
      const img = getLoadedImage(props.imageFill.src, onAssetLoad);
      if (img) {
        const fill = props.imageFill;
        const nw = img.naturalWidth || fill.naturalWidth || 1;
        const nh = img.naturalHeight || fill.naturalHeight || 1;
        const coverScale = Math.max(layer.width / nw, layer.height / nh);
        const drawW = nw * coverScale * fill.scale;
        const drawH = nh * coverScale * fill.scale;
        const drawX = -drawW / 2 + fill.offsetX * layer.width;
        const drawY = -drawH / 2 + fill.offsetY * layer.height;

        let drawSource: HTMLImageElement | HTMLCanvasElement = img;
        if (hasShapeImageAdjustments(fill.adjustments)) {
          const cacheKey = `${layer.id}:shape:${JSON.stringify(fill.adjustments)}:${fill.src.length}:${fill.src.slice(-16)}`;
          const cached = adjustedCache.get(`${layer.id}:shape`);
          if (cached && cached.key === cacheKey) {
            drawSource = cached.canvas;
          } else {
            const processed = processShapeImageToCanvas(img, fill.adjustments, 2048);
            adjustedCache.set(`${layer.id}:shape`, { key: cacheKey, canvas: processed });
            drawSource = processed;
          }
        }

        const photoRotRad = ((fill.rotation ?? 0) * Math.PI) / 180;
        const centerX = fill.offsetX * layer.width;
        const centerY = fill.offsetY * layer.height;

        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        defineShapePath();
        ctx.clip();
        ctx.translate(centerX, centerY);
        if (photoRotRad !== 0) ctx.rotate(photoRotRad);
        ctx.drawImage(drawSource, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }

    if (props.strokeWidth > 0) {
      ctx.save();
      ctx.globalAlpha *= props.strokeOpacity ?? 1;
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      const align = props.strokeAlign ?? 'center';
      const strokePad = align === 'inside' ? 0 : align === 'outside' ? props.strokeWidth : props.strokeWidth / 2;
      ctx.strokeStyle = props.strokeGradient?.enabled
        ? buildCanvasGradient(ctx, props.strokeGradient, {
            x: dx - strokePad,
            y: dy - strokePad,
            w: layer.width + strokePad * 2,
            h: layer.height + strokePad * 2,
          })
        : props.strokeColor;
      if (align === 'inside') {
        defineShapePath();
        ctx.clip();
        defineShapePath();
        ctx.lineWidth = props.strokeWidth * 2;
        if (props.dashed) ctx.setLineDash([props.strokeWidth * 2.5, props.strokeWidth * 1.5]);
        ctx.stroke();
      } else if (align === 'outside') {
        const half = props.strokeWidth / 2;
        if (props.kind === 'rectangle') {
          const r = props.cornerRadius > 0 ? props.cornerRadius + half : 0;
          roundRectPath(
            ctx,
            dx - half,
            dy - half,
            layer.width + props.strokeWidth,
            layer.height + props.strokeWidth,
            r
          );
        } else if (props.kind === 'ellipse') {
          traceEllipseArcPath(
            ctx,
            0,
            0,
            layer.width / 2 + half,
            layer.height / 2 + half,
            props.arcStartAngle ?? 0,
            props.arcSweepAngle ?? 360,
            props.arcInnerRatio ?? 0,
            props.cornerRadius > 0 ? props.cornerRadius + half * 0.5 : 0,
            props.centerOffsetX ?? 0,
            props.centerOffsetY ?? 0
          );
        } else {
          defineShapePathOn(ctx, half);
        }
        ctx.lineWidth = props.strokeWidth;
        if (props.dashed) ctx.setLineDash([props.strokeWidth * 2.5, props.strokeWidth * 1.5]);
        ctx.stroke();
      } else {
        defineShapePath();
        ctx.lineWidth = props.strokeWidth;
        if (props.dashed) ctx.setLineDash([props.strokeWidth * 2.5, props.strokeWidth * 1.5]);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // Freehand brush strokes
  if (props.kind === 'brush') {
    const strokePts = props.points ?? [];
    if (strokePts.length < 1) {
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha *= props.strokeOpacity ?? 1;
    let brushStyle: string | CanvasGradient | CanvasPattern = props.strokeColor;
    if (props.strokeGradient?.enabled) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of strokePts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const pad = Math.max(1, props.strokeWidth / 2);
      brushStyle = buildCanvasGradient(ctx, props.strokeGradient, {
        x: minX - pad,
        y: minY - pad,
        w: Math.max(1, maxX - minX + pad * 2),
        h: Math.max(1, maxY - minY + pad * 2),
      });
    }
    drawBrushStroke(ctx, strokePts, {
      style: props.brushStyle ?? 'round',
      strokeWidth: Math.max(1, props.strokeWidth),
      softness: props.brushSoftness ?? 0.35,
      paint: brushStyle,
    });
    ctx.restore();
    return;
  }

  if (props.kind === 'arrowStamp') {
    const def = getArrowStampDef(props.stampIcon);
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    const size = Math.min(layer.width, layer.height);
    const iconScale = (props.stampBgEnabled ? size * 0.62 : size * 0.9) / 24;
    const strokeW = clamp(props.strokeWidth || 2.2, 0.8, 6);

    const drawStampGeometry = (target: CanvasRenderingContext2D, centerX: number, centerY: number) => {
      if (props.stampBgEnabled) {
        target.fillStyle = props.fillGradient?.enabled
          ? buildCanvasGradient(target, props.fillGradient, {
              x: centerX - size / 2,
              y: centerY - size / 2,
              w: size,
              h: size,
            })
          : (props.stampBgColor ?? '#FFFFFF');
        target.beginPath();
        if (props.stampBgShape === 'rounded') {
          roundRectPath(target, centerX - size / 2, centerY - size / 2, size, size, size * 0.22);
        } else {
          target.arc(centerX, centerY, size / 2, 0, Math.PI * 2);
        }
        target.fill();
      }
      target.save();
      target.translate(centerX - 12 * iconScale, centerY - 12 * iconScale);
      target.scale(iconScale, iconScale);
      target.strokeStyle = props.strokeGradient?.enabled
        ? buildCanvasGradient(target, props.strokeGradient, { x: 0, y: 0, w: 24, h: 24 })
        : (props.strokeColor || '#ffffff');
      target.lineWidth = strokeW;
      target.lineCap = 'round';
      target.lineJoin = 'round';
      if (def.circle) {
        target.beginPath();
        target.arc(def.circle.cx, def.circle.cy, def.circle.r, 0, Math.PI * 2);
        target.stroke();
      }
      if (def.rect) {
        target.beginPath();
        roundRectPath(target, def.rect.x, def.rect.y, def.rect.width, def.rect.height, def.rect.rx ?? 0);
        target.stroke();
      }
      for (const d of def.paths) {
        target.stroke(new Path2D(d));
      }
      target.restore();
    };

    const drawRotated = (drawFn: () => void) => {
      if (layer.rotation) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((layer.rotation * Math.PI) / 180);
        ctx.translate(-cx, -cy);
        drawFn();
        ctx.restore();
      } else {
        drawFn();
      }
    };

    const shadowParams = resolveShadowParams(props.shadow, layer.rotation);
    if (shadowParams) {
      const pad = Math.ceil(strokeW * iconScale) + 4;
      const contentSize = Math.max(1, Math.ceil(size + pad * 2));
      drawRotated(() => {
        drawKnockedOutShadow(
          ctx,
          contentSize,
          contentSize,
          shadowParams,
          (sctx) => drawStampGeometry(sctx, cx, cy),
          undefined,
          cx,
          cy
        );
        drawStampGeometry(ctx, cx, cy);
      });
    } else {
      drawRotated(() => drawStampGeometry(ctx, cx, cy));
    }

    ctx.restore();
    return;
  }

  // Path-based shapes (line, polyline, arrow, curvedArrow)
  const pts = props.points && props.points.length >= 2
    ? props.points
    : [
        { x: layer.x, y: layer.y + layer.height / 2 },
        { x: layer.x + layer.width, y: layer.y + layer.height / 2 },
      ];

  const lineW = Math.max(1, props.strokeWidth);
  const headSize = Math.max(20, props.strokeWidth * 4.2);
  const hasArrowEnd =
    props.kind === 'arrow' ||
    props.kind === 'curvedArrow' ||
    ((props.kind === 'polyline' || props.kind === 'line') && props.arrowEnd !== 'none');
  const effectiveLineStyle = props.lineStyle ?? (props.dashed ? 'dashed' : 'solid');
  const isDashedOrDotted = effectiveLineStyle !== 'solid';
  const pullback = hasArrowEnd ? arrowHeadPullback(props.arrowEnd, headSize, lineW) : 0;
  const startHasHead =
    props.arrowStart === 'triangle' || props.arrowStart === 'open' || props.arrowStart === 'diamond' || props.arrowStart === 'dot';
  const startPullback =
    props.arrowStart === 'triangle' || props.arrowStart === 'open' || props.arrowStart === 'diamond'
      ? arrowHeadPullback(props.arrowStart, headSize, lineW)
      : 0;

  const allPathPts = props.kind === 'curvedArrow' && props.curveControl ? [...pts, props.curveControl] : pts;
  let pathMinX = Infinity, pathMaxX = -Infinity, pathMinY = Infinity, pathMaxY = -Infinity;
  for (const p of allPathPts) {
    if (p.x < pathMinX) pathMinX = p.x;
    if (p.x > pathMaxX) pathMaxX = p.x;
    if (p.y < pathMinY) pathMinY = p.y;
    if (p.y > pathMaxY) pathMaxY = p.y;
  }
  const pathBounds = {
    x: pathMinX - lineW / 2,
    y: pathMinY - lineW / 2,
    w: Math.max(1, pathMaxX - pathMinX + lineW),
    h: Math.max(1, pathMaxY - pathMinY + lineW),
  };

  const drawPathGeometry = (target: CanvasRenderingContext2D, isSilhouette: boolean) => {
    target.save();
    if (!isSilhouette) {
      target.globalAlpha *= props.strokeOpacity ?? 1;
    }
    const strokeColor: string | CanvasGradient | CanvasPattern = isSilhouette
      ? '#000000'
      : props.strokeGradient?.enabled
        ? buildCanvasGradient(target, props.strokeGradient, pathBounds)
        : props.strokeColor;
    target.strokeStyle = strokeColor;
    target.lineWidth = lineW;
    const isDottedCap = effectiveLineStyle === 'dotted' || effectiveLineStyle === 'dashDot';
    target.lineCap = isDottedCap ? 'round' : (hasArrowEnd || startHasHead ? 'butt' : (props.arrowStart === 'round' ? 'round' : 'butt'));
    target.lineJoin = 'round';
    target.setLineDash(getLineDashPattern(effectiveLineStyle, lineW));
    const useBrush = Boolean(props.brushStyle && props.brushStyle !== 'round');

    if (props.kind === 'curvedArrow') {
      const p0 = pts[0];
      const p1 = pts[pts.length - 1];
      const cp = props.curveControl ?? {
        x: (p0.x + p1.x) / 2,
        y: (p0.y + p1.y) / 2 - Math.min(180, Math.hypot(p1.x - p0.x, p1.y - p0.y) * 0.3),
      };
      const startAngle =
        Math.hypot(cp.x - p0.x, cp.y - p0.y) > 0.5
          ? Math.atan2(cp.y - p0.y, cp.x - p0.x)
          : Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const endAngle = Math.atan2(p1.y - cp.y, p1.x - cp.x);
      const strokeStart =
        startPullback > 0
          ? { x: p0.x + Math.cos(startAngle) * startPullback, y: p0.y + Math.sin(startAngle) * startPullback }
          : p0;
      const strokeEnd =
        pullback > 0
          ? { x: p1.x - Math.cos(endAngle) * pullback, y: p1.y - Math.sin(endAngle) * pullback }
          : p1;
      if (useBrush) {
        target.setLineDash([]);
        const sampled = sampleQuadraticPoints(strokeStart, cp, strokeEnd, 36);
        drawBrushStroke(target, sampled, {
          style: props.brushStyle,
          strokeWidth: lineW,
          softness: props.brushSoftness ?? 0.1,
          paint: strokeColor,
        });
      } else {
        target.beginPath();
        target.moveTo(strokeStart.x, strokeStart.y);
        target.quadraticCurveTo(cp.x, cp.y, strokeEnd.x, strokeEnd.y);
        target.stroke();
        target.setLineDash([]);
      }
      if (hasArrowEnd && props.arrowStart === 'round' && !isDashedOrDotted && !useBrush) {
        target.fillStyle = strokeColor;
        target.beginPath();
        target.arc(p0.x, p0.y, lineW / 2, startAngle + Math.PI / 2, startAngle - Math.PI / 2, false);
        target.closePath();
        target.fill();
      }
      if (hasArrowEnd) {
        drawArrowHead(target, p1, endAngle, props.arrowEnd, headSize, strokeColor, lineW);
      }
      if (props.arrowStart === 'dot') {
        target.fillStyle = strokeColor;
        target.beginPath();
        target.arc(p0.x, p0.y, Math.max(6, props.strokeWidth * 1.4), 0, Math.PI * 2);
        target.fill();
      } else if (props.arrowStart === 'triangle' || props.arrowStart === 'open' || props.arrowStart === 'diamond') {
        drawArrowHead(target, p0, startAngle + Math.PI, props.arrowStart, headSize, strokeColor, lineW);
      }
    } else {
      const renderPts = pts.slice();
      const dupThreshold = Math.max(2, lineW * 0.35);
      while (
        renderPts.length > 2 &&
        Math.hypot(
          renderPts[renderPts.length - 1].x - renderPts[renderPts.length - 2].x,
          renderPts[renderPts.length - 1].y - renderPts[renderPts.length - 2].y
        ) < dupThreshold
      ) {
        renderPts.pop();
      }
      const p0 = renderPts[0];
      const nextAfterStart = renderPts[1];
      const firstSegLen = Math.hypot(nextAfterStart.x - p0.x, nextAfterStart.y - p0.y);
      let startAngle = Math.atan2(nextAfterStart.y - p0.y, nextAfterStart.x - p0.x);
      for (let i = 1; i < renderPts.length; i++) {
        if (Math.hypot(renderPts[i].x - p0.x, renderPts[i].y - p0.y) > 0.5) {
          startAngle = Math.atan2(renderPts[i].y - p0.y, renderPts[i].x - p0.x);
          break;
        }
      }
      const effStartPull = startPullback > 0 ? Math.min(startPullback, Math.max(0, firstSegLen - 1)) : 0;
      const strokeStart =
        effStartPull > 0
          ? { x: p0.x + Math.cos(startAngle) * effStartPull, y: p0.y + Math.sin(startAngle) * effStartPull }
          : p0;

      const lastIdx = renderPts.length - 1;
      const prev = renderPts[lastIdx - 1];
      const endPt = renderPts[lastIdx];
      const segLen = Math.hypot(endPt.x - prev.x, endPt.y - prev.y);
      const angle = Math.atan2(endPt.y - prev.y, endPt.x - prev.x);
      const effPull = pullback > 0 ? Math.min(pullback, Math.max(0, segLen - 1)) : 0;
      const strokeEnd =
        effPull > 0
          ? { x: endPt.x - Math.cos(angle) * effPull, y: endPt.y - Math.sin(angle) * effPull }
          : endPt;

      if (props.kind === 'polyline' && props.fillEnabled && renderPts.length >= 3) {
        target.save();
        if (!isSilhouette) {
          target.globalAlpha = layer.opacity * (props.fillOpacity ?? 1);
        }
        target.beginPath();
        target.moveTo(renderPts[0].x, renderPts[0].y);
        for (let i = 1; i < renderPts.length; i++) {
          target.lineTo(renderPts[i].x, renderPts[i].y);
        }
        target.closePath();
        target.fillStyle = isSilhouette
          ? '#000000'
          : props.fillGradient?.enabled
            ? buildCanvasGradient(target, props.fillGradient, pathBounds)
            : props.fillColor;
        target.fill();
        target.restore();
      }

      if (useBrush) {
        target.setLineDash([]);
        const brushPts = [strokeStart, ...renderPts.slice(1, lastIdx), strokeEnd];
        drawBrushStroke(target, brushPts, {
          style: props.brushStyle,
          strokeWidth: lineW,
          softness: props.brushSoftness ?? 0.1,
          paint: strokeColor,
        });
      } else {
        target.beginPath();
        target.moveTo(strokeStart.x, strokeStart.y);
        for (let i = 1; i < renderPts.length - 1; i++) {
          target.lineTo(renderPts[i].x, renderPts[i].y);
        }
        target.lineTo(strokeEnd.x, strokeEnd.y);
        target.stroke();
        target.setLineDash([]);
      }

      if (hasArrowEnd && props.arrowStart === 'round' && !isDashedOrDotted && !useBrush) {
        target.fillStyle = strokeColor;
        target.beginPath();
        target.arc(p0.x, p0.y, lineW / 2, startAngle + Math.PI / 2, startAngle - Math.PI / 2, false);
        target.closePath();
        target.fill();
      }
      if (props.arrowStart === 'dot') {
        target.fillStyle = strokeColor;
        target.beginPath();
        target.arc(p0.x, p0.y, Math.max(6, props.strokeWidth * 1.4), 0, Math.PI * 2);
        target.fill();
      } else if (props.arrowStart === 'triangle' || props.arrowStart === 'open' || props.arrowStart === 'diamond') {
        drawArrowHead(target, p0, startAngle + Math.PI, props.arrowStart, headSize, strokeColor, lineW);
      }
      if (hasArrowEnd) {
        drawArrowHead(target, endPt, angle, props.arrowEnd, headSize, strokeColor, lineW);
      }
    }
    target.restore();
  };

  const pathShadowParams = resolveShadowParams(props.shadow, 0);
  if (pathShadowParams) {
    const allPts = [...pts];
    if (props.kind === 'curvedArrow' && props.curveControl) {
      allPts.push(props.curveControl);
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of allPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = Math.ceil(headSize + lineW + 12);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    drawKnockedOutShadow(
      ctx,
      Math.max(1, maxX - minX + pad * 2),
      Math.max(1, maxY - minY + pad * 2),
      pathShadowParams,
      (sctx) => drawPathGeometry(sctx, true),
      undefined,
      cx,
      cy
    );
  }

  drawPathGeometry(ctx, false);
  ctx.restore();
}

let measureCanvas: HTMLCanvasElement | null = null;

function isGradientFullyOpaque(grad: GradientConfig, alphaMult = 1): boolean {
  if (alphaMult < 0.999) return false;
  if (!grad.stops || grad.stops.length === 0) return true;
  return grad.stops.every((s) => {
    const parsed = parseColor(s.color);
    const op = s.opacity !== undefined ? s.opacity : parsed.a;
    return op >= 0.999;
  });
}

export interface ResolvedTextStroke {
  color: string;
  width: number;
  opacity: number;
  gradient?: GradientConfig;
  isOpaque: boolean;
}

export function getActiveTextStrokes(style: TextStyleConfig): ResolvedTextStroke[] {
  if (!style.strokeEnabled) return [];
  const raw = [
    {
      enabled: true,
      color: style.strokeColor || '#000000',
      width: style.strokeWidth || 0,
      opacity: style.strokeOpacity,
      gradient: style.strokeGradient,
    },
    ...(style.extraStrokes ?? []).slice(0, 2),
  ];
  const resolved: ResolvedTextStroke[] = [];
  for (const item of raw) {
    if (item.enabled === false) continue;
    const width = Math.max(0, item.width || 0);
    if (width <= 0) continue;
    const parsed = parseColor(item.color || '#000000');
    const opacity = item.opacity !== undefined ? clamp(item.opacity, 0, 1) : clamp(parsed.a, 0, 1);
    if (opacity <= 0) continue;
    const isOpaque = item.gradient?.enabled
      ? isGradientFullyOpaque(item.gradient, opacity)
      : opacity >= 0.999;
    resolved.push({
      color: item.color || '#000000',
      width,
      opacity,
      gradient: item.gradient,
      isOpaque,
    });
  }
  return resolved;
}

export function getTotalTextStrokeWidth(style: TextStyleConfig): number {
  return getActiveTextStrokes(style).reduce((sum, s) => sum + s.width, 0);
}

export function getTextBoxPadding(style: TextStyleConfig): { padX: number; padY: number } {
  const totalStrokeW = getTotalTextStrokeWidth(style);
  const padX =
    (style.boxEnabled ? style.boxPaddingX * 2 : 0) +
    totalStrokeW * 2 +
    Math.max(40, Math.round(style.fontSize * 0.5));
  const padY =
    (style.boxEnabled ? style.boxPaddingY * 2 : 0) +
    totalStrokeW * 2 +
    Math.max(20, Math.round(style.fontSize * 0.25));
  return { padX, padY };
}

function measureTextWidth(ctx: CanvasRenderingContext2D, text: string, letterSpacing: number): number {
  if (!letterSpacing) return ctx.measureText(text).width;
  const chars = Array.from(text);
  let w = 0;
  for (let i = 0; i < chars.length; i++) {
    w += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? letterSpacing : 0);
  }
  return w;
}

export function wrapTextLines(
  text: string,
  style: TextStyleConfig,
  maxContentWidth: number
): string[] {
  const paragraphs = (text || '').split('\n');
  if (maxContentWidth <= 0 || typeof document === 'undefined') return paragraphs;
  if (!measureCanvas) measureCanvas = document.createElement('canvas');
  const ctx = measureCanvas.getContext('2d');
  if (!ctx) return paragraphs;

  const fontSpec = `${style.italic ? 'italic ' : ''}${style.fontWeight} ${style.fontSize}px "${style.fontFamily}", "Noto Sans KR", sans-serif`;
  ctx.font = fontSpec;
  const spacing = style.letterSpacing || 0;
  const result: string[] = [];

  for (const paragraph of paragraphs) {
    if (!paragraph) {
      result.push('');
      continue;
    }
    const tokens = paragraph.match(/\s+|\S+/g) ?? [''];
    let line = '';

    for (const token of tokens) {
      const candidate = line + token;
      if (measureTextWidth(ctx, candidate, spacing) <= maxContentWidth) {
        line = candidate;
        continue;
      }
      if (/^\s+$/.test(token)) {
        const trimmed = line.replace(/[ \t]+$/, '');
        if (trimmed) result.push(trimmed);
        line = '';
        continue;
      }
      if (line.length > 0) {
        const trimmed = line.replace(/[ \t]+$/, '');
        if (trimmed) result.push(trimmed);
        line = '';
      }
      if (measureTextWidth(ctx, token, spacing) <= maxContentWidth) {
        line = token;
        continue;
      }
      // Single long word / unbroken CJK run: wrap by character
      const chars = Array.from(token);
      for (const ch of chars) {
        const next = line + ch;
        if (line.length > 0 && measureTextWidth(ctx, next, spacing) > maxContentWidth) {
          result.push(line);
          line = ch;
        } else {
          line = next;
        }
      }
    }
    result.push(line.replace(/[ \t]+$/, ''));
  }

  return result.length > 0 ? result : [''];
}

export function measureTextLayerSize(
  text: string,
  style: TextStyleConfig,
  options?: { maxWidth?: number }
): { width: number; height: number; lineHeightPx: number } {
  const { padX, padY } = getTextBoxPadding(style);
  const lines =
    options?.maxWidth !== undefined
      ? wrapTextLines(text || '', style, Math.max(20, options.maxWidth - padX))
      : (text || '').split('\n');
  const lineHeight = style.lineHeight || 1.2;
  const lineH = style.fontSize * lineHeight;
  const totalH = Math.max(1, lines.length) * lineH;

  let maxLineW = 40;
  if (typeof document !== 'undefined') {
    if (!measureCanvas) measureCanvas = document.createElement('canvas');
    const ctx = measureCanvas.getContext('2d');
    if (ctx) {
      const fontSpec = `${style.italic ? 'italic ' : ''}${style.fontWeight} ${style.fontSize}px "${style.fontFamily}", "Noto Sans KR", sans-serif`;
      ctx.font = fontSpec;
      maxLineW = Math.max(...lines.map((line) => measureTextWidth(ctx, line, style.letterSpacing || 0)), 40);
    }
  }

  return {
    width: Math.max(120, Math.ceil(maxLineW + padX)),
    height: Math.max(Math.ceil(lineH + padY), Math.ceil(totalH + padY)),
    lineHeightPx: lineH,
  };
}

export function computeAutoTextBounds(
  layer: { x: number; y: number; width: number; height: number; props?: { autoWrap?: boolean } },
  text: string,
  style: TextStyleConfig,
  options?: {
    minWidth?: number;
    shrinkWidth?: boolean;
    autoWrap?: boolean;
    clampToCanvas?: boolean;
    canvasMargin?: number;
    isPaste?: boolean;
  }
): { x: number; y: number; width: number; height: number; autoWrap?: boolean } {
  const minW = options?.minWidth ?? 120;
  const margin = options?.canvasMargin ?? 40;
  const maxCanvasW = CANVAS_WIDTH - margin * 2;
  const isWrapped = options?.autoWrap ?? Boolean(layer.props?.autoWrap);

  if (isWrapped) {
    const nextW = options?.clampToCanvas
      ? clamp(Math.max(minW, layer.width), minW, maxCanvasW)
      : Math.max(minW, layer.width);
    const wrapped = measureTextLayerSize(text, style, { maxWidth: nextW });
    let nextX = layer.x;
    if (style.align === 'center') {
      nextX = layer.x + (layer.width - nextW) / 2;
    } else if (style.align === 'right') {
      nextX = layer.x + (layer.width - nextW);
    }
    if (options?.clampToCanvas) {
      nextX = clamp(nextX, margin, Math.max(margin, CANVAS_WIDTH - margin - nextW));
    }
    return { x: nextX, y: layer.y, width: nextW, height: wrapped.height, autoWrap: true };
  }

  const measured = measureTextLayerSize(text, style);
  if (options?.clampToCanvas && measured.width > maxCanvasW) {
    const nextW = maxCanvasW;
    const wrapped = measureTextLayerSize(text, style, { maxWidth: nextW });
    return { x: margin, y: layer.y, width: nextW, height: wrapped.height, autoWrap: true };
  }

  const nextW = options?.shrinkWidth
    ? Math.max(minW, measured.width)
    : Math.max(layer.width, minW, measured.width);
  const nextH = measured.height;

  let nextX = layer.x;
  if (style.align === 'center') {
    nextX = layer.x + (layer.width - nextW) / 2;
  } else if (style.align === 'right') {
    nextX = layer.x + (layer.width - nextW);
  }
  if (options?.clampToCanvas && (options.isPaste || nextX < 0 || nextX + nextW > CANVAS_WIDTH)) {
    nextX = clamp(nextX, margin, Math.max(margin, CANVAS_WIDTH - margin - nextW));
  }

  return { x: nextX, y: layer.y, width: nextW, height: nextH };
}

export interface ResolvedTextShadow {
  mode: 'directional' | 'ambient';
  colorHex: string;
  opacity: number;
  distance: number;
  size: number;
  angle: number;
  blur: number;
  rgbaColor: string;
}

export function resolveTextShadow(st: TextStyleConfig): ResolvedTextShadow {
  const parsed = parseColor(st.shadowColor || 'rgba(0,0,0,0.7)');
  const ox = st.shadowOffsetX ?? 0;
  const oy = st.shadowOffsetY ?? 0;
  const derivedDist = Math.round(Math.hypot(ox, oy));
  const derivedAngle =
    derivedDist > 0 ? Math.round(((Math.atan2(oy, ox) * 180) / Math.PI + 360) % 360) : 45;

  const mode: 'directional' | 'ambient' =
    st.shadowMode ?? (derivedDist === 0 && (st.shadowBlur ?? 0) > 0 ? 'ambient' : 'directional');
  const opacity = st.shadowOpacity !== undefined ? clamp(st.shadowOpacity, 0, 1) : clamp(parsed.a, 0, 1);
  const distance = st.shadowDistance !== undefined ? Math.max(0, st.shadowDistance) : derivedDist;
  const size = st.shadowSize !== undefined ? Math.max(0, st.shadowSize) : 0;
  const angle = st.shadowAngle !== undefined ? ((st.shadowAngle % 360) + 360) % 360 : derivedAngle;
  const blur = Math.max(0, st.shadowBlur ?? 18);
  const colorHex = rgbaToHex({ r: parsed.r, g: parsed.g, b: parsed.b, a: 1 }, false);
  const rgbaColor = rgbaToCss({ r: parsed.r, g: parsed.g, b: parsed.b, a: opacity });

  return { mode, colorHex, opacity, distance, size, angle, blur, rgbaColor };
}

function drawTextLayerContent(ctx: CanvasRenderingContext2D, layer: CanvasLayer & { type: 'text' }) {
  const props: TextLayerProps = layer.props;
  const st = props.style;
  const { padX: totalBoxPadX } = getTextBoxPadding(st);
  const lines = props.autoWrap
    ? wrapTextLines(props.text || '', st, Math.max(20, layer.width - totalBoxPadX))
    : (props.text || '').split('\n');

  const fontSpec = `${st.italic ? 'italic ' : ''}${st.fontWeight} ${st.fontSize}px "${st.fontFamily}", "Noto Sans KR", sans-serif`;
  ctx.font = fontSpec;
  ctx.textBaseline = 'middle';

  const lineH = st.fontSize * (st.lineHeight || 1.2);
  const totalH = lines.length * lineH;

  // Measure max line width for background box
  const measureLineWidth = (line: string) => measureTextWidth(ctx, line, st.letterSpacing || 0);
  const maxLineW = Math.max(...lines.map(measureLineWidth), 40);

  // Compute optical vertical bounds so text is truly centered inside the background box
  const measureVerticalMetrics = (line: string) => {
    const sample = line.trim().length > 0 ? line : '한Ag';
    const m = ctx.measureText(sample);
    if (
      typeof m.actualBoundingBoxAscent === 'number' &&
      typeof m.actualBoundingBoxDescent === 'number' &&
      m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 0
    ) {
      return { ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent };
    }
    return { ascent: st.fontSize * 0.45, descent: st.fontSize * 0.45 };
  };
  const firstMetrics = measureVerticalMetrics(lines[0] ?? '');
  const lastMetrics = measureVerticalMetrics(lines[lines.length - 1] ?? '');
  const visualH = Math.max(
    st.fontSize * 0.6,
    (lines.length - 1) * lineH + firstMetrics.ascent + lastMetrics.descent
  );
  const opticalOffsetY = st.boxEnabled ? (firstMetrics.ascent - lastMetrics.descent) / 2 : 0;
  const textYOffset = opticalOffsetY + (st.boxEnabled ? (st.boxTextOffsetY ?? 0) : 0);

  // Background box
  const justifyTargetW = Math.max(maxLineW, layer.width - (st.boxEnabled ? st.boxPaddingX * 2 : 0));
  if (st.boxEnabled) {
    const bw = (st.align === 'justify' ? justifyTargetW : maxLineW) + st.boxPaddingX * 2;
    const bh = visualH + st.boxPaddingY * 2;
    const bx = st.align === 'left' ? -layer.width / 2 : st.align === 'right' ? layer.width / 2 - bw : -bw / 2;
    const by = -bh / 2;
    const maxR = Math.min(bw, bh) / 2;
    const r = Math.min(Math.max(0, st.boxRadius || 0), maxR);
    ctx.save();
    const parsedBox = parseColor(st.boxColor || '#E62E2D');
    const boxOpacity = st.boxOpacity !== undefined ? clamp(st.boxOpacity, 0, 1) : clamp(parsedBox.a, 0, 1);
    if (boxOpacity > 0) {
      roundRectPath(ctx, bx, by, bw, bh, r);
      ctx.fillStyle = rgbaToCss({ r: parsedBox.r, g: parsedBox.g, b: parsedBox.b, a: boxOpacity });
      ctx.fill();
    }
    if (st.boxBorderEnabled && st.boxBorderWidth > 0) {
      const parsedBorder = parseColor(st.boxBorderColor || '#FFFFFF');
      const borderOpacity =
        st.boxBorderOpacity !== undefined ? clamp(st.boxBorderOpacity, 0, 1) : clamp(parsedBorder.a, 0, 1);
      if (borderOpacity > 0) {
        const w = st.boxBorderWidth;
        const pos = st.boxBorderPosition ?? 'center';
        const bStyle = st.boxBorderStyle ?? 'solid';
        ctx.save();
        ctx.strokeStyle = rgbaToCss({ r: parsedBorder.r, g: parsedBorder.g, b: parsedBorder.b, a: borderOpacity });
        ctx.lineWidth = w;
        if (bStyle === 'dashed') {
          ctx.lineCap = 'butt';
          ctx.setLineDash([Math.max(6, w * 2.5), Math.max(4, w * 1.5)]);
        } else if (bStyle === 'dotted') {
          ctx.lineCap = 'round';
          ctx.setLineDash([Math.max(0.5, w * 0.1), Math.max(4, w * 2)]);
        } else {
          ctx.setLineDash([]);
        }
        if (pos === 'inside') {
          roundRectPath(ctx, bx, by, bw, bh, r);
          ctx.clip();
          const iw = Math.max(0, bw - w);
          const ih = Math.max(0, bh - w);
          roundRectPath(ctx, bx + w / 2, by + w / 2, iw, ih, Math.max(0, r - w / 2));
        } else if (pos === 'outside') {
          roundRectPath(ctx, bx - w / 2, by - w / 2, bw + w, bh + w, r > 0 ? r + w / 2 : 0);
        } else {
          roundRectPath(ctx, bx, by, bw, bh, r);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Fill style (solid or gradient: linear / radial / rainbow)
  const parsedTextColor = parseColor(st.color || '#FFFFFF');
  const textOpacity =
    st.colorOpacity !== undefined ? clamp(st.colorOpacity, 0, 1) : clamp(parsedTextColor.a, 0, 1);
  let fillStyle: string | CanvasGradient | CanvasPattern = rgbaToCss({
    r: parsedTextColor.r,
    g: parsedTextColor.g,
    b: parsedTextColor.b,
    a: textOpacity,
  });
  const textFillGrad = resolveTextFillGradient(st);
  if (textFillGrad) {
    const gw = Math.max(1, maxLineW);
    const gh = Math.max(1, totalH);
    const gradAlphaMult = st.fillGradient ? textOpacity : 1;
    fillStyle = buildCanvasGradient(
      ctx,
      textFillGrad,
      { x: -gw / 2, y: -gh / 2 + textYOffset, w: gw, h: gh },
      gradAlphaMult
    );
  }

  const drawAlignedLine = (targetCtx: CanvasRenderingContext2D, line: string, y: number, mode: 'stroke' | 'fill') => {
    const lw = measureLineWidth(line);
    const padX = st.boxEnabled ? st.boxPaddingX : props.autoWrap ? totalBoxPadX / 2 : 0;

    if (st.align === 'justify') {
      const startX = -justifyTargetW / 2;
      const chars = Array.from(line);
      targetCtx.textAlign = 'left';

      if (chars.length > 1 && lw < justifyTargetW) {
        const extra = justifyTargetW - lw;
        const spaceIndices: number[] = [];
        for (let i = 0; i < chars.length; i++) {
          if (chars[i] === ' ') spaceIndices.push(i);
        }
        const hasInternalSpaces = spaceIndices.length > 0 && line.trim().includes(' ');
        const extraPerSpace = hasInternalSpaces ? extra / spaceIndices.length : 0;
        const extraPerChar = hasInternalSpaces ? 0 : extra / (chars.length - 1);

        let x = startX;
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          if (mode === 'stroke') targetCtx.strokeText(ch, x, y);
          else targetCtx.fillText(ch, x, y);
          x += targetCtx.measureText(ch).width + st.letterSpacing;
          if (hasInternalSpaces) {
            if (ch === ' ') x += extraPerSpace;
          } else if (i < chars.length - 1) {
            x += extraPerChar;
          }
        }
        return;
      }

      if (!st.letterSpacing) {
        if (mode === 'stroke') targetCtx.strokeText(line, startX, y);
        else targetCtx.fillText(line, startX, y);
        return;
      }
      let x = startX;
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (mode === 'stroke') targetCtx.strokeText(ch, x, y);
        else targetCtx.fillText(ch, x, y);
        x += targetCtx.measureText(ch).width + st.letterSpacing;
      }
      return;
    }

    let startX = -lw / 2;
    if (st.align === 'left') startX = -layer.width / 2 + padX;
    if (st.align === 'right') startX = layer.width / 2 - lw - padX;

    if (!st.letterSpacing) {
      targetCtx.textAlign = 'left';
      if (mode === 'stroke') targetCtx.strokeText(line, startX, y);
      else targetCtx.fillText(line, startX, y);
      return;
    }
    targetCtx.textAlign = 'left';
    const chars = Array.from(line);
    let x = startX;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (mode === 'stroke') targetCtx.strokeText(ch, x, y);
      else targetCtx.fillText(ch, x, y);
      x += targetCtx.measureText(ch).width + st.letterSpacing;
    }
  };

  const drawLineText = (line: string, y: number, mode: 'stroke' | 'fill') =>
    drawAlignedLine(ctx, line, y, mode);

  const activeStrokes = getActiveTextStrokes(st);
  const totalStrokeW = activeStrokes.reduce((sum, s) => sum + s.width, 0);

  const shadow = resolveTextShadow(st);
  const hasShadow = st.shadowEnabled && shadow.opacity > 0;

  if (hasShadow && typeof document !== 'undefined') {
    const rad = (shadow.angle * Math.PI) / 180;
    const ox = shadow.mode === 'ambient' ? 0 : Math.cos(rad) * shadow.distance;
    const oy = shadow.mode === 'ambient' ? 0 : Math.sin(rad) * shadow.distance;
    const rotRad = (layer.rotation * Math.PI) / 180;
    const localDx = ox * Math.cos(rotRad) + oy * Math.sin(rotRad);
    const localDy = -ox * Math.sin(rotRad) + oy * Math.cos(rotRad);
    // Shadow size is independent of text stroke width
    const spreadStroke = shadow.size * 2;
    const textStrokePad = totalStrokeW * 2;

    const drawTextSil = (target: CanvasRenderingContext2D, strokeW: number) => {
      target.font = fontSpec;
      target.textBaseline = 'middle';
      target.fillStyle = '#000000';
      target.strokeStyle = '#000000';
      target.lineJoin = 'round';
      target.miterLimit = 2;
      lines.forEach((line, idx) => {
        const y = -totalH / 2 + lineH * idx + lineH / 2 + textYOffset;
        if (strokeW > 0) {
          target.lineWidth = strokeW;
          drawAlignedLine(target, line, y, 'stroke');
        }
        drawAlignedLine(target, line, y, 'fill');
      });
    };

    drawKnockedOutShadow(
      ctx,
      Math.max(layer.width, maxLineW) + textStrokePad,
      Math.max(layer.height, totalH) + textStrokePad,
      {
        rgbaColor: shadow.rgbaColor,
        blur: shadow.blur,
        localDx,
        localDy,
        spread: shadow.size,
      },
      (sctx) => drawTextSil(sctx, spreadStroke),
      (mctx) => drawTextSil(mctx, textStrokePad)
    );
  }

  // Outer-only stacked strokes (drawn outermost -> innermost so inner layers sit cleanly on top,
  // knocking out any inner region that would bleed through a semi-transparent fill or inner stroke)
  if (activeStrokes.length > 0) {
    const isFillOpaque = textFillGrad
      ? isGradientFullyOpaque(textFillGrad, st.fillGradient ? textOpacity : 1)
      : textOpacity >= 0.999;

    const cumRadii: number[] = [0];
    for (let i = 0; i < activeStrokes.length; i++) {
      cumRadii.push(cumRadii[i] + activeStrokes[i].width);
    }

    const contentW = Math.max(layer.width, maxLineW);
    const contentH = Math.max(layer.height, totalH + Math.abs(textYOffset) * 2 + st.fontSize);
    const strokeMargin = Math.ceil(totalStrokeW + st.fontSize * 0.5 + 32);
    const offW = Math.min(8192, Math.max(1, Math.ceil(contentW + strokeMargin * 2)));
    const offH = Math.min(8192, Math.max(1, Math.ceil(contentH + strokeMargin * 2)));

    for (let i = activeStrokes.length - 1; i >= 0; i--) {
      const stroke = activeStrokes[i];
      const outerRadius = cumRadii[i + 1];

      // Find the outermost inner layer that is not fully opaque:
      // -1 means none (all inner layers are 100% opaque -> no knockout needed)
      //  0 means only fill is non-opaque -> knock out glyph interior (fillText)
      // >0 means stroke j is non-opaque -> knock out up to cumRadii[j + 1]
      let knockoutRadius = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (!activeStrokes[j].isOpaque) {
          knockoutRadius = cumRadii[j + 1];
          break;
        }
      }
      if (knockoutRadius < 0 && !isFillOpaque) {
        knockoutRadius = 0;
      }

      const useOffscreen = typeof document !== 'undefined' && (knockoutRadius >= 0 || !stroke.isOpaque);
      const parsedStroke = parseColor(stroke.color || '#000000');

      const buildStrokePaint = (target: CanvasRenderingContext2D, alphaMult: number) => {
        if (stroke.gradient?.enabled) {
          const gw = Math.max(1, maxLineW) + outerRadius * 2;
          const gh = Math.max(1, totalH) + outerRadius * 2;
          return buildCanvasGradient(
            target,
            stroke.gradient,
            { x: -gw / 2, y: -gh / 2 + textYOffset, w: gw, h: gh },
            alphaMult
          );
        }
        return rgbaToCss({
          r: parsedStroke.r,
          g: parsedStroke.g,
          b: parsedStroke.b,
          a: alphaMult,
        });
      };

      if (useOffscreen) {
        textStrokeCanvas = ensureShadowCanvas(textStrokeCanvas, offW, offH);
        const sctx = textStrokeCanvas.getContext('2d');
        if (sctx) {
          sctx.clearRect(0, 0, offW, offH);
          sctx.save();
          sctx.translate(offW / 2, offH / 2);
          sctx.font = fontSpec;
          sctx.textBaseline = 'middle';
          sctx.strokeStyle = buildStrokePaint(sctx, 1);
          sctx.lineWidth = outerRadius * 2;
          sctx.lineJoin = 'round';
          sctx.miterLimit = 2;
          lines.forEach((line, idx) => {
            const y = -totalH / 2 + lineH * idx + lineH / 2 + textYOffset;
            drawAlignedLine(sctx, line, y, 'stroke');
          });

          if (knockoutRadius >= 0) {
            sctx.globalCompositeOperation = 'destination-out';
            sctx.fillStyle = '#000000';
            sctx.strokeStyle = '#000000';
            sctx.lineJoin = 'round';
            sctx.miterLimit = 2;
            lines.forEach((line, idx) => {
              const y = -totalH / 2 + lineH * idx + lineH / 2 + textYOffset;
              if (knockoutRadius > 0) {
                sctx.lineWidth = knockoutRadius * 2;
                drawAlignedLine(sctx, line, y, 'stroke');
              }
              drawAlignedLine(sctx, line, y, 'fill');
            });
          }
          sctx.restore();

          ctx.save();
          ctx.globalAlpha *= stroke.opacity;
          ctx.drawImage(textStrokeCanvas, -offW / 2, -offH / 2);
          ctx.restore();
          continue;
        }
      }

      ctx.strokeStyle = buildStrokePaint(ctx, stroke.opacity);
      ctx.lineWidth = outerRadius * 2;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      lines.forEach((line, idx) => {
        const y = -totalH / 2 + lineH * idx + lineH / 2 + textYOffset;
        drawLineText(line, y, 'stroke');
      });
    }
  }

  ctx.fillStyle = fillStyle;
  lines.forEach((line, idx) => {
    const y = -totalH / 2 + lineH * idx + lineH / 2 + textYOffset;
    drawLineText(line, y, 'fill');
  });
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: CanvasLayer & { type: 'text' },
  fastDistortLayerId?: string | null
) {
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);

  if (isTextDistorted(layer.props.distort) && typeof document !== 'undefined') {
    const st = layer.props.style;
    const shadow = resolveTextShadow(st);
    const shadowPad = st.shadowEnabled
      ? shadow.distance + shadow.size + shadow.blur * 2 + 16
      : 0;
    const strokePad = getTotalTextStrokeWidth(st) * 2;
    const boxPadX = st.boxEnabled ? Math.max(0, st.boxPaddingX) : 0;
    const boxPadY = st.boxEnabled ? Math.max(0, st.boxPaddingY) : 0;
    const padX = Math.ceil(Math.max(40, shadowPad + strokePad + boxPadX + st.fontSize * 0.35));
    const padY = Math.ceil(Math.max(40, shadowPad + strokePad + boxPadY + st.fontSize * 0.35));

    const offW = Math.min(4096, Math.max(1, Math.ceil(layer.width + padX * 2)));
    const offH = Math.min(4096, Math.max(1, Math.ceil(layer.height + padY * 2)));
    const actualPadX = (offW - layer.width) / 2;
    const actualPadY = (offH - layer.height) / 2;

    const srcKey = `${isFontLoaded(st.fontFamily) ? 1 : 0}|w${layer.props.autoWrap ? 1 : 0}|${offW}x${offH}|${layer.width.toFixed(1)}x${layer.height.toFixed(1)}|${layer.props.text}|${JSON.stringify(st)}`;

    let srcEntry = textSrcCache.get(layer.id);
    if (!srcEntry || srcEntry.key !== srcKey) {
      const srcCanvas = srcEntry?.canvas ?? document.createElement('canvas');
      if (srcCanvas.width !== offW) srcCanvas.width = offW;
      if (srcCanvas.height !== offH) srcCanvas.height = offH;
      const octx = srcCanvas.getContext('2d');
      if (octx) {
        octx.clearRect(0, 0, offW, offH);
        octx.save();
        octx.translate(offW / 2, offH / 2);
        drawTextLayerContent(octx, layer);
        octx.restore();
        srcEntry = { key: srcKey, canvas: srcCanvas, padX: actualPadX, padY: actualPadY };
        setBoundedCache(textSrcCache, layer.id, srcEntry);
      }
    }

    if (srcEntry) {
      const isFast = fastDistortLayerId === layer.id;
      const gridSize = isFast ? 8 : 18;
      const d = layer.props.distort!;
      const warpKey = `${srcKey}|${d.nw.x.toFixed(4)},${d.nw.y.toFixed(4)},${d.ne.x.toFixed(4)},${d.ne.y.toFixed(4)},${d.se.x.toFixed(4)},${d.se.y.toFixed(4)},${d.sw.x.toFixed(4)},${d.sw.y.toFixed(4)}|g${gridSize}`;

      const cachedWarp = textWarpResultCache.get(layer.id);
      if (cachedWarp && cachedWarp.key === warpKey) {
        ctx.drawImage(cachedWarp.canvas, cachedWarp.offsetX, cachedWarp.offsetY);
        ctx.restore();
        return;
      }

      const corners = getTextDistortedCornersLocal(layer.width, layer.height, d);
      const dstQuad: [Point, Point, Point, Point] = [corners.nw, corners.ne, corners.se, corners.sw];
      const srcRect = { x: srcEntry.padX, y: srcEntry.padY, w: layer.width, h: layer.height };
      const bounds = computePerspectiveWarpBounds(srcEntry.canvas.width, srcEntry.canvas.height, srcRect, dstQuad);

      if (bounds && bounds.width <= 4096 && bounds.height <= 4096) {
        const warpCanvas = cachedWarp?.canvas ?? document.createElement('canvas');
        if (warpCanvas.width !== bounds.width) warpCanvas.width = bounds.width;
        if (warpCanvas.height !== bounds.height) warpCanvas.height = bounds.height;
        const wctx = warpCanvas.getContext('2d');
        if (wctx) {
          wctx.clearRect(0, 0, bounds.width, bounds.height);
          wctx.save();
          wctx.translate(-bounds.minX, -bounds.minY);
          const ok = drawPerspectiveWarpedCanvas(wctx, srcEntry.canvas, srcRect, dstQuad, gridSize);
          wctx.restore();
          if (ok) {
            setBoundedCache(textWarpResultCache, layer.id, {
              key: warpKey,
              canvas: warpCanvas,
              offsetX: bounds.minX,
              offsetY: bounds.minY,
            });
            ctx.drawImage(warpCanvas, bounds.minX, bounds.minY);
            ctx.restore();
            return;
          }
        }
      }

      const ok = drawPerspectiveWarpedCanvas(ctx, srcEntry.canvas, srcRect, dstQuad, gridSize);
      if (ok) {
        ctx.restore();
        return;
      }
    }
  }

  drawTextLayerContent(ctx, layer);
  ctx.restore();
}

function drawClipartLayer(
  ctx: CanvasRenderingContext2D,
  layer: CanvasLayer & { type: 'clipart' },
  onAssetLoad?: () => void
) {
  const props: ClipartLayerProps = layer.props;
  const img = getLoadedImage(props.src, onAssetLoad);
  if (!img) return;

  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.scale(props.flipX ? -1 : 1, props.flipY ? -1 : 1);

  const shadowParams = resolveShadowParams(props.shadow, layer.rotation, props.flipX, props.flipY);
  if (shadowParams) {
    const hasSpread = shadowParams.spread > 0.5;
    drawKnockedOutShadow(
      ctx,
      layer.width,
      layer.height,
      shadowParams,
      (sctx) => {
        if (hasSpread) {
          const steps = 12;
          for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            sctx.drawImage(
              img,
              -layer.width / 2 + Math.cos(a) * shadowParams.spread,
              -layer.height / 2 + Math.sin(a) * shadowParams.spread,
              layer.width,
              layer.height
            );
          }
        }
        sctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
      },
      hasSpread
        ? (mctx) => {
            mctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
          }
        : undefined
    );
  }

  if (props.tintEnabled) {
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(layer.width));
    off.height = Math.max(1, Math.round(layer.height));
    const octx = off.getContext('2d');
    if (octx) {
      octx.drawImage(img, 0, 0, off.width, off.height);
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = props.tintColor;
      octx.fillRect(0, 0, off.width, off.height);
      ctx.drawImage(off, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
    }
  } else {
    ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
  }
  ctx.restore();
}

let clipContentCanvas: HTMLCanvasElement | null = null;
let clipMaskCanvas: HTMLCanvasElement | null = null;

function drawSingleLayer(
  ctx: CanvasRenderingContext2D,
  layer: CanvasLayer,
  options?: { onAssetLoad?: () => void; fastDistortLayerId?: string | null }
) {
  if (layer.type === 'image') drawImageLayer(ctx, layer, options?.onAssetLoad);
  else if (layer.type === 'shape') drawShapeLayer(ctx, layer, options?.onAssetLoad);
  else if (layer.type === 'text') drawTextLayer(ctx, layer, options?.fastDistortLayerId);
  else if (layer.type === 'clipart') drawClipartLayer(ctx, layer, options?.onAssetLoad);
}

export function renderDocumentToCanvas(
  ctx: CanvasRenderingContext2D,
  doc: BannerDocument,
  options?: { includeChecker?: boolean; onAssetLoad?: () => void; fastDistortLayerId?: string | null }
) {
  drawBackground(ctx, doc, options?.includeChecker ?? false, options?.onAssetLoad);

  const hasClipMasks = typeof document !== 'undefined' && doc.layers.some((l) => Boolean(l.clipMaskId));
  const layerById = hasClipMasks ? new Map(doc.layers.map((l) => [l.id, l])) : null;

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    const maskLayer = layer.clipMaskId && layerById ? layerById.get(layer.clipMaskId) : undefined;

    if (maskLayer && maskLayer.id !== layer.id && typeof document !== 'undefined') {
      if (!clipContentCanvas) clipContentCanvas = document.createElement('canvas');
      if (!clipMaskCanvas) clipMaskCanvas = document.createElement('canvas');
      const cw = Math.max(1, Math.round(doc.width));
      const ch = Math.max(1, Math.round(doc.height));
      if (clipContentCanvas.width !== cw || clipContentCanvas.height !== ch) {
        clipContentCanvas.width = cw;
        clipContentCanvas.height = ch;
      }
      if (clipMaskCanvas.width !== cw || clipMaskCanvas.height !== ch) {
        clipMaskCanvas.width = cw;
        clipMaskCanvas.height = ch;
      }
      const cctx = clipContentCanvas.getContext('2d');
      const mctx = clipMaskCanvas.getContext('2d');
      if (cctx && mctx) {
        cctx.clearRect(0, 0, cw, ch);
        cctx.save();
        drawSingleLayer(cctx, layer, options);
        cctx.restore();

        mctx.clearRect(0, 0, cw, ch);
        mctx.save();
        drawSingleLayer(mctx, maskLayer, options);
        mctx.restore();

        cctx.save();
        cctx.globalCompositeOperation = 'destination-in';
        cctx.drawImage(clipMaskCanvas, 0, 0);
        cctx.restore();

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.drawImage(clipContentCanvas, 0, 0, doc.width, doc.height);
        ctx.restore();
        continue;
      }
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.globalCompositeOperation = layer.blendMode;
    drawSingleLayer(ctx, layer, options);
    ctx.restore();
  }
}

export function renderThumbnailDataUrl(doc: BannerDocument, width = 384, height = 216): string {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(width / doc.width, height / doc.height);
  renderDocumentToCanvas(ctx, doc, { includeChecker: false });
  return c.toDataURL('image/png');
}

export function encodeDocumentToDataUrl(
  doc: BannerDocument,
  format: 'jpg' | 'png',
  jpgQuality = 92
): { dataUrl: string; byteSize: number } {
  const c = document.createElement('canvas');
  c.width = doc.width;
  c.height = doc.height;
  const ctx = c.getContext('2d');
  if (!ctx) return { dataUrl: '', byteSize: 0 };
  if (format === 'jpg' && doc.background.mode === 'transparent') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, doc.width, doc.height);
  }
  renderDocumentToCanvas(ctx, doc, { includeChecker: false });
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const dataUrl = format === 'png' ? c.toDataURL(mime) : c.toDataURL(mime, jpgQuality / 100);
  const b64Len = dataUrl.length - dataUrl.indexOf(',') - 1;
  const padding = dataUrl.endsWith('==') ? 2 : dataUrl.endsWith('=') ? 1 : 0;
  const byteSize = Math.max(0, Math.floor((b64Len * 3) / 4) - padding);
  return { dataUrl, byteSize };
}
