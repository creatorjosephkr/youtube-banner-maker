import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Copy,
  Download,
  Home,
  Image as ImageIcon,
  Info,
  Layers,
  Lightbulb,
  Menu,
  Minus,
  Moon,
  Palette,
  PenTool,
  Pin,
  PinOff,
  Rocket,
  Search,
  Shield,
  Sparkles,
  Square,
  Sun,
  Type,
  X,
  Youtube,
  type LucideIcon,
} from 'lucide-react';
import appIcon from '../assets/app-icon.png';
import step1Img from '../assets/guide/step-1.jpg';
import step2Img from '../assets/guide/step-2.jpg';
import step3Img from '../assets/guide/step-3.jpg';
import step4Img from '../assets/guide/step-4.jpg';
import step5Img from '../assets/guide/step-5.jpg';
import step6Img from '../assets/guide/step-6.jpg';
import { getPlatformInfo, isTauri, loadSettings } from '../services/tauriBridge';
import {
  BANNER_WORKFLOW_STEPS,
  GUIDE_CHAPTERS,
  type GuideChapter,
  type GuideImageKey,
} from './guideData';
import { SafeZoneInteractiveDiagram, WorkspaceInteractiveDiagram } from './GuideDiagrams';
import './guide.css';

const GUIDE_IMAGES: Record<GuideImageKey, string> = {
  'step-1': step1Img,
  'step-2': step2Img,
  'step-3': step3Img,
  'step-4': step4Img,
  'step-5': step5Img,
  'step-6': step6Img,
};

const CHAPTER_ICONS: Record<GuideChapter['icon'], LucideIcon> = {
  rocket: Rocket,
  shield: Shield,
  palette: Palette,
  type: Type,
  image: ImageIcon,
  pen: PenTool,
  layers: Layers,
  download: Download,
  youtube: Youtube,
};

interface SearchHit {
  chapterId: string;
  sectionId?: string;
  chapterTitle: string;
  title: string;
  snippet: string;
}

