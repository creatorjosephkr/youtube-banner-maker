import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Download, Loader2, Search, Trash2 } from 'lucide-react';
import { GOOGLE_KOREAN_FONTS } from '../data/defaultPresets';
import { ensureFontLoaded, isFontLoaded } from '../utils/fontLoader';
import type { FontCategory } from '../types/editor';
import { getFontCategoryLabel, useI18n } from '../i18n';

interface FontOption {
  id: string;
  family: string;
  displayName: string;
  category: string;
  weightLabel?: string;
  source: 'embedded' | 'google';
}

interface FontDropdownProps {
  embeddedCategories: FontCategory[];
  currentFamily: string;
  currentDisplayName: string;
  onPreviewFont: (family: string, displayName: string, source: 'embedded' | 'google' | 'system') => void;
  onCommitFont: (family: string, displayName: string, source: 'embedded' | 'google' | 'system') => void;
  onCancelPreview: () => void;
  onDownloadGoogleFont: (family: string) => Promise<void>;
  onDeleteGoogleFont?: (family: string) => Promise<void>;
}

export const FontDropdown: React.FC<FontDropdownProps> = ({
  embeddedCategories,
  currentFamily,
  currentDisplayName,
  onPreviewFont,
  onCommitFont,
  onCancelPreview,
  onDownloadGoogleFont,
  onDeleteGoogleFont,
}) => {
  const { lang, tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'embedded' | 'google'>('embedded');
  const [category, setCategory] = useState<string>('전체');
  const [search, setSearch] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, setLoadedTick] = useState(0);
  const [popPos, setPopPos] = useState<{ top: number; left: number; width: number; maxHeight: number }>({
    top: 120,
    left: 100,
    width: 292,
    maxHeight: 360,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const previewedRef = useRef(false);
  const previewedItemRef = useRef<FontOption | null>(null);

  const downloadedGoogleFamilies = useMemo(() => {
    const set = new Set<string>();
    for (const c of embeddedCategories) {
      for (const f of c.fonts) {
        if (f.source === 'google') set.add(f.family);
      }
    }
    return set;
  }, [embeddedCategories]);

  const allEmbedded: FontOption[] = useMemo(
    () =>
      embeddedCategories.flatMap((c) =>
        c.fonts.map((f) => ({
          id: f.id,
          family: f.family,
          displayName: f.displayName,
          category: f.category,
          weightLabel: f.weightLabel,
          source: 'embedded' as const,
        }))
      ),
    [embeddedCategories]
  );

  const filteredEmbedded = useMemo(() => {
    return allEmbedded.filter((f) => {
      if (category !== '전체' && f.category !== category) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return f.displayName.toLowerCase().includes(q) || f.family.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allEmbedded, category, search]);

  const filteredGoogle: FontOption[] = useMemo(() => {
    const base = GOOGLE_KOREAN_FONTS.map((g) => ({
      id: `g-${g.family}`,
      family: g.family,
      displayName: g.label,
      category: g.category,
      weightLabel: 'Google Fonts',
      source: 'google' as const,
    }));
    if (!search.trim()) return base;
    const q = search.trim().toLowerCase();
    return base.filter(
      (g) => g.family.toLowerCase().includes(q) || g.displayName.toLowerCase().includes(q) || g.category.includes(q)
    );
  }, [search]);

  const activeList = tab === 'embedded' ? filteredEmbedded : filteredGoogle;

  // Position popover below the button (clamped within viewport)
  const computePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.max(288, Math.min(312, rect.width + 20));
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    if (spaceBelow >= 260 || spaceBelow >= spaceAbove) {
      setPopPos({ top: rect.bottom + 4, left, width, maxHeight: Math.min(400, spaceBelow) });
    } else {
      const h = Math.min(380, spaceAbove);
      setPopPos({ top: Math.max(8, rect.top - h - 4), left, width, maxHeight: h });
    }
  };

  const openDropdown = () => {
    computePosition();
    previewedRef.current = false;
    previewedItemRef.current = null;
    setError(null);
    const list = allEmbedded.length > 0 ? filteredEmbedded : filteredGoogle;
    if (allEmbedded.length === 0) setTab('google');
    const idx = list.findIndex((f) => f.family === currentFamily);
    setActiveIdx(idx >= 0 ? idx : 0);
    setOpen(true);
    setTimeout(() => searchRef.current?.focus(), 20);
  };

  const closeAndCancel = () => {
    if (previewedRef.current) {
      onCancelPreview();
      previewedRef.current = false;
      previewedItemRef.current = null;
    }
    setOpen(false);
  };

  const previewItem = (item: FontOption) => {
    if (item.source === 'embedded') {
      previewedRef.current = true;
      previewedItemRef.current = item;
      void ensureFontLoaded(item.family).then((loaded) => {
        if (loaded) setLoadedTick((t) => t + 1);
      });
      onPreviewFont(item.family, item.displayName, item.source);
    }
  };

  const selectItem = async (item: FontOption) => {
    if (item.source === 'google' && !downloadedGoogleFamilies.has(item.family)) {
      setDownloading(item.family);
      setError(null);
      try {
        await onDownloadGoogleFont(item.family);
        previewedRef.current = false;
        previewedItemRef.current = null;
        onCommitFont(item.family, item.family, 'google');
        setOpen(false);
      } catch (e) {
        setError(String(e));
      } finally {
        setDownloading(null);
      }
      return;
    }
    void ensureFontLoaded(item.family);
    previewedRef.current = false;
    previewedItemRef.current = null;
    onCommitFont(item.family, item.displayName, item.source);
    setOpen(false);
  };

  // Close on outside click (commit previewed font if clicking on canvas)
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        popRef.current &&
        !popRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        if (target?.closest?.('.canvas-region') && previewedRef.current && previewedItemRef.current) {
          const item = previewedItemRef.current;
          previewedRef.current = false;
          previewedItemRef.current = null;
          onCommitFont(item.family, item.displayName, item.source);
          setOpen(false);
          return;
        }
        closeAndCancel();
      }
    };
    window.addEventListener('mousedown', onDown, true);
    return () => window.removeEventListener('mousedown', onDown, true);
  });

  // Lazily load visible embedded fonts inside the dropdown list
  useEffect(() => {
    if (!open || tab !== 'embedded') return;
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
            void ensureFontLoaded(fam).then((loaded) => {
              if (active && loaded) setLoadedTick((t) => t + 1);
            });
          }
        }
      },
      { root, rootMargin: '120px 0px' }
    );
    root.querySelectorAll<HTMLElement>('[data-font-family]').forEach((el) => observer.observe(el));
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [open, tab, filteredEmbedded]);

  // Keep active item visible when navigating with keyboard arrows
  useEffect(() => {
    if (!open) return;
    const el = itemRefs.current[activeIdx];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      closeAndCancel();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (activeList.length === 0) return;
      const next = Math.min(activeList.length - 1, activeIdx + 1);
      setActiveIdx(next);
      previewItem(activeList[next]);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (activeList.length === 0) return;
      const next = Math.max(0, activeIdx - 1);
      setActiveIdx(next);
      previewItem(activeList[next]);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = activeList[activeIdx];
      if (target) void selectItem(target);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="btn"
        style={{ justifyContent: 'space-between', width: '100%' }}
        onClick={() => (open ? closeAndCancel() : openDropdown())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openDropdown();
          }
        }}
      >
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: `"${currentFamily}", "Noto Sans KR", sans-serif`,
          }}
        >
          {currentDisplayName || currentFamily}
        </span>
        <ChevronDown size={13} style={{ flexShrink: 0, opacity: 0.7 }} />
      </button>

      {open && (
        <div
          ref={popRef}
          tabIndex={-1}
          onKeyDown={handleKeyDown}
          style={{
            position: 'fixed',
            top: popPos.top,
            left: popPos.left,
            width: popPos.width,
            maxHeight: popPos.maxHeight,
            zIndex: 1100,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            padding: 8,
            gap: 6,
            outline: 'none',
          }}
        >
          {/* Tabs */}
          <div className="grid-2" style={{ gap: 4 }}>
            <button
              type="button"
              className={`btn btn-sm ${tab === 'embedded' ? 'btn-active' : ''}`}
              onClick={() => {
                setTab('embedded');
                setActiveIdx(0);
                setTimeout(() => listRef.current?.focus(), 0);
              }}
            >
              {tr('내장 글꼴', 'Embedded')} ({allEmbedded.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === 'google' ? 'btn-active' : ''}`}
              onClick={() => {
                setTab('google');
                setActiveIdx(0);
                setTimeout(() => listRef.current?.focus(), 0);
              }}
            >
              Google ({GOOGLE_KOREAN_FONTS.length})
            </button>
          </div>

          {/* Search */}
          <div style={{ position: 'relative' }}>
            <Search
              size={12}
              style={{
                position: 'absolute',
                left: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              ref={searchRef}
              className="input"
              style={{ width: '100%', paddingLeft: 26, height: 26, fontSize: 12.5 }}
              placeholder={tr('글꼴 검색... (↑↓ 실시간 미리보기)', 'Search... (↑↓ live preview)')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setActiveIdx(0);
              }}
            />
          </div>

          {/* Categories (Embedded only) */}
          {tab === 'embedded' && embeddedCategories.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
              <button
                type="button"
                className={`btn btn-sm ${category === '전체' ? 'btn-active' : ''}`}
                style={{ height: 21, padding: '0 6px', fontSize: 12.5 }}
                onClick={() => {
                  setCategory('전체');
                  setActiveIdx(0);
                }}
              >
                {tr('전체', 'All')}
              </button>
              {embeddedCategories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  className={`btn btn-sm ${category === cat.name ? 'btn-active' : ''}`}
                  style={{ height: 21, padding: '0 6px', fontSize: 12.5 }}
                  onClick={() => {
                    setCategory(cat.name);
                    setActiveIdx(0);
                  }}
                >
                  {getFontCategoryLabel(cat.name, lang)}
                </button>
              ))}
            </div>
          )}

          {error && <div className="badge badge-danger">{error}</div>}

          {/* Scrollable List */}
          <div
            ref={listRef}
            tabIndex={-1}
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              minHeight: 100,
              paddingRight: 2,
              outline: 'none',
            }}
          >
            {activeList.length === 0 ? (
              <div style={{ padding: 18, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                {tab === 'embedded' && allEmbedded.length === 0
                  ? tr(
                      '브라우저 미리보기 모드에서는 내장 Fonts/ 폴더를 불러올 수 없습니다.',
                      'Embedded Fonts/ folder is unavailable in browser preview.'
                    )
                  : tr('검색 결과가 없습니다.', 'No matching fonts.')}
              </div>
            ) : (
              activeList.map((item, idx) => {
                const isActive = idx === activeIdx;
                const isCurrent = item.family === currentFamily;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    data-font-family={item.source === 'embedded' ? item.family : undefined}
                    type="button"
                    onMouseEnter={() => {
                      setActiveIdx(idx);
                      previewItem(item);
                    }}
                    onClick={() => void selectItem(item)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 8px',
                      borderRadius: 5,
                      border: isActive ? '1px solid var(--accent-border)' : '1px solid transparent',
                      background: isActive ? 'var(--accent-soft)' : 'transparent',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontFamily:
                            item.source === 'embedded'
                              ? `"${item.family}", "Noto Sans KR", sans-serif`
                              : undefined,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {item.displayName}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        {getFontCategoryLabel(item.category, lang)}
                        {item.weightLabel ? ` · ${item.weightLabel}` : ''}
                      </div>
                    </div>
                    {item.source === 'google' ? (
                      downloading === item.family ? (
                        <Loader2 size={12} className="spin" />
                      ) : downloadedGoogleFamilies.has(item.family) && onDeleteGoogleFont ? (
                        <span
                          role="button"
                          tabIndex={-1}
                          title={tr('다운로드된 글꼴 삭제', 'Delete downloaded font')}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDeleteGoogleFont(item.family);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 22,
                            height: 22,
                            borderRadius: 4,
                            color: 'var(--accent-text)',
                            flexShrink: 0,
                          }}
                        >
                          <Trash2 size={12} />
                        </span>
                      ) : (
                        <Download size={12} style={{ opacity: 0.65, flexShrink: 0 }} />
                      )
                    ) : (
                      isCurrent && <Check size={13} color="var(--accent)" style={{ flexShrink: 0 }} />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
};
