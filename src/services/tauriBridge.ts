import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import type { AiImageAspect, AiImageProvider, AiImageSettings, AppSettings, ClipartItem, FontCategory, RecentProjectEntry } from '../types/editor';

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

export async function convertVectorBytesToDataUrl(ext: string, dataBase64: string): Promise<string> {
  return await invoke<string>('convert_vector_bytes_to_data_url', { ext, dataBase64 });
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
    filters: [
      {
        name: isKo ? '이미지 · 벡터 파일' : 'Images & Vector',
        extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'eps', 'ai'],
      },
    ],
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

export interface AppUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  body: string;
  releaseUrl: string;
  publishedAt: string;
}

export async function checkAppUpdate(): Promise<AppUpdateInfo | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<AppUpdateInfo | null>('check_app_update');
  } catch {
    return null;
  }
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

export interface YouTubePreviewVideo {
  id: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
}

export interface YouTubeChannelPreviewData {
  channelId: string;
  title: string;
  customUrl?: string | null;
  description?: string | null;
  thumbnailUrl?: string | null;
  bannerUrl?: string | null;
  subscriberCount?: string | null;
  videoCount?: string | null;
  videos: YouTubePreviewVideo[];
}

export async function getYouTubeChannelPreviewData(): Promise<YouTubeChannelPreviewData | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<YouTubeChannelPreviewData | null>('youtube_get_channel_preview_data');
  } catch {
    return null;
  }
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

export interface MuseCliStatus {
  available: boolean;
  path: string;
  version: string;
  hasCookies?: boolean;
}

export interface AiImageGenerateResult {
  dataUrl: string;
  provider: string;
  usedPrompt?: string | null;
}

export const AI_IMAGE_PROVIDERS: {
  id: AiImageProvider;
  tier: 'free' | 'paid';
  labelKo: string;
  labelEn: string;
  badgeKo: string;
  badgeEn: string;
  descKo: string;
  descEn: string;
  apiKeyUrl?: string;
  apiKeyLinkLabelKo?: string;
  apiKeyLinkLabelEn?: string;
}[] = [
  {
    id: 'pollinations',
    tier: 'free',
    labelKo: 'Pollinations AI',
    labelEn: 'Pollinations AI',
    badgeKo: '무료',
    badgeEn: 'Free',
    descKo: 'API 키 없이 무료로 생성 (선택적으로 토큰 입력 가능)',
    descEn: 'Free without API key (optional token supported)',
    apiKeyUrl: 'https://pollinations.ai',
    apiKeyLinkLabelKo: 'Pollinations 사이트 열기',
    apiKeyLinkLabelEn: 'Open Pollinations',
  },
  {
    id: 'gemini',
    tier: 'free',
    labelKo: 'Google Gemini (Imagen)',
    labelEn: 'Google Gemini (Imagen)',
    badgeKo: '무료 티어/API',
    badgeEn: 'Free Tier/API',
    descKo: 'Google AI Studio API Key로 Imagen 3 생성',
    descEn: 'Generate with Google Gemini Imagen 3',
    apiKeyUrl: 'https://aistudio.google.com/apikey',
    apiKeyLinkLabelKo: 'API Key 발급받기 (Google AI Studio)',
    apiKeyLinkLabelEn: 'Get API Key (Google AI Studio)',
  },
  {
    id: 'muse_cli',
    tier: 'free',
    labelKo: 'Muse AI CLI',
    labelEn: 'Muse AI CLI',
    badgeKo: 'CLI · 브라우저 로그인',
    badgeEn: 'CLI · Browser Auth',
    descKo: '브라우저 로그인 정보를 이용해 로컬 CLI로 생성 (앱 내 설치 지원)',
    descEn: 'Uses browser login session via local CLI (in-app install)',
  },
  {
    id: 'gemini_paid',
    tier: 'paid',
    labelKo: 'Google Gemini 유료 API',
    labelEn: 'Google Gemini (Paid API)',
    badgeKo: '유료 API',
    badgeEn: 'Paid API',
    descKo: '결제 연결된 Gemini API Key로 넉넉한 한도·고화질 이미지 생성',
    descEn: 'Higher limits & quality with billed Gemini API Key',
    apiKeyUrl: 'https://aistudio.google.com/apikey',
    apiKeyLinkLabelKo: 'API Key / 결제 관리 (Google AI Studio)',
    apiKeyLinkLabelEn: 'Manage API Key / Billing',
  },
  {
    id: 'openai',
    tier: 'paid',
    labelKo: 'OpenAI (GPT Image / DALL·E)',
    labelEn: 'OpenAI (GPT Image / DALL·E)',
    badgeKo: '유료 API',
    badgeEn: 'Paid API',
    descKo: 'OpenAI API Key로 gpt-image-2.6 / 2.5 생성',
    descEn: 'Generate with OpenAI gpt-image-2.6 / 2.5',
    apiKeyUrl: 'https://platform.openai.com/api-keys',
    apiKeyLinkLabelKo: 'API Key 발급받기 (OpenAI Platform)',
    apiKeyLinkLabelEn: 'Get API Key (OpenAI Platform)',
  },
  {
    id: 'stability',
    tier: 'paid',
    labelKo: 'Stability AI',
    labelEn: 'Stability AI',
    badgeKo: '유료 API',
    badgeEn: 'Paid API',
    descKo: 'Stability AI API Key로 Stable Image Core 생성',
    descEn: 'Generate with Stability AI Stable Image Core',
    apiKeyUrl: 'https://platform.stability.ai/account/keys',
    apiKeyLinkLabelKo: 'API Key 발급받기 (Stability AI)',
    apiKeyLinkLabelEn: 'Get API Key (Stability AI)',
  },
];

