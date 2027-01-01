import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Power, X } from 'lucide-react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  isProfileDocument,
  defaultAdjustments,
  defaultBorder,
  defaultShadow,
  defaultShapeImageAdjustments,
  type AppSettings,
  type ArrowEndStyle,
  type ArrowStartStyle,
  type BannerDocument,
  type BrushStyle,
  type CanvasLayer,
  type ClipartItem,
  type FontCategory,
  type GradientEditTarget,
  type MarqueeSelection,
  type Point,
  type SafeZoneOptions,
  type ShapeKind,
  type TextPreset,
  type TextStyleConfig,
  type ToolMode,
} from './types/editor';
import { fillMarqueeMask, marqueeBounds } from './utils/marquee';
import { createBlankBanner } from './data/starterTemplates';
import { TYPOGRAPHY_PRESETS } from './data/typographyPresets';
import {
  addCustomClipart,
  addLibraryImage,
  addRecentProject,
  checkAppUpdate,
  type AppUpdateInfo,
  deleteCustomClipart,
  deleteGoogleFont,
  deleteRecentProjects,
  downloadGoogleFont,
  getPlatformInfo,
  isTauri,
  deleteCustomTemplate,
  listCustomClipart,
  listCustomTemplates,
  type CustomTemplateItem,
  listEmbeddedFonts,
  loadProjectFile,
  loadSettings,
  pickImagePaths,
  pickProjectOpenPath,
  pickProjectSavePath,
  convertVectorBytesToDataUrl,
  readFileAsDataUrl,
  refreshRecentProjects,
  renameRecentProject,
  saveAutosave,
  saveImageDataUrlToDisk,
  saveProjectFile,
  saveSettings,
  setDialogLanguage,
} from './services/tauriBridge';
import { I18nProvider, type Language } from './i18n';
import { clearAdjustedCache, normalizeSvgDataUrl, renderThumbnailDataUrl } from './utils/canvasRender';
import { decomposeSvgToLayers, isSvgDataUrl } from './utils/svgVector';
import {
  getDefaultWeightForFont,
  getFontSupportedWeights,
  loadFontByPath,
  registerEmbeddedFontCatalog,
  unloadFont,
} from './utils/fontLoader';
import { clamp, colorsApproxEqual, isLightBackground } from './utils/color';
import { TopToolbar, type ObjectAlignAction } from './components/TopToolbar';
import { LeftToolRail } from './components/LeftToolRail';
import { CanvasViewport } from './components/CanvasViewport';
import { RightInspector, type InspectorTab } from './components/RightInspector';
import { FontPickerModal } from './components/FontPickerModal';
import { ClipartModal } from './components/ClipartPanel';
import { BgRemoveModal } from './components/BgRemoveModal';
import { ShapeImageMaskModal } from './components/ShapeImageMaskModal';
import { ExportModal } from './components/ExportModal';
import { SaveTemplateModal } from './components/SaveTemplateModal';
import { YouTubePublishModal } from './components/YouTubePublishModal';
import { StartModal, type StartModalStep } from './components/StartModal';
import { UpdateNoticeModal } from './components/UpdateNoticeModal';
import { SettingsModal } from './components/SettingsModal';
import { YouTubePreviewModal } from './components/YouTubePreviewModal';
import { FullscreenPreviewModal } from './components/FullscreenPreviewModal';
import { UnsavedConfirmModal } from './components/UnsavedConfirmModal';
import { SponsorModal } from './components/SponsorModal';
import { PrivacyModal } from './components/PrivacyModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { WindowsTitleBar } from './components/WindowsTitleBar';
import { ShapeCreateModal } from './components/ShapeCreateModal';
import { SampleBgModal } from './components/SampleBgModal';
import { VectorEditModal } from './components/VectorEditModal';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const MAX_HISTORY = 50;

