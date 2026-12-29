import { convertFileSrc } from '@tauri-apps/api/core';
import { isTauri, readFileAsDataUrl } from '../services/tauriBridge';
import type { BannerDocument, FontCategory, FontItem } from '../types/editor';

export const FONT_WEIGHT_LABELS: Record<number, string> = {
  100: 'Thin (100)',
  200: 'ExtraLight (200)',
  300: 'Light (300)',
  400: 'Regular (400)',
  500: 'Medium (500)',
  600: 'SemiBold (600)',
  700: 'Bold (700)',
  800: 'ExtraBold (800)',
  900: 'Black (900)',
};

const NOTO_SANS_KR_WEIGHTS = [400, 500, 700, 900];

const fontByFamily = new Map<string, FontItem>();
const loadedFamilies = new Set<string>();
const inFlight = new Map<string, Promise<boolean>>();
const runtimeWeightsByFamily = new Map<string, { supportedWeights: number[]; isVariable: boolean }>();

let catalogReady = false;
let resolveCatalogReady: (() => void) | null = null;
const catalogReadyPromise = new Promise<void>((resolve) => {
  resolveCatalogReady = resolve;
});

export function registerEmbeddedFontCatalog(categories: FontCategory[]): void {
  fontByFamily.clear();
  for (const cat of categories) {
    for (const f of cat.fonts) {
      fontByFamily.set(f.family, f);
    }
  }
  if (!catalogReady) {
    catalogReady = true;
    resolveCatalogReady?.();
    resolveCatalogReady = null;
  }
}

export function getFontSupportedWeights(family: string, embeddedFonts?: FontCategory[]): number[] {
  if (embeddedFonts) {
    for (const cat of embeddedFonts) {
      const found = cat.fonts.find((f) => f.family === family);
      if (found?.supportedWeights && found.supportedWeights.length > 0) {
        return [...found.supportedWeights].sort((a, b) => a - b);
      }
    }
  }
  const cached = fontByFamily.get(family);
  if (cached?.supportedWeights && cached.supportedWeights.length > 0) {
    return [...cached.supportedWeights].sort((a, b) => a - b);
  }
  const runtime = runtimeWeightsByFamily.get(family);
  if (runtime && runtime.supportedWeights.length > 0) {
    return [...runtime.supportedWeights].sort((a, b) => a - b);
  }
  if (family === 'Noto Sans KR') {
    return [...NOTO_SANS_KR_WEIGHTS];
  }
  return [400];
}

export function getDefaultWeightForFont(family: string, embeddedFonts?: FontCategory[]): number {
  const weights = getFontSupportedWeights(family, embeddedFonts);
  if (weights.length === 0) return 400;
  if (weights.length === 1) return weights[0];
  if (weights.includes(400)) return 400;
  if (weights.includes(300)) return 300;
  return weights[0];
}

export function normalizeWeightForFont(family: string, weight: number, embeddedFonts?: FontCategory[]): number {
  const weights = getFontSupportedWeights(family, embeddedFonts);
  if (weights.length === 0) return 400;
  if (weights.includes(weight)) return weight;
  let best = weights[0];
  let bestDiff = Math.abs(best - weight);
  for (let i = 1; i < weights.length; i++) {
    const diff = Math.abs(weights[i] - weight);
    if (diff < bestDiff) {
      best = weights[i];
      bestDiff = diff;
    }
  }
  return best;
}

export function isFontLoaded(family: string): boolean {
  return loadedFamilies.has(family);
}

export function unloadFont(family: string): void {
  loadedFamilies.delete(family);
  fontByFamily.delete(family);
  runtimeWeightsByFamily.delete(family);
  inFlight.delete(family);
  const toDelete: FontFace[] = [];
  document.fonts.forEach((face) => {
    const clean = face.family.replace(/^["']|["']$/g, '');
    if (clean === family) {
      toDelete.push(face);
    }
  });
  for (const face of toDelete) {
    document.fonts.delete(face);
  }
}

function buildFaceDescriptors(supportedWeights?: number[], isVariable?: boolean): FontFaceDescriptors | undefined {
  if (!supportedWeights || supportedWeights.length === 0) return undefined;
  if (isVariable || supportedWeights.length > 1) {
    const minW = Math.max(100, Math.min(...supportedWeights));
    const maxW = Math.min(900, Math.max(...supportedWeights));
    return { weight: `${minW} ${maxW}` };
  }
  return { weight: String(supportedWeights[0]) };
}

async function loadFaceFromPath(
  family: string,
  path: string,
  supportedWeights?: number[],
  isVariable?: boolean
): Promise<boolean> {
  if (!isTauri() || !path) return false;
  const descriptors = buildFaceDescriptors(supportedWeights, isVariable);
  try {
    const assetUrl = convertFileSrc(path);
    const face = descriptors ? new FontFace(family, `url("${assetUrl}")`, descriptors) : new FontFace(family, `url("${assetUrl}")`);
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedFamilies.add(family);
    return true;
  } catch {
    // Fallback to base64 data URL if asset protocol fails for any path
    try {
      const dataUrl = await readFileAsDataUrl(path);
      const face = descriptors ? new FontFace(family, `url("${dataUrl}")`, descriptors) : new FontFace(family, `url("${dataUrl}")`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      loadedFamilies.add(family);
      return true;
    } catch {
      return false;
    }
  }
}

export function loadFontByPath(
  family: string,
  path: string,
  forceReload = false,
  supportedWeights?: number[],
  isVariable?: boolean
): Promise<boolean> {
  if (supportedWeights && supportedWeights.length > 0) {
    runtimeWeightsByFamily.set(family, { supportedWeights: [...supportedWeights], isVariable: !!isVariable });
  }
  if (!forceReload && loadedFamilies.has(family)) return Promise.resolve(false);
  if (forceReload) {
    loadedFamilies.delete(family);
  }
  const existing = inFlight.get(family);
  if (existing) return existing;

  const promise = loadFaceFromPath(family, path, supportedWeights, isVariable).finally(() => {
    inFlight.delete(family);
  });
  inFlight.set(family, promise);
  return promise;
}

export async function ensureFontLoaded(family: string): Promise<boolean> {
  if (!family || loadedFamilies.has(family)) return false;
  if (!isTauri()) return false;

  if (!catalogReady) {
    await catalogReadyPromise;
  }

  const item = fontByFamily.get(family);
  if (!item) return false;
  if (loadedFamilies.has(family)) return false;

  const existing = inFlight.get(family);
  if (existing) return existing;

  const promise = loadFaceFromPath(item.family, item.path, item.supportedWeights, item.isVariable).finally(() => {
    inFlight.delete(family);
  });
  inFlight.set(family, promise);
  return promise;
}

export function getDocumentFontFamilies(doc: BannerDocument): string[] {
  const families = new Set<string>();
  for (const layer of doc.layers) {
    if (layer.type === 'text' && layer.props.style.fontFamily) {
      families.add(layer.props.style.fontFamily);
    }
  }
  return Array.from(families);
}

export async function ensureDocumentFontsLoaded(doc: BannerDocument): Promise<boolean> {
  const families = getDocumentFontFamilies(doc);
  if (families.length === 0) return false;
  const results = await Promise.all(families.map((fam) => ensureFontLoaded(fam)));
  return results.some(Boolean);
}
