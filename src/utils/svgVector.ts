import type { CanvasLayer, PenNode, Point } from '../types/editor';
import { defaultAdjustments, defaultBorder, defaultShadow } from '../types/editor';
import { normalizeSvgDataUrl } from './canvasRender';
import { penNodesToSvgPath } from './penPath';

export interface SvgColorEntry {
  color: string; // normalized lowercase #rrggbb
  count: number;
  targets: ('fill' | 'stroke' | 'stop' | 'other')[];
}

export interface VectorContour {
  nodes: PenNode[];
  closed: boolean;
}

export interface VectorSubPath {
  id: string;
  label: string;
  contours: VectorContour[];
  fill: string; // #rrggbb or 'none'
  fillOpacity: number;
  stroke: string; // #rrggbb or 'none'
  strokeWidth: number;
  strokeOpacity: number;
  fillRule?: 'nonzero' | 'evenodd';
}

export function vectorSubPathToSvgD(sp: VectorSubPath): string {
  return sp.contours
    .map((c) => penNodesToSvgPath(c.nodes, c.closed))
    .filter(Boolean)
    .join(' ');
}

export interface ParsedSvgDocument {
  viewBox: { x: number; y: number; w: number; h: number };
  subPaths: VectorSubPath[];
}

export function isSvgDataUrl(src: string | undefined | null): boolean {
  return Boolean(src && src.startsWith('data:image/svg+xml'));
}

export function decodeSvgFromDataUrl(dataUrl: string): string | null {
  if (!isSvgDataUrl(dataUrl)) return null;
  try {
    if (dataUrl.includes(';base64,')) {
      const b64 = dataUrl.split(';base64,')[1] || '';
      const bin = atob(b64.replace(/\s+/g, ''));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return new TextDecoder('utf-8').decode(bytes);
    }
    const comma = dataUrl.indexOf(',');
    if (comma < 0) return null;
    return decodeURIComponent(dataUrl.slice(comma + 1));
  } catch {
    return null;
  }
}

export function encodeSvgToDataUrl(svgText: string): string {
  const bytes = new TextEncoder().encode(svgText);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return normalizeSvgDataUrl(`data:image/svg+xml;base64,${btoa(bin)}`);
}

// Color normalization helper using an offscreen 2d canvas for named/rgb/hsl colors
let colorNormCtx: CanvasRenderingContext2D | null = null;
function ensureColorCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!colorNormCtx) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    colorNormCtx = c.getContext('2d');
  }
  return colorNormCtx;
}

export function normalizeSvgColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.trim().toLowerCase();
  if (
    !t ||
    t === 'none' ||
    t === 'transparent' ||
    t === 'inherit' ||
    t === 'currentcolor' ||
    t === 'initial' ||
    t === 'unset' ||
    t.startsWith('url(') ||
    t.startsWith('var(')
  ) {
    return null;
  }
  // Direct #rgb
  const h3 = t.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (h3) return `#${h3[1]}${h3[1]}${h3[2]}${h3[2]}${h3[3]}${h3[3]}`;
  // Direct #rrggbb or #rrggbbaa
  const h6 = t.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
  if (h6) {
    if (h6[2] === '00') return null;
    return `#${h6[1]}`;
  }
  // rgb(...) / rgba(...)
  const rgb = t.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/);
  if (rgb) {
    if (rgb[4] !== undefined) {
      const a = rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
      if (a <= 0) return null;
    }
    const r = Math.max(0, Math.min(255, Math.round(parseFloat(rgb[1]))));
    const g = Math.max(0, Math.min(255, Math.round(parseFloat(rgb[2]))));
    const b = Math.max(0, Math.min(255, Math.round(parseFloat(rgb[3]))));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  // Named colors / hsl fallback via canvas
  const ctx = ensureColorCtx();
  if (ctx) {
    ctx.fillStyle = '#010203';
    ctx.fillStyle = t;
    const out = String(ctx.fillStyle).toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(out)) {
      // Double check invalid color didn't stay sentinel unless literally #010203
      if (out === '#010203' && t !== '#010203') return null;
      return out;
    }
  }
  return null;
}

const COLOR_PROPS = new Set(['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color', 'color']);
const DRAWABLE_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'text']);

function targetKindForProp(prop: string): 'fill' | 'stroke' | 'stop' | 'other' {
  if (prop === 'fill') return 'fill';
  if (prop === 'stroke') return 'stroke';
  if (prop === 'stop-color') return 'stop';
  return 'other';
}

