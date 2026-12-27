export const previewImageModules = import.meta.glob('../../images/*.{jpg,jpeg,png,webp}', {
  eager: false,
  import: 'default',
}) as Record<string, () => Promise<string>>;

export const PREVIEW_IMAGE_KEYS = Object.keys(previewImageModules);

export function pickRandomPreviewImageKey(excludeKey?: string | null): string | null {
  if (PREVIEW_IMAGE_KEYS.length === 0) return null;
  let pool = PREVIEW_IMAGE_KEYS;
  if (excludeKey && pool.length > 1) {
    pool = pool.filter((k) => k !== excludeKey);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
