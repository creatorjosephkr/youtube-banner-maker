import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BoxSelect,
  Circle,
  CircleDashed,
  Crop,
  Hand,
  ImagePlus,
  Lasso,
  Minus,
  MousePointer2,
  Paintbrush,
  PenTool,
  Pentagon,
  Spline,
  Square,
  Sticker,
  Type,
  Waypoints,
} from 'lucide-react';
import type { ToolMode } from '../types/editor';
import { isPenTool } from '../utils/penPath';
import { useI18n } from '../i18n';

interface LeftToolRailProps {
  activeTool: ToolMode;
  onSelectTool: (tool: ToolMode) => void;
  onInsertImage: () => void;
  onOpenClipart: () => void;
}

type LassoVariant = 'lasso' | 'polygonalLasso';
type MarqueeVariant = 'marqueeRect' | 'marqueeEllipse';
type PenVariant = 'pen' | 'penAddAnchor' | 'penDeleteAnchor' | 'penConvertPoint';

const PEN_OPTIONS: {
  id: PenVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  badge?: string;
  shortcut?: string;
  titleKo: string;
  titleEn: string;
}[] = [
  {
    id: 'pen',
    labelKo: '펜 도구',
    labelEn: 'Pen Tool',
    shortKo: '펜',
    shortEn: 'Pen',
    shortcut: 'P',
    titleKo: '클릭: 직선 앵커 / 드래그: 곡선 핸들 (시작점 클릭으로 닫기)',
    titleEn: 'Click: corner anchor / Drag: curve handles (Click start to close)',
  },
  {
    id: 'penAddAnchor',
    labelKo: '앵커 포인트 추가 도구',
    labelEn: 'Add Anchor Point Tool',
    shortKo: '추가',
    shortEn: 'Add+',
    badge: '+',
    shortcut: '+',
    titleKo: '경로 선 위를 클릭해 새 앵커 포인트 추가',
    titleEn: 'Click on a path segment to insert an anchor point',
  },
  {
    id: 'penDeleteAnchor',
    labelKo: '앵커 포인트 삭제 도구',
    labelEn: 'Delete Anchor Point Tool',
    shortKo: '삭제',
    shortEn: 'Del−',
    badge: '−',
    shortcut: '−',
    titleKo: '앵커 포인트를 클릭해 삭제',
    titleEn: 'Click an anchor point to remove it',
  },
  {
    id: 'penConvertPoint',
    labelKo: '포인트 변환 도구',
    labelEn: 'Convert Point Tool',
    shortKo: '변환',
    shortEn: 'Conv',
    badge: '∧',
    shortcut: '⌥',
    titleKo: '클릭: 뾰족한 각으로 변환 / 드래그: 곡선 핸들 생성·조절',
    titleEn: 'Click: convert to corner / Drag: pull smooth Bézier handles',
  },
];

const MARQUEE_OPTIONS: {
  id: MarqueeVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  icon: React.ReactNode;
  titleKo: string;
  titleEn: string;
}[] = [
  {
    id: 'marqueeRect',
    labelKo: '사각형 마크',
    labelEn: 'Rect Marquee',
    shortKo: '사각마크',
    shortEn: 'RectM',
    icon: <BoxSelect size={16} />,
    titleKo: '사각형 마킹 도구 (모서리 라운드 조절 가능)',
    titleEn: 'Rectangular Marquee (supports corner radius)',
  },
  {
    id: 'marqueeEllipse',
    labelKo: '원형 마크',
    labelEn: 'Ellipse Marquee',
    shortKo: '원형마크',
    shortEn: 'OvalM',
    icon: <CircleDashed size={16} />,
    titleKo: '원형 마킹 도구 (Shift: 정원)',
    titleEn: 'Elliptical Marquee (Shift: Circle)',
  },
];

const LASSO_OPTIONS: {
  id: LassoVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  icon: React.ReactNode;
  titleKo: string;
  titleEn: string;
}[] = [
  {
    id: 'lasso',
    labelKo: '일반 올가미',
    labelEn: 'Freehand Lasso',
    shortKo: '올가미',
    shortEn: 'Lasso',
    icon: <Lasso size={16} />,
    titleKo: '자유 올가미 선택 / 이미지 따기 (L)',
    titleEn: 'Freehand Lasso Cutout (L)',
  },
  {
    id: 'polygonalLasso',
    labelKo: '선형 올가미',
    labelEn: 'Polygonal Lasso',
    shortKo: '선형',
    shortEn: 'PolyL',
    icon: <Pentagon size={15} />,
    titleKo: '선형(다각형) 올가미 도구 — 닫은 후 앵커 조절 가능',
    titleEn: 'Polygonal Lasso — adjust anchors after closing',
  },
];

