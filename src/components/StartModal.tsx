import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookmarkPlus, ChevronLeft, ChevronRight, Clock, FilePlus2, FolderCog, FolderOpen, LayoutTemplate, Plus, Power, Trash2, UserCircle2, X, ZoomIn } from 'lucide-react';
import { createBlankBanner, createBlankProfile, STARTER_TEMPLATES, type StarterTemplate } from '../data/starterTemplates';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { ensureDocumentFontsLoaded } from '../utils/fontLoader';
import { isProfileDocument, type BannerDocument, type RecentProjectEntry } from '../types/editor';
import { getTemplateCategoryLabel, getTemplateDescLabel, getTemplateNameLabel, useI18n } from '../i18n';
import { isTauri, loadCustomTemplate, loadProjectFile, type CustomTemplateItem } from '../services/tauriBridge';
import { ProjectManagerModal } from './ProjectManagerModal';
import appIcon from '../assets/app-icon.png';

function formatSavedDate(iso: string, lang: 'ko' | 'en'): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export type StartModalStep = 'hub' | 'templates' | 'open' | 'my-templates';

interface StartModalProps {
  initialStep: StartModalStep;
  recentProjects: RecentProjectEntry[];
  customTemplates?: CustomTemplateItem[];
  defaultCanvasColor?: string;
  onCreateDoc: (doc: BannerDocument, isBlank?: boolean) => void;
  onOpenFile: () => void;
  onOpenRecent: (path: string) => void;
  onRenameRecent: (path: string, newName: string) => Promise<void>;
  onDeleteRecent: (paths: string[]) => Promise<void>;
  onDeleteCustomTemplate?: (id: string) => Promise<void>;
  onOpenSaveTemplate?: () => void;
  onClose: () => void;
  onQuit?: () => void;
}

const THUMB_W = 512;
const THUMB_H = 288;
const SIDE_PREVIEW_PANEL_W = 560;
const SIDE_PREVIEW_W = 1280;
const SIDE_PREVIEW_H = 720;
const ZOOM_W = 1920;
const ZOOM_H = 1080;

// Persist rendered previews and preview documents across modal opens
const templatePreviewCache = new Map<string, string>();
const templateDocCache = new Map<string, BannerDocument>();
const templateFontReadySet = new Set<string>();
const templateById = new Map<string, StarterTemplate>(STARTER_TEMPLATES.map((t) => [t.id, t]));

let sharedThumbCanvas: HTMLCanvasElement | null = null;
function getThumbCanvas(): HTMLCanvasElement {
  if (!sharedThumbCanvas) {
    sharedThumbCanvas = document.createElement('canvas');
    sharedThumbCanvas.width = THUMB_W;
    sharedThumbCanvas.height = THUMB_H;
  }
  return sharedThumbCanvas;
}

function getPreviewDoc(id: string): BannerDocument | null {
  const cached = templateDocCache.get(id);
  if (cached) return cached;
  const tpl = templateById.get(id);
  if (!tpl) return null;
  const doc = tpl.create();
  templateDocCache.set(id, doc);
  return doc;
}

function renderSingleTemplatePreview(id: string, onAssetLoad?: () => void): string | null {
  const doc = getPreviewDoc(id);
  if (!doc) return null;
  const c = getThumbCanvas();
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, THUMB_W, THUMB_H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(THUMB_W / doc.width, THUMB_H / doc.height);
  renderDocumentToCanvas(ctx, doc, {
    includeChecker: false,
    onAssetLoad,
  });
  const dataUrl = c.toDataURL('image/png');
  templatePreviewCache.set(id, dataUrl);
  return dataUrl;
}

