import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Unlink,
  Youtube,
} from 'lucide-react';
import {
  cancelYouTubeConnect,
  connectYouTubeAccount,
  disconnectYouTubeAccount,
  openExternalLink,
  openYouTubeConnectGuide,
  saveYouTubeOAuthConfig,
  type YouTubeConnectionStatus,
} from '../services/tauriBridge';
import { useI18n } from '../i18n';

interface YouTubeConnectPanelProps {
  status: YouTubeConnectionStatus | null;
  loadingStatus?: boolean;
  compact?: boolean;
  onStatusChange: (next: YouTubeConnectionStatus) => void;
  onNotify?: (msg: string) => void;
}

export const YouTubeConnectPanel: React.FC<YouTubeConnectPanelProps> = ({
  status,
  loadingStatus = false,
  compact = false,
  onStatusChange,
  onNotify,
}) => {
  const { tr } = useI18n();
  const [clientId, setClientId] = useState(status?.clientId ?? '');
  const [clientSecret, setClientSecret] = useState('');
  const [showCredentials, setShowCredentials] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status?.clientId !== undefined) {
      setClientId(status.clientId);
    }
  }, [status?.clientId]);

  const isConnected = Boolean(status?.connected && status?.channel);
  const hasSavedSecret = Boolean(status?.hasClientSecret);

  const handleConnect = async () => {
    setError(null);
    const trimmedId = clientId.trim();
    const trimmedSecret = clientSecret.trim();

    if (!trimmedId) {
      setError(
        tr(
          'Google Cloud OAuth 클라이언트 ID를 입력해 주세요.',
          'Please enter your Google Cloud OAuth Client ID.'
        )
      );
      return;
    }
    if (!trimmedSecret && !hasSavedSecret) {
      setError(
        tr(
          '클라이언트 보안 비밀번호(Client Secret)를 입력해 주세요.',
          'Please enter your OAuth Client Secret.'
        )
      );
      return;
    }

    setConnecting(true);
    try {
      const next = await connectYouTubeAccount(
        trimmedId,
        trimmedSecret || undefined
      );
      setClientSecret('');
      setShowCredentials(false);
      onStatusChange(next);
      onNotify?.(
        tr(
          `유튜브 채널 '${next.channel?.title ?? ''}'이(가) 연결되었습니다.`,
          `Connected YouTube channel '${next.channel?.title ?? ''}'.`
        )
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
    } finally {
      setConnecting(false);
    }
  };

  const handleCancelConnect = async () => {
    await cancelYouTubeConnect().catch(() => {});
  };

  const handleSaveConfigOnly = async () => {
    setError(null);
    try {
      const next = await saveYouTubeOAuthConfig(clientId.trim(), clientSecret.trim());
      setClientSecret('');
      onStatusChange(next);
      onNotify?.(tr('OAuth 설정이 저장되었습니다.', 'OAuth settings saved.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleDisconnect = async (clearCredentials = false) => {
    setError(null);
    setDisconnecting(true);
    try {
      const next = await disconnectYouTubeAccount(clearCredentials);
      if (clearCredentials) {
        setClientId('');
        setClientSecret('');
      }
      onStatusChange(next);
      onNotify?.(
        clearCredentials
          ? tr('저장된 OAuth 키와 연결 정보가 초기화되었습니다.', 'Saved OAuth keys and connection cleared.')
          : tr('유튜브 채널 연결이 해제되었습니다.', 'YouTube channel disconnected.')
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDisconnecting(false);
    }
  };

  if (loadingStatus) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0', color: 'var(--text-secondary)' }}>
        <Loader2 size={14} className="spin-icon" />
        <span>{tr('유튜브 채널 연결 상태 확인 중...', 'Checking YouTube channel connection...')}</span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 12 }}>
      {/* Infographic guide banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: compact ? '8px 10px' : '10px 12px',
          borderRadius: 8,
          background: 'var(--accent-soft)',
          border: '1px solid var(--accent-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <BookOpen size={compact ? 15 : 18} color="var(--accent-text)" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: compact ? 12.5 : 14, lineHeight: 1.5, color: 'var(--text-primary)' }}>
            {tr(
              '처음이신가요? 구글 계정과 유튜브 채널 연결 과정을 그림으로 쉽게 확인하세요.',
              'First time? View the illustrated step-by-step guide to connect your YouTube channel.'
            )}
          </div>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          style={{ flexShrink: 0 }}
          onClick={() => {
            void openYouTubeConnectGuide();
          }}
        >
          <BookOpen size={12} />
          <span>{tr('연결 가이드 보기', 'Connection Guide')}</span>
        </button>
      </div>

      {/* Connected channel summary */}
      {isConnected && status?.channel && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 8,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {status.channel.thumbnailUrl ? (
              <img
                src={status.channel.thumbnailUrl}
                alt={status.channel.title}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '1px solid var(--border-strong)',
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  background: '#ff0000',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Youtube size={18} />
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: compact ? 13.5 : 15.5,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {status.channel.title}
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '2px 8px',
                    borderRadius: 999,
                    fontSize: compact ? 11.5 : 12.5,
                    fontWeight: 600,
                    background: 'var(--ok-soft)',
                    color: 'var(--ok)',
                    flexShrink: 0,
                  }}
                >
                  <CheckCircle2 size={11} />
                  {tr('연결됨', 'Connected')}
                </span>
              </div>
              <div
                style={{
                  fontSize: compact ? 12 : 13.5,
                  color: 'var(--text-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {status.channel.customUrl || status.channel.channelId}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                void openExternalLink(`https://www.youtube.com/channel/${status.channel?.channelId}`);
              }}
              title={tr('유튜브 채널 열기', 'Open YouTube Channel')}
            >
              <ExternalLink size={12} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowCredentials((v) => !v)}
              title={tr('OAuth 자격 증명 편집', 'Edit OAuth Credentials')}
            >
              <KeyRound size={12} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={connecting}
              onClick={() => {
                void handleConnect();
              }}
              title={tr('다른 구글 계정으로 다시 연결', 'Reconnect / Switch Account')}
            >
              <RefreshCw size={12} />
              <span>{tr('재연결', 'Switch')}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              style={{ color: '#f87171' }}
              disabled={disconnecting}
              onClick={() => {
                void handleDisconnect(false);
              }}
            >
              <Unlink size={12} />
              <span>{tr('해제', 'Disconnect')}</span>
            </button>
          </div>
        </div>
      )}

      {/* OAuth Credentials Form (always shown when not connected, or toggled when connected) */}
      {(!isConnected || showCredentials) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <div className="field-label" style={{ marginBottom: 4 }}>
              {tr('Google OAuth 클라이언트 ID (Client ID)', 'Google OAuth Client ID')}
            </div>
            <input
              className="input"
              style={{ width: '100%' }}
              value={clientId}
              disabled={connecting}
              onChange={(e) => setClientId(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              placeholder="1234567890-xxxx.apps.googleusercontent.com"
            />
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 4 }}>
              {tr('클라이언트 보안 비밀번호 (Client Secret)', 'Client Secret')}
            </div>
            <input
              type="password"
              className="input"
              style={{ width: '100%' }}
              value={clientSecret}
              disabled={connecting}
              onChange={(e) => setClientSecret(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              placeholder={
                hasSavedSecret
                  ? tr('저장됨 (변경할 때만 새로 입력하세요)', 'Saved (leave blank to keep current)')
                  : 'GOCSPX-...'
              }
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {compact && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={connecting}
                  onClick={() => {
                    void handleSaveConfigOnly();
                  }}
                >
                  {tr('키만 저장', 'Save Keys')}
                </button>
              )}
              {(Boolean(status?.clientId) || hasSavedSecret) && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ color: '#f87171' }}
                  disabled={connecting || disconnecting}
                  onClick={() => {
                    void handleDisconnect(true);
                  }}
                  title={tr('저장된 Client ID와 Secret을 모두 삭제합니다', 'Clear saved Client ID and Secret')}
                >
                  {tr('키 초기화', 'Clear Keys')}
                </button>
              )}
              {!compact && !status?.clientId && !hasSavedSecret && (
                <span style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
                  {tr('입력한 정보는 내 PC에만 안전하게 저장됩니다.', 'Credentials are stored locally on your device only.')}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {connecting ? (
                <>
                  <button type="button" className="btn btn-sm" onClick={() => void handleCancelConnect()}>
                    {tr('취소', 'Cancel')}
                  </button>
                  <button type="button" className="btn btn-sm btn-primary" disabled>
                    <Loader2 size={13} className="spin-icon" />
                    <span>{tr('브라우저 인증 대기 중...', 'Waiting for browser sign-in...')}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    void handleConnect();
                  }}
                >
                  <Link2 size={13} />
                  <span>
                    {isConnected
                      ? tr('새 자격 증명으로 재연결', 'Reconnect with Credentials')
                      : tr('구글 계정 연결하기', 'Connect Google Account')}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {connecting && (
        <div
          style={{
            padding: '9px 11px',
            borderRadius: 8,
            background: 'var(--blue-soft)',
            border: '1px solid rgba(47, 128, 237, 0.4)',
            fontSize: compact ? 12.5 : 14,
            color: 'var(--text-primary)',
            lineHeight: 1.5,
          }}
        >
          {tr(
            '웹 브라우저가 열렸습니다. 구글 로그인 후 유튜브 채널 관리 권한을 승인해 주세요. 완료되면 이 창에 자동으로 연결됩니다.',
            'Your web browser has opened. Sign in with Google and approve YouTube channel access. This window will update automatically.'
          )}
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '9px 11px',
            borderRadius: 8,
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.45)',
            fontSize: compact ? 12.5 : 14,
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            lineHeight: 1.45,
          }}
        >
          <AlertCircle size={15} color="#f87171" style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
