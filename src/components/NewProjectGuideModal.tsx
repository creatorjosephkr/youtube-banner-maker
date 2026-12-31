import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n';
import step1Img from '../assets/guide/step-1.jpg';
import step2Img from '../assets/guide/step-2.jpg';
import step3Img from '../assets/guide/step-3.jpg';
import step4Img from '../assets/guide/step-4.jpg';
import step5Img from '../assets/guide/step-5.jpg';
import step6Img from '../assets/guide/step-6.jpg';

interface NewProjectGuideModalProps {
  onClose: () => void;
}

interface GuideStep {
  num: number;
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  optional?: boolean;
  isTip?: boolean;
  image: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    num: 1,
    titleKo: '배경 설정',
    titleEn: 'Set Background',
    descKo: '단색·그라데이션·이미지로 배너의 바탕을 꾸밉니다.',
    descEn: 'Style the canvas with solid colors, gradients, or images.',
    image: step1Img,
  },
  {
    num: 2,
    titleKo: '글자 입력 및 설정',
    titleEn: 'Add & Style Text',
    descKo: '채널명과 소개 문구를 넣고 폰트·크기·효과를 조절합니다.',
    descEn: 'Add your channel name and customize font, size, and effects.',
    image: step2Img,
  },
  {
    num: 3,
    titleKo: '도형과 클립으로 꾸미기',
    titleEn: 'Decorate with Shapes & Clipart',
    descKo: '다양한 도형과 클립아트를 더해 개성을 표현합니다.',
    descEn: 'Add geometric shapes and clipart stickers for extra flair.',
    optional: true,
    image: step3Img,
  },
  {
    num: 4,
    titleKo: '전체적인 구성 다듬기',
    titleEn: 'Refine Overall Layout',
    descKo: '안전 영역 안에서 위치·크기·여백의 균형을 맞춥니다.',
    descEn: 'Align positions, sizes, and spacing within the safe area.',
    image: step4Img,
  },
  {
    num: 5,
    titleKo: '배너 이미지 저장',
    titleEn: 'Save Banner Image',
    descKo: '완성한 배너를 PNG·JPG 이미지 파일로 내보냅니다.',
    descEn: 'Export your finished banner as a PNG or JPG image.',
    image: step5Img,
  },
  {
    num: 6,
    titleKo: '내 채널에 직접 등록하기',
    titleEn: 'Publish to Your Channel',
    descKo: '팁: 유튜브 계정을 앱에 등록하면 자동으로 등록 가능',
    descEn: 'Tip: Connect your YouTube account to publish automatically.',
    isTip: true,
    image: step6Img,
  },
];

export const NewProjectGuideModal: React.FC<NewProjectGuideModalProps> = ({ onClose }) => {
  const { tr } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 1100 }}
      onClick={onClose}
    >
      <div
        className="modal-card"
        style={{ width: 1380, maxWidth: '97vw', maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color="var(--accent)" />
            <span style={{ fontSize: 16.5, fontWeight: 700 }}>
              {tr('유튜브 채널 배너(채널 아트) 만들기 기본 과정', 'Basic Guide to Creating a YouTube Channel Banner')}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onClose}
            title={tr('닫기', 'Close')}
          >
            <X size={15} />
          </button>
        </div>

        <div
          className="modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '20px 22px' }}
        >
          <div
            style={{
              padding: '13px 18px',
              borderRadius: 10,
              background: 'var(--accent-soft)',
              border: '1px solid var(--accent-border)',
              color: 'var(--text-primary)',
              fontSize: 14.5,
              lineHeight: 1.5,
              textAlign: 'center',
              fontWeight: 600,
            }}
          >
            {tr(
              '유튜브 채널 배너! 아래 순서대로 진행하시면 뚝딱~ 만들어서 채널에 바로 올릴 수 있습니다.',
              'YouTube channel banner! Follow the steps below to create and upload it to your channel in no time.'
            )}
          </div>

          {/* 새로 만들기 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 4,
                  height: 16,
                  borderRadius: 99,
                  background: 'var(--accent)',
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.01em',
                }}
              >
                {tr('새로 만들기', 'Create from Scratch')}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
                gap: 12,
                alignItems: 'stretch',
              }}
            >
              {GUIDE_STEPS.map((step) => (
                <div
                  key={step.num}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    padding: 10,
                    borderRadius: 12,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '16 / 9',
                      borderRadius: 8,
                      overflow: 'hidden',
                      border: '1px solid var(--border-strong)',
                      background: '#1c1d24',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={step.image}
                      alt={tr(step.titleKo, step.titleEn)}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: 7,
                        left: 7,
                        width: 24,
                        height: 24,
                        borderRadius: 99,
                        background: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                        fontSize: 12.5,
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {step.num}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                      minWidth: 0,
                      textAlign: 'center',
                      padding: '2px 2px 4px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 15.5,
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        letterSpacing: '-0.02em',
                        lineHeight: 1.3,
                        wordBreak: 'keep-all',
                      }}
                    >
                      {tr(step.titleKo, step.titleEn)}
                      {step.optional && (
                        <span
                          style={{
                            marginLeft: 4,
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                          }}
                        >
                          {tr('(선택)', '(Optional)')}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: step.isTip ? 'var(--accent-text)' : 'var(--text-secondary)',
                        fontWeight: step.isTip ? 600 : 400,
                        lineHeight: 1.45,
                        wordBreak: 'keep-all',
                      }}
                    >
                      {step.isTip ? `(${tr(step.descKo, step.descEn)})` : tr(step.descKo, step.descEn)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '13px 18px',
              borderRadius: 10,
              background: 'var(--accent-soft)',
              border: '1px solid var(--accent-border)',
              color: 'var(--text-primary)',
              fontSize: 13.5,
              lineHeight: 1.5,
              textAlign: 'center',
              fontWeight: 500,
            }}
          >
            {tr(
              '당신만의 멋진 채널 아트를 만들어 보세요. 내가 만든 채널 아트를 템플릿으로 저장해 두었다가 다음에 또 사용할 수 있습니다.',
              'Create your own amazing channel art. You can save your design as a template and reuse it anytime.'
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end', padding: '12px 22px' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ minWidth: 116, fontWeight: 700 }}
            onClick={onClose}
          >
            {tr('시작하기', 'Get Started')}
          </button>
        </div>
      </div>
    </div>
  );
};