const TOOL_ITEMS: { id: ToolMode | 'image' | 'clipart' | 'divider'; labelKo: string; labelEn: string; icon: React.ReactNode; titleKo: string; titleEn: string }[] = [
  { id: 'select', labelKo: '선택', labelEn: 'Select', icon: <MousePointer2 size={16} />, titleKo: '선택 / 이동 (V)', titleEn: 'Select / Move (V)' },
  { id: 'image', labelKo: '이미지', labelEn: 'Image', icon: <ImagePlus size={16} />, titleKo: '이미지 불러오기', titleEn: 'Import Image' },
  { id: 'text', labelKo: '텍스트', labelEn: 'Text', icon: <Type size={16} />, titleKo: '텍스트 추가 (T)', titleEn: 'Add Text (T)' },
  { id: 'clipart', labelKo: '클립', labelEn: 'Clip', icon: <Sticker size={16} />, titleKo: '클립아트 추가 및 사용자 등록', titleEn: 'Add & Upload Clipart' },
  { id: 'arrow', labelKo: '화살표', labelEn: 'Arrow', icon: <ArrowUpRight size={16} />, titleKo: '화살표 그리기', titleEn: 'Draw Arrow' },
  { id: 'rectangle', labelKo: '사각', labelEn: 'Rect', icon: <Square size={15} />, titleKo: '사각형 그리기', titleEn: 'Draw Rectangle' },
  { id: 'ellipse', labelKo: '원', labelEn: 'Oval', icon: <Circle size={15} />, titleKo: '원/타원 그리기', titleEn: 'Draw Ellipse' },
  { id: 'line', labelKo: '선', labelEn: 'Line', icon: <Minus size={16} />, titleKo: '직선 그리기', titleEn: 'Draw Line' },
  { id: 'polyline', labelKo: '꺾은선', labelEn: 'Poly', icon: <Waypoints size={15} />, titleKo: '꺾은선 그리기 (더블클릭/Enter 종료)', titleEn: 'Draw Polyline (Double-click / Enter to finish)' },
  { id: 'curvedArrow', labelKo: '곡선', labelEn: 'Curve', icon: <Spline size={15} />, titleKo: '자유 곡선 화살표 그리기', titleEn: 'Draw Curved Arrow' },
  { id: 'marqueeRect', labelKo: '사각마크', labelEn: 'Marquee', icon: <BoxSelect size={16} />, titleKo: '마크 도구 (클릭하여 종류 선택)', titleEn: 'Marquee Tools (Click to choose)' },
  { id: 'lasso', labelKo: '올가미', labelEn: 'Lasso', icon: <Lasso size={16} />, titleKo: '올가미 도구 (클릭하여 종류 선택)', titleEn: 'Lasso Tools (Click to choose)' },
  { id: 'brush', labelKo: '붓', labelEn: 'Brush', icon: <Paintbrush size={16} />, titleKo: '붓 그리기 (B)', titleEn: 'Brush Draw (B)' },
  { id: 'divider', labelKo: '', labelEn: '', icon: null, titleKo: '', titleEn: '' },
  { id: 'crop', labelKo: '자르기', labelEn: 'Crop', icon: <Crop size={16} />, titleKo: '선택 이미지 자르기 (C)', titleEn: 'Crop Selected Image (C)' },
  { id: 'pen', labelKo: '펜', labelEn: 'Pen', icon: <PenTool size={15} />, titleKo: '펜 경로 따기 (시작점/더블클릭으로 닫기)', titleEn: 'Pen Path Tool (Click start or double-click to close)' },
  { id: 'hand', labelKo: '손', labelEn: 'Hand', icon: <Hand size={16} />, titleKo: '캔버스 이동 (Space + 드래그)', titleEn: 'Pan Canvas (Space + Drag)' },
];

