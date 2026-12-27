import React, { useEffect, useRef } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, type MarqueeSelection } from '../types/editor';
import { fillMarqueeMask } from '../utils/marquee';

const SCALE = 0.5; // 1280x720 for ultra-fast smooth unified contour extraction
const MW = Math.round(CANVAS_WIDTH * SCALE);
const MH = Math.round(CANVAS_HEIGHT * SCALE);

interface MarqueeUnifiedOverlayProps {
  marquee: MarqueeSelection;
}

/**
 * Renders the unified outer boundary (union - difference) of a composite MarqueeSelection
 * with animated Photoshop-style marching ants and ZERO interior overlapping lines.
 */
export const MarqueeUnifiedOverlay: React.FC<MarqueeUnifiedOverlayProps> = ({ marquee }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const edgeCoordsRef = useRef<{ x: number; y: number }[]>([]);
  const maskImgRef = useRef<ImageData | null>(null);

  // Recompute unified mask & boundary pixels only when marquee changes
  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = MW;
    off.height = MH;
    const octx = off.getContext('2d');
    if (!octx) return;
    octx.save();
    octx.scale(SCALE, SCALE);
    fillMarqueeMask(octx, marquee);
    octx.restore();

    const data = octx.getImageData(0, 0, MW, MH).data;
    const fillOut = new ImageData(MW, MH);
    const fd = fillOut.data;
    const edges: { x: number; y: number }[] = [];

    for (let y = 0; y < MH; y++) {
      const row = y * MW;
      for (let x = 0; x < MW; x++) {
        const i = (row + x) * 4;
        if (data[i + 3] > 127) {
          fd[i] = 56;
          fd[i + 1] = 189;
          fd[i + 2] = 248;
          fd[i + 3] = 26;
          const isEdge =
            x === 0 ||
            y === 0 ||
            x === MW - 1 ||
            y === MH - 1 ||
            data[(row + x - 1) * 4 + 3] <= 127 ||
            data[(row + x + 1) * 4 + 3] <= 127 ||
            data[(row - MW + x) * 4 + 3] <= 127 ||
            data[(row + MW + x) * 4 + 3] <= 127;
          if (isEdge) edges.push({ x, y });
        }
      }
    }
    maskImgRef.current = fillOut;
    edgeCoordsRef.current = edges;
  }, [marquee]);

  // Animate marching ants cleanly
  useEffect(() => {
    let raf = 0;
    let phase = 0;
    let last = performance.now();
    const render = (now: number) => {
      if (now - last >= 70) {
        phase = (phase + 1) % 12;
        last = now;
        const c = canvasRef.current;
        const base = maskImgRef.current;
        if (c && base) {
          const ctx = c.getContext('2d');
          if (ctx) {
            const frame = new ImageData(new Uint8ClampedArray(base.data), MW, MH);
            const d = frame.data;
            const edges = edgeCoordsRef.current;
            for (let k = 0; k < edges.length; k++) {
              const p = edges[k];
              const isWhite = (p.x + p.y + phase) % 12 < 6;
              const idx = (p.y * MW + p.x) * 4;
              if (isWhite) {
                d[idx] = 255;
                d[idx + 1] = 255;
                d[idx + 2] = 255;
                d[idx + 3] = 255;
              } else {
                d[idx] = 15;
                d[idx + 1] = 23;
                d[idx + 2] = 42;
                d[idx + 3] = 240;
              }
            }
            ctx.putImageData(frame, 0, 0);
          }
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [marquee]);

  return (
    <canvas
      ref={canvasRef}
      width={MW}
      height={MH}
      style={{
        position: 'absolute',
        inset: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        pointerEvents: 'none',
        zIndex: 31,
        imageRendering: 'pixelated',
      }}
    />
  );
};
