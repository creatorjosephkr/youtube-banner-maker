import type { CanvasBackground } from '../types/editor';

export interface RGBA {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function parseColor(input: string): RGBA {
  const s = (input || '#000000').trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16) || 0,
        g: parseInt(hex[1] + hex[1], 16) || 0,
        b: parseInt(hex[2] + hex[2], 16) || 0,
        a: 1,
      };
    }
    if (hex.length === 4) {
      return {
        r: parseInt(hex[0] + hex[0], 16) || 0,
        g: parseInt(hex[1] + hex[1], 16) || 0,
        b: parseInt(hex[2] + hex[2], 16) || 0,
        a: (parseInt(hex[3] + hex[3], 16) || 255) / 255,
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16) || 0,
        g: parseInt(hex.slice(2, 4), 16) || 0,
        b: parseInt(hex.slice(4, 6), 16) || 0,
        a: 1,
      };
    }
    if (hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16) || 0,
        g: parseInt(hex.slice(2, 4), 16) || 0,
        b: parseInt(hex.slice(4, 6), 16) || 0,
        a: clamp((parseInt(hex.slice(6, 8), 16) || 0) / 255, 0, 1),
      };
    }
  }
  const rgbaMatch = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (rgbaMatch) {
    return {
      r: clamp(Math.round(Number(rgbaMatch[1])), 0, 255),
      g: clamp(Math.round(Number(rgbaMatch[2])), 0, 255),
      b: clamp(Math.round(Number(rgbaMatch[3])), 0, 255),
      a: rgbaMatch[4] !== undefined ? clamp(Number(rgbaMatch[4]), 0, 1) : 1,
    };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

export function rgbaToHex(c: RGBA, includeAlpha = false): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  if (includeAlpha && c.a < 0.999) {
    return `#${h(c.r)}${h(c.g)}${h(c.b)}${h(c.a * 255)}`;
  }
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
}

export function rgbaToCss(c: RGBA): string {
  if (c.a >= 0.999) {
    return rgbaToHex(c, false);
  }
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${Number(c.a.toFixed(3))})`;
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hh < 60) [r1, g1, b1] = [c, x, 0];
  else if (hh < 120) [r1, g1, b1] = [x, c, 0];
  else if (hh < 180) [r1, g1, b1] = [0, c, x];
  else if (hh < 240) [r1, g1, b1] = [0, x, c];
  else if (hh < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function colorsApproxEqual(a: string, b: string): boolean {
  const ca = parseColor(a);
  const cb = parseColor(b);
  return (
    Math.abs(ca.r - cb.r) <= 1 &&
    Math.abs(ca.g - cb.g) <= 1 &&
    Math.abs(ca.b - cb.b) <= 1 &&
    Math.abs(ca.a - cb.a) <= 0.02
  );
}

export function getColorLuminance(input: string): number {
  const c = parseColor(input);
  return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
}

export function isLightBackground(bg: CanvasBackground, threshold = 168): boolean {
  if (bg.mode === 'transparent') return true;
  if (bg.mode === 'solid') return getColorLuminance(bg.color1 ?? '#000000') > threshold;
  if (bg.mode === 'gradient') {
    return (
      (getColorLuminance(bg.color1 ?? '#000000') + getColorLuminance(bg.color2 ?? '#000000')) / 2 >
      threshold
    );
  }
  if (bg.mode === 'image') {
    return getColorLuminance(bg.image?.bgColor ?? bg.color1 ?? '#000000') > threshold;
  }
  return getColorLuminance(bg.color1 ?? '#000000') > threshold;
}

export function getContrastColorForBackground(bg: CanvasBackground, threshold = 168): '#000000' | '#FFFFFF' {
  return isLightBackground(bg, threshold) ? '#000000' : '#FFFFFF';
}
