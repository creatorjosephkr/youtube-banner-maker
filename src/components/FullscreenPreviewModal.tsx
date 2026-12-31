import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type BannerDocument } from '../types/editor';
import { renderDocumentToCanvas } from '../utils/canvasRender';
import { useI18n } from '../i18n';
import { isTauri } from '../services/tauriBridge';

interface FullscreenPreviewModalProps {
  doc: BannerDocument;
  onClose: () => void;
}

export const FullscreenPreviewModal: React.FC<FullscreenPreviewModalProps> = ({ doc, onClose }) => {
  const { tr } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const draw = () => renderDocumentToCanvas(ctx, doc, { onAssetLoad: draw });
    draw();
  }, [doc]);

  useEffect(() => {
    let disposed = false;
    let enteredTauriFullscreen = false;
    let enteredWebFullscreen = false;
    let unlistenResize: (() => void) | null = null;
    let settled = false;

    const enterFullscreen = async () => {
      if (isTauri()) {
        try {
          const { getCurrentWindow } = await import('@tauri-apps/api/window');
          const win = getCurrentWindow();
          const already = await win.isFullscreen();
          if (!already && !disposed) {
            await win.setFullscreen(true);
            enteredTauriFullscreen = true;
            // Wait briefly for macOS fullscreen animation before monitoring exit
            setTimeout(() => {
              settled = true;
            }, 600);
            unlistenResize = await win.onResized(async () => {
              if (disposed || !settled) return;
              try {
                const stillFull = await win.isFullscreen();
                if (!stillFull && !disposed) {
                  enteredTauriFullscreen = false;
                  onCloseRef.current();
                }
              } catch {
                // ignore
              }
            });
          }
        } catch {
          // ignore
        }
      } else if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        try {
          await document.documentElement.requestFullscreen();
          enteredWebFullscreen = true;
        } catch {
          // ignore
        }
      }
    };

    const onWebFsChange = () => {
      if (!disposed && enteredWebFullscreen && !document.fullscreenElement) {
        enteredWebFullscreen = false;
        onCloseRef.current();
      }
    };
    document.addEventListener('fullscreenchange', onWebFsChange);

    void enterFullscreen();

    return () => {
      disposed = true;
      document.removeEventListener('fullscreenchange', onWebFsChange);
      if (unlistenResize) unlistenResize();
      if (isTauri() && enteredTauriFullscreen) {
        import('@tauri-apps/api/window')
          .then(({ getCurrentWindow }) => getCurrentWindow().setFullscreen(false))
          .catch(() => {});
      } else if (enteredWebFullscreen && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1500,
        background: '#050608',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        outline: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        width={doc.width || CANVAS_WIDTH}
        height={doc.height || CANVAS_HEIGHT}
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
          fontSize: 13,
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
