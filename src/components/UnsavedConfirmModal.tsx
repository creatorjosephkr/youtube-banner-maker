import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface UnsavedConfirmModalProps {
  docName: string;
  onSaveAndContinue: () => void;
  onDiscardAndContinue: () => void;
  onCancel: () => void;
}

export const UnsavedConfirmModal: React.FC<UnsavedConfirmModalProps> = ({
  docName,
  onSaveAndContinue,
  onDiscardAndContinue,
  onCancel,
}) => {
  const { tr } = useI18n();

  return (
    <div
      className="modal-backdrop"
      style={{
        zIndex: 1200,
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
      onMouseDown={onCancel}
    >
      <div
        className="modal-card"
        style={{ width: 420 }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} color="var(--warn)" />
            <span>{tr('저장하지 않은 변경 사항', 'Unsaved Changes')}</span>
          </div>
          <button type="button" className="btn btn-icon btn-sm" onClick={onCancel} title={tr('닫기', 'Close')}>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5 }}>
            {tr(
              `"${docName}"의 변경 사항이 아직 저장되지 않았습니다.`,
              `Changes to "${docName}" have not been saved.`
            )}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {tr(
              '계속하기 전에 현재 작업을 저장하시겠습니까?',
              'Do you want to save your current work before continuing?'
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn"
            style={{ color: 'var(--accent-text)' }}
            onClick={onDiscardAndContinue}
          >
            {tr('저장 안 함', "Don't Save")}
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onCancel}>
              {tr('취소', 'Cancel')}
            </button>
            <button type="button" className="btn btn-primary" onClick={onSaveAndContinue}>
              {tr('저장', 'Save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