export const LeftToolRail: React.FC<LeftToolRailProps> = ({
  activeTool,
  onSelectTool,
  onInsertImage,
  onOpenClipart,
}) => {
  const { tr } = useI18n();
  const [lassoMenuOpen, setLassoMenuOpen] = useState(false);
  const [lastLassoTool, setLastLassoTool] = useState<LassoVariant>('lasso');
  const [marqueeMenuOpen, setMarqueeMenuOpen] = useState(false);
  const [lastMarqueeTool, setLastMarqueeTool] = useState<MarqueeVariant>('marqueeRect');
  const [penMenuOpen, setPenMenuOpen] = useState(false);
  const [lastPenTool, setLastPenTool] = useState<PenVariant>('pen');
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const [marqueeMenuPos, setMarqueeMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const [penMenuPos, setPenMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const lassoBtnRef = useRef<HTMLButtonElement | null>(null);
  const marqueeBtnRef = useRef<HTMLButtonElement | null>(null);
  const penBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const marqueeMenuRef = useRef<HTMLDivElement | null>(null);
  const penMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTool === 'lasso' || activeTool === 'polygonalLasso') {
      setLastLassoTool(activeTool);
    }
    if (activeTool === 'marqueeRect' || activeTool === 'marqueeEllipse') {
      setLastMarqueeTool(activeTool);
    }
    if (isPenTool(activeTool)) {
      setLastPenTool(activeTool as PenVariant);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!lassoMenuOpen && !marqueeMenuOpen && !penMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        lassoBtnRef.current?.contains(target) ||
        menuRef.current?.contains(target) ||
        marqueeBtnRef.current?.contains(target) ||
        marqueeMenuRef.current?.contains(target) ||
        penBtnRef.current?.contains(target) ||
        penMenuRef.current?.contains(target)
      ) return;
      setLassoMenuOpen(false);
      setMarqueeMenuOpen(false);
      setPenMenuOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLassoMenuOpen(false);
        setMarqueeMenuOpen(false);
        setPenMenuOpen(false);
      }
    };
    const closeMenu = () => {
      setLassoMenuOpen(false);
      setMarqueeMenuOpen(false);
      setPenMenuOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, [lassoMenuOpen, marqueeMenuOpen, penMenuOpen]);

  const currentLassoOption = LASSO_OPTIONS.find((opt) => opt.id === lastLassoTool) || LASSO_OPTIONS[0];
  const isLassoActive = activeTool === 'lasso' || activeTool === 'polygonalLasso';
  const currentMarqueeOption = MARQUEE_OPTIONS.find((opt) => opt.id === lastMarqueeTool) || MARQUEE_OPTIONS[0];
  const isMarqueeActive = activeTool === 'marqueeRect' || activeTool === 'marqueeEllipse';
  const currentPenOption = PEN_OPTIONS.find((opt) => opt.id === lastPenTool) || PEN_OPTIONS[0];
  const isPenActive = isPenTool(activeTool);

  const handleToggleLassoMenu = () => {
    setMarqueeMenuOpen(false);
    setPenMenuOpen(false);
    if (lassoBtnRef.current) {
      const rect = lassoBtnRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.top, left: rect.right + 8 });
    }
    setLassoMenuOpen((prev) => !prev);
  };

  const handleToggleMarqueeMenu = () => {
    setLassoMenuOpen(false);
    setPenMenuOpen(false);
    if (marqueeBtnRef.current) {
      const rect = marqueeBtnRef.current.getBoundingClientRect();
      setMarqueeMenuPos({ top: rect.top, left: rect.right + 8 });
    }
    setMarqueeMenuOpen((prev) => !prev);
  };

  const handleTogglePenMenu = () => {
    setLassoMenuOpen(false);
    setMarqueeMenuOpen(false);
    if (penBtnRef.current) {
      const rect = penBtnRef.current.getBoundingClientRect();
      setPenMenuPos({ top: Math.min(rect.top, window.innerHeight - 280), left: rect.right + 8 });
    }
    setPenMenuOpen((prev) => !prev);
  };

  return (
    <aside className="left-rail">
      {TOOL_ITEMS.map((t) => {
        if (t.id === 'divider') {
          return <div key="tool-divider" style={{ width: '70%', height: 1, background: 'var(--border)', margin: '3px 0' }} />;
        }
        if (t.id === 'image') {
          return (
            <button
              key="image"
              type="button"
              className="tool-btn"
              style={{ height: 40 }}
              onClick={onInsertImage}
              title={tr(t.titleKo, t.titleEn)}
            >
              {t.icon}
              <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
            </button>
          );
        }
        if (t.id === 'clipart') {
          return (
            <button
              key="clipart"
              type="button"
              className={`tool-btn ${activeTool === 'clipart' ? 'active' : ''}`}
              style={{ height: 40 }}
              onClick={onOpenClipart}
              title={tr(t.titleKo, t.titleEn)}
            >
              {t.icon}
              <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
            </button>
          );
        }
        if (t.id === 'marqueeRect') {
          return (
            <button
              key="marquee-group"
              ref={marqueeBtnRef}
              type="button"
              className={`tool-btn ${isMarqueeActive || marqueeMenuOpen ? 'active' : ''}`}
              style={{ height: 40, position: 'relative' }}
              onClick={handleToggleMarqueeMenu}
              title={tr(currentMarqueeOption.titleKo, currentMarqueeOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={marqueeMenuOpen}
            >
              {currentMarqueeOption.icon}
              <span className="tool-label">{tr(currentMarqueeOption.shortKo, currentMarqueeOption.shortEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        if (t.id === 'lasso') {
          return (
            <button
              key="lasso-group"
              ref={lassoBtnRef}
              type="button"
              className={`tool-btn ${isLassoActive || lassoMenuOpen ? 'active' : ''}`}
              style={{ height: 40, position: 'relative' }}
              onClick={handleToggleLassoMenu}
              title={tr(currentLassoOption.titleKo, currentLassoOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={lassoMenuOpen}
            >
              {currentLassoOption.icon}
              <span className="tool-label">{tr(currentLassoOption.shortKo, currentLassoOption.shortEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        if (t.id === 'pen') {
          return (
            <button
              key="pen-group"
              ref={penBtnRef}
              type="button"
              className={`tool-btn ${isPenActive || penMenuOpen ? 'active' : ''}`}
              style={{ height: 40, position: 'relative' }}
              onClick={handleTogglePenMenu}
              title={tr(currentPenOption.titleKo, currentPenOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={penMenuOpen}
            >
              <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <PenTool size={15} />
                {currentPenOption.badge && (
                  <span style={{ position: 'absolute', left: -6, top: -5, fontSize: 9, fontWeight: 800, lineHeight: 1 }}>
                    {currentPenOption.badge}
                  </span>
                )}
              </span>
              <span className="tool-label">{tr(currentPenOption.shortKo, currentPenOption.shortEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        return (
          <button
            key={t.id}
            type="button"
            className={`tool-btn ${activeTool === t.id ? 'active' : ''}`}
            style={{ height: 40 }}
            onClick={() => {
              setLassoMenuOpen(false);
              setMarqueeMenuOpen(false);
              setPenMenuOpen(false);
              onSelectTool(t.id as ToolMode);
            }}
            title={tr(t.titleKo, t.titleEn)}
          >
            {t.icon}
            <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
          </button>
        );
      })}

      {penMenuOpen && (
        <div
          ref={penMenuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: penMenuPos.top,
            left: penMenuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
            minWidth: 210,
            boxShadow: '0 10px 28px rgba(0,0,0,0.38)',
          }}
        >
          {PEN_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastPenTool(opt.id);
                  onSelectTool(opt.id);
                  setPenMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent)' : 'var(--text-primary)',
                  fontSize: 12,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  <span style={{ position: 'relative', display: 'inline-flex', width: 18, justifyContent: 'center' }}>
                    {opt.id === 'penConvertPoint' ? (
                      <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1 }}>∧</span>
                    ) : (
                      <PenTool size={15} />
                    )}
                    {opt.badge && opt.id !== 'penConvertPoint' && (
                      <span style={{ position: 'absolute', left: -3, top: -5, fontSize: 10, fontWeight: 800, lineHeight: 1 }}>
                        {opt.badge}
                      </span>
                    )}
                  </span>
                  <span>{tr(opt.labelKo, opt.labelEn)}</span>
                </span>
                {opt.shortcut && (
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>{opt.shortcut}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {marqueeMenuOpen && (
        <div
          ref={marqueeMenuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: marqueeMenuPos.top,
            left: marqueeMenuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minWidth: 156,
            boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
          }}
        >
          {MARQUEE_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastMarqueeTool(opt.id);
                  onSelectTool(opt.id);
                  setMarqueeMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent)' : 'var(--text-primary)',
                  fontSize: 12,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.icon}
                <span>{tr(opt.labelKo, opt.labelEn)}</span>
              </button>
            );
          })}
        </div>
      )}

      {lassoMenuOpen && (
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: menuPos.top,
            left: menuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minWidth: 156,
            boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
          }}
        >
          {LASSO_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastLassoTool(opt.id);
                  onSelectTool(opt.id);
                  setLassoMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent)' : 'var(--text-primary)',
                  fontSize: 12,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.icon}
                <span>{tr(opt.labelKo, opt.labelEn)}</span>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
};
