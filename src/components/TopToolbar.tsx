import React, { useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  BookmarkPlus,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  FolderOpen,
  Maximize,
  Maximize2,
  MonitorPlay,
  Moon,
  Power,
  Redo2,
  Save,
  Settings,
  Settings2,
  Sun,
  Undo2,
  Youtube,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SafeZoneOptions } from '../types/editor';
import { useI18n } from '../i18n';
import appIcon from '../assets/app-icon.png';

export type ObjectAlignAction = 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom' | 'distributeH' | 'distributeV';

interface TopToolbarProps {
  docName: string;
  docWidth?: number;
  docHeight?: number;
  isProfile?: boolean;
  dirty: boolean;
  theme: 'light' | 'dark';
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  selectedCount: number;
  onAlignObjects: (action: ObjectAlignAction) => void;
  safeZone: SafeZoneOptions;
  onChangeSafeZone: (next: SafeZoneOptions) => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onSaveAsTemplate: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onZoom100: () => void;
  onOpenPreview: () => void;
  onOpenFullscreen: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onOpenYouTubePublish: () => void;
  onOpenSponsor: () => void;
  onQuitApp: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  docName,
  docWidth = 2560,
  docHeight = 1440,
  isProfile = false,
  dirty,
  theme,
  zoom,
  canUndo,
  canRedo,
  selectedCount,
  onAlignObjects,
  safeZone,
  onChangeSafeZone,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onSaveAsTemplate,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onZoom100,
  onOpenPreview,
  onOpenFullscreen,
  onToggleTheme,
  onOpenSettings,
  onOpenExport,
  onOpenYouTubePublish,
  onOpenSponsor,
  onQuitApp,
}) => {
  const { lang, toggleLang, tr } = useI18n();
  const [szMenuOpen, setSzMenuOpen] = useState(false);

  return (
    <header className="top-toolbar">
      {/* Left: Brand & Project */}
      <div className="toolbar-group">
        <div className="brand-chip" title={tr('아트마루 (ArtMaru)', 'ArtMaru')}>
          <img
            src={appIcon}
            alt={tr('아트마루', 'ArtMaru')}
            width={28}
            height={28}
            style={{ width: 28, height: 28, borderRadius: 7, objectFit: 'cover', flexShrink: 0, display: 'block' }}
          />
          <span>{tr('아트마루', 'ArtMaru')}</span>
        </div>
        <div className="toolbar-divider" />
        <button type="button" className="btn btn-sm" onClick={onNew} title={tr('새 프로젝트 / 예시 배너', 'New Project / Templates')}>
          <FilePlus2 size={13} />
          <span>{tr('새로 만들기', 'New')}</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpen} title={tr('프로젝트 열기 (Cmd/Ctrl+O)', 'Open Project (Cmd/Ctrl+O)')}>
          <FolderOpen size={13} />
          <span>{tr('열기', 'Open')}</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onSave} title={tr('프로젝트 저장 (Cmd/Ctrl+S)', 'Save Project (Cmd/Ctrl+S)')}>
          <Save size={13} />
          <span>{tr('저장', 'Save')}</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onSaveAs} title={tr('다른 이름으로 저장', 'Save As')}>
          {tr('다른 이름', 'Save As')}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onSaveAsTemplate}
          title={tr('현재 편집 내용을 내 템플릿으로 저장', 'Save current banner to My Templates')}
        >
          <BookmarkPlus size={13} />
          <span>{tr('내 템플릿으로 저장', 'Save as Template')}</span>
        </button>
      </div>

      {/* Center: Undo/Redo, Safe Zone, Zoom */}
      <div className="toolbar-group">
        <button
          type="button"
          className="btn btn-icon btn-sm"
          onClick={onUndo}
          disabled={!canUndo}
          title={tr('실행 취소 (Cmd/Ctrl+Z)', 'Undo (Cmd/Ctrl+Z)')}
          aria-label={tr('실행 취소', 'Undo')}
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          className="btn btn-icon btn-sm"
          onClick={onRedo}
          disabled={!canRedo}
          title={tr('다시 실행 (Cmd/Ctrl+Shift+Z)', 'Redo (Cmd/Ctrl+Shift+Z)')}
          aria-label={tr('다시 실행', 'Redo')}
        >
          <Redo2 size={14} />
        </button>

        <div className="toolbar-divider" />

        <div style={{ position: 'relative', display: 'flex', gap: 2 }}>
          <button
            type="button"
            className={`btn btn-sm ${safeZone.enabled ? 'btn-active' : ''}`}
            onClick={() => onChangeSafeZone({ ...safeZone, enabled: !safeZone.enabled })}
            title={tr('유튜브 배너 안전영역 표시 On/Off', 'Toggle YouTube Banner Safe Zones')}
          >
            {safeZone.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{tr('안전영역', 'Safe Zones')}</span>
          </button>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            style={{ width: 26, padding: 0 }}
            onClick={() => setSzMenuOpen((v) => !v)}
            title={tr('안전영역 세부 설정', 'Safe Zone Options')}
          >
            <Settings2 size={13} />
          </button>

          {szMenuOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 899 }} onClick={() => setSzMenuOpen(false)} />
              <div className="safezone-popover">
                <div className="panel-card-title">
                  <span>{tr('안전영역 표시 설정', 'Safe Zone Display')}</span>
                  <span style={{ fontWeight: 500 }}>{docWidth}×{docHeight}</span>
                </div>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{isProfile ? tr('정원 안전영역 표시 (On/Off)', 'Show Circle Safe Zone') : tr('전체 표시 (On/Off)', 'Show All (On/Off)')}</span>
                  <input type="checkbox" checked={safeZone.enabled} onChange={(e) => onChangeSafeZone({ ...safeZone, enabled: e.target.checked })} />
                </label>
                {!isProfile && (
                  <>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('모든 기기 (1546×423)', 'All Devices (1546×423)')}</span>
                  <input type="checkbox" checked={safeZone.showAllDevices} onChange={(e) => onChangeSafeZone({ ...safeZone, showAllDevices: e.target.checked })} />
                </label>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('태블릿 (1855×423)', 'Tablet (1855×423)')}</span>
                  <input type="checkbox" checked={safeZone.showTablet} onChange={(e) => onChangeSafeZone({ ...safeZone, showTablet: e.target.checked })} />
                </label>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('데스크톱 (2560×423)', 'Desktop (2560×423)')}</span>
                  <input type="checkbox" checked={safeZone.showDesktop} onChange={(e) => onChangeSafeZone({ ...safeZone, showDesktop: e.target.checked })} />
                </label>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('TV (2560×1440)', 'TV (2560×1440)')}</span>
                  <input type="checkbox" checked={safeZone.showTv} onChange={(e) => onChangeSafeZone({ ...safeZone, showTv: e.target.checked })} />
                </label>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('링크 배지 가이드', 'Link Badge Guide')}</span>
                  <input type="checkbox" checked={safeZone.showDesktopLinks} onChange={(e) => onChangeSafeZone({ ...safeZone, showDesktopLinks: e.target.checked })} />
                </label>
                  </>
                )}
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('눈금자 / 스마트 스냅', 'Rulers / Smart Snap')}</span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <input type="checkbox" checked={safeZone.showRulers} onChange={(e) => onChangeSafeZone({ ...safeZone, showRulers: e.target.checked })} title={tr('눈금자', 'Rulers')} />
                    <input type="checkbox" checked={safeZone.snapEnabled} onChange={(e) => onChangeSafeZone({ ...safeZone, snapEnabled: e.target.checked })} title={tr('스냅', 'Snap')} />
                  </span>
                </label>
                <div className="slider-row" style={{ borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                  <div className="slider-header">
                    <span>{tr('표시 투명도', 'Guide Opacity')}</span>
                    <span className="slider-val">{Math.round((safeZone.guideOpacity ?? 0.5) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round((safeZone.guideOpacity ?? 0.5) * 100)}
                    onChange={(e) => onChangeSafeZone({ ...safeZone, guideOpacity: Number(e.target.value) / 100 })}
                  />
                </div>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('테두리 / 그림자 효과', 'Outline / Shadow')}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(safeZone.guideShadow)}
                    onChange={(e) => onChangeSafeZone({ ...safeZone, guideShadow: e.target.checked })}
                  />
                </label>
                {!isProfile && (
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                  <div className="field-label" style={{ marginBottom: 4 }}>{tr('기기 미리보기 마스크', 'Device Preview Mask')}</div>
                  <div className="grid-4">
                    {(['none', 'mobile', 'desktop', 'tv'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`btn btn-sm ${safeZone.previewDevice === mode ? 'btn-active' : ''}`}
                        style={{ padding: '0 4px' }}
                        onClick={() => onChangeSafeZone({ ...safeZone, previewDevice: mode })}
                      >
                        {mode === 'none'
                          ? tr('해제', 'Off')
                          : mode === 'mobile'
                            ? tr('모바일', 'Mobile')
                            : mode === 'desktop'
                              ? 'PC'
                              : 'TV'}
                      </button>
                    ))}
                  </div>
                </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="toolbar-divider" />

        {/* Object Alignment Controls (left of Zoom controls) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {(
            [
              {
                id: 'left',
                icon: AlignStartVertical,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 왼쪽 정렬', 'Align Selected Left')
                    : tr('캔버스 기준 왼쪽 정렬', 'Align Left to Canvas'),
              },
              {
                id: 'centerH',
                icon: AlignCenterVertical,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 수평 가운데 정렬', 'Align Selected Horizontal Center')
                    : tr('캔버스 기준 수평 가운데 정렬', 'Center Horizontally on Canvas'),
              },
              {
                id: 'right',
                icon: AlignEndVertical,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 오른쪽 정렬', 'Align Selected Right')
                    : tr('캔버스 기준 오른쪽 정렬', 'Align Right to Canvas'),
              },
              {
                id: 'top',
                icon: AlignStartHorizontal,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 위쪽 정렬', 'Align Selected Top')
                    : tr('캔버스 기준 위쪽 정렬', 'Align Top to Canvas'),
              },
              {
                id: 'centerV',
                icon: AlignCenterHorizontal,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 수직 가운데 정렬', 'Align Selected Vertical Center')
                    : tr('캔버스 기준 수직 가운데 정렬', 'Center Vertically on Canvas'),
              },
              {
                id: 'bottom',
                icon: AlignEndHorizontal,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 아래쪽 정렬', 'Align Selected Bottom')
                    : tr('캔버스 기준 아래쪽 정렬', 'Align Bottom to Canvas'),
              },
              {
                id: 'distributeH',
                icon: AlignHorizontalDistributeCenter,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 가로 균등 정렬', 'Distribute Horizontally')
                    : tr('캔버스 기준 가로 가운데 정렬', 'Center Horizontally on Canvas'),
              },
              {
                id: 'distributeV',
                icon: AlignVerticalDistributeCenter,
                title:
                  selectedCount >= 2
                    ? tr('선택 개체 세로 균등 정렬', 'Distribute Vertically')
                    : tr('캔버스 기준 세로 가운데 정렬', 'Center Vertically on Canvas'),
              },
            ] as const
          ).map(({ id, icon: Icon, title }) => (
            <button
              key={id}
              type="button"
              className="btn btn-icon btn-sm"
              disabled={selectedCount === 0}
              onClick={() => onAlignObjects(id)}
              title={title}
              aria-label={title}
            >
              <Icon size={13} />
            </button>
          ))}
        </div>

        <div className="toolbar-divider" />

        <button
          type="button"
          className="btn btn-icon btn-sm"
          onClick={onZoomOut}
          title={tr('축소 (-)', 'Zoom Out (-)')}
          aria-label={tr('축소', 'Zoom Out')}
        >
          <ZoomOut size={14} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ minWidth: 42, fontFamily: 'var(--font-mono)' }}
          onClick={onZoom100}
          title={tr('100% 보기 (1) / Option(Alt)+휠 자유 확대·축소', 'View 100% (1) / Option(Alt)+Scroll to zoom')}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          className="btn btn-icon btn-sm"
          onClick={onZoomIn}
          title={tr('확대 (+ / =)', 'Zoom In (+ / =)')}
          aria-label={tr('확대', 'Zoom In')}
        >
          <ZoomIn size={14} />
        </button>
        <button type="button" className="btn btn-sm" onClick={onZoomFit} title={tr('화면에 맞춤 (0)', 'Fit to Screen (0)')}>
          <Maximize2 size={13} />
          <span>{tr('맞춤', 'Fit')}</span>
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onOpenPreview} title={tr('실제 유튜브 채널 미리보기', 'Preview on YouTube Channel')}>
          <MonitorPlay size={13} />
          <span>{tr('미리보기', 'Preview')}</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpenFullscreen} title={tr('이미지만 전체화면으로 보기 (ESC로 복귀)', 'Fullscreen Image Preview (ESC to exit)')}>
          <Maximize size={13} />
          <span>{tr('전체화면보기', 'Fullscreen')}</span>
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onOpenExport}
          title={`${docName}${dirty ? ' *' : ''} ${isProfile ? tr('프로필 이미지 저장', 'Save Profile Image') : tr('배너 이미지 저장', 'Save Banner Image')}`}
        >
          <Download size={13} />
          <span>{isProfile ? tr('프로필 이미지 저장', 'Save Profile Image') : tr('배너 이미지 저장', 'Save Banner Image')}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{
            background: '#dc2626',
            borderColor: '#dc2626',
            color: '#ffffff',
            fontWeight: 600,
          }}
          onClick={onOpenYouTubePublish}
          title={
            isProfile
              ? tr('프로필 이미지를 내 유튜브 채널에 등록', 'Apply this profile picture to your YouTube channel')
              : tr('현재 배너를 내 유튜브 채널에 바로 적용', 'Apply this banner directly to your YouTube channel')
          }
        >
          <Youtube size={14} />
          <span>{tr('내 채널에 등록하기', 'Apply to Channel')}</span>
        </button>
      </div>

      {/* Right: Language, Theme, Settings */}
      <div className="toolbar-group">
        <button
          type="button"
          className="btn btn-sm"
          style={{ minWidth: 28, fontWeight: 700 }}
          onClick={toggleLang}
          title={lang === 'ko' ? 'Switch to English' : '한국어로 전환'}
        >
          {lang === 'ko' ? 'En' : 'Ko'}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onToggleTheme}
          title={
            theme === 'dark'
              ? tr('라이트 테마로 전환', 'Switch to Light Theme')
              : tr('다크 테마로 전환', 'Switch to Dark Theme')
          }
        >
          {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          <span>{theme === 'dark' ? tr('라이트', 'Light') : tr('다크', 'Dark')}</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpenSettings} title={tr('환경 설정', 'Settings')}>
          <Settings size={13} />
          <span>{tr('설정', 'Settings')}</span>
        </button>
        <button
          type="button"
          className="btn btn-icon btn-sm"
          style={{ width: 28, color: 'var(--text-primary)' }}
          onClick={onOpenSponsor}
          title={tr('개발자 후원하기', 'Support the Developer')}
          aria-label={tr('개발자 후원하기', 'Support the Developer')}
        >
          <svg viewBox="0 0 256 256" width={16} height={16} fill="currentColor" aria-hidden="true">
            <path d="M212.69,105.32c-2.11,0-3.82,1.7-3.81,3.79,0,2.07,1.71,3.75,3.81,3.76,4.27,0,7.66,3.35,7.66,7.55,0,2.23-.65,3.51-1.92,4.71-1.27,1.2-3.4,2.24-6.3,2.87-7.11,1.31-14.94.39-21.44-1-3.27-.7-6.21-1.51-8.59-2.17-4.7-1.4-9.53-1.75-13.78-1.84-10.52,0-19.13,8.48-19.13,18.86,0,5.19,2.13,9.93,5.59,13.34,1.5,1.48,3.93,1.48,5.43,0,1.5-1.47,1.5-3.88,0-5.35-2.08-2.05-3.36-4.84-3.36-7.99,0-6.02,4.66-10.88,10.65-11.28,4.21-.29,8.99.6,12.51,1.5,2.4.67,5.51,1.56,9.04,2.31,7.06,1.51,15.86,2.67,24.6,1.03,3.78-1.19,7.63-2.57,10.08-4.82,2.66-2.51,4.27-6.15,4.27-10.17,0-8.28-6.9-15.09-15.31-15.09h0Z" />
            <path d="M168.31,110.31c-10.15.13-16.76,4.37-16.76,4.37-1.75,1.16-2.22,3.5-1.04,5.23,1.17,1.74,3.54,2.21,5.31,1.06,0,0,7.61-5.24,19.97-2.28,2.05.5,4.13-.73,4.63-2.76.51-2.03-.76-4.08-2.83-4.57-3.33-.8-6.45-1.09-9.29-1.05h0Z" />
            <path d="M166.52,139.44c-.87.05-1.69.38-2.34.95-1.59,1.39-1.73,3.79-.31,5.35,0,0,5.63,5.95,15.74,6.6,2.11.13,3.94-1.45,4.07-3.54.14-2.08-1.45-3.87-3.56-4.02-7.48-.48-10.54-4.09-10.54-4.09-.67-.74-1.62-1.2-2.63-1.25-.14-.01-.28-.01-.43,0h0Z" />
            <path d="M189.96,209.11h7.41c3.15,0,6.91-1.19,10.03-4.26,3.12-3.07,5.28-7.97,5.28-14.59s-2.16-11.56-5.28-14.63c-3.12-3.07-6.88-4.23-10.03-4.23h-4.48c-1.59-4.38-5.87-7.55-10.83-7.55h-53.56c-6.3,0-11.5,5.1-11.5,11.31v18.86c0,10.66,5.03,20.2,12.86,26.44h-16.67c-2.11,0-3.83,1.67-3.84,3.76,0,2.1,1.72,3.8,3.84,3.79h88.02c2.11,0,3.82-1.7,3.81-3.79,0-2.07-1.71-3.75-3.81-3.76h-20.5c3.85-3.07,7.02-6.94,9.25-11.34ZM193.57,194.01v-15.1h3.81c1.08,0,3.07.52,4.63,2.06,1.57,1.54,3.02,4.19,3.02,9.28s-1.45,7.73-3.02,9.27c-1.57,1.54-3.55,2.03-4.63,2.03h-4.68c.56-2.43.87-4.95.87-7.55ZM159.13,220.45h-7.65c-14.84,0-26.81-11.8-26.81-26.44v-18.86c0-2.13,1.68-3.76,3.84-3.76h53.56c2.16,0,3.84,1.63,3.84,3.76v18.86c0,14.63-11.94,26.44-26.78,26.44Z" />
            <path d="M95.61,28c-27.96,0-50.7,22.42-50.7,50s22.74,50,50.7,50,50.7-22.42,50.7-50-22.74-50-50.7-50ZM95.61,111.33c-18.64,0-33.8-14.95-33.8-33.33s15.16-33.33,33.8-33.33,33.8,14.95,33.8,33.33-15.16,33.33-33.8,33.33Z" />
            <path d="M103.85,144.67l2.48,16.67h-36.08c-13.98,0-25.35,11.22-25.35,25v41.67h-16.9v-41.67c0-22.97,18.95-41.67,42.25-41.67h33.6Z" />
          </svg>
        </button>
        <button
          type="button"
          className="btn btn-sm"
          style={{ color: 'var(--accent-text)' }}
          onClick={onQuitApp}
          title={tr('앱 종료', 'Quit App')}
          aria-label={tr('앱 종료', 'Quit App')}
        >
          <Power size={13} />
          <span>{tr('종료', 'Quit')}</span>
        </button>
      </div>
    </header>
  );
};
