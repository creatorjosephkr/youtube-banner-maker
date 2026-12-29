import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  Minus,
  Moon,
  Pin,
  PinOff,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  UserCheck,
  X,
  Youtube,
} from 'lucide-react';
import appIcon from '../assets/app-icon.png';
import { getPlatformInfo, isTauri, loadSettings, openExternalLink } from '../services/tauriBridge';
import './youtubeGuide.css';

const LINKS = {
  createProject: 'https://console.cloud.google.com/projectcreate',
  youtubeApi: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com',
  consentScreen: 'https://console.cloud.google.com/apis/credentials/consent',
  credentials: 'https://console.cloud.google.com/apis/credentials',
};

export const YouTubeConnectGuideApp: React.FC = () => {
  const [lang, setLang] = useState<'ko' | 'en'>('ko');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [isWindows, setIsWindows] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const isKo = lang === 'ko';
  const tr = (ko: string, en: string) => (isKo ? ko : en);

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
    const title = isKo
      ? '아트마루(ArtMaru) — 유튜브 채널 연결 가이드'
      : 'ArtMaru — YouTube Channel Connection Guide';
    document.title = title;
    if (isTauri()) {
      import('@tauri-apps/api/window')
        .then(({ getCurrentWindow }) => getCurrentWindow().setTitle(title))
        .catch(() => {});
    }
  }, [lang, isKo]);

  const toggleAlwaysOnTop = async () => {
    const next = !alwaysOnTop;
    setAlwaysOnTop(next);
    if (isTauri()) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().setAlwaysOnTop(next);
      } catch {
        // ignore
      }
    }
  };

  const scrollToStep = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleWinControl = async (action: 'minimize' | 'maximize' | 'close') => {
    if (!isTauri()) {
      if (action === 'close') window.close();
      return;
    }
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    if (action === 'minimize') await win.minimize();
    else if (action === 'maximize') {
      await win.toggleMaximize();
      setIsMaximized(await win.isMaximized());
    } else {
      await win.close();
    }
  };

  return (
    <div className="ytg-shell">
      {/* Top Bar */}
      <header className="ytg-topbar" data-tauri-drag-region={isWindows ? '' : undefined}>
        <div className="ytg-brand">
          <img
            src={appIcon}
            alt="ArtMaru"
            width={26}
            height={26}
            style={{ width: 26, height: 26, borderRadius: 6, objectFit: 'cover' }}
          />
          <Youtube size={18} color="#ff0000" />
          <span>{tr('구글 계정 & 유튜브 채널 연결 인포그래픽 가이드', 'YouTube Channel Connection Infographic Guide')}</span>
        </div>

        <div className="ytg-topbar-actions">
          {isTauri() && (
            <button
              type="button"
              className={`btn btn-sm ${alwaysOnTop ? 'btn-active' : ''}`}
              onClick={() => void toggleAlwaysOnTop()}
              title={tr('이 창을 항상 위에 고정 (브라우저와 나란히 보기 편해요)', 'Keep window always on top')}
            >
              {alwaysOnTop ? <Pin size={13} /> : <PinOff size={13} />}
              <span>{tr('항상 위', 'Pin')}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            style={{ minWidth: 36, fontWeight: 700 }}
            onClick={() => setLang(isKo ? 'en' : 'ko')}
          >
            {isKo ? 'En' : 'Ko'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          </button>
          {isWindows ? (
            <div style={{ display: 'flex', gap: 2, marginLeft: 6 }}>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => void handleWinControl('minimize')}>
                <Minus size={13} />
              </button>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => void handleWinControl('maximize')}>
                <Square size={11} />
              </button>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                style={{ color: '#f87171' }}
                onClick={() => void handleWinControl('close')}
                title={tr('닫기', 'Close')}
                aria-label={tr('닫기', 'Close')}
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginLeft: 4 }}
              onClick={() => void handleWinControl('close')}
              title={tr('닫기', 'Close')}
              aria-label={tr('닫기', 'Close')}
            >
              <X size={14} />
              <span>{tr('닫기', 'Close')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Content */}
      <main className="ytg-scroll">
        <div className="ytg-container">
          {/* Hero Infographic */}
          <section className="ytg-hero">
            <div>
              <h1 className="ytg-hero-title">
                <Sparkles size={22} color="var(--accent-text)" />
                <span>{tr('한 번만 연결하면, 배너를 내 유튜브 채널에 원클릭 등록!', 'Connect Once, Publish Banners to YouTube in One Click!')}</span>
              </h1>
              <p className="ytg-hero-sub">
                {tr(
                  '아트마루는 서버를 거치지 않고 내 PC에서 구글 공식 YouTube API로 직접 배너를 업로드합니다. 아래 5단계 그림을 따라 나만의 무료 Google OAuth 열쇠를 발급받아 연결해 보세요.',
                  'ArtMaru uploads banners directly from your PC to the official YouTube API with no third-party server. Follow these 5 illustrated steps to create your free personal Google OAuth credentials.'
                )}
              </p>
            </div>

            <div className="ytg-badges">
              <span className="ytg-badge"><Clock size={18} color="var(--accent-text)" style={{ flexShrink: 0 }} /> {tr('소요 시간 약 3~5분', 'Takes ~3-5 min')}</span>
              <span className="ytg-badge"><CheckCircle2 size={18} color="var(--ok)" style={{ flexShrink: 0 }} /> {tr('최초 1회만 설정', 'One-time setup')}</span>
              <span className="ytg-badge"><ShieldCheck size={18} color="#2f80ed" style={{ flexShrink: 0 }} /> {tr('완전 무료 (카드 등록 불필요)', '100% Free (No card needed)')}</span>
              <span className="ytg-badge"><Lock size={18} color="var(--warn)" style={{ flexShrink: 0 }} /> {tr('내 PC 로컬에만 안전 저장', 'Stored locally on your PC')}</span>
            </div>

            {/* Architecture Flow Diagram */}
            <div className="ytg-flow">
              <div className="ytg-flow-node">
                <div className="ytg-flow-icon" style={{ background: 'linear-gradient(135deg, #ff7700, #ff4d00)' }}>
                  <Sparkles size={20} />
                </div>
                <div className="ytg-flow-label">{tr('1. 아트마루', '1. ArtMaru')}</div>
                <div className="ytg-flow-desc">{tr('2560×1440 배너 완성', 'Design 2560×1440 banner')}</div>
              </div>

              <div className="ytg-flow-arrow"><ArrowRight size={20} /></div>

              <div className="ytg-flow-node">
                <div className="ytg-flow-icon" style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)' }}>
                  <Cloud size={20} />
                </div>
                <div className="ytg-flow-label">Google Cloud</div>
                <div className="ytg-flow-desc">{tr('내 전용 OAuth 키 발급', 'Personal OAuth keys')}</div>
              </div>

              <div className="ytg-flow-arrow"><ArrowRight size={20} /></div>

              <div className="ytg-flow-node">
                <div className="ytg-flow-icon" style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)' }}>
                  <ShieldCheck size={20} />
                </div>
                <div className="ytg-flow-label">{tr('구글 로그인 승인', 'Google Sign-In')}</div>
                <div className="ytg-flow-desc">{tr('안전한 공식 권한 허용', 'Official OAuth consent')}</div>
              </div>

              <div className="ytg-flow-arrow"><ArrowRight size={20} /></div>

              <div className="ytg-flow-node">
                <div className="ytg-flow-icon" style={{ background: 'linear-gradient(135deg, #ef4444, #b91c1c)' }}>
                  <Youtube size={20} />
                </div>
                <div className="ytg-flow-label">{tr('내 유튜브 채널', 'My YouTube Channel')}</div>
                <div className="ytg-flow-desc">{tr('클릭 한 번으로 즉시 적용!', 'Banner updated instantly!')}</div>
              </div>
            </div>
          </section>

          {/* Quick Jump Pills */}
          <nav className="ytg-step-nav">
            {[
              { id: 'step-1', n: 1, title: tr('프로젝트 만들기', 'Create Project') },
              { id: 'step-2', n: 2, title: tr('YouTube API 켜기', 'Enable API') },
              { id: 'step-3', n: 3, title: tr('동의 화면 & 테스터', 'Consent & Tester') },
              { id: 'step-4', n: 4, title: tr('데스크톱 키 발급', 'OAuth Client ID') },
              { id: 'step-5', n: 5, title: tr('아트마루 연결 완료', 'Connect & Done') },
            ].map((item) => (
              <button key={item.id} type="button" className="ytg-step-pill" onClick={() => scrollToStep(item.id)}>
                <span className="ytg-step-num">{item.n}</span>
                <span className="ytg-step-pill-text">{item.title}</span>
              </button>
            ))}
          </nav>

          {/* STEP 1 */}
          <article id="step-1" className="ytg-step-card">
            <div className="ytg-step-left">
              <div className="ytg-step-header">
                <span className="ytg-step-badge">STEP 1</span>
                <h2 className="ytg-step-title">{tr('Google Cloud 프로젝트 만들기', 'Create a Google Cloud Project')}</h2>
              </div>
              <ol className="ytg-step-list">
                <li>
                  {tr(
                    '아래 버튼을 눌러 Google Cloud 콘솔에 유튜브 채널의 구글 계정으로 로그인합니다.',
                    'Click the button below and sign in to Google Cloud Console with your YouTube Google account.'
                  )}
                </li>
                <li>
                  {tr(
                    '프로젝트 이름에 원하는 이름(예: ',
                    'Enter a project name (e.g., '
                  )}
                  <strong>ArtMaru-Banner</strong>
                  {tr(')을 입력하고 ', ') and click ')}
                  <strong>{tr('만들기(CREATE)', 'CREATE')}</strong>
                  {tr('를 클릭합니다.', '.')}
                </li>
                <li>
                  {tr(
                    '생성이 끝나면 상단 프로젝트 선택기에서 방금 만든 프로젝트가 선택되어 있는지 확인하세요.',
                    'Once created, make sure the new project is selected in the top project switcher.'
                  )}
                </li>
              </ol>
              <div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void openExternalLink(LINKS.createProject)}>
                  <ExternalLink size={13} />
                  <span>{tr('Google Cloud 프로젝트 만들기 열기', 'Open Create Project Page')}</span>
                </button>
              </div>
            </div>
            <div className="ytg-step-right">
              <div className="ytg-mockup">
                <div className="ytg-mockup-bar">
                  <span className="ytg-dot" /><span className="ytg-dot" /><span className="ytg-dot" />
                  <span>console.cloud.google.com/projectcreate</span>
                </div>
                <div className="ytg-mockup-body">
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{tr('새 프로젝트', 'New Project')}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{tr('프로젝트 이름 *', 'Project name *')}</div>
                  <div className="ytg-mock-input">ArtMaru-Banner</div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                    <span className="ytg-mock-btn">{tr('만들기', 'CREATE')}</span>
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* STEP 2 */}
          <article id="step-2" className="ytg-step-card">
            <div className="ytg-step-left">
              <div className="ytg-step-header">
                <span className="ytg-step-badge">STEP 2</span>
                <h2 className="ytg-step-title">{tr('YouTube Data API v3 사용 설정', 'Enable YouTube Data API v3')}</h2>
              </div>
              <ol className="ytg-step-list">
                <li>
                  {tr(
                    '아래 버튼을 눌러 API 라이브러리에서 ',
                    'Click the button below to open '
                  )}
                  <strong>YouTube Data API v3</strong>
                  {tr(' 페이지로 이동합니다.', ' in the API Library.')}
                </li>
                <li>
                  {tr('파란색 ', 'Click the blue ')}
                  <strong>{tr('사용(ENABLE)', 'ENABLE')}</strong>
                  {tr(' 버튼을 클릭해 활성화합니다.', ' button to turn it on.')}
                </li>
              </ol>
              <div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void openExternalLink(LINKS.youtubeApi)}>
                  <ExternalLink size={13} />
                  <span>{tr('YouTube Data API v3 페이지 열기', 'Open YouTube Data API v3')}</span>
                </button>
              </div>
            </div>
            <div className="ytg-step-right">
              <div className="ytg-mockup">
                <div className="ytg-mockup-bar">
                  <span className="ytg-dot" /><span className="ytg-dot" /><span className="ytg-dot" />
                  <span>API Library</span>
                </div>
                <div className="ytg-mockup-body">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: 8, background: '#ff0000', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Youtube size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5 }}>YouTube Data API v3</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Google</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span className="ytg-mock-btn">{tr('사용 (ENABLE)', 'ENABLE')}</span>
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* STEP 3 */}
          <article id="step-3" className="ytg-step-card">
            <div className="ytg-step-left">
              <div className="ytg-step-header">
                <span className="ytg-step-badge">STEP 3</span>
                <h2 className="ytg-step-title">{tr('OAuth 동의 화면 & 테스트 사용자 추가', 'OAuth Consent Screen & Test User')}</h2>
              </div>
              <ol className="ytg-step-list">
                <li>
                  {tr('OAuth 동의 화면(또는 Google Auth Platform → 대상)에서 사용자 유형을 ', 'In OAuth Consent Screen (or Google Auth Platform → Audience), choose ')}
                  <strong>{tr('외부(External)', 'External')}</strong>
                  {tr('로 선택합니다.', '.')}
                </li>
                <li>
                  {tr('앱 이름에 ', 'Enter ')}
                  <strong>ArtMaru</strong>
                  {tr(', 이메일 칸에 내 Gmail 주소를 입력하고 저장합니다.', ' as the app name and your Gmail for contact emails, then save.')}
                </li>
                <li>
                  <strong>{tr('테스트 사용자(Test users)', 'Test users')}</strong>
                  {tr(
                    ' 항목에서 [+ ADD USERS]를 눌러 내 유튜브 채널의 구글 이메일 주소를 추가하고 저장합니다.',
                    ' section: click [+ ADD USERS], add your YouTube Google email address, and save.'
                  )}
                </li>
              </ol>
              <div className="ytg-callout ytg-callout-warn">
                <AlertTriangle size={16} color="var(--warn)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>{tr('꼭 확인하세요!', 'Important:')}</strong>{' '}
                  {tr(
                    '테스트 사용자에 본인 Gmail을 추가하지 않으면 로그인 시 "403: access_denied" 오류가 발생합니다.',
                    'Without adding your own Gmail as a Test User, Google login will fail with "403: access_denied".'
                  )}
                </div>
              </div>
              <div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void openExternalLink(LINKS.consentScreen)}>
                  <ExternalLink size={13} />
                  <span>{tr('OAuth 동의 화면 설정 열기', 'Open OAuth Consent Screen')}</span>
                </button>
              </div>
            </div>
            <div className="ytg-step-right">
              <div className="ytg-mockup">
                <div className="ytg-mockup-bar">
                  <span className="ytg-dot" /><span className="ytg-dot" /><span className="ytg-dot" />
                  <span>OAuth Consent / Audience</span>
                </div>
                <div className="ytg-mockup-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: 'var(--text-muted)' }}>{tr('게시 상태', 'Publishing status')}</span>
                    <span style={{ fontWeight: 700 }}>{tr('테스트 중 (Testing)', 'Testing')}</span>
                  </div>
                  <div className="ytg-mock-highlight">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <UserCheck size={14} color="var(--accent-text)" />
                      <span>{tr('테스트 사용자 (Test users)', 'Test users')}</span>
                    </div>
                    <div className="ytg-mock-input">my-channel@gmail.com</div>
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* STEP 4 */}
          <article id="step-4" className="ytg-step-card">
            <div className="ytg-step-left">
              <div className="ytg-step-header">
                <span className="ytg-step-badge">STEP 4</span>
                <h2 className="ytg-step-title">{tr('OAuth 클라이언트 ID (데스크톱 앱) 발급', 'Create Desktop App OAuth Client ID')}</h2>
              </div>
              <ol className="ytg-step-list">
                <li>
                  {tr('사용자 인증 정보 페이지에서 상단의 ', 'In Credentials, click ')}
                  <strong>{tr('[+ 사용자 인증 정보 만들기] → [OAuth 클라이언트 ID]', '[+ CREATE CREDENTIALS] → [OAuth client ID]')}</strong>
                  {tr('를 선택합니다.', '.')}
                </li>
                <li>
                  {tr('애플리케이션 유형을 반드시 ', 'Set Application type to ')}
                  <strong>{tr('데스크톱 앱 (Desktop app)', 'Desktop app')}</strong>
                  {tr('으로 선택하고 만들기를 누릅니다.', ' and click Create.')}
                </li>
                <li>
                  {tr('화면에 나타나는 ', 'Copy both the ')}
                  <strong>{tr('클라이언트 ID', 'Client ID')}</strong>
                  {tr('와 ', ' and ')}
                  <strong>{tr('클라이언트 보안 비밀번호(Secret)', 'Client Secret')}</strong>
                  {tr('를 복사해 두세요.', '.')}
                </li>
              </ol>
              <div>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void openExternalLink(LINKS.credentials)}>
                  <ExternalLink size={13} />
                  <span>{tr('사용자 인증 정보 페이지 열기', 'Open Credentials Page')}</span>
                </button>
              </div>
            </div>
            <div className="ytg-step-right">
              <div className="ytg-mockup">
                <div className="ytg-mockup-bar">
                  <span className="ytg-dot" /><span className="ytg-dot" /><span className="ytg-dot" />
                  <span>OAuth Client Created</span>
                </div>
                <div className="ytg-mockup-body">
                  <div className="ytg-mock-highlight" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <KeyRound size={13} color="var(--accent-text)" />
                    <span>{tr('유형: 데스크톱 앱 (Desktop app)', 'Type: Desktop app')}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Client ID</div>
                  <div className="ytg-mock-input" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>12345...apps.googleusercontent.com</span>
                    <Copy size={13} />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Client Secret</div>
                  <div className="ytg-mock-input" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>GOCSPX-xxxxxxxxxxxx</span>
                    <Copy size={13} />
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* STEP 5 */}
          <article id="step-5" className="ytg-step-card">
            <div className="ytg-step-left">
              <div className="ytg-step-header">
                <span className="ytg-step-badge">STEP 5</span>
                <h2 className="ytg-step-title">{tr('아트마루에 입력 후 구글 로그인 승인', 'Paste Keys in ArtMaru & Approve Sign-In')}</h2>
              </div>
              <ol className="ytg-step-list">
                <li>
                  {tr(
                    '아트마루의 [내 채널에 등록하기] 창(또는 [설정])에 복사한 클라이언트 ID와 보안 비밀번호를 붙여넣고 ',
                    'Paste your Client ID & Client Secret in ArtMaru\'s [Apply to Channel] dialog (or [Settings]) and click '
                  )}
                  <strong>{tr('[구글 계정 연결하기]', '[Connect Google Account]')}</strong>
                  {tr('를 누릅니다.', '.')}
                </li>
                <li>
                  {tr(
                    '웹 브라우저에서 구글 계정을 선택하면 "Google에서 확인하지 않은 앱" 경고가 나올 수 있습니다. 내가 직접 만든 개인 테스트 앱이므로 왼쪽 아래 ',
                    'When Google shows "Google hasn\'t verified this app", since it is your own personal app, click '
                  )}
                  <strong>{tr('[고급] → [ArtMaru(안전하지 않음)(으)로 이동]', '[Advanced] → [Go to ArtMaru (unsafe)]')}</strong>
                  {tr('을 눌러 진행합니다.', ' to continue.')}
                </li>
                <li>
                  {tr('YouTube 계정 관리 권한을 허용하면 연결이 완료되며, 이제 클릭 한 번으로 배너를 바로 적용할 수 있습니다!', 'Allow YouTube channel management permission — you\'re connected and ready for 1-click banner publishing!')}
                </li>
              </ol>
              <div className="ytg-callout ytg-callout-ok">
                <CheckCircle2 size={16} color="var(--ok)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  {tr(
                    '한 번 연결해 두면 다음부터는 이 과정을 반복할 필요 없이 바로 "내 채널에 등록하기" 버튼만 누르면 됩니다!',
                    'Once connected, you never need to repeat this setup — just click "Apply to Channel" anytime!'
                  )}
                </div>
              </div>
            </div>
            <div className="ytg-step-right">
              <div className="ytg-mockup">
                <div className="ytg-mockup-bar">
                  <span className="ytg-dot" /><span className="ytg-dot" /><span className="ytg-dot" />
                  <span>Google OAuth Consent</span>
                </div>
                <div className="ytg-mockup-body">
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {tr('Google에서 확인하지 않은 앱', "Google hasn't verified this app")}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {tr('내가 만든 개인 프로젝트이므로 안심하고 진행할 수 있습니다.', 'Safe to proceed — this is your own personal Google Cloud app.')}
                  </div>
                  <div className="ytg-mock-highlight" style={{ fontSize: 13 }}>
                    1. {tr('왼쪽 아래 [고급] 클릭', 'Click [Advanced]')}<br />
                    2. {tr('[ArtMaru(안전하지 않음)(으)로 이동] 클릭', 'Click [Go to ArtMaru (unsafe)]')}<br />
                    3. {tr('[계속] 눌러 권한 허용', 'Click [Continue] to grant access')}
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* FAQ */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 17.5, fontWeight: 800 }}>
              {tr('자주 묻는 질문 (FAQ)', 'Frequently Asked Questions')}
            </h3>
            <div className="ytg-faq-grid">
              <div className="ytg-faq-card">
                <div className="ytg-faq-q">{tr('Q. 비용이 발생하나요?', 'Q. Does this cost anything?')}</div>
                <div className="ytg-faq-a">
                  {tr(
                    '아니요. YouTube Data API v3는 매일 무료 할당량(10,000 unit)을 제공하며, 신용카드 등록 없이 개인 용도로 완전히 무료입니다.',
                    'No. YouTube Data API v3 includes a generous free daily quota (10,000 units) with no billing or credit card required.'
                  )}
                </div>
              </div>
              <div className="ytg-faq-card">
                <div className="ytg-faq-q">{tr('Q. 403 access_denied 오류가 나요', 'Q. I got a 403 access_denied error')}</div>
                <div className="ytg-faq-a">
                  {tr(
                    'STEP 3의 OAuth 동의 화면 → "테스트 사용자(Test users)"에 로그인하려는 구글 이메일 주소를 추가하고 저장했는지 확인해 주세요.',
                    'Make sure you added your Google email under STEP 3 → OAuth Consent Screen → "Test users" and clicked Save.'
                  )}
                </div>
              </div>
              <div className="ytg-faq-card">
                <div className="ytg-faq-q">{tr('Q. 401 deleted_client 오류가 나요', 'Q. I got a 401 deleted_client error')}</div>
                <div className="ytg-faq-a">
                  {tr(
                    '저장된 OAuth 클라이언트 ID가 Google Cloud 콘솔에서 삭제되었을 때 발생합니다. 아트마루에서 [키 초기화]를 누른 뒤, STEP 4에서 새 데스크톱 앱 클라이언트 ID와 보안 비밀번호를 발급받아 다시 입력해 주세요.',
                    'This happens when the saved OAuth Client ID was deleted in Google Cloud Console. Click [Clear Keys] in ArtMaru, then create and paste a new Desktop App Client ID & Secret from STEP 4.'
                  )}
                </div>
              </div>
              <div className="ytg-faq-card">
                <div className="ytg-faq-q">{tr('Q. 내 키와 계정은 안전한가요?', 'Q. Are my keys and account safe?')}</div>
                <div className="ytg-faq-a">
                  {tr(
                    '네. 입력한 OAuth 키와 인증 토큰은 외부 서버로 전송되지 않으며, 오직 내 PC 로컬 앱 데이터 폴더에만 저장됩니다.',
                    'Yes. Your OAuth keys and tokens never touch any third-party server — they are stored strictly in your local app data folder.'
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
