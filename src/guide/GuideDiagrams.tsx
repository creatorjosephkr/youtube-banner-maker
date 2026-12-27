import React, { useState } from 'react';
import { Monitor, Smartphone, Tablet, Tv, Link2 } from 'lucide-react';

interface DiagramProps {
  isKo: boolean;
}

type SafeZoneKey = 'mobile' | 'tablet' | 'desktop' | 'tv' | 'links';

const SAFE_ZONE_DETAILS: Record<
  SafeZoneKey,
  {
    koLabel: string;
    enLabel: string;
    size: string;
    color: string;
    koDesc: string;
    enDesc: string;
  }
> = {
  mobile: {
    koLabel: '모든 기기 안전영역 (모바일 포함)',
    enLabel: 'All Devices Safe Area (incl. Mobile)',
    size: '1546 × 423 px',
    color: '#ef4444',
    koDesc: '채널명, 로고, 핵심 문구는 반드시 이 중앙 영역 안에 배치해야 모바일에서도 잘리지 않습니다.',
    enDesc: 'Keep your channel name, logo, and key text inside this central box so nothing is cropped on mobile.',
  },
  tablet: {
    koLabel: '태블릿 표시 영역',
    enLabel: 'Tablet Display Area',
    size: '1855 × 423 px',
    color: '#f59e0b',
    koDesc: '아이패드 등 태블릿 화면에서 보이는 가로 확장 영역입니다. 보조 장식 요소를 배치하기 좋습니다.',
    enDesc: 'Visible on tablets. Great for secondary graphics or decorative accents.',
  },
  desktop: {
    koLabel: '데스크톱 최대 표시 영역',
    enLabel: 'Desktop Max Area',
    size: '2560 × 423 px',
    color: '#3b82f6',
    koDesc: 'PC 웹 브라우저에서 가로 전체로 보이는 띠 영역입니다.',
    enDesc: 'Full horizontal strip displayed on desktop web browsers.',
  },
  tv: {
    koLabel: 'TV 전체 캔버스 영역',
    enLabel: 'TV Full Canvas',
    size: '2560 × 1440 px',
    color: '#8b5cf6',
    koDesc: '스마트 TV 유튜브 앱에서는 16:9 전체 배경이 보입니다. 배경 이미지나 그라데이션으로 자연스럽게 채우세요.',
    enDesc: 'Smart TVs display the entire 16:9 canvas. Fill it cleanly with a background image or gradient.',
  },
  links: {
    koLabel: '데스크톱 링크 배지 영역',
    enLabel: 'Desktop Link Badge Area',
    size: '우측 하단 (데스크톱)',
    color: '#10b981',
    koDesc: 'PC 화면 우측 하단에 채널 링크 아이콘이 겹쳐 표시되므로 중요한 텍스트 배치를 피하세요.',
    enDesc: 'YouTube overlays channel links on the bottom-right on desktop; avoid placing important text here.',
  },
};

