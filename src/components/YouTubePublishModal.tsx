import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Sparkles,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import {
  YOUTUBE_MAX_BYTES,
  YOUTUBE_PROFILE_MAX_BYTES,
  isProfileDocument,
  type BannerDocument,
} from '../types/editor';
import { encodeDocumentToDataUrl } from '../utils/canvasRender';
import {
  getYouTubeStatus,
  isTauri,
  openExternalLink,
  pickExportSavePath,
  saveExportedImage,
  uploadYouTubeBanner,
  type YouTubeConnectionStatus,
  type YouTubeUploadResult,
} from '../services/tauriBridge';
import { useI18n } from '../i18n';
import { YouTubeConnectPanel } from './YouTubeConnectPanel';

interface YouTubePublishModalProps {
  doc: BannerDocument;
  defaultFormat: 'jpg' | 'png';
  defaultQuality: number;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const YouTubePublishModal: React.FC<YouTubePublishModalProps> = ({
  doc,
  defaultFormat,
  defaultQuality,
  onClose,
  onNotify,
}) => {
  const { tr } = useI18n();
  const isProfile = isProfileDocument(doc);
  const maxBytes = isProfile ? YOUTUBE_PROFILE_MAX_BYTES : YOUTUBE_MAX_BYTES;
  const maxLabel = isProfile ? '4 MB' : '6 MB';
  const maxLabelLong = isProfile ? '4.00 MB' : '6.00 MB';
  const [status, setStatus] = useState<YouTubeConnectionStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [format, setFormat] = useState<'jpg' | 'png'>(defaultFormat || 'jpg');
  const [quality, setQuality] = useState(defaultQuality || 92);
  const [encoded, setEncoded] = useState<{ dataUrl: string; byteSize: number }>({
    dataUrl: '',
    byteSize: 0,
  });

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<YouTubeUploadResult | null>(null);
  const [profileStudioOpened, setProfileStudioOpened] = useState(false);

  useEffect(() => {
    getYouTubeStatus()
      .then(setStatus)
      .catch(() => setStatus({ connected: false, clientId: '', hasClientSecret: false, channel: null }))
      .finally(() => setLoadingStatus(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setEncoded(encodeDocumentToDataUrl(doc, format, quality));
    }, 60);
    return () => clearTimeout(t);
  }, [doc, format, quality]);

  const isConnected = Boolean(status?.connected && status?.channel);
  const exceedsLimit = encoded.byteSize > maxBytes;
  const pct = useMemo(
    () => Math.min(100, (encoded.byteSize / maxBytes) * 100),
    [encoded.byteSize, maxBytes]
  );

  const optimizeToFit6MB = () => {
    setFormat('jpg');
    for (let q = 95; q >= 40; q -= 5) {
      const res = encodeDocumentToDataUrl(doc, 'jpg', q);
      if (res.byteSize <= maxBytes * 0.94) {
        setQuality(q);
        setEncoded(res);
        onNotify(
          tr(
            `JPG 품질 ${q}% (${formatBytes(res.byteSize)})로 자동 최적화했습니다.`,
            `Auto-optimized to JPG ${q}% (${formatBytes(res.byteSize)}).`
          )
        );
        return;
      }
    }
    setQuality(40);
  };

  const handleProfileSaveAndOpenStudio = async () => {
    if (!encoded.dataUrl) return;
    setUploadError(null);
    const defaultName = doc.name || 'youtube-profile';
    try {
      if (isTauri()) {
        const path = await pickExportSavePath(defaultName, format);
        if (!path) return;
        await saveExportedImage(path, encoded.dataUrl);
      } else {
        const a = document.createElement('a');
        a.href = encoded.dataUrl;
        a.download = `${defaultName}.${format}`;
        a.click();
      }
      const studioUrl = status?.channel?.channelId
        ? `https://studio.youtube.com/channel/${status.channel.channelId}/editing/profile`
        : 'https://studio.youtube.com/channel/editing/profile';
      await openExternalLink(studioUrl);
      setProfileStudioOpened(true);
      onNotify(
        tr(
          '프로필 이미지를 저장하고 YouTube Studio 설정 화면을 열었습니다.',
          'Saved profile image and opened YouTube Studio customization.'
        )
      );
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleUpload = async () => {
    if (!encoded.dataUrl || !isConnected) return;
    setUploadError(null);
    setUploadResult(null);

    if (exceedsLimit) {
      setUploadError(
        tr(
          '배너 이미지 크기가 6 MB를 초과합니다. "6MB 이하 자동 최적화" 버튼을 눌러 용량을 줄여 주세요.',
          'Banner image exceeds 6 MB. Click "Auto-fit under 6MB" to optimize it first.'
        )
      );
      return;
    }

    setUploading(true);
    try {
      const result = await uploadYouTubeBanner(encoded.dataUrl);
      setUploadResult(result);
      onNotify(
        tr(
          `'${result.channelTitle}' 채널에 배너가 바로 적용되었습니다!`,
          `Banner applied to '${result.channelTitle}'!`
        )
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setUploadError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div
        className="modal-card yt-publish-modal"
        style={{ width: 1220, maxWidth: '96vw', maxHeight: '92vh' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Youtube size={22} color="#ff0000" />
            <span>
              {isProfile
                ? tr('내 유튜브 채널에 프로필 사진 등록하기', 'Apply Profile Picture to My YouTube Channel')
                : tr('내 유튜브 채널에 배너 등록하기', 'Apply Banner to My YouTube Channel')}
            </span>
          </span>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onClose}
            disabled={uploading}
            title={tr('닫기', 'Close')}
          >
            <X size={17} />
          </button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto', padding: 24 }}>
          <div className="yt-publish-grid">
            {/* Left: Banner Preview */}
            <div className="yt-publish-left">
              <div className="panel-card" style={{ padding: 18, gap: 14 }}>
                <div className="panel-card-title">
                  <span>{isProfile ? tr('프로필 미리보기', 'Profile Preview') : tr('배너 미리보기', 'Banner Preview')}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 500, color: 'var(--text-muted)' }}>
                    {doc.width} × {doc.height} px
                  </span>
                </div>

                {encoded.dataUrl && isProfile ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, padding: '16px 8px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ width: 180, height: 180, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-strong)', background: '#000' }}>
                        <img
                          src={encoded.dataUrl}
                          alt={tr('정사각형 미리보기', 'Square Preview')}
                          style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
                        />
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 8 }}>{tr('원본 (정사각형)', 'Square')}</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ width: 180, height: 180, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--accent)', background: '#000' }}>
                        <img
                          src={encoded.dataUrl}
                          alt={tr('정원 미리보기', 'Circle Preview')}
                          style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
                        />
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 8 }}>{tr('유튜브 표시 (정원)', 'YouTube Circle')}</div>
                    </div>
                  </div>
                ) : encoded.dataUrl ? (
                  <div
                    style={{
                      borderRadius: 8,
                      overflow: 'hidden',
                      border: '1px solid var(--border-strong)',
                      background: '#000',
                      position: 'relative',
                    }}
                  >
                    <img
                      src={encoded.dataUrl}
                      alt={tr('배너 미리보기', 'Banner Preview')}
                      style={{ width: '100%', display: 'block', aspectRatio: '16 / 9', objectFit: 'cover' }}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 9',
                      borderRadius: 8,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-muted)',
                      fontSize: 13,
                    }}
                  >
                    {tr('미리보기 생성 중...', 'Generating preview...')}
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 14.5,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    {exceedsLimit ? (
                      <AlertTriangle size={16} color="var(--accent)" />
                    ) : (
                      <CheckCircle2 size={16} color="var(--ok)" />
                    )}
                    <span>
                      {format.toUpperCase()} ·{' '}
                      <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                        {formatBytes(encoded.byteSize)}
                      </strong>
                      {` / ${maxLabelLong}`}
                    </span>
                  </span>
                  <span style={{ color: exceedsLimit ? 'var(--accent-text)' : 'var(--ok)', fontWeight: 700 }}>
                    {exceedsLimit ? tr(`용량 초과`, `Over ${maxLabel}`) : tr('등록 가능', 'Ready')}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Account Connection, Upload Options & Status */}
            <div className="yt-publish-right">
              <div className="panel-card" style={{ padding: 18, gap: 12 }}>
                <div className="panel-card-title">
                  <span>
                    {isConnected
                      ? tr('연결된 유튜브 채널', 'Connected YouTube Channel')
                      : tr('유튜브 채널 계정 연결', 'Connect Your YouTube Channel')}
                  </span>
                  {!isConnected && !loadingStatus && (
                    <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--warn)' }}>
                      {tr('미연결 — 바로 연결 가능', 'Not connected')}
                    </span>
                  )}
                </div>
                <YouTubeConnectPanel
                  status={status}
                  loadingStatus={loadingStatus}
                  onStatusChange={(next) => {
                    setStatus(next);
                    setUploadError(null);
                    setUploadResult(null);
                  }}
                  onNotify={onNotify}
                />
              </div>

              {isProfile && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: 'var(--accent-soft)',
                    border: '1px solid var(--accent-border)',
                    fontSize: 13,
                    color: 'var(--text-primary)',
                    lineHeight: 1.55,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div>
                    <strong>{tr('유튜브 프로필 자동 등록 안내:', 'YouTube Profile Upload Note:')}</strong>{' '}
                    {tr(
                      '구글 YouTube Data API v3는 보안 정책상 프로필 사진 직접 변경 API를 제공하지 않습니다. 아래 버튼으로 이미지를 저장하면 YouTube Studio 맞춤설정(프로필) 화면이 자동으로 열리며, 저장한 이미지를 바로 업로드할 수 있습니다.',
                      'Google YouTube Data API v3 does not expose an endpoint to directly update channel profile pictures. Click below to save the image and automatically open YouTube Studio Customization to upload it.'
                    )}
                  </div>
                  {profileStudioOpened && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void openExternalLink('https://myaccount.google.com/personal-info')}
                      >
                        <ExternalLink size={12} />
                        <span>{tr('Google 계정 프로필 사진 변경 열기', 'Open Google Account Photo')}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {(isConnected || isProfile) && (
                <div className="panel-card" style={{ padding: 18, gap: 14 }}>
                  <div className="panel-card-title">
                    <span>{tr('업로드 옵션', 'Upload Options')}</span>
                  </div>

                  <div className="field-row">
                    <span className="field-label" style={{ width: 72 }}>{tr('포맷', 'Format')}</span>
                    <div className="grid-2" style={{ flex: 1 }}>
                      <button
                        type="button"
                        className={`btn ${format === 'jpg' ? 'btn-active' : ''}`}
                        disabled={uploading}
                        onClick={() => setFormat('jpg')}
                      >
                        {tr('JPG (권장)', 'JPG (Rec.)')}
                      </button>
                      <button
                        type="button"
                        className={`btn ${format === 'png' ? 'btn-active' : ''}`}
                        disabled={uploading}
                        onClick={() => setFormat('png')}
                      >
                        {tr('PNG (무손실)', 'PNG (Lossless)')}
                      </button>
                    </div>
                  </div>

                  {format === 'jpg' && (
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('JPG 품질', 'JPG Quality')}</span>
                        <span className="slider-val">{quality}%</span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={100}
                        disabled={uploading}
                        value={quality}
                        onChange={(e) => setQuality(Number(e.target.value))}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="field-row">
                      <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                        {tr('예상 용량:', 'Estimated size:')}{' '}
                        <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                          {formatBytes(encoded.byteSize)}
                        </strong>
                        {` / ${maxLabelLong}`}
                      </span>
                      {exceedsLimit && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={uploading}
                          onClick={optimizeToFit6MB}
                        >
                          <Sparkles size={12} /> {tr(`${maxLabel} 이하 자동 최적화`, `Auto-fit under ${maxLabel}`)}
                        </button>
                      )}
                    </div>
                    <div
                      style={{
                        height: 8,
                        borderRadius: 4,
                        background: 'var(--bg-input)',
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: exceedsLimit ? 'var(--accent)' : pct > 80 ? 'var(--warn)' : 'var(--ok)',
                          transition: 'width 0.15s',
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {uploadError && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: 'rgba(239, 68, 68, 0.14)',
                    border: '1px solid rgba(239, 68, 68, 0.45)',
                    fontSize: 14,
                    color: 'var(--text-primary)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    lineHeight: 1.5,
                  }}
                >
                  <AlertCircle size={17} color="#f87171" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{uploadError}</span>
                </div>
              )}

              {uploadResult && (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 8,
                    background: 'var(--ok-soft)',
                    border: '1px solid rgba(34, 197, 94, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                    <CheckCircle2 size={18} color="var(--ok)" />
                    <span>
                      {tr(
                        `'${uploadResult.channelTitle}' 채널에 배너가 성공적으로 적용되었습니다!`,
                        `Banner successfully applied to '${uploadResult.channelTitle}'!`
                      )}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {tr(
                      '유튜브 캐시 특성상 채널 화면에 반영되기까지 몇 초~1분 정도 걸릴 수 있습니다.',
                      'Due to YouTube caching, it may take a few seconds to a minute for the updated banner to appear.'
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => void openExternalLink(uploadResult.channelUrl)}
                    >
                      <ExternalLink size={12} />
                      <span>{tr('내 유튜브 채널에서 확인', 'View on YouTube Channel')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void openExternalLink(uploadResult.studioUrl)}
                    >
                      <ExternalLink size={12} />
                      <span>{tr('YouTube Studio 열기', 'Open YouTube Studio')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose} disabled={uploading}>
            {tr('닫기', 'Close')}
          </button>
          {isProfile ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!encoded.dataUrl || exceedsLimit}
              onClick={() => {
                void handleProfileSaveAndOpenStudio();
              }}
            >
              <Upload size={14} />
              <span>{tr('이미지 저장 후 YouTube Studio 열기', 'Save Image & Open YouTube Studio')}</span>
            </button>
          ) : isConnected ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={uploading || !encoded.dataUrl || exceedsLimit}
              onClick={() => {
                void handleUpload();
              }}
            >
              {uploading ? (
                <>
                  <Loader2 size={14} className="spin-icon" />
                  <span>{tr('유튜브 채널에 적용 중...', 'Applying to YouTube...')}</span>
                </>
              ) : (
                <>
                  <Upload size={14} />
                  <span>
                    {uploadResult
                      ? tr('다시 내 채널에 등록하기', 'Apply Again to Channel')
                      : tr('내 채널에 바로 적용하기', 'Apply to My Channel Now')}
                  </span>
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
