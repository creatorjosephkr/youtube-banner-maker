import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import type { AppSettings, ClipartItem, FontCategory, RecentProjectEntry } from '../types/editor';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  defaultProjectFolder: '',
  defaultCanvasColor: '#FFFFFF',
  autoSaveEnabled: true,
  autoSaveIntervalSec: 60,
  favoriteColors: ['#FF0000', '#FFFFFF', '#000000', '#FFD400', '#00C8FF', '#22C55E', '#A855F7', '#FF6B35'],
  recentProjects: [],
  textPresets: [],
  defaultExportFormat: 'jpg',
  defaultJpgQuality: 92,
};

export async function loadSettings(): Promise<AppSettings> {
  if (!isTauri()) {
    try {
      const raw = localStorage.getItem('artmaru_settings');
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  }
  return await invoke<AppSettings>('load_settings');
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem('artmaru_settings', JSON.stringify(settings));
    return;
  }
  await invoke('save_settings', { settings });
}

export async function addRecentProject(entry: RecentProjectEntry): Promise<RecentProjectEntry[]> {
  if (!isTauri()) return [entry];
  return await invoke<RecentProjectEntry[]>('add_recent_project', { entry });
}

export async function refreshRecentProjects(): Promise<RecentProjectEntry[] | null> {
  if (!isTauri()) return null;
  return await invoke<RecentProjectEntry[]>('refresh_recent_projects');
}

export async function deleteRecentProjects(paths: string[]): Promise<RecentProjectEntry[]> {
  if (!isTauri()) {
    throw new Error('Web preview mode does not support deleting local files.');
  }
  return await invoke<RecentProjectEntry[]>('delete_recent_projects', { paths });
}

export async function renameRecentProject(
  path: string,
  newName: string
): Promise<{ entry: RecentProjectEntry; recentProjects: RecentProjectEntry[] }> {
  if (!isTauri()) {
    throw new Error('Web preview mode does not support renaming local files.');
  }
  return await invoke<{ entry: RecentProjectEntry; recentProjects: RecentProjectEntry[] }>(
    'rename_recent_project',
    { path, newName }
  );
}

let cachedOsLang: string | null = null;
let overrideDialogLang: 'ko' | 'en' | null = null;

export function setDialogLanguage(lang: 'ko' | 'en'): void {
  overrideDialogLang = lang;
}

async function isKoreanLocale(): Promise<boolean> {
  if (overrideDialogLang !== null) {
    return overrideDialogLang === 'ko';
  }
  if (cachedOsLang === null) {
    try {
      const info = await getPlatformInfo();
      cachedOsLang = info.preferredLanguage || navigator.language || '';
    } catch {
      cachedOsLang = navigator.language || '';
    }
  }
  return cachedOsLang.toLowerCase().startsWith('ko');
}

export async function getPlatformInfo(): Promise<{ os: string; arch: string; isMacosSonomaOrLater: boolean; preferredLanguage?: string }> {
  if (!isTauri()) return { os: 'web', arch: 'unknown', isMacosSonomaOrLater: false, preferredLanguage: navigator.language };
  return await invoke('get_platform_info');
}

export async function listEmbeddedFonts(): Promise<FontCategory[]> {
  if (!isTauri()) return [];
  return await invoke<FontCategory[]>('list_embedded_fonts');
}

export async function readFileAsDataUrl(path: string): Promise<string> {
  return await invoke<string>('read_file_as_data_url', { path });
}