export const SafeZoneInteractiveDiagram: React.FC<DiagramProps> = ({ isKo }) => {
  const [active, setActive] = useState<SafeZoneKey>('mobile');
  const info = SAFE_ZONE_DETAILS[active];

  return (
    <div className="guide-diagram-card">
      <div className="guide-diagram-caption">
        <strong style={{ color: 'var(--text-primary)' }}>
          {isKo ? '유튜브 배너 안전영역 인터랙티브 가이드 (2560 × 1440)' : 'Interactive YouTube Safe Zone Map (2560 × 1440)'}
        </strong>
        <span>{isKo ? '영역을 클릭하거나 마우스를 올려보세요' : 'Hover or click any zone to inspect'}</span>
      </div>

      {/* 16:9 proportional box */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          borderRadius: 10,
          overflow: 'hidden',
          background: active === 'tv' ? 'rgba(139, 92, 246, 0.24)' : 'rgba(139, 92, 246, 0.1)',
          border: `2px solid ${active === 'tv' ? '#8b5cf6' : 'rgba(139, 92, 246, 0.45)'}`,
          cursor: 'pointer',
          transition: 'all 0.15s',
        }}
        onMouseEnter={() => setActive('tv')}
        onClick={() => setActive('tv')}
      >
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: 10,
            fontSize: 11,
            fontWeight: 700,
            color: '#a78bfa',
          }}
        >
          TV 2560×1440
        </div>

        {/* Desktop band: height = 423/1440 = 29.375%, top = 35.31% */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '35.31%',
            height: '29.38%',
            background: active === 'desktop' ? 'rgba(59, 130, 246, 0.26)' : 'rgba(59, 130, 246, 0.12)',
            borderTop: `1.5px dashed ${active === 'desktop' ? '#3b82f6' : 'rgba(59, 130, 246, 0.55)'}`,
            borderBottom: `1.5px dashed ${active === 'desktop' ? '#3b82f6' : 'rgba(59, 130, 246, 0.55)'}`,
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => {
            e.stopPropagation();
            setActive('desktop');
          }}
          onClick={(e) => {
            e.stopPropagation();
            setActive('desktop');
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: 5,
              left: 8,
              fontSize: 10,
              fontWeight: 700,
              color: '#60a5fa',
            }}
          >
            PC 2560×423
          </span>

          {/* Tablet band: width = 1855/2560 = 72.46% */}
          <div
            style={{
              position: 'absolute',
              left: '13.77%',
              width: '72.46%',
              top: 0,
              bottom: 0,
              background: active === 'tablet' ? 'rgba(245, 158, 11, 0.26)' : 'rgba(245, 158, 11, 0.12)',
              borderLeft: `1.5px dashed ${active === 'tablet' ? '#f59e0b' : 'rgba(245, 158, 11, 0.6)'}`,
              borderRight: `1.5px dashed ${active === 'tablet' ? '#f59e0b' : 'rgba(245, 158, 11, 0.6)'}`,
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              e.stopPropagation();
              setActive('tablet');
            }}
            onClick={(e) => {
              e.stopPropagation();
              setActive('tablet');
            }}
          >
            {/* Mobile / All devices: width = 1546/1855 = 83.34% of tablet */}
            <div
              style={{
                position: 'absolute',
                left: '8.33%',
                width: '83.34%',
                top: 0,
                bottom: 0,
                background: active === 'mobile' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(239, 68, 68, 0.16)',
                border: `2px solid ${active === 'mobile' ? '#ef4444' : 'rgba(239, 68, 68, 0.7)'}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.stopPropagation();
                setActive('mobile');
              }}
              onClick={(e) => {
                e.stopPropagation();
                setActive('mobile');
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 800, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.65)' }}>
                {isKo ? '핵심 안전영역 (모든 기기)' : 'Core Safe Area (All Devices)'}
              </span>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,0.9)', textShadow: '0 1px 3px rgba(0,0,0,0.65)' }}>
                1546 × 423 px
              </span>
            </div>
          </div>

          {/* Link badge area on desktop bottom-right */}
          <div
            style={{
              position: 'absolute',
              right: 8,
              bottom: 6,
              padding: '2px 7px',
              borderRadius: 4,
              fontSize: 9.5,
              fontWeight: 700,
              background: active === 'links' ? '#10b981' : 'rgba(16, 185, 129, 0.25)',
              color: active === 'links' ? '#fff' : '#34d399',
              border: '1px solid rgba(16, 185, 129, 0.65)',
            }}
            onMouseEnter={(e) => {
              e.stopPropagation();
              setActive('links');
            }}
            onClick={(e) => {
              e.stopPropagation();
              setActive('links');
            }}
          >
            {isKo ? '링크 배지' : 'Links'}
          </div>
        </div>
      </div>

      {/* Zone selector pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(
          [
            { id: 'mobile', icon: Smartphone, ko: '모든 기기', en: 'Mobile' },
            { id: 'tablet', icon: Tablet, ko: '태블릿', en: 'Tablet' },
            { id: 'desktop', icon: Monitor, ko: '데스크톱', en: 'Desktop' },
            { id: 'tv', icon: Tv, ko: 'TV 전체', en: 'TV Full' },
            { id: 'links', icon: Link2, ko: '링크 배지', en: 'Links' },
          ] as const
        ).map(({ id, icon: Icon, ko, en }) => (
          <button
            key={id}
            type="button"
            className={`btn btn-sm ${active === id ? 'btn-active' : ''}`}
            onClick={() => setActive(id)}
          >
            <Icon size={12} />
            <span>{isKo ? ko : en}</span>
          </button>
        ))}
      </div>

      {/* Info box */}
      <div className="guide-diagram-info">
        <div>
          <div style={{ fontWeight: 700, color: info.color, marginBottom: 2 }}>
            {isKo ? info.koLabel : info.enLabel} · {info.size}
          </div>
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {isKo ? info.koDesc : info.enDesc}
          </div>
        </div>
      </div>
    </div>
  );
};

type AreaKey = 'toolbar' | 'tools' | 'canvas' | 'inspector';

const WORKSPACE_AREAS: Record<
  AreaKey,
  { koTitle: string; enTitle: string; koDesc: string; enDesc: string }
> = {
  toolbar: {
    koTitle: '상단 툴바 (Top Toolbar)',
    enTitle: 'Top Toolbar',
    koDesc: '새로 만들기, 열기/저장, 실행 취소/다시 실행, 안전영역 설정, 개체 정렬(8종), 줌, 유튜브 미리보기, 내보내기 버튼이 모여 있습니다.',
    enDesc: 'Access New/Open/Save, Undo/Redo, Safe Zone options, 8 Alignment tools, Zoom, YouTube Preview, and Export.',
  },
  tools: {
    koTitle: '좌측 도구 모음 (Left Tool Rail)',
    enTitle: 'Left Tool Rail',
    koDesc: '선택(V), 손(Space), 자르기, 텍스트(T), 도형·화살표, 클립아트, 붓(B), 마킹/올가미 선택, 펜 도구(P)를 빠르게 전환합니다.',
    enDesc: 'Switch between Select (V), Hand (Space), Crop, Text (T), Shapes/Arrows, Clipart, Brush (B), Marquee/Lasso, and Pen (P).',
  },
  canvas: {
    koTitle: '중앙 캔버스 (2560 × 1440)',
    enTitle: 'Center Canvas (2560 × 1440)',
    koDesc: '실제 유튜브 배너를 편집하는 작업 공간입니다. 드래그로 이동·크기 조절·회전하며, 눈금자와 스마트 스냅으로 정밀하게 배치할 수 있습니다.',
    enDesc: 'Your 2560×1440 banner stage. Drag to move, resize, and rotate with rulers and smart snap guides.',
  },
  inspector: {
    koTitle: '우측 인스펙터 & 레이어 패널',
    enTitle: 'Right Inspector & Layers Panel',
    koDesc: '선택한 레이어의 세부 속성(폰트, 그림자, 색감 보정, AI 배경 제거 등)을 편집하고 레이어 순서·잠금·투명도를 관리합니다.',
    enDesc: 'Edit properties of the selected layer (fonts, shadows, color adjustments, AI background removal) and manage layer order.',
  },
};

export const WorkspaceInteractiveDiagram: React.FC<DiagramProps> = ({ isKo }) => {
  const [active, setActive] = useState<AreaKey>('canvas');
  const info = WORKSPACE_AREAS[active];

  const boxStyle = (key: AreaKey): React.CSSProperties => ({
    borderRadius: 7,
    border: `1.5px solid ${active === key ? 'var(--accent)' : 'var(--border-strong)'}`,
    background: active === key ? 'var(--accent-soft)' : 'var(--bg-canvas)',
    color: active === key ? 'var(--accent)' : 'var(--text-secondary)',
    fontSize: 11,
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.14s',
    padding: 6,
    textAlign: 'center',
  });

  return (
    <div className="guide-diagram-card">
      <div className="guide-diagram-caption">
        <strong style={{ color: 'var(--text-primary)' }}>
          {isKo ? '아트마루 화면 구성 한눈에 보기' : 'ArtMaru Workspace Layout'}
        </strong>
        <span>{isKo ? '각 영역을 클릭해 역할을 확인하세요' : 'Click each area to learn its role'}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, height: 196 }}>
        <div
          style={{ ...boxStyle('toolbar'), height: 34 }}
          onMouseEnter={() => setActive('toolbar')}
          onClick={() => setActive('toolbar')}
        >
          {isKo ? '상단 툴바 — 프로젝트 · 안전영역 · 정렬 · 줌 · 미리보기 · 내보내기' : 'Top Toolbar — Project · Safe Zones · Align · Zoom · Preview · Export'}
        </div>
        <div style={{ display: 'flex', gap: 6, flex: 1 }}>
          <div
            style={{ ...boxStyle('tools'), width: 76, flexDirection: 'column' }}
            onMouseEnter={() => setActive('tools')}
            onClick={() => setActive('tools')}
          >
            {isKo ? '좌측\n도구' : 'Tools'}
          </div>
          <div
            style={{ ...boxStyle('canvas'), flex: 1 }}
            onMouseEnter={() => setActive('canvas')}
            onClick={() => setActive('canvas')}
          >
            {isKo ? '중앙 캔버스 (2560 × 1440)' : 'Center Canvas (2560 × 1440)'}
          </div>
          <div
            style={{ ...boxStyle('inspector'), width: 150 }}
            onMouseEnter={() => setActive('inspector')}
            onClick={() => setActive('inspector')}
          >
            {isKo ? '우측 속성 & 레이어' : 'Inspector & Layers'}
          </div>
        </div>
      </div>

      <div className="guide-diagram-info">
        <div>
          <div style={{ fontWeight: 700, color: 'var(--accent)', marginBottom: 2 }}>
            {isKo ? info.koTitle : info.enTitle}
          </div>
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {isKo ? info.koDesc : info.enDesc}
          </div>
        </div>
      </div>
    </div>
  );
};
