import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Home,
  Menu,
  Monitor,
  Moon,
  PlaySquare,
  Search,
  Smartphone,
  Sun,
  Tablet,
  ThumbsUp,
  Tv,
  User,
  Video,
  X,
} from 'lucide-react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, SAFE_ZONES, isProfileDocument, type BannerDocument } from '../types/editor';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { ensureDocumentFontsLoaded } from '../utils/fontLoader';
import { getYouTubeChannelPreviewData, type YouTubeChannelPreviewData } from '../services/tauriBridge';
import { useI18n } from '../i18n';
import thumbBannerGuide from '../assets/preview/thumb-banner-guide.jpg';
import thumbDeskSetup from '../assets/preview/thumb-desk-setup.jpg';
import thumbEditingTools from '../assets/preview/thumb-editing-tools.jpg';
import thumbColorLayout from '../assets/preview/thumb-color-layout.jpg';

type PreviewDevice = 'pc' | 'mobile' | 'tablet' | 'tv';

interface YouTubePreviewModalProps {
  doc: BannerDocument;
  appTheme: 'light' | 'dark';
  onClose: () => void;
}

const DUMMY_VIDEOS_KO = [
  { id: 1, title: '초보자도 10분 만에 끝내는 유튜브 채널 꾸미기 가이드', views: '조회수 4.2만회', time: '2일 전', duration: '10:24', grad: 'linear-gradient(135deg, #1d3557, #457b9d)', thumb: thumbBannerGuide },
  { id: 2, title: '작업 효율이 확 올라가는 데스크테리어 브이로그', views: '조회수 8.9만회', time: '1주 전', duration: '14:08', grad: 'linear-gradient(135deg, #3c1e2e, #b5485d)', thumb: thumbDeskSetup },
  { id: 3, title: '2026 크리에이터가 꼭 써봐야 할 무료 편집 툴 TOP 5', views: '조회수 12만회', time: '2주 전', duration: '11:52', grad: 'linear-gradient(135deg, #163a2a, #2a9d8f)', thumb: thumbEditingTools },
  { id: 4, title: '조회수 터지는 썸네일 구도와 색감 공식 총정리', views: '조회수 21만회', time: '1개월 전', duration: '16:35', grad: 'linear-gradient(135deg, #3b2616, #d97706)', thumb: thumbColorLayout },
];

const DUMMY_VIDEOS_EN = [
  { id: 1, title: 'Design a Pro YouTube Banner in Under 10 Minutes', views: '42K views', time: '2 days ago', duration: '10:24', grad: 'linear-gradient(135deg, #1d3557, #457b9d)', thumb: thumbBannerGuide },
  { id: 2, title: 'Minimal Creator Desk Setup Tour & Workflow Vlog', views: '89K views', time: '1 week ago', duration: '14:08', grad: 'linear-gradient(135deg, #3c1e2e, #b5485d)', thumb: thumbDeskSetup },
  { id: 3, title: 'Top 5 Free Editing Tools Every Creator Should Try', views: '120K views', time: '2 weeks ago', duration: '11:52', grad: 'linear-gradient(135deg, #163a2a, #2a9d8f)', thumb: thumbEditingTools },
  { id: 4, title: 'Color & Layout Formulas for High-CTR Thumbnails', views: '210K views', time: '1 month ago', duration: '16:35', grad: 'linear-gradient(135deg, #3b2616, #d97706)', thumb: thumbColorLayout },
];

