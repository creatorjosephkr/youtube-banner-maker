import React, { useEffect, useState } from 'react';
import { FolderOpen, Trash2, X } from 'lucide-react';
import type { AppSettings } from '../types/editor';
import {
  deleteOnnxModel,
  getYouTubeStatus,
  listOnnxModels,
  pickFolder,
  type OnnxModelInfo,
  type YouTubeConnectionStatus,
} from '../services/tauriBridge';
import { useI18n } from '../i18n';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { YouTubeConnectPanel } from './YouTubeConnectPanel';

interface SettingsModalProps {
  settings: AppSettings;
  platformInfo: { os: string; arch: string; isMacosSonomaOrLater: boolean };
  onChange: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  platformInfo,
  onChange,
  onClose,
}) => {
  const { lang, setLang, tr } = useI18n();
  const [models, setModels] = useState<OnnxModelInfo[]>([]);
  const [deletingModelId, setDeletingModelId] = useState<string | null>(null);
  const [ytStatus, setYtStatus] = useState<YouTubeConnectionStatus | null>(null);
  const [ytLoading, setYtLoading] = useState(true);

  const refreshModels = () => {
    listOnnxModels().then(setModels).catch(() => {});
  };

  useEffect(() => {
    refreshModels();
    getYouTubeStatus()
      .then(setYtStatus)
      .catch(() => {})
      .finally(() => setYtLoading(false));
  }, []);

  const handleDeleteModel = async (id: OnnxModelInfo['id']) => {
    setDeletingModelId(id);
    try {
      await deleteOnnxModel(id);
      refreshModels();
    } finally {
      setDeletingModelId(null);
    }
  };

  const formatSizeMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  const chooseFolder = async () => {
    const dir = await pickFolder(settings.defaultProjectFolder);
    if (dir) onChange({ ...settings, defaultProjectFolder: dir });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width: 860, maxWidth: '94vw', maxHeight: '94vh' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span>{tr('환경 설정', 'Settings')}</span>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: 14, overflowY: 'auto' }}>
          <div className="settings-grid-2">
            {/* Column 1: 외관 & 테마, 프로젝트 관리, 저장 기본값 */}
            <div className="settings-col">
              <div className="panel-card" style={{ padding: 12, gap: 8 }}>
                <div className="panel-card-title">{tr('외관 & 테마', 'Appearance & Language')}</div>
                <div className="field-row">
                  <span className="field-label">{tr('언어', 'Language')}</span>
                  <div className="grid-2" style={{ width: 176 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${lang === 'ko' ? 'btn-active' : ''}`}
                      onClick={() => setLang('ko')}
                    >
                      한국어
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${lang === 'en' ? 'btn-active' : ''}`}
                      onClick={() => setLang('en')}
                    >
                      English
                    </button>
                  </div>
                </div>
                <div className="field-row">
                  <span className="field-label">{tr('색상 테마', 'Color Theme')}</span>
                  <div className="grid-2" style={{ width: 176 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${settings.theme === 'light' ? 'btn-active' : ''}`}
                      onClick={() => onChange({ ...settings, theme: 'light' })}
                    >
                      {tr('라이트', 'Light')}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${settings.theme === 'dark' ? 'btn-active' : ''}`}
                      onClick={() => onChange({ ...settings, theme: 'dark' })}
                    >
                      {tr('다크', 'Dark')}
                    </button>
                  </div>
                </div>
                <div className="field-row">
                  <span className="field-label">{tr('캔버스 기본 색', 'Default Canvas Color')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ColorPickerButton
                      color={settings.defaultCanvasColor ?? '#FFFFFF'}
                      onChange={(color) => onChange({ ...settings, defaultCanvasColor: color })}
                      favorites={settings.favoriteColors}
                      onAddFavorite={(c) => {
                        if (!settings.favoriteColors.includes(c)) {
                          onChange({ ...settings, favoriteColors: [...settings.favoriteColors, c] });
                        }
                      }}
                      onRemoveFavorite={(c) =>
                        onChange({
                          ...settings,
                          favoriteColors: settings.favoriteColors.filter((f) => f !== c),
                        })
                      }
                      supportsAlpha={false}
                      title={tr('캔버스 기본 색 선택', 'Pick Default Canvas Color')}
                    />
                    {(settings.defaultCanvasColor ?? '#FFFFFF').toUpperCase() !== '#FFFFFF' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ padding: '0 8px' }}
                        onClick={() => onChange({ ...settings, defaultCanvasColor: '#FFFFFF' })}
                        title={tr('흰색으로 초기화', 'Reset to White')}
                      >
                        {tr('초기화', 'Reset')}
                      </button>
                    )}
                  </div>
                </div>
                <div className="field-row">
                  <span className="field-label">{tr('UI 글꼴', 'UI Font')}</span>
                  <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    Noto Sans Korean ({tr('최소 11px', 'min 11px')})
                  </span>
                </div>
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 8 }}>
                <div className="panel-card-title">{tr('프로젝트 관리 (.artmaru)', 'Project Management (.artmaru)')}</div>
                <div className="field-label">{tr('기본 프로젝트 폴더', 'Default Project Folder')}</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input"
                    style={{ flex: 1 }}
                    value={settings.defaultProjectFolder}
                    onChange={(e) => onChange({ ...settings, defaultProjectFolder: e.target.value })}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder={tr('기본 저장 폴더 경로', 'Default save folder path')}
                  />
                  <button type="button" className="btn btn-sm" onClick={chooseFolder}>
                    <FolderOpen size={13} /> {tr('선택', 'Browse')}
                  </button>
                </div>
                <label className="field-row" style={{ cursor: 'pointer', marginTop: 2 }}>
                  <span>{tr('자동 저장 및 비정상 종료 복구', 'Auto-save & Crash Recovery')}</span>
                  <input
                    type="checkbox"
                    checked={settings.autoSaveEnabled}
                    onChange={(e) => onChange({ ...settings, autoSaveEnabled: e.target.checked })}
                  />
                </label>
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 8 }}>
                <div className="panel-card-title">{tr('저장 기본값', 'Export Defaults')}</div>
                <div className="field-row">
                  <span className="field-label">{tr('기본 포맷', 'Default Format')}</span>
                  <div className="grid-2" style={{ width: 176 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${settings.defaultExportFormat === 'jpg' ? 'btn-active' : ''}`}
                      onClick={() => onChange({ ...settings, defaultExportFormat: 'jpg' })}
                    >
                      {tr('JPG (권장)', 'JPG (Rec.)')}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${settings.defaultExportFormat === 'png' ? 'btn-active' : ''}`}
                      onClick={() => onChange({ ...settings, defaultExportFormat: 'png' })}
                    >
                      PNG
                    </button>
                  </div>
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('기본 JPG 품질', 'Default JPG Quality')}</span>
                    <span className="slider-val">{settings.defaultJpgQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    value={settings.defaultJpgQuality}
                    onChange={(e) => onChange({ ...settings, defaultJpgQuality: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            {/* Column 2: 유튜브 채널 연결 설정, 배경 제거 API, 설치된 AI 모델 관리 */}
            <div className="settings-col">
              <div className="panel-card" style={{ padding: 12, gap: 8 }}>
                <div className="panel-card-title">
                  <span>{tr('유튜브 채널 연결 설정', 'YouTube Channel Connection')}</span>
                </div>
                <YouTubeConnectPanel
                  status={ytStatus}
                  loadingStatus={ytLoading}
                  compact
                  onStatusChange={setYtStatus}
                />
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 8 }}>
                <div className="panel-card-title">{tr('배경 제거 API (RemBG.com)', 'Background Removal API (RemBG.com)')}</div>
                <div className="field-label">{tr('RemBG API Key', 'RemBG API Key')}</div>
                <input
                  type="password"
                  className="input"
                  style={{ width: '100%' }}
                  value={settings.rembgApiKey ?? ''}
                  onChange={(e) => onChange({ ...settings, rembgApiKey: e.target.value })}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder={tr('x-api-key 값을 입력하세요 (rembg.com/ko/api-usage)', 'Enter x-api-key (rembg.com/ko/api-usage)')}
                />
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {tr('입력 시 배경 제거 창에서 RemBG API 엔진을 사용할 수 있습니다.', 'Enables the RemBG API engine in the Remove Background dialog.')}
                </div>
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 8 }}>
                <div className="panel-card-title">{tr('설치된 AI 모델 관리 (ONNX)', 'Installed AI Models (ONNX)')}</div>
                {models.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '6px 0' }}>
                    {tr('확인할 모델 정보가 없습니다.', 'No model information available.')}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {models.map((m, idx) => (
                      <div
                        key={m.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontSize: 12.5,
                          padding: '5px 0',
                          borderBottom: idx < models.length - 1 ? '1px solid var(--border)' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <span style={{ color: m.installed ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                            {m.label}
                          </span>
                          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                            {m.installed ? formatSizeMb(m.sizeBytes) : tr('미설치', 'Not installed')}
                          </span>
                        </div>
                        {m.installed && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ color: '#f87171', padding: '0 8px', height: 24, fontSize: 12.5 }}
                            disabled={deletingModelId === m.id}
                            onClick={() => handleDeleteModel(m.id)}
                          >
                            <Trash2 size={11} /> {tr('삭제', 'Delete')}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            <strong style={{ color: 'var(--text-secondary)' }}>{tr('아트마루 (ArtMaru) v1.0.0', 'ArtMaru v1.0.0')}</strong>
            {' · '}
            {platformInfo.os} ({platformInfo.arch})
          </div>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {tr('확인', 'OK')}
          </button>
        </div>
      </div>
    </div>
  );
};
