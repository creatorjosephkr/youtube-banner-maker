import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { PREVIEW_IMAGE_KEYS, previewImageModules } from '../utils/previewImages';

interface SampleBgModalProps {
  onSelect: (name: string, url: string) => void;
  onClose: () => void;
}

export const SampleBgModal: React.FC<SampleBgModalProps> = ({ onSelect, onClose }) => {
  const { tr } = useI18n();
  const [items, setItems] = useState<{ key: string; name: string; url: string }[]>([]);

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

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width: 780, maxWidth: '94vw', maxHeight: '84vh' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ImageIcon size={16} color="var(--accent)" />
            <span>{tr('샘플 배경 선택', 'Choose Sample Background')}</span>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 500 }}>
              {PREVIEW_IMAGE_KEYS.length}
            </span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <span>{tr('닫기', 'Close')}</span>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto', maxHeight: 'calc(84vh - 108px)' }}>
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
              {items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onSelect(item.name, item.url);
                    onClose();
                  }}
                  title={item.name}
                  style={{
                    border: '1px solid var(--border)',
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
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className="modal-footer"
          style={{ justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}
        >
          <span>{tr('이미지 출처: 픽사베이(Pixabay)', 'Image source: Pixabay')}</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            {tr('취소', 'Cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};
