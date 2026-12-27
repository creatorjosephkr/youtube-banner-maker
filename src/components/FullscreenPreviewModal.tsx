import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type BannerDocument } from '../types/editor';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { useI18n } from '../i18n';

interface FullscreenPreviewModalProps {
  doc: BannerDocument;
  onClose: () => void;
}

export const FullscreenPreviewModal: React.FC<FullscreenPreviewModalProps> = ({ doc, onClose }) => {
  const { tr } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const draw = () => renderDocumentToCanvas(ctx, doc, { onAssetLoad: draw });
    draw();
  }, [doc]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1500,
        background: '#050608',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        style={{
          width: '100vw',
          height: '100vh',
          objectFit: 'contain',
          display: 'block',
        }}
      />
      <button
        type="button"
        className="btn btn-sm"
        onClick={onClose}
        title={tr('전체화면 닫기 (ESC)', 'Exit Fullscreen (ESC)')}
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 1510,
          background: 'rgba(15, 18, 24, 0.82)',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.22)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          padding: '0 12px',
          height: 32,
          fontSize: 12,
          fontWeight: 600,
          boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
        }}
      >
        <span>{tr('닫기', 'Close')}</span>
        <X size={14} />
      </button>
    </div>
  );
};