export const AI_ASPECT_META: Record<AiImageAspect, { w: number; h: number; hintKo: string; hintEn: string }> = {
  '16:9': { w: 20, h: 11, hintKo: '가로 와이드', hintEn: 'Wide' },
  '3:2': { w: 19, h: 13, hintKo: '1536×1024', hintEn: '1536×1024' },
  '1:1': { w: 14, h: 14, hintKo: '1024×1024', hintEn: '1024×1024' },
  '4:3': { w: 18, h: 13, hintKo: '표준 가로', hintEn: 'Landscape' },
  '2:3': { w: 12, h: 18, hintKo: '1024×1536', hintEn: '1024×1536' },
  '9:16': { w: 10, h: 18, hintKo: '세로 쇼츠', hintEn: 'Portrait' },
};

export function getSupportedAiAspects(provider: AiImageProvider): AiImageAspect[] {
  if (provider === 'openai') {
    return ['3:2', '1:1', '2:3'];
  }
  return ['16:9', '1:1', '4:3', '9:16'];
}

export const DEFAULT_AI_IMAGE_SETTINGS: AiImageSettings = {
  provider: 'pollinations',
  openaiModel: 'gpt-image-2.6-sunburst',
  geminiModel: 'gemini-2.5-flash-image',
  geminiPaidModel: 'gemini-3.1-flash-image',
  museCliPath: 'muse-cli',
  museCliArgs: '',
  museBrowserAuth: true,
  museBrowser: 'default',
  museInstallPackage: 'muse-cli',
  aspectRatio: '16:9',
};

export async function saveMuseCliCookies(cookieInput: string): Promise<string> {
  if (!isTauri()) {
    throw new Error('웹 미리보기 모드에서는 쿠키 저장을 지원하지 않습니다.');
  }
  return await invoke<string>('save_muse_cli_cookies', { cookieInput });
}

export async function checkMuseCli(cliPath?: string): Promise<MuseCliStatus> {
  if (!isTauri()) {
    return { available: false, path: cliPath || 'muse', version: '' };
  }
  return await invoke<MuseCliStatus>('check_muse_cli', { cliPath: cliPath ?? null });
}

export async function installMuseCli(packageName?: string): Promise<MuseCliStatus> {
  if (!isTauri()) {
    throw new Error('웹 미리보기 모드에서는 CLI 설치를 지원하지 않습니다.');
  }
  return await invoke<MuseCliStatus>('install_muse_cli', { packageName: packageName ?? null });
}

export async function loginMuseCli(cliPath?: string, browser?: string): Promise<string> {
  if (!isTauri()) {
    throw new Error('웹 미리보기 모드에서는 브라우저 로그인 연동을 지원하지 않습니다.');
  }
  return await invoke<string>('login_muse_cli', {
    cliPath: cliPath ?? null,
    browser: browser ?? null,
  });
}