export const StartModal: React.FC<StartModalProps> = ({
  initialStep,
  recentProjects,
  customTemplates = [],
  defaultCanvasColor = '#FFFFFF',
  onCreateDoc,
  onOpenFile,
  onOpenRecent,
  onRenameRecent,
  onDeleteRecent,
  onDeleteCustomTemplate,
  onOpenSaveTemplate,
  onClose,
  onQuit,
}) => {
  const { lang, tr } = useI18n();
  const [step, setStep] = useState<StartModalStep>(initialStep);
  const [recentTab, setRecentTab] = useState<'banner' | 'profile'>('banner');
  const [detectedProfileMap, setDetectedProfileMap] = useState<Record<string, boolean>>({});
  const [managerOpen, setManagerOpen] = useState(false);
  const [selectedRecentPath, setSelectedRecentPath] = useState<string | null>(null);
  const [recentPreviewSnapshot, setRecentPreviewSnapshot] = useState<RecentProjectEntry | null>(null);
  const [sideRecentPreviewUrl, setSideRecentPreviewUrl] = useState<string | null>(null);
  const [zoomedRecent, setZoomedRecent] = useState<RecentProjectEntry | null>(null);
  const [zoomRecentPreviewUrl, setZoomRecentPreviewUrl] = useState<string | null>(null);
  const [selectedTplId, setSelectedTplId] = useState<string>(() =>
    initialStep === 'my-templates' && customTemplates.length > 0
      ? customTemplates[0].id
      : STARTER_TEMPLATES[0].id
  );
  const [previewedTplId, setPreviewedTplId] = useState<string | null>(null);
  const [tplPreviewSnapshot, setTplPreviewSnapshot] = useState<StarterTemplate | null>(null);
  const [sideTplPreviewUrl, setSideTplPreviewUrl] = useState<string | null>(null);
  const [zoomedTplId, setZoomedTplId] = useState<string | null>(null);
  const [zoomPreviewUrl, setZoomPreviewUrl] = useState<string | null>(null);
  const [tplCategory, setTplCategory] = useState<string>('전체');
  const [templatePreviews, setTemplatePreviews] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    templatePreviewCache.forEach((url, id) => {
      initial[id] = url;
    });
    return initial;
  });

  const templatesBodyRef = useRef<HTMLDivElement>(null);
  const queueRef = useRef<string[]>([]);
  const queuedSetRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const customTemplateMap = useMemo(
    () => new Map<string, CustomTemplateItem>(customTemplates.map((ct) => [ct.id, ct])),
    [customTemplates]
  );

  const customStarterTemplates = useMemo<StarterTemplate[]>(
    () =>
      customTemplates.map((ct) => ({
        id: ct.id,
        name: ct.name,
        category: '내 템플릿',
        description: lang === 'ko' ? '사용자가 저장한 내 템플릿' : 'Custom template saved by you',
        create: () => createBlankBanner(ct.name, defaultCanvasColor),
      })),
    [customTemplates, lang, defaultCanvasColor]
  );

  const allTemplates = useMemo(
    () => [...customStarterTemplates, ...STARTER_TEMPLATES],
    [customStarterTemplates]
  );

  const allTemplateById = useMemo(
    () => new Map<string, StarterTemplate>(allTemplates.map((t) => [t.id, t])),
    [allTemplates]
  );

  const isTemplateStep = step === 'templates' || step === 'my-templates';

  const categories = useMemo(
    () => ['전체', '내 템플릿', ...Array.from(new Set(STARTER_TEMPLATES.map((t) => t.category)))],
    []
  );
  const filteredTemplates = useMemo(() => {
    if (step === 'my-templates') return customStarterTemplates;
    return tplCategory === '전체' ? allTemplates : allTemplates.filter((t) => t.category === tplCategory);
  }, [step, tplCategory, allTemplates, customStarterTemplates]);

  const selectedTpl =
    step === 'my-templates'
      ? customStarterTemplates.find((t) => t.id === selectedTplId) ?? customStarterTemplates[0] ?? null
      : allTemplateById.get(selectedTplId) ?? allTemplates[0] ?? STARTER_TEMPLATES[0];
  const previewedTpl = previewedTplId ? allTemplateById.get(previewedTplId) ?? null : null;
  const zoomedTpl = zoomedTplId ? allTemplateById.get(zoomedTplId) ?? null : null;

  const handleUseTemplate = useCallback(
    async (tpl: StarterTemplate) => {
      if (customTemplateMap.has(tpl.id)) {
        try {
          const json = await loadCustomTemplate(tpl.id);
          const parsed = JSON.parse(json) as BannerDocument;
          onCreateDoc({
            ...parsed,
            updatedAt: new Date().toISOString(),
          });
          onClose();
        } catch {
          // ignore
        }
        return;
      }
      onCreateDoc(tpl.create());
      onClose();
    },
    [customTemplateMap, onCreateDoc, onClose]
  );
  const zoomedIndex = useMemo(
    () => (zoomedTplId ? filteredTemplates.findIndex((t) => t.id === zoomedTplId) : -1),
    [filteredTemplates, zoomedTplId]
  );
  const stepZoom = useCallback(
    (delta: number) => {
      if (filteredTemplates.length <= 1 || zoomedIndex < 0) return;
      const nextIdx = (zoomedIndex + delta + filteredTemplates.length) % filteredTemplates.length;
      const nextTpl = filteredTemplates[nextIdx];
      if (!nextTpl) return;
      setSelectedTplId(nextTpl.id);
      setPreviewedTplId((prev) => (prev ? nextTpl.id : prev));
      setZoomedTplId(nextTpl.id);
    },
    [filteredTemplates, zoomedIndex]
  );
  // Detect document kind (banner vs profile) for legacy recent entries without documentKind
  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    const unknownEntries = recentProjects.filter(
      (rp) => !rp.documentKind && detectedProfileMap[rp.path] === undefined
    );
    if (unknownEntries.length === 0) return;
    Promise.all(
      unknownEntries.map(async (rp) => {
        try {
          const res = await loadProjectFile(rp.path);
          const parsed = JSON.parse(res.manifestJson) as BannerDocument;
          return [rp.path, isProfileDocument(parsed)] as const;
        } catch {
          return [rp.path, false] as const;
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      setDetectedProfileMap((prev) => {
        const next = { ...prev };
        for (const [p, isProf] of pairs) {
          next[p] = isProf;
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [recentProjects, detectedProfileMap]);

  const isRecentProfile = useCallback(
    (rp: RecentProjectEntry) => {
      if (rp.documentKind === 'profile') return true;
      if (rp.documentKind === 'banner') return false;
      return Boolean(detectedProfileMap[rp.path]);
    },
    [detectedProfileMap]
  );

  const bannerRecentProjects = useMemo(
    () => recentProjects.filter((rp) => !isRecentProfile(rp)),
    [recentProjects, isRecentProfile]
  );
  const profileRecentProjects = useMemo(
    () => recentProjects.filter((rp) => isRecentProfile(rp)),
    [recentProjects, isRecentProfile]
  );
  const recentList = (recentTab === 'profile' ? profileRecentProjects : bannerRecentProjects).slice(0, 8);
  const selectedRecent = useMemo(
    () => (selectedRecentPath ? recentList.find((rp) => rp.path === selectedRecentPath) ?? null : null),
    [recentList, selectedRecentPath]
  );

  useEffect(() => {
    if (selectedRecentPath && !recentList.some((rp) => rp.path === selectedRecentPath)) {
      setSelectedRecentPath(null);
    }
  }, [recentList, selectedRecentPath]);

  useEffect(() => {
    if (selectedRecent) {
      setRecentPreviewSnapshot(selectedRecent);
    }
  }, [selectedRecent]);

  useEffect(() => {
    if (previewedTpl) {
      setTplPreviewSnapshot(previewedTpl);
    }
  }, [previewedTpl]);

  useEffect(() => {
    if (zoomedRecent && !recentProjects.some((rp) => rp.path === zoomedRecent.path)) {
      setZoomedRecent(null);
    }
  }, [recentProjects, zoomedRecent]);

  // High-resolution preview for enlarged recent project lightbox
  useEffect(() => {
    if (!zoomedRecent) {
      setZoomRecentPreviewUrl(null);
      return;
    }
    let cancelled = false;
    setZoomRecentPreviewUrl(zoomedRecent.thumbnailDataUrl || null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setZoomedRecent(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    if (isTauri()) {
      const renderHiRes = (doc: BannerDocument) => {
        if (cancelled) return;
        const isProf = isProfileDocument(doc);
        const tw = isProf ? 1080 : ZOOM_W;
        const th = isProf ? 1080 : ZOOM_H;
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, tw, th);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.scale(tw / doc.width, th / doc.height);
        renderDocumentToCanvas(ctx, doc, {
          includeChecker: false,
          onAssetLoad: () => {
            if (!cancelled) renderHiRes(doc);
          },
        });
        setZoomRecentPreviewUrl(canvas.toDataURL('image/png'));
      };

      loadProjectFile(zoomedRecent.path)
        .then((res) => {
          if (cancelled) return;
          const parsed = JSON.parse(res.manifestJson) as BannerDocument;
          renderHiRes(parsed);
          ensureDocumentFontsLoaded(parsed).then((newlyLoaded) => {
            if (!cancelled && newlyLoaded) renderHiRes(parsed);
          });
        })
        .catch(() => {
          // Keep thumbnail fallback
        });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zoomedRecent]);

  const isRecentStep = step === 'hub' || step === 'open';
  const recentPreviewOpen = isRecentStep && Boolean(selectedRecent);
  const shownRecentPreview = selectedRecent ?? recentPreviewSnapshot;
  const tplPreviewOpen = isTemplateStep && Boolean(previewedTpl);
  const shownTplPreview = previewedTpl ?? tplPreviewSnapshot;
  const sidePreviewOpen = recentPreviewOpen || tplPreviewOpen;

  // Render crisp preview for recent project side panel
  useEffect(() => {
    if (!isRecentStep || !selectedRecent) {
      setSideRecentPreviewUrl(null);
      return;
    }
    let cancelled = false;
    setSideRecentPreviewUrl(selectedRecent.thumbnailDataUrl || null);

    if (!isTauri()) return;

    const renderSide = (doc: BannerDocument) => {
      if (cancelled) return;
      const isProf = isProfileDocument(doc);
      const tw = isProf ? 720 : SIDE_PREVIEW_W;
      const th = isProf ? 720 : SIDE_PREVIEW_H;
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, tw, th);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(tw / doc.width, th / doc.height);
      renderDocumentToCanvas(ctx, doc, {
        includeChecker: false,
        onAssetLoad: () => {
          if (!cancelled) renderSide(doc);
        },
      });
      setSideRecentPreviewUrl(canvas.toDataURL('image/png'));
    };

    loadProjectFile(selectedRecent.path)
      .then((res) => {
        if (cancelled) return;
        const parsed = JSON.parse(res.manifestJson) as BannerDocument;
        renderSide(parsed);
        ensureDocumentFontsLoaded(parsed).then((newlyLoaded) => {
          if (!cancelled && newlyLoaded) renderSide(parsed);
        });
      })
      .catch(() => {
        // Keep thumbnail fallback
      });

    return () => {
      cancelled = true;
    };
  }, [step, selectedRecent]);

  // Render crisp preview for template side panel
  useEffect(() => {
    if (!isTemplateStep || !previewedTplId) {
      setSideTplPreviewUrl(null);
      return;
    }

    let cancelled = false;
    const renderDocToSide = (doc: BannerDocument) => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.width = SIDE_PREVIEW_W;
      canvas.height = SIDE_PREVIEW_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, SIDE_PREVIEW_W, SIDE_PREVIEW_H);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(SIDE_PREVIEW_W / doc.width, SIDE_PREVIEW_H / doc.height);
      renderDocumentToCanvas(ctx, doc, {
        includeChecker: false,
        onAssetLoad: () => {
          if (!cancelled) renderDocToSide(doc);
        },
      });
      setSideTplPreviewUrl(canvas.toDataURL('image/png'));
    };

    const customItem = customTemplateMap.get(previewedTplId);
    if (customItem) {
      setSideTplPreviewUrl(customItem.thumbnailDataUrl || null);
      loadCustomTemplate(previewedTplId)
        .then((json) => {
          if (cancelled) return;
          const parsed = JSON.parse(json) as BannerDocument;
          renderDocToSide(parsed);
          ensureDocumentFontsLoaded(parsed).then((newlyLoaded) => {
            if (!cancelled && newlyLoaded) renderDocToSide(parsed);
          });
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    const doc = getPreviewDoc(previewedTplId);
    if (!doc) return;

    renderDocToSide(doc);
    ensureDocumentFontsLoaded(doc).then((newlyLoaded) => {
      if (!cancelled && newlyLoaded) renderDocToSide(doc);
    });

    return () => {
      cancelled = true;
    };
  }, [isTemplateStep, previewedTplId, customTemplateMap]);

  // Render high-resolution preview when zoomed modal is open
  useEffect(() => {
    if (!zoomedTplId) {
      setZoomPreviewUrl(null);
      return;
    }

    let cancelled = false;
    const renderDocToZoom = (doc: BannerDocument) => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.width = ZOOM_W;
      canvas.height = ZOOM_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ZOOM_W, ZOOM_H);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(ZOOM_W / doc.width, ZOOM_H / doc.height);
      renderDocumentToCanvas(ctx, doc, {
        includeChecker: false,
        onAssetLoad: () => {
          if (!cancelled) renderDocToZoom(doc);
        },
      });
      setZoomPreviewUrl(canvas.toDataURL('image/png'));
    };

    const customItem = customTemplateMap.get(zoomedTplId);
    if (customItem) {
      setZoomPreviewUrl(customItem.thumbnailDataUrl || null);
      loadCustomTemplate(zoomedTplId)
        .then((json) => {
          if (cancelled) return;
          const parsed = JSON.parse(json) as BannerDocument;
          renderDocToZoom(parsed);
          ensureDocumentFontsLoaded(parsed).then((newlyLoaded) => {
            if (!cancelled && newlyLoaded) renderDocToZoom(parsed);
          });
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    const doc = getPreviewDoc(zoomedTplId);
    if (!doc) return;

    const canvas = document.createElement('canvas');
    canvas.width = ZOOM_W;
    canvas.height = ZOOM_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderHiRes = () => {
      if (cancelled) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ZOOM_W, ZOOM_H);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(ZOOM_W / doc.width, ZOOM_H / doc.height);
      renderDocumentToCanvas(ctx, doc, {
        includeChecker: false,
        onAssetLoad: () => {
          if (!cancelled) renderHiRes();
        },
      });
      setZoomPreviewUrl(canvas.toDataURL('image/png'));
    };

    renderHiRes();
    ensureDocumentFontsLoaded(doc).then((newlyLoaded) => {
      if (!cancelled && newlyLoaded) renderHiRes();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setZoomedTplId(null);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        stepZoom(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        stepZoom(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zoomedTplId, stepZoom]);

  const enqueueRender = useCallback((id: string) => {
    if (queuedSetRef.current.has(id)) return;
    queuedSetRef.current.add(id);
    queueRef.current.push(id);

    if (rafRef.current !== null) return;
    const pump = () => {
      rafRef.current = null;
      if (!mountedRef.current) return;

      const batchUpdates: Record<string, string> = {};
      const startTime = performance.now();
      let processed = 0;

      // Render at most 2 thumbnails or ~6ms per frame to keep scrolling & UI fluid
      while (queueRef.current.length > 0 && processed < 2 && performance.now() - startTime < 6) {
        const nextId = queueRef.current.shift()!;
        queuedSetRef.current.delete(nextId);

        let assetRescheduled = false;
        const url = renderSingleTemplatePreview(nextId, () => {
          if (mountedRef.current && !assetRescheduled) {
            assetRescheduled = true;
            enqueueRender(nextId);
          }
        });
        if (url) {
          batchUpdates[nextId] = url;
        }
        processed++;

        // Lazily load only the fonts used by this template card, then re-render just this card once
        if (!templateFontReadySet.has(nextId)) {
          templateFontReadySet.add(nextId);
          const doc = getPreviewDoc(nextId);
          if (doc) {
            ensureDocumentFontsLoaded(doc).then((newlyLoaded) => {
              if (mountedRef.current && newlyLoaded) {
                enqueueRender(nextId);
              }
            });
          }
        }
      }

      if (Object.keys(batchUpdates).length > 0) {
        setTemplatePreviews((prev) => ({ ...prev, ...batchUpdates }));
      }

      if (queueRef.current.length > 0) {
        rafRef.current = window.requestAnimationFrame(pump);
      }
    };

    rafRef.current = window.requestAnimationFrame(pump);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      queueRef.current = [];
      queuedSetRef.current.clear();
    };
  }, []);

  // Only observe and render visible template cards when on the templates step
  useEffect(() => {
    if (step !== 'templates') return;
    const root = templatesBodyRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = (entry.target as HTMLElement).dataset.tplId;
          if (!id) continue;
          observer.unobserve(entry.target);

          if (!templatePreviewCache.has(id)) {
            enqueueRender(id);
          } else if (!templateFontReadySet.has(id)) {
            templateFontReadySet.add(id);
            const doc = getPreviewDoc(id);
            if (doc) {
              ensureDocumentFontsLoaded(doc).then((newlyLoaded) => {
                if (mountedRef.current && newlyLoaded) {
                  enqueueRender(id);
                }
              });
            }
          }
        }
      },
      { root, rootMargin: '220px 0px' }
    );

    const cards = root.querySelectorAll<HTMLElement>('[data-tpl-id]');
    cards.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [step, filteredTemplates, enqueueRender]);

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (isRecentStep) setSelectedRecentPath(null);
        else if (isTemplateStep) setPreviewedTplId(null);
      }}
    >
      <div
        data-modal-drag-group="true"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'center',
          maxWidth: '96vw',
          maxHeight: '94vh',
        }}
      >
        {/* Separate Animated Preview Window beside Start Window */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            width: sidePreviewOpen ? SIDE_PREVIEW_PANEL_W : 0,
            marginRight: sidePreviewOpen ? 14 : 0,
            opacity: sidePreviewOpen ? 1 : 0,
            overflow: 'hidden',
            flexShrink: 0,
            pointerEvents: sidePreviewOpen ? 'auto' : 'none',
            transition: 'width 260ms ease-in-out, margin-right 260ms ease-in-out, opacity 220ms ease-in-out',
          }}
        >
          {isRecentStep && shownRecentPreview && (
            <div
              className="modal-card"
              style={{
                position: 'absolute',
                inset: 0,
                width: SIDE_PREVIEW_PANEL_W,
                maxWidth: '100%',
                height: '100%',
                maxHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                transform: recentPreviewOpen ? 'translateX(0)' : 'translateX(-20px)',
                transition: 'transform 260ms ease-in-out',
              }}
            >
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span
                    title={shownRecentPreview.name}
                    style={{
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {shownRecentPreview.name}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setSelectedRecentPath(null)}
                  title={tr('미리보기 닫기', 'Close preview')}
                >
                  <X size={15} />
                </button>
              </div>
              <div
                className="modal-body"
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: isRecentProfile(shownRecentPreview) ? '1 / 1' : '16 / 9',
                    maxHeight: isRecentProfile(shownRecentPreview) ? 350 : undefined,
                    margin: isRecentProfile(shownRecentPreview) ? '0 auto' : undefined,
                    maxWidth: isRecentProfile(shownRecentPreview) ? 350 : undefined,
                    flexShrink: 0,
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid var(--border-strong)',
                    background: '#121318',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                  }}
                >
                  {sideRecentPreviewUrl || shownRecentPreview.thumbnailDataUrl ? (
                    <img
                      src={sideRecentPreviewUrl || shownRecentPreview.thumbnailDataUrl || undefined}
                      alt={shownRecentPreview.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    'PROJ'
                  )}
                  <button
                    type="button"
                    title={tr('미리보기 크게 보기', 'Enlarge preview')}
                    aria-label={tr('미리보기 크게 보기', 'Enlarge preview')}
                    onClick={() => setZoomedRecent(shownRecentPreview)}
                    style={{
                      position: 'absolute',
                      right: 10,
                      bottom: 10,
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.28)',
                      background: 'rgba(15, 18, 26, 0.78)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      padding: 0,
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    <ZoomIn size={16} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('저장 날짜', 'Saved Date')}</div>
                    <div style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                      {formatSavedDate(shownRecentPreview.updatedAt, lang)}
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('위치 (경로)', 'Location')}</div>
                    <div
                      title={shownRecentPreview.path}
                      style={{
                        wordBreak: 'break-all',
                        lineHeight: 1.4,
                      }}
                    >
                      {shownRecentPreview.path}
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer" style={{ flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    onOpenRecent(shownRecentPreview.path);
                    onClose();
                  }}
                >
                  {tr('프로젝트 열기', 'Open Project')}
                </button>
              </div>
            </div>
          )}

          {isTemplateStep && shownTplPreview && (
            <div
              className="modal-card"
              style={{
                position: 'absolute',
                inset: 0,
                width: SIDE_PREVIEW_PANEL_W,
                maxWidth: '100%',
                height: '100%',
                maxHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                transform: tplPreviewOpen ? 'translateX(0)' : 'translateX(-20px)',
                transition: 'transform 260ms ease-in-out',
              }}
            >
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span
                    title={getTemplateNameLabel(shownTplPreview.id, shownTplPreview.name, lang)}
                    style={{
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {getTemplateNameLabel(shownTplPreview.id, shownTplPreview.name, lang)}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setPreviewedTplId(null)}
                  title={tr('미리보기 닫기', 'Close preview')}
                >
                  <X size={15} />
                </button>
              </div>
              <div
                className="modal-body"
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '16 / 9',
                    flexShrink: 0,
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid var(--border-strong)',
                    background: '#121318',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                  }}
                >
                  {sideTplPreviewUrl || templatePreviews[shownTplPreview.id] ? (
                    <img
                      src={sideTplPreviewUrl || templatePreviews[shownTplPreview.id]}
                      alt={shownTplPreview.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    tr('미리보기를 불러오는 중…', 'Loading preview…')
                  )}
                  <button
                    type="button"
                    title={tr('템플릿 확대 보기', 'Zoom preview')}
                    aria-label={tr('템플릿 확대 보기', 'Zoom preview')}
                    onClick={() => {
                      setSelectedTplId(shownTplPreview.id);
                      setZoomedTplId(shownTplPreview.id);
                    }}
                    style={{
                      position: 'absolute',
                      right: 10,
                      bottom: 10,
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.28)',
                      background: 'rgba(15, 18, 26, 0.78)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      padding: 0,
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    <ZoomIn size={16} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('카테고리', 'Category')}</div>
                    <div style={{ color: 'var(--text-primary)' }}>
                      {getTemplateCategoryLabel(shownTplPreview.category, lang)}
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('설명', 'Description')}</div>
                    <div style={{ color: 'var(--text-primary)', lineHeight: 1.45 }}>
                      {getTemplateDescLabel(shownTplPreview.id, shownTplPreview.description, lang)}
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('크기', 'Dimensions')}</div>
                    <div style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                      2560 × 1440 px
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div
          className="modal-card"
          style={{
            width: isRecentStep ? 840 : 940,
            maxWidth: '95vw',
            maxHeight: isRecentStep ? '94vh' : '88vh',
            flexShrink: 1,
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (isRecentStep) setSelectedRecentPath(null);
            else if (isTemplateStep) setPreviewedTplId(null);
          }}
        >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <img
              src={appIcon}
              alt={tr('아트마루', 'ArtMaru')}
              width={28}
              height={28}
              style={{ width: 28, height: 28, borderRadius: 7, objectFit: 'cover', flexShrink: 0, display: 'block' }}
            />
            <span>
              {step === 'hub'
                ? tr('아트마루 — 시작하기', 'ArtMaru — Get Started')
                : step === 'open'
                  ? tr('프로젝트 열기', 'Open Project')
                  : step === 'my-templates'
                    ? tr('내 템플릿', 'My Templates')
                    : tr('템플릿으로 배너 만들기', 'Create Banner from Template')}
            </span>
          </div>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        {/* Step 1: Project Hub / Simple Open Project */}
        {isRecentStep && (
          <div
            className="modal-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'visible' }}
            onClick={() => setSelectedRecentPath(null)}
          >
            {step === 'hub' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ height: 56, flexDirection: 'column', gap: 4, fontSize: 12.5, padding: '0 8px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateDoc(createBlankBanner(undefined, defaultCanvasColor), true);
                    onClose();
                  }}
                >
                  <FilePlus2 size={18} />
                  <span>{tr('새 프로젝트: 배너', 'New Project: Banner')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{
                    height: 56,
                    flexDirection: 'column',
                    gap: 4,
                    fontSize: 12.5,
                    fontWeight: 600,
                    padding: '0 8px',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateDoc(createBlankProfile(undefined, defaultCanvasColor), true);
                    onClose();
                  }}
                >
                  <UserCircle2 size={18} />
                  <span>{tr('새 프로젝트: 프로필', 'New Project: Profile')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 56, flexDirection: 'column', gap: 4, fontSize: 12.5, fontWeight: 600, padding: '0 8px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedRecentPath(null);
                    setStep('templates');
                  }}
                >
                  <LayoutTemplate size={18} />
                  <span>{tr('템플릿으로 배너 만들기', 'Create Banner from Template')}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 56, flexDirection: 'column', gap: 4, fontSize: 12.5, fontWeight: 600, padding: '0 8px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFile();
                    onClose();
                  }}
                >
                  <FolderOpen size={18} />
                  <span>{tr('프로젝트 찾기', 'Browse Projects')}</span>
                </button>
              </div>
            )}

            <div>
              <div className="panel-card-title" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} /> {tr('최근 프로젝트', 'Recent Projects')}
                  </span>
                  <div
                    style={{
                      display: 'inline-flex',
                      gap: 4,
                      background: 'var(--bg-input)',
                      padding: 2,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className={`btn btn-sm ${recentTab === 'banner' ? 'btn-active' : ''}`}
                      style={{ height: 24, fontSize: 12, padding: '0 10px', border: 'none' }}
                      onClick={() => {
                        setRecentTab('banner');
                        setSelectedRecentPath(null);
                      }}
                    >
                      {tr('배너', 'Banner')} ({bannerRecentProjects.length})
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${recentTab === 'profile' ? 'btn-active' : ''}`}
                      style={{ height: 24, fontSize: 12, padding: '0 10px', border: 'none' }}
                      onClick={() => {
                        setRecentTab('profile');
                        setSelectedRecentPath(null);
                      }}
                    >
                      {tr('프로필', 'Profile')} ({profileRecentProjects.length})
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {step === 'open' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenFile();
                        onClose();
                      }}
                    >
                      <FolderOpen size={12} />
                      <span>{tr('프로젝트 찾기', 'Browse Projects')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setManagerOpen(true);
                    }}
                  >
                    <FolderCog size={12} />
                    <span>{tr('프로젝트 관리', 'Manage Projects')}</span>
                  </button>
                </div>
              </div>

              {recentList.length === 0 ? (
                <div
                  style={{
                    border: '1px dashed var(--border-strong)',
                    borderRadius: 10,
                    padding: 36,
                    minHeight: 380,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: 13,
                  }}
                >
                  {recentTab === 'profile'
                    ? tr('최근 저장된 프로필 프로젝트가 없습니다.', 'No recent profile projects yet.')
                    : tr('최근 저장된 배너 프로젝트가 없습니다.', 'No recent banner projects yet.')}
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: 10,
                    alignContent: 'start',
                    minHeight: 380,
                  }}
                >
                  {recentList.map((rp) => {
                    const active = rp.path === selectedRecentPath;
                    const isProf = isRecentProfile(rp);
                    return (
                    <button
                      key={rp.path}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRecentPath(rp.path);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenRecent(rp.path);
                        onClose();
                      }}
                      title={rp.path}
                      style={{
                        border: active ? '2px solid var(--accent)' : '1px solid var(--border)',
                        borderRadius: 10,
                        background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        padding: active ? 7 : 8,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          width: isProf ? '78%' : '100%',
                          aspectRatio: isProf ? '1 / 1' : '16 / 9',
                          borderRadius: 6,
                          overflow: 'hidden',
                          border: '1px solid var(--border)',
                          background: 'var(--bg-input)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: 'var(--text-muted)',
                        }}
                      >
                        {rp.thumbnailDataUrl ? (
                          <img src={rp.thumbnailDataUrl} alt={rp.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        ) : (
                          'PROJ'
                        )}
                      </div>
                      <div
                        style={{
                          width: '100%',
                          fontSize: 12.5,
                          fontWeight: 600,
                          textAlign: 'center',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {rp.name}
                      </div>
                    </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 2: Real-preview Template Picker / My Templates */}
        {isTemplateStep && (
          <div
            ref={templatesBodyRef}
            className="modal-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            onClick={() => setPreviewedTplId(null)}
          >
            {step === 'templates' ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewedTplId(null);
                    setStep('hub');
                  }}
                >
                  <ArrowLeft size={13} /> {tr('뒤로', 'Back')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ borderColor: 'var(--accent)', color: 'var(--accent-text)', fontWeight: 600 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateDoc(createBlankBanner(undefined, defaultCanvasColor), true);
                    onClose();
                  }}
                >
                  <Plus size={13} /> {tr('처음부터 직접 만들기', 'Start from Scratch')}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {tr(
                    '저장해 둔 내 템플릿을 선택해 바로 편집하거나 현재 작업 내용을 새 템플릿으로 추가할 수 있습니다.',
                    'Select a saved template to start editing, or add your current canvas as a new template.'
                  )}
                </span>
                {onOpenSaveTemplate && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flexShrink: 0 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenSaveTemplate();
                    }}
                  >
                    <BookmarkPlus size={13} />
                    <span>{tr('현재 배너를 내 템플릿에 추가', 'Save Current Banner')}</span>
                  </button>
                )}
              </div>
            )}

            <div className="panel-card-title">
              <span>
                {step === 'my-templates'
                  ? tr(`내 템플릿 목록 (${filteredTemplates.length}개) — 선택 후 편집`, `My Templates (${filteredTemplates.length}) — Select to edit`)
                  : tr(`분야별 오리지널 레이아웃 예시 (${filteredTemplates.length} / ${allTemplates.length}종) — 선택 후 편집`, `Layout Templates (${filteredTemplates.length} / ${allTemplates.length}) — Select to edit`)}
              </span>
              <span style={{ fontWeight: 500 }}>2560 × 1440 px</span>
            </div>

            {step === 'templates' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-sm ${tplCategory === cat ? 'btn-active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTplCategory(cat);
                    }}
                  >
                    {getTemplateCategoryLabel(cat, lang)}
                    {cat === '내 템플릿' && customTemplates.length > 0 ? ` (${customTemplates.length})` : ''}
                  </button>
                ))}
              </div>
            )}

            {filteredTemplates.length === 0 ? (
              <div
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 10,
                  padding: '44px 24px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13.5,
                  lineHeight: 1.6,
                }}
              >
                {tr(
                  '저장된 내 템플릿이 아직 없습니다. 상단 툴바의 [내 템플릿] 버튼을 눌러 편집 중인 배너를 템플릿으로 추가해 보세요.',
                  'No custom templates yet. Click [My Template] in the top toolbar to save your current banner as a template.'
                )}
              </div>
            ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
              {filteredTemplates.map((tpl) => {
                const active = tpl.id === selectedTplId;
                const customItem = customTemplateMap.get(tpl.id);
                const previewSrc = customItem?.thumbnailDataUrl || templatePreviews[tpl.id];
                return (
                  <div
                    key={tpl.id}
                    data-tpl-id={tpl.id}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTplId(tpl.id);
                      setPreviewedTplId(tpl.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTplId(tpl.id);
                        setPreviewedTplId(tpl.id);
                      }
                    }}
                    onDoubleClick={() => {
                      void handleUseTemplate(tpl);
                    }}
                    style={{
                      border: active ? '2px solid var(--accent)' : '1px solid var(--border)',
                      borderRadius: 10,
                      background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      padding: 7,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        aspectRatio: '16 / 9',
                        borderRadius: 6,
                        overflow: 'hidden',
                        border: '1px solid rgba(255,255,255,0.1)',
                        background: '#16161b',
                      }}
                    >
                      {previewSrc && (
                        <img
                          src={previewSrc}
                          alt={tpl.name}
                          decoding="async"
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      )}
                      {customItem && onDeleteCustomTemplate && (
                        <button
                          type="button"
                          title={tr('내 템플릿 삭제', 'Delete template')}
                          aria-label={tr('내 템플릿 삭제', 'Delete template')}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (previewedTplId === tpl.id) setPreviewedTplId(null);
                            if (zoomedTplId === tpl.id) setZoomedTplId(null);
                            void onDeleteCustomTemplate(tpl.id);
                          }}
                          style={{
                            position: 'absolute',
                            right: 6,
                            top: 6,
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            border: '1px solid rgba(255,255,255,0.25)',
                            background: 'rgba(15, 18, 26, 0.78)',
                            color: '#f87171',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                            backdropFilter: 'blur(4px)',
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        title={tr('템플릿 확대 보기', 'Zoom preview')}
                        aria-label={tr('템플릿 확대 보기', 'Zoom preview')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTplId(tpl.id);
                          setPreviewedTplId(tpl.id);
                          setZoomedTplId(tpl.id);
                        }}
                        onDoubleClick={(e) => e.stopPropagation()}
                        style={{
                          position: 'absolute',
                          right: 6,
                          bottom: 6,
                          width: 26,
                          height: 26,
                          borderRadius: 7,
                          border: '1px solid rgba(255,255,255,0.28)',
                          background: 'rgba(15, 18, 26, 0.78)',
                          color: '#FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0,
                          backdropFilter: 'blur(4px)',
                        }}
                      >
                        <ZoomIn size={14} />
                      </button>
                    </div>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{getTemplateNameLabel(tpl.id, tpl.name, lang)}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.25 }}>{getTemplateCategoryLabel(tpl.category, lang)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {isRecentStep
              ? selectedRecent
                ? `${tr('선택됨', 'Selected')}: ${selectedRecent.name}`
                : tr('프로젝트 파일 형식: .artmaru', 'Project file format: .artmaru')
              : selectedTpl
                ? `${tr('선택됨', 'Selected')}: ${getTemplateNameLabel(selectedTpl.id, selectedTpl.name, lang)} — ${getTemplateDescLabel(selectedTpl.id, selectedTpl.description, lang)}`
                : tr('저장된 내 템플릿이 없습니다.', 'No saved custom templates.')}
          </span>
          <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
            {step === 'open' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onOpenFile();
                  onClose();
                }}
              >
                <FolderOpen size={13} />
                <span>{tr('프로젝트 찾기', 'Browse Projects')}</span>
              </button>
            )}
            {step === 'open' && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!selectedRecent}
                onClick={() => {
                  if (!selectedRecent) return;
                  onOpenRecent(selectedRecent.path);
                  onClose();
                }}
              >
                {tr('프로젝트 열기', 'Open Project')}
              </button>
            )}
            {step === 'hub' && selectedRecent && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onOpenRecent(selectedRecent.path);
                  onClose();
                }}
              >
                {tr('프로젝트 열기', 'Open Project')}
              </button>
            )}
            <button type="button" className="btn" onClick={onClose}>
              {tr('닫기', 'Close')}
            </button>
            {step === 'hub' && onQuit && (
              <button type="button" className="btn" onClick={onQuit}>
                <Power size={13} />
                <span>{tr('종료', 'Quit')}</span>
              </button>
            )}
            {isTemplateStep && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={filteredTemplates.length === 0 || !selectedTpl}
                onClick={() => {
                  if (!selectedTpl) return;
                  void handleUseTemplate(selectedTpl);
                }}
              >
                {step === 'my-templates'
                  ? tr('선택한 템플릿으로 편집 시작', 'Use Selected Template')
                  : tr('선택한 예시로 편집 시작', 'Use Selected Template')}
              </button>
            )}
          </div>
        </div>
        </div>
      </div>

      {/* Enlarged Recent Project Preview Lightbox */}
      {zoomedRecent && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1150, background: 'rgba(8, 10, 16, 0.8)' }}
          onMouseDown={() => setZoomedRecent(null)}
        >
          <div
            className="modal-card"
            style={{ width: 980, maxWidth: '94vw', maxHeight: '92vh' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <ZoomIn size={15} color="var(--accent)" />
                <span style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {zoomedRecent.name}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => setZoomedRecent(null)}
                title={tr('닫기', 'Close')}
              >
                <X size={15} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  width: '100%',
                  aspectRatio: isRecentProfile(zoomedRecent) ? '1 / 1' : '16 / 9',
                  maxWidth: isRecentProfile(zoomedRecent) ? 560 : undefined,
                  margin: isRecentProfile(zoomedRecent) ? '0 auto' : undefined,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid var(--border-strong)',
                  background: '#121318',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {zoomRecentPreviewUrl ? (
                  <img
                    src={zoomRecentPreviewUrl}
                    alt={zoomedRecent.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {tr('미리보기가 없습니다.', 'No preview available.')}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                {zoomedRecent.path}
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                {formatSavedDate(zoomedRecent.updatedAt, lang)}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onOpenRecent(zoomedRecent.path);
                    setZoomedRecent(null);
                    onClose();
                  }}
                >
                  {tr('프로젝트 열기', 'Open Project')}
                </button>
                <button type="button" className="btn" onClick={() => setZoomedRecent(null)}>
                  {tr('닫기', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Project Manager Modal */}
      {managerOpen && (
        <ProjectManagerModal
          projects={recentProjects}
          onRename={onRenameRecent}
          onDelete={onDeleteRecent}
          onOpenProject={(path) => {
            onOpenRecent(path);
            setManagerOpen(false);
            onClose();
          }}
          onClose={() => setManagerOpen(false)}
        />
      )}

      {/* Enlarged Template Preview Lightbox */}
      {zoomedTpl && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1100, background: 'rgba(8, 10, 16, 0.78)' }}
          onMouseDown={() => setZoomedTplId(null)}
        >
          <div
            className="modal-card"
            style={{ width: 980, maxWidth: '94vw', maxHeight: '92vh' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <ZoomIn size={15} color="var(--accent)" />
                <span style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {getTemplateNameLabel(zoomedTpl.id, zoomedTpl.name, lang)}
                </span>
                <span
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-muted)',
                    background: 'var(--bg-input)',
                    padding: '2px 8px',
                    borderRadius: 99,
                    flexShrink: 0,
                  }}
                >
                  {getTemplateCategoryLabel(zoomedTpl.category, lang)}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => setZoomedTplId(null)}
                title={tr('닫기', 'Close')}
              >
                <X size={15} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid var(--border-strong)',
                  background: '#121318',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {zoomPreviewUrl ? (
                  <img
                    src={zoomPreviewUrl}
                    alt={zoomedTpl.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {tr('미리보기를 불러오는 중…', 'Loading preview…')}
                  </span>
                )}
                {filteredTemplates.length > 1 && zoomedIndex >= 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => stepZoom(-1)}
                      title={tr('이전 템플릿 (←)', 'Previous template (←)')}
                      aria-label={tr('이전 템플릿', 'Previous template')}
                      style={{
                        position: 'absolute',
                        left: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        border: '1px solid rgba(255,255,255,0.28)',
                        background: 'rgba(15, 18, 26, 0.72)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                        backdropFilter: 'blur(6px)',
                      }}
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepZoom(1)}
                      title={tr('다음 템플릿 (→)', 'Next template (→)')}
                      aria-label={tr('다음 템플릿', 'Next template')}
                      style={{
                        position: 'absolute',
                        right: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        border: '1px solid rgba(255,255,255,0.28)',
                        background: 'rgba(15, 18, 26, 0.72)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                        backdropFilter: 'blur(6px)',
                      }}
                    >
                      <ChevronRight size={22} />
                    </button>
                  </>
                )}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {getTemplateDescLabel(zoomedTpl.id, zoomedTpl.description, lang)}
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {zoomedIndex >= 0
                  ? `${zoomedIndex + 1} / ${filteredTemplates.length} · 2560 × 1440 px`
                  : '2560 × 1440 px'}
              </span>
              <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                <button type="button" className="btn" onClick={() => setZoomedTplId(null)}>
                  {tr('닫기', 'Close')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setZoomedTplId(null);
                    void handleUseTemplate(zoomedTpl);
                  }}
                >
                  {tr('이 템플릿으로 편집 시작', 'Use This Template')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