function parseStyleDecl(styleText: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of styleText.split(';')) {
    const idx = part.indexOf(':');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim().toLowerCase();
    const v = part.slice(idx + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

function parseCssRules(svgRoot: Element): Array<{ selector: string; decls: Record<string, string> }> {
  const rules: Array<{ selector: string; decls: Record<string, string> }> = [];
  svgRoot.querySelectorAll('style').forEach((styleEl) => {
    const text = (styleEl.textContent || '').replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /([^{}]+)\{([^{}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const selGroup = m[1].trim();
      const decls = parseStyleDecl(m[2]);
      for (const sel of selGroup.split(',')) {
        const s = sel.trim();
        if (s) rules.push({ selector: s, decls });
      }
    }
  });
  return rules;
}

function selectorMatches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

function computeElementProps(
  el: Element,
  rules: Array<{ selector: string; decls: Record<string, string> }>
): Record<string, string> {
  const chain: Element[] = [];
  let cur: Element | null = el;
  while (cur && cur.nodeType === 1) {
    chain.unshift(cur);
    if (cur.tagName.toLowerCase() === 'svg') break;
    cur = cur.parentElement;
  }
  const merged: Record<string, string> = {};
  const nonInherited = new Set(['transform', 'opacity', 'clip-path', 'filter', 'display', 'visibility']);
  for (const node of chain) {
    const isSelf = node === el;
    // Presentation attributes
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      if (!isSelf && nonInherited.has(name)) continue;
      if (name === 'style' || name === 'class' || name === 'id' || name === 'd' || name === 'points') continue;
      merged[name] = attr.value;
    }
    // CSS <style> rules
    for (const r of rules) {
      if (selectorMatches(node, r.selector)) {
        for (const [k, v] of Object.entries(r.decls)) {
          if (!isSelf && nonInherited.has(k)) continue;
          merged[k] = v;
        }
      }
    }
    // Inline style
    const inline = node.getAttribute('style');
    if (inline) {
      for (const [k, v] of Object.entries(parseStyleDecl(inline))) {
        if (!isSelf && nonInherited.has(k)) continue;
        merged[k] = v;
      }
    }
  }
  return merged;
}

export function extractSvgPalette(dataUrl: string): SvgColorEntry[] {
  const svgText = decodeSvgFromDataUrl(dataUrl);
  if (!svgText || typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return [];
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') return [];

  const map = new Map<string, { count: number; targets: Set<'fill' | 'stroke' | 'stop' | 'other'> }>();
  const record = (raw: string | null | undefined, prop: string) => {
    const hex = normalizeSvgColor(raw);
    if (!hex) return;
    const entry = map.get(hex) ?? { count: 0, targets: new Set() };
    entry.count += 1;
    entry.targets.add(targetKindForProp(prop));
    map.set(hex, entry);
  };

  // Scan <style> blocks
  const rules = parseCssRules(root);
  for (const r of rules) {
    for (const [k, v] of Object.entries(r.decls)) {
      if (COLOR_PROPS.has(k)) record(v, k);
    }
  }

  // Scan all elements
  const all = root.querySelectorAll('*');
  let sawAnyExplicitFillOnDrawable = false;
  all.forEach((el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'defs' || tag === 'style' || tag === 'clippath' || tag === 'mask' || tag === 'metadata') return;
    for (const prop of COLOR_PROPS) {
      const val = el.getAttribute(prop);
      if (val) {
        record(val, prop);
        if (prop === 'fill' && DRAWABLE_TAGS.has(tag)) sawAnyExplicitFillOnDrawable = true;
      }
    }
    const styleAttr = el.getAttribute('style');
    if (styleAttr) {
      const decls = parseStyleDecl(styleAttr);
      for (const [k, v] of Object.entries(decls)) {
        if (COLOR_PROPS.has(k)) {
          record(v, k);
          if (k === 'fill' && DRAWABLE_TAGS.has(tag)) sawAnyExplicitFillOnDrawable = true;
        }
      }
    }
    if (DRAWABLE_TAGS.has(tag)) {
      const computed = computeElementProps(el, rules);
      if (computed.fill && computed.fill !== 'none') sawAnyExplicitFillOnDrawable = true;
    }
  });

  // If SVG has drawable shapes with no fill specified anywhere, SVG defaults fill to #000000
  if (!sawAnyExplicitFillOnDrawable) {
    const hasDrawable = Array.from(all).some((el) => DRAWABLE_TAGS.has(el.tagName.toLowerCase()));
    if (hasDrawable && !map.has('#000000')) {
      map.set('#000000', { count: 1, targets: new Set(['fill']) });
    }
  }

  return Array.from(map.entries())
    .map(([color, v]) => ({ color, count: v.count, targets: Array.from(v.targets) }))
    .sort((a, b) => b.count - a.count);
}

export function recolorSvgDataUrl(dataUrl: string, fromColor: string, toColor: string): string {
  const svgText = decodeSvgFromDataUrl(dataUrl);
  const fromHex = normalizeSvgColor(fromColor);
  const toHex = normalizeSvgColor(toColor) ?? toColor.trim().toLowerCase();
  if (!svgText || !fromHex || !toHex || fromHex === toHex || typeof DOMParser === 'undefined') {
    return dataUrl;
  }

  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return dataUrl;
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') return dataUrl;

  const replaceStyleText = (styleText: string): string => {
    return styleText.replace(/([a-z-]+)\s*:\s*([^;!}]+)/gi, (full, propRaw: string, valRaw: string) => {
      const prop = propRaw.trim().toLowerCase();
      if (!COLOR_PROPS.has(prop)) return full;
      const norm = normalizeSvgColor(valRaw);
      if (norm === fromHex) {
        return `${propRaw}:${toHex}`;
      }
      return full;
    });
  };

  // Replace in <style> tags
  root.querySelectorAll('style').forEach((styleEl) => {
    const text = styleEl.textContent || '';
    styleEl.textContent = text.replace(/\{([^{}]+)\}/g, (_m, body: string) => `{${replaceStyleText(body)}}`);
  });

  // Replace in element attributes & inline styles
  const rules = parseCssRules(root);
  root.querySelectorAll('*').forEach((el) => {
    const tag = el.tagName.toLowerCase();
    for (const prop of COLOR_PROPS) {
      const val = el.getAttribute(prop);
      if (val && normalizeSvgColor(val) === fromHex) {
        el.setAttribute(prop, toHex);
      }
    }
    const styleAttr = el.getAttribute('style');
    if (styleAttr) {
      el.setAttribute('style', replaceStyleText(styleAttr));
    }
    // Handle implicit default #000000 fill when user recolors black
    if (fromHex === '#000000' && DRAWABLE_TAGS.has(tag)) {
      const computed = computeElementProps(el, rules);
      if (computed.fill === undefined) {
        el.setAttribute('fill', toHex);
      }
    }
  });

  const serialized = new XMLSerializer().serializeToString(root);
  return encodeSvgToDataUrl(serialized);
}

export function recolorSvgAllColors(dataUrl: string, toColor: string): string {
  const palette = extractSvgPalette(dataUrl);
  let out = dataUrl;
  for (const entry of palette) {
    if (entry.color !== normalizeSvgColor(toColor)) {
      out = recolorSvgDataUrl(out, entry.color, toColor);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// SVG Path `d` parser & primitive-to-path converter -> PenNode[] subpaths
// ---------------------------------------------------------------------------

function arcToCubics(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  xAxisRotDeg: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number
): Array<[number, number, number, number, number, number]> {
  if ((x1 === x2 && y1 === y2) || rxIn === 0 || ryIn === 0) {
    return [[x1, y1, x2, y2, x2, y2]];
  }
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  const phi = (xAxisRotDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;

  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    const s = Math.sqrt(lam);
    rx *= s;
    ry *= s;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;
  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
  const den = Math.max(1e-12, rx2 * y1p2 + ry2 * x1p2);
  const sign = largeArc === sweep ? -1 : 1;
  const coef = sign * Math.sqrt(num / den);
  const cxp = coef * ((rx * y1p) / ry);
  const cyp = coef * (-(ry * x1p) / rx);

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const det = ux * vy - uy * vx;
    return Math.atan2(det, dot);
  };

  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (sweep === 0 && dTheta > 0) dTheta -= Math.PI * 2;
  if (sweep === 1 && dTheta < 0) dTheta += Math.PI * 2;

  const segs = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const step = dTheta / segs;
  const alpha = (4 / 3) * Math.tan(step / 4);
  const out: Array<[number, number, number, number, number, number]> = [];

  for (let i = 0; i < segs; i++) {
    const a1 = theta1 + i * step;
    const a2 = a1 + step;
    const ca1 = Math.cos(a1);
    const sa1 = Math.sin(a1);
    const ca2 = Math.cos(a2);
    const sa2 = Math.sin(a2);

    const p1x = ca1 - sa1 * alpha;
    const p1y = sa1 + ca1 * alpha;
    const p2x = ca2 + sa2 * alpha;
    const p2y = sa2 - ca2 * alpha;

    const mapPt = (px: number, py: number): Point => ({
      x: cosPhi * (rx * px) - sinPhi * (ry * py) + cx,
      y: sinPhi * (rx * px) + cosPhi * (ry * py) + cy,
    });
    const cp1 = mapPt(p1x, p1y);
    const cp2 = mapPt(p2x, p2y);
    const end = mapPt(ca2, sa2);
    out.push([cp1.x, cp1.y, cp2.x, cp2.y, end.x, end.y]);
  }
  return out;
}

function tokenizeSvgPath(d: string): string[] {
  return d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
}

export function parseSvgPathToSubPaths(d: string): Array<{ nodes: PenNode[]; closed: boolean }> {
  const tokens = tokenizeSvgPath(d);
  const result: Array<{ nodes: PenNode[]; closed: boolean }> = [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCpX = 0;
  let lastCpY = 0;
  let lastCmd = '';
  let curNodes: PenNode[] = [];

  const isCmd = (t: string) => /^[a-zA-Z]$/.test(t);
  const num = () => {
    const v = parseFloat(tokens[i++] ?? '0');
    return Number.isFinite(v) ? v : 0;
  };
  const flush = (closed: boolean) => {
    if (curNodes.length >= 2) {
      if (closed && curNodes.length >= 3) {
        const first = curNodes[0];
        const last = curNodes[curNodes.length - 1];
        if (Math.hypot(first.x - last.x, first.y - last.y) < 0.05) {
          first.inX = last.inX;
          first.inY = last.inY;
          curNodes.pop();
        }
      }
      result.push({ nodes: curNodes, closed });
    }
    curNodes = [];
  };

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      i++;
      continue;
    }

    const rel = cmd === cmd.toLowerCase();
    const uc = cmd.toUpperCase();

    if (uc === 'M') {
      flush(false);
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      curNodes = [{ x, y, inX: x, inY: y, outX: x, outY: y, smooth: false }];
      cx = sx = x;
      cy = sy = y;
      lastCmd = uc;
      // Implicit subsequent pairs are L/l
      cmd = rel ? 'l' : 'L';
    } else if (uc === 'L') {
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      curNodes.push({ x, y, inX: x, inY: y, outX: x, outY: y, smooth: false });
      cx = x;
      cy = y;
      lastCmd = uc;
    } else if (uc === 'H') {
      const x = (rel ? cx : 0) + num();
      curNodes.push({ x, y: cy, inX: x, inY: cy, outX: x, outY: cy, smooth: false });
      cx = x;
      lastCmd = 'L';
    } else if (uc === 'V') {
      const y = (rel ? cy : 0) + num();
      curNodes.push({ x: cx, y, inX: cx, inY: y, outX: cx, outY: y, smooth: false });
      cy = y;
      lastCmd = 'L';
    } else if (uc === 'C') {
      const x1 = (rel ? cx : 0) + num();
      const y1 = (rel ? cy : 0) + num();
      const x2 = (rel ? cx : 0) + num();
      const y2 = (rel ? cy : 0) + num();
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      const prev = curNodes[curNodes.length - 1];
      if (prev) {
        prev.outX = x1;
        prev.outY = y1;
        prev.smooth = Math.hypot(prev.inX - prev.x, prev.inY - prev.y) > 0.5 && Math.hypot(x1 - prev.x, y1 - prev.y) > 0.5;
      }
      curNodes.push({ x, y, inX: x2, inY: y2, outX: x, outY: y, smooth: false });
      lastCpX = x2;
      lastCpY = y2;
      cx = x;
      cy = y;
      lastCmd = 'C';
    } else if (uc === 'S') {
      const x1 = lastCmd === 'C' || lastCmd === 'S' ? 2 * cx - lastCpX : cx;
      const y1 = lastCmd === 'C' || lastCmd === 'S' ? 2 * cy - lastCpY : cy;
      const x2 = (rel ? cx : 0) + num();
      const y2 = (rel ? cy : 0) + num();
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      const prev = curNodes[curNodes.length - 1];
      if (prev) {
        prev.outX = x1;
        prev.outY = y1;
        prev.smooth = true;
      }
      curNodes.push({ x, y, inX: x2, inY: y2, outX: x, outY: y, smooth: false });
      lastCpX = x2;
      lastCpY = y2;
      cx = x;
      cy = y;
      lastCmd = 'S';
    } else if (uc === 'Q') {
      const qx = (rel ? cx : 0) + num();
      const qy = (rel ? cy : 0) + num();
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      const c1x = cx + (2 / 3) * (qx - cx);
      const c1y = cy + (2 / 3) * (qy - cy);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      const prev = curNodes[curNodes.length - 1];
      if (prev) {
        prev.outX = c1x;
        prev.outY = c1y;
      }
      curNodes.push({ x, y, inX: c2x, inY: c2y, outX: x, outY: y, smooth: false });
      lastCpX = qx;
      lastCpY = qy;
      cx = x;
      cy = y;
      lastCmd = 'Q';
    } else if (uc === 'T') {
      const qx = lastCmd === 'Q' || lastCmd === 'T' ? 2 * cx - lastCpX : cx;
      const qy = lastCmd === 'Q' || lastCmd === 'T' ? 2 * cy - lastCpY : cy;
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      const c1x = cx + (2 / 3) * (qx - cx);
      const c1y = cy + (2 / 3) * (qy - cy);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      const prev = curNodes[curNodes.length - 1];
      if (prev) {
        prev.outX = c1x;
        prev.outY = c1y;
      }
      curNodes.push({ x, y, inX: c2x, inY: c2y, outX: x, outY: y, smooth: false });
      lastCpX = qx;
      lastCpY = qy;
      cx = x;
      cy = y;
      lastCmd = 'T';
    } else if (uc === 'A') {
      const rx = num();
      const ry = num();
      const rot = num();
      const large = num();
      const sweep = num();
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      const cubics = arcToCubics(cx, cy, rx, ry, rot, large, sweep, x, y);
      for (const [c1x, c1y, c2x, c2y, ex, ey] of cubics) {
        const prev = curNodes[curNodes.length - 1];
        if (prev) {
          prev.outX = c1x;
          prev.outY = c1y;
        }
        curNodes.push({ x: ex, y: ey, inX: c2x, inY: c2y, outX: ex, outY: ey, smooth: true });
      }
      cx = x;
      cy = y;
      lastCmd = 'A';
    } else if (uc === 'Z') {
      flush(true);
      cx = sx;
      cy = sy;
      lastCmd = 'Z';
      cmd = '';
    } else {
      i++;
    }
  }
  flush(false);
  return result;
}

function elementToPathD(el: Element): string | null {
  const tag = el.tagName.toLowerCase();
  const n = (attr: string, def = 0) => {
    const v = parseFloat(el.getAttribute(attr) ?? '');
    return Number.isFinite(v) ? v : def;
  };
  if (tag === 'path') {
    return el.getAttribute('d');
  }
  if (tag === 'rect') {
    const x = n('x');
    const y = n('y');
    const w = n('width');
    const h = n('height');
    if (w <= 0 || h <= 0) return null;
    let rx = n('rx', -1);
    let ry = n('ry', -1);
    if (rx < 0 && ry < 0) rx = ry = 0;
    else if (rx < 0) rx = ry;
    else if (ry < 0) ry = rx;
    rx = Math.min(rx, w / 2);
    ry = Math.min(ry, h / 2);
    if (rx <= 0 && ry <= 0) {
      return `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`;
    }
    return [
      `M ${x + rx} ${y}`,
      `L ${x + w - rx} ${y}`,
      `A ${rx} ${ry} 0 0 1 ${x + w} ${y + ry}`,
      `L ${x + w} ${y + h - ry}`,
      `A ${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}`,
      `L ${x + rx} ${y + h}`,
      `A ${rx} ${ry} 0 0 1 ${x} ${y + h - ry}`,
      `L ${x} ${y + ry}`,
      `A ${rx} ${ry} 0 0 1 ${x + rx} ${y}`,
      'Z',
    ].join(' ');
  }
  if (tag === 'circle') {
    const cx = n('cx');
    const cy = n('cy');
    const r = n('r');
    if (r <= 0) return null;
    const k = r * 0.5522847498;
    return `M ${cx + r} ${cy} C ${cx + r} ${cy + k}, ${cx + k} ${cy + r}, ${cx} ${cy + r} C ${cx - k} ${cy + r}, ${cx - r} ${cy + k}, ${cx - r} ${cy} C ${cx - r} ${cy - k}, ${cx - k} ${cy - r}, ${cx} ${cy - r} C ${cx + k} ${cy - r}, ${cx + r} ${cy - k}, ${cx + r} ${cy} Z`;
  }
  if (tag === 'ellipse') {
    const cx = n('cx');
    const cy = n('cy');
    const rx = n('rx');
    const ry = n('ry');
    if (rx <= 0 || ry <= 0) return null;
    const kx = rx * 0.5522847498;
    const ky = ry * 0.5522847498;
    return `M ${cx + rx} ${cy} C ${cx + rx} ${cy + ky}, ${cx + kx} ${cy + ry}, ${cx} ${cy + ry} C ${cx - kx} ${cy + ry}, ${cx - rx} ${cy + ky}, ${cx - rx} ${cy} C ${cx - rx} ${cy - ky}, ${cx - kx} ${cy - ry}, ${cx} ${cy - ry} C ${cx + kx} ${cy - ry}, ${cx + rx} ${cy - ky}, ${cx + rx} ${cy} Z`;
  }
  if (tag === 'polygon' || tag === 'polyline') {
    const ptsRaw = (el.getAttribute('points') || '').trim();
    const nums = ptsRaw.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)?.map(Number) ?? [];
    if (nums.length < 4) return null;
    const parts: string[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      parts.push(`${i === 0 ? 'M' : 'L'} ${nums[i]} ${nums[i + 1]}`);
    }
    if (tag === 'polygon') parts.push('Z');
    return parts.join(' ');
  }
  if (tag === 'line') {
    return `M ${n('x1')} ${n('y1')} L ${n('x2')} ${n('y2')}`;
  }
  return null;
}

function getSvgViewBox(svg: Element): { x: number; y: number; w: number; h: number } {
  const vb = svg.getAttribute('viewBox');
  if (vb) {
    const p = vb.trim().split(/[\s,]+/).map(Number);
    if (p.length === 4 && p.every(Number.isFinite) && p[2] > 0 && p[3] > 0) {
      return { x: p[0], y: p[1], w: p[2], h: p[3] };
    }
  }
  const w = parseFloat(svg.getAttribute('width') || '') || 512;
  const h = parseFloat(svg.getAttribute('height') || '') || 512;
  return { x: 0, y: 0, w, h };
}

function transformPoint(pt: Point, m: DOMMatrix): Point {
  return {
    x: m.a * pt.x + m.c * pt.y + m.e,
    y: m.b * pt.x + m.d * pt.y + m.f,
  };
}

function applyMatrixToNodes(nodes: PenNode[], m: DOMMatrix): PenNode[] {
  return nodes.map((n) => {
    const p = transformPoint({ x: n.x, y: n.y }, m);
    const pin = transformPoint({ x: n.inX, y: n.inY }, m);
    const pout = transformPoint({ x: n.outX, y: n.outY }, m);
    return {
      x: p.x,
      y: p.y,
      inX: pin.x,
      inY: pin.y,
      outX: pout.x,
      outY: pout.y,
      smooth: n.smooth,
    };
  });
}

function measureSvgElementCtm(el: Element, svgRoot: SVGSVGElement): DOMMatrix | null {
  try {
    const g = el as SVGGraphicsElement;
    if (typeof g.getCTM === 'function') {
      const m = g.getCTM();
      const rootM = svgRoot.getCTM();
      if (m && rootM) {
        return rootM.inverse().multiply(m);
      }
      return m;
    }
  } catch {
    // ignore
  }
  return null;
}

export function parseSvgToEditableDocument(dataUrl: string): ParsedSvgDocument | null {
  const svgText = decodeSvgFromDataUrl(dataUrl);
  if (!svgText || typeof DOMParser === 'undefined' || typeof document === 'undefined') return null;
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return null;
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') return null;

  const viewBox = getSvgViewBox(root);
  const rules = parseCssRules(root);

  // Mount temporarily off-screen to get exact browser-computed CTMs
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;';
  const liveSvg = document.importNode(root, true) as unknown as SVGSVGElement;
  liveSvg.setAttribute('width', String(viewBox.w));
  liveSvg.setAttribute('height', String(viewBox.h));
  liveSvg.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`);
  host.appendChild(liveSvg);
  document.body.appendChild(host);

  const subPaths: VectorSubPath[] = [];
  try {
    let idx = 0;
    const walk = (node: Element) => {
      const tag = node.tagName.toLowerCase();
      if (tag === 'defs' || tag === 'style' || tag === 'clippath' || tag === 'mask' || tag === 'metadata' || tag === 'title' || tag === 'desc') {
        return;
      }
      if (tag === 'g' || tag === 'svg' || tag === 'a') {
        Array.from(node.children).forEach(walk);
        return;
      }
      const d = elementToPathD(node);
      if (!d) return;
      const computed = computeElementProps(node, rules);
      if (computed.display === 'none' || computed.visibility === 'hidden') return;
      const ctm = measureSvgElementCtm(node, liveSvg);
      const rawFill = computed.fill;
      const fillHex = rawFill === 'none' ? 'none' : (normalizeSvgColor(rawFill) ?? '#000000');
      const rawStroke = computed.stroke;
      const strokeHex = !rawStroke || rawStroke === 'none' ? 'none' : (normalizeSvgColor(rawStroke) ?? 'none');
      const strokeWidth = parseFloat(computed['stroke-width'] || '') || (strokeHex !== 'none' ? 1 : 0);
      const fillOpacity = Math.max(0, Math.min(1, parseFloat(computed['fill-opacity'] ?? computed.opacity ?? '1') || 1));
      const strokeOpacity = Math.max(0, Math.min(1, parseFloat(computed['stroke-opacity'] ?? computed.opacity ?? '1') || 1));
      const fillRule: 'nonzero' | 'evenodd' = computed['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero';

      const parsedSubs = parseSvgPathToSubPaths(d);
      if (parsedSubs.length === 0) return;
      const contours: VectorContour[] = parsedSubs.map((sp) => ({
        nodes: ctm ? applyMatrixToNodes(sp.nodes, ctm) : sp.nodes,
        closed: sp.closed,
      }));
      idx += 1;
      subPaths.push({
        id: `sp-${idx}`,
        label: `${tag} ${idx}`,
        contours,
        fill: fillHex,
        fillOpacity,
        stroke: strokeHex,
        strokeWidth,
        strokeOpacity,
        fillRule,
      });
    };
    walk(liveSvg);
  } finally {
    host.remove();
  }

  return { viewBox, subPaths };
}

export function buildSvgFromEditableDocument(editable: ParsedSvgDocument): string {
  const { viewBox, subPaths } = editable;
  const body = subPaths
    .map((sp) => {
      const d = vectorSubPathToSvgD(sp);
      if (!d) return '';
      const attrs: string[] = [`d="${d}"`];
      attrs.push(`fill="${sp.fill}"`);
      if (sp.fill !== 'none' && sp.fillOpacity < 0.999) {
        attrs.push(`fill-opacity="${sp.fillOpacity.toFixed(2)}"`);
      }
      if (sp.fillRule === 'evenodd') {
        attrs.push('fill-rule="evenodd"');
      }
      if (sp.stroke && sp.stroke !== 'none' && sp.strokeWidth > 0) {
        attrs.push(`stroke="${sp.stroke}"`);
        attrs.push(`stroke-width="${sp.strokeWidth}"`);
        if (sp.strokeOpacity < 0.999) {
          attrs.push(`stroke-opacity="${sp.strokeOpacity.toFixed(2)}"`);
        }
        attrs.push('stroke-linecap="round" stroke-linejoin="round"');
      }
      return `<path ${attrs.join(' ')} />`;
    })
    .filter(Boolean)
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}" width="${viewBox.w}" height="${viewBox.h}" preserveAspectRatio="xMidYMid meet">\n  ${body}\n</svg>`;
  return encodeSvgToDataUrl(svg);
}

// ---------------------------------------------------------------------------
// Decompose / Ungroup SVG into individual editable CanvasLayer items
// ---------------------------------------------------------------------------

export function decomposeSvgToLayers(
  layer: CanvasLayer & { type: 'image' | 'clipart' },
  uidFn: () => string
): CanvasLayer[] | null {
  const svgText = decodeSvgFromDataUrl(layer.props.src);
  if (!svgText || typeof DOMParser === 'undefined' || typeof document === 'undefined') return null;

  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return null;
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') return null;

  const vb = getSvgViewBox(root);
  const rules = parseCssRules(root);

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;';
  const liveSvg = document.importNode(root, true) as unknown as SVGSVGElement;
  liveSvg.setAttribute('width', String(vb.w));
  liveSvg.setAttribute('height', String(vb.h));
  liveSvg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  host.appendChild(liveSvg);
  document.body.appendChild(host);

  const out: CanvasLayer[] = [];
  try {
    // Collect shared <defs> & <style>
    const sharedParts: string[] = [];
    liveSvg.querySelectorAll('defs, style').forEach((el) => {
      sharedParts.push(new XMLSerializer().serializeToString(el));
    });
    const sharedHeader = sharedParts.join('\n');

    // Collect drawable leaf elements (fallback to top-level <g> if too many leaves)
    const leafCandidates: Element[] = [];
    const collectLeaves = (el: Element) => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'defs' || tag === 'style' || tag === 'clippath' || tag === 'mask' || tag === 'metadata' || tag === 'title' || tag === 'desc') {
        return;
      }
      if (tag === 'g' || tag === 'svg' || tag === 'a') {
        Array.from(el.children).forEach(collectLeaves);
        return;
      }
      if (DRAWABLE_TAGS.has(tag)) {
        leafCandidates.push(el);
      }
    };
    collectLeaves(liveSvg);

    let targets: Element[] = leafCandidates;
    if (targets.length > 100) {
      targets = Array.from(liveSvg.children).filter((el) => {
        const tag = el.tagName.toLowerCase();
        return tag === 'g' || DRAWABLE_TAGS.has(tag);
      });
    }
    if (targets.length <= 1) return null;

    const scaleX = layer.width / Math.max(1e-6, vb.w);
    const scaleY = layer.height / Math.max(1e-6, vb.h);

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i] as SVGGraphicsElement;
      const computed = computeElementProps(target, rules);
      if (computed.display === 'none' || computed.visibility === 'hidden') continue;

      let bbox: DOMRect;
      try {
        bbox = target.getBBox();
      } catch {
        continue;
      }
      if (bbox.width <= 0 && bbox.height <= 0) continue;

      const ctm = measureSvgElementCtm(target, liveSvg);
      const sw = parseFloat(computed['stroke-width'] || '') || 0;
      const pad = Math.max(sw * 0.6, 0.5);
      const corners = [
        { x: bbox.x - pad, y: bbox.y - pad },
        { x: bbox.x + bbox.width + pad, y: bbox.y - pad },
        { x: bbox.x + bbox.width + pad, y: bbox.y + bbox.height + pad },
        { x: bbox.x - pad, y: bbox.y + bbox.height + pad },
      ].map((pt) => (ctm ? transformPoint(pt, ctm) : pt));

      const minX = Math.min(...corners.map((p) => p.x));
      const minY = Math.min(...corners.map((p) => p.y));
      const maxX = Math.max(...corners.map((p) => p.x));
      const maxY = Math.max(...corners.map((p) => p.y));
      const bw = Math.max(1, maxX - minX);
      const bh = Math.max(1, maxY - minY);

      // Wrap element with inherited transforms/attributes
      const cloned = target.cloneNode(true) as Element;
      // Preserve computed fill/stroke/opacity explicitly on self if not inside <g>
      const keepProps = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'opacity', 'fill-opacity', 'stroke-opacity'];
      for (const kp of keepProps) {
        if (!cloned.getAttribute(kp) && computed[kp] !== undefined) {
          cloned.setAttribute(kp, computed[kp]);
        }
      }
      const ctmAttr = ctm
        ? `matrix(${ctm.a.toFixed(6)} ${ctm.b.toFixed(6)} ${ctm.c.toFixed(6)} ${ctm.d.toFixed(6)} ${ctm.e.toFixed(6)} ${ctm.f.toFixed(6)})`
        : '';
      // Remove target's own transform since ctm already includes it
      if (ctmAttr) cloned.removeAttribute('transform');

      const elemMarkup = new XMLSerializer().serializeToString(cloned);
      const inner = ctmAttr ? `<g transform="${ctmAttr}">${elemMarkup}</g>` : elemMarkup;
      const singleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(3)} ${minY.toFixed(3)} ${bw.toFixed(3)} ${bh.toFixed(3)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" preserveAspectRatio="xMidYMid meet">${sharedHeader}${inner}</svg>`;
      const singleUrl = encodeSvgToDataUrl(singleSvg);

      let lx = layer.x + (minX - vb.x) * scaleX;
      let ly = layer.y + (minY - vb.y) * scaleY;
      const lw = Math.max(8, bw * scaleX);
      const lh = Math.max(8, bh * scaleY);
      if (layer.props.flipX) {
        lx = layer.x + layer.width - (lx - layer.x) - lw;
      }
      if (layer.props.flipY) {
        ly = layer.y + layer.height - (ly - layer.y) - lh;
      }

      out.push({
        id: uidFn(),
        name: `${layer.name} #${i + 1}`,
        type: 'image',
        visible: true,
        locked: false,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        x: Math.round(lx * 10) / 10,
        y: Math.round(ly * 10) / 10,
        width: Math.round(lw * 10) / 10,
        height: Math.round(lh * 10) / 10,
        rotation: layer.rotation,
        props: {
          src: singleUrl,
          naturalWidth: Math.round(lw),
          naturalHeight: Math.round(lh),
          flipX: layer.props.flipX,
          flipY: layer.props.flipY,
          crop: { x: 0, y: 0, w: 1, h: 1 },
          border: defaultBorder(),
          shadow: defaultShadow(),
          adjustments: defaultAdjustments(),
        },
      });
    }
  } finally {
    host.remove();
  }

  return out.length > 1 ? out : null;
}
