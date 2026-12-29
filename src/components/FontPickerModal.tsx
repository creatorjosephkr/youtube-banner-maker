import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, ExternalLink, Loader2, X } from 'lucide-react';
import { GOOGLE_KOREAN_FONTS } from '../data/defaultPresets';
import { ensureFontLoaded, isFontLoaded } from '../utils/fontLoader';
import type { FontCategory, FontItem } from '../types/editor';
import { getFontCategoryLabel, useI18n } from '../i18n';

interface FontPickerModalProps {
  embeddedCategories: FontCategory[];
  currentFamily: string;
  onSelectFont: (family: string, displayName: string, source: 'embedded' | 'google' | 'system') => void;
  onDownloadGoogleFont: (family: string) => Promise<void>;
  onClose: () => void;
}

export const FontPickerModal: React.FC<FontPickerModalProps> = ({
  embeddedCategories,
  currentFamily,
  onSelectFont,
  onDownloadGoogleFont,
  onClose,
}) => {
  const { lang, tr } = useI18n();
  const [tab, setTab] = useState<'embedded' | 'google'>('embedded');
  const [category, setCategory] = useState<string>('전체');
  const [search, setSearch] = useState('');
  const [previewText, setPreviewText] = useState(() => tr('아트마루 ArtMaru 123 한글', 'ArtMaru Banner 123 AaBb'));
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, setLoadedTick] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const allEmbedded = useMemo(
    () => embeddedCategories.flatMap((c) => c.fonts),
    [embeddedCategories]
  );

  const filteredEmbedded: FontItem[] = useMemo(() => {
    return allEmbedded.filter((f) => {
      if (category !== '전체' && f.category !== category) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          f.displayName.toLowerCase().includes(q) ||
          f.familyName.toLowerCase().includes(q) ||
          f.fileName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allEmbedded, category, search]);

  // Lazily load only embedded fonts that scroll into view
  useEffect(() => {
    if (tab !== 'embedded') return;
    const root = listRef.current;
    if (!root) return;

    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const fam = (entry.target as HTMLElement).dataset.fontFamily;
          if (!fam) continue;
          observer.unobserve(entry.target);
          if (!isFontLoaded(fam)) {
            ensureFontLoaded(fam).then((loaded) => {
              if (active && loaded) setLoadedTick((t) => t + 1);
            });
          }
        }
      },
      { root, rootMargin: '140px 0px' }
    );

    const rows = root.querySelectorAll<HTMLElement>('[data-font-family]');
    rows.forEach((el) => observer.observe(el));

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [tab, filteredEmbedded]);

  const filteredGoogle = useMemo(() => {
    if (!search.trim()) return GOOGLE_KOREAN_FONTS;
    const q = search.trim().toLowerCase();
    return GOOGLE_KOREAN_FONTS.filter(
      (g) => g.family.toLowerCase().includes(q) || g.label.toLowerCase().includes(q) || g.category.includes(q)
    );
  }, [search]);

  const handleGoogleSelect = async (family: string) => {
    setDownloading(family);
    setError(null);
    try {
      await onDownloadGoogleFont(family);
      onSelectFont(family, family, 'google');
      onClose();
    } catch (e) {
      setError(String(e));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ width: 720, height: 600 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{tr('폰트 선택 (내장 Fonts · Google Fonts 한글)', 'Select Font (Embedded · Google Fonts)')}</span>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className={`btn ${tab === 'embedded' ? 'btn-active' : ''}`}
              onClick={() => setTab('embedded')}
            >
              {tr('내장 폰트', 'Embedded Fonts')} ({allEmbedded.length})
            </button>
            <button
              type="button"
              className={`btn ${tab === 'google' ? 'btn-active' : ''}`}
              onClick={() => setTab('google')}
            >
              {tr('Google Fonts 한글', 'Google Fonts')} ({GOOGLE_KOREAN_FONTS.length})
            </button>
            <div style={{ flex: 1 }} />
            <a
              href="https://fonts.google.com/?lang=ko_Kore"
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={12} /> fonts.google.com
            </a>
          </div>

          <div className="grid-2">
            <input
              className="input"
              placeholder={tr('폰트 이름 검색...', 'Search font name...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input
              className="input"
              placeholder={tr('미리보기 문구', 'Preview text')}
              value={previewText}
              onChange={(e) => setPreviewText(e.target.value)}
            />
          </div>

          {error && <div className="badge badge-danger">{error}</div>}

          {tab === 'embedded' && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${category === '전체' ? 'btn-active' : ''}`}
                  onClick={() => setCategory('전체')}
                >
                  {tr('전체', 'All')}
                </button>
                {embeddedCategories.map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    className={`btn btn-sm ${category === cat.name ? 'btn-active' : ''}`}
                    onClick={() => setCategory(cat.name)}
                  >
                    {getFontCategoryLabel(cat.name, lang)} ({cat.fonts.length})
                  </button>
                ))}
              </div>

              <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', flex: 1 }}>
                {filteredEmbedded.length === 0 ? (
                  <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                    {allEmbedded.length === 0
                      ? tr(
                          '브라우저 미리보기 모드에서는 내장 Fonts/ 폴더가 연결되지 않습니다. Tauri 데스크톱 앱 실행 시 61종이 자동 로드됩니다.',
                          'Embedded Fonts/ folder is unavailable in browser preview mode. Run the Tauri desktop app to load all bundled fonts.'
                        )
                      : tr('검색 결과가 없습니다.', 'No matching fonts found.')}
                  </div>
                ) : (
                  filteredEmbedded.map((f) => {
                    const active = f.family === currentFamily;
                    return (
                      <button
                        key={f.id}
                        data-font-family={f.family}
                        type="button"
                        onClick={() => {
                          ensureFontLoaded(f.family);
                          onSelectFont(f.family, f.displayName, f.source);
                          onClose();
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          padding: '8px 12px',
                          borderRadius: 6,
                          border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                          background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ minWidth: 165 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{f.displayName}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                            {getFontCategoryLabel(f.category, lang)} · {f.weightLabel}
                          </div>
                        </div>
                        <div
                          style={{
                            flex: 1,
                            fontSize: 20,
                            fontFamily: `"${f.family}", "Noto Sans KR", sans-serif`,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {previewText}
                        </div>
                        {active && <Check size={15} color="var(--accent)" />}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === 'google' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', flex: 1 }}>
              {filteredGoogle.map((g) => (
                <div
                  key={g.family}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{g.label}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{getFontCategoryLabel(g.category, lang)} · ko_Kore</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={downloading !== null}
                    onClick={() => handleGoogleSelect(g.family)}
                  >
                    {downloading === g.family ? (
                      <>
                        <Loader2 size={12} className="spin" /> {tr('받는 중...', 'Downloading...')}
                      </>
                    ) : (
                      <>
                        <Download size={12} /> {tr('다운로드 및 적용', 'Download & Apply')}
                      </>
                    )}
                  </button>
                </div>
              ))}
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
