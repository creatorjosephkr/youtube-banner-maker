import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Plus, Trash2, X, ZoomIn } from 'lucide-react';
import { useI18n } from '../i18n';
import { PREVIEW_IMAGE_KEYS, previewImageModules } from '../utils/previewImages';
import {
  addLibraryImage,
  deleteLibraryImage,
  isTauri,
  listLibraryImages,
  pickImagePaths,
  readFileAsDataUrl,
  type LibraryImageItem,
} from '../services/tauriBridge';

const SIDE_PREVIEW_PANEL_W = 560;

interface SampleBgItem {
  key: string;
  id?: string;
  name: string;
  url: string;
  isUser?: boolean;
}

interface SampleBgModalProps {
  mode?: 'background' | 'layer';
  initialTab?: 'sample' | 'user';
  onSelect: (name: string, url: string) => void;
  onClose: () => void;
}

export const SampleBgModal: React.FC<SampleBgModalProps> = ({
  mode = 'background',
  initialTab = 'sample',
  onSelect,
  onClose,
}) => {
  const { tr } = useI18n();
  const [activeTab, setActiveTab] = useState<'sample' | 'user'>(initialTab);
  const [sampleItems, setSampleItems] = useState<SampleBgItem[]>([]);
  const [userItems, setUserItems] = useState<SampleBgItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<SampleBgItem | null>(null);
  const [zoomedKey, setZoomedKey] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<Record<string, { w: number; h: number }>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const items = activeTab === 'user' ? userItems : sampleItems;
  const applyLabel =
    mode === 'layer'
      ? tr('캔버스에 추가', 'Add to Canvas')
      : tr('배경으로 사용하기', 'Use as Background');

  const refreshUserImages = useCallback(() => {
    listLibraryImages()
      .then((list: LibraryImageItem[]) => {
        setUserItems(
          list.map((it) => ({
            key: `user:${it.id}`,
            id: it.id,
            name: it.name,
            url: it.dataUrl,
            isUser: true,
          }))
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshUserImages();
  }, [refreshUserImages]);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      PREVIEW_IMAGE_KEYS.map(async (key) => {
        const url = await previewImageModules[key]();
        const file = key.split('/').pop() || 'sample';
        const name = file.replace(/\.[^.]+$/, '');
        return { key, name, url, isUser: false };
      })
    )
      .then((loaded) => {
        if (!cancelled) setSampleItems(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUploadUserImages = async () => {
    if (!isTauri()) {
      fileInputRef.current?.click();
      return;
    }
    setUploading(true);
    try {
      const paths = await pickImagePaths();
      for (const p of paths) {
        const dataUrl = await readFileAsDataUrl(p);
        const name = p.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || tr('이미지', 'Image');
        await addLibraryImage(name, dataUrl);
      }
      if (paths.length > 0) {
        setActiveTab('user');
        refreshUserImages();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleWebFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('read failed'));
          reader.readAsDataURL(file);
        });
        await addLibraryImage(file.name.replace(/\.[^.]+$/, ''), dataUrl);
      }
      setActiveTab('user');
      refreshUserImages();
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteUserImage = async (item: SampleBgItem) => {
    if (!item.id) return;
    await deleteLibraryImage(item.id);
    if (selectedKey === item.key) setSelectedKey(null);
    if (zoomedKey === item.key) setZoomedKey(null);
    refreshUserImages();
  };

  const selectedItem = useMemo(
    () => (selectedKey ? items.find((it) => it.key === selectedKey) ?? null : null),
    [items, selectedKey]
  );

  const zoomedIndex = useMemo(
    () => (zoomedKey ? items.findIndex((it) => it.key === zoomedKey) : -1),
    [items, zoomedKey]
  );
  const zoomedItem = zoomedIndex >= 0 ? items[zoomedIndex] : null;

  useEffect(() => {
    if (selectedItem) {
      setPreviewSnapshot(selectedItem);
    }
  }, [selectedItem]);

  const sidePreviewOpen = Boolean(selectedItem);
  const shownPreview = selectedItem ?? previewSnapshot;

  const handleApply = useCallback(
    (item: SampleBgItem) => {
      onSelect(item.name, item.url);
      onClose();
    },
    [onSelect, onClose]
  );

  const stepZoom = useCallback(
    (delta: number) => {
      if (items.length <= 1 || zoomedIndex < 0) return;
      const next = items[(zoomedIndex + delta + items.length) % items.length];
      if (!next) return;
      setSelectedKey(next.key);
      setZoomedKey(next.key);
    },
    [items, zoomedIndex]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (zoomedKey) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setZoomedKey(null);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepZoom(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepZoom(1);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (selectedKey) {
          setSelectedKey(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedKey, selectedKey, stepZoom, onClose]);

  const recordDims = useCallback((key: string, img: HTMLImageElement) => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    setImageDims((prev) => {
      const existing = prev[key];
      if (existing && existing.w === img.naturalWidth && existing.h === img.naturalHeight) return prev;
      return { ...prev, [key]: { w: img.naturalWidth, h: img.naturalHeight } };
    });
  }, []);

  const shownDims = shownPreview ? imageDims[shownPreview.key] : undefined;
  const zoomedDims = zoomedItem ? imageDims[zoomedItem.key] : undefined;

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (selectedKey) {
          setSelectedKey(null);
        } else {
          onClose();
        }
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'center',
          maxWidth: '96vw',
          maxHeight: '88vh',
        }}
      >
        {/* Separate Animated Left Preview Window */}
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
          {shownPreview && (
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
                transform: sidePreviewOpen ? 'translateX(0)' : 'translateX(-20px)',
                transition: 'transform 260ms ease-in-out',
              }}
            >
              <div className="modal-header" style={{ flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span
                    title={shownPreview.name}
                    style={{
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {shownPreview.name}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setSelectedKey(null)}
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
                  }}
                >
                  <img
                    src={shownPreview.url}
                    alt={shownPreview.name}
                    onLoad={(e) => recordDims(shownPreview.key, e.currentTarget)}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                  <button
                    type="button"
                    title={tr('크게 보기', 'Zoom preview')}
                    aria-label={tr('크게 보기', 'Zoom preview')}
                    onClick={() => setZoomedKey(shownPreview.key)}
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
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('파일명', 'File Name')}</div>
                    <div style={{ color: 'var(--text-primary)', wordBreak: 'break-all', lineHeight: 1.4 }}>
                      {shownPreview.name}
                    </div>
                  </div>
                  {shownDims && (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      <div style={{ fontWeight: 600, marginBottom: 2 }}>{tr('해상도', 'Resolution')}</div>
                      <div style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                        {shownDims.w} × {shownDims.h} px
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div
                className="modal-footer"
                style={{
                  flexShrink: 0,
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12.5,
                  color: 'var(--text-muted)',
                }}
              >
                <span>{shownPreview.isUser ? tr('사용자 등록 이미지', 'My Image') : tr('이미지 출처: Pixabay', 'Image source: Pixabay')}</span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleApply(shownPreview)}
                >
                  {applyLabel}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main Sample Background Picker Window */}
        <div
          className="modal-card"
          style={{
            width: 820,
            maxWidth: '94vw',
            height: 628,
            maxHeight: '88vh',
            flexShrink: 1,
            display: 'flex',
            flexDirection: 'column',
          }}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedKey(null);
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              handleWebFileUpload(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ImageIcon size={16} color="var(--accent)" />
              <span>{tr('이미지 보관함', 'Image Library')}</span>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                {items.length}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={uploading}
                onClick={(e) => {
                  e.stopPropagation();
                  handleUploadUserImages();
                }}
              >
                <Plus size={13} /> {uploading ? tr('등록 중...', 'Adding...') : tr('이미지 등록', 'Add Image')}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                title={tr('닫기', 'Close')}
              >
                <span>{tr('닫기', 'Close')}</span>
                <X size={14} />
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px 0',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg-panel)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'sample' ? 'btn-active' : ''}`}
              style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, height: 32, padding: '0 14px' }}
              onClick={() => {
                setActiveTab('sample');
                setSelectedKey(null);
              }}
            >
              {tr('샘플 이미지', 'Sample Images')} ({sampleItems.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'user' ? 'btn-active' : ''}`}
              style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, height: 32, padding: '0 14px' }}
              onClick={() => {
                setActiveTab('user');
                setSelectedKey(null);
              }}
            >
              {tr('사용자 등록 이미지', 'My Images')} ({userItems.length})
            </button>
          </div>

          <div className="modal-body" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            {items.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 48, fontSize: 13.5, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <span>
                  {activeTab === 'user'
                    ? tr('등록된 사용자 이미지가 없습니다. [이미지 등록] 버튼이나 캔버스 이미지 우클릭으로 추가해 보세요.', 'No user images yet. Click [Add Image] or right-click a canvas image to save it here.')
                    : tr('샘플 이미지를 불러오는 중…', 'Loading sample images…')}
                </span>
                {activeTab === 'user' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUploadUserImages();
                    }}
                  >
                    <Plus size={13} /> {tr('이미지 등록하기', 'Upload Image')}
                  </button>
                )}
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 10,
                }}
              >
                {items.map((item) => {
                  const active = item.key === selectedKey;
                  return (
                    <div
                      key={item.key}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedKey(item.key);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleApply(item);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          setSelectedKey(item.key);
                        }
                      }}
                      title={item.name}
                      style={{
                        border: active ? '2px solid var(--accent)' : '1px solid var(--border)',
                        boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                        borderRadius: 8,
                        overflow: 'hidden',
                        padding: 0,
                        background: 'var(--bg-input)',
                        cursor: 'pointer',
                        aspectRatio: '16 / 9',
                        position: 'relative',
                      }}
                    >
                      <img
                        src={item.url}
                        alt={item.name}
                        loading="lazy"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {item.isUser && (
                        <button
                          type="button"
                          title={tr('삭제', 'Delete')}
                          aria-label={tr('삭제', 'Delete')}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteUserImage(item);
                          }}
                          onDoubleClick={(e) => e.stopPropagation()}
                          style={{
                            position: 'absolute',
                            left: 6,
                            bottom: 6,
                            width: 26,
                            height: 26,
                            borderRadius: 7,
                            border: '1px solid rgba(255,255,255,0.28)',
                            background: 'rgba(220, 38, 38, 0.82)',
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            padding: 0,
                            backdropFilter: 'blur(4px)',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        title={tr('크게 보기', 'Zoom preview')}
                        aria-label={tr('크게 보기', 'Zoom preview')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedKey(item.key);
                          setZoomedKey(item.key);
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
                  );
                })}
              </div>
            )}
          </div>

          <div
            className="modal-footer"
            style={{ justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
              {selectedItem
                ? `${tr('선택됨', 'Selected')}: ${selectedItem.name}`
                : activeTab === 'user'
                  ? tr('사용자 등록 이미지 및 AI 생성 이미지를 보관합니다.', 'Stores your uploaded and AI-generated images.')
                  : tr('이미지 출처: 픽사베이(Pixabay)', 'Image source: Pixabay')}
            </span>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="btn btn-sm" onClick={onClose}>
                {tr('취소', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={!selectedItem}
                onClick={() => {
                  if (selectedItem) handleApply(selectedItem);
                }}
              >
                {applyLabel}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Enlarged Sample Image Lightbox */}
      {zoomedItem && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1100, background: 'rgba(8, 10, 16, 0.78)' }}
          onClick={(e) => {
            e.stopPropagation();
            setZoomedKey(null);
          }}
        >
          <div
            className="modal-card"
            style={{ width: 980, maxWidth: '94vw', maxHeight: '92vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <ZoomIn size={15} color="var(--accent)" />
                <span style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {zoomedItem.name}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => setZoomedKey(null)}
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
                  minHeight: 320,
                  maxHeight: 'calc(92vh - 180px)',
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid var(--border-strong)',
                  background: '#121318',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  src={zoomedItem.url}
                  alt={zoomedItem.name}
                  onLoad={(e) => recordDims(zoomedItem.key, e.currentTarget)}
                  style={{
                    maxWidth: '100%',
                    maxHeight: 'calc(92vh - 180px)',
                    width: 'auto',
                    height: 'auto',
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
                {items.length > 1 && zoomedIndex >= 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => stepZoom(-1)}
                      title={tr('이전 이미지 (←)', 'Previous image (←)')}
                      aria-label={tr('이전 이미지', 'Previous image')}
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
                      title={tr('다음 이미지 (→)', 'Next image (→)')}
                      aria-label={tr('다음 이미지', 'Next image')}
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
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                {zoomedIndex >= 0 ? `${zoomedIndex + 1} / ${items.length}` : ''}
                {zoomedDims ? ` · ${zoomedDims.w} × ${zoomedDims.h} px` : ''}
                {zoomedItem.isUser ? ` · ${tr('사용자 등록 이미지', 'My Image')}` : ` · ${tr('이미지 출처: Pixabay', 'Image source: Pixabay')}`}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setZoomedKey(null)}>
                  {tr('닫기', 'Close')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setZoomedKey(null);
                    handleApply(zoomedItem);
                  }}
                >
                  {applyLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