export const UserGuideApp: React.FC = () => {
  const [lang, setLang] = useState<'ko' | 'en'>('ko');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [activePage, setActivePage] = useState<string>('home');
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [isWindows, setIsWindows] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const mainRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const isKo = lang === 'ko';
  const tr = (ko: string, en: string) => (isKo ? ko : en);

  const isMac = useMemo(
    () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent),
    []
  );

  const formatKey = (token: string) => {
    if (token === 'MOD') return isMac ? '⌘' : 'Ctrl';
    if (token === 'ALT') return isMac ? '⌥' : 'Alt';
    if (token === 'SHIFT') return isMac ? '⇧' : 'Shift';
    return token;
  };

  // Load initial theme & language from saved app settings
  useEffect(() => {
    loadSettings()
      .then((s) => {
        if (s.theme === 'light' || s.theme === 'dark') setTheme(s.theme);
        if (s.language === 'ko' || s.language === 'en') setLang(s.language);
      })
      .catch(() => {});
    getPlatformInfo()
      .then((info) => {
        if (info.os === 'windows') setIsWindows(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (isTauri()) {
      import('@tauri-apps/api/core')
        .then(({ invoke }) => invoke('set_window_theme', { theme }))
        .catch(() => {});
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    const title = isKo ? '아트마루(ArtMaru) — 기본 사용방법' : 'ArtMaru(아트마루) — User Guide';
    document.title = title;
    if (isTauri()) {
      import('@tauri-apps/api/window')
        .then(({ getCurrentWindow }) => getCurrentWindow().setTitle(title))
        .catch(() => {});
    }
  }, [lang, isKo]);

  // Cmd/Ctrl + K focuses search bar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'Escape' && searchFocused) {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchFocused]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const handleToggleAlwaysOnTop = async () => {
    const next = !alwaysOnTop;
    setAlwaysOnTop(next);
    if (isTauri()) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().setAlwaysOnTop(next);
      } catch {
        setAlwaysOnTop(!next);
      }
    }
  };

  const currentChapterIndex = GUIDE_CHAPTERS.findIndex((c) => c.id === activePage);
  const currentChapter = currentChapterIndex >= 0 ? GUIDE_CHAPTERS[currentChapterIndex] : null;
  const prevChapter = currentChapterIndex > 0 ? GUIDE_CHAPTERS[currentChapterIndex - 1] : null;
  const nextChapter =
    currentChapterIndex >= 0 && currentChapterIndex < GUIDE_CHAPTERS.length - 1
      ? GUIDE_CHAPTERS[currentChapterIndex + 1]
      : null;

  const navigateTo = (chapterId: string, sectionId?: string) => {
    setActivePage(chapterId);
    setSidebarOpen(false);
    setSearchFocused(false);
    setSearchQuery('');
    if (sectionId) {
      setActiveSectionId(sectionId);
      setTimeout(() => {
        const el = document.getElementById(`sec-${sectionId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } else {
      setActiveSectionId('');
      if (mainRef.current) mainRef.current.scrollTop = 0;
    }
  };

  // Scroll spy for right TOC
  useEffect(() => {
    const container = mainRef.current;
    if (!container || !currentChapter) return;
    setActiveSectionId(currentChapter.sections[0]?.id ?? '');

    const onScroll = () => {
      const scrollTop = container.scrollTop;
      let current = currentChapter.sections[0]?.id ?? '';
      for (const sec of currentChapter.sections) {
        const el = document.getElementById(`sec-${sec.id}`);
        if (el && el.offsetTop - 90 <= scrollTop) {
          current = sec.id;
        }
      }
      setActiveSectionId(current);
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, [currentChapter]);

  // Live search across chapters and sections
  const searchHits: SearchHit[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: SearchHit[] = [];

    for (const ch of GUIDE_CHAPTERS) {
      const chTitle = isKo ? ch.title.ko : ch.title.en;
      const chMatch =
        ch.title.ko.toLowerCase().includes(q) ||
        ch.title.en.toLowerCase().includes(q) ||
        ch.lead.ko.toLowerCase().includes(q) ||
        ch.lead.en.toLowerCase().includes(q);
      if (chMatch) {
        hits.push({
          chapterId: ch.id,
          chapterTitle: `${ch.num}. ${chTitle}`,
          title: chTitle,
          snippet: isKo ? ch.shortDesc.ko : ch.shortDesc.en,
        });
      }
      for (const sec of ch.sections) {
        const texts = [
          sec.title.ko,
          sec.title.en,
          ...(sec.paragraphs?.flatMap((p) => [p.ko, p.en]) ?? []),
          ...(sec.steps?.flatMap((s) => [s.title.ko, s.title.en, s.desc.ko, s.desc.en]) ?? []),
          ...(sec.bullets?.flatMap((b) => [b.label.ko, b.label.en, b.desc.ko, b.desc.en]) ?? []),
          ...(sec.callout ? [sec.callout.title.ko, sec.callout.title.en, sec.callout.body.ko, sec.callout.body.en] : []),
        ];
        if (texts.some((t) => t.toLowerCase().includes(q))) {
          const snippet =
            (isKo ? sec.paragraphs?.[0]?.ko : sec.paragraphs?.[0]?.en) ||
            (isKo ? sec.bullets?.[0]?.desc.ko : sec.bullets?.[0]?.desc.en) ||
            (isKo ? sec.steps?.[0]?.desc.ko : sec.steps?.[0]?.desc.en) ||
            (isKo ? ch.shortDesc.ko : ch.shortDesc.en);
          hits.push({
            chapterId: ch.id,
            sectionId: sec.id,
            chapterTitle: `${ch.num}. ${chTitle}`,
            title: isKo ? sec.title.ko : sec.title.en,
            snippet,
          });
        }
      }
    }
    return hits.slice(0, 12);
  }, [searchQuery, isKo]);

  return (
    <div className="guide-root">
      {/* Top Navigation Bar */}
      <header className="guide-header" data-tauri-drag-region={isWindows ? '' : undefined}>
        <div className="guide-header-left">
          <button
            type="button"
            className="btn btn-icon btn-sm guide-menu-btn"
            onClick={() => setSidebarOpen((v) => !v)}
            title={tr('목차 열기', 'Toggle Navigation')}
          >
            {sidebarOpen ? <X size={15} /> : <Menu size={15} />}
          </button>
          <button type="button" className="guide-brand" onClick={() => navigateTo('home')}>
            <img
              src={appIcon}
              alt="ArtMaru"
              width={26}
              height={26}
              style={{ borderRadius: 6, objectFit: 'cover', display: 'block' }}
            />
            <span className="guide-brand-title">{tr('아트마루(ArtMaru)', 'ArtMaru(아트마루)')}</span>
            <span className="guide-brand-badge">{tr('기본 사용방법', 'User Guide')}</span>
          </button>
        </div>

        {/* Search */}
        <div className="guide-search-wrap" ref={searchWrapRef}>
          <Search size={13} className="guide-search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            className="guide-search-input"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr('기능, 도구, 키워드 검색... (예: 안전영역, 누끼, 펜)', 'Search guide... (e.g. safe zone, AI cutout, pen)')}
          />
          <span className="guide-search-kbd">{isMac ? '⌘K' : 'Ctrl+K'}</span>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="guide-search-dropdown">
              {searchHits.length === 0 ? (
                <div style={{ padding: '14px 10px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                  {tr('일치하는 안내 내용이 없습니다.', 'No matching guide sections found.')}
                </div>
              ) : (
                searchHits.map((hit, idx) => (
                  <button
                    key={`${hit.chapterId}-${hit.sectionId ?? 'root'}-${idx}`}
                    type="button"
                    className="guide-search-item"
                    onClick={() => navigateTo(hit.chapterId, hit.sectionId)}
                  >
                    <span className="guide-search-item-chapter">{hit.chapterTitle}</span>
                    <span className="guide-search-item-title">{hit.title}</span>
                    <span className="guide-search-item-snippet">{hit.snippet}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Utility Controls */}
        <div className="guide-header-right">
          {isTauri() && (
            <button
              type="button"
              className={`btn btn-sm ${alwaysOnTop ? 'btn-active' : ''}`}
              onClick={handleToggleAlwaysOnTop}
              title={tr('가이드 창을 항상 위에 고정해두고 앱과 함께 보기', 'Keep guide window pinned on top while using the app')}
            >
              {alwaysOnTop ? <Pin size={13} /> : <PinOff size={13} />}
              <span>{tr('항상 위', 'Pin')}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setLang((l) => (l === 'ko' ? 'en' : 'ko'))}
            title={tr('언어 전환 (한국어 / English)', 'Switch Language (KO / EN)')}
          >
            {isKo ? 'EN' : '한글'}
          </button>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={tr('다크 / 라이트 테마 전환', 'Toggle Dark / Light Theme')}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          {!(isWindows && isTauri()) && (
            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={() => {
                if (isTauri()) {
                  import('@tauri-apps/api/window')
                    .then(({ getCurrentWindow }) => getCurrentWindow().close())
                    .catch(() => window.close());
                } else {
                  window.close();
                }
              }}
              title={tr('닫기', 'Close')}
              aria-label={tr('닫기', 'Close')}
            >
              <X size={15} />
            </button>
          )}
          {isWindows && isTauri() && (
            <div className="win-titlebar-controls" style={{ marginLeft: 4 }}>
              <button
                type="button"
                className="win-ctrl-btn"
                onClick={() =>
                  import('@tauri-apps/api/window')
                    .then(({ getCurrentWindow }) => getCurrentWindow().minimize())
                    .catch(() => {})
                }
                title={tr('최소화', 'Minimize')}
              >
                <Minus size={13} />
              </button>
              <button
                type="button"
                className="win-ctrl-btn"
                onClick={() =>
                  import('@tauri-apps/api/window')
                    .then(async ({ getCurrentWindow }) => {
                      const w = getCurrentWindow();
                      await w.toggleMaximize();
                      setIsMaximized(await w.isMaximized());
                    })
                    .catch(() => {})
                }
                title={isMaximized ? tr('복원', 'Restore') : tr('최대화', 'Maximize')}
              >
                {isMaximized ? <Copy size={11} /> : <Square size={11} />}
              </button>
              <button
                type="button"
                className="win-ctrl-btn win-ctrl-close"
                onClick={() =>
                  import('@tauri-apps/api/window')
                    .then(({ getCurrentWindow }) => getCurrentWindow().close())
                    .catch(() => {})
                }
                title={tr('닫기', 'Close')}
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Body */}
      <div className="guide-body">
        {sidebarOpen && <div className="guide-sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

        {/* Left Sidebar */}
        <aside className={`guide-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <button
            type="button"
            className={`guide-nav-item ${activePage === 'home' ? 'active' : ''}`}
            onClick={() => navigateTo('home')}
          >
            <Home size={14} />
            <span>{tr('빠른 시작 (홈)', 'Quick Start')}</span>
          </button>

          <div className="guide-sidebar-group-label">{tr('사용 가이드 목차', 'Guide Chapters')}</div>

          {GUIDE_CHAPTERS.map((ch) => {
            const Icon = CHAPTER_ICONS[ch.icon];
            return (
              <button
                key={ch.id}
                type="button"
                className={`guide-nav-item ${activePage === ch.id ? 'active' : ''}`}
                onClick={() => navigateTo(ch.id)}
              >
                <span className="guide-nav-num">{ch.num}</span>
                <Icon size={14} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {isKo ? ch.title.ko : ch.title.en}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Center Article Area */}
        <main className="guide-main" ref={mainRef}>
          {activePage === 'home' || !currentChapter ? (
            <div className="guide-article">
              {/* Hero */}
              <div className="guide-hero">
                <span className="guide-hero-kicker">
                  <Sparkles size={12} />
                  {tr('아트마루(ArtMaru) 공식 사용 가이드', 'ArtMaru(아트마루) Official Guide')}
                </span>
                <h1 className="guide-hero-title">
                  {tr('유튜브 배너 & 프로필, 누구나 쉽게 완성하세요', 'Create Pro YouTube Banners & Profiles Easily')}
                </h1>
                <p className="guide-hero-desc">
                  {tr(
                    '배너(2560×1440)와 프로필(800×800) 제작 과정을 이미지와 함께 단계별로 따라 해보세요. 상단 [항상 위] 버튼을 켜면 작업 중에도 가이드 창이 가려지지 않습니다.',
                    'Follow the illustrated step-by-step guide for YouTube banners (2560×1440) and profile photos (800×800). Toggle [Pin] in the header to keep it on top while working.'
                  )}
                </p>
                <div className="guide-hero-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigateTo('getting-started')}
                  >
                    <BookOpen size={13} />
                    <span>{tr('01. 시작하기부터 보기', 'Start with 01. Getting Started')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => navigateTo('safe-zone')}
                  >
                    <Shield size={13} />
                    <span>{tr('안전영역 가이드 보기', 'View Safe Zone Map')}</span>
                  </button>
                </div>
              </div>

              {/* 6-step illustrated workflow */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="guide-workflow-header">
                  <h2 className="guide-section-h2">
                    {tr('배너 제작 기본 과정 — 6단계 따라하기', 'Banner Creation — 6-Step Walkthrough')}
                  </h2>
                  <span className="guide-workflow-sub">
                    {tr('카드를 클릭하면 해당 단계의 상세 가이드로 이동합니다', 'Click any card to open its detailed guide')}
                  </span>
                </div>
                <div className="guide-workflow-grid">
                  {BANNER_WORKFLOW_STEPS.map((st) => (
                    <button
                      key={st.num}
                      type="button"
                      className="guide-workflow-card"
                      onClick={() => navigateTo(st.chapterId, st.sectionId)}
                    >
                      <div className="guide-workflow-thumb">
                        <img
                          src={GUIDE_IMAGES[st.image]}
                          alt={isKo ? st.title.ko : st.title.en}
                        />
                        <span className="guide-workflow-num">{st.num}</span>
                      </div>
                      <div className="guide-workflow-body">
                        <span className="guide-workflow-title">
                          {isKo ? st.title.ko : st.title.en}
                          {st.optional && (
                            <span className="guide-workflow-tag">
                              {tr('선택', 'Optional')}
                            </span>
                          )}
                          {st.isTip && (
                            <span className="guide-workflow-tag tip">
                              {tr('팁', 'Tip')}
                            </span>
                          )}
                        </span>
                        <span className="guide-workflow-desc">
                          {isKo ? st.desc.ko : st.desc.en}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* All Chapters Directory */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h2 className="guide-section-h2">
                  {tr('기능별 상세 가이드', 'Explore by Topic')}
                </h2>
                <div className="guide-chapter-grid">
                  {GUIDE_CHAPTERS.map((ch) => {
                    const Icon = CHAPTER_ICONS[ch.icon];
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        className="guide-chapter-card"
                        onClick={() => navigateTo(ch.id)}
                      >
                        <div className="guide-chapter-card-icon">
                          <Icon size={17} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                          <span style={{ fontSize: 13, fontWeight: 700 }}>
                            {ch.num}. {isKo ? ch.title.ko : ch.title.en}
                          </span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            {isKo ? ch.shortDesc.ko : ch.shortDesc.en}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <article className="guide-article">
              {/* Breadcrumb & Header */}
              <div>
                <div className="guide-breadcrumb">
                  <button
                    type="button"
                    onClick={() => navigateTo('home')}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'inherit',
                      cursor: 'pointer',
                      font: 'inherit',
                    }}
                  >
                    {tr('홈', 'Home')}
                  </button>
                  <ChevronRight size={12} />
                  <span>
                    {currentChapter.num}. {isKo ? currentChapter.title.ko : currentChapter.title.en}
                  </span>
                </div>
                <h1 className="guide-article-title">
                  {currentChapter.num}. {isKo ? currentChapter.title.ko : currentChapter.title.en}
                </h1>
                <p className="guide-article-lead">
                  {isKo ? currentChapter.lead.ko : currentChapter.lead.en}
                </p>
              </div>

              {/* Chapter Sections */}
              {currentChapter.sections.map((sec) => (
                <section key={sec.id} id={`sec-${sec.id}`} className="guide-section">
                  <h2 className="guide-section-h2">{isKo ? sec.title.ko : sec.title.en}</h2>

                  {sec.paragraphs?.map((p, idx) => (
                    <p key={idx} className="guide-section-p">
                      {isKo ? p.ko : p.en}
                    </p>
                  ))}

                  {sec.image && (
                    <figure className="guide-figure">
                      <img
                        src={GUIDE_IMAGES[sec.image]}
                        alt={isKo ? sec.title.ko : sec.title.en}
                        className="guide-figure-img"
                      />
                      {sec.imageCaption && (
                        <figcaption className="guide-figure-caption">
                          {isKo ? sec.imageCaption.ko : sec.imageCaption.en}
                        </figcaption>
                      )}
                    </figure>
                  )}

                  {sec.diagram === 'workspace' && <WorkspaceInteractiveDiagram isKo={isKo} />}
                  {sec.diagram === 'safe-zone' && <SafeZoneInteractiveDiagram isKo={isKo} />}

                  {sec.steps && (
                    <div className="guide-steps-list">
                      {sec.steps.map((step, idx) => (
                        <div key={idx} className="guide-step-row">
                          <span className="guide-step-row-badge">{idx + 1}</span>
                          <div>
                            <div className="guide-step-row-title">
                              {isKo ? step.title.ko : step.title.en}
                            </div>
                            <div className="guide-step-row-desc">
                              {isKo ? step.desc.ko : step.desc.en}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.bullets && (
                    <ul className="guide-list">
                      {sec.bullets.map((b, idx) => (
                        <li key={idx}>
                          <strong>{isKo ? b.label.ko : b.label.en}</strong> —{' '}
                          {isKo ? b.desc.ko : b.desc.en}
                        </li>
                      ))}
                    </ul>
                  )}

                  {sec.callout && (
                    <div className={`guide-callout ${sec.callout.kind}`}>
                      <div style={{ marginTop: 2, flexShrink: 0 }}>
                        {sec.callout.kind === 'tip' && <Lightbulb size={15} color="#22c55e" />}
                        {sec.callout.kind === 'info' && <Info size={15} color="#3b82f6" />}
                        {sec.callout.kind === 'warn' && <AlertTriangle size={15} color="#f59e0b" />}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: 2 }}>
                          {isKo ? sec.callout.title.ko : sec.callout.title.en}
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          {isKo ? sec.callout.body.ko : sec.callout.body.en}
                        </div>
                      </div>
                    </div>
                  )}

                  {sec.shortcuts && (
                    <div className="guide-shortcut-list">
                      {sec.shortcuts.map((sc, idx) => (
                        <div key={idx} className="shortcut-row">
                          <span className="shortcut-desc">{isKo ? sc.desc.ko : sc.desc.en}</span>
                          <span className="shortcut-combo">
                            {sc.keys.map((k, kIdx) => (
                              <React.Fragment key={kIdx}>
                                {kIdx > 0 && <span className="shortcut-plus">+</span>}
                                <kbd className="shortcut-kbd">{formatKey(k)}</kbd>
                              </React.Fragment>
                            ))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}

              {/* Prev / Next Footer */}
              <nav className="guide-pager">
                {prevChapter ? (
                  <button
                    type="button"
                    className="guide-pager-btn"
                    onClick={() => navigateTo(prevChapter.id)}
                  >
                    <span className="guide-pager-dir">
                      <ArrowLeft size={12} /> {tr('이전 가이드', 'Previous')}
                    </span>
                    <span className="guide-pager-title">
                      {prevChapter.num}. {isKo ? prevChapter.title.ko : prevChapter.title.en}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="guide-pager-btn"
                    onClick={() => navigateTo('home')}
                  >
                    <span className="guide-pager-dir">
                      <ArrowLeft size={12} /> {tr('처음으로', 'Back to')}
                    </span>
                    <span className="guide-pager-title">{tr('빠른 시작 (홈)', 'Quick Start')}</span>
                  </button>
                )}

                {nextChapter ? (
                  <button
                    type="button"
                    className="guide-pager-btn next"
                    onClick={() => navigateTo(nextChapter.id)}
                  >
                    <span className="guide-pager-dir">
                      {tr('다음 가이드', 'Next')} <ArrowRight size={12} />
                    </span>
                    <span className="guide-pager-title">
                      {nextChapter.num}. {isKo ? nextChapter.title.ko : nextChapter.title.en}
                    </span>
                  </button>
                ) : (
                  <div />
                )}
              </nav>
            </article>
          )}
        </main>

        {/* Right On-This-Page TOC */}
        {currentChapter && (
          <aside className="guide-toc">
            <div className="guide-toc-title">{tr('이 페이지 목차', 'On This Page')}</div>
            {currentChapter.sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={`guide-toc-link ${activeSectionId === sec.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveSectionId(sec.id);
                  const el = document.getElementById(`sec-${sec.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {isKo ? sec.title.ko : sec.title.en}
              </button>
            ))}
          </aside>
        )}
      </div>
    </div>
  );
};
