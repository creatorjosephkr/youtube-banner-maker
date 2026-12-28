import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, FilePlus2, FolderCog, FolderOpen, LayoutTemplate, Plus, X, ZoomIn } from 'lucide-react';
import { createBlankBanner, STARTER_TEMPLATES, type StarterTemplate } from '../data/starterTemplates';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { ensureDocumentFontsLoaded } from '../utils/fontLoader';
import type { BannerDocument, RecentProjectEntry } from '../types/editor';
import { getTemplateCategoryLabel, getTemplateDescLabel, getTemplateNameLabel, useI18n } from '../i18n';
import { isTauri, loadProjectFile } from '../services/tauriBridge';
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

export type StartModalStep = 'hub' | 'templates';

interface StartModalProps {
  initialStep: StartModalStep;
  recentProjects: RecentProjectEntry[];
  onCreateDoc: (doc: BannerDocument) => void;
  onOpenFile: () => void;
  onOpenRecent: (path: string) => void;
  onRenameRecent: (path: string, newName: string) => Promise<void>;
  onDeleteRecent: (paths: string[]) => Promise<void>;
  onClose: () => void;
}

const THUMB_W = 360;
const THUMB_H = 202;
const ZOOM_W = 1280;
const ZOOM_H = 720;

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
  ctx.scale(THUMB_W / doc.width, THUMB_H / doc.height);
  renderDocumentToCanvas(ctx, doc, {
    includeChecker: false,
    onAssetLoad,
  });
  const dataUrl = c.toDataURL('image/jpeg', 0.86);
  templatePreviewCache.set(id, dataUrl);
  return dataUrl;
}

