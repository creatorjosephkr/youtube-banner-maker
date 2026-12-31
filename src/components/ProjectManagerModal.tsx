import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FolderCog,
  FolderOpen,
  Pencil,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { isProfileDocument, type BannerDocument, type RecentProjectEntry } from '../types/editor';
import { useI18n } from '../i18n';
import { isTauri, loadProjectFile, revealInFolder } from '../services/tauriBridge';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { ensureDocumentFontsLoaded } from '../utils/fontLoader';

const SIDE_PREVIEW_W = 960;
const SIDE_PREVIEW_H = 540;
const ZOOM_W = 1920;
const ZOOM_H = 1080;

interface ProjectManagerModalProps {
  projects: RecentProjectEntry[];
  onRename: (path: string, newName: string) => Promise<void>;
  onDelete: (paths: string[]) => Promise<void>;
  onOpenProject: (path: string) => void;
  onClose: () => void;
}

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

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  projects,
  onRename,
  onDelete,
  onOpenProject,
  onClose,
}) => {
  const { lang, tr } = useI18n();
  const [kindTab, setKindTab] = useState<'banner' | 'profile'>('banner');
  const [detectedProfileMap, setDetectedProfileMap] = useState<Record<string, boolean>>({});
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [activePath, setActivePath] = useState<string | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<RecentProjectEntry | null>(null);
  const [sidePreviewUrl, setSidePreviewUrl] = useState<string | null>(null);
  const [zoomedProject, setZoomedProject] = useState<RecentProjectEntry | null>(null);
  const [zoomPreviewUrl, setZoomPreviewUrl] = useState<string | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectAllRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Drop selections for paths that no longer exist in projects
  useEffect(() => {
    const valid = new Set(projects.map((p) => p.path));
    setSelectedPaths((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((p) => {
        if (valid.has(p)) {
          next.add(p);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
    if (renamingPath && !valid.has(renamingPath)) {
      setRenamingPath(null);
      setRenameValue('');
    }
    if (activePath && !valid.has(activePath)) {
      setActivePath(null);
    }
    if (zoomedProject && !valid.has(zoomedProject.path)) {
      setZoomedProject(null);
    }
  }, [projects, renamingPath, activePath, zoomedProject]);

  // Detect document kind (banner vs profile) for legacy entries without documentKind
  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    const unknownEntries = projects.filter(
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
        for (const [p, isProf] of pairs) next[p] = isProf;
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [projects, detectedProfileMap]);

  const isProjectProfile = (rp: RecentProjectEntry) => {
    if (rp.documentKind === 'profile') return true;
    if (rp.documentKind === 'banner') return false;
    return Boolean(detectedProfileMap[rp.path]);
  };

  const bannerProjects = useMemo(
    () => projects.filter((rp) => !isProjectProfile(rp)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, detectedProfileMap]
  );
  const profileProjects = useMemo(
    () => projects.filter((rp) => isProjectProfile(rp)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, detectedProfileMap]
  );
  const filteredProjects = kindTab === 'profile' ? profileProjects : bannerProjects;

  const activeProject = useMemo(
    () => (activePath ? filteredProjects.find((p) => p.path === activePath) ?? null : null),
    [filteredProjects, activePath]
  );

  // Keep the last selected project visible during the collapse animation
  useEffect(() => {
    if (activeProject) {
      setPreviewSnapshot(activeProject);
    }
  }, [activeProject]);

  const previewOpen = Boolean(activeProject);
  const shownPreview = activeProject ?? previewSnapshot;

  // Render crisp preview for active project side panel
  useEffect(() => {
    if (!activeProject) {
      setSidePreviewUrl(null);
      return;
    }
    let cancelled = false;
    setSidePreviewUrl(activeProject.thumbnailDataUrl || null);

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
      setSidePreviewUrl(canvas.toDataURL('image/png'));
    };

    loadProjectFile(activeProject.path)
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
  }, [activeProject]);

  // Load high-resolution preview when zoom lightbox is open
  useEffect(() => {
    if (!zoomedProject) {
      setZoomPreviewUrl(null);
      return;
    }
    let cancelled = false;
    setZoomPreviewUrl(zoomedProject.thumbnailDataUrl || null);

    if (!isTauri()) return;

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
      setZoomPreviewUrl(canvas.toDataURL('image/png'));
    };

    loadProjectFile(zoomedProject.path)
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

    return () => {
      cancelled = true;
    };
  }, [zoomedProject]);

  const selectedCount = selectedPaths.size;
  const allSelected = filteredProjects.length > 0 && filteredProjects.every((p) => selectedPaths.has(p.path));
  const someSelected = selectedCount > 0 && !allSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  useEffect(() => {
    if (renamingPath && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingPath]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (zoomedProject) {
          setZoomedProject(null);
        } else if (renamingPath) {
          setRenamingPath(null);
          setRenameValue('');
        } else if (confirmDeleteOpen) {
          setConfirmDeleteOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedProject, renamingPath, confirmDeleteOpen, onClose]);

  const selectedList = useMemo(
    () => filteredProjects.filter((p) => selectedPaths.has(p.path)),
    [filteredProjects, selectedPaths]
  );

  const openTargetProject = activeProject ?? (selectedList.length === 1 ? selectedList[0] : null);

  const toggleAll = () => {
    setErrorMsg(null);
    setConfirmDeleteOpen(false);
    if (allSelected) {
      setSelectedPaths(new Set());
    } else {
      setSelectedPaths(new Set(filteredProjects.map((p) => p.path)));
    }
  };

  const toggleOne = (path: string) => {
    setErrorMsg(null);
    setConfirmDeleteOpen(false);
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const startRename = (entry?: RecentProjectEntry) => {
    const target = entry ?? (selectedList.length === 1 ? selectedList[0] : null);
    if (!target) return;
    setErrorMsg(null);
    setConfirmDeleteOpen(false);
    setRenamingPath(target.path);
    setRenameValue(target.name);
  };

  const cancelRename = () => {
    setRenamingPath(null);
    setRenameValue('');
    setErrorMsg(null);
  };

  const submitRename = async () => {
    if (!renamingPath || busy) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setErrorMsg(tr('프로젝트 이름을 입력하세요.', 'Please enter a project name.'));
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await onRename(renamingPath, trimmed);
      setRenamingPath(null);
      setRenameValue('');
    } catch (e) {
      setErrorMsg(String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (selectedList.length === 0 || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onDelete(selectedList.map((p) => p.path));
      setSelectedPaths(new Set());
      if (activePath && selectedList.some((p) => p.path === activePath)) {
        setActivePath(null);
      }
      setConfirmDeleteOpen(false);
    } catch (e) {
      setErrorMsg(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 1100, background: 'rgba(8, 10, 16, 0.72)' }}
      onMouseDown={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="modal-card"
        style={{
          width: previewOpen ? 1160 : 920,
          maxWidth: '95vw',
          maxHeight: '86vh',
          transition: 'width 260ms ease-in-out',
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => {
          if (!renamingPath) setActivePath(null);
        }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FolderCog size={16} color="var(--accent)" />
            <span>{tr('프로젝트 관리', 'Manage Projects')}</span>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onClose}
            disabled={busy}
            title={tr('닫기', 'Close')}
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Action Toolbar */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'inline-flex',
                  gap: 4,
                  background: 'var(--bg-input)',
                  padding: 2,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                }}
              >
                <button
                  type="button"
                  className={`btn btn-sm ${kindTab === 'banner' ? 'btn-active' : ''}`}
                  style={{ height: 24, fontSize: 12, padding: '0 10px', border: 'none' }}
                  onClick={() => {
                    setKindTab('banner');
                    setSelectedPaths(new Set());
                    setActivePath(null);
                    setConfirmDeleteOpen(false);
                    setRenamingPath(null);
                  }}
                >
                  {tr('배너', 'Banner')} ({bannerProjects.length})
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${kindTab === 'profile' ? 'btn-active' : ''}`}
                  style={{ height: 24, fontSize: 12, padding: '0 10px', border: 'none' }}
                  onClick={() => {
                    setKindTab('profile');
                    setSelectedPaths(new Set());
                    setActivePath(null);
                    setConfirmDeleteOpen(false);
                    setRenamingPath(null);
                  }}
                >
                  {tr('프로필', 'Profile')} ({profileProjects.length})
                </button>
              </div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  color: 'var(--text-primary)',
                  cursor: filteredProjects.length > 0 ? 'pointer' : 'default',
                  userSelect: 'none',
                }}
              >
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  disabled={filteredProjects.length === 0 || busy}
                  style={{ width: 15, height: 15, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
                <span>{tr('전체 선택', 'Select All')}</span>
              </label>
              {selectedCount > 0 && (
                <span style={{ fontSize: 12.5, color: 'var(--accent-text)', fontWeight: 600 }}>
                  {tr(`${selectedCount}개 선택됨`, `${selectedCount} selected`)}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={selectedCount !== 1 || busy}
                onClick={() => startRename()}
              >
                <Pencil size={13} />
                <span>{tr('이름 바꾸기', 'Rename')}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={selectedCount === 0 || busy}
                onClick={() => {
                  setErrorMsg(null);
                  setRenamingPath(null);
                  setConfirmDeleteOpen(true);
                }}
                style={{
                  color: selectedCount > 0 ? '#ef4444' : undefined,
                  borderColor: selectedCount > 0 ? 'rgba(239, 68, 68, 0.45)' : undefined,
                }}
              >
                <Trash2 size={13} />
                <span>{tr('삭제', 'Delete')}</span>
              </button>
            </div>
          </div>

          {/* Delete Confirmation Banner */}
          {confirmDeleteOpen && selectedList.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid rgba(239, 68, 68, 0.45)',
                background: 'rgba(239, 68, 68, 0.1)',
                fontSize: 13,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)' }}>
                <AlertTriangle size={15} color="#ef4444" style={{ flexShrink: 0 }} />
                <span>
                  {tr(
                    `선택한 ${selectedList.length}개 프로젝트 파일을 디스크에서 영구 삭제하시겠습니까?`,
                    `Permanently delete ${selectedList.length} selected project file(s) from disk?`
                  )}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  {tr('취소', 'Cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={handleConfirmDelete}
                  style={{
                    background: '#ef4444',
                    borderColor: '#ef4444',
                    color: '#ffffff',
                    fontWeight: 600,
                  }}
                >
                  {tr('삭제 확인', 'Confirm Delete')}
                </button>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid rgba(239, 68, 68, 0.45)',
                background: 'rgba(239, 68, 68, 0.08)',
                color: '#ef4444',
                fontSize: 13,
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Main Content: animated left preview panel + right project list */}
          <div style={{ display: 'flex', alignItems: 'stretch', minHeight: 0 }}>
            {/* Expandable Left Preview Panel */}
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: previewOpen ? 300 : 0,
                marginRight: previewOpen ? 12 : 0,
                opacity: previewOpen ? 1 : 0,
                overflow: 'hidden',
                flexShrink: 0,
                pointerEvents: previewOpen ? 'auto' : 'none',
                transition: 'width 260ms ease-in-out, margin-right 260ms ease-in-out, opacity 220ms ease-in-out',
              }}
            >
              {shownPreview && (
                <div
                  style={{
                    width: 300,
                    height: '100%',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--bg-surface)',
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    transform: previewOpen ? 'translateX(0)' : 'translateX(-16px)',
                    transition: 'transform 260ms ease-in-out',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: isProjectProfile(shownPreview) ? '1 / 1' : '16 / 9',
                      borderRadius: 8,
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
                    {sidePreviewUrl || shownPreview.thumbnailDataUrl ? (
                      <img
                        src={sidePreviewUrl || shownPreview.thumbnailDataUrl || undefined}
                        alt={shownPreview.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      'PROJ'
                    )}
                    <button
                      type="button"
                      title={tr('미리보기 크게 보기', 'Enlarge preview')}
                      aria-label={tr('미리보기 크게 보기', 'Enlarge preview')}
                      onClick={() => setZoomedProject(shownPreview)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        bottom: 8,
                        width: 30,
                        height: 30,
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
                      <ZoomIn size={15} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                    <div
                      title={shownPreview.name}
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        wordBreak: 'break-word',
                      }}
                    >
                      {shownPreview.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('저장 날짜', 'Saved Date')}</div>
                      <div style={{ fontVariantNumeric: 'tabular-nums' }}>{formatSavedDate(shownPreview.updatedAt, lang)}</div>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('위치 (경로)', 'Location')}</div>
                      <div
                        title={shownPreview.path}
                        style={{
                          wordBreak: 'break-all',
                          lineHeight: 1.35,
                        }}
                      >
                        {shownPreview.path}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Project List Table */}
            <div style={{ flex: 1, minWidth: 0 }}>
          {filteredProjects.length === 0 ? (
            <div
              style={{
                border: '1px dashed var(--border-strong)',
                borderRadius: 10,
                padding: 40,
                height: 509,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: 13,
              }}
            >
              {kindTab === 'profile'
                ? tr('저장된 프로필 프로젝트가 없습니다.', 'No saved profile projects.')
                : tr('저장된 배너 프로젝트가 없습니다.', 'No saved banner projects.')}
            </div>
          ) : (
            <div
              style={{
                border: '1px solid var(--border)',
                borderRadius: 10,
                overflow: 'hidden',
                background: 'var(--bg-surface)',
              }}
            >
              {/* Column Header */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '32px 68px minmax(120px, 1fr) minmax(150px, 1.3fr) 128px 64px',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 12px',
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  borderBottom: '1px solid var(--border)',
                  background: 'var(--bg-input)',
                }}
              >
                <span />
                <span>{tr('미리보기', 'Preview')}</span>
                <span>{tr('프로젝트 이름', 'Name')}</span>
                <span>{tr('위치 (경로)', 'Location')}</span>
                <span>{tr('저장 날짜', 'Saved Date')}</span>
                <span style={{ textAlign: 'right' }}>{tr('작업', 'Actions')}</span>
              </div>

              {/* Rows */}
              <div style={{ height: 472, overflowY: 'auto' }}>
                {filteredProjects.map((rp) => {
                  const checked = selectedPaths.has(rp.path);
                  const isActive = activePath === rp.path;
                  const isRenaming = renamingPath === rp.path;
                  const isProf = isProjectProfile(rp);
                  return (
                    <div
                      key={rp.path}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isRenaming) setActivePath(rp.path);
                      }}
                      onDoubleClick={() => {
                        if (!isRenaming) onOpenProject(rp.path);
                      }}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '32px 68px minmax(120px, 1fr) minmax(150px, 1.3fr) 128px 64px',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 12px',
                        borderBottom: '1px solid var(--border)',
                        borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent',
                        background: isActive || checked ? 'var(--accent-soft)' : 'transparent',
                        cursor: isRenaming ? 'default' : 'pointer',
                        fontSize: 13,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={busy}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleOne(rp.path)}
                        aria-label={rp.name}
                        style={{ width: 15, height: 15, accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />

                      <div
                        style={{
                          width: isProf ? 42 : 64,
                          height: isProf ? 42 : 36,
                          margin: isProf ? '0 auto' : undefined,
                          borderRadius: 5,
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
                          <img
                            src={rp.thumbnailDataUrl}
                            alt={rp.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        ) : (
                          'PROJ'
                        )}
                      </div>

                      <div style={{ minWidth: 0 }}>
                        {isRenaming ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                            <input
                              ref={renameInputRef}
                              type="text"
                              value={renameValue}
                              disabled={busy}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void submitRename();
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelRename();
                                }
                              }}
                              style={{
                                width: '100%',
                                height: 26,
                                padding: '0 6px',
                                borderRadius: 5,
                                border: '1px solid var(--accent)',
                                background: 'var(--bg-input)',
                                color: 'var(--text-primary)',
                                fontSize: 13,
                                outline: 'none',
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-icon btn-sm"
                              disabled={busy}
                              onClick={() => void submitRename()}
                              title={tr('저장', 'Save')}
                            >
                              <Check size={13} color="var(--accent)" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-icon btn-sm"
                              disabled={busy}
                              onClick={cancelRename}
                              title={tr('취소', 'Cancel')}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <div
                            title={rp.name}
                            style={{
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {rp.name}
                          </div>
                        )}
                      </div>

                      <div
                        title={rp.path}
                        style={{
                          fontSize: 12.5,
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rp.path}
                      </div>

                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--text-muted)',
                          whiteSpace: 'nowrap',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatSavedDate(rp.updatedAt, lang)}
                      </div>

                      <div
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isTauri() && (
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            disabled={busy}
                            onClick={() => void revealInFolder(rp.path)}
                            title={tr('폴더에서 보기', 'Reveal in Folder')}
                          >
                            <FolderOpen size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          disabled={busy}
                          onClick={() => startRename(rp)}
                          title={tr('이름 바꾸기', 'Rename')}
                        >
                          <Pencil size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {tr(
              `전체 ${projects.length}개 프로젝트 · 클릭으로 미리보기 · 더블클릭으로 열기`,
              `${projects.length} total project(s) · Click to preview · Double-click to open`
            )}
          </span>
          <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!openTargetProject || busy}
              onClick={() => {
                if (openTargetProject) onOpenProject(openTargetProject.path);
              }}
            >
              {tr('프로젝트 열기', 'Open Project')}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={onClose}>
              {tr('닫기', 'Close')}
            </button>
          </div>
        </div>
      </div>

      {/* Enlarged Project Preview Lightbox */}
      {zoomedProject && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1200, background: 'rgba(8, 10, 16, 0.8)' }}
          onMouseDown={(e) => {
            e.stopPropagation();
            setZoomedProject(null);
          }}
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
                  {zoomedProject.name}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => setZoomedProject(null)}
                title={tr('닫기', 'Close')}
              >
                <X size={15} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  width: '100%',
                  aspectRatio: isProjectProfile(zoomedProject) ? '1 / 1' : '16 / 9',
                  maxWidth: isProjectProfile(zoomedProject) ? 560 : undefined,
                  margin: isProjectProfile(zoomedProject) ? '0 auto' : undefined,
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
                    alt={zoomedProject.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {tr('미리보기가 없습니다.', 'No preview available.')}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                {zoomedProject.path}
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                {formatSavedDate(zoomedProject.updatedAt, lang)}
              </span>
              <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onOpenProject(zoomedProject.path);
                    setZoomedProject(null);
                  }}
                >
                  {tr('프로젝트 열기', 'Open Project')}
                </button>
                <button type="button" className="btn" onClick={() => setZoomedProject(null)}>
                  {tr('닫기', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
