import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, FolderOpen, HelpCircle, LogIn, RefreshCw, Sparkles, Trash2, X, XCircle } from 'lucide-react';
import type { AiImageAspect, AiImageSettings, AppSettings } from '../types/editor';
import {
  AI_IMAGE_PROVIDERS,
  DEFAULT_AI_IMAGE_SETTINGS,
  checkMuseCli,
  deleteOnnxModel,
  getSupportedAiAspects,
  getYouTubeStatus,
  installMuseCli,
  listOnnxModels,
  loginMuseCli,
  openExternalLink,
  pickFolder,
  saveMuseCliCookies,
  type MuseCliStatus,
  type OnnxModelInfo,
  type YouTubeConnectionStatus,
} from '../services/tauriBridge';
import { useI18n } from '../i18n';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { YouTubeConnectPanel } from './YouTubeConnectPanel';

interface SettingsModalProps {
  settings: AppSettings;
  platformInfo: { os: string; arch: string; isMacosSonomaOrLater: boolean };
  initialTab?: 'general' | 'ai';
  onChange: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  platformInfo,
  initialTab = 'general',
  onChange,
  onClose,
}) => {
  const { lang, setLang, tr } = useI18n();
  const [activeTab, setActiveTab] = useState<'general' | 'ai'>(initialTab);
  const [models, setModels] = useState<OnnxModelInfo[]>([]);
  const [deletingModelId, setDeletingModelId] = useState<string | null>(null);
  const [ytStatus, setYtStatus] = useState<YouTubeConnectionStatus | null>(null);
  const [ytLoading, setYtLoading] = useState(true);
  const [museStatus, setMuseStatus] = useState<MuseCliStatus | null>(null);
  const [checkingMuse, setCheckingMuse] = useState(false);
  const [installingMuse, setInstallingMuse] = useState(false);
  const [loggingInMuse, setLoggingInMuse] = useState(false);
  const [museCookieInput, setMuseCookieInput] = useState('');
  const [savingMuseCookie, setSavingMuseCookie] = useState(false);
  const [museGuideOpen, setMuseGuideOpen] = useState(false);
  const [museMessage, setMuseMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const aiCfg: AiImageSettings = { ...DEFAULT_AI_IMAGE_SETTINGS, ...(settings.aiImage ?? {}) };
  const updateAi = (patch: Partial<AiImageSettings>) => {
    onChange({
      ...settings,
      aiImage: { ...aiCfg, ...patch },
    });
  };

  const handleCheckMuse = async () => {
    setCheckingMuse(true);
    setMuseMessage(null);
    try {
      const res = await checkMuseCli(aiCfg.museCliPath);
      setMuseStatus(res);
    } finally {
      setCheckingMuse(false);
    }
  };

  const handleInstallMuse = async () => {
    setInstallingMuse(true);
    setMuseMessage(null);
    try {
      const res = await installMuseCli(aiCfg.museInstallPackage);
      setMuseStatus(res);
      setMuseMessage({
        ok: res.available,
        text: res.available
          ? tr(`설치 완료 (${res.path})`, `Installed (${res.path})`)
          : tr('설치는 끝났지만 실행 파일을 찾지 못했습니다. 경로를 확인해주세요.', 'Installed, but executable not found. Please check path.'),
      });
    } catch (err) {
      setMuseMessage({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setInstallingMuse(false);
    }
  };

  const handleLoginMuse = async () => {
    setLoggingInMuse(true);
    setMuseMessage(null);
    try {
      const msg = await loginMuseCli(aiCfg.museCliPath, aiCfg.museBrowser);
      setMuseMessage({ ok: true, text: msg });
      const res = await checkMuseCli(aiCfg.museCliPath);
      setMuseStatus(res);
    } catch (err) {
      setMuseMessage({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setLoggingInMuse(false);
    }
  };

  const handleSaveMuseCookie = async () => {
    setSavingMuseCookie(true);
    setMuseMessage(null);
    try {
      const msg = await saveMuseCliCookies(museCookieInput);
      setMuseCookieInput('');
      setMuseMessage({ ok: true, text: msg });
      const res = await checkMuseCli(aiCfg.museCliPath);
      setMuseStatus(res);
    } catch (err) {
      setMuseMessage({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setSavingMuseCookie(false);
    }
  };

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
        style={{ width: 920, height: 'min(94vh, 960px)', maxWidth: '95vw', maxHeight: '94vh', fontSize: 14 }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ fontSize: 16 }}>
          <span>{tr('환경 설정', 'Settings')}</span>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '10px 16px 0',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-panel)',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'general' ? 'btn-active' : ''}`}
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, height: 34, fontSize: 13.5, padding: '0 14px' }}
            onClick={() => setActiveTab('general')}
          >
            {tr('일반 설정', 'General')}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'ai' ? 'btn-active' : ''}`}
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, height: 34, fontSize: 13.5, padding: '0 14px', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setActiveTab('ai')}
          >
            <Sparkles size={14} />
            {tr('AI 이미지 생성', 'AI Image Generation')}
          </button>
        </div>

        <div className="modal-body" style={{ padding: 14, overflowY: 'auto', scrollbarGutter: 'stable' }}>
          {activeTab === 'general' ? (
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
                            style={{ color: 'var(--status-red)', padding: '0 8px', height: 24, fontSize: 12.5 }}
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
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13.5 }}>
              <div className="panel-card" style={{ padding: 14, gap: 12 }}>
                <div className="panel-card-title" style={{ fontSize: 14.5 }}>{tr('사용할 AI 이미지 생성 도구 선택', 'Select AI Image Provider')}</div>
                {(['free', 'paid'] as const).map((tier) => {
                  const list = AI_IMAGE_PROVIDERS.filter((p) => p.tier === tier);
                  return (
                    <div key={tier} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: tier === 'free' ? 'var(--status-green)' : 'var(--status-blue)', letterSpacing: 0.2 }}>
                        {tier === 'free'
                          ? tr('무료 / 로컬 도구', 'Free / Local Tools')
                          : tr('유료 API 도구', 'Paid API Tools')}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 9 }}>
                        {list.map((p) => {
                          const active = aiCfg.provider === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => updateAi({ provider: p.id })}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'flex-start',
                                gap: 5,
                                padding: '12px 14px',
                                borderRadius: 9,
                                textAlign: 'left',
                                cursor: 'pointer',
                                border: active ? '1.5px solid var(--accent)' : '1px solid var(--border)',
                                background: active ? 'var(--accent-soft, rgba(59,130,246,0.14))' : 'var(--bg-input)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                <span style={{ fontSize: 14, fontWeight: 700 }}>{tr(p.labelKo, p.labelEn)}</span>
                                <span
                                  style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    padding: '2px 7px',
                                    borderRadius: 99,
                                    background:
                                      p.id === 'muse_cli'
                                        ? 'var(--status-purple-bg)'
                                        : tier === 'free'
                                          ? 'var(--status-green-bg)'
                                          : 'var(--status-blue-bg)',
                                    color:
                                      p.id === 'muse_cli'
                                        ? 'var(--status-purple)'
                                        : tier === 'free'
                                          ? 'var(--status-green)'
                                          : 'var(--status-blue)',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {tr(p.badgeKo, p.badgeEn)}
                                </span>
                              </div>
                              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                                {tr(p.descKo, p.descEn)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="panel-card" style={{ padding: 14, gap: 12 }}>
                <div className="panel-card-title" style={{ fontSize: 14.5 }}>{tr('선택한 도구 연결 설정', 'Provider Connection Settings')}</div>

                {aiCfg.provider === 'pollinations' && (
                  <>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {tr(
                        'Pollinations AI는 API 키 없이 바로 무료로 이미지를 생성할 수 있습니다. 별도 토큰이 있다면 아래에 입력하세요.',
                        'Pollinations AI works for free without an API key. Optionally enter your token below.'
                      )}
                    </div>
                    <div className="field-row">
                      <span className="field-label">{tr('API Key (선택사항)', 'API Key (Optional)')}</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 22, padding: '0 8px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={() => openExternalLink('https://pollinations.ai')}
                      >
                        <ExternalLink size={11} /> {tr('Pollinations 사이트', 'Pollinations')}
                      </button>
                    </div>
                    <input
                      type="password"
                      className="input"
                      style={{ width: '100%' }}
                      value={aiCfg.pollinationsApiKey ?? ''}
                      onChange={(e) => updateAi({ pollinationsApiKey: e.target.value })}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder={tr('비워두면 무료 공용 모드로 실행', 'Leave blank for free mode')}
                    />
                  </>
                )}

                {aiCfg.provider === 'openai' && (
                  <>
                    <div className="field-row">
                      <span className="field-label">OpenAI API Key</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 22, padding: '0 8px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={() => openExternalLink('https://platform.openai.com/api-keys')}
                      >
                        <ExternalLink size={11} /> {tr('API Key 발급', 'Get API Key')}
                      </button>
                    </div>
                    <input
                      type="password"
                      className="input"
                      style={{ width: '100%' }}
                      value={aiCfg.openaiApiKey ?? ''}
                      onChange={(e) => updateAi({ openaiApiKey: e.target.value })}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="sk-..."
                    />
                    <div className="field-row">
                      <span className="field-label">{tr('모델', 'Model')}</span>
                      <select
                        className="select"
                        style={{ width: 280, fontSize: 13, height: 32 }}
                        value={
                          !aiCfg.openaiModel ||
                          aiCfg.openaiModel.startsWith('dall-e') ||
                          aiCfg.openaiModel.startsWith('gpt-image-1')
                            ? 'gpt-image-2.6-sunburst'
                            : aiCfg.openaiModel
                        }
                        onChange={(e) => updateAi({ openaiModel: e.target.value })}
                      >
                        <option value="gpt-image-2.6-sunburst">gpt-image-2.6-sunburst (고품질·텍스트)</option>
                        <option value="gpt-image-2.6-flare">gpt-image-2.6-flare (빠른 생성·최신)</option>
                        <option value="gpt-image-2.5-sunburst">gpt-image-2.5-sunburst (2.5 고성능)</option>
                        <option value="gpt-image-2.5-flare">gpt-image-2.5-flare (2.5 빠른 생성)</option>
                      </select>
                    </div>
                  </>
                )}

                {aiCfg.provider === 'gemini' && (
                  <>
                    <div
                      style={{
                        fontSize: 13,
                        lineHeight: 1.55,
                        color: 'var(--text-secondary)',
                        background: 'var(--status-green-bg)',
                        border: '1px solid var(--status-green-border)',
                        borderRadius: 8,
                        padding: '10px 12px',
                      }}
                    >
                      <strong style={{ color: 'var(--status-green)' }}>{tr('무료 티어 사용량 안내', 'Free Tier Quota Info')}</strong>
                      <div style={{ marginTop: 4 }}>
                        {tr(
                          '• Google AI Studio 무료 티어는 분당·일일 요청 횟수가 제한됩니다.\n• 이미지 생성 모델은 무료 쿼터가 매우 작아 테스트·소량 사용에 적합하며, 결제 계정이 연결되지 않은 프로젝트에서는 한도 초과(429) 안내가 자주 발생할 수 있습니다.\n• 안정적인 대량 생성이 필요하면 [유료 API 도구 → Google Gemini 유료 API] 또는 Muse AI CLI를 사용하세요.',
                          '• Google AI Studio free tier has strict per-minute and daily limits.\n• Image generation models have a very small free quota and may frequently hit rate limits without billing.\n• For reliable generation, switch to Google Gemini (Paid API) or Muse AI CLI.'
                        ).split('\n').map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    </div>
                    <div className="field-row">
                      <span className="field-label" style={{ fontSize: 13.5 }}>Google Gemini API Key ({tr('무료', 'Free')})</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 26, padding: '0 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={() => openExternalLink('https://aistudio.google.com/apikey')}
                      >
                        <ExternalLink size={12} /> {tr('API Key 발급', 'Get API Key')}
                      </button>
                    </div>
                    <input
                      type="password"
                      className="input"
                      style={{ width: '100%', fontSize: 13.5, height: 34 }}
                      value={aiCfg.geminiApiKey ?? ''}
                      onChange={(e) => updateAi({ geminiApiKey: e.target.value })}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="AIza..."
                    />
                    <div className="field-row">
                      <span className="field-label" style={{ fontSize: 13.5 }}>{tr('모델', 'Model')}</span>
                      <select
                        className="select"
                        style={{ width: 280, fontSize: 13, height: 32 }}
                        value={
                          (aiCfg.geminiModel ?? 'gemini-2.5-flash-image').startsWith('imagen-3.0')
                            ? 'gemini-2.5-flash-image'
                            : (aiCfg.geminiModel ?? 'gemini-2.5-flash-image')
                        }
                        onChange={(e) => updateAi({ geminiModel: e.target.value })}
                      >
                        <option value="gemini-2.5-flash-image">gemini-2.5-flash-image (Nano Banana)</option>
                        <option value="gemini-3.1-flash-image">gemini-3.1-flash-image</option>
                        <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1</option>
                        <option value="gemini-3-pro-image">gemini-3-pro-image</option>
                      </select>
                    </div>
                  </>
                )}

                {aiCfg.provider === 'gemini_paid' && (
                  <>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {tr(
                        '결제(Billing)가 연결된 Google AI Studio API Key를 등록하면 무료 티어 제한 없이 안정적으로 고화질 이미지를 생성할 수 있습니다.',
                        'Register a billing-enabled Google AI Studio API Key for higher quotas and reliable generation.'
                      )}
                    </div>
                    <div className="field-row">
                      <span className="field-label" style={{ fontSize: 13.5 }}>Google Gemini API Key ({tr('유료', 'Paid')})</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 26, padding: '0 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={() => openExternalLink('https://aistudio.google.com/apikey')}
                      >
                        <ExternalLink size={12} /> {tr('API Key / 결제 관리', 'API Key / Billing')}
                      </button>
                    </div>
                    <input
                      type="password"
                      className="input"
                      style={{ width: '100%', fontSize: 13.5, height: 34 }}
                      value={aiCfg.geminiPaidApiKey ?? ''}
                      onChange={(e) => updateAi({ geminiPaidApiKey: e.target.value })}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="AIza..."
                    />
                    <div className="field-row">
                      <span className="field-label" style={{ fontSize: 13.5 }}>{tr('모델', 'Model')}</span>
                      <select
                        className="select"
                        style={{ width: 280, fontSize: 13, height: 32 }}
                        value={aiCfg.geminiPaidModel ?? 'gemini-3.1-flash-image'}
                        onChange={(e) => updateAi({ geminiPaidModel: e.target.value })}
                      >
                        <option value="gemini-3.1-flash-image">gemini-3.1-flash-image</option>
                        <option value="gemini-3-pro-image">gemini-3-pro-image</option>
                        <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1</option>
                        <option value="gemini-2.5-flash-image">gemini-2.5-flash-image (Nano Banana)</option>
                      </select>
                    </div>
                  </>
                )}

                {aiCfg.provider === 'stability' && (
                  <>
                    <div className="field-row">
                      <span className="field-label">Stability AI API Key</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 22, padding: '0 8px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={() => openExternalLink('https://platform.stability.ai/account/keys')}
                      >
                        <ExternalLink size={11} /> {tr('API Key 발급', 'Get API Key')}
                      </button>
                    </div>
                    <input
                      type="password"
                      className="input"
                      style={{ width: '100%' }}
                      value={aiCfg.stabilityApiKey ?? ''}
                      onChange={(e) => updateAi({ stabilityApiKey: e.target.value })}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="sk-..."
                    />
                  </>
                )}

                {aiCfg.provider === 'muse_cli' && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        background: 'var(--status-purple-bg)',
                        border: '1px solid var(--status-purple-border)',
                        borderRadius: 8,
                        padding: '10px 12px',
                        fontSize: 13,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.45,
                      }}
                    >
                      <span>
                        {tr(
                          '① [앱에서 설치] → ② 브라우저에서 muse.ai 로그인 → ③ [브라우저 로그인] 또는 hatch_sess 쿠키 저장 순서로 연결하세요.',
                          '① Install → ② Sign in to muse.ai in browser → ③ Click Browser Login or save hatch_sess cookie.'
                        )}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 28, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, flexShrink: 0 }}
                        onClick={() => setMuseGuideOpen(true)}
                      >
                        <HelpCircle size={13} /> {tr('설정 안내', 'Setup Guide')}
                      </button>
                    </div>
                    <div className="field-label" style={{ fontSize: 13.5 }}>{tr('Muse AI CLI 실행 경로 / 명령어', 'Muse AI CLI Executable / Path')}</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        className="input"
                        style={{ flex: 1 }}
                        value={
                          aiCfg.museCliPath === 'muse'
                            ? 'muse-cli'
                            : (aiCfg.museCliPath ?? 'muse-cli')
                        }
                        onChange={(e) => updateAi({ museCliPath: e.target.value })}
                        onKeyDown={(e) => e.stopPropagation()}
                        placeholder="muse-cli"
                      />
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 30, whiteSpace: 'nowrap' }}
                        disabled={checkingMuse}
                        onClick={handleCheckMuse}
                      >
                        <RefreshCw size={12} /> {checkingMuse ? tr('확인 중...', 'Checking...') : tr('연결 확인', 'Check CLI')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ height: 30, whiteSpace: 'nowrap' }}
                        disabled={installingMuse}
                        onClick={handleInstallMuse}
                      >
                        <Download size={12} /> {installingMuse ? tr('설치 중...', 'Installing...') : tr('앱에서 설치', 'Install')}
                      </button>
                    </div>
                    <div className="field-row">
                      <span className="field-label">{tr('설치 패키지명', 'Install Package')}</span>
                      <input
                        type="text"
                        className="input"
                        style={{ width: 220, fontSize: 12 }}
                        value={
                          aiCfg.museInstallPackage === 'muse-ai-cli'
                            ? 'muse-cli'
                            : (aiCfg.museInstallPackage ?? 'muse-cli')
                        }
                        onChange={(e) => updateAi({ museInstallPackage: e.target.value })}
                        onKeyDown={(e) => e.stopPropagation()}
                        placeholder="muse-cli"
                      />
                    </div>
                    <label className="field-row" style={{ cursor: 'pointer' }}>
                      <span>{tr('브라우저 로그인 정보 사용', 'Use Browser Login Session')}</span>
                      <input
                        type="checkbox"
                        checked={aiCfg.museBrowserAuth ?? true}
                        onChange={(e) => updateAi({ museBrowserAuth: e.target.checked })}
                      />
                    </label>
                    {(aiCfg.museBrowserAuth ?? true) && (
                      <div className="field-row">
                        <span className="field-label">{tr('로그인 브라우저', 'Browser')}</span>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <select
                            className="select"
                            style={{ width: 150 }}
                            value={aiCfg.museBrowser ?? 'default'}
                            onChange={(e) => updateAi({ museBrowser: e.target.value as AiImageSettings['museBrowser'] })}
                          >
                            <option value="default">{tr('기본 브라우저', 'Default')}</option>
                            <option value="chrome">Chrome</option>
                            <option value="safari">Safari</option>
                            <option value="edge">Edge</option>
                            <option value="firefox">Firefox</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ height: 28, whiteSpace: 'nowrap' }}
                            disabled={loggingInMuse}
                            onClick={handleLoginMuse}
                          >
                            <LogIn size={12} /> {loggingInMuse ? tr('연결 중...', 'Connecting...') : tr('브라우저 로그인', 'Browser Login')}
                          </button>
                        </div>
                      </div>
                    )}
                    {museStatus && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontSize: 12,
                          color: museStatus.available ? 'var(--status-green)' : 'var(--status-red)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {museStatus.available ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                          <span>
                            {museStatus.available
                              ? tr(`연결됨 (${museStatus.path}${museStatus.version ? ` · ${museStatus.version}` : ''})`, `Detected (${museStatus.path})`)
                              : tr(`찾을 수 없음 (${museStatus.path}) — [앱에서 설치]를 눌러 설치하거나 경로를 확인하세요.`, `Not found (${museStatus.path}) — click Install or verify path.`)}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '1px 7px',
                            borderRadius: 99,
                            background: museStatus.hasCookies ? 'var(--status-green-bg)' : 'var(--status-red-bg)',
                            color: museStatus.hasCookies ? 'var(--status-green)' : 'var(--status-red)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {museStatus.hasCookies ? tr('쿠키 연결됨', 'Cookie OK') : tr('쿠키 없음', 'No Cookie')}
                        </span>
                      </div>
                    )}
                    {museMessage && (
                      <div style={{ fontSize: 12, color: museMessage.ok ? 'var(--status-green)' : 'var(--status-red)', lineHeight: 1.4 }}>
                        {museMessage.text}
                      </div>
                    )}
                    <div className="field-label">{tr('hatch_sess 쿠키 직접 입력 (선택)', 'Manual hatch_sess Cookie (Optional)')}</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="password"
                        className="input"
                        style={{ flex: 1, fontSize: 12 }}
                        value={museCookieInput}
                        onChange={(e) => setMuseCookieInput(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') handleSaveMuseCookie();
                        }}
                        placeholder="hatch_sess=..."
                      />
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ height: 30, whiteSpace: 'nowrap' }}
                        disabled={savingMuseCookie || !museCookieInput.trim()}
                        onClick={handleSaveMuseCookie}
                      >
                        {savingMuseCookie ? tr('저장 중...', 'Saving...') : tr('쿠키 저장', 'Save Cookie')}
                      </button>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      {tr(
                        'content_agent와 동일하게 muse-cli auth export 및 ~/.config/muse-cli/cookies.txt(hatch_sess) 세션을 사용합니다.',
                        'Uses muse-cli auth export and ~/.config/muse-cli/cookies.txt (hatch_sess) session.'
                      )}
                    </div>
                  </>
                )}

                <div className="field-row" style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 2 }}>
                  <span className="field-label" style={{ fontSize: 13.5 }}>{tr('기본 생성 비율', 'Default Aspect Ratio')}</span>
                  {(() => {
                    const list = getSupportedAiAspects(aiCfg.provider);
                    const cur = list.includes(aiCfg.aspectRatio ?? list[0]) ? (aiCfg.aspectRatio ?? list[0]) : list[0];
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${list.length}, 1fr)`, gap: 4, width: list.length * 60 }}>
                        {list.map((ar) => (
                          <button
                            key={ar}
                            type="button"
                            className={`btn btn-sm ${cur === ar ? 'btn-active' : ''}`}
                            style={{ fontSize: 12.5, height: 30 }}
                            onClick={() => updateAi({ aspectRatio: ar })}
                          >
                            {ar}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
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

      {museGuideOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1120 }}
          onMouseDown={(e) => {
            e.stopPropagation();
            setMuseGuideOpen(false);
          }}
        >
          <div
            className="modal-card"
            style={{ width: 640, maxWidth: '94vw', fontSize: 14, lineHeight: 1.6 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ fontSize: 16 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <HelpCircle size={16} color="var(--accent)" />
                {tr('Muse AI CLI 설정 안내 (초보자 가이드)', 'Muse AI CLI Setup Guide')}
              </span>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => setMuseGuideOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 18 }}>
              <div className="panel-card" style={{ padding: 12, gap: 4 }}>
                <strong style={{ fontSize: 14.5, color: 'var(--accent-text)' }}>
                  {tr('1단계. muse-cli 설치하기', 'Step 1. Install muse-cli')}
                </strong>
                <div>
                  {tr(
                    '설정 화면의 [앱에서 설치] 버튼을 누르면 자동으로 설치됩니다. (uv → pipx → pip3 순서로 자동 시도)',
                    'Click [Install] in Settings to install automatically (tries uv → pipx → pip3).'
                  )}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                  uv tool install muse-cli  /  pipx install muse-cli
                </div>
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 6 }}>
                <strong style={{ fontSize: 14.5, color: 'var(--accent-text)' }}>
                  {tr('2단계. 브라우저에서 muse.ai 로그인', 'Step 2. Sign in to muse.ai in your browser')}
                </strong>
                <div>
                  {tr(
                    'Chrome, Brave, Firefox 등 평소 사용하는 브라우저에서 muse.ai에 접속해 로그인하세요.',
                    'Open muse.ai in Chrome, Brave, or Firefox and sign in to your account.'
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ width: 'fit-content', height: 28, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}
                  onClick={() => openExternalLink('https://muse.ai')}
                >
                  <ExternalLink size={12} /> {tr('muse.ai 열기', 'Open muse.ai')}
                </button>
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 4 }}>
                <strong style={{ fontSize: 14.5, color: 'var(--accent-text)' }}>
                  {tr('3단계. 로그인 쿠키 연결하기', 'Step 3. Connect your login cookie')}
                </strong>
                <div>
                  {tr(
                    '방법 A (자동): 설정 화면에서 [브라우저 로그인] 버튼을 눌러 쿠키를 자동으로 가져옵니다.',
                    'Option A (Auto): Click [Browser Login] in Settings to export cookies automatically.'
                  )}
                </div>
                <div>
                  {tr(
                    '방법 B (수동): 자동 가져오기가 안 되는 경우 브라우저 개발자 도구(F12) → Application → Cookies → muse.ai에서 hatch_sess 값을 복사해 [hatch_sess 쿠키 직접 입력] 칸에 붙여넣고 [쿠키 저장]을 누르세요.',
                    'Option B (Manual): Open DevTools (F12) → Application → Cookies → muse.ai, copy the hatch_sess value, paste it into the manual input, and click Save Cookie.'
                  )}
                </div>
              </div>

              <div className="panel-card" style={{ padding: 12, gap: 4 }}>
                <strong style={{ fontSize: 14.5, color: 'var(--accent-text)' }}>
                  {tr('4단계. 연결 확인 및 사용', 'Step 4. Verify & Generate')}
                </strong>
                <div>
                  {tr(
                    '[연결 확인] 버튼을 눌러 "연결됨"과 "쿠키 연결됨" 배지가 초록색으로 표시되면 준비 완료입니다! 왼쪽 도구 막대의 [AI 생성] 버튼을 눌러 이미지를 만들어보세요.',
                    'Click [Check CLI]. Once both "Detected" and "Cookie OK" show green, use the [AI Gen] tool in the left rail!'
                  )}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={() => setMuseGuideOpen(false)}>
                {tr('확인', 'Got it')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
