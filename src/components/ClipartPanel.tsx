import React, { useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { BUILTIN_CLIPART } from '../data/defaultClipart';
import type { ClipartItem } from '../types/editor';
import { getClipartCategoryLabel, getClipartNameLabel, useI18n } from '../i18n';

interface ClipartModalProps {
  customItems: ClipartItem[];
  onInsert: (item: ClipartItem) => void;
  onAddCustom: (name: string, format: 'svg' | 'png', dataUrl: string) => Promise<void>;
  onDeleteCustom: (id: string) => Promise<void>;
  onClose: () => void;
}

export const ClipartModal: React.FC<ClipartModalProps> = ({
  customItems,
  onInsert,
  onAddCustom,
  onDeleteCustom,
  onClose,
}) => {
  const { lang, tr } = useI18n();
  const [category, setCategory] = useState<string>('전체');
  const [search, setSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const allItems = useMemo(() => [...customItems, ...BUILTIN_CLIPART], [customItems]);
  const categories = useMemo(() => {
    const set = new Set<string>(['전체', '내 클립아트']);
    allItems.forEach((i) => set.add(i.category));
    return Array.from(set);
  }, [allItems]);

  const filtered = allItems.filter((i) => {
    if (category === '내 클립아트' && !i.isCustom) return false;
    if (category !== '전체' && category !== '내 클립아트' && i.category !== category) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const label = getClipartNameLabel(i.id, i.name, lang).toLowerCase();
      if (!i.name.toLowerCase().includes(q) && !label.includes(q)) return false;
    }
    return true;
  });

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const ext = file.name.toLowerCase().endsWith('.svg') ? 'svg' : 'png';
      const reader = new FileReader();
      await new Promise<void>((resolve) => {
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            await onAddCustom(file.name.replace(/\.(svg|png)$/i, ''), ext, reader.result);
          }
          resolve();
        };
        reader.readAsDataURL(file);
      });
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ width: 'min(1020px, 95vw)', height: 'min(700px, 90vh)' }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{tr('클립아트 라이브러리', 'Clipart Library')}</span>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'hidden', flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
            <input
              className="input"
              placeholder={tr('클립아트 검색...', 'Search clipart...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: 1 }}
            />
            <input
              ref={fileRef}
              type="file"
              accept=".svg,.png,image/svg+xml,image/png"
              multiple
              hidden
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
              <Plus size={14} /> {tr('사용자 클립아트 등록 (SVG/PNG)', 'Upload Clipart (SVG/PNG)')}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 5, overflowX: 'auto', flexShrink: 0, paddingBottom: 2 }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${category === cat ? 'btn-active' : ''}`}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                onClick={() => setCategory(cat)}
              >
                {getClipartCategoryLabel(cat, lang)}
              </button>
            ))}
          </div>

          {/* Drag & drop register area */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFiles(e.dataTransfer.files);
            }}
            style={{
              flexShrink: 0,
              border: '1px dashed var(--border-strong)',
              borderRadius: 8,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              color: 'var(--text-secondary)',
              fontSize: 12.5,
            }}
          >
            <Upload size={13} /> {tr('SVG / PNG 파일을 여기에 끌어다 놓아 사용자 클립아트로 등록할 수 있습니다.', 'Drag & drop SVG / PNG files here to add them to your clipart.')}
          </div>

          <div className="clipart-grid" style={{ gridTemplateColumns: 'repeat(8, 1fr)', flex: 1, minHeight: 0, overflowY: 'auto', alignContent: 'start' }}>
            {filtered.map((item) => {
              const displayName = getClipartNameLabel(item.id, item.name, lang);
              return (
                <div
                  key={item.id}
                  className="clipart-tile checker-bg"
                  title={displayName}
                  onClick={() => {
                    onInsert(item);
                    onClose();
                  }}
                >
                  <img src={item.src} alt={displayName} style={{ width: '82%', height: '82%', objectFit: 'contain' }} />
                  {item.isCustom && (
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      style={{
                        position: 'absolute',
                        top: 3,
                        right: 3,
                        width: 20,
                        height: 20,
                        background: 'rgba(0,0,0,0.65)',
                        color: '#fff',
                        border: 'none',
                      }}
                      title={tr('삭제', 'Delete')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustom(item.id);
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28, fontSize: 13 }}>
              {tr('표시할 클립아트가 없습니다.', 'No clipart to display.')}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {tr('닫기', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