export default function App() {
  const [doc, setDoc] = useState<BannerDocument>(() => createBlankBanner());
  const docWidth = doc.width || CANVAS_WIDTH;
  const docHeight = doc.height || CANVAS_HEIGHT;
  const isProfile = isProfileDocument(doc);
  const docSizeRef = useRef({ w: docWidth, h: docHeight });
  docSizeRef.current = { w: docWidth, h: docHeight };
  const [projectPath, setProjectPath] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [history, setHistory] = useState<BannerDocument[]>([]);
  const [future, setFuture] = useState<BannerDocument[]>([]);

  const [settings, setSettings] = useState<AppSettings>({
    theme: 'dark',
    language: undefined,
    defaultProjectFolder: '',
    defaultCanvasColor: '#FFFFFF',
    autoSaveEnabled: true,
    autoSaveIntervalSec: 60,
    favoriteColors: ['#FF0000', '#FFFFFF', '#000000', '#FFD400', '#00C8FF', '#22C55E', '#A855F7', '#FF6B35'],
    recentProjects: [],
    textPresets: [],
    defaultExportFormat: 'jpg',
    defaultJpgQuality: 92,
  });
  const lang: Language =
    settings.language === 'en' || settings.language === 'ko'
      ? settings.language
      : (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en');
  const isKo = lang === 'ko';
  const tr = useCallback((ko: string, en: string) => (lang === 'ko' ? ko : en), [lang]);

  useEffect(() => {
    const fromText = lang === 'en' ? '글자를 입력하세요' : 'Enter your text';
    const toText = lang === 'en' ? 'Enter your text' : '글자를 입력하세요';
    const fromName = lang === 'en' ? '새 글자' : 'New Text';
    const toName = lang === 'en' ? 'New Text' : '새 글자';
    setDoc((prev) => {
      let changed = false;
      const nextLayers = prev.layers.map((l) => {
        if (l.type !== 'text') return l;
        const nextText = l.props.text === fromText ? toText : l.props.text;
        const nextName = l.name === fromName ? toName : l.name;
        if (nextText === l.props.text && nextName === l.name) return l;
        changed = true;
        return { ...l, name: nextName, props: { ...l.props, text: nextText } };
      });
      return changed ? { ...prev, layers: nextLayers } : prev;
    });
  }, [lang]);

  useEffect(() => {
    setDialogLanguage(lang);
  }, [lang]);
  const [platformInfo, setPlatformInfo] = useState({ os: 'macos', arch: 'arm64', isMacosSonomaOrLater: true });

  const [isBgLight, setIsBgLight] = useState(() => isLightBackground(doc.background));
  const defaultObjectColor = isBgLight ? '#000000' : '#FFFFFF';
  const defaultInverseColor = isBgLight ? '#FFFFFF' : '#000000';

  useEffect(() => {
    const bg = doc.background;
    if (bg.mode !== 'image' || !bg.image?.src) {
      setIsBgLight(isLightBackground(bg));
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 18;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = bg.image?.bgColor ?? '#000000';
        ctx.fillRect(0, 0, 32, 18);
        ctx.globalAlpha = bg.image?.opacity ?? 1;
        ctx.drawImage(img, 0, 0, 32, 18);
        const data = ctx.getImageData(0, 6, 32, 6).data;
        let sum = 0;
        const count = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        setIsBgLight(sum / Math.max(1, count) > 168);
      } catch {
        setIsBgLight(isLightBackground(bg));
      }
    };
    img.onerror = () => {
      if (!cancelled) setIsBgLight(isLightBackground(bg));
    };
    img.src = bg.image.src;
    return () => {
      cancelled = true;
    };
  }, [doc.background]);

  const [activeTool, setActiveTool] = useState<ToolMode>('select');
  const [brushColor, setBrushColor] = useState(defaultObjectColor);
  const [brushSize, setBrushSize] = useState(14);
  const [brushSoftness, setBrushSoftness] = useState(0.35);
  const [brushStyle, setBrushStyle] = useState<BrushStyle>('round');
  const [arrowDefaults, setArrowDefaults] = useState<{
    strokeColor: string;
    strokeWidth: number;
    dashed: boolean;
    arrowStart: ArrowStartStyle;
    arrowEnd: ArrowEndStyle;
  }>({
    strokeColor: defaultObjectColor,
    strokeWidth: 10,
    dashed: false,
    arrowStart: 'round',
    arrowEnd: 'triangle',
  });
  const [pendingStampId, setPendingStampId] = useState<string | null>(null);
  const [typoPreview, setTypoPreview] = useState<{
    presetId: string;
    groupId: string;
    layers: CanvasLayer[];
  } | null>(null);
  const [textDefaults, setTextDefaults] = useState<TextStyleConfig>({
    fontFamily: 'Noto Sans KR',
    fontDisplayName: 'Noto Sans KR',
    fontSource: 'system',
    fontSize: 84,
    fontWeight: 400,
    italic: false,
    color: defaultObjectColor,
    useGradient: false,
    gradientColorEnd: '#FFD400',
    gradientAngle: 90,
    align: 'center',
    letterSpacing: -1,
    lineHeight: 1.2,
    strokeEnabled: false,
    strokeColor: defaultInverseColor,
    strokeWidth: 4,
    shadowEnabled: false,
    shadowMode: 'directional',
    shadowColor: 'rgba(0,0,0,0.7)',
    shadowOpacity: 0.7,
    shadowDistance: 6,
    shadowSize: 0,
    shadowAngle: 45,
    shadowBlur: 18,
    shadowOffsetX: 4,
    shadowOffsetY: 4,
    boxEnabled: false,
    boxColor: '#E62E2D',
    boxPaddingX: 28,
    boxPaddingY: 14,
    boxRadius: 12,
    boxBorderEnabled: false,
    boxBorderColor: '#FFFFFF',
    boxBorderWidth: 2,
  });
  const [textDefaultPresetId, setTextDefaultPresetId] = useState<string>('none');
  const [pendingClipart, setPendingClipart] = useState<ClipartItem | null>(null);
  const [radialCenterEdit, setRadialCenterEdit] = useState<{ layerId: string; target: GradientEditTarget } | null>(null);
  const [rainbowStopsEdit, setRainbowStopsEdit] = useState<{ layerId: string; target: GradientEditTarget } | null>(null);
  useEffect(() => {
    const prevAuto = defaultInverseColor;
    const nextAuto = defaultObjectColor;
    setBrushColor((c) => (colorsApproxEqual(c, prevAuto) ? nextAuto : c));
    setArrowDefaults((prev) =>
      colorsApproxEqual(prev.strokeColor, prevAuto) ? { ...prev, strokeColor: nextAuto } : prev
    );
    setTextDefaults((prev) => {
      const nextColor = colorsApproxEqual(prev.color, prevAuto) ? nextAuto : prev.color;
      const nextStroke = colorsApproxEqual(prev.strokeColor, nextAuto) ? prevAuto : prev.strokeColor;
      if (nextColor === prev.color && nextStroke === prev.strokeColor) return prev;
      return { ...prev, color: nextColor, strokeColor: nextStroke };
    });
  }, [defaultObjectColor, defaultInverseColor]);
  useEffect(() => {
    if (activeTool !== 'arrow' && activeTool !== 'curvedArrow') {
      setPendingStampId(null);
    }
  }, [activeTool]);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('layers');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!radialCenterEdit) return;
    if (selectedIds[0] !== radialCenterEdit.layerId) {
      setRadialCenterEdit(null);
      return;
    }
    const layer = doc.layers.find((l) => l.id === radialCenterEdit.layerId);
    if (!layer) {
      setRadialCenterEdit(null);
      return;
    }
    const grad =
      layer.type === 'shape'
        ? radialCenterEdit.target === 'fill'
          ? layer.props.fillGradient
          : layer.props.strokeGradient
        : layer.type === 'text'
          ? radialCenterEdit.target === 'fill'
            ? layer.props.style.fillGradient
            : radialCenterEdit.target === 'stroke'
              ? layer.props.style.strokeGradient
              : radialCenterEdit.target === 'stroke-1'
                ? layer.props.style.extraStrokes?.[0]?.gradient
                : layer.props.style.extraStrokes?.[1]?.gradient
          : undefined;
    if (!grad?.enabled || grad.type !== 'radial') {
      setRadialCenterEdit(null);
    }
  }, [radialCenterEdit, selectedIds, doc.layers]);

  useEffect(() => {
    if (!rainbowStopsEdit) return;
    if (selectedIds[0] !== rainbowStopsEdit.layerId) {
      setRainbowStopsEdit(null);
      return;
    }
    const layer = doc.layers.find((l) => l.id === rainbowStopsEdit.layerId);
    if (!layer) {
      setRainbowStopsEdit(null);
      return;
    }
    const grad =
      layer.type === 'shape'
        ? rainbowStopsEdit.target === 'fill'
          ? layer.props.fillGradient
          : layer.props.strokeGradient
        : layer.type === 'text'
          ? rainbowStopsEdit.target === 'fill'
            ? layer.props.style.fillGradient
            : rainbowStopsEdit.target === 'stroke'
              ? layer.props.style.strokeGradient
              : rainbowStopsEdit.target === 'stroke-1'
                ? layer.props.style.extraStrokes?.[0]?.gradient
                : layer.props.style.extraStrokes?.[1]?.gradient
          : undefined;
    if (!grad?.enabled || grad.type !== 'rainbow') {
      setRainbowStopsEdit(null);
    }
  }, [rainbowStopsEdit, selectedIds, doc.layers]);
  const [zoom, setZoom] = useState(0.42);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const cursorTextRef = useRef<HTMLSpanElement>(null);
  const cursorRafRef = useRef<number | null>(null);
  const pendingCursorRef = useRef<Point>({ x: 0, y: 0 });
  const [winSize, setWinSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const viewportSizeRef = useRef({ w: 960, h: 640 });

  const handleCursorMove = useCallback((pt: Point) => {
    pendingCursorRef.current = pt;
    if (cursorRafRef.current !== null) return;
    cursorRafRef.current = window.requestAnimationFrame(() => {
      cursorRafRef.current = null;
      if (cursorTextRef.current) {
        const p = pendingCursorRef.current;
        cursorTextRef.current.textContent = `X: ${Math.round(p.x)} · Y: ${Math.round(p.y)}`;
      }
    });
  }, []);

  const [safeZone, setSafeZone] = useState<SafeZoneOptions>({
    enabled: true,
    showAllDevices: true,
    showTablet: true,
    showDesktop: true,
    showTv: true,
    showDesktopLinks: false,
    overlayOpacity: 0.4,
    guideOpacity: 0.5,
    guideShadow: false,
    previewDevice: 'none',
    showRulers: true,
    snapEnabled: true,
  });

  const [embeddedFonts, setEmbeddedFonts] = useState<FontCategory[]>([]);
  const [customClipart, setCustomClipart] = useState<ClipartItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [fontModalOpen, setFontModalOpen] = useState(false);
  const [clipartModalOpen, setClipartModalOpen] = useState(false);
  const [bgRemoveOpen, setBgRemoveOpen] = useState(false);
  const [vectorEditLayerId, setVectorEditLayerId] = useState<string | null>(null);
  const [shapeImageOpen, setShapeImageOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [youtubePublishOpen, setYoutubePublishOpen] = useState(false);
  const [customTemplates, setCustomTemplates] = useState<CustomTemplateItem[]>([]);
  // Open project hub automatically on app launch
  const [startOpen, setStartOpen] = useState(true);
  const [startStep, setStartStep] = useState<StartModalStep>('hub');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'general' | 'ai'>('general');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shapeCreateModal, setShapeCreateModal] = useState<{ kind: 'rectangle' | 'ellipse'; pt: Point } | null>(null);
  const [sampleBgOpen, setSampleBgOpen] = useState(false);
  const [imageLibraryMode, setImageLibraryMode] = useState<'background' | 'layer'>('background');
  const [unsavedModalOpen, setUnsavedModalOpen] = useState(false);
  const [quitConfirmOpen, setQuitConfirmOpen] = useState(false);
  const [marquee, setMarquee] = useState<MarqueeSelection | null>(null);
  const [marqueeRadius, setMarqueeRadius] = useState<number>(0);
  const marqueeClipboardRef = useRef<{ src: string; x: number; y: number; width: number; height: number; name: string } | null>(null);
  const layerClipboardRef = useRef<{ layers: CanvasLayer[]; pasteCount: number } | null>(null);
  const pendingActionRef = useRef<(() => void | Promise<void>) | null>(null);
  const fontBackupRef = useRef<{
    layerId: string;
    fontFamily: string;
    fontDisplayName: string;
    fontSource: 'embedded' | 'google' | 'system';
    fontWeight: number;
  } | null>(null);
  const dirtyRef = useRef(dirty);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const runWithUnsavedCheck = useCallback((action: () => void | Promise<void>) => {
    if (!dirtyRef.current) {
      void action();
      return;
    }
    pendingActionRef.current = action;
    setUnsavedModalOpen(true);
  }, []);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const notifyTimer = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (notifyTimer.current) window.clearTimeout(notifyTimer.current);
    notifyTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    const onResize = () => setWinSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Apply theme attribute to document root before child effects run, and sync native window theme
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    if (isTauri()) {
      import('@tauri-apps/api/core')
        .then(({ invoke }) => invoke('set_window_theme', { theme: settings.theme }))
        .catch(() => {});
    }
  }, [settings.theme]);

  // Fit zoom helper (always centered on the canvas itself regardless of off-canvas elements)
  const fitZoom = useCallback((overrideW?: number, overrideH?: number) => {
    const stageEl = document.querySelector('.canvas-region') as HTMLElement | null;
    if (stageEl) {
      stageEl.scrollLeft = 0;
      stageEl.scrollTop = 0;
    }
    const w = stageEl?.clientWidth || viewportSizeRef.current.w;
    const h = stageEl?.clientHeight || viewportSizeRef.current.h;
    const pad = 64;
    const dw =
      typeof overrideW === 'number' && Number.isFinite(overrideW) && overrideW > 0
        ? overrideW
        : docSizeRef.current.w || CANVAS_WIDTH;
    const dh =
      typeof overrideH === 'number' && Number.isFinite(overrideH) && overrideH > 0
        ? overrideH
        : docSizeRef.current.h || CANVAS_HEIGHT;
    const next = clamp(Math.min((w - pad) / dw, (h - pad) / dh), 0.12, 2);
    setZoom(next);
    setPan({ x: 0, y: 0 });
  }, []);

  // Initial load: settings, font catalog (lazy-loaded on demand), clipart, platform info
  useEffect(() => {
    setTimeout(fitZoom, 120);
    loadSettings()
      .then((s) => {
        setSettings(s);
        const bgColor = s.defaultCanvasColor || '#FFFFFF';
        setDoc((prev) =>
          prev.layers.length === 0
            ? {
                ...prev,
                background: { mode: 'solid', color1: bgColor, color2: bgColor, gradientAngle: 135 },
              }
            : prev
        );
      })
      .catch(() => {});
    getPlatformInfo().then(setPlatformInfo).catch(() => {});
    checkAppUpdate()
      .then((info) => {
        if (info && info.hasUpdate) setUpdateInfo(info);
      })
      .catch(() => {});
    listCustomClipart().then(setCustomClipart).catch(() => {});
    listCustomTemplates().then(setCustomTemplates).catch(() => {});
    listEmbeddedFonts()
      .then((cats) => {
        setEmbeddedFonts(cats);
        registerEmbeddedFontCatalog(cats);
      })
      .catch(() => {
        registerEmbeddedFontCatalog([]);
      });
  }, [fitZoom]);

  const syncRecentProjects = useCallback(async () => {
    try {
      const recents = await refreshRecentProjects();
      if (!recents) return;
      setSettings((prev) => {
        const same =
          prev.recentProjects.length === recents.length &&
          prev.recentProjects.every(
            (item, idx) =>
              item.path === recents[idx].path &&
              item.updatedAt === recents[idx].updatedAt &&
              item.name === recents[idx].name
          );
        return same ? prev : { ...prev, recentProjects: recents };
      });
    } catch {
      // ignore
    }
  }, []);

  // Auto-refresh recent projects while StartModal is open (on open, focus, visibility, and periodic poll)
  useEffect(() => {
    if (!startOpen || !isTauri()) return;
    void syncRecentProjects();

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncRecentProjects();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncRecentProjects();
      }
    }, 2000);

    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.clearInterval(intervalId);
    };
  }, [startOpen, syncRecentProjects]);

  // Autosave
  useEffect(() => {
    if (!settings.autoSaveEnabled || !dirty) return;
    const id = window.setTimeout(() => {
      saveAutosave(JSON.stringify(doc)).catch(() => {});
    }, 3000);
    return () => window.clearTimeout(id);
  }, [doc, dirty, settings.autoSaveEnabled]);

  const updateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next).catch(() => {});
  }, []);

  const commitHistory = useCallback(() => {
    setHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), doc]);
    setFuture([]);
    setDirty(true);
  }, [doc]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setFuture((f) => [doc, ...f.slice(0, MAX_HISTORY - 1)]);
    setDoc(last);
    setDirty(true);
  }, [history, doc]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((prev) => prev.slice(1));
    setHistory((h) => [...h.slice(-(MAX_HISTORY - 1)), doc]);
    setDoc(next);
    setDirty(true);
  }, [future, doc]);

  const updateLayer = useCallback((id: string, patch: Partial<CanvasLayer>, commit = false) => {
    if (commit) {
      setHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), doc]);
      setFuture([]);
    }
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      layers: prev.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as CanvasLayer) : l)),
    }));
    setDirty(true);
  }, [doc]);

  const updateLayers = useCallback((updates: Array<{ id: string; patch: Partial<CanvasLayer> }>, commit = false) => {
    if (updates.length === 0) return;
    if (commit) {
      setHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), doc]);
      setFuture([]);
    }
    const map = new Map(updates.map((u) => [u.id, u.patch]));
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      layers: prev.layers.map((l) => {
        const patch = map.get(l.id);
        return patch ? ({ ...l, ...patch } as CanvasLayer) : l;
      }),
    }));
    setDirty(true);
  }, [doc]);

  const handleAlignObjects = useCallback(
    (action: ObjectAlignAction) => {
      const targets = doc.layers.filter((l) => selectedIds.includes(l.id) && !l.locked);
      if (targets.length === 0) return;

      const buildMovedPatch = (l: CanvasLayer, nextX: number, nextY: number): Partial<CanvasLayer> => {
        const dx = nextX - l.x;
        const dy = nextY - l.y;
        if (l.type === 'shape' && (l.props.points || l.props.curveControl)) {
          return {
            x: nextX,
            y: nextY,
            props: {
              ...l.props,
              points: l.props.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
              curveControl: l.props.curveControl
                ? { x: l.props.curveControl.x + dx, y: l.props.curveControl.y + dy }
                : undefined,
            },
          };
        }
        return { x: nextX, y: nextY };
      };

      const updates: Array<{ id: string; patch: Partial<CanvasLayer> }> = [];

      if (targets.length === 1) {
        const l = targets[0];
        let nx = l.x;
        let ny = l.y;
        if (action === 'left') nx = 0;
        else if (action === 'centerH') nx = (docWidth - l.width) / 2;
        else if (action === 'right') nx = docWidth - l.width;
        else if (action === 'top') ny = 0;
        else if (action === 'centerV') ny = (docHeight - l.height) / 2;
        else if (action === 'bottom') ny = docHeight - l.height;
        else if (action === 'distributeH') nx = (docWidth - l.width) / 2;
        else if (action === 'distributeV') ny = (docHeight - l.height) / 2;
        updates.push({ id: l.id, patch: buildMovedPatch(l, Math.round(nx), Math.round(ny)) });
      } else {
        const minX = Math.min(...targets.map((l) => l.x));
        const maxX = Math.max(...targets.map((l) => l.x + l.width));
        const minY = Math.min(...targets.map((l) => l.y));
        const maxY = Math.max(...targets.map((l) => l.y + l.height));

        if (action === 'left') {
          for (const l of targets) updates.push({ id: l.id, patch: buildMovedPatch(l, minX, l.y) });
        } else if (action === 'centerH') {
          const centerX = (minX + maxX) / 2;
          for (const l of targets) {
            updates.push({ id: l.id, patch: buildMovedPatch(l, Math.round(centerX - l.width / 2), l.y) });
          }
        } else if (action === 'right') {
          for (const l of targets) updates.push({ id: l.id, patch: buildMovedPatch(l, maxX - l.width, l.y) });
        } else if (action === 'top') {
          for (const l of targets) updates.push({ id: l.id, patch: buildMovedPatch(l, l.x, minY) });
        } else if (action === 'centerV') {
          const centerY = (minY + maxY) / 2;
          for (const l of targets) {
            updates.push({ id: l.id, patch: buildMovedPatch(l, l.x, Math.round(centerY - l.height / 2)) });
          }
        } else if (action === 'bottom') {
          for (const l of targets) updates.push({ id: l.id, patch: buildMovedPatch(l, l.x, maxY - l.height) });
        } else if (action === 'distributeH') {
          if (targets.length === 2) {
            const centerX = (minX + maxX) / 2;
            for (const l of targets) {
              updates.push({ id: l.id, patch: buildMovedPatch(l, Math.round(centerX - l.width / 2), l.y) });
            }
          } else {
            const sorted = [...targets].sort((a, b) => a.x - b.x);
            const first = sorted[0];
            const last = sorted[sorted.length - 1];
            const totalSpan = last.x + last.width - first.x;
            const sumW = sorted.reduce((acc, item) => acc + item.width, 0);
            const gap = (totalSpan - sumW) / (sorted.length - 1);
            let curX = first.x;
            for (const l of sorted) {
              updates.push({ id: l.id, patch: buildMovedPatch(l, Math.round(curX), l.y) });
              curX += l.width + gap;
            }
          }
        } else if (action === 'distributeV') {
          if (targets.length === 2) {
            const centerY = (minY + maxY) / 2;
            for (const l of targets) {
              updates.push({ id: l.id, patch: buildMovedPatch(l, l.x, Math.round(centerY - l.height / 2)) });
            }
          } else {
            const sorted = [...targets].sort((a, b) => a.y - b.y);
            const first = sorted[0];
            const last = sorted[sorted.length - 1];
            const totalSpan = last.y + last.height - first.y;
            const sumH = sorted.reduce((acc, item) => acc + item.height, 0);
            const gap = (totalSpan - sumH) / (sorted.length - 1);
            let curY = first.y;
            for (const l of sorted) {
              updates.push({ id: l.id, patch: buildMovedPatch(l, l.x, Math.round(curY)) });
              curY += l.height + gap;
            }
          }
        }
      }

      updateLayers(updates, true);
    },
    [doc.layers, selectedIds, updateLayers]
  );

  const insertImageDataUrl = useCallback(
    (name: string, dataUrl: string, keepOriginalSize = false) => {
      const isSvg = dataUrl.startsWith('data:image/svg+xml');
      const finalUrl = isSvg ? normalizeSvgDataUrl(dataUrl) : dataUrl;
      const img = new Image();
      img.onload = () => {
        const nw = img.naturalWidth || 800;
        const nh = img.naturalHeight || 600;
        const scale = keepOriginalSize ? 1 : Math.min(1, 1400 / Math.max(nw, nh));
        const w = nw * scale;
        const h = nh * scale;
        const newLayer: CanvasLayer = {
          id: uid(),
          name,
          type: 'image',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          x: (docWidth - w) / 2,
          y: (docHeight - h) / 2,
          width: w,
          height: h,
          rotation: 0,
          props: {
            src: finalUrl,
            naturalWidth: nw,
            naturalHeight: nh,
            flipX: false,
            flipY: false,
            crop: { x: 0, y: 0, w: 1, h: 1 },
            border: defaultBorder(),
            shadow: defaultShadow(),
            adjustments: defaultAdjustments(),
          },
        };
        commitHistory();
        setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
        setActiveTool('select');
      };
      img.src = finalUrl;
    },
    [commitHistory]
  );

  const readDroppedImageToDataUrl = useCallback(async (file: File): Promise<string | null> => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const isVector = ext === 'svg' || ext === 'eps' || ext === 'ai';
    if (!file.type.startsWith('image/') && !isVector) return null;

    if ((ext === 'eps' || ext === 'ai') && isTauri()) {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }
      return await convertVectorBytesToDataUrl(ext, btoa(bin));
    }
    if (ext === 'eps' || ext === 'ai') {
      throw new Error(tr('EPS/AI 파일은 데스크톱 앱에서 불러올 수 있습니다.', 'EPS/AI files are supported in the desktop app.'));
    }

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Invalid file data'));
          return;
        }
        let url = reader.result;
        if (ext === 'svg' && !url.startsWith('data:image/svg+xml')) {
          const idx = url.indexOf(',');
          if (idx >= 0) url = `data:image/svg+xml;base64,${url.slice(idx + 1)}`;
        }
        resolve(url);
      };
      reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
      reader.readAsDataURL(file);
    });
  }, [tr]);

  const handleImageFiles = useCallback(
    (files: FileList | null) => {
      if (!files) return;
      Array.from(files).forEach((file) => {
        void readDroppedImageToDataUrl(file)
          .then((dataUrl) => {
            if (dataUrl) {
              insertImageDataUrl(file.name.replace(/\.[^.]+$/, ''), dataUrl);
            }
          })
          .catch((e) => {
            notify(tr(`이미지 불러오기 실패: ${String(e)}`, `Failed to import image: ${String(e)}`));
          });
      });
    },
    [readDroppedImageToDataUrl, insertImageDataUrl, notify, tr]
  );

  const handleInsertImageClick = useCallback(async () => {
    if (!isTauri()) {
      imageInputRef.current?.click();
      return;
    }
    const paths = await pickImagePaths();
    for (const p of paths) {
      try {
        const dataUrl = await readFileAsDataUrl(p);
        const name = p.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || tr('이미지', 'Image');
        insertImageDataUrl(name, dataUrl);
      } catch (e) {
        notify(tr(`이미지 불러오기 실패: ${String(e)}`, `Failed to import image: ${String(e)}`));
      }
    }
  }, [insertImageDataUrl, notify, tr]);

  const handleCreateShape = useCallback(
    (kind: ShapeKind, start: Point, end: Point, extraPoints?: Point[]) => {
      const pts = extraPoints ?? [start, end];
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const w = Math.max(20, Math.max(...xs) - minX);
      const h = Math.max(20, Math.max(...ys) - minY);
      const newLayer: CanvasLayer = {
        id: uid(),
        name:
          kind === 'rectangle'
            ? tr('사각형', 'Rectangle')
            : kind === 'ellipse'
              ? tr('원', 'Ellipse')
              : kind === 'triangle'
                ? tr('삼각형', 'Triangle')
                : kind === 'star'
                  ? tr('별', 'Star')
                  : kind === 'line'
                    ? tr('선', 'Line')
                    : kind === 'polyline'
                      ? tr('꺾은선', 'Polyline')
                      : kind === 'brush'
                        ? tr('붓 그리기', 'Brush')
                        : kind === 'curvedArrow'
                          ? tr('곡선 화살표', 'Curved Arrow')
                          : tr('화살표', 'Arrow'),
        type: 'shape',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        x: minX,
        y: minY,
        width: w,
        height: h,
        rotation: 0,
        props: {
          kind,
          fillColor: defaultObjectColor,
          fillEnabled: kind === 'rectangle' || kind === 'ellipse' || kind === 'triangle' || kind === 'star',
          strokeColor:
            kind === 'brush'
              ? brushColor
              : kind === 'arrow' || kind === 'curvedArrow'
                ? arrowDefaults.strokeColor
                : defaultObjectColor,
          strokeWidth:
            kind === 'brush'
              ? brushSize
              : kind === 'rectangle' || kind === 'ellipse' || kind === 'triangle' || kind === 'star'
                ? 0
                : kind === 'arrow' || kind === 'curvedArrow'
                  ? arrowDefaults.strokeWidth
                  : 10,
          dashed: kind === 'arrow' || kind === 'curvedArrow' ? arrowDefaults.dashed : false,
          cornerRadius: kind === 'rectangle' ? 16 : 0,
          sides: kind === 'triangle' ? 3 : kind === 'star' ? 5 : undefined,
          starInnerRatio: kind === 'star' ? 0.45 : undefined,
          starOuterRatio: kind === 'star' ? 1 : undefined,
          starInnerRadius: kind === 'star' ? 0 : undefined,
          centerOffsetX: kind === 'triangle' || kind === 'star' ? 0 : undefined,
          centerOffsetY: kind === 'triangle' || kind === 'star' ? 0 : undefined,
          arrowStart: kind === 'arrow' || kind === 'curvedArrow' ? arrowDefaults.arrowStart : 'round',
          arrowEnd: kind === 'arrow' || kind === 'curvedArrow' ? arrowDefaults.arrowEnd : 'none',
          points: pts,
          brushSoftness: kind === 'brush' ? brushSoftness : 0,
          brushStyle: kind === 'brush' ? brushStyle : undefined,
          curveControl:
            kind === 'curvedArrow'
              ? { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 - Math.min(200, Math.hypot(end.x - start.x, end.y - start.y) * 0.35) }
              : undefined,
          shadow: defaultShadow(),
        },
      };
      commitHistory();
      setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
      if (kind !== 'brush') {
        setSelectedIds([newLayer.id]);
        setInspectorTab('props');
      }
    },
    [commitHistory, brushColor, brushSize, brushSoftness, brushStyle, arrowDefaults, defaultObjectColor, tr]
  );

  const handleCreateTextAt = useCallback(
    (pt: Point) => {
      const w = 720;
      const h = 130;
      const newLayer: CanvasLayer = {
        id: uid(),
        name: tr('새 글자', 'New Text'),
        type: 'text',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        x: clamp(pt.x - w / 2, 0, docWidth - w),
        y: clamp(pt.y - h / 2, 0, docHeight - h),
        width: w,
        height: h,
        rotation: 0,
        props: {
          text: tr('글자를 입력하세요', 'Enter your text'),
          presetId: textDefaultPresetId,
          style: { ...textDefaults },
        },
      };
      commitHistory();
      setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
      setSelectedIds([newLayer.id]);
      setInspectorTab('text');
      return newLayer.id;
    },
    [commitHistory, textDefaults, textDefaultPresetId, tr]
  );

  const handleInsertClipart = useCallback(
    (item: ClipartItem, pt?: Point) => {
      const size = 220;
      const newLayer: CanvasLayer = {
        id: uid(),
        name: item.name,
        type: 'clipart',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        x: pt ? Math.round(pt.x - size / 2) : (docWidth - size) / 2,
        y: pt ? Math.round(pt.y - size / 2) : (docHeight - size) / 2,
        width: size,
        height: size,
        rotation: 0,
        props: {
          clipartId: item.id,
          name: item.name,
          format: item.format,
          src: item.src,
          tintEnabled: false,
          tintColor: defaultObjectColor,
          flipX: false,
          flipY: false,
          shadow: defaultShadow(),
        },
      };
      commitHistory();
      setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
      setSelectedIds([newLayer.id]);
      setInspectorTab('props');
      setPendingClipart(null);
      if (pt) {
        notify(tr('클립아트를 배치했습니다.', 'Placed clipart.'));
      }
    },
    [commitHistory, defaultObjectColor, notify, tr]
  );

  const menuActionHandlerRef = useRef<(action: string) => void>(() => {});
  const handleSaveProject = useCallback(
    async (forceSaveAs = false): Promise<boolean> => {
      if (!isTauri()) {
        notify(tr('웹 미리보기 모드: Tauri 데스크톱 앱에서 .artmaru로 저장됩니다.', 'Web preview mode: .artmaru saving works in the Tauri desktop app.'));
        return false;
      }
      let target = forceSaveAs ? null : projectPath;
      if (!target) {
        target = await pickProjectSavePath(doc.name, settings.defaultProjectFolder || undefined);
        if (!target) return false;
      }
      const isProf = isProfileDocument(doc);
      const thumb = isProf
        ? renderThumbnailDataUrl(doc, 360, 360)
        : renderThumbnailDataUrl(doc, 480, 270);
      await saveProjectFile(target, JSON.stringify(doc), thumb);
      setProjectPath(target);
      setDirty(false);
      dirtyRef.current = false;
      const baseName = target.split(/[\\/]/).pop()?.replace(/\.artmaru$/i, '') || doc.name;
      const recents = await addRecentProject({
        path: target,
        name: baseName,
        updatedAt: new Date().toISOString(),
        thumbnailDataUrl: thumb,
        documentKind: isProf ? 'profile' : 'banner',
      });
      setSettings((s) => ({ ...s, recentProjects: recents }));
      notify(tr(`프로젝트 저장됨: ${baseName}.artmaru`, `Project saved: ${baseName}.artmaru`));
      return true;
    },
    [doc, projectPath, settings.defaultProjectFolder, notify, tr]
  );

  // Confirm before closing app / browser tab when there are unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    let unlisten: (() => void) | undefined;
    let unlistenPrivacy: (() => void) | undefined;
    let unlistenSponsor: (() => void) | undefined;
    let unlistenShortcuts: (() => void) | undefined;
    let unlistenUndo: (() => void) | undefined;
    let unlistenRedo: (() => void) | undefined;
    let unlistenAction: (() => void) | undefined;
    let disposed = false;
    if (isTauri()) {
      import('@tauri-apps/api/window')
        .then(async ({ getCurrentWindow }) => {
          const appWin = getCurrentWindow();
          const fn = await appWin.onCloseRequested((event) => {
            if (!dirtyRef.current) return;
            event.preventDefault();
            pendingActionRef.current = async () => {
              dirtyRef.current = false;
              await appWin.destroy();
            };
            setUnsavedModalOpen(true);
          });
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch(() => {});

      import('@tauri-apps/api/event')
        .then(async ({ listen }) => {
          const fnPrivacy = await listen('menu-open-privacy', () => {
            setPrivacyOpen(true);
          });
          const fnSponsor = await listen('menu-open-sponsor', () => {
            setSponsorOpen(true);
          });
          const fnShortcuts = await listen('menu-open-shortcuts', () => {
            setShortcutsOpen(true);
          });
          const triggerMenuUndoRedo = (isRedo: boolean) => {
            const lastTs = (window as unknown as { __artmaruLastUndoTs?: number }).__artmaruLastUndoTs ?? 0;
            if (performance.now() - lastTs < 80) return;
            const active = document.activeElement as HTMLElement | null;
            const isTextEditable =
              active &&
              (active.tagName === 'TEXTAREA' ||
                active.isContentEditable ||
                (active.tagName === 'INPUT' &&
                  !['range', 'checkbox', 'radio', 'color', 'button', 'submit', 'file'].includes(
                    (active as HTMLInputElement).type
                  )));
            if (isTextEditable) {
              document.execCommand(isRedo ? 'redo' : 'undo');
              return;
            }
            window.dispatchEvent(
              new KeyboardEvent('keydown', {
                key: 'z',
                code: 'KeyZ',
                metaKey: true,
                shiftKey: isRedo,
                bubbles: true,
                cancelable: true,
              })
            );
          };
          const fnUndo = await listen('menu-undo', () => triggerMenuUndoRedo(false));
          const fnRedo = await listen('menu-redo', () => triggerMenuUndoRedo(true));
          const fnAction = await listen<string>('menu-action', (ev) => {
            menuActionHandlerRef.current(ev.payload);
          });
          if (disposed) {
            fnPrivacy();
            fnSponsor();
            fnShortcuts();
            fnUndo();
            fnRedo();
            fnAction();
          } else {
            unlistenPrivacy = fnPrivacy;
            unlistenSponsor = fnSponsor;
            unlistenShortcuts = fnShortcuts;
            unlistenUndo = fnUndo;
            unlistenRedo = fnRedo;
            unlistenAction = fnAction;
          }
        })
        .catch(() => {});
    }

    return () => {
      disposed = true;
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (unlisten) unlisten();
      if (unlistenPrivacy) unlistenPrivacy();
      if (unlistenSponsor) unlistenSponsor();
      if (unlistenShortcuts) unlistenShortcuts();
      if (unlistenUndo) unlistenUndo();
      if (unlistenRedo) unlistenRedo();
      if (unlistenAction) unlistenAction();
    };
  }, []);

  const handleOpenProjectPath = useCallback(
    async (path: string) => {
      try {
        const res = await loadProjectFile(path);
        const parsed = JSON.parse(res.manifestJson) as BannerDocument;
        setDoc(parsed);
        setProjectPath(res.path);
        setDirty(false);
        setSelectedIds([]);
        setHistory([]);
        setFuture([]);
        notify(tr(`프로젝트 열림: ${parsed.name}`, `Project opened: ${parsed.name}`));
      } catch (e) {
        void syncRecentProjects();
        notify(tr(`열기 실패: ${String(e)}`, `Failed to open: ${String(e)}`));
      }
    },
    [notify, syncRecentProjects, tr]
  );

  const handleOpenProject = useCallback(async () => {
    if (!isTauri()) {
      setStartOpen(true);
      return;
    }
    const path = await pickProjectOpenPath(settings.defaultProjectFolder || undefined);
    if (path) await handleOpenProjectPath(path);
  }, [settings.defaultProjectFolder, handleOpenProjectPath]);

  const handleRenameRecentProject = useCallback(
    async (path: string, newName: string) => {
      const res = await renameRecentProject(path, newName);
      setSettings((s) => ({ ...s, recentProjects: res.recentProjects }));
      if (projectPath === path) {
        setProjectPath(res.entry.path);
      }
      notify(tr(`프로젝트 이름 변경됨: ${res.entry.name}`, `Project renamed: ${res.entry.name}`));
    },
    [projectPath, notify, tr]
  );

  const handleDeleteRecentProjects = useCallback(
    async (paths: string[]) => {
      const recents = await deleteRecentProjects(paths);
      setSettings((s) => ({ ...s, recentProjects: recents }));
      if (projectPath && paths.includes(projectPath)) {
        setProjectPath(null);
      }
      notify(tr(`${paths.length}개 프로젝트 삭제됨`, `${paths.length} project(s) deleted`));
    },
    [projectPath, notify, tr]
  );

  const handleDuplicateSelectedLayers = useCallback(
    (offset: Point = { x: 24, y: 24 }) => {
      const sources = doc.layers.filter((l) => selectedIds.includes(l.id));
      if (sources.length === 0) return;
      const copies = sources.map((src) => {
        const copy = {
          ...src,
          id: uid(),
          name: `${src.name} ${tr('복사본', 'Copy')}`,
          x: src.x + offset.x,
          y: src.y + offset.y,
          props: JSON.parse(JSON.stringify(src.props)),
        } as CanvasLayer;
        if (copy.type === 'shape' && (offset.x !== 0 || offset.y !== 0)) {
          if (copy.props.points) {
            copy.props.points = copy.props.points.map((p) => ({ x: p.x + offset.x, y: p.y + offset.y }));
          }
          if (copy.props.curveControl) {
            copy.props.curveControl = {
              x: copy.props.curveControl.x + offset.x,
              y: copy.props.curveControl.y + offset.y,
            };
          }
        }
        return copy;
      });
      commitHistory();
      setDoc((prev) => ({ ...prev, layers: [...prev.layers, ...copies] }));
      setSelectedIds(copies.map((c) => c.id));
    },
    [doc.layers, selectedIds, commitHistory, tr]
  );

  const handleCopySelectedLayers = useCallback(() => {
    const sources = doc.layers.filter((l) => selectedIds.includes(l.id));
    if (sources.length === 0) return false;
    layerClipboardRef.current = {
      layers: JSON.parse(JSON.stringify(sources)) as CanvasLayer[],
      pasteCount: 0,
    };
    marqueeClipboardRef.current = null;
    notify(tr(`${sources.length}개 레이어를 복사했습니다.`, `Copied ${sources.length} layer(s).`));
    return true;
  }, [doc.layers, selectedIds, notify, tr]);

  const handleCutSelectedLayers = useCallback(() => {
    const sources = doc.layers.filter((l) => selectedIds.includes(l.id) && !l.locked);
    if (sources.length === 0) return false;
    layerClipboardRef.current = {
      layers: JSON.parse(JSON.stringify(sources)) as CanvasLayer[],
      pasteCount: 0,
    };
    marqueeClipboardRef.current = null;
    const cutIds = new Set(sources.map((s) => s.id));
    commitHistory();
    setDoc((prev) => ({ ...prev, layers: prev.layers.filter((l) => !cutIds.has(l.id)) }));
    setSelectedIds([]);
    setDirty(true);
    notify(tr(`${sources.length}개 레이어를 잘라냈습니다.`, `Cut ${sources.length} layer(s).`));
    return true;
  }, [doc.layers, selectedIds, commitHistory, notify, tr]);

  const handlePasteLayers = useCallback(() => {
    const clip = layerClipboardRef.current;
    if (!clip || clip.layers.length === 0) return false;
    clip.pasteCount += 1;
    const delta = 24 * clip.pasteCount;
    const groupMap = new Map<string, string>();
    const copies = clip.layers.map((src) => {
      let nextGroupId = src.groupId;
      if (src.groupId) {
        if (!groupMap.has(src.groupId)) groupMap.set(src.groupId, `grp-${uid()}`);
        nextGroupId = groupMap.get(src.groupId);
      }
      const copy = {
        ...src,
        id: uid(),
        groupId: nextGroupId,
        x: src.x + delta,
        y: src.y + delta,
        props: JSON.parse(JSON.stringify(src.props)),
      } as CanvasLayer;
      if (copy.type === 'shape') {
        if (copy.props.points) {
          copy.props.points = copy.props.points.map((p) => ({ x: p.x + delta, y: p.y + delta }));
        }
        if (copy.props.curveControl) {
          copy.props.curveControl = {
            x: copy.props.curveControl.x + delta,
            y: copy.props.curveControl.y + delta,
          };
        }
      }
      return copy;
    });
    commitHistory();
    setDoc((prev) => ({ ...prev, layers: [...prev.layers, ...copies] }));
    setSelectedIds(copies.map((c) => c.id));
    setDirty(true);
    notify(tr(`${copies.length}개 레이어를 붙여넣었습니다.`, `Pasted ${copies.length} layer(s).`));
    return true;
  }, [commitHistory, notify, tr]);

  const handleSelectAllLayers = useCallback(() => {
    const ids = doc.layers.filter((l) => l.visible && !l.locked).map((l) => l.id);
    if (ids.length === 0) return;
    setSelectedIds(ids);
    notify(tr(`전체 레이어 ${ids.length}개를 선택했습니다.`, `Selected all ${ids.length} layer(s).`));
  }, [doc.layers, notify, tr]);

  const handleGroupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    const gid = uid();
    commitHistory();
    setDoc((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (selectedIds.includes(l.id) ? { ...l, groupId: gid } : l)),
    }));
    notify(tr('선택한 개체를 그룹으로 묶었습니다.', 'Grouped selected objects.'));
  }, [selectedIds, commitHistory, notify, tr]);

  const handleUngroupSelected = useCallback(() => {
    const groupIds = new Set(
      doc.layers
        .filter((l) => selectedIds.includes(l.id) && l.groupId)
        .map((l) => l.groupId as string)
    );
    if (groupIds.size === 0) return;
    commitHistory();
    setDoc((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.groupId && groupIds.has(l.groupId) ? { ...l, groupId: null } : l)),
    }));
    notify(tr('그룹을 해제했습니다.', 'Ungrouped objects.'));
  }, [doc.layers, selectedIds, commitHistory, notify, tr]);

  const handleSetClippingMask = useCallback(() => {
    if (selectedIds.length < 2) return;
    const selectedOrdered = doc.layers.filter((l) => selectedIds.includes(l.id));
    if (selectedOrdered.length < 2) return;
    const maskBase = selectedOrdered[0];
    const clippedIds = new Set(selectedOrdered.slice(1).map((l) => l.id));

    commitHistory();
    setDoc((prev) => {
      const baseIdx = prev.layers.findIndex((l) => l.id === maskBase.id);
      if (baseIdx < 0) return prev;
      const before: CanvasLayer[] = [];
      const clipped: CanvasLayer[] = [];
      const after: CanvasLayer[] = [];
      prev.layers.forEach((l, idx) => {
        if (l.id === maskBase.id) return;
        if (clippedIds.has(l.id)) {
          clipped.push({ ...l, clipMaskId: maskBase.id, isClipMaskBase: false });
        } else if (idx < baseIdx) {
          before.push(l);
        } else {
          after.push(l);
        }
      });
      const updatedBase: CanvasLayer = { ...maskBase, isClipMaskBase: true, clipMaskId: null };
      return { ...prev, layers: [...before, updatedBase, ...clipped, ...after] };
    });
    notify(tr('클리핑 마스크를 설정했습니다. (아래쪽 레이어가 마스크 영역)', 'Applied clipping mask. (Bottom layer acts as mask)'));
  }, [doc.layers, selectedIds, commitHistory, notify, tr]);

  const handleDecomposeSvg = useCallback(
    (layerId: string) => {
      const target = doc.layers.find((l) => l.id === layerId);
      if (!target || (target.type !== 'image' && target.type !== 'clipart') || !isSvgDataUrl(target.props.src)) {
        return;
      }
      const decomposed = decomposeSvgToLayers(target, uid);
      if (!decomposed || decomposed.length <= 1) {
        notify(tr('분해할 수 있는 하위 벡터 요소가 1개 이하입니다.', 'No multiple SVG elements found to split.'));
        return;
      }
      commitHistory();
      setDoc((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === layerId);
        if (idx < 0) return prev;
        const next = [...prev.layers];
        next.splice(idx, 1, ...decomposed);
        return { ...prev, layers: next };
      });
      setSelectedIds(decomposed.map((l) => l.id));
      setDirty(true);
      notify(tr(`SVG를 ${decomposed.length}개 레이어로 분해했습니다.`, `Split SVG into ${decomposed.length} layers.`));
    },
    [doc.layers, commitHistory, notify, tr]
  );

  const handleReleaseClippingMask = useCallback(() => {
    const maskIds = new Set<string>();
    for (const l of doc.layers) {
      if (!selectedIds.includes(l.id)) continue;
      if (l.clipMaskId) maskIds.add(l.clipMaskId);
      if (l.isClipMaskBase) maskIds.add(l.id);
    }
    if (maskIds.size === 0) return;
    commitHistory();
    setDoc((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => {
        if (maskIds.has(l.id) || (l.clipMaskId && maskIds.has(l.clipMaskId))) {
          return { ...l, clipMaskId: null, isClipMaskBase: false };
        }
        return l;
      }),
    }));
    notify(tr('클리핑 마스크를 해제했습니다.', 'Released clipping mask.'));
  }, [doc.layers, selectedIds, commitHistory, notify, tr]);

  const handlePreviewTypographyPreset = useCallback((presetId: string) => {
    const preset = TYPOGRAPHY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const gid = uid();
    const previewLayers = preset
      .buildLayers(docWidth / 2, docHeight / 2)
      .map((l) => ({ ...l, groupId: gid }));
    setSelectedIds([]);
    setTypoPreview({ presetId, groupId: gid, layers: previewLayers });
  }, []);

  const handleConfirmTypoPreview = useCallback(() => {
    if (!typoPreview) return;
    const preset = TYPOGRAPHY_PRESETS.find((p) => p.id === typoPreview.presetId);
    commitHistory();
    setDoc((prev) => ({ ...prev, layers: [...prev.layers, ...typoPreview.layers] }));
    setSelectedIds([]);
    setTypoPreview(null);
    setActiveTool('select');
    notify(
      tr(
        `${preset?.nameKo ?? '타이포그래피'}를 그룹으로 캔버스에 적용했습니다.`,
        `Applied ${preset?.nameEn ?? 'typography'} as a group.`
      )
    );
  }, [typoPreview, commitHistory, notify, tr]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      const mod = e.metaKey || e.ctrlKey;

      const isTextEditable =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          (target.tagName === 'INPUT' &&
            !['range', 'checkbox', 'radio', 'color', 'button', 'submit', 'file'].includes(
              (target as HTMLInputElement).type
            )));

      if (mod && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        if (isTextEditable) return;
        e.preventDefault();
        if (e.isTrusted) {
          (window as unknown as { __artmaruLastUndoTs?: number }).__artmaruLastUndoTs = performance.now();
        }
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && (e.key.toLowerCase() === 'y' || e.code === 'KeyY')) {
        if (isTextEditable) return;
        e.preventDefault();
        if (e.isTrusted) {
          (window as unknown as { __artmaruLastUndoTs?: number }).__artmaruLastUndoTs = performance.now();
        }
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProject(e.shiftKey);
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        runWithUnsavedCheck(() => { setStartStep('open'); setStartOpen(true); });
        return;
      }
      if (e.key === 'F1') {
        e.preventDefault();
        if (isTauri()) {
          import('@tauri-apps/api/core')
            .then(({ invoke }) => invoke('open_user_guide'))
            .catch(() => {});
        } else {
          window.open('?view=guide', '_blank', 'width=1140,height=780');
        }
        return;
      }
      if (mod && (e.key === '/' || e.code === 'Slash')) {
        if (isTextEditable) return;
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'a' || e.code === 'KeyA')) {
        if (isTextEditable || bgRemoveOpen) return;
        e.preventDefault();
        handleSelectAllLayers();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'c' || e.code === 'KeyC')) {
        if (isTextEditable || bgRemoveOpen) return;
        if (!marquee && selectedIds.length > 0) {
          e.preventDefault();
          handleCopySelectedLayers();
        }
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'x' || e.code === 'KeyX')) {
        if (isTextEditable || bgRemoveOpen) return;
        if (!marquee && selectedIds.length > 0) {
          e.preventDefault();
          handleCutSelectedLayers();
        }
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'v' || e.code === 'KeyV')) {
        if (isTextEditable || bgRemoveOpen) return;
        if (layerClipboardRef.current?.layers.length) {
          e.preventDefault();
          handlePasteLayers();
          return;
        }
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'j' || e.code === 'KeyJ')) {
        if (isTextEditable || bgRemoveOpen) return;
        if (!marquee && selectedIds.length > 0) {
          e.preventDefault();
          handleDuplicateSelectedLayers();
        }
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'g' || e.code === 'KeyG')) {
        if (isTextEditable || bgRemoveOpen) return;
        if (selectedIds.length >= 2) {
          e.preventDefault();
          handleGroupSelected();
        }
        return;
      }
      if (isInput) return;

      if (e.key === '-' || e.key === '_') {
        setZoom((z) => clamp(z / 1.15, 0.1, 6));
      } else if (e.key === '=' || e.key === '+') {
        setZoom((z) => clamp(z * 1.15, 0.1, 6));
      } else if (e.key === '0') {
        fitZoom();
      } else if (e.key === '1') {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      } else if (e.key === 'v' || e.key === 'V') {
        setActiveTool('select');
      } else if (e.key === 'b' || e.key === 'B') {
        setActiveTool('brush');
        setInspectorTab('props');
      } else if (e.key === 'p' || e.key === 'P') {
        setActiveTool('pen');
        setInspectorTab('props');
      } else if ((e.key === '+' || e.key === '=') && (activeTool === 'pen' || activeTool === 'penAddAnchor' || activeTool === 'penDeleteAnchor' || activeTool === 'penConvertPoint')) {
        setActiveTool('penAddAnchor');
        setInspectorTab('props');
      } else if (e.key === '-' && (activeTool === 'pen' || activeTool === 'penAddAnchor' || activeTool === 'penDeleteAnchor' || activeTool === 'penConvertPoint')) {
        setActiveTool('penDeleteAnchor');
        setInspectorTab('props');
      } else if (e.key === 't' || e.key === 'T') {
        setActiveTool('text');
        setInspectorTab('text');
      } else if (
        !mod &&
        !e.altKey &&
        !bgRemoveOpen &&
        activeTool === 'brush' &&
        (e.key === '[' || e.key === ']' || e.code === 'BracketLeft' || e.code === 'BracketRight')
      ) {
        e.preventDefault();
        const shrink = e.key === '[' || e.code === 'BracketLeft';
        const step = e.shiftKey ? 10 : 2;
        setBrushSize((prev) => clamp(prev + (shrink ? -step : step), 1, 120));
      } else if (
        e.key === 'Escape' &&
        (pendingStampId || pendingClipart || typoPreview || radialCenterEdit || rainbowStopsEdit)
      ) {
        setPendingStampId(null);
        setPendingClipart(null);
        setTypoPreview(null);
        setRadialCenterEdit(null);
        setRainbowStopsEdit(null);
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && !marquee && selectedIds.length > 0) {
        commitHistory();
        setDoc((prev) => ({ ...prev, layers: prev.layers.filter((l) => !selectedIds.includes(l.id)) }));
        setSelectedIds([]);
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && selectedIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        setDoc((prev) => ({
          ...prev,
          layers: prev.layers.map((l) => {
            if (!selectedIds.includes(l.id) || l.locked) return l;
            if (l.type === 'shape' && (l.props.points || l.props.curveControl)) {
              return {
                ...l,
                x: l.x + dx,
                y: l.y + dy,
                props: {
                  ...l.props,
                  points: l.props.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
                  curveControl: l.props.curveControl
                    ? { x: l.props.curveControl.x + dx, y: l.props.curveControl.y + dy }
                    : undefined,
                },
              };
            }
            return { ...l, x: l.x + dx, y: l.y + dy };
          }),
        }));
        setDirty(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo, handleSaveProject, handleOpenProject, runWithUnsavedCheck, fitZoom, selectedIds, commitHistory, activeTool, marquee, bgRemoveOpen, pendingStampId, pendingClipart, typoPreview, handleDuplicateSelectedLayers, handleGroupSelected, handleCopySelectedLayers, handleCutSelectedLayers, handlePasteLayers, handleSelectAllLayers]);

  const handleUpdateBackground = useCallback(
    (bg: BannerDocument['background'], commit = true) => {
      if (commit) commitHistory();
      setDoc((prev) => ({ ...prev, updatedAt: new Date().toISOString(), background: bg }));
      setDirty(true);
    },
    [commitHistory]
  );

  const handleSaveImageLayer = useCallback(
    async (layerId: string) => {
      const target = doc.layers.find((l) => l.id === layerId);
      if (!target || target.type !== 'image' || !target.props.src) return;
      try {
        const saved = await saveImageDataUrlToDisk(target.name, target.props.src);
        if (saved) {
          notify(tr('이미지를 저장했습니다.', 'Saved image.'));
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : tr('이미지 저장에 실패했습니다.', 'Failed to save image.'));
      }
    },
    [doc.layers, notify, tr]
  );

  const handleSaveImageToLibrary = useCallback(
    async (layerId: string) => {
      const target = doc.layers.find((l) => l.id === layerId);
      if (!target || target.type !== 'image' || !target.props.src) return;
      try {
        await addLibraryImage(target.name, target.props.src);
        notify(tr('이미지 보관함에 저장했습니다.', 'Saved to Image Library.'));
      } catch (err) {
        notify(err instanceof Error ? err.message : tr('이미지 보관함 저장에 실패했습니다.', 'Failed to save to Image Library.'));
      }
    },
    [doc.layers, notify, tr]
  );

  const handleSetAsBackground = useCallback(
    (layerId: string) => {
      const target = doc.layers.find((l) => l.id === layerId);
      if (!target || target.type !== 'image') return;
      commitHistory();
      setDoc((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        background: {
          ...prev.background,
          mode: 'image',
          image: {
            src: target.props.src,
            name: target.name,
            naturalWidth: target.props.naturalWidth,
            naturalHeight: target.props.naturalHeight,
            scale: 1,
            offsetX: 0,
            offsetY: 0,
            rotation: 0,
            flipX: target.props.flipX,
            flipY: target.props.flipY,
            crop: { ...target.props.crop },
            border: { ...target.props.border },
            shadow: { ...target.props.shadow },
            adjustments: JSON.parse(JSON.stringify(target.props.adjustments)),
            photoAdjustments: defaultShapeImageAdjustments(),
            opacity: target.opacity,
            bgColor: '#000000',
            blendMode: target.blendMode,
            origBounds: {
              x: target.x,
              y: target.y,
              width: target.width,
              height: target.height,
              rotation: target.rotation,
            },
          },
        },
        layers: prev.layers.filter((l) => l.id !== layerId),
      }));
      setSelectedIds([]);
      setInspectorTab('props');
      notify(tr('이미지를 배경으로 넣었습니다.', 'Image set as background.'));
    },
    [doc.layers, commitHistory, notify, tr]
  );

  const applyBackgroundImageDataUrl = useCallback(
    (name: string, dataUrl: string) => {
      const finalUrl = dataUrl.startsWith('data:image/svg+xml') ? normalizeSvgDataUrl(dataUrl) : dataUrl;
      const img = new Image();
      img.onload = () => {
        commitHistory();
        setDoc((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          background: {
            ...prev.background,
            mode: 'image',
            image: {
              src: finalUrl,
              name,
              naturalWidth: img.naturalWidth || 2560,
              naturalHeight: img.naturalHeight || 1440,
              scale: 1,
              offsetX: 0,
              offsetY: 0,
              rotation: 0,
              flipX: false,
              flipY: false,
              crop: { x: 0, y: 0, w: 1, h: 1 },
              border: defaultBorder(),
              shadow: defaultShadow(),
              adjustments: defaultAdjustments(),
              photoAdjustments: defaultShapeImageAdjustments(),
              opacity: 1,
              bgColor: '#000000',
              blendMode: 'source-over',
            },
          },
        }));
        setInspectorTab('props');
        notify(tr('배경 이미지를 불러왔습니다.', 'Background image loaded.'));
      };
      img.src = finalUrl;
    },
    [commitHistory, notify, tr]
  );

  const handleImportBackgroundImage = useCallback(async () => {
    if (!isTauri()) {
      bgImageInputRef.current?.click();
      return;
    }
    const paths = await pickImagePaths();
    const first = paths[0];
    if (!first) return;
    try {
      const dataUrl = await readFileAsDataUrl(first);
      const name = first.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || tr('배경 이미지', 'Background Image');
      applyBackgroundImageDataUrl(name, dataUrl);
    } catch (e) {
      notify(tr(`이미지 불러오기 실패: ${String(e)}`, `Failed to import image: ${String(e)}`));
    }
  }, [applyBackgroundImageDataUrl, notify, tr]);

  const handleRemoveFromBackground = useCallback(() => {
    const bgImg = doc.background.image;
    if (!bgImg?.src) return;
    const crop = bgImg.crop ?? { x: 0, y: 0, w: 1, h: 1 };
    const effW = Math.max(1, bgImg.naturalWidth * crop.w);
    const effH = Math.max(1, bgImg.naturalHeight * crop.h);
    const coverScale = Math.max(docWidth / effW, docHeight / effH);
    const scale = Math.max(0.1, bgImg.scale ?? 1);
    const w = bgImg.origBounds ? bgImg.origBounds.width : effW * coverScale * scale;
    const h = bgImg.origBounds ? bgImg.origBounds.height : effH * coverScale * scale;
    const x = bgImg.origBounds ? bgImg.origBounds.x : docWidth / 2 + (bgImg.offsetX ?? 0) - w / 2;
    const y = bgImg.origBounds ? bgImg.origBounds.y : docHeight / 2 + (bgImg.offsetY ?? 0) - h / 2;

    const restoredLayer: CanvasLayer = {
      id: uid(),
      name: bgImg.name || tr('배경 이미지', 'Background Image'),
      type: 'image',
      visible: true,
      locked: false,
      opacity: bgImg.opacity ?? 1,
      blendMode: bgImg.blendMode ?? 'source-over',
      x,
      y,
      width: w,
      height: h,
      rotation: bgImg.origBounds ? bgImg.origBounds.rotation : (bgImg.rotation ?? 0),
      props: {
        src: bgImg.src,
        naturalWidth: bgImg.naturalWidth,
        naturalHeight: bgImg.naturalHeight,
        flipX: bgImg.flipX ?? false,
        flipY: bgImg.flipY ?? false,
        crop: { ...crop },
        border: bgImg.border ? { ...bgImg.border } : defaultBorder(),
        shadow: bgImg.shadow ? { ...bgImg.shadow } : defaultShadow(),
        adjustments: bgImg.adjustments ? JSON.parse(JSON.stringify(bgImg.adjustments)) : defaultAdjustments(),
      },
    };
    commitHistory();
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      background: {
        ...prev.background,
        image: null,
      },
      layers: [restoredLayer, ...prev.layers],
    }));
    setSelectedIds([restoredLayer.id]);
    setActiveTool('select');
    setInspectorTab('props');
    notify(tr('이미지를 배경에서 뺐습니다.', 'Removed image from background.'));
  }, [doc.background.image, commitHistory, notify, tr]);

  const handleDeleteBackground = useCallback(() => {
    if (!doc.background.image?.src) return;
    commitHistory();
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      background: {
        ...prev.background,
        image: null,
      },
    }));
    notify(tr('배경 이미지를 삭제했습니다.', 'Background image deleted.'));
  }, [doc.background.image, commitHistory, notify, tr]);

  const handleDuplicateLayer = useCallback(
    (id: string, offset: Point = { x: 24, y: 24 }): string | null => {
      const src = doc.layers.find((l) => l.id === id);
      if (!src) return null;
      const copy = {
        ...src,
        id: uid(),
        name: `${src.name} ${tr('복사본', 'Copy')}`,
        x: src.x + offset.x,
        y: src.y + offset.y,
        props: JSON.parse(JSON.stringify(src.props)),
      } as CanvasLayer;
      if (copy.type === 'shape' && (offset.x !== 0 || offset.y !== 0)) {
        if (copy.props.points) {
          copy.props.points = copy.props.points.map((p) => ({ x: p.x + offset.x, y: p.y + offset.y }));
        }
        if (copy.props.curveControl) {
          copy.props.curveControl = {
            x: copy.props.curveControl.x + offset.x,
            y: copy.props.curveControl.y + offset.y,
          };
        }
      }
      commitHistory();
      setDoc((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
      setSelectedIds([copy.id]);
      return copy.id;
    },
    [doc.layers, commitHistory, tr]
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      commitHistory();
      setDoc((prev) => ({
        ...prev,
        layers: prev.layers
          .filter((l) => l.id !== id)
          .map((l) => (l.clipMaskId === id ? { ...l, clipMaskId: null } : l)),
      }));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
    },
    [commitHistory]
  );

  const selectedLayer = doc.layers.find((l) => l.id === selectedIds[0]) ?? null;

  const handleChangeMarqueeRadius = useCallback((radius: number) => {
    const r = Math.max(0, Math.min(300, Math.round(radius)));
    setMarqueeRadius(r);
    setMarquee((prev) => (prev && prev.kind === 'rect' ? { ...prev, radius: r } : prev));
  }, []);

  const getMarqueeTargetImage = useCallback(() => {
    if (selectedLayer?.type === 'image') return selectedLayer;
    return [...doc.layers].reverse().find((l) => l.type === 'image' && l.visible) ?? null;
  }, [selectedLayer, doc.layers]);

  const extractMarqueeFromTarget = useCallback(
    (mode: 'copy' | 'duplicateLayer') => {
      if (!marquee) return;
      const target = getMarqueeTargetImage();
      if (!target || target.type !== 'image') {
        notify(tr('마킹 영역을 적용할 이미지 레이어가 없습니다.', 'No image layer available for marquee selection.'));
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const natW = img.naturalWidth || target.props.naturalWidth;
        const natH = img.naturalHeight || target.props.naturalHeight;
        const crop = target.props.crop ?? { x: 0, y: 0, w: 1, h: 1 };
        const srcX = crop.x * natW;
        const srcY = crop.y * natH;
        const srcW = Math.max(1, crop.w * natW);
        const srcH = Math.max(1, crop.h * natH);
        const outW = Math.max(1, Math.round(srcW));
        const outH = Math.max(1, Math.round(srcH));

        const full = document.createElement('canvas');
        full.width = outW;
        full.height = outH;
        const fctx = full.getContext('2d');
        if (!fctx) return;

        const cx = target.x + target.width / 2;
        const cy = target.y + target.height / 2;
        const sx = outW / Math.max(1, target.width);
        const sy = outH / Math.max(1, target.height);

        // Build boolean-combined marquee mask canvas
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = outW;
        maskCanvas.height = outH;
        const mctx = maskCanvas.getContext('2d');
        if (!mctx) return;
        mctx.save();
        mctx.scale(sx, sy);
        mctx.translate(target.width / 2, target.height / 2);
        mctx.rotate((-target.rotation * Math.PI) / 180);
        mctx.translate(-cx, -cy);
        fillMarqueeMask(mctx, marquee);
        mctx.restore();

        fctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
        fctx.globalCompositeOperation = 'destination-in';
        fctx.drawImage(maskCanvas, 0, 0);
        fctx.globalCompositeOperation = 'source-over';

        const b = marqueeBounds(marquee);
        const corners = [
          { x: b.x, y: b.y },
          { x: b.x + b.w, y: b.y },
          { x: b.x + b.w, y: b.y + b.h },
          { x: b.x, y: b.y + b.h },
        ];
        const rad = (-target.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        let minX = outW;
        let minY = outH;
        let maxX = 0;
        let maxY = 0;
        for (const p of corners) {
          const lx = (p.x - cx) * cos - (p.y - cy) * sin + target.width / 2;
          const ly = (p.x - cx) * sin + (p.y - cy) * cos + target.height / 2;
          minX = Math.min(minX, lx * sx);
          minY = Math.min(minY, ly * sy);
          maxX = Math.max(maxX, lx * sx);
          maxY = Math.max(maxY, ly * sy);
        }
        const rx = Math.max(0, Math.floor(minX));
        const ry = Math.max(0, Math.floor(minY));
        const rw = Math.max(1, Math.min(outW - rx, Math.ceil(maxX) - rx));
        const rh = Math.max(1, Math.min(outH - ry, Math.ceil(maxY) - ry));

        const sub = document.createElement('canvas');
        sub.width = rw;
        sub.height = rh;
        const sctx = sub.getContext('2d');
        if (!sctx) return;
        sctx.drawImage(full, rx, ry, rw, rh, 0, 0, rw, rh);

        const dataUrl = sub.toDataURL('image/png');
        const newW = rw / sx;
        const newH = rh / sy;
        const localCenterX = (rx + rw / 2) / sx - target.width / 2;
        const localCenterY = (ry + rh / 2) / sy - target.height / 2;
        const fwdRad = (target.rotation * Math.PI) / 180;
        const docCenterX = cx + localCenterX * Math.cos(fwdRad) - localCenterY * Math.sin(fwdRad);
        const docCenterY = cy + localCenterX * Math.sin(fwdRad) + localCenterY * Math.cos(fwdRad);
        const newX = docCenterX - newW / 2;
        const newY = docCenterY - newH / 2;

        if (mode === 'copy') {
          layerClipboardRef.current = null;
          marqueeClipboardRef.current = {
            src: dataUrl,
            x: newX,
            y: newY,
            width: newW,
            height: newH,
            name: `${target.name} ${tr('마킹', 'Selection')}`,
          };
          sub.toBlob((blob) => {
            if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
              navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(() => undefined);
            }
          }, 'image/png');
          notify(tr('마킹 영역을 복사했습니다. (⌘V 붙여넣기 / ⌘J 새 레이어)', 'Copied marquee area. (⌘V paste / ⌘J new layer)'));
          return;
        }

        const newId = `layer-${uid()}`;
        const newLayer: CanvasLayer = {
          id: newId,
          type: 'image',
          name: `${target.name} ${tr('복제', 'Copy')}`,
          x: newX,
          y: newY,
          width: newW,
          height: newH,
          rotation: target.rotation,
          opacity: target.opacity,
          blendMode: target.blendMode,
          visible: true,
          locked: false,
          props: {
            src: dataUrl,
            naturalWidth: rw,
            naturalHeight: rh,
            crop: { x: 0, y: 0, w: 1, h: 1 },
            flipX: target.props.flipX,
            flipY: target.props.flipY,
            shadow: defaultShadow(),
            border: defaultBorder(),
            adjustments: defaultAdjustments(),
          },
        };
        commitHistory();
        setDoc((prev) => {
          const idx = prev.layers.findIndex((l) => l.id === target.id);
          const next = [...prev.layers];
          if (idx >= 0) next.splice(idx + 1, 0, newLayer);
          else next.push(newLayer);
          return { ...prev, layers: next };
        });
        setSelectedIds([newId]);
        setDirty(true);
        notify(tr('마킹 영역을 새 레이어로 복제했습니다.', 'Duplicated marquee area to a new layer.'));
      };
      img.src = target.props.src;
    },
    [marquee, getMarqueeTargetImage, commitHistory, notify, tr]
  );

  const handleDeleteMarquee = useCallback(() => {
    if (!marquee) return;
    const target = getMarqueeTargetImage();
    if (!target || target.type !== 'image') {
      notify(tr('마킹 영역을 삭제할 이미지 레이어가 없습니다.', 'No image layer available to clear.'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || target.props.naturalWidth;
      const natH = img.naturalHeight || target.props.naturalHeight;
      const crop = target.props.crop ?? { x: 0, y: 0, w: 1, h: 1 };
      const srcX = crop.x * natW;
      const srcY = crop.y * natH;
      const srcW = Math.max(1, crop.w * natW);
      const srcH = Math.max(1, crop.h * natH);
      const outW = Math.max(1, Math.round(srcW));
      const outH = Math.max(1, Math.round(srcH));

      const c = document.createElement('canvas');
      c.width = outW;
      c.height = outH;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

      const cx = target.x + target.width / 2;
      const cy = target.y + target.height / 2;
      const sx = outW / Math.max(1, target.width);
      const sy = outH / Math.max(1, target.height);

      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = outW;
      maskCanvas.height = outH;
      const mctx = maskCanvas.getContext('2d');
      if (!mctx) return;
      mctx.save();
      mctx.scale(sx, sy);
      mctx.translate(target.width / 2, target.height / 2);
      mctx.rotate((-target.rotation * Math.PI) / 180);
      mctx.translate(-cx, -cy);
      fillMarqueeMask(mctx, marquee);
      mctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(maskCanvas, 0, 0);
      ctx.restore();

      const dataUrl = c.toDataURL('image/png');
      commitHistory();
      updateLayer(
        target.id,
        {
          props: {
            ...target.props,
            src: dataUrl,
            naturalWidth: outW,
            naturalHeight: outH,
            crop: { x: 0, y: 0, w: 1, h: 1 },
          },
        },
        true
      );
      notify(tr('마킹 영역을 삭제했습니다.', 'Deleted marquee area from image.'));
    };
    img.src = target.props.src;
  }, [marquee, getMarqueeTargetImage, commitHistory, updateLayer, notify, tr]);

  useEffect(() => {
    const onPaste = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'v') return;
      const clip = marqueeClipboardRef.current;
      if (!clip) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      e.preventDefault();
      const newId = `layer-${uid()}`;
      const newImg = new Image();
      newImg.onload = () => {
        const newLayer: CanvasLayer = {
          id: newId,
          type: 'image',
          name: clip.name,
          x: clip.x + 20,
          y: clip.y + 20,
          width: clip.width,
          height: clip.height,
          rotation: 0,
          opacity: 1,
          blendMode: 'source-over',
          visible: true,
          locked: false,
          props: {
            src: clip.src,
            naturalWidth: newImg.naturalWidth || Math.round(clip.width),
            naturalHeight: newImg.naturalHeight || Math.round(clip.height),
            crop: { x: 0, y: 0, w: 1, h: 1 },
            flipX: false,
            flipY: false,
            shadow: defaultShadow(),
            border: defaultBorder(),
            adjustments: defaultAdjustments(),
          },
        };
        commitHistory();
        setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
        setSelectedIds([newId]);
        setDirty(true);
        notify(tr('복사한 마킹 영역을 붙여넣었습니다.', 'Pasted marquee selection as new layer.'));
      };
      newImg.src = clip.src;
    };
    window.addEventListener('keydown', onPaste);
    return () => window.removeEventListener('keydown', onPaste);
  }, [commitHistory, notify, tr]);

  const handleMoveLayerOrder = useCallback(
    (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => {
      const idx = doc.layers.findIndex((l) => l.id === id);
      if (idx < 0) return;
      const target =
        dir === 'top'
          ? doc.layers.length - 1
          : dir === 'bottom'
            ? 0
            : dir === 'up'
              ? Math.min(doc.layers.length - 1, idx + 1)
              : Math.max(0, idx - 1);
      if (target === idx) return;
      commitHistory();
      setDoc((prev) => {
        const arr = [...prev.layers];
        const curIdx = arr.findIndex((l) => l.id === id);
        if (curIdx < 0) return prev;
        const nextIdx =
          dir === 'top'
            ? arr.length - 1
            : dir === 'bottom'
              ? 0
              : dir === 'up'
                ? Math.min(arr.length - 1, curIdx + 1)
                : Math.max(0, curIdx - 1);
        if (nextIdx === curIdx) return prev;
        const [moved] = arr.splice(curIdx, 1);
        arr.splice(nextIdx, 0, moved);
        return { ...prev, layers: arr };
      });
    },
    [doc.layers, commitHistory]
  );

  menuActionHandlerRef.current = (action: string) => {
    switch (action) {
      case 'menu_settings':
        setSettingsOpen(true);
        break;
      case 'menu_toggle_theme':
        updateSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' });
        break;
      case 'menu_toggle_lang':
        updateSettings({ ...settings, language: lang === 'ko' ? 'en' : 'ko' });
        break;
      case 'menu_new':
        runWithUnsavedCheck(() => {
          setStartStep('hub');
          setStartOpen(true);
        });
        break;
      case 'menu_open':
        runWithUnsavedCheck(() => {
          setStartStep('open');
          setStartOpen(true);
        });
        break;
      case 'menu_save':
        void handleSaveProject(false);
        break;
      case 'menu_save_as':
        void handleSaveProject(true);
        break;
      case 'menu_save_template':
        setStartStep('my-templates');
        setStartOpen(true);
        break;
      case 'menu_export':
        setExportOpen(true);
        break;
      case 'menu_publish':
        setYoutubePublishOpen(true);
        break;
      case 'menu_duplicate':
        if (selectedIds.length > 0) handleDuplicateSelectedLayers();
        break;
      case 'menu_delete':
        if (selectedIds.length > 0) selectedIds.forEach((id) => handleDeleteLayer(id));
        break;
      case 'menu_group':
        handleGroupSelected();
        break;
      case 'menu_ungroup':
        handleUngroupSelected();
        break;
      case 'menu_align_left':
        handleAlignObjects('left');
        break;
      case 'menu_align_center_h':
        handleAlignObjects('centerH');
        break;
      case 'menu_align_right':
        handleAlignObjects('right');
        break;
      case 'menu_align_top':
        handleAlignObjects('top');
        break;
      case 'menu_align_center_v':
        handleAlignObjects('centerV');
        break;
      case 'menu_align_bottom':
        handleAlignObjects('bottom');
        break;
      case 'menu_toggle_safezone':
        setSafeZone((prev) => ({ ...prev, enabled: !prev.enabled }));
        break;
      case 'menu_zoom_in':
        setZoom((z) => clamp(z * 1.15, 0.1, 6));
        break;
      case 'menu_zoom_out':
        setZoom((z) => clamp(z / 1.15, 0.1, 6));
        break;
      case 'menu_zoom_fit':
        fitZoom();
        break;
      case 'menu_zoom_100':
        setZoom(1);
        setPan({ x: 0, y: 0 });
        break;
      case 'menu_preview':
        setPreviewOpen(true);
        break;
      case 'menu_fullscreen':
        setFullscreenOpen(true);
        break;
      default:
        break;
    }
  };

  return (
    <I18nProvider lang={lang} onChangeLang={(next) => updateSettings({ ...settings, language: next })}>
      <div className="app-shell">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*,.svg,.eps,.ai"
        multiple
        hidden
        onChange={(e) => {
          handleImageFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/*,.svg,.eps,.ai"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void readDroppedImageToDataUrl(file)
              .then((dataUrl) => {
                if (dataUrl) {
                  applyBackgroundImageDataUrl(file.name.replace(/\.[^.]+$/, ''), dataUrl);
                }
              })
              .catch((err) => {
                notify(tr(`이미지 불러오기 실패: ${String(err)}`, `Failed to import image: ${String(err)}`));
              });
          }
          e.target.value = '';
        }}
      />

      {platformInfo.os === 'windows' && (
        <WindowsTitleBar
          docName={doc.name}
          dirty={dirty}
          canUndo={history.length > 0}
          canRedo={future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onOpenSponsor={() => setSponsorOpen(true)}
          onOpenUserGuide={() => {
            if (isTauri()) {
              import('@tauri-apps/api/core')
                .then(({ invoke }) => invoke('open_user_guide'))
                .catch(() => {});
            } else {
              window.open('?view=guide', '_blank', 'width=1140,height=780');
            }
          }}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onQuitApp={() => setQuitConfirmOpen(true)}
        />
      )}

      <TopToolbar
        docName={doc.name}
        docWidth={docWidth}
        docHeight={docHeight}
        isProfile={isProfile}
        dirty={dirty}
        theme={settings.theme}
        zoom={zoom}
        canUndo={history.length > 0}
        canRedo={future.length > 0}
        selectedCount={selectedIds.length}
        onAlignObjects={handleAlignObjects}
        safeZone={safeZone}
        onChangeSafeZone={setSafeZone}
        onNew={() => runWithUnsavedCheck(() => { setStartStep('hub'); setStartOpen(true); })}
        onOpen={() => runWithUnsavedCheck(() => { setStartStep('open'); setStartOpen(true); })}
        onSave={() => { void handleSaveProject(false); }}
        onSaveAs={() => { void handleSaveProject(true); }}
        onSaveAsTemplate={() => {
          setStartStep('my-templates');
          setStartOpen(true);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomIn={() => setZoom((z) => clamp(z * 1.15, 0.1, 6))}
        onZoomOut={() => setZoom((z) => clamp(z / 1.15, 0.1, 6))}
        onZoomFit={() => fitZoom()}
        onZoom100={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
        onOpenPreview={() => setPreviewOpen(true)}
        onOpenFullscreen={() => setFullscreenOpen(true)}
        onToggleTheme={() => updateSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenYouTubePublish={() => setYoutubePublishOpen(true)}
        onOpenSponsor={() => setSponsorOpen(true)}
        onQuitApp={() => {
          if (dirtyRef.current) {
            runWithUnsavedCheck(async () => {
              dirtyRef.current = false;
              if (isTauri()) {
                try {
                  const { invoke } = await import('@tauri-apps/api/core');
                  await invoke('exit_app');
                } catch {
                  const { getCurrentWindow } = await import('@tauri-apps/api/window');
                  await getCurrentWindow().destroy();
                }
              } else {
                window.close();
              }
            });
          } else {
            setQuitConfirmOpen(true);
          }
        }}
      />

      <div className="workspace-row">
        <LeftToolRail
          activeTool={activeTool}
          aiImageSettings={settings.aiImage}
          onOpenImageLibrary={() => {
            setImageLibraryMode('layer');
            setSampleBgOpen(true);
          }}
          onInsertGeneratedImage={(dataUrl, prompt, usedPrompt) => {
            const label = prompt.length > 22 ? `${prompt.slice(0, 22)}...` : prompt;
            insertImageDataUrl(`AI: ${label}`, dataUrl, true);
            const hint = usedPrompt && usedPrompt !== prompt ? ` (${usedPrompt})` : '';
            notify(tr(`AI 생성 이미지를 캔버스에 추가했습니다.${hint}`, `Added AI generated image to canvas.${hint}`));
          }}
          onOpenAiSettings={() => {
            setSettingsInitialTab('ai');
            setSettingsOpen(true);
          }}
          onNotify={notify}
          onSelectTool={(tool) => {
            setPendingClipart(null);
            setActiveTool(tool);
            if (tool === 'text') {
              setInspectorTab('text');
            } else if (
              tool === 'rectangle' ||
              tool === 'ellipse' ||
              tool === 'triangle' ||
              tool === 'star' ||
              tool === 'line' ||
              tool === 'polyline' ||
              tool === 'arrow' ||
              tool === 'curvedArrow' ||
              tool === 'marqueeRect' ||
              tool === 'marqueeEllipse' ||
              tool === 'lasso' ||
              tool === 'polygonalLasso' ||
              tool === 'pen' ||
              tool === 'penAddAnchor' ||
              tool === 'penDeleteAnchor' ||
              tool === 'penConvertPoint' ||
              tool === 'crop' ||
              tool === 'brush'
            ) {
              setInspectorTab('props');
            }
          }}
          onInsertImage={handleInsertImageClick}
          onOpenClipart={() => {
            setActiveTool('clipart');
            setClipartModalOpen(true);
          }}
        />

        <CanvasViewport
          doc={doc}
          zoom={zoom}
          pan={pan}
          activeTool={activeTool}
          brushColor={brushColor}
          brushSize={brushSize}
          brushStyle={brushStyle}
          brushSoftness={brushSoftness}
          selectedIds={selectedIds}
          safeZone={safeZone}
          theme={settings.theme}
          onChangeZoomPan={(z, p) => { setZoom(z); setPan(p); }}
          onSelect={(ids) => {
            setSelectedIds(ids);
            if (ids.length === 0) {
              setInspectorTab('layers');
              return;
            }
            const first = doc.layers.find((l) => l.id === ids[0]);
            if (first?.type === 'text') setInspectorTab('text');
            else if (first && (first.type === 'shape' || first.type === 'image' || first.type === 'clipart')) {
              setInspectorTab('props');
            }
          }}
          onUpdateLayer={updateLayer}
          onUpdateLayers={updateLayers}
          onCommitHistory={commitHistory}
          onCreateShape={handleCreateShape}
          onCreateTextAt={handleCreateTextAt}
          onDropImageFiles={handleImageFiles}
          onInsertImage={handleInsertImageClick}
          onCursorMove={handleCursorMove}
          viewportSizeRef={viewportSizeRef}
          onSetAsBackground={handleSetAsBackground}
          onRemoveFromBackground={handleRemoveFromBackground}
          onSaveImageLayer={handleSaveImageLayer}
          onSaveImageToLibrary={handleSaveImageToLibrary}
          onOpenVectorEdit={(id) => setVectorEditLayerId(id)}
          onDecomposeSvg={handleDecomposeSvg}
          onUpdateBackground={handleUpdateBackground}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
          onMoveLayerOrder={handleMoveLayerOrder}
          onGroupSelected={handleGroupSelected}
          onUngroupSelected={handleUngroupSelected}
          onSetClippingMask={handleSetClippingMask}
          onReleaseClippingMask={handleReleaseClippingMask}
          typoPreviewLayers={typoPreview?.layers ?? null}
          onConfirmTypoPreview={handleConfirmTypoPreview}
          onCancelTypoPreview={() => setTypoPreview(null)}
          radialCenterEdit={radialCenterEdit}
          rainbowStopsEdit={rainbowStopsEdit}
          onRequestShapeCreateModal={(kind, pt) => setShapeCreateModal({ kind, pt })}
          marquee={marquee}
          onChangeMarquee={setMarquee}
          marqueeRadius={marqueeRadius}
          onCopyMarquee={() => extractMarqueeFromTarget('copy')}
          onDeleteMarquee={handleDeleteMarquee}
          onDuplicateMarqueeToLayer={() => extractMarqueeFromTarget('duplicateLayer')}
          arrowDefaults={arrowDefaults}
          pendingStampId={pendingStampId}
          pendingClipart={pendingClipart}
          onPlaceClipart={handleInsertClipart}
          onPlaceArrowStamp={(stampId, pt) => {
            const size = 180;
            const newLayer: CanvasLayer = {
              id: uid(),
              name: tr('화살표 도장', 'Arrow Stamp'),
              type: 'shape',
              visible: true,
              locked: false,
              opacity: 1,
              blendMode: 'source-over',
              x: Math.round(pt.x - size / 2),
              y: Math.round(pt.y - size / 2),
              width: size,
              height: size,
              rotation: 0,
              props: {
                kind: 'arrowStamp',
                fillEnabled: false,
                fillColor: 'transparent',
                strokeColor: defaultObjectColor,
                strokeWidth: 2.2,
                dashed: false,
                cornerRadius: 0,
                arrowStart: 'butt',
                arrowEnd: 'none',
                stampIcon: stampId,
                stampBgEnabled: false,
                stampBgColor: defaultInverseColor,
                stampBgShape: 'circle',
                shadow: defaultShadow(),
              },
            };
            commitHistory();
            setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
            setSelectedIds([newLayer.id]);
            setInspectorTab('props');
            setPendingStampId(null);
            notify(tr('화살표 도장을 배치했습니다.', 'Placed arrow stamp.'));
          }}
          onApplyPathCutout={(points, closed = false) => {
            if (points.length < 2) return;
            const target = selectedLayer?.type === 'image' ? selectedLayer : null;
            if (target && points.length >= 3) {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => {
                const natW = img.naturalWidth || target.props.naturalWidth;
                const natH = img.naturalHeight || target.props.naturalHeight;
                const crop = target.props.crop ?? { x: 0, y: 0, w: 1, h: 1 };
                const srcX = crop.x * natW;
                const srcY = crop.y * natH;
                const srcW = Math.max(1, crop.w * natW);
                const srcH = Math.max(1, crop.h * natH);

                // Convert doc points into target layer's local space (unrotated)
                const cx = target.x + target.width / 2;
                const cy = target.y + target.height / 2;
                const rad = (-target.rotation * Math.PI) / 180;
                const cos = Math.cos(rad);
                const sin = Math.sin(rad);
                const localPts = points.map((p) => {
                  const dx = p.x - cx;
                  const dy = p.y - cy;
                  const lx = dx * cos - dy * sin + target.width / 2;
                  const ly = dx * sin + dy * cos + target.height / 2;
                  return { x: lx, y: ly };
                });

                // Render cutout at full cropped pixel resolution
                const outW = Math.max(1, Math.round(srcW));
                const outH = Math.max(1, Math.round(srcH));
                const c = document.createElement('canvas');
                c.width = outW;
                c.height = outH;
                const ctx = c.getContext('2d');
                if (!ctx) return;
                const sx = outW / Math.max(1, target.width);
                const sy = outH / Math.max(1, target.height);

                ctx.save();
                ctx.beginPath();
                localPts.forEach((p, idx) => {
                  const px = p.x * sx;
                  const py = p.y * sy;
                  if (idx === 0) ctx.moveTo(px, py);
                  else ctx.lineTo(px, py);
                });
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
                ctx.restore();

                const dataUrl = c.toDataURL('image/png');
                commitHistory();
                updateLayer(
                  target.id,
                  {
                    props: {
                      ...target.props,
                      src: dataUrl,
                      naturalWidth: outW,
                      naturalHeight: outH,
                      crop: { x: 0, y: 0, w: 1, h: 1 },
                    },
                  },
                  true
                );
                notify(tr('선택 영역으로 이미지를 잘라냈습니다.', 'Image clipped to path.'));
              };
              img.src = target.props.src;
            } else {
              // No image selected: keep open line unless path was explicitly closed
              handleCreateShape('polyline', points[0], points[points.length - 1], closed ? [...points, points[0]] : points);
            }
          }}
        />

        <RightInspector
          tab={inspectorTab}
          onChangeTab={setInspectorTab}
          doc={doc}
          activeTool={activeTool}
          brushColor={brushColor}
          brushSize={brushSize}
          brushSoftness={brushSoftness}
          brushStyle={brushStyle}
          onChangeBrush={(patch) => {
            if (patch.color !== undefined) setBrushColor(patch.color);
            if (patch.size !== undefined) setBrushSize(patch.size);
            if (patch.softness !== undefined) setBrushSoftness(patch.softness);
            if (patch.style !== undefined) setBrushStyle(patch.style);
          }}
          arrowDefaults={arrowDefaults}
          onChangeArrowDefaults={(patch) => setArrowDefaults((prev) => ({ ...prev, ...patch }))}
          textDefaults={textDefaults}
          textDefaultPresetId={textDefaultPresetId}
          onChangeTextDefaults={(patch, presetId) => {
            setTextDefaults((prev) => ({ ...prev, ...patch }));
            if (presetId !== undefined) setTextDefaultPresetId(presetId);
          }}
          pendingStampId={pendingStampId}
          onSelectPendingStamp={(stampId) => {
            const next = pendingStampId === stampId ? null : stampId;
            setPendingStampId(next);
            setPendingClipart(null);
            if (next) {
              setSelectedIds([]);
              if (activeTool !== 'arrow' && activeTool !== 'curvedArrow') {
                setActiveTool('arrow');
              }
              setInspectorTab('props');
              notify(tr('캔버스를 클릭해 화살표 도장을 배치하세요 (Esc: 취소)', 'Click on canvas to place the arrow stamp (Esc: cancel)'));
            }
          }}
          selectedIds={selectedIds}
          favoriteColors={settings.favoriteColors}
          userTextPresets={settings.textPresets}
          onAddFavoriteColor={(c) => {
            if (!settings.favoriteColors.some((f) => colorsApproxEqual(f, c))) {
              updateSettings({ ...settings, favoriteColors: [...settings.favoriteColors, c] });
            }
          }}
          onRemoveFavoriteColor={(c) => {
            updateSettings({
              ...settings,
              favoriteColors: settings.favoriteColors.filter((f) => !colorsApproxEqual(f, c)),
            });
          }}
          onUpdateBackground={handleUpdateBackground}
          onImportBackgroundImage={handleImportBackgroundImage}
          onOpenSampleBg={() => {
            setImageLibraryMode('background');
            setSampleBgOpen(true);
          }}
          onSetAsBackground={handleSetAsBackground}
          onRemoveFromBackground={handleRemoveFromBackground}
          onDeleteBackground={handleDeleteBackground}
          onSelectLayers={setSelectedIds}
          onUpdateLayer={updateLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
          onGroupSelected={handleGroupSelected}
          onUngroupSelected={handleUngroupSelected}
          onSetClippingMask={handleSetClippingMask}
          onReleaseClippingMask={handleReleaseClippingMask}
          onMoveLayerOrder={handleMoveLayerOrder}
          onReorderLayers={(fromId, toId) => {
            commitHistory();
            setDoc((prev) => {
              const arr = [...prev.layers];
              const fromIdx = arr.findIndex((l) => l.id === fromId);
              const toIdx = arr.findIndex((l) => l.id === toId);
              if (fromIdx < 0 || toIdx < 0) return prev;
              const [moved] = arr.splice(fromIdx, 1);
              arr.splice(toIdx, 0, moved);
              return { ...prev, layers: arr };
            });
          }}
          onAlignLayers={(mode) => {
            commitHistory();
            setDoc((prev) => ({
              ...prev,
              layers: prev.layers.map((l) => {
                if (!selectedIds.includes(l.id) || l.locked) return l;
                if (mode === 'left') return { ...l, x: 507 };
                if (mode === 'centerX') return { ...l, x: (docWidth - l.width) / 2 };
                if (mode === 'right') return { ...l, x: 2053 - l.width };
                if (mode === 'top') return { ...l, y: 508.5 };
                if (mode === 'centerY') return { ...l, y: (docHeight - l.height) / 2 };
                return { ...l, y: 931.5 - l.height };
              }),
            }));
          }}
          embeddedFonts={embeddedFonts}
          onPreviewFont={(family, displayName, source) => {
            if (!selectedLayer || selectedLayer.type !== 'text') return;
            if (!fontBackupRef.current || fontBackupRef.current.layerId !== selectedLayer.id) {
              fontBackupRef.current = {
                layerId: selectedLayer.id,
                fontFamily: selectedLayer.props.style.fontFamily,
                fontDisplayName: selectedLayer.props.style.fontDisplayName,
                fontSource: selectedLayer.props.style.fontSource,
                fontWeight: selectedLayer.props.style.fontWeight,
              };
            }
            const backup = fontBackupRef.current;
            const supported = getFontSupportedWeights(family, embeddedFonts);
            const nextWeight =
              backup && backup.fontFamily === family && supported.includes(backup.fontWeight)
                ? backup.fontWeight
                : getDefaultWeightForFont(family, embeddedFonts);
            setDoc((prev) => ({
              ...prev,
              layers: prev.layers.map((l) =>
                l.id === selectedLayer.id && l.type === 'text'
                  ? {
                      ...l,
                      props: {
                        ...l.props,
                        style: {
                          ...l.props.style,
                          fontFamily: family,
                          fontDisplayName: displayName,
                          fontSource: source,
                          fontWeight: nextWeight,
                        },
                      },
                    }
                  : l
              ),
            }));
          }}
          onCommitFont={(family, displayName, source) => {
            if (!selectedLayer || selectedLayer.type !== 'text') {
              if (activeTool === 'text') {
                setTextDefaults((prev) => {
                  const supported = getFontSupportedWeights(family, embeddedFonts);
                  const nextWeight =
                    prev.fontFamily === family && supported.includes(prev.fontWeight)
                      ? prev.fontWeight
                      : getDefaultWeightForFont(family, embeddedFonts);
                  return {
                    ...prev,
                    fontFamily: family,
                    fontDisplayName: displayName,
                    fontSource: source,
                    fontWeight: nextWeight,
                  };
                });
              }
              return;
            }
            const backup = fontBackupRef.current;
            fontBackupRef.current = null;
            const prevFamily =
              backup && backup.layerId === selectedLayer.id ? backup.fontFamily : selectedLayer.props.style.fontFamily;
            const prevWeight =
              backup && backup.layerId === selectedLayer.id ? backup.fontWeight : selectedLayer.props.style.fontWeight;
            const supported = getFontSupportedWeights(family, embeddedFonts);
            const nextWeight =
              prevFamily === family && supported.includes(prevWeight)
                ? prevWeight
                : getDefaultWeightForFont(family, embeddedFonts);
            setHistory((prev) => [
              ...prev.slice(-(MAX_HISTORY - 1)),
              backup && backup.layerId === selectedLayer.id
                ? {
                    ...doc,
                    layers: doc.layers.map((l) =>
                      l.id === backup.layerId && l.type === 'text'
                        ? {
                            ...l,
                            props: {
                              ...l.props,
                              style: {
                                ...l.props.style,
                                fontFamily: backup.fontFamily,
                                fontDisplayName: backup.fontDisplayName,
                                fontSource: backup.fontSource,
                                fontWeight: backup.fontWeight,
                              },
                            },
                          }
                        : l
                    ),
                  }
                : doc,
            ]);
            setFuture([]);
            setDirty(true);
            setDoc((prev) => ({
              ...prev,
              updatedAt: new Date().toISOString(),
              layers: prev.layers.map((l) =>
                l.id === selectedLayer.id && l.type === 'text'
                  ? {
                      ...l,
                      props: {
                        ...l.props,
                        style: {
                          ...l.props.style,
                          fontFamily: family,
                          fontDisplayName: displayName,
                          fontSource: source,
                          fontWeight: nextWeight,
                        },
                      },
                    }
                  : l
              ),
            }));
          }}
          onCancelFontPreview={() => {
            const backup = fontBackupRef.current;
            fontBackupRef.current = null;
            if (!backup) return;
            setDoc((prev) => ({
              ...prev,
              layers: prev.layers.map((l) =>
                l.id === backup.layerId && l.type === 'text'
                  ? {
                      ...l,
                      props: {
                        ...l.props,
                        style: {
                          ...l.props.style,
                          fontFamily: backup.fontFamily,
                          fontDisplayName: backup.fontDisplayName,
                          fontSource: backup.fontSource,
                          fontWeight: backup.fontWeight,
                        },
                      },
                    }
                  : l
              ),
            }));
          }}
          onDownloadGoogleFont={async (family) => {
            const res = await downloadGoogleFont(family);
            if (isTauri() && res.path) {
              await loadFontByPath(family, res.path, true, res.supportedWeights, res.isVariable);
              listEmbeddedFonts()
                .then((cats) => {
                  setEmbeddedFonts(cats);
                  registerEmbeddedFontCatalog(cats);
                })
                .catch(() => {});
            } else {
              try {
                await document.fonts.load(`700 48px "${family}"`);
              } catch {
                // ignore
              }
            }
            notify(tr(`글꼴 적용됨: ${family}`, `Font applied: ${family}`));
          }}
          onDeleteGoogleFont={async (family) => {
            await deleteGoogleFont(family);
            unloadFont(family);
            if (fontBackupRef.current?.fontFamily === family) {
              fontBackupRef.current = null;
            }
            setDoc((prev) => {
              const hasMatch = prev.layers.some((l) => l.type === 'text' && l.props.style.fontFamily === family);
              if (!hasMatch) return prev;
              const fallbackWeight = getDefaultWeightForFont('Noto Sans KR', embeddedFonts);
              return {
                ...prev,
                updatedAt: new Date().toISOString(),
                layers: prev.layers.map((l) =>
                  l.type === 'text' && l.props.style.fontFamily === family
                    ? {
                        ...l,
                        props: {
                          ...l.props,
                          style: {
                            ...l.props.style,
                            fontFamily: 'Noto Sans KR',
                            fontDisplayName: 'Noto Sans KR',
                            fontSource: 'system',
                            fontWeight: fallbackWeight,
                          },
                        },
                      }
                    : l
                ),
              };
            });
            const cats = await listEmbeddedFonts();
            setEmbeddedFonts(cats);
            registerEmbeddedFontCatalog(cats);
            notify(tr(`글꼴 삭제됨: ${family}`, `Font deleted: ${family}`));
          }}
          onOpenBgRemove={() => setBgRemoveOpen(true)}
          onOpenShapeImage={() => setShapeImageOpen(true)}
          onOpenVectorEdit={(id) => setVectorEditLayerId(id)}
          onDecomposeSvg={handleDecomposeSvg}
          onInsertTypographyPreset={handlePreviewTypographyPreset}
          activeTypoPreviewId={typoPreview?.presetId ?? null}
          radialCenterEdit={radialCenterEdit}
          onToggleRadialCenter={(layerId, target) => {
            setRainbowStopsEdit(null);
            setRadialCenterEdit((prev) =>
              prev && prev.layerId === layerId && prev.target === target ? null : { layerId, target }
            );
          }}
          rainbowStopsEdit={rainbowStopsEdit}
          onToggleRainbowStops={(layerId, target) => {
            setRadialCenterEdit(null);
            setRainbowStopsEdit((prev) =>
              prev && prev.layerId === layerId && prev.target === target ? null : { layerId, target }
            );
          }}
          onActivateRainbowStops={(layerId, target) => {
            setRadialCenterEdit(null);
            setRainbowStopsEdit({ layerId, target });
          }}
          onInsertArrowStamp={(stampId) => {
            const size = 180;
            const newLayer: CanvasLayer = {
              id: uid(),
              name: tr('화살표 도장', 'Arrow Stamp'),
              type: 'shape',
              visible: true,
              locked: false,
              opacity: 1,
              blendMode: 'source-over',
              x: Math.round((docWidth - size) / 2),
              y: Math.round((docHeight - size) / 2),
              width: size,
              height: size,
              rotation: 0,
              props: {
                kind: 'arrowStamp',
                fillEnabled: false,
                fillColor: 'transparent',
                strokeColor: defaultObjectColor,
                strokeWidth: 2.2,
                dashed: false,
                cornerRadius: 0,
                arrowStart: 'butt',
                arrowEnd: 'none',
                stampIcon: stampId,
                stampBgEnabled: false,
                stampBgColor: defaultInverseColor,
                stampBgShape: 'circle',
                shadow: defaultShadow(),
              },
            };
            commitHistory();
            setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
            notify(tr('화살표 도장을 추가했습니다.', 'Added arrow stamp.'));
          }}
          onAddLayer={(kind) => {
            if (kind === 'image') handleInsertImageClick();
            else if (kind === 'text') handleCreateTextAt({ x: docWidth / 2, y: docHeight / 2 });
            else if (kind === 'shape') handleCreateShape('rectangle', { x: 1080, y: 620 }, { x: 1480, y: 820 });
            else if (kind === 'brush') {
              setActiveTool('brush');
              setInspectorTab('props');
              notify(tr('붓 그리기 모드로 전환되었습니다. 캔버스 위를 드래그하세요.', 'Switched to brush mode. Drag on the canvas to draw.'));
            }
          }}
          onSaveTextPreset={(name, style) => {
            const preset: TextPreset = { id: `user-${uid()}`, name, isBuiltin: false, style };
            updateSettings({ ...settings, textPresets: [...settings.textPresets, preset] });
            notify(tr(`프리셋 등록됨: ${name}`, `Preset saved: ${name}`));
          }}
          onDeleteTextPreset={(id) => {
            updateSettings({ ...settings, textPresets: settings.textPresets.filter((p) => p.id !== id) });
          }}
          marqueeRadius={marqueeRadius}
          onChangeMarqueeRadius={handleChangeMarqueeRadius}
          hasMarquee={Boolean(marquee)}
          marqueeKind={marquee?.kind ?? null}
          onCopyMarquee={() => extractMarqueeFromTarget('copy')}
          onDeleteMarquee={handleDeleteMarquee}
          onDuplicateMarqueeToLayer={() => extractMarqueeFromTarget('duplicateLayer')}
          onClearMarquee={() => setMarquee(null)}
        />
      </div>

      <footer className="status-bar">
        <div style={{ display: 'flex', gap: 14 }}>
          <span>{tr('캔버스', 'Canvas')}: 2560 × 1440 px</span>
          <span ref={cursorTextRef} style={{ fontFamily: 'var(--font-mono)' }}>
            X: 0 · Y: 0
          </span>
          <span>{tr('레이어', 'Layers')}: {doc.layers.length}</span>
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          <span>{tr('안전영역', 'Safe Zones')}: {safeZone.enabled ? tr('표시 중', 'On') : tr('숨김', 'Off')}</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>{tr('배율', 'Zoom')}: {Math.round(zoom * 100)}%</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>{tr('창', 'Window')}: {winSize.w}×{winSize.h}</span>
          <span>{selectedLayer ? `${tr('선택', 'Selected')}: ${selectedLayer.name}` : tr('선택 없음', 'None')}</span>
        </div>
      </footer>

      {/* Modals */}
      {vectorEditLayerId && (() => {
        const target = doc.layers.find((l) => l.id === vectorEditLayerId);
        if (!target || (target.type !== 'image' && target.type !== 'clipart') || !isSvgDataUrl(target.props.src)) {
          return null;
        }
        return (
          <VectorEditModal
            open
            layerName={target.name}
            svgSrc={target.props.src}
            favoriteColors={settings.favoriteColors}
            onAddFavoriteColor={(c) => {
              if (!settings.favoriteColors.includes(c)) {
                updateSettings({ ...settings, favoriteColors: [...settings.favoriteColors, c] });
              }
            }}
            onRemoveFavoriteColor={(c) => {
              updateSettings({ ...settings, favoriteColors: settings.favoriteColors.filter((x) => x !== c) });
            }}
            onApply={(newSvgDataUrl) => {
              commitHistory();
              clearAdjustedCache(target.id);
              const patch =
                target.type === 'image'
                  ? { props: { ...target.props, src: newSvgDataUrl } }
                  : { props: { ...target.props, src: newSvgDataUrl } };
              updateLayer(target.id, patch, true);
              setVectorEditLayerId(null);
              notify(tr('벡터 편집 내용을 적용했습니다.', 'Applied vector edits.'));
            }}
            onClose={() => setVectorEditLayerId(null)}
          />
        );
      })()}
      {fontModalOpen && selectedLayer?.type === 'text' && (
        <FontPickerModal
          embeddedCategories={embeddedFonts}
          currentFamily={selectedLayer.props.style.fontFamily}
          onSelectFont={(family, displayName, source) => {
            const supported = getFontSupportedWeights(family, embeddedFonts);
            const nextWeight =
              selectedLayer.props.style.fontFamily === family &&
              supported.includes(selectedLayer.props.style.fontWeight)
                ? selectedLayer.props.style.fontWeight
                : getDefaultWeightForFont(family, embeddedFonts);
            updateLayer(
              selectedLayer.id,
              {
                props: {
                  ...selectedLayer.props,
                  style: {
                    ...selectedLayer.props.style,
                    fontFamily: family,
                    fontDisplayName: displayName,
                    fontSource: source,
                    fontWeight: nextWeight,
                  },
                },
              },
              true
            );
          }}
          onDownloadGoogleFont={async (family) => {
            const res = await downloadGoogleFont(family);
            if (isTauri() && res.path) {
              await loadFontByPath(family, res.path, true, res.supportedWeights, res.isVariable);
              listEmbeddedFonts()
                .then((cats) => {
                  setEmbeddedFonts(cats);
                  registerEmbeddedFontCatalog(cats);
                })
                .catch(() => {});
            } else {
              try {
                await document.fonts.load(`700 48px "${family}"`);
              } catch {
                // ignore
              }
            }
            notify(tr(`글꼴 적용됨: ${family}`, `Font applied: ${family}`));
          }}
          onClose={() => setFontModalOpen(false)}
        />
      )}

      {clipartModalOpen && (
        <ClipartModal
          customItems={customClipart}
          onInsert={(item) => {
            setPendingStampId(null);
            setSelectedIds([]);
            setPendingClipart(item);
            notify(tr('캔버스를 클릭해 클립아트를 배치하세요 (Esc: 취소)', 'Click on canvas to place the clipart (Esc: cancel)'));
          }}
          onAddCustom={async (name, format, dataUrl) => {
            const item = await addCustomClipart(name, format, dataUrl);
            setCustomClipart((prev) => [item, ...prev]);
            notify(tr(`클립아트 등록됨: ${name}`, `Clipart added: ${name}`));
          }}
          onDeleteCustom={async (id) => {
            await deleteCustomClipart(id);
            setCustomClipart((prev) => prev.filter((c) => c.id !== id));
          }}
          onClose={() => setClipartModalOpen(false)}
        />
      )}

      {bgRemoveOpen && selectedLayer?.type === 'image' && (
        <BgRemoveModal
          imageSrc={selectedLayer.props.src}
          canvasBg={doc.background}
          onApply={(newDataUrl, mode) => {
            if (mode === 'replace') {
              const targetId = selectedLayer.id;
              const targetProps = selectedLayer.props;
              const oldCx = selectedLayer.x + selectedLayer.width / 2;
              const oldCy = selectedLayer.y + selectedLayer.height / 2;
              const oldW = selectedLayer.width;
              const oldH = selectedLayer.height;
              const img = new Image();
              img.onload = () => {
                const nw = img.naturalWidth || targetProps.naturalWidth || oldW;
                const nh = img.naturalHeight || targetProps.naturalHeight || oldH;
                const fitScale = Math.min(oldW / Math.max(1, nw), oldH / Math.max(1, nh));
                const nextW = Math.max(20, Math.round(nw * fitScale));
                const nextH = Math.max(20, Math.round(nh * fitScale));
                updateLayer(
                  targetId,
                  {
                    x: Math.round(oldCx - nextW / 2),
                    y: Math.round(oldCy - nextH / 2),
                    width: nextW,
                    height: nextH,
                    props: {
                      ...targetProps,
                      src: newDataUrl,
                      naturalWidth: nw,
                      naturalHeight: nh,
                      crop: { x: 0, y: 0, w: 1, h: 1 },
                    },
                  },
                  true
                );
              };
              img.src = newDataUrl;
              notify(tr('배경 제거 적용됨', 'Background removal applied'));
            } else {
              insertImageDataUrl(`${selectedLayer.name} (${tr('배경제거', 'Cutout')})`, newDataUrl);
              notify(tr('배경 제거된 새 레이어가 추가되었습니다.', 'Added cutout as a new layer.'));
            }
          }}
          onClose={() => setBgRemoveOpen(false)}
          onOpenSettings={() => {
            setBgRemoveOpen(false);
            setSettingsOpen(true);
          }}
        />
      )}

      {shapeImageOpen &&
        selectedLayer?.type === 'shape' &&
        (selectedLayer.props.kind === 'rectangle' || selectedLayer.props.kind === 'ellipse') && (
          <ShapeImageMaskModal
            layer={selectedLayer}
            onApply={(imageFill) => {
              updateLayer(
                selectedLayer.id,
                { props: { ...selectedLayer.props, imageFill } },
                true
              );
              notify(
                imageFill
                  ? tr('도형 안에 사진 마스크가 적용되었습니다.', 'Photo mask applied to shape.')
                  : tr('도형 사진 마스크가 제거되었습니다.', 'Photo mask removed from shape.')
              );
            }}
            onClose={() => setShapeImageOpen(false)}
          />
        )}

      {exportOpen && (
        <ExportModal
          doc={doc}
          defaultFormat={settings.defaultExportFormat}
          defaultQuality={settings.defaultJpgQuality}
          onClose={() => setExportOpen(false)}
          onNotify={notify}
        />
      )}

      {youtubePublishOpen && (
        <YouTubePublishModal
          doc={doc}
          defaultFormat={settings.defaultExportFormat}
          defaultQuality={settings.defaultJpgQuality}
          onClose={() => setYoutubePublishOpen(false)}
          onNotify={notify}
        />
      )}

      {saveTemplateOpen && (
        <SaveTemplateModal
          doc={doc}
          onSaved={(item) => {
            setCustomTemplates((prev) => [item, ...prev.filter((t) => t.id !== item.id)]);
            notify(tr(`'${item.name}'이(가) 내 템플릿에 추가되었습니다.`, `'${item.name}' added to My Templates.`));
          }}
          onClose={() => setSaveTemplateOpen(false)}
        />
      )}

      {startOpen && (
        <StartModal
          initialStep={startStep}
          recentProjects={settings.recentProjects}
          customTemplates={customTemplates}
          defaultCanvasColor={settings.defaultCanvasColor ?? '#FFFFFF'}
          onDeleteCustomTemplate={async (id) => {
            try {
              await deleteCustomTemplate(id);
              setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
              notify(tr('내 템플릿을 삭제했습니다.', 'Deleted custom template.'));
            } catch (e) {
              notify(e instanceof Error ? e.message : String(e));
            }
          }}
          onOpenSaveTemplate={() => setSaveTemplateOpen(true)}
          onCreateDoc={(newDoc) => {
            docSizeRef.current = { w: newDoc.width || CANVAS_WIDTH, h: newDoc.height || CANVAS_HEIGHT };
            setDoc(newDoc);
            setProjectPath(null);
            setSelectedIds([]);
            setHistory([]);
            setFuture([]);
            setDirty(false);
            setTimeout(() => fitZoom(newDoc.width, newDoc.height), 60);
            notify(tr(`새 프로젝트 생성: ${newDoc.name}`, `New project created: ${newDoc.name}`));
          }}
          onOpenFile={handleOpenProject}
          onOpenRecent={handleOpenProjectPath}
          onRenameRecent={handleRenameRecentProject}
          onDeleteRecent={handleDeleteRecentProjects}
          onClose={() => setStartOpen(false)}
          onQuit={() => setQuitConfirmOpen(true)}
        />
      )}

      {updateInfo && (
        <UpdateNoticeModal info={updateInfo} onClose={() => setUpdateInfo(null)} />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          platformInfo={platformInfo}
          initialTab={settingsInitialTab}
          onChange={updateSettings}
          onClose={() => {
            setSettingsOpen(false);
            setSettingsInitialTab('general');
          }}
        />
      )}

      {previewOpen && (
        <YouTubePreviewModal
          doc={doc}
          appTheme={settings.theme}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {fullscreenOpen && (
        <FullscreenPreviewModal
          doc={doc}
          onClose={() => setFullscreenOpen(false)}
        />
      )}

      {sponsorOpen && (
        <SponsorModal onClose={() => setSponsorOpen(false)} />
      )}

      {privacyOpen && (
        <PrivacyModal onClose={() => setPrivacyOpen(false)} />
      )}

      {shortcutsOpen && (
        <ShortcutsModal
          platformOs={platformInfo.os}
          onClose={() => setShortcutsOpen(false)}
        />
      )}

      {sampleBgOpen && (
        <SampleBgModal
          mode={imageLibraryMode}
          onSelect={(name, url) => {
            if (imageLibraryMode === 'layer') {
              insertImageDataUrl(name, url, true);
              notify(tr('이미지를 캔버스에 추가했습니다.', 'Added image to canvas.'));
            } else {
              applyBackgroundImageDataUrl(name, url);
            }
          }}
          onClose={() => setSampleBgOpen(false)}
        />
      )}

      {shapeCreateModal && (
        <ShapeCreateModal
          kind={shapeCreateModal.kind}
          centerX={shapeCreateModal.pt.x}
          centerY={shapeCreateModal.pt.y}
          canvasBg={doc.background}
          defaultColor={defaultObjectColor}
          favoriteColors={settings.favoriteColors}
          onAddFavoriteColor={(c) => {
            if (!settings.favoriteColors.some((f) => colorsApproxEqual(f, c))) {
              updateSettings({ ...settings, favoriteColors: [...settings.favoriteColors, c] });
            }
          }}
          onRemoveFavoriteColor={(c) => {
            updateSettings({
              ...settings,
              favoriteColors: settings.favoriteColors.filter((f) => !colorsApproxEqual(f, c)),
            });
          }}
          onClose={() => setShapeCreateModal(null)}
          onCreate={(v) => {
            const newLayer: CanvasLayer = {
              id: uid(),
              name: v.kind === 'rectangle' ? tr('사각형', 'Rectangle') : tr('원', 'Circle'),
              type: 'shape',
              visible: true,
              locked: false,
              opacity: v.opacity,
              blendMode: 'source-over',
              x: Math.round(v.centerX - v.width / 2),
              y: Math.round(v.centerY - v.height / 2),
              width: v.width,
              height: v.height,
              rotation: 0,
              props: {
                kind: v.kind,
                fillEnabled: v.fillEnabled,
                fillColor: v.fillColor,
                strokeColor: v.strokeColor,
                strokeWidth: v.strokeWidth,
                strokeAlign: v.strokeAlign,
                dashed: false,
                cornerRadius: v.cornerRadius,
                arrowStart: 'butt',
                arrowEnd: 'none',
                shadow: defaultShadow(),
              },
            };
            commitHistory();
            setDoc((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
            setSelectedIds([newLayer.id]);
            setInspectorTab('props');
            setShapeCreateModal(null);
          }}
        />
      )}

      {unsavedModalOpen && (
        <UnsavedConfirmModal
          docName={doc.name}
          onCancel={() => {
            pendingActionRef.current = null;
            setUnsavedModalOpen(false);
          }}
          onDiscardAndContinue={() => {
            const action = pendingActionRef.current;
            pendingActionRef.current = null;
            setUnsavedModalOpen(false);
            setDirty(false);
            dirtyRef.current = false;
            if (action) void action();
          }}
          onSaveAndContinue={async () => {
            const saved = await handleSaveProject(false);
            if (!saved) return;
            const action = pendingActionRef.current;
            pendingActionRef.current = null;
            setUnsavedModalOpen(false);
            if (action) void action();
          }}
        />
      )}

      {quitConfirmOpen && (
        <div
          className="modal-backdrop"
          style={{
            zIndex: 1200,
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
          onMouseDown={() => setQuitConfirmOpen(false)}
        >
          <div
            className="modal-card"
            style={{ width: 380 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Power size={16} color="var(--accent)" />
                <span>{tr('앱 종료', 'Quit App')}</span>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => setQuitConfirmOpen(false)}
                title={tr('닫기', 'Close')}
              >
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.5 }}>
              {tr('앱을 종료하시겠습니까?', 'Are you sure you want to quit the app?')}
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setQuitConfirmOpen(false)}>
                {tr('취소', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  setQuitConfirmOpen(false);
                  dirtyRef.current = false;
                  if (isTauri()) {
                    try {
                      const { invoke } = await import('@tauri-apps/api/core');
                      await invoke('exit_app');
                    } catch {
                      const { getCurrentWindow } = await import('@tauri-apps/api/window');
                      await getCurrentWindow().destroy();
                    }
                  } else {
                    window.close();
                  }
                }}
              >
                <Power size={13} />
                <span>{tr('종료', 'Quit')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
      </div>
    </I18nProvider>
  );
}
