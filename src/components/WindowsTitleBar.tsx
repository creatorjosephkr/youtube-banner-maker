import React, { useEffect, useRef, useState } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';
import appIcon from '../assets/app-icon.png';
import { useI18n } from '../i18n';

const BLOG_URL = 'https://blog.naver.com/josephk1010';
const GITHUB_URL = 'https://github.com/creatorjosephkr/youtube-banner-maker';

interface WindowsTitleBarProps {
  docName: string;
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenPrivacy: () => void;
  onOpenSponsor: () => void;
  onOpenUserGuide: () => void;
  onOpenShortcuts: () => void;
  onQuitApp: () => void;
}

type MenuKey = 'app' | 'edit' | 'help' | null;

export const WindowsTitleBar: React.FC<WindowsTitleBarProps> = ({
  docName,
  dirty,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenPrivacy,
  onOpenSponsor,
  onOpenUserGuide,
  onOpenShortcuts,
  onQuitApp,
}) => {
  const { tr } = useI18n();
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    import('@tauri-apps/api/window')
      .then(async ({ getCurrentWindow }) => {
        const win = getCurrentWindow();
        const max = await win.isMaximized();
        if (!disposed) setIsMaximized(max);
        const fn = await win.onResized(async () => {
          const m = await win.isMaximized();
          if (!disposed) setIsMaximized(m);
        });
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      disposed = true;
      if (unlisten) unlisten();
    };
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const openExternal = (url: string) => {
    setOpenMenu(null);
    import('@tauri-apps/api/core')
      .then(({ invoke }) => invoke('open_external_link', { url }))
      .catch(() => window.open(url, '_blank', 'noopener,noreferrer'));
  };

  const handleMinimize = () => {
    import('@tauri-apps/api/window')
      .then(({ getCurrentWindow }) => getCurrentWindow().minimize())
      .catch(() => {});
  };

  const handleToggleMaximize = () => {
    import('@tauri-apps/api/window')
      .then(async ({ getCurrentWindow }) => {
        const win = getCurrentWindow();
        await win.toggleMaximize();
        setIsMaximized(await win.isMaximized());
      })
      .catch(() => {});
  };

  const handleClose = () => {
    import('@tauri-apps/api/window')
      .then(({ getCurrentWindow }) => getCurrentWindow().close())
      .catch(() => {});
  };

  const runAction = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  return (
    <div className="win-titlebar" ref={barRef}>
      {/* Left: App Icon + Menus */}
      <div className="win-titlebar-left">
        <img
          src={appIcon}
          alt="아트마루"
          width={16}
          height={16}
          className="win-titlebar-icon"
        />

        {/* 아트마루 Menu */}
        <div className="win-menu-group">
          <button
            type="button"
            className={`win-menu-trigger ${openMenu === 'app' ? 'active' : ''}`}
            onClick={() => setOpenMenu(openMenu === 'app' ? null : 'app')}
            onMouseEnter={() => openMenu && setOpenMenu('app')}
          >
            아트마루
          </button>
          {openMenu === 'app' && (
            <div className="win-menu-dropdown">
              <button type="button" className="win-menu-item" onClick={() => runAction(onOpenPrivacy)}>
                <span>{tr('개인정보처리방침', 'Privacy Policy')}</span>
              </button>
              <button type="button" className="win-menu-item" onClick={() => openExternal(BLOG_URL)}>
                <span>{tr('개발자 블로그', 'Developer Blog')}</span>
              </button>
              <button type="button" className="win-menu-item" onClick={() => openExternal(GITHUB_URL)}>
                <span>{tr('개발자 GitHub 저장소', 'Developer GitHub')}</span>
              </button>
              <div className="win-menu-sep" />
              <button type="button" className="win-menu-item" onClick={() => runAction(onOpenSponsor)}>
                <span>{tr('개발자 후원하기', 'Support Developer')}</span>
              </button>
              <div className="win-menu-sep" />
              <button type="button" className="win-menu-item" onClick={() => runAction(onQuitApp)}>
                <span>{tr('종료', 'Quit')}</span>
                <span className="win-menu-accel">Alt+F4</span>
              </button>
            </div>
          )}
        </div>

        {/* 편집 Menu */}
        <div className="win-menu-group">
          <button
            type="button"
            className={`win-menu-trigger ${openMenu === 'edit' ? 'active' : ''}`}
            onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
            onMouseEnter={() => openMenu && setOpenMenu('edit')}
          >
            {tr('편집', 'Edit')}
          </button>
          {openMenu === 'edit' && (
            <div className="win-menu-dropdown">
              <button
                type="button"
                className="win-menu-item"
                disabled={!canUndo}
                onClick={() => runAction(onUndo)}
              >
                <span>{tr('실행 취소', 'Undo')}</span>
                <span className="win-menu-accel">Ctrl+Z</span>
              </button>
              <button
                type="button"
                className="win-menu-item"
                disabled={!canRedo}
                onClick={() => runAction(onRedo)}
              >
                <span>{tr('다시 실행', 'Redo')}</span>
                <span className="win-menu-accel">Ctrl+Shift+Z</span>
              </button>
            </div>
          )}
        </div>

        {/* 도움말 Menu */}
        <div className="win-menu-group">
          <button
            type="button"
            className={`win-menu-trigger ${openMenu === 'help' ? 'active' : ''}`}
            onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
            onMouseEnter={() => openMenu && setOpenMenu('help')}
          >
            {tr('도움말', 'Help')}
          </button>
          {openMenu === 'help' && (
            <div className="win-menu-dropdown">
              <button type="button" className="win-menu-item" onClick={() => runAction(onOpenUserGuide)}>
                <span>{tr('기본 사용방법', 'User Guide')}</span>
                <span className="win-menu-accel">F1</span>
              </button>
              <button type="button" className="win-menu-item" onClick={() => runAction(onOpenShortcuts)}>
                <span>{tr('단축키', 'Keyboard Shortcuts')}</span>
                <span className="win-menu-accel">Ctrl+/</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center: Draggable Title Region */}
      <div
        className="win-titlebar-drag"
        data-tauri-drag-region
        onDoubleClick={handleToggleMaximize}
      >
        <span className="win-titlebar-title" data-tauri-drag-region>
          아트마루 — {docName}
          {dirty ? ' •' : ''}
        </span>
      </div>

      {/* Right: Window Controls */}
      <div className="win-titlebar-controls">
        <button
          type="button"
          className="win-ctrl-btn"
          onClick={handleMinimize}
          title={tr('최소화', 'Minimize')}
        >
          <Minus size={13} />
        </button>
        <button
          type="button"
          className="win-ctrl-btn"
          onClick={handleToggleMaximize}
          title={isMaximized ? tr('이전 크기로 복원', 'Restore') : tr('최대화', 'Maximize')}
        >
          {isMaximized ? <Copy size={11} /> : <Square size={11} />}
        </button>
        <button
          type="button"
          className="win-ctrl-btn win-ctrl-close"
          onClick={handleClose}
          title={tr('닫기', 'Close')}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