export const YouTubePreviewModal: React.FC<YouTubePreviewModalProps> = ({ doc, appTheme, onClose }) => {
  const { lang, tr } = useI18n();
  const isProfile = isProfileDocument(doc);
  const docWidth = doc.width || CANVAS_WIDTH;
  const docHeight = doc.height || CANVAS_HEIGHT;
  const [device, setDevice] = useState<PreviewDevice>('pc');
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>(appTheme);
  const [bannerUrl, setBannerUrl] = useState<string>('');
  const [channelData, setChannelData] = useState<YouTubeChannelPreviewData | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  useEffect(() => {
    let active = true;
    getYouTubeChannelPreviewData().then((data) => {
      if (active && data) setChannelData(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const isLight = previewTheme === 'light';
  const yt = isLight
    ? {
        stageBg: '#e4e4ea',
        pageBg: '#ffffff',
        text: '#0f0f0f',
        subText: '#606060',
        mutedText: '#717171',
        border: '#e5e5e5',
        searchBg: '#f8f8f8',
        searchBorder: '#cccccc',
        icon: '#303030',
        subBtnBg: '#0f0f0f',
        subBtnText: '#ffffff',
        tabActive: '#0f0f0f',
        tabInactive: '#606060',
        frameBorder: '#d1d1d8',
        deviceBezel: '#d4d4dc',
        shadow: '0 20px 50px rgba(0,0,0,0.16)',
      }
    : {
        stageBg: '#0a0a0c',
        pageBg: '#0f0f0f',
        text: '#f1f1f1',
        subText: '#aaaaaa',
        mutedText: '#999999',
        border: '#262626',
        searchBg: '#121212',
        searchBorder: '#303030',
        icon: '#dddddd',
        subBtnBg: '#f1f1f1',
        subBtnText: '#0f0f0f',
        tabActive: '#f1f1f1',
        tabInactive: '#aaaaaa',
        frameBorder: '#2b2b2b',
        deviceBezel: '#2b2b30',
        shadow: '0 24px 60px rgba(0,0,0,0.65)',
      };

  const formatCount = (raw?: string | null) => {
    if (!raw) return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return raw;
    if (lang === 'ko') {
      if (n >= 10000) return `${(n / 10000).toFixed(n >= 100000 ? 0 : 1)}만`;
      return n.toLocaleString('ko-KR');
    }
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
    return n.toLocaleString('en-US');
  };

  const formatPublishedDate = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  };

  const channelName = channelData?.title || tr('크리에이터 요셉', 'Creator Joseph');
  const channelHandle = channelData?.customUrl
    ? channelData.customUrl.startsWith('@')
      ? channelData.customUrl
      : `@${channelData.customUrl}`
    : '@creatorjoseph';
  const subFormatted = formatCount(channelData?.subscriberCount);
  const vidFormatted = formatCount(channelData?.videoCount);
  const subscriberText =
    channelData && (subFormatted || vidFormatted)
      ? [
          subFormatted ? tr(`구독자 ${subFormatted}명`, `${subFormatted} subscribers`) : null,
          vidFormatted ? tr(`동영상 ${vidFormatted}개`, `${vidFormatted} videos`) : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : tr('구독자 12.8만명 · 동영상 142개', '128K subscribers · 142 videos');
  const channelDesc =
    channelData?.description?.trim() ||
    tr(
      '크리에이티브 디자인, 일상 브이로그, 제작 팁을 매주 수·토요일에 업로드합니다.',
      'Creative design, daily vlogs, and production tips every Wednesday & Saturday.'
    );
  const fallbackVideos = lang === 'ko' ? DUMMY_VIDEOS_KO : DUMMY_VIDEOS_EN;
  const videos =
    channelData && channelData.videos.length > 0
      ? channelData.videos.map((v, idx) => ({
          id: v.id,
          title: v.title,
          views: formatPublishedDate(v.publishedAt) || tr('최근 업로드', 'Recent'),
          time: channelData.title,
          duration: '',
          grad: fallbackVideos[idx % fallbackVideos.length].grad,
          thumb: v.thumbnailUrl,
        }))
      : fallbackVideos;

  const avatarImgUrl = isProfile ? bannerUrl : channelData?.thumbnailUrl || '';
  const displayBannerUrl = isProfile ? channelData?.bannerUrl || '' : bannerUrl;

  const renderAvatarCircle = (size: number, fontSize: number, withBorder = false) => (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #fa8900, #e62e2d)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize,
        fontWeight: 900,
        color: '#fff',
        flexShrink: 0,
        overflow: 'hidden',
        border: withBorder ? `2px solid ${yt.border}` : undefined,
      }}
    >
      {avatarImgUrl ? (
        <img
          src={avatarImgUrl}
          alt={channelName}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        channelName.slice(0, 1).toUpperCase() || 'J'
      )}
    </div>
  );

  useEffect(() => {
    let active = true;
    ensureDocumentFontsLoaded(doc).then((loaded) => {
      if (active && loaded) setRenderTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [doc]);

  useEffect(() => {
    const c = document.createElement('canvas');
    c.width = docWidth;
    c.height = docHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderDocumentToCanvas(ctx, doc, {
      includeChecker: false,
      onAssetLoad: () => setRenderTick((t) => t + 1),
    });
    setBannerUrl(c.toDataURL('image/png'));
  }, [doc, docWidth, docHeight, renderTick]);

  // Exact crop mapping helper for a safe zone inside the 2560x1440 banner
  const cropImgStyle = useMemo(() => {
    const makeStyle = (zone: { x: number; y: number; width: number; height: number }): React.CSSProperties => ({
      position: 'absolute',
      width: `${(CANVAS_WIDTH / zone.width) * 100}%`,
      height: `${(CANVAS_HEIGHT / zone.height) * 100}%`,
      left: `${-(zone.x / zone.width) * 100}%`,
      top: `${-(zone.y / zone.height) * 100}%`,
      maxWidth: 'none',
      maxHeight: 'none',
      pointerEvents: 'none',
      display: 'block',
    });
    return {
      desktop: makeStyle(SAFE_ZONES.desktop),
      tablet: makeStyle(SAFE_ZONES.tablet),
      mobile: makeStyle(SAFE_ZONES.allDevices),
      tv: makeStyle(SAFE_ZONES.tv),
    };
  }, []);

  const tabs = [
    tr('홈', 'Home'),
    tr('동영상', 'Videos'),
    'Shorts',
    tr('재생목록', 'Playlists'),
    tr('게시물', 'Posts'),
  ];

  return (
    <div
      className="modal-backdrop"
      style={{
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
      }}
      onMouseDown={onClose}
    >
      <div
        className="modal-card"
        style={{ width: 'min(1120px, 94vw)', height: 'min(780px, 90vh)' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span>
              {isProfile
                ? tr('유튜브 프로필 미리보기', 'YouTube Profile Preview')
                : tr('유튜브 채널 미리보기', 'YouTube Channel Preview')}
            </span>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>
              {isProfile
                ? `${docWidth} × ${docHeight}${channelData ? ` · ${channelData.title}` : ''}`
                : (
                  <>
                    {device === 'pc' && 'PC · 2560 × 423'}
                    {device === 'mobile' && `${tr('모바일', 'Mobile')} · 1546 × 423`}
                    {device === 'tablet' && `${tr('태블릿', 'Tablet')} · 1855 × 423`}
                    {device === 'tv' && 'TV · 2560 × 1440'}
                  </>
                )}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className={`btn btn-sm ${device === 'pc' ? 'btn-active' : ''}`}
              onClick={() => setDevice('pc')}
            >
              <Monitor size={13} /> PC
            </button>
            <button
              type="button"
              className={`btn btn-sm ${device === 'mobile' ? 'btn-active' : ''}`}
              onClick={() => setDevice('mobile')}
            >
              <Smartphone size={13} /> {tr('모바일', 'Mobile')}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${device === 'tablet' ? 'btn-active' : ''}`}
              onClick={() => setDevice('tablet')}
            >
              <Tablet size={13} /> {tr('태블릿', 'Tablet')}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${device === 'tv' ? 'btn-active' : ''}`}
              onClick={() => setDevice('tv')}
            >
              <Tv size={13} /> TV
            </button>
            <div style={{ width: 6, height: 18, borderRight: '1px solid var(--border)', marginRight: 6 }} />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPreviewTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={
                previewTheme === 'dark'
                  ? tr('미리보기 라이트 테마로 전환', 'Switch preview to Light theme')
                  : tr('미리보기 다크 테마로 전환', 'Switch preview to Dark theme')
              }
            >
              {previewTheme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
              <span>{previewTheme === 'dark' ? tr('라이트', 'Light') : tr('다크', 'Dark')}</span>
            </button>
            <div style={{ width: 4 }} />
            <button type="button" className="btn btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
              <span>{tr('닫기', 'Close')}</span>
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Stage */}
        <div
          className="modal-body"
          style={{
            background: yt.stageBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            overflow: 'auto',
          }}
        >
          {/* === PC MODE === */}
          {device === 'pc' && (
            <div
              style={{
                width: '100%',
                maxWidth: 1040,
                background: yt.pageBg,
                color: yt.text,
                borderRadius: 12,
                overflow: 'hidden',
                border: `1px solid ${yt.frameBorder}`,
                boxShadow: yt.shadow,
              }}
            >
              {/* Mock YouTube Topbar */}
              <div
                style={{
                  height: 48,
                  padding: '0 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: `1px solid ${yt.border}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <Menu size={18} color={yt.subText} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: 14 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        width: 24,
                        height: 17,
                        borderRadius: 4,
                        background: '#ff0000',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 9,
                        color: '#fff',
                      }}
                    >
                      ▶
                    </span>
                    <span>YouTube</span>
                  </div>
                </div>
                <div
                  style={{
                    width: '38%',
                    height: 30,
                    borderRadius: 15,
                    border: `1px solid ${yt.searchBorder}`,
                    background: yt.searchBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0 12px',
                    color: yt.mutedText,
                    fontSize: 12,
                  }}
                >
                  <span>{tr('검색', 'Search')}</span>
                  <Search size={14} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: yt.icon }}>
                  <Video size={17} />
                  <Bell size={17} />
                  <div
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      background: '#3ea6ff',
                      color: '#0f0f0f',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <User size={15} />
                  </div>
                </div>
              </div>

              {/* Banner (Desktop 2560 x 423) */}
              <div style={{ padding: '14px 28px 0' }}>
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: `${SAFE_ZONES.desktop.width} / ${SAFE_ZONES.desktop.height}`,
                    overflow: 'hidden',
                    borderRadius: 12,
                    background: '#000',
                  }}
                >
                  {displayBannerUrl ? (
                    <img
                      src={displayBannerUrl}
                      alt="Banner"
                      style={cropImgStyle.desktop}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        background: 'linear-gradient(120deg, #1e293b 0%, #334155 50%, #0f172a 100%)',
                      }}
                    />
                  )}
                  {/* Mock Desktop Links Overlay */}
                  <div
                    style={{
                      position: 'absolute',
                      right: 12,
                      bottom: 10,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 10px',
                      borderRadius: 4,
                      background: 'rgba(0,0,0,0.62)',
                      fontSize: 11,
                      color: '#f1f1f1',
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    <span style={{ color: '#3ea6ff', fontWeight: 600 }}>creatorjoseph.link</span>
                    <span style={{ color: '#bbb' }}>{tr('외 2개', '& 2 more')}</span>
                  </div>
                </div>

                {/* Channel Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '16px 0 12px' }}>
                  {renderAvatarCircle(82, 28, true)}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.2 }}>{channelName}</div>
                    <div style={{ fontSize: 12, color: yt.subText }}>
                      <strong style={{ color: yt.text }}>{channelHandle}</strong> · {subscriberText}
                    </div>
                    <div style={{ fontSize: 12, color: yt.subText, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {channelDesc}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '6px 14px',
                          borderRadius: 18,
                          background: yt.subBtnBg,
                          color: yt.subBtnText,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {tr('구독', 'Subscribe')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: 22, borderBottom: `1px solid ${yt.border}`, fontSize: 13, fontWeight: 600 }}>
                  {tabs.map((label, i) => (
                    <div
                      key={label}
                      style={{
                        padding: '8px 2px',
                        color: i === 0 ? yt.tabActive : yt.tabInactive,
                        borderBottom: i === 0 ? `2px solid ${yt.tabActive}` : '2px solid transparent',
                      }}
                    >
                      {label}
                    </div>
                  ))}
                </div>

                {/* Video Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, padding: '16px 0 22px' }}>
                  {videos.map((v) => (
                    <div key={v.id} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div
                        style={{
                          position: 'relative',
                          aspectRatio: '16 / 9',
                          borderRadius: 10,
                          background: v.grad,
                          overflow: 'hidden',
                        }}
                      >
                        <img
                          src={v.thumb}
                          alt={v.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        {v.duration && (
                          <span
                            style={{
                              position: 'absolute',
                              right: 6,
                              bottom: 6,
                              padding: '1px 5px',
                              borderRadius: 4,
                              background: 'rgba(0,0,0,0.78)',
                              color: '#fff',
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            {v.duration}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35, color: yt.text }}>{v.title}</div>
                      <div style={{ fontSize: 11, color: yt.mutedText }}>
                        {v.views} · {v.time}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* === MOBILE MODE === */}
          {device === 'mobile' && (
            <div
              style={{
                width: 390,
                background: yt.pageBg,
                color: yt.text,
                borderRadius: 34,
                padding: '10px 10px 18px',
                border: `6px solid ${yt.deviceBezel}`,
                boxShadow: yt.shadow,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
            >
              {/* Status Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 12px 8px', fontSize: 11, fontWeight: 600, color: yt.icon }}>
                <span>9:41</span>
                <span>5G · 92%</span>
              </div>

              {/* Banner (All Devices 1546 x 423) */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: `${SAFE_ZONES.allDevices.width} / ${SAFE_ZONES.allDevices.height}`,
                  overflow: 'hidden',
                  borderRadius: 8,
                  background: '#000',
                }}
              >
                {displayBannerUrl ? (
                  <img
                    src={displayBannerUrl}
                    alt="Banner"
                    style={cropImgStyle.mobile}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'linear-gradient(120deg, #1e293b 0%, #334155 50%, #0f172a 100%)',
                    }}
                  />
                )}
              </div>

              {/* Profile */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 6px 8px' }}>
                {renderAvatarCircle(56, 22)}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <div style={{ fontSize: 17, fontWeight: 800 }}>{channelName}</div>
                  <div style={{ fontSize: 11, color: yt.subText }}>{channelHandle}</div>
                  <div style={{ fontSize: 11, color: yt.subText }}>{subscriberText}</div>
                </div>
              </div>

              <div style={{ fontSize: 11, color: yt.subText, padding: '0 6px 10px', lineHeight: 1.4 }}>{channelDesc}</div>

              <div style={{ padding: '0 6px 12px' }}>
                <div
                  style={{
                    width: '100%',
                    textAlign: 'center',
                    padding: '7px 0',
                    borderRadius: 18,
                    background: yt.subBtnBg,
                    color: yt.subBtnText,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {tr('구독', 'Subscribe')}
                </div>
              </div>

              {/* Mobile Tabs */}
              <div style={{ display: 'flex', justifyContent: 'space-around', borderBottom: `1px solid ${yt.border}`, fontSize: 12, fontWeight: 600 }}>
                {tabs.slice(0, 4).map((label, i) => (
                  <div
                    key={label}
                    style={{
                      padding: '7px 4px',
                      color: i === 0 ? yt.tabActive : yt.tabInactive,
                      borderBottom: i === 0 ? `2px solid ${yt.tabActive}` : '2px solid transparent',
                    }}
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Mobile Video Cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 6px 4px' }}>
                {videos.slice(0, 2).map((v) => (
                  <div key={v.id} style={{ display: 'flex', gap: 10 }}>
                    <div
                      style={{
                        position: 'relative',
                        width: 146,
                        flexShrink: 0,
                        aspectRatio: '16 / 9',
                        borderRadius: 8,
                        background: v.grad,
                        overflow: 'hidden',
                      }}
                    >
                      <img
                        src={v.thumb}
                        alt={v.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {v.duration && (
                        <span
                          style={{
                            position: 'absolute',
                            right: 4,
                            bottom: 4,
                            padding: '1px 4px',
                            borderRadius: 3,
                            background: 'rgba(0,0,0,0.8)',
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: 600,
                          }}
                        >
                          {v.duration}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3, color: yt.text }}>{v.title}</div>
                      <div style={{ fontSize: 11, color: yt.mutedText }}>{v.views} · {v.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === TABLET MODE === */}
          {device === 'tablet' && (
            <div
              style={{
                width: '100%',
                maxWidth: 820,
                background: yt.pageBg,
                color: yt.text,
                borderRadius: 22,
                padding: 14,
                border: `8px solid ${yt.deviceBezel}`,
                boxShadow: yt.shadow,
              }}
            >
              {/* Mock Tablet Topbar */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      width: 22,
                      height: 15,
                      borderRadius: 4,
                      background: '#ff0000',
                      color: '#fff',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 8,
                    }}
                  >
                    ▶
                  </span>
                  YouTube
                </div>
                <div style={{ display: 'flex', gap: 12, color: yt.icon }}>
                  <Search size={16} />
                  <Bell size={16} />
                </div>
              </div>

              {/* Banner (Tablet 1855 x 423) */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: `${SAFE_ZONES.tablet.width} / ${SAFE_ZONES.tablet.height}`,
                  overflow: 'hidden',
                  borderRadius: 10,
                  background: '#000',
                }}
              >
                {displayBannerUrl ? (
                  <img
                    src={displayBannerUrl}
                    alt="Banner"
                    style={cropImgStyle.tablet}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'linear-gradient(120deg, #1e293b 0%, #334155 50%, #0f172a 100%)',
                    }}
                  />
                )}
              </div>

              {/* Channel Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 6px 10px', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  {renderAvatarCircle(68, 24)}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 19, fontWeight: 800 }}>{channelName}</div>
                    <div style={{ fontSize: 12, color: yt.subText }}>{channelHandle} · {subscriberText}</div>
                    <div style={{ fontSize: 11, color: yt.mutedText, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {channelDesc}
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    flexShrink: 0,
                    padding: '7px 16px',
                    borderRadius: 18,
                    background: yt.subBtnBg,
                    color: yt.subBtnText,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {tr('구독', 'Subscribe')}
                </span>
              </div>

              {/* Tabs */}
              <div style={{ display: 'flex', gap: 20, borderBottom: `1px solid ${yt.border}`, fontSize: 12, fontWeight: 600, padding: '0 6px' }}>
                {tabs.map((label, i) => (
                  <div
                    key={label}
                    style={{
                      padding: '8px 2px',
                      color: i === 0 ? yt.tabActive : yt.tabInactive,
                      borderBottom: i === 0 ? `2px solid ${yt.tabActive}` : '2px solid transparent',
                    }}
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Video Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, padding: '14px 6px 6px' }}>
                {videos.slice(0, 3).map((v) => (
                  <div key={v.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 8, background: v.grad, overflow: 'hidden' }}>
                      <img
                        src={v.thumb}
                        alt={v.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {v.duration && (
                        <span
                          style={{
                            position: 'absolute',
                            right: 5,
                            bottom: 5,
                            padding: '1px 4px',
                            borderRadius: 3,
                            background: 'rgba(0,0,0,0.78)',
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: 600,
                          }}
                        >
                          {v.duration}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3, color: yt.text }}>{v.title}</div>
                    <div style={{ fontSize: 11, color: yt.mutedText }}>{v.views} · {v.time}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === TV MODE === */}
          {device === 'tv' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: 920 }}>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '10px solid #1b1b20',
                  boxShadow: '0 26px 70px rgba(0,0,0,0.75)',
                  background: '#000',
                  color: '#fff',
                }}
              >
                {/* Full 2560 x 1440 Banner */}
                {displayBannerUrl ? (
                  <img
                    src={displayBannerUrl}
                    alt="Banner"
                    style={cropImgStyle.tv}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'linear-gradient(120deg, #1e293b 0%, #334155 50%, #0f172a 100%)',
                    }}
                  />
                )}

                {/* Subtle TV UI gradient vignette */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(to right, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.2) 18%, rgba(0,0,0,0) 40%), linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.35) 28%, rgba(0,0,0,0) 52%)',
                    pointerEvents: 'none',
                  }}
                />

                {/* Left TV Navigation Rail */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: 0,
                    width: 58,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 20,
                    color: 'rgba(255,255,255,0.75)',
                  }}
                >
                  <Search size={18} />
                  <Home size={18} color="#fff" />
                  <PlaySquare size={18} />
                  <ThumbsUp size={18} />
                  <User size={18} />
                </div>

                {/* Bottom TV Channel Overlay */}
                <div
                  style={{
                    position: 'absolute',
                    left: 76,
                    right: 32,
                    bottom: 22,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {renderAvatarCircle(44, 18)}
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 800, textShadow: '0 2px 6px rgba(0,0,0,0.7)' }}>
                          {channelName}
                        </div>
                        <div style={{ fontSize: 11, color: '#ddd' }}>{channelHandle} · {subscriberText}</div>
                      </div>
                    </div>
                    <span
                      style={{
                        padding: '6px 16px',
                        borderRadius: 18,
                        background: '#ffffff',
                        color: '#0f0f0f',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {tr('구독', 'Subscribe')}
                    </span>
                  </div>

                  {/* TV Video Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                    {videos.map((v, idx) => (
                      <div
                        key={v.id}
                        style={{
                          aspectRatio: '16 / 9',
                          borderRadius: 6,
                          background: v.grad,
                          border: idx === 0 ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                          position: 'relative',
                          overflow: 'hidden',
                        }}
                      >
                        <img
                          src={v.thumb}
                          alt={v.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            alignItems: 'flex-end',
                            padding: 6,
                            background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent 60%)',
                            fontSize: 10,
                            fontWeight: 600,
                            lineHeight: 1.2,
                          }}
                        >
                          {v.title}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ width: 160, height: 8, background: '#26262c', borderRadius: '0 0 6px 6px' }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
