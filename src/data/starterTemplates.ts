import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  PROFILE_CANVAS_SIZE,
  defaultAdjustments,
  defaultBorder,
  defaultShadow,
  type BannerDocument,
  type CanvasLayer,
  type TextStyleConfig,
} from '../types/editor';
import { DIGITAL_AND_LIFE_TEMPLATES } from './templates/digitalAndLife';
import { LIFESTYLE_AND_CULTURE_TEMPLATES } from './templates/lifestyleAndCulture';
import { KNOWLEDGE_AND_FUN_TEMPLATES } from './templates/knowledgeAndFun';
import { TECH_AND_GAMING_PLUS_TEMPLATES } from './templates/techAndGamingPlus';
import { LIFESTYLE_AND_BEAUTY_PLUS_TEMPLATES } from './templates/lifestyleAndBeautyPlus';
import { FOOD_EDU_TRAVEL_PLUS_TEMPLATES } from './templates/foodEduTravelPlus';
import { BIZ_FIT_ENT_PLUS_TEMPLATES } from './templates/bizFitEntPlus';
import { TECH_CREATOR_AND_EDU_PLUS_TEMPLATES } from './templates/techCreatorAndEduPlus';
import { enhanceTemplatesWithImages } from './templates/templateImages';

export interface StarterTemplate {
  id: string;
  category: string;
  name: string;
  description: string;
  create: () => BannerDocument;
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

const svgLayer = (name: string, x: number, y: number, w: number, h: number, svgBody: string, vw = w, vh = h): CanvasLayer => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}">${svgBody}</svg>`;
  return {
    id: uid(),
    name,
    type: 'image',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    props: {
      src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      naturalWidth: vw,
      naturalHeight: vh,
      flipX: false,
      flipY: false,
      crop: { x: 0, y: 0, w: 1, h: 1 },
      border: defaultBorder(),
      shadow: defaultShadow(),
      adjustments: defaultAdjustments(),
    },
  };
};

const baseTextStyle = (overrides: Partial<TextStyleConfig>): TextStyleConfig => ({
  fontFamily: 'Noto Sans KR',
  fontDisplayName: 'Noto Sans KR',
  fontSource: 'system',
  fontSize: 64,
  fontWeight: 700,
  italic: false,
  color: '#FFFFFF',
  useGradient: false,
  gradientColorEnd: '#FFFFFF',
  gradientAngle: 90,
  align: 'left',
  letterSpacing: 0,
  lineHeight: 1.2,
  strokeEnabled: false,
  strokeColor: '#000000',
  strokeWidth: 4,
  shadowEnabled: false,
  shadowMode: 'directional',
  shadowColor: 'rgba(0,0,0,0.6)',
  shadowOpacity: 0.6,
  shadowDistance: 6,
  shadowSize: 0,
  shadowAngle: 45,
  shadowBlur: 16,
  shadowOffsetX: 4,
  shadowOffsetY: 4,
  boxEnabled: false,
  boxColor: '#E62E2D',
  boxPaddingX: 26,
  boxPaddingY: 12,
  boxRadius: 10,
  boxBorderEnabled: false,
  boxBorderColor: '#FFFFFF',
  boxBorderWidth: 2,
  ...overrides,
});

const textLayer = (
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style: Partial<TextStyleConfig>,
  rotation = 0
): CanvasLayer => ({
  id: uid(),
  name,
  type: 'text',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'source-over',
  x,
  y,
  width: w,
  height: h,
  rotation,
  props: { text, presetId: 'none', style: baseTextStyle(style) },
});

const rectLayer = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fillColor: string,
  cornerRadius = 0,
  strokeColor = '#FFFFFF',
  strokeWidth = 0,
  dashed = false,
  rotation = 0
): CanvasLayer => ({
  id: uid(),
  name,
  type: 'shape',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'source-over',
  x,
  y,
  width: w,
  height: h,
  rotation,
  props: {
    kind: 'rectangle',
    fillColor,
    fillEnabled: fillColor !== 'transparent',
    strokeColor,
    strokeWidth,
    dashed,
    cornerRadius,
    arrowStart: 'butt',
    arrowEnd: 'none',
    shadow: defaultShadow(),
  },
});

const circleLayer = (
  name: string,
  x: number,
  y: number,
  size: number,
  fillColor: string,
  strokeColor = '#FFFFFF',
  strokeWidth = 0,
  dashed = false
): CanvasLayer => ({
  id: uid(),
  name,
  type: 'shape',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'source-over',
  x,
  y,
  width: size,
  height: size,
  rotation: 0,
  props: {
    kind: 'ellipse',
    fillColor,
    fillEnabled: fillColor !== 'transparent',
    strokeColor,
    strokeWidth,
    dashed,
    cornerRadius: 0,
    arrowStart: 'butt',
    arrowEnd: 'none',
    shadow: defaultShadow(),
  },
});