export async function downloadGoogleFont(family: string): Promise<{
  family: string;
  path: string;
  format: string;
  supportedWeights?: number[];
  isVariable?: boolean;
}> {
  if (!isTauri()) {
    // Web fallback: inject Google Fonts stylesheet
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;700&display=swap`;
    document.head.appendChild(link);
    return { family, path: '', format: 'woff2', supportedWeights: [400, 700], isVariable: false };
  }
  return await invoke('download_google_font', { family });
}

export async function deleteGoogleFont(family: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('delete_google_font', { family });
}

export async function pickFolder(defaultPath?: string): Promise<string | null> {
  if (!isTauri()) return null;
  const isKo = await isKoreanLocale();
  const res = await open({
    title: isKo ? '폴더 선택' : 'Select Folder',
    directory: true,
    multiple: false,
    defaultPath: defaultPath || undefined,
  });
  return typeof res === 'string' ? res : null;
}

export async function pickProjectOpenPath(defaultPath?: string): Promise<string | null> {
  if (!isTauri()) return null;
  const isKo = await isKoreanLocale();
  const res = await open({
    title: isKo ? '프로젝트 열기' : 'Open Project',
    multiple: false,
    defaultPath: defaultPath || undefined,
    filters: [{ name: isKo ? '아트마루 프로젝트' : 'ArtMaru Project', extensions: ['artmaru'] }],
  });
  return typeof res === 'string' ? res : null;
}

export async function pickImagePaths(): Promise<string[]> {
  if (!isTauri()) return [];
  const isKo = await isKoreanLocale();
  const res = await open({
    title: isKo ? '이미지 불러오기' : 'Import Images',
    multiple: true,
    filters: [{ name: isKo ? '이미지 파일' : 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
  });
  if (!res) return [];
  return Array.isArray(res) ? res : [res];
}

export async function pickProjectSavePath(defaultName: string, defaultDir?: string): Promise<string | null> {
  if (!isTauri()) return null;
  const isKo = await isKoreanLocale();
  const cleanName = defaultName.endsWith('.artmaru') ? defaultName : `${defaultName}.artmaru`;
  const defaultPath = defaultDir ? `${defaultDir}/${cleanName}` : cleanName;
  const res = await save({
    title: isKo ? '프로젝트 저장' : 'Save Project',
    defaultPath,
    filters: [{ name: isKo ? '아트마루 프로젝트' : 'ArtMaru Project', extensions: ['artmaru'] }],
  });
  if (!res) return null;
  return res.endsWith('.artmaru') ? res : `${res}.artmaru`;
}

export async function pickExportSavePath(defaultName: string, format: 'jpg' | 'png'): Promise<string | null> {
  if (!isTauri()) return null;
  const isKo = await isKoreanLocale();
  const ext = format === 'png' ? 'png' : 'jpg';
  const res = await save({
    title: isKo ? '이미지 저장' : 'Save Image',
    defaultPath: `${defaultName}.${ext}`,
    filters:
      format === 'png'
        ? [{ name: isKo ? 'PNG 이미지' : 'PNG Image', extensions: ['png'] }]
        : [{ name: isKo ? 'JPG 이미지' : 'JPG Image', extensions: ['jpg', 'jpeg'] }],
  });
  return res || null;
}

export async function saveProjectFile(path: string, manifestJson: string, thumbnailDataUrl?: string): Promise<string> {
  return await invoke<string>('save_project', {
    payload: { path, manifestJson, thumbnailDataUrl: thumbnailDataUrl ?? null },
  });
}

export async function loadProjectFile(path: string): Promise<{ path: string; manifestJson: string; thumbnailDataUrl?: string }> {
  return await invoke('load_project', { path });
}

export async function saveAutosave(manifestJson: string): Promise<void> {
  if (!isTauri()) {
    try {
      localStorage.setItem('artmaru_autosave', manifestJson);
    } catch {
      // ignore quota
    }
    return;
  }
  await invoke('save_autosave', { manifestJson });
}

export async function loadAutosave(): Promise<string | null> {
  if (!isTauri()) return localStorage.getItem('artmaru_autosave');
  return await invoke<string | null>('load_autosave');
}

export async function clearAutosave(): Promise<void> {
  if (!isTauri()) {
    localStorage.removeItem('artmaru_autosave');
    return;
  }
  await invoke('clear_autosave');
}

export async function listCustomClipart(): Promise<ClipartItem[]> {
  if (!isTauri()) return [];
  const items = await invoke<
    Array<{ id: string; name: string; format: 'svg' | 'png'; category: string; dataUrl: string }>
  >('list_custom_clipart');
  return items.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category || '내 클립아트',
    format: i.format,
    src: i.dataUrl,
    isCustom: true,
  }));
}

export async function addCustomClipart(name: string, format: 'svg' | 'png', dataUrl: string): Promise<ClipartItem> {
  if (!isTauri()) {
    return { id: crypto.randomUUID(), name, category: '내 클립아트', format, src: dataUrl, isCustom: true };
  }
  const item = await invoke<{ id: string; name: string; format: 'svg' | 'png'; category: string; dataUrl: string }>(
    'add_custom_clipart',
    { name, format, dataUrl, category: '내 클립아트' }
  );
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    format: item.format,
    src: item.dataUrl,
    isCustom: true,
  };
}

export async function deleteCustomClipart(id: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('delete_custom_clipart', { id });
}

export async function checkBgRemoveBackend(): Promise<{
  available: boolean;
  backend: string;
  hasVision?: boolean;
  hasOnnx?: boolean;
  hasOnnxFp32?: boolean;
  hasBirefnet?: boolean;
  hasU2net?: boolean;
  hasRembgApi?: boolean;
  onnxAccelerator?: string;
  onnxModelPath?: string;
  message: string;
}> {
  if (!isTauri()) {
    return { available: true, backend: 'canvas-chroma', hasVision: false, hasOnnx: false, hasOnnxFp32: false, hasBirefnet: false, hasU2net: false, hasRembgApi: false, message: '브라우저 미리보기: 스마트 색상/브러시 배경 제거 사용' };
  }
  return await invoke('check_bg_remove_backend');
}

export interface VisionAnalyzeResult {
  width: number;
  height: number;
  maskWidth: number;
  maskHeight: number;
  instanceIds: number[];
  instanceBounds: Record<string, number[]>;
  overlayDataUrl: string;
  thumbnails: Record<string, string>;
  maskBase64: string;
  backend: string;
}

export async function downloadRmbgModel(quality: 'fast' | 'fp32' | 'birefnet' | 'u2net' = 'fast'): Promise<string> {
  return await invoke<string>('download_rmbg_model', { quality });
}

export interface OnnxModelInfo {
  id: 'fast' | 'fp32' | 'birefnet' | 'u2net';
  label: string;
  installed: boolean;
  sizeBytes: number;
  path: string;
}

export async function listOnnxModels(): Promise<OnnxModelInfo[]> {
  if (!isTauri()) return [];
  return await invoke<OnnxModelInfo[]>('list_onnx_models');
}

export async function deleteOnnxModel(quality: 'fast' | 'fp32' | 'birefnet' | 'u2net'): Promise<void> {
  if (!isTauri()) return;
  await invoke('delete_rmbg_model', { quality });
}

export async function visionAnalyze(
  imageDataUrl: string,
  roi?: number[],
  backend?: 'apple-vision' | 'onnx-local' | 'rembg-api',
  onnxQuality?: 'fast' | 'fp32' | 'birefnet' | 'u2net',
  rembgType?: string
): Promise<VisionAnalyzeResult> {
  return await invoke<VisionAnalyzeResult>('vision_analyze', {
    imageDataUrl,
    roi: roi ?? null,
    backend: backend ?? null,
    onnxQuality: onnxQuality ?? null,
    rembgType: rembgType ?? null,
  });
}

export async function visionExtract(params: {
  imageDataUrl: string;
  instanceIds: number[];
  threshold: number;
  edgeShift: number;
  feather: number;
  trim: boolean;
  brushStrokesJson?: string;
  roi?: number[];
  backend?: 'apple-vision' | 'onnx-local' | 'rembg-api';
  onnxQuality?: 'fast' | 'fp32' | 'birefnet' | 'u2net';
  rembgType?: string;
}): Promise<{ imageDataUrl: string; cropRect: number[]; width: number; height: number }> {
  return await invoke('vision_extract', { req: params });
}

export async function saveExportedImage(path: string, dataUrl: string): Promise<number> {
  return await invoke<number>('save_exported_image', { path, dataUrl });
}

export async function revealInFolder(path: string): Promise<void> {
  if (!isTauri()) return;
  await invoke('reveal_in_folder', { path });
}

export async function openExternalLink(url: string): Promise<void> {
  if (!isTauri()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  await invoke('open_external_link', { url });
}

export async function openYouTubeConnectGuide(): Promise<void> {
  if (!isTauri()) {
    window.open('?view=youtube-guide', '_blank', 'width=1180,height=820');
    return;
  }
  await invoke('open_youtube_connect_guide');
}

export interface YouTubeChannelInfo {
  channelId: string;
  title: string;
  customUrl?: string | null;
  thumbnailUrl?: string | null;
}

export interface YouTubeConnectionStatus {
  connected: boolean;
  clientId: string;
  hasClientSecret: boolean;
  channel?: YouTubeChannelInfo | null;
}

export interface YouTubeUploadResult {
  channelId: string;
  channelTitle: string;
  bannerUrl: string;
  channelUrl: string;
  studioUrl: string;
}

export async function getYouTubeStatus(): Promise<YouTubeConnectionStatus> {
  if (!isTauri()) {
    return { connected: false, clientId: '', hasClientSecret: false, channel: null };
  }
  return await invoke<YouTubeConnectionStatus>('youtube_get_status');
}

export async function saveYouTubeOAuthConfig(
  clientId: string,
  clientSecret: string
): Promise<YouTubeConnectionStatus> {
  if (!isTauri()) {
    return {
      connected: false,
      clientId: clientId.trim(),
      hasClientSecret: Boolean(clientSecret.trim()),
      channel: null,
    };
  }
  return await invoke<YouTubeConnectionStatus>('youtube_save_oauth_config', {
    clientId,
    clientSecret,
  });
}

export async function connectYouTubeAccount(
  clientId?: string,
  clientSecret?: string
): Promise<YouTubeConnectionStatus> {
  if (!isTauri()) {
    throw new Error('웹 미리보기 모드에서는 구글 OAuth 연결을 사용할 수 없습니다. 데스크톱 앱에서 실행해 주세요.');
  }
  return await invoke<YouTubeConnectionStatus>('youtube_connect_account', {
    clientId: clientId ?? null,
    clientSecret: clientSecret ?? null,
  });
}

export async function cancelYouTubeConnect(): Promise<void> {
  if (!isTauri()) return;
  await invoke('youtube_cancel_connect');
}

export async function disconnectYouTubeAccount(
  clearCredentials = false
): Promise<YouTubeConnectionStatus> {
  if (!isTauri()) {
    return { connected: false, clientId: '', hasClientSecret: false, channel: null };
  }
  return await invoke<YouTubeConnectionStatus>('youtube_disconnect_account', {
    clearCredentials,
  });
}

export async function uploadYouTubeBanner(dataUrl: string): Promise<YouTubeUploadResult> {
  if (!isTauri()) {
    throw new Error('웹 미리보기 모드에서는 유튜브 배너 업로드를 사용할 수 없습니다. 데스크톱 앱에서 실행해 주세요.');
  }
  return await invoke<YouTubeUploadResult>('youtube_upload_banner', { dataUrl });
}

export interface CustomTemplateItem {
  id: string;
  name: string;
  createdAt: string;
  thumbnailDataUrl: string;
}

interface StoredWebTemplate extends CustomTemplateItem {
  documentJson: string;
}

const WEB_CUSTOM_TEMPLATES_KEY = 'artmaru_custom_templates';

function readWebCustomTemplates(): StoredWebTemplate[] {
  try {
    const raw = localStorage.getItem(WEB_CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function listCustomTemplates(): Promise<CustomTemplateItem[]> {
  if (!isTauri()) {
    return readWebCustomTemplates().map(({ id, name, createdAt, thumbnailDataUrl }) => ({
      id,
      name,
      createdAt,
      thumbnailDataUrl,
    }));
  }
  return await invoke<CustomTemplateItem[]>('list_custom_templates');
}

export async function saveCustomTemplate(
  name: string,
  documentJson: string,
  thumbnailDataUrl: string
): Promise<CustomTemplateItem> {
  if (!isTauri()) {
    const item: StoredWebTemplate = {
      id: `custom-${crypto.randomUUID()}`,
      name: name.trim() || '내 템플릿',
      createdAt: String(Math.floor(Date.now() / 1000)),
      thumbnailDataUrl,
      documentJson,
    };
    const next = [item, ...readWebCustomTemplates()];
    localStorage.setItem(WEB_CUSTOM_TEMPLATES_KEY, JSON.stringify(next));
    return {
      id: item.id,
      name: item.name,
      createdAt: item.createdAt,
      thumbnailDataUrl: item.thumbnailDataUrl,
    };
  }
  return await invoke<CustomTemplateItem>('save_custom_template', {
    name,
    documentJson,
    thumbnailDataUrl,
  });
}

export async function loadCustomTemplate(id: string): Promise<string> {
  if (!isTauri()) {
    const found = readWebCustomTemplates().find((t) => t.id === id);
    if (!found) throw new Error('템플릿을 찾을 수 없습니다.');
    return found.documentJson;
  }
  return await invoke<string>('load_custom_template', { id });
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  if (!isTauri()) {
    const next = readWebCustomTemplates().filter((t) => t.id !== id);
    localStorage.setItem(WEB_CUSTOM_TEMPLATES_KEY, JSON.stringify(next));
    return;
  }
  await invoke('delete_custom_template', { id });
}