export const StartModal: React.FC<StartModalProps> = ({
  initialStep,
  recentProjects,
  onCreateDoc,
  onOpenFile,
  onOpenRecent,
  onRenameRecent,
  onDeleteRecent,
  onClose,
}) => {
  const { lang, tr } = useI18n();
  const [step, setStep] = useState<StartModalStep>(initialStep);
  const [managerOpen, setManagerOpen] = useState(false);
  const [selectedRecentPath, setSelectedRecentPath] = useState<string | null>(null);
  const [recentPreviewSnapshot, setRecentPreviewSnapshot] = useState<RecentProjectEntry | null>(null);
  const [zoomedRecent, setZoomedRecent] = useState<RecentProjectEntry | null>(null);
  const [zoomRecentPreviewUrl, setZoomRecentPreviewUrl] = useState<string | null>(null);
  const [selectedTplId, setSelectedTplId] = useState<string>(STARTER_TEMPLATES[0].id);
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

  const categories = useMemo(
    () => ['전체', ...Array.from(new Set(STARTER_TEMPLATES.map((t) => t.category)))],
    []
  );
  const filteredTemplates = useMemo(
    () => (tplCategory === '전체' ? STARTER_TEMPLATES : STARTER_TEMPLATES.filter((t) => t.category === tplCategory)),
    [tplCategory]
  );

  const selectedTpl = templateById.get(selectedTplId) ?? STARTER_TEMPLATES[0];
  const zoomedTpl = zoomedTplId ? templateById.get(zoomedTplId) ?? null : null;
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
      setZoomedTplId(nextTpl.id);
    },
    [filteredTemplates, zoomedIndex]
  );
  const recentList = recentProjects.slice(0, 8);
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
        const canvas = document.createElement('canvas');
        canvas.width = ZOOM_W;
        canvas.height = ZOOM_H;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, ZOOM_W, ZOOM_H);
        ctx.scale(ZOOM_W / doc.width, ZOOM_H / doc.height);
        renderDocumentToCanvas(ctx, doc, {
          includeChecker: false,
          onAssetLoad: () => {
            if (!cancelled) renderHiRes(doc);
          },
        });
        setZoomRecentPreviewUrl(canvas.toDataURL('image/jpeg', 0.92));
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

  const recentPreviewOpen = step === 'hub' && Boolean(selectedRecent);
  const shownRecentPreview = selectedRecent ?? recentPreviewSnapshot;

  // Render high-resolution preview when zoomed modal is open
  useEffect(() => {
    if (!zoomedTplId) {
      setZoomPreviewUrl(null);
      return;
    }
    const doc = getPreviewDoc(zoomedTplId);
    if (!doc) return;

    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.width = ZOOM_W;
    canvas.height = ZOOM_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderHiRes = () => {
      if (cancelled) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ZOOM_W, ZOOM_H);
      ctx.scale(ZOOM_W / doc.width, ZOOM_H / doc.height);
      renderDocumentToCanvas(ctx, doc, {
        includeChecker: false,
        onAssetLoad: () => {
          if (!cancelled) renderHiRes();
        },
      });
      setZoomPreviewUrl(canvas.toDataURL('image/jpeg', 0.92));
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
        if (step === 'hub') setSelectedRecentPath(null);
      }}
    >
      <div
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
            width: recentPreviewOpen ? 420 : 0,
            marginRight: recentPreviewOpen ? 14 : 0,
            opacity: recentPreviewOpen ? 1 : 0,
            overflow: 'hidden',
            flexShrink: 0,
            pointerEvents: recentPreviewOpen ? 'auto' : 'none',
            transition: 'width 260ms ease-in-out, margin-right 260ms ease-in-out, opacity 220ms ease-in-out',
          }}
        >
          {shownRecentPreview && (
            <div
              className="modal-card"
              style={{
                position: 'absolute',
                inset: 0,
                width: 420,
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
                  {shownRecentPreview.thumbnailDataUrl ? (
                    <img
                      src={shownRecentPreview.thumbnailDataUrl}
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
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('저장 날짜', 'Saved Date')}</div>
                    <div style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                      {formatSavedDate(shownRecentPreview.updatedAt, lang)}
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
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
            </div>
          )}
        </div>

        <div
          className="modal-card"
          style={{
            width: step === 'hub' ? 840 : 940,
            maxWidth: '95vw',
            maxHeight: step === 'hub' ? '94vh' : '88vh',
            flexShrink: 1,
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (step === 'hub') setSelectedRecentPath(null);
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
            <span>{step === 'hub' ? tr('아트마루 — 시작하기', 'ArtMaru — Get Started') : tr('템플릿으로 시작하기', 'Start from Template')}</span>
          </div>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        {/* Step 1: Project Hub */}
        {step === 'hub' && (
          <div
            className="modal-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'visible' }}
            onClick={() => setSelectedRecentPath(null)}
          >
            <div className="grid-3" style={{ gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 56, flexDirection: 'column', gap: 4, fontSize: 13 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onCreateDoc(createBlankBanner());
                  onClose();
                }}
              >
                <FilePlus2 size={18} />
                <span>{tr('새 프로젝트', 'New Project')}</span>
              </button>
              <button
                type="button"
                className="btn"
                style={{ height: 56, flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setStep('templates');
                }}
              >
                <LayoutTemplate size={18} />
                <span>{tr('템플릿으로 시작하기', 'Start from Template')}</span>
              </button>
              <button
                type="button"
                className="btn"
                style={{ height: 56, flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}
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

            <div>
              <div className="panel-card-title" style={{ marginBottom: 10 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={12} /> {tr('최근 프로젝트 (최대 8개)', 'Recent Projects (up to 8)')}
                </span>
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

              {recentList.length === 0 ? (
                <div
                  style={{
                    border: '1px dashed var(--border-strong)',
                    borderRadius: 10,
                    padding: 36,
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: 12,
                  }}
                >
                  {tr('최근 저장된 프로젝트가 없습니다.', 'No recent projects yet.')}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
                  {recentList.map((rp) => {
                    const active = rp.path === selectedRecentPath;
                    return (
                    <button
                      key={rp.path}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRecentPath(rp.path);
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
                          width: '100%',
                          aspectRatio: '16 / 9',
                          borderRadius: 6,
                          overflow: 'hidden',
                          border: '1px solid var(--border)',
                          background: 'var(--bg-input)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 11,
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
                          fontSize: 11,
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

        {/* Step 2: Real-preview Template Picker */}
        {step === 'templates' && (
          <div ref={templatesBodyRef} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <button type="button" className="btn btn-sm" onClick={() => setStep('hub')}>
                <ArrowLeft size={13} /> {tr('뒤로', 'Back')}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ borderColor: 'var(--accent)', color: 'var(--accent)', fontWeight: 600 }}
                onClick={() => {
                  onCreateDoc(createBlankBanner());
                  onClose();
                }}
              >
                <Plus size={13} /> {tr('처음부터 직접 만들기', 'Start from Scratch')}
              </button>
            </div>

            <div className="panel-card-title">
              <span>{tr(`분야별 오리지널 레이아웃 예시 (${filteredTemplates.length} / ${STARTER_TEMPLATES.length}종) — 선택 후 편집`, `Layout Templates (${filteredTemplates.length} / ${STARTER_TEMPLATES.length}) — Select to edit`)}</span>
              <span style={{ fontWeight: 500 }}>2560 × 1440 px</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`btn btn-sm ${tplCategory === cat ? 'btn-active' : ''}`}
                  onClick={() => setTplCategory(cat)}
                >
                  {getTemplateCategoryLabel(cat, lang)}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
              {filteredTemplates.map((tpl) => {
                const active = tpl.id === selectedTplId;
                const previewSrc = templatePreviews[tpl.id];
                return (
                  <div
                    key={tpl.id}
                    data-tpl-id={tpl.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedTplId(tpl.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTplId(tpl.id);
                      }
                    }}
                    onDoubleClick={() => {
                      onCreateDoc(tpl.create());
                      onClose();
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
                      <button
                        type="button"
                        title={tr('템플릿 확대 보기', 'Zoom preview')}
                        aria-label={tr('템플릿 확대 보기', 'Zoom preview')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTplId(tpl.id);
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
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>{getTemplateNameLabel(tpl.id, tpl.name, lang)}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.25 }}>{getTemplateCategoryLabel(tpl.category, lang)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {step === 'hub'
              ? selectedRecent
                ? `${tr('선택됨', 'Selected')}: ${selectedRecent.name}`
                : tr('프로젝트 파일 형식: .artmaru', 'Project file format: .artmaru')
              : `${tr('선택됨', 'Selected')}: ${getTemplateNameLabel(selectedTpl.id, selectedTpl.name, lang)} — ${getTemplateDescLabel(selectedTpl.id, selectedTpl.description, lang)}`}
          </span>
          <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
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
            {step === 'templates' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onCreateDoc(selectedTpl.create());
                  onClose();
                }}
              >
                {tr('선택한 예시로 편집 시작', 'Use Selected Template')}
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
                {zoomRecentPreviewUrl ? (
                  <img
                    src={zoomRecentPreviewUrl}
                    alt={zoomedRecent.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {tr('미리보기가 없습니다.', 'No preview available.')}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                {zoomedRecent.path}
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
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
                    fontSize: 11,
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
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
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
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {getTemplateDescLabel(zoomedTpl.id, zoomedTpl.description, lang)}
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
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
                    onCreateDoc(zoomedTpl.create());
                    setZoomedTplId(null);
                    onClose();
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