export function createBlankBanner(name = '새 유튜브 배너', bgColor = '#FFFFFF'): BannerDocument {
  return {
    version: 1,
    name,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    documentKind: 'banner',
    background: { mode: 'solid', color1: bgColor, color2: bgColor, gradientAngle: 135 },
    layers: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createBlankProfile(name = '새 유튜브 프로필', bgColor = '#FFFFFF'): BannerDocument {
  return {
    version: 1,
    name,
    width: PROFILE_CANVAS_SIZE,
    height: PROFILE_CANVAS_SIZE,
    documentKind: 'profile',
    background: { mode: 'solid', color1: bgColor, color2: bgColor, gradientAngle: 135 },
    layers: [],
    updatedAt: new Date().toISOString(),
  };
}

// 8 genuinely distinct YouTube banner layouts (based on real niche compositions)
const RAW_STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'tech-review',
    category: '테크 · IT',
    name: '테크 좌측 분할 + 스펙 카드',
    description: '배경 회로/그리드 그래픽, 좌측 타이틀 정렬, 우측 업로드 카드',
    create: () => ({
      version: 1,
      name: '테크 · IT 리뷰',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#090E1A', color2: '#10213D', gradientAngle: 120 },
      layers: [
        svgLayer(
          '테크 그리드 배경',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<defs>
            <pattern id="g" width="80" height="80" patternUnits="userSpaceOnUse">
              <path d="M80 0H0V80" fill="none" stroke="rgba(56,189,248,0.11)" stroke-width="1"/>
            </pattern>
            <radialGradient id="rg" cx="78%" cy="48%" r="42%">
              <stop offset="0%" stop-color="rgba(0,200,255,0.28)"/>
              <stop offset="100%" stop-color="rgba(0,200,255,0)"/>
            </radialGradient>
          </defs>
          <rect width="2560" height="1440" fill="url(#g)"/>
          <rect width="2560" height="1440" fill="url(#rg)"/>
          <path d="M1880 0L2240 0L1980 1440L1620 1440Z" fill="rgba(14,165,233,0.06)"/>
          <circle cx="2020" cy="720" r="360" fill="none" stroke="rgba(56,189,248,0.18)" stroke-width="2" stroke-dasharray="12 10"/>
          <circle cx="2020" cy="720" r="240" fill="none" stroke="rgba(56,189,248,0.12)" stroke-width="2"/>`,
          2560,
          1440
        ),
        rectLayer('좌측 시안 바', 560, 580, 12, 280, '#00D4FF', 6),
        textLayer('카테고리 태그', 'REVIEWS  ·  UNBOXING  ·  TECH TIPS', 598, 578, 860, 44, {
          fontSize: 28,
          fontWeight: 700,
          color: '#38BDF8',
          letterSpacing: 4,
          align: 'left',
        }),
        textLayer('채널명', 'TECH LAB', 598, 632, 860, 118, {
          fontSize: 108,
          fontWeight: 900,
          color: '#FFFFFF',
          letterSpacing: 2,
          align: 'left',
          shadowEnabled: true,
        }),
        textLayer('서브 설명', '직접 써보고 솔직하게 분석하는 IT 기기 채널', 598, 766, 860, 52, {
          fontSize: 32,
          fontWeight: 500,
          color: '#CBD5E1',
          align: 'left',
        }),
        rectLayer('우측 스펙 카드', 1530, 592, 468, 256, 'rgba(15,23,42,0.82)', 24, 'rgba(56,189,248,0.55)', 3),
        svgLayer(
          '칩 아이콘',
          1568,
          632,
          76,
          76,
          `<rect x="16" y="16" width="44" height="44" rx="8" fill="none" stroke="#38BDF8" stroke-width="4"/>
           <rect x="28" y="28" width="20" height="20" rx="3" fill="#00D4FF"/>
           <path d="M26 6v10M38 6v10M50 6v10M26 60v10M38 60v10M50 60v10M6 26h10M6 38h10M6 50h10M60 26h10M60 38h10M60 50h10" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>`,
          76,
          76
        ),
        textLayer('업로드 라벨', 'UPLOAD SCHEDULE', 1662, 636, 300, 34, {
          fontSize: 22,
          fontWeight: 700,
          color: '#38BDF8',
          letterSpacing: 2,
          align: 'left',
        }),
        textLayer('업로드 일정', '매주 화 · 금 PM 8:00', 1662, 674, 300, 44, {
          fontSize: 30,
          fontWeight: 800,
          color: '#FFFFFF',
          align: 'left',
        }),
        rectLayer('카드 구분선', 1568, 742, 392, 2, 'rgba(148,163,184,0.3)', 1),
        textLayer('문의 이메일', 'hello@techlab.kr', 1568, 768, 392, 42, {
          fontSize: 26,
          fontWeight: 500,
          color: '#94A3B8',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'vlog-collage',
    category: '브이로그 · 일상',
    name: '3컷 폴라로이드 콜라주',
    description: '따뜻한 톤의 3분할 사진 프레임과 중앙 에디토리얼 박스',
    create: () => ({
      version: 1,
      name: '감성 브이로그',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#F6EFE6', color2: '#E7DAC9', gradientAngle: 180 },
      layers: [
        // 3 photo collage frames (replace with real photos by dragging images in!)
        rectLayer('사진 프레임 1 (교체 가능)', 540, 480, 460, 480, '#D7C4AE', 8, '#FFFFFF', 16, false, -4),
        rectLayer('사진 프레임 2 (교체 가능)', 1050, 440, 460, 520, '#C8B8A6', 8, '#FFFFFF', 16, false, 1),
        rectLayer('사진 프레임 3 (교체 가능)', 1560, 485, 460, 470, '#D4BFA8', 8, '#FFFFFF', 16, false, 4),
        svgLayer(
          '콜라주 안내 데코',
          560,
          500,
          1440,
          440,
          `<circle cx="210" cy="180" r="56" fill="rgba(255,255,255,0.35)"/>
           <circle cx="720" cy="170" r="70" fill="rgba(255,255,255,0.28)"/>
           <circle cx="1230" cy="185" r="56" fill="rgba(255,255,255,0.35)"/>
           <text x="210" y="340" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#786350" opacity="0.65">PHOTO 1</text>
           <text x="720" y="340" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#786350" opacity="0.65">PHOTO 2</text>
           <text x="1230" y="340" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#786350" opacity="0.65">PHOTO 3</text>`,
          1440,
          440
        ),
        rectLayer('중앙 화이트 박스', 840, 595, 880, 250, 'rgba(255,252,247,0.94)', 4, '#6B5344', 3),
        rectLayer('안쪽 얇은 테두리', 856, 611, 848, 218, 'transparent', 2, 'rgba(107,83,68,0.35)', 2),
        textLayer('채널명', '소소한 하루의 기록', 880, 642, 800, 96, {
          fontSize: 72,
          fontWeight: 700,
          color: '#3B2F2F',
          letterSpacing: 4,
          align: 'center',
        }),
        textLayer('인스타 핸들', 'DAILY VLOG  ·  CAFE  ·  @SO_SO_DAY', 880, 748, 800, 48, {
          fontSize: 26,
          fontWeight: 500,
          color: '#8C6E58',
          letterSpacing: 4,
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'gaming-esports',
    category: '게임 · 라이브',
    name: '이스포츠 사선 분할 + 방송 일정',
    description: '강렬한 사선 스트라이프, 좌측 네온 타이틀, 우측 일정 칩 3단',
    create: () => ({
      version: 1,
      name: '게임 · 스트리밍',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#0A0714', color2: '#1F103F', gradientAngle: 135 },
      layers: [
        svgLayer(
          '사선 그래픽 배경',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<polygon points="0,0 760,0 440,1440 0,1440" fill="rgba(236,72,153,0.16)"/>
           <polygon points="790,0 845,0 525,1440 470,1440" fill="#EC4899" opacity="0.7"/>
           <polygon points="1820,0 2560,0 2560,1440 1500,1440" fill="rgba(34,211,238,0.12)"/>
           <polygon points="1750,0 1790,0 1470,1440 1430,1440" fill="#22D3EE" opacity="0.65"/>`,
          2560,
          1440
        ),
        textLayer('LIVE 배지', '● LIVE ON AIR', 580, 566, 280, 54, {
          fontSize: 28,
          fontWeight: 900,
          color: '#FFFFFF',
          align: 'center',
          boxEnabled: true,
          boxColor: '#E11D48',
          boxPaddingX: 24,
          boxPaddingY: 8,
          boxRadius: 6,
        }),
        textLayer('게이머 태그', 'PRO PLAY', 575, 636, 760, 124, {
          fontSize: 118,
          fontWeight: 900,
          color: '#FFFFFF',
          align: 'left',
          strokeEnabled: true,
          strokeColor: '#EC4899',
          strokeWidth: 5,
          shadowEnabled: true,
          shadowColor: 'rgba(236,72,153,0.7)',
          shadowBlur: 24,
        }),
        textLayer('슬로건', 'FPS · 랭크 · 하이라이트 클립', 582, 782, 720, 48, {
          fontSize: 32,
          fontWeight: 700,
          color: '#22D3EE',
          letterSpacing: 3,
          align: 'left',
        }),
        // Right stacked 3 schedule chips
        rectLayer('일정 카드 1', 1430, 574, 548, 82, 'rgba(236,72,153,0.22)', 10, '#EC4899', 2),
        textLayer('일정 1', 'MON · WED   PM 09:00  랭크 방송', 1458, 594, 492, 44, {
          fontSize: 28,
          fontWeight: 800,
          color: '#FFFFFF',
          align: 'left',
        }),
        rectLayer('일정 카드 2', 1430, 678, 548, 82, 'rgba(34,211,238,0.18)', 10, '#22D3EE', 2),
        textLayer('일정 2', 'FRI   PM 10:00  시청자 참여전', 1458, 698, 492, 44, {
          fontSize: 28,
          fontWeight: 800,
          color: '#FFFFFF',
          align: 'left',
        }),
        rectLayer('일정 카드 3', 1430, 782, 548, 82, 'rgba(168,85,247,0.22)', 10, '#A855F7', 2),
        textLayer('일정 3', 'SUN   PM 08:00  신작 게임 리뷰', 1458, 802, 492, 44, {
          fontSize: 28,
          fontWeight: 800,
          color: '#FFFFFF',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'cooking-plate',
    category: '요리 · 레시피',
    name: '원형 플레이트 + 메뉴 카드',
    description: '좌측 원형 음식 사진 프레임, 우측 따뜻한 레시피 안내',
    create: () => ({
      version: 1,
      name: '홈쿠킹 · 레시피',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#2D160E', color2: '#5C2412', gradientAngle: 120 },
      layers: [
        svgLayer(
          '키친 패턴 데코',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<defs>
            <pattern id="dots" width="44" height="44" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="2.2" fill="rgba(253,186,116,0.14)"/>
            </pattern>
          </defs>
          <rect width="2560" height="1440" fill="url(#dots)"/>
          <circle cx="320" cy="300" r="260" fill="rgba(251,146,60,0.09)"/>
          <circle cx="2220" cy="1120" r="320" fill="rgba(253,186,116,0.08)"/>`,
          2560,
          1440
        ),
        circleLayer('원형 외곽 점선 링', 555, 535, 370, 'transparent', '#FDBA74', 4, true),
        circleLayer('음식 사진 프레임 (교체 가능)', 580, 560, 320, '#8C4A27', '#FFF7ED', 10),
        textLayer('사진 안내', '대표 요리\n사진 넣기', 610, 668, 260, 108, {
          fontSize: 32,
          fontWeight: 700,
          color: 'rgba(255,247,237,0.8)',
          align: 'center',
          lineHeight: 1.35,
        }),
        textLayer('메뉴 라벨', 'HOME KITCHEN RECIPE', 1010, 576, 940, 40, {
          fontSize: 26,
          fontWeight: 700,
          color: '#FDBA74',
          letterSpacing: 5,
          align: 'left',
        }),
        textLayer('채널명', '오늘의 집밥 식탁', 1006, 628, 960, 110, {
          fontSize: 94,
          fontWeight: 800,
          color: '#FFF7ED',
          align: 'left',
          shadowEnabled: true,
        }),
        rectLayer('밑줄 구분선', 1010, 756, 760, 3, 'rgba(253,186,116,0.55)', 2),
        textLayer('업로드 태그', '10분 초간단 레시피  ·  매주 일요일 오전 11시', 1010, 782, 920, 54, {
          fontSize: 30,
          fontWeight: 600,
          color: '#FED7AA',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'education-pillars',
    category: '교육 · 강의',
    name: '3단 핵심 커리큘럼 보드',
    description: '좌측 채널 소개 + 우측 01/02/03 주제 카드 레이아웃',
    create: () => ({
      version: 1,
      name: '교육 · 자기계발',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#062C2B', color2: '#0B4F4A', gradientAngle: 120 },
      layers: [
        rectLayer('상단 골드 띠', 0, 508, CANVAS_WIDTH, 10, '#FBBF24', 0),
        rectLayer('하단 골드 띠', 0, 922, CANVAS_WIDTH, 10, '#FBBF24', 0),
        textLayer('상단 태그', 'EASY & PRACTICAL TUTORIALS', 560, 574, 780, 38, {
          fontSize: 24,
          fontWeight: 700,
          color: '#FCD34D',
          letterSpacing: 3,
          align: 'left',
        }),
        textLayer('채널명', '배움 노트\n스튜디오', 560, 622, 760, 198, {
          fontSize: 84,
          fontWeight: 900,
          color: '#FFFFFF',
          lineHeight: 1.15,
          align: 'left',
        }),
        textLayer('구독 메시지', '복잡한 개념을 10분 만에 쉽게 정리합니다', 562, 838, 760, 44, {
          fontSize: 28,
          fontWeight: 500,
          color: '#CCFBF1',
          align: 'left',
        }),
        // 3 numbered curriculum cards
        rectLayer('주제 카드 1', 1390, 566, 608, 92, 'rgba(255,255,255,0.1)', 12, 'rgba(252,211,77,0.5)', 2),
        textLayer('번호 1', '01', 1420, 586, 70, 52, { fontSize: 38, fontWeight: 900, color: '#FCD34D', align: 'left' }),
        textLayer('주제 1', '핵심 원리 쉬운 해설', 1502, 592, 460, 42, { fontSize: 30, fontWeight: 700, color: '#FFFFFF', align: 'left' }),

        rectLayer('주제 카드 2', 1390, 676, 608, 92, 'rgba(255,255,255,0.1)', 12, 'rgba(252,211,77,0.5)', 2),
        textLayer('번호 2', '02', 1420, 696, 70, 52, { fontSize: 38, fontWeight: 900, color: '#FCD34D', align: 'left' }),
        textLayer('주제 2', '따라 하는 실전 예제', 1502, 702, 460, 42, { fontSize: 30, fontWeight: 700, color: '#FFFFFF', align: 'left' }),

        rectLayer('주제 카드 3', 1390, 786, 608, 92, 'rgba(255,255,255,0.1)', 12, 'rgba(252,211,77,0.5)', 2),
        textLayer('번호 3', '03', 1420, 806, 70, 52, { fontSize: 38, fontWeight: 900, color: '#FCD34D', align: 'left' }),
        textLayer('주제 3', '요약 노트 · 매주 목요일', 1502, 812, 460, 42, { fontSize: 30, fontWeight: 700, color: '#FFFFFF', align: 'left' }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'music-vinyl',
    category: '음악 · 오디오',
    name: '바이닐 레코드 + 이퀄라이저',
    description: '좌측 LP 디스크 그래픽, 우측 사운드 웨이브와 트랙 타이틀',
    create: () => ({
      version: 1,
      name: '음악 · 플레이리스트',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#0B1021', color2: '#2B1B54', gradientAngle: 140 },
      layers: [
        svgLayer(
          '사운드 웨이브 배경',
          0,
          560,
          CANVAS_WIDTH,
          320,
          Array.from({ length: 64 }, (_, i) => {
            const x = i * 40 + 10;
            const h = Math.round(28 + Math.abs(Math.sin(i * 0.45)) * 180 + (i % 3 === 0 ? 40 : 0));
            const y = 160 - h / 2;
            return `<rect x="${x}" y="${y}" width="16" height="${h}" rx="8" fill="${i % 2 === 0 ? '#818CF8' : '#F472B6'}" opacity="0.22"/>`;
          }).join(''),
          2560,
          320
        ),
        svgLayer(
          'LP 레코드',
          560,
          535,
          370,
          370,
          `<circle cx="185" cy="185" r="175" fill="#111116" stroke="rgba(255,255,255,0.22)" stroke-width="3"/>
           <circle cx="185" cy="185" r="145" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>
           <circle cx="185" cy="185" r="118" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>
           <circle cx="185" cy="185" r="92" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="2"/>
           <circle cx="185" cy="185" r="64" fill="#F472B6"/>
           <circle cx="185" cy="185" r="16" fill="#0B1021"/>`,
          370,
          370
        ),
        textLayer('장르 태그', 'LO-FI  ·  CHILL  ·  PLAYLIST', 1000, 588, 980, 40, {
          fontSize: 26,
          fontWeight: 700,
          color: '#F472B6',
          letterSpacing: 6,
          align: 'left',
        }),
        textLayer('채널명', 'MIDNIGHT SOUND', 996, 638, 1020, 108, {
          fontSize: 88,
          fontWeight: 900,
          color: '#FFFFFF',
          letterSpacing: 6,
          align: 'left',
        }),
        svgLayer(
          '미니 재생 바',
          1000,
          778,
          640,
          44,
          `<rect x="0" y="18" width="640" height="8" rx="4" fill="rgba(255,255,255,0.18)"/>
           <rect x="0" y="18" width="380" height="8" rx="4" fill="#818CF8"/>
           <circle cx="380" cy="22" r="12" fill="#FFFFFF"/>`,
          640,
          44
        ),
        textLayer('설명', '집중과 휴식을 위한 플레이리스트 · 매주 업데이트', 1000, 826, 980, 44, {
          fontSize: 26,
          fontWeight: 500,
          color: '#CBD5E1',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'travel-editorial',
    category: '여행 · 사진',
    name: '시네마틱 액자 프레임 + 좌표',
    description: '산맥 실루엣 배경, 얇은 화이트 프레임과 GPS 좌표 타이포',
    create: () => ({
      version: 1,
      name: '여행 · 시네마틱',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#0A2540', color2: '#D97745', gradientAngle: 180 },
      layers: [
        svgLayer(
          '산맥 실루엣',
          0,
          680,
          CANVAS_WIDTH,
          760,
          `<path d="M0 420 L340 240 L680 390 L1020 190 L1340 360 L1690 210 L2040 370 L2320 220 L2560 320 L2560 760 L0 760 Z" fill="rgba(10,20,38,0.45)"/>
           <path d="M0 520 L420 350 L820 490 L1280 290 L1780 470 L2180 340 L2560 440 L2560 760 L0 760 Z" fill="rgba(8,15,28,0.72)"/>`,
          2560,
          760
        ),
        rectLayer('시네마틱 외곽 프레임', 650, 562, 1260, 316, 'rgba(8,15,28,0.34)', 0, 'rgba(255,255,255,0.85)', 3),
        textLayer('GPS 좌표', "37°33'N   126°58'E   ·   4K CINEMATIC TRAVEL", 690, 594, 1180, 38, {
          fontSize: 24,
          fontWeight: 600,
          color: '#FDE68A',
          letterSpacing: 5,
          align: 'center',
        }),
        textLayer('채널명', 'WANDER FILM', 690, 646, 1180, 116, {
          fontSize: 102,
          fontWeight: 900,
          color: '#FFFFFF',
          letterSpacing: 14,
          align: 'center',
          shadowEnabled: true,
        }),
        rectLayer('중앙 짧은 선', 1190, 778, 180, 3, '#FFFFFF', 2),
        textLayer('슬로건', '세계를 걷고, 빛을 기록하는 여행 영상', 690, 800, 1180, 44, {
          fontSize: 28,
          fontWeight: 500,
          color: '#F1F5F9',
          letterSpacing: 3,
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'business-exec',
    category: '비즈니스 · 뉴스',
    name: '우측 인물 원형 + CTA 배너',
    description: '비대칭 브랜드 톤, 좌측 미션/CTA, 우측 프로필 사진 프레임',
    create: () => ({
      version: 1,
      name: '비즈니스 · 미니멀',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'solid', color1: '#121318', color2: '#121318', gradientAngle: 90 },
      layers: [
        svgLayer(
          '우측 브랜드 슬래브 & 차트',
          1580,
          0,
          980,
          CANVAS_HEIGHT,
          `<polygon points="240,0 980,0 980,1440 0,1440" fill="#2A0F14"/>
           <line x1="240" y1="0" x2="0" y2="1440" stroke="#E62E2D" stroke-width="6"/>
           <polyline points="80,1080 260,960 440,990 660,760 880,680" fill="none" stroke="rgba(230,46,45,0.28)" stroke-width="8" stroke-linecap="round"/>`,
          980,
          1440
        ),
        textLayer('상단 키커', 'BUSINESS  ·  STRATEGY  ·  NEWS', 575, 578, 920, 38, {
          fontSize: 24,
          fontWeight: 700,
          color: '#EF4444',
          letterSpacing: 4,
          align: 'left',
        }),
        textLayer('브랜드명', 'INSIGHT BRIEF', 570, 626, 940, 108, {
          fontSize: 92,
          fontWeight: 900,
          color: '#FFFFFF',
          letterSpacing: 2,
          align: 'left',
        }),
        textLayer('핵심 가치', '비즈니스 의사결정을 돕는 주간 핵심 리포트', 575, 742, 900, 44, {
          fontSize: 30,
          fontWeight: 500,
          color: '#D4D4D8',
          align: 'left',
        }),
        textLayer('CTA 버튼', '매주 월요일 오전 7시 브리핑 →', 575, 810, 460, 56, {
          fontSize: 26,
          fontWeight: 700,
          color: '#FFFFFF',
          align: 'center',
          boxEnabled: true,
          boxColor: '#E62E2D',
          boxPaddingX: 28,
          boxPaddingY: 12,
          boxRadius: 8,
        }),
        circleLayer('프로필 원형 테두리', 1626, 546, 348, '#202028', '#FFFFFF', 8),
        textLayer('프로필 안내', '인물 / 로고\n이미지 교체', 1660, 666, 280, 110, {
          fontSize: 30,
          fontWeight: 600,
          color: '#A1A1AA',
          align: 'center',
          lineHeight: 1.35,
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },

  // ===== 12 Additional Original Niche Templates Leveraging Embedded Fonts =====
  {
    id: 'korean-food-brush',
    category: '요리 · 레시피',
    name: '전통 한식 · 붓글씨 낙관',
    description: '한지 먹빛 배경과 붉은 낙관, 음식디미방체 포인트',
    create: () => ({
      version: 1,
      name: '전통 한식 채널',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#1E1A16', color2: '#332A20', gradientAngle: 145 },
      layers: [
        svgLayer(
          '전통 먹번짐 & 창살 데코',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<circle cx="1280" cy="720" r="520" fill="rgba(214,185,140,0.06)"/>
           <line x1="0" y1="508" x2="2560" y2="508" stroke="rgba(214,185,140,0.35)" stroke-width="2"/>
           <line x1="0" y1="932" x2="2560" y2="932" stroke="rgba(214,185,140,0.35)" stroke-width="2"/>
           <rect x="1900" y="576" width="110" height="110" rx="8" fill="#B91C1C" opacity="0.92"/>
           <text x="1955" y="646" text-anchor="middle" font-size="44" font-weight="900" fill="#FDE68A" font-family="serif">味</text>`,
          2560,
          1440
        ),
        textLayer('상단 부제', '사계절 제철 밥상 이야기', 560, 568, 900, 44, {
          fontFamily: 'AM_MaruBuri_Regular',
          fontDisplayName: '마루부리 Regular',
          fontSource: 'embedded',
          fontSize: 30,
          color: '#E5C896',
          letterSpacing: 6,
          align: 'left',
        }),
        textLayer('채널명', '손맛 정갈한 집밥', 556, 624, 1280, 148, {
          fontFamily: 'AM_Dimibang',
          fontDisplayName: '영양군 음식디미방체',
          fontSource: 'embedded',
          fontSize: 128,
          fontWeight: 400,
          color: '#FBF5EA',
          align: 'left',
          shadowEnabled: true,
        }),
        rectLayer('금빛 짧은 선', 560, 790, 260, 4, '#D6B98C', 2),
        textLayer('업로드 일정', '매주 화 · 금요일 정오  전통 레시피 공개', 560, 814, 980, 44, {
          fontFamily: 'AM_MaruBuri_Regular',
          fontDisplayName: '마루부리 Regular',
          fontSource: 'embedded',
          fontSize: 28,
          color: '#D6C7B2',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'history-archive',
    category: '교육 · 강의',
    name: '역사 다큐 · 연표 아카이브',
    description: '고서 톤 배경과 하단 연표 눈금, 조선100년체 타이틀',
    create: () => ({
      version: 1,
      name: '역사 다큐 아카이브',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#231D17', color2: '#3B3026', gradientAngle: 180 },
      layers: [
        svgLayer(
          '고전 액자 & 연표 눈금',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<rect x="520" y="528" width="1520" height="384" fill="none" stroke="rgba(234,209,165,0.45)" stroke-width="2"/>
           <line x1="600" y1="840" x2="1960" y2="840" stroke="#EAD1A5" stroke-width="3" opacity="0.7"/>
           ${[640, 860, 1080, 1300, 1520, 1740, 1920]
             .map(
               (x, i) =>
                 `<line x1="${x}" y1="826" x2="${x}" y2="854" stroke="#EAD1A5" stroke-width="2"/>
                  <text x="${x}" y="882" text-anchor="middle" fill="#D4BE98" font-size="18" font-family="serif">${1400 + i * 100}</text>`
             )
             .join('')}`,
          2560,
          1440
        ),
        textLayer('아카이브 라벨', 'HISTORICAL ARCHIVE  ·  RECORD', 600, 560, 1360, 38, {
          fontFamily: 'AM_BookkMyungjo_Bold',
          fontDisplayName: '부크크 명조 B',
          fontSource: 'embedded',
          fontSize: 24,
          color: '#EAD1A5',
          letterSpacing: 6,
          align: 'center',
        }),
        textLayer('채널명', '역사의 갈피', 600, 616, 1360, 128, {
          fontFamily: 'AM_ChosunCentennial',
          fontDisplayName: '조선100년체',
          fontSource: 'embedded',
          fontSize: 112,
          color: '#FAF3E3',
          letterSpacing: 8,
          align: 'center',
        }),
        textLayer('설명', '사료로 다시 읽는 흥미진진한 세계사와 한국사', 600, 756, 1360, 44, {
          fontFamily: 'AM_BookkMyungjo_Bold',
          fontDisplayName: '부크크 명조 B',
          fontSource: 'embedded',
          fontSize: 28,
          color: '#E5D5BA',
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'pet-diary',
    category: '반려동물 · 일상',
    name: '멍냥이 포토 일기',
    description: '파스텔 피치 도트, 발바닥 아이콘, 배민 꾸불림체 타이틀',
    create: () => ({
      version: 1,
      name: '반려동물 포토 일기',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#FFF3E4', color2: '#FFE4D6', gradientAngle: 120 },
      layers: [
        svgLayer(
          '파스텔 발바닥 & 도트 패턴',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<defs>
             <pattern id="pd" width="72" height="72" patternUnits="userSpaceOnUse">
               <circle cx="18" cy="18" r="4" fill="rgba(251,146,60,0.18)"/>
               <circle cx="54" cy="54" r="3" fill="rgba(244,114,182,0.18)"/>
             </pattern>
           </defs>
           <rect width="2560" height="1440" fill="url(#pd)"/>
           <g transform="translate(590,625)" fill="#FB923C">
             <ellipse cx="64" cy="92" rx="40" ry="32"/>
             <circle cx="28" cy="48" r="16"/>
             <circle cx="64" cy="30" r="17"/>
             <circle cx="100" cy="48" r="16"/>
           </g>`,
          2560,
          1440
        ),
        rectLayer('말풍선 화이트 카드', 760, 560, 1220, 320, '#FFFFFF', 48, '#FB923C', 6),
        textLayer('채널명', '오늘도 멍냥이네', 810, 608, 1120, 120, {
          fontFamily: 'AM_BMKkubulimTTF',
          fontDisplayName: '배민 꾸불림체',
          fontSource: 'embedded',
          fontSize: 96,
          color: '#EA580C',
          align: 'center',
        }),
        textLayer('귀여운 서브 문구', '강아지 · 고양이 힐링 브이로그  ♡  매주 수·토 업로드', 810, 748, 1120, 56, {
          fontFamily: 'AM_Cafe24DongdongLight',
          fontDisplayName: '카페24 동동',
          fontSource: 'embedded',
          fontSize: 34,
          color: '#7C2D12',
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'fitness-routine',
    category: '운동 · 피트니스',
    name: '고강도 헬스 · 루틴 카드',
    description: '다크 스틸+사선 옐로우 스트라이프, 잘난체 파워 타이포',
    create: () => ({
      version: 1,
      name: '피트니스 루틴',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'solid', color1: '#111214', color2: '#111214', gradientAngle: 90 },
      layers: [
        svgLayer(
          '사선 옐로우 경고 스트라이프',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<polygon points="0,0 440,0 240,1440 0,1440" fill="#FACC15" opacity="0.9"/>
           <polygon points="480,0 530,0 330,1440 280,1440" fill="#FA8900"/>
           <polygon points="2120,0 2560,0 2560,1440 1920,1440" fill="#1F2227"/>`,
          2560,
          1440
        ),
        textLayer('채널명', 'NO EXCUSES\nHOME WORKOUT', 575, 574, 960, 210, {
          fontFamily: 'AM_Jalnan',
          fontDisplayName: '여기어때 잘난체',
          fontSource: 'embedded',
          fontSize: 88,
          color: '#FFFFFF',
          lineHeight: 1.15,
          align: 'left',
        }),
        textLayer('서브', '하루 20분 전신 루틴 · 식단 가이드', 578, 804, 860, 48, {
          fontFamily: 'AM_GmarketSansTTFBold',
          fontDisplayName: 'G마켓 산스 B',
          fontSource: 'embedded',
          fontSize: 32,
          color: '#FACC15',
          align: 'left',
        }),
        rectLayer('스탯 박스 1', 1580, 580, 410, 118, '#FACC15', 10),
        textLayer('스탯 1 글자', 'DAY 365 CHALLENGE', 1600, 610, 370, 58, {
          fontFamily: 'AM_Jalnan',
          fontDisplayName: '여기어때 잘난체',
          fontSource: 'embedded',
          fontSize: 36,
          color: '#111214',
          align: 'center',
        }),
        rectLayer('스탯 박스 2', 1580, 722, 410, 118, 'rgba(255,255,255,0.08)', 10, '#FA8900', 3),
        textLayer('스탯 2 글자', '월 · 수 · 금 AM 06:00', 1600, 754, 370, 56, {
          fontFamily: 'AM_GmarketSansTTFBold',
          fontDisplayName: 'G마켓 산스 B',
          fontSource: 'embedded',
          fontSize: 32,
          color: '#FFFFFF',
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'beauty-magazine',
    category: '뷰티 · 패션',
    name: '뷰티 · 패션 매거진 분할',
    description: '로즈/아이보리 2단 분할과 아치형 룩북 프레임, 마루부리',
    create: () => ({
      version: 1,
      name: '뷰티 매거진',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'solid', color1: '#FAF4F2', color2: '#FAF4F2', gradientAngle: 90 },
      layers: [
        rectLayer('좌측 로즈 컬러 블록', 0, 0, 1080, CANVAS_HEIGHT, '#EED6D3', 0),
        svgLayer(
          '아치형 룩북 프레임',
          610,
          535,
          310,
          370,
          `<path d="M155,10 C240,10 300,75 300,165 L300,360 L10,360 L10,165 C10,75 70,10 155,10 Z" fill="#D8B4AF" stroke="#FFFFFF" stroke-width="10"/>
           <text x="155" y="210" text-anchor="middle" font-size="24" fill="#FFFFFF" font-family="serif" letter-spacing="3">LOOKBOOK</text>`,
          310,
          370
        ),
        textLayer('이슈 태그', 'BEAUTY  ·  FASHION  ·  STYLE ISSUE', 1140, 594, 860, 38, {
          fontFamily: 'AM_SUIT_Regular',
          fontDisplayName: '수트 (SUIT)',
          fontSource: 'embedded',
          fontSize: 22,
          color: '#9D6B68',
          letterSpacing: 5,
          align: 'left',
        }),
        textLayer('채널명', '무드 인 서울', 1136, 646, 880, 114, {
          fontFamily: 'AM_MaruBuri_Bold',
          fontDisplayName: '마루부리 Bold',
          fontSource: 'embedded',
          fontSize: 92,
          color: '#3B2828',
          letterSpacing: 4,
          align: 'left',
        }),
        rectLayer('구분선', 1140, 774, 340, 2, '#9D6B68', 1),
        textLayer('업로드 정보', '데일리 메이크업 · 룩북 · 매주 금요일', 1140, 796, 820, 44, {
          fontFamily: 'AM_SUIT_Regular',
          fontDisplayName: '수트 (SUIT)',
          fontSource: 'embedded',
          fontSize: 26,
          color: '#6E4C4A',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'camping-outdoor',
    category: '여행 · 사진',
    name: '우드 캠핑 · 텐트 실루엣',
    description: '포레스트 그린과 캠프파이어 포인트, 배민 을지로체',
    create: () => ({
      version: 1,
      name: '캠핑 아웃도어',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#1E2B22', color2: '#3B4D36', gradientAngle: 160 },
      layers: [
        svgLayer(
          '텐트 & 소나무 그래픽',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<polygon points="1640,860 1810,585 1980,860" fill="#D97706" opacity="0.9"/>
           <polygon points="1810,585 1980,860 1855,860" fill="#92400E" opacity="0.9"/>
           <polygon points="1775,860 1810,765 1845,860" fill="#1E2B22"/>
           <line x1="1580" y1="860" x2="2020" y2="860" stroke="#FDE68A" stroke-width="4" opacity="0.6"/>
           <circle cx="1950" cy="580" r="36" fill="#FDE68A" opacity="0.85"/>`,
          2560,
          1440
        ),
        textLayer('배지', 'CAMPING  &  GEAR', 575, 578, 340, 48, {
          fontFamily: 'AM_Paperlogy_5Medium',
          fontDisplayName: '페이퍼로지 M',
          fontSource: 'embedded',
          fontSize: 24,
          color: '#1E2B22',
          align: 'center',
          boxEnabled: true,
          boxColor: '#FDE68A',
          boxPaddingX: 20,
          boxPaddingY: 8,
          boxRadius: 6,
        }),
        textLayer('채널명', '숲속 불멍 캠프', 570, 646, 980, 120, {
          fontFamily: 'AM_BMEULJIROTTF',
          fontDisplayName: '배민 을지로체',
          fontSource: 'embedded',
          fontSize: 98,
          color: '#FEF3C7',
          align: 'left',
          shadowEnabled: true,
        }),
        textLayer('서브 문구', '전국 캠핑장 후기 · 우중캠핑 · 장비 리뷰', 575, 782, 920, 46, {
          fontFamily: 'AM_Paperlogy_5Medium',
          fontDisplayName: '페이퍼로지 M',
          fontSource: 'embedded',
          fontSize: 28,
          color: '#D9E5D6',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'cafe-bakery',
    category: '요리 · 레시피',
    name: '칠판 카페 · 베이커리 메뉴판',
    description: '다크 그린 칠판+점선 프레임, 커피 아이콘, 온글잎 밑미',
    create: () => ({
      version: 1,
      name: '카페 베이커리',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'solid', color1: '#1E2C27', color2: '#1E2C27', gradientAngle: 90 },
      layers: [
        rectLayer('칠판 점선 테두리', 540, 536, 1480, 368, 'transparent', 24, 'rgba(255,248,231,0.55)', 4, true),
        svgLayer(
          '커피잔 초크 라인',
          610,
          618,
          170,
          170,
          `<rect x="24" y="54" width="96" height="82" rx="14" fill="none" stroke="#FFF8E7" stroke-width="6"/>
           <path d="M120 72h18a20 20 0 0 1 0 40h-18" fill="none" stroke="#FFF8E7" stroke-width="6"/>
           <path d="M48 22c0 12 10 12 10 24M74 16c0 12 10 12 10 24M100 22c0 12 10 12 10 24" fill="none" stroke="#FBBF24" stroke-width="5" stroke-linecap="round"/>`,
          170,
          170
        ),
        textLayer('채널명', '달콤한 오븐과 커피', 820, 600, 1120, 128, {
          fontFamily: 'AM_Ongeulip_Meetme',
          fontDisplayName: '온글잎 밑미',
          fontSource: 'embedded',
          fontSize: 112,
          color: '#FFF8E7',
          align: 'left',
        }),
        textLayer('메뉴 설명', '홈베이킹 디저트 · 핸드드립 · 카페 창업 브이로그', 826, 744, 1100, 50, {
          fontFamily: 'AM_GowunBatang_Regular',
          fontDisplayName: '고운바탕',
          fontSource: 'embedded',
          fontSize: 30,
          color: '#FDE68A',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'book-essay',
    category: '교육 · 강의',
    name: '북리뷰 · 책갈피 에세이',
    description: '상단에서 내려오는 붉은 책갈피 리본, 부크크 명조 인용 레이아웃',
    create: () => ({
      version: 1,
      name: '북리뷰 서재',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#FAF7F0', color2: '#EFE8D8', gradientAngle: 180 },
      layers: [
        svgLayer(
          '책갈피 리본',
          1760,
          0,
          140,
          760,
          `<polygon points="0,0 140,0 140,760 70,695 0,760" fill="#B91C1C"/>
           <line x1="16" y1="0" x2="16" y2="735" stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-dasharray="8 6"/>
           <line x1="124" y1="0" x2="124" y2="735" stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-dasharray="8 6"/>`,
          140,
          760
        ),
        textLayer('인용 부호', '“', 560, 540, 120, 120, {
          fontFamily: 'AM_BookkMyungjo_Bold',
          fontDisplayName: '부크크 명조 B',
          fontSource: 'embedded',
          fontSize: 160,
          color: '#B91C1C',
          align: 'left',
        }),
        textLayer('채널명', '조용한 서재의 문장들', 660, 608, 1040, 108, {
          fontFamily: 'AM_BookkMyungjo_Bold',
          fontDisplayName: '부크크 명조 B',
          fontSource: 'embedded',
          fontSize: 80,
          color: '#1F2937',
          align: 'left',
        }),
        textLayer('설명', '매주 한 권의 책에서 고른 깊은 생각과 짧은 리뷰', 664, 738, 1020, 52, {
          fontFamily: 'AM_Cafe24Danjunghae',
          fontDisplayName: '카페24 단정해',
          fontSource: 'embedded',
          fontSize: 30,
          color: '#4B5563',
          align: 'left',
        }),
        rectLayer('하단 얇은 선', 664, 816, 480, 2, '#9CA3AF', 1),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'comedy-pop',
    category: '엔터 · 예능',
    name: '팝 아트 · 코미디 톡쇼',
    description: '비비드 옐로우/코발트 코믹 버스트, 여기어때 잘난체 고딕',
    create: () => ({
      version: 1,
      name: '예능 톡쇼',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'solid', color1: '#FFD400', color2: '#FFD400', gradientAngle: 90 },
      layers: [
        svgLayer(
          '코믹 버스트 & 스티커 데코',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<circle cx="420" cy="720" r="360" fill="#2563EB" opacity="0.2"/>
           <circle cx="2160" cy="720" r="380" fill="#EF4444" opacity="0.18"/>
           <rect x="580" y="570" width="1400" height="300" rx="28" fill="#FFFFFF" stroke="#111111" stroke-width="10"/>`,
          2560,
          1440
        ),
        textLayer('채널명', '오늘도 빵 터지는 톡쇼!', 620, 616, 1320, 118, {
          fontFamily: 'AM_JalnanGothicTTF',
          fontDisplayName: '여기어때 잘난체 고딕',
          fontSource: 'embedded',
          fontSize: 88,
          color: '#111111',
          strokeEnabled: true,
          strokeColor: '#FFD400',
          strokeWidth: 4,
          align: 'center',
        }),
        textLayer('서브 스티커', '꿀잼 썰 · 토크 · 리액션  매주 금요일 밤 10시!', 640, 748, 1280, 56, {
          fontFamily: 'AM_CallifontSharpie_Bold',
          fontDisplayName: '날쌘돌이체B',
          fontSource: 'embedded',
          fontSize: 38,
          color: '#2563EB',
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'dev-terminal',
    category: '테크 · IT',
    name: '개발자 코드 터미널 데스크',
    description: '다크 코드 에디터 창 프레임 + 민트 프롬프트 포인트',
    create: () => ({
      version: 1,
      name: '개발자 코딩 채널',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#0D1117', color2: '#161B22', gradientAngle: 135 },
      layers: [
        rectLayer('에디터 창', 580, 540, 1400, 360, '#0B0F14', 20, 'rgba(52,211,153,0.45)', 3),
        rectLayer('창 타이틀바', 580, 540, 1400, 54, '#1F2937', 20),
        circleLayer('신호등 레드', 616, 559, 16, '#EF4444'),
        circleLayer('신호등 옐로', 644, 559, 16, '#F59E0B'),
        circleLayer('신호등 그린', 672, 559, 16, '#10B981'),
        textLayer('파일명', 'channel-banner.tsx', 716, 550, 420, 34, {
          fontFamily: 'AM_PretendardVariable',
          fontDisplayName: '프리텐다드',
          fontSource: 'embedded',
          fontSize: 22,
          color: '#9CA3AF',
          align: 'left',
        }),
        textLayer('프롬프트 타이틀', '>_ CODE WITH ME', 640, 628, 1280, 114, {
          fontFamily: 'AM_GmarketSansTTFBold',
          fontDisplayName: 'G마켓 산스 B',
          fontSource: 'embedded',
          fontSize: 88,
          color: '#34D399',
          align: 'left',
        }),
        textLayer('설명 코드', '// 풀스택 · AI 개발 · 실전 프로젝트 튜토리얼', 644, 764, 1260, 52, {
          fontFamily: 'AM_PretendardVariable',
          fontDisplayName: '프리텐다드',
          fontSource: 'embedded',
          fontSize: 32,
          color: '#E5E7EB',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'kids-storybook',
    category: '키즈 · 육아',
    name: '동화책 · 키즈 가랜드',
    description: '상단 컬러 깃발 가랜드와 부드러운 구름 파도, 코트라 희망체',
    create: () => ({
      version: 1,
      name: '키즈 동화책 채널',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#E0F2FE', color2: '#FEF9C3', gradientAngle: 180 },
      layers: [
        svgLayer(
          '가랜드 깃발 & 구름',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<path d="M480,508 Q1280,565 2080,508" fill="none" stroke="#64748B" stroke-width="4"/>
           ${[640, 820, 1000, 1180, 1360, 1540, 1720, 1900]
             .map((x, i) => {
               const cols = ['#FB7185', '#FBBF24', '#34D399', '#60A5FA'];
               return `<polygon points="${x - 42},526 ${x + 42},526 ${x},604" fill="${cols[i % cols.length]}"/>`;
             })
             .join('')}
           <circle cx="520" cy="910" r="90" fill="rgba(255,255,255,0.8)"/>
           <circle cx="630" cy="930" r="110" fill="rgba(255,255,255,0.8)"/>
           <circle cx="1950" cy="920" r="110" fill="rgba(255,255,255,0.8)"/>
           <circle cx="2060" cy="900" r="85" fill="rgba(255,255,255,0.8)"/>`,
          2560,
          1440
        ),
        textLayer('채널명', '무지개 놀이 공작소', 680, 628, 1200, 130, {
          fontFamily: 'AM_KOTRA_HOPE',
          fontDisplayName: '코트라 희망체',
          fontSource: 'embedded',
          fontSize: 108,
          color: '#1E3A8A',
          strokeEnabled: true,
          strokeColor: '#FFFFFF',
          strokeWidth: 8,
          align: 'center',
        }),
        textLayer('서브', '재미있는 만들기 · 동화 · 육아 꿀팁 모음', 720, 774, 1120, 56, {
          fontFamily: 'AM_OwnglyphEuiyeon',
          fontDisplayName: '온글잎 의연체',
          fontSource: 'embedded',
          fontSize: 40,
          color: '#E11D48',
          align: 'center',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'auto-gauge',
    category: '자동차 · 취미',
    name: '스피드 게이지 · 모빌리티',
    description: '다크 그라파이트, 속도계 아크 SVG, 신라 문화체B 타이틀',
    create: () => ({
      version: 1,
      name: '자동차 리뷰 채널',
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: { mode: 'gradient', color1: '#0F1012', color2: '#23262B', gradientAngle: 120 },
      layers: [
        svgLayer(
          '속도계 아크 & 레이싱 스트라이프',
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          `<path d="M1610,830 A200,200 0 1,1 1950,640" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="18" stroke-linecap="round"/>
           <path d="M1610,830 A200,200 0 0,1 1860,545" fill="none" stroke="#E62E2D" stroke-width="18" stroke-linecap="round"/>
           <line x1="1780" y1="735" x2="1885" y2="590" stroke="#FA8900" stroke-width="10" stroke-linecap="round"/>
           <circle cx="1780" cy="735" r="20" fill="#FFFFFF"/>
           <polygon points="0,895 2560,895 2560,910 0,910" fill="#E62E2D"/>
           <polygon points="0,914 2560,914 2560,920 0,920" fill="#FA8900"/>`,
          2560,
          1440
        ),
        textLayer('상단 영문', 'TEST DRIVE  ·  GARAGE  ·  REVIEW', 575, 578, 960, 40, {
          fontFamily: 'AM_GmarketSansTTFMedium',
          fontDisplayName: 'G마켓 산스 M',
          fontSource: 'embedded',
          fontSize: 26,
          color: '#FA8900',
          letterSpacing: 4,
          align: 'left',
        }),
        textLayer('채널명', '레드라인 드라이브', 570, 632, 990, 126, {
          fontFamily: 'AM_Shilla_Culture_B_',
          fontDisplayName: '신라 문화체B',
          fontSource: 'embedded',
          fontSize: 100,
          color: '#FFFFFF',
          align: 'left',
          shadowEnabled: true,
        }),
        textLayer('설명', '신차 시승기 · 드라이브 코스 · 정비 팁', 575, 774, 900, 48, {
          fontFamily: 'AM_GmarketSansTTFMedium',
          fontDisplayName: 'G마켓 산스 M',
          fontSource: 'embedded',
          fontSize: 30,
          color: '#D1D5DB',
          align: 'left',
        }),
      ],
      updatedAt: new Date().toISOString(),
    }),
  },

  // Expand every category to 8 original templates (112 total across 14 categories)
  ...DIGITAL_AND_LIFE_TEMPLATES,
  ...LIFESTYLE_AND_CULTURE_TEMPLATES,
  ...KNOWLEDGE_AND_FUN_TEMPLATES,
  ...TECH_AND_GAMING_PLUS_TEMPLATES,
  ...LIFESTYLE_AND_BEAUTY_PLUS_TEMPLATES,
  ...FOOD_EDU_TRAVEL_PLUS_TEMPLATES,
  ...BIZ_FIT_ENT_PLUS_TEMPLATES,
  ...TECH_CREATOR_AND_EDU_PLUS_TEMPLATES,
];

export const STARTER_TEMPLATES: StarterTemplate[] = enhanceTemplatesWithImages(RAW_STARTER_TEMPLATES);