export async function generateAiImage(params: {
  prompt: string;
  aspectRatio?: AiImageAspect;
  settings?: AiImageSettings;
}): Promise<AiImageGenerateResult> {
  const cfg = { ...DEFAULT_AI_IMAGE_SETTINGS, ...(params.settings ?? {}) };
  const aspectRatio = params.aspectRatio ?? cfg.aspectRatio ?? '16:9';
  if (!isTauri()) {
    if (cfg.provider === 'pollinations') {
      let finalPrompt = params.prompt;
      if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(params.prompt)) {
        const hasHangul = (s: string) => /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(s);
        try {
          const trResp = await fetch(
            `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=en&dt=t&q=${encodeURIComponent(params.prompt)}`
          );
          if (trResp.ok) {
            const trJson = (await trResp.json()) as unknown[][];
            const translated = (trJson?.[0] as unknown[][] | undefined)
              ?.map((seg) => (typeof seg?.[0] === 'string' ? seg[0] : ''))
              .join('')
              .trim();
            if (translated && !hasHangul(translated)) finalPrompt = translated;
          }
        } catch {
          // try fallback
        }
        if (hasHangul(finalPrompt)) {
          try {
            const mmResp = await fetch(
              `https://api.mymemory.translated.net/get?q=${encodeURIComponent(params.prompt)}&langpair=ko|en`
            );
            if (mmResp.ok) {
              const mmJson = (await mmResp.json()) as { responseData?: { translatedText?: string } };
              const translated = mmJson?.responseData?.translatedText?.trim();
              if (translated && !hasHangul(translated)) finalPrompt = translated;
            }
          } catch {
            // fallback to original prompt
          }
        }
      }
      const dims =
        aspectRatio === '1:1'
          ? [1024, 1024]
          : aspectRatio === '4:3'
            ? [1024, 768]
            : aspectRatio === '3:2'
              ? [1536, 1024]
              : aspectRatio === '2:3'
                ? [1024, 1536]
                : aspectRatio === '9:16'
                  ? [768, 1344]
                  : [1280, 720];
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=${dims[0]}&height=${dims[1]}&nologo=true&model=flux`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`Pollinations error (${resp.status})`);
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read generated image.'));
        reader.readAsDataURL(blob);
      });
      return { dataUrl, provider: 'pollinations', usedPrompt: finalPrompt };
    }
    throw new Error('웹 미리보기 모드에서는 Pollinations(무료)만 지원합니다. 데스크톱 앱에서 모든 도구 및 Muse AI CLI를 사용할 수 있습니다.');
  }
  return await invoke<AiImageGenerateResult>('generate_ai_image', {
    request: {
      provider: cfg.provider,
      prompt: params.prompt,
      aspectRatio,
      openaiApiKey: cfg.openaiApiKey || null,
      openaiModel: cfg.openaiModel || null,
      geminiApiKey: cfg.geminiApiKey || null,
      geminiModel: cfg.geminiModel || null,
      geminiPaidApiKey: cfg.geminiPaidApiKey || null,
      geminiPaidModel: cfg.geminiPaidModel || null,
      stabilityApiKey: cfg.stabilityApiKey || null,
      pollinationsApiKey: cfg.pollinationsApiKey || null,
      museCliPath: cfg.museCliPath || null,
      museCliArgs: cfg.museCliArgs || null,
      museBrowserAuth: cfg.museBrowserAuth ?? true,
      museBrowser: cfg.museBrowser || 'default',
    },
  });
}

export interface LibraryImageItem {
  id: string;
  name: string;
  dataUrl: string;
}

const WEB_LIBRARY_KEY = 'artmaru_image_library';

export async function listLibraryImages(): Promise<LibraryImageItem[]> {
  if (!isTauri()) {
    try {
      const raw = localStorage.getItem(WEB_LIBRARY_KEY);
      if (raw) return JSON.parse(raw) as LibraryImageItem[];
    } catch {
      // ignore
    }
    return [];
  }
  const rows = await invoke<{ id: string; name: string; dataUrl: string }[]>('list_library_images');
  return rows.map((r) => ({ id: r.id, name: r.name, dataUrl: r.dataUrl }));
}

export async function addLibraryImage(name: string, dataUrl: string): Promise<LibraryImageItem> {
  if (!isTauri()) {
    const item: LibraryImageItem = {
      id: `lib-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim() || '이미지',
      dataUrl,
    };
    const existing = await listLibraryImages();
    try {
      localStorage.setItem(WEB_LIBRARY_KEY, JSON.stringify([item, ...existing].slice(0, 30)));
    } catch {
      // ignore quota
    }
    return item;
  }
  const res = await invoke<{ id: string; name: string; dataUrl: string }>('add_library_image', { name, dataUrl });
  return { id: res.id, name: res.name, dataUrl: res.dataUrl };
}

export async function deleteLibraryImage(id: string): Promise<void> {
  if (!isTauri()) {
    const existing = await listLibraryImages();
    localStorage.setItem(WEB_LIBRARY_KEY, JSON.stringify(existing.filter((it) => it.id !== id)));
    return;
  }
  await invoke('delete_library_image', { id });
}

export async function saveImageDataUrlToDisk(suggestedName: string, dataUrl: string): Promise<string | null> {
  const isJpg = dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg');
  const format: 'jpg' | 'png' = isJpg ? 'jpg' : 'png';
  const safeBase = (suggestedName || 'image').replace(/[\\/:*?"<>|]/g, '_').trim() || 'image';

  if (!isTauri()) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeBase}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return `${safeBase}.${format}`;
  }
  const target = await save({
    title: (await isKoreanLocale()) ? '이미지 저장' : 'Save Image',
    defaultPath: `${safeBase}.${format}`,
    filters: [{ name: format.toUpperCase(), extensions: [format] }],
  });
  if (!target) return null;
  await invoke<number>('save_exported_image', { path: target, dataUrl });
  return target;
}
