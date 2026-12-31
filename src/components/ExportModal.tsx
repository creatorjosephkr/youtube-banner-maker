import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FolderOpen, Sparkles, X } from 'lucide-react';
import {
  YOUTUBE_MAX_BYTES,
  YOUTUBE_PROFILE_MAX_BYTES,
  isProfileDocument,
  type BannerDocument,
} from '../types/editor';
import { encodeDocumentToDataUrl } from '../utils/canvasRender';
import { isTauri, pickExportSavePath, revealInFolder, saveExportedImage } from '../services/tauriBridge';
import { useI18n } from '../i18n';

interface ExportModalProps {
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

export const ExportModal: React.FC<ExportModalProps> = ({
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
  const [format, setFormat] = useState<'jpg' | 'png'>(defaultFormat || 'jpg');
  const [quality, setQuality] = useState(defaultQuality || 92);
  const [fileName, setFileName] = useState(doc.name || (isProfile ? 'youtube-profile' : 'youtube-banner'));
  const [encoded, setEncoded] = useState<{ dataUrl: string; byteSize: number }>({ dataUrl: '', byteSize: 0 });
  const [lastSavedPath, setLastSavedPath] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setEncoded(encodeDocumentToDataUrl(doc, format, quality));
    }, 60);
    return () => clearTimeout(t);
  }, [doc, format, quality]);

  const exceedsLimit = encoded.byteSize > maxBytes;
  const pct = useMemo(
    () => Math.min(100, (encoded.byteSize / maxBytes) * 100),
    [encoded.byteSize, maxBytes]
  );

  const optimizeToFitLimit = () => {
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

  const handleSave = async () => {
    if (!encoded.dataUrl) return;
    if (!isTauri()) {
      const a = document.createElement('a');
      a.href = encoded.dataUrl;
      a.download = `${fileName}.${format}`;
      a.click();
      onNotify(tr(`${fileName}.${format} 다운로드를 시작했습니다.`, `Download started: ${fileName}.${format}`));
      onClose();
      return;
    }
    const path = await pickExportSavePath(fileName, format);
    if (!path) return;
    const size = await saveExportedImage(path, encoded.dataUrl);
    setLastSavedPath(path);
    onNotify(tr(`저장 완료: ${formatBytes(size)}`, `Saved: ${formatBytes(size)}`));
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" style={{ width: 620 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>
            {isProfile
              ? tr(`프로필 이미지 저장 (${doc.width} × ${doc.height} px)`, `Save Profile Image (${doc.width} × ${doc.height} px)`)
              : tr(`배너 이미지 저장 (${doc.width} × ${doc.height} px)`, `Save Banner Image (${doc.width} × ${doc.height} px)`)}
          </span>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Preview */}
          {encoded.dataUrl && isProfile ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24, padding: '8px 0' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ width: 168, height: 168, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-strong)', background: '#000' }}>
                  <img src={encoded.dataUrl} alt={tr('정사각형 미리보기', 'Square Preview')} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>{tr('원본 (정사각형)', 'Square')}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ width: 168, height: 168, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--accent)', background: '#000' }}>
                  <img src={encoded.dataUrl} alt={tr('정원 미리보기', 'Circle Preview')} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>{tr('유튜브 표시 (정원)', 'YouTube Circle')}</div>
              </div>
            </div>
          ) : encoded.dataUrl ? (
            <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-strong)', background: '#000' }}>
              <img src={encoded.dataUrl} alt={tr('미리보기', 'Preview')} style={{ width: '100%', display: 'block', aspectRatio: '16 / 9', objectFit: 'cover' }} />
            </div>
          ) : null}

          <div className="field-row">
            <span className="field-label" style={{ width: 70 }}>{tr('파일 이름', 'File Name')}</span>
            <input
              className="input"
              style={{ flex: 1 }}
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-secondary)' }}>
              .{format}
            </span>
          </div>

          <div className="field-row">
            <span className="field-label" style={{ width: 70 }}>{tr('포맷', 'Format')}</span>
            <div className="grid-2" style={{ flex: 1 }}>
              <button
                type="button"
                className={`btn ${format === 'jpg' ? 'btn-active' : ''}`}
                onClick={() => setFormat('jpg')}
              >
                {tr('JPG (기본 권장 · 고효율)', 'JPG (Recommended · Compact)')}
              </button>
              <button
                type="button"
                className={`btn ${format === 'png' ? 'btn-active' : ''}`}
                onClick={() => setFormat('png')}
              >
                {tr('PNG (무손실)', 'PNG (Lossless)')}
              </button>
            </div>
          </div>

          {format === 'png' && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--warn-soft)',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                fontSize: 13,
                color: 'var(--text-primary)',
                display: 'flex',
                gap: 8,
                alignItems: 'flex-start',
              }}
            >
              <AlertTriangle size={16} color="var(--warn)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>{isProfile ? tr('유튜브 프로필 용량 제한 안내:', 'YouTube Profile Size Limit:') : tr('유튜브 배너 용량 제한 안내:', 'YouTube Banner Size Limit:')}</strong>{' '}
                {isProfile
                  ? tr(
                      '유튜브 프로필 사진은 최대 4 MB 이하의 PNG·JPG 이미지를 권장합니다 (800×800 px).',
                      'YouTube recommends a 800×800 px PNG or JPG profile picture up to 4 MB.'
                    )
                  : tr(
                      '유튜브 스튜디오는 최대 6 MB 이하의 이미지만 업로드할 수 있습니다. 2560×1440 PNG는 사진·그라데이션이 많으면 6MB를 초과하기 쉽습니다. 용량 초과 시 JPG 포맷을 권장합니다.',
                      'YouTube Studio only accepts images up to 6 MB. 2560×1440 PNG files with photos or gradients can easily exceed 6 MB. Use JPG if it goes over the limit.'
                    )}
              </div>
            </div>
          )}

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
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </div>
          )}

          {/* Size meter */}
          <div className="panel-card">
            <div className="field-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                {exceedsLimit ? (
                  <AlertTriangle size={14} color="var(--accent)" />
                ) : (
                  <CheckCircle2 size={14} color="var(--ok)" />
                )}
                {tr('예상 파일 크기:', 'Estimated size:')} <span style={{ fontFamily: 'var(--font-mono)' }}>{formatBytes(encoded.byteSize)}</span>
                <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ {tr(`최대 ${maxLabelLong}`, `Max ${maxLabelLong}`)}</span>
              </span>
              {exceedsLimit && (
                <button type="button" className="btn btn-sm btn-primary" onClick={optimizeToFitLimit}>
                  <Sparkles size={12} /> {tr(`${maxLabel} 이하 자동 최적화`, `Auto-fit under ${maxLabel}`)}
                </button>
              )}
            </div>
            <div style={{ height: 8, borderRadius: 4, background: 'var(--bg-input)', overflow: 'hidden', border: '1px solid var(--border)' }}>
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

          {lastSavedPath && (
            <div className="field-row" style={{ justifyContent: 'space-between', fontSize: 12.5, color: 'var(--ok)' }}>
              <span>{tr('저장됨:', 'Saved:')} {lastSavedPath}</span>
              <button type="button" className="btn btn-sm" onClick={() => revealInFolder(lastSavedPath)}>
                <FolderOpen size={12} /> {tr('폴더에서 보기', 'Show in Folder')}
              </button>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {tr('닫기', 'Close')}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            <Download size={14} />
            {exceedsLimit ? tr(`그대로 저장 (${maxLabel} 초과)`, `Save Anyway (>${maxLabel})`) : tr(`${format.toUpperCase()} 저장`, `Save ${format.toUpperCase()}`)}
          </button>
        </div>
      </div>
    </div>
  );
};
