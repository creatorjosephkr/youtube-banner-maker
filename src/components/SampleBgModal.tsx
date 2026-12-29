import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, X, ZoomIn } from 'lucide-react';
import { useI18n } from '../i18n';
import { PREVIEW_IMAGE_KEYS, previewImageModules } from '../utils/previewImages';

const SIDE_PREVIEW_PANEL_W = 560;

interface SampleBgItem {
  key: string;
  name: string;
  url: string;
}

interface SampleBgModalProps {
  onSelect: (name: string, url: string) => void;
  onClose: () => void;
}

export const SampleBgModal: React.FC<SampleBgModalProps> = ({ onSelect, onClose }) => {
  const { tr } = useI18n();
  const [items, setItems] = useState<SampleBgItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<SampleBgItem | null>(null);
  const [zoomedKey, setZoomedKey] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<Record<string, { w: number; h: number }>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      PREVIEW_IMAGE_KEYS.map(async (key) => {
        const url = await previewImageModules[key]();
        const file = key.split('/').pop() || 'sample';
        const name = file.replace(/\.[^.]+$/, '');
        return { key, name, url };
      })
    )
      .then((loaded) => {
        if (!cancelled) setItems(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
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
                <span>{tr('이미지 출처: Pixabay', 'Image source: Pixabay')}</span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleApply(shownPreview)}
                >
                  {tr('배경으로 사용하기', 'Use as Background')}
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
            maxHeight: '84vh',
            flexShrink: 1,
            display: 'flex',
            flexDirection: 'column',
          }}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedKey(null);
          }}
        >
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ImageIcon size={16} color="var(--accent)" />
              <span>{tr('샘플 배경 선택', 'Choose Sample Background')}</span>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                {PREVIEW_IMAGE_KEYS.length}
              </span>
            </div>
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

          <div className="modal-body" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            {items.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40, fontSize: 13 }}>
                {tr('샘플 이미지를 불러오는 중…', 'Loading sample images…')}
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
                {tr('배경으로 사용하기', 'Use as Background')}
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
                <img
                  src={zoomedItem.url}
                  alt={zoomedItem.name}
                  onLoad={(e) => recordDims(zoomedItem.key, e.currentTarget)}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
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
                {` · ${tr('이미지 출처: Pixabay', 'Image source: Pixabay')}`}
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
                  {tr('배경으로 사용하기', 'Use as Background')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
