import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface PrivacyModalProps {
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ onClose }) => {
  const { tr } = useI18n();

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width: 480, maxWidth: '92vw' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} color="var(--accent)" />
            <span>{tr('개인정보처리방침', 'Privacy Policy')}</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <span>{tr('닫기', 'Close')}</span>
            <X size={14} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            className="panel-card"
            style={{
              padding: 16,
              gap: 10,
              fontSize: 13,
              lineHeight: 1.65,
              color: 'var(--text-primary)',
            }}
          >
            <div style={{ fontWeight: 700 }}>
              {tr('개인정보를 수집하거나 외부로 전송하지 않습니다.', 'No personal data is collected or transmitted.')}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              {tr(
                '아트마루(ArtMaru)는 사용자의 개인정보, 프로젝트 파일, 이미지 등 어떠한 데이터도 수집하거나 외부 서버로 전송하지 않는 로컬 전용 앱입니다. 따라서 별도의 세부적인 개인정보처리방침을 고지하지 않습니다.',
                'ArtMaru is a local-only app that does not collect or transmit any personal information, project files, or images to external servers. Therefore, no detailed privacy policy is required.'
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              {tr(
                '모든 작업 파일과 설정은 사용자의 기기 내부에만 저장됩니다.',
                'All project files and settings are stored strictly on your local device.'
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
