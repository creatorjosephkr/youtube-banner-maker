import { convertFileSrc } from '@tauri-apps/api/core';
import { isTauri, readFileAsDataUrl } from '../services/tauriBridge';
import type { BannerDocument, FontCategory, FontItem } from '../types/editor';

const fontByFamily = new Map<string, FontItem>();
const loadedFamilies = new Set<string>();
const inFlight = new Map<string, Promise<boolean>>();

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

export function isFontLoaded(family: string): boolean {
  return loadedFamilies.has(family);
}

export function unloadFont(family: string): void {
  loadedFamilies.delete(family);
  fontByFamily.delete(family);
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

async function loadFaceFromPath(family: string, path: string): Promise<boolean> {
  if (!isTauri() || !path) return false;
  try {
    const assetUrl = convertFileSrc(path);
    const face = new FontFace(family, `url("${assetUrl}")`);
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedFamilies.add(family);
    return true;
  } catch {
    // Fallback to base64 data URL if asset protocol fails for any path
    try {
      const dataUrl = await readFileAsDataUrl(path);
      const face = new FontFace(family, `url("${dataUrl}")`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      loadedFamilies.add(family);
      return true;
    } catch {
      return false;
    }
  }
}

export function loadFontByPath(family: string, path: string, forceReload = false): Promise<boolean> {
  if (!forceReload && loadedFamilies.has(family)) return Promise.resolve(false);
  if (forceReload) {
    loadedFamilies.delete(family);
  }
  const existing = inFlight.get(family);
  if (existing) return existing;

  const promise = loadFaceFromPath(family, path).finally(() => {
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

  const promise = loadFaceFromPath(item.family, item.path).finally(() => {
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
