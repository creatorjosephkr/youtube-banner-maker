import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Loader2, X } from 'lucide-react';
import type { BannerDocument } from '../types/editor';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { saveCustomTemplate, type CustomTemplateItem } from '../services/tauriBridge';
import { useI18n } from '../i18n';

interface SaveTemplateModalProps {
  doc: BannerDocument;
  onSaved: (item: CustomTemplateItem) => void;
  onClose: () => void;
}

const THUMB_W = 640;
const THUMB_H = 360;

export const SaveTemplateModal: React.FC<SaveTemplateModalProps> = ({
  doc,
  onSaved,
  onClose,
}) => {
  const { tr } = useI18n();
  const [name, setName] = useState(doc.name?.trim() || tr('내 템플릿', 'My Template'));
  const [thumbUrl, setThumbUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const renderThumb = () => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.width = THUMB_W;
      canvas.height = THUMB_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, THUMB_W, THUMB_H);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(THUMB_W / doc.width, THUMB_H / doc.height);
      renderDocumentToCanvas(ctx, doc, {
        includeChecker: false,
        onAssetLoad: () => {
          if (!cancelled) renderThumb();
        },
      });
      setThumbUrl(canvas.toDataURL('image/png'));
    };
    const t = setTimeout(renderThumb, 30);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [doc]);

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(tr('템플릿 이름을 입력해 주세요.', 'Please enter a template name.'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payloadDoc: BannerDocument = {
        ...doc,
        name: trimmed,
        updatedAt: new Date().toISOString(),
      };
      const saved = await saveCustomTemplate(trimmed, JSON.stringify(payloadDoc), thumbUrl);
      onSaved(saved);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 1150 }} onMouseDown={saving ? undefined : onClose}>
      <div
        className="modal-card"
        style={{ width: 520, maxWidth: '94vw' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookmarkPlus size={16} color="var(--accent-text)" />
            <span>{tr('내 템플릿으로 추가', 'Save to My Templates')}</span>
          </span>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onClose}
            disabled={saving}
            title={tr('닫기', 'Close')}
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {thumbUrl && (
            <div
              style={{
                borderRadius: 8,
                overflow: 'hidden',
                border: '1px solid var(--border-strong)',
                background: '#000',
              }}
            >
              <img
                src={thumbUrl}
                alt={tr('템플릿 미리보기', 'Template Preview')}
                style={{ width: '100%', display: 'block', aspectRatio: '16 / 9', objectFit: 'cover' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className="field-label" htmlFor="custom-template-name">
              {tr('템플릿 이름', 'Template Name')}
            </label>
            <input
              id="custom-template-name"
              className="input"
              style={{ width: '100%' }}
              value={name}
              disabled={saving}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSave();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onClose();
                }
              }}
              placeholder={tr('예: 내 채널 기본 배너', 'e.g. My Channel Default Banner')}
            />
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {tr(
                '저장한 템플릿은 [새로 만들기 → 템플릿으로 시작하기 → 내 템플릿]에서 언제든 불러와 편집할 수 있습니다.',
                'Saved templates can be reused anytime from [New → Start from Template → My Templates].'
              )}
            </span>
          </div>

          {error && (
            <div
              style={{
                padding: '9px 11px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                fontSize: 12.5,
                color: 'var(--text-primary)',
              }}
            >
              {error}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {tr('취소', 'Cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || !name.trim()}
            onClick={() => void handleSave()}
          >
            {saving ? (
              <>
                <Loader2 size={14} className="spin-icon" />
                <span>{tr('저장 중...', 'Saving...')}</span>
              </>
            ) : (
              <>
                <BookmarkPlus size={14} />
                <span>{tr('내 템플릿에 추가', 'Add to My Templates')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
